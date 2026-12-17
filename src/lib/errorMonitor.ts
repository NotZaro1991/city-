export type ErrorCategory = 'app' | 'api' | 'asset' | 'network' | 'webgl' | 'save';

export interface MonitoredError {
  id: string;
  category: ErrorCategory;
  userMessageTh: string;
  userMessageEn: string;
  detail: string;
  timestamp: number;
}

const MAX_RECORDS = 50;

class ErrorMonitor {
  private records: MonitoredError[] = [];
  private listeners = new Set<(err: MonitoredError) => void>();

  private sanitize(input: string): string {
    return input
      .replace(/(Bearer\s+)[A-Za-z0-9\-._~+/]+=*/gi, '$1[REDACTED]')
      .replace(/(api[_-]?key[=:]\s*)[A-Za-z0-9\-._]+/gi, '$1[REDACTED]')
      .slice(0, 260);
  }

  report(
    category: ErrorCategory,
    error: unknown,
    userMessageTh = 'เกิดข้อผิดพลาดชั่วคราว กรุณาลองใหม่อีกครั้ง',
    userMessageEn = 'A temporary error occurred. Please try again.'
  ): MonitoredError {
    const rawDetail = error instanceof Error ? `${error.name}: ${error.message}` : String(error ?? 'Unknown error');
    const rec: MonitoredError = {
      id: `err_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      category,
      userMessageTh,
      userMessageEn,
      detail: this.sanitize(rawDetail),
      timestamp: Date.now(),
    };
    this.records = [rec, ...this.records].slice(0, MAX_RECORDS);
    this.listeners.forEach((fn) => fn(rec));
    return rec;
  }

  getHistory(): MonitoredError[] {
    return [...this.records];
  }

  subscribe(listener: (err: MonitoredError) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

export const errorMonitor = new ErrorMonitor();
