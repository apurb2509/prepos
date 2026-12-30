import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useThemeStore } from '../../store/themeStore';

const INTERACTIVE_FOCUS_SELECTOR =
  "a, button, [role='button'], input, textarea, select, summary";
const NO_INVERT_SELECTOR = '[data-cursor="no-invert"]';
const SPOTLIGHT_SELECTOR =
  "a, button, [role='button'], summary, h1, h2, h3, h4, img, svg, .hover-this, .hover-brown, .hover-accent, [data-cursor='spotlight'], [data-testid^='metric-card-'], [data-testid='home-welcome-banner'], [data-testid='milo-mascot']";
const ACCENT_SELECTOR = 'input, textarea, select, [data-cursor="accent"]';

function getThemeCursorPalette(theme: 'light' | 'dark') {
  if (theme === 'dark') {
    return {
      dotFill: '#818CF8',
      ringBgDefault: 'rgba(129, 140, 248, 0.12)',
      ringBorderDefault: 'rgba(199, 210, 254, 0.56)',
      ringBgSpotlight: 'rgba(129, 140, 248, 0.18)',
      ringBorderSpotlight: 'rgba(165, 180, 252, 0.65)',
      ringBgAccent: 'rgba(129, 140, 248, 0.08)',
      ringBorderAccent: '#818CF8',
    };
  }
  return {
    dotFill: '#3730A3',
    ringBgDefault: 'rgba(55, 48, 163, 0.10)',
    ringBorderDefault: 'rgba(55, 48, 163, 0.50)',
    ringBgSpotlight: 'rgba(55, 48, 163, 0.16)',
    ringBorderSpotlight: 'rgba(55, 48, 163, 0.60)',
    ringBgAccent: 'rgba(55, 48, 163, 0.06)',
    ringBorderAccent: '#3730A3',
  };
}

