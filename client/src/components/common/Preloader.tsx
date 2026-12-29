import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useAuthStore } from '../../store/authStore';
import { shouldActivatePreloader, usePreloaderStore } from '../../store/preloaderStore';

const TARGET_TEXT = 'PrepOS.';
const TAGLINE_TEXT = 'Prepare · Practice · Perform';
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@#$%&*+=-/<>';

function buildAbruptTypeSchedule(text: string, startMs: number): number[] {
  // Explicit per-character delays (ms) so every individual word ("Prepare", "Practice", "Perform")
  // types with crisp bursts and unmistakable mid-word pauses/abruptions.
  const wordPatterns: Record<string, number[]> = {
    Prepare: [30, 22, 175, 24, 19, 140, 24],
    Practice: [95, 22, 20, 185, 25, 18, 135, 22],
    Perform: [105, 20, 170, 24, 21, 145, 22],
  };

  const times: number[] = [];
  let cursor = startMs;
  let i = 0;

  while (i < text.length) {
    if (text[i] === ' ' || text[i] === '·') {
      cursor += text[i] === '·' ? 190 : 75;
      times.push(cursor);
      i++;
      continue;
    }

    let end = i;
    while (end < text.length && text[end] !== ' ' && text[end] !== '·') {
      end++;
    }
    const word = text.slice(i, end);
    const pattern = wordPatterns[word];

    for (let j = 0; j < word.length; j++) {
      const base = pattern?.[j] ?? (j === 2 ? 170 : 24);
      const jitter = (Math.random() - 0.5) * 16;
      cursor += Math.max(14, base + jitter);
      times.push(cursor);
    }
    i = end;
  }

  return times;
}

