import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import { DailyBiometricLog } from '../data/demoProfile';
import { ScanPlaneId } from '../data/scannerConfig';
import {
  aggregateCausalEdges,
  BODY_SYSTEM_LABELS,
  BodySystemId,
  buildLifestyleCards,
  CausalLink,
  LifestyleCategory,
  LifestyleCardData,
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
  isWhatIfActive?: boolean;
  onSelectDay: (index: number) => void;
  onSelectSystem: (system: BodySystemId | 'all') => void;
  onHoverSystem: (system: BodySystemId | null) => void;
  onSelectSliceDepth: (depth: number) => void;
}

interface AnchorPoint {
  x: number;
  y: number;
}

interface MeasuredAnchors {
  width: number;
  height: number;
  cards: Partial<Record<LifestyleCategory, AnchorPoint>>;
  systemsLeft: Partial<Record<BodySystemId, AnchorPoint>>;
  systemsRight: Partial<Record<BodySystemId, AnchorPoint>>;
}

function getEdgeStrokeColor(netDelta: number): string {
  if (netDelta >= 0) {
    return '#10B981';
  }
  if (netDelta <= -14) {
    return '#F43F5E';
  }
  return '#F59E0B';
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
  isWhatIfActive = false,
  onSelectDay,
  onSelectSystem,
  onHoverSystem,
  onSelectSliceDepth,
}: ScannerViewportProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [pointerReading, setPointerReading] = useState<CrosshairReading | null>(null);
  const [hoveredCategory, setHoveredCategory] = useState<LifestyleCategory | null>(null);
  const [lockedCategory, setLockedCategory] = useState<LifestyleCategory | null>(null);
  const [anchors, setAnchors] = useState<MeasuredAnchors>({
    width: 0,
    height: 0,
    cards: {},
    systemsLeft: {},
    systemsRight: {},
  });

  const lifestyleCards = useMemo(() => buildLifestyleCards(selectedDay), [selectedDay]);
  const cardSideByCategory = useMemo(() => {
    const map: Record<LifestyleCategory, 'left' | 'right'> = {
      [LifestyleCategory.Sleep]: 'left',
      [LifestyleCategory.Food]: 'left',
      [LifestyleCategory.Movement]: 'left',
      [LifestyleCategory.ScreenTime]: 'right',
      [LifestyleCategory.Stress]: 'right',
    };
    for (const card of lifestyleCards) {
      map[card.category] = card.side;
    }
    return map;
  }, [lifestyleCards]);
  const leftCards = useMemo(
    () => lifestyleCards.filter((card) => card.side === 'left'),
    [lifestyleCards]
  );
  const rightCards = useMemo(
    () => lifestyleCards.filter((card) => card.side === 'right'),
    [lifestyleCards]
  );
  const causalEdges = useMemo(
    () => aggregateCausalEdges(causalLinks),
    [causalLinks]
  );

  const activeCategory = hoveredCategory ?? lockedCategory;
  const focusedSystem: BodySystemId | null =
    hoveredSystem ?? (selectedSystem !== 'all' ? selectedSystem : null);

  // Systems highlighted when hovering/selecting a lifestyle input card
  const highlightedSystemsByCard = useMemo(() => {
    if (!activeCategory) {
      return null;
    }
    const targets = new Set<BodySystemId>();
    for (const edge of causalEdges) {
      if (edge.category === activeCategory) {
        targets.add(edge.system);
      }
    }
    return targets;
  }, [activeCategory, causalEdges]);

  const measureAnchors = useCallback(() => {
    const stageEl = stageRef.current;
    if (!stageEl) {
      return;
    }

    const stageRect = stageEl.getBoundingClientRect();
    const nextCards: Partial<Record<LifestyleCategory, AnchorPoint>> = {};
    const nextSystemsLeft: Partial<Record<BodySystemId, AnchorPoint>> = {};
    const nextSystemsRight: Partial<Record<BodySystemId, AnchorPoint>> = {};

    const cardEls = stageEl.querySelectorAll<HTMLElement>('[data-card-anchor]');
    cardEls.forEach((el) => {
      const key = el.dataset.cardAnchor as LifestyleCategory | undefined;
      if (!key) {
        return;
      }
      const rect = el.getBoundingClientRect();
      nextCards[key] = {
        x: rect.left - stageRect.left + rect.width / 2,
        y: rect.top - stageRect.top + rect.height / 2,
      };
    });

    const leftSystemEls = stageEl.querySelectorAll<SVGElement>(
      '[data-system-anchor-left]'
    );
    leftSystemEls.forEach((el) => {
      const key = el.dataset.systemAnchorLeft as BodySystemId | undefined;
      if (!key) {
        return;
      }
      const rect = el.getBoundingClientRect();
      nextSystemsLeft[key] = {
        x: rect.left - stageRect.left + rect.width / 2,
        y: rect.top - stageRect.top + rect.height / 2,
      };
    });

    const rightSystemEls = stageEl.querySelectorAll<SVGElement>(
      '[data-system-anchor-right]'
    );
    rightSystemEls.forEach((el) => {
      const key = el.dataset.systemAnchorRight as BodySystemId | undefined;
      if (!key) {
        return;
      }
      const rect = el.getBoundingClientRect();
      nextSystemsRight[key] = {
        x: rect.left - stageRect.left + rect.width / 2,
        y: rect.top - stageRect.top + rect.height / 2,
      };
    });

    setAnchors({
      width: stageRect.width,
      height: stageRect.height,
      cards: nextCards,
      systemsLeft: nextSystemsLeft,
      systemsRight: nextSystemsRight,
    });
  }, []);

  const redrawKey = `${selectedDay.id}-${selectedDayIndex}`;

  useLayoutEffect(() => {
    measureAnchors();
    const rafId = window.requestAnimationFrame(measureAnchors);

    const stageEl = stageRef.current;
    if (!stageEl || typeof ResizeObserver === 'undefined') {
      return () => window.cancelAnimationFrame(rafId);
    }

    const observer = new ResizeObserver(() => {
      measureAnchors();
    });
    observer.observe(stageEl);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [measureAnchors, redrawKey]);

  const inspectedScore = focusedSystem ? scores[focusedSystem] : null;
  const inspectedTone =
    inspectedScore !== null ? getScoreVisualTone(inspectedScore) : null;
  const topCausalLink = focusedSystem
    ? causalLinks.find((link) => link.system === focusedSystem) ?? null
    : activeCategory
      ? causalLinks.find((link) => link.category === activeCategory) ?? null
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

  const renderLifestyleCard = (card: LifestyleCardData) => {
    const cardEdges = causalEdges.filter((edge) => edge.category === card.category);
    const matchingSystemEdge = focusedSystem
      ? cardEdges.find((edge) => edge.system === focusedSystem) ?? null
      : null;

    const isCardActive =
      activeCategory === card.category || Boolean(matchingSystemEdge);
    const isCardDimmed =
      (activeCategory !== null && activeCategory !== card.category) ||
      (focusedSystem !== null && !matchingSystemEdge);

    const totalNet = matchingSystemEdge
      ? matchingSystemEdge.netDelta
      : cardEdges.reduce((sum, edge) => sum + edge.netDelta, 0);

    const portColorClass =
      cardEdges.length === 0
        ? 'border-slate-600 bg-slate-800'
        : totalNet >= 0
          ? 'border-emerald-400 bg-emerald-400/30'
          : totalNet <= -14
            ? 'border-rose-400 bg-rose-400/30'
            : 'border-amber-400 bg-amber-400/30';

    return (
      <button
        key={card.category}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setLockedCategory((prev) => (prev === card.category ? null : card.category));
        }}
        onMouseEnter={() => setHoveredCategory(card.category)}
        onMouseLeave={() => setHoveredCategory(null)}
        aria-pressed={lockedCategory === card.category}
        className={`relative z-20 flex w-full flex-col rounded-md border px-3.5 py-2.5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
          isCardActive
            ? 'border-cyan-400/70 bg-[#0F1624] opacity-100'
            : isCardDimmed
              ? 'border-slate-800/80 bg-[#0B0F19]/85 opacity-45 hover:opacity-85'
              : 'border-slate-800 bg-[#0B0F19]/95 opacity-100 hover:border-slate-700'
        }`}
      >
        {/* Connector anchor port on the edge facing the human body */}
        <span
          data-card-anchor={card.category}
          aria-hidden="true"
          className={`pointer-events-none absolute top-1/2 hidden h-2.5 w-2.5 -translate-y-1/2 rounded-full border md:block ${portColorClass} ${
            card.side === 'left' ? '-right-1.5' : '-left-1.5'
          }`}
        />

        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs font-semibold tracking-wide text-slate-200 whitespace-nowrap">
            {card.title}
          </span>
          <span className="font-mono text-xs font-semibold tabular-nums text-cyan-300 whitespace-nowrap">
            {card.primaryMetric}
          </span>
        </div>

        <div className="mt-1 font-mono text-[11px] text-slate-400 truncate">
          {card.secondaryMetric}
        </div>

        <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-1.5 font-mono text-[10px] tabular-nums">
          {matchingSystemEdge ? (
            <>
              <span className="text-slate-300">
                {BODY_SYSTEM_LABELS[matchingSystemEdge.system]}
              </span>
              <span
                className={
                  matchingSystemEdge.netDelta < 0
                    ? 'font-semibold text-amber-300'
                    : 'font-semibold text-emerald-400'
                }
              >
                {matchingSystemEdge.netDelta >= 0
                  ? `+${matchingSystemEdge.netDelta}`
                  : matchingSystemEdge.netDelta}
              </span>
            </>
          ) : (
            <>
              <span className="text-slate-500">
                {cardEdges.length}{' '}
                {cardEdges.length === 1 ? 'system link' : 'system links'}
              </span>
              {cardEdges.length > 0 && (
                <span
                  className={
                    totalNet < 0 ? 'text-amber-300' : 'text-emerald-400'
                  }
                >
                  {totalNet >= 0 ? `+${totalNet}` : totalNet}
                </span>
              )}
            </>
          )}
        </div>
      </button>
    );
  };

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
              {causalEdges.length} active causal paths
            </span>
            {isWhatIfActive && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-amber-300">What if? Preview</span>
              </>
            )}
          </div>
        </div>

        {/* Quick 7-Day Switcher right above the body so redraw is visible instantly */}
        <div
          role="tablist"
          aria-label="Quick day selector"
          className="flex max-w-full items-center gap-1 overflow-x-auto rounded-md bg-[#07090E] p-1"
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
                className={`min-h-[34px] rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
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

      {/* Interactive Human Body Medical Scanner Stage with Lifestyle Input Cards & Animated Causal Lines */}
      <div
        ref={stageRef}
        role="region"
        aria-label="Interactive human body scanner with animated causal pathways from lifestyle inputs."
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setPointerReading(null)}
        onClick={handleStageClick}
        className="scanner-grid relative flex min-h-[520px] flex-1 cursor-crosshair flex-col justify-between overflow-hidden bg-[#070A12] px-4 py-6 sm:px-5 sm:py-7"
      >
        <div className="scanner-grid-fine pointer-events-none absolute inset-0 opacity-60" />

        {/* Corner calibration brackets */}
        <div className="pointer-events-none absolute left-3 top-3 h-4 w-4 border-l border-t border-cyan-400/50" />
        <div className="pointer-events-none absolute right-3 top-3 h-4 w-4 border-r border-t border-cyan-400/50" />
        <div className="pointer-events-none absolute bottom-3 left-3 h-4 w-4 border-b border-l border-cyan-400/50" />
        <div className="pointer-events-none absolute bottom-3 right-3 h-4 w-4 border-b border-r border-cyan-400/50" />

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
            <div className="h-px w-full bg-cyan-400/65 shadow-[0_0_12px_rgba(34,211,238,0.45)]" />
          </div>
        </div>

        {/* Measured Animated SVG Causal Connector Overlay (md+ horizontal layout) */}
        {anchors.width > 0 && anchors.height > 0 && (
          <svg
            aria-hidden="true"
            width={anchors.width}
            height={anchors.height}
            viewBox={`0 0 ${anchors.width} ${anchors.height}`}
            className="pointer-events-none absolute inset-0 z-[15] hidden h-full w-full md:block"
          >
            <defs>
              <filter id="causal-line-glow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="2.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {causalEdges.map((edge, edgeIndex) => {
              const side = cardSideByCategory[edge.category];
              const start = anchors.cards[edge.category];
              const end =
                side === 'left'
                  ? anchors.systemsLeft[edge.system]
                  : anchors.systemsRight[edge.system];

              if (!start || !end) {
                return null;
              }

              // Ensure the curve always flows inward from the card to its near-side organ zone
              if (side === 'left' && end.x <= start.x) {
                return null;
              }
              if (side === 'right' && end.x >= start.x) {
                return null;
              }

              const isEdgeHighlighted =
                (focusedSystem !== null && edge.system === focusedSystem) ||
                (activeCategory !== null && edge.category === activeCategory);

              const hasFocusContext =
                focusedSystem !== null || activeCategory !== null;

              const strokeColor = getEdgeStrokeColor(edge.netDelta);
              const dx = end.x - start.x;
              const dy = end.y - start.y;

              // Graceful curved S-arc with subtle fan-out bow so near-horizontal lines stay clearly curved
              const curveBow =
                Math.abs(dy) < 28
                  ? (edgeIndex % 2 === 0 ? -24 : 24)
                  : Math.sign(dy) * Math.min(26, Math.abs(dy) * 0.16);

              const cx1 = start.x + dx * 0.42;
              const cy1 = start.y + curveBow;
              const cx2 = end.x - dx * 0.34;
              const cy2 = end.y - curveBow * 0.35;

              const pathData = `M ${start.x} ${start.y} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${end.x} ${end.y}`;

              // Cubic Bezier midpoint at t = 0.5 for highlighted delta tag
              const midX =
                0.125 * start.x + 0.375 * cx1 + 0.375 * cx2 + 0.125 * end.x;
              const midY =
                0.125 * start.y + 0.375 * cy1 + 0.375 * cy2 + 0.125 * end.y;

              return (
                <g
                  key={`${edge.category}-${edge.system}`}
                  style={{
                    opacity: hasFocusContext
                      ? isEdgeHighlighted
                        ? 1
                        : 0.08
                      : 0.44,
                    transition: 'opacity 180ms ease-out',
                  }}
                >
                  {/* Subtle solid base trace for highlighted edges */}
                  {isEdgeHighlighted && (
                    <path
                      d={pathData}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth="3.2"
                      strokeOpacity="0.24"
                      filter="url(#causal-line-glow)"
                    />
                  )}

                  {/* Animated flowing curved dashed causal line terminating right on target zone */}
                  <path
                    d={pathData}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={isEdgeHighlighted ? '2.2' : '1.4'}
                    strokeLinecap="round"
                    className={
                      isEdgeHighlighted
                        ? 'causal-line-flow-active'
                        : 'causal-line-flow'
                    }
                    filter={isEdgeHighlighted ? 'url(#causal-line-glow)' : undefined}
                  />

                  {/* Crisp target termination ring directly on the organ zone edge */}
                  <circle
                    cx={end.x}
                    cy={end.y}
                    r={isEdgeHighlighted ? '4.2' : '2.4'}
                    fill="#070A12"
                    stroke={strokeColor}
                    strokeWidth={isEdgeHighlighted ? '2' : '1.4'}
                  />

                  {/* Compact tabular delta marker when highlighted */}
                  {isEdgeHighlighted && (
                    <g transform={`translate(${midX}, ${midY})`}>
                      <rect
                        x="-18"
                        y="-9"
                        width="36"
                        height="18"
                        rx="3"
                        fill="#07090E"
                        stroke={strokeColor}
                        strokeWidth="1"
                      />
                      <text
                        x="0"
                        y="3.5"
                        textAnchor="middle"
                        fill={strokeColor}
                        fontSize="10"
                        fontWeight="600"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {edge.netDelta >= 0 ? `+${edge.netDelta}` : edge.netDelta}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
        )}

        {/* Top HUD Status Bar inside stage */}
        <div className="relative z-20 flex flex-wrap items-start justify-between gap-3 pb-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-xs bg-emerald-400" aria-hidden="true" />
              Optimal 75–100 / Positive
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-xs bg-amber-400" aria-hidden="true" />
              Moderate 55–74 / Strain
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-xs bg-rose-400" aria-hidden="true" />
              Strained 0–54 / Heavy
            </span>
          </div>

          <div className="font-mono text-xs tabular-nums text-right">
            {focusedSystem && inspectedTone && inspectedScore !== null ? (
              <span className={inspectedTone.textClass}>
                {BODY_SYSTEM_LABELS[focusedSystem]}: {inspectedScore} / 100 · {inspectedTone.label}
              </span>
            ) : (
              <span className="text-slate-400">
                Click a body layer or lifestyle card to highlight paths
              </span>
            )}
          </div>
        </div>

        {/* 3-Column Causal Network Stage: [Left Lifestyle Cards] — [Body SVG] — [Right Lifestyle Cards] */}
        <div className="my-auto grid grid-cols-1 items-center gap-4 md:grid-cols-[188px_minmax(220px,1fr)_188px] md:gap-5 xl:grid-cols-[206px_minmax(250px,1fr)_206px]">
          {/* Left Lifestyle Input Cards: Sleep, Food, Movement */}
          <div className="relative z-20 grid grid-cols-1 gap-2.5 sm:grid-cols-3 md:flex md:flex-col md:gap-4">
            {leftCards.map((card) => renderLifestyleCard(card))}
          </div>

          {/* Center Interactive 6-System Human Body SVG (shown first on mobile, unisolated for screen blending) */}
          <div className="order-first flex flex-col items-center justify-center py-2 md:order-none md:py-0">
            <InteractiveBodySvg
              dayKey={redrawKey}
              scores={scores}
              selectedSystem={selectedSystem}
              hoveredSystem={hoveredSystem}
              highlightedSystems={highlightedSystemsByCard}
              onSelectSystem={onSelectSystem}
              onHoverSystem={onHoverSystem}
            />
          </div>

          {/* Right Lifestyle Input Cards: Screen Time, Stress */}
          <div className="relative z-20 grid grid-cols-2 gap-2.5 md:flex md:flex-col md:gap-4">
            {rightCards.map((card) => renderLifestyleCard(card))}
          </div>
        </div>

        {/* Bottom Crosshair & Elevation Readout */}
        <div className="relative z-20 flex items-end justify-between gap-4 pt-3 font-mono text-[11px] tabular-nums">
          <div className="text-slate-300">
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
              <span className="text-slate-500">
                {isScanning ? 'Automated sweep running' : 'Hover grid to probe coordinates'}
              </span>
            )}
          </div>

          <div className="text-right">
            <span className="text-cyan-300">{sliceSummary.regionName}</span>
            <span className="mx-2 text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="text-slate-400">{sliceSummary.elevationMm} mm</span>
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
              ? 'Click any body layer to open details and highlight causal paths.'
              : 'Showing highlighted causal lines driving this system.'}
          </p>
        </div>

        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-400">Primary Causal Link</div>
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
