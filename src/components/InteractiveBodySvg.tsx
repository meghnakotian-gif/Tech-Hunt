import {
  memo,
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  BODY_SYSTEM_LABELS,
  BodySystemId,
  SystemScores,
} from '../engine/systemScoringEngine';

const ANATOMY_BODY_IMAGE_SRC =
  '/assets/aistudio/Screenshot_2026-12-07_153307_ed25e0c9.png';

const MAX_TILT_DEG = 25;
const MIN_ZOOM = 0.85;
const MAX_ZOOM = 1.85;
const TILT_STEP_DEG = 8;
const DRAG_SENSITIVITY_DEG_PER_PX = 0.16;
const CLICK_DRAG_THRESHOLD_PX = 6;

// Source image is 370x607 with the body's vertical midline at x = 211.5 (57.16%).
// Shifting the 370x607 figure+SVG frame left by 7.16% centers the figure's spine and
// feet directly above the circular platform and aligns the 3D rotateY pivot to the spine.
const FIGURE_CENTER_OFFSET_X = '-7.16%';

export interface ScoreVisualTone {
  label: 'Optimal' | 'Moderate' | 'Strained';
  isStrained: boolean;
  stroke: string;
  outlineStroke: string;
  fill: string;
  glowColor: string;
  ambientOpacity: number;
  activeOpacity: number;
  textClass: string;
  dotClass: string;
}

export function getScoreVisualTone(score: number): ScoreVisualTone {
  if (score >= 75) {
    return {
      label: 'Optimal',
      isStrained: false,
      stroke: '#10B981',
      outlineStroke: '#34D399',
      fill: 'rgba(16, 185, 129, 0.42)',
      glowColor: '#10B981',
      ambientOpacity: 0.4,
      activeOpacity: 0.78,
      textClass: 'text-emerald-400',
      dotClass: 'bg-emerald-400',
    };
  }
  if (score >= 55) {
    return {
      label: 'Moderate',
      isStrained: false,
      stroke: '#F59E0B',
      outlineStroke: '#FBBF24',
      fill: 'rgba(245, 158, 11, 0.45)',
      glowColor: '#F59E0B',
      ambientOpacity: 0.46,
      activeOpacity: 0.82,
      textClass: 'text-amber-400',
      dotClass: 'bg-amber-400',
    };
  }
  return {
    label: 'Strained',
    isStrained: true,
    stroke: '#FB3765',
    outlineStroke: '#FDA4AF',
    fill: 'rgba(251, 55, 101, 0.56)',
    glowColor: '#FB3765',
    ambientOpacity: 0.56,
    activeOpacity: 0.88,
    textClass: 'text-rose-400 drop-shadow-[0_0_8px_rgba(251,55,101,0.45)]',
    dotClass: 'bg-rose-400',
  };
}

export interface ProjectedHotspot {
  x: number;
  y: number;
  visible: boolean;
  visibility: number;
}

export type ProjectedHotspotMap = Record<BodySystemId, ProjectedHotspot>;

export interface InteractiveBodySvgProps {
  scores: SystemScores;
  selectedSystem: BodySystemId | 'all';
  hoveredSystem: BodySystemId | null;
  highlightedSystems?: Set<BodySystemId> | null;
  canHover?: boolean;
  sliceDepthPercent?: number;
  isScanning?: boolean;
  onSelectSystem: (system: BodySystemId | 'all') => void;
  onHoverSystem: (system: BodySystemId | null) => void;
  onHotspotsProjected?: (hotspots: ProjectedHotspotMap) => void;
}

interface OrganAnchorSpec {
  id: BodySystemId;
  x: number;
  y: number;
}

// Anatomical anchor points in 370x607 image coordinates (body midline x = 211.5)
const ORGAN_ANCHORS: OrganAnchorSpec[] = [
  { id: BodySystemId.Neural, x: 211.5, y: 53 },
  { id: BodySystemId.Respiratory, x: 187, y: 158 },
  { id: BodySystemId.Cardio, x: 220, y: 168 },
  { id: BodySystemId.Digestive, x: 211.5, y: 235 },
  { id: BodySystemId.Skeletal, x: 211.5, y: 294 },
  { id: BodySystemId.Muscular, x: 173, y: 378 },
];

interface ZoneCalloutSpec {
  anchorX: number;
  anchorY: number;
  boxX: number;
  boxY: number;
  boxWidth: number;
  align: 'left' | 'right';
}

