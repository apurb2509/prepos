import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LoginPage } from '../pages/auth/LoginPage';
import { RegisterPage } from '../pages/auth/RegisterPage';
import { api } from '../services/api';
import { useAuthStore } from '../store/authStore';
import { useThemeStore } from '../store/themeStore';

describe('PrepOS Auth & Design System', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    useAuthStore.getState().clearAuth();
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
});

