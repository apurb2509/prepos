import { create } from 'zustand';
import type { ThemePreference } from '../types';

interface ThemeState {
  preference: ThemePreference;
  resolved: ThemePreference;
  setTheme: (pref: ThemePreference) => void;
  applyTheme: () => void;
}

function normalizeTheme(raw: string | null | undefined): ThemePreference {
  return raw === 'light' ? 'light' : 'dark';
}

const storedPref: ThemePreference = normalizeTheme(
  typeof localStorage !== 'undefined' ? localStorage.getItem('prepos_theme') : null
);

export const useThemeStore = create<ThemeState>((set, get) => ({
  preference: storedPref,
  resolved: storedPref,

  setTheme: (pref) => {
    const clean = normalizeTheme(pref);
    localStorage.setItem('prepos_theme', clean);
    document.documentElement.classList.toggle('dark', clean === 'dark');
    set({ preference: clean, resolved: clean });
  },

  applyTheme: () => {
    const clean = normalizeTheme(get().preference);
    document.documentElement.classList.toggle('dark', clean === 'dark');
    set({ preference: clean, resolved: clean });
  },
}));
