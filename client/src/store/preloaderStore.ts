import { matchPath } from 'react-router-dom';
import { create } from 'zustand';

export type PreloaderPhase = 'scrambling' | 'docking' | 'fading' | 'done';

export const KNOWN_APP_ROUTES = [
  '/',
  '/login',
  '/register',
  '/forgot-password',
  '/home',
  '/dashboard',
  '/coins',
  '/profile/:username',
  '/settings',
  '/dsa',
  '/dsa/solve/:questionId',
  '/dsabootcampcourse/rules',
  '/terms-and-conditions',
  '/planner',
  '/exams',
  '/contests',
  '/calendar',
  '/cs-fundamentals',
  '/placement',
  '/habits',
  '/journal',
  '/knowledge-base',
  '/analytics',
  '/notifications',
] as const;

export function isKnownAppRoute(pathname: string): boolean {
  return KNOWN_APP_ROUTES.some((pattern) =>
    Boolean(matchPath({ path: pattern, end: true }, pathname))
  );
}

export function isSiteReload(): boolean {
  if (typeof window === 'undefined' || typeof performance === 'undefined') {
    return false;
  }
  const navEntries = performance.getEntriesByType?.('navigation') as
    | PerformanceNavigationTiming[]
    | undefined;
  return navEntries?.[0]?.type === 'reload';
}

export function shouldActivatePreloader(): boolean {
  if (typeof window === 'undefined') return false;
  return isSiteReload() && isKnownAppRoute(window.location.pathname);
}

interface PreloaderState {
  phase: PreloaderPhase;
  setPhase: (phase: PreloaderPhase) => void;
}

export const usePreloaderStore = create<PreloaderState>((set) => ({
  phase: shouldActivatePreloader() ? 'scrambling' : 'done',
  setPhase: (phase) => set({ phase }),
}));

