import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type RefObject,
} from 'react';
import { ChevronRight, ScanFace } from 'lucide-react';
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
  compareFaceScanWithDay,
  FaceScanResult,
} from '../utils/faceScanTwinCompare';
import { SYSTEM_ICON_ITEMS } from './CalibrationSidebar';
import {
  getScoreVisualTone,
  InteractiveBodySvg,
  ProjectedHotspotMap,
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
  faceScanResult: FaceScanResult | null;
  onSelectDay: (index: number) => void;
  onSelectSystem: (system: BodySystemId | 'all') => void;
  onHoverSystem: (system: BodySystemId | null) => void;
  onSelectSliceDepth: (depth: number) => void;
  onOpenFaceScan: () => void;
}

interface AnchorPoint {
  x: number;
  y: number;
}

interface MeasuredAnchors {
  width: number;
  height: number;
  bodyCanvasOffset: AnchorPoint;
  cards: Partial<Record<LifestyleCategory, AnchorPoint>>;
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
  targetVisibility: number;
}

/**
 * Builds a smooth Bezier curve flowing gracefully from a top lifestyle card
 * connector dot down into the live projected 3D organ hotspot.
 */
function buildCausalCurveGeometry(
  start: AnchorPoint,
  end: AnchorPoint,
  edgeIndex: number
): {
  pathData: string;
  endX: number;
  endY: number;
  midX: number;
  midY: number;
} {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const subtleSpread = ((edgeIndex % 3) - 1) * 14;

  const cx1 = start.x + dx * 0.14 + subtleSpread;
  const cy1 = start.y + Math.max(46, dy * 0.42);
  const cx2 = end.x - dx * 0.16;
  const cy2 = end.y - Math.max(36, dy * 0.34);

  const pathData = `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} C ${cx1.toFixed(1)} ${cy1.toFixed(1)}, ${cx2.toFixed(1)} ${cy2.toFixed(1)}, ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
  const midX = 0.125 * start.x + 0.375 * cx1 + 0.375 * cx2 + 0.125 * end.x;
  const midY = 0.125 * start.y + 0.375 * cy1 + 0.375 * cy2 + 0.125 * end.y;

  return {
    pathData,
    endX: end.x,
    endY: end.y,
    midX,
    midY,
  };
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
    Math.abs(prev.bodyCanvasOffset.x - next.bodyCanvasOffset.x) <= 0.5 &&
    Math.abs(prev.bodyCanvasOffset.y - next.bodyCanvasOffset.y) <= 0.5 &&
    areAnchorMapsEqual(prev.cards, next.cards)
  );
}

interface CausalLinksOverlayProps {
  svgRef: RefObject<SVGSVGElement | null>;
  width: number;
  height: number;
  paths: ComputedCausalPath[];
  focusedSystem: BodySystemId | null;
  activeCategory: LifestyleCategory | null;
}

const CausalLinksOverlay = memo(function CausalLinksOverlay({
  svgRef,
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
      ref={svgRef}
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

        const visFactor = 0.22 + 0.78 * item.targetVisibility;

        return (
          <g
            key={item.key}
            data-causal-edge-group={item.key}
            style={{
              opacity: hasFocusContext ? (isEdgeHighlighted ? 1 : 0.06) : 0.28,
              willChange: 'opacity',
              transition: 'opacity 180ms ease-out',
            }}
          >
            <g data-causal-vis={item.key} opacity={visFactor}>
              <path
                data-causal-glow={item.key}
                d={item.pathData}
                fill="none"
                stroke={item.strokeColor}
                strokeWidth="3.2"
                filter="url(#causal-line-glow)"
                style={{
                  opacity: isEdgeHighlighted ? 0.3 : 0,
                  willChange: 'opacity',
                  transition: 'opacity 180ms ease-out',
                }}
              />

              <path
                data-causal-main={item.key}
                d={item.pathData}
                fill="none"
                stroke={item.strokeColor}
                strokeWidth={isEdgeHighlighted ? '2.1' : '1.3'}
                strokeLinecap="round"
                className={
                  isEdgeHighlighted
                    ? 'causal-line-flow-active'
                    : 'causal-line-flow'
                }
              />

              <circle
                data-causal-end={item.key}
                cx={item.endX}
                cy={item.endY}
                r={isEdgeHighlighted ? '4' : '2.2'}
                fill="#060B18"
                stroke={item.strokeColor}
                strokeWidth={isEdgeHighlighted ? '2' : '1.3'}
              />

              <g
                data-causal-mid={item.key}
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
                  fill="#060D1E"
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
  faceScanResult,
  onSelectDay,
  onSelectSystem,
  onHoverSystem,
  onSelectSliceDepth,
  onOpenFaceScan,
}: ScannerViewportProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const causalSvgRef = useRef<SVGSVGElement | null>(null);
  const crosshairXRef = useRef<HTMLElement | null>(null);
  const crosshairYRef = useRef<HTMLElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const categoryHoverTimerRef = useRef<number | null>(null);
  const projectedHotspotsRef = useRef<ProjectedHotspotMap | null>(null);

  const [hoveredCategory, setHoveredCategory] = useState<LifestyleCategory | null>(null);
  const [lockedCategory, setLockedCategory] = useState<LifestyleCategory | null>(null);
  const [hasInitialHotspots, setHasInitialHotspots] = useState<boolean>(false);
  const [anchors, setAnchors] = useState<MeasuredAnchors>({
    width: 0,
    height: 0,
    bodyCanvasOffset: { x: 0, y: 0 },
    cards: {},
  });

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
  const causalEdges = useMemo(
    () => aggregateCausalEdges(causalLinks),
    [causalLinks]
  );

  const activeCategory = hoveredCategory ?? lockedCategory;
  const focusedSystem: BodySystemId | null =
    hoveredSystem ?? (selectedSystem !== 'all' ? selectedSystem : null);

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

    const cardEls = stageEl.querySelectorAll<HTMLElement>('[data-card-anchor]');
    cardEls.forEach((el) => {
      const key = el.dataset.cardAnchor as LifestyleCategory | undefined;
      if (!key) {
        return;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        return;
      }
      nextCards[key] = {
        x: rect.left - stageRect.left + rect.width / 2,
        y: rect.top - stageRect.top + rect.height / 2,
      };
    });

    const canvasEl = stageEl.querySelector<HTMLElement>('[data-body-3d-canvas]');
    const canvasRect = canvasEl?.getBoundingClientRect();
    const bodyCanvasOffset: AnchorPoint = canvasRect
      ? {
          x: canvasRect.left - stageRect.left,
          y: canvasRect.top - stageRect.top,
        }
      : { x: 0, y: 0 };

    const measured: MeasuredAnchors = {
      width: stageRect.width,
      height: stageRect.height,
      bodyCanvasOffset,
      cards: nextCards,
    };

    setAnchors((prev) =>
      areMeasuredAnchorsEqual(prev, measured) ? prev : measured
    );
  }, []);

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

  const anchorsRef = useRef(anchors);
  const causalEdgesRef = useRef(causalEdges);
  anchorsRef.current = anchors;
  causalEdgesRef.current = causalEdges;

  const handleHotspotsProjected = useCallback((projected: ProjectedHotspotMap) => {
    const isFirst = projectedHotspotsRef.current === null;
    projectedHotspotsRef.current = projected;
    if (isFirst) {
      setHasInitialHotspots(true);
      return;
    }

    const svgEl = causalSvgRef.current;
    const currentAnchors = anchorsRef.current;
    if (!svgEl || currentAnchors.width <= 0) {
      return;
    }

    const { bodyCanvasOffset, cards } = currentAnchors;
    const edges = causalEdgesRef.current;

    for (let i = 0; i < edges.length; i++) {
      const edge = edges[i];
      const start = cards[edge.category];
      const hotspot = projected[edge.system];
      if (!start || !hotspot) {
        continue;
      }

      const end: AnchorPoint = {
        x: bodyCanvasOffset.x + hotspot.x,
        y: bodyCanvasOffset.y + hotspot.y,
      };
      const geom = buildCausalCurveGeometry(start, end, i);
      const key = `${edge.category}-${edge.system}`;

      const glowPath = svgEl.querySelector<SVGPathElement>(
        `[data-causal-glow="${key}"]`
      );
      const mainPath = svgEl.querySelector<SVGPathElement>(
        `[data-causal-main="${key}"]`
      );
      const endCircle = svgEl.querySelector<SVGCircleElement>(
        `[data-causal-end="${key}"]`
      );
      const midGroup = svgEl.querySelector<SVGGElement>(
        `[data-causal-mid="${key}"]`
      );
      const visGroup = svgEl.querySelector<SVGGElement>(
        `[data-causal-vis="${key}"]`
      );

      if (glowPath) {
        glowPath.setAttribute('d', geom.pathData);
      }
      if (mainPath) {
        mainPath.setAttribute('d', geom.pathData);
      }
      if (endCircle) {
        endCircle.setAttribute('cx', geom.endX.toFixed(1));
        endCircle.setAttribute('cy', geom.endY.toFixed(1));
      }
      if (midGroup) {
        midGroup.setAttribute(
          'transform',
          `translate(${geom.midX.toFixed(1)}, ${geom.midY.toFixed(1)})`
        );
      }
      if (visGroup) {
        const visFactor = 0.22 + 0.78 * hotspot.visibility;
        visGroup.setAttribute('opacity', visFactor.toFixed(2));
      }
    }
  }, []);

  const computedCausalPaths = useMemo<ComputedCausalPath[]>(() => {
    const projected = projectedHotspotsRef.current;
    if (anchors.width <= 0 || anchors.height <= 0 || !projected || !hasInitialHotspots) {
      return [];
    }

    const result: ComputedCausalPath[] = [];

    causalEdges.forEach((edge, edgeIndex) => {
      const start = anchors.cards[edge.category];
      const hotspot = projected[edge.system];

      if (!start || !hotspot) {
        return;
      }

      const end: AnchorPoint = {
        x: anchors.bodyCanvasOffset.x + hotspot.x,
        y: anchors.bodyCanvasOffset.y + hotspot.y,
      };
      const geom = buildCausalCurveGeometry(start, end, edgeIndex);

      result.push({
        key: `${edge.category}-${edge.system}`,
        category: edge.category,
        system: edge.system,
        netDelta: edge.netDelta,
        strokeColor: getEdgeStrokeColor(edge.netDelta),
        pathData: geom.pathData,
        endX: geom.endX,
        endY: geom.endY,
        midX: geom.midX,
        midY: geom.midY,
        targetVisibility: hotspot.visibility,
      });
    });

    return result;
  }, [anchors, causalEdges, hasInitialHotspots]);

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

  const faceScanComparison = useMemo(() => {
    if (
      !faceScanResult ||
      !faceScanResult.faceDetected ||
      faceScanResult.imageQuality !== 'good'
    ) {
      return null;
    }
    return compareFaceScanWithDay(faceScanResult, selectedDay);
  }, [faceScanResult, selectedDay]);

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
        ? 'w-[168px] h-[82px] snap-start touch-manipulation'
        : 'w-full h-[76px]';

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
        className={`relative z-20 box-border flex shrink-0 flex-col justify-between overflow-visible rounded-lg border bg-[#081227]/95 px-2.5 py-2 text-left transition-[border-color,opacity] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${sizeClass} ${
          isCardActive
            ? 'border-cyan-400/85 opacity-100 shadow-[0_0_16px_rgba(34,211,238,0.16)]'
            : isCardDimmed
              ? 'border-slate-800/80 opacity-45 md:hover:opacity-85'
              : 'border-cyan-500/20 opacity-100 md:hover:border-cyan-400/50'
        }`}
      >
        {/* Bottom-center connector anchor port facing down toward the 3D hologram */}
        {variant === 'desktop' && (
          <span
            data-card-anchor={card.category}
            aria-hidden="true"
            className={`pointer-events-none absolute -bottom-1.5 left-1/2 hidden h-2.5 w-2.5 -translate-x-1/2 rounded-full border md:block ${portColorClass}`}
          />
        )}

        <div className="flex h-4 items-baseline justify-between gap-1.5 leading-4">
          <span className="truncate text-[11px] font-semibold tracking-wide text-slate-200 whitespace-nowrap">
            {card.title}
          </span>
          <span className="font-mono text-[11px] font-semibold tabular-nums text-cyan-300 whitespace-nowrap shrink-0">
            {card.primaryMetric}
          </span>
        </div>

        <div className="h-3.5 truncate font-mono text-[10px] leading-3.5 text-slate-400">
          {card.secondaryMetric}
        </div>

        <div className="relative h-4 shrink-0 border-t border-cyan-500/15 pt-0.5 font-mono text-[10px] leading-3.5 tabular-nums">
          <div
            className="absolute inset-x-0 top-0.5 flex items-center justify-between gap-1 transition-opacity duration-150"
            style={{
              opacity: matchingSystemEdge ? 0 : 1,
              willChange: 'opacity',
            }}
          >
            <span className="truncate text-slate-500">
              {cardEdges.length} {cardEdges.length === 1 ? 'link' : 'links'}
            </span>
            {cardEdges.length > 0 && (
              <span className={totalNet < 0 ? 'text-amber-300' : 'text-emerald-400'}>
                {totalNet >= 0 ? `+${totalNet}` : totalNet}
              </span>
            )}
          </div>

          <div
            className="absolute inset-x-0 top-0.5 flex items-center justify-between gap-1 transition-opacity duration-150"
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

  const renderVisualCueCard = (variant: 'desktop' | 'mobile') => {
    const sizeClass =
      variant === 'mobile'
        ? 'w-[168px] h-[82px] snap-start touch-manipulation'
        : 'w-full h-[76px]';

    const hasResult = faceScanResult !== null && faceScanComparison !== null;
    const tiredTone = hasResult
      ? faceScanResult.overallTiredness > 65
        ? 'text-rose-400'
        : faceScanResult.overallTiredness > 35
          ? 'text-amber-300'
          : 'text-emerald-400'
      : 'text-cyan-300';

    return (
      <button
        key={`${variant}-visual-cue`}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onOpenFaceScan();
        }}
        className={`relative z-20 box-border flex shrink-0 flex-col justify-between overflow-hidden rounded-lg border bg-[#081227]/95 px-2.5 py-2 text-left transition-[border-color,opacity] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${sizeClass} ${
          hasResult
            ? 'border-cyan-400/55 hover:border-cyan-300'
            : 'border-dashed border-cyan-500/35 hover:border-cyan-400/80'
        }`}
      >
        <div className="flex h-4 items-baseline justify-between gap-1.5 leading-4">
          <span className="truncate text-[11px] font-semibold tracking-wide text-slate-200 whitespace-nowrap">
            Visual cue
          </span>
          <span
            className={`font-mono text-[11px] font-semibold tabular-nums whitespace-nowrap shrink-0 ${tiredTone}`}
          >
            {hasResult ? `Tired ${faceScanResult.overallTiredness}` : 'Scan'}
          </span>
        </div>

        <div className="h-3.5 truncate font-mono text-[10px] leading-3.5 text-slate-400">
          {hasResult
            ? `Stress ${faceScanResult.overallStress} · ${faceScanComparison.shortTag}`
            : 'Face tiredness check'}
        </div>

        <div className="flex h-4 shrink-0 items-center justify-between gap-1 border-t border-cyan-500/15 pt-0.5 font-mono text-[10px] leading-3.5 tabular-nums">
          <span className="truncate text-slate-500">
            {hasResult ? 'Estimate' : 'Not stored'}
          </span>
          <span className="shrink-0 text-cyan-300">
            {hasResult ? 'View' : 'Open'}
          </span>
        </div>
      </button>
    );
  };

  return (
    <section
      id="scanner"
      aria-label="Interactive human digital twin scanner"
      className="order-1 flex flex-1 flex-col rounded-xl border border-cyan-500/25 bg-[#070E20] shadow-[0_0_40px_rgba(8,47,73,0.22)] lg:order-none"
    >
      {/* Top Viewport Header, Face Scan Trigger & Quick 7-Day Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cyan-500/20 px-5 py-4">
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

        <div className="flex max-w-full flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenFaceScan}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-cyan-400/50 bg-cyan-500/12 px-3 py-1.5 text-xs font-semibold text-cyan-200 whitespace-nowrap shrink-0 transition-colors duration-150 hover:border-cyan-300 hover:bg-cyan-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer md:min-h-[34px]"
          >
            <ScanFace className="h-4 w-4 shrink-0 text-cyan-300" aria-hidden="true" />
            <span>{faceScanResult ? 'Face Scan Result' : 'Face Scan'}</span>
          </button>

          <div
            role="tablist"
            aria-label="Quick day selector"
            className="flex max-w-full items-center gap-1 overflow-x-auto rounded-md border border-cyan-500/20 bg-[#050B18] p-1 scrollbar-none"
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
                      ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-inset ring-cyan-400/40'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {day.dayShort}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Interactive Dark-Blue Neon Holographic Scanner Stage */}
      <div
        ref={stageRef}
        data-probing="false"
        role="region"
        aria-label="Interactive holographic human body scanner with glowing organ zones, system buttons and causal pathways."
        onMouseMove={canHover ? handleMouseMove : undefined}
        onMouseLeave={canHover ? handleMouseLeave : undefined}
        onClick={handleStageClick}
        className="scanner-stage scanner-grid relative flex min-h-[540px] flex-1 cursor-default flex-col justify-between overflow-hidden bg-[#050B18] px-4 py-4 sm:px-5 sm:py-5 md:cursor-crosshair"
      >
        <div className="scanner-grid-fine pointer-events-none absolute inset-0 opacity-50" />

        {/* Neon blue corner calibration brackets */}
        <div className="pointer-events-none absolute left-3 top-3 h-4 w-4 border-l border-t border-cyan-400/60" />
        <div className="pointer-events-none absolute right-3 top-3 h-4 w-4 border-r border-t border-cyan-400/60" />
        <div className="pointer-events-none absolute bottom-3 left-3 h-4 w-4 border-b border-l border-cyan-400/60" />
        <div className="pointer-events-none absolute bottom-3 right-3 h-4 w-4 border-b border-r border-cyan-400/60" />

        {/* Dynamic Horizontal Scan Beam */}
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
            <div className="h-px w-full bg-cyan-400/55 shadow-[0_0_12px_rgba(34,211,238,0.45)]" />
          </div>
        </div>

        {/* Live 60fps Imperative SVG Causal Connector Overlay (md+) */}
        <CausalLinksOverlay
          svgRef={causalSvgRef}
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
              className="scanner-hover-tooltip pointer-events-none absolute left-0 top-0 rounded border bg-[#060D1E]/95 px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums whitespace-nowrap shadow-lg transition-opacity duration-150"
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

        {/* Top Reserved Status Bar & Desktop Lifestyle Drivers Row (anchors for curved causal lines) */}
        <div className="relative z-20 flex flex-col gap-2.5">
          <div className="relative h-6 w-full shrink-0 overflow-hidden rounded border border-cyan-500/20 bg-[#060D1E]/90 px-2.5 font-mono text-xs leading-6 tabular-nums">
            <div
              className="absolute inset-x-2.5 inset-y-0 flex items-center truncate text-slate-400 transition-opacity duration-150"
              style={{
                opacity: focusedSystem || activeCategoryCard ? 0 : 1,
                willChange: 'opacity',
              }}
            >
              {canHover
                ? 'Drag figure to tilt · Scroll to zoom · Click an organ zone or right system button'
                : 'Drag to tilt · Pinch to zoom · Tap an organ zone or system button'}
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

          {/* Desktop Lifestyle Input Cards + Visual Cue (causal lines drop cleanly to the 3D hotspots) */}
          <div className="hidden md:grid md:grid-cols-6 md:gap-2">
            {lifestyleCards.map((card) => renderLifestyleCard(card, 'desktop'))}
            {renderVisualCueCard('desktop')}
          </div>
        </div>

        {/* Center Holographic Body on Glowing Platform + Right Column of Six System Buttons */}
        <div className="my-auto flex flex-col gap-5 py-2 lg:grid lg:grid-cols-[minmax(0,1fr)_220px] lg:items-center lg:gap-5 xl:grid-cols-[minmax(0,1fr)_236px]">
          {/* Center Stage: Anatomical Figure on Glowing Circular Platform with Scanner Rings + Bottom Control Bar */}
          <div className="relative z-10 flex flex-col items-center justify-center">
            <InteractiveBodySvg
              scores={scores}
              selectedSystem={selectedSystem}
              hoveredSystem={hoveredSystem}
              highlightedSystems={highlightedSystemsByCard}
              canHover={canHover}
              sliceDepthPercent={sliceDepthPercent}
              isScanning={isScanning}
              onSelectSystem={onSelectSystem}
              onHoverSystem={onHoverSystem}
              onHotspotsProjected={handleHotspotsProjected}
            />
          </div>

          {/* Right Column: Six System Buttons (Neural, Cardio, Respiratory, Muscular, Skeletal, Digestive) with Icons & Arrows */}
          <div
            role="group"
            aria-label="Select body system to highlight organ and view details"
            onClick={(e) => e.stopPropagation()}
            className="relative z-20 grid grid-cols-2 gap-2.5 lg:flex lg:flex-col lg:gap-2.5"
          >
            {SYSTEM_ICON_ITEMS.map(({ id, shortDesc, icon: Icon }) => {
              const score = scores[id];
              const tone = getScoreVisualTone(score);
              const isSelected = selectedSystem === id;
              const isLinkedToCard = Boolean(highlightedSystemsByCard?.has(id));

              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelectSystem(isSelected ? 'all' : id)}
                  onMouseEnter={canHover ? () => onHoverSystem(id) : undefined}
                  onMouseLeave={canHover ? () => onHoverSystem(null) : undefined}
                  className={`group flex min-h-[54px] w-full items-center justify-between gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer ${
                    isSelected
                      ? 'border-cyan-400 bg-cyan-500/18 shadow-[0_0_20px_rgba(34,211,238,0.24)]'
                      : isLinkedToCard
                        ? 'border-cyan-400/60 bg-[#0A1833]'
                        : 'border-cyan-500/25 bg-[#081227]/90 hover:border-cyan-400/60 hover:bg-[#0B1A38]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        isSelected
                          ? 'border-cyan-300/80 bg-cyan-400/20 text-cyan-200'
                          : 'border-cyan-500/25 bg-[#050C1D] text-cyan-300 group-hover:border-cyan-400/50'
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden={true} />
                    </span>

                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-slate-100">
                        {BODY_SYSTEM_LABELS[id]}
                      </div>
                      <div className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums">
                        <span className={tone.textClass}>{score}</span>
                        <span className="truncate text-slate-500 font-sans text-[10px]">
                          {shortDesc}
                        </span>
                      </div>
                    </div>
                  </div>

                  <ChevronRight
                    className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
                      isSelected
                        ? 'translate-x-0.5 text-cyan-300'
                        : 'text-cyan-400/60 group-hover:translate-x-0.5 group-hover:text-cyan-300'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>

          {/* Mobile Horizontal Swipeable Lifestyle Cards + Visual Cue Row (< 768px) */}
          <div
            role="region"
            aria-label="Swipeable lifestyle impact cards"
            onClick={(e) => e.stopPropagation()}
            className="relative z-20 -mx-1 flex flex-nowrap gap-2.5 overflow-x-auto px-1 pb-1 snap-x snap-mandatory scrollbar-none md:hidden"
          >
            {lifestyleCards.map((card) => renderLifestyleCard(card, 'mobile'))}
            {renderVisualCueCard('mobile')}
          </div>
        </div>

        {/* Visual Cue Comparison Strip (shown only after a valid Face Scan; engine scores unchanged) */}
        {faceScanResult && faceScanComparison && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative z-20 mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-cyan-400/35 bg-[#060D1E]/95 px-3 py-2 text-xs"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2 text-slate-200">
              <ScanFace className="h-4 w-4 shrink-0 text-cyan-300" aria-hidden="true" />
              <span className="leading-snug">
                <strong className="font-semibold text-cyan-200">Visual cue:</strong>{' '}
                {faceScanComparison.sentence}
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenFaceScan}
              className="shrink-0 font-mono text-[11px] font-medium text-cyan-300 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer"
            >
              Details / Retake
            </button>
          </div>
        )}

        {/* Bottom Crosshair & Elevation Readout */}
        <div className="relative z-20 flex h-5 items-end justify-between gap-4 pt-2 font-mono text-[11px] tabular-nums">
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
                  ? 'Drag to tilt up to 25° · Scroll to zoom'
                  : 'Drag to tilt · Pinch to zoom'}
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
      <div className="grid grid-cols-1 divide-y divide-cyan-500/15 border-t border-cyan-500/20 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-400">Selected System</div>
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
              ? 'Click any right button or organ zone on the body to open details.'
              : 'Glowing organ area and highlighting driving causal lines.'}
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
