// ==========================================
// 10. UIAnimationManager — Smooth Easing, Wheel Spin Curves & Reduced-Motion Checks
// ==========================================
export class UIAnimationManager {
  static prefersReducedMotion(): boolean {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /** Quintic ease-out curve for crisp, realistic Lucky Wheel deceleration */
  static easeOutQuint(t: number): number {
    const clamped = Math.max(0, Math.min(1, t));
    return 1 - Math.pow(1 - clamped, 5);
  }

  /**
   * Drives a requestAnimationFrame animation from `from` to `to` over `durationMs`,
   * invoking `onFrame(currentValue, progress)` and `onComplete()` cleanly with cancel support.
   */
  static animateValue(params: {
    from: number;
    to: number;
    durationMs: number;
    onFrame: (val: number, progress: number) => void;
    onComplete?: () => void;
  }): () => void {
    if (this.prefersReducedMotion() || params.durationMs <= 0) {
      params.onFrame(params.to, 1);
      params.onComplete?.();
      return () => {};
    }

    let rafId = 0;
    const start = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / params.durationMs);
      const eased = this.easeOutQuint(progress);
      const val = params.from + (params.to - params.from) * eased;
      params.onFrame(val, progress);
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        params.onComplete?.();
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }
}
