import { X } from 'lucide-react';
import { useCoinStore } from '../../store/coinStore';
import { PosCoinIcon } from './PosCoinIcon';

export function CoinRewardBurst() {
  const awards = useCoinStore((s) => s.awards);
  const dismissAward = useCoinStore((s) => s.dismissAward);

  if (awards.length === 0) {
    return null;
  }

  return (
    <div
      data-testid="pos-coin-award-burst"
      aria-live="polite"
      className="pointer-events-none fixed top-4 left-1/2 -translate-x-1/2 z-[65] flex flex-col items-center gap-2 max-w-md w-full px-4"
    >
      {awards.map((award) => (
        <div
          key={award.id}
          role="status"
          className="pointer-events-auto animate-coin-pop will-change-transform w-full flex items-center gap-3 rounded-2xl border border-amber-400/60 bg-slate-950/95 px-4 py-3 text-white shadow-2xl backdrop-blur-md"
        >
          <PosCoinIcon className="w-6 h-6 shrink-0" />
          <div className="flex-1 min-w-0 leading-tight">
            <p className="text-sm font-extrabold text-amber-300">
              +{award.amount} POS Coins obtained
            </p>
            <p className="text-xs text-amber-100/85 truncate mt-0.5">
              {award.reason}
            </p>
          </div>
          <button
            type="button"
            onClick={() => dismissAward(award.id)}
            aria-label="Close coin notification"
            className="p-1 rounded-lg text-amber-100/70 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