export function Preloader() {
  const { initialized } = useAuthStore();
  const { phase, setPhase } = usePreloaderStore();

  const shouldRenderPreloader = shouldActivatePreloader();
  const [chars, setChars] = useState<string[]>(TARGET_TEXT.split('').map(() => '#'));
  const [typedCount, setTypedCount] = useState(0);
  const [decodeDone, setDecodeDone] = useState(false);
  const [curtainUp, setCurtainUp] = useState(false);
  const revealStartedRef = useRef(false);

  useLayoutEffect(() => {
    if (!shouldRenderPreloader) {
      if (phase !== 'done') {
        setPhase('done');
      }
      return;
    }
    if (phase === 'done' && !revealStartedRef.current) {
      setPhase('scrambling');
    }
  }, [shouldRenderPreloader, phase, setPhase]);

  useEffect(() => {
    if (!shouldRenderPreloader) {
      return;
    }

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
    const scrambleDelay = 500;
    const decodeDuration = 1900;
    const typeSchedule = buildAbruptTypeSchedule(TAGLINE_TEXT, scrambleDelay + 360);
    const totalTypeEnd = typeSchedule[typeSchedule.length - 1] ?? scrambleDelay + 1800;
    let frameId = 0;

    const step = (now: number) => {
      const elapsed = now - startTime;
      const scrambleElapsed = Math.max(0, elapsed - scrambleDelay);
      const progress = Math.min(1, scrambleElapsed / decodeDuration);

      if (elapsed >= scrambleDelay) {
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
      }

      let typed = 0;
      while (typed < typeSchedule.length && elapsed >= typeSchedule[typed]) {
        typed++;
      }
      setTypedCount(typed);

      if (progress < 1 || elapsed < totalTypeEnd) {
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
    if (!shouldRenderPreloader || !decodeDone || !initialized || revealStartedRef.current) {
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
  }, [shouldRenderPreloader, decodeDone, initialized, setPhase]);

  if (!shouldRenderPreloader || phase === 'done') {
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
      {/* Minimalistic technical pattern backdrop on plain white */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* Architectural grid faded softly around center */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(79, 70, 229, 0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(79, 70, 229, 0.14) 1px, transparent 1px)',
            backgroundSize: '64px 64px',
            maskImage: 'radial-gradient(circle at 50% 50%, transparent 12%, black 68%)',
            WebkitMaskImage: 'radial-gradient(circle at 50% 50%, transparent 12%, black 68%)',
          }}
        />

        {/* Top-left concentric arcs */}
        <svg
          className="absolute -top-12 -left-12 w-80 h-80 sm:w-[440px] sm:h-[440px]"
          viewBox="0 0 400 400"
          fill="none"
        >
          <circle cx="40" cy="40" r="190" stroke="#12165c" strokeOpacity="0.18" strokeWidth="1.25" />
          <circle cx="40" cy="40" r="225" stroke="#4F46E5" strokeOpacity="0.3" strokeWidth="1.5" />
          <circle cx="40" cy="40" r="260" stroke="#12165c" strokeOpacity="0.16" strokeWidth="1.25" />
          <circle cx="40" cy="40" r="295" stroke="#4F46E5" strokeOpacity="0.12" strokeWidth="1" />
        </svg>

        {/* Bottom-right concentric arcs */}
        <svg
          className="absolute -bottom-12 -right-12 w-80 h-80 sm:w-[440px] sm:h-[440px]"
          viewBox="0 0 400 400"
          fill="none"
        >
          <circle cx="360" cy="360" r="190" stroke="#12165c" strokeOpacity="0.18" strokeWidth="1.25" />
          <circle cx="360" cy="360" r="225" stroke="#4F46E5" strokeOpacity="0.3" strokeWidth="1.5" />
          <circle cx="360" cy="360" r="260" stroke="#12165c" strokeOpacity="0.16" strokeWidth="1.25" />
          <circle cx="360" cy="360" r="295" stroke="#4F46E5" strokeOpacity="0.12" strokeWidth="1" />
        </svg>

        {/* Top-right 5x3 dot grid */}
        <svg className="absolute top-12 right-12 sm:top-16 sm:right-20 w-24 h-14" viewBox="0 0 100 56" fill="none">
          {[0, 1, 2].map((row) =>
            [0, 1, 2, 3, 4].map((col) => (
              <circle
                key={`tr-${row}-${col}`}
                cx={8 + col * 21}
                cy={8 + row * 20}
                r="2.3"
                fill="#4F46E5"
                fillOpacity="0.45"
              />
            ))
          )}
        </svg>

        {/* Bottom-left 5x3 dot grid */}
        <svg className="absolute bottom-12 left-12 sm:bottom-16 sm:left-20 w-24 h-14" viewBox="0 0 100 56" fill="none">
          {[0, 1, 2].map((row) =>
            [0, 1, 2, 3, 4].map((col) => (
              <circle
                key={`bl-${row}-${col}`}
                cx={8 + col * 21}
                cy={8 + row * 20}
                r="2.3"
                fill="#4F46E5"
                fillOpacity="0.45"
              />
            ))
          )}
        </svg>

        {/* Peripheral hairline accents */}
        <div
          className="hidden sm:block absolute top-[19%] right-[28%] w-40 h-[2px] rounded-full"
          style={{ background: 'linear-gradient(90deg, transparent, rgba(79,70,229,0.65), transparent)' }}
        />
        <div
          className="hidden sm:block absolute top-[48%] left-[4%] w-28 h-[2px] rounded-full"
          style={{ background: 'linear-gradient(90deg, rgba(79,70,229,0.65), transparent)' }}
        />
        <div
          className="hidden sm:block absolute bottom-[22%] right-[19%] w-32 h-[2px] rounded-full"
          style={{ background: 'linear-gradient(90deg, transparent, rgba(79,70,229,0.58), transparent)' }}
        />
      </div>

      <div className="relative z-10 flex flex-col items-center justify-center text-center px-4 max-w-full">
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
            const isAccent = idx >= 4;
            return (
              <span
                key={idx}
                className={`inline-block text-center ${
                  isPeriod ? 'w-[0.32em]' : 'w-[0.6em]'
                } ${isAccent ? 'text-[#12165c]' : 'text-[#0F172A]'}`}
              >
                {char}
              </span>
            );
          })}
        </div>

        <p
          data-testid="prepos-tagline-typewriter"
          className="mt-10 sm:mt-14 min-h-[1.75rem] text-sm sm:text-base font-sans font-semibold tracking-[0.22em] uppercase text-[#12165c]"
        >
          <span>{typedTagline}</span>
          {typedCount > 0 && (
            <span
              aria-hidden="true"
              className={`inline-block w-[2px] h-[1.1em] ml-1 align-middle bg-[#12165c] ${
                isTyping ? 'opacity-100' : 'animate-pulse'
              }`}
            />
          )}
        </p>
      </div>
    </div>
  );
}
