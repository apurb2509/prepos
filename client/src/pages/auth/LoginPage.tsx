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
  Trophy,
} from 'lucide-react';
import landingImage1 from '../../images/landing_page_1.jpg';
import landingImage2 from '../../images/landing_page_2.jpg';
import landingImage3 from '../../images/landing_page_3.jpg';
import landingImage4 from '../../images/landing_page_4.jpg';
import landingImage5 from '../../images/landing_page_5.jpg';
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
import { AvatarCropModal } from '../../components/auth/AvatarCropModal';
import { MiloMascot, type MiloMood } from '../../components/auth/MiloMascot';
import { Button } from '../../components/common/Button';
import { ErrorBubble } from '../../components/common/ErrorBubble';
import { Input } from '../../components/common/Input';

const LANDING_IMAGES = [
  landingImage1,
  landingImage2,
  landingImage3,
  landingImage4,
  landingImage5,
];
const IMAGE_ROTATION_MS = 3500;
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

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
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [rawAvatarSrc, setRawAvatarSrc] = useState<string | null>(null);
  const [croppedAvatar, setCroppedAvatar] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveImageIdx((prev) => (prev + 1) % LANDING_IMAGES.length);
    }, IMAGE_ROTATION_MS);
    return () => window.clearInterval(timer);
  }, []);

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    reValidateMode: 'onChange',
    defaultValues: { identifier: '', password: '', remember_me: false },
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
      security_question: SECURITY_QUESTIONS[0],
      security_answer: '',
      password: '',
      confirm_password: '',
      terms_accepted: false,
    },
  });

  const selectedGender = registerForm.watch('gender');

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

  const isRegister = mode === 'register';

  const firstLoginErrorKey = Object.keys(loginForm.formState.errors)[0];
  const firstRegisterErrorKey = Object.keys(registerForm.formState.errors)[0];

  const miloMood: MiloMood =
    focusedField === 'password'
      ? 'hiding_eyes'
      : focusedField === 'text'
        ? 'watching'
        : 'greeting';

  const switchMode = (nextMode: 'login' | 'register') => {
    setFocusedField('none');
    setTypedLength(0);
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
      pushToast({ variant: 'success', title: 'Welcome back to PrepOS' });
      navigate('/dashboard');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Could not sign in. Please check your credentials.';
      pushToast({ variant: 'error', title: 'Sign in failed', description: msg });
    }
  };

  const onRegisterSubmit = async (values: RegisterValues) => {
    try {
      await ensureCsrfToken();
      const formattedPhone = values.phone ? `${values.country_code} ${values.phone.trim()}` : '';
      const res = await api.post('/auth/register', {
        ...values,
        full_name: `${values.first_name.trim()} ${values.last_name.trim()}`,
        phone: formattedPhone,
        avatar_url: croppedAvatar,
      });
      setSessionData(res.data?.data);
      pushToast({ variant: 'success', title: 'Account created', description: 'Welcome to PrepOS.' });
      navigate('/dashboard');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Registration failed.';
      pushToast({ variant: 'error', title: 'Could not register', description: msg });
    }
  };

  const inputBaseClass =
    '!bg-white/65 backdrop-blur-md !text-[#0F172A] border-white/85 placeholder:!text-[#64748B] focus:border-[#12165c] focus:ring-[#12165c]/20';

  return (
    <div className="relative h-dvh w-screen overflow-hidden flex items-center justify-center p-3 sm:p-4 lg:px-6 lg:py-3 bg-[#F7F8FC] text-[#172033]">
      {/* Rotating workspace background photos (3.5s interval) */}
      {LANDING_IMAGES.map((src, idx) => (
        <img
          key={src}
          src={src}
          alt=""
          aria-hidden="true"
          data-testid="login-bg-image"
          data-active={idx === activeImageIdx ? 'true' : 'false'}
          className={`absolute inset-0 w-full h-full object-cover object-center scale-[1.01] blur-[1px] transition-opacity duration-1000 ease-in-out ${
            idx === activeImageIdx ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ))}

      {/* Light veil keeping photo visible beneath frosted glass panels */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-white/65 via-white/35 to-white/60"
      />

      <div className="relative z-10 w-full max-w-[1440px] h-full mx-auto grid grid-cols-1 lg:grid-cols-[1fr_1px_1fr] items-center gap-6 lg:gap-8">
        {/* LEFT HALF (50%): Milo + 3D Flippable Card (Compact Login / Expanded Register) */}
        <section className="w-full h-full flex items-center justify-center overflow-hidden">
          <div className="w-full flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-1">
            {/* Milo adjusts cleanly beside compact Login or expanded Register box */}
            <div
              className={`shrink-0 z-20 hidden sm:block transition-all duration-500 ease-out ${
                isRegister
                  ? 'sm:-mr-4 sm:translate-y-2 sm:scale-[0.88]'
                  : 'sm:-mr-2 sm:mt-8 scale-100'
              }`}
            >
              <MiloMascot mood={miloMood} lookProgress={Math.min(1, typedLength / 24)} />
            </div>

            {/* 3D Flip Container: small on Login, larger on Register, strictly inside left 50% */}
            <div
              data-testid="auth-flip-card"
              data-auth-mode={mode}
              className={`w-full space-y-2.5 transition-[max-width] duration-500 ease-out ${
                isRegister ? 'max-w-[535px]' : 'max-w-[385px]'
              }`}
              style={{ perspective: '1400px' }}
            >
              <h1 className="text-center text-xl font-bold tracking-tight text-[#12165c]">
                {isRegister ? 'Create your PrepOS account' : 'Sign in to your workspace'}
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
                  className={`${
                    isRegister
                      ? 'absolute inset-x-0 top-0 pointer-events-none'
                      : '[grid-area:1/1] pointer-events-auto'
                  } rounded-3xl bg-white/45 backdrop-blur-xl border border-white/75 ring-1 ring-[#12165c]/10 shadow-[0_24px_60px_rgba(18,22,92,0.16)] px-6 py-7 min-h-[385px] flex flex-col justify-center`}
                  style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
                >
                  <form
                    onSubmit={loginForm.handleSubmit(onLoginSubmit)}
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
                      forceShowErrorTooltip={firstLoginErrorKey === 'identifier'}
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
                      className="relative"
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
                        forceShowErrorTooltip={firstLoginErrorKey === 'password'}
                        name={passwordField.name}
                        ref={passwordField.ref}
                        onBlur={passwordField.onBlur}
                        onChange={passwordField.onChange}
                      />
                      <button
                        type="button"
                        tabIndex={isRegister ? -1 : 0}
                        onMouseDown={() => setFocusedField('password')}
                        onClick={() => {
                          setFocusedField('password');
                          setShowPassword((prev) => !prev);
                        }}
                        className="absolute right-3 top-[32px] text-[#475569] hover:text-[#12165c] p-1"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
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
                        tabIndex={isRegister ? -1 : 0}
                        className="text-[#12165c] hover:underline font-semibold"
                      >
                        Forgot password?
                      </Link>
                    </div>

                    <Button
                      type="submit"
                      tabIndex={isRegister ? -1 : 0}
                      className="w-full !py-3 !bg-[#12165c] hover:!bg-[#1b217a] !text-white shadow-lg shadow-[#12165c]/25"
                      loading={loginForm.formState.isSubmitting}
                    >
                      Sign In
                    </Button>
                  </form>
                </div>

                {/* BACK FACE: Expanded Register Box (utilizes space cleanly) */}
                <div
                  aria-hidden={!isRegister}
                  className={`${
                    isRegister
                      ? '[grid-area:1/1] pointer-events-auto'
                      : 'absolute inset-x-0 top-0 pointer-events-none'
                  } rounded-3xl bg-white/45 backdrop-blur-xl border border-white/75 ring-1 ring-[#12165c]/10 shadow-[0_24px_60px_rgba(18,22,92,0.16)] px-5 py-4 flex flex-col justify-center`}
                  style={{
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg)',
                  }}
                >
                  <form
                    onSubmit={registerForm.handleSubmit(onRegisterSubmit)}
                    className="space-y-3 [&_label]:!text-[#1E293B] [&_label]:!font-semibold [&_label]:!text-[11px]"
                    noValidate
                  >
                    {/* Top Row: Circular Profile Upload (Max 5MB + Circle Crop) & Gender Toggle */}
                    <div className="flex items-center justify-between gap-3 pb-2 border-b border-white/60">
                      <div className="flex items-center gap-2.5">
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
                          onClick={() => fileInputRef.current?.click()}
                          aria-label="Choose profile photo"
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
                          <p className="text-xs font-bold text-[#12165c] leading-tight">Profile Photo</p>
                          <p className="text-[10px] text-[#475569]">Circle crop · Max 5 MB</p>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <span className="block text-[11px] font-semibold text-[#1E293B]">Gender</span>
                        <div
                          role="radiogroup"
                          aria-label="Gender"
                          className="inline-flex rounded-xl bg-white/60 p-0.5 border border-white/80"
                        >
                          {(['M', 'F', 'Others'] as const).map((g) => (
                            <button
                              key={g}
                              type="button"
                              role="radio"
                              aria-checked={selectedGender === g}
                              tabIndex={isRegister ? 0 : -1}
                              onClick={() => registerForm.setValue('gender', g)}
                              className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors ${
                                selectedGender === g
                                  ? 'bg-[#12165c] text-white shadow-sm'
                                  : 'text-[#334155] hover:text-[#12165c]'
                              }`}
                            >
                              {g}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* 2-Column Register Fields */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3.5 gap-y-2">
                      {/* COLUMN 1: First name, Last name, Email, Phone (country dropdown), Create & Confirm Password */}
                      <div className="space-y-2.5">
                        <div className="grid grid-cols-2 gap-2">
                          <Input
                            id="reg-first-name"
                            label="First Name"
                            placeholder="Apurb"
                            tabIndex={isRegister ? 0 : -1}
                            className={`!py-1.5 !px-2.5 !text-xs ${inputBaseClass}`}
                            error={registerForm.formState.errors.first_name?.message}
                            errorDisplay="tooltip"
                            forceShowErrorTooltip={firstRegisterErrorKey === 'first_name'}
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
                            placeholder="Baba"
                            tabIndex={isRegister ? 0 : -1}
                            className={`!py-1.5 !px-2.5 !text-xs ${inputBaseClass}`}
                            error={registerForm.formState.errors.last_name?.message}
                            errorDisplay="tooltip"
                            forceShowErrorTooltip={firstRegisterErrorKey === 'last_name'}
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
                        </div>

                        <Input
                          id="reg-email"
                          label="Email Address"
                          type="email"
                          placeholder="you@example.com"
                          tabIndex={isRegister ? 0 : -1}
                          className={`!py-1.5 !px-2.5 !text-xs ${inputBaseClass}`}
                          error={registerForm.formState.errors.email?.message}
                          errorDisplay="tooltip"
                          forceShowErrorTooltip={firstRegisterErrorKey === 'email'}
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
                          <div className="relative flex gap-1.5">
                            <ErrorBubble
                              message={registerForm.formState.errors.phone?.message}
                              forceShow={firstRegisterErrorKey === 'phone'}
                            />
                            <select
                              aria-label="Country extension"
                              tabIndex={isRegister ? 0 : -1}
                              className="w-[84px] px-1.5 py-1.5 text-xs rounded-xl bg-white/65 backdrop-blur-md text-[#0F172A] border border-white/85 focus:outline-none focus:border-[#12165c]"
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
                              className={`flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-xl border focus:outline-none focus:ring-2 ${inputBaseClass} ${
                                registerForm.formState.errors.phone?.message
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

                        <div
                          className="space-y-2.5"
                          onFocus={() => setFocusedField('password')}
                          onBlur={(e) => {
                            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                              setFocusedField((p) => (p === 'password' ? 'none' : p));
                            }
                          }}
                        >
                          <div className="relative">
                            <Input
                              id="reg-password"
                              label="Create Password"
                              type={showRegPassword ? 'text' : 'password'}
                              placeholder="Min 8 characters"
                              tabIndex={isRegister ? 0 : -1}
                              className={`!py-1.5 !pl-2.5 !pr-8 !text-xs ${inputBaseClass}`}
                              error={registerForm.formState.errors.password?.message}
                              errorDisplay="tooltip"
                              forceShowErrorTooltip={firstRegisterErrorKey === 'password'}
                              name={regPassword.name}
                              ref={regPassword.ref}
                              onBlur={regPassword.onBlur}
                              onChange={regPassword.onChange}
                            />
                            <button
                              type="button"
                              tabIndex={isRegister ? 0 : -1}
                              onMouseDown={() => setFocusedField('password')}
                              onClick={() => {
                                setFocusedField('password');
                                setShowRegPassword((p) => !p);
                              }}
                              className="absolute right-2 top-[24px] text-[#475569] hover:text-[#12165c] p-0.5"
                              aria-label={showRegPassword ? 'Hide new password' : 'Show new password'}
                            >
                              {showRegPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                          </div>

                          <Input
                            id="reg-confirm-password"
                            label="Confirm Password"
                            type={showRegPassword ? 'text' : 'password'}
                            placeholder="Repeat password"
                            tabIndex={isRegister ? 0 : -1}
                            className={`!py-1.5 !px-2.5 !text-xs ${inputBaseClass}`}
                            error={registerForm.formState.errors.confirm_password?.message}
                            errorDisplay="tooltip"
                            forceShowErrorTooltip={firstRegisterErrorKey === 'confirm_password'}
                            name={regConfirm.name}
                            ref={regConfirm.ref}
                            onBlur={regConfirm.onBlur}
                            onChange={regConfirm.onChange}
                          />
                        </div>
                      </div>

                      {/* COLUMN 2: Username, Security Question (6 options), Security Answer (required), Terms & Conditions */}
                      <div className="flex flex-col justify-between space-y-2.5">
                        <div className="space-y-2.5">
                          <Input
                            id="reg-username"
                            label="Username"
                            placeholder="apurb_dev"
                            tabIndex={isRegister ? 0 : -1}
                            className={`!py-1.5 !px-2.5 !text-xs ${inputBaseClass}`}
                            error={registerForm.formState.errors.username?.message}
                            errorDisplay="tooltip"
                            forceShowErrorTooltip={firstRegisterErrorKey === 'username'}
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

                          <div className="space-y-1 relative group">
                            <label htmlFor="reg-security-q" className="block text-[11px] font-semibold text-[#1E293B]">
                              Security Question (Required)
                            </label>
                            <div className="relative">
                              <ErrorBubble
                                message={registerForm.formState.errors.security_question?.message}
                                forceShow={firstRegisterErrorKey === 'security_question'}
                              />
                              <select
                                id="reg-security-q"
                                aria-label="Security Question"
                                tabIndex={isRegister ? 0 : -1}
                                className={`w-full px-2.5 py-1.5 text-xs rounded-xl bg-white/65 backdrop-blur-md text-[#0F172A] border focus:outline-none ${
                                  registerForm.formState.errors.security_question?.message
                                    ? 'border-[#DC2626] bg-red-50/75'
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

                          <Input
                            id="reg-security-answer"
                            label="Security Answer (Required)"
                            placeholder="Type your answer"
                            tabIndex={isRegister ? 0 : -1}
                            className={`!py-1.5 !px-2.5 !text-xs ${inputBaseClass}`}
                            error={registerForm.formState.errors.security_answer?.message}
                            errorDisplay="tooltip"
                            forceShowErrorTooltip={firstRegisterErrorKey === 'security_answer'}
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
                        </div>

                        <div
                          className={`relative group rounded-2xl border p-2.5 transition-colors ${
                            registerForm.formState.errors.terms_accepted?.message
                              ? 'bg-red-50/75 border-[#DC2626]'
                              : 'bg-white/50 border-white/75'
                          }`}
                        >
                          <ErrorBubble
                            message={registerForm.formState.errors.terms_accepted?.message}
                            forceShow={firstRegisterErrorKey === 'terms_accepted'}
                          />
                          <label className="flex items-start gap-2 text-[11px] text-[#1E293B] font-medium cursor-pointer leading-snug">
                            <input
                              id="reg-terms"
                              type="checkbox"
                              tabIndex={isRegister ? 0 : -1}
                              className="mt-0.5 rounded border-white/80 bg-white/75 accent-[#12165c] focus:ring-[#12165c]"
                              {...registerForm.register('terms_accepted')}
                            />
                            <span>I align to the Terms & Conditions of PrepOS</span>
                          </label>
                        </div>
                      </div>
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
          className="hidden lg:block w-px h-[min(520px,74dvh)] self-center bg-gradient-to-b from-transparent via-[#12165c]/30 to-transparent"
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
    </div>
  );
}
