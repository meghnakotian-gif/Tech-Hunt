import { memo, useState, type KeyboardEvent, type ReactNode } from 'react';
import {
  BODY_SYSTEM_LABELS,
  BodySystemId,
  SystemScores,
} from '../engine/systemScoringEngine';

const HOLOGRAPHIC_BODY_SRC =
  '/src/assets/images/holographic_human_body_1796621976447.jpg';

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
      ambientOpacity: 0.46,
      activeOpacity: 0.82,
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
      ambientOpacity: 0.5,
      activeOpacity: 0.86,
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
    ambientOpacity: 0.64,
    activeOpacity: 0.94,
    textClass: 'text-rose-400 drop-shadow-[0_0_8px_rgba(251,55,101,0.45)]',
    dotClass: 'bg-rose-400',
  };
}

interface InteractiveBodySvgProps {
  dayKey: string;
  scores: SystemScores;
  selectedSystem: BodySystemId | 'all';
  hoveredSystem: BodySystemId | null;
  highlightedSystems?: Set<BodySystemId> | null;
  canHover?: boolean;
  onSelectSystem: (system: BodySystemId | 'all') => void;
  onHoverSystem: (system: BodySystemId | null) => void;
}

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
    anchorX: 182,
    anchorY: 44,
    boxX: 204,
    boxY: 32,
    boxWidth: 96,
    align: 'right',
  },
  [BodySystemId.Respiratory]: {
    anchorX: 124,
    anchorY: 134,
    boxX: 10,
    boxY: 122,
    boxWidth: 106,
    align: 'left',
  },
  [BodySystemId.Cardio]: {
    anchorX: 180,
    anchorY: 134,
    boxX: 204,
    boxY: 122,
    boxWidth: 96,
    align: 'right',
  },
  [BodySystemId.Digestive]: {
    anchorX: 190,
    anchorY: 196,
    boxX: 206,
    boxY: 184,
    boxWidth: 102,
    align: 'right',
  },
  [BodySystemId.Skeletal]: {
    anchorX: 126,
    anchorY: 240,
    boxX: 10,
    boxY: 228,
    boxWidth: 98,
    align: 'left',
  },
  [BodySystemId.Muscular]: {
    anchorX: 202,
    anchorY: 296,
    boxX: 214,
    boxY: 284,
    boxWidth: 98,
    align: 'right',
  },
};

interface OrganGlowLayerProps {
  opacity: number;
  haloOpacity: number;
  isStrained: boolean;
  animationDelay: string;
  shapes: ReactNode;
}

