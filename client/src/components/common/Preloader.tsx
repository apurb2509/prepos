import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useAuthStore } from '../../store/authStore';
import { usePreloaderStore } from '../../store/preloaderStore';

const TARGET_TEXT = 'PrepOS.';
const TAGLINE_TEXT = 'Prepare · Practice · Perform';
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@#$%&*+=-/<>';

export function Preloader() {
  const { initialized } = useAuthStore();
  const { phase, setPhase } = usePreloaderStore();

  const [chars, setChars] = useState<string[]>(TARGET_TEXT.split('').map(() => '#'));
  const [typedCount, setTypedCount] = useState(0);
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
      setTypedCount(TAGLINE_TEXT.length);
      setDecodeDone(true);
      return;
    }

    const startTime = performance.now();
    const decodeDuration = 1900;
    const typeDelay = 420;
    const typeDuration = 1400;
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

      const typeElapsed = Math.max(0, elapsed - typeDelay);
      const typeProgress = Math.min(1, typeElapsed / typeDuration);
      setTypedCount(Math.floor(typeProgress * TAGLINE_TEXT.length));

      if (progress < 1 || typeProgress < 1) {
        frameId = requestAnimationFrame(step);
      } else {
        setChars(TARGET_TEXT.split(''));
        setTypedCount(TAGLINE_TEXT.length);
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

  const typedTagline = TAGLINE_TEXT.slice(0, typedCount);
  const isTyping = typedCount > 0 && typedCount < TAGLINE_TEXT.length;

  return (
    <div
      data-testid="prepos-preloader"
      aria-live="polite"
      className="fixed inset-0 z-50 flex items-center justify-center bg-white select-none overflow-hidden will-change-transform"
      style={{
        transform: curtainUp ? 'translate3d(0, -100%, 0)' : 'translate3d(0, 0, 0)',
        transition: 'transform 750ms cubic-bezier(0.76, 0, 0.24, 1)',
      }}
    >
      <div className="flex flex-col items-center justify-center text-center px-4 max-w-full">
        <div
          aria-label="PrepOS."
          className="flex items-baseline justify-center font-black leading-[1] tracking-[-0.03em] pb-2"
          style={{
            fontFamily: "'Barlow Condensed', Impact, 'Arial Narrow', sans-serif",
            fontSize: 'clamp(5rem, 23vw, 20.5rem)',
          }}
        >
          {chars.map((char, idx) => {
            const isPeriod = idx === TARGET_TEXT.length - 1;
            const isIndigo = idx >= 4;
            return (
              <span
                key={idx}
                className={`inline-block text-center ${
                  isPeriod ? 'w-[0.32em]' : 'w-[0.6em]'
                } ${isIndigo ? 'text-[#3730A3]' : 'text-[#0F172A]'}`}
              >
                {char}
              </span>
            );
          })}
        </div>

        <p
          data-testid="prepos-tagline-typewriter"
          className="mt-10 sm:mt-14 min-h-[1.75rem] text-sm sm:text-base font-sans font-semibold tracking-[0.22em] uppercase text-[#3730A3]"
        >
          <span>{typedTagline}</span>
          {typedCount > 0 && (
            <span
              aria-hidden="true"
              className={`inline-block w-[2px] h-[1.1em] ml-1 align-middle bg-[#3730A3] ${
                isTyping ? 'opacity-100' : 'animate-pulse'
              }`}
            />
          )}
        </p>
      </div>
    </div>
  );
}
