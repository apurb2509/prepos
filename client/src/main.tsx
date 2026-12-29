import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './styles/index.css';
import { useToastStore } from './store/toastStore';

const updateSW = registerSW({
  onNeedRefresh() {
    useToastStore.getState().push({
      variant: 'info',
      title: 'PrepOS update ready',
      description: 'Reload the app to switch to the latest version.',
    });
    void updateSW(true);
  },
  onOfflineReady() {
    useToastStore.getState().push({
      variant: 'success',
      title: 'Offline shell ready',
      description: 'PrepOS is cached for offline access.',
    });
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

