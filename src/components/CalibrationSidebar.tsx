import { RotateCcw } from 'lucide-react';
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

const SYSTEM_LIST: { id: BodySystemId; subtitle: string }[] = [
  { id: BodySystemId.Neural, subtitle: 'Brain, spine & autonomic recovery' },
  { id: BodySystemId.Cardio, subtitle: 'Heart, vascular tone & aerobic load' },
  { id: BodySystemId.Respiratory, subtitle: 'Lungs, bronchi & ventilatory depth' },
  { id: BodySystemId.Muscular, subtitle: 'Major muscle groups & repair load' },
  { id: BodySystemId.Skeletal, subtitle: 'Spine, pelvis & joint alignment' },
  { id: BodySystemId.Digestive, subtitle: 'Stomach, liver & gut motility' },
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
  return (
    <aside
      id="calibration"
      aria-label="System layer and scanner controls"
      className="order-2 flex flex-col rounded-lg border border-slate-800 bg-[#0B0F19] lg:order-none lg:w-[272px] lg:shrink-0 xl:w-[330px]"
    >
      <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
        <h2 className="font-display text-base font-semibold tracking-wide text-slate-100">
          Body System Layers
        </h2>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium text-slate-300 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-800/80 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer md:min-h-[36px] md:px-2.5 md:py-1.5"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>

      {/* Six Clickable Physiological System Layers */}
      <div className="border-b border-slate-800 px-5 py-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-medium tracking-wide text-slate-400">
            Select Layer
          </span>
          <button
            type="button"
            onClick={() => onSelectSystem('all')}
            className={`inline-flex min-h-[44px] items-center px-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-sm touch-manipulation cursor-pointer md:min-h-0 md:px-0 ${
              selectedSystem === 'all'
                ? 'text-cyan-300'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            All Systems
          </button>
        </div>

        <div
          className="flex flex-col gap-1.5"
          role="radiogroup"
          aria-label="Physiological system layer"
        >
          {SYSTEM_LIST.map(({ id, subtitle }) => {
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
                className={`flex min-h-[52px] w-full flex-col items-start justify-center rounded-md px-3.5 py-2.5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer ${
                  isSelected
                    ? 'bg-cyan-500/12 text-slate-100 ring-1 ring-inset ring-cyan-400/50'
                    : 'bg-transparent text-slate-300 hover:bg-slate-800/60 hover:text-slate-100'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-sm font-medium whitespace-nowrap">
                    {BODY_SYSTEM_LABELS[id]}
                  </span>
                  <div className="flex items-baseline gap-2 font-mono tabular-nums">
                    <span className={`text-[11px] ${tone.textClass}`}>
                      {tone.label}
                    </span>
                    <span className="text-sm font-semibold text-slate-100">
                      {score}
                    </span>
                  </div>
                </div>
                <span className="mt-0.5 text-xs text-slate-400">{subtitle}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Slice Elevation Control */}
      <div className="px-5 py-5">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <label
            htmlFor="slice-depth-slider"
            className="text-xs font-medium tracking-wide text-slate-400"
          >
            Scan Beam Elevation
          </label>
          <div className="font-mono tabular-nums">
            <span className="text-lg font-semibold text-slate-100">
              {sliceSummary.elevationMm}
            </span>
            <span className="ml-1 text-xs text-slate-400">mm</span>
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
          className="h-2 w-full cursor-pointer appearance-none rounded-sm bg-slate-800 accent-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        />

        <div className="mt-1.5 flex justify-between font-mono text-[11px] tabular-nums text-slate-500">
          <span>1750 mm</span>
          <span>875 mm</span>
          <span>0 mm</span>
        </div>

        <div className="mt-4 border-t border-slate-800/80 pt-4">
          <div className="text-xs text-slate-400">Active Region</div>
          <div className="mt-0.5 text-sm font-semibold text-slate-100">
            {sliceSummary.regionName}
          </div>
          <div className="mt-0.5 text-xs text-slate-400">
            {sliceSummary.anatomicalLandmark}
          </div>
        </div>
      </div>
    </aside>
  );
}
