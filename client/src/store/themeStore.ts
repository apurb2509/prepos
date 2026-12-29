import { create } from 'zustand';
import type { ThemePreference } from '../types';

interface ThemeState {
  preference: ThemePreference;
  resolved: 'light' | 'dark';
  setTheme: (pref: ThemePreference) => void;
  applyTheme: () => void;
}

function resolveTheme(pref: ThemePreference): 'light' | 'dark' {
  if (pref === 'system') {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }
  return pref;
}

const storedPref = (typeof localStorage !== 'undefined'
  ? (localStorage.getItem('prepos_theme') as ThemePreference | null)
  : null) || 'dark';

export const useThemeStore = create<ThemeState>((set, get) => ({
  preference: storedPref,
  resolved: resolveTheme(storedPref),

  setTheme: (pref) => {
    localStorage.setItem('prepos_theme', pref);
    const resolved = resolveTheme(pref);
    document.documentElement.classList.toggle('dark', resolved === 'dark');
    set({ preference: pref, resolved });
  },

  applyTheme: () => {
    const { preference } = get();
    const resolved = resolveTheme(preference);
    document.documentElement.classList.toggle('dark', resolved === 'dark');
    set({ resolved });
  },
}));

