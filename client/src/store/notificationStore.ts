import { create } from 'zustand';
import { api } from '../services/api';

interface NotificationState {
  unreadCount: number;
  loaded: boolean;
  setUnreadCount: (count: number) => void;
  decrementUnread: () => void;
  clearUnread: () => void;
  fetchUnreadCount: () => Promise<void>;
}

export const useNotificationStore = create<NotificationState>((set) => ({
  unreadCount: 0,
  loaded: false,

  setUnreadCount: (count) => set({ unreadCount: Math.max(0, count), loaded: true }),

  decrementUnread: () =>
    set((state) => ({ unreadCount: Math.max(0, state.unreadCount - 1) })),

  clearUnread: () => set({ unreadCount: 0, loaded: true }),

  fetchUnreadCount: async () => {
    try {
      const res = await api.get<{
        success: boolean;
        data: { unread_count: number };
      }>('/notifications');
      const count = res.data?.data?.unread_count;
      if (typeof count === 'number') {
        set({ unreadCount: Math.max(0, count), loaded: true });
      }
    } catch {
      // Ignore quietly in offline/test environments
    }
  },
}));

