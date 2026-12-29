import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Terminal } from 'lucide-react';
import { api, ensureCsrfToken } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useToastStore } from '../../store/toastStore';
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
    <div className="min-h-screen bg-app flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-primary/15 border border-primary/30 text-primary">
            <Terminal className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-main">Sign in to PrepOS</h1>
          <p className="text-sm text-muted">
            Prepare with purpose. Practice with discipline. Perform with confidence.
          </p>
        </div>

        <Card>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <Input
              label="Email or Username"
              placeholder="you@example.com or username"
              autoComplete="username"
              error={errors.identifier?.message}
              {...register('identifier')}
            />

            <div className="relative">
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                autoComplete="current-password"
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

