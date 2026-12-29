import { forwardRef, type InputHTMLAttributes } from 'react';
import { ErrorBubble } from './ErrorBubble';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  errorDisplay?: 'inline' | 'tooltip';
  forceShowErrorTooltip?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      error,
      errorDisplay = 'inline',
      forceShowErrorTooltip = false,
      id,
      className = '',
      ...rest
    },
    ref
  ) => {
    const inputId = id || rest.name;
    const isTooltip = errorDisplay === 'tooltip';

    return (
      <div className={`space-y-1.5 ${isTooltip ? 'relative group' : ''}`}>
        {label && (
          <label htmlFor={inputId} className="block text-xs font-medium text-muted">
            {label}
          </label>
        )}
        <div className="relative">
          {isTooltip && <ErrorBubble message={error} forceShow={forceShowErrorTooltip} />}
          <input
            ref={ref}
            id={inputId}
            className={`w-full px-3.5 py-2.5 text-sm rounded-xl bg-app border ${
              error
                ? isTooltip
                  ? '!border-[#DC2626] focus:!border-[#DC2626] !bg-red-50/75 focus:!ring-[#DC2626]/25 focus:!outline-none'
                  : 'border-error focus:ring-error/30'
                : 'border-subtle focus:border-primary focus:ring-primary/25'
            } text-main placeholder:text-muted/60 focus:outline-none focus:ring-2 ${className}`}
            {...rest}
          />
        </div>
        {error && !isTooltip && <p className="text-xs text-error">{error}</p>}
      </div>
    );
  }
);

Input.displayName = 'Input';
