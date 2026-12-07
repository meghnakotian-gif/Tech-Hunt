import {
  DailyBiometricLog,
  SleepQuality,
  WorkoutIntensity,
} from '../data/demoProfile';

export enum BodySystemId {
  Neural = 'neural',
  Cardio = 'cardio',
  Respiratory = 'respiratory',
  Muscular = 'muscular',
  Skeletal = 'skeletal',
  Digestive = 'digestive',
}

export enum LifestyleCategory {
  Sleep = 'sleep',
  Food = 'food',
  Movement = 'movement',
  ScreenTime = 'screenTime',
  Stress = 'stress',
}

export interface CausalLink {
  cause: string;
  effect: string;
  system: BodySystemId;
  category: LifestyleCategory;
  delta: number;
}

export interface SystemScores {
  neural: number;
  cardio: number;
  respiratory: number;
  muscular: number;
  skeletal: number;
  digestive: number;
}

export interface SingleSystemEvaluation {
  score: number;
  links: CausalLink[];
}

export interface DailyTwinEvaluation {
  scores: SystemScores;
  causalLinks: CausalLink[];
}

export const BODY_SYSTEM_LABELS: Record<BodySystemId, string> = {
  [BodySystemId.Neural]: 'Neural',
  [BodySystemId.Cardio]: 'Cardio',
  [BodySystemId.Respiratory]: 'Respiratory',
  [BodySystemId.Muscular]: 'Muscular',
  [BodySystemId.Skeletal]: 'Skeletal',
  [BodySystemId.Digestive]: 'Digestive',
};

export const LIFESTYLE_CATEGORY_LABELS: Record<LifestyleCategory, string> = {
  [LifestyleCategory.Sleep]: 'Sleep',
  [LifestyleCategory.Food]: 'Food & Hydration',
  [LifestyleCategory.Movement]: 'Movement',
  [LifestyleCategory.ScreenTime]: 'Screen Time',
  [LifestyleCategory.Stress]: 'Stress',
};

/**
 * Clamp any raw system score into the normalized 0-100 integer range.
 */
export function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function formatSignedDelta(delta: number): string {
  return delta >= 0 ? `+${delta}` : `${delta}`;
}

function createLink(
  system: BodySystemId,
  category: LifestyleCategory,
  cause: string,
  effectLabel: string,
  delta: number
): CausalLink {
  return {
    cause,
    effect: `${effectLabel} ${formatSignedDelta(delta)}`,
    system,
    category,
    delta,
  };
}

/**
 * Neural System (0-100)
 * Driven primarily by sleep duration, sleep quality, stress load, screen fatigue, and focus balance.
 */
export function evaluateNeuralSystem(day: DailyBiometricLog): SingleSystemEvaluation {
  let score = 72;
  const links: CausalLink[] = [];

  // Rule 1: Sleep duration relative to a 7.0h recovery threshold.
  if (day.sleepHours < 7) {
    const penalty = -Math.round((7 - day.sleepHours) * 11);
    score += penalty;
    links.push(
      createLink(
        BodySystemId.Neural,
        LifestyleCategory.Sleep,
        `sleep ${day.sleepHours}h`,
        'neural recovery',
        penalty
      )
    );
  } else if (day.sleepHours <= 9) {
    const bonus = 10;
    score += bonus;
    links.push(
      createLink(
        BodySystemId.Neural,
        LifestyleCategory.Sleep,
        `sleep ${day.sleepHours}h`,
        'neural recovery',
        bonus
      )
    );
  } else {
    const penalty = -4;
    score += penalty;
    links.push(
      createLink(
        BodySystemId.Neural,
        LifestyleCategory.Sleep,
        `sleep ${day.sleepHours}h`,
        'circadian grogginess',
        penalty
      )
    );
  }

  // Rule 2: Subjective sleep quality modifies deep neural restoration.
  if (day.sleepQuality === SleepQuality.Restorative) {
    score += 8;
    links.push(
      createLink(
        BodySystemId.Neural,
        LifestyleCategory.Sleep,
        'restorative sleep',
        'synaptic recovery',
        8
      )
    );
  } else if (day.sleepQuality === SleepQuality.Good) {
    score += 4;
    links.push(
      createLink(
        BodySystemId.Neural,
        LifestyleCategory.Sleep,
        'good sleep quality',
        'synaptic recovery',
        4
      )
    );
  } else if (day.sleepQuality === SleepQuality.Fair) {
    score -= 4;
    links.push(
      createLink(
        BodySystemId.Neural,
        LifestyleCategory.Sleep,
        'fair sleep quality',
        'neural restoration',
        -4
      )
    );
  } else if (day.sleepQuality === SleepQuality.Poor) {
    score -= 10;
    links.push(
      createLink(
        BodySystemId.Neural,
        LifestyleCategory.Sleep,
        'poor sleep quality',
        'neural restoration',
        -10
      )
    );
  }

  // Rule 3: Psychological stress continuously modulates autonomic & neural load (1-10).
  if (day.stressLevel >= 7) {
    const penalty = -(day.stressLevel - 5) * 4;
    score += penalty;
    links.push(
      createLink(
        BodySystemId.Neural,
        LifestyleCategory.Stress,
        `stress ${day.stressLevel}/10`,
        'neural load',
        penalty
      )
    );
  } else if (day.stressLevel === 6) {
    score -= 5;
    links.push(
      createLink(
        BodySystemId.Neural,
        LifestyleCategory.Stress,
        `stress ${day.stressLevel}/10`,
        'neural load',
        -5
      )
    );
  } else if (day.stressLevel === 5) {
    score -= 2;
    links.push(
      createLink(
        BodySystemId.Neural,
        LifestyleCategory.Stress,
        `stress ${day.stressLevel}/10`,
        'sympathetic load',
        -2
      )
    );
  } else if (day.stressLevel === 4) {
    score += 2;
    links.push(
      createLink(
        BodySystemId.Neural,
        LifestyleCategory.Stress,
        `stress ${day.stressLevel}/10`,
        'autonomic balance',
        2
      )
    );
  } else {
    score += 6;
    links.push(
      createLink(
        BodySystemId.Neural,
        LifestyleCategory.Stress,
        `stress ${day.stressLevel}/10`,
        'autonomic calm',
        6
      )
    );
  }

  // Rule 4: Extended screen exposure beyond 8h contributes to visual/cognitive fatigue.
  if (day.screenHours > 8) {
    const penalty = -Math.round((day.screenHours - 8) * 3);
    score += penalty;
    links.push(
      createLink(
        BodySystemId.Neural,
        LifestyleCategory.ScreenTime,
        `screen ${day.screenHours}h`,
        'cognitive fatigue',
        penalty
      )
    );
  }

  // Rule 5: Productive focus window (4.5-7.5h) reflects stable executive tone.
  if (day.focusHours >= 4.5 && day.focusHours <= 7.5) {
    score += 4;
    links.push(
      createLink(
        BodySystemId.Neural,
        LifestyleCategory.ScreenTime,
        `focus ${day.focusHours}h`,
        'cognitive tone',
        4
      )
    );
  } else if (day.focusHours < 4) {
    score -= 4;
    links.push(
      createLink(
        BodySystemId.Neural,
        LifestyleCategory.ScreenTime,
        `focus ${day.focusHours}h`,
        'mental sharpness',
        -4
      )
    );
  }

  return { score: clampScore(score), links };
}

