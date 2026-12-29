import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { LoginPage } from '../pages/auth/LoginPage';
import { RegisterPage } from '../pages/auth/RegisterPage';
import { useThemeStore } from '../store/themeStore';

describe('PrepOS Auth & Design System', () => {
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
});

