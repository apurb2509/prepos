import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  BarChart3,
  BookOpen,
  Calendar,
  Camera,
  ClipboardCheck,
  Code2,
  Eye,
  EyeOff,
  MailCheck,
  Trophy,
} from 'lucide-react';
import { api, ensureCsrfToken } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useToastStore } from '../../store/toastStore';
import {
  COUNTRY_CODES,
  SECURITY_QUESTIONS,
  loginSchema,
  registerSchema,
  type LoginValues,
  type RegisterValues,
} from '../../utils/authSchemas';
import { AuthBackdrop } from '../../components/auth/AuthBackdrop';
import { AvatarCropModal } from '../../components/auth/AvatarCropModal';
import { AvatarPreviewModal } from '../../components/auth/AvatarPreviewModal';
import { DobCalendarField } from '../../components/auth/DobCalendarField';
import { MiloMascot, type MiloMood } from '../../components/auth/MiloMascot';
import { OtpSixBoxInput, type OtpVerifyState } from '../../components/auth/OtpSixBoxInput';
import { Button } from '../../components/common/Button';
import { ErrorBubble } from '../../components/common/ErrorBubble';
import { Input } from '../../components/common/Input';
import { UserAvatarIcon } from '../../components/common/UserAvatarIcon';
import { TRUSTED_LOGIN_STORAGE_KEY } from '../../components/layout/TopBar';

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const GENDERS = ['M', 'F', 'Others'] as const;

const PREPOS_FEATURES = [
  {
    icon: Code2,
    title: 'Daily 3-Question DSA Engine',
    detail: 'Balanced Easy, Moderate & Hard problems with full attempt history.',
  },
  {
    icon: ClipboardCheck,
    title: 'Three-Day Timed Examinations',
    detail: 'Automated 90-minute assessments across Java, Python, and C++.',
  },
  {
    icon: Trophy,
    title: 'CP Contests & Isolated Compiler',
    detail: 'Sandboxed code execution with scoreboards and opt-in integrity logs.',
  },
  {
    icon: Calendar,
    title: 'Unified Calendar & Question Planner',
    detail: 'Schedule practice, upload questions, and stay on top of revisions.',
  },
  {
    icon: BookOpen,
    title: 'CS Fundamentals & Placement Hub',
    detail: 'Track OS, DBMS, CN, OOP, projects, companies, and mock interviews.',
  },
  {
    icon: BarChart3,
    title: 'Analytics & Offline-Ready PWA',
    detail: 'Readiness breakdown, activity trends, and offline task syncing.',
  },
];

interface LoginPageProps {
  initialMode?: 'login' | 'register';
}

