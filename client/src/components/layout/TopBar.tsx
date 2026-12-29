import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  BookMarked,
  BookOpen,
  Briefcase,
  Calendar,
  ChevronDown,
  ClipboardCheck,
  Code2,
  Flame,
  LayoutDashboard,
  Library,
  ListTodo,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  Settings,
  Sun,
  Trophy,
  WifiOff,
  X,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import { useOfflineStore } from '../../store/offlineStore';

interface NavItemDef {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
}

interface NavGroupDef {
  key: 'core' | 'preparation' | 'productivity';
  label: string;
  items: NavItemDef[];
}

export const NAVBAR_GROUPS: NavGroupDef[] = [
  {
    key: 'core',
    label: 'Core',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/dsa', label: 'DSA Library', icon: Code2 },
      { to: '/planner', label: 'Question Planner', icon: ListTodo },
      { to: '/exams', label: '3-Day Exams', icon: ClipboardCheck },
      { to: '/contests', label: 'CP Contests', icon: Trophy },
    ],
  },
  {
    key: 'preparation',
    label: 'Preparation',
    items: [
      { to: '/calendar', label: 'Calendar', icon: Calendar },
      { to: '/cs-fundamentals', label: 'CS Fundamentals', icon: BookOpen },
      { to: '/placement', label: 'Placement', icon: Briefcase },
    ],
  },
  {
    key: 'productivity',
    label: 'Productivity',
    items: [
      { to: '/habits', label: 'Habits & Focus', icon: Flame },
      { to: '/journal', label: 'Journal', icon: BookMarked },
      { to: '/knowledge-base', label: 'Knowledge Base', icon: Library },
      { to: '/analytics', label: 'Analytics', icon: BarChart3 },
    ],
  },
];

const ACCOUNT_NAV_ITEMS: NavItemDef[] = [
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/notifications', label: 'Notifications', icon: Bell },
];

const DROPDOWN_ITEM_H = 40;
const LOGOUT_HOLD_MS = 2000;

interface TopBarProps {
  onMenuClick?: () => void;
}

