import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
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
  FileText,
  Flame,
  LayoutDashboard,
  Library,
  ListTodo,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  Search,
  Settings,
  Sun,
  Trophy,
  User as UserIcon,
  WifiOff,
  X,
} from 'lucide-react';
import { api, ensureCsrfToken } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import { useOfflineStore } from '../../store/offlineStore';
import { useCoinStore } from '../../store/coinStore';
import { useNotificationStore } from '../../store/notificationStore';
import { YearlyStreakModal } from '../common/StreakHeatmap';
import { PosCoinIcon } from '../common/PosCoinIcon';
import { NavbarIstClock } from '../common/NavbarIstClock';
import { UserAvatarIcon } from '../common/UserAvatarIcon';

interface NavItemDef {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  hideIcon?: boolean;
}

interface NavGroupDef {
  key: 'core' | 'preparation' | 'productivity';
  label: string;
  items: NavItemDef[];
}

export const HOME_NAV_ITEM: NavItemDef = {
  to: '/home',
  label: 'Home',
  icon: LayoutDashboard,
  hideIcon: true,
};

export const NAVBAR_GROUPS: NavGroupDef[] = [
  {
    key: 'core',
    label: 'Core',
    items: [
      { to: '/dsa', label: 'DSA Arena', icon: Code2 },
      { to: '/planner', label: 'Question Planner', icon: ListTodo },
      { to: '/exams', label: '3-Day Exams', icon: ClipboardCheck },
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

export const STANDALONE_NAV_ITEMS: NavItemDef[] = [
  { to: '/contests', label: 'CP Contests', icon: Trophy, hideIcon: true },
];

const ACCOUNT_NAV_ITEMS: NavItemDef[] = [
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/terms-and-conditions', label: 'Terms & Conditions', icon: FileText },
];

const DROPDOWN_ITEM_H = 40;
const LOGOUT_HOLD_MS = 1000;

export const TRUSTED_LOGIN_STORAGE_KEY = 'prepos_trusted_login';

interface TopBarProps {
  onMenuClick?: () => void;
}

export function TopBar({ onMenuClick }: TopBarProps) {
  const { user, profile, logout } = useAuthStore();
  const { preference, setTheme } = useThemeStore();
  const { isOnline, queue } = useOfflineStore();
  const coinBalance = useCoinStore((s) => s.balance);
  const fetchCoinBalance = useCoinStore((s) => s.fetchBalance);
  const unreadNotifCount = useNotificationStore((s) => s.unreadCount);
  const fetchUnreadNotifCount = useNotificationStore((s) => s.fetchUnreadCount);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      void fetchCoinBalance();
      void fetchUnreadNotifCount();
    }
  }, [user, fetchCoinBalance, fetchUnreadNotifCount]);

  const [openMenu, setOpenMenu] = useState<'core' | 'preparation' | 'productivity' | 'account' | null>(null);
  const [hoveredDropdownIdx, setHoveredDropdownIdx] = useState<number | null>(null);
  const [hoveredAccountIdx, setHoveredAccountIdx] = useState<number | null>(null);

  const [squashTick, setSquashTick] = useState(0);
  const [pfpModalOpen, setPfpModalOpen] = useState(false);
  const [streakModalOpen, setStreakModalOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchPopTick, setSearchPopTick] = useState(0);
  const [isScrolled, setIsScrolled] = useState(() =>
    typeof window !== 'undefined' ? window.scrollY > 8 : false
  );

  const [rememberMe, setRememberMe] = useState<boolean>(() => {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem('prepos_remember_me') === 'true';
  });

  // 1-second Hold-to-Logout confirmation state
  const [holdProgress, setHoldProgress] = useState(0);
  const [isHoldingLogout, setIsHoldingLogout] = useState(false);
  const holdTimerRef = useRef<number | null>(null);
  const navContainerRef = useRef<HTMLDivElement | null>(null);
  const pfpModalRef = useRef<HTMLDivElement | null>(null);
  const streakModalRef = useRef<HTMLDivElement | null>(null);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const isDark = preference === 'dark';

  useEffect(() => {
    setOpenMenu(null);
    setHoveredDropdownIdx(null);
    setHoveredAccountIdx(null);
  }, [location.pathname]);

  useEffect(() => {
    const handleOutsideClick = (e: Event) => {
      const target = e.target as Node | null;
      if (!target || streakModalRef.current || pfpModalRef.current) {
        return;
      }
      if (searchContainerRef.current && !searchContainerRef.current.contains(target)) {
        setSearchOpen(false);
      }
      if (navContainerRef.current && !navContainerRef.current.contains(target)) {
        setOpenMenu(null);
        setHoveredDropdownIdx(null);
        setHoveredAccountIdx(null);
      }
    };
    const closeAllFromIframe = () => {
      if (streakModalRef.current || pfpModalRef.current) return;
      setSearchOpen(false);
      setOpenMenu(null);
      setHoveredDropdownIdx(null);
      setHoveredAccountIdx(null);
    };
    const handleWindowBlur = () => {
      if (document.activeElement?.tagName === 'IFRAME') {
        closeAllFromIframe();
      }
    };
    const handleWindowMessage = (ev: MessageEvent) => {
      if (ev.data?.type === 'prepos-outside-click') {
        closeAllFromIframe();
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (streakModalRef.current) {
          setStreakModalOpen(false);
          return;
        }
        if (searchOpen) {
          setSearchOpen(false);
          return;
        }
        if (pfpModalRef.current) {
          setPfpModalOpen(false);
          return;
        }
        setOpenMenu(null);
      }
    };
    document.addEventListener('pointerdown', handleOutsideClick, true);
    document.addEventListener('mousedown', handleOutsideClick, true);
    document.addEventListener('keydown', handleEscape);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('message', handleWindowMessage);
    return () => {
      document.removeEventListener('pointerdown', handleOutsideClick, true);
      document.removeEventListener('mousedown', handleOutsideClick, true);
      document.removeEventListener('keydown', handleEscape);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('message', handleWindowMessage);
    };
  }, [searchOpen]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onScroll = () => {
      const scrolled = window.scrollY > 8;
      setIsScrolled((prev) => (prev === scrolled ? prev : scrolled));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current !== null) {
        window.clearInterval(holdTimerRef.current);
      }
    };
  }, []);

  const handleToggleTheme = (e: ReactMouseEvent<HTMLButtonElement>) => {
    const nextTheme = isDark ? 'light' : 'dark';
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void> };
    };
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!doc.startViewTransition || prefersReduced) {
      setSquashTick((t) => t + 1);
      setTheme(nextTheme);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const transition = doc.startViewTransition(() => {
      flushSync(() => {
        setSquashTick((t) => t + 1);
        setTheme(nextTheme);
      });
    });

    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${endRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 900,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            pseudoElement: '::view-transition-new(root)',
          }
        );
      })
      .catch(() => {
        // Fallback already applied inside startViewTransition callback
      });
  };

  const handleRememberMeChange = async (checked: boolean) => {
    setRememberMe(checked);
    localStorage.setItem('prepos_remember_me', checked ? 'true' : 'false');

    if (!checked) {
      localStorage.removeItem(TRUSTED_LOGIN_STORAGE_KEY);
    }

    try {
      await ensureCsrfToken();
      const res = await api.post('/auth/remember-me', { enabled: checked });
      const data = res.data?.data;
      if (checked && data?.remember_token) {
        localStorage.setItem(
          TRUSTED_LOGIN_STORAGE_KEY,
          JSON.stringify({
            remember_token: data.remember_token,
            account: data.account || {
              full_name: user?.full_name || '',
              username: user?.username || '',
              gender: user?.gender ?? null,
              avatar_url: profile?.avatar_url ?? null,
            },
          })
        );
      }
    } catch {
      // keep local preference state cleanly even if API call fails in offline mode
    }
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
    setHoldProgress(6);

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
        if (!rememberMe) {
          localStorage.removeItem(TRUSTED_LOGIN_STORAGE_KEY);
        }
        void logout();
      }
    }, 35);
  };

  const handleToggleSearch = () => {
    setSearchPopTick((t) => t + 1);
    setSearchOpen(true);
    window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) {
      setSearchOpen(false);
      return;
    }
    setSearchOpen(false);
    navigate(`/dsa?tab=library&search=${encodeURIComponent(q)}`);
  };

  const toggleGroupMenu = (key: 'core' | 'preparation' | 'productivity' | 'account') => {
    setHoveredDropdownIdx(null);
    setHoveredAccountIdx(null);
    setOpenMenu((prev) => (prev === key ? null : key));
  };

  return (
    <>
      <div
        data-testid="navbar-sticky-shell"
        data-scrolled={isScrolled ? 'true' : 'false'}
        className={`sticky top-0 z-30 h-16 shrink-0 flex items-center justify-center transition-all duration-300 ease-out pointer-events-none ${
          isScrolled ? 'px-3 sm:px-6 pt-2.5' : 'px-0 pt-0'
        }`}
      >
        <header
          ref={navContainerRef}
          className={`pointer-events-auto flex items-center justify-between gap-4 transition-all duration-300 ease-out ${
            isScrolled
              ? 'w-full max-w-[1480px] h-14 rounded-full px-4 sm:px-6 bg-white/80 dark:bg-[#111827]/80 backdrop-blur-xl border border-white/75 dark:border-white/15 shadow-[0_14px_38px_-10px_rgba(15,23,42,0.28)]'
              : 'w-full h-16 rounded-none px-3 sm:px-5 bg-sidebar/95 backdrop-blur-md border-b border-subtle'
          }`}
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

          <Link to="/home" className="hover-this flex items-center gap-3 group shrink-0">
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
          <nav
            className="hidden lg:flex items-center gap-1.5 pl-4 border-l border-subtle"
            aria-label="Primary navigation"
          >
            <NavLink
              to={HOME_NAV_ITEM.to}
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-semibold transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#3730A3] hover:bg-[#312E81] active:bg-[#1E1B4B] text-white shadow-sm'
                    : 'text-muted hover:text-[#3730A3] dark:hover:text-white hover:bg-[#3730A3]/10 dark:hover:bg-white/10'
                }`
              }
            >
              <span>{HOME_NAV_ITEM.label}</span>
            </NavLink>

            {NAVBAR_GROUPS.map((group) => {
              const isOpen = openMenu === group.key;
              const activeRouteIdx = group.items.findIndex((it) => location.pathname.startsWith(it.to));
              const isRouteActive = activeRouteIdx >= 0;
              const pillIdx = hoveredDropdownIdx !== null ? hoveredDropdownIdx : activeRouteIdx;

              return (
                <div key={group.key} className="relative">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-haspopup="menu"
                    onClick={() => toggleGroupMenu(group.key)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-semibold transition-colors ${isRouteActive
                      ? 'bg-[#3730A3] hover:bg-[#312E81] active:bg-[#1E1B4B] text-white shadow-sm'
                      : isOpen
                        ? 'bg-[#3730A3]/10 dark:bg-white/10 text-[#3730A3] dark:text-white'
                        : 'text-muted hover:text-[#3730A3] dark:hover:text-white hover:bg-[#3730A3]/10 dark:hover:bg-white/10'
                      }`}
                  >
                    <span>{group.label}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''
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
                                `relative z-10 h-10 flex items-center gap-2.5 px-3 rounded-xl text-sm font-medium transition-colors duration-150 ${isActive || highlighted ? 'text-primary' : 'text-main/85 hover:text-primary'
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

            {STANDALONE_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-semibold transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-[#3730A3] hover:bg-[#312E81] active:bg-[#1E1B4B] text-white shadow-sm'
                        : 'text-muted hover:text-[#3730A3] dark:hover:text-white hover:bg-[#3730A3]/10 dark:hover:bg-white/10'
                    }`
                  }
                >
                  {!item.hideIcon && <Icon className="w-3.5 h-3.5 shrink-0" />}
                  <span>{item.label}</span>
                </NavLink>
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

        {/* RIGHT: IST 24h Clock + Expandable Search Icon + Ball-Bearing Theme Toggle + Circular PFP Icon */}
        <div className="flex items-center gap-3 shrink-0">
          <NavbarIstClock />

          {/* Expandable Searchbar on exact left of Theme Toggle (persisted DOM node for smooth 500ms expand/collapse) */}
          <div
            ref={searchContainerRef}
            data-testid="navbar-search-container"
            data-expanded={searchOpen ? 'true' : 'false'}
            className={`relative flex items-center h-8 rounded-full border overflow-hidden transition-[width,border-color,box-shadow,background-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${searchOpen
              ? 'w-52 sm:w-64 bg-app border-[#3730A3] shadow-sm pl-8 pr-2.5'
              : 'w-8 bg-app border-subtle hover:border-[#3730A3]/60'
              }`}
          >
            <button
              type="button"
              key={`search-icon-${searchPopTick}`}
              aria-label="Open navbar search"
              title="Search DSA problems"
              onClick={handleToggleSearch}
              className={`absolute left-0 top-0 w-8 h-full flex items-center justify-center z-10 active:scale-90 transition-colors focus:outline-none ${searchPopTick > 0 ? 'animate-search-pop' : ''
                } ${searchOpen
                  ? 'text-[#3730A3] dark:text-[#818CF8]'
                  : 'text-muted hover:text-[#3730A3] dark:hover:text-white'
                }`}
            >
              <Search className="w-4 h-4" />
            </button>

            <form
              onSubmit={handleSearchSubmit}
              className={`flex items-center gap-1.5 w-full transition-opacity duration-300 ${searchOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
                }`}
            >
              <input
                ref={searchInputRef}
                type="text"
                aria-label="Navbar search input"
                tabIndex={searchOpen ? 0 : -1}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search anything..."
                className="w-full min-w-0 bg-transparent text-xs text-main placeholder:text-muted/70 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear navbar search"
                  onClick={() => {
                    setSearchQuery('');
                    searchInputRef.current?.focus();
                  }}
                  className="text-muted hover:text-main p-0.5 rounded-full shrink-0"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </form>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={isDark}
            aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
            title={`Theme: ${isDark ? 'Dark' : 'Light'} (click to toggle)`}
            onClick={handleToggleTheme}
            data-testid="ball-bearing-theme-toggle"
            className={`relative w-[62px] h-8 rounded-full p-1 border transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-primary/40 ${isDark ? 'bg-[#0B1120] border-[#334155]' : 'bg-slate-200 border-slate-300'
              }`}
          >
            <span className="absolute inset-x-2 top-1/2 -translate-y-1/2 flex items-center justify-between pointer-events-none">
              <Sun className={`w-3.5 h-3.5 transition-opacity ${isDark ? 'text-amber-300/40' : 'text-amber-500'}`} />
              <Moon className={`w-3.5 h-3.5 transition-opacity ${isDark ? 'text-indigo-300' : 'text-slate-400/60'}`} />
            </span>

            <span
              className="block w-6 h-6 transition-transform duration-300 ease-out"
              style={{ transform: `translateX(${isDark ? 30 : 0}px)` }}
            >
              <span
                key={squashTick}
                data-testid="ball-bearing-knob"
                className={`w-6 h-6 rounded-full flex items-center justify-center shadow-md border ${squashTick > 0 ? 'animate-ball-squash' : ''
                  } ${isDark ? 'border-indigo-300/50 text-white' : 'border-white/90 text-[#12165c]'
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
            <div className="relative flex items-center">
              {/* Circular PFP Icon — Clicking opens the Right-Corner Account Card directly below */}
              <button
                type="button"
                aria-label="Open account menu"
                aria-expanded={openMenu === 'account'}
                aria-haspopup="menu"
                data-cursor="no-invert"
                data-pfp-no-invert="true"
                onClick={() => toggleGroupMenu('account')}
                className="inline-flex items-center justify-center rounded-full hover:scale-105 transition-transform focus:outline-none focus:ring-2 focus:ring-primary/40"
              >
                <UserAvatarIcon
                  avatarUrl={profile?.avatar_url}
                  gender={user.gender}
                  alt={user.full_name}
                  sizeClass="w-8 h-8"
                />
              </button>

              {(() => {
                const isAccountOpen = openMenu === 'account';
                return (
                  <div
                    role="menu"
                    aria-label="Account menu"
                    aria-hidden={!isAccountOpen}
                    data-open={isAccountOpen ? 'true' : 'false'}
                    style={{
                      transformOrigin: 'top right',
                      opacity: isAccountOpen ? 1 : 0,
                      transform: isAccountOpen ? 'scale(1) translateY(0px)' : 'scale(0.72) translateY(-10px)',
                      visibility: isAccountOpen ? 'visible' : 'hidden',
                      transitionProperty: 'opacity, transform, visibility',
                      transitionDuration: '460ms',
                      transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                    className={`absolute right-0 top-full mt-2 w-72 rounded-2xl bg-card border border-subtle shadow-2xl p-3 z-50 space-y-2.5 ${
                      isAccountOpen ? 'pointer-events-auto' : 'pointer-events-none'
                    }`}
                  >
                  {/* Profile Card Header: Tap PFP inside card to Expand & View / Close */}
                  <div className="flex items-center gap-3 p-2 rounded-xl bg-app/70 border border-subtle">
                    <button
                      type="button"
                      data-cursor="no-invert"
                      data-pfp-no-invert="true"
                      onClick={() => setPfpModalOpen(true)}
                      aria-label="View profile picture"
                      title="Click to view profile picture"
                      className="rounded-full hover:scale-105 transition-transform focus:outline-none shrink-0"
                    >
                      <UserAvatarIcon
                        avatarUrl={profile?.avatar_url}
                        gender={user.gender}
                        alt={user.full_name}
                        sizeClass="w-11 h-11"
                      />
                    </button>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-main truncate">{user.full_name}</p>
                      <p className="text-xs text-muted truncate">@{user.username}</p>
                    </div>
                  </div>

                  {/* 1) Profile Settings (opens /profile/[username] in new tab) + 2) Streak Graph + 3) POS Coins + 4) Settings + 5) Notifications */}
                  <div
                    className="relative flex flex-col"
                    onMouseLeave={() => setHoveredAccountIdx(null)}
                  >
                    {(() => {
                      const activeNavIdx = ACCOUNT_NAV_ITEMS.findIndex((it) =>
                        location.pathname.startsWith(it.to)
                      );
                      const activeAccIdx = location.pathname.startsWith('/profile/')
                        ? 0
                        : streakModalOpen
                          ? 1
                          : location.pathname.startsWith('/coins')
                            ? 2
                            : activeNavIdx >= 0
                              ? activeNavIdx + 3
                              : -1;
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

                    <a
                      href={`/profile/${encodeURIComponent(user.username)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      role="menuitem"
                      onMouseEnter={() => setHoveredAccountIdx(0)}
                      onFocus={() => setHoveredAccountIdx(0)}
                      onClick={() => setOpenMenu(null)}
                      className={`relative z-10 h-10 w-full flex items-center gap-2.5 px-3 rounded-xl text-sm font-medium text-left transition-colors ${
                        hoveredAccountIdx === 0 || location.pathname.startsWith('/profile/')
                          ? 'text-primary'
                          : 'text-main/85 hover:text-primary'
                      }`}
                    >
                      <UserIcon className="w-4 h-4 shrink-0" />
                      <span>Profile</span>
                    </a>

                    <button
                      type="button"
                      role="menuitem"
                      onMouseEnter={() => setHoveredAccountIdx(1)}
                      onFocus={() => setHoveredAccountIdx(1)}
                      onClick={() => setStreakModalOpen(true)}
                      className={`relative z-10 h-10 w-full flex items-center gap-2.5 px-3 rounded-xl text-sm font-medium text-left transition-colors ${
                        streakModalOpen || hoveredAccountIdx === 1
                          ? 'text-primary'
                          : 'text-main/85 hover:text-primary'
                      }`}
                    >
                      <Flame className="w-4 h-4 shrink-0" />
                      <span>Streak Graph</span>
                    </button>

                    <NavLink
                      to="/coins"
                      role="menuitem"
                      onMouseEnter={() => setHoveredAccountIdx(2)}
                      onFocus={() => setHoveredAccountIdx(2)}
                      onClick={() => setOpenMenu(null)}
                      className={({ isActive }) =>
                        `relative z-10 h-10 flex items-center justify-between gap-2 px-3 rounded-xl text-sm font-medium transition-colors ${
                          isActive || hoveredAccountIdx === 2
                            ? 'text-primary'
                            : 'text-main/85 hover:text-primary'
                        }`
                      }
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <PosCoinIcon className="w-4 h-4 shrink-0" />
                        <span>POS Coins</span>
                      </span>
                      <span
                        data-testid="navbar-pos-coin-balance"
                        className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-[11px] font-bold text-amber-600 dark:text-amber-300 tabular-nums shrink-0"
                      >
                        {coinBalance}
                      </span>
                    </NavLink>

                    {ACCOUNT_NAV_ITEMS.map((item, idx) => {
                      const Icon = item.icon;
                      const itemIdx = idx + 3;
                      const showUnreadBadge = item.to === '/notifications' && unreadNotifCount > 0;
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          role="menuitem"
                          onMouseEnter={() => setHoveredAccountIdx(itemIdx)}
                          onFocus={() => setHoveredAccountIdx(itemIdx)}
                          onClick={() => setOpenMenu(null)}
                          className={({ isActive }) =>
                            `relative z-10 h-10 flex items-center justify-between gap-2 px-3 rounded-xl text-sm font-medium transition-colors ${isActive ? 'text-primary' : 'text-main/85 hover:text-primary'
                            }`
                          }
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon className="w-4 h-4 shrink-0" />
                            <span>{item.label}</span>
                          </span>
                          {showUnreadBadge && (
                            <span
                              data-testid="navbar-unread-notifs"
                              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#3730A3]/12 dark:bg-[#818CF8]/20 text-[11px] font-bold text-[#3730A3] dark:text-[#C7D2FE] tabular-nums shrink-0"
                            >
                              <span
                                data-testid="navbar-unread-notifs-dot"
                                className="w-1.5 h-1.5 rounded-full bg-[#3730A3] dark:bg-[#818CF8]"
                              />
                              <span>{unreadNotifCount}</span>
                            </span>
                          )}
                        </NavLink>
                      );
                    })}
                  </div>

                  <div className="border-t border-subtle pt-2.5 space-y-2">
                    {/* Remember Me Checkbox (Default OFF — next session login needs no password) */}
                    <label className="flex items-center justify-between px-2.5 py-1.5 rounded-xl hover:bg-app/70 cursor-pointer text-xs font-medium text-main select-none">
                      <div>
                        <span>Remember me</span>
                        <span className="block text-[10px] text-muted">
                          Next login requires no password
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => void handleRememberMeChange(e.target.checked)}
                        className="w-4 h-4 rounded border-subtle accent-primary cursor-pointer"
                      />
                    </label>

                    {/* Hold 1 Second to Logout Confirmation */}
                    <button
                      type="button"
                      onPointerDown={startLogoutHold}
                      onPointerUp={cancelLogoutHold}
                      onPointerLeave={cancelLogoutHold}
                      onPointerCancel={cancelLogoutHold}
                      aria-label="Hold to logout"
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
                          : 'Hold to Logout'}
                      </span>
                    </button>
                  </div>
                </div>
                );
              })()}
            </div>
          )}
        </div>
      </header>
      </div>

      {/* Expanded PFP Lightbox Modal (View & Close — keeps account card open underneath) */}
      {pfpModalOpen && user && (
        <div
          ref={pfpModalRef}
          role="dialog"
          aria-modal="true"
          aria-label="Expanded profile picture"
          onClick={() => setPfpModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        >
          <div
            data-cursor="no-invert"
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

            <UserAvatarIcon
              avatarUrl={profile?.avatar_url}
              gender={user.gender}
              alt={user.full_name}
              sizeClass="w-44 h-44"
            />

            <div>
              <p className="text-sm font-bold text-main">{user.full_name}</p>
              <p className="text-xs text-muted">@{user.username}</p>
            </div>
          </div>
        </div>
      )}

      {/* Wide 12-Month GitHub-Style Streak Graph Modal (blurred outside lock; cross button returns to account menu) */}
      {streakModalOpen && user && (
        <YearlyStreakModal
          modalRef={streakModalRef}
          onClose={() => setStreakModalOpen(false)}
        />
      )}
    </>
  );
}
