import { Terminal } from 'lucide-react';

interface BrandLogoProps {
  size?: 'md' | 'lg';
  text?: string;
  forceDarkText?: boolean;
  className?: string;
}

export function BrandLogo({
  size = 'md',
  text = 'PrepOS',
  forceDarkText = false,
  className = '',
}: BrandLogoProps) {
  const isLg = size === 'lg';
  const prepPart = text.slice(0, 4);
  const osPart = text.slice(4);

  return (
    <div className={`inline-flex items-center ${isLg ? 'gap-4' : 'gap-3'} select-none ${className}`}>
      <div
        className={`inline-flex items-center justify-center rounded-2xl border shadow-sm ${
          isLg ? 'w-14 h-14' : 'w-11 h-11'
        } ${
          forceDarkText
            ? 'bg-[#638BFF]/15 border-[#638BFF]/40 text-[#638BFF]'
            : 'bg-primary/15 border-primary/35 text-primary'
        }`}
      >
        <Terminal className={isLg ? 'w-7 h-7' : 'w-5 h-5'} />
      </div>

      <span
        className={`font-bold tracking-tight leading-none ${
          isLg ? 'text-4xl sm:text-5xl' : 'text-3xl sm:text-4xl'
        } font-mono`}
      >
        <span className={forceDarkText ? 'text-[#F8FAFC]' : 'text-main'}>{prepPart}</span>
        <span className="bg-gradient-to-r from-[#638BFF] via-[#38BDF8] to-[#22C55E] bg-clip-text text-transparent">
          {osPart}
        </span>
      </span>
    </div>
  );
}

