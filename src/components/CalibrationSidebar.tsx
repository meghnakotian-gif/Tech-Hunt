import {
  Apple,
  Bone,
  Brain,
  Dumbbell,
  Heart,
  RotateCcw,
  Wind,
} from 'lucide-react';
import type { ComponentType } from 'react';
import {
  BODY_SYSTEM_LABELS,
  BodySystemId,
  SystemScores,
} from '../engine/systemScoringEngine';
import { AnatomicalSliceSummary } from '../engine/twinScannerEngine';
import { getScoreVisualTone } from './InteractiveBodySvg';

interface CalibrationSidebarProps {
  scores: SystemScores;
  selectedSystem: BodySystemId | 'all';
  sliceDepthPercent: number;
  sliceSummary: AnatomicalSliceSummary;
  canHover: boolean;
  onSelectSystem: (system: BodySystemId | 'all') => void;
  onHoverSystem: (system: BodySystemId | null) => void;
  onChangeSliceDepth: (depth: number) => void;
  onReset: () => void;
}

export const SYSTEM_ICON_ITEMS: {
  id: BodySystemId;
  shortDesc: string;
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}[] = [
  { id: BodySystemId.Neural, shortDesc: 'Brain & focus', icon: Brain },
  { id: BodySystemId.Cardio, shortDesc: 'Heart & flow', icon: Heart },
  { id: BodySystemId.Respiratory, shortDesc: 'Lungs & breath', icon: Wind },
  { id: BodySystemId.Muscular, shortDesc: 'Strength & repair', icon: Dumbbell },
  { id: BodySystemId.Skeletal, shortDesc: 'Spine & posture', icon: Bone },
  { id: BodySystemId.Digestive, shortDesc: 'Gut & fuel', icon: Apple },
];

