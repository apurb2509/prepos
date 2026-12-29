import { create } from 'zustand';
import { api } from '../services/api';

interface PendingAction {
  id: string;
  type: 'add_task' | 'toggle_task';
  payload: Record<string, unknown>;
  createdAt: string;
}

const STORAGE_KEY = 'prepos_offline_queue';

function loadQueue(): PendingAction[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as PendingAction[]) : [];
  } catch {
    return [];
  }
}

interface OfflineState {
  isOnline: boolean;
  queue: PendingAction[];
  setOnline: (online: boolean) => void;
  enqueue: (type: PendingAction['type'], payload: Record<string, unknown>) => void;
  flushQueue: () => Promise<number>;
}

export const useOfflineStore = create<OfflineState>((set, get) => ({
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  queue: typeof localStorage !== 'undefined' ? loadQueue() : [],

  setOnline: (online) => set({ isOnline: online }),

  enqueue: (type, payload) => {
    const item: PendingAction = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      payload,
      createdAt: new Date().toISOString(),
    };
    const next = [...get().queue, item];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    set({ queue: next });
  },

  flushQueue: async () => {
    const items = get().queue;
    if (items.length === 0 || !navigator.onLine) {
      return 0;
    }

    let synced = 0;
    const remaining: PendingAction[] = [];

    for (const item of items) {
      try {
        if (item.type === 'add_task') {
          await api.post('/dashboard/tasks', item.payload);
          synced++;
        } else if (item.type === 'toggle_task') {
          await api.patch(`/dashboard/tasks/${String(item.payload.taskId)}/toggle`);
          synced++;
        }
      } catch {
        remaining.push(item);
      }
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(remaining));
    set({ queue: remaining });
    return synced;
  },
}));

