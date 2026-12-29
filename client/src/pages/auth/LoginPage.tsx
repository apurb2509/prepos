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
import { MiloMascot, type MiloMood } from '../../components/auth/MiloMascot';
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
  const [focusedField, setFocusedField] = useState<'none' | 'identifier' | 'password'>('none');
  const [identifierLength, setIdentifierLength] = useState(0);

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
    <div className="relative min-h-screen flex items-center justify-center p-4 sm:p-6 overflow-hidden bg-[#F7F8FC] text-[#172033]">
      {/* Sharp workspace background photo */}
      <img
        src={landingImage}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover object-center scale-[1.01] blur-[1px]"
      />

      {/* Light veil keeping photo visible beneath the glass card */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-white/65 via-white/35 to-white/60"
      />

      <div className="relative z-10 w-full max-w-md mx-auto space-y-6">
        {/* PrepOS brand header centered above the login box */}
        <div className="text-center space-y-2">
          <div className="inline-flex justify-center">
            <BrandLogo size="md" variant="light" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-[#12165c]">
            Sign in to your workspace
          </h1>
          <p className="text-sm font-medium text-[#334155]">
            Prepare with purpose. Practice with discipline. Perform with confidence.
          </p>
        </div>

        {/* Centered Frosted Glass Login Box with Milo perched right beside it */}
        <div className="relative">
          <div className="mb-3 flex justify-center md:mb-0 md:block md:absolute md:-left-[200px] md:top-1/2 md:-translate-y-1/2 z-20">
            <MiloMascot mood={miloMood} lookProgress={Math.min(1, identifierLength / 24)} />
          </div>

          <div className="space-y-4">
            <div className="rounded-3xl bg-white/45 backdrop-blur-xl border border-white/75 ring-1 ring-[#12165c]/10 shadow-[0_24px_60px_rgba(18,22,92,0.16)] p-6 sm:p-7">
              <form
                onSubmit={handleSubmit(onSubmit)}
                className="space-y-4 [&_label]:!text-[#1E293B] [&_label]:!font-semibold"
                noValidate
              >
                <Input
                  label="Email or Username"
                  placeholder="you@example.com or username"
                  autoComplete="username"
                  className="!bg-white/65 backdrop-blur-md !text-[#0F172A] !border-white/85 placeholder:!text-[#64748B] focus:!border-[#12165c] focus:!ring-[#12165c]/20 [&+p]:!text-[#DC2626]"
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
                    className="!bg-white/65 backdrop-blur-md !text-[#0F172A] !border-white/85 placeholder:!text-[#64748B] focus:!border-[#12165c] focus:!ring-[#12165c]/20 [&+p]:!text-[#DC2626]"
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
                    className="absolute right-3 top-[30px] text-[#475569] hover:text-[#12165c] p-1"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <label className="inline-flex items-center gap-2 text-[#1E293B] font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      className="rounded border-white/80 bg-white/75 accent-[#12165c] focus:ring-[#12165c]"
                      {...register('remember_me')}
                    />
                    <span>Remember me for 30 days</span>
                  </label>
                  <Link to="/forgot-password" className="text-[#12165c] hover:underline font-semibold">
                    Forgot password?
                  </Link>
                </div>

                <Button
                  type="submit"
                  className="w-full !bg-[#12165c] hover:!bg-[#1b217a] !text-white shadow-lg shadow-[#12165c]/25"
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
      </div>
    </div>
  );
}
