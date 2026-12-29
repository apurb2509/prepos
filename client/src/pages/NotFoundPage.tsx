import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button } from '../components/common/Button';

interface CubeFace {
  key: string;
  transform: string;
  surfaceClass: string;
}

export function NotFoundPage() {
  const [rotation, setRotation] = useState({ x: -16, y: 26 });
  const [isDragging, setIsDragging] = useState(false);

  const draggingRef = useRef(false);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);
  const velocityRef = useRef({ vx: 0.14, vy: 0.35 });
  const rotRef = useRef({ x: -16, y: 26 });

  // Dynamic continuous gentle rotation with inertial damping when released
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(48, now - lastTime) / 16.67;
      lastTime = now;

      if (!draggingRef.current) {
        rotRef.current.y += velocityRef.current.vy * dt;
        rotRef.current.x += velocityRef.current.vx * dt;
        // Clamp gentle vertical drift so cube feels poised, then ease back toward neutral tilt
        rotRef.current.x = Math.max(-55, Math.min(55, rotRef.current.x));
        velocityRef.current.vx = velocityRef.current.vx * 0.96 + Math.sin(now / 1800) * 0.008;
        velocityRef.current.vy = velocityRef.current.vy * 0.985 + 0.32 * 0.015;
        setRotation({ x: rotRef.current.x, y: rotRef.current.y });
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const readCoords = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!Number.isFinite(e.clientX) || !Number.isFinite(e.clientY)) return null;
    return { x: e.clientX, y: e.clientY };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const coords = readCoords(e);
    if (!coords) return;
    draggingRef.current = true;
    setIsDragging(true);
    lastPointerRef.current = coords;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const coords = readCoords(e);
    if (!coords) return;

    if (!draggingRef.current) {
      // Subtle interactive parallax tilt on hover even without clicking
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const nx = (coords.x - rect.left) / rect.width - 0.5;
        const ny = (coords.y - rect.top) / rect.height - 0.5;
        velocityRef.current.vx = -ny * 0.35;
        velocityRef.current.vy = 0.28 + nx * 0.65;
      }
      return;
    }

    if (!lastPointerRef.current) {
      lastPointerRef.current = coords;
      return;
    }

    const dx = coords.x - lastPointerRef.current.x;
    const dy = coords.y - lastPointerRef.current.y;
    lastPointerRef.current = coords;

    const nextY = rotRef.current.y + dx * 0.55;
    const nextX = Math.max(-75, Math.min(75, rotRef.current.x - dy * 0.55));
    rotRef.current = { x: nextX, y: nextY };
    velocityRef.current = { vx: -dy * 0.08, vy: dx * 0.12 };
    setRotation({ x: nextX, y: nextY });
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
    setIsDragging(false);
    lastPointerRef.current = null;
  };

  const vertexCornerClasses = [
    'top-0 left-0 border-t-2 border-l-2',
    'top-0 right-0 border-t-2 border-r-2',
    'bottom-0 left-0 border-b-2 border-l-2',
    'bottom-0 right-0 border-b-2 border-r-2',
  ];
  const cubeVars = {
    '--cube-size': 'clamp(195px, 25vw, 310px)',
    '--cube-half': 'calc(var(--cube-size) / 2)',
  } as React.CSSProperties;

  const faces: CubeFace[] = [
    {
      key: 'front',
      transform: 'translateZ(var(--cube-half))',
      surfaceClass:
        'bg-white/[0.10] dark:bg-white/[0.06] border-slate-400/75 dark:border-white/65',
    },
    {
      key: 'back',
      transform: 'rotateY(180deg) translateZ(var(--cube-half))',
      surfaceClass:
        'bg-slate-200/[0.06] dark:bg-white/[0.03] border-slate-400/60 dark:border-white/45',
    },
    {
      key: 'right',
      transform: 'rotateY(90deg) translateZ(var(--cube-half))',
      surfaceClass:
        'bg-slate-100/[0.08] dark:bg-white/[0.04] border-slate-400/70 dark:border-white/55',
    },
    {
      key: 'left',
      transform: 'rotateY(-90deg) translateZ(var(--cube-half))',
      surfaceClass:
        'bg-slate-100/[0.08] dark:bg-white/[0.04] border-slate-400/70 dark:border-white/55',
    },
    {
      key: 'top',
      transform: 'rotateX(90deg) translateZ(var(--cube-half))',
      surfaceClass:
        'bg-white/[0.16] dark:bg-white/[0.10] border-slate-300/85 dark:border-white/75',
    },
    {
      key: 'bottom',
      transform: 'rotateX(-90deg) translateZ(var(--cube-half))',
      surfaceClass:
        'bg-slate-300/[0.06] dark:bg-white/[0.03] border-slate-400/60 dark:border-white/40',
    },
  ];

  return (
    <main
      data-testid="not-found-page"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`relative h-dvh w-screen overflow-hidden bg-app text-main flex flex-col items-center justify-center select-none ${
        isDragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      {/* Subtle theme-matched ambient glow behind 404 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <div className="w-[580px] h-[580px] rounded-full bg-[#3730A3]/10 dark:bg-[#3730A3]/20 blur-[120px]" />
      </div>

      {/* Centered wide 4 [Interactive Crystal-Translucent Sharp Ice Cube over 0] 4 Composition */}
      <div className="relative z-10 flex w-full max-w-7xl items-center justify-center px-4 sm:px-10">
        <div
          aria-label="404"
          className="relative flex w-full items-center justify-center gap-4 sm:gap-10 md:gap-14 font-black tracking-tight leading-none text-[clamp(9.5rem,30vw,24rem)] text-main/95"
        >
          <span className="inline-block">4</span>

          {/* Center 0 with crisp crystal-translucent 3D Ice Cube layered directly in front */}
          <span className="relative inline-flex items-center justify-center px-4 sm:px-10">
            <span className="opacity-95">0</span>

            <div
              data-testid="ice-cube-404"
              data-rot-x={Math.round(rotation.x)}
              data-rot-y={Math.round(rotation.y)}
              className="absolute inset-0 flex items-center justify-center"
              style={{ ...cubeVars, perspective: '1200px' }}
            >
              <div
                className="relative"
                style={{
                  width: 'var(--cube-size)',
                  height: 'var(--cube-size)',
                  transformStyle: 'preserve-3d',
                  transform: `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg)`,
                }}
              >
                {faces.map((face) => (
                  <div
                    key={face.key}
                    className={`absolute inset-0 rounded-none border-[1.5px] backdrop-blur-[2px] ${face.surfaceClass}`}
                    style={{
                      transform: face.transform,
                      backfaceVisibility: 'visible',
                      boxShadow:
                        'inset 0 0 0 1px rgba(255, 255, 255, 0.25), inset 0 0 22px rgba(255, 255, 255, 0.14), 0 12px 32px rgba(15, 23, 42, 0.12)',
                    }}
                  >
                    {/* Crisp edge-to-vertex ice specular sheen */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 rounded-none bg-gradient-to-br from-white/25 via-transparent to-slate-900/5 pointer-events-none"
                    />
                    {/* Sharp vertex corner glints where cube edges intersect */}
                    {vertexCornerClasses.map((posClass) => (
                      <span
                        key={posClass}
                        aria-hidden="true"
                        className={`pointer-events-none absolute w-2 h-2 border-slate-500/80 dark:border-white/95 ${posClass}`}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </span>

          <span className="inline-block">4</span>
        </div>
      </div>

      {/* Minimal caption + return button spaced cleanly below so rotating cube never overlaps */}
      <div className="relative z-10 mt-[clamp(4.5rem,11vh,7.5rem)] flex flex-col items-center gap-4 text-center px-4">
        <p className="text-lg sm:text-xl font-medium tracking-wide text-muted">
          Page not found
        </p>

        <Link to="/dashboard" onPointerDown={(e) => e.stopPropagation()}>
          <Button size="sm">
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Workspace
          </Button>
        </Link>
      </div>
    </main>
  );
}

