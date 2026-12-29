interface PosCoinIconProps {
  className?: string;
}

/**
 * Custom hand-crafted golden POS Coin icon with beveled metallic rim,
 * subtle diagonal specular highlight, and embossed "P" emblem.
 */
export function PosCoinIcon({ className = 'w-4 h-4' }: PosCoinIconProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
      data-testid="pos-coin-icon"
    >
      <defs>
        <linearGradient id="posCoinOuter" x1="4" y1="3" x2="28" y2="29" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="38%" stopColor="#F59E0B" />
          <stop offset="78%" stopColor="#B45309" />
          <stop offset="100%" stopColor="#78350F" />
        </linearGradient>
        <radialGradient id="posCoinInner" cx="35%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="48%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#D97706" />
        </radialGradient>
      </defs>

      {/* Outer beveled gold rim */}
      <circle cx="16" cy="16" r="14.5" fill="url(#posCoinOuter)" stroke="#92400E" strokeWidth="1" />
      {/* Inner recessed coin face */}
      <circle cx="16" cy="16" r="11" fill="url(#posCoinInner)" stroke="#FEF08A" strokeWidth="0.9" strokeOpacity="0.85" />
      {/* Subtle top-left metallic glint arc */}
      <path d="M8.5 11.5C10.2 8.2 13.6 6.5 17 6.5" stroke="#FFFBEB" strokeWidth="1.2" strokeLinecap="round" strokeOpacity="0.7" />
      {/* Embossed P monogram */}
      <path
        d="M12.5 22.2V9.8H17.1C19.6 9.8 21.1 11.2 21.1 13.5C21.1 15.8 19.6 17.2 17.1 17.2H14.9V22.2H12.5ZM14.9 15.1H16.8C17.9 15.1 18.6 14.5 18.6 13.5C18.6 12.5 17.9 11.9 16.8 11.9H14.9V15.1Z"
        fill="#78350F"
      />
      <path
        d="M12.2 21.9V9.5H16.8C19.3 9.5 20.8 10.9 20.8 13.2C20.8 15.5 19.3 16.9 16.8 16.9H14.6V21.9H12.2ZM14.6 14.8H16.5C17.6 14.8 18.3 14.2 18.3 13.2C18.3 12.2 17.6 11.6 16.5 11.6H14.6V14.8Z"
        fill="#FEF9C3"
        fillOpacity="0.85"
      />
    </svg>
  );
}

