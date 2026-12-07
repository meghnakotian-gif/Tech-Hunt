import { useState, type KeyboardEvent } from 'react';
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
      ambientOpacity: 0.5,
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
    ambientOpacity: 0.64,
    activeOpacity: 0.92,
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

export function InteractiveBodySvg({
  dayKey,
  scores,
  selectedSystem,
  hoveredSystem,
  highlightedSystems = null,
  onSelectSystem,
  onHoverSystem,
}: InteractiveBodySvgProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const handleLayerToggle = (system: BodySystemId) => {
    onSelectSystem(selectedSystem === system ? 'all' : system);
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

  const getGlowFilter = (system: BodySystemId, tone: ScoreVisualTone): string => {
    if (tone.isStrained) {
      return isEmphasized(system)
        ? 'url(#zone-glow-strained-active)'
        : 'url(#zone-glow-strained)';
    }
    return isEmphasized(system)
      ? 'url(#zone-glow-active)'
      : 'url(#zone-glow-ambient)';
  };

  const getPulseClass = (tone: ScoreVisualTone): string =>
    tone.isStrained ? 'system-layer-strained-pulse' : 'system-layer-pulse';

  const skeletalTone = getScoreVisualTone(scores.skeletal);
  const muscularTone = getScoreVisualTone(scores.muscular);
  const respiratoryTone = getScoreVisualTone(scores.respiratory);
  const cardioTone = getScoreVisualTone(scores.cardio);
  const digestiveTone = getScoreVisualTone(scores.digestive);
  const neuralTone = getScoreVisualTone(scores.neural);

  const labelSystem: BodySystemId | null =
    selectedSystem !== 'all' ? selectedSystem : hoveredSystem;

  return (
    <div
      key={dayKey}
      className="body-day-redraw relative aspect-[2/3] h-[360px] select-none sm:h-[440px]"
    >
      {/* Translucent Holographic Anatomical Base Image kept crisp & visible underneath */}
      {!imgFailed && (
        <img
          src={HOLOGRAPHIC_BODY_SRC}
          alt="Translucent cyan holographic anatomical human figure"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="hologram-blend-mask pointer-events-none h-full w-full object-contain opacity-95"
        />
      )}

      {/* Soft Organ-Shaped Glow Overlays + Selected Outline & Label (2:3 -> 320x480) */}
      <svg
        viewBox="0 0 320 480"
        className="absolute inset-0 h-full w-full overflow-visible"
        role="img"
        aria-label="Interactive human body digital twin with six clickable physiological system zones"
      >
        <defs>
          {/* Ambient soft organ blur */}
          <filter id="zone-glow-ambient" x="-45%" y="-45%" width="190%" height="190%">
            <feGaussianBlur stdDeviation="8" />
          </filter>

          {/* Brighter focused glow when selected or hovered */}
          <filter id="zone-glow-active" x="-55%" y="-55%" width="210%" height="210%">
            <feGaussianBlur stdDeviation="5" result="core" />
            <feGaussianBlur stdDeviation="12" result="halo" />
            <feMerge>
              <feMergeNode in="halo" />
              <feMergeNode in="core" />
            </feMerge>
          </filter>

          {/* Stronger dual-pass crimson glow for red strained systems */}
          <filter id="zone-glow-strained" x="-55%" y="-55%" width="210%" height="210%">
            <feGaussianBlur stdDeviation="6" result="core" />
            <feGaussianBlur stdDeviation="13" result="halo" />
            <feMerge>
              <feMergeNode in="halo" />
              <feMergeNode in="core" />
            </feMerge>
          </filter>

          {/* Brightest strained glow when selected */}
          <filter id="zone-glow-strained-active" x="-65%" y="-65%" width="230%" height="230%">
            <feGaussianBlur stdDeviation="5" result="core" />
            <feGaussianBlur stdDeviation="15" result="halo" />
            <feMerge>
              <feMergeNode in="halo" />
              <feMergeNode in="halo" />
              <feMergeNode in="core" />
            </feMerge>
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
          />
        )}

        {/* ZONE 1: SPINE & PELVIS (SKELETAL SYSTEM) */}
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
          onMouseEnter={() => onHoverSystem(BodySystemId.Skeletal)}
          onMouseLeave={() => onHoverSystem(null)}
          className="cursor-pointer focus:outline-none"
        >
          {/* Soft blurred spine + pelvis organ glow */}
          <g
            style={{
              opacity: getZoneOpacity(BodySystemId.Skeletal, skeletalTone),
              mixBlendMode: 'screen',
              transition: 'opacity 200ms ease-out',
            }}
          >
            <g
              className={getPulseClass(skeletalTone)}
              style={{ animationDelay: '0s' }}
              filter={getGlowFilter(BodySystemId.Skeletal, skeletalTone)}
            >
              {/* Spinal column glow */}
              <rect
                x="153"
                y="84"
                width="14"
                height="156"
                rx="7"
                fill={skeletalTone.glowColor}
              />
              {/* Pelvic arch glow */}
              <path
                d="M124 226 C130 248 145 258 160 258 C175 258 190 248 196 226 L184 218 L160 230 L136 218 Z"
                fill={skeletalTone.glowColor}
              />
            </g>
          </g>

          {/* Thin crisp outline when selected or hovered */}
          {isEmphasized(BodySystemId.Skeletal) && (
            <g fill="none" stroke={skeletalTone.outlineStroke} strokeWidth="1.25" strokeOpacity="0.95">
              <rect x="154" y="84" width="12" height="148" rx="6" strokeDasharray="4 3" />
              <path d="M124 226 C130 248 145 258 160 258 C175 258 190 248 196 226 L184 218 L160 230 L136 218 Z" />
            </g>
          )}

          {/* Clickable hit target */}
          <path d="M150 82 L170 82 L170 220 L198 220 L198 262 L122 262 L122 220 L150 220 Z" fill="transparent" />
        </g>

        {/* ZONE 2: MUSCLES (MUSCULAR SYSTEM — shoulders, arms, thighs, calves) */}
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
          onMouseEnter={() => onHoverSystem(BodySystemId.Muscular)}
          onMouseLeave={() => onHoverSystem(null)}
          className="cursor-pointer focus:outline-none"
        >
          {/* Soft blurred limb & shoulder muscle glows */}
          <g
            style={{
              opacity: getZoneOpacity(BodySystemId.Muscular, muscularTone),
              mixBlendMode: 'screen',
              transition: 'opacity 200ms ease-out',
            }}
          >
            <g
              className={getPulseClass(muscularTone)}
              style={{ animationDelay: '0.45s' }}
              filter={getGlowFilter(BodySystemId.Muscular, muscularTone)}
            >
              {/* Left & right deltoids */}
              <ellipse cx="110" cy="122" rx="12" ry="18" transform="rotate(14 110 122)" fill={muscularTone.glowColor} />
              <ellipse cx="210" cy="122" rx="12" ry="18" transform="rotate(-14 210 122)" fill={muscularTone.glowColor} />
              {/* Left & right upper arms */}
              <ellipse cx="96" cy="176" rx="9" ry="25" transform="rotate(17 96 176)" fill={muscularTone.glowColor} />
              <ellipse cx="224" cy="176" rx="9" ry="25" transform="rotate(-17 224 176)" fill={muscularTone.glowColor} />
              {/* Left & right quadriceps */}
              <ellipse cx="134" cy="296" rx="15" ry="38" fill={muscularTone.glowColor} />
              <ellipse cx="186" cy="296" rx="15" ry="38" fill={muscularTone.glowColor} />
              {/* Left & right calves */}
              <ellipse cx="134" cy="390" rx="11" ry="28" fill={muscularTone.glowColor} />
              <ellipse cx="186" cy="390" rx="11" ry="28" fill={muscularTone.glowColor} />
            </g>
          </g>

          {/* Thin crisp outline when selected or hovered */}
          {isEmphasized(BodySystemId.Muscular) && (
            <g fill="none" stroke={muscularTone.outlineStroke} strokeWidth="1.2" strokeOpacity="0.92">
              <ellipse cx="110" cy="122" rx="11" ry="17" transform="rotate(14 110 122)" />
              <ellipse cx="210" cy="122" rx="11" ry="17" transform="rotate(-14 210 122)" />
              <ellipse cx="96" cy="176" rx="8.5" ry="24" transform="rotate(17 96 176)" />
              <ellipse cx="224" cy="176" rx="8.5" ry="24" transform="rotate(-17 224 176)" />
              <ellipse cx="134" cy="296" rx="15" ry="37" />
              <ellipse cx="186" cy="296" rx="15" ry="37" />
              <ellipse cx="134" cy="390" rx="10" ry="27" />
              <ellipse cx="186" cy="390" rx="10" ry="27" />
            </g>
          )}

          {/* Clickable hit targets on limbs & thighs */}
          <g fill="transparent">
            <ellipse cx="104" cy="150" rx="20" ry="52" transform="rotate(15 104 150)" />
            <ellipse cx="216" cy="150" rx="20" ry="52" transform="rotate(-15 216 150)" />
            <ellipse cx="134" cy="338" rx="20" ry="86" />
            <ellipse cx="186" cy="338" rx="20" ry="86" />
          </g>
        </g>

        {/* ZONE 3: LUNGS (RESPIRATORY SYSTEM) */}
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
          onMouseEnter={() => onHoverSystem(BodySystemId.Respiratory)}
          onMouseLeave={() => onHoverSystem(null)}
          className="cursor-pointer focus:outline-none"
        >
          {/* Soft blurred bilateral lung glows */}
          <g
            style={{
              opacity: getZoneOpacity(BodySystemId.Respiratory, respiratoryTone),
              mixBlendMode: 'screen',
              transition: 'opacity 200ms ease-out',
            }}
          >
            <g
              className={getPulseClass(respiratoryTone)}
              style={{ animationDelay: '0.9s' }}
              filter={getGlowFilter(BodySystemId.Respiratory, respiratoryTone)}
            >
              <path
                d="M154 104 C136 105 125 122 126 142 C127 156 136 164 149 159 C155 156 156 146 156 134 Z"
                fill={respiratoryTone.glowColor}
              />
              <path
                d="M166 104 C184 105 195 122 194 142 C193 156 184 164 171 159 C165 156 164 146 164 134 Z"
                fill={respiratoryTone.glowColor}
              />
            </g>
          </g>

          {/* Thin crisp lung outline when selected or hovered */}
          {isEmphasized(BodySystemId.Respiratory) && (
            <g fill="none" stroke={respiratoryTone.outlineStroke} strokeWidth="1.25" strokeOpacity="0.95">
              <path d="M154 104 C136 105 125 122 126 142 C127 156 136 164 149 159 C155 156 156 146 156 134 Z" />
              <path d="M166 104 C184 105 195 122 194 142 C193 156 184 164 171 159 C165 156 164 146 164 134 Z" />
            </g>
          )}

          {/* Clickable hit target */}
          <rect x="122" y="102" width="76" height="62" rx="18" fill="transparent" />
        </g>

        {/* ZONE 4: HEART (CARDIOVASCULAR SYSTEM) */}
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
          onMouseEnter={() => onHoverSystem(BodySystemId.Cardio)}
          onMouseLeave={() => onHoverSystem(null)}
          className="cursor-pointer focus:outline-none"
        >
          {/* Soft blurred heart glow */}
          <g
            style={{
              opacity: getZoneOpacity(BodySystemId.Cardio, cardioTone),
              mixBlendMode: 'screen',
              transition: 'opacity 200ms ease-out',
            }}
          >
            <g
              className={getPulseClass(cardioTone)}
              style={{ animationDelay: '1.35s' }}
              filter={getGlowFilter(BodySystemId.Cardio, cardioTone)}
            >
              <path
                d="M164 117 C173 111 182 120 179 134 C176 146 165 153 160 156 C154 150 147 140 149 128 C151 119 159 114 164 117 Z"
                fill={cardioTone.glowColor}
              />
            </g>
          </g>

          {/* Thin crisp cardiac outline when selected or hovered */}
          {isEmphasized(BodySystemId.Cardio) && (
            <path
              d="M164 117 C173 111 182 120 179 134 C176 146 165 153 160 156 C154 150 147 140 149 128 C151 119 159 114 164 117 Z"
              fill="none"
              stroke={cardioTone.outlineStroke}
              strokeWidth="1.3"
              strokeOpacity="0.98"
            />
          )}

          {/* Generous heart click target */}
          <circle cx="164" cy="134" r="20" fill="transparent" />
        </g>

        {/* ZONE 5: ABDOMEN (DIGESTIVE SYSTEM — liver, stomach, intestines) */}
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
          onMouseEnter={() => onHoverSystem(BodySystemId.Digestive)}
          onMouseLeave={() => onHoverSystem(null)}
          className="cursor-pointer focus:outline-none"
        >
          {/* Soft blurred abdominal organ glow */}
          <g
            style={{
              opacity: getZoneOpacity(BodySystemId.Digestive, digestiveTone),
              mixBlendMode: 'screen',
              transition: 'opacity 200ms ease-out',
            }}
          >
            <g
              className={getPulseClass(digestiveTone)}
              style={{ animationDelay: '1.8s' }}
              filter={getGlowFilter(BodySystemId.Digestive, digestiveTone)}
            >
              <path
                d="M132 162 C144 152 178 154 186 168 C191 182 190 214 178 224 C168 231 152 231 142 224 C130 214 128 182 132 162 Z"
                fill={digestiveTone.glowColor}
              />
            </g>
          </g>

          {/* Thin crisp abdominal contour when selected or hovered */}
          {isEmphasized(BodySystemId.Digestive) && (
            <path
              d="M132 162 C144 152 178 154 186 168 C191 182 190 214 178 224 C168 231 152 231 142 224 C130 214 128 182 132 162 Z"
              fill="none"
              stroke={digestiveTone.outlineStroke}
              strokeWidth="1.25"
              strokeOpacity="0.95"
            />
          )}

          {/* Generous abdominal hit area */}
          <rect x="128" y="154" width="64" height="78" rx="16" fill="transparent" />
        </g>

        {/* ZONE 6: BRAIN (NEURAL SYSTEM) */}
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
          onMouseEnter={() => onHoverSystem(BodySystemId.Neural)}
          onMouseLeave={() => onHoverSystem(null)}
          className="cursor-pointer focus:outline-none"
        >
          {/* Soft blurred cranial brain glow */}
          <g
            style={{
              opacity: getZoneOpacity(BodySystemId.Neural, neuralTone),
              mixBlendMode: 'screen',
              transition: 'opacity 200ms ease-out',
            }}
          >
            <g
              className={getPulseClass(neuralTone)}
              style={{ animationDelay: '2.25s' }}
              filter={getGlowFilter(BodySystemId.Neural, neuralTone)}
            >
              <ellipse cx="160" cy="44" rx="22" ry="23" fill={neuralTone.glowColor} />
              <rect x="156" y="64" width="8" height="22" rx="4" fill={neuralTone.glowColor} />
            </g>
          </g>

          {/* Thin crisp cranial brain outline when selected or hovered */}
          {isEmphasized(BodySystemId.Neural) && (
            <ellipse
              cx="160"
              cy="44"
              rx="21"
              ry="22"
              fill="none"
              stroke={neuralTone.outlineStroke}
              strokeWidth="1.25"
              strokeOpacity="0.95"
            />
          )}

          {/* Generous cranial hit area */}
          <circle cx="160" cy="46" r="28" fill="transparent" />
        </g>

        {/* Selected / Hovered Zone Thin Leader Line & Crisp Callout Label */}
        {labelSystem && (
          <SelectedZoneCallout
            system={labelSystem}
            score={scores[labelSystem]}
          />
        )}

        {/* Precision near-edge organ boundary anchors for left-side and right-side causal curves */}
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
      </svg>
    </div>
  );
}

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
