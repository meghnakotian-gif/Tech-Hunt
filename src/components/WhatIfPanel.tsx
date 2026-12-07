import { ArrowRight, Check, RotateCcw } from 'lucide-react';
import { buildWhatIfPlainSummary } from '../ai/localPlainExplainer';
import { DailyBiometricLog } from '../data/demoProfile';
import {
  BODY_SYSTEM_LABELS,
  BodySystemId,
  SystemScores,
  WhatIfOverrides,
} from '../engine/systemScoringEngine';
import { getScoreVisualTone } from './InteractiveBodySvg';

interface WhatIfPanelProps {
  baselineDay: DailyBiometricLog;
  liveDay: DailyBiometricLog;
  overrides: WhatIfOverrides;
  isActive: boolean;
  baselineScores: SystemScores;
  simulatedScores: SystemScores;
  deltas: SystemScores;
  selectedSystem: BodySystemId | 'all';
  onChangeOverrides: (next: WhatIfOverrides) => void;
  onReset: () => void;
  onApplyToDay: () => void;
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

export function WhatIfPanel({
  baselineDay,
  liveDay,
  overrides,
  isActive,
  baselineScores,
  simulatedScores,
  deltas,
  selectedSystem,
  onChangeOverrides,
  onReset,
  onApplyToDay,
  onSelectSystem,
}: WhatIfPanelProps) {
  const plainSummary = buildWhatIfPlainSummary(
    baselineDay,
    liveDay,
    baselineScores,
    simulatedScores,
    deltas
  );

  const updateSlider = <K extends keyof WhatIfOverrides>(
    key: K,
    value: WhatIfOverrides[K]
  ) => {
    onChangeOverrides({
      ...overrides,
      [key]: value,
    });
  };

  return (
    <section
      id="what-if"
      aria-labelledby="what-if-heading"
      className="rounded-lg border border-slate-800 bg-[#0B0F19]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 px-5 py-4">
        <div className="min-w-0">
          <h2
            id="what-if-heading"
            className="font-display text-lg font-semibold tracking-tight text-slate-100"
          >
            What if? Simulator
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
            <span>
              Day {baselineDay.dayNumber} · {baselineDay.dayLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span>{baselineDay.profileTag}</span>
            <span aria-hidden="true">·</span>
            <span className={isActive ? 'text-cyan-300' : 'text-slate-400'}>
              {isActive
                ? 'Live preview updating body colors & causal paths'
                : 'Drag any slider to simulate changes live'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onReset}
            disabled={!isActive}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-md border px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation md:min-h-[36px] md:px-3 md:py-1.5 ${
              isActive
                ? 'border-slate-700 bg-[#07090E] text-slate-200 hover:border-slate-600 hover:bg-slate-800/70 cursor-pointer'
                : 'border-slate-800 bg-[#07090E] text-slate-500 cursor-default'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={onApplyToDay}
            disabled={!isActive}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation md:min-h-[36px] md:px-3.5 md:py-1.5 ${
              isActive
                ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300 cursor-pointer'
                : 'border border-slate-800 bg-[#07090E] text-slate-500 cursor-default'
            }`}
          >
            <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Apply to Day</span>
          </button>
        </div>
      </div>

      {/* 5 Interactive Sliders */}
      <div className="grid grid-cols-1 divide-y divide-slate-800 border-b border-slate-800 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-5 lg:divide-x">
        <SliderControl
          id="whatif-sleep"
          label="Sleep"
          value={overrides.sleepHours}
          baseline={baselineDay.sleepHours}
          min={3}
          max={10}
          step={0.1}
          unit="hrs"
          formatValue={(v) => v.toFixed(1)}
          onChange={(v) => updateSlider('sleepHours', v)}
        />
        <SliderControl
          id="whatif-steps"
          label="Steps"
          value={overrides.steps}
          baseline={baselineDay.steps}
          min={0}
          max={20000}
          step={250}
          unit="steps"
          formatValue={(v) => v.toLocaleString()}
          onChange={(v) => updateSlider('steps', v)}
        />
        <SliderControl
          id="whatif-workout"
          label="Workout"
          value={overrides.workoutMinutes}
          baseline={baselineDay.workoutMinutes}
          min={0}
          max={120}
          step={5}
          unit="min"
          formatValue={(v) => String(v)}
          onChange={(v) => updateSlider('workoutMinutes', v)}
        />
        <SliderControl
          id="whatif-screen"
          label="Screen Hours"
          value={overrides.screenHours}
          baseline={baselineDay.screenHours}
          min={0}
          max={16}
          step={0.2}
          unit="hrs"
          formatValue={(v) => v.toFixed(1)}
          onChange={(v) => updateSlider('screenHours', v)}
        />
        <SliderControl
          id="whatif-stress"
          label="Stress"
          value={overrides.stressLevel}
          baseline={baselineDay.stressLevel}
          min={1}
          max={10}
          step={1}
          unit="/ 10"
          formatValue={(v) => String(v)}
          onChange={(v) => updateSlider('stressLevel', v)}
        />
      </div>

      {/* Plain-Language Friendly What-If Summary */}
      <div className="border-b border-slate-800 bg-[#070A12] px-5 py-3.5">
        <p className="max-w-3xl text-xs leading-relaxed text-slate-200 sm:text-sm">
          {plainSummary}
        </p>
      </div>

      {/* Before / After Score Deltas Per System */}
      <div className="grid grid-cols-2 divide-y divide-slate-800 sm:grid-cols-3 lg:grid-cols-6 lg:divide-x lg:divide-y-0">
        {SYSTEM_ORDER.map((systemId) => {
          const before = baselineScores[systemId];
          const after = simulatedScores[systemId];
          const delta = deltas[systemId];
          const afterTone = getScoreVisualTone(after);
          const isSelected = selectedSystem === systemId;

          const deltaClass =
            delta > 0
              ? 'text-emerald-400'
              : delta < 0
                ? 'text-rose-400'
                : 'text-slate-500';

          return (
            <button
              key={systemId}
              type="button"
              onClick={() =>
                onSelectSystem(selectedSystem === systemId ? 'all' : systemId)
              }
              className={`flex min-h-[88px] flex-col items-start px-5 py-4 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-400 touch-manipulation cursor-pointer ${
                isSelected
                  ? 'bg-cyan-500/12'
                  : 'bg-transparent hover:bg-slate-800/40'
              }`}
            >
              <div className="flex w-full items-baseline justify-between gap-2">
                <span className="text-xs font-medium tracking-wide text-slate-400">
                  {BODY_SYSTEM_LABELS[systemId]}
                </span>
                <span className={`font-mono text-xs font-semibold tabular-nums ${deltaClass}`}>
                  {delta > 0 ? `+${delta}` : delta === 0 ? '0' : `${delta}`}
                </span>
              </div>

              <div className="mt-2 flex items-center gap-1.5 font-mono tabular-nums">
                <span className="text-sm text-slate-500">{before}</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-600 shrink-0" aria-hidden="true" />
                <span className={`text-xl font-semibold ${afterTone.textClass}`}>
                  {after}
                </span>
              </div>

              <span className="mt-1 font-mono text-[11px] text-slate-500">
                {afterTone.label}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

interface SliderControlProps {
  id: string;
  label: string;
  value: number;
  baseline: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  formatValue: (val: number) => string;
  onChange: (val: number) => void;
}

function SliderControl({
  id,
  label,
  value,
  baseline,
  min,
  max,
  step,
  unit,
  formatValue,
  onChange,
}: SliderControlProps) {
  const isModified = Math.abs(value - baseline) > 0.01;

  return (
    <div className="flex flex-col gap-2.5 px-5 py-4">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-xs font-medium text-slate-300 whitespace-nowrap">
          {label}
        </label>
        <div className="font-mono tabular-nums whitespace-nowrap">
          <span
            className={`text-sm font-semibold ${
              isModified ? 'text-cyan-300' : 'text-slate-100'
            }`}
          >
            {formatValue(value)}
          </span>
          <span className="ml-1 text-[11px] text-slate-500">{unit}</span>
        </div>
      </div>

      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-2 w-full cursor-pointer appearance-none rounded-sm bg-slate-800 accent-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
      />

      <div className="flex items-center justify-between font-mono text-[10px] tabular-nums text-slate-500">
        <span>Base: {formatValue(baseline)}</span>
        <span className={isModified ? 'text-cyan-300' : 'text-slate-600'}>
          {isModified ? 'Modified' : 'Unchanged'}
        </span>
      </div>
    </div>
  );
}
