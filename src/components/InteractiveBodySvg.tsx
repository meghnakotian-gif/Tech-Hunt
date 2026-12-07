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
  fill: string;
  textClass: string;
  dotClass: string;
}

export function getScoreVisualTone(score: number): ScoreVisualTone {
  if (score >= 75) {
    return {
      label: 'Optimal',
      isStrained: false,
      stroke: '#10B981',
      fill: 'rgba(16, 185, 129, 0.24)',
      textClass: 'text-emerald-400',
      dotClass: 'bg-emerald-400',
    };
  }
  if (score >= 55) {
    return {
      label: 'Moderate',
      isStrained: false,
      stroke: '#F59E0B',
      fill: 'rgba(245, 158, 11, 0.26)',
      textClass: 'text-amber-400',
      dotClass: 'bg-amber-400',
    };
  }
  return {
    label: 'Strained',
    isStrained: true,
    stroke: '#FB3765',
    fill: 'rgba(251, 55, 101, 0.36)',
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

  const getLayerOpacity = (system: BodySystemId): number => {
    if (highlightedSystems && highlightedSystems.size > 0) {
      return highlightedSystems.has(system) ? 1 : 0.18;
    }
    if (selectedSystem === 'all') {
      if (hoveredSystem && hoveredSystem !== system) {
        return 0.25;
      }
      return 0.92;
    }
    if (selectedSystem === system) {
      return 1;
    }
    return hoveredSystem === system ? 0.65 : 0.16;
  };

  const isHighlighted = (system: BodySystemId): boolean =>
    selectedSystem === system ||
    hoveredSystem === system ||
    Boolean(highlightedSystems?.has(system));

  const skeletalTone = getScoreVisualTone(scores.skeletal);
  const muscularTone = getScoreVisualTone(scores.muscular);
  const respiratoryTone = getScoreVisualTone(scores.respiratory);
  const cardioTone = getScoreVisualTone(scores.cardio);
  const digestiveTone = getScoreVisualTone(scores.digestive);
  const neuralTone = getScoreVisualTone(scores.neural);

  const getLayerFilter = (
    system: BodySystemId,
    tone: ScoreVisualTone
  ): string | undefined => {
    if (tone.isStrained) {
      return 'url(#system-strained-glow)';
    }
    if (isHighlighted(system)) {
      return 'url(#system-soft-glow)';
    }
    return undefined;
  };

  const getPulseClass = (tone: ScoreVisualTone): string =>
    tone.isStrained ? 'system-layer-strained-pulse' : 'system-layer-pulse';

  const hasSingleFocus =
    selectedSystem !== 'all' ||
    hoveredSystem !== null ||
    Boolean(highlightedSystems && highlightedSystems.size > 0);

  return (
    <div
      key={dayKey}
      className="body-day-redraw relative aspect-[2/3] h-[360px] select-none sm:h-[440px]"
    >
      {/* Translucent Holographic Anatomical Base Image blended seamlessly into scanner grid */}
      {!imgFailed && (
        <img
          src={HOLOGRAPHIC_BODY_SRC}
          alt="Translucent cyan holographic anatomical human figure"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`hologram-blend-mask pointer-events-none h-full w-full object-contain transition-opacity duration-200 ${
            hasSingleFocus ? 'opacity-70' : 'opacity-95'
          }`}
        />
      )}

      {/* Precision-Aligned Interactive 6-System Clickable Overlay (2:3 -> 320x480) */}
      <svg
        viewBox="0 0 320 480"
        className="absolute inset-0 h-full w-full"
        role="img"
        aria-label="Interactive human body digital twin with six clickable physiological system layers"
      >
        <defs>
          <filter id="system-soft-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="system-strained-glow" x="-45%" y="-45%" width="190%" height="190%">
            <feGaussianBlur stdDeviation="4" result="innerBlur" />
            <feGaussianBlur stdDeviation="9.5" result="outerBlur" />
            <feMerge>
              <feMergeNode in="outerBlur" />
              <feMergeNode in="innerBlur" />
              <feMergeNode in="SourceGraphic" />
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

        {/* LAYER 1: SKELETAL SYSTEM (Spine, clavicles, ribcage, pelvis, limb joints) */}
        <g
          role="button"
          tabIndex={0}
          aria-pressed={selectedSystem === BodySystemId.Skeletal}
          aria-label={`${BODY_SYSTEM_LABELS[BodySystemId.Skeletal]} system, score ${scores.skeletal} out of 100, ${skeletalTone.label}`}
          onClick={(e) => {
            e.stopPropagation();
            handleLayerToggle(BodySystemId.Skeletal);
          }}
          onKeyDown={(e) => handleLayerKeyDown(e, BodySystemId.Skeletal)}
          onMouseEnter={() => onHoverSystem(BodySystemId.Skeletal)}
          onMouseLeave={() => onHoverSystem(null)}
          style={{ opacity: getLayerOpacity(BodySystemId.Skeletal) }}
          className="cursor-pointer transition-opacity duration-200 focus:outline-none"
        >
          <g
            className={getPulseClass(skeletalTone)}
            style={{ animationDelay: '0s' }}
            filter={getLayerFilter(BodySystemId.Skeletal, skeletalTone)}
          >
            {/* Spine column */}
            <line
              x1="160"
              y1="82"
              x2="160"
              y2="246"
              stroke={skeletalTone.stroke}
              strokeWidth={isHighlighted(BodySystemId.Skeletal) ? '2.4' : '1.6'}
              strokeDasharray="5 4"
            />
            {/* Clavicles */}
            <path
              d="M114 108 Q138 100 160 106 Q182 100 206 108"
              fill="none"
              stroke={skeletalTone.stroke}
              strokeWidth="1.7"
            />
            {/* Pelvis contour */}
            <path
              d="M126 226 C132 246 146 256 160 256 C174 256 188 246 194 226 L184 218 L160 232 L136 218 Z"
              fill={skeletalTone.fill}
              stroke={skeletalTone.stroke}
              strokeWidth="1.6"
            />
            {/* Femur & tibia structural lines */}
            <line x1="136" y1="248" x2="138" y2="344" stroke={skeletalTone.stroke} strokeWidth="1.8" />
            <line x1="138" y1="344" x2="138" y2="438" stroke={skeletalTone.stroke} strokeWidth="1.6" />
            <line x1="184" y1="248" x2="182" y2="344" stroke={skeletalTone.stroke} strokeWidth="1.8" />
            <line x1="182" y1="344" x2="182" y2="438" stroke={skeletalTone.stroke} strokeWidth="1.6" />
            {/* Articulated joint nodes */}
            {[
              [114, 112],
              [206, 112],
              [136, 248],
              [184, 248],
              [138, 344],
              [182, 344],
              [138, 438],
              [182, 438],
            ].map(([cx, cy]) => (
              <circle
                key={`joint-${cx}-${cy}`}
                cx={cx}
                cy={cy}
                r="4"
                fill="#070A12"
                fillOpacity="0.65"
                stroke={skeletalTone.stroke}
                strokeWidth="1.6"
              />
            ))}
          </g>
          {/* Generous pelvis & knee hit area */}
          <path
            d="M122 216 L198 216 L196 264 L124 264 Z"
            fill="transparent"
          />
        </g>

        {/* LAYER 2: MUSCULAR SYSTEM (Deltoids, arms, quadriceps, calves) */}
        <g
          role="button"
          tabIndex={0}
          aria-pressed={selectedSystem === BodySystemId.Muscular}
          aria-label={`${BODY_SYSTEM_LABELS[BodySystemId.Muscular]} system, score ${scores.muscular} out of 100, ${muscularTone.label}`}
          onClick={(e) => {
            e.stopPropagation();
            handleLayerToggle(BodySystemId.Muscular);
          }}
          onKeyDown={(e) => handleLayerKeyDown(e, BodySystemId.Muscular)}
          onMouseEnter={() => onHoverSystem(BodySystemId.Muscular)}
          onMouseLeave={() => onHoverSystem(null)}
          style={{ opacity: getLayerOpacity(BodySystemId.Muscular) }}
          className="cursor-pointer transition-opacity duration-200 focus:outline-none"
        >
          <g
            className={getPulseClass(muscularTone)}
            style={{ animationDelay: '0.45s' }}
            filter={getLayerFilter(BodySystemId.Muscular, muscularTone)}
          >
            {/* Deltoids */}
            <ellipse
              cx="110"
              cy="120"
              rx="10"
              ry="16"
              transform="rotate(14 110 120)"
              fill={muscularTone.fill}
              stroke={muscularTone.stroke}
              strokeWidth="1.4"
            />
            <ellipse
              cx="210"
              cy="120"
              rx="10"
              ry="16"
              transform="rotate(-14 210 120)"
              fill={muscularTone.fill}
              stroke={muscularTone.stroke}
              strokeWidth="1.4"
            />
            {/* Upper & lower arm muscle contours */}
            <ellipse
              cx="96"
              cy="176"
              rx="8"
              ry="24"
              transform="rotate(17 96 176)"
              fill={muscularTone.fill}
              stroke={muscularTone.stroke}
              strokeWidth="1.3"
            />
            <ellipse
              cx="224"
              cy="176"
              rx="8"
              ry="24"
              transform="rotate(-17 224 176)"
              fill={muscularTone.fill}
              stroke={muscularTone.stroke}
              strokeWidth="1.3"
            />
            {/* Quadriceps */}
            <ellipse
              cx="134"
              cy="296"
              rx="14"
              ry="34"
              fill={muscularTone.fill}
              stroke={muscularTone.stroke}
              strokeWidth="1.5"
            />
            <ellipse
              cx="186"
              cy="296"
              rx="14"
              ry="34"
              fill={muscularTone.fill}
              stroke={muscularTone.stroke}
              strokeWidth="1.5"
            />
            {/* Calves */}
            <ellipse
              cx="134"
              cy="388"
              rx="10"
              ry="26"
              fill={muscularTone.fill}
              stroke={muscularTone.stroke}
              strokeWidth="1.3"
            />
            <ellipse
              cx="186"
              cy="388"
              rx="10"
              ry="26"
              fill={muscularTone.fill}
              stroke={muscularTone.stroke}
              strokeWidth="1.3"
            />
          </g>
        </g>

        {/* LAYER 3: RESPIRATORY SYSTEM (Trachea & left/right lung lobes) */}
        <g
          role="button"
          tabIndex={0}
          aria-pressed={selectedSystem === BodySystemId.Respiratory}
          aria-label={`${BODY_SYSTEM_LABELS[BodySystemId.Respiratory]} system, score ${scores.respiratory} out of 100, ${respiratoryTone.label}`}
          onClick={(e) => {
            e.stopPropagation();
            handleLayerToggle(BodySystemId.Respiratory);
          }}
          onKeyDown={(e) => handleLayerKeyDown(e, BodySystemId.Respiratory)}
          onMouseEnter={() => onHoverSystem(BodySystemId.Respiratory)}
          onMouseLeave={() => onHoverSystem(null)}
          style={{ opacity: getLayerOpacity(BodySystemId.Respiratory) }}
          className="cursor-pointer transition-opacity duration-200 focus:outline-none"
        >
          <g
            className={getPulseClass(respiratoryTone)}
            style={{ animationDelay: '0.9s' }}
            filter={getLayerFilter(BodySystemId.Respiratory, respiratoryTone)}
          >
            {/* Trachea */}
            <line
              x1="160"
              y1="82"
              x2="160"
              y2="112"
              stroke={respiratoryTone.stroke}
              strokeWidth="2.4"
            />
            {/* Viewer-left lung */}
            <path
              d="M154 106 C138 106 128 122 128 140 C128 154 136 162 148 158 C154 156 156 146 156 136 Z"
              fill={respiratoryTone.fill}
              stroke={respiratoryTone.stroke}
              strokeWidth="1.6"
            />
            {/* Viewer-right lung */}
            <path
              d="M166 106 C182 106 192 122 192 140 C192 154 184 162 172 158 C166 156 164 146 164 136 Z"
              fill={respiratoryTone.fill}
              stroke={respiratoryTone.stroke}
              strokeWidth="1.6"
            />
          </g>
        </g>

        {/* LAYER 4: CARDIOVASCULAR SYSTEM (Heart & aortic trunk) */}
        <g
          role="button"
          tabIndex={0}
          aria-pressed={selectedSystem === BodySystemId.Cardio}
          aria-label={`${BODY_SYSTEM_LABELS[BodySystemId.Cardio]} system, score ${scores.cardio} out of 100, ${cardioTone.label}`}
          onClick={(e) => {
            e.stopPropagation();
            handleLayerToggle(BodySystemId.Cardio);
          }}
          onKeyDown={(e) => handleLayerKeyDown(e, BodySystemId.Cardio)}
          onMouseEnter={() => onHoverSystem(BodySystemId.Cardio)}
          onMouseLeave={() => onHoverSystem(null)}
          style={{ opacity: getLayerOpacity(BodySystemId.Cardio) }}
          className="cursor-pointer transition-opacity duration-200 focus:outline-none"
        >
          <g
            className={getPulseClass(cardioTone)}
            style={{ animationDelay: '1.35s' }}
            filter={getLayerFilter(BodySystemId.Cardio, cardioTone)}
          >
            {/* Heart silhouette aligned precisely to holographic heart */}
            <path
              d="M163 120 C171 114 180 122 177 134 C174 144 164 150 160 153 C155 148 148 140 150 129 C152 121 158 117 163 120 Z"
              fill={cardioTone.fill}
              stroke={cardioTone.stroke}
              strokeWidth="1.9"
            />
            {/* Subtle vascular branches */}
            <path
              d="M161 116 L161 98 M160 153 L160 226"
              fill="none"
              stroke={cardioTone.stroke}
              strokeWidth="1.4"
              strokeOpacity="0.8"
            />
          </g>
          {/* Generous heart click target */}
          <circle cx="164" cy="134" r="19" fill="transparent" />
        </g>

        {/* LAYER 5: DIGESTIVE SYSTEM (Liver, stomach & intestines) */}
        <g
          role="button"
          tabIndex={0}
          aria-pressed={selectedSystem === BodySystemId.Digestive}
          aria-label={`${BODY_SYSTEM_LABELS[BodySystemId.Digestive]} system, score ${scores.digestive} out of 100, ${digestiveTone.label}`}
          onClick={(e) => {
            e.stopPropagation();
            handleLayerToggle(BodySystemId.Digestive);
          }}
          onKeyDown={(e) => handleLayerKeyDown(e, BodySystemId.Digestive)}
          onMouseEnter={() => onHoverSystem(BodySystemId.Digestive)}
          onMouseLeave={() => onHoverSystem(null)}
          style={{ opacity: getLayerOpacity(BodySystemId.Digestive) }}
          className="cursor-pointer transition-opacity duration-200 focus:outline-none"
        >
          <g
            className={getPulseClass(digestiveTone)}
            style={{ animationDelay: '1.8s' }}
            filter={getLayerFilter(BodySystemId.Digestive, digestiveTone)}
          >
            {/* Liver & stomach region */}
            <path
              d="M132 162 C142 152 178 154 186 168 C188 178 176 184 160 182 C144 180 130 174 132 162 Z"
              fill={digestiveTone.fill}
              stroke={digestiveTone.stroke}
              strokeWidth="1.5"
            />
            {/* Intestinal abdomen loop */}
            <rect
              x="136"
              y="184"
              width="48"
              height="44"
              rx="14"
              fill={digestiveTone.fill}
              stroke={digestiveTone.stroke}
              strokeWidth="1.6"
            />
          </g>
          {/* Generous abdominal hit area */}
          <rect x="130" y="154" width="60" height="78" rx="14" fill="transparent" />
        </g>

        {/* LAYER 6: NEURAL SYSTEM (Brain & cranial/spinal nerve pathways) */}
        <g
          role="button"
          tabIndex={0}
          aria-pressed={selectedSystem === BodySystemId.Neural}
          aria-label={`${BODY_SYSTEM_LABELS[BodySystemId.Neural]} system, score ${scores.neural} out of 100, ${neuralTone.label}`}
          onClick={(e) => {
            e.stopPropagation();
            handleLayerToggle(BodySystemId.Neural);
          }}
          onKeyDown={(e) => handleLayerKeyDown(e, BodySystemId.Neural)}
          onMouseEnter={() => onHoverSystem(BodySystemId.Neural)}
          onMouseLeave={() => onHoverSystem(null)}
          style={{ opacity: getLayerOpacity(BodySystemId.Neural) }}
          className="cursor-pointer transition-opacity duration-200 focus:outline-none"
        >
          <g
            className={getPulseClass(neuralTone)}
            style={{ animationDelay: '2.25s' }}
            filter={getLayerFilter(BodySystemId.Neural, neuralTone)}
          >
            {/* Cranial brain contour aligned to holographic head */}
            <ellipse
              cx="160"
              cy="44"
              rx="20"
              ry="22"
              fill={neuralTone.fill}
              stroke={neuralTone.stroke}
              strokeWidth="1.8"
            />
            {/* Central brainstem & spinal nerve cord */}
            <line
              x1="160"
              y1="66"
              x2="160"
              y2="218"
              stroke={neuralTone.stroke}
              strokeWidth="1.5"
              strokeOpacity="0.85"
            />
            <circle cx="160" cy="44" r="3" fill={neuralTone.stroke} />
          </g>
          {/* Generous cranial hit area */}
          <circle cx="160" cy="48" r="28" fill="transparent" />
        </g>

        {/* Precision anchor markers measured by the causal-line SVG overlay */}
        <g aria-hidden="true" className="pointer-events-none">
          <circle data-system-anchor={BodySystemId.Neural} cx="160" cy="44" r="1" fill="transparent" />
          <circle data-system-anchor={BodySystemId.Respiratory} cx="138" cy="134" r="1" fill="transparent" />
          <circle data-system-anchor={BodySystemId.Cardio} cx="164" cy="134" r="1" fill="transparent" />
          <circle data-system-anchor={BodySystemId.Digestive} cx="160" cy="196" r="1" fill="transparent" />
          <circle data-system-anchor={BodySystemId.Skeletal} cx="160" cy="240" r="1" fill="transparent" />
          <circle data-system-anchor={BodySystemId.Muscular} cx="186" cy="296" r="1" fill="transparent" />
        </g>
      </svg>
    </div>
  );
}
