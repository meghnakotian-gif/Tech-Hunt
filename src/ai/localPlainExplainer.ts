import { DailyBiometricLog } from '../data/demoProfile';
import { SystemScores } from '../engine/systemScoringEngine';
import type {
  TwinActionSuggestion,
  TwinChatReply,
  TwinContextPayload,
  TwinExplanationResult,
} from './geminiTwinClient';

interface RankedCauseItem {
  category: 'sleep' | 'food' | 'stress' | 'screen' | 'movement';
  impact: number;
  line: string;
  tip: string;
  tipTitle: string;
  targetSystem: string;
}

function roundFriendlyHours(value: number): string {
  const rounded = Math.round(value * 2) / 2;
  return Number.isInteger(rounded) ? `${rounded}` : `${rounded.toFixed(1)}`;
}

function inferCauseCategory(
  causeText: string,
  system: string
): RankedCauseItem['category'] {
  const lower = causeText.toLowerCase();
  if (lower.includes('sleep')) {
    return 'sleep';
  }
  if (
    lower.includes('sugar') ||
    lower.includes('protein') ||
    lower.includes('calor') ||
    lower.includes('water') ||
    lower.includes('hydrat') ||
    lower.includes('meal')
  ) {
    return 'food';
  }
  if (lower.includes('screen')) {
    return 'screen';
  }
  if (lower.includes('stress') || lower.includes('focus')) {
    return 'stress';
  }
  if (
    lower.includes('step') ||
    lower.includes('walk') ||
    lower.includes('workout') ||
    lower.includes('sit') ||
    lower.includes('move')
  ) {
    return 'movement';
  }
  return system === 'digestive' ? 'food' : 'movement';
}

function buildRankedCauses(ctx: TwinContextPayload): RankedCauseItem[] {
  const { habits, previousDaysAverage: avg, causalLinks } = ctx;
  const items: RankedCauseItem[] = [];

  // Calculate aggregate negative impact per category from real engine causal links
  const categoryImpact: Record<RankedCauseItem['category'], number> = {
    sleep: 0,
    food: 0,
    stress: 0,
    screen: 0,
    movement: 0,
  };

  for (const link of causalLinks) {
    if (link.delta < 0) {
      const cat = inferCauseCategory(link.cause, link.system);
      categoryImpact[cat] += Math.abs(link.delta);
    }
  }

  // Sleep cause
  const sleepDiff = avg ? habits.sleepHours - avg.habits.sleepHours : habits.sleepHours - 7.5;
  if (categoryImpact.sleep > 0 || habits.sleepHours < 7) {
    const todayH = roundFriendlyHours(habits.sleepHours);
    const usualH = avg ? roundFriendlyHours(avg.habits.sleepHours) : '7';
    const line =
      avg && Math.abs(sleepDiff) >= 0.4
        ? `You slept about ${todayH} hours (usually ${usualH})`
        : `You slept about ${todayH} hours with ${habits.sleepQuality.toLowerCase()} rest`;
    items.push({
      category: 'sleep',
      impact: Math.max(categoryImpact.sleep, habits.sleepHours < 6 ? 25 : 12),
      line,
      tip: 'Try getting to bed about an hour earlier tonight.',
      tipTitle: 'Wind down earlier tonight',
      targetSystem: 'Neural',
    });
  }

  // Stress cause
  const stressDiff = avg ? habits.stressLevel - avg.habits.stressLevel : habits.stressLevel - 4;
  if (categoryImpact.stress > 0 || habits.stressLevel >= 7) {
    const line =
      avg && stressDiff >= 1.5
        ? 'Your stress felt much higher than earlier days'
        : habits.stressLevel >= 8
          ? 'You felt very stressed for most of the day'
          : 'Your stress ran a bit high today';
    items.push({
      category: 'stress',
      impact: Math.max(categoryImpact.stress, habits.stressLevel >= 8 ? 22 : 10),
      line,
      tip: 'Take five slow breaths away from your desk.',
      tipTitle: 'Take a five-minute breather',
      targetSystem: 'Cardio',
    });
  }

  // Screen cause
  const screenDiff = avg ? habits.screenHours - avg.habits.screenHours : habits.screenHours - 6;
  if (categoryImpact.screen > 0 || habits.screenHours >= 8) {
    const todayS = roundFriendlyHours(habits.screenHours);
    const usualS = avg ? roundFriendlyHours(avg.habits.screenHours) : '6';
    const line =
      avg && screenDiff >= 1
        ? `You spent about ${todayS} hours on screens (usually ${usualS})`
        : `You spent about ${todayS} hours looking at screens`;
    items.push({
      category: 'screen',
      impact: Math.max(categoryImpact.screen, habits.screenHours >= 10 ? 18 : 9),
      line,
      tip: 'Put screens away an hour before sleep tonight.',
      tipTitle: 'Take a screen break tonight',
      targetSystem: 'Neural',
    });
  }

  // Movement cause
  const stepsDiff = avg ? habits.steps - avg.habits.steps : habits.steps - 8000;
  if (categoryImpact.movement > 0 || habits.steps < 5000 || habits.sittingHours >= 9) {
    const line =
      avg && stepsDiff <= -1500
        ? 'You walked a lot less than your usual week'
        : habits.sittingHours >= 9
          ? 'You sat for most of the day with little movement'
          : 'Your movement was lighter than usual today';
    items.push({
      category: 'movement',
      impact: Math.max(categoryImpact.movement, habits.steps < 4000 ? 16 : 8),
      line,
      tip: 'Take a short ten-minute walk after your next meal.',
      tipTitle: 'Add a short walk',
      targetSystem: 'Muscular',
    });
  }

  // Food & hydration cause
  const sugarDiff = avg ? habits.sugarG - avg.habits.sugarG : habits.sugarG - 35;
  const waterDiff = avg
    ? habits.hydrationLiters - avg.habits.hydrationLiters
    : habits.hydrationLiters - 2.2;
  if (categoryImpact.food > 0 || habits.sugarG > 50 || habits.hydrationLiters < 1.8) {
    const line =
      habits.sugarG > 55 && (!avg || sugarDiff > 10)
        ? 'You had a lot more sugar than earlier days'
        : habits.hydrationLiters < 1.8 && (!avg || waterDiff < -0.3)
          ? 'You drank a lot less water than usual today'
          : 'Your meals and water were lighter than usual';
    items.push({
      category: 'food',
      impact: Math.max(categoryImpact.food, habits.sugarG > 60 ? 15 : 8),
      line,
      tip: 'Drink a tall glass of water and skip sweet snacks.',
      tipTitle: 'Drink water and ease off sugar',
      targetSystem: 'Digestive',
    });
  }

  items.sort((a, b) => b.impact - a.impact);

  if (items.length > 0) {
    return items.slice(0, 3);
  }

  // Balanced / positive day fallback causes
  return [
    {
      category: 'sleep',
      impact: 5,
      line: `You slept about ${roundFriendlyHours(habits.sleepHours)} hours`,
      tip: 'Keep this steady sleep rhythm going tonight.',
      tipTitle: 'Keep your sleep rhythm steady',
      targetSystem: 'Neural',
    },
    {
      category: 'movement',
      impact: 4,
      line: 'Your daily movement stayed steady today',
      tip: 'Keep mixing short walks into your day.',
      tipTitle: 'Keep up your daily walks',
      targetSystem: 'Cardio',
    },
    {
      category: 'food',
      impact: 3,
      line: 'Your meals and water stayed well balanced',
      tip: 'Keep a water bottle nearby tomorrow too.',
      tipTitle: 'Stay steady on hydration',
      targetSystem: 'Digestive',
    },
  ];
}

