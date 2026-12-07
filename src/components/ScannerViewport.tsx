import { useState, type MouseEvent } from 'react';
import { DailyBiometricLog } from '../data/demoProfile';
import {
  SCAN_LAYERS,
  SCAN_PLANES,
  ScanLayerId,
  ScanPlaneId,
} from '../data/scannerConfig';
import {
  AnatomicalSliceSummary,
  CrosshairReading,
  projectCrosshairCoordinates,
} from '../engine/twinScannerEngine';
import { buildTwinPipelineContract } from '../ai/twinAdvisorTypes';

interface ScannerViewportProps {
  activeLayer: ScanLayerId;
  activePlane: ScanPlaneId;
  sliceDepthPercent: number;
  sliceSummary: AnatomicalSliceSummary;
  isScanning: boolean;
  selectedDay: DailyBiometricLog;
  onSelectSliceDepth: (depth: number) => void;
}

export function ScannerViewport({
  activeLayer,
  activePlane,
  sliceDepthPercent,
  sliceSummary,
  isScanning,
  selectedDay,
  onSelectSliceDepth,
}: ScannerViewportProps) {
  const [pointerReading, setPointerReading] = useState<CrosshairReading | null>(null);

  const currentLayer = SCAN_LAYERS.find((l) => l.id === activeLayer) ?? SCAN_LAYERS[0];
  const currentPlane = SCAN_PLANES.find((p) => p.id === activePlane) ?? SCAN_PLANES[0];
  const pipelineContract = buildTwinPipelineContract({
    layer: activeLayer,
    plane: activePlane,
    slice: sliceSummary,
  });

  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const normX = (event.clientX - rect.left) / rect.width;
    const normY = (event.clientY - rect.top) / rect.height;
    setPointerReading(projectCrosshairCoordinates(normX, normY, activePlane));
  };

  const handleStageClick = (event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const normY = (event.clientY - rect.top) / rect.height;
    onSelectSliceDepth(Math.round(normY * 100));
  };

  const formatSignedMm = (value: number) => `${value >= 0 ? '+' : ''}${value} mm`;

  return (
    <section
      id="scanner"
      aria-label="Main digital twin scanner placeholder"
      className="flex flex-1 flex-col rounded-lg border border-slate-800 bg-[#0A0E17]"
    >
      {/* Clean unboxed viewport header metadata */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-semibold tracking-tight text-slate-100 sm:text-2xl">
            Digital Twin Scanner Stage
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
            <span>Day {selectedDay.dayNumber} · {selectedDay.dayLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-200">{selectedDay.profileTag}</span>
            <span aria-hidden="true">·</span>
            <span>{currentPlane.label} Plane</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-cyan-300">
              {currentLayer.resolutionMm}
            </span>
          </div>
        </div>

        <div className="font-mono text-xs tabular-nums text-slate-300">
          {isScanning ? 'Sweep: Active' : 'Sweep: Standby'}
        </div>
      </div>

      {/* Interactive Medical Scanner Canvas Placeholder */}
      <div
        role="region"
        aria-label="Interactive anatomical scanner viewport. Click anywhere to position the horizontal scan elevation."
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setPointerReading(null)}
        onClick={handleStageClick}
        className="scanner-grid relative flex min-h-[460px] flex-1 cursor-crosshair items-center justify-center overflow-hidden bg-[#070A12] px-4 py-8 sm:min-h-[520px]"
      >
        {/* Subtle fine calibration subgrid */}
        <div className="scanner-grid-fine pointer-events-none absolute inset-0 opacity-60" />

        {/* Corner registration brackets */}
        <div className="pointer-events-none absolute left-4 top-4 h-5 w-5 border-l border-t border-cyan-400/50" />
        <div className="pointer-events-none absolute right-4 top-4 h-5 w-5 border-r border-t border-cyan-400/50" />
        <div className="pointer-events-none absolute bottom-4 left-4 h-5 w-5 border-b border-l border-cyan-400/50" />
        <div className="pointer-events-none absolute bottom-4 right-4 h-5 w-5 border-b border-r border-cyan-400/50" />

        {/* Vertical axis scale ticks on left */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-10 left-5 top-10 hidden flex-col justify-between font-mono text-[10px] tabular-nums text-slate-500 sm:flex"
        >
          <span>1750</span>
          <span>1400</span>
          <span>1050</span>
          <span>700</span>
          <span>350</span>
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
            <div className="h-px w-full bg-cyan-400/90 shadow-[0_0_16px_rgba(34,211,238,0.65)]" />
          </div>
        </div>

        {/* Central Vector Anatomical Digital Twin Visualization */}
        <div className="relative z-10 flex w-full max-w-[340px] flex-col items-center">
          {activePlane === ScanPlaneId.Transverse ? (
            <TransverseSliceSvg activeLayer={activeLayer} sliceDepthPercent={sliceDepthPercent} />
          ) : activePlane === ScanPlaneId.Sagittal ? (
            <SagittalTwinSvg activeLayer={activeLayer} />
          ) : (
            <CoronalTwinSvg activeLayer={activeLayer} />
          )}

          <p className="mt-4 max-w-xs text-center text-xs leading-relaxed text-slate-400">
            Click anywhere on the scanner grid to inspect an elevation slice, or connect live biometric sensors via{' '}
            <span className="font-mono text-slate-200">/src/engine</span>.
          </p>
        </div>

        {/* Calibrated Coordinate HUD Readouts */}
        <div className="pointer-events-none absolute bottom-4 left-5 z-20 font-mono text-[11px] tabular-nums text-slate-300">
          {pointerReading ? (
            <div className="flex flex-col gap-0.5">
              <span>
                {pointerReading.horizontalAxis}:{' '}
                <strong className="font-medium text-cyan-300">
                  {formatSignedMm(pointerReading.horizontalMm)}
                </strong>
              </span>
              <span>
                {pointerReading.verticalAxis}:{' '}
                <strong className="font-medium text-cyan-300">
                  {pointerReading.verticalMm} mm
                </strong>
              </span>
            </div>
          ) : (
            <span className="text-slate-500">Hover grid to probe coordinates</span>
          )}
        </div>

        <div className="pointer-events-none absolute bottom-4 right-5 z-20 text-right font-mono text-[11px] tabular-nums">
          <div className="text-cyan-300">{sliceSummary.regionName}</div>
          <div className="text-slate-400">
            Elevation {sliceSummary.elevationMm} mm ({sliceSummary.sliceDepthPercent}%)
          </div>
        </div>
      </div>

      {/* Bottom Pipeline Contract & Layer Readout Strip */}
      <div className="grid grid-cols-1 divide-y divide-slate-800 border-t border-slate-800 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-400">Active Layer</div>
          <div className="mt-1 text-sm font-medium text-slate-100">{currentLayer.label}</div>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-400">{currentLayer.summary}</p>
        </div>

        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-400">Analysis Adapter</div>
          <div className="mt-1 font-mono text-xs text-cyan-300">
            {pipelineContract.inputSignature}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            {pipelineContract.focusSummary}
          </p>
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

function CoronalTwinSvg({ activeLayer }: { activeLayer: ScanLayerId }) {
  return (
    <svg
      viewBox="0 0 240 420"
      className="h-[340px] w-auto sm:h-[380px]"
      role="img"
      aria-label="Coronal anatomical digital twin wireframe"
    >
      {/* Vertical center calibration line */}
      <line x1="120" y1="10" x2="120" y2="410" stroke="#1E293B" strokeDasharray="4 4" />

      {/* Outer anatomical body contour */}
      <path
        d="M120 26
           C136 26 146 38 146 54
           C146 68 138 78 131 82
           L131 94
           C154 98 174 106 180 124
           L196 206
           C198 214 190 220 183 216
           L164 148
           L157 210
           L164 252
           L158 386
           C158 394 146 396 143 388
           L130 278
           L120 268
           L110 278
           L97 388
           C94 396 82 394 82 386
           L76 252
           L83 210
           L76 148
           L57 216
           C50 220 42 214 44 206
           L60 124
           C66 106 86 98 109 94
           L109 82
           C102 78 94 68 94 54
           C94 38 104 26 120 26 Z"
        fill="rgba(6, 182, 212, 0.05)"
        stroke="#22D3EE"
        strokeWidth="1.5"
        strokeOpacity="0.8"
      />

      {/* Surface Mesh contour rings */}
      {activeLayer === ScanLayerId.Surface && (
        <g stroke="#22D3EE" strokeWidth="1" strokeOpacity="0.45" fill="none">
          <ellipse cx="120" cy="54" rx="22" ry="6" />
          <ellipse cx="120" cy="126" rx="46" ry="9" />
          <ellipse cx="120" cy="166" rx="39" ry="8" />
          <ellipse cx="120" cy="208" rx="35" ry="7" />
          <ellipse cx="120" cy="248" rx="42" ry="8" />
          <ellipse cx="96" cy="316" rx="14" ry="4" />
          <ellipse cx="144" cy="316" rx="14" ry="4" />
        </g>
      )}

      {/* Musculoskeletal overlay */}
      {activeLayer === ScanLayerId.Musculoskeletal && (
        <g stroke="#38BDF8" strokeWidth="1.4" fill="none">
          {/* Spine */}
          <line x1="120" y1="84" x2="120" y2="242" strokeDasharray="5 4" />
          {/* Clavicle & shoulders */}
          <line x1="76" y1="112" x2="164" y2="112" />
          {/* Ribcage arcs */}
          <path d="M92 128 Q120 136 148 128" strokeOpacity="0.7" />
          <path d="M90 144 Q120 154 150 144" strokeOpacity="0.7" />
          <path d="M94 160 Q120 168 146 160" strokeOpacity="0.7" />
          {/* Pelvis */}
          <path d="M92 232 L120 250 L148 232" />
          {/* Limbs */}
          <line x1="76" y1="112" x2="52" y2="206" strokeOpacity="0.8" />
          <line x1="164" y1="112" x2="188" y2="206" strokeOpacity="0.8" />
          <line x1="98" y1="246" x2="90" y2="380" strokeOpacity="0.85" />
          <line x1="142" y1="246" x2="150" y2="380" strokeOpacity="0.85" />
          {/* Joint nodes */}
          {[
            [76, 112],
            [164, 112],
            [98, 246],
            [142, 246],
            [93, 316],
            [147, 316],
          ].map(([cx, cy]) => (
            <circle
              key={`${cx}-${cy}`}
              cx={cx}
              cy={cy}
              r="3.5"
              fill="#070A12"
              stroke="#22D3EE"
              strokeWidth="1.5"
            />
          ))}
        </g>
      )}

      {/* Cardiovascular overlay */}
      {activeLayer === ScanLayerId.Cardiovascular && (
        <g fill="none">
          {/* Cardiac focal contour */}
          <path
            d="M124 134 C132 126 144 132 142 145 C140 156 126 164 123 168 C118 162 110 154 112 142 C113 134 120 130 124 134 Z"
            fill="rgba(244, 63, 94, 0.22)"
            stroke="#FB7185"
            strokeWidth="1.6"
          />
          {/* Main arterial/venous channels */}
          <path d="M122 80 L122 246" stroke="#FB7185" strokeWidth="1.5" strokeOpacity="0.85" />
          <path d="M117 82 L117 246" stroke="#38BDF8" strokeWidth="1.2" strokeOpacity="0.7" />
          <path d="M122 114 L72 132 L54 202" stroke="#FB7185" strokeWidth="1.2" strokeOpacity="0.7" />
          <path d="M122 114 L168 132 L186 202" stroke="#FB7185" strokeWidth="1.2" strokeOpacity="0.7" />
          <path d="M122 246 L96 312 L90 380" stroke="#FB7185" strokeWidth="1.3" strokeOpacity="0.75" />
          <path d="M122 246 L144 312 L150 380" stroke="#FB7185" strokeWidth="1.3" strokeOpacity="0.75" />
        </g>
      )}

      {/* Metabolic thermal contour overlay */}
      {activeLayer === ScanLayerId.Metabolic && (
        <g fill="none">
          <ellipse
            cx="120"
            cy="158"
            rx="30"
            ry="44"
            fill="rgba(245, 158, 11, 0.14)"
            stroke="#F59E0B"
            strokeWidth="1.4"
          />
          <ellipse
            cx="120"
            cy="158"
            rx="16"
            ry="24"
            fill="rgba(245, 158, 11, 0.22)"
            stroke="#FBBF24"
            strokeWidth="1.2"
          />
          <ellipse
            cx="96"
            cy="296"
            rx="11"
            ry="32"
            fill="rgba(6, 182, 212, 0.14)"
            stroke="#22D3EE"
            strokeWidth="1.2"
          />
          <ellipse
            cx="144"
            cy="296"
            rx="11"
            ry="32"
            fill="rgba(6, 182, 212, 0.14)"
            stroke="#22D3EE"
            strokeWidth="1.2"
          />
        </g>
      )}
    </svg>
  );
}

function SagittalTwinSvg({ activeLayer }: { activeLayer: ScanLayerId }) {
  return (
    <svg
      viewBox="0 0 240 420"
      className="h-[340px] w-auto sm:h-[380px]"
      role="img"
      aria-label="Sagittal lateral digital twin posture silhouette"
    >
      <line x1="120" y1="10" x2="120" y2="410" stroke="#1E293B" strokeDasharray="4 4" />
      <path
        d="M124 28
           C142 28 150 42 148 60
           C146 72 138 78 134 84
           L134 96
           C148 104 156 124 152 158
           C148 190 144 214 146 244
           L144 316
           L140 384
           L158 390
           L158 398
           L106 398
           L106 382
           L102 316
           C94 274 90 240 94 212
           C90 184 88 144 96 112
           C102 98 110 94 112 84
           C104 76 98 66 100 50
           C102 36 110 28 124 28 Z"
        fill="rgba(6, 182, 212, 0.05)"
        stroke="#22D3EE"
        strokeWidth="1.5"
        strokeOpacity="0.8"
      />
      {/* Spinal alignment curve */}
      <path
        d="M116 84 C104 126 106 168 118 206 C126 232 114 252 116 264"
        fill="none"
        stroke={activeLayer === ScanLayerId.Cardiovascular ? '#FB7185' : '#38BDF8'}
        strokeWidth="1.8"
        strokeDasharray={activeLayer === ScanLayerId.Musculoskeletal ? '5 4' : undefined}
      />
      <circle cx="122" cy="54" r="3" fill="#22D3EE" />
      <circle cx="118" cy="116" r="3.5" fill="#070A12" stroke="#22D3EE" strokeWidth="1.5" />
      <circle cx="118" cy="244" r="3.5" fill="#070A12" stroke="#22D3EE" strokeWidth="1.5" />
      <circle cx="122" cy="316" r="3.5" fill="#070A12" stroke="#22D3EE" strokeWidth="1.5" />
      <circle cx="118" cy="386" r="3.5" fill="#070A12" stroke="#22D3EE" strokeWidth="1.5" />
    </svg>
  );
}

function TransverseSliceSvg({
  activeLayer,
  sliceDepthPercent,
}: {
  activeLayer: ScanLayerId;
  sliceDepthPercent: number;
}) {
  const scaleFactor = sliceDepthPercent < 15 ? 0.55 : sliceDepthPercent > 72 ? 0.65 : 1;
  return (
    <svg
      viewBox="0 0 280 280"
      className="h-[300px] w-[300px] sm:h-[340px] sm:w-[340px]"
      role="img"
      aria-label="Transverse axial cross-section scan view"
    >
      <circle cx="140" cy="140" r="122" fill="none" stroke="#1E293B" strokeWidth="1" />
      <circle cx="140" cy="140" r="88" fill="none" stroke="#1E293B" strokeDasharray="3 4" />
      <line x1="16" y1="140" x2="264" y2="140" stroke="#1E293B" strokeDasharray="4 4" />
      <line x1="140" y1="16" x2="140" y2="264" stroke="#1E293B" strokeDasharray="4 4" />

      <g transform={`translate(140 140) scale(${scaleFactor}) translate(-140 -140)`}>
        <ellipse
          cx="140"
          cy="140"
          rx="96"
          ry="66"
          fill="rgba(6, 182, 212, 0.06)"
          stroke="#22D3EE"
          strokeWidth="1.6"
        />
        <ellipse
          cx="140"
          cy="140"
          rx="74"
          ry="48"
          fill="none"
          stroke={
            activeLayer === ScanLayerId.Metabolic
              ? '#F59E0B'
              : activeLayer === ScanLayerId.Cardiovascular
                ? '#FB7185'
                : '#38BDF8'
          }
          strokeWidth="1.4"
          strokeOpacity="0.8"
        />
        {/* Vertebral cross-section anchor */}
        <circle cx="140" cy="176" r="11" fill="#070A12" stroke="#38BDF8" strokeWidth="1.5" />
        {/* Bilateral internal chamber references */}
        <ellipse cx="106" cy="134" rx="22" ry="18" fill="none" stroke="#22D3EE" strokeOpacity="0.45" />
        <ellipse cx="174" cy="134" rx="22" ry="18" fill="none" stroke="#22D3EE" strokeOpacity="0.45" />
      </g>
    </svg>
  );
}
