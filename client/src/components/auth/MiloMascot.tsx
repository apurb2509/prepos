import { useRef, useState } from 'react';

export type MiloMood = 'greeting' | 'watching' | 'hiding_eyes';

interface MiloMascotProps {
  mood: MiloMood;
  lookProgress?: number; // 0..1 as user types identifier
}

export function MiloMascot({ mood, lookProgress = 0 }: MiloMascotProps) {
  const isWatching = mood === 'watching';
  const isHiding = mood === 'hiding_eyes';
  const isGreeting = mood === 'greeting';

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragOriginRef = useRef<{ x: number; y: number } | null>(null);

  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragOriginRef.current) {
      const dx = e.clientX - dragOriginRef.current.x;
      const dy = e.clientY - dragOriginRef.current.y;
      setDragOffset({
        x: Math.max(-36, Math.min(36, dx * 0.45)),
        y: Math.max(-28, Math.min(28, dy * 0.45)),
      });
      setTilt({
        rx: Math.max(-28, Math.min(28, -dy * 0.35)),
        ry: Math.max(-45, Math.min(45, dx * 0.55)),
      });
      return;
    }

    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2; // -1..1
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2; // -1..1
    setTilt({
      rx: -ny * 18,
      ry: nx * 28,
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragOriginRef.current = { x: e.clientX, y: e.clientY };
    setIsDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerUpOrLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragOriginRef.current = null;
    setIsDragging(false);
    setDragOffset({ x: 0, y: 0 });
    setTilt({ rx: 0, ry: 0 });
  };

  // Look right toward the login box when watching credentials
  const baseYaw = isWatching ? 16 : 0;
  const basePitch = isWatching ? -3 + lookProgress * 5 : 0;
  const combinedRx = tilt.rx + basePitch;
  const combinedRy = tilt.ry + baseYaw;

  const pupilX = isWatching ? 5.5 : tilt.ry * 0.14;
  const pupilY = isWatching ? -1 + lookProgress * 4 : -tilt.rx * 0.12;

  return (
    <div
      data-testid="milo-mascot"
      data-milo-state={mood}
      className="relative flex flex-col items-center select-none"
    >
      {/* Speech Bubble */}
      <div
        className={`relative mb-1.5 px-3.5 py-1.5 rounded-2xl bg-white/85 backdrop-blur-md border border-white/95 shadow-[0_10px_28px_rgba(18,22,92,0.16)] transition-all duration-300 ${
          isHiding ? 'scale-95 opacity-95' : 'scale-100 opacity-100'
        }`}
      >
        <p className="text-xs font-semibold text-[#12165c] whitespace-nowrap">
          {isHiding
            ? 'Eyes covered!'
            : isWatching
              ? 'Watching you type...'
              : "Hey, I'm Milo!"}
        </p>
        <span
          aria-hidden="true"
          className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rotate-45 bg-white/85 border-r border-b border-white/95"
        />
      </div>

      {/* Interactive 3D Hover + Moveable Stage */}
      <div
        ref={stageRef}
        onPointerMove={handlePointerMove}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUpOrLeave}
        onPointerCancel={handlePointerUpOrLeave}
        onPointerLeave={() => {
          if (!dragOriginRef.current) {
            setTilt({ rx: 0, ry: 0 });
          }
        }}
        title="Hover to rotate or drag Milo"
        className={`relative w-40 h-52 sm:w-44 sm:h-56 flex items-center justify-center touch-none ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        style={{ perspective: '900px' }}
      >
        <div
          className="relative w-full h-full flex items-center justify-center"
          style={{
            transformStyle: 'preserve-3d',
            transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0) rotateX(${combinedRx.toFixed(1)}deg) rotateY(${combinedRy.toFixed(1)}deg)`,
            transition: isDragging ? 'none' : 'transform 360ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {/* Floating Bob Wrapper */}
          <div
            className="w-full h-full flex items-center justify-center"
            style={{
              transformStyle: 'preserve-3d',
              animation: isDragging ? 'none' : 'miloFloat 4s ease-in-out infinite',
            }}
          >
            <svg
              viewBox="0 0 220 290"
              className="w-full h-full drop-shadow-[0_18px_28px_rgba(18,22,92,0.24)] overflow-visible"
              aria-label="Milo the PrepOS mascot"
            >
              <defs>
                <radialGradient id="miloBodyGrad" cx="35%" cy="28%" r="72%">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="55%" stopColor="#EEF2FF" />
                  <stop offset="100%" stopColor="#C7D2FE" />
                </radialGradient>

                <radialGradient id="miloIndigoGrad" cx="32%" cy="25%" r="75%">
                  <stop offset="0%" stopColor="#2D3594" />
                  <stop offset="55%" stopColor="#12165c" />
                  <stop offset="100%" stopColor="#090B33" />
                </radialGradient>

                <linearGradient id="miloVisorGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#1E2478" />
                  <stop offset="55%" stopColor="#12165c" />
                  <stop offset="100%" stopColor="#07092B" />
                </linearGradient>

                <radialGradient id="miloEyeGlow" cx="40%" cy="35%" r="65%">
                  <stop offset="0%" stopColor="#E0E7FF" />
                  <stop offset="55%" stopColor="#818CF8" />
                  <stop offset="100%" stopColor="#4F46E5" />
                </radialGradient>
              </defs>

              {/* Ground Contact Shadow */}
              <ellipse cx="110" cy="276" rx="52" ry="9" fill="#12165c" fillOpacity="0.18" />

              {/* Complete Legs & Boots */}
              <g>
                {/* Left Leg */}
                <rect
                  x="78"
                  y="198"
                  width="22"
                  height="46"
                  rx="11"
                  fill="url(#miloBodyGrad)"
                  stroke="#E0E7FF"
                  strokeWidth="1.5"
                />
                {/* Left Boot */}
                <rect x="70" y="238" width="34" height="24" rx="12" fill="url(#miloIndigoGrad)" />
                <ellipse cx="84" cy="244" rx="8" ry="3" fill="#FFFFFF" fillOpacity="0.28" />

                {/* Right Leg */}
                <rect
                  x="120"
                  y="198"
                  width="22"
                  height="46"
                  rx="11"
                  fill="url(#miloBodyGrad)"
                  stroke="#E0E7FF"
                  strokeWidth="1.5"
                />
                {/* Right Boot */}
                <rect x="116" y="238" width="34" height="24" rx="12" fill="url(#miloIndigoGrad)" />
                <ellipse cx="130" cy="244" rx="8" ry="3" fill="#FFFFFF" fillOpacity="0.28" />
              </g>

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
                <rect x="86" y="152" width="48" height="32" rx="14" fill="url(#miloIndigoGrad)" />
                <circle cx="101" cy="168" r="4" fill="#818CF8" />
                <rect x="110" y="165.5" width="14" height="5" rx="2.5" fill="#E0E7FF" fillOpacity="0.85" />
              </g>

              {/* Head Assembly */}
              <g>
                <line x1="110" y1="22" x2="110" y2="38" stroke="#12165c" strokeWidth="4" strokeLinecap="round" />
                <circle cx="110" cy="18" r="7" fill="url(#miloIndigoGrad)" />
                <circle cx="108" cy="16" r="2.2" fill="#FFFFFF" fillOpacity="0.65" />

                <rect x="38" y="68" width="14" height="36" rx="7" fill="url(#miloIndigoGrad)" />
                <rect x="168" y="68" width="14" height="36" rx="7" fill="url(#miloIndigoGrad)" />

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
                <ellipse cx="92" cy="48" rx="28" ry="8" fill="#FFFFFF" fillOpacity="0.75" />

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
                    transform: `translate(${pupilX.toFixed(1)}px, ${pupilY.toFixed(1)}px)`,
                    transition: 'transform 180ms ease-out',
                  }}
                >
                  <ellipse
                    cx="90"
                    cy="84"
                    rx="10.5"
                    ry={isHiding ? 1.5 : 12.5}
                    fill="url(#miloEyeGlow)"
                    style={{ transition: 'ry 160ms ease' }}
                  />
                  {!isHiding && <circle cx="87" cy="79" r="3.2" fill="#FFFFFF" />}

                  <ellipse
                    cx="130"
                    cy="84"
                    rx="10.5"
                    ry={isHiding ? 1.5 : 12.5}
                    fill="url(#miloEyeGlow)"
                    style={{ transition: 'ry 160ms ease' }}
                  />
                  {!isHiding && <circle cx="127" cy="79" r="3.2" fill="#FFFFFF" />}
                </g>

                <path
                  d={isHiding ? 'M102 103 Q110 101 118 103' : 'M99 101 Q110 109 121 101'}
                  stroke="#C7D2FE"
                  strokeWidth="3"
                  strokeLinecap="round"
                  fill="none"
                />
              </g>

              {/* Arms rendered AFTER Head so hands cleanly cover eyes in front of visor */}
              {/* Left Arm (shoulder 62, 146 -> hand 62, 202) */}
              <g
                style={{
                  transformOrigin: '62px 146px',
                  transform: isHiding
                    ? 'translate(6px, -6px) rotate(-156deg)'
                    : isWatching
                      ? 'rotate(-10deg)'
                      : 'rotate(8deg)',
                  transition: 'transform 340ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                }}
              >
                <rect
                  x="50"
                  y="142"
                  width="24"
                  height="56"
                  rx="12"
                  fill="url(#miloBodyGrad)"
                  stroke="#E0E7FF"
                  strokeWidth="1.5"
                />
                <circle cx="62" cy="202" r="14" fill="url(#miloIndigoGrad)" />
                <ellipse cx="58" cy="197" rx="4.5" ry="2.8" fill="#FFFFFF" fillOpacity="0.35" />
              </g>

              {/* Right Arm (shoulder 158, 146 -> hand 158, 202) */}
              <g
                style={{
                  transformOrigin: '158px 146px',
                  transform: isHiding
                    ? 'translate(-6px, -6px) rotate(156deg)'
                    : isWatching
                      ? 'rotate(12deg)'
                      : undefined,
                  animation: isGreeting ? 'miloWave 1.3s ease-in-out infinite' : undefined,
                  transition: 'transform 340ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                }}
              >
                <rect
                  x="146"
                  y="142"
                  width="24"
                  height="56"
                  rx="12"
                  fill="url(#miloBodyGrad)"
                  stroke="#E0E7FF"
                  strokeWidth="1.5"
                />
                <circle cx="158" cy="202" r="14" fill="url(#miloIndigoGrad)" />
                <ellipse cx="154" cy="197" rx="4.5" ry="2.8" fill="#FFFFFF" fillOpacity="0.35" />
              </g>
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
