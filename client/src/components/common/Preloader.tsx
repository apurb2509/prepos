import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useAuthStore } from '../../store/authStore';
import { usePreloaderStore } from '../../store/preloaderStore';
import { BrandLogo } from './BrandLogo';

const TARGET_TEXT = 'PrepOS';
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@#$%&*+=-/<>';

export function Preloader() {
  const { user, initialized } = useAuthStore();
  const { phase, setPhase } = usePreloaderStore();

  const [displayText, setDisplayText] = useState('######');
  const [scrambleComplete, setScrambleComplete] = useState(false);
  const [dockTransform, setDockTransform] = useState<{ x: number; y: number; scale: number } | null>(null);

  const lockupRef = useRef<HTMLDivElement | null>(null);
  const startedTransitionRef = useRef(false);

  useLayoutEffect(() => {
    setPhase('scrambling');
  }, [setPhase]);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setDisplayText(TARGET_TEXT);
      setScrambleComplete(true);
      return;
    }

    const startTime = performance.now();
    const totalDuration = 1150;
    let frameId = 0;

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / totalDuration);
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
        setScrambleComplete(true);
      }
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, []);

  useEffect(() => {
    if (!scrambleComplete || !initialized || startedTransitionRef.current) {
      return;
    }
    startedTransitionRef.current = true;

    const pauseTimer = window.setTimeout(() => {
      if (user) {
        setPhase('fading');
        window.setTimeout(() => setPhase('done'), 460);
        return;
      }

      const anchor = document.querySelector<HTMLElement>('[data-prepos-brand-anchor]');
      const lockup = lockupRef.current;

      if (anchor && lockup) {
        const anchorRect = anchor.getBoundingClientRect();
        const lockupRect = lockup.getBoundingClientRect();
        const anchorCx = anchorRect.left + anchorRect.width / 2;
        const anchorCy = anchorRect.top + anchorRect.height / 2;
        const lockupCx = lockupRect.left + lockupRect.width / 2;
        const lockupCy = lockupRect.top + lockupRect.height / 2;

        const scale = lockupRect.height > 0 ? Math.min(1, anchorRect.height / lockupRect.height) : 0.85;
        setDockTransform({
          x: anchorCx - lockupCx,
          y: anchorCy - lockupCy,
          scale,
        });
        setPhase('docking');
        window.setTimeout(() => setPhase('done'), 580);
      } else {
        setPhase('fading');
        window.setTimeout(() => setPhase('done'), 420);
      }
    }, 180);

    return () => window.clearTimeout(pauseTimer);
  }, [initialized, scrambleComplete, setPhase, user]);

  if (phase === 'done') {
    return null;
  }

  const isDocking = phase === 'docking';
  const isFading = phase === 'fading';

  return (
    <div
      data-testid="prepos-preloader"
      aria-live="polite"
      className={`fixed inset-0 z-50 flex items-center justify-center transition-opacity duration-500 ease-out ${
        isFading ? 'opacity-0 pointer-events-none' : isDocking ? 'pointer-events-none' : ''
      }`}
    >
      {/* Dark-theme gradient background that fades away when docking onto login */}
      <div
        className={`absolute inset-0 transition-opacity duration-500 ease-out ${
          isDocking ? 'opacity-0' : 'opacity-100'
        }`}
        style={{
          background:
            'radial-gradient(circle at 20% 20%, rgba(99, 139, 255, 0.24), transparent 45%), radial-gradient(circle at 80% 75%, rgba(34, 197, 94, 0.14), transparent 45%), linear-gradient(135deg, #070B14 0%, #0B1120 48%, #151F30 100%)',
        }}
      />

      {/* Side-by-side scramble-decode brand lockup */}
      <div
        ref={lockupRef}
        className="relative z-10 flex flex-col items-center gap-3 transition-transform duration-500 ease-out"
        style={
          isDocking && dockTransform
            ? {
                transform: `translate3d(${dockTransform.x}px, ${dockTransform.y}px, 0) scale(${dockTransform.scale})`,
              }
            : undefined
        }
      >
        <BrandLogo size="lg" text={displayText} forceDarkText={!isDocking} />

        <p
          className={`text-xs font-mono tracking-[0.25em] uppercase text-[#8B9BB8] transition-opacity duration-200 ${
            isDocking || isFading ? 'opacity-0' : 'opacity-100'
          }`}
        >
          {scrambleComplete ? 'Workspace Ready' : 'Decoding Workspace'}
        </p>
      </div>
    </div>
  );
}

