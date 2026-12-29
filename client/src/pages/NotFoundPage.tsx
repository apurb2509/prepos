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

  // Cube dimension helper synced cleanly with CSS half-depth
  const cubeHalf = 96; // 192px translucent ice cube centered directly over the '0'
  const faces: CubeFace[] = [
    {
      key: 'front',
      transform: `translateZ(${cubeHalf}px)`,
      surfaceClass:
        'bg-white/25 dark:bg-slate-200/15 border-white/70 dark:border-white/35',
    },
    {
      key: 'back',
      transform: `rotateY(180deg) translateZ(${cubeHalf}px)`,
      surfaceClass:
        'bg-white/15 dark:bg-slate-300/10 border-white/50 dark:border-white/25',
    },
    {
      key: 'right',
      transform: `rotateY(90deg) translateZ(${cubeHalf}px)`,
      surfaceClass:
        'bg-white/20 dark:bg-slate-200/12 border-white/60 dark:border-white/30',
    },
    {
      key: 'left',
      transform: `rotateY(-90deg) translateZ(${cubeHalf}px)`,
      surfaceClass:
        'bg-white/20 dark:bg-slate-200/12 border-white/60 dark:border-white/30',
    },
    {
      key: 'top',
      transform: `rotateX(90deg) translateZ(${cubeHalf}px)`,
      surfaceClass:
        'bg-white/40 dark:bg-white/20 border-white/85 dark:border-white/45',
    },
    {
      key: 'bottom',
      transform: `rotateX(-90deg) translateZ(${cubeHalf}px)`,
      surfaceClass:
        'bg-slate-300/25 dark:bg-slate-400/10 border-white/45 dark:border-white/20',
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
        <div className="w-[460px] h-[460px] rounded-full bg-[#3730A3]/10 dark:bg-[#3730A3]/20 blur-[110px]" />
      </div>

      {/* Centered 4 [Interactive Translucent Ice Cube over 0] 4 Composition */}
      <div className="relative z-10 flex items-center justify-center px-6">
        <div
          aria-label="404"
          className="relative flex items-center justify-center font-black tracking-tighter leading-none text-[clamp(8.5rem,25vw,19rem)] text-main/90"
        >
          <span>4</span>

          {/* Center 0 with frosted translucent 3D Ice Cube layered directly in front */}
          <span className="relative inline-flex items-center justify-center mx-1 sm:mx-3">
            <span className="opacity-75">0</span>

            <div
              data-testid="ice-cube-404"
              data-rot-x={Math.round(rotation.x)}
              data-rot-y={Math.round(rotation.y)}
              className="absolute inset-0 flex items-center justify-center"
              style={{ perspective: '950px' }}
            >
              <div
                className="relative"
                style={{
                  width: `${cubeHalf * 2}px`,
                  height: `${cubeHalf * 2}px`,
                  transformStyle: 'preserve-3d',
                  transform: `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg)`,
                }}
              >
                {faces.map((face) => (
                  <div
                    key={face.key}
                    className={`absolute inset-0 rounded-2xl border backdrop-blur-[5px] ${face.surfaceClass}`}
                    style={{
                      transform: face.transform,
                      boxShadow:
                        'inset 0 0 28px rgba(255, 255, 255, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.55), 0 8px 32px rgba(15, 23, 42, 0.14)',
                    }}
                  >
                    {/* Subtle diagonal ice-glint specular reflection */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 rounded-2xl bg-gradient-to-br from-white/35 via-transparent to-white/10 pointer-events-none"
                    />
                  </div>
                ))}
              </div>
            </div>
          </span>

          <span>4</span>
        </div>
      </div>

      {/* Minimal caption + return button below */}
      <div className="relative z-10 mt-10 flex flex-col items-center gap-4 text-center px-4">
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

