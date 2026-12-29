import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { api, ensureCsrfToken } from '../../services/api';
import { useToastStore } from '../../store/toastStore';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const pushToast = useToastStore((s) => s.push);

  const [step, setStep] = useState<'request' | 'verify' | 'reset'>('request');
  const [identifier, setIdentifier] = useState('');
  const [otp, setOtp] = useState('');
  const [recoveryToken, setRecoveryToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const requestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await ensureCsrfToken();
      const res = await api.post('/auth/forgot-password', { identifier });
      const preview = res.data?.data?.dev_otp_preview;
      pushToast({
        variant: 'info',
        title: 'OTP Issued',
        description: preview ? `Dev OTP Preview: ${preview}` : res.data?.message,
      });
      setStep('verify');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Request failed';
      pushToast({ variant: 'error', title: 'Error', description: msg });
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/auth/verify-otp', { identifier, otp });
      setRecoveryToken(res.data?.data?.recovery_token || '');
      pushToast({ variant: 'success', title: 'OTP Verified' });
      setStep('reset');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Invalid OTP';
      pushToast({ variant: 'error', title: 'Verification failed', description: msg });
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      pushToast({ variant: 'error', title: 'Passwords do not match' });
      return;
    }
    setLoading(true);
    try {
      await api.post('/auth/reset-password', {
        recovery_token: recoveryToken,
        password,
        confirm_password: confirmPassword,
      });
      pushToast({ variant: 'success', title: 'Password updated', description: 'You can now sign in.' });
      navigate('/login');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Reset failed';
      pushToast({ variant: 'error', title: 'Error', description: msg });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-app flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-primary/15 border border-primary/30 text-primary">
            <KeyRound className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-main">Password Recovery</h1>
          <p className="text-sm text-muted">Verify a 6-digit OTP (5-minute expiry) to reset your password.</p>
        </div>

        <Card>
          {step === 'request' && (
            <form onSubmit={requestOtp} className="space-y-4">
              <Input
                label="Email or Username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="you@example.com"
                required
              />
              <Button type="submit" className="w-full" loading={loading}>
                Send 6-Digit OTP
              </Button>
            </form>
          )}

          {step === 'verify' && (
            <form onSubmit={verifyOtp} className="space-y-4">
              <Input
                label="6-Digit OTP Code"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                maxLength={6}
                required
              />
              <Button type="submit" className="w-full" loading={loading}>
                Verify OTP
              </Button>
            </form>
          )}

          {step === 'reset' && (
            <form onSubmit={resetPassword} className="space-y-4">
              <Input
                label="New Password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                required
              />
              <Input
                label="Confirm New Password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
                required
              />
              <Button type="submit" className="w-full" loading={loading}>
                Update Password
              </Button>
            </form>
          )}
        </Card>

        <p className="text-center text-xs text-muted">
          <Link to="/login" className="text-primary hover:underline">
            Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}