export function Cursor() {
  const bigRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const resolvedTheme = useThemeStore((s) => s.resolved);
  const paletteRef = useRef(getThemeCursorPalette(resolvedTheme));
  const hoverModeRef = useRef<'default' | 'spotlight' | 'accent' | 'no-invert'>('default');

  // Keep theme colors synced cleanly on Light/Dark switch
  useEffect(() => {
    const palette = getThemeCursorPalette(resolvedTheme);
    paletteRef.current = palette;

    const bigEl = bigRef.current;
    const dotEl = dotRef.current;
    if (!bigEl || !dotEl) return;

    gsap.to(dotEl, {
      backgroundColor: palette.dotFill,
      duration: 0.25,
      ease: 'power2.out',
    });

    if (hoverModeRef.current === 'spotlight') {
      gsap.to(bigEl, {
        backgroundColor: palette.ringBgSpotlight,
        borderColor: palette.ringBorderSpotlight,
        duration: 0.25,
        ease: 'power2.out',
      });
    } else if (hoverModeRef.current === 'accent' || hoverModeRef.current === 'no-invert') {
      gsap.to(bigEl, {
        backgroundColor: hoverModeRef.current === 'no-invert' ? 'transparent' : palette.ringBgAccent,
        borderColor: palette.ringBorderAccent,
        duration: 0.25,
        ease: 'power2.out',
      });
    } else {
      gsap.to(bigEl, {
        backgroundColor: palette.ringBgDefault,
        borderColor: palette.ringBorderDefault,
        duration: 0.25,
        ease: 'power2.out',
      });
    }
  }, [resolvedTheme]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const finePointer =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: fine)').matches
        : false;

    if (!finePointer) {
      document.body.style.cursor = '';
      return undefined;
    }

    const bigEl = bigRef.current;
    const dotEl = dotRef.current;
    if (!bigEl || !dotEl) return undefined;

    const palette = paletteRef.current;
    document.body.style.cursor = 'none';

    gsap.set([bigEl, dotEl], {
      xPercent: -50,
      yPercent: -50,
      scale: 1,
      opacity: 1,
    });
    gsap.set(bigEl, {
      borderColor: palette.ringBorderDefault,
      backgroundColor: palette.ringBgDefault,
    });
    bigEl.setAttribute('data-mode', 'default');
    gsap.set(dotEl, {
      backgroundColor: palette.dotFill,
    });

    let blurTimer: number | null = null;

    const moveTo = (clientX: number, clientY: number) => {
      gsap.to(dotEl, {
        x: clientX,
        y: clientY,
        duration: 0.08,
        ease: 'power2.out',
        overwrite: 'auto',
      });
      gsap.to(bigEl, {
        x: clientX,
        y: clientY,
        duration: 0.22,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    };

    const isOverNoInvert = (
      clientX: number | null,
      clientY: number | null,
      target: Element | null
    ): boolean => {
      if (target?.closest?.(NO_INVERT_SELECTOR)) return true;
      if (clientX === null || clientY === null) return false;
      const nodes = document.querySelectorAll('[data-pfp-no-invert]');
      const pad = 18;
      for (let i = 0; i < nodes.length; i++) {
        const rect = nodes[i].getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        if (
          clientX >= rect.left - pad &&
          clientX <= rect.right + pad &&
          clientY >= rect.top - pad &&
          clientY <= rect.bottom + pad
        ) {
          return true;
        }
      }
      return false;
    };

    const syncModeFromElement = (
      target: Element | null,
      clientX: number | null = null,
      clientY: number | null = null
    ) => {
      if (isOverNoInvert(clientX, clientY, target)) {
        if (hoverModeRef.current !== 'no-invert') setHoverMode('no-invert');
        return;
      }
      if (!target?.closest) return;
      if (target.closest(SPOTLIGHT_SELECTOR)) {
        if (hoverModeRef.current !== 'spotlight') setHoverMode('spotlight');
      } else if (target.closest(ACCENT_SELECTOR)) {
        if (hoverModeRef.current !== 'accent') setHoverMode('accent');
      } else if (hoverModeRef.current !== 'default') {
        setHoverMode('default');
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      gsap.set([bigEl, dotEl], { opacity: 1 });
      moveTo(e.clientX, e.clientY);
      const under =
        typeof document.elementFromPoint === 'function'
          ? document.elementFromPoint(e.clientX, e.clientY)
          : (e.target as Element | null);
      syncModeFromElement(under, e.clientX, e.clientY);
    };

    const setHoverMode = (mode: 'default' | 'spotlight' | 'accent' | 'no-invert') => {
      const pal = paletteRef.current;
      hoverModeRef.current = mode;
      bigEl.setAttribute('data-mode', mode);

      if (mode === 'no-invert') {
        bigEl.style.backdropFilter = 'none';
        (bigEl.style as CSSStyleDeclaration & { webkitBackdropFilter?: string }).webkitBackdropFilter = 'none';
        gsap.to(bigEl, {
          scale: 1.5,
          backgroundColor: 'transparent',
          borderColor: pal.ringBorderAccent,
          duration: 0.2,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      } else if (mode === 'spotlight') {
        bigEl.style.backdropFilter = '';
        (bigEl.style as CSSStyleDeclaration & { webkitBackdropFilter?: string }).webkitBackdropFilter = '';
        gsap.to(bigEl, {
          scale: 1.85,
          backgroundColor: pal.ringBgSpotlight,
          borderColor: pal.ringBorderSpotlight,
          duration: 0.2,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      } else if (mode === 'accent') {
        bigEl.style.backdropFilter = '';
        (bigEl.style as CSSStyleDeclaration & { webkitBackdropFilter?: string }).webkitBackdropFilter = '';
        gsap.to(bigEl, {
          scale: 1.35,
          backgroundColor: pal.ringBgAccent,
          borderColor: pal.ringBorderAccent,
          duration: 0.2,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      } else {
        bigEl.style.backdropFilter = '';
        (bigEl.style as CSSStyleDeclaration & { webkitBackdropFilter?: string }).webkitBackdropFilter = '';
        gsap.to(bigEl, {
          scale: 1,
          backgroundColor: pal.ringBgDefault,
          borderColor: pal.ringBorderDefault,
          duration: 0.2,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      }
    };

    const onPointerOver = (e: PointerEvent) => {
      const target = e.target as Element | null;
      if (isOverNoInvert(e.clientX, e.clientY, target)) {
        setHoverMode('no-invert');
        return;
      }
      if (!target?.closest) return;

      if (target.closest(SPOTLIGHT_SELECTOR)) {
        setHoverMode('spotlight');
      } else if (target.closest(ACCENT_SELECTOR)) {
        setHoverMode('accent');
      } else {
        setHoverMode('default');
      }
    };

    const onPointerOut = (e: PointerEvent) => {
      const target = e.target as Element | null;
      const related = e.relatedTarget as Element | null;
      if (isOverNoInvert(e.clientX, e.clientY, related)) {
        setHoverMode('no-invert');
        return;
      }
      if (!target?.closest) return;

      const leftNoInvert = target.closest(NO_INVERT_SELECTOR);
      if (leftNoInvert && (!related?.closest || !related.closest(NO_INVERT_SELECTOR))) {
        if (related?.closest?.(SPOTLIGHT_SELECTOR)) {
          setHoverMode('spotlight');
        } else if (related?.closest?.(ACCENT_SELECTOR)) {
          setHoverMode('accent');
        } else {
          setHoverMode('default');
        }
        return;
      }

      const leftSpotlight = target.closest(SPOTLIGHT_SELECTOR);
      if (leftSpotlight && (!related?.closest || !related.closest(SPOTLIGHT_SELECTOR))) {
        if (related?.closest?.(ACCENT_SELECTOR)) {
          setHoverMode('accent');
        } else {
          setHoverMode('default');
        }
        return;
      }

      const leftAccent = target.closest(ACCENT_SELECTOR);
      if (leftAccent && (!related?.closest || !related.closest(ACCENT_SELECTOR))) {
        setHoverMode('default');
      }
    };

    const onMouseDown = () => {
      gsap.to(bigEl, {
        scale: 0.72,
        duration: 0.12,
        ease: 'power2.out',
      });
      gsap.to(dotEl, {
        scale: 0.5,
        duration: 0.08,
        ease: 'power2.out',
      });
    };

    const onMouseUp = () => {
      const restScale =
        hoverModeRef.current === 'spotlight'
          ? 1.85
          : hoverModeRef.current === 'accent'
            ? 1.35
            : hoverModeRef.current === 'no-invert'
              ? 1.5
              : 1;
      gsap.to(bigEl, {
        scale: restScale,
        duration: 0.18,
        ease: 'power2.out',
      });
      gsap.to(dotEl, {
        scale: 1,
        duration: 0.12,
        ease: 'power2.out',
      });
    };

    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as Element | null;
      if (target?.closest?.(INTERACTIVE_FOCUS_SELECTOR)) {
        gsap.set([bigEl, dotEl], { opacity: 1 });
        document.body.style.cursor = 'none';
      }
    };

    const onWindowBlur = () => {
      if (document.activeElement?.tagName === 'IFRAME') return;

      gsap.set([bigEl, dotEl], { opacity: 0 });
      document.body.style.cursor = '';
      if (blurTimer !== null) {
        window.clearTimeout(blurTimer);
      }
      blurTimer = window.setTimeout(() => {
        gsap.set([bigEl, dotEl], { opacity: 1 });
        document.body.style.cursor = 'none';
        blurTimer = null;
      }, 220);
    };

    const onIframeCursorMessage = (ev: MessageEvent) => {
      const d = ev.data;
      if (!d || typeof d.type !== 'string') return;
      if (d.type === 'prepos-iframe-cursor') {
        const iframes = document.querySelectorAll('iframe');
        for (const frame of Array.from(iframes)) {
          if (frame.contentWindow === ev.source) {
            const rect = frame.getBoundingClientRect();
            gsap.set([bigEl, dotEl], { opacity: 1 });
            moveTo(rect.left + Number(d.clientX || 0), rect.top + Number(d.clientY || 0));
            break;
          }
        }
      } else if (d.type === 'prepos-iframe-cursor-down') {
        onMouseDown();
      } else if (d.type === 'prepos-iframe-cursor-up') {
        onMouseUp();
      }
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('pointerover', onPointerOver, true);
    window.addEventListener('pointerout', onPointerOut, true);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('focusin', onFocusIn);
    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('message', onIframeCursorMessage);

    return () => {
      if (blurTimer !== null) {
        window.clearTimeout(blurTimer);
      }
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('pointerover', onPointerOver, true);
      window.removeEventListener('pointerout', onPointerOut, true);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('focusin', onFocusIn);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('message', onIframeCursorMessage);
      document.body.style.cursor = '';
      gsap.killTweensOf([bigEl, dotEl]);
    };
  }, []);

  return (
    <>
      <div
        ref={bigRef}
        data-testid="custom-cursor-ring"
        data-mode="default"
        aria-hidden="true"
        className="prepos-cursor-ring hidden md:inline-block fixed top-0 left-0 w-[30px] h-[30px] rounded-full border pointer-events-none z-[9999] will-change-transform"
        style={{
          backgroundColor: 'transparent',
          transform: 'translate(-50%, -50%) scale(1)',
        }}
      />
      <div
        ref={dotRef}
        data-testid="custom-cursor-dot"
        aria-hidden="true"
        className="hidden md:inline-block fixed top-0 left-0 w-[5px] h-[5px] rounded-full pointer-events-none z-[10000] will-change-transform"
        style={{
          transform: 'translate(-50%, -50%)',
        }}
      />
    </>
  );
}
