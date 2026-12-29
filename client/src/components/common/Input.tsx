import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { ErrorBubble } from './ErrorBubble';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  errorDisplay?: 'inline' | 'tooltip';
  rightAdornment?: ReactNode;
  jitter?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      error,
      errorDisplay = 'inline',
      rightAdornment,
      jitter = false,
      id,
      className = '',
      ...rest
    },
    ref
  ) => {
    const autoId = useId();
    const inputId = id || rest.name || autoId;
    const isTooltip = errorDisplay === 'tooltip';

    return (
      <div className={`space-y-1 ${isTooltip ? 'relative group' : ''}`}>
        {label && (
          <label htmlFor={inputId} className="block text-xs font-medium text-muted">
            {label}
          </label>
        )}
        <div
          className="relative"
          style={jitter && error ? { animation: 'fieldJitter 360ms ease-in-out' } : undefined}
        >
          {isTooltip && <ErrorBubble message={error} />}
          <input
            ref={ref}
            id={inputId}
            className={`w-full px-3.5 py-2.5 text-sm rounded-xl bg-app border ${
              error
                ? isTooltip
                  ? '!border-[#DC2626] focus:!border-[#DC2626] !bg-red-50/75 focus:!ring-[#DC2626]/25 focus:!outline-none'
                  : 'border-error focus:ring-error/30'
                : 'border-subtle focus:border-primary focus:ring-primary/25'
            } text-main placeholder:text-muted/60 focus:outline-none focus:ring-2 ${
              rightAdornment ? 'pr-9' : ''
            } ${className}`}
            {...rest}
          />
          {rightAdornment && (
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center">
              {rightAdornment}
            </div>
          )}
        </div>
        {error && !isTooltip && <p className="text-xs text-error">{error}</p>}
      </div>
    );
  }
);

Input.displayName = 'Input';
