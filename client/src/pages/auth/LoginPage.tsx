import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Moon, Sun, Monitor } from 'lucide-react';
import landingImage from '../../images/landing_page.jpg';
import { api, ensureCsrfToken } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import { usePreloaderStore } from '../../store/preloaderStore';
import { useToastStore } from '../../store/toastStore';
import { BrandLogo } from '../../components/common/BrandLogo';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';

const loginSchema = z.object({
  identifier: z.string().min(1, 'Email or username is required'),
  password: z.string().min(1, 'Password is required'),
  remember_me: z.boolean().optional(),
});

type LoginValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const navigate = useNavigate();
  const setSessionData = useAuthStore((s) => s.setSessionData);
  const { preference, setTheme } = useThemeStore();
  const preloaderPhase = usePreloaderStore((s) => s.phase);
  const pushToast = useToastStore((s) => s.push);
  const [showPassword, setShowPassword] = useState(false);

  const cycleTheme = () => {
    const order: Array<'dark' | 'light' | 'system'> = ['dark', 'light', 'system'];
    setTheme(order[(order.indexOf(preference) + 1) % order.length]);
  };

  const ThemeIcon = preference === 'dark' ? Moon : preference === 'light' ? Sun : Monitor;
  const hideDockedBrand = preloaderPhase === 'scrambling' || preloaderPhase === 'docking';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: '', password: '', remember_me: false },
  });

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
    <div className="relative min-h-screen flex items-center justify-center p-4 overflow-hidden bg-app">
      {/* Login background photo from client/src/images/landing_page.jpg */}
      <img
        src={landingImage}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover object-center scale-105 blur-[7px] brightness-[0.6] dark:brightness-[0.42]"
      />

      {/* Theme-relevant dark/blurred overlay scrim */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-br from-[#F7F8FC]/70 via-[#E5E7EB]/65 to-[#CBD5E1]/75 dark:from-[#050811]/88 dark:via-[#0B1120]/82 dark:to-[#070B14]/92 backdrop-blur-[3px]"
      />

      {/* Quick theme switcher */}
      <button
        type="button"
        onClick={cycleTheme}
        title={`Theme: ${preference} (click to switch)`}
        className="absolute top-4 right-4 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/60 dark:bg-[#151F30]/60 backdrop-blur-md border border-black/10 dark:border-white/15 text-xs font-medium text-muted hover:text-main shadow-sm"
      >
        <ThemeIcon className="w-3.5 h-3.5" />
        <span className="capitalize">{preference}</span>
      </button>

      <div className="relative z-10 w-full max-w-md space-y-6">
        {/* Brand header docked above the login card */}
        <div className="text-center space-y-2.5">
          <div
            data-prepos-brand-anchor
            className={`inline-flex justify-center transition-opacity duration-200 ${
              hideDockedBrand ? 'opacity-0' : 'opacity-100'
            }`}
          >
            <BrandLogo size="md" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-main">Sign in to your workspace</h1>
          <p className="text-sm text-muted">
            Prepare with purpose. Practice with discipline. Perform with confidence.
          </p>
        </div>

        <Card className="!bg-white/60 dark:!bg-[#151F30]/45 backdrop-blur-xl border border-black/10 dark:border-white/15 shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <Input
              label="Email or Username"
              placeholder="you@example.com or username"
              autoComplete="username"
              className="!bg-white/60 dark:!bg-[#0B1120]/50 backdrop-blur-sm border-black/10 dark:border-white/15"
              error={errors.identifier?.message}
              {...register('identifier')}
            />

            <div className="relative">
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                autoComplete="current-password"
                className="!bg-white/60 dark:!bg-[#0B1120]/50 backdrop-blur-sm border-black/10 dark:border-white/15"
                error={errors.password?.message}
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-[30px] text-muted hover:text-main p-1"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="inline-flex items-center gap-2 text-muted cursor-pointer">
                <input
                  type="checkbox"
                  className="rounded border-subtle bg-app text-primary focus:ring-primary"
                  {...register('remember_me')}
                />
                <span>Remember me for 30 days</span>
              </label>
              <Link to="/forgot-password" className="text-primary hover:underline font-medium">
                Forgot password?
              </Link>
            </div>

            <Button type="submit" className="w-full" loading={isSubmitting}>
              Sign In
            </Button>
          </form>
        </Card>

        <p className="text-center text-xs text-muted">
          New to PrepOS?{' '}
          <Link to="/register" className="text-primary font-medium hover:underline">
            Create your account
          </Link>
        </p>
      </div>
    </div>
  );
}
