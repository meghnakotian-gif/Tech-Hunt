import { useState, type MouseEvent } from 'react';
import { DailyBiometricLog } from '../data/demoProfile';
import { ScanPlaneId } from '../data/scannerConfig';
import {
  BODY_SYSTEM_LABELS,
  BodySystemId,
  CausalLink,
  SystemScores,
} from '../engine/systemScoringEngine';
import {
  AnatomicalSliceSummary,
  CrosshairReading,
  projectCrosshairCoordinates,
} from '../engine/twinScannerEngine';
import {
  getScoreVisualTone,
  InteractiveBodySvg,
} from './InteractiveBodySvg';

interface ScannerViewportProps {
  days: DailyBiometricLog[];
  selectedDayIndex: number;
  selectedDay: DailyBiometricLog;
  scores: SystemScores;
  causalLinks: CausalLink[];
  selectedSystem: BodySystemId | 'all';
  hoveredSystem: BodySystemId | null;
  sliceDepthPercent: number;
  sliceSummary: AnatomicalSliceSummary;
  isScanning: boolean;
  onSelectDay: (index: number) => void;
  onSelectSystem: (system: BodySystemId | 'all') => void;
  onHoverSystem: (system: BodySystemId | null) => void;
  onSelectSliceDepth: (depth: number) => void;
}