/**
 * Cardio System (0-100)
 * Driven by daily steps, workout duration/intensity, hydration, sleep, and stress strain.
 */
export function evaluateCardioSystem(day: DailyBiometricLog): SingleSystemEvaluation {
  let score = 68;
  const links: CausalLink[] = [];

  // Rule 1: Daily ambulatory volume supports baseline cardiovascular tone.
  if (day.steps >= 10000) {
    score += 12;
    links.push(
      createLink(
        BodySystemId.Cardio,
        LifestyleCategory.Movement,
        `${day.steps} steps`,
        'aerobic output',
        12
      )
    );
  } else if (day.steps >= 7000) {
    score += 6;
    links.push(
      createLink(
        BodySystemId.Cardio,
        LifestyleCategory.Movement,
        `${day.steps} steps`,
        'aerobic output',
        6
      )
    );
  } else if (day.steps < 6000) {
    score -= 10;
    links.push(
      createLink(
        BodySystemId.Cardio,
        LifestyleCategory.Movement,
        `${day.steps} steps`,
        'cardio activity',
        -10
      )
    );
  }

  // Rule 2: Structured workout conditioning based on intensity and duration.
  if (day.workoutMinutes >= 30) {
    const bonus =
      day.workoutIntensity === WorkoutIntensity.High
        ? 14
        : day.workoutIntensity === WorkoutIntensity.Moderate
          ? 10
          : 5;
    score += bonus;
    links.push(
      createLink(
        BodySystemId.Cardio,
        LifestyleCategory.Movement,
        `${day.workoutMinutes}m ${day.workoutIntensity.toLowerCase()} workout`,
        'cardio conditioning',
        bonus
      )
    );
  } else if (day.workoutMinutes === 0) {
    score -= 4;
    links.push(
      createLink(
        BodySystemId.Cardio,
        LifestyleCategory.Movement,
        '0m workout',
        'cardio stimulus',
        -4
      )
    );
  }

  // Rule 3: Stress continuously modulates vascular tension and heart-rate variability (1-10).
  if (day.stressLevel >= 7) {
    const penalty = -(day.stressLevel - 5) * 3;
    score += penalty;
    links.push(
      createLink(
        BodySystemId.Cardio,
        LifestyleCategory.Stress,
        `stress ${day.stressLevel}/10`,
        'cardiac strain',
        penalty
      )
    );
  } else if (day.stressLevel === 6) {
    score -= 4;
    links.push(
      createLink(
        BodySystemId.Cardio,
        LifestyleCategory.Stress,
        `stress ${day.stressLevel}/10`,
        'vascular tension',
        -4
      )
    );
  } else if (day.stressLevel === 5) {
    score -= 2;
    links.push(
      createLink(
        BodySystemId.Cardio,
        LifestyleCategory.Stress,
        `stress ${day.stressLevel}/10`,
        'vascular tension',
        -2
      )
    );
  } else if (day.stressLevel === 4) {
    score += 2;
    links.push(
      createLink(
        BodySystemId.Cardio,
        LifestyleCategory.Stress,
        `stress ${day.stressLevel}/10`,
        'vascular tone',
        2
      )
    );
  } else {
    score += 5;
    links.push(
      createLink(
        BodySystemId.Cardio,
        LifestyleCategory.Stress,
        `stress ${day.stressLevel}/10`,
        'heart-rate variability',
        5
      )
    );
  }

  // Rule 4: Hydration maintains plasma volume.
  if (day.hydrationLiters < 2.0) {
    score -= 8;
    links.push(
      createLink(
        BodySystemId.Cardio,
        LifestyleCategory.Food,
        `hydration ${day.hydrationLiters}L`,
        'blood volume',
        -8
      )
    );
  } else if (day.hydrationLiters >= 2.5) {
    score += 5;
    links.push(
      createLink(
        BodySystemId.Cardio,
        LifestyleCategory.Food,
        `hydration ${day.hydrationLiters}L`,
        'circulation',
        5
      )
    );
  }

  // Rule 5: Short sleep reduces overnight heart-rate recovery.
  if (day.sleepHours < 6) {
    score -= 8;
    links.push(
      createLink(
        BodySystemId.Cardio,
        LifestyleCategory.Sleep,
        `sleep ${day.sleepHours}h`,
        'heart-rate recovery',
        -8
      )
    );
  }

  return { score: clampScore(score), links };
}

