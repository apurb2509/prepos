import { create } from 'zustand';
import { api, ensureCsrfToken, setCsrfToken } from '../services/api';
import { useToastStore } from './toastStore';
import type { User, UserProfile, UserSettings } from '../types';

interface AuthState {
  user: User | null;
  profile: UserProfile | null;
  settings: UserSettings | null;
  initialized: boolean;
  isLoading: boolean;
  setSessionData: (payload: {
    user: User;
    profile?: UserProfile | null;
    settings?: UserSettings | null;
    token?: string;
    csrf_token?: string;
  }) => void;
  fetchMe: () => Promise<void>;
  logout: () => Promise<void>;
  clearAuth: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  profile: null,
  settings: null,
  initialized: false,
  isLoading: false,

  setSessionData: ({ user, profile = null, settings = null, token, csrf_token }) => {
    if (token) {
      localStorage.setItem('prepos_token', token);
    }
    if (csrf_token) {
      setCsrfToken(csrf_token);
    }
    set({ user, profile, settings, initialized: true });
  },

  fetchMe: async () => {
    set({ isLoading: true });
    try {
      await ensureCsrfToken();
      const res = await api.get('/auth/me');
      const data = res.data?.data;
      if (data?.csrf_token) {
        setCsrfToken(data.csrf_token);
      }
      set({
        user: data?.user ?? null,
        profile: data?.profile ?? null,
        settings: data?.settings ?? null,
        initialized: true,
        isLoading: false,
      });
    } catch {
      localStorage.removeItem('prepos_token');
      set({ user: null, profile: null, settings: null, initialized: true, isLoading: false });
    }
  },

  logout: async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore network failure on logout
    } finally {
      localStorage.removeItem('prepos_token');
      setCsrfToken(null);
      set({ user: null, profile: null, settings: null, initialized: true });
      useToastStore.getState().push({
        variant: 'success',
        title: 'Successfully logged out',
        description: 'See you next session!',
      });
    }
  },

  clearAuth: () => {
    localStorage.removeItem('prepos_token');
    setCsrfToken(null);
    set({ user: null, profile: null, settings: null, initialized: true });
  },
}));

