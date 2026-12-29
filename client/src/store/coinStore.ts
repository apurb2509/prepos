import { create } from 'zustand';
import { api } from '../services/api';

export interface CoinAwardEvent {
  id: string;
  amount: number;
  category: string;
  reason: string;
}

export interface PosCoinsPayload {
  balance?: number;
  newly_awarded?: Array<{
    amount: number;
    category: string;
    reason: string;
    balance?: number;
  }>;
}

interface CoinState {
  balance: number;
  loaded: boolean;
  awards: CoinAwardEvent[];
  miloMood: 'idle' | 'cheering' | 'sad';
  setBalance: (balance: number) => void;
  triggerMiloMood: (mood: 'cheering' | 'sad', durationMs?: number) => void;
  pushAward: (amount: number, reason: string, category?: string) => void;
  dismissAward: (id: string) => void;
  syncFromPayload: (payload?: PosCoinsPayload | null) => void;
  fetchBalance: () => Promise<void>;
}

let miloResetTimer: number | null = null;

export const useCoinStore = create<CoinState>((set, get) => ({
  balance: 0,
  loaded: false,
  awards: [],
  miloMood: 'idle',

  setBalance: (balance) => set({ balance, loaded: true }),

  triggerMiloMood: (mood, durationMs = 3200) => {
    if (miloResetTimer !== null) {
      window.clearTimeout(miloResetTimer);
    }
    set({ miloMood: mood });
    miloResetTimer = window.setTimeout(() => {
      miloResetTimer = null;
      set({ miloMood: 'idle' });
    }, durationMs);
  },

  pushAward: (amount, reason, category = 'reward') => {
    if (amount === 0) return;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({
      awards: [...state.awards, { id, amount, category, reason }],
    }));

    get().triggerMiloMood(amount > 0 ? 'cheering' : 'sad');

    window.setTimeout(() => {
      get().dismissAward(id);
    }, 3400);
  },

  dismissAward: (id) =>
    set((state) => ({
      awards: state.awards.filter((a) => a.id !== id),
    })),

  syncFromPayload: (payload) => {
    if (!payload) return;
    if (typeof payload.balance === 'number') {
      set({ balance: payload.balance, loaded: true });
    }
    const items = Array.isArray(payload.newly_awarded) ? payload.newly_awarded : [];
    for (const item of items) {
      if (item && typeof item.amount === 'number' && item.amount !== 0) {
        get().pushAward(item.amount, item.reason, item.category);
      }
    }
  },

  fetchBalance: async () => {
    try {
      const res = await api.get<{
        success: boolean;
        data: { balance: number; newly_awarded?: PosCoinsPayload['newly_awarded'] };
      }>('/coins');
      get().syncFromPayload(res.data?.data);
    } catch {
      // Ignore quietly in offline/test environments
    }
  },
}));

