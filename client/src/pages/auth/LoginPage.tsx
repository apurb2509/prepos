import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff } from 'lucide-react';
import landingImage from '../../images/landing_page.jpg';
import { api, ensureCsrfToken } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useToastStore } from '../../store/toastStore';
import { BrandLogo } from '../../components/common/BrandLogo';
import { Button } from '../../components/common/Button';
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
  const pushToast = useToastStore((s) => s.push);
  const [showPassword, setShowPassword] = useState(false);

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
    <div className="relative min-h-screen flex items-center justify-center p-4 overflow-hidden bg-[#F7F8FC] text-[#172033]">
      {/* Crisp background photo with subtle softening only */}
      <img
        src={landingImage}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover object-center scale-[1.01] blur-[1.5px]"
      />

      {/* Clean white-theme veil so photo remains clear and text stays high-contrast */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-white/80 via-[#F7F8FC]/60 to-white/80"
      />

      <div className="relative z-10 w-full max-w-md space-y-6">
        {/* PrepOS brand header above the login box */}
        <div className="text-center space-y-2">
          <div className="inline-flex justify-center">
            <BrandLogo size="md" variant="light" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-[#172033]">
            Sign in to your workspace
          </h1>
          <p className="text-sm font-medium text-[#475569]">
            Prepare with purpose. Practice with discipline. Perform with confidence.
          </p>
        </div>

        {/* Translucent white glassmorphism login card */}
        <div className="rounded-2xl bg-white/75 backdrop-blur-xl border border-white/90 shadow-[0_20px_50px_rgba(15,23,42,0.12)] p-6">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 [&_label]:!text-[#334155]" noValidate>
            <Input
              label="Email or Username"
              placeholder="you@example.com or username"
              autoComplete="username"
              className="!bg-white/85 !text-[#172033] !border-[#CBD5E1] placeholder:!text-[#94A3B8] focus:!border-[#4263EB] focus:!ring-[#4263EB]/20 [&+p]:!text-[#DC2626]"
              error={errors.identifier?.message}
              {...register('identifier')}
            />

            <div className="relative">
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                autoComplete="current-password"
                className="!bg-white/85 !text-[#172033] !border-[#CBD5E1] placeholder:!text-[#94A3B8] focus:!border-[#4263EB] focus:!ring-[#4263EB]/20"
                error={errors.password?.message}
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-[30px] text-[#64748B] hover:text-[#172033] p-1"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="inline-flex items-center gap-2 text-[#475569] font-medium cursor-pointer">
                <input
                  type="checkbox"
                  className="rounded border-[#CBD5E1] bg-white text-[#4263EB] focus:ring-[#4263EB]"
                  {...register('remember_me')}
                />
                <span>Remember me for 30 days</span>
              </label>
              <Link to="/forgot-password" className="text-[#4263EB] hover:underline font-semibold">
                Forgot password?
              </Link>
            </div>

            <Button
              type="submit"
              className="w-full !bg-[#4263EB] hover:!bg-[#3B5BDB] !text-white shadow-md shadow-[#4263EB]/20"
              loading={isSubmitting}
            >
              Sign In
            </Button>
          </form>
        </div>

        <p className="text-center text-xs font-medium text-[#475569]">
          New to PrepOS?{' '}
          <Link to="/register" className="text-[#4263EB] font-semibold hover:underline">
            Create your account
          </Link>
        </p>
      </div>
    </div>
  );
}
