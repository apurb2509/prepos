import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Preloader } from '../components/common/Preloader';
import { LoginPage } from '../pages/auth/LoginPage';
import { useAuthStore } from '../store/authStore';
import { usePreloaderStore } from '../store/preloaderStore';

describe('PrepOS Scramble-Decode Preloader', () => {
  beforeEach(() => {
    vi.useFakeTimers();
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

  afterEach(() => {
    vi.useRealTimers();
    useAuthStore.setState({ user: null, initialized: false });
    usePreloaderStore.setState({ phase: 'done' });
  });

  it('vanishes cleanly when the user is already logged in', () => {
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
    expect(screen.getByTestId('prepos-preloader')).toBeInTheDocument();
    expect(screen.getByText('Prep')).toBeInTheDocument();
    expect(screen.getByText('OS')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1300);
    });

    expect(screen.queryByTestId('prepos-preloader')).not.toBeInTheDocument();
    expect(usePreloaderStore.getState().phase).toBe('done');
  });

  it('docks PrepOS above LoginPage and removes gradient when logged out', () => {
    useAuthStore.setState({ initialized: true, user: null });

    render(
      <MemoryRouter>
        <Preloader />
        <LoginPage />
      </MemoryRouter>
    );

    expect(screen.getByTestId('prepos-preloader')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(480);
    });

    expect(usePreloaderStore.getState().phase).toBe('docking');

    act(() => {
      vi.advanceTimersByTime(750);
    });

    expect(screen.queryByTestId('prepos-preloader')).not.toBeInTheDocument();
    expect(usePreloaderStore.getState().phase).toBe('done');
    expect(screen.getByRole('heading', { name: /sign in to your workspace/i })).toBeInTheDocument();
    const bgImg = document.querySelector('img');
    expect(bgImg?.getAttribute('src')).toContain('landing_page');
  });
});

