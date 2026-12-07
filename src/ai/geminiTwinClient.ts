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

function isJsonContentType(response: Response): boolean {
  const contentType = response.headers.get('content-type') ?? '';
  return contentType.toLowerCase().includes('application/json');
}

async function parseErrorMessage(response: Response): Promise<string> {
  if (isJsonContentType(response)) {
    try {
      const data = (await response.json()) as { error?: string };
      if (typeof data.error === 'string' && data.error.trim()) {
        return data.error.trim();
      }
    } catch {
      // Fall through to status-based friendly message below
    }
  }

  if (response.status === 404) {
    return 'The AI endpoint could not be reached. Please reload the page and try again.';
  }
  if (response.status === 429) {
    return 'AI request limit reached. Please wait a moment and try again.';
  }
  if (response.status >= 500) {
    return 'The AI service encountered a temporary server error. Please try again shortly.';
  }
  return `Unable to complete the AI request (HTTP ${response.status}). Please try again.`;
}

async function postTwinApi<T>(
  endpoint: string,
  payload: unknown,
  signal?: AbortSignal,
  retryOnHtml = true
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new Error(
      'Could not reach the AI service. Please check your connection and try again.'
    );
  }

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  if (!isJsonContentType(response)) {
    if (retryOnHtml && !signal?.aborted) {
      await new Promise((resolve) => window.setTimeout(resolve, 1000));
      if (!signal?.aborted) {
        return postTwinApi<T>(endpoint, payload, signal, false);
      }
    }
    throw new Error(
      'The AI service returned an HTML page instead of JSON. Please reload the preview and try again.'
    );
  }

  try {
    return (await response.json()) as T;
  } catch {
    throw new Error(
      'Received an unreadable response from the AI service. Please try again.'
    );
  }
}

export async function requestTwinExplanation(
  context: TwinContextPayload,
  signal?: AbortSignal
): Promise<TwinExplanationResult> {
  const data = await postTwinApi<Partial<TwinExplanationResult>>(
    '/api/twin/explain',
    { context },
    signal
  );

  const explanation =
    typeof data.explanation === 'string' ? data.explanation.trim() : '';
  const suggestions = Array.isArray(data.suggestions) ? data.suggestions : [];

  if (!explanation) {
    throw new Error(
      'The AI service returned an empty summary. Please try again.'
    );
  }

  return {
    explanation,
    suggestions,
  };
}

export async function sendTwinChatMessage(
  message: string,
  history: TwinChatMessage[],
  context: TwinContextPayload,
  signal?: AbortSignal
): Promise<string> {
  const data = await postTwinApi<{ reply?: unknown }>(
    '/api/twin/chat',
    {
      message,
      history: history.map((turn) => ({ role: turn.role, text: turn.text })),
      context,
    },
    signal
  );

  const reply = typeof data.reply === 'string' ? data.reply.trim() : '';
  if (!reply) {
    throw new Error(
      'The AI service returned an empty reply. Please try asking again.'
    );
  }
  return reply;
}

export interface ParsedVoiceLog {
  sleepHours: number | null;
  meals: {
    calories: number | null;
    proteinG: number | null;
    sugarG: number | null;
  };
  hydrationLiters: number | null;
  steps: number | null;
  workoutMinutes: number | null;
  screenHours: number | null;
  stressLevel: number | null;
  focusHours: number | null;
}

function normalizeNullableNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export async function parseVoiceLogTranscript(
  transcript: string,
  signal?: AbortSignal
): Promise<ParsedVoiceLog> {
  const data = await postTwinApi<{ parsed?: Partial<ParsedVoiceLog> }>(
    '/api/twin/parse-voice-log',
    { transcript },
    signal
  );

  const raw = data.parsed;
  if (!raw || typeof raw !== 'object') {
    throw new Error(
      'Could not parse your update. Please try rephrasing or enter the numbers manually.'
    );
  }

  const rawMeals = raw.meals && typeof raw.meals === 'object' ? raw.meals : null;

  return {
    sleepHours: normalizeNullableNumber(raw.sleepHours),
    meals: {
      calories: normalizeNullableNumber(rawMeals?.calories),
      proteinG: normalizeNullableNumber(rawMeals?.proteinG),
      sugarG: normalizeNullableNumber(rawMeals?.sugarG),
    },
    hydrationLiters: normalizeNullableNumber(raw.hydrationLiters),
    steps: normalizeNullableNumber(raw.steps),
    workoutMinutes: normalizeNullableNumber(raw.workoutMinutes),
    screenHours: normalizeNullableNumber(raw.screenHours),
    stressLevel: normalizeNullableNumber(raw.stressLevel),
    focusHours: normalizeNullableNumber(raw.focusHours),
  };
}