export function TopBar({ onMenuClick }: TopBarProps) {
  const { user, profile, logout } = useAuthStore();
  const { preference, setTheme } = useThemeStore();
  const { isOnline, queue } = useOfflineStore();
  const location = useLocation();

  const [openMenu, setOpenMenu] = useState<'core' | 'preparation' | 'productivity' | 'account' | null>(null);
  const [hoveredDropdownIdx, setHoveredDropdownIdx] = useState<number | null>(null);
  const [hoveredAccountIdx, setHoveredAccountIdx] = useState<number | null>(null);

  const [squashTick, setSquashTick] = useState(0);
  const [pfpModalOpen, setPfpModalOpen] = useState(false);

  const [rememberPassword, setRememberPassword] = useState<boolean>(() => {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem('prepos_remember_password') === 'true';
  });

  // 2-second Hold-to-Logout confirmation state
  const [holdProgress, setHoldProgress] = useState(0);
  const [isHoldingLogout, setIsHoldingLogout] = useState(false);
  const holdTimerRef = useRef<number | null>(null);
  const navContainerRef = useRef<HTMLDivElement | null>(null);

  const isDark = preference === 'dark';

  useEffect(() => {
    setOpenMenu(null);
    setHoveredDropdownIdx(null);
    setHoveredAccountIdx(null);
  }, [location.pathname]);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (navContainerRef.current && !navContainerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
        setHoveredDropdownIdx(null);
        setHoveredAccountIdx(null);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setPfpModalOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current !== null) {
        window.clearInterval(holdTimerRef.current);
      }
    };
  }, []);

  const handleToggleTheme = () => {
    setSquashTick((t) => t + 1);
    setTheme(isDark ? 'light' : 'dark');
  };

  const handleRememberPasswordChange = (checked: boolean) => {
    setRememberPassword(checked);
    localStorage.setItem('prepos_remember_password', checked ? 'true' : 'false');
  };

  const cancelLogoutHold = () => {
    if (holdTimerRef.current !== null) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setIsHoldingLogout(false);
    setHoldProgress(0);
  };

  const startLogoutHold = () => {
    if (holdTimerRef.current !== null) {
      window.clearInterval(holdTimerRef.current);
    }
    const startAt = Date.now();
    setIsHoldingLogout(true);
    setHoldProgress(4);

    holdTimerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - startAt;
      const pct = Math.min(100, Math.round((elapsed / LOGOUT_HOLD_MS) * 100));
      setHoldProgress(pct);
      if (elapsed >= LOGOUT_HOLD_MS) {
        if (holdTimerRef.current !== null) {
          window.clearInterval(holdTimerRef.current);
          holdTimerRef.current = null;
        }
        setIsHoldingLogout(false);
        setHoldProgress(0);
        setOpenMenu(null);
        void logout();
      }
    }, 40);
  };

  const toggleGroupMenu = (key: 'core' | 'preparation' | 'productivity' | 'account') => {
    setHoveredDropdownIdx(null);
    setHoveredAccountIdx(null);
    setOpenMenu((prev) => (prev === key ? null : key));
  };

  const initials = user?.full_name ? user.full_name.slice(0, 2).toUpperCase() : 'PO';

  return (
    <>
      <header
        ref={navContainerRef}
        className="sticky top-0 z-30 h-16 bg-sidebar/95 backdrop-blur-md border-b border-subtle px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0"
      >
        {/* LEFT: Circular Brand Logo + PrepOS / Prepare, Practice, Perform */}
        <div className="flex items-center gap-4 min-w-0">
          {onMenuClick && (
            <button
              type="button"
              onClick={onMenuClick}
              className="lg:hidden p-2 rounded-xl border border-subtle text-muted hover:text-main"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" />
            </button>
          )}

          <Link to="/dashboard" className="flex items-center gap-3 group shrink-0">
            <div className="w-10 h-10 rounded-full overflow-hidden border border-subtle bg-white shadow-sm shrink-0 transition-transform duration-200 group-hover:scale-105">
              <img
                src="/POS_logo.png"
                alt="PrepOS logo"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="leading-tight">
              <p className="text-base font-extrabold tracking-tight text-main font-mono">
                Prep<span className="text-[#12165c] dark:text-[#818CF8]">OS</span>
              </p>
              <p className="text-[11px] font-medium text-muted whitespace-nowrap">
                Prepare, Practice, Perform
              </p>
            </div>
          </Link>

          {/* CENTER-LEFT NAV DROPDOWNS: Core, Preparation, Productivity */}
          <nav className="hidden lg:flex items-center gap-1.5 pl-4 border-l border-subtle" aria-label="Primary navigation">
            {NAVBAR_GROUPS.map((group) => {
              const isOpen = openMenu === group.key;
              const activeRouteIdx = group.items.findIndex((it) => location.pathname.startsWith(it.to));
              const pillIdx = hoveredDropdownIdx !== null ? hoveredDropdownIdx : activeRouteIdx;

              return (
                <div key={group.key} className="relative">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-haspopup="menu"
                    onClick={() => toggleGroupMenu(group.key)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors ${
                      isOpen || activeRouteIdx >= 0
                        ? 'bg-primary/15 text-primary'
                        : 'text-muted hover:text-main hover:bg-app/70'
                    }`}
                  >
                    <span>{group.label}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div
                      role="menu"
                      aria-label={`${group.label} menu`}
                      className="absolute left-0 mt-2 w-60 rounded-2xl bg-card border border-subtle shadow-2xl p-2 z-50"
                      onMouseLeave={() => setHoveredDropdownIdx(null)}
                    >
                      <div className="relative flex flex-col">
                        {/* Smooth Vertical Tab-Pill Guide */}
                        <div
                          aria-hidden="true"
                          data-testid={`nav-vertical-pill-${group.key}`}
                          className="absolute left-0 right-0 rounded-xl bg-primary/15 border border-primary/25 pointer-events-none transition-all duration-300 ease-out"
                          style={{
                            height: `${DROPDOWN_ITEM_H}px`,
                            transform: `translateY(${Math.max(0, pillIdx) * DROPDOWN_ITEM_H}px)`,
                            opacity: pillIdx >= 0 ? 1 : 0,
                          }}
                        />

                        {group.items.map((item, idx) => {
                          const Icon = item.icon;
                          const highlighted = pillIdx === idx;
                          return (
                            <NavLink
                              key={item.to}
                              to={item.to}
                              role="menuitem"
                              onMouseEnter={() => setHoveredDropdownIdx(idx)}
                              onFocus={() => setHoveredDropdownIdx(idx)}
                              onClick={() => setOpenMenu(null)}
                              className={({ isActive }) =>
                                `relative z-10 h-10 flex items-center gap-2.5 px-3 rounded-xl text-sm font-medium transition-colors duration-150 ${
                                  isActive || highlighted ? 'text-primary' : 'text-main/85 hover:text-primary'
                                }`
                              }
                            >
                              <Icon className="w-4 h-4 shrink-0" />
                              <span>{item.label}</span>
                            </NavLink>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Offline / Sync Status Indicator */}
          {!isOnline && (
            <div className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-warning/15 text-warning text-xs font-medium">
              <WifiOff className="w-3.5 h-3.5" />
              <span>Offline ({queue.length})</span>
            </div>
          )}

          {isOnline && queue.length > 0 && (
            <div className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/15 text-primary text-xs font-medium">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>Syncing {queue.length}</span>
            </div>
          )}
        </div>

        {/* RIGHT: Ball-Bearing Squash Theme Toggle (Dark/Light only) + Circular PFP + Account Menu */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            role="switch"
            aria-checked={isDark}
            aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
            title={`Theme: ${isDark ? 'Dark' : 'Light'} (click to toggle)`}
            onClick={handleToggleTheme}
            data-testid="ball-bearing-theme-toggle"
            className={`relative w-[62px] h-8 rounded-full p-1 border transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-primary/40 ${
              isDark
                ? 'bg-[#0B1120] border-[#334155]'
                : 'bg-slate-200 border-slate-300'
            }`}
          >
            <span className="absolute inset-x-2 top-1/2 -translate-y-1/2 flex items-center justify-between pointer-events-none">
              <Sun className={`w-3.5 h-3.5 transition-opacity ${isDark ? 'text-amber-300/40' : 'text-amber-500'}`} />
              <Moon className={`w-3.5 h-3.5 transition-opacity ${isDark ? 'text-indigo-300' : 'text-slate-400/60'}`} />
            </span>

            {/* Ball-Bearing Knob with Squash Animation on Toggle */}
            <span
              className="block w-6 h-6 transition-transform duration-300 ease-out"
              style={{ transform: `translateX(${isDark ? 30 : 0}px)` }}
            >
              <span
                key={squashTick}
                data-testid="ball-bearing-knob"
                className={`w-6 h-6 rounded-full flex items-center justify-center shadow-md border ${
                  squashTick > 0 ? 'animate-ball-squash' : ''
                } ${
                  isDark
                    ? 'border-indigo-300/50 text-white'
                    : 'border-white/90 text-[#12165c]'
                }`}
                style={{
                  background: isDark
                    ? 'radial-gradient(circle at 32% 28%, #c7d2fe 0%, #6366f1 55%, #1e1b4b 100%)'
                    : 'radial-gradient(circle at 32% 28%, #ffffff 0%, #e2e8f0 58%, #94a3b8 100%)',
                }}
              >
                {isDark ? <Moon className="w-3 h-3" /> : <Sun className="w-3 h-3" />}
              </span>
            </span>
          </button>

          {user && (
            <div className="relative flex items-center gap-2 pl-2.5 border-l border-subtle">
              {/* Circular User PFP Icon — Tap to Expand & View / Close */}
              <button
                type="button"
                onClick={() => setPfpModalOpen(true)}
                aria-label="View profile picture"
                title="Tap to view profile picture"
                className="w-9 h-9 rounded-full overflow-hidden border-2 border-primary/40 bg-primary/15 text-primary flex items-center justify-center text-xs font-bold shrink-0 hover:scale-105 transition-transform shadow-sm"
              >
                {profile?.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={`${user.full_name} profile picture`}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>{initials}</span>
                )}
              </button>

              {/* Account Popover Trigger */}
              <button
                type="button"
                aria-label="Open account menu"
                aria-expanded={openMenu === 'account'}
                aria-haspopup="menu"
                onClick={() => toggleGroupMenu('account')}
                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-xl hover:bg-app/70 text-left transition-colors"
              >
                <div className="hidden sm:block">
                  <p className="text-xs font-semibold text-main leading-tight max-w-[120px] truncate">
                    {user.full_name}
                  </p>
                  <p className="text-[11px] text-muted leading-tight max-w-[120px] truncate">
                    @{user.username}
                  </p>
                </div>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-muted transition-transform duration-200 ${
                    openMenu === 'account' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openMenu === 'account' && (
                <div
                  role="menu"
                  aria-label="Account menu"
                  className="absolute right-0 top-12 w-64 rounded-2xl bg-card border border-subtle shadow-2xl p-2 z-50 space-y-2"
                >
                  {/* Settings & Notifications with Smooth Vertical Tab-Pill Guide */}
                  <div
                    className="relative flex flex-col"
                    onMouseLeave={() => setHoveredAccountIdx(null)}
                  >
                    {(() => {
                      const activeAccIdx = ACCOUNT_NAV_ITEMS.findIndex((it) =>
                        location.pathname.startsWith(it.to)
                      );
                      const pillIdx =
                        hoveredAccountIdx !== null ? hoveredAccountIdx : activeAccIdx;
                      return (
                        <div
                          aria-hidden="true"
                          className="absolute left-0 right-0 rounded-xl bg-primary/15 border border-primary/25 pointer-events-none transition-all duration-300 ease-out"
                          style={{
                            height: `${DROPDOWN_ITEM_H}px`,
                            transform: `translateY(${Math.max(0, pillIdx) * DROPDOWN_ITEM_H}px)`,
                            opacity: pillIdx >= 0 ? 1 : 0,
                          }}
                        />
                      );
                    })()}

                    {ACCOUNT_NAV_ITEMS.map((item, idx) => {
                      const Icon = item.icon;
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          role="menuitem"
                          onMouseEnter={() => setHoveredAccountIdx(idx)}
                          onFocus={() => setHoveredAccountIdx(idx)}
                          onClick={() => setOpenMenu(null)}
                          className={({ isActive }) =>
                            `relative z-10 h-10 flex items-center gap-2.5 px-3 rounded-xl text-sm font-medium transition-colors ${
                              isActive ? 'text-primary' : 'text-main/85 hover:text-primary'
                            }`
                          }
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{item.label}</span>
                        </NavLink>
                      );
                    })}
                  </div>

                  <div className="border-t border-subtle pt-2 space-y-2 px-1">
                    {/* Remember Password Checkbox (default OFF) */}
                    <label className="flex items-center justify-between px-2 py-1.5 rounded-xl hover:bg-app/70 cursor-pointer text-xs font-medium text-main select-none">
                      <span>Remember password</span>
                      <input
                        type="checkbox"
                        checked={rememberPassword}
                        onChange={(e) => handleRememberPasswordChange(e.target.checked)}
                        className="w-4 h-4 rounded border-subtle accent-primary cursor-pointer"
                      />
                    </label>

                    {/* Hold 2 Seconds to Logout Confirmation */}
                    <button
                      type="button"
                      onPointerDown={startLogoutHold}
                      onPointerUp={cancelLogoutHold}
                      onPointerLeave={cancelLogoutHold}
                      onPointerCancel={cancelLogoutHold}
                      aria-label="Hold to logout for 2 seconds"
                      className="relative w-full h-10 overflow-hidden rounded-xl border border-error/30 bg-error/10 text-error text-xs font-semibold flex items-center justify-center gap-2 select-none transition-colors hover:bg-error/15"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-0 left-0 bg-error/25 transition-all duration-75"
                        style={{ width: `${holdProgress}%` }}
                      />
                      <LogOut className="relative z-10 w-3.5 h-3.5" />
                      <span className="relative z-10">
                        {isHoldingLogout
                          ? `Keep holding... ${holdProgress}%`
                          : 'Hold to Logout (2s)'}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Circular Profile Picture Expanded Viewer Modal (Tap to View & Close) */}
      {pfpModalOpen && user && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Expanded profile picture"
          onClick={() => setPfpModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-xs rounded-3xl bg-card border border-subtle shadow-2xl p-6 flex flex-col items-center gap-4 text-center"
          >
            <button
              type="button"
              onClick={() => setPfpModalOpen(false)}
              aria-label="Close profile picture view"
              className="absolute top-4 right-4 p-1.5 rounded-xl text-muted hover:text-main hover:bg-app"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-44 h-44 rounded-full overflow-hidden border-2 border-primary/40 shadow-lg bg-primary/15 flex items-center justify-center text-4xl font-bold text-primary">
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={user.full_name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span>{initials}</span>
              )}
            </div>

            <div>
              <p className="text-sm font-bold text-main">{user.full_name}</p>
              <p className="text-xs text-muted">@{user.username}</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
