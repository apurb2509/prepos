import { Terminal } from 'lucide-react';

interface BrandLogoProps {
  size?: 'md' | 'lg';
  text?: string;
  variant?: 'light' | 'dark';
  className?: string;
}

export function BrandLogo({
  size = 'md',
  text = 'PrepOS',
  variant = 'light',
  className = '',
}: BrandLogoProps) {
  const isLg = size === 'lg';
  const prepPart = text.slice(0, 4);
  const osPart = text.slice(4);
  const isDark = variant === 'dark';

  return (
    <div className={`inline-flex items-center ${isLg ? 'gap-4' : 'gap-3'} select-none ${className}`}>
      <div
        className={`inline-flex items-center justify-center rounded-2xl border shadow-sm ${
          isLg ? 'w-14 h-14' : 'w-11 h-11'
        } ${
          isDark
            ? 'bg-[#638BFF]/15 border-[#638BFF]/40 text-[#638BFF]'
            : 'bg-[#4F46E5]/10 border-[#4F46E5]/25 text-[#4F46E5]'
        }`}
      >
        <Terminal className={isLg ? 'w-7 h-7' : 'w-5 h-5'} />
      </div>

      <span
        className={`font-bold tracking-tight leading-none ${
          isLg ? 'text-4xl sm:text-5xl' : 'text-3xl sm:text-4xl'
        } font-mono`}
      >
        <span className={isDark ? 'text-[#F8FAFC]' : 'text-[#172033]'}>{prepPart}</span>
        <span className={isDark ? 'text-[#818CF8]' : 'text-[#4F46E5]'}>
          {osPart}
        </span>
      </span>
    </div>
  );
}
