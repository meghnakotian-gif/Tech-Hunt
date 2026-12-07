import { RotateCcw } from 'lucide-react';
import {
  SCAN_LAYERS,
  SCAN_PLANES,
  ScanLayerId,
  ScanPlaneId,
} from '../data/scannerConfig';
import { AnatomicalSliceSummary } from '../engine/twinScannerEngine';

interface CalibrationSidebarProps {
  activeLayer: ScanLayerId;
  activePlane: ScanPlaneId;
  sliceDepthPercent: number;
  sliceSummary: AnatomicalSliceSummary;
  onSelectLayer: (layer: ScanLayerId) => void;
  onSelectPlane: (plane: ScanPlaneId) => void;
  onChangeSliceDepth: (depth: number) => void;
  onReset: () => void;
}

export function CalibrationSidebar({
  activeLayer,
  activePlane,
  sliceDepthPercent,
  sliceSummary,
  onSelectLayer,
  onSelectPlane,
  onChangeSliceDepth,
  onReset,
}: CalibrationSidebarProps) {
  const currentPlane = SCAN_PLANES.find((p) => p.id === activePlane) ?? SCAN_PLANES[0];

  return (
    <aside
      id="calibration"
      aria-label="Scanner calibration controls"
      className="flex flex-col rounded-lg border border-slate-800 bg-[#0B0F19] lg:w-[340px] lg:shrink-0"
    >
      <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
        <h2 className="font-display text-base font-semibold tracking-wide text-slate-100">
          Scanner Calibration
        </h2>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-300 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-800/80 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>

      {/* Anatomical Layer Selector */}
      <div className="border-b border-slate-800 px-5 py-5">
        <div className="mb-3 flex items-baseline justify-between">
          <span className="text-xs font-medium tracking-wide text-slate-400">
            Anatomical Layer
          </span>
          <span className="font-mono text-xs tabular-nums text-slate-500">
            {SCAN_LAYERS.length} layers
          </span>
        </div>

        <div className="flex flex-col gap-1.5" role="radiogroup" aria-label="Anatomical layer">
          {SCAN_LAYERS.map((layer) => {
            const isSelected = layer.id === activeLayer;
            return (
              <button
                key={layer.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => onSelectLayer(layer.id)}
                className={`group flex w-full flex-col items-start rounded-md px-3.5 py-2.5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
                  isSelected
                    ? 'bg-cyan-500/12 text-slate-100 ring-1 ring-inset ring-cyan-400/50'
                    : 'bg-transparent text-slate-300 hover:bg-slate-800/60 hover:text-slate-100'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-sm font-medium whitespace-nowrap">
                    {layer.label}
                  </span>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      isSelected ? 'text-cyan-300' : 'text-slate-500'
                    }`}
                  >
                    {layer.resolutionMm}
                  </span>
                </div>
                <span className="mt-1 text-xs leading-relaxed text-slate-400">
                  {layer.anatomicalFocus}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scan Plane Selector */}
      <div className="border-b border-slate-800 px-5 py-5">
        <span className="mb-3 block text-xs font-medium tracking-wide text-slate-400">
          Anatomical Plane
        </span>
        <div
          className="grid grid-cols-3 gap-1 rounded-md bg-[#07090E] p-1"
          role="tablist"
          aria-label="Anatomical scan plane"
        >
          {SCAN_PLANES.map((plane) => {
            const isSelected = plane.id === activePlane;
            return (
              <button
                key={plane.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onSelectPlane(plane.id)}
                className={`min-h-[36px] rounded px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
                  isSelected
                    ? 'bg-slate-800 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {plane.label}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-slate-400">
          {currentPlane.description}
        </p>
      </div>

      {/* Slice Elevation Control */}
      <div className="px-5 py-5">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <label
            htmlFor="slice-depth-slider"
            className="text-xs font-medium tracking-wide text-slate-400"
          >
            Slice Elevation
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
