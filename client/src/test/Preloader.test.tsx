import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Preloader } from '../components/common/Preloader';
import { LoginPage } from '../pages/auth/LoginPage';
import { App } from '../App';
import { useAuthStore } from '../store/authStore';
import { usePreloaderStore } from '../store/preloaderStore';
import { useToastStore } from '../store/toastStore';

function mockNavType(type: 'reload' | 'navigate') {
  Object.defineProperty(performance, 'getEntriesByType', {
    configurable: true,
    writable: true,
    value: vi.fn().mockImplementation((entryType: string) =>
      entryType === 'navigation' ? [{ type }] : []
    ),
  });
}

describe('PrepOS Scramble-Decode Preloader', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockNavType('reload');
    window.history.pushState({}, '', '/dashboard');
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('prefers-reduced-motion'),
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  });

  const originalFetchMe = useAuthStore.getState().fetchMe;

  afterEach(() => {
    vi.useRealTimers();
    window.history.pushState({}, '', '/');
    useAuthStore.setState({ user: null, initialized: false, fetchMe: originalFetchMe });
    usePreloaderStore.setState({ phase: 'scrambling' });
    useToastStore.setState({ toasts: [] });
  });

  it('renders on solid white background and slides upward when site reloads while logged in', () => {
    useAuthStore.setState({
      initialized: true,
      user: {
        id: 1,
        full_name: 'Apurb Baba',
        username: 'apurb',
        email: 'apurb@example.com',
        phone: null,
        email_verified_at: null,
        phone_verified_at: null,
        status: 'active',
        last_login_at: null,
        created_at: '2026-12-29',
      },
    });

    render(<Preloader />);
    const preloader = screen.getByTestId('prepos-preloader');
    expect(preloader).toBeInTheDocument();
    expect(preloader.className).toContain('bg-white');
    expect(screen.getByLabelText('PrepOS.')).toBeInTheDocument();
    expect(screen.getByTestId('prepos-tagline-typewriter')).toHaveTextContent(
      'Prepare · Practice · Perform'
    );

    act(() => {
      vi.advanceTimersByTime(900);
    });

    expect(usePreloaderStore.getState().phase).toBe('fading');
    expect(preloader.style.transform).toContain('-100%');

    act(() => {
      vi.advanceTimersByTime(800);
    });

    expect(screen.queryByTestId('prepos-preloader')).not.toBeInTheDocument();
    expect(usePreloaderStore.getState().phase).toBe('done');
  });

  it('slides upward to reveal the white-theme LoginPage when site reloads while logged out', () => {
    useAuthStore.setState({ initialized: true, user: null });

    render(
      <MemoryRouter>
        <Preloader />
        <LoginPage />
      </MemoryRouter>
    );

    expect(screen.getByTestId('prepos-preloader')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1800);
    });

    expect(screen.queryByTestId('prepos-preloader')).not.toBeInTheDocument();
    expect(usePreloaderStore.getState().phase).toBe('done');
    expect(screen.getByRole('heading', { name: /sign in to your workspace/i })).toBeInTheDocument();
  });

  it('strictly skips preloader when opening a link directly (non-reload navigation)', () => {
    mockNavType('navigate');
    useAuthStore.setState({ initialized: true, user: null });

    render(<Preloader />);

    expect(screen.queryByTestId('prepos-preloader')).not.toBeInTheDocument();
    expect(usePreloaderStore.getState().phase).toBe('done');
  });

  it('never shows preloader or welcome toast on 404 routes and shows 404 immediately', () => {
    mockNavType('reload');
    window.history.pushState({}, '', '/some-nonexistent-link');
    useAuthStore.setState({
      initialized: true,
      user: {
        id: 1,
        full_name: 'Apurb Baba',
        username: 'apurb',
        email: 'apurb@example.com',
        phone: null,
        email_verified_at: null,
        phone_verified_at: null,
        status: 'active',
        last_login_at: null,
        created_at: '2026-12-29',
      },
      fetchMe: vi.fn().mockResolvedValue(undefined),
    });

    render(<App />);

    expect(screen.queryByTestId('prepos-preloader')).not.toBeInTheDocument();
    expect(screen.getByTestId('not-found-page')).toBeInTheDocument();
    expect(screen.getByText(/^page not found$/i)).toBeInTheDocument();
    expect(screen.queryByText(/welcome back/i)).not.toBeInTheDocument();
    expect(useToastStore.getState().toasts).toHaveLength(0);
  });
});
