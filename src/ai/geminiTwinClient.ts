import { DailyBiometricLog } from '../data/demoProfile';
import { DailyTwinEvaluation } from '../engine/systemScoringEngine';

export interface TwinActionSuggestion {
  title: string;
  targetSystem: string;
  action: string;
}

export interface TwinExplanationResult {
  explanation: string;
  suggestions: TwinActionSuggestion[];
}

export interface TwinChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
}

export interface TwinContextPayload {
  dayLabel: string;
  dayNumber: number;
  profileTag: string;
  isSimulated: boolean;
  scores: Record<string, number>;
  causalLinks: Array<{
    cause: string;
    effect: string;
    system: string;
    delta: number;
  }>;
  habits: {
    sleepHours: number;
    sleepQuality: string;
    calories: number;
    proteinG: number;
    sugarG: number;
    hydrationLiters: number;
    steps: number;
    workoutMinutes: number;
    workoutIntensity: string;
    sittingHours: number;
    screenHours: number;
    stressLevel: number;
    focusHours: number;
  };
}

export function buildTwinContextPayload(
  day: DailyBiometricLog,
  evaluation: DailyTwinEvaluation,
  isSimulated: boolean
): TwinContextPayload {
  return {
    dayLabel: day.dayLabel,
    dayNumber: day.dayNumber,
    profileTag: day.profileTag,
    isSimulated,
    scores: { ...evaluation.scores },
    causalLinks: evaluation.causalLinks.map((link) => ({
      cause: link.cause,
      effect: link.effect,
      system: link.system,
      delta: link.delta,
    })),
    habits: {
      sleepHours: day.sleepHours,
      sleepQuality: day.sleepQuality,
      calories: day.meals.calories,
      proteinG: day.meals.proteinG,
      sugarG: day.meals.sugarG,
      hydrationLiters: day.hydrationLiters,
      steps: day.steps,
      workoutMinutes: day.workoutMinutes,
      workoutIntensity: day.workoutIntensity,
      sittingHours: day.sittingHours,
      screenHours: day.screenHours,
      stressLevel: day.stressLevel,
      focusHours: day.focusHours,
    },
  };
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string };
    if (data.error) {
      return data.error;
    }
  } catch {
    // Fallback to HTTP status text below
  }
  return `Request failed with status ${response.status}.`;
}

export async function requestTwinExplanation(
  context: TwinContextPayload,
  signal?: AbortSignal
): Promise<TwinExplanationResult> {
  const response = await fetch('/api/twin/explain', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ context }),
    signal,
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  return (await response.json()) as TwinExplanationResult;
}

export async function sendTwinChatMessage(
  message: string,
  history: TwinChatMessage[],
  context: TwinContextPayload
): Promise<string> {
  const response = await fetch('/api/twin/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message,
      history: history.map((turn) => ({ role: turn.role, text: turn.text })),
      context,
    }),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  const data = (await response.json()) as { reply?: string };
  if (!data.reply) {
    throw new Error('Empty reply received from Gemini.');
  }
  return data.reply;
}