/**
 * Respiratory System (0-100)
 * Driven by aerobic ventilation volume, sitting posture compression, stress breathing, and hydration.
 */
export function evaluateRespiratorySystem(day: DailyBiometricLog): SingleSystemEvaluation {
  let score = 74;
  const links: CausalLink[] = [];

  // Rule 1: Aerobic workout duration expands ventilatory capacity.
  if (day.workoutMinutes >= 45) {
    score += 10;
    links.push(
      createLink(
        BodySystemId.Respiratory,
        LifestyleCategory.Movement,
        `${day.workoutMinutes}m workout`,
        'ventilatory capacity',
        10
      )
    );
  } else if (day.workoutMinutes >= 20) {
    score += 5;
    links.push(
      createLink(
        BodySystemId.Respiratory,
        LifestyleCategory.Movement,
        `${day.workoutMinutes}m workout`,
        'oxygen uptake',
        5
      )
    );
  } else if (day.workoutMinutes === 0) {
    score -= 5;
    links.push(
      createLink(
        BodySystemId.Respiratory,
        LifestyleCategory.Movement,
        '0m workout',
        'aerobic ventilation',
        -5
      )
    );
  }

  // Rule 2: High step count reinforces steady upright breathing.
  if (day.steps >= 10000) {
    score += 6;
    links.push(
      createLink(
        BodySystemId.Respiratory,
        LifestyleCategory.Movement,
        `${day.steps} steps`,
        'respiratory rhythm',
        6
      )
    );
  }

  // Rule 3: Prolonged sitting compresses thoracic expansion.
  if (day.sittingHours > 8) {
    const penalty = -Math.round((day.sittingHours - 8) * 3.5);
    score += penalty;
    links.push(
      createLink(
        BodySystemId.Respiratory,
        LifestyleCategory.Movement,
        `sitting ${day.sittingHours}h`,
        'thoracic expansion',
        penalty
      )
    );
  }

  // Rule 4: Elevated stress encourages shallow upper-chest breathing.
  if (day.stressLevel >= 7) {
    const penalty = -(day.stressLevel - 6) * 3;
    score += penalty;
    links.push(
      createLink(
        BodySystemId.Respiratory,
        LifestyleCategory.Stress,
        `stress ${day.stressLevel}/10`,
        'breathing depth',
        penalty
      )
    );
  }

  // Rule 5: Hydration supports airway mucosal clearance.
  if (day.hydrationLiters < 2.0) {
    score -= 5;
    links.push(
      createLink(
        BodySystemId.Respiratory,
        LifestyleCategory.Food,
        `hydration ${day.hydrationLiters}L`,
        'airway hydration',
        -5
      )
    );
  } else if (day.hydrationLiters >= 2.5) {
    score += 4;
    links.push(
      createLink(
        BodySystemId.Respiratory,
        LifestyleCategory.Food,
        `hydration ${day.hydrationLiters}L`,
        'airway hydration',
        4
      )
    );
  }

  return { score: clampScore(score), links };
}

/**
 * Muscular System (0-100)
 * Driven by training load, protein availability, overnight sleep repair, and hydration.
 */
