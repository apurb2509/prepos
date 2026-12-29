import { useCoinStore } from '../../store/coinStore';
import { PosCoinIcon } from './PosCoinIcon';

export function CoinRewardBurst() {
  const awards = useCoinStore((s) => s.awards);

  if (awards.length === 0) {
    return null;
  }

  return (
    <div
      data-testid="pos-coin-award-burst"
      aria-live="polite"
      className="pointer-events-none fixed bottom-6 right-6 z-[70] flex flex-col items-end gap-2.5"
    >
      {awards.map((award) => (
        <div
          key={award.id}
          className="animate-coin-pop flex items-center gap-2.5 rounded-2xl border border-amber-400/60 bg-slate-950/90 px-4 py-2.5 text-white shadow-2xl backdrop-blur-md"
        >
          <PosCoinIcon className="w-6 h-6 shrink-0 animate-bounce" />
          <div className="leading-tight">
            <p className="text-sm font-extrabold text-amber-300">
              +{award.amount} POS Coins obtained
            </p>
            <p className="text-[11px] text-amber-100/80 max-w-[220px] truncate">
              {award.reason}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

