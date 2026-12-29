import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react';
import { api, ensureCsrfToken } from '../../services/api';
import { useToastStore } from '../../store/toastStore';
import { AuthBackdrop } from '../../components/auth/AuthBackdrop';
import { OtpSixBoxInput, type OtpVerifyState } from '../../components/auth/OtpSixBoxInput';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const pushToast = useToastStore((s) => s.push);

  const [step, setStep] = useState<'request' | 'verify' | 'reset'>('request');
  const [identifier, setIdentifier] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [verifyStatus, setVerifyStatus] = useState<OtpVerifyState>('idle');
  const [otpError, setOtpError] = useState<string>('');
  const [recoveryToken, setRecoveryToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [requestError, setRequestError] = useState('');
  const [resetError, setResetError] = useState('');

  const transitionTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  const requestOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!identifier.trim()) {
      setRequestError('Email or username is required');
      return;
    }
    setRequestError('');
    setLoading(true);
    try {
      await ensureCsrfToken();
      const res = await api.post('/auth/forgot-password', { identifier: identifier.trim() });
      const data = res.data?.data ?? {};
      const preview = data.dev_otp_preview as string | undefined;
      const masked = (data.masked_email as string | undefined) || '';
      const token = (data.challenge_token as string | undefined) || '';

      setMaskedEmail(masked);
      setChallengeToken(token);
      setOtpDigits(['', '', '', '', '', '']);
      setVerifyStatus('idle');
      setOtpError('');

      pushToast({
        variant: 'info',
        title: 'OTP Issued',
        description: preview
          ? `Sent to ${masked || identifier.trim()} (Dev OTP: ${preview})`
          : masked
            ? `OTP sent to the registered email ${masked}`
            : res.data?.message,
      });
      setStep('verify');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Request failed';
      setRequestError(msg);
      pushToast({ variant: 'error', title: 'Error', description: msg });
    } finally {
      setLoading(false);
    }
  };

  const otpCode = otpDigits.join('');

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otpCode.length !== 6) {
      setVerifyStatus('error');
      setOtpError('Enter all 6 digits');
      return;
    }

    setVerifyStatus('checking');
    setOtpError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/verify-otp', {
        challenge_token: challengeToken,
        otp: otpCode,
      });
      setRecoveryToken(res.data?.data?.recovery_token || '');
      setVerifyStatus('verified');
      pushToast({ variant: 'success', title: 'OTP Verified' });

      transitionTimerRef.current = window.setTimeout(() => {
        setStep('reset');
      }, 950);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Invalid OTP';
      setVerifyStatus('error');
      setOtpError(msg);
      pushToast({ variant: 'error', title: 'Verification failed', description: msg });
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setResetError('Password must be at least 8 characters');
      return;
    }
    if (password !== confirmPassword) {
      setResetError('Passwords do not match');
      return;
    }
    setResetError('');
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
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Reset failed';
      setResetError(msg);
      pushToast({ variant: 'error', title: 'Error', description: msg });
    } finally {
      setLoading(false);
    }
  };

  const inputBaseClass =
    '!bg-white/65 backdrop-blur-md !text-[#0F172A] border-white/85 placeholder:!text-[#64748B] focus:border-[#12165c] focus:ring-[#12165c]/20';

  return (
    <div className="relative h-dvh w-screen overflow-hidden flex items-center justify-center p-4 bg-[#F7F8FC] text-[#172033]">
      <AuthBackdrop />

      <div className="relative z-10 w-full max-w-md space-y-4">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-white/60 backdrop-blur-xl border border-white/85 shadow-[0_12px_30px_rgba(18,22,92,0.14)] text-[#12165c]">
            {step === 'verify' && verifyStatus === 'verified' ? (
              <svg viewBox="0 0 52 52" className="w-9 h-9" aria-label="OTP verified checkmark">
                <circle
                  cx="26"
                  cy="26"
                  r="22"
                  fill="none"
                  stroke="#16A34A"
                  strokeWidth="3.5"
                  strokeDasharray="138"
                  strokeDashoffset="0"
                  style={{ animation: 'telegramRingDraw 420ms ease-out forwards' }}
                />
                <path
                  d="M15 27 L23 34 L38 19"
                  fill="none"
                  stroke="#16A34A"
                  strokeWidth="3.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="36"
                  strokeDashoffset="0"
                  style={{ animation: 'telegramCheckDraw 360ms 180ms ease-out both' }}
                />
              </svg>
            ) : step === 'reset' ? (
              <ShieldCheck className="w-6 h-6 text-[#12165c]" />
            ) : (
              <KeyRound className="w-6 h-6 text-[#12165c]" />
            )}
          </div>

          <h1 className="text-xl font-bold tracking-tight text-[#12165c]">
            {step === 'request'
              ? 'Password Recovery'
              : step === 'verify'
                ? verifyStatus === 'verified'
                  ? 'Code Verified!'
                  : 'Enter 6-Digit OTP'
                : 'Set New Password'}
          </h1>

          <p className="text-xs font-medium text-[#334155]">
            {step === 'request'
              ? 'Verify a 6-digit OTP (5-minute expiry) to reset your password.'
              : step === 'verify'
                ? maskedEmail
                  ? `OTP sent to the registered email ${maskedEmail}`
                  : `If an account matches ${identifier}, an OTP was sent to its registered email.`
                : 'Choose a strong password for your PrepOS account.'}
          </p>
        </div>

        <div className="rounded-3xl bg-white/45 backdrop-blur-xl border border-white/75 ring-1 ring-[#12165c]/10 shadow-[0_24px_60px_rgba(18,22,92,0.16)] px-6 py-7">
          {step === 'request' && (
            <form
              onSubmit={requestOtp}
              className="space-y-5 [&_label]:!text-[#1E293B] [&_label]:!font-semibold"
              noValidate
            >
              <Input
                id="recovery-identifier"
                label="Email or Username"
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  if (requestError) setRequestError('');
                }}
                placeholder="you@example.com or username"
                error={requestError}
                errorDisplay="tooltip"
                className={`!py-3 ${inputBaseClass}`}
              />
              <Button
                type="submit"
                className="w-full !py-3 !bg-[#3730A3] hover:!bg-[#312E81] active:!bg-[#1E1B4B] !text-white shadow-lg shadow-[#3730A3]/25"
                loading={loading}
              >
                Send 6-Digit OTP
              </Button>
            </form>
          )}

          {step === 'verify' && (
            <form onSubmit={verifyOtp} className="space-y-5" noValidate>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#1E293B]">Verification Code</span>
                  <button
                    type="button"
                    onClick={() => {
                      setStep('request');
                      setVerifyStatus('idle');
                      setOtpError('');
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#12165c] hover:underline"
                  >
                    <ArrowLeft className="w-3 h-3" />
                    Change account
                  </button>
                </div>

                <OtpSixBoxInput
                  digits={otpDigits}
                  onChange={setOtpDigits}
                  status={verifyStatus}
                  error={otpError}
                  onClearError={() => {
                    if (verifyStatus === 'error') {
                      setVerifyStatus('idle');
                      setOtpError('');
                    }
                  }}
                />
              </div>

              <Button
                type="submit"
                disabled={verifyStatus === 'verified'}
                className={`w-full !py-3 shadow-lg transition-colors ${
                  verifyStatus === 'verified'
                    ? '!bg-[#16A34A] !text-white shadow-[#16A34A]/25'
                    : '!bg-[#3730A3] hover:!bg-[#312E81] active:!bg-[#1E1B4B] !text-white shadow-[#3730A3]/25'
                }`}
                loading={loading}
              >
                {verifyStatus === 'verified' ? 'Verified!' : 'Verify OTP'}
              </Button>

              <div className="text-center">
                <button
                  type="button"
                  disabled={loading || verifyStatus === 'verified'}
                  onClick={() => void requestOtp()}
                  className="text-xs font-semibold text-[#12165c] hover:underline disabled:opacity-50"
                >
                  Resend 6-digit OTP
                </button>
              </div>
            </form>
          )}

          {step === 'reset' && (
            <form
              onSubmit={resetPassword}
              className="space-y-4 [&_label]:!text-[#1E293B] [&_label]:!font-semibold"
              noValidate
            >
              <Input
                id="reset-password"
                label="New Password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (resetError) setResetError('');
                }}
                placeholder="Minimum 8 characters"
                error={resetError && password.length < 8 ? resetError : undefined}
                errorDisplay="tooltip"
                className={`!py-3 ${inputBaseClass}`}
                rightAdornment={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="text-[#475569] hover:text-[#12165c] p-0.5 flex items-center"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                }
              />
              <Input
                id="reset-confirm-password"
                label="Confirm New Password"
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (resetError) setResetError('');
                }}
                placeholder="Repeat new password"
                error={resetError && password.length >= 8 ? resetError : undefined}
                errorDisplay="tooltip"
                className={`!py-3 ${inputBaseClass}`}
              />
              <Button
                type="submit"
                className="w-full !py-3 !bg-[#3730A3] hover:!bg-[#312E81] active:!bg-[#1E1B4B] !text-white shadow-lg shadow-[#3730A3]/25"
                loading={loading}
              >
                Update Password
              </Button>
            </form>
          )}
        </div>

        <p className="text-center text-xs font-medium text-[#1E293B]">
          <Link to="/login" className="text-[#12165c] font-bold hover:underline">
            Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