export function evaluateMuscularSystem(day: DailyBiometricLog): SingleSystemEvaluation {
  let score = 70;
  const links: CausalLink[] = [];

  // Rule 1: Workout stimulus vs acute high-volume fatigue.
  if (day.workoutIntensity === WorkoutIntensity.High && day.workoutMinutes >= 60) {
    score -= 8;
    links.push(
      createLink(
        BodySystemId.Muscular,
        LifestyleCategory.Movement,
        `${day.workoutMinutes}m high workout`,
        'acute muscle fatigue',
        -8
      )
    );
  } else if (day.workoutIntensity === WorkoutIntensity.Moderate && day.workoutMinutes >= 30) {
    score += 10;
    links.push(
      createLink(
        BodySystemId.Muscular,
        LifestyleCategory.Movement,
        `${day.workoutMinutes}m moderate workout`,
        'muscular readiness',
        10
      )
    );
  } else if (day.workoutIntensity === WorkoutIntensity.Light && day.workoutMinutes >= 15) {
    score += 6;
    links.push(
      createLink(
        BodySystemId.Muscular,
        LifestyleCategory.Movement,
        `${day.workoutMinutes}m light activity`,
        'active recovery',
        6
      )
    );
  } else if (day.workoutIntensity === WorkoutIntensity.Rest) {
    score += 4;
    links.push(
      createLink(
        BodySystemId.Muscular,
        LifestyleCategory.Movement,
        'rest day',
        'tissue recovery',
        4
      )
    );
  }

  // Rule 2: Dietary protein supports myofibrillar repair.
  if (day.meals.proteinG >= 130) {
    score += 10;
    links.push(
      createLink(
        BodySystemId.Muscular,
        LifestyleCategory.Food,
        `protein ${day.meals.proteinG}g`,
        'muscle repair',
        10
      )
    );
  } else if (day.meals.proteinG >= 100) {
    score += 4;
    links.push(
      createLink(
        BodySystemId.Muscular,
        LifestyleCategory.Food,
        `protein ${day.meals.proteinG}g`,
        'muscle repair',
        4
      )
    );
  } else {
    score -= 10;
    links.push(
      createLink(
        BodySystemId.Muscular,
        LifestyleCategory.Food,
        `protein ${day.meals.proteinG}g`,
        'protein synthesis',
        -10
      )
    );
  }

  // Rule 3: Deep sleep drives overnight growth-hormone tissue repair.
  if (day.sleepHours >= 7.5) {
    score += 8;
    links.push(
      createLink(
        BodySystemId.Muscular,
        LifestyleCategory.Sleep,
        `sleep ${day.sleepHours}h`,
        'muscle recovery',
        8
      )
    );
  } else if (day.sleepHours < 6) {
    score -= 12;
    links.push(
      createLink(
        BodySystemId.Muscular,
        LifestyleCategory.Sleep,
        `sleep ${day.sleepHours}h`,
        'muscle recovery',
        -12
      )
    );
  }

  // Rule 4: Hydration prevents cramping and aids nutrient transport.
  if (day.hydrationLiters >= 2.8) {
    score += 4;
    links.push(
      createLink(
        BodySystemId.Muscular,
        LifestyleCategory.Food,
        `hydration ${day.hydrationLiters}L`,
        'cellular hydration',
        4
      )
    );
  } else if (day.hydrationLiters < 2.0) {
    score -= 6;
    links.push(
      createLink(
        BodySystemId.Muscular,
        LifestyleCategory.Food,
        `hydration ${day.hydrationLiters}L`,
        'muscle hydration',
        -6
      )
    );
  }

  return { score: clampScore(score), links };
}

/**
 * Skeletal System (0-100)
 * Driven by weight-bearing movement, prolonged sitting posture load, nutritional support, and impact strain.
 */
export function evaluateSkeletalSystem(day: DailyBiometricLog): SingleSystemEvaluation {
  let score = 74;
  const links: CausalLink[] = [];

  // Rule 1: Weight-bearing steps stimulate bone/joint mobility.
  if (day.steps >= 9000) {
    score += 10;
    links.push(
      createLink(
        BodySystemId.Skeletal,
        LifestyleCategory.Movement,
        `${day.steps} steps`,
        'weight-bearing support',
        10
      )
    );
  } else if (day.steps >= 6000) {
    score += 4;
    links.push(
      createLink(
        BodySystemId.Skeletal,
        LifestyleCategory.Movement,
        `${day.steps} steps`,
        'joint mobility',
        4
      )
    );
  } else {
    score -= 8;
    links.push(
      createLink(
        BodySystemId.Skeletal,
        LifestyleCategory.Movement,
        `${day.steps} steps`,
        'weight-bearing load',
        -8
      )
    );
  }

  // Rule 2: Sitting beyond 8h increases spinal and hip joint compression.
  if (day.sittingHours > 8) {
    const penalty = -Math.round((day.sittingHours - 8) * 4);
    score += penalty;
    links.push(
      createLink(
        BodySystemId.Skeletal,
        LifestyleCategory.Movement,
        `sitting ${day.sittingHours}h`,
        'postural strain',
        penalty
      )
    );
  } else if (day.sittingHours <= 6) {
    score += 6;
    links.push(
      createLink(
        BodySystemId.Skeletal,
        LifestyleCategory.Movement,
        `sitting ${day.sittingHours}h`,
        'spinal alignment',
        6
      )
    );
  }

  // Rule 3: Adequate protein supports connective and bone matrix turnover.
  if (day.meals.proteinG >= 120) {
    score += 5;
    links.push(
      createLink(
        BodySystemId.Skeletal,
        LifestyleCategory.Food,
        `protein ${day.meals.proteinG}g`,
        'structural support',
        5
      )
    );
  }

  // Rule 4: Very long high-intensity sessions add short-term joint impact load.
  if (day.workoutIntensity === WorkoutIntensity.High && day.workoutMinutes >= 75) {
    score -= 5;
    links.push(
      createLink(
        BodySystemId.Skeletal,
        LifestyleCategory.Movement,
        `${day.workoutMinutes}m high workout`,
        'joint impact load',
        -5
      )
    );
  }

  return { score: clampScore(score), links };
}

/**
 * Digestive System (0-100)
 * Driven by sugar load, hydration, calorie balance, gut-brain stress, and daily movement.
 */
