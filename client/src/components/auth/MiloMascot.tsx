import { useEffect, useRef, useState } from 'react';

export type MiloMood = 'greeting' | 'watching' | 'hiding_eyes' | 'sad' | 'cheering';

interface MiloMascotProps {
  mood: MiloMood;
  lookProgress?: number; // 0..1 as user types identifier
  compact?: boolean;
  hoverWaveOnly?: boolean;
  peekRight?: boolean;
}

export function MiloMascot({
  mood,
  lookProgress = 0,
  compact = false,
  hoverWaveOnly = false,
  peekRight = false,
}: MiloMascotProps) {
  const isWatching = mood === 'watching';
  const isHiding = mood === 'hiding_eyes';
  const isSad = mood === 'sad';
  const isCheering = mood === 'cheering';
  const isGreeting = mood === 'greeting';

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragOriginRef = useRef<{ x: number; y: number } | null>(null);

  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isBlinking, setIsBlinking] = useState(false);

  useEffect(() => {
    if (isHiding || isCheering) {
      setIsBlinking(false);
      return;
    }
    let closeTimeoutId: number | undefined;
    const intervalId = window.setInterval(() => {
      setIsBlinking(true);
      closeTimeoutId = window.setTimeout(() => {
        setIsBlinking(false);
      }, 150);
    }, 2100);
    return () => {
      window.clearInterval(intervalId);
      if (closeTimeoutId !== undefined) {
        window.clearTimeout(closeTimeoutId);
      }
    };
  }, [isHiding, isCheering]);

  const shouldWave = hoverWaveOnly ? isHovered && !isCheering && !isSad : isGreeting;
  const showHoverBubble = hoverWaveOnly && (isHovered || isCheering || isSad);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragOriginRef.current) {
      const dx = e.clientX - dragOriginRef.current.x;
      const dy = e.clientY - dragOriginRef.current.y;
      setDragOffset({
        x: Math.max(-40, Math.min(40, dx * 0.45)),
        y: Math.max(-30, Math.min(30, dy * 0.45)),
      });
      setTilt({
        rx: Math.max(-28, Math.min(28, -dy * 0.35)),
        ry: Math.max(-48, Math.min(48, dx * 0.55)),
      });
      return;
    }

    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setTilt({
      rx: -ny * 20,
      ry: nx * 32,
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

  // Turn Milo toward the login box on the right when watching user type
  const baseYaw = isWatching ? 22 : isHiding ? 4 : isSad ? 8 : 0;
  const basePitch = isWatching ? -4 + lookProgress * 6 : isHiding ? 4 : isSad ? -6 : 0;
  const combinedRx = tilt.rx + basePitch;
  const combinedRy = tilt.ry + baseYaw;

  // Decisive pupil & iris gaze toward the login card on the right
  const gazeX = isWatching ? 8.5 : Math.max(-5, Math.min(5, tilt.ry * 0.16));
  const gazeY = isWatching ? 1 + lookProgress * 4.5 : Math.max(-4, Math.min(4, -tilt.rx * 0.14));

  return (
    <div
      data-testid="milo-mascot"
      data-milo-state={hoverWaveOnly ? (isCheering ? 'cheering' : isSad ? 'sad' : isHovered ? 'waving' : 'idle') : mood}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="relative flex flex-col items-center select-none"
    >
      {/* Speech Bubble */}
      <div
        className={`${
          hoverWaveOnly
            ? `absolute ${peekRight ? 'top-1 left-[28%]' : '-top-7 left-1/2'} -translate-x-1/2 z-20 pointer-events-none`
            : 'relative mb-1.5'
        } px-3.5 py-1.5 rounded-2xl bg-white/90 backdrop-blur-md border border-white/95 shadow-[0_10px_28px_rgba(18,22,92,0.16)] transition-all duration-300 ${
          hoverWaveOnly
            ? showHoverBubble
              ? 'opacity-100 scale-100 translate-y-0'
              : 'opacity-0 scale-90 translate-y-1'
            : isHiding
              ? 'scale-95 opacity-95'
              : 'scale-100 opacity-100'
        }`}
      >
        <p className="text-xs font-semibold text-[#12165c] whitespace-nowrap">
          {isCheering
            ? 'Yay!'
            : isSad && hoverWaveOnly
              ? 'Oh no...'
              : hoverWaveOnly
                ? 'Hi!'
                : isHiding
                  ? 'Eyes covered!'
                  : isSad
                    ? 'Check the red box!'
                    : isWatching
                      ? 'Watching you type...'
                      : "Hey, I'm Milo!"}
        </p>
        <span
          aria-hidden="true"
          className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rotate-45 bg-white/90 border-r border-b border-white/95"
        />
      </div>

      {/* Interactive 3D Stage */}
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
        title={hoverWaveOnly ? undefined : 'Hover to rotate or drag Milo in 3D'}
        className={`relative flex items-center justify-center touch-none ${
          peekRight
            ? 'w-24 h-32 sm:w-28 sm:h-36'
            : compact
              ? 'w-24 h-28 sm:w-28 sm:h-32'
              : 'w-36 h-48 sm:w-40 sm:h-52'
        } ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        style={{ perspective: '850px' }}
      >
        <div
          className="relative w-full h-full flex items-center justify-center"
          style={{
            transformStyle: 'preserve-3d',
            transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0) rotateX(${combinedRx.toFixed(1)}deg) rotateY(${combinedRy.toFixed(1)}deg)`,
            transition: isDragging ? 'none' : 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {/* Floating Bob Wrapper */}
          <div
            className="relative w-full h-full flex items-center justify-center"
            style={{
              transformStyle: 'preserve-3d',
              animation: isDragging ? 'none' : 'miloFloat 4s ease-in-out infinite',
            }}
          >
            {/* LAYER 1 (Back / Depth -14px): Rear 3D Shell & Ground Shadow */}
            <svg
              viewBox="0 0 240 300"
              className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
              style={{ transform: 'translateZ(-14px)' }}
              aria-hidden="true"
            >
              <ellipse cx="120" cy="284" rx="60" ry="11" fill="#12165c" fillOpacity="0.22" />
              {/* Rear depth extrusion for head, torso & boots */}
              <rect x="48" y="34" width="144" height="114" rx="48" fill="#B4C0EB" />
              <rect x="64" y="136" width="112" height="82" rx="42" fill="#B4C0EB" />
              <rect x="74" y="242" width="38" height="28" rx="14" fill="#090B33" />
              <rect x="128" y="242" width="38" height="28" rx="14" fill="#090B33" />
            </svg>

            {/* LAYER 2 (Core 0px): Chunky Sculpted Legs, Boots & Torso */}
            <svg
              viewBox="0 0 240 300"
              className="absolute inset-0 w-full h-full overflow-visible drop-shadow-[0_14px_24px_rgba(18,22,92,0.2)]"
              style={{ transform: 'translateZ(0px)' }}
              aria-label="Milo the PrepOS mascot"
            >
              <defs>
                <radialGradient id="miloBody3D" cx="32%" cy="24%" r="76%">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="48%" stopColor="#EEF2FF" />
                  <stop offset="82%" stopColor="#CBD5F5" />
                  <stop offset="100%" stopColor="#94A3D8" />
                </radialGradient>

                <radialGradient id="miloIndigo3D" cx="30%" cy="22%" r="78%">
                  <stop offset="0%" stopColor="#3540B0" />
                  <stop offset="52%" stopColor="#12165c" />
                  <stop offset="100%" stopColor="#070929" />
                </radialGradient>

                <linearGradient id="miloNeckShadow" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#12165c" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#12165c" stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* Thick Sculpted Legs & Boots */}
              <g>
                {/* Hip Sockets */}
                <ellipse cx="94" cy="210" rx="16" ry="10" fill="#12165c" fillOpacity="0.85" />
                <ellipse cx="146" cy="210" rx="16" ry="10" fill="#12165c" fillOpacity="0.85" />

                {/* Left Leg + Boot */}
                <rect x="80" y="204" width="28" height="46" rx="14" fill="url(#miloBody3D)" stroke="#FFFFFF" strokeWidth="1.5" />
                <rect x="72" y="240" width="40" height="28" rx="14" fill="url(#miloIndigo3D)" />
                <ellipse cx="88" cy="246" rx="11" ry="3.5" fill="#FFFFFF" fillOpacity="0.32" />
                <rect x="74" y="261" width="36" height="5" rx="2.5" fill="#E0E7FF" fillOpacity="0.6" />

                {/* Right Leg + Boot */}
                <rect x="132" y="204" width="28" height="46" rx="14" fill="url(#miloBody3D)" stroke="#FFFFFF" strokeWidth="1.5" />
                <rect x="128" y="240" width="40" height="28" rx="14" fill="url(#miloIndigo3D)" />
                <ellipse cx="144" cy="246" rx="11" ry="3.5" fill="#FFFFFF" fillOpacity="0.32" />
                <rect x="130" y="261" width="36" height="5" rx="2.5" fill="#E0E7FF" fillOpacity="0.6" />
              </g>

              {/* Plump 3D Torso */}
              <g>
                {/* Neck Joint */}
                <rect x="98" y="128" width="44" height="18" rx="9" fill="#12165c" />

                {/* Torso Body Mass */}
                <rect
                  x="64"
                  y="136"
                  width="112"
                  height="84"
                  rx="42"
                  fill="url(#miloBody3D)"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />

                {/* Under-chin ambient occlusion cast by head */}
                <ellipse cx="120" cy="146" rx="42" ry="12" fill="url(#miloNeckShadow)" />

                {/* Belly Specular Highlight */}
                <ellipse cx="100" cy="154" rx="24" ry="8" fill="#FFFFFF" fillOpacity="0.65" />

                {/* Beveled Chest Core Plate */}
                <rect x="86" y="156" width="68" height="40" rx="18" fill="#CBD5F5" />
                <rect x="89" y="158" width="62" height="35" rx="16" fill="url(#miloIndigo3D)" />
                <circle cx="107" cy="175.5" r="5" fill="#818CF8" />
                <circle cx="105.5" cy="174" r="1.8" fill="#FFFFFF" />
                <rect x="118" y="172.5" width="20" height="6" rx="3" fill="#E0E7FF" fillOpacity="0.88" />
              </g>
            </svg>

            {/* LAYER 3 (+16px): Sculpted 3D Head, Ear Pods & Antenna */}
            <svg
              viewBox="0 0 240 300"
              className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
              style={{ transform: 'translateZ(16px)' }}
              aria-hidden="true"
            >
              {/* Antenna */}
              <line x1="120" y1="20" x2="120" y2="38" stroke="#12165c" strokeWidth="5" strokeLinecap="round" />
              <circle cx="120" cy="16" r="8" fill="url(#miloIndigo3D)" />
              <circle cx="117" cy="13" r="2.6" fill="#FFFFFF" fillOpacity="0.7" />

              {/* 3D Side Ear Pods */}
              <rect x="34" y="68" width="18" height="44" rx="9" fill="url(#miloIndigo3D)" />
              <rect x="38" y="74" width="5" height="22" rx="2.5" fill="#FFFFFF" fillOpacity="0.24" />
              <rect x="188" y="68" width="18" height="44" rx="9" fill="url(#miloIndigo3D)" />
              <rect x="192" y="74" width="5" height="22" rx="2.5" fill="#FFFFFF" fillOpacity="0.24" />

              {/* Chunky 3D Head Shell */}
              <rect
                x="48"
                y="32"
                width="144"
                height="114"
                rx="48"
                fill="url(#miloBody3D)"
                stroke="#FFFFFF"
                strokeWidth="2.5"
              />
              {/* Top Crown Specular Rim */}
              <ellipse cx="102" cy="46" rx="34" ry="9" fill="#FFFFFF" fillOpacity="0.82" />
            </svg>

            {/* LAYER 4 (+24px): Recessed Dark Visor & Box-Tracking Eyes */}
            <svg
              viewBox="0 0 240 300"
              className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
              style={{ transform: 'translateZ(24px)' }}
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="miloVisor3D" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#1E2580" />
                  <stop offset="55%" stopColor="#12165c" />
                  <stop offset="100%" stopColor="#060826" />
                </linearGradient>

                <radialGradient id="miloIrisGrad" cx="45%" cy="40%" r="60%">
                  <stop offset="0%" stopColor="#EEF2FF" />
                  <stop offset="65%" stopColor="#A5B4FC" />
                  <stop offset="100%" stopColor="#6366F1" />
                </radialGradient>
              </defs>

              {/* Outer Visor Bevel */}
              <rect x="61" y="53" width="118" height="72" rx="31" fill="#94A3D8" fillOpacity="0.55" />
              {/* Visor Glass */}
              <rect
                x="64"
                y="56"
                width="112"
                height="66"
                rx="28"
                fill="url(#miloVisor3D)"
                stroke="#2D3594"
                strokeWidth="2"
              />
              {/* Visor Specular Reflection */}
              <path
                d="M78 66 Q120 60 160 66"
                stroke="#FFFFFF"
                strokeOpacity="0.26"
                strokeWidth="3.5"
                strokeLinecap="round"
                fill="none"
              />

              {/* Eyes (Outer Sockets stay fixed; Iris/Pupil track right toward login box!) */}
              {isHiding ? (
                <g stroke="#C7D2FE" strokeWidth="3.5" strokeLinecap="round" fill="none">
                  <path d="M84 88 Q96 94 108 88" />
                  <path d="M132 88 Q144 94 156 88" />
                </g>
              ) : isCheering ? (
                <g stroke="#FEF08A" strokeWidth="4" strokeLinecap="round" fill="none">
                  <path d="M84 90 Q96 76 108 90" />
                  <path d="M132 90 Q144 76 156 90" />
                </g>
              ) : (
                <g>
                  {/* Sad worried eyebrows */}
                  {isSad && (
                    <g stroke="#FCA5A5" strokeWidth="2.8" strokeLinecap="round">
                      <line x1="82" y1="73" x2="104" y2="69" />
                      <line x1="158" y1="73" x2="136" y2="69" />
                    </g>
                  )}

                  {/* Left + Right Eye Sockets & Pupils (blink naturally every ~2s) */}
                  <g
                    data-testid="milo-eyes-group"
                    data-blinking={isBlinking ? 'true' : 'false'}
                    style={{
                      transformOrigin: '120px 87px',
                      transform: isBlinking ? 'scaleY(0.08)' : 'scaleY(1)',
                      transition: 'transform 85ms ease-in-out',
                    }}
                  >
                    {/* Left Eye Socket */}
                    <ellipse cx="96" cy="87" rx="14" ry={isSad ? 12 : 15} fill="url(#miloIrisGrad)" />
                    {/* Right Eye Socket */}
                    <ellipse cx="144" cy="87" rx="14" ry={isSad ? 12 : 15} fill="url(#miloIrisGrad)" />

                    {/* Directional Pupils & Specular Catchlights looking toward login box */}
                    <g
                      style={{
                        transform: `translate(${gazeX.toFixed(1)}px, ${(isSad ? 3 : gazeY).toFixed(1)}px)`,
                        transition: 'transform 180ms ease-out',
                      }}
                    >
                      <circle cx="96" cy="87" r="6.2" fill="#0B0E3B" />
                      <circle cx="93.5" cy="83.5" r="2.6" fill="#FFFFFF" />

                      <circle cx="144" cy="87" r="6.2" fill="#0B0E3B" />
                      <circle cx="141.5" cy="83.5" r="2.6" fill="#FFFFFF" />
                    </g>
                  </g>
                </g>
              )}

              {/* Expressive Mouth */}
              <path
                d={
                  isHiding
                    ? 'M112 109 Q120 106 128 109'
                    : isSad
                      ? 'M105 113 Q120 103 135 113'
                      : isCheering
                        ? 'M104 104 Q120 122 136 104'
                        : isWatching
                          ? 'M110 108 Q120 115 130 108'
                          : 'M108 106 Q120 116 132 106'
                }
                stroke={isSad ? '#FCA5A5' : isCheering ? '#FEF08A' : '#C7D2FE'}
                strokeWidth="3"
                strokeLinecap="round"
                fill="none"
              />
            </svg>

            {/* LAYER 5 (+34px): Chunky 3D Arms & Hands floating in front of visor */}
            <svg
              viewBox="0 0 240 300"
              className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
              style={{ transform: 'translateZ(34px)' }}
              aria-hidden="true"
            >
              {/* Shoulder Ball Joints */}
              <circle cx="62" cy="152" r="11" fill="url(#miloIndigo3D)" />
              <circle cx="178" cy="152" r="11" fill="url(#miloIndigo3D)" />

              {/* Left Arm & 3D Mitt (shoulder 62,152 -> hand 62,212) */}
              <g
                style={{
                  transformOrigin: '62px 152px',
                  transform: isHiding
                    ? 'translate(9px, -7px) rotate(-154deg)'
                    : isCheering
                      ? 'rotate(148deg)'
                      : isWatching
                        ? 'rotate(-14deg)'
                        : 'rotate(8deg)',
                  animation: peekRight && shouldWave ? 'miloWave 1.3s ease-in-out infinite' : undefined,
                  transition: 'transform 340ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                }}
              >
                <rect
                  x="48"
                  y="146"
                  width="28"
                  height="62"
                  rx="14"
                  fill="url(#miloBody3D)"
                  stroke="#FFFFFF"
                  strokeWidth="1.8"
                />
                <circle cx="62" cy="212" r="16" fill="url(#miloIndigo3D)" />
                <ellipse cx="57" cy="206" rx="5.5" ry="3" fill="#FFFFFF" fillOpacity="0.38" />
              </g>

              {/* Right Arm & 3D Mitt (shoulder 178,152 -> hand 178,212) */}
              <g
                style={{
                  transformOrigin: '178px 152px',
                  transform: isHiding
                    ? 'translate(-9px, -7px) rotate(154deg)'
                    : isCheering
                      ? 'rotate(-148deg)'
                      : isWatching
                        ? 'rotate(16deg)'
                        : undefined,
                  animation: !peekRight && shouldWave ? 'miloWave 1.3s ease-in-out infinite' : undefined,
                  transition: 'transform 340ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                }}
              >
                <rect
                  x="164"
                  y="146"
                  width="28"
                  height="62"
                  rx="14"
                  fill="url(#miloBody3D)"
                  stroke="#FFFFFF"
                  strokeWidth="1.8"
                />
                <circle cx="178" cy="212" r="16" fill="url(#miloIndigo3D)" />
                <ellipse cx="173" cy="206" rx="5.5" ry="3" fill="#FFFFFF" fillOpacity="0.38" />
              </g>
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
