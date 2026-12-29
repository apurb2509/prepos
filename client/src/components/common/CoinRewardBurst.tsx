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
      {awards.map((award) => {
        const isDeduction = award.amount < 0;
        return (
          <div
            key={award.id}
            role="status"
            className={`pointer-events-auto animate-coin-pop will-change-transform w-full flex items-center gap-3 rounded-2xl border px-4 py-3 text-white shadow-2xl backdrop-blur-md ${
              isDeduction
                ? 'border-rose-400/60 bg-slate-950/95'
                : 'border-amber-400/60 bg-slate-950/95'
            }`}
          >
            <PosCoinIcon className={`w-6 h-6 shrink-0 ${isDeduction ? 'opacity-70 grayscale-[35%]' : ''}`} />
            <div className="flex-1 min-w-0 leading-tight">
              <p
                className={`text-sm font-extrabold ${
                  isDeduction ? 'text-rose-300' : 'text-amber-300'
                }`}
              >
                {isDeduction
                  ? `${award.amount} POS Coins deducted`
                  : `+${award.amount} POS Coins obtained`}
              </p>
              <p
                className={`text-xs truncate mt-0.5 ${
                  isDeduction ? 'text-rose-100/80' : 'text-amber-100/85'
                }`}
              >
                {award.reason}
              </p>
            </div>
            <button
              type="button"
              onClick={() => dismissAward(award.id)}
              aria-label="Close coin notification"
              className="p-1 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
