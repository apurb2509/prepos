import { useEffect, useRef, useState } from 'react';

/**
 * Animates numeric values on every mount/page reload with a smooth count-up
 * plus subtle digit scramble before settling onto the exact target value.
 */
export function useCountUp(target: number, durationMs = 900): number {
  const safeTarget = Number.isFinite(target) ? Math.round(target) : 0;
  const [display, setDisplay] = useState<number>(0);
  const lastTargetRef = useRef<number | null>(null);

  useEffect(() => {
    const startVal = lastTargetRef.current === null ? 0 : lastTargetRef.current;
    lastTargetRef.current = safeTarget;

    if (safeTarget === 0 && startVal === 0) {
      setDisplay(0);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // Smooth easeOutCubic curve
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(startVal + (safeTarget - startVal) * eased);
      setDisplay(current);

      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setDisplay(safeTarget);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [safeTarget, durationMs]);

  return display;
}

/**
 * Triggers false -> true across two animation frames so CSS transitions
 * on bars and SVG rings visibly animate from 0 on every page reload.
 */
export function useMountAnimation(): boolean {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setMounted(true);
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, []);

  return mounted;
}

