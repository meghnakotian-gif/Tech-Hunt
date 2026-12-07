import { useState } from 'react';
import { ArrowRight, TrendingDown, TrendingUp } from 'lucide-react';
import {
  BodySystemId,
  WeeklyEvolutionSummary,
  WeeklyShiftInsight,
} from '../engine/systemScoringEngine';
import { getScoreVisualTone } from './InteractiveBodySvg';

interface WeeklyEvolutionPanelProps {
  evolution: WeeklyEvolutionSummary;
  selectedDayIndex: number;
  selectedSystem: BodySystemId | 'all';
  canHover: boolean;
  onSelectDay: (index: number) => void;
  onInspectDayOnScanner?: (index: number) => void;
  onSelectSystem: (system: BodySystemId | 'all') => void;
}

const SYSTEM_LINE_COLORS: Record<BodySystemId, string> = {
  [BodySystemId.Neural]: '#22D3EE',
  [BodySystemId.Cardio]: '#FB7185',
  [BodySystemId.Respiratory]: '#38BDF8',
  [BodySystemId.Muscular]: '#10B981',
  [BodySystemId.Skeletal]: '#A78BFA',
  [BodySystemId.Digestive]: '#F59E0B',
};

export function WeeklyEvolutionPanel({
  evolution,
  selectedDayIndex,
  selectedSystem,
  canHover,
  onSelectDay,
  onInspectDayOnScanner,
  onSelectSystem,
}: WeeklyEvolutionPanelProps) {
  const [chartFilter, setChartFilter] = useState<BodySystemId | 'all'>('all');
  const [hoveredDayIndex, setHoveredDayIndex] = useState<number | null>(null);
  const effectiveHoveredDayIndex = canHover ? hoveredDayIndex : null;

  const activeFocusSystem =
    chartFilter !== 'all'
      ? chartFilter
      : selectedSystem !== 'all'
        ? selectedSystem
        : null;

  const inspectedDayIndex = effectiveHoveredDayIndex ?? selectedDayIndex;
  const inspectedDay =
    evolution.days[inspectedDayIndex] ?? evolution.days[0];

  return (
    <section
      id="weekly-evolution"
      aria-labelledby="weekly-evolution-heading"
      className="rounded-lg border border-slate-800 bg-[#0B0F19]"
    >
      {/* Header & Chart System Filter */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 px-5 py-4">
        <div className="min-w-0">
          <h2
            id="weekly-evolution-heading"
            className="font-display text-lg font-semibold tracking-tight text-slate-100"
          >
            Weekly Evolution
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
            <span>7-Day System Trajectories</span>
            <span aria-hidden="true">·</span>
            <span>All 6 Physiological Systems</span>
            <span aria-hidden="true">·</span>
            <span>Click any day or row to inspect</span>
          </div>
        </div>

        {/* Segmented Filter Tabs */}
        <div
          role="tablist"
          aria-label="Highlight system on weekly chart"
          className="flex flex-wrap items-center gap-1 rounded-md bg-[#07090E] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={chartFilter === 'all'}
            onClick={() => setChartFilter('all')}
            className={`min-h-[44px] rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer md:min-h-[32px] md:px-2.5 md:py-1 ${
              chartFilter === 'all'
                ? 'bg-slate-800 text-cyan-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            All
          </button>
          {evolution.series.map((item) => {
            const active = chartFilter === item.system;
            return (
              <button
                key={item.system}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() =>
                  setChartFilter((prev) =>
                    prev === item.system ? 'all' : item.system
                  )
                }
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer md:min-h-[32px] md:px-2.5 md:py-1 ${
                  active
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-xs shrink-0"
                  style={{ backgroundColor: SYSTEM_LINE_COLORS[item.system] }}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Biggest Improvement & Biggest Decline Insights */}
      <div className="grid grid-cols-1 divide-y divide-slate-800 border-b border-slate-800 md:grid-cols-2 md:divide-x md:divide-y-0">
        <ShiftInsightBlock
          insight={evolution.biggestImprovement}
          onInspect={() =>
            (onInspectDayOnScanner ?? onSelectDay)(
              evolution.biggestImprovement.toDayIndex
            )
          }
        />
        <ShiftInsightBlock
          insight={evolution.biggestDecline}
          onInspect={() =>
            (onInspectDayOnScanner ?? onSelectDay)(
              evolution.biggestDecline.toDayIndex
            )
          }
        />
      </div>

      {/* Multi-System 7-Day SVG Line Chart */}
      <div className="border-b border-slate-800 px-5 py-5">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <div className="text-xs font-medium text-slate-300">
            {inspectedDay.dayLabel} ({inspectedDay.profileTag})
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums">
            {evolution.series.map((item) => (
              <span
                key={item.system}
                className={`inline-flex items-center gap-1.5 ${
                  activeFocusSystem && activeFocusSystem !== item.system
                    ? 'opacity-40'
                    : 'opacity-100'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-xs"
                  style={{ backgroundColor: SYSTEM_LINE_COLORS[item.system] }}
                  aria-hidden="true"
                />
                <span className="text-slate-400">{item.label}</span>
                <span className="font-semibold text-slate-100">
                  {item.scores[inspectedDayIndex]}
                </span>
              </span>
            ))}
          </div>
        </div>

        <WeeklyTrajectorySvg
          evolution={evolution}
          selectedDayIndex={selectedDayIndex}
          hoveredDayIndex={effectiveHoveredDayIndex}
          focusSystem={activeFocusSystem}
          canHover={canHover}
          onHoverDay={setHoveredDayIndex}
          onSelectDay={onSelectDay}
        />
      </div>

      {/* Tabular 7-Day System Score Matrix */}
      <div className="overflow-x-auto px-5 py-4">
        <table className="w-full border-collapse text-left font-mono text-xs tabular-nums">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th className="py-2.5 pr-4 font-sans text-xs font-medium">System</th>
              {evolution.days.map((day) => {
                const isSelectedDay = day.dayIndex === selectedDayIndex;
                return (
                  <th key={day.dayShort} className="px-1.5 py-2 text-center font-medium md:px-2 md:py-2.5">
                    <button
                      type="button"
                      onClick={() => onSelectDay(day.dayIndex)}
                      className={`min-h-[44px] min-w-[44px] rounded px-2 py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer md:min-h-0 md:min-w-0 ${
                        isSelectedDay
                          ? 'bg-cyan-500/15 text-cyan-300'
                          : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                      }`}
                    >
                      {day.dayShort}
                    </button>
                  </th>
                );
              })}
              <th className="px-2 py-2.5 text-right font-medium text-slate-400">Avg</th>
              <th className="py-2.5 pl-3 text-right font-medium text-slate-400">
                Mon → Sun
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {evolution.series.map((item) => {
              const isSelectedRow = selectedSystem === item.system;
              return (
                <tr
                  key={item.system}
                  onClick={() =>
                    onSelectSystem(isSelectedRow ? 'all' : item.system)
                  }
                  className={`transition-colors cursor-pointer ${
                    isSelectedRow
                      ? 'bg-cyan-500/10'
                      : 'hover:bg-slate-800/35'
                  }`}
                >
                  <td className="py-2.5 pr-4 font-sans text-xs font-medium text-slate-200 whitespace-nowrap">
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: SYSTEM_LINE_COLORS[item.system] }}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </span>
                  </td>

                  {item.scores.map((score, idx) => {
                    const tone = getScoreVisualTone(score);
                    const isSelectedCol = idx === selectedDayIndex;
                    return (
                      <td
                        key={`${item.system}-${idx}`}
                        className={`px-2 py-2.5 text-center ${
                          isSelectedCol ? 'bg-slate-800/45 font-semibold' : ''
                        } ${tone.textClass}`}
                      >
                        {score}
                      </td>
                    );
                  })}

                  <td className="px-2 py-2.5 text-right text-slate-200">
                    {item.average}
                  </td>

                  <td
                    className={`py-2.5 pl-3 text-right font-semibold ${
                      item.netChange > 0
                        ? 'text-emerald-400'
                        : item.netChange < 0
                          ? 'text-rose-400'
                          : 'text-slate-500'
                    }`}
                  >
                    {item.netChange > 0
                      ? `+${item.netChange}`
                      : item.netChange === 0
                        ? '0'
                        : `${item.netChange}`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

interface ShiftInsightBlockProps {
  insight: WeeklyShiftInsight;
  onInspect: () => void;
}

function ShiftInsightBlock({ insight, onInspect }: ShiftInsightBlockProps) {
  const isGain = insight.type === 'improvement';
  const toneClass = isGain ? 'text-emerald-400' : 'text-rose-400';

  return (
    <div className="flex flex-col justify-between gap-3 px-5 py-4">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className={`inline-flex items-center gap-1.5 text-xs font-semibold ${toneClass}`}>
            {isGain ? (
              <TrendingUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <TrendingDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{isGain ? 'Biggest Improvement' : 'Biggest Decline'}</span>
          </div>

          <div className="flex items-center gap-1.5 font-mono text-xs tabular-nums">
            <span className="text-slate-400">
              {insight.fromDayLabel} {insight.fromScore}
            </span>
            <ArrowRight className="h-3 w-3 text-slate-600" aria-hidden="true" />
            <span className="text-slate-200">
              {insight.toDayLabel} {insight.toScore}
            </span>
            <span className={`ml-1 font-semibold ${toneClass}`}>
              {insight.delta >= 0 ? `+${insight.delta}` : insight.delta}
            </span>
          </div>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-slate-300 sm:text-sm">
          {insight.summary}
        </p>
      </div>

      <div>
        <button
          type="button"
          onClick={onInspect}
          className="inline-flex min-h-[44px] items-center text-xs font-medium text-cyan-300 transition-colors hover:text-cyan-200 hover:underline hover:underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-sm touch-manipulation cursor-pointer md:min-h-0"
        >
          Inspect {insight.toDayLabel} on scanner
        </button>
      </div>
    </div>
  );
}

interface WeeklyTrajectorySvgProps {
  evolution: WeeklyEvolutionSummary;
  selectedDayIndex: number;
  hoveredDayIndex: number | null;
  focusSystem: BodySystemId | null;
  canHover: boolean;
  onHoverDay: (index: number | null) => void;
  onSelectDay: (index: number) => void;
}

function WeeklyTrajectorySvg({
  evolution,
  selectedDayIndex,
  hoveredDayIndex,
  focusSystem,
  canHover,
  onHoverDay,
  onSelectDay,
}: WeeklyTrajectorySvgProps) {
  const width = 920;
  const height = 230;
  const padLeft = 36;
  const padRight = 24;
  const padTop = 16;
  const padBottom = 30;

  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;
  const dayCount = Math.max(1, evolution.days.length);

  const getX = (dayIndex: number) =>
    padLeft + (dayIndex / Math.max(1, dayCount - 1)) * plotWidth;
  const getY = (score: number) => padTop + ((100 - score) / 100) * plotHeight;

  const activeDayIndex = hoveredDayIndex ?? selectedDayIndex;
  const activeX = getX(activeDayIndex);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-auto w-full select-none"
      role="img"
      aria-label="7-day multi-system score evolution line chart"
      onMouseLeave={canHover ? () => onHoverDay(null) : undefined}
    >
      {/* Y-axis threshold lines (100, 75 Optimal, 55 Moderate, 0) */}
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
              strokeDasharray={isThreshold ? '4 4' : undefined}
            />
            <text
              x={padLeft - 8}
              y={y + 3}
              textAnchor="end"
              fill="#64748B"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              {tick}
            </text>
          </g>
        );
      })}

      {/* Active vertical day guide */}
      <line
        x1={activeX}
        y1={padTop}
        x2={activeX}
        y2={padTop + plotHeight}
        stroke="#475569"
        strokeWidth="1"
        strokeDasharray="3 3"
      />

      {/* Six physiological system polylines */}
      {evolution.series.map((item) => {
        const color = SYSTEM_LINE_COLORS[item.system];
        const isFocused = !focusSystem || focusSystem === item.system;
        const points = item.scores
          .map((score, idx) => `${getX(idx)},${getY(score)}`)
          .join(' ');

        return (
          <g
            key={item.system}
            style={{
              opacity: isFocused ? 1 : 0.18,
              transition: 'opacity 160ms ease-out',
            }}
          >
            <polyline
              fill="none"
              stroke={color}
              strokeWidth={focusSystem === item.system ? '2.8' : '1.8'}
              strokeLinejoin="round"
              strokeLinecap="round"
              points={points}
            />
            {item.scores.map((score, idx) => {
              const cx = getX(idx);
              const cy = getY(score);
              const isActiveNode = idx === activeDayIndex;
              return (
                <circle
                  key={`${item.system}-pt-${idx}`}
                  cx={cx}
                  cy={cy}
                  r={isActiveNode ? '4' : '2.6'}
                  fill="#07090E"
                  stroke={color}
                  strokeWidth={isActiveNode ? '2.2' : '1.6'}
                />
              );
            })}
          </g>
        );
      })}

      {/* Interactive clickable day columns + X-axis labels */}
      {evolution.days.map((day) => {
        const cx = getX(day.dayIndex);
        const colWidth = plotWidth / dayCount;
        const isSelected = day.dayIndex === selectedDayIndex;

        return (
          <g
            key={day.dayShort}
            className="cursor-pointer touch-manipulation"
            onMouseEnter={canHover ? () => onHoverDay(day.dayIndex) : undefined}
            onClick={() => onSelectDay(day.dayIndex)}
          >
            <rect
              x={cx - colWidth / 2}
              y={padTop}
              width={colWidth}
              height={plotHeight + padBottom}
              fill="transparent"
            />
            <text
              x={cx}
              y={height - 8}
              textAnchor="middle"
              fill={isSelected ? '#22D3EE' : '#94A3B8'}
              fontSize="11"
              fontWeight={isSelected ? '600' : '400'}
              fontFamily="JetBrains Mono, monospace"
            >
              {day.dayShort}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