export function ScannerViewport({
  days,
  selectedDayIndex,
  selectedDay,
  scores,
  causalLinks,
  selectedSystem,
  hoveredSystem,
  sliceDepthPercent,
  sliceSummary,
  isScanning,
  onSelectDay,
  onSelectSystem,
  onHoverSystem,
  onSelectSliceDepth,
}: ScannerViewportProps) {
  const [pointerReading, setPointerReading] = useState<CrosshairReading | null>(null);

  const inspectedSystem: BodySystemId | null =
    hoveredSystem ?? (selectedSystem !== 'all' ? selectedSystem : null);

  const inspectedScore = inspectedSystem ? scores[inspectedSystem] : null;
  const inspectedTone =
    inspectedScore !== null ? getScoreVisualTone(inspectedScore) : null;
  const topCausalLink = inspectedSystem
    ? causalLinks.find((link) => link.system === inspectedSystem) ?? null
    : causalLinks[0] ?? null;

  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const normX = (event.clientX - rect.left) / rect.width;
    const normY = (event.clientY - rect.top) / rect.height;
    setPointerReading(projectCrosshairCoordinates(normX, normY, ScanPlaneId.Coronal));
  };

  const handleStageClick = (event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const normY = (event.clientY - rect.top) / rect.height;
    onSelectSliceDepth(Math.round(normY * 100));
  };

  const formatSignedMm = (value: number) => `${value >= 0 ? '+' : ''}${value} mm`;

  // Key forces clean SVG redraw whenever day switches
  const redrawKey = `${selectedDay.id}-${selectedDayIndex}`;

  return (
    <section
      id="scanner"
      aria-label="Interactive human digital twin scanner"
      className="flex flex-1 flex-col rounded-lg border border-slate-800 bg-[#0A0E17]"
    >
      {/* Top Viewport Header & Quick Day Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 px-5 py-4">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-semibold tracking-tight text-slate-100 sm:text-2xl">
            Digital Twin Body Scanner
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
            <span>
              Day {selectedDay.dayNumber} · {selectedDay.dayLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-200">{selectedDay.profileTag}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-cyan-300">
              {isScanning ? 'Sweep Active' : 'Interactive Mode'}
            </span>
          </div>
        </div>

        {/* Quick 7-Day Switcher right above the body so redraw is visible instantly */}
        <div
          role="tablist"
          aria-label="Quick day selector"
          className="flex items-center gap-1 rounded-md bg-[#07090E] p-1"
        >
          {days.map((day, index) => {
            const active = index === selectedDayIndex;
            return (
              <button
                key={day.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectDay(index)}
                className={`min-h-[32px] rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
                  active
                    ? 'bg-slate-800 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {day.dayShort}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Human Body Medical Scanner Stage */}
      <div
        role="region"
        aria-label="Interactive human body scanner. Click any of the six anatomical systems to inspect it."
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setPointerReading(null)}
        onClick={handleStageClick}
        className="scanner-grid relative flex min-h-[480px] flex-1 cursor-crosshair flex-col items-center justify-center overflow-hidden bg-[#070A12] px-4 py-7 sm:min-h-[540px]"
      >
        <div className="scanner-grid-fine pointer-events-none absolute inset-0 opacity-60" />

        {/* Corner calibration brackets */}
        <div className="pointer-events-none absolute left-4 top-4 h-5 w-5 border-l border-t border-cyan-400/50" />
        <div className="pointer-events-none absolute right-4 top-4 h-5 w-5 border-r border-t border-cyan-400/50" />
        <div className="pointer-events-none absolute bottom-4 left-4 h-5 w-5 border-b border-l border-cyan-400/50" />
        <div className="pointer-events-none absolute bottom-4 right-4 h-5 w-5 border-b border-r border-cyan-400/50" />

        {/* Top-left Score Scale Legend (color + explicit text labels) */}
        <div className="pointer-events-none absolute left-5 top-5 z-20 flex flex-col gap-1 font-mono text-[11px] text-slate-400">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-xs bg-emerald-400" aria-hidden="true" />
            <span>Optimal 75–100</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-xs bg-amber-400" aria-hidden="true" />
            <span>Moderate 55–74</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-xs bg-rose-400" aria-hidden="true" />
            <span>Strained 0–54</span>
          </div>
        </div>

        {/* Top-right Active / Hovered System HUD Readout */}
        <div className="pointer-events-none absolute right-5 top-5 z-20 text-right font-mono text-xs tabular-nums">
          {inspectedSystem && inspectedTone && inspectedScore !== null ? (
            <div>
              <div className="text-slate-200">
                {BODY_SYSTEM_LABELS[inspectedSystem]}
              </div>
              <div className={`mt-0.5 text-base font-semibold ${inspectedTone.textClass}`}>
                {inspectedScore} / 100 · {inspectedTone.label}
              </div>
            </div>
          ) : (
            <div className="text-slate-400">
              <div>All 6 Systems Active</div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                Click any body layer to isolate
              </div>
            </div>
          )}
        </div>

        {/* Vertical axis scale ticks on left */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-16 left-5 top-24 hidden flex-col justify-between font-mono text-[10px] tabular-nums text-slate-500 sm:flex"
        >
          <span>1750</span>
          <span>1310</span>
          <span>875</span>
          <span>440</span>
          <span>0 mm</span>
        </div>

        {/* Dynamic Horizontal Scan Beam (compositor-only transform) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
        >
          <div
            className="h-full w-full transition-transform duration-100 ease-out"
            style={{
              transform: `translateY(${sliceDepthPercent}%)`,
            }}
          >
            <div className="h-px w-full bg-cyan-400/75 shadow-[0_0_14px_rgba(34,211,238,0.55)]" />
          </div>
        </div>

        {/* Interactive 6-System Human Body SVG */}
        <div className="relative z-20 flex flex-col items-center">
          <InteractiveBodySvg
            dayKey={redrawKey}
            scores={scores}
            selectedSystem={selectedSystem}
            hoveredSystem={hoveredSystem}
            onSelectSystem={onSelectSystem}
            onHoverSystem={onHoverSystem}
          />
        </div>

        {/* Bottom-left Crosshair Coordinates */}
        <div className="pointer-events-none absolute bottom-4 left-5 z-20 font-mono text-[11px] tabular-nums text-slate-300">
          {pointerReading ? (
            <div className="flex items-center gap-3">
              <span>
                X:{' '}
                <strong className="font-medium text-cyan-300">
                  {formatSignedMm(pointerReading.horizontalMm)}
                </strong>
              </span>
              <span>
                Y:{' '}
                <strong className="font-medium text-cyan-300">
                  {pointerReading.verticalMm} mm
                </strong>
              </span>
            </div>
          ) : (
            <span className="text-slate-500">Click any anatomical system layer</span>
          )}
        </div>

        {/* Bottom-right Slice Elevation */}
        <div className="pointer-events-none absolute bottom-4 right-5 z-20 text-right font-mono text-[11px] tabular-nums">
          <div className="text-cyan-300">{sliceSummary.regionName}</div>
          <div className="text-slate-400">
            Elevation {sliceSummary.elevationMm} mm
          </div>
        </div>
      </div>

      {/* Bottom Readout Strip */}
      <div className="grid grid-cols-1 divide-y divide-slate-800 border-t border-slate-800 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-400">Selected Layer</div>
          <div className="mt-1 flex items-baseline gap-2 text-sm font-medium text-slate-100">
            <span>
              {selectedSystem === 'all'
                ? 'All Six Systems'
                : `${BODY_SYSTEM_LABELS[selectedSystem]} System`}
            </span>
            {selectedSystem !== 'all' && (
              <span
                className={`font-mono text-xs tabular-nums ${
                  getScoreVisualTone(scores[selectedSystem]).textClass
                }`}
              >
                {scores[selectedSystem]}/100
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            {selectedSystem === 'all'
              ? 'Click any organ or pathway on the body to focus.'
              : 'Click the layer again or choose All Systems to view full overlay.'}
          </p>
        </div>

        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-400">Top Causal Driver</div>
          {topCausalLink ? (
            <>
              <div className="mt-1 font-mono text-xs text-slate-100">
                {topCausalLink.cause}
              </div>
              <p
                className={`mt-0.5 font-mono text-xs tabular-nums ${
                  topCausalLink.delta < 0 ? 'text-amber-300' : 'text-emerald-400'
                }`}
              >
                {topCausalLink.effect} ({topCausalLink.system})
              </p>
            </>
          ) : (
            <p className="mt-1 text-xs text-slate-400">Baseline neutral inputs</p>
          )}
        </div>

        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-400">Selected Day Snapshot</div>
          <div className="mt-1 font-mono text-sm font-medium tabular-nums text-slate-100">
            {selectedDay.sleepHours}h sleep · {selectedDay.steps.toLocaleString()} steps
          </div>
          <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-400">
            {selectedDay.workoutMinutes} min {selectedDay.workoutIntensity.toLowerCase()} · Stress {selectedDay.stressLevel}/10 · {selectedDay.hydrationLiters} L
          </p>
        </div>
      </div>
    </section>
  );
}
