import { Menu, Moon, Sun, Monitor, LogOut, WifiOff, RefreshCw } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import { useOfflineStore } from '../../store/offlineStore';

interface TopBarProps {
  onMenuClick: () => void;
}

export function TopBar({ onMenuClick }: TopBarProps) {
  const { user, logout } = useAuthStore();
  const { preference, setTheme } = useThemeStore();
  const { isOnline, queue } = useOfflineStore();

  const cycleTheme = () => {
    const order: Array<'dark' | 'light' | 'system'> = ['dark', 'light', 'system'];
    const idx = order.indexOf(preference);
    setTheme(order[(idx + 1) % order.length]);
  };

  const ThemeIcon = preference === 'dark' ? Moon : preference === 'light' ? Sun : Monitor;

  return (
    <header className="h-16 bg-sidebar border-b border-subtle px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="lg:hidden p-2 rounded-xl border border-subtle text-muted hover:text-main"
          aria-label="Open navigation menu"
        >
          <Menu className="w-4 h-4" />
        </button>

        {!isOnline && (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-warning/15 text-warning text-xs font-medium">
            <WifiOff className="w-3.5 h-3.5" />
            <span>Offline mode ({queue.length} pending)</span>
          </div>
        )}

        {isOnline && queue.length > 0 && (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/15 text-primary text-xs font-medium">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            <span>Syncing {queue.length} offline item(s)...</span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={cycleTheme}
          title={`Theme: ${preference} (click to switch)`}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-subtle text-xs font-medium text-muted hover:text-main hover:bg-app"
        >
          <ThemeIcon className="w-3.5 h-3.5" />
          <span className="capitalize hidden sm:inline">{preference}</span>
        </button>

        {user && (
          <div className="flex items-center gap-2.5 pl-2 border-l border-subtle">
            <div className="w-8 h-8 rounded-full bg-primary/15 text-primary flex items-center justify-center text-xs font-semibold">
              {user.full_name.slice(0, 2).toUpperCase()}
            </div>
            <div className="hidden sm:block text-left">
              <p className="text-xs font-medium text-main leading-tight">{user.full_name}</p>
              <p className="text-[11px] text-muted leading-tight">@{user.username}</p>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="p-2 rounded-xl text-muted hover:text-error hover:bg-error/10"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}