export function evaluateDigestiveSystem(day: DailyBiometricLog): SingleSystemEvaluation {
  let score = 74;
  const links: CausalLink[] = [];

  // Rule 1: Excess daily sugar above 50g elevates glycemic and gut load.
  if (day.meals.sugarG > 50) {
    const penalty = -Math.round((day.meals.sugarG - 50) * 0.6);
    score += penalty;
    links.push(
      createLink(
        BodySystemId.Digestive,
        LifestyleCategory.Food,
        `sugar ${day.meals.sugarG}g`,
        'glycemic load',
        penalty
      )
    );
  } else if (day.meals.sugarG <= 38) {
    score += 6;
    links.push(
      createLink(
        BodySystemId.Digestive,
        LifestyleCategory.Food,
        `sugar ${day.meals.sugarG}g`,
        'glycemic stability',
        6
      )
    );
  }

  // Rule 2: Hydration is essential for digestive transit.
  if (day.hydrationLiters >= 2.5) {
    score += 8;
    links.push(
      createLink(
        BodySystemId.Digestive,
        LifestyleCategory.Food,
        `hydration ${day.hydrationLiters}L`,
        'gut motility',
        8
      )
    );
  } else if (day.hydrationLiters < 2.0) {
    score -= 10;
    links.push(
      createLink(
        BodySystemId.Digestive,
        LifestyleCategory.Food,
        `hydration ${day.hydrationLiters}L`,
        'gut motility',
        -10
      )
    );
  }

  // Rule 3: Moderate daily calorie intake supports steady digestion.
  if (day.meals.calories >= 1900 && day.meals.calories <= 2700) {
    score += 5;
    links.push(
      createLink(
        BodySystemId.Digestive,
        LifestyleCategory.Food,
        `${day.meals.calories} kcal`,
        'metabolic balance',
        5
      )
    );
  } else if (day.meals.calories > 2800) {
    score -= 6;
    links.push(
      createLink(
        BodySystemId.Digestive,
        LifestyleCategory.Food,
        `${day.meals.calories} kcal`,
        'digestive load',
        -6
      )
    );
  } else if (day.meals.calories < 1600) {
    score -= 6;
    links.push(
      createLink(
        BodySystemId.Digestive,
        LifestyleCategory.Food,
        `${day.meals.calories} kcal`,
        'energy intake',
        -6
      )
    );
  }

  // Rule 4: High stress slows gastrointestinal motility via the gut-brain axis.
  if (day.stressLevel >= 7) {
    const penalty = -(day.stressLevel - 6) * 4;
    score += penalty;
    links.push(
      createLink(
        BodySystemId.Digestive,
        LifestyleCategory.Stress,
        `stress ${day.stressLevel}/10`,
        'gut motility',
        penalty
      )
    );
  }

  // Rule 5: Walking assists digestive transit; prolonged sitting slows it.
  if (day.steps >= 7500) {
    score += 4;
    links.push(
      createLink(
        BodySystemId.Digestive,
        LifestyleCategory.Movement,
        `${day.steps} steps`,
        'digestive transit',
        4
      )
    );
  } else if (day.sittingHours > 9) {
    score -= 5;
    links.push(
      createLink(
        BodySystemId.Digestive,
        LifestyleCategory.Movement,
        `sitting ${day.sittingHours}h`,
        'digestive transit',
        -5
      )
    );
  }

  return { score: clampScore(score), links };
}

/**
 * Pure aggregator mapping a single day's biometric inputs to 0-100 scores across
 * all six physiological systems plus transparent causal links sorted by impact magnitude.
 */
export function evaluateDailySystems(day: DailyBiometricLog): DailyTwinEvaluation {
  const neural = evaluateNeuralSystem(day);
  const cardio = evaluateCardioSystem(day);
  const respiratory = evaluateRespiratorySystem(day);
  const muscular = evaluateMuscularSystem(day);
  const skeletal = evaluateSkeletalSystem(day);
  const digestive = evaluateDigestiveSystem(day);

  const causalLinks = [
    ...neural.links,
    ...cardio.links,
    ...respiratory.links,
    ...muscular.links,
    ...skeletal.links,
    ...digestive.links,
  ].sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

  return {
    scores: {
      neural: neural.score,
      cardio: cardio.score,
      respiratory: respiratory.score,
      muscular: muscular.score,
      skeletal: skeletal.score,
      digestive: digestive.score,
    },
    causalLinks,
  };
}

export interface SystemTrendPoint {
  dayIndex: number;
  dayShort: string;
  dayLabel: string;
  profileTag: string;
  score: number;
}

export interface SystemHabitReading {
  label: string;
  value: string;
  targetNote: string;
}

export interface AggregatedCausalEdge {
  category: LifestyleCategory;
  system: BodySystemId;
  netDelta: number;
  links: CausalLink[];
}

export interface LifestyleCardData {
  category: LifestyleCategory;
  title: string;
  primaryMetric: string;
  secondaryMetric: string;
  side: 'left' | 'right';
}

/**
 * Pure helper computing a 7-day score trend series for a single physiological system.
 */
export function getSystemSevenDayTrend(
  days: DailyBiometricLog[],
  system: BodySystemId
): SystemTrendPoint[] {
  return days.map((day, dayIndex) => ({
    dayIndex,
    dayShort: day.dayShort,
    dayLabel: day.dayLabel,
    profileTag: day.profileTag,
    score: evaluateDailySystems(day).scores[system],
  }));
}

/**
 * Pure helper extracting the daily habits that directly feed into a given system's scoring rules.
 */
