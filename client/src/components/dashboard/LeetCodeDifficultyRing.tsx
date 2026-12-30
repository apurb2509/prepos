import { Check } from 'lucide-react';
import { useCountUp, useMountAnimation } from '../../hooks/useCountUp';

interface DifficultyItem {
  name: string;
  solved: number;
  total?: number;
}

interface LeetCodeDifficultyRingProps {
  distribution: DifficultyItem[];
  totalSolved: number;
  totalQuestions: number;
  attempting?: number;
}

const SEGMENT_CONFIG = [
  { key: 'Easy', shortLabel: 'Easy', color: '#14B8A6', trackColor: 'rgba(20, 184, 166, 0.22)', textClass: 'text-teal-500 dark:text-teal-400' },
  { key: 'Moderate', shortLabel: 'Med.', color: '#F59E0B', trackColor: 'rgba(245, 158, 11, 0.22)', textClass: 'text-amber-500 dark:text-amber-400' },
  { key: 'Hard', shortLabel: 'Hard', color: '#EF4444', trackColor: 'rgba(239, 68, 68, 0.22)', textClass: 'text-rose-500 dark:text-rose-400' },
];

export function LeetCodeDifficultyRing({
  distribution,
  totalSolved,
  totalQuestions,
  attempting = 0,
}: LeetCodeDifficultyRingProps) {
  const mounted = useMountAnimation();
  const animSolved = useCountUp(totalSolved, 950);
  const animAttempting = useCountUp(attempting, 700);

  const byName = new Map(distribution.map((d) => [d.name, d]));
  const safeTotalQuestions = Math.max(1, totalQuestions);

  // Horseshoe 270-degree circular gauge split into 3 arcs (Easy / Med / Hard)
  const size = 166;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 66;
  const strokeWidth = 8;
  const circumference = 2 * Math.PI * radius;

  // 3 arcs across 270 deg (from 135 deg bottom-left clockwise to 45 deg bottom-right)
  const arcTotalDeg = 270;
  const gapDeg = 12;
  const singleArcDeg = (arcTotalDeg - gapDeg * 2) / 3; // ~82 deg each
  const singleArcLen = (singleArcDeg / 360) * circumference;

  const easySolved = byName.get('Easy')?.solved ?? 0;
  const medSolved = byName.get('Moderate')?.solved ?? 0;
  const hardSolved = byName.get('Hard')?.solved ?? 0;

  const animEasy = useCountUp(easySolved, 850);
  const animMed = useCountUp(medSolved, 950);
  const animHard = useCountUp(hardSolved, 1050);

  const items = [
    {
      ...SEGMENT_CONFIG[0],
      solved: easySolved,
      animSolved: animEasy,
      total: byName.get('Easy')?.total ?? Math.round(safeTotalQuestions * 0.33),
      startDeg: 135,
    },
    {
      ...SEGMENT_CONFIG[1],
      solved: medSolved,
      animSolved: animMed,
      total: byName.get('Moderate')?.total ?? Math.round(safeTotalQuestions * 0.34),
      startDeg: 135 + singleArcDeg + gapDeg,
    },
    {
      ...SEGMENT_CONFIG[2],
      solved: hardSolved,
      animSolved: animHard,
      total: byName.get('Hard')?.total ?? Math.max(1, safeTotalQuestions - Math.round(safeTotalQuestions * 0.67)),
      startDeg: 135 + (singleArcDeg + gapDeg) * 2,
    },
  ];

  return (
    <div data-testid="leetcode-difficulty-ring" className="flex flex-col sm:flex-row items-center justify-between gap-4">
      {/* Left: LeetCode-style 3-arc circular gauge */}
      <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
          {items.map((seg) => {
            const ratio = seg.total > 0 ? Math.min(1, seg.solved / seg.total) : 0;
            const filledLen = mounted ? singleArcLen * ratio : 0;
            return (
              <g key={seg.key} transform={`rotate(${seg.startDeg} ${cx} ${cy})`}>
                {/* Background track arc */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={radius}
                  fill="none"
                  stroke={seg.trackColor}
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  strokeDasharray={`${singleArcLen} ${circumference}`}
                />
                {/* Animated solved arc */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  strokeDasharray={`${filledLen} ${circumference}`}
                  style={{
                    transition: 'stroke-dasharray 900ms cubic-bezier(0.22, 1, 0.36, 1)',
                    opacity: ratio > 0 ? 1 : 0,
                  }}
                />
              </g>
            );
          })}
        </svg>

        {/* Center counter */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
          <div className="flex items-baseline justify-center">
            <span className="text-2xl font-extrabold text-main tabular-nums leading-none">
              {animSolved}
            </span>
            <span className="text-xs font-semibold text-muted tabular-nums">
              /{totalQuestions}
            </span>
          </div>
          <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-main/85">
            <Check className="w-3 h-3 text-teal-500" />
            Solved
          </span>
          <span className="mt-2.5 text-[10px] text-muted tabular-nums">
            {animAttempting} Attempting
          </span>
        </div>
      </div>

      {/* Right: Easy / Med. / Hard pill cards */}
      <div className="flex-1 w-full sm:w-auto flex flex-col gap-2">
        {items.map((seg) => (
          <div
            key={seg.key}
            className="flex items-center justify-between sm:flex-col sm:items-center sm:justify-center px-3.5 py-2 rounded-xl bg-white/35 dark:bg-white/[0.04] border border-white/55 dark:border-white/10 text-center"
          >
            <span className={`text-[11px] font-bold ${seg.textClass}`}>{seg.shortLabel}</span>
            <span className="text-xs font-bold text-main tabular-nums">
              {seg.animSolved}
              <span className="text-muted font-medium">/{seg.total}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

