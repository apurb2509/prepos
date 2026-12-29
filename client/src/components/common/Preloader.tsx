import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useAuthStore } from '../../store/authStore';
import { usePreloaderStore } from '../../store/preloaderStore';
import { BrandLogo } from './BrandLogo';

const TARGET_TEXT = 'PrepOS';
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@#$%&*+=-/<>';

type MotionStage = 'enter' | 'center' | 'exit';

export function Preloader() {
  const { initialized } = useAuthStore();
  const { phase, setPhase } = usePreloaderStore();

  const [displayText, setDisplayText] = useState('######');
  const [motionStage, setMotionStage] = useState<MotionStage>('enter');
  const [decodeDone, setDecodeDone] = useState(false);
  const exitStartedRef = useRef(false);

  useLayoutEffect(() => {
    setPhase('scrambling');
  }, [setPhase]);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setMotionStage('center');
      setDisplayText(TARGET_TEXT);
      setDecodeDone(true);
      return;
    }

    // Step 1: Enter from left while shrinking slightly then swelling into center
    const centerTimer = window.setTimeout(() => {
      setMotionStage('center');
    }, 60);

    // Step 2: Scramble-decode into "PrepOS" once arriving & settling in center
    const startTime = performance.now();
    const enterDelay = 450;
    const decodeDuration = 1750;
    let frameId = 0;

    const step = (now: number) => {
      const elapsed = Math.max(0, now - startTime - enterDelay);
      const progress = Math.min(1, elapsed / decodeDuration);
      const lockedCount = Math.floor(progress * TARGET_TEXT.length);

      let next = '';
      for (let i = 0; i < TARGET_TEXT.length; i++) {
        if (i < lockedCount) {
          next += TARGET_TEXT[i];
        } else {
          next += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        }
      }
      setDisplayText(next);

      if (progress < 1) {
        frameId = requestAnimationFrame(step);
      } else {
        setDisplayText(TARGET_TEXT);
        setDecodeDone(true);
      }
    };

    frameId = requestAnimationFrame(step);
    return () => {
      window.clearTimeout(centerTimer);
      cancelAnimationFrame(frameId);
    };
  }, []);

  useEffect(() => {
    if (!decodeDone || !initialized || exitStartedRef.current) {
      return;
    }
    exitStartedRef.current = true;

    // Hold centered on "PrepOS" for ~1.1s, then slide right to disappear while fading gradient
    const holdTimer = window.setTimeout(() => {
      setMotionStage('exit');
      setPhase('fading');

      window.setTimeout(() => {
        setPhase('done');
      }, 750);
    }, 1100);

    return () => window.clearTimeout(holdTimer);
  }, [decodeDone, initialized, setPhase]);

  if (phase === 'done') {
    return null;
  }

  const isExiting = motionStage === 'exit';
  const isEntering = motionStage === 'enter';

  return (
    <div
      data-testid="prepos-preloader"
      aria-live="polite"
      className={`fixed inset-0 z-50 flex items-center justify-center overflow-hidden transition-opacity duration-700 ease-out ${
        isExiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Uniform deep indigo-slate gradient backdrop */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(66, 99, 235, 0.28), transparent 56%), linear-gradient(135deg, #070B14 0%, #0B1120 50%, #151F30 100%)',
        }}
      />

      {/* Left-to-center-to-right animated PrepOS lockup with scale curve */}
      <div
        data-motion-stage={motionStage}
        className="relative z-10 flex flex-col items-center gap-3 will-change-transform"
        style={{
          animation:
            motionStage === 'enter'
              ? undefined
              : motionStage === 'center'
                ? 'preposEnterFromLeft 850ms cubic-bezier(0.22, 1, 0.36, 1) forwards'
                : 'preposExitToRight 720ms cubic-bezier(0.55, 0, 0.85, 0.45) forwards',
          transform: isEntering ? 'translate3d(-45vw, 0, 0) scale(1.05)' : undefined,
          opacity: isEntering ? 0 : undefined,
        }}
      >
        <BrandLogo size="lg" text={displayText} variant="dark" />
        <p className="text-xs font-mono tracking-[0.26em] uppercase text-[#8B9BB8]">
          {decodeDone ? 'Prepare · Practice · Perform' : 'Initializing PrepOS'}
        </p>
      </div>
    </div>
  );
}
