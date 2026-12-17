import { errorMonitor } from './errorMonitor';

export interface LoadingTask {
  id: string;
  priority: number; // 1 = highest (Auth), 8 = lowest (Optional FX)
  labelTh: string;
  labelEn: string;
  timeoutMs?: number;
  retries?: number;
  critical?: boolean;
  run: (signal: AbortSignal) => Promise<void>;
}

export interface LoadingTaskProgress {
  id: string;
  priority: number;
  labelTh: string;
  labelEn: string;
  status: 'pending' | 'running' | 'done' | 'failed';
  errorMessage?: string;
}

export interface LoadingSnapshot {
  percent: number;
  currentLabelTh: string;
  currentLabelEn: string;
  tasks: LoadingTaskProgress[];
  failedTaskId: string | null;
  done: boolean;
}

const completedCache = new Set<string>();
const inflightCache = new Map<string, Promise<void>>();
const imagePreloadCache = new Map<string, HTMLImageElement>();

export function preloadImageAsset(src: string, signal?: AbortSignal): Promise<HTMLImageElement> {
  const cached = imagePreloadCache.get(src);
  if (cached && cached.complete) return Promise.resolve(cached);

  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Aborted'));
      return;
    }
    const img = new Image();
    const onAbort = () => {
      img.src = '';
      reject(new Error('Aborted'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
    img.onload = () => {
      signal?.removeEventListener('abort', onAbort);
      imagePreloadCache.set(src, img);
      resolve(img);
    };
    img.onerror = () => {
      signal?.removeEventListener('abort', onAbort);
      reject(new Error(`Image load failed: ${src}`));
    };
    img.src = src;
  });
}

export class PriorityLoadingManager {
  private controller: AbortController | null = null;

  cancel(): void {
    if (this.controller) {
      this.controller.abort();
      this.controller = null;
    }
  }

  clearCache(): void {
    completedCache.clear();
    inflightCache.clear();
  }

  async executeQueue(
    rawTasks: LoadingTask[],
    onProgress: (snapshot: LoadingSnapshot) => void
  ): Promise<{ ok: boolean; failedTask?: LoadingTaskProgress }> {
    this.cancel();
    const controller = new AbortController();
    this.controller = controller;

    const sorted = [...rawTasks].sort((a, b) => a.priority - b.priority);
    const states: LoadingTaskProgress[] = sorted.map((t) => ({
      id: t.id,
      priority: t.priority,
      labelTh: t.labelTh,
      labelEn: t.labelEn,
      status: completedCache.has(t.id) ? 'done' : 'pending',
    }));

    const emit = (currentIdx: number, done = false, failedTaskId: string | null = null) => {
      const completedCount = states.filter((s) => s.status === 'done').length;
      const runningBonus = states.some((s) => s.status === 'running') ? 0.35 : 0;
      const percent = done
        ? 100
        : Math.min(99, Math.round(((completedCount + runningBonus) / Math.max(1, states.length)) * 100));
      const active = states[Math.min(currentIdx, states.length - 1)] || states[0];
      onProgress({
        percent,
        currentLabelTh: active?.labelTh ?? 'กำลังเตรียมระบบ...',
        currentLabelEn: active?.labelEn ?? 'Preparing...',
        tasks: states.map((s) => ({ ...s })),
        failedTaskId,
        done,
      });
    };

    emit(0, false, null);

    for (let i = 0; i < sorted.length; i++) {
      if (controller.signal.aborted) {
        return { ok: false };
      }
      const task = sorted[i];
      if (completedCache.has(task.id)) {
        states[i].status = 'done';
        emit(i, false, null);
        continue;
      }

      states[i].status = 'running';
      emit(i, false, null);

      const maxRetries = Math.max(0, task.retries ?? 1);
      const timeoutMs = task.timeoutMs ?? 6000;
      let succeeded = false;
      let lastErr: unknown = null;

      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        if (controller.signal.aborted) return { ok: false };
        try {
          let pending = inflightCache.get(task.id);
          if (!pending) {
            pending = Promise.race([
              task.run(controller.signal),
              new Promise<void>((_, reject) => {
                const timer = setTimeout(() => reject(new Error(`Task timeout (${timeoutMs}ms)`)), timeoutMs);
                controller.signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
              }),
            ]);
            inflightCache.set(task.id, pending);
          }
          await pending;
          inflightCache.delete(task.id);
          completedCache.add(task.id);
          succeeded = true;
          break;
        } catch (err) {
          inflightCache.delete(task.id);
          lastErr = err;
          if (attempt < maxRetries) {
            await new Promise((r) => setTimeout(r, 180 * (attempt + 1)));
          }
        }
      }

      if (succeeded) {
        states[i].status = 'done';
        emit(i, false, null);
      } else {
        const monitored = errorMonitor.report(
          'asset',
          lastErr,
          `โหลดขั้นตอน "${task.labelTh}" ไม่สำเร็จ`,
          `Failed loading "${task.labelEn}"`
        );
        if (task.critical) {
          states[i].status = 'failed';
          states[i].errorMessage = monitored.userMessageTh;
          emit(i, false, task.id);
          return { ok: false, failedTask: { ...states[i] } };
        }
        // Non-critical tasks degrade gracefully so gameplay never freezes
        states[i].status = 'done';
        emit(i, false, null);
      }
    }

    emit(sorted.length - 1, true, null);
    return { ok: true };
  }
}

export const loadingManager = new PriorityLoadingManager();