function isOutOfScopeQuestion(question: string): boolean {
  const lower = question.toLowerCase();
  return /\b(diagnos|disease|medication|medicine|pill|doctor|blood test|x-ray|mri|cancer|diabetes|fever|infection|pregnant|injury|fracture|covid)\b/.test(
    lower
  );
}

/**
 * Local plain-language chat fallback derived strictly from engine data.
 * Ensures the chat always responds cleanly in short, friendly sentences.
 */
export function buildLocalChatFallback(
  question: string,
  ctx: TwinContextPayload
): TwinChatReply {
  const ranked = buildRankedCauses(ctx);
  const causes = ranked.map((item) => item.line);

  if (isOutOfScopeQuestion(question)) {
    return {
      answer:
        'Your daily log does not include medical tests or diagnoses. It only tracks sleep, meals, water, movement, screen time, and stress. Please check with a doctor for medical questions.',
      causes,
    };
  }

  const { habits, previousDaysAverage: avg } = ctx;
  const sentences: string[] = [];

  const sleepToday = roundFriendlyHours(habits.sleepHours);
  const sleepUsual = avg ? roundFriendlyHours(avg.habits.sleepHours) : '7';

  if (habits.sleepHours < 6.5) {
    sentences.push(
      avg && Math.abs(habits.sleepHours - avg.habits.sleepHours) >= 0.4
        ? `You usually sleep about ${sleepUsual} hours, but today only ${sleepToday}.`
        : `You only got about ${sleepToday} hours of sleep today.`
    );
  } else if (ranked[0]) {
    sentences.push(`${ranked[0].line}.`);
  }

  if (ranked.length >= 2) {
    const second = ranked[1];
    if (second.category === 'stress') {
      sentences.push('Higher stress also made your body work much harder.');
    } else if (second.category === 'screen') {
      sentences.push('Long screen hours added extra strain to your mind.');
    } else if (second.category === 'movement') {
      sentences.push('Moving a lot less than usual lowered your energy too.');
    } else if (second.category === 'food') {
      sentences.push('Extra sugar and less water weighed your energy down.');
    } else {
      sentences.push('Less rest left your body slower to recover today.');
    }
  } else {
    sentences.push('Your habits today look much steadier than a rough day.');
  }

  if (avg) {
    const todayAvgScore =
      Object.values(ctx.scores).reduce((sum, v) => sum + v, 0) /
      Math.max(1, Object.values(ctx.scores).length);
    const prevAvgScore =
      Object.values(avg.scores).reduce((sum, v) => sum + v, 0) /
      Math.max(1, Object.values(avg.scores).length);

    if (todayAvgScore < prevAvgScore - 6) {
      sentences.push('Overall, your body feels much lower than earlier days.');
    } else if (todayAvgScore > prevAvgScore + 6) {
      sentences.push('Overall, your body looks a lot stronger than earlier days.');
    } else {
      sentences.push('Overall, today feels close to your usual week.');
    }
  }

  sentences.push(ranked[0]?.tip ?? 'Try an earlier bedtime and a glass of water.');

  return {
    answer: sentences.slice(0, 4).join(' '),
    causes,
  };
}

