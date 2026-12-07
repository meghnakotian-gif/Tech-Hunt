import type { KeyboardEvent } from 'react';
import {
  BODY_SYSTEM_LABELS,
  BodySystemId,
  SystemScores,
} from '../engine/systemScoringEngine';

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
      fill: 'rgba(16, 185, 129, 0.22)',
      textClass: 'text-emerald-400',
      dotClass: 'bg-emerald-400',
    };
  }
  if (score >= 55) {
    return {
      label: 'Moderate',
      isStrained: false,
      stroke: '#F59E0B',
      fill: 'rgba(245, 158, 11, 0.22)',
      textClass: 'text-amber-400',
      dotClass: 'bg-amber-400',
    };
  }
  return {
    label: 'Strained',
    isStrained: true,
    stroke: '#FB3765',
    fill: 'rgba(251, 55, 101, 0.34)',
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
      return highlightedSystems.has(system) ? 1 : 0.22;
    }
    if (selectedSystem === 'all') {
      if (hoveredSystem && hoveredSystem !== system) {
        return 0.32;
      }
      return 1;
    }
    if (selectedSystem === system) {
      return 1;
    }
    return hoveredSystem === system ? 0.65 : 0.2;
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

  const getLayerFilter = (system: BodySystemId, tone: ScoreVisualTone): string | undefined => {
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

  return (
    <svg
      key={dayKey}
      viewBox="0 0 300 480"
      className="body-day-redraw h-[340px] w-auto select-none sm:h-[420px]"
      role="img"
      aria-label="Interactive human body digital twin with six clickable physiological system layers"
    >
      <defs>
        <filter id="system-soft-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3.2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="system-strained-glow" x="-45%" y="-45%" width="190%" height="190%">
          <feGaussianBlur stdDeviation="3.5" result="innerBlur" />
          <feGaussianBlur stdDeviation="8.5" result="outerBlur" />
          <feMerge>
            <feMergeNode in="outerBlur" />
            <feMergeNode in="innerBlur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Center calibration axis */}
      <line
        x1="150"
        y1="14"
        x2="150"
        y2="466"
        stroke="#1E293B"
        strokeWidth="1"
        strokeDasharray="4 4"
      />

      {/* Base Human Body Silhouette Shell */}
      <path
        d="M150 24
           C169 24 181 38 181 58
           C181 74 172 86 164 91
           L164 104
           C192 109 216 120 223 142
           L242 238
           C244 248 234 254 226 249
           L205 170
           L197 242
           L206 286
           L198 446
           C197 456 182 458 179 448
           L162 320
           L150 308
           L138 320
           L121 448
           C118 458 103 456 102 446
           L94 286
           L103 242
           L95 170
           L74 249
           C66 254 56 248 58 238
           L77 142
           C84 120 108 109 136 104
           L136 91
           C128 86 119 74 119 58
           C119 38 131 24 150 24 Z"
        fill="rgba(15, 23, 42, 0.72)"
        stroke="#334155"
        strokeWidth="1.5"
      />

      {/* LAYER 1: SKELETAL SYSTEM */}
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
          {/* Spine vertebrae column */}
          <line
            x1="150"
            y1="96"
            x2="150"
            y2="278"
            stroke={skeletalTone.stroke}
            strokeWidth={isHighlighted(BodySystemId.Skeletal) ? '2.6' : '2'}
            strokeDasharray="6 4"
          />
          {/* Clavicles */}
          <path
            d="M100 124 Q125 114 150 122 Q175 114 200 124"
            fill="none"
            stroke={skeletalTone.stroke}
            strokeWidth="2"
          />
          {/* Ribcage arches */}
          <path d="M114 142 Q150 152 186 142" fill="none" stroke={skeletalTone.stroke} strokeWidth="1.5" strokeOpacity="0.75" />
          <path d="M111 158 Q150 168 189 158" fill="none" stroke={skeletalTone.stroke} strokeWidth="1.5" strokeOpacity="0.75" />
          <path d="M115 174 Q150 183 185 174" fill="none" stroke={skeletalTone.stroke} strokeWidth="1.5" strokeOpacity="0.75" />
          {/* Pelvis */}
          <path
            d="M112 268 C118 286 136 296 150 296 C164 296 182 286 188 268 L178 258 L150 272 L122 258 Z"
            fill={skeletalTone.fill}
            stroke={skeletalTone.stroke}
            strokeWidth="1.8"
          />
          {/* Long bones: femurs, tibias, humeri */}
          <line x1="122" y1="286" x2="115" y2="366" stroke={skeletalTone.stroke} strokeWidth="2.4" />
          <line x1="115" y1="366" x2="111" y2="442" stroke={skeletalTone.stroke} strokeWidth="2" />
          <line x1="178" y1="286" x2="185" y2="366" stroke={skeletalTone.stroke} strokeWidth="2.4" />
          <line x1="185" y1="366" x2="189" y2="442" stroke={skeletalTone.stroke} strokeWidth="2" />
          <line x1="98" y1="126" x2="78" y2="188" stroke={skeletalTone.stroke} strokeWidth="2" />
          <line x1="78" y1="188" x2="66" y2="240" stroke={skeletalTone.stroke} strokeWidth="1.8" />
          <line x1="202" y1="126" x2="222" y2="188" stroke={skeletalTone.stroke} strokeWidth="2" />
          <line x1="222" y1="188" x2="234" y2="240" stroke={skeletalTone.stroke} strokeWidth="1.8" />
          {/* Joint articulation nodes */}
          {[
            [98, 126],
            [202, 126],
            [78, 188],
            [222, 188],
            [122, 286],
            [178, 286],
            [115, 366],
            [185, 366],
            [111, 442],
            [189, 442],
          ].map(([cx, cy]) => (
            <circle
              key={`joint-${cx}-${cy}`}
              cx={cx}
              cy={cy}
              r="4.2"
              fill="#070A12"
              stroke={skeletalTone.stroke}
              strokeWidth="1.8"
            />
          ))}
        </g>
        {/* Invisible expanded hit area for easy clicking on pelvis & lower limbs */}
        <path
          d="M104 256 L196 256 L200 448 L174 448 L168 308 L132 308 L126 448 L100 448 Z"
          fill="transparent"
        />
      </g>

      {/* LAYER 2: MUSCULAR SYSTEM */}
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
          {/* Deltoids & upper arms */}
          <path
            d="M96 122 C82 128 76 146 78 164 L92 162 C94 146 98 134 106 126 Z"
            fill={muscularTone.fill}
            stroke={muscularTone.stroke}
            strokeWidth="1.5"
          />
          <path
            d="M204 122 C218 128 224 146 222 164 L208 162 C206 146 202 134 194 126 Z"
            fill={muscularTone.fill}
            stroke={muscularTone.stroke}
            strokeWidth="1.5"
          />
          {/* Biceps / forearms */}
          <ellipse
            cx="78"
            cy="190"
            rx="8"
            ry="20"
            transform="rotate(14 78 190)"
            fill={muscularTone.fill}
            stroke={muscularTone.stroke}
            strokeWidth="1.4"
          />
          <ellipse
            cx="222"
            cy="190"
            rx="8"
            ry="20"
            transform="rotate(-14 222 190)"
            fill={muscularTone.fill}
            stroke={muscularTone.stroke}
            strokeWidth="1.4"
          />
          {/* Quadriceps */}
          <path
            d="M104 294 C98 318 100 344 108 360 L126 358 C132 340 132 316 128 294 Z"
            fill={muscularTone.fill}
            stroke={muscularTone.stroke}
            strokeWidth="1.6"
          />
          <path
            d="M196 294 C202 318 200 344 192 360 L174 358 C168 340 168 316 172 294 Z"
            fill={muscularTone.fill}
            stroke={muscularTone.stroke}
            strokeWidth="1.6"
          />
          {/* Calves */}
          <ellipse
            cx="111"
            cy="404"
            rx="9"
            ry="24"
            fill={muscularTone.fill}
            stroke={muscularTone.stroke}
            strokeWidth="1.4"
          />
          <ellipse
            cx="189"
            cy="404"
            rx="9"
            ry="24"
            fill={muscularTone.fill}
            stroke={muscularTone.stroke}
            strokeWidth="1.4"
          />
          {/* Core obliques */}
          <path
            d="M106 190 C102 212 104 234 110 250"
            fill="none"
            stroke={muscularTone.stroke}
            strokeWidth="2.2"
          />
          <path
            d="M194 190 C198 212 196 234 190 250"
            fill="none"
            stroke={muscularTone.stroke}
            strokeWidth="2.2"
          />
        </g>
      </g>

      {/* LAYER 3: RESPIRATORY SYSTEM */}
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
            x1="150"
            y1="94"
            x2="150"
            y2="132"
            stroke={respiratoryTone.stroke}
            strokeWidth="2.8"
          />
          {/* Left lung lobe */}
          <path
            d="M144 128 C126 128 112 142 110 164 C108 182 116 196 132 194 C140 193 145 186 145 174 Z"
            fill={respiratoryTone.fill}
            stroke={respiratoryTone.stroke}
            strokeWidth="1.7"
          />
          {/* Right lung lobe */}
          <path
            d="M156 128 C174 128 188 142 190 164 C192 182 184 196 168 194 C160 193 155 186 155 174 Z"
            fill={respiratoryTone.fill}
            stroke={respiratoryTone.stroke}
            strokeWidth="1.7"
          />
          {/* Bronchial branches */}
          <path
            d="M150 132 L134 150 M134 150 L122 164 M134 150 L136 174"
            fill="none"
            stroke={respiratoryTone.stroke}
            strokeWidth="1.3"
          />
          <path
            d="M150 132 L166 150 M166 150 L178 164 M166 150 L164 174"
            fill="none"
            stroke={respiratoryTone.stroke}
            strokeWidth="1.3"
          />
        </g>
      </g>

      {/* LAYER 4: CARDIOVASCULAR SYSTEM */}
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
          {/* Anatomical heart silhouette */}
          <path
            d="M154 146
               C162 138 175 144 172 158
               C169 170 156 179 152 184
               C146 178 136 168 139 155
               C141 146 149 142 154 146 Z"
            fill={cardioTone.fill}
            stroke={cardioTone.stroke}
            strokeWidth="2"
          />
          {/* Aortic trunk & major vascular channels */}
          <path
            d="M152 142 C152 128 158 122 162 128 L156 266"
            fill="none"
            stroke={cardioTone.stroke}
            strokeWidth="1.7"
          />
          <path
            d="M152 126 L104 138 L76 228"
            fill="none"
            stroke={cardioTone.stroke}
            strokeWidth="1.2"
            strokeOpacity="0.8"
          />
          <path
            d="M158 126 L196 138 L224 228"
            fill="none"
            stroke={cardioTone.stroke}
            strokeWidth="1.2"
            strokeOpacity="0.8"
          />
          <path
            d="M156 266 L128 338 L118 424"
            fill="none"
            stroke={cardioTone.stroke}
            strokeWidth="1.3"
            strokeOpacity="0.8"
          />
          <path
            d="M156 266 L172 338 L182 424"
            fill="none"
            stroke={cardioTone.stroke}
            strokeWidth="1.3"
            strokeOpacity="0.8"
          />
        </g>
        {/* Expanded hit target around heart */}
        <circle cx="155" cy="162" r="22" fill="transparent" />
      </g>

      {/* LAYER 5: DIGESTIVE SYSTEM */}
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
          {/* Stomach J-curve */}
          <path
            d="M152 198 C166 196 176 206 174 218 C172 228 158 232 146 226 C140 222 142 212 148 206 Z"
            fill={digestiveTone.fill}
            stroke={digestiveTone.stroke}
            strokeWidth="1.7"
          />
          {/* Liver outline */}
          <path
            d="M124 202 C136 196 146 200 146 210 C140 216 128 220 120 214 Z"
            fill={digestiveTone.fill}
            stroke={digestiveTone.stroke}
            strokeWidth="1.4"
          />
          {/* Intestinal coil */}
          <path
            d="M126 232 C126 228 174 228 174 236 C174 244 126 240 126 248 C126 256 174 252 174 260 C174 268 134 268 150 276"
            fill="none"
            stroke={digestiveTone.stroke}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </g>
        {/* Expanded abdominal hit area */}
        <rect x="118" y="194" width="64" height="86" rx="14" fill="transparent" />
      </g>

      {/* LAYER 6: NEURAL SYSTEM */}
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
          {/* Cranial brain silhouette */}
          <path
            d="M150 32
               C164 32 174 42 174 56
               C174 68 164 76 155 76
               L150 72
               L145 76
               C136 76 126 68 126 56
               C126 42 136 32 150 32 Z"
            fill={neuralTone.fill}
            stroke={neuralTone.stroke}
            strokeWidth="1.9"
          />
          {/* Cortical sulcus folds */}
          <path
            d="M136 48 Q144 44 148 52 M152 52 Q156 44 164 48 M136 60 Q144 64 148 58 M152 58 Q156 64 164 60"
            fill="none"
            stroke={neuralTone.stroke}
            strokeWidth="1.2"
          />
          {/* Brainstem & central spinal nerve cord */}
          <line
            x1="150"
            y1="74"
            x2="150"
            y2="246"
            stroke={neuralTone.stroke}
            strokeWidth="1.6"
          />
          {/* Peripheral brachial & sciatic nerve plexuses */}
          <path
            d="M150 108 L112 126 L86 172"
            fill="none"
            stroke={neuralTone.stroke}
            strokeWidth="1.1"
            strokeDasharray="3 3"
          />
          <path
            d="M150 108 L188 126 L214 172"
            fill="none"
            stroke={neuralTone.stroke}
            strokeWidth="1.1"
            strokeDasharray="3 3"
          />
          <circle cx="150" cy="54" r="3.5" fill={neuralTone.stroke} />
        </g>
        {/* Generous cranial hit area */}
        <circle cx="150" cy="56" r="30" fill="transparent" />
      </g>

      {/* Precision anchor markers measured by the causal-line SVG overlay */}
      <g aria-hidden="true" className="pointer-events-none">
        <circle data-system-anchor={BodySystemId.Neural} cx="150" cy="56" r="1" fill="transparent" />
        <circle data-system-anchor={BodySystemId.Respiratory} cx="132" cy="160" r="1" fill="transparent" />
        <circle data-system-anchor={BodySystemId.Cardio} cx="158" cy="160" r="1" fill="transparent" />
        <circle data-system-anchor={BodySystemId.Digestive} cx="150" cy="232" r="1" fill="transparent" />
        <circle data-system-anchor={BodySystemId.Skeletal} cx="150" cy="276" r="1" fill="transparent" />
        <circle data-system-anchor={BodySystemId.Muscular} cx="186" cy="326" r="1" fill="transparent" />
      </g>
    </svg>
  );
}