const ZONE_CALLOUTS: Record<BodySystemId, ZoneCalloutSpec> = {
  [BodySystemId.Neural]: {
    anchorX: 234,
    anchorY: 53,
    boxX: 256,
    boxY: 41,
    boxWidth: 96,
    align: 'right',
  },
  [BodySystemId.Respiratory]: {
    anchorX: 171,
    anchorY: 158,
    boxX: 38,
    boxY: 146,
    boxWidth: 112,
    align: 'left',
  },
  [BodySystemId.Cardio]: {
    anchorX: 235,
    anchorY: 168,
    boxX: 258,
    boxY: 156,
    boxWidth: 96,
    align: 'right',
  },
  [BodySystemId.Digestive]: {
    anchorX: 247,
    anchorY: 235,
    boxX: 262,
    boxY: 223,
    boxWidth: 102,
    align: 'right',
  },
  [BodySystemId.Skeletal]: {
    anchorX: 180,
    anchorY: 294,
    boxX: 46,
    boxY: 282,
    boxWidth: 102,
    align: 'left',
  },
  [BodySystemId.Muscular]: {
    anchorX: 258,
    anchorY: 378,
    boxX: 266,
    boxY: 366,
    boxWidth: 98,
    align: 'right',
  },
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

interface OrganGlowLayerProps {
  opacity: number;
  haloOpacity: number;
  isStrained: boolean;
  animationDelay: string;
  shapes: ReactNode;
}

/**
 * Purely visual soft organ glow overlay with mix-blend-mode: screen so the
 * underlying blue anatomy and organs remain clearly visible at all times.
 */
function OrganGlowLayer({
  opacity,
  haloOpacity,
  isStrained,
  animationDelay,
  shapes,
}: OrganGlowLayerProps) {
  return (
    <g
      className="system-glow-layer pointer-events-none"
      style={{
        opacity,
        mixBlendMode: 'screen',
      }}
    >
      <g
        className="system-glow-layer pointer-events-none"
        style={{ opacity: haloOpacity }}
        filter="url(#organ-glow-halo)"
      >
        {shapes}
      </g>

      <g
        className={
          isStrained
            ? 'system-layer-strained-pulse pointer-events-none'
            : 'system-layer-pulse pointer-events-none'
        }
        style={{ animationDelay }}
        filter="url(#organ-glow-core)"
      >
        {shapes}
      </g>
    </g>
  );
}

export const InteractiveBodySvg = memo(function InteractiveBodySvg({
  scores,
  selectedSystem,
  hoveredSystem,
  highlightedSystems = null,
  canHover = true,
  sliceDepthPercent = 45,
  isScanning = false,
  onSelectSystem,
  onHoverSystem,
  onHotspotsProjected,
}: InteractiveBodySvgProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const tiltWrapperRef = useRef<HTMLDivElement | null>(null);
  const ringsBackRef = useRef<HTMLDivElement | null>(null);
  const ringsFrontRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const onHotspotsProjectedRef = useRef(onHotspotsProjected);
  onHotspotsProjectedRef.current = onHotspotsProjected;

  const [autoTilt, setAutoTilt] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const autoTiltRef = useRef(autoTilt);
  autoTiltRef.current = autoTilt;

  // Imperative 60fps view state (zero React re-renders during drag/zoom/sway)
  const viewStateRef = useRef({
    currentTilt: 0,
    targetTilt: 0,
    currentZoom: 1,
    targetZoom: 1,
    swayPhase: 0,
    lastEmittedTilt: Number.NaN,
    lastEmittedZoom: Number.NaN,
    forceEmit: true,
  });

  // Pointer drag state
  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    startTilt: number;
    movedDistance: number;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startTilt: 0,
    movedDistance: 0,
  });

  // Two-finger touch pinch zoom state
  const pinchRef = useRef<{
    active: boolean;
    initialDist: number;
    initialZoom: number;
  }>({
    active: false,
    initialDist: 0,
    initialZoom: 1,
  });

  const emitProjectedHotspots = useCallback(() => {
    const cb = onHotspotsProjectedRef.current;
    const viewportEl = viewportRef.current;
    const svgEl = svgRef.current;
    if (!cb || !viewportEl || !svgEl) {
      return;
    }

    const viewportRect = viewportEl.getBoundingClientRect();
    if (viewportRect.width <= 0 || viewportRect.height <= 0) {
      return;
    }

    const projected = {} as ProjectedHotspotMap;
    for (const anchor of ORGAN_ANCHORS) {
      const el = svgEl.querySelector<SVGCircleElement>(
        `[data-zone-anchor="${anchor.id}"]`
      );
      if (el) {
        const rect = el.getBoundingClientRect();
        projected[anchor.id] = {
          x: rect.left - viewportRect.left + rect.width / 2,
          y: rect.top - viewportRect.top + rect.height / 2,
          visible: true,
          visibility: 1,
        };
      } else {
        projected[anchor.id] = {
          x: viewportRect.width / 2,
          y: viewportRect.height / 2,
          visible: true,
          visibility: 1,
        };
      }
    }

    cb(projected);
  }, []);

  // Smooth damped animation loop for tilt (±25°), zoom, parallax rings, and causal anchor projection
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const state = viewStateRef.current;

      if (autoTiltRef.current && !dragRef.current.active) {
        state.swayPhase += dt * 0.75;
        state.targetTilt = Math.sin(state.swayPhase) * 18;
      }

      const damp = 1 - Math.exp(-11 * dt);
      state.currentTilt += (state.targetTilt - state.currentTilt) * damp;
      state.currentZoom += (state.targetZoom - state.currentZoom) * damp;

      if (Math.abs(state.targetTilt - state.currentTilt) < 0.015 && !autoTiltRef.current) {
        state.currentTilt = state.targetTilt;
      }
      if (Math.abs(state.targetZoom - state.currentZoom) < 0.0008) {
        state.currentZoom = state.targetZoom;
      }

      const tiltChanged =
        Math.abs(state.currentTilt - state.lastEmittedTilt) > 0.02 ||
        Math.abs(state.currentZoom - state.lastEmittedZoom) > 0.001 ||
        state.forceEmit;

      if (tiltChanged) {
        state.lastEmittedTilt = state.currentTilt;
        state.lastEmittedZoom = state.currentZoom;
        state.forceEmit = false;

        if (tiltWrapperRef.current) {
          tiltWrapperRef.current.style.transform = `perspective(1100px) rotateY(${state.currentTilt.toFixed(2)}deg) scale(${state.currentZoom.toFixed(4)})`;
        }

        const ringParallaxTilt = state.currentTilt * 0.42;
        const ringScale = 1 + (state.currentZoom - 1) * 0.55;
        const ringTransform = `perspective(1100px) rotateY(${ringParallaxTilt.toFixed(2)}deg) scale(${ringScale.toFixed(4)})`;
        if (ringsBackRef.current) {
          ringsBackRef.current.style.transform = ringTransform;
        }
        if (ringsFrontRef.current) {
          ringsFrontRef.current.style.transform = ringTransform;
        }

        emitProjectedHotspots();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [emitProjectedHotspots]);

  // Re-project hotspot positions on container resize
  useEffect(() => {
    const viewportEl = viewportRef.current;
    if (!viewportEl || typeof ResizeObserver === 'undefined') {
      return;
    }

    const observer = new ResizeObserver(() => {
      viewStateRef.current.forceEmit = true;
    });
    observer.observe(viewportEl);

    return () => observer.disconnect();
  }, []);

  // Native non-passive wheel zoom and two-finger pinch zoom listeners
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) {
      return;
    }

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const zoomFactor = event.deltaY < 0 ? 1.08 : 0.925;
      viewStateRef.current.targetZoom = clamp(
        viewStateRef.current.targetZoom * zoomFactor,
        MIN_ZOOM,
        MAX_ZOOM
      );
    };

    const getTouchDistance = (touches: TouchList): number => {
      const dx = touches[0].clientX - touches[1].clientX;
      const dy = touches[0].clientY - touches[1].clientY;
      return Math.hypot(dx, dy);
    };

    const handleTouchStart = (event: TouchEvent) => {
      if (event.touches.length === 2) {
        dragRef.current.active = false;
        setIsDragging(false);
        pinchRef.current = {
          active: true,
          initialDist: getTouchDistance(event.touches),
          initialZoom: viewStateRef.current.targetZoom,
        };
      }
    };

    const handleTouchMove = (event: TouchEvent) => {
      if (event.touches.length === 2 && pinchRef.current.active) {
        event.preventDefault();
        const dist = getTouchDistance(event.touches);
        if (pinchRef.current.initialDist > 8) {
          const ratio = dist / pinchRef.current.initialDist;
          viewStateRef.current.targetZoom = clamp(
            pinchRef.current.initialZoom * ratio,
            MIN_ZOOM,
            MAX_ZOOM
          );
        }
      }
    };

    const handleTouchEnd = (event: TouchEvent) => {
      if (event.touches.length < 2) {
        pinchRef.current.active = false;
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    el.addEventListener('touchstart', handleTouchStart, { passive: true });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouchEnd, { passive: true });
    el.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    return () => {
      el.removeEventListener('wheel', handleWheel);
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouchEnd);
      el.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, []);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (pinchRef.current.active) {
      return;
    }
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return;
    }

    dragRef.current = {
      active: true,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startTilt: viewStateRef.current.targetTilt,
      movedDistance: 0,
    };
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (
      !dragRef.current.active ||
      dragRef.current.pointerId !== event.pointerId ||
      pinchRef.current.active
    ) {
      return;
    }

    const dx = event.clientX - dragRef.current.startX;
    const dy = event.clientY - dragRef.current.startY;
    const dist = Math.hypot(dx, dy);
    dragRef.current.movedDistance = Math.max(dragRef.current.movedDistance, dist);

    // Engage horizontal tilt once drag moves past click tolerance
    if (Math.abs(dx) >= 4) {
      if (!isDragging) {
        setIsDragging(true);
      }
      if (autoTiltRef.current) {
        setAutoTilt(false);
      }
      viewStateRef.current.targetTilt = clamp(
        dragRef.current.startTilt + dx * DRAG_SENSITIVITY_DEG_PER_PX,
        -MAX_TILT_DEG,
        MAX_TILT_DEG
      );
    }
  };

  const endPointerDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current.pointerId === event.pointerId) {
      dragRef.current.active = false;
      dragRef.current.pointerId = null;
      setIsDragging(false);
    }
  };

  const handleStepTilt = (deltaDeg: number) => {
    setAutoTilt(false);
    viewStateRef.current.targetTilt = clamp(
      viewStateRef.current.targetTilt + deltaDeg,
      -MAX_TILT_DEG,
      MAX_TILT_DEG
    );
  };

  const handleToggleAutoTilt = () => {
    setAutoTilt((prev) => {
      const next = !prev;
      if (next) {
        viewStateRef.current.swayPhase = Math.asin(
          clamp(viewStateRef.current.currentTilt / 18, -1, 1)
        );
      }
      return next;
    });
  };

  const handleResetView = () => {
    setAutoTilt(false);
    viewStateRef.current.targetTilt = 0;
    viewStateRef.current.targetZoom = 1;
    viewStateRef.current.swayPhase = 0;
  };

  const handleZoneSelect = (system: BodySystemId) => {
    if (dragRef.current.movedDistance > CLICK_DRAG_THRESHOLD_PX) {
      return;
    }
    onSelectSystem(selectedSystem === system ? 'all' : system);
  };

  const handleZoneHover = (system: BodySystemId | null) => {
    if (!canHover || isDragging) {
      return;
    }
    onHoverSystem(system);
  };

  const handleLayerKeyDown = (
    event: KeyboardEvent<SVGGElement>,
    system: BodySystemId
  ) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelectSystem(selectedSystem === system ? 'all' : system);
    }
  };

  const isSelected = (system: BodySystemId): boolean => selectedSystem === system;
  const isHovered = (system: BodySystemId): boolean => hoveredSystem === system;
  const isEmphasized = (system: BodySystemId): boolean =>
    isSelected(system) ||
    isHovered(system) ||
    Boolean(highlightedSystems?.has(system));

  const getZoneOpacity = (system: BodySystemId, tone: ScoreVisualTone): number => {
    if (highlightedSystems && highlightedSystems.size > 0) {
      return highlightedSystems.has(system) ? tone.activeOpacity : 0.12;
    }
    if (selectedSystem !== 'all') {
      if (selectedSystem === system) {
        return tone.activeOpacity;
      }
      return hoveredSystem === system ? tone.ambientOpacity : 0.12;
    }
    if (hoveredSystem !== null) {
      return hoveredSystem === system ? tone.activeOpacity : 0.2;
    }
    return tone.ambientOpacity;
  };

  const getHaloOpacity = (system: BodySystemId, tone: ScoreVisualTone): number => {
    const emphasized = isEmphasized(system);
    if (tone.isStrained) {
      return emphasized ? 0.78 : 0.4;
    }
    return emphasized ? 0.58 : 0.1;
  };

  const skeletalTone = getScoreVisualTone(scores.skeletal);
  const muscularTone = getScoreVisualTone(scores.muscular);
  const respiratoryTone = getScoreVisualTone(scores.respiratory);
  const cardioTone = getScoreVisualTone(scores.cardio);
  const digestiveTone = getScoreVisualTone(scores.digestive);
  const neuralTone = getScoreVisualTone(scores.neural);

  const toneBySystem: Record<BodySystemId, ScoreVisualTone> = {
    [BodySystemId.Neural]: neuralTone,
    [BodySystemId.Respiratory]: respiratoryTone,
    [BodySystemId.Cardio]: cardioTone,
    [BodySystemId.Digestive]: digestiveTone,
    [BodySystemId.Skeletal]: skeletalTone,
    [BodySystemId.Muscular]: muscularTone,
  };

  const staticSelectedLabelSystem: BodySystemId | null =
    selectedSystem !== 'all' && hoveredSystem === null ? selectedSystem : null;

  // Dynamic vertical position for the mid-body animated scanner ring (22% to 78% of stage height)
  const scanRingTopPct = 20 + clamp(sliceDepthPercent, 0, 100) * 0.58;

  return (
    <div
      className="flex w-full flex-col items-center gap-3 select-none"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Interactive Holographic Anatomy Stage */}
      <div
        ref={viewportRef}
        data-body-3d-canvas="true"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endPointerDrag}
        onPointerCancel={endPointerDrag}
        onPointerLeave={endPointerDrag}
        className={`relative flex h-[430px] w-full max-w-[440px] items-center justify-center overflow-hidden sm:h-[485px] lg:h-[520px] touch-pan-y ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        {/* Soft ambient dark-blue volumetric backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 46% 52% at 50% 48%, rgba(14, 165, 233, 0.14) 0%, rgba(8, 47, 73, 0.08) 48%, transparent 76%)',
          }}
        />

        {/* Glowing Circular Holographic Platform beneath the figure's feet */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1.5 left-1/2 z-[5] w-[300px] -translate-x-1/2 sm:w-[330px]"
        >
          {/* Upward holographic projector light beam */}
          <div
            className="holo-platform-pulse mx-auto -mb-9 h-24 w-[210px] sm:w-[235px]"
            style={{
              background:
                'radial-gradient(ellipse 52% 90% at 50% 100%, rgba(34, 211, 238, 0.24) 0%, rgba(14, 165, 233, 0.09) 46%, transparent 76%)',
            }}
          />

          <svg
            viewBox="0 0 340 96"
            className="h-auto w-full overflow-visible"
            fill="none"
          >
            <defs>
              <radialGradient id="platform-core-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.48" />
                <stop offset="46%" stopColor="#0EA5E9" stopOpacity="0.22" />
                <stop offset="78%" stopColor="#0284C7" stopOpacity="0.08" />
                <stop offset="100%" stopColor="#0284C7" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="platform-rim-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.2" />
                <stop offset="50%" stopColor="#67E8F9" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.2" />
              </linearGradient>
              <filter id="platform-neon-blur" x="-20%" y="-40%" width="140%" height="180%">
                <feGaussianBlur stdDeviation="4" />
              </filter>
            </defs>

            {/* Base dark tech pedestal shadow */}
            <ellipse cx="170" cy="56" rx="154" ry="30" fill="#030816" fillOpacity="0.88" />
            <ellipse
              cx="170"
              cy="56"
              rx="154"
              ry="30"
              stroke="#0EA5E9"
              strokeOpacity="0.28"
              strokeWidth="1.2"
            />

            {/* Soft luminous cyan floor disc */}
            <ellipse cx="170" cy="48" rx="146" ry="28" fill="url(#platform-core-glow)" />

            {/* Outer glowing neon ellipse */}
            <ellipse
              cx="170"
              cy="48"
              rx="142"
              ry="26"
              stroke="#22D3EE"
              strokeOpacity="0.45"
              strokeWidth="4"
              filter="url(#platform-neon-blur)"
            />
            <ellipse
              cx="170"
              cy="48"
              rx="142"
              ry="26"
              stroke="url(#platform-rim-grad)"
              strokeWidth="1.6"
            />

            {/* Animated rotating segmented telemetry ring */}
            <ellipse
              cx="170"
              cy="48"
              rx="116"
              ry="20.5"
              stroke="#38BDF8"
              strokeOpacity="0.72"
              strokeWidth="1.4"
              strokeDasharray="18 10 4 10"
              className="holo-ring-spin"
            />

            {/* Inner crisp projector ring */}
            <ellipse
              cx="170"
              cy="48"
              rx="86"
              ry="14.5"
              stroke="#67E8F9"
              strokeOpacity="0.75"
              strokeWidth="1.2"
              strokeDasharray="8 6"
              className="holo-ring-spin-reverse"
            />

            {/* Bright inner center emitter under the feet */}
            <ellipse
              cx="170"
              cy="48"
              rx="56"
              ry="9.5"
              fill="#38BDF8"
              fillOpacity="0.16"
              stroke="#7DD3FC"
              strokeOpacity="0.55"
              strokeWidth="1"
            />
          </svg>
        </div>

        {/* Back-Half Animated Holographic Scanner Rings (behind the figure) */}
        <div
          ref={ringsBackRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[8] flex items-center justify-center"
          style={{ willChange: 'transform' }}
        >
          {/* Upper chest back arc */}
          <svg
            viewBox="0 0 320 84"
            className="absolute top-[25%] left-1/2 w-[260px] -translate-x-1/2 overflow-visible sm:w-[290px]"
            fill="none"
          >
            <path
              d="M 22 44 A 138 24 0 0 1 298 44"
              stroke="#22D3EE"
              strokeOpacity="0.34"
              strokeWidth="1.3"
              strokeDasharray="10 8"
              className="holo-ring-spin"
            />
          </svg>

          {/* Dynamic elevation scan ring back arc */}
          <svg
            viewBox="0 0 320 84"
            className="absolute left-1/2 w-[285px] -translate-x-1/2 overflow-visible transition-[top] duration-150 ease-out sm:w-[315px]"
            style={{ top: `${scanRingTopPct}%` }}
            fill="none"
          >
            <path
              d="M 16 44 A 144 25 0 0 1 304 44"
              stroke="#38BDF8"
              strokeOpacity={isScanning ? '0.68' : '0.42'}
              strokeWidth={isScanning ? '1.8' : '1.3'}
              strokeDasharray="20 8 6 8"
              className="holo-ring-spin-reverse"
            />
          </svg>

          {/* Lower knee-level back arc */}
          <svg
            viewBox="0 0 320 84"
            className="absolute top-[67%] left-1/2 w-[250px] -translate-x-1/2 overflow-visible sm:w-[275px]"
            fill="none"
          >
            <path
              d="M 26 44 A 134 22 0 0 1 294 44"
              stroke="#0EA5E9"
              strokeOpacity="0.32"
              strokeWidth="1.2"
              strokeDasharray="12 10"
              className="holo-ring-spin"
            />
          </svg>
        </div>

        {/* 3D-Tilted & Zoomable Anatomy Figure + Pixel-Locked Screen-Blended Organ Glow Zones */}
        <div
          ref={tiltWrapperRef}
          className="relative z-[12] flex h-[88%] items-center justify-center pb-5"
          style={{
            transformOrigin: 'center 52%',
            willChange: 'transform',
          }}
        >
          <div
            className="relative aspect-[370/607] h-full shrink-0"
            style={{ transform: `translateX(${FIGURE_CENTER_OFFSET_X})` }}
          >
            {/* Un-recolored Attached Anatomical Body Image (screen-blended so black background melts into dark stage) */}
            {!imgFailed && (
              <img
                src={ANATOMY_BODY_IMAGE_SRC}
                alt="Translucent blue anatomical human body showing internal organs"
                referrerPolicy="no-referrer"
                draggable={false}
                onLoad={() => {
                  viewStateRef.current.forceEmit = true;
                }}
                onError={() => setImgFailed(true)}
                className="body-anatomy-image pointer-events-none h-full w-full select-none object-contain"
              />
            )}

            {/* Pixel-aligned SVG Organ Glow Zones (mix-blend-mode: screen) & Clickable Hit Areas */}
            <svg
              ref={svgRef}
              viewBox="0 0 370 607"
              className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
              role="img"
              aria-label="Interactive human body anatomy with six glowing physiological system zones"
            >
              <defs>
                <filter id="organ-glow-core" x="-45%" y="-45%" width="190%" height="190%">
                  <feGaussianBlur stdDeviation="9" />
                </filter>
                <filter id="organ-glow-halo" x="-60%" y="-60%" width="220%" height="220%">
                  <feGaussianBlur stdDeviation="16" />
                </filter>
              </defs>

              {imgFailed && (
                <path
                  d="M211 28 C229 28 238 44 238 64 C238 82 228 96 221 102 L221 116 C250 122 276 136 284 162 L322 288 C324 298 312 304 304 296 L272 204 L262 288 L272 342 L262 574 C260 586 244 588 240 576 L217 402 L211 390 L205 402 L182 576 C178 588 162 586 160 574 L150 342 L160 288 L150 204 L118 296 C110 304 98 298 100 288 L138 162 C146 136 172 122 201 116 L201 102 C194 96 184 82 184 64 C184 44 193 28 211 28 Z"
                  fill="rgba(14, 165, 233, 0.25)"
                  stroke="#22D3EE"
                  strokeWidth="1.5"
                  className="pointer-events-none"
                />
              )}

              {/* ================================================================= */}
              {/* LAYER A: SOFT SCREEN-BLENDED ORGAN GLOW ZONES (anatomy stays crisp) */}
              {/* ================================================================= */}
              <g aria-hidden="true" className="pointer-events-none">
                {/* 1. Spine / Skeletal Glow */}
                <OrganGlowLayer
                  opacity={getZoneOpacity(BodySystemId.Skeletal, skeletalTone)}
                  haloOpacity={getHaloOpacity(BodySystemId.Skeletal, skeletalTone)}
                  isStrained={skeletalTone.isStrained}
                  animationDelay="0s"
                  shapes={
                    <>
                      <rect
                        x="204"
                        y="108"
                        width="15"
                        height="182"
                        rx="7.5"
                        fill={skeletalTone.glowColor}
                      />
                      <path
                        d="M174 274 C180 302 195 316 211.5 316 C228 316 243 302 249 274 L234 266 L211.5 280 L189 266 Z"
                        fill={skeletalTone.glowColor}
                      />
                    </>
                  }
                />
                <g
                  fill="none"
                  stroke={skeletalTone.outlineStroke}
                  strokeWidth="1.35"
                  className="system-glow-layer pointer-events-none"
                  style={{ opacity: isEmphasized(BodySystemId.Skeletal) ? 0.92 : 0 }}
                >
                  <rect x="205" y="108" width="13" height="176" rx="6.5" strokeDasharray="5 3" />
                  <path d="M175 274 C181 302 195 315 211.5 315 C228 315 242 302 248 274 L234 267 L211.5 280 L189 267 Z" />
                </g>

                {/* 2. Muscles / Muscular Glow */}
                <OrganGlowLayer
                  opacity={getZoneOpacity(BodySystemId.Muscular, muscularTone)}
                  haloOpacity={getHaloOpacity(BodySystemId.Muscular, muscularTone)}
                  isStrained={muscularTone.isStrained}
                  animationDelay="0.5s"
                  shapes={
                    <>
                      {/* Shoulders & upper arms */}
                      <ellipse cx="151" cy="158" rx="14" ry="28" transform="rotate(14 151 158)" fill={muscularTone.glowColor} />
                      <ellipse cx="272" cy="158" rx="14" ry="28" transform="rotate(-14 272 158)" fill={muscularTone.glowColor} />
                      {/* Forearms */}
                      <ellipse cx="129" cy="236" rx="11" ry="30" transform="rotate(20 129 236)" fill={muscularTone.glowColor} />
                      <ellipse cx="294" cy="236" rx="11" ry="30" transform="rotate(-20 294 236)" fill={muscularTone.glowColor} />
                      {/* Quadriceps / thighs */}
                      <ellipse cx="174" cy="376" rx="19" ry="52" transform="rotate(-3 174 376)" fill={muscularTone.glowColor} />
                      <ellipse cx="249" cy="376" rx="19" ry="52" transform="rotate(3 249 376)" fill={muscularTone.glowColor} />
                      {/* Calves */}
                      <ellipse cx="171" cy="498" rx="13" ry="36" fill={muscularTone.glowColor} />
                      <ellipse cx="252" cy="498" rx="13" ry="36" fill={muscularTone.glowColor} />
                    </>
                  }
                />
                <g
                  fill="none"
                  stroke={muscularTone.outlineStroke}
                  strokeWidth="1.25"
                  className="system-glow-layer pointer-events-none"
                  style={{ opacity: isEmphasized(BodySystemId.Muscular) ? 0.88 : 0 }}
                >
                  <ellipse cx="151" cy="158" rx="13" ry="26" transform="rotate(14 151 158)" />
                  <ellipse cx="272" cy="158" rx="13" ry="26" transform="rotate(-14 272 158)" />
                  <ellipse cx="174" cy="376" rx="18" ry="50" transform="rotate(-3 174 376)" />
                  <ellipse cx="249" cy="376" rx="18" ry="50" transform="rotate(3 249 376)" />
                  <ellipse cx="171" cy="498" rx="12" ry="34" />
                  <ellipse cx="252" cy="498" rx="12" ry="34" />
                </g>

                {/* 3. Abdomen / Digestive Glow */}
                <OrganGlowLayer
                  opacity={getZoneOpacity(BodySystemId.Digestive, digestiveTone)}
                  haloOpacity={getHaloOpacity(BodySystemId.Digestive, digestiveTone)}
                  isStrained={digestiveTone.isStrained}
                  animationDelay="1.0s"
                  shapes={
                    <path
                      d="M177 194 C192 182 232 184 245 200 C252 218 250 264 236 278 C224 288 199 288 187 278 C173 264 171 218 177 194 Z"
                      fill={digestiveTone.glowColor}
                    />
                  }
                />
                <path
                  d="M177 194 C192 182 232 184 245 200 C252 218 250 264 236 278 C224 288 199 288 187 278 C173 264 171 218 177 194 Z"
                  fill="none"
                  stroke={digestiveTone.outlineStroke}
                  strokeWidth="1.35"
                  className="system-glow-layer pointer-events-none"
                  style={{ opacity: isEmphasized(BodySystemId.Digestive) ? 0.92 : 0 }}
                />

                {/* 4. Lungs / Respiratory Glow */}
                <OrganGlowLayer
                  opacity={getZoneOpacity(BodySystemId.Respiratory, respiratoryTone)}
                  haloOpacity={getHaloOpacity(BodySystemId.Respiratory, respiratoryTone)}
                  isStrained={respiratoryTone.isStrained}
                  animationDelay="1.5s"
                  shapes={
                    <>
                      <path
                        d="M206 128 C185 130 172 150 173 176 C174 193 185 201 200 194 C207 190 208 178 208 162 Z"
                        fill={respiratoryTone.glowColor}
                      />
                      <path
                        d="M217 128 C238 130 253 150 252 176 C251 193 240 201 224 194 C217 190 216 178 216 162 Z"
                        fill={respiratoryTone.glowColor}
                      />
                    </>
                  }
                />
                <g
                  fill="none"
                  stroke={respiratoryTone.outlineStroke}
                  strokeWidth="1.35"
                  className="system-glow-layer pointer-events-none"
                  style={{ opacity: isEmphasized(BodySystemId.Respiratory) ? 0.92 : 0 }}
                >
                  <path d="M206 128 C185 130 172 150 173 176 C174 193 185 201 200 194 C207 190 208 178 208 162 Z" />
                  <path d="M217 128 C238 130 253 150 252 176 C251 193 240 201 224 194 C217 190 216 178 216 162 Z" />
                </g>

                {/* 5. Heart / Cardio Glow */}
                <OrganGlowLayer
                  opacity={getZoneOpacity(BodySystemId.Cardio, cardioTone)}
                  haloOpacity={getHaloOpacity(BodySystemId.Cardio, cardioTone)}
                  isStrained={cardioTone.isStrained}
                  animationDelay="2.0s"
                  shapes={
                    <path
                      d="M222 149 C232 143 241 154 237 170 C234 183 222 191 215 193 C208 186 202 174 205 161 C208 151 216 146 222 149 Z"
                      fill={cardioTone.glowColor}
                    />
                  }
                />
                <path
                  d="M222 149 C232 143 241 154 237 170 C234 183 222 191 215 193 C208 186 202 174 205 161 C208 151 216 146 222 149 Z"
                  fill="none"
                  stroke={cardioTone.outlineStroke}
                  strokeWidth="1.4"
                  className="system-glow-layer pointer-events-none"
                  style={{ opacity: isEmphasized(BodySystemId.Cardio) ? 0.96 : 0 }}
                />

                {/* 6. Brain / Neural Glow */}
                <OrganGlowLayer
                  opacity={getZoneOpacity(BodySystemId.Neural, neuralTone)}
                  haloOpacity={getHaloOpacity(BodySystemId.Neural, neuralTone)}
                  isStrained={neuralTone.isStrained}
                  animationDelay="2.5s"
                  shapes={
                    <>
                      <ellipse cx="211.5" cy="53" rx="23" ry="25" fill={neuralTone.glowColor} />
                      <rect x="206" y="75" width="11" height="27" rx="5.5" fill={neuralTone.glowColor} />
                    </>
                  }
                />
                <ellipse
                  cx="211.5"
                  cy="53"
                  rx="22"
                  ry="24"
                  fill="none"
                  stroke={neuralTone.outlineStroke}
                  strokeWidth="1.35"
                  className="system-glow-layer pointer-events-none"
                  style={{ opacity: isEmphasized(BodySystemId.Neural) ? 0.94 : 0 }}
                />
              </g>

              {/* Subtle precision organ zone nodes + causal line anchor targets */}
              <g aria-hidden="true" className="pointer-events-none">
                {ORGAN_ANCHORS.map((anchor) => {
                  const tone = toneBySystem[anchor.id];
                  const active = isEmphasized(anchor.id);
                  return (
                    <g key={anchor.id}>
                      <circle
                        cx={anchor.x}
                        cy={anchor.y}
                        r={active ? 8.5 : 5.5}
                        fill="none"
                        stroke={tone.outlineStroke}
                        strokeWidth={active ? '1.6' : '1.1'}
                        strokeOpacity={active ? 0.95 : 0.55}
                        className="system-glow-layer"
                      />
                      <circle
                        data-zone-anchor={anchor.id}
                        cx={anchor.x}
                        cy={anchor.y}
                        r={active ? 3.5 : 2.6}
                        fill={tone.outlineStroke}
                        fillOpacity={active ? 1 : 0.85}
                      />
                    </g>
                  );
                })}
              </g>

              {/* Static label callout when a system is selected and pointer isn't hovering */}
              {staticSelectedLabelSystem && (
                <SelectedZoneCallout
                  system={staticSelectedLabelSystem}
                  score={scores[staticSelectedLabelSystem]}
                />
              )}

              {/* ================================================================= */}
              {/* LAYER B: STATIONARY TRANSPARENT HIT AREAS (pointer-events ONLY)   */}
              {/* ================================================================= */}
              <g aria-label="Interactive physiological system zones">
                {/* Spine / Skeletal hit area */}
                <g
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected(BodySystemId.Skeletal)}
                  aria-label={`${BODY_SYSTEM_LABELS[BodySystemId.Skeletal]} system, score ${scores.skeletal} out of 100, ${skeletalTone.label}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleZoneSelect(BodySystemId.Skeletal);
                  }}
                  onKeyDown={(e) => handleLayerKeyDown(e, BodySystemId.Skeletal)}
                  onMouseEnter={() => handleZoneHover(BodySystemId.Skeletal)}
                  onMouseLeave={() => handleZoneHover(null)}
                  className="cursor-pointer touch-manipulation focus:outline-none"
                  style={{ pointerEvents: 'all' }}
                >
                  <path
                    d="M198 104 L225 104 L225 268 L254 268 L254 324 L169 324 L169 268 L198 268 Z"
                    fill="transparent"
                  />
                </g>

                {/* Muscles / Muscular hit area (arms & legs) */}
                <g
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected(BodySystemId.Muscular)}
                  aria-label={`${BODY_SYSTEM_LABELS[BodySystemId.Muscular]} system, score ${scores.muscular} out of 100, ${muscularTone.label}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleZoneSelect(BodySystemId.Muscular);
                  }}
                  onKeyDown={(e) => handleLayerKeyDown(e, BodySystemId.Muscular)}
                  onMouseEnter={() => handleZoneHover(BodySystemId.Muscular)}
                  onMouseLeave={() => handleZoneHover(null)}
                  className="cursor-pointer touch-manipulation focus:outline-none"
                  style={{ pointerEvents: 'all' }}
                >
                  <ellipse cx="142" cy="196" rx="26" ry="74" transform="rotate(16 142 196)" fill="transparent" />
                  <ellipse cx="281" cy="196" rx="26" ry="74" transform="rotate(-16 281 196)" fill="transparent" />
                  <ellipse cx="174" cy="432" rx="26" ry="110" fill="transparent" />
                  <ellipse cx="249" cy="432" rx="26" ry="110" fill="transparent" />
                </g>

                {/* Abdomen / Digestive hit area */}
                <g
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected(BodySystemId.Digestive)}
                  aria-label={`${BODY_SYSTEM_LABELS[BodySystemId.Digestive]} system, score ${scores.digestive} out of 100, ${digestiveTone.label}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleZoneSelect(BodySystemId.Digestive);
                  }}
                  onKeyDown={(e) => handleLayerKeyDown(e, BodySystemId.Digestive)}
                  onMouseEnter={() => handleZoneHover(BodySystemId.Digestive)}
                  onMouseLeave={() => handleZoneHover(null)}
                  className="cursor-pointer touch-manipulation focus:outline-none"
                  style={{ pointerEvents: 'all' }}
                >
                  <rect x="172" y="188" width="80" height="92" rx="18" fill="transparent" />
                </g>

                {/* Lungs / Respiratory hit area */}
                <g
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected(BodySystemId.Respiratory)}
                  aria-label={`${BODY_SYSTEM_LABELS[BodySystemId.Respiratory]} system, score ${scores.respiratory} out of 100, ${respiratoryTone.label}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleZoneSelect(BodySystemId.Respiratory);
                  }}
                  onKeyDown={(e) => handleLayerKeyDown(e, BodySystemId.Respiratory)}
                  onMouseEnter={() => handleZoneHover(BodySystemId.Respiratory)}
                  onMouseLeave={() => handleZoneHover(null)}
                  className="cursor-pointer touch-manipulation focus:outline-none"
                  style={{ pointerEvents: 'all' }}
                >
                  <rect x="168" y="124" width="88" height="72" rx="20" fill="transparent" />
                </g>

                {/* Heart / Cardio hit area */}
                <g
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected(BodySystemId.Cardio)}
                  aria-label={`${BODY_SYSTEM_LABELS[BodySystemId.Cardio]} system, score ${scores.cardio} out of 100, ${cardioTone.label}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleZoneSelect(BodySystemId.Cardio);
                  }}
                  onKeyDown={(e) => handleLayerKeyDown(e, BodySystemId.Cardio)}
                  onMouseEnter={() => handleZoneHover(BodySystemId.Cardio)}
                  onMouseLeave={() => handleZoneHover(null)}
                  className="cursor-pointer touch-manipulation focus:outline-none"
                  style={{ pointerEvents: 'all' }}
                >
                  <circle cx="220" cy="168" r="24" fill="transparent" />
                </g>

                {/* Brain / Neural hit area */}
                <g
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected(BodySystemId.Neural)}
                  aria-label={`${BODY_SYSTEM_LABELS[BodySystemId.Neural]} system, score ${scores.neural} out of 100, ${neuralTone.label}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleZoneSelect(BodySystemId.Neural);
                  }}
                  onKeyDown={(e) => handleLayerKeyDown(e, BodySystemId.Neural)}
                  onMouseEnter={() => handleZoneHover(BodySystemId.Neural)}
                  onMouseLeave={() => handleZoneHover(null)}
                  className="cursor-pointer touch-manipulation focus:outline-none"
                  style={{ pointerEvents: 'all' }}
                >
                  <circle cx="211.5" cy="56" r="34" fill="transparent" />
                </g>
              </g>
            </svg>
          </div>
        </div>

        {/* Front-Half Animated Holographic Scanner Rings (sweeping in front of the figure) */}
        <div
          ref={ringsFrontRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[14] flex items-center justify-center"
          style={{ willChange: 'transform' }}
        >
          {/* Upper chest front arc */}
          <svg
            viewBox="0 0 320 84"
            className="absolute top-[25%] left-1/2 w-[260px] -translate-x-1/2 overflow-visible sm:w-[290px]"
            fill="none"
          >
            <path
              d="M 298 44 A 138 24 0 0 1 22 44"
              stroke="#67E8F9"
              strokeOpacity="0.48"
              strokeWidth="1.4"
              strokeDasharray="16 10 4 10"
              className="holo-ring-spin"
            />
          </svg>

          {/* Dynamic elevation scan ring front arc */}
          <svg
            viewBox="0 0 320 84"
            className="absolute left-1/2 w-[285px] -translate-x-1/2 overflow-visible transition-[top] duration-150 ease-out sm:w-[315px]"
            style={{ top: `${scanRingTopPct}%` }}
            fill="none"
          >
            <path
              d="M 304 44 A 144 25 0 0 1 16 44"
              stroke="#67E8F9"
              strokeOpacity={isScanning ? '0.9' : '0.62'}
              strokeWidth={isScanning ? '2.2' : '1.5'}
              strokeDasharray="24 8 6 8"
              className="holo-ring-spin-reverse"
            />
          </svg>

          {/* Lower knee-level front arc */}
          <svg
            viewBox="0 0 320 84"
            className="absolute top-[67%] left-1/2 w-[250px] -translate-x-1/2 overflow-visible sm:w-[275px]"
            fill="none"
          >
            <path
              d="M 294 44 A 134 22 0 0 1 26 44"
              stroke="#38BDF8"
              strokeOpacity="0.44"
              strokeWidth="1.3"
              strokeDasharray="14 12"
              className="holo-ring-spin"
            />
          </svg>
        </div>
      </div>

      {/* Bottom Dark-Blue Neon Control Bar: Pause/Play, Tilt Left, 360° Auto-Sway, Tilt Right, Reset */}
      <div
        role="toolbar"
        aria-label="Holographic body tilt and zoom controls"
        className="relative z-20 flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-cyan-500/30 bg-[#071229]/95 px-2.5 py-1.5 shadow-[0_0_24px_rgba(34,211,238,0.12)]"
      >
        <button
          type="button"
          onClick={handleToggleAutoTilt}
          aria-pressed={autoTilt}
          aria-label={autoTilt ? 'Pause tilt oscillation' : 'Play gentle tilt oscillation'}
          title={autoTilt ? 'Pause' : 'Play'}
          className={`flex h-10 min-w-[44px] items-center justify-center rounded-lg border px-2.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer sm:h-9 sm:min-w-[38px] ${
            autoTilt
              ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200'
              : 'border-cyan-500/25 bg-[#0A1833] text-slate-300 hover:border-cyan-400/60 hover:text-cyan-200'
          }`}
        >
          {autoTilt ? (
            <Pause className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Play className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={() => handleStepTilt(-TILT_STEP_DEG)}
          aria-label="Tilt body left"
          title="Tilt left"
          className="flex h-10 min-w-[44px] items-center justify-center rounded-lg border border-cyan-500/25 bg-[#0A1833] px-2.5 text-slate-300 transition-colors duration-150 hover:border-cyan-400/60 hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer sm:h-9 sm:min-w-[38px]"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={handleToggleAutoTilt}
          aria-pressed={autoTilt}
          aria-label="Toggle smooth tilt view"
          className={`flex h-10 min-w-[54px] items-center justify-center rounded-lg border px-3 font-mono text-xs font-semibold tracking-wider transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer sm:h-9 ${
            autoTilt
              ? 'border-cyan-300 bg-cyan-400/22 text-cyan-100 shadow-[0_0_14px_rgba(34,211,238,0.28)]'
              : 'border-cyan-500/35 bg-[#0A1833] text-cyan-300 hover:border-cyan-400/70'
          }`}
        >
          360°
        </button>

        <button
          type="button"
          onClick={() => handleStepTilt(TILT_STEP_DEG)}
          aria-label="Tilt body right"
          title="Tilt right"
          className="flex h-10 min-w-[44px] items-center justify-center rounded-lg border border-cyan-500/25 bg-[#0A1833] px-2.5 text-slate-300 transition-colors duration-150 hover:border-cyan-400/60 hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer sm:h-9 sm:min-w-[38px]"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>

        <span className="mx-0.5 h-5 w-px bg-cyan-500/25" aria-hidden="true" />

        <button
          type="button"
          onClick={handleResetView}
          aria-label="Reset tilt and zoom view"
          className="flex h-10 min-w-[44px] items-center gap-1.5 rounded-lg border border-cyan-500/25 bg-[#0A1833] px-3 text-xs font-medium text-slate-200 transition-colors duration-150 hover:border-cyan-400/65 hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer sm:h-9"
        >
          <RotateCcw className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>
    </div>
  );
});

function SelectedZoneCallout({
  system,
  score,
}: {
  system: BodySystemId;
  score: number;
}) {
  const spec = ZONE_CALLOUTS[system];
  const tone = getScoreVisualTone(score);
  const labelText = `${BODY_SYSTEM_LABELS[system]} ${score}`;
  const lineEndX = spec.align === 'right' ? spec.boxX : spec.boxX + spec.boxWidth;
  const lineEndY = spec.boxY + 12;

  return (
    <g aria-hidden="true" className="fade-in-subtle pointer-events-none">
      <line
        x1={spec.anchorX}
        y1={spec.anchorY}
        x2={lineEndX}
        y2={lineEndY}
        stroke={tone.outlineStroke}
        strokeWidth="1.1"
        strokeOpacity="0.85"
      />
      <circle
        cx={spec.anchorX}
        cy={spec.anchorY}
        r="2.8"
        fill={tone.outlineStroke}
      />

      <rect
        x={spec.boxX}
        y={spec.boxY}
        width={spec.boxWidth}
        height="24"
        rx="4"
        fill="#060D1E"
        fillOpacity="0.94"
        stroke={tone.outlineStroke}
        strokeWidth="1.1"
      />
      <text
        x={spec.boxX + spec.boxWidth / 2}
        y={spec.boxY + 15.5}
        textAnchor="middle"
        fill="#F1F5F9"
        fontSize="10.5"
        fontWeight="600"
        fontFamily="JetBrains Mono, monospace"
      >
        {labelText}
      </text>
    </g>
  );
}