/**
 * Local plain-language summary fallback for AI Insights.
 */
export function buildLocalExplanationFallback(
  ctx: TwinContextPayload
): TwinExplanationResult {
  const chatFallback = buildLocalChatFallback('How is my body doing today?', ctx);
  const ranked = buildRankedCauses(ctx);

  const suggestions: TwinActionSuggestion[] = ranked.slice(0, 3).map((item) => ({
    title: item.tipTitle,
    targetSystem: item.targetSystem,
    action: item.tip,
  }));

  while (suggestions.length < 3) {
    suggestions.push({
      title: 'Drink a glass of water',
      targetSystem: 'Digestive',
      action: 'Sip water steadily through the afternoon.',
    });
  }

  return {
    explanation: chatFallback.answer,
    suggestions,
  };
}

/**
 * Simple, friendly What-If summary in the same short plain-language style.
 */
export function buildWhatIfPlainSummary(
  baselineDay: DailyBiometricLog,
  liveDay: DailyBiometricLog,
  baselineScores: SystemScores,
  simulatedScores: SystemScores,
  deltas: SystemScores
): string {
  const changes: string[] = [];

  if (liveDay.sleepHours > baselineDay.sleepHours + 0.3) {
    changes.push(`about ${roundFriendlyHours(liveDay.sleepHours)} hours of sleep`);
  } else if (liveDay.sleepHours < baselineDay.sleepHours - 0.3) {
    changes.push('less sleep');
  }

  if (liveDay.steps > baselineDay.steps + 1000) {
    changes.push('more walking');
  } else if (liveDay.steps < baselineDay.steps - 1000) {
    changes.push('less walking');
  }

  if (liveDay.workoutMinutes > baselineDay.workoutMinutes + 10) {
    changes.push('a longer workout');
  } else if (liveDay.workoutMinutes < baselineDay.workoutMinutes - 10) {
    changes.push('less exercise');
  }

  if (liveDay.screenHours < baselineDay.screenHours - 0.8) {
    changes.push('less screen time');
  } else if (liveDay.screenHours > baselineDay.screenHours + 0.8) {
    changes.push('more screen time');
  }

  if (liveDay.stressLevel < baselineDay.stressLevel) {
    changes.push('lower stress');
  } else if (liveDay.stressLevel > baselineDay.stressLevel) {
    changes.push('higher stress');
  }

  const baseAvg =
    Object.values(baselineScores).reduce((sum, v) => sum + v, 0) / 6;
  const simAvg =
    Object.values(simulatedScores).reduce((sum, v) => sum + v, 0) / 6;
  const netShift = simAvg - baseAvg;

  const entries = Object.entries(deltas) as Array<[keyof SystemScores, number]>;
  entries.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  const topSystemKey = entries[0]?.[0] ?? 'neural';

  const friendlySystemName: Record<keyof SystemScores, string> = {
    neural: 'focus and rest',
    cardio: 'heart energy',
    respiratory: 'breathing stamina',
    muscular: 'muscle strength',
    skeletal: 'posture and joints',
    digestive: 'digestion and steady energy',
  };

  if (changes.length === 0) {
    return 'Move any slider to see how small daily shifts help your body feel better.';
  }

  const changePhrase =
    changes.length === 1
      ? changes[0]
      : `${changes.slice(0, 2).join(' and ')}`;

  if (netShift >= 5) {
    return `With ${changePhrase}, your body feels a lot better today. Your ${friendlySystemName[topSystemKey]} gets the biggest boost. Tap Apply to Day if you want to keep this plan.`;
  }
  if (netShift >= 1) {
    return `With ${changePhrase}, your body feels a bit fresher today. Your ${friendlySystemName[topSystemKey]} improves nicely. Small steps like this add up fast.`;
  }
  if (netShift <= -5) {
    return `With ${changePhrase}, your body would feel much more drained today. Your ${friendlySystemName[topSystemKey]} takes the biggest hit. Try balancing it with extra rest or a short walk.`;
  }
  if (netShift <= -1) {
    return `With ${changePhrase}, your energy dips a little lower today. Your ${friendlySystemName[topSystemKey]} feels slightly more strained. A small habit tweak can bring it right back up.`;
  }

  return `With ${changePhrase}, your body stays about the same overall. Try shifting sleep, walking, or stress a little more to feel a bigger lift.`;
}
