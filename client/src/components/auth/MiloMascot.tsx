export type MiloMood = 'greeting' | 'watching' | 'hiding_eyes';

interface MiloMascotProps {
  mood: MiloMood;
  lookProgress?: number; // 0..1 as user types identifier
}

export function MiloMascot({ mood, lookProgress = 0 }: MiloMascotProps) {
  const isWatching = mood === 'watching';
  const isHiding = mood === 'hiding_eyes';
  const isGreeting = mood === 'greeting';

  // Subtle 3D head tilt toward the login card when watching
  const headTransform = isWatching
    ? `rotateY(16deg) rotateX(${(-4 + lookProgress * 6).toFixed(1)}deg)`
    : isHiding
      ? 'rotateY(4deg) rotateX(6deg)'
      : 'rotateY(0deg) rotateX(0deg)';

  // Eye pupil shift toward the login box
  const pupilX = isWatching ? 5.5 : 0;
  const pupilY = isWatching ? -1 + lookProgress * 4 : 0;

  return (
    <div
      data-testid="milo-mascot"
      data-milo-state={mood}
      className="relative flex flex-col items-center select-none"
    >
      {/* Speech Bubble */}
      <div
        className={`relative mb-3 px-4 py-2 rounded-2xl bg-white/80 backdrop-blur-md border border-white/90 shadow-[0_10px_28px_rgba(18,22,92,0.14)] transition-all duration-300 ${
          isHiding ? 'scale-95 opacity-90' : 'scale-100 opacity-100'
        }`}
      >
        <p className="text-xs sm:text-sm font-semibold text-[#12165c] whitespace-nowrap">
          {isHiding
            ? 'Eyes covered! Your secret is safe.'
            : isWatching
              ? 'Watching you sign in...'
              : "Hey, I'm Milo!"}
        </p>
        <span
          aria-hidden="true"
          className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rotate-45 bg-white/80 border-r border-b border-white/90"
        />
      </div>

      {/* 3D Character Stage */}
      <div
        className="relative w-44 h-48 sm:w-52 sm:h-56 flex items-center justify-center"
        style={{ perspective: '800px', animation: 'miloFloat 4s ease-in-out infinite' }}
      >
        <svg
          viewBox="0 0 220 240"
          className="w-full h-full drop-shadow-[0_18px_28px_rgba(18,22,92,0.22)] overflow-visible"
          aria-label="Milo the PrepOS mascot"
        >
          <defs>
            {/* 3D Ceramic Body Shading */}
            <radialGradient id="miloBodyGrad" cx="35%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="55%" stopColor="#EEF2FF" />
              <stop offset="100%" stopColor="#C7D2FE" />
            </radialGradient>

            {/* 3D Indigo Shell Accent */}
            <radialGradient id="miloIndigoGrad" cx="32%" cy="25%" r="75%">
              <stop offset="0%" stopColor="#2D3594" />
              <stop offset="55%" stopColor="#12165c" />
              <stop offset="100%" stopColor="#090B33" />
            </radialGradient>

            {/* 3D Visor Glass */}
            <linearGradient id="miloVisorGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1E2478" />
              <stop offset="55%" stopColor="#12165c" />
              <stop offset="100%" stopColor="#07092B" />
            </linearGradient>

            {/* Glowing Eyes */}
            <radialGradient id="miloEyeGlow" cx="40%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#E0E7FF" />
              <stop offset="55%" stopColor="#818CF8" />
              <stop offset="100%" stopColor="#4F46E5" />
            </radialGradient>
          </defs>

          {/* Ground Contact Shadow */}
          <ellipse cx="110" cy="226" rx="52" ry="9" fill="#12165c" fillOpacity="0.16" />

          {/* Torso */}
          <g>
            <rect
              x="66"
              y="132"
              width="88"
              height="76"
              rx="38"
              fill="url(#miloBodyGrad)"
              stroke="#FFFFFF"
              strokeWidth="2"
            />
            {/* Chest Emblem */}
            <rect
              x="86"
              y="152"
              width="48"
              height="32"
              rx="14"
              fill="url(#miloIndigoGrad)"
            />
            <circle cx="101" cy="168" r="4" fill="#818CF8" />
            <rect x="110" y="165.5" width="14" height="5" rx="2.5" fill="#E0E7FF" fillOpacity="0.85" />
          </g>

          {/* Left Arm (static / moves up over left eye when hiding) */}
          <g
            style={{
              transformOrigin: '68px 148px',
              transform: isHiding
                ? 'translate(22px, -46px) rotate(138deg)'
                : isWatching
                  ? 'rotate(-10deg)'
                  : 'rotate(8deg)',
              transition: 'transform 340ms cubic-bezier(0.34, 1.56, 0.64, 1)',
            }}
          >
            <rect
              x="38"
              y="142"
              width="26"
              height="52"
              rx="13"
              fill="url(#miloBodyGrad)"
              stroke="#E0E7FF"
              strokeWidth="1.5"
            />
            <circle cx="51" cy="192" r="13" fill="url(#miloIndigoGrad)" />
            <ellipse cx="48" cy="188" rx="4" ry="2.5" fill="#FFFFFF" fillOpacity="0.35" />
          </g>

          {/* Head Assembly (3D tilt + eye tracking) */}
          <g
            style={{
              transformOrigin: '110px 88px',
              transform: headTransform,
              transition: 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            {/* Antenna */}
            <line x1="110" y1="22" x2="110" y2="38" stroke="#12165c" strokeWidth="4" strokeLinecap="round" />
            <circle cx="110" cy="18" r="7" fill="url(#miloIndigoGrad)" />
            <circle cx="108" cy="16" r="2.2" fill="#FFFFFF" fillOpacity="0.65" />

            {/* Side Ear Pods */}
            <rect x="38" y="68" width="14" height="36" rx="7" fill="url(#miloIndigoGrad)" />
            <rect x="168" y="68" width="14" height="36" rx="7" fill="url(#miloIndigoGrad)" />

            {/* Head Shell */}
            <rect
              x="48"
              y="34"
              width="124"
              height="102"
              rx="44"
              fill="url(#miloBodyGrad)"
              stroke="#FFFFFF"
              strokeWidth="2.5"
            />
            {/* Top 3D Specular Highlight */}
            <ellipse cx="92" cy="48" rx="28" ry="8" fill="#FFFFFF" fillOpacity="0.75" />

            {/* Dark Indigo Visor Screen */}
            <rect
              x="62"
              y="56"
              width="96"
              height="60"
              rx="26"
              fill="url(#miloVisorGrad)"
              stroke="#2D3594"
              strokeWidth="2"
            />

            {/* Visor Glass Reflection */}
            <path
              d="M74 66 Q110 60 144 66"
              stroke="#FFFFFF"
              strokeOpacity="0.22"
              strokeWidth="3"
              strokeLinecap="round"
              fill="none"
            />

            {/* Eyes */}
            <g
              style={{
                transform: `translate(${pupilX}px, ${pupilY}px)`,
                transition: 'transform 220ms ease-out',
              }}
            >
              {/* Left Eye */}
              <ellipse
                cx="90"
                cy="84"
                rx="10.5"
                ry={isHiding ? 2 : 12.5}
                fill="url(#miloEyeGlow)"
                style={{ transition: 'ry 180ms ease' }}
              />
              {!isHiding && <circle cx="87" cy="79" r="3.2" fill="#FFFFFF" />}

              {/* Right Eye */}
              <ellipse
                cx="130"
                cy="84"
                rx="10.5"
                ry={isHiding ? 2 : 12.5}
                fill="url(#miloEyeGlow)"
                style={{ transition: 'ry 180ms ease' }}
              />
              {!isHiding && <circle cx="127" cy="79" r="3.2" fill="#FFFFFF" />}
            </g>

            {/* Friendly Smile */}
            <path
              d={isHiding ? 'M102 103 Q110 101 118 103' : 'M99 101 Q110 109 121 101'}
              stroke="#C7D2FE"
              strokeWidth="3"
              strokeLinecap="round"
              fill="none"
            />
          </g>

          {/* Right Arm (waves in greeting, covers right eye when hiding) */}
          <g
            style={{
              transformOrigin: '154px 146px',
              transform: isHiding
                ? 'translate(-22px, -46px) rotate(-138deg)'
                : isWatching
                  ? 'rotate(12deg)'
                  : undefined,
              animation: isGreeting ? 'miloWave 1.3s ease-in-out infinite' : undefined,
              transition: 'transform 340ms cubic-bezier(0.34, 1.56, 0.64, 1)',
            }}
          >
            <rect
              x="156"
              y="142"
              width="26"
              height="52"
              rx="13"
              fill="url(#miloBodyGrad)"
              stroke="#E0E7FF"
              strokeWidth="1.5"
            />
            <circle cx="169" cy="192" r="13" fill="url(#miloIndigoGrad)" />
            <ellipse cx="166" cy="188" rx="4" ry="2.5" fill="#FFFFFF" fillOpacity="0.35" />
          </g>
        </svg>
      </div>
    </div>
  );
}