export function getSystemDrivingHabits(
  day: DailyBiometricLog,
  system: BodySystemId
): SystemHabitReading[] {
  switch (system) {
    case BodySystemId.Neural:
      return [
        { label: 'Sleep Duration', value: `${day.sleepHours} hrs`, targetNote: 'Target 7.0–9.0 hrs' },
        { label: 'Sleep Quality', value: day.sleepQuality, targetNote: 'Good or Restorative' },
        { label: 'Stress Level', value: `${day.stressLevel} / 10`, targetNote: 'Optimal ≤ 4' },
        { label: 'Screen Time', value: `${day.screenHours} hrs`, targetNote: 'Up to 8.0 hrs' },
        { label: 'Focus Time', value: `${day.focusHours} hrs`, targetNote: '4.5–7.5 hrs' },
      ];
    case BodySystemId.Cardio:
      return [
        { label: 'Daily Steps', value: day.steps.toLocaleString(), targetNote: 'Target 7,000–10,000+' },
        {
          label: 'Workout',
          value: `${day.workoutMinutes} min (${day.workoutIntensity})`,
          targetNote: '30+ min aerobic load',
        },
        { label: 'Hydration', value: `${day.hydrationLiters} L`, targetNote: 'Target 2.5+ L' },
        { label: 'Stress Level', value: `${day.stressLevel} / 10`, targetNote: 'Optimal ≤ 4' },
        { label: 'Sleep Duration', value: `${day.sleepHours} hrs`, targetNote: '6.0+ hrs recovery' },
      ];
    case BodySystemId.Respiratory:
      return [
        {
          label: 'Workout',
          value: `${day.workoutMinutes} min (${day.workoutIntensity})`,
          targetNote: '20–45+ min ventilation',
        },
        { label: 'Daily Steps', value: day.steps.toLocaleString(), targetNote: '10,000+ upright pace' },
        { label: 'Sitting Time', value: `${day.sittingHours} hrs`, targetNote: 'Under 8.0 hrs' },
        { label: 'Stress Level', value: `${day.stressLevel} / 10`, targetNote: 'Lower than 7' },
        { label: 'Hydration', value: `${day.hydrationLiters} L`, targetNote: 'Target 2.5+ L' },
      ];
    case BodySystemId.Muscular:
      return [
        {
          label: 'Workout Load',
          value: `${day.workoutMinutes} min (${day.workoutIntensity})`,
          targetNote: 'Balanced stimulus & rest',
        },
        { label: 'Protein Intake', value: `${day.meals.proteinG} g`, targetNote: 'Target 130+ g' },
        { label: 'Sleep Duration', value: `${day.sleepHours} hrs`, targetNote: 'Target 7.5+ hrs repair' },
        { label: 'Hydration', value: `${day.hydrationLiters} L`, targetNote: 'Target 2.8+ L' },
      ];
    case BodySystemId.Skeletal:
      return [
        { label: 'Daily Steps', value: day.steps.toLocaleString(), targetNote: 'Target 9,000+ weight-bearing' },
        { label: 'Sitting Time', value: `${day.sittingHours} hrs`, targetNote: 'Under 6.0–8.0 hrs' },
        { label: 'Protein Intake', value: `${day.meals.proteinG} g`, targetNote: 'Target 120+ g' },
        {
          label: 'Impact Load',
          value: `${day.workoutMinutes} min (${day.workoutIntensity})`,
          targetNote: 'Monitor >75 min high impact',
        },
      ];
    case BodySystemId.Digestive:
      return [
        { label: 'Sugar Intake', value: `${day.meals.sugarG} g`, targetNote: 'Under 38–50 g' },
        { label: 'Hydration', value: `${day.hydrationLiters} L`, targetNote: 'Target 2.5+ L' },
        { label: 'Calories', value: `${day.meals.calories} kcal`, targetNote: '1,900–2,700 kcal' },
        { label: 'Stress Level', value: `${day.stressLevel} / 10`, targetNote: 'Lower than 7' },
        {
          label: 'Movement / Sitting',
          value: `${day.steps.toLocaleString()} steps · ${day.sittingHours}h sit`,
          targetNote: '7,500+ steps',
        },
      ];
  }
}

/**
 * Pure helper aggregating raw causal links into unique (lifestyleCard -> bodySystem)
 * directed edges with net signed delta for clean connector rendering.
 */
export function aggregateCausalEdges(causalLinks: CausalLink[]): AggregatedCausalEdge[] {
  const edgeMap = new Map<string, AggregatedCausalEdge>();

  for (const link of causalLinks) {
    const key = `${link.category}->${link.system}`;
    const existing = edgeMap.get(key);
    if (existing) {
      existing.netDelta += link.delta;
      existing.links.push(link);
    } else {
      edgeMap.set(key, {
        category: link.category,
        system: link.system,
        netDelta: link.delta,
        links: [link],
      });
    }
  }

  return Array.from(edgeMap.values());
}

/**
 * Pure helper formatting the five lifestyle input cards surrounding the body scanner.
 */
