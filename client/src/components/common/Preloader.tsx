import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useAuthStore } from '../../store/authStore';
import { usePreloaderStore } from '../../store/preloaderStore';

const TARGET_TEXT = 'PrepOS';
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@#$%&*+=-/<>';

export function Preloader() {
  const { initialized } = useAuthStore();
  const { phase, setPhase } = usePreloaderStore();

  const [chars, setChars] = useState<string[]>(TARGET_TEXT.split('').map(() => '#'));
  const [decodeDone, setDecodeDone] = useState(false);
  const [curtainUp, setCurtainUp] = useState(false);
  const revealStartedRef = useRef(false);

  useLayoutEffect(() => {
    setPhase('scrambling');
  }, [setPhase]);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setChars(TARGET_TEXT.split(''));
      setDecodeDone(true);
      return;
    }

    const startTime = performance.now();
    const decodeDuration = 1900;
    let frameId = 0;

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / decodeDuration);
      const lockedCount = Math.floor(progress * TARGET_TEXT.length);

      const next: string[] = [];
      for (let i = 0; i < TARGET_TEXT.length; i++) {
        if (i < lockedCount) {
          next.push(TARGET_TEXT[i]);
        } else {
          next.push(GLYPHS[Math.floor(Math.random() * GLYPHS.length)]);
        }
      }
      setChars(next);

      if (progress < 1) {
        frameId = requestAnimationFrame(step);
      } else {
        setChars(TARGET_TEXT.split(''));
        setDecodeDone(true);
      }
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, []);

  useEffect(() => {
    if (!decodeDone || !initialized || revealStartedRef.current) {
      return;
    }
    revealStartedRef.current = true;

    const holdTimer = window.setTimeout(() => {
      setCurtainUp(true);
      setPhase('fading');

      window.setTimeout(() => {
        setPhase('done');
      }, 760);
    }, 850);

    return () => window.clearTimeout(holdTimer);
  }, [decodeDone, initialized, setPhase]);

  if (phase === 'done') {
    return null;
  }

  return (
    <div
      data-testid="prepos-preloader"
      aria-live="polite"
      className="fixed inset-0 z-50 flex items-center justify-center bg-white select-none will-change-transform"
      style={{
        transform: curtainUp ? 'translate3d(0, -100%, 0)' : 'translate3d(0, 0, 0)',
        transition: 'transform 750ms cubic-bezier(0.76, 0, 0.24, 1)',
      }}
    >
      <div className="flex flex-col items-center text-center px-4">
        <div
          aria-label="PrepOS"
          className="flex items-center justify-center font-black leading-[0.88] tracking-[-0.03em] text-[#0F172A]"
          style={{
            fontFamily: "'Barlow Condensed', Impact, 'Arial Narrow', sans-serif",
            fontSize: 'clamp(5rem, 20vw, 16rem)',
          }}
        >
          {chars.map((char, idx) => (
            <span
              key={idx}
              className={`inline-block w-[0.62em] text-center ${
                idx >= 4 ? 'text-[#4263EB]' : 'text-[#0F172A]'
              }`}
            >
              {char}
            </span>
          ))}
        </div>

        <p className="mt-4 text-[11px] sm:text-xs font-mono font-semibold tracking-[0.28em] uppercase text-[#64748B]">
          {decodeDone ? 'Prepare · Practice · Perform' : 'Loading Workspace'}
        </p>
      </div>
    </div>
  );
}
