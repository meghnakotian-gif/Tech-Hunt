import { DailyBiometricLog } from '../data/demoProfile';
import {
  BODY_SYSTEM_LABELS,
  BodySystemId,
  DailyTwinEvaluation,
} from '../engine/systemScoringEngine';
import { getScoreVisualTone } from './InteractiveBodySvg';

interface SystemScoresPanelProps {
  selectedDay: DailyBiometricLog;
  evaluation: DailyTwinEvaluation;
  selectedSystem: BodySystemId | 'all';
  onSelectSystem: (system: BodySystemId | 'all') => void;
}

const SYSTEM_ORDER: BodySystemId[] = [
  BodySystemId.Neural,
  BodySystemId.Cardio,
  BodySystemId.Respiratory,
  BodySystemId.Muscular,
  BodySystemId.Skeletal,
  BodySystemId.Digestive,
];

export function SystemScoresPanel({
  selectedDay,
  evaluation,
  selectedSystem,
  onSelectSystem,
}: SystemScoresPanelProps) {
  const visibleLinks =
    selectedSystem === 'all'
      ? evaluation.causalLinks
      : evaluation.causalLinks.filter((link) => link.system === selectedSystem);

  return (
    <section
      id="system-scores"
      aria-labelledby="system-scores-heading"
      className="rounded-lg border border-slate-800 bg-[#0B0F19]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
        <div>
          <h2
            id="system-scores-heading"
            className="font-display text-lg font-semibold tracking-tight text-slate-100"
          >
            System Scores & Causal Links
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
            <span>Day {selectedDay.dayNumber} · {selectedDay.dayLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{selectedDay.profileTag}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-slate-300">
              {evaluation.causalLinks.length} active factors
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSelectSystem('all')}
          disabled={selectedSystem === 'all'}
          className={`min-h-[44px] rounded-md border px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation md:min-h-[36px] md:px-3 md:py-1.5 ${
            selectedSystem === 'all'
              ? 'border-slate-800 bg-[#07090E] text-slate-500 cursor-default'
              : 'border-slate-700 bg-[#07090E] text-cyan-300 hover:border-cyan-400/50 hover:bg-slate-800/70 cursor-pointer'
          }`}
        >
          Show All Systems
        </button>
      </div>

      {/* 6 Plain-Number System Scores */}
      <div
        role="tablist"
        aria-label="Filter causal links by physiological system"
        className="grid grid-cols-2 divide-y divide-slate-800 border-b border-slate-800 sm:grid-cols-3 lg:grid-cols-6 lg:divide-x lg:divide-y-0"
      >
        {SYSTEM_ORDER.map((systemId) => {
          const score = evaluation.scores[systemId];
          const tone = getScoreVisualTone(score);
          const isSelected = selectedSystem === systemId;
          const systemLinkCount = evaluation.causalLinks.filter(
            (link) => link.system === systemId
          ).length;

          return (
            <button
              key={systemId}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() =>
                onSelectSystem(selectedSystem === systemId ? 'all' : systemId)
              }
              className={`flex flex-col items-start px-5 py-4 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-400 cursor-pointer ${
                isSelected
                  ? 'bg-cyan-500/12 text-slate-100'
                  : 'bg-transparent text-slate-300 hover:bg-slate-800/40'
              }`}
            >
              <span
                className={`text-xs font-medium tracking-wide ${
                  isSelected ? 'text-cyan-300' : 'text-slate-400'
                }`}
              >
                {BODY_SYSTEM_LABELS[systemId]}
              </span>

              <div className="mt-2 flex items-baseline font-mono tabular-nums">
                <span className={`text-3xl font-semibold ${tone.textClass}`}>
                  {score}
                </span>
                <span className="ml-1 text-xs text-slate-500">/ 100</span>
              </div>

              <span className="mt-1.5 font-mono text-[11px] tabular-nums text-slate-400">
                {tone.label} · {systemLinkCount}{' '}
                {systemLinkCount === 1 ? 'factor' : 'factors'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Transparent Causal Links Table */}
      <div className="px-5 py-4">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-sm font-semibold tracking-wide text-slate-200">
            Causal Breakdown
            {selectedSystem !== 'all' ? ` — ${BODY_SYSTEM_LABELS[selectedSystem]}` : ''}
          </h3>
          <span className="font-mono text-xs tabular-nums text-slate-500">
            {visibleLinks.length} {visibleLinks.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>

        {visibleLinks.length === 0 ? (
          <p className="py-4 text-sm text-slate-400">
            No causal adjustments triggered for this system under current inputs.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-xs font-medium text-slate-400">
                  <th className="py-2 pr-4 font-medium">System</th>
                  <th className="py-2 pr-4 font-medium">Cause</th>
                  <th className="py-2 font-medium">Effect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {visibleLinks.map((link, idx) => (
                  <tr key={`${link.system}-${link.cause}-${idx}`} className="text-xs sm:text-sm">
                    <td className="py-2.5 pr-4 font-mono text-xs text-slate-300 whitespace-nowrap">
                      {link.system}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-slate-200 whitespace-nowrap">
                      {link.cause}
                    </td>
                    <td
                      className={`py-2.5 font-mono text-xs tabular-nums whitespace-nowrap ${
                        link.delta < 0 ? 'text-amber-300' : 'text-cyan-300'
                      }`}
                    >
                      {link.effect}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
