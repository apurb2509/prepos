import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  BarChart3,
  BookOpen,
  Calendar,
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

const LANDING_IMAGES = [
  landingImage1,
  landingImage2,
  landingImage3,
  landingImage4,
  landingImage5,
];
const IMAGE_ROTATION_MS = 3500;
import { api, ensureCsrfToken } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useToastStore } from '../../store/toastStore';
import { MiloMascot, type MiloMood } from '../../components/auth/MiloMascot';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';

const loginSchema = z.object({
  identifier: z.string().min(1, 'Email or username is required'),
  password: z.string().min(1, 'Password is required'),
  remember_me: z.boolean().optional(),
});

type LoginValues = z.infer<typeof loginSchema>;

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

export function LoginPage() {
  const navigate = useNavigate();
  const setSessionData = useAuthStore((s) => s.setSessionData);
  const pushToast = useToastStore((s) => s.push);
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'none' | 'identifier' | 'password'>('none');
  const [identifierLength, setIdentifierLength] = useState(0);
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveImageIdx((prev) => (prev + 1) % LANDING_IMAGES.length);
    }, IMAGE_ROTATION_MS);
    return () => window.clearInterval(timer);
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: '', password: '', remember_me: false },
  });

  const identifierField = register('identifier');
  const passwordField = register('password');

  const miloMood: MiloMood =
    focusedField === 'password'
      ? 'hiding_eyes'
      : focusedField === 'identifier'
        ? 'watching'
        : 'greeting';

  const onSubmit = async (values: LoginValues) => {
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

  return (
    <div className="relative h-dvh w-screen overflow-hidden flex items-center justify-center p-4 sm:p-6 lg:px-10 lg:py-6 bg-[#F7F8FC] text-[#172033]">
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

      <div className="relative z-10 w-full max-w-7xl h-full mx-auto grid grid-cols-1 lg:grid-cols-[1fr_1px_1fr] items-center gap-6 lg:gap-8">
        {/* LEFT HALF: Milo + Centered Login Box with Heading Directly Above */}
        <section className="w-full h-full flex items-center justify-center sm:pl-4">
          <div className="w-full flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-1">
            {/* Milo perched right on the side of the login box */}
            <div className="shrink-0 sm:-mr-2 sm:mt-8 z-20 hidden sm:block">
              <MiloMascot mood={miloMood} lookProgress={Math.min(1, identifierLength / 24)} />
            </div>

            <div className="w-full max-w-[380px] space-y-3.5">
              <h1 className="text-center text-xl font-bold tracking-tight text-[#12165c]">
                Sign in to your workspace
              </h1>

              <div className="rounded-3xl bg-white/45 backdrop-blur-xl border border-white/75 ring-1 ring-[#12165c]/10 shadow-[0_24px_60px_rgba(18,22,92,0.16)] px-6 py-8 sm:px-7 sm:py-9 min-h-[380px] flex flex-col justify-center">
                <form
                  onSubmit={handleSubmit(onSubmit)}
                  className="space-y-5 [&_label]:!text-[#1E293B] [&_label]:!font-semibold"
                  noValidate
                >
                  <Input
                    label="Email or Username"
                    placeholder="you@example.com or username"
                    autoComplete="username"
                    className="!py-3 !bg-white/65 backdrop-blur-md !text-[#0F172A] !border-white/85 placeholder:!text-[#64748B] focus:!border-[#12165c] focus:!ring-[#12165c]/20 [&+p]:!text-[#DC2626]"
                    error={errors.identifier?.message}
                    name={identifierField.name}
                    ref={identifierField.ref}
                    onFocus={() => setFocusedField('identifier')}
                    onBlur={(e) => {
                      identifierField.onBlur(e);
                      setFocusedField((prev) => (prev === 'identifier' ? 'none' : prev));
                    }}
                    onChange={(e) => {
                      identifierField.onChange(e);
                      setIdentifierLength(e.target.value.length);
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
                      label="Password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="••••••••"
                      autoComplete="current-password"
                      className="!py-3 !bg-white/65 backdrop-blur-md !text-[#0F172A] !border-white/85 placeholder:!text-[#64748B] focus:!border-[#12165c] focus:!ring-[#12165c]/20 [&+p]:!text-[#DC2626]"
                      error={errors.password?.message}
                      name={passwordField.name}
                      ref={passwordField.ref}
                      onBlur={passwordField.onBlur}
                      onChange={passwordField.onChange}
                    />
                    <button
                      type="button"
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
                        className="rounded border-white/80 bg-white/75 accent-[#12165c] focus:ring-[#12165c]"
                        {...register('remember_me')}
                      />
                      <span>Remember me</span>
                    </label>
                    <Link to="/forgot-password" className="text-[#12165c] hover:underline font-semibold">
                      Forgot password?
                    </Link>
                  </div>

                  <Button
                    type="submit"
                    className="w-full !py-3 !bg-[#12165c] hover:!bg-[#1b217a] !text-white shadow-lg shadow-[#12165c]/25"
                    loading={isSubmitting}
                  >
                    Sign In
                  </Button>
                </form>
              </div>

              <p className="text-center text-xs font-medium text-[#1E293B]">
                New to PrepOS?{' '}
                <Link to="/register" className="text-[#12165c] font-bold hover:underline">
                  Create your account
                </Link>
              </p>
            </div>
          </div>
        </section>

        {/* VERTICAL BARRIER */}
        <div
          aria-hidden="true"
          className="hidden lg:block w-px h-[min(520px,74dvh)] self-center bg-gradient-to-b from-transparent via-[#12165c]/30 to-transparent"
        />

        {/* RIGHT HALF: Centered Pointwise PrepOS Features */}
        <section
          aria-label="PrepOS features"
          className="hidden lg:flex w-full h-full items-center justify-center"
        >
          <div className="w-full max-w-lg rounded-3xl bg-white/45 backdrop-blur-xl border border-white/75 ring-1 ring-[#12165c]/10 shadow-[0_24px_60px_rgba(18,22,92,0.14)] p-6 space-y-4">
            <div className="space-y-1">
              <span className="inline-flex items-center px-3 py-1 rounded-full text-[11px] font-bold tracking-[0.16em] uppercase bg-[#12165c]/10 text-[#12165c]">
                Why PrepOS stands out?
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
    </div>
  );
}
