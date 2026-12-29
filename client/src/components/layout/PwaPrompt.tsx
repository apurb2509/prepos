import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { Button } from '../common/Button';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PwaPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (!deferredPrompt || dismissed) return null;

  const handleInstall = async () => {
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-primary/10 border border-primary/25">
      <div className="flex items-center gap-2.5 text-sm">
        <Download className="w-4 h-4 text-primary shrink-0" />
        <span className="text-main font-medium">Install PrepOS as an app</span>
        <span className="text-muted text-xs hidden sm:inline">
          Access your offline study checklist and notes from your desktop or home screen.
        </span>
      </div>
      <div className="flex items-center gap-2">
        <Button size="sm" onClick={() => void handleInstall()}>
          Install App
        </Button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="p-1.5 text-muted hover:text-main"
          aria-label="Dismiss install banner"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