export function LoginPage({ initialMode = 'login' }: LoginPageProps) {
  const navigate = useNavigate();
  const setSessionData = useAuthStore((s) => s.setSessionData);
  const pushToast = useToastStore((s) => s.push);

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'none' | 'text' | 'password'>('none');
  const [typedLength, setTypedLength] = useState(0);
  const [jitterActive, setJitterActive] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const jitterTimerRef = useRef<number | null>(null);
  const [rawAvatarSrc, setRawAvatarSrc] = useState<string | null>(null);
  const [croppedAvatar, setCroppedAvatar] = useState<string | null>(null);
  const [previewAvatarOpen, setPreviewAvatarOpen] = useState(false);

  const [emailVerifyChallenge, setEmailVerifyChallenge] = useState<{
    token: string;
    maskedEmail: string;
    identifier: string;
  } | null>(null);
  const [emailOtpDigits, setEmailOtpDigits] = useState<string[]>(Array(6).fill(''));
  const [emailOtpStatus, setEmailOtpStatus] = useState<OtpVerifyState>('idle');
  const [emailOtpError, setEmailOtpError] = useState('');
  const [resendingEmailOtp, setResendingEmailOtp] = useState(false);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    return () => {
      if (jitterTimerRef.current) {
        window.clearTimeout(jitterTimerRef.current);
      }
    };
  }, []);

  const triggerJitter = () => {
    setJitterActive(false);
    window.requestAnimationFrame(() => {
      setJitterActive(true);
      if (jitterTimerRef.current) {
        window.clearTimeout(jitterTimerRef.current);
      }
      jitterTimerRef.current = window.setTimeout(() => setJitterActive(false), 400);
    });
  };

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    reValidateMode: 'onChange',
    defaultValues: {
      identifier: '',
      password: '',
      remember_me:
        typeof localStorage !== 'undefined' &&
        localStorage.getItem('prepos_remember_password') === 'true',
    },
  });

  const registerForm = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    reValidateMode: 'onChange',
    defaultValues: {
      first_name: '',
      last_name: '',
      username: '',
      email: '',
      country_code: '+91',
      phone: '',
      gender: 'M',
      dob: '',
      security_question: SECURITY_QUESTIONS[0],
      security_answer: '',
      password: '',
      confirm_password: '',
      terms_accepted: false,
    },
  });

  const selectedGender = registerForm.watch('gender');
  const selectedDob = registerForm.watch('dob');
  const genderIndex = Math.max(0, GENDERS.indexOf(selectedGender));

  const identifierField = loginForm.register('identifier');
  const passwordField = loginForm.register('password');

  const regFirstName = registerForm.register('first_name');
  const regLastName = registerForm.register('last_name');
  const regUsername = registerForm.register('username');
  const regEmail = registerForm.register('email');
  const regPhone = registerForm.register('phone');
  const regSecurityAnswer = registerForm.register('security_answer');
  const regPassword = registerForm.register('password');
  const regConfirm = registerForm.register('confirm_password');
  const watchedRegUsername = registerForm.watch('username');

  const [regUsernameCheck, setRegUsernameCheck] = useState<'idle' | 'available' | 'taken'>('idle');
  const [trustedAccount, setTrustedAccount] = useState<{
    remember_token: string;
    account: { full_name: string; username: string; gender?: string | null; avatar_url?: string | null };
  } | null>(() => {
    try {
      const raw = localStorage.getItem(TRUSTED_LOGIN_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed?.remember_token && parsed?.account?.username ? parsed : null;
    } catch {
      return null;
    }
  });
  const [quickLoggingIn, setQuickLoggingIn] = useState(false);

  useEffect(() => {
    const clean = (watchedRegUsername || '').trim();
    if (mode !== 'register' || !/^[a-zA-Z0-9_]{3,30}$/.test(clean)) {
      setRegUsernameCheck('idle');
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const res = await api.get(`/auth/check-username?username=${encodeURIComponent(clean)}`);
        setRegUsernameCheck(res.data?.data?.available ? 'available' : 'taken');
      } catch {
        setRegUsernameCheck('idle');
      }
    }, 260);
    return () => window.clearTimeout(timer);
  }, [watchedRegUsername, mode]);

  const handleQuickLogin = async () => {
    if (!trustedAccount?.remember_token || quickLoggingIn) return;
    setQuickLoggingIn(true);
    try {
      await ensureCsrfToken();
      const res = await api.post('/auth/quick-login', {
        remember_token: trustedAccount.remember_token,
      });
      setSessionData(res.data?.data);
      pushToast({ variant: 'success', title: `Signed in as @${trustedAccount.account.username}` });
      navigate('/dashboard');
    } catch (err: unknown) {
      localStorage.removeItem(TRUSTED_LOGIN_STORAGE_KEY);
      localStorage.setItem('prepos_remember_me', 'false');
      setTrustedAccount(null);
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Saved session expired. Please sign in with your password.';
      pushToast({ variant: 'error', title: 'Quick login expired', description: msg });
    } finally {
      setQuickLoggingIn(false);
    }
  };

  const isRegister = mode === 'register';
  const activeErrors = isRegister ? registerForm.formState.errors : loginForm.formState.errors;
  const hasErrors =
    (isRegister && emailVerifyChallenge ? Boolean(emailOtpError) : Object.keys(activeErrors).length > 0);

  // Mood rules:
  // - Password focused -> hiding eyes
  // - Faulty boxes present -> sad
  // - Text box clicked/focused & valid -> watching (happy)
  // - Normal idle -> greeting (happy)
  const miloMood: MiloMood =
    focusedField === 'password'
      ? 'hiding_eyes'
      : hasErrors
        ? 'sad'
        : focusedField === 'text'
          ? 'watching'
          : 'greeting';

  const switchMode = (nextMode: 'login' | 'register') => {
    setFocusedField('none');
    setTypedLength(0);
    setJitterActive(false);
    setEmailVerifyChallenge(null);
    setEmailOtpDigits(Array(6).fill(''));
    setEmailOtpStatus('idle');
    setEmailOtpError('');
    setMode(nextMode);
  };

  const handleAvatarSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      pushToast({ variant: 'error', title: 'Invalid file', description: 'Please choose an image file.' });
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      pushToast({
        variant: 'error',
        title: 'Image too large',
        description: 'Profile picture must be 5 MB or smaller.',
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawAvatarSrc(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const onLoginSubmit = async (values: LoginValues) => {
    try {
      await ensureCsrfToken();
      const res = await api.post('/auth/login', values);
      const payload = res.data?.data;
      setSessionData(payload);
      const displayName =
        payload?.user?.first_name?.trim() ||
        payload?.user?.full_name?.trim()?.split(/\s+/)[0] ||
        payload?.user?.username ||
        'there';
      pushToast({
        variant: 'success',
        title: `Welcome back, ${displayName}!`,
        description: 'Good luck on your preparation!',
      });
      navigate('/home');
    } catch (err: unknown) {
      const responseData = (
        err as {
          response?: {
            status?: number;
            data?: {
              message?: string;
              data?: {
                verification_required?: boolean;
                challenge_token?: string;
                masked_email?: string;
              };
            };
          };
        }
      )?.response;

      if (responseData?.status === 403 && responseData.data?.data?.verification_required) {
        const challengeToken = responseData.data.data.challenge_token || '';
        const maskedEmail = responseData.data.data.masked_email || 'your registered email';
        setEmailVerifyChallenge({
          token: challengeToken,
          maskedEmail,
          identifier: values.identifier.trim(),
        });
        setEmailOtpDigits(Array(6).fill(''));
        setEmailOtpStatus('idle');
        setEmailOtpError('');
        setMode('register');
        pushToast({
          variant: 'info',
          title: 'Email verification required',
          description: `Enter the 6-digit OTP sent to ${maskedEmail}.`,
        });
        return;
      }

      const msg =
        responseData?.data?.message || 'Could not sign in. Please check your credentials.';
      pushToast({ variant: 'error', title: 'Sign in failed', description: msg });
    }
  };

  const onRegisterSubmit = async (values: RegisterValues) => {
    try {
      await ensureCsrfToken();
      const trimmedPhone = values.phone ? values.phone.trim() : '';
      const formattedPhone = trimmedPhone ? `${values.country_code} ${trimmedPhone}` : '';
      const res = await api.post('/auth/register', {
        ...values,
        full_name: `${values.first_name.trim()} ${values.last_name.trim()}`,
        phone: formattedPhone,
        phone_country_code: values.country_code,
        phone_number: trimmedPhone,
        avatar_url: croppedAvatar,
      });
      const payload = res.data?.data;
      if (payload?.verification_required && payload?.challenge_token) {
        const maskedEmail = payload.masked_email || values.email.trim();
        setEmailVerifyChallenge({
          token: payload.challenge_token,
          maskedEmail,
          identifier: values.email.trim(),
        });
        setEmailOtpDigits(Array(6).fill(''));
        setEmailOtpStatus('idle');
        setEmailOtpError('');
        pushToast({
          variant: 'success',
          title: 'Verification code sent',
          description: `Check ${maskedEmail} for your 6-digit OTP.`,
        });
        return;
      }

      setSessionData(payload);
      pushToast({ variant: 'success', title: 'Account created', description: 'Welcome to PrepOS.' });
      navigate('/dashboard');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Registration failed.';
      pushToast({ variant: 'error', title: 'Could not register', description: msg });
    }
  };

  const handleVerifyEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailVerifyChallenge) return;

    const code = emailOtpDigits.join('');
    if (!/^\d{6}$/.test(code)) {
      setEmailOtpError('Enter the 6-digit OTP sent to your email.');
      setEmailOtpStatus('error');
      triggerJitter();
      return;
    }

    setEmailOtpError('');
    setEmailOtpStatus('checking');
    try {
      await ensureCsrfToken();
      const res = await api.post('/auth/verify-email-otp', {
        challenge_token: emailVerifyChallenge.token,
        otp: code,
      });
      setEmailOtpStatus('verified');
      const payload = res.data?.data;
      window.setTimeout(() => {
        setSessionData(payload);
        pushToast({
          variant: 'success',
          title: 'Email verified',
          description: 'Welcome to PrepOS.',
        });
        navigate('/dashboard');
      }, 650);
    } catch (err: unknown) {
      setEmailOtpStatus('error');
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Invalid or expired OTP code.';
      setEmailOtpError(msg);
      triggerJitter();
    }
  };

  const handleResendEmailOtp = async () => {
    if (!emailVerifyChallenge || resendingEmailOtp) return;
    setResendingEmailOtp(true);
    setEmailOtpError('');
    try {
      await ensureCsrfToken();
      const res = await api.post('/auth/resend-verification', {
        identifier: emailVerifyChallenge.identifier,
      });
      const payload = res.data?.data;
      if (payload?.challenge_token) {
        setEmailVerifyChallenge((prev) =>
          prev
            ? {
                ...prev,
                token: payload.challenge_token,
                maskedEmail: payload.masked_email || prev.maskedEmail,
              }
            : prev
        );
      }
      setEmailOtpDigits(Array(6).fill(''));
      setEmailOtpStatus('idle');
      pushToast({
        variant: 'info',
        title: 'New OTP sent',
        description: `Verification code sent to ${emailVerifyChallenge.maskedEmail}.`,
      });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Could not resend verification code.';
      pushToast({ variant: 'error', title: 'Resend failed', description: msg });
    } finally {
      setResendingEmailOtp(false);
    }
  };

  const inputBaseClass =
    '!bg-white/65 backdrop-blur-md !text-[#0F172A] border-white/85 placeholder:!text-[#64748B] focus:border-[#12165c] focus:ring-[#12165c]/20';

  return (
    <div className="relative h-dvh w-screen overflow-hidden flex items-center justify-center p-2 sm:p-3 lg:px-6 lg:py-2 bg-[#F7F8FC] text-[#172033]">
      <AuthBackdrop />

      <div className="relative z-10 w-full max-w-[1440px] h-full mx-auto grid grid-cols-1 lg:grid-cols-[1fr_1px_1fr] items-center gap-6 lg:gap-8">
        {/* LEFT HALF (50%): Milo + 3D Flippable Card (Compact Login / Tall Register) */}
        <section className="w-full h-full flex items-center justify-center overflow-hidden">
          <div className="w-full flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-1">
            {/* Milo beside the card within left 50% */}
            <div
              className={`shrink-0 z-20 hidden sm:block transition-all duration-500 ease-out ${isRegister
                ? 'sm:-mr-4 sm:translate-y-2 sm:scale-[0.86]'
                : 'sm:-mr-2 sm:mt-8 scale-100'
                }`}
            >
              <MiloMascot mood={miloMood} lookProgress={Math.min(1, typedLength / 24)} />
            </div>

            {/* 3D Flip Container */}
            <div
              data-testid="auth-flip-card"
              data-auth-mode={mode}
              className={`w-full space-y-2 transition-[max-width] duration-500 ease-out ${isRegister ? 'max-w-[535px]' : 'max-w-[385px]'
                }`}
              style={{ perspective: '1400px' }}
            >
              <h1 className="text-center text-lg sm:text-xl font-bold tracking-tight text-[#12165c]">
                {isRegister
                  ? emailVerifyChallenge
                    ? 'Verify your email'
                    : 'Create your PrepOS account'
                  : 'Sign in to your workspace'}
              </h1>

              {/* Flippable 3D Surface */}
              <div
                className="relative grid transition-transform duration-700"
                style={{
                  transformStyle: 'preserve-3d',
                  transform: isRegister ? 'rotateY(180deg)' : 'rotateY(0deg)',
                  transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                {/* FRONT FACE: Compact Login Box */}
                <div
                  aria-hidden={isRegister}
                  className={`${isRegister
                    ? 'absolute inset-x-0 top-0 pointer-events-none'
                    : '[grid-area:1/1] pointer-events-auto'
                    } rounded-3xl bg-white/45 backdrop-blur-xl border border-white/75 ring-1 ring-[#12165c]/10 shadow-[0_24px_60px_rgba(18,22,92,0.16)] px-6 py-7 min-h-[385px] flex flex-col justify-center`}
                  style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
                >
                  {trustedAccount ? (
                    <div className="space-y-4 text-center py-2">
                      <div className="mx-auto w-fit">
                        <UserAvatarIcon
                          avatarUrl={trustedAccount.account.avatar_url}
                          gender={trustedAccount.account.gender}
                          alt={trustedAccount.account.full_name}
                          sizeClass="w-16 h-16"
                        />
                      </div>
                      <div>
                        <p className="text-base font-bold text-[#12165c]">
                          {trustedAccount.account.full_name}
                        </p>
                        <p className="text-xs text-[#475569]">@{trustedAccount.account.username}</p>
                        <p className="text-[11px] text-emerald-700 font-semibold mt-1">
                          Remembered session · No password needed
                        </p>
                      </div>
                      <Button
                        type="button"
                        onClick={handleQuickLogin}
                        loading={quickLoggingIn}
                        className="w-full !py-3 !bg-[#3730A3] hover:!bg-[#312E81] active:!bg-[#1E1B4B] !text-white shadow-lg shadow-[#3730A3]/25"
                      >
                        Continue as @{trustedAccount.account.username}
                      </Button>
                      <button
                        type="button"
                        onClick={() => {
                          localStorage.removeItem(TRUSTED_LOGIN_STORAGE_KEY);
                          localStorage.setItem('prepos_remember_me', 'false');
                          setTrustedAccount(null);
                        }}
                        className="text-xs font-semibold text-[#475569] hover:text-[#12165c] hover:underline"
                      >
                        Use another account / enter password
                      </button>
                    </div>
                  ) : (
                  <form
                    onSubmit={loginForm.handleSubmit(onLoginSubmit, triggerJitter)}
                    className="space-y-5 [&_label]:!text-[#1E293B] [&_label]:!font-semibold"
                    noValidate
                  >
                    <Input
                      id="login-identifier"
                      label="Email or Username"
                      placeholder="you@example.com or username"
                      autoComplete="username"
                      tabIndex={isRegister ? -1 : 0}
                      className={`!py-3 ${inputBaseClass}`}
                      error={loginForm.formState.errors.identifier?.message}
                      errorDisplay="tooltip"
                      jitter={jitterActive}
                      name={identifierField.name}
                      ref={identifierField.ref}
                      onFocus={() => setFocusedField('text')}
                      onBlur={(e) => {
                        identifierField.onBlur(e);
                        setFocusedField((prev) => (prev === 'text' ? 'none' : prev));
                      }}
                      onChange={(e) => {
                        identifierField.onChange(e);
                        setTypedLength(e.target.value.length);
                      }}
                    />

                    <div
                      onFocus={() => setFocusedField('password')}
                      onBlur={(e) => {
                        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                          setFocusedField((prev) => (prev === 'password' ? 'none' : prev));
                        }
                      }}
                    >
                      <Input
                        id="login-password"
                        label="Password"
                        type={showPassword ? 'text' : 'password'}
                        placeholder="••••••••"
                        autoComplete="current-password"
                        tabIndex={isRegister ? -1 : 0}
                        className={`!py-3 ${inputBaseClass}`}
                        error={loginForm.formState.errors.password?.message}
                        errorDisplay="tooltip"
                        jitter={jitterActive}
                        name={passwordField.name}
                        ref={passwordField.ref}
                        onBlur={passwordField.onBlur}
                        onChange={passwordField.onChange}
                        rightAdornment={
                          <button
                            type="button"
                            tabIndex={isRegister ? -1 : 0}
                            onMouseDown={() => setFocusedField('password')}
                            onClick={() => {
                              setFocusedField('password');
                              setShowPassword((prev) => !prev);
                            }}
                            className="text-[#475569] hover:text-[#12165c] p-0.5 flex items-center"
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        }
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs pt-0.5">
                      <label className="inline-flex items-center gap-2 text-[#1E293B] font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          tabIndex={isRegister ? -1 : 0}
                          className="rounded border-white/80 bg-white/75 accent-[#12165c] focus:ring-[#12165c]"
                          {...loginForm.register('remember_me')}
                        />
                        <span>Remember me</span>
                      </label>
                      <Link
                        to="/forgot-password"
                        target="_blank"
                        rel="noopener noreferrer"
                        tabIndex={isRegister ? -1 : 0}
                        className="text-[#12165c] hover:underline font-semibold"
                      >
                        Forgot password?
                      </Link>
                    </div>

                    <Button
                      type="submit"
                      tabIndex={isRegister ? -1 : 0}
                      className="w-full !py-3 !bg-[#3730A3] hover:!bg-[#312E81] active:!bg-[#1E1B4B] !text-white shadow-lg shadow-[#3730A3]/25"
                      loading={loginForm.formState.isSubmitting}
                    >
                      Sign In
                    </Button>
                  </form>
                  )}
                </div>

                {/* BACK FACE: Tall Register Box filling the single frame cleanly */}
                <div
                  aria-hidden={!isRegister}
                  className={`${isRegister
                    ? '[grid-area:1/1] pointer-events-auto'
                    : 'absolute inset-x-0 top-0 pointer-events-none'
                    } rounded-3xl bg-white/45 backdrop-blur-xl border border-white/75 ring-1 ring-[#12165c]/10 shadow-[0_24px_60px_rgba(18,22,92,0.16)] px-6 py-5 lg:min-h-[565px] flex flex-col justify-between`}
                  style={{
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg)',
                  }}
                >
                  {emailVerifyChallenge ? (
                    <form
                      onSubmit={handleVerifyEmailOtp}
                      className="flex flex-col justify-center h-full space-y-5 py-6 text-center"
                      noValidate
                    >
                      <div className="mx-auto w-14 h-14 rounded-2xl bg-[#12165c]/10 border border-[#12165c]/20 flex items-center justify-center text-[#12165c]">
                        <MailCheck className="w-7 h-7" />
                      </div>

                      <div className="space-y-1.5">
                        <h2 className="text-base font-bold text-[#12165c]">
                          Enter 6-digit verification code
                        </h2>
                        <p className="text-xs text-[#334155]">
                          OTP sent to your registered mail{' '}
                          <span className="font-bold text-[#12165c]">
                            {emailVerifyChallenge.maskedEmail}
                          </span>
                        </p>
                      </div>

                      <div className="py-1" onFocus={() => setFocusedField('text')}>
                        <OtpSixBoxInput
                          digits={emailOtpDigits}
                          onChange={(nextDigits) => {
                            setEmailOtpDigits(nextDigits);
                          }}
                          status={emailOtpStatus}
                          error={emailOtpError}
                          onClearError={() => {
                            setEmailOtpError('');
                            if (emailOtpStatus === 'error') {
                              setEmailOtpStatus('idle');
                            }
                          }}
                        />
                      </div>

                      <div className="space-y-2.5 pt-2">
                        <Button
                          type="submit"
                          tabIndex={isRegister ? 0 : -1}
                          className="w-full !py-2.5 !bg-[#3730A3] hover:!bg-[#312E81] active:!bg-[#1E1B4B] !text-white shadow-lg shadow-[#3730A3]/25"
                          loading={emailOtpStatus === 'checking'}
                          disabled={emailOtpStatus === 'verified'}
                        >
                          {emailOtpStatus === 'verified' ? 'Verified' : 'Verify & Activate'}
                        </Button>

                        <div className="flex items-center justify-between text-xs px-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEmailVerifyChallenge(null);
                              setEmailOtpDigits(Array(6).fill(''));
                              setEmailOtpStatus('idle');
                              setEmailOtpError('');
                            }}
                            className="font-semibold text-[#475569] hover:text-[#12165c]"
                          >
                            Back to details
                          </button>
                          <button
                            type="button"
                            disabled={resendingEmailOtp}
                            onClick={handleResendEmailOtp}
                            className="font-bold text-[#12165c] hover:underline disabled:opacity-50"
                          >
                            {resendingEmailOtp ? 'Sending…' : 'Resend OTP'}
                          </button>
                        </div>
                      </div>
                    </form>
                  ) : (
                    <form
                      onSubmit={registerForm.handleSubmit(onRegisterSubmit, triggerJitter)}
                      className="flex flex-col justify-between h-full space-y-2.5 [&_label]:!text-[#1E293B] [&_label]:!font-semibold [&_label]:!text-[11px]"
                      noValidate
                    >
                    {/* Top: Circular Profile Photo Upload / Preview */}
                    <div className="flex items-center justify-center gap-3 pb-1.5 border-b border-white/60">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarSelected}
                        className="hidden"
                        aria-label="Upload profile picture"
                      />
                      <button
                        type="button"
                        tabIndex={isRegister ? 0 : -1}
                        onClick={() => {
                          if (croppedAvatar) {
                            setPreviewAvatarOpen(true);
                          } else {
                            fileInputRef.current?.click();
                          }
                        }}
                        aria-label={croppedAvatar ? 'View profile photo' : 'Choose profile photo'}
                        className="relative w-12 h-12 rounded-full bg-white/75 border-2 border-dashed border-[#12165c]/50 hover:border-[#12165c] flex items-center justify-center overflow-hidden shadow-sm shrink-0 group"
                      >
                        {croppedAvatar ? (
                          <img
                            src={croppedAvatar}
                            alt="Selected avatar"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Camera className="w-5 h-5 text-[#12165c] group-hover:scale-110 transition-transform" />
                        )}
                      </button>
                      <div className="text-left">
                        <p className="text-xs font-bold text-[#12165c] leading-tight">
                          {croppedAvatar ? 'Profile Photo Ready' : 'Upload Profile Photo'}
                        </p>
                        <p className="text-[10px] text-[#475569]">
                          {croppedAvatar
                            ? 'Click circle to preview, replace, or remove'
                            : 'Circle crop · Max 5 MB'}
                        </p>
                      </div>
                    </div>

                    {/* Row 1: First Name, Last Name, Username */}
                    <div className="grid grid-cols-3 gap-2.5">
                      <Input
                        id="reg-first-name"
                        label="First Name"
                        placeholder="First name"
                        tabIndex={isRegister ? 0 : -1}
                        className={`!py-1.5 !px-2.5 !text-xs ${inputBaseClass}`}
                        error={registerForm.formState.errors.first_name?.message}
                        errorDisplay="tooltip"
                        jitter={jitterActive}
                        name={regFirstName.name}
                        ref={regFirstName.ref}
                        onFocus={() => setFocusedField('text')}
                        onBlur={(e) => {
                          regFirstName.onBlur(e);
                          setFocusedField((p) => (p === 'text' ? 'none' : p));
                        }}
                        onChange={(e) => {
                          regFirstName.onChange(e);
                          setTypedLength(e.target.value.length);
                        }}
                      />
                      <Input
                        id="reg-last-name"
                        label="Last Name"
                        placeholder="Last Name"
                        tabIndex={isRegister ? 0 : -1}
                        className={`!py-1.5 !px-2.5 !text-xs ${inputBaseClass}`}
                        error={registerForm.formState.errors.last_name?.message}
                        errorDisplay="tooltip"
                        jitter={jitterActive}
                        name={regLastName.name}
                        ref={regLastName.ref}
                        onFocus={() => setFocusedField('text')}
                        onBlur={(e) => {
                          regLastName.onBlur(e);
                          setFocusedField((p) => (p === 'text' ? 'none' : p));
                        }}
                        onChange={(e) => {
                          regLastName.onChange(e);
                          setTypedLength(e.target.value.length);
                        }}
                      />
                      <div className="relative group/regucaution">
                        <Input
                          id="reg-username"
                          label="Username"
                          placeholder="username_tech"
                          title="Caution: Username can only be changed once after registration and stays locked for 7+ days."
                          tabIndex={isRegister ? 0 : -1}
                          className={`!py-1.5 !px-2.5 !text-xs ${inputBaseClass}`}
                          error={
                            registerForm.formState.errors.username?.message ||
                            (regUsernameCheck === 'taken' ? 'Username already taken' : undefined)
                          }
                          errorDisplay="tooltip"
                          jitter={jitterActive}
                          name={regUsername.name}
                          ref={regUsername.ref}
                          onFocus={() => setFocusedField('text')}
                          onBlur={(e) => {
                            regUsername.onBlur(e);
                            setFocusedField((p) => (p === 'text' ? 'none' : p));
                          }}
                          onChange={(e) => {
                            regUsername.onChange(e);
                            setTypedLength(e.target.value.length);
                          }}
                        />
                        <div
                          role="note"
                          className="hidden group-hover/regucaution:block absolute right-0 -top-9 z-30 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-[10px] font-semibold shadow-md whitespace-nowrap"
                        >
                          Caution: Username can only be changed once (cannot be changed for 7 days / one-time only).
                        </div>
                        {regUsernameCheck === 'available' && (
                          <p className="text-[10px] font-semibold text-emerald-700 mt-0.5 pl-1">
                            Username available
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Row 2: Email Address, Phone Number (with country flags dropdown) */}
                    <div className="grid grid-cols-1 sm:grid-cols-[1fr_1.15fr] gap-2.5">
                      <Input
                        id="reg-email"
                        label="Email Address"
                        type="email"
                        placeholder="you@example.com"
                        tabIndex={isRegister ? 0 : -1}
                        className={`!py-1.5 !px-2.5 !text-xs ${inputBaseClass}`}
                        error={registerForm.formState.errors.email?.message}
                        errorDisplay="tooltip"
                        jitter={jitterActive}
                        name={regEmail.name}
                        ref={regEmail.ref}
                        onFocus={() => setFocusedField('text')}
                        onBlur={(e) => {
                          regEmail.onBlur(e);
                          setFocusedField((p) => (p === 'text' ? 'none' : p));
                        }}
                        onChange={(e) => {
                          regEmail.onChange(e);
                          setTypedLength(e.target.value.length);
                        }}
                      />

                      <div className="space-y-1 relative group">
                        <label htmlFor="reg-phone" className="block text-[11px] font-semibold text-[#1E293B]">
                          Phone Number
                        </label>
                        <div
                          className="relative flex gap-1.5"
                          style={
                            jitterActive && registerForm.formState.errors.phone?.message
                              ? { animation: 'fieldJitter 360ms ease-in-out' }
                              : undefined
                          }
                        >
                          <ErrorBubble message={registerForm.formState.errors.phone?.message} />
                          <select
                            aria-label="Country extension"
                            tabIndex={isRegister ? 0 : -1}
                            className="w-[88px] px-1.5 py-1.5 text-xs rounded-xl bg-white/65 backdrop-blur-md text-[#0F172A] border border-white/85 focus:outline-none focus:border-[#12165c]"
                            {...registerForm.register('country_code')}
                          >
                            {COUNTRY_CODES.map((c) => (
                              <option key={c.code} value={c.code}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                          <input
                            id="reg-phone"
                            placeholder="9876543210"
                            tabIndex={isRegister ? 0 : -1}
                            className={`flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-xl border focus:outline-none focus:ring-2 ${inputBaseClass} ${registerForm.formState.errors.phone?.message
                              ? '!border-[#DC2626] focus:!border-[#DC2626] !bg-red-50/75 focus:!ring-[#DC2626]/25'
                              : ''
                              }`}
                            name={regPhone.name}
                            ref={regPhone.ref}
                            onFocus={() => setFocusedField('text')}
                            onBlur={(e) => {
                              regPhone.onBlur(e);
                              setFocusedField((p) => (p === 'text' ? 'none' : p));
                            }}
                            onChange={(e) => {
                              regPhone.onChange(e);
                              setTypedLength(e.target.value.length);
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Row 3: Gender (M / F / Others Tab Pill) + Date of Birth (Calendar DD/MM/YYYY) */}
                    <div className="grid grid-cols-1 sm:grid-cols-[1.15fr_0.85fr] gap-2.5 items-end">
                      <div className="space-y-1">
                        <span className="block text-[11px] font-semibold text-[#1E293B]">Gender</span>
                        <div
                          role="tablist"
                          aria-label="Gender"
                          className="relative grid grid-cols-3 w-full rounded-xl bg-white/60 border border-white/85 p-0.5 select-none"
                        >
                          <span
                            aria-hidden="true"
                            className="absolute top-0.5 bottom-0.5 left-0.5 w-[calc(33.333%-2px)] rounded-[10px] bg-[#3730A3] shadow-sm transition-transform duration-200 ease-out"
                            style={{ transform: `translateX(${genderIndex * 100}%)` }}
                          />
                          {GENDERS.map((g) => (
                            <button
                              key={g}
                              type="button"
                              role="tab"
                              aria-selected={selectedGender === g}
                              tabIndex={isRegister ? 0 : -1}
                              onClick={() => registerForm.setValue('gender', g)}
                              className={`relative z-10 py-1 text-[11px] font-semibold rounded-[10px] transition-colors ${selectedGender === g
                                ? 'text-white'
                                : 'text-[#334155] hover:text-[#12165c]'
                                }`}
                            >
                              {g}
                            </button>
                          ))}
                        </div>
                      </div>

                      <DobCalendarField
                        value={selectedDob}
                        onChange={(iso) =>
                          registerForm.setValue('dob', iso, { shouldValidate: true })
                        }
                        error={registerForm.formState.errors.dob?.message}
                        tabIndex={isRegister ? 0 : -1}
                        jitter={jitterActive}
                      />
                    </div>

                    {/* Row 4: Security Question */}
                    <div className="space-y-1 relative group">
                      <label htmlFor="reg-security-q" className="block text-[11px] font-semibold text-[#1E293B]">
                        Security Question (Required)
                      </label>
                      <div
                        className="relative"
                        style={
                          jitterActive && registerForm.formState.errors.security_question?.message
                            ? { animation: 'fieldJitter 360ms ease-in-out' }
                            : undefined
                        }
                      >
                        <ErrorBubble message={registerForm.formState.errors.security_question?.message} />
                        <select
                          id="reg-security-q"
                          aria-label="Security Question"
                          tabIndex={isRegister ? 0 : -1}
                          className={`w-full px-2.5 py-1.5 text-xs rounded-xl bg-white/65 backdrop-blur-md text-[#0F172A] border focus:outline-none ${registerForm.formState.errors.security_question?.message
                            ? '!border-[#DC2626] !bg-red-50/75'
                            : 'border-white/85 focus:border-[#12165c]'
                            }`}
                          {...registerForm.register('security_question')}
                        >
                          {SECURITY_QUESTIONS.map((q) => (
                            <option key={q} value={q}>
                              {q}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Row 4: Security Question Answer */}
                    <Input
                      id="reg-security-answer"
                      label="Security Question Answer (Required)"
                      placeholder="Type your security answer"
                      tabIndex={isRegister ? 0 : -1}
                      className={`!py-1.5 !px-2.5 !text-xs ${inputBaseClass}`}
                      error={registerForm.formState.errors.security_answer?.message}
                      errorDisplay="tooltip"
                      jitter={jitterActive}
                      name={regSecurityAnswer.name}
                      ref={regSecurityAnswer.ref}
                      onFocus={() => setFocusedField('text')}
                      onBlur={(e) => {
                        regSecurityAnswer.onBlur(e);
                        setFocusedField((p) => (p === 'text' ? 'none' : p));
                      }}
                      onChange={(e) => {
                        regSecurityAnswer.onChange(e);
                        setTypedLength(e.target.value.length);
                      }}
                    />

                    {/* Row 5: Create Password, Confirm Password (perfectly centered eye icon) */}
                    <div
                      className="grid grid-cols-2 gap-2.5"
                      onFocus={() => setFocusedField('password')}
                      onBlur={(e) => {
                        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                          setFocusedField((p) => (p === 'password' ? 'none' : p));
                        }
                      }}
                    >
                      <Input
                        id="reg-password"
                        label="Create Password"
                        type={showRegPassword ? 'text' : 'password'}
                        placeholder="Min 8 characters"
                        tabIndex={isRegister ? 0 : -1}
                        className={`!py-1.5 !pl-2.5 !text-xs ${inputBaseClass}`}
                        error={registerForm.formState.errors.password?.message}
                        errorDisplay="tooltip"
                        jitter={jitterActive}
                        name={regPassword.name}
                        ref={regPassword.ref}
                        onBlur={regPassword.onBlur}
                        onChange={regPassword.onChange}
                        rightAdornment={
                          <button
                            type="button"
                            tabIndex={isRegister ? 0 : -1}
                            onMouseDown={() => setFocusedField('password')}
                            onClick={() => {
                              setFocusedField('password');
                              setShowRegPassword((p) => !p);
                            }}
                            className="text-[#475569] hover:text-[#12165c] p-0.5 flex items-center"
                            aria-label={showRegPassword ? 'Hide new password' : 'Show new password'}
                          >
                            {showRegPassword ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                        }
                      />

                      <Input
                        id="reg-confirm-password"
                        label="Confirm Password"
                        type={showRegPassword ? 'text' : 'password'}
                        placeholder="Repeat password"
                        tabIndex={isRegister ? 0 : -1}
                        className={`!py-1.5 !px-2.5 !text-xs ${inputBaseClass}`}
                        error={registerForm.formState.errors.confirm_password?.message}
                        errorDisplay="tooltip"
                        jitter={jitterActive}
                        name={regConfirm.name}
                        ref={regConfirm.ref}
                        onBlur={regConfirm.onBlur}
                        onChange={regConfirm.onChange}
                      />
                    </div>

                    {/* Row 7: I agree to the Terms and Conditions */}
                    <div
                      className={`relative group rounded-2xl border px-3 py-2 transition-colors ${registerForm.formState.errors.terms_accepted?.message
                        ? 'bg-red-50/75 border-[#DC2626]'
                        : 'bg-white/50 border-white/75'
                        }`}
                      style={
                        jitterActive && registerForm.formState.errors.terms_accepted?.message
                          ? { animation: 'fieldJitter 360ms ease-in-out' }
                          : undefined
                      }
                    >
                      <ErrorBubble message={registerForm.formState.errors.terms_accepted?.message} />
                      <label className="flex items-center gap-2 text-[11px] text-[#1E293B] font-medium cursor-pointer leading-snug">
                        <input
                          id="reg-terms"
                          type="checkbox"
                          tabIndex={isRegister ? 0 : -1}
                          className="rounded border-white/80 bg-white/75 accent-[#12165c] focus:ring-[#12165c]"
                          {...registerForm.register('terms_accepted')}
                        />
                        <span>I agree to the Terms and Conditions of PrepOS</span>
                      </label>
                    </div>

                    <Button
                      type="submit"
                      tabIndex={isRegister ? 0 : -1}
                      className="w-full !py-2.5 !bg-[#12165c] hover:!bg-[#1b217a] !text-white shadow-lg shadow-[#12165c]/25"
                      loading={registerForm.formState.isSubmitting}
                    >
                      Create Account
                    </Button>
                    </form>
                  )}
                </div>
              </div>

              {/* Flip Toggle Footer */}
              <p className="text-center text-xs font-medium text-[#1E293B]">
                {isRegister ? (
                  <>
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="text-[#12165c] font-bold hover:underline"
                    >
                      Sign in
                    </button>
                  </>
                ) : (
                  <>
                    New to PrepOS?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('register')}
                      className="text-[#12165c] font-bold hover:underline"
                    >
                      Create your account
                    </button>
                  </>
                )}
              </p>
            </div>
          </div>
        </section>

        {/* VERTICAL BARRIER */}
        <div
          aria-hidden="true"
          className="hidden lg:block w-px h-[min(560px,78dvh)] self-center bg-gradient-to-b from-transparent via-[#12165c]/30 to-transparent"
        />

        {/* RIGHT HALF (50%): Centered Pointwise PrepOS Features */}
        <section
          aria-label="PrepOS features"
          className="hidden lg:flex w-full h-full items-center justify-center"
        >
          <div className="w-full max-w-lg rounded-3xl bg-white/45 backdrop-blur-xl border border-white/75 ring-1 ring-[#12165c]/10 shadow-[0_24px_60px_rgba(18,22,92,0.14)] p-6 space-y-4">
            <div className="space-y-1">
              <span className="inline-flex items-center px-3 py-1 rounded-full text-[11px] font-bold tracking-[0.16em] uppercase bg-[#12165c]/10 text-[#12165c]">
                Personal Placement OS
              </span>
              <h2 className="text-xl font-bold tracking-tight text-[#12165c]">
                Built for disciplined preparation
              </h2>
            </div>

            <ul className="space-y-2.5">
              {PREPOS_FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <li
                    key={feat.title}
                    className="flex items-start gap-3 p-2.5 rounded-2xl bg-white/45 border border-white/70 hover:bg-white/65 transition-colors"
                  >
                    <div className="mt-0.5 p-2 rounded-xl bg-[#12165c] text-white shrink-0 shadow-sm">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#12165c] leading-snug">{feat.title}</h3>
                      <p className="text-xs text-[#334155] leading-snug mt-0.5">{feat.detail}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      </div>

      {/* Circular Avatar Crop Modal */}
      {rawAvatarSrc && (
        <AvatarCropModal
          imageSrc={rawAvatarSrc}
          onCancel={() => setRawAvatarSrc(null)}
          onConfirm={(cropped) => {
            setCroppedAvatar(cropped);
            setRawAvatarSrc(null);
          }}
        />
      )}

      {/* Uploaded Profile Picture Preview / Replace / Remove Modal */}
      {previewAvatarOpen && croppedAvatar && (
        <AvatarPreviewModal
          imageSrc={croppedAvatar}
          onClose={() => setPreviewAvatarOpen(false)}
          onReplace={() => {
            setPreviewAvatarOpen(false);
            fileInputRef.current?.click();
          }}
          onRemove={() => {
            setCroppedAvatar(null);
            setPreviewAvatarOpen(false);
          }}
        />
      )}
    </div>
  );
}