export function buildLifestyleCards(day: DailyBiometricLog): LifestyleCardData[] {
  return [
    {
      category: LifestyleCategory.Sleep,
      title: 'Sleep',
      primaryMetric: `${day.sleepHours} hrs`,
      secondaryMetric: day.sleepQuality,
      side: 'left',
    },
    {
      category: LifestyleCategory.Food,
      title: 'Food',
      primaryMetric: `${day.meals.calories} kcal`,
      secondaryMetric: `${day.meals.proteinG}g pro · ${day.meals.sugarG}g sug · ${day.hydrationLiters}L`,
      side: 'left',
    },
    {
      category: LifestyleCategory.Movement,
      title: 'Movement',
      primaryMetric: `${day.steps.toLocaleString()} steps`,
      secondaryMetric: `${day.workoutMinutes}m ${day.workoutIntensity.toLowerCase()} · ${day.sittingHours}h sit`,
      side: 'left',
    },
    {
      category: LifestyleCategory.ScreenTime,
      title: 'Screen Time',
      primaryMetric: `${day.screenHours} hrs`,
      secondaryMetric: `${day.focusHours} hrs focus`,
      side: 'right',
    },
    {
      category: LifestyleCategory.Stress,
      title: 'Stress',
      primaryMetric: `${day.stressLevel} / 10`,
      secondaryMetric:
        day.stressLevel >= 8
          ? 'High load'
          : day.stressLevel >= 6
            ? 'Elevated'
            : day.stressLevel >= 4
              ? 'Moderate'
              : 'Low load',
      side: 'right',
    },
  ];
}

export interface WhatIfOverrides {
  sleepHours: number;
  steps: number;
  workoutMinutes: number;
  screenHours: number;
  stressLevel: number;
}

/**
 * Extract the five What-If simulator parameters from a baseline day log.
 */
export function createWhatIfFromDay(day: DailyBiometricLog): WhatIfOverrides {
  return {
    sleepHours: day.sleepHours,
    steps: day.steps,
    workoutMinutes: day.workoutMinutes,
    screenHours: day.screenHours,
    stressLevel: day.stressLevel,
  };
}

/**
 * Check whether any What-If slider differs from the baseline day values.
 */
export function hasActiveWhatIfChanges(
  day: DailyBiometricLog,
  overrides: WhatIfOverrides
): boolean {
  return (
    Math.abs(overrides.sleepHours - day.sleepHours) > 0.01 ||
    overrides.steps !== day.steps ||
    overrides.workoutMinutes !== day.workoutMinutes ||
    Math.abs(overrides.screenHours - day.screenHours) > 0.01 ||
    overrides.stressLevel !== day.stressLevel
  );
}

/**
 * Pure function producing a simulated DailyBiometricLog from a baseline day and What-If sliders.
 * Keeps workout intensity consistent when adding or removing workout minutes from a rest day.
 */
export function applyWhatIfScenario(
  day: DailyBiometricLog,
  overrides: WhatIfOverrides
): DailyBiometricLog {
  let workoutIntensity = day.workoutIntensity;
  if (overrides.workoutMinutes === 0) {
    workoutIntensity = WorkoutIntensity.Rest;
  } else if (day.workoutIntensity === WorkoutIntensity.Rest) {
    workoutIntensity =
      overrides.workoutMinutes >= 60
        ? WorkoutIntensity.High
        : overrides.workoutMinutes >= 30
          ? WorkoutIntensity.Moderate
          : WorkoutIntensity.Light;
  }

  return {
    ...day,
    meals: { ...day.meals },
    sleepHours: overrides.sleepHours,
    steps: overrides.steps,
    workoutMinutes: overrides.workoutMinutes,
    workoutIntensity,
    screenHours: overrides.screenHours,
    stressLevel: overrides.stressLevel,
  };
}

/**
 * Compute per-system before/after score deltas (after - before).
 */
export function computeScoreDeltas(
  before: SystemScores,
  after: SystemScores
): SystemScores {
  return {
    neural: after.neural - before.neural,
    cardio: after.cardio - before.cardio,
    respiratory: after.respiratory - before.respiratory,
    muscular: after.muscular - before.muscular,
    skeletal: after.skeletal - before.skeletal,
    digestive: after.digestive - before.digestive,
  };
}

export interface WeeklySystemSeries {
  system: BodySystemId;
  label: string;
  scores: number[];
  average: number;
  min: number;
  max: number;
  netChange: number;
  bestDayIndex: number;
  worstDayIndex: number;
}

export interface WeeklyShiftInsight {
  type: 'improvement' | 'decline';
  system: BodySystemId;
  systemLabel: string;
  fromDayIndex: number;
  toDayIndex: number;
  fromDayLabel: string;
  toDayLabel: string;
  fromScore: number;
  toScore: number;
  delta: number;
  summary: string;
}

export interface WeeklyEvolutionSummary {
  days: Array<{
    dayIndex: number;
    dayShort: string;
    dayLabel: string;
    profileTag: string;
  }>;
  series: WeeklySystemSeries[];
  biggestImprovement: WeeklyShiftInsight;
  biggestDecline: WeeklyShiftInsight;
}

const ALL_SYSTEMS: BodySystemId[] = [
  BodySystemId.Neural,
  BodySystemId.Cardio,
  BodySystemId.Respiratory,
  BodySystemId.Muscular,
  BodySystemId.Skeletal,
  BodySystemId.Digestive,
];

function buildShiftSummary(
  type: 'improvement' | 'decline',
  system: BodySystemId,
  fromDay: DailyBiometricLog,
  toDay: DailyBiometricLog,
  fromScore: number,
  toScore: number,
  toEvaluation: DailyTwinEvaluation
): string {
  const systemLabel = BODY_SYSTEM_LABELS[system];
  const delta = toScore - fromScore;
  const signedDelta = delta >= 0 ? `+${delta}` : `${delta}`;

  const matchingLinks = toEvaluation.causalLinks
    .filter((link) => link.system === system)
    .filter((link) => (type === 'improvement' ? link.delta > 0 : link.delta < 0))
    .slice(0, 2);

  const driverPhrase =
    matchingLinks.length > 0
      ? `driven by ${matchingLinks.map((l) => l.cause).join(' and ')}`
      : `reflecting the shift from ${fromDay.profileTag.toLowerCase()} to ${toDay.profileTag.toLowerCase()}`;

  const verb = type === 'improvement' ? 'rebounded' : 'dropped';
  return `${systemLabel} ${verb} ${signedDelta} pts from ${fromDay.dayLabel} (${fromScore}) to ${toDay.dayLabel} (${toScore}), ${driverPhrase}.`;
}

