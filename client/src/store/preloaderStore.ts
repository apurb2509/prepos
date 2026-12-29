import { create } from 'zustand';

export type PreloaderPhase = 'scrambling' | 'docking' | 'fading' | 'done';

interface PreloaderState {
  phase: PreloaderPhase;
  setPhase: (phase: PreloaderPhase) => void;
}

export const usePreloaderStore = create<PreloaderState>((set) => ({
  phase: 'scrambling',
  setPhase: (phase) => set({ phase }),
}));