/**
 * Purely visual organ glow overlay (pointer-events: none).
 * Never changes size, scale, or position on hover — highlights solely through
 * GPU-composited opacity and static blurred glow intensity.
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
      {/* Static wider halo whose opacity rises on hover/selection or strained state */}
      <g
        className="system-glow-layer pointer-events-none"
        style={{ opacity: haloOpacity }}
        filter="url(#zone-glow-halo)"
      >
        {shapes}
      </g>

      {/* Core soft blurred organ shape with calm ~3s opacity-only pulse */}
      <g
        className={
          isStrained
            ? 'system-layer-strained-pulse pointer-events-none'
            : 'system-layer-pulse pointer-events-none'
        }
        style={{ animationDelay }}
        filter="url(#zone-glow-core)"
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
  onSelectSystem,
  onHoverSystem,
}: InteractiveBodySvgProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const handleLayerToggle = (system: BodySystemId) => {
    onSelectSystem(selectedSystem === system ? 'all' : system);
  };

  const handleZoneHover = (system: BodySystemId | null) => {
    if (!canHover) {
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
      handleLayerToggle(system);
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
      return highlightedSystems.has(system) ? tone.activeOpacity : 0.14;
    }
    if (selectedSystem !== 'all') {
      if (selectedSystem === system) {
        return tone.activeOpacity;
      }
      return hoveredSystem === system ? tone.ambientOpacity : 0.14;
    }
    if (hoveredSystem !== null) {
      return hoveredSystem === system ? tone.activeOpacity : 0.22;
    }
    return tone.ambientOpacity;
  };

  const getHaloOpacity = (system: BodySystemId, tone: ScoreVisualTone): number => {
    const emphasized = isEmphasized(system);
    if (tone.isStrained) {
      return emphasized ? 0.85 : 0.48;
    }
    return emphasized ? 0.6 : 0;
  };

  const skeletalTone = getScoreVisualTone(scores.skeletal);
  const muscularTone = getScoreVisualTone(scores.muscular);
  const respiratoryTone = getScoreVisualTone(scores.respiratory);
  const cardioTone = getScoreVisualTone(scores.cardio);
  const digestiveTone = getScoreVisualTone(scores.digestive);
  const neuralTone = getScoreVisualTone(scores.neural);

  // Hover tooltips render in the separate pointer-offset HTML overlay layer;
  // keep the static non-interactive callout only when a system is locked/selected without active hover.
  const staticSelectedLabelSystem: BodySystemId | null =
    selectedSystem !== 'all' && hoveredSystem === null ? selectedSystem : null;

  return (
    <div className="relative aspect-[2/3] h-[340px] shrink-0 select-none sm:h-[420px] xl:h-[440px]">
      {/* Translucent Holographic Anatomical Base Image kept permanently mounted & crisp underneath */}
      {!imgFailed && (
        <img
          src={HOLOGRAPHIC_BODY_SRC}
          alt="Translucent cyan holographic anatomical human figure"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="hologram-blend-mask pointer-events-none h-full w-full object-contain opacity-95"
        />
      )}

      {/* SVG container itself is pointer-events: none; ONLY the static transparent hit areas capture events */}
      <svg
        viewBox="0 0 320 480"
        className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
        role="img"
        aria-label="Interactive human body digital twin with six clickable physiological system zones"
      >
        <defs>
          {/* Static core organ blur (never swapped during interaction) */}
          <filter id="zone-glow-core" x="-45%" y="-45%" width="190%" height="190%">
            <feGaussianBlur stdDeviation="8" />
          </filter>

          {/* Static outer halo blur modulated purely by CSS opacity */}
          <filter id="zone-glow-halo" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="14" />
          </filter>
        </defs>

        {/* Fallback vector silhouette only if image fails to load */}
        {imgFailed && (
          <path
            d="M160 22 C178 22 188 36 188 54 C188 70 178 82 170 86 L170 98 C196 104 218 114 224 136 L248 242 C250 250 240 256 232 250 L206 168 L198 238 L206 282 L198 446 C197 456 182 458 179 448 L164 316 L160 306 L156 316 L141 448 C138 458 123 456 122 446 L114 282 L122 238 L114 168 L88 250 C80 256 70 250 72 242 L96 136 C102 114 124 104 150 98 L150 86 C142 82 132 70 132 54 C132 36 142 22 160 22 Z"
            fill="rgba(15, 23, 42, 0.72)"
            stroke="#22D3EE"
            strokeWidth="1.4"
            strokeOpacity="0.6"
            className="pointer-events-none"
          />
        )}

        {/* ===================================================================== */}
        {/* LAYER A: PURELY VISUAL GLOW + OUTLINE OVERLAY (pointer-events: none)  */}
        {/* Zero scale/size/position changes on hover — opacity & glow only       */}
        {/* ===================================================================== */}
        <g aria-hidden="true" className="pointer-events-none">
          {/* Skeletal Glow + Outline */}
          <OrganGlowLayer
            opacity={getZoneOpacity(BodySystemId.Skeletal, skeletalTone)}
            haloOpacity={getHaloOpacity(BodySystemId.Skeletal, skeletalTone)}
            isStrained={skeletalTone.isStrained}
            animationDelay="0s"
            shapes={
              <>
                <rect x="153" y="84" width="14" height="156" rx="7" fill={skeletalTone.glowColor} />
                <path
                  d="M124 226 C130 248 145 258 160 258 C175 258 190 248 196 226 L184 218 L160 230 L136 218 Z"
                  fill={skeletalTone.glowColor}
                />
              </>
            }
          />
          <g
            fill="none"
            stroke={skeletalTone.outlineStroke}
            strokeWidth="1.25"
            className="system-glow-layer pointer-events-none"
            style={{ opacity: isEmphasized(BodySystemId.Skeletal) ? 0.95 : 0 }}
          >
            <rect x="154" y="84" width="12" height="148" rx="6" strokeDasharray="4 3" />
            <path d="M124 226 C130 248 145 258 160 258 C175 258 190 248 196 226 L184 218 L160 230 L136 218 Z" />
          </g>

          {/* Muscular Glow + Outline */}
          <OrganGlowLayer
            opacity={getZoneOpacity(BodySystemId.Muscular, muscularTone)}
            haloOpacity={getHaloOpacity(BodySystemId.Muscular, muscularTone)}
            isStrained={muscularTone.isStrained}
            animationDelay="0.5s"
            shapes={
              <>
                <ellipse cx="110" cy="122" rx="12" ry="18" transform="rotate(14 110 122)" fill={muscularTone.glowColor} />
                <ellipse cx="210" cy="122" rx="12" ry="18" transform="rotate(-14 210 122)" fill={muscularTone.glowColor} />
                <ellipse cx="96" cy="176" rx="9" ry="25" transform="rotate(17 96 176)" fill={muscularTone.glowColor} />
                <ellipse cx="224" cy="176" rx="9" ry="25" transform="rotate(-17 224 176)" fill={muscularTone.glowColor} />
                <ellipse cx="134" cy="296" rx="15" ry="38" fill={muscularTone.glowColor} />
                <ellipse cx="186" cy="296" rx="15" ry="38" fill={muscularTone.glowColor} />
                <ellipse cx="134" cy="390" rx="11" ry="28" fill={muscularTone.glowColor} />
                <ellipse cx="186" cy="390" rx="11" ry="28" fill={muscularTone.glowColor} />
              </>
            }
          />
          <g
            fill="none"
            stroke={muscularTone.outlineStroke}
            strokeWidth="1.2"
            className="system-glow-layer pointer-events-none"
            style={{ opacity: isEmphasized(BodySystemId.Muscular) ? 0.92 : 0 }}
          >
            <ellipse cx="110" cy="122" rx="11" ry="17" transform="rotate(14 110 122)" />
            <ellipse cx="210" cy="122" rx="11" ry="17" transform="rotate(-14 210 122)" />
            <ellipse cx="96" cy="176" rx="8.5" ry="24" transform="rotate(17 96 176)" />
            <ellipse cx="224" cy="176" rx="8.5" ry="24" transform="rotate(-17 224 176)" />
            <ellipse cx="134" cy="296" rx="15" ry="37" />
            <ellipse cx="186" cy="296" rx="15" ry="37" />
            <ellipse cx="134" cy="390" rx="10" ry="27" />
            <ellipse cx="186" cy="390" rx="10" ry="27" />
          </g>

          {/* Respiratory Glow + Outline */}
          <OrganGlowLayer
            opacity={getZoneOpacity(BodySystemId.Respiratory, respiratoryTone)}
            haloOpacity={getHaloOpacity(BodySystemId.Respiratory, respiratoryTone)}
            isStrained={respiratoryTone.isStrained}
            animationDelay="1.0s"
            shapes={
              <>
                <path
                  d="M154 104 C136 105 125 122 126 142 C127 156 136 164 149 159 C155 156 156 146 156 134 Z"
                  fill={respiratoryTone.glowColor}
                />
                <path
                  d="M166 104 C184 105 195 122 194 142 C193 156 184 164 171 159 C165 156 164 146 164 134 Z"
                  fill={respiratoryTone.glowColor}
                />
              </>
            }
          />
          <g
            fill="none"
            stroke={respiratoryTone.outlineStroke}
            strokeWidth="1.25"
            className="system-glow-layer pointer-events-none"
            style={{ opacity: isEmphasized(BodySystemId.Respiratory) ? 0.95 : 0 }}
          >
            <path d="M154 104 C136 105 125 122 126 142 C127 156 136 164 149 159 C155 156 156 146 156 134 Z" />
            <path d="M166 104 C184 105 195 122 194 142 C193 156 184 164 171 159 C165 156 164 146 164 134 Z" />
          </g>

          {/* Cardio Glow + Outline */}
          <OrganGlowLayer
            opacity={getZoneOpacity(BodySystemId.Cardio, cardioTone)}
            haloOpacity={getHaloOpacity(BodySystemId.Cardio, cardioTone)}
            isStrained={cardioTone.isStrained}
            animationDelay="1.5s"
            shapes={
              <path
                d="M164 117 C173 111 182 120 179 134 C176 146 165 153 160 156 C154 150 147 140 149 128 C151 119 159 114 164 117 Z"
                fill={cardioTone.glowColor}
              />
            }
          />
          <path
            d="M164 117 C173 111 182 120 179 134 C176 146 165 153 160 156 C154 150 147 140 149 128 C151 119 159 114 164 117 Z"
            fill="none"
            stroke={cardioTone.outlineStroke}
            strokeWidth="1.3"
            className="system-glow-layer pointer-events-none"
            style={{ opacity: isEmphasized(BodySystemId.Cardio) ? 0.98 : 0 }}
          />

          {/* Digestive Glow + Outline */}
          <OrganGlowLayer
            opacity={getZoneOpacity(BodySystemId.Digestive, digestiveTone)}
            haloOpacity={getHaloOpacity(BodySystemId.Digestive, digestiveTone)}
            isStrained={digestiveTone.isStrained}
            animationDelay="2.0s"
            shapes={
              <path
                d="M132 162 C144 152 178 154 186 168 C191 182 190 214 178 224 C168 231 152 231 142 224 C130 214 128 182 132 162 Z"
                fill={digestiveTone.glowColor}
              />
            }
          />
          <path
            d="M132 162 C144 152 178 154 186 168 C191 182 190 214 178 224 C168 231 152 231 142 224 C130 214 128 182 132 162 Z"
            fill="none"
            stroke={digestiveTone.outlineStroke}
            strokeWidth="1.25"
            className="system-glow-layer pointer-events-none"
            style={{ opacity: isEmphasized(BodySystemId.Digestive) ? 0.95 : 0 }}
          />

          {/* Neural Glow + Outline */}
          <OrganGlowLayer
            opacity={getZoneOpacity(BodySystemId.Neural, neuralTone)}
            haloOpacity={getHaloOpacity(BodySystemId.Neural, neuralTone)}
            isStrained={neuralTone.isStrained}
            animationDelay="2.5s"
            shapes={
              <>
                <ellipse cx="160" cy="44" rx="22" ry="23" fill={neuralTone.glowColor} />
                <rect x="156" y="64" width="8" height="22" rx="4" fill={neuralTone.glowColor} />
              </>
            }
          />
          <ellipse
            cx="160"
            cy="44"
            rx="21"
            ry="22"
            fill="none"
            stroke={neuralTone.outlineStroke}
            strokeWidth="1.25"
            className="system-glow-layer pointer-events-none"
            style={{ opacity: isEmphasized(BodySystemId.Neural) ? 0.95 : 0 }}
          />
        </g>

        {/* Static non-interactive callout only when a zone is selected and pointer is not hovering */}
        {staticSelectedLabelSystem && (
          <SelectedZoneCallout
            system={staticSelectedLabelSystem}
            score={scores[staticSelectedLabelSystem]}
          />
        )}

        {/* Static precision near-edge organ boundary anchors (unanimated, pointer-events: none) */}
        <g aria-hidden="true" className="pointer-events-none">
          {/* Left-edge anchors (targets for Sleep, Food, Movement cards) */}
          <circle data-system-anchor-left={BodySystemId.Neural} cx="138" cy="44" r="1" fill="transparent" />
          <circle data-system-anchor-left={BodySystemId.Respiratory} cx="126" cy="134" r="1" fill="transparent" />
          <circle data-system-anchor-left={BodySystemId.Cardio} cx="149" cy="136" r="1" fill="transparent" />
          <circle data-system-anchor-left={BodySystemId.Digestive} cx="130" cy="194" r="1" fill="transparent" />
          <circle data-system-anchor-left={BodySystemId.Skeletal} cx="125" cy="240" r="1" fill="transparent" />
          <circle data-system-anchor-left={BodySystemId.Muscular} cx="120" cy="296" r="1" fill="transparent" />

          {/* Right-edge anchors (targets for Screen Time, Stress cards) */}
          <circle data-system-anchor-right={BodySystemId.Neural} cx="182" cy="44" r="1" fill="transparent" />
          <circle data-system-anchor-right={BodySystemId.Respiratory} cx="194" cy="134" r="1" fill="transparent" />
          <circle data-system-anchor-right={BodySystemId.Cardio} cx="179" cy="136" r="1" fill="transparent" />
          <circle data-system-anchor-right={BodySystemId.Digestive} cx="190" cy="194" r="1" fill="transparent" />
          <circle data-system-anchor-right={BodySystemId.Skeletal} cx="195" cy="240" r="1" fill="transparent" />
          <circle data-system-anchor-right={BodySystemId.Muscular} cx="200" cy="296" r="1" fill="transparent" />
        </g>

        {/* ===================================================================== */}
        {/* LAYER B: FIXED-SIZE TRANSPARENT HIT AREAS (pointer-events ONLY here)  */}
        {/* Completely stationary geometry; never scales, pulses, or moves        */}
        {/* ===================================================================== */}
        <g aria-label="Interactive physiological system hotspots">
          {/* Skeletal fixed hit area (spine + pelvis) */}
          <g
            role="button"
            tabIndex={0}
            aria-pressed={isSelected(BodySystemId.Skeletal)}
            aria-label={`${BODY_SYSTEM_LABELS[BodySystemId.Skeletal]} system, score ${scores.skeletal} out of 100, ${skeletalTone.label}`}
            onClick={(e) => {
              e.stopPropagation();
              handleLayerToggle(BodySystemId.Skeletal);
            }}
            onKeyDown={(e) => handleLayerKeyDown(e, BodySystemId.Skeletal)}
            onMouseEnter={() => handleZoneHover(BodySystemId.Skeletal)}
            onMouseLeave={() => handleZoneHover(null)}
            className="cursor-pointer touch-manipulation focus:outline-none"
            style={{ pointerEvents: 'all' }}
          >
            <path d="M150 82 L170 82 L170 220 L198 220 L198 262 L122 262 L122 220 L150 220 Z" fill="transparent" />
          </g>

          {/* Muscular fixed hit area (arms + legs) */}
          <g
            role="button"
            tabIndex={0}
            aria-pressed={isSelected(BodySystemId.Muscular)}
            aria-label={`${BODY_SYSTEM_LABELS[BodySystemId.Muscular]} system, score ${scores.muscular} out of 100, ${muscularTone.label}`}
            onClick={(e) => {
              e.stopPropagation();
              handleLayerToggle(BodySystemId.Muscular);
            }}
            onKeyDown={(e) => handleLayerKeyDown(e, BodySystemId.Muscular)}
            onMouseEnter={() => handleZoneHover(BodySystemId.Muscular)}
            onMouseLeave={() => handleZoneHover(null)}
            className="cursor-pointer touch-manipulation focus:outline-none"
            style={{ pointerEvents: 'all' }}
          >
            <ellipse cx="104" cy="150" rx="20" ry="52" transform="rotate(15 104 150)" fill="transparent" />
            <ellipse cx="216" cy="150" rx="20" ry="52" transform="rotate(-15 216 150)" fill="transparent" />
            <ellipse cx="134" cy="338" rx="20" ry="86" fill="transparent" />
            <ellipse cx="186" cy="338" rx="20" ry="86" fill="transparent" />
          </g>

          {/* Respiratory fixed hit area (lungs) */}
          <g
            role="button"
            tabIndex={0}
            aria-pressed={isSelected(BodySystemId.Respiratory)}
            aria-label={`${BODY_SYSTEM_LABELS[BodySystemId.Respiratory]} system, score ${scores.respiratory} out of 100, ${respiratoryTone.label}`}
            onClick={(e) => {
              e.stopPropagation();
              handleLayerToggle(BodySystemId.Respiratory);
            }}
            onKeyDown={(e) => handleLayerKeyDown(e, BodySystemId.Respiratory)}
            onMouseEnter={() => handleZoneHover(BodySystemId.Respiratory)}
            onMouseLeave={() => handleZoneHover(null)}
            className="cursor-pointer touch-manipulation focus:outline-none"
            style={{ pointerEvents: 'all' }}
          >
            <rect x="122" y="102" width="76" height="62" rx="18" fill="transparent" />
          </g>

          {/* Cardio fixed hit area (heart) */}
          <g
            role="button"
            tabIndex={0}
            aria-pressed={isSelected(BodySystemId.Cardio)}
            aria-label={`${BODY_SYSTEM_LABELS[BodySystemId.Cardio]} system, score ${scores.cardio} out of 100, ${cardioTone.label}`}
            onClick={(e) => {
              e.stopPropagation();
              handleLayerToggle(BodySystemId.Cardio);
            }}
            onKeyDown={(e) => handleLayerKeyDown(e, BodySystemId.Cardio)}
            onMouseEnter={() => handleZoneHover(BodySystemId.Cardio)}
            onMouseLeave={() => handleZoneHover(null)}
            className="cursor-pointer touch-manipulation focus:outline-none"
            style={{ pointerEvents: 'all' }}
          >
            <circle cx="164" cy="134" r="24" fill="transparent" />
          </g>

          {/* Digestive fixed hit area (abdomen) */}
          <g
            role="button"
            tabIndex={0}
            aria-pressed={isSelected(BodySystemId.Digestive)}
            aria-label={`${BODY_SYSTEM_LABELS[BodySystemId.Digestive]} system, score ${scores.digestive} out of 100, ${digestiveTone.label}`}
            onClick={(e) => {
              e.stopPropagation();
              handleLayerToggle(BodySystemId.Digestive);
            }}
            onKeyDown={(e) => handleLayerKeyDown(e, BodySystemId.Digestive)}
            onMouseEnter={() => handleZoneHover(BodySystemId.Digestive)}
            onMouseLeave={() => handleZoneHover(null)}
            className="cursor-pointer touch-manipulation focus:outline-none"
            style={{ pointerEvents: 'all' }}
          >
            <rect x="128" y="156" width="64" height="72" rx="16" fill="transparent" />
          </g>

          {/* Neural fixed hit area (brain) */}
          <g
            role="button"
            tabIndex={0}
            aria-pressed={isSelected(BodySystemId.Neural)}
            aria-label={`${BODY_SYSTEM_LABELS[BodySystemId.Neural]} system, score ${scores.neural} out of 100, ${neuralTone.label}`}
            onClick={(e) => {
              e.stopPropagation();
              handleLayerToggle(BodySystemId.Neural);
            }}
            onKeyDown={(e) => handleLayerKeyDown(e, BodySystemId.Neural)}
            onMouseEnter={() => handleZoneHover(BodySystemId.Neural)}
            onMouseLeave={() => handleZoneHover(null)}
            className="cursor-pointer touch-manipulation focus:outline-none"
            style={{ pointerEvents: 'all' }}
          >
            <circle cx="160" cy="46" r="30" fill="transparent" />
          </g>
        </g>
      </svg>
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
      {/* Thin leader tick */}
      <line
        x1={spec.anchorX}
        y1={spec.anchorY}
        x2={lineEndX}
        y2={lineEndY}
        stroke={tone.outlineStroke}
        strokeWidth="1"
        strokeOpacity="0.85"
      />
      <circle
        cx={spec.anchorX}
        cy={spec.anchorY}
        r="2.4"
        fill={tone.outlineStroke}
      />

      {/* Crisp dark label frame */}
      <rect
        x={spec.boxX}
        y={spec.boxY}
        width={spec.boxWidth}
        height="24"
        rx="4"
        fill="#07090E"
        fillOpacity="0.92"
        stroke={tone.outlineStroke}
        strokeWidth="1"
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