/**
 * Pure function analyzing how all six physiological systems evolved across the 7-day profile,
 * identifying the largest day-to-day improvement and decline with transparent causal insights.
 */
export function computeWeeklyEvolution(
  days: DailyBiometricLog[]
): WeeklyEvolutionSummary {
  const evaluations = days.map((day) => evaluateDailySystems(day));

  const series: WeeklySystemSeries[] = ALL_SYSTEMS.map((system) => {
    const scores = evaluations.map((ev) => ev.scores[system]);
    const sum = scores.reduce((acc, val) => acc + val, 0);
    const average = Math.round(sum / Math.max(1, scores.length));
    let min = scores[0] ?? 0;
    let max = scores[0] ?? 0;
    let bestDayIndex = 0;
    let worstDayIndex = 0;

    scores.forEach((score, idx) => {
      if (score > max) {
        max = score;
        bestDayIndex = idx;
      }
      if (score < min) {
        min = score;
        worstDayIndex = idx;
      }
    });

    const netChange =
      scores.length >= 2 ? scores[scores.length - 1] - scores[0] : 0;

    return {
      system,
      label: BODY_SYSTEM_LABELS[system],
      scores,
      average,
      min,
      max,
      netChange,
      bestDayIndex,
      worstDayIndex,
    };
  });

  let bestGain: {
    system: BodySystemId;
    fromIdx: number;
    toIdx: number;
    fromScore: number;
    toScore: number;
    delta: number;
  } | null = null;

  let worstDrop: {
    system: BodySystemId;
    fromIdx: number;
    toIdx: number;
    fromScore: number;
    toScore: number;
    delta: number;
  } | null = null;

  for (const item of series) {
    for (let i = 0; i < item.scores.length - 1; i++) {
      const fromScore = item.scores[i];
      const toScore = item.scores[i + 1];
      const delta = toScore - fromScore;

      if (!bestGain || delta > bestGain.delta) {
        bestGain = {
          system: item.system,
          fromIdx: i,
          toIdx: i + 1,
          fromScore,
          toScore,
          delta,
        };
      }
      if (!worstDrop || delta < worstDrop.delta) {
        worstDrop = {
          system: item.system,
          fromIdx: i,
          toIdx: i + 1,
          fromScore,
          toScore,
          delta,
        };
      }
    }
  }

  const fallbackDay = days[0];
  const improvementData = bestGain ?? {
    system: BodySystemId.Neural,
    fromIdx: 0,
    toIdx: 0,
    fromScore: evaluations[0]?.scores.neural ?? 0,
    toScore: evaluations[0]?.scores.neural ?? 0,
    delta: 0,
  };
  const declineData = worstDrop ?? {
    system: BodySystemId.Neural,
    fromIdx: 0,
    toIdx: 0,
    fromScore: evaluations[0]?.scores.neural ?? 0,
    toScore: evaluations[0]?.scores.neural ?? 0,
    delta: 0,
  };

  const impFromDay = days[improvementData.fromIdx] ?? fallbackDay;
  const impToDay = days[improvementData.toIdx] ?? fallbackDay;
  const decFromDay = days[declineData.fromIdx] ?? fallbackDay;
  const decToDay = days[declineData.toIdx] ?? fallbackDay;

  return {
    days: days.map((day, dayIndex) => ({
      dayIndex,
      dayShort: day.dayShort,
      dayLabel: day.dayLabel,
      profileTag: day.profileTag,
    })),
    series,
    biggestImprovement: {
      type: 'improvement',
      system: improvementData.system,
      systemLabel: BODY_SYSTEM_LABELS[improvementData.system],
      fromDayIndex: improvementData.fromIdx,
      toDayIndex: improvementData.toIdx,
      fromDayLabel: impFromDay.dayShort,
      toDayLabel: impToDay.dayShort,
      fromScore: improvementData.fromScore,
      toScore: improvementData.toScore,
      delta: improvementData.delta,
      summary: buildShiftSummary(
        'improvement',
        improvementData.system,
        impFromDay,
        impToDay,
        improvementData.fromScore,
        improvementData.toScore,
        evaluations[improvementData.toIdx]
      ),
    },
    biggestDecline: {
      type: 'decline',
      system: declineData.system,
      systemLabel: BODY_SYSTEM_LABELS[declineData.system],
      fromDayIndex: declineData.fromIdx,
      toDayIndex: declineData.toIdx,
      fromDayLabel: decFromDay.dayShort,
      toDayLabel: decToDay.dayShort,
      fromScore: declineData.fromScore,
      toScore: declineData.toScore,
      delta: declineData.delta,
      summary: buildShiftSummary(
        'decline',
        declineData.system,
        decFromDay,
        decToDay,
        declineData.fromScore,
        declineData.toScore,
        evaluations[declineData.toIdx]
      ),
    },
  };
}


