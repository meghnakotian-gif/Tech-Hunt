import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { DailyBiometricLog } from '../data/demoProfile';
import {
  BODY_SYSTEM_LABELS,
  BodySystemId,
  CausalLink,
  getSystemDrivingHabits,
  getSystemSevenDayTrend,
  SystemTrendPoint,
} from '../engine/systemScoringEngine';
import { getScoreVisualTone } from './InteractiveBodySvg';

interface SystemDetailDrawerProps {
  system: BodySystemId | null;
  days: DailyBiometricLog[];
  selectedDayIndex: number;
  causalLinks: CausalLink[];
  canHover: boolean;
  onClose: () => void;
  onSelectDay: (index: number) => void;
  onSelectSystem: (system: BodySystemId) => void;
}

const SYSTEM_SEQUENCE: BodySystemId[] = [
  BodySystemId.Neural,
  BodySystemId.Cardio,
  BodySystemId.Respiratory,
  BodySystemId.Muscular,
  BodySystemId.Skeletal,
  BodySystemId.Digestive,
];

export function SystemDetailDrawer({
  system,
  days,
  selectedDayIndex,
  causalLinks,
  canHover,
  onClose,
  onSelectDay,
  onSelectSystem,
}: SystemDetailDrawerProps) {
  const [hoveredDayIndex, setHoveredDayIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!canHover) {
      setHoveredDayIndex(null);
    }
  }, [canHover]);

  useEffect(() => {
    if (!system) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [system, onClose]);

  if (!system) {
    return null;
  }

  const selectedDay = days[selectedDayIndex] ?? days[0];
  const trendPoints = getSystemSevenDayTrend(days, system);
  const currentPoint = trendPoints[selectedDayIndex] ?? trendPoints[0];
  const score = currentPoint.score;
  const tone = getScoreVisualTone(score);

  const weeklyAverage = Math.round(
    trendPoints.reduce((acc, point) => acc + point.score, 0) / trendPoints.length
  );
  const deltaFromAverage = score - weeklyAverage;

  const drivingHabits = getSystemDrivingHabits(selectedDay, system);
  const systemLinks = causalLinks.filter((link) => link.system === system);

  const currentIdx = SYSTEM_SEQUENCE.indexOf(system);
  const prevSystem =
    SYSTEM_SEQUENCE[(currentIdx - 1 + SYSTEM_SEQUENCE.length) % SYSTEM_SEQUENCE.length];
  const nextSystem = SYSTEM_SEQUENCE[(currentIdx + 1) % SYSTEM_SEQUENCE.length];

  const inspectedPoint =
    hoveredDayIndex !== null
      ? trendPoints[hoveredDayIndex] ?? currentPoint
      : currentPoint;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center md:items-stretch md:justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="system-drawer-title"
    >
      {/* Subtle click-outside backdrop keeping highlighted causal lines visible */}
      <div
        className="fade-in-subtle fixed inset-0 bg-black/55 backdrop-blur-[2px] md:bg-black/35 md:backdrop-blur-none"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Mobile Bottom Sheet (< 768px) / Desktop Right Side Panel (>= 768px) */}
      <aside className="sheet-slide-up relative z-10 flex max-h-[84dvh] w-full flex-col rounded-t-3xl border-t border-slate-700/80 bg-[#0B0F19] shadow-2xl md:h-full md:max-h-none md:max-w-[440px] md:rounded-none md:border-t-0 md:border-l md:border-slate-800">
        {/* Bottom-sheet drag handle affordance (mobile only) */}
        <div
          aria-hidden="true"
          className="flex shrink-0 justify-center pt-3 pb-1 md:hidden"
        >
          <span className="h-1.5 w-10 rounded-full bg-slate-700" />
        </div>

        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 px-5 py-3.5 md:py-4">
          <div className="min-w-0">
            <h2
              id="system-drawer-title"
              className="font-display text-lg font-semibold tracking-tight text-slate-100"
            >
              {BODY_SYSTEM_LABELS[system]} System
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
              <span>
                Day {selectedDay.dayNumber} · {selectedDay.dayLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-200">{selectedDay.profileTag}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close system detail panel"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-slate-800 bg-[#07090E] text-slate-300 transition-colors hover:border-slate-700 hover:bg-slate-800/70 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer md:h-9 md:w-9"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto">
          {/* Score Summary Block */}
          <div className="flex items-end justify-between gap-4 border-b border-slate-800 px-5 py-5">
            <div>
              <div className="text-xs text-slate-400">Current Day Score</div>
              <div className="mt-1.5 flex items-baseline font-mono tabular-nums">
                <span className={`text-4xl font-semibold ${tone.textClass}`}>
                  {score}
                </span>
                <span className="ml-1.5 text-sm text-slate-500">/ 100</span>
              </div>
              <div className={`mt-1 text-xs font-medium ${tone.textClass}`}>
                Status: {tone.label}
              </div>
            </div>

            <div className="text-right font-mono tabular-nums">
              <div className="text-xs text-slate-400">7-Day Average</div>
              <div className="mt-1 text-lg font-semibold text-slate-100">
                {weeklyAverage}
                <span className="ml-1 text-xs font-normal text-slate-500">/ 100</span>
              </div>
              <div
                className={`mt-1 text-xs ${
                  deltaFromAverage < 0 ? 'text-amber-300' : 'text-emerald-400'
                }`}
              >
                {deltaFromAverage >= 0 ? `+${deltaFromAverage}` : deltaFromAverage} vs avg
              </div>
            </div>
          </div>

          {/* 7-Day Trend Chart */}
          <div className="border-b border-slate-800 px-5 py-5">
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <h3 className="font-display text-sm font-semibold tracking-wide text-slate-200">
                7-Day Trend
              </h3>
              <div className="font-mono text-xs tabular-nums text-slate-300">
                {inspectedPoint.dayLabel}:{' '}
                <span className={getScoreVisualTone(inspectedPoint.score).textClass}>
                  {inspectedPoint.score} / 100
                </span>
              </div>
            </div>

            <SevenDayTrendChart
              points={trendPoints}
              selectedDayIndex={selectedDayIndex}
              hoveredDayIndex={hoveredDayIndex}
              strokeColor={tone.stroke}
              canHover={canHover}
              onHoverDay={setHoveredDayIndex}
              onSelectDay={onSelectDay}
            />

            <p className="mt-2 text-[11px] text-slate-500">
              {canHover
                ? 'Click any day point on the chart to inspect that day on the body scanner.'
                : 'Tap any day point on the chart to switch the active day.'}
            </p>
          </div>

          {/* Driving Habits */}
          <div className="border-b border-slate-800 px-5 py-5">
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <h3 className="font-display text-sm font-semibold tracking-wide text-slate-200">
                Driving Habits
              </h3>
              <span className="font-mono text-xs tabular-nums text-slate-500">
                {drivingHabits.length} inputs
              </span>
            </div>

            <div className="divide-y divide-slate-800/70">
              {drivingHabits.map((habit) => (
                <div
                  key={habit.label}
                  className="flex items-baseline justify-between gap-3 py-2.5"
                >
                  <div>
                    <div className="text-xs font-medium text-slate-200">
                      {habit.label}
                    </div>
                    <div className="text-[11px] text-slate-500">{habit.targetNote}</div>
                  </div>
                  <div className="font-mono text-xs font-medium tabular-nums text-slate-100 whitespace-nowrap">
                    {habit.value}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Causal Links */}
          <div className="px-5 py-5">
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <h3 className="font-display text-sm font-semibold tracking-wide text-slate-200">
                Causal Links
              </h3>
              <span className="font-mono text-xs tabular-nums text-slate-500">
                {systemLinks.length} {systemLinks.length === 1 ? 'driver' : 'drivers'}
              </span>
            </div>

            {systemLinks.length === 0 ? (
              <p className="text-xs text-slate-400">
                All inputs for this system are in a neutral baseline range today.
              </p>
            ) : (
              <ul className="divide-y divide-slate-800/70">
                {systemLinks.map((link, index) => (
                  <li
                    key={`${link.cause}-${index}`}
                    className="flex items-baseline justify-between gap-3 py-2.5 text-xs"
                  >
                    <span className="font-mono text-slate-200">{link.cause}</span>
                    <span
                      className={`font-mono tabular-nums whitespace-nowrap ${
                        link.delta < 0 ? 'text-amber-300' : 'text-emerald-400'
                      }`}
                    >
                      {link.effect}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Drawer Footer: Step through systems */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-800 bg-[#07090E] px-5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] md:py-3.5">
          <button
            type="button"
            onClick={() => onSelectSystem(prevSystem)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-800 bg-[#0B0F19] px-3.5 py-2 text-xs font-medium text-slate-300 whitespace-nowrap transition-colors hover:border-slate-700 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer md:min-h-[36px] md:px-3 md:py-1.5"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{BODY_SYSTEM_LABELS[prevSystem]}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectSystem(nextSystem)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-800 bg-[#0B0F19] px-3.5 py-2 text-xs font-medium text-slate-300 whitespace-nowrap transition-colors hover:border-slate-700 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer md:min-h-[36px] md:px-3 md:py-1.5"
          >
            <span>{BODY_SYSTEM_LABELS[nextSystem]}</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </aside>
    </div>
  );
}

interface SevenDayTrendChartProps {
  points: SystemTrendPoint[];
  selectedDayIndex: number;
  hoveredDayIndex: number | null;
  strokeColor: string;
  canHover: boolean;
  onHoverDay: (index: number | null) => void;
  onSelectDay: (index: number) => void;
}

function SevenDayTrendChart({
  points,
  selectedDayIndex,
  hoveredDayIndex,
  strokeColor,
  canHover,
  onHoverDay,
  onSelectDay,
}: SevenDayTrendChartProps) {
  const width = 380;
  const height = 168;
  const padLeft = 30;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 26;

  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;

  const getX = (index: number) =>
    padLeft + (index / Math.max(1, points.length - 1)) * plotWidth;
  const getY = (score: number) => padTop + ((100 - score) / 100) * plotHeight;

  const lineCoords = points
    .map((point, index) => `${getX(index)},${getY(point.score)}`)
    .join(' ');

  const areaPath =
    points.length > 0
      ? `M ${getX(0)},${getY(points[0].score)} ` +
        points
          .slice(1)
          .map((point, idx) => `L ${getX(idx + 1)},${getY(point.score)}`)
          .join(' ') +
        ` L ${getX(points.length - 1)},${padTop + plotHeight} L ${getX(0)},${
          padTop + plotHeight
        } Z`
      : '';

  const activeIndex = hoveredDayIndex ?? selectedDayIndex;
  const activeX = getX(activeIndex);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-auto w-full select-none"
      role="img"
      aria-label="7-day physiological system score trend chart"
      onMouseLeave={canHover ? () => onHoverDay(null) : undefined}
    >
      <defs>
        <linearGradient id="trend-area-gradient" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={strokeColor} stopOpacity="0.22" />
          <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
        </linearGradient>
      </defs>

      {/* Horizontal reference grid lines (100, 75 optimal, 55 moderate, 0) */}
      {[100, 75, 55, 0].map((tick) => {
        const y = getY(tick);
        const isThreshold = tick === 75 || tick === 55;
        return (
          <g key={tick}>
            <line
              x1={padLeft}
              y1={y}
              x2={width - padRight}
              y2={y}
              stroke={isThreshold ? '#334155' : '#1E293B'}
              strokeWidth="1"
              strokeDasharray={isThreshold ? '3 3' : undefined}
            />
            <text
              x={padLeft - 6}
              y={y + 3}
              textAnchor="end"
              fill="#64748B"
              fontSize="9"
              fontFamily="JetBrains Mono, monospace"
            >
              {tick}
            </text>
          </g>
        );
      })}

      {/* Active vertical hairline indicator */}
      <line
        x1={activeX}
        y1={padTop}
        x2={activeX}
        y2={padTop + plotHeight}
        stroke="#475569"
        strokeWidth="1"
        strokeDasharray="2 3"
      />

      {/* Area fill beneath line */}
      {areaPath && <path d={areaPath} fill="url(#trend-area-gradient)" />}

      {/* Main trend line */}
      <polyline
        fill="none"
        stroke={strokeColor}
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        points={lineCoords}
      />

      {/* Interactive day nodes */}
      {points.map((point, index) => {
        const cx = getX(index);
        const cy = getY(point.score);
        const isSelected = index === selectedDayIndex;
        const isHovered = index === hoveredDayIndex;
        const pointTone = getScoreVisualTone(point.score);

        return (
          <g
            key={point.dayShort}
            className="cursor-pointer touch-manipulation"
            onMouseEnter={canHover ? () => onHoverDay(index) : undefined}
            onClick={() => onSelectDay(index)}
          >
            {/* Generous transparent hit area */}
            <rect
              x={cx - 22}
              y={padTop}
              width={44}
              height={plotHeight + padBottom}
              fill="transparent"
            />
            {isSelected && (
              <circle
                cx={cx}
                cy={cy}
                r="7.5"
                fill="none"
                stroke={pointTone.stroke}
                strokeWidth="1.2"
                strokeOpacity="0.65"
              />
            )}
            <circle
              cx={cx}
              cy={cy}
              r={isSelected || isHovered ? '4.5' : '3.2'}
              fill="#07090E"
              stroke={pointTone.stroke}
              strokeWidth="2"
            />
            <text
              x={cx}
              y={height - 6}
              textAnchor="middle"
              fill={isSelected ? '#E2E8F0' : '#64748B'}
              fontSize="10"
              fontWeight={isSelected ? '600' : '400'}
              fontFamily="JetBrains Mono, monospace"
            >
              {point.dayShort}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
