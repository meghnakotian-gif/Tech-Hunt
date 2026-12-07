import {
  memo,
  useCallback,
  useEffect,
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
  canHover: boolean;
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

interface ComputedCausalPath {
  key: string;
  category: LifestyleCategory;
  system: BodySystemId;
  netDelta: number;
  strokeColor: string;
  pathData: string;
  endX: number;
  endY: number;
  midX: number;
  midY: number;
}

const RESIZE_DEBOUNCE_MS = 120;

function getEdgeStrokeColor(netDelta: number): string {
  if (netDelta >= 0) {
    return '#10B981';
  }
  if (netDelta <= -14) {
    return '#F43F5E';
  }
  return '#F59E0B';
}

function areAnchorMapsEqual<K extends string>(
  a: Partial<Record<K, AnchorPoint>>,
  b: Partial<Record<K, AnchorPoint>>
): boolean {
  const keysA = Object.keys(a) as K[];
  const keysB = Object.keys(b) as K[];
  if (keysA.length !== keysB.length) {
    return false;
  }
  for (const key of keysA) {
    const ptA = a[key];
    const ptB = b[key];
    if (!ptA || !ptB) {
      return false;
    }
    if (Math.abs(ptA.x - ptB.x) > 0.5 || Math.abs(ptA.y - ptB.y) > 0.5) {
      return false;
    }
  }
  return true;
}

function areMeasuredAnchorsEqual(
  prev: MeasuredAnchors,
  next: MeasuredAnchors
): boolean {
  return (
    Math.abs(prev.width - next.width) <= 0.5 &&
    Math.abs(prev.height - next.height) <= 0.5 &&
    areAnchorMapsEqual(prev.cards, next.cards) &&
    areAnchorMapsEqual(prev.systemsLeft, next.systemsLeft) &&
    areAnchorMapsEqual(prev.systemsRight, next.systemsRight)
  );
}

interface CausalLinksOverlayProps {
  width: number;
  height: number;
  paths: ComputedCausalPath[];
  focusedSystem: BodySystemId | null;
  activeCategory: LifestyleCategory | null;
}

/**
 * Memoized SVG overlay rendering precomputed curved causal paths.
 * Never recalculates path geometry on hover or crosshair movement, and skips
 * re-renders completely when only crosshair or scan-beam elevation changes.
 */
const CausalLinksOverlay = memo(function CausalLinksOverlay({
  width,
  height,
  paths,
  focusedSystem,
  activeCategory,
}: CausalLinksOverlayProps) {
  if (width <= 0 || height <= 0 || paths.length === 0) {
    return null;
  }

  const hasFocusContext = focusedSystem !== null || activeCategory !== null;

  return (
    <svg
      aria-hidden="true"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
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

      {paths.map((item) => {
        const isEdgeHighlighted =
          (focusedSystem !== null && item.system === focusedSystem) ||
          (activeCategory !== null && item.category === activeCategory);

        return (
          <g
            key={item.key}
            style={{
              opacity: hasFocusContext ? (isEdgeHighlighted ? 1 : 0.08) : 0.44,
              willChange: 'opacity',
              transition: 'opacity 180ms ease-out',
            }}
          >
            {/* Static filtered highlight halo toggled purely by CSS opacity */}
            <path
              d={item.pathData}
              fill="none"
              stroke={item.strokeColor}
              strokeWidth="3.2"
              filter="url(#causal-line-glow)"
              style={{
                opacity: isEdgeHighlighted ? 0.28 : 0,
                willChange: 'opacity',
                transition: 'opacity 180ms ease-out',
              }}
            />

            {/* Animated flowing curved dashed causal line terminating right on target zone */}
            <path
              d={item.pathData}
              fill="none"
              stroke={item.strokeColor}
              strokeWidth={isEdgeHighlighted ? '2.1' : '1.4'}
              strokeLinecap="round"
              className={
                isEdgeHighlighted
                  ? 'causal-line-flow-active'
                  : 'causal-line-flow'
              }
            />

            {/* Crisp target termination ring directly on the organ zone edge */}
            <circle
              cx={item.endX}
              cy={item.endY}
              r={isEdgeHighlighted ? '4' : '2.4'}
              fill="#070A12"
              stroke={item.strokeColor}
              strokeWidth={isEdgeHighlighted ? '2' : '1.4'}
            />

            {/* Compact tabular delta marker toggled via GPU-composited opacity */}
            <g
              transform={`translate(${item.midX}, ${item.midY})`}
              style={{
                opacity: isEdgeHighlighted ? 1 : 0,
                willChange: 'opacity',
                transition: 'opacity 160ms ease-out',
              }}
            >
              <rect
                x="-18"
                y="-9"
                width="36"
                height="18"
                rx="3"
                fill="#07090E"
                stroke={item.strokeColor}
                strokeWidth="1"
              />
              <text
                x="0"
                y="3.5"
                textAnchor="middle"
                fill={item.strokeColor}
                fontSize="10"
                fontWeight="600"
                fontFamily="JetBrains Mono, monospace"
              >
                {item.netDelta >= 0 ? `+${item.netDelta}` : item.netDelta}
              </text>
            </g>
          </g>
        );
      })}
    </svg>
  );
});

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
  canHover,
  onSelectDay,
  onSelectSystem,
  onHoverSystem,
  onSelectSliceDepth,
}: ScannerViewportProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const crosshairXRef = useRef<HTMLElement | null>(null);
  const crosshairYRef = useRef<HTMLElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const categoryHoverTimerRef = useRef<number | null>(null);

  const [hoveredCategory, setHoveredCategory] = useState<LifestyleCategory | null>(null);
  const [lockedCategory, setLockedCategory] = useState<LifestyleCategory | null>(null);
  const [anchors, setAnchors] = useState<MeasuredAnchors>({
    width: 0,
    height: 0,
    cards: {},
    systemsLeft: {},
    systemsRight: {},
  });

  // Debounce lifestyle card hover by 80ms on desktop; disabled on touch/mobile
  const handleHoverCategory = useCallback(
    (next: LifestyleCategory | null) => {
      if (!canHover) {
        return;
      }
      if (categoryHoverTimerRef.current !== null) {
        window.clearTimeout(categoryHoverTimerRef.current);
      }
      categoryHoverTimerRef.current = window.setTimeout(() => {
        categoryHoverTimerRef.current = null;
        setHoveredCategory((prev) => (prev === next ? prev : next));
      }, 80);
    },
    [canHover]
  );

  useEffect(() => {
    if (!canHover) {
      setHoveredCategory(null);
      if (stageRef.current) {
        stageRef.current.dataset.probing = 'false';
      }
    }
  }, [canHover]);

  useEffect(() => {
    return () => {
      if (categoryHoverTimerRef.current !== null) {
        window.clearTimeout(categoryHoverTimerRef.current);
      }
    };
  }, []);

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

    const measured: MeasuredAnchors = {
      width: stageRect.width,
      height: stageRect.height,
      cards: nextCards,
      systemsLeft: nextSystemsLeft,
      systemsRight: nextSystemsRight,
    };

    setAnchors((prev) =>
      areMeasuredAnchorsEqual(prev, measured) ? prev : measured
    );
  }, []);

  // Measure once on mount and recompute ONLY via a debounced ResizeObserver
  useLayoutEffect(() => {
    measureAnchors();
    const rafId = window.requestAnimationFrame(measureAnchors);

    const stageEl = stageRef.current;
    if (!stageEl || typeof ResizeObserver === 'undefined') {
      return () => window.cancelAnimationFrame(rafId);
    }

    let debounceTimer: number | null = null;
    const observer = new ResizeObserver(() => {
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        measureAnchors();
      }, RESIZE_DEBOUNCE_MS);
    });
    observer.observe(stageEl);

    return () => {
      window.cancelAnimationFrame(rafId);
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      observer.disconnect();
    };
  }, [measureAnchors]);

  // Compute all curved causal line geometry ONCE per layout or causal-edge change
  const computedCausalPaths = useMemo<ComputedCausalPath[]>(() => {
    if (anchors.width <= 0 || anchors.height <= 0) {
      return [];
    }

    const result: ComputedCausalPath[] = [];

    causalEdges.forEach((edge, edgeIndex) => {
      const side = cardSideByCategory[edge.category];
      const start = anchors.cards[edge.category];
      const end =
        side === 'left'
          ? anchors.systemsLeft[edge.system]
          : anchors.systemsRight[edge.system];

      if (!start || !end) {
        return;
      }

      // Ensure the curve always flows inward from the card to its near-side organ zone
      if (side === 'left' && end.x <= start.x) {
        return;
      }
      if (side === 'right' && end.x >= start.x) {
        return;
      }

      const dx = end.x - start.x;
      const dy = end.y - start.y;

      const curveBow =
        Math.abs(dy) < 28
          ? edgeIndex % 2 === 0
            ? -24
            : 24
          : Math.sign(dy) * Math.min(26, Math.abs(dy) * 0.16);

      const cx1 = start.x + dx * 0.42;
      const cy1 = start.y + curveBow;
      const cx2 = end.x - dx * 0.34;
      const cy2 = end.y - curveBow * 0.35;

      const pathData = `M ${start.x} ${start.y} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${end.x} ${end.y}`;
      const midX = 0.125 * start.x + 0.375 * cx1 + 0.375 * cx2 + 0.125 * end.x;
      const midY = 0.125 * start.y + 0.375 * cy1 + 0.375 * cy2 + 0.125 * end.y;

      result.push({
        key: `${edge.category}-${edge.system}`,
        category: edge.category,
        system: edge.system,
        netDelta: edge.netDelta,
        strokeColor: getEdgeStrokeColor(edge.netDelta),
        pathData,
        endX: end.x,
        endY: end.y,
        midX,
        midY,
      });
    });

    return result;
  }, [anchors, causalEdges, cardSideByCategory]);

  const redrawKey = `${selectedDay.id}-${selectedDayIndex}`;

  const inspectedScore = focusedSystem ? scores[focusedSystem] : null;
  const inspectedTone =
    inspectedScore !== null ? getScoreVisualTone(inspectedScore) : null;
  const hoveredTone =
    hoveredSystem !== null ? getScoreVisualTone(scores[hoveredSystem]) : null;
  const topCausalLink = focusedSystem
    ? causalLinks.find((link) => link.system === focusedSystem) ?? null
    : activeCategory
      ? causalLinks.find((link) => link.category === activeCategory) ?? null
      : causalLinks[0] ?? null;

  const activeCategoryCard = useMemo(
    () =>
      activeCategory
        ? lifestyleCards.find((c) => c.category === activeCategory) ?? null
        : null,
    [activeCategory, lifestyleCards]
  );

  // Imperative crosshair & 16px-offset tooltip positioning via refs/CSS vars — desktop fine pointer only
  const handleMouseMove = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      if (!canHover) {
        return;
      }
      const stageEl = stageRef.current;
      if (!stageEl) {
        return;
      }

      const rect = stageEl.getBoundingClientRect();
      const relX = event.clientX - rect.left;
      const relY = event.clientY - rect.top;
      const reading = projectCrosshairCoordinates(
        relX / rect.width,
        relY / rect.height,
        ScanPlaneId.Coronal
      );

      stageEl.dataset.probing = 'true';
      stageEl.style.setProperty('--crosshair-x', `${Math.round(relX)}px`);
      stageEl.style.setProperty('--crosshair-y', `${Math.round(relY)}px`);

      if (crosshairXRef.current) {
        const sign = reading.horizontalMm >= 0 ? '+' : '';
        crosshairXRef.current.textContent = `${sign}${reading.horizontalMm} mm`;
      }
      if (crosshairYRef.current) {
        crosshairYRef.current.textContent = `${reading.verticalMm} mm`;
      }

      // Offset floating hover label 16px from pointer via CSS variables so React re-renders never reset it
      const tooltipEl = tooltipRef.current;
      const tipW = tooltipEl?.offsetWidth || 128;
      const tipH = tooltipEl?.offsetHeight || 28;
      const offset = 16;
      const tx =
        relX + offset + tipW > rect.width - 8
          ? Math.max(8, relX - offset - tipW)
          : relX + offset;
      const ty =
        relY + offset + tipH > rect.height - 8
          ? Math.max(8, relY - offset - tipH)
          : relY + offset;
      stageEl.style.setProperty('--tooltip-x', `${Math.round(tx)}px`);
      stageEl.style.setProperty('--tooltip-y', `${Math.round(ty)}px`);
    },
    [canHover]
  );

  const handleMouseLeave = useCallback(() => {
    const stageEl = stageRef.current;
    if (stageEl) {
      stageEl.dataset.probing = 'false';
    }
  }, []);

  const handleStageClick = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      if (!canHover) {
        if (lockedCategory !== null) {
          setLockedCategory(null);
        }
        return;
      }
      const rect = event.currentTarget.getBoundingClientRect();
      const normY = (event.clientY - rect.top) / rect.height;
      onSelectSliceDepth(Math.round(normY * 100));
    },
    [canHover, lockedCategory, onSelectSliceDepth]
  );

  const renderLifestyleCard = (
    card: LifestyleCardData,
    variant: 'desktop' | 'mobile'
  ) => {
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

    const sizeClass =
      variant === 'mobile'
        ? 'w-[178px] snap-start touch-manipulation'
        : 'w-full md:w-[172px] xl:w-[206px]';

    return (
      <button
        key={`${variant}-${card.category}`}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setLockedCategory((prev) => (prev === card.category ? null : card.category));
        }}
        onMouseEnter={
          variant === 'desktop' ? () => handleHoverCategory(card.category) : undefined
        }
        onMouseLeave={
          variant === 'desktop' ? () => handleHoverCategory(null) : undefined
        }
        aria-pressed={lockedCategory === card.category}
        className={`relative z-20 box-border flex h-[96px] shrink-0 flex-col justify-between overflow-hidden rounded-md border bg-[#0B0F19] px-3.5 py-2.5 text-left transition-[border-color,opacity] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${sizeClass} ${
          isCardActive
            ? 'border-cyan-400/80 opacity-100'
            : isCardDimmed
              ? 'border-slate-800 opacity-45 md:hover:opacity-85'
              : 'border-slate-800 opacity-100 md:hover:border-slate-700'
        }`}
      >
        {/* Static connector anchor port on the edge facing the human body (desktop only) */}
        {variant === 'desktop' && (
          <span
            data-card-anchor={card.category}
            aria-hidden="true"
            className={`pointer-events-none absolute top-1/2 hidden h-2.5 w-2.5 -translate-y-1/2 rounded-full border md:block ${portColorClass} ${
              card.side === 'left' ? '-right-1.5' : '-left-1.5'
            }`}
          />
        )}

        {/* Fixed single-line header */}
        <div className="flex h-5 items-baseline justify-between gap-2 leading-5">
          <span className="truncate text-xs font-semibold tracking-wide text-slate-200 whitespace-nowrap">
            {card.title}
          </span>
          <span className="font-mono text-xs font-semibold tabular-nums text-cyan-300 whitespace-nowrap shrink-0">
            {card.primaryMetric}
          </span>
        </div>

        {/* Fixed single-line secondary metric */}
        <div className="h-4 truncate font-mono text-[11px] leading-4 text-slate-400">
          {card.secondaryMetric}
        </div>

        {/* Fixed-height reserved footer slot with overlaid active system tag (zero layout shift) */}
        <div className="relative h-5 shrink-0 border-t border-slate-800/80 pt-1 font-mono text-[10px] leading-4 tabular-nums">
          {/* Default summary layer */}
          <div
            className="absolute inset-x-0 top-1 flex items-center justify-between gap-2 transition-opacity duration-150"
            style={{
              opacity: matchingSystemEdge ? 0 : 1,
              willChange: 'opacity',
            }}
          >
            <span className="truncate text-slate-500">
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
          </div>

          {/* Focused system tag overlay inside reserved space */}
          <div
            className="absolute inset-x-0 top-1 flex items-center justify-between gap-2 transition-opacity duration-150"
            style={{
              opacity: matchingSystemEdge ? 1 : 0,
              willChange: 'opacity',
            }}
            aria-hidden={!matchingSystemEdge}
          >
            {matchingSystemEdge && (
              <>
                <span className="truncate text-slate-200">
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
            )}
          </div>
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
          className="flex max-w-full items-center gap-1 overflow-x-auto rounded-md bg-[#07090E] p-1 scrollbar-none"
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
                className={`min-h-[44px] min-w-[44px] rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer md:min-h-[34px] md:min-w-0 ${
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
        data-probing="false"
        role="region"
        aria-label="Interactive human body scanner with animated causal pathways from lifestyle inputs."
        onMouseMove={canHover ? handleMouseMove : undefined}
        onMouseLeave={canHover ? handleMouseLeave : undefined}
        onClick={handleStageClick}
        className="scanner-stage scanner-grid relative flex min-h-[500px] flex-1 cursor-default flex-col justify-between overflow-hidden bg-[#070A12] px-4 py-5 sm:px-5 sm:py-6 md:min-h-[520px] md:cursor-crosshair"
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
              willChange: 'transform',
            }}
          >
            <div className="h-px w-full bg-cyan-400/65 shadow-[0_0_12px_rgba(34,211,238,0.45)]" />
          </div>
        </div>

        {/* Memoized Precomputed Animated SVG Causal Connector Overlay (md+ horizontal layout) */}
        <CausalLinksOverlay
          width={anchors.width}
          height={anchors.height}
          paths={computedCausalPaths}
          focusedSystem={focusedSystem}
          activeCategory={activeCategory}
        />

        {/* Separate pointer-events-none floating hover tooltip layer (desktop fine-pointer only) */}
        {canHover && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-30 overflow-hidden"
          >
            <div
              ref={tooltipRef}
              className="scanner-hover-tooltip pointer-events-none absolute left-0 top-0 rounded border bg-[#07090E]/95 px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums whitespace-nowrap shadow-lg transition-opacity duration-150"
              style={{
                opacity: hoveredSystem !== null && hoveredTone ? 1 : 0,
                borderColor: hoveredTone?.outlineStroke ?? '#334155',
                willChange: 'transform, opacity',
                transform:
                  'translate3d(var(--tooltip-x, -999px), var(--tooltip-y, -999px), 0)',
              }}
            >
              {hoveredSystem !== null && hoveredTone && (
                <span className="flex items-center gap-1.5">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${hoveredTone.dotClass}`}
                  />
                  <span className="text-slate-100">
                    {BODY_SYSTEM_LABELS[hoveredSystem]}
                  </span>
                  <span className={hoveredTone.textClass}>
                    {scores[hoveredSystem]}
                  </span>
                </span>
              )}
            </div>
          </div>
        )}

        {/* Top HUD Legend + Reserved Fixed-Height Status Bar (swapping text never moves layout) */}
        <div className="relative z-20 flex flex-col gap-2 pb-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="h-2 w-2 rounded-xs bg-emerald-400" aria-hidden="true" />
              Optimal 75–100 / Positive
            </span>
            <span className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="h-2 w-2 rounded-xs bg-amber-400" aria-hidden="true" />
              Moderate 55–74 / Strain
            </span>
            <span className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="h-2 w-2 rounded-xs bg-rose-400" aria-hidden="true" />
              Strained 0–54 / Heavy
            </span>
          </div>

          <div className="relative h-6 w-full shrink-0 overflow-hidden rounded border border-slate-800/70 bg-[#07090E]/80 px-2.5 font-mono text-xs leading-6 tabular-nums">
            <div
              className="absolute inset-x-2.5 inset-y-0 flex items-center truncate text-slate-400 transition-opacity duration-150"
              style={{
                opacity: focusedSystem || activeCategoryCard ? 0 : 1,
                willChange: 'opacity',
              }}
            >
              {canHover
                ? 'Click a body layer or lifestyle card to highlight causal paths'
                : 'Tap a body zone to inspect · Swipe lifestyle cards below'}
            </div>
            <div
              className="absolute inset-x-2.5 inset-y-0 flex items-center truncate text-cyan-300 transition-opacity duration-150"
              style={{
                opacity: !focusedSystem && activeCategoryCard ? 1 : 0,
                willChange: 'opacity',
              }}
            >
              {!focusedSystem && activeCategoryCard && (
                <span>
                  {activeCategoryCard.title}: {activeCategoryCard.primaryMetric} ·{' '}
                  {highlightedSystemsByCard?.size ?? 0} linked{' '}
                  {(highlightedSystemsByCard?.size ?? 0) === 1 ? 'system' : 'systems'}
                </span>
              )}
            </div>
            <div
              className="absolute inset-x-2.5 inset-y-0 flex items-center truncate transition-opacity duration-150"
              style={{
                opacity: focusedSystem ? 1 : 0,
                willChange: 'opacity',
              }}
            >
              {focusedSystem && inspectedTone && inspectedScore !== null && (
                <span className={inspectedTone.textClass}>
                  {BODY_SYSTEM_LABELS[focusedSystem]}: {inspectedScore} / 100 · {inspectedTone.label}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Responsive Scanner Stage: Mobile stacks body on top + horizontal swipeable cards below; Desktop keeps 3-column flanking layout */}
        <div className="my-auto flex flex-col gap-4 md:grid md:grid-cols-[172px_minmax(210px,1fr)_172px] md:items-center md:gap-3 xl:grid-cols-[206px_minmax(250px,1fr)_206px] xl:gap-5">
          {/* Desktop Left Lifestyle Input Cards: Sleep, Food, Movement */}
          <div className="relative z-20 hidden md:flex md:flex-col md:gap-4">
            {leftCards.map((card) => renderLifestyleCard(card, 'desktop'))}
          </div>

          {/* Center Interactive 6-System Human Body SVG */}
          <div className="flex flex-col items-center justify-center py-1 md:py-0">
            <InteractiveBodySvg
              dayKey={redrawKey}
              scores={scores}
              selectedSystem={selectedSystem}
              hoveredSystem={hoveredSystem}
              highlightedSystems={highlightedSystemsByCard}
              canHover={canHover}
              onSelectSystem={onSelectSystem}
              onHoverSystem={onHoverSystem}
            />
          </div>

          {/* Mobile Horizontal Swipeable Lifestyle Cards Row (< 768px) */}
          <div
            role="region"
            aria-label="Swipeable lifestyle impact cards"
            onClick={(e) => e.stopPropagation()}
            className="relative z-20 -mx-1 flex flex-nowrap gap-3 overflow-x-auto px-1 pb-1 snap-x snap-mandatory scrollbar-none md:hidden"
          >
            {lifestyleCards.map((card) => renderLifestyleCard(card, 'mobile'))}
          </div>

          {/* Desktop Right Lifestyle Input Cards: Screen Time, Stress */}
          <div className="relative z-20 hidden md:flex md:flex-col md:gap-4">
            {rightCards.map((card) => renderLifestyleCard(card, 'desktop'))}
          </div>
        </div>

        {/* Bottom Crosshair & Elevation Readout (ref-driven, zero React state updates) */}
        <div className="relative z-20 flex h-5 items-end justify-between gap-4 pt-3 font-mono text-[11px] tabular-nums">
          <div className="relative h-4 flex-1 text-slate-300">
            <div className="crosshair-readout-active absolute inset-y-0 left-0 flex items-center gap-3 opacity-0 transition-opacity duration-100">
              <span>
                X:{' '}
                <strong
                  ref={crosshairXRef}
                  className="font-medium text-cyan-300"
                >
                  +0 mm
                </strong>
              </span>
              <span>
                Y:{' '}
                <strong
                  ref={crosshairYRef}
                  className="font-medium text-cyan-300"
                >
                  0 mm
                </strong>
              </span>
            </div>

            <span className="crosshair-readout-idle absolute inset-y-0 left-0 flex items-center truncate text-slate-500 transition-opacity duration-100">
              {isScanning
                ? 'Automated sweep running'
                : canHover
                  ? 'Hover grid to probe coordinates'
                  : 'Tap body zone for details'}
            </span>
          </div>

          <div className="shrink-0 whitespace-nowrap text-right">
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