export function CalibrationSidebar({
  scores,
  selectedSystem,
  sliceDepthPercent,
  sliceSummary,
  canHover,
  onSelectSystem,
  onHoverSystem,
  onChangeSliceDepth,
  onReset,
}: CalibrationSidebarProps) {
  const overallScore = Math.round(
    (scores.neural +
      scores.cardio +
      scores.respiratory +
      scores.muscular +
      scores.skeletal +
      scores.digestive) /
      6
  );
  const overallTone = getScoreVisualTone(overallScore);

  // SVG ring math for Overall Health ring
  const ringRadius = 52;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - overallScore / 100);
  const ringStroke =
    overallScore >= 75
      ? '#22D3EE'
      : overallScore >= 55
        ? '#F59E0B'
        : '#FB3765';

  return (
    <aside
      id="calibration"
      aria-label="Your Body Systems overview and scores"
      className="order-2 flex flex-col rounded-xl border border-cyan-500/25 bg-[#070E20] shadow-[0_0_40px_rgba(8,47,73,0.22)] lg:order-none lg:w-[274px] lg:shrink-0 xl:w-[306px]"
    >
      {/* Panel Header */}
      <div className="flex items-center justify-between gap-2 border-b border-cyan-500/20 px-5 py-4">
        <h2 className="font-display text-base font-semibold tracking-tight text-slate-100">
          Your Body Systems
        </h2>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-cyan-200/80 whitespace-nowrap shrink-0 transition-colors hover:bg-cyan-500/10 hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer md:min-h-[34px]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>

      {/* Overall Health Circular Neon Ring */}
      <div className="flex flex-col items-center border-b border-cyan-500/20 px-5 py-5">
        <div className="relative flex h-[136px] w-[136px] items-center justify-center">
          <svg
            viewBox="0 0 128 128"
            className="h-full w-full -rotate-90 overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <filter id="overall-ring-glow" x="-25%" y="-25%" width="150%" height="150%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Subtle outer orbital calibration track */}
            <circle
              cx="64"
              cy="64"
              r="60"
              fill="none"
              stroke="rgba(56, 189, 248, 0.14)"
              strokeWidth="1"
              strokeDasharray="3 5"
            />

            {/* Main ring background track */}
            <circle
              cx="64"
              cy="64"
              r={ringRadius}
              fill="none"
              stroke="rgba(30, 58, 138, 0.42)"
              strokeWidth="9"
            />

            {/* Neon progress arc */}
            <circle
              cx="64"
              cy="64"
              r={ringRadius}
              fill="none"
              stroke={ringStroke}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringOffset}
              filter="url(#overall-ring-glow)"
              style={{ transition: 'stroke-dashoffset 320ms ease-out, stroke 220ms ease-out' }}
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-mono text-3xl font-bold leading-none tabular-nums text-slate-50">
              {overallScore}
            </span>
            <span className="mt-1 text-[11px] font-medium text-cyan-200/90">
              Overall Health
            </span>
            <span className={`mt-0.5 font-mono text-[10px] font-semibold ${overallTone.textClass}`}>
              {overallTone.label}
            </span>
          </div>
        </div>
      </div>

      {/* Six System Scores with Icons */}
      <div className="flex-1 border-b border-cyan-500/20 px-4 py-4">
        <div className="mb-2.5 flex items-center justify-between px-1">
          <span className="text-xs font-medium text-slate-400">
            System Scores
          </span>
          <button
            type="button"
            onClick={() => onSelectSystem('all')}
            className={`inline-flex min-h-[44px] items-center px-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-sm touch-manipulation cursor-pointer md:min-h-0 md:px-0 ${
              selectedSystem === 'all'
                ? 'text-cyan-300'
                : 'text-slate-400 hover:text-cyan-200'
            }`}
          >
            All Systems
          </button>
        </div>

        <div
          className="flex flex-col gap-1.5"
          role="radiogroup"
          aria-label="Physiological system scores"
        >
          {SYSTEM_ICON_ITEMS.map(({ id, icon: Icon }) => {
            const score = scores[id];
            const tone = getScoreVisualTone(score);
            const isSelected = selectedSystem === id;

            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => onSelectSystem(isSelected ? 'all' : id)}
                onMouseEnter={canHover ? () => onHoverSystem(id) : undefined}
                onMouseLeave={canHover ? () => onHoverSystem(null) : undefined}
                className={`flex min-h-[48px] w-full items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer ${
                  isSelected
                    ? 'border-cyan-400/70 bg-cyan-500/14 shadow-[0_0_16px_rgba(34,211,238,0.16)]'
                    : 'border-slate-800/80 bg-[#0A1328]/70 hover:border-cyan-500/35 hover:bg-[#0D1A36]'
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border ${
                    isSelected
                      ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                      : 'border-cyan-500/20 bg-[#060D1E] text-cyan-300'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden={true} />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-slate-100">
                      {BODY_SYSTEM_LABELS[id]}
                    </span>
                    <span
                      className={`font-mono text-sm font-semibold tabular-nums ${tone.textClass}`}
                    >
                      {score}
                    </span>
                  </div>

                  {/* Slim score bar */}
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
                    <div
                      className="h-full rounded-full transition-[width] duration-300 ease-out"
                      style={{
                        width: `${Math.max(4, Math.min(100, score))}%`,
                        backgroundColor: tone.stroke,
                      }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact Scan Beam Elevation Control */}
      <div className="px-5 py-4">
        <div className="mb-1.5 flex items-baseline justify-between gap-2">
          <label
            htmlFor="slice-depth-slider"
            className="text-xs font-medium text-slate-400"
          >
            Scan Elevation
          </label>
          <div className="font-mono text-xs tabular-nums">
            <span className="font-semibold text-cyan-200">
              {sliceSummary.elevationMm} mm
            </span>
            <span className="ml-1.5 text-slate-500">{sliceSummary.regionName}</span>
          </div>
        </div>

        <input
          id="slice-depth-slider"
          type="range"
          min={0}
          max={100}
          step={1}
          value={sliceDepthPercent}
          onChange={(e) => onChangeSliceDepth(Number(e.target.value))}
          className="h-2 w-full cursor-pointer appearance-none rounded-sm bg-slate-900 accent-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        />
      </div>
    </aside>
  );
}
