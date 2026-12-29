import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Terminal } from 'lucide-react';
import { api, ensureCsrfToken } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useToastStore } from '../../store/toastStore';
import {
  COUNTRY_CODES,
  SECURITY_QUESTIONS,
  registerSchema,
  type RegisterValues,
} from '../../utils/authSchemas';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';

export function RegisterPage() {
  const navigate = useNavigate();
  const setSessionData = useAuthStore((s) => s.setSessionData);
  const pushToast = useToastStore((s) => s.push);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      country_code: '+91',
      gender: 'M',
      dob: '2004-01-15',
      security_question: SECURITY_QUESTIONS[0],
      terms_accepted: false,
    },
  });

  const onSubmit = async (values: RegisterValues) => {
    try {
      await ensureCsrfToken();
      const phone = values.phone ? `${values.country_code} ${values.phone.trim()}` : '';
      const res = await api.post('/auth/register', {
        ...values,
        full_name: `${values.first_name.trim()} ${values.last_name.trim()}`,
        phone,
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

  return (
    <div className="min-h-screen bg-app flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-primary/15 border border-primary/30 text-primary">
            <Terminal className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-main">Create your PrepOS account</h1>
          <p className="text-sm text-muted">Set up your personal placement preparation workspace.</p>
        </div>

        <Card>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5" noValidate>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="First Name"
                placeholder="Apurb"
                error={errors.first_name?.message}
                {...register('first_name')}
              />
              <Input
                label="Last Name"
                placeholder="Baba"
                error={errors.last_name?.message}
                {...register('last_name')}
              />
            </div>
            <Input
              label="Username"
              placeholder="apurb_dev"
              error={errors.username?.message}
              {...register('username')}
            />
            <Input
              label="Email"
              type="email"
              placeholder="you@example.com"
              error={errors.email?.message}
              {...register('email')}
            />
            <div className="flex gap-2">
              <select
                aria-label="Country code"
                className="px-2.5 py-2.5 text-xs rounded-xl bg-app border border-subtle text-main"
                {...register('country_code')}
              >
                {COUNTRY_CODES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
              <div className="flex-1">
                <Input
                  label="Phone Number"
                  placeholder="9876543210"
                  error={errors.phone?.message}
                  {...register('phone')}
                />
              </div>
            </div>

            <div className="relative">
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Minimum 8 characters"
                error={errors.password?.message}
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                className="absolute right-3 top-[30px] text-muted hover:text-main p-1"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <Input
              label="Confirm Password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Re-enter password"
              error={errors.confirm_password?.message}
              {...register('confirm_password')}
            />

            <div>
              <label className="block text-xs font-medium text-muted mb-1">Security Question</label>
              <select
                aria-label="Security Question"
                className="w-full px-3 py-2.5 text-sm rounded-xl bg-app border border-subtle text-main"
                {...register('security_question')}
              >
                {SECURITY_QUESTIONS.map((q) => (
                  <option key={q} value={q}>
                    {q}
                  </option>
                ))}
              </select>
            </div>

            <Input
              label="Security Answer"
              placeholder="Your answer"
              error={errors.security_answer?.message}
              {...register('security_answer')}
            />

            <label className="flex items-center gap-2 text-xs text-muted cursor-pointer">
              <input type="checkbox" {...register('terms_accepted')} />
              <span>I align to the Terms & Conditions of PrepOS</span>
            </label>
            {errors.terms_accepted?.message && (
              <p className="text-xs text-error">{errors.terms_accepted.message}</p>
            )}

            <Button type="submit" className="w-full" loading={isSubmitting}>
              Create Account
            </Button>
          </form>
        </Card>

        <p className="text-center text-xs text-muted">
          Already have an account?{' '}
          <Link to="/login" className="text-primary font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
