// ==========================================
// 9. NotificationManager — Non-blocking Neon Toast Queue
// ==========================================
export type NeonNotificationTone = 'cyan' | 'gold' | 'magenta' | 'emerald' | 'error';

export interface NeonNotificationItem {
  id: string;
  title: string;
  subtitle?: string;
  tone: NeonNotificationTone;
  createdAt: number;
}

type Listener = (items: NeonNotificationItem[]) => void;

class NotificationManagerImpl {
  private items: NeonNotificationItem[] = [];
  private listeners = new Set<Listener>();

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.items);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit(): void {
    const snapshot = [...this.items];
    for (const fn of this.listeners) fn(snapshot);
  }

  push(title: string, tone: NeonNotificationTone = 'cyan', subtitle?: string, durationMs = 4200): void {
    const id = `ntf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    this.items = [{ id, title, subtitle, tone, createdAt: Date.now() }, ...this.items].slice(0, 4);
    this.emit();
    if (durationMs > 0) {
      setTimeout(() => this.dismiss(id), durationMs);
    }
  }

  dismiss(id: string): void {
    const next = this.items.filter((x) => x.id !== id);
    if (next.length !== this.items.length) {
      this.items = next;
      this.emit();
    }
  }
}

export const NotificationManager = new NotificationManagerImpl();
