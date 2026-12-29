import { useEffect, useRef } from 'react';
import { ErrorBubble } from '../common/ErrorBubble';

export type OtpVerifyState = 'idle' | 'checking' | 'verified' | 'error';

interface OtpSixBoxInputProps {
  digits: string[];
  onChange: (nextDigits: string[]) => void;
  status: OtpVerifyState;
  error?: string;
  autoFocus?: boolean;
  onClearError?: () => void;
}

export function OtpSixBoxInput({
  digits,
  onChange,
  status,
  error,
  autoFocus = true,
  onClearError,
}: OtpSixBoxInputProps) {
  const boxRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (autoFocus) {
      boxRefs.current[0]?.focus();
    }
  }, [autoFocus]);

  const handleDigitChange = (index: number, rawValue: string) => {
    const cleaned = rawValue.replace(/\D/g, '');
    onClearError?.();

    if (cleaned.length > 1) {
      const slice = cleaned.slice(0, 6).split('');
      const next = [...digits];
      slice.forEach((d, idx) => {
        if (index + idx < 6) {
          next[index + idx] = d;
        }
      });
      onChange(next);
      boxRefs.current[Math.min(5, index + slice.length)]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    onChange(next);

    if (cleaned && index < 5) {
      boxRefs.current[index + 1]?.focus();
    }
  };

  const handleDigitKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        const next = [...digits];
        next[index] = '';
        onChange(next);
      } else if (index > 0) {
        const next = [...digits];
        next[index - 1] = '';
        onChange(next);
        boxRefs.current[index - 1]?.focus();
      }
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      boxRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      boxRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    pasted.split('').forEach((d, idx) => {
      next[idx] = d;
    });
    onChange(next);
    onClearError?.();
    boxRefs.current[Math.min(5, pasted.length)]?.focus();
  };

  return (
    <div className="relative group">
      <div
        data-testid="otp-box-group"
        data-verify-state={status}
        onPaste={handlePaste}
        className="relative grid grid-cols-6 gap-2 sm:gap-2.5 pt-1"
        style={status === 'error' ? { animation: 'fieldJitter 380ms ease-in-out' } : undefined}
      >
        <ErrorBubble message={error} />
        {digits.map((digit, idx) => {
          const isChecking = status === 'checking';
          const isVerified = status === 'verified';
          const isError = status === 'error';

          return (
            <input
              key={idx}
              ref={(el) => {
                boxRefs.current[idx] = el;
              }}
              type="text"
              inputMode="numeric"
              autoComplete={idx === 0 ? 'one-time-code' : 'off'}
              maxLength={6}
              aria-label={`OTP digit ${idx + 1}`}
              value={digit}
              disabled={isChecking || isVerified}
              onChange={(e) => handleDigitChange(idx, e.target.value)}
              onKeyDown={(e) => handleDigitKeyDown(idx, e)}
              style={
                isChecking
                  ? { animation: `otpWavePulse 600ms ease-in-out ${idx * 75}ms infinite` }
                  : isVerified
                    ? {
                        animation: `otpBoxVerifiedPop 360ms cubic-bezier(0.34, 1.56, 0.64, 1) ${idx * 65}ms both`,
                      }
                    : undefined
              }
              className={`h-12 sm:h-14 w-full rounded-2xl text-center text-lg sm:text-xl font-bold font-mono border backdrop-blur-md focus:outline-none focus:ring-2 transition-colors ${
                isVerified
                  ? '!bg-emerald-50/90 !border-[#16A34A] !text-[#15803D] ring-2 ring-[#16A34A]/25'
                  : isError
                    ? '!bg-red-50/80 !border-[#DC2626] !text-[#DC2626] focus:!ring-[#DC2626]/25'
                    : isChecking
                      ? '!bg-indigo-50/85 !border-[#12165c] !text-[#12165c]'
                      : 'bg-white/75 border-white/90 text-[#12165c] focus:border-[#12165c] focus:ring-[#12165c]/25'
              }`}
            />
          );
        })}
      </div>
    </div>
  );
}

