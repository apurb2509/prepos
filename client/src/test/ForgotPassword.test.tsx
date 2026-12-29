import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ForgotPasswordPage } from '../pages/auth/ForgotPasswordPage';
import { api } from '../services/api';

describe('PrepOS Password Recovery (6-Box OTP & Telegram Animation)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('renders 5 rotating background images and transitions to 6 OTP boxes with Telegram verification animation', async () => {
    const postSpy = vi.spyOn(api, 'post').mockImplementation(async (url: string) => {
      if (url === '/auth/forgot-password') {
        return {
          data: {
            success: true,
            data: {
              challenge_token: 'chal-tok-123',
              masked_email: 'it*****45@gmail.com',
              dev_otp_preview: '123456',
            },
            message: 'OTP sent to the registered email it*****45@gmail.com.',
          },
        };
      }
      if (url === '/auth/verify-otp') {
        return { data: { success: true, data: { recovery_token: 'tok-abc' }, message: 'Verified' } };
      }
      return { data: { success: true, message: 'OK' } };
    });

    vi.spyOn(api, 'get').mockResolvedValue({ data: { data: { csrf_token: 'csrf-1' } } });

    render(
      <MemoryRouter>
        <ForgotPasswordPage />
      </MemoryRouter>
    );

    expect(screen.getAllByTestId('login-bg-image')).toHaveLength(5);

    fireEvent.change(screen.getByLabelText(/email or username/i), {
      target: { value: 'apurb_dev' },
    });
    fireEvent.click(screen.getByRole('button', { name: /send 6-digit otp/i }));

    await waitFor(() => {
      expect(screen.getByTestId('otp-box-group')).toBeInTheDocument();
    });
    expect(
      screen.getByText(/otp sent to the registered email it\*\*\*\*\*45@gmail\.com/i)
    ).toBeInTheDocument();

    for (let i = 0; i < 6; i++) {
      const box = screen.getByLabelText(`OTP digit ${i + 1}`);
      fireEvent.change(box, { target: { value: String(i + 1) } });
    }

    vi.useFakeTimers();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /verify otp/i }));
      await Promise.resolve();
    });

    expect(postSpy).toHaveBeenCalledWith('/auth/verify-otp', {
      challenge_token: 'chal-tok-123',
      otp: '123456',
    });

    expect(screen.getByTestId('otp-box-group')).toHaveAttribute('data-verify-state', 'verified');
    expect(screen.getByLabelText(/otp verified checkmark/i)).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(screen.getByRole('heading', { name: /set new password/i })).toBeInTheDocument();
  });

  it('triggers error state shake when OTP is incomplete', () => {
    vi.spyOn(api, 'post').mockResolvedValue({
      data: { success: true, data: {}, message: 'Issued' },
    });
    vi.spyOn(api, 'get').mockResolvedValue({ data: { data: { csrf_token: 'csrf-1' } } });

    render(
      <MemoryRouter>
        <ForgotPasswordPage />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/email or username/i), {
      target: { value: 'apurb@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /send 6-digit otp/i }));

    return waitFor(() => {
      expect(screen.getByTestId('otp-box-group')).toBeInTheDocument();
    }).then(() => {
      fireEvent.click(screen.getByRole('button', { name: /verify otp/i }));
      expect(screen.getByTestId('otp-box-group')).toHaveAttribute('data-verify-state', 'error');
    });
  });
});

