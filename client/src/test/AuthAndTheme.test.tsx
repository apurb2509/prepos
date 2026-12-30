import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LoginPage } from '../pages/auth/LoginPage';
import { RegisterPage } from '../pages/auth/RegisterPage';
import { TopBar } from '../components/layout/TopBar';
import { SettingsPage } from '../pages/Settings/SettingsPage';
import { DashboardPage } from '../pages/Dashboard/DashboardPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { ToastContainer } from '../components/common/ToastContainer';
import { api } from '../services/api';
import { useAuthStore } from '../store/authStore';
import { useThemeStore } from '../store/themeStore';
import { useToastStore } from '../store/toastStore';
import { useNotificationStore } from '../store/notificationStore';

describe('PrepOS Auth & Design System', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    useAuthStore.getState().clearAuth();
    useNotificationStore.setState({ unreadCount: 0, loaded: false });
    useToastStore.getState().toasts.forEach((t) => useToastStore.getState().dismiss(t.id));
  });
  it('validates empty login submission', async () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText(/email or username is required/i)).toBeInTheDocument();
      expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    });
  });

  it('toggles password visibility on login page', () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );

    const passwordInput = screen.getByLabelText(/^password$/i) as HTMLInputElement;
    expect(passwordInput.type).toBe('password');

    fireEvent.click(screen.getByRole('button', { name: /show password/i }));
    expect(passwordInput.type).toBe('text');

    const forgotLink = screen.getByRole('link', { name: /forgot password\?/i });
    expect(forgotLink).toHaveAttribute('href', '/forgot-password');
    expect(forgotLink).toHaveAttribute('target', '_blank');
    expect(forgotLink).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('validates mismatched passwords on register page', async () => {
    render(
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/first name/i), { target: { value: 'Apurb' } });
    fireEvent.change(screen.getByLabelText(/last name/i), { target: { value: 'Baba' } });
    fireEvent.change(screen.getByLabelText(/^username$/i), { target: { value: 'apurb_dev' } });
    fireEvent.change(screen.getByLabelText(/^email$/i), { target: { value: 'apurb@example.com' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'StrongPass123' } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: 'Different123' } });
    fireEvent.change(screen.getByLabelText(/security answer/i), { target: { value: 'Oxford' } });
    fireEvent.click(screen.getByLabelText(/i align to the terms/i));
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
    });
  });

  it('switches dark and light theme classes on documentElement', () => {
    useThemeStore.getState().setTheme('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    useThemeStore.getState().setTheme('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('shows Milo waving and greeting, watching identifier, and hiding eyes on password', () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );

    const milo = screen.getByTestId('milo-mascot');
    expect(milo).toHaveAttribute('data-milo-state', 'greeting');
    expect(screen.getByText(/hey, i'm milo!/i)).toBeInTheDocument();

    fireEvent.focus(screen.getByLabelText(/email or username/i));
    expect(milo).toHaveAttribute('data-milo-state', 'watching');

    fireEvent.focus(screen.getByLabelText(/^password$/i));
    expect(milo).toHaveAttribute('data-milo-state', 'hiding_eyes');

    const toggleBtn = screen.getByRole('button', { name: /show password/i });
    fireEvent.blur(screen.getByLabelText(/^password$/i), { relatedTarget: toggleBtn });
    fireEvent.click(toggleBtn);
    expect(milo).toHaveAttribute('data-milo-state', 'hiding_eyes');

    const hideBtn = screen.getByRole('button', { name: /hide password/i });
    fireEvent.click(hideBtn);
    expect(milo).toHaveAttribute('data-milo-state', 'hiding_eyes');

    expect(
      screen.queryByText(/prepare with purpose\. practice with discipline/i)
    ).not.toBeInTheDocument();
    expect(screen.getByText(/daily 3-question dsa engine/i)).toBeInTheDocument();
    expect(screen.getByText(/three-day timed examinations/i)).toBeInTheDocument();
  });

  it('cycles through the 5 background images every 3.5 seconds', () => {
    vi.useFakeTimers();
    try {
      render(
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      );

      const images = screen.getAllByTestId('login-bg-image');
      expect(images).toHaveLength(5);
      expect(images[0]).toHaveAttribute('data-active', 'true');
      expect(images[1]).toHaveAttribute('data-active', 'false');

      act(() => {
        vi.advanceTimersByTime(3500);
      });

      expect(images[0]).toHaveAttribute('data-active', 'false');
      expect(images[1]).toHaveAttribute('data-active', 'true');

      act(() => {
        vi.advanceTimersByTime(3500);
      });

      expect(images[2]).toHaveAttribute('data-active', 'true');
    } finally {
      vi.useRealTimers();
    }
  });

  it('flips the card to Register and back when toggling Create your account / Sign in', () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );

    const card = screen.getByTestId('auth-flip-card');
    expect(card).toHaveAttribute('data-auth-mode', 'login');

    fireEvent.click(screen.getByRole('button', { name: /create your account/i }));
    expect(card).toHaveAttribute('data-auth-mode', 'register');
    expect(screen.getByRole('heading', { name: /create your prepos account/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /choose profile photo/i })).toBeInTheDocument();
    expect(screen.getByRole('tablist', { name: /gender/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/country extension/i)).toBeInTheDocument();
    expect(
      screen.getByRole('combobox', { name: /security question/i }).querySelectorAll('option')
    ).toHaveLength(6);
    expect(screen.getByLabelText(/i agree to the terms and conditions/i)).toBeInTheDocument();

    const dobBtn = screen.getByRole('button', { name: /date of birth/i });
    expect(dobBtn).toHaveTextContent('DD/MM/YYYY');
    fireEvent.click(dobBtn);
    expect(screen.getByRole('dialog', { name: /choose date of birth/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^15$/ }));
    expect(dobBtn).toHaveTextContent('15/01/2004');

    fireEvent.focus(screen.getByLabelText(/create password/i));
    expect(screen.getByTestId('milo-mascot')).toHaveAttribute('data-milo-state', 'hiding_eyes');

    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }));
    expect(card).toHaveAttribute('data-auth-mode', 'login');
  });

  it('turns Milo sad on faulty submit and happy again when fixed', async () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );

    const milo = screen.getByTestId('milo-mascot');
    expect(milo).toHaveAttribute('data-milo-state', 'greeting');

    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }));

    await waitFor(() => {
      expect(milo).toHaveAttribute('data-milo-state', 'sad');
    });

    fireEvent.change(screen.getByLabelText(/email or username/i), { target: { value: 'apurb' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'Secret123' } });
    fireEvent.focus(screen.getByLabelText(/email or username/i));

    await waitFor(() => {
      expect(milo).toHaveAttribute('data-milo-state', 'watching');
    });
  });

  it('shows 6-box email OTP step after registration and verifies email before signing in', async () => {
    const postSpy = vi.spyOn(api, 'post').mockImplementation(async (url: string) => {
      if (url === '/auth/register') {
        return {
          data: {
            success: true,
            data: {
              verification_required: true,
              challenge_token: 'email-chal-1',
              masked_email: 'ap***@gmail.com',
              expires_in_seconds: 600,
            },
            message: 'Verification OTP sent.',
          },
        };
      }
      if (url === '/auth/verify-email-otp') {
        return {
          data: {
            success: true,
            data: {
              token: 'jwt-verified-1',
              csrf_token: 'csrf-verified-1',
              user: { id: 1, username: 'apurb_dev', email: 'apurb@gmail.com', full_name: 'Apurb Baba' },
              profile: { target_role: 'SDE' },
              settings: { theme_mode: 'light' },
            },
            message: 'Email verified successfully.',
          },
        };
      }
      return { data: { success: true, data: {} } };
    });

    vi.spyOn(api, 'get').mockResolvedValue({ data: { data: { csrf_token: 'csrf-init' } } });

    render(
      <MemoryRouter>
        <LoginPage initialMode="register" />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/first name/i), { target: { value: 'Apurb' } });
    fireEvent.change(screen.getByLabelText(/last name/i), { target: { value: 'Baba' } });
    fireEvent.change(screen.getByLabelText(/^username$/i), { target: { value: 'apurb_dev' } });
    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'apurb@gmail.com' } });
    fireEvent.change(screen.getByLabelText(/phone number/i), { target: { value: '9876543210' } });

    fireEvent.click(screen.getByRole('button', { name: /date of birth/i }));
    fireEvent.click(screen.getByRole('button', { name: /^15$/ }));

    fireEvent.change(screen.getByLabelText(/security question answer/i), { target: { value: 'Rocky' } });
    fireEvent.change(screen.getByLabelText(/create password/i), { target: { value: 'StrongPass1!' } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: 'StrongPass1!' } });
    fireEvent.click(screen.getByLabelText(/i agree to the terms and conditions/i));

    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /verify your email/i })).toBeInTheDocument();
      expect(screen.getByTestId('otp-box-group')).toBeInTheDocument();
    });
    expect(screen.getByText(/ap\*\*\*@gmail\.com/i)).toBeInTheDocument();

    for (let i = 0; i < 6; i++) {
      fireEvent.change(screen.getByLabelText(`OTP digit ${i + 1}`), {
        target: { value: String(i + 1) },
      });
    }

    fireEvent.click(screen.getByRole('button', { name: /verify & activate/i }));

    await waitFor(() => {
      expect(screen.getByTestId('otp-box-group')).toHaveAttribute('data-verify-state', 'verified');
    });

    await waitFor(
      () => {
        expect(useAuthStore.getState().user?.username).toBe('apurb_dev');
        expect(localStorage.getItem('prepos_token')).toBe('jwt-verified-1');
      },
      { timeout: 2000 }
    );

    expect(postSpy).toHaveBeenCalledWith('/auth/verify-email-otp', {
      challenge_token: 'email-chal-1',
      otp: '123456',
    });
  });

  it('renders TopBar navbar brand, Core/Preparation/Productivity dropdowns, ball-bearing theme switch, gender head fallback, corner PFP account card, and 1s hold logout', async () => {
    vi.useFakeTimers();
    localStorage.removeItem('prepos_remember_me');
    localStorage.removeItem('prepos_trusted_login');
    useThemeStore.getState().setTheme('dark');

    useAuthStore.getState().setSessionData({
      user: {
        id: 1,
        full_name: 'Riya Sharma',
        username: 'riya_dev',
        gender: 'F',
        email: 'riya@example.com',
        phone: null,
        email_verified_at: '2026-12-29 10:00:00',
        phone_verified_at: null,
        status: 'active',
        last_login_at: null,
        created_at: '2026-12-29 10:00:00',
      },
      profile: {
        user_id: 1,
        avatar_url: null,
        bio: null,
        target_role: null,
        target_companies: null,
        graduation_year: 2026,
        preferred_language: 'cpp',
        daily_study_goal_minutes: 180,
      },
    });

    vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
      if (url.startsWith('/dashboard/streak')) {
        return {
          data: {
            data: {
              year: 2026,
              today: '2026-12-29',
              streak: 3,
              summary: { active_days: 2, full_days: 1, avg_completion_pct: 75 },
              days: [
                { date: '2026-12-28', completed: 3, total: 6, pct: 50 },
                { date: '2026-12-29', completed: 6, total: 6, pct: 100 },
              ],
            },
          },
        };
      }
      return { data: { data: { csrf_token: 'csrf-1' } } };
    });
    const postSpy = vi.spyOn(api, 'post').mockResolvedValue({
      data: { data: { remembered: true, remember_token: 'tok-abc' } },
    });
    const logoutSpy = vi.spyOn(useAuthStore.getState(), 'logout').mockResolvedValue(undefined);

    const { container } = render(
      <MemoryRouter initialEntries={['/home']}>
        <TopBar />
      </MemoryRouter>
    );

    // 1. Left brand logo + PrepOS + Prepare, Practice, Perform
    expect(screen.getByAltText(/prepos logo/i)).toHaveAttribute('src', '/POS_logo.png');
    expect(screen.getByText(/prepare, practice, perform/i)).toBeInTheDocument();

    // 2. Female head icon fallback shown when no PFP uploaded
    expect(container.querySelector('[data-avatar-gender="female"]')).toBeInTheDocument();

    // 3. Center nav: Core (no Dashboard), Home (before Preparation), Preparation, Productivity, CP Contests (no icon)
    expect(screen.queryByRole('button', { name: /^system$/i })).not.toBeInTheDocument();
    const homeLink = screen.getByRole('link', { name: /^home$/i });
    expect(homeLink).toHaveAttribute('href', '/home');
    expect(homeLink.className).toContain('bg-[#3730A3]');

    fireEvent.click(screen.getByRole('button', { name: /^core$/i }));
    expect(screen.getByTestId('nav-vertical-pill-core')).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: /dashboard/i })).not.toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /dsa arena/i })).toHaveAttribute('href', '/dsa');
    expect(screen.queryByRole('menuitem', { name: /cp contests/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^preparation$/i }));
    expect(screen.getByRole('menuitem', { name: /calendar/i })).toHaveAttribute('href', '/calendar');
    expect(screen.getByRole('button', { name: /^preparation$/i }).className).toContain('bg-[#3730A3]/10');

    fireEvent.click(screen.getByRole('button', { name: /^productivity$/i }));
    expect(screen.getByRole('menuitem', { name: /analytics/i })).toHaveAttribute('href', '/analytics');
    const cpContestsLink = screen.getByRole('link', { name: /cp contests/i });
    expect(cpContestsLink).toHaveAttribute('href', '/contests');
    expect(cpContestsLink.querySelector('svg')).toBeNull();

    // 3b. IST 24h clock sits immediately left of expandable searchbar icon
    expect(screen.getByTestId('navbar-ist-clock')).toBeInTheDocument();
    expect(screen.getByTestId('ist-clock-seconds').className).toContain('animate-digit-roll-up');

    // 3c. Expandable searchbar icon left of theme toggle: opens with pop, contracts on outside click
    const searchShell = screen.getByTestId('navbar-search-container');
    expect(searchShell).toHaveAttribute('data-expanded', 'false');
    const searchBtn = screen.getByRole('button', { name: /open navbar search/i });
    fireEvent.click(searchBtn);
    expect(screen.getByTestId('navbar-search-container')).toHaveAttribute('data-expanded', 'true');
    expect(screen.getByRole('button', { name: /open navbar search/i }).className).toContain('animate-search-pop');
    const searchField = screen.getByLabelText(/navbar search input/i);
    expect(searchField).toBeInTheDocument();
    fireEvent.change(searchField, { target: { value: 'binary tree' } });
    fireEvent.mouseDown(document.body);
    expect(screen.getByTestId('navbar-search-container')).toHaveAttribute('data-expanded', 'false');

    // 4. Ball-bearing squash toggle switches between dark and light ONLY
    const themeToggle = screen.getByTestId('ball-bearing-theme-toggle');
    expect(themeToggle).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(themeToggle);
    expect(useThemeStore.getState().preference).toBe('light');
    expect(screen.getByTestId('ball-bearing-knob').className).toContain('animate-ball-squash');

    // 5. Clicking circular PFP icon opens origin-aware Account Card directly below (Streak Graph is 1st option)
    fireEvent.click(screen.getByRole('button', { name: /open account menu/i }));
    const accountMenu = screen.getByRole('menu', { name: /account menu/i });
    expect(accountMenu).toHaveAttribute('data-open', 'true');
    expect(accountMenu.style.transformOrigin).toBe('top right');
    expect(accountMenu.style.transitionDuration).toBe('460ms');
    expect(screen.getByText('Riya Sharma')).toBeInTheDocument();
    expect(screen.getByText('@riya_dev')).toBeInTheDocument();
    const menuItems = screen.getAllByRole('menuitem');
    expect(menuItems[0]).toHaveTextContent(/^profile$/i);
    expect(menuItems[0]).toHaveAttribute('href', '/profile/riya_dev');
    expect(menuItems[0]).toHaveAttribute('target', '_blank');
    expect(menuItems[1]).toHaveTextContent(/streak graph/i);
    expect(menuItems[2]).toHaveTextContent(/pos coins/i);
    expect(menuItems[2]).toHaveAttribute('href', '/coins');
    expect(menuItems[2].querySelector('[data-testid="pos-coin-icon"]')).toBeInTheDocument();
    expect(menuItems[3]).toHaveTextContent(/settings/i);
    expect(screen.getByRole('menuitem', { name: /^settings$/i })).toHaveAttribute('href', '/settings');
    expect(screen.getByRole('menuitem', { name: /notifications/i })).toHaveAttribute('href', '/notifications');

    act(() => {
      useNotificationStore.setState({ unreadCount: 3 });
    });
    expect(screen.getByTestId('navbar-unread-notifs-dot')).toBeInTheDocument();
    expect(screen.getByTestId('navbar-unread-notifs')).toHaveTextContent('3');
    act(() => {
      useNotificationStore.getState().clearUnread();
    });
    expect(screen.queryByTestId('navbar-unread-notifs')).not.toBeInTheDocument();

    // Open PFP dropdown & verify Terms & Conditions item sits in account menu
    expect(screen.getByRole('menuitem', { name: /terms & conditions/i })).toHaveAttribute('href', '/terms-and-conditions');

    // Open Streak Graph modal -> shows 12 months, locks scroll, outside click doesn't close, cross returns to open menu
    fireEvent.click(screen.getByRole('menuitem', { name: /streak graph/i }));
    expect(screen.getByRole('dialog', { name: /yearly streak graph/i })).toBeInTheDocument();
    expect(document.body.style.overflow).toBe('hidden');
    fireEvent.mouseDown(document.body);
    expect(screen.getByRole('dialog', { name: /yearly streak graph/i })).toBeInTheDocument();
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.getByTestId('streak-month-1')).toBeInTheDocument();
    expect(screen.getByTestId('streak-month-12')).toBeInTheDocument();
    const closeStreakBtn = screen.getByRole('button', { name: /close streak graph/i });
    fireEvent.mouseDown(closeStreakBtn);
    fireEvent.click(closeStreakBtn);
    expect(screen.queryByRole('dialog', { name: /yearly streak graph/i })).not.toBeInTheDocument();
    expect(screen.getByRole('menu', { name: /account menu/i })).toBeInTheDocument();

    // Clicking circular PFP INSIDE card opens Expanded PFP Modal and closes cleanly while keeping account card open
    fireEvent.click(screen.getByRole('button', { name: /view profile picture/i }));
    expect(screen.getByRole('dialog', { name: /expanded profile picture/i })).toBeInTheDocument();
    const closePfpBtn = screen.getByRole('button', { name: /close profile picture view/i });
    fireEvent.mouseDown(closePfpBtn);
    fireEvent.click(closePfpBtn);
    expect(screen.queryByRole('dialog', { name: /expanded profile picture/i })).not.toBeInTheDocument();
    expect(screen.getByRole('menu', { name: /account menu/i })).toBeInTheDocument();

    // 6. Remember me checkbox (default OFF), Hold 1s to Logout
    const rememberCb = screen.getByLabelText(/remember me/i) as HTMLInputElement;
    expect(rememberCb.checked).toBe(false);
    fireEvent.click(rememberCb);
    expect(rememberCb.checked).toBe(true);
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(postSpy).toHaveBeenCalledWith('/auth/remember-me', { enabled: true });

    const logoutBtn = screen.getByRole('button', { name: /hold to logout/i });
    fireEvent.pointerDown(logoutBtn);
    act(() => {
      vi.advanceTimersByTime(500);
    });
    fireEvent.pointerUp(logoutBtn);
    expect(logoutSpy).not.toHaveBeenCalled();

    fireEvent.pointerDown(logoutBtn);
    act(() => {
      vi.advanceTimersByTime(1050);
    });
    expect(logoutSpy).toHaveBeenCalledTimes(1);
  });

  it('supports SettingsPage PFP confirmation, non-editable email, username availability, OTP password change & history, and top-center toast', async () => {
    vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
      if (url === '/settings') {
        return {
          data: {
            data: {
              user: {
                id: 1,
                first_name: 'Apurb',
                full_name: 'Apurb Baba',
                username: 'apurb_dev',
                username_change_count: 0,
                username_changed_at: null,
                gender: 'M',
                email: 'apurb@example.com',
                phone: null,
                email_verified_at: '2026-12-29 10:00:00',
                phone_verified_at: null,
                status: 'active',
                last_login_at: null,
                created_at: '2026-12-29 10:00:00',
              },
              profile: {
                user_id: 1,
                avatar_url: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
                target_role: 'SDE',
                daily_study_goal_minutes: 180,
                preferred_language: 'cpp',
              },
              settings: { theme: 'dark', exam_default_language: 'cpp' },
              sessions: [],
              password_history: [
                {
                  id: 1,
                  method: 'settings_otp',
                  ip_address: '127.0.0.1',
                  changed_at: '2026-12-29 14:05:09',
                },
              ],
            },
          },
        };
      }
      if (url.startsWith('/settings/check-username?')) {
        return {
          data: {
            data: {
              valid: true,
              available: true,
              is_current: false,
              can_change_username: true,
              message: 'Username available',
            },
          },
        };
      }
      return { data: { data: { csrf_token: 'csrf-1' } } };
    });

    const postSpy = vi.spyOn(api, 'post').mockImplementation(async (url: string) => {
      if (url === '/settings/password/request-otp') {
        return {
          data: {
            data: {
              challenge_token: 'pw-chal-1',
              masked_email: 'ap***@example.com',
              expires_in_seconds: 300,
              dev_otp_preview: '654321',
            },
          },
        };
      }
      if (url === '/settings/password/confirm') {
        return {
          data: {
            data: {
              password_history: [
                {
                  id: 2,
                  method: 'settings_otp',
                  ip_address: '127.0.0.1',
                  changed_at: '2026-12-29 15:10:25',
                },
              ],
            },
          },
        };
      }
      return { data: { data: {} } };
    });

    render(
      <MemoryRouter>
        <ToastContainer />
        <SettingsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/one-time change allowed/i)).toBeInTheDocument();
      expect(screen.getByText(/password change history \(1\)/i)).toBeInTheDocument();
    });

    // No hover caution inside Settings (moved to Registration)
    const uInput = screen.getByLabelText(/^username$/i) as HTMLInputElement;
    expect(uInput.title).toBe('');
    expect(uInput.disabled).toBe(false);

    // Email is non-editable and non-selectable
    const emailInput = screen.getByLabelText(/^email$/i) as HTMLInputElement;
    expect(emailInput.disabled).toBe(true);
    expect(emailInput.readOnly).toBe(true);
    expect(emailInput.className).toContain('select-none');

    // Live username availability check
    fireEvent.change(uInput, { target: { value: 'apurb_new' } });
    await waitFor(() => {
      expect(screen.getByText('Username available')).toBeInTheDocument();
    });

    // Removing PFP opens "Are you sure? Yes / No" confirmation card
    fireEvent.click(screen.getByRole('button', { name: /^remove$/i }));
    expect(screen.getByRole('alertdialog', { name: /confirm profile picture change/i })).toBeInTheDocument();
    expect(screen.getByText(/are you sure\?/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^no$/i }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();

    // Password change uses 2-step email OTP confirmation
    fireEvent.change(screen.getByLabelText(/current password/i), { target: { value: 'OldPass123!' } });
    fireEvent.change(screen.getByLabelText(/^new password$/i), { target: { value: 'NewPass123!' } });
    fireEvent.change(screen.getByLabelText(/confirm new password/i), { target: { value: 'NewPass123!' } });
    fireEvent.click(screen.getByRole('button', { name: /update password/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/settings/password/request-otp',
        expect.objectContaining({ current_password: 'OldPass123!', new_password: 'NewPass123!' })
      );
      expect(screen.getByLabelText(/confirm otp/i)).toBeInTheDocument();
      // Top-center notification renders with Close button
      expect(screen.getByTestId('top-center-notifications')).toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: /close notification/i }).length).toBeGreaterThan(0);
    });

    fireEvent.change(screen.getByLabelText(/confirm otp/i), { target: { value: '654321' } });
    fireEvent.click(screen.getByRole('button', { name: /verify otp & change password/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/settings/password/confirm',
        expect.objectContaining({ challenge_token: 'pw-chal-1', otp: '654321' })
      );
    });

    // Clear any lingering toast store notifications cleanly
    useToastStore.getState().toasts.forEach((t) => useToastStore.getState().dismiss(t.id));
  });

  it('renders DashboardPage dynamic completion ring beside current month streak graph', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({
      data: {
        data: {
          welcome: {
            full_name: 'Apurb Baba',
            date: '2026-12-29',
            timezone: 'Asia/Kolkata',
            streak: 3,
            today_completion_pct: 50,
            completed_tasks: 3,
            total_tasks: 6,
          },
          metrics: {
            total_dsa_solved: 10,
            total_dsa_questions: 251,
            total_study_hours: 12.5,
            current_dsa_streak: 3,
            upcoming_exam: null,
            weekly_completion_rate: 60,
            placement_readiness_score: 48,
            readiness_breakdown: { dsa: 40, cs_fundamentals: 50 },
          },
          today_checklist: [],
          charts: {
            weekly_activity: [],
            difficulty_distribution: [],
            topic_completion: [],
            current_month_streak: {
              year: 2026,
              month: 12,
              month_label: 'Dec 2026',
              days: [
                { date: '2026-12-28', completed: 6, total: 6, pct: 100 },
                { date: '2026-12-29', completed: 3, total: 6, pct: 50 },
              ],
            },
          },
        },
      },
    });

    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      const paperFrame = screen.getByTestId('home-three-d-paper');
      expect(paperFrame).toHaveClass('shader-frame');
      expect(screen.getByTitle('3D Paper')).toBeInTheDocument();
      expect(screen.getByTestId('home-scroll-down-btn')).toBeInTheDocument();
      expect(screen.getByTestId('today-completion-ring')).toHaveAttribute('data-pct', '50');
      expect(screen.getByTestId('current-month-streak-graph')).toBeInTheDocument();
      expect(screen.getByText('Dec 2026')).toBeInTheDocument();
      expect(screen.queryByText('Daily %')).not.toBeInTheDocument();
    });

    const scrollBtn = screen.getByTestId('home-scroll-down-btn');
    const scrollIntoViewMock = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoViewMock;
    fireEvent.click(scrollBtn);
    expect(scrollIntoViewMock).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });

    expect(screen.getByTestId('metric-carousel-container')).toBeInTheDocument();
    expect(screen.getByTestId('metric-carousel-prev')).toBeInTheDocument();
    expect(screen.getByTestId('metric-carousel-next')).toBeInTheDocument();
    expect(screen.getByTestId('metric-card-dsa-solved')).toHaveAttribute('data-expanded', 'true');

    fireEvent.mouseEnter(screen.getByTestId('metric-card-placement-readiness'));
    expect(screen.getByTestId('metric-card-placement-readiness')).toHaveAttribute('data-expanded', 'true');
    expect(screen.getByTestId('metric-card-dsa-solved')).toHaveAttribute('data-expanded', 'false');

    fireEvent.click(screen.getByTestId('metric-carousel-next'));
    expect(screen.getByTestId('metric-card-dsa-solved')).toHaveAttribute('data-expanded', 'false');
  });

  it('renders full-page interactive translucent ice-cube 404 page with mouse rotation', () => {
    render(
      <MemoryRouter>
        <NotFoundPage />
      </MemoryRouter>
    );

    const page = screen.getByTestId('not-found-page');
    const cube = screen.getByTestId('ice-cube-404');
    const initialRotY = Number(cube.getAttribute('data-rot-y'));

    expect(screen.getByLabelText('404')).toBeInTheDocument();
    expect(screen.getByText(/^page not found$/i)).toBeInTheDocument();

    fireEvent(page, new MouseEvent('pointerdown', { bubbles: true, clientX: 200, clientY: 200 }));
    fireEvent(page, new MouseEvent('pointermove', { bubbles: true, clientX: 280, clientY: 160 }));
    fireEvent(page, new MouseEvent('pointerup', { bubbles: true }));

    const finalRotY = Number(cube.getAttribute('data-rot-y'));
    expect(Number.isFinite(finalRotY)).toBe(true);
    expect(finalRotY).not.toBe(initialRotY);
  });
});

