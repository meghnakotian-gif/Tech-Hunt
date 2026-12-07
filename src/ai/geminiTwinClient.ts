import { DailyBiometricLog } from '../data/demoProfile';
import {
  DailyTwinEvaluation,
  evaluateDailySystems,
} from '../engine/systemScoringEngine';
import {
  buildLocalChatFallback,
  buildLocalExplanationFallback,
} from './localPlainExplainer';

export interface TwinActionSuggestion {
  title: string;
  targetSystem: string;
  action: string;
}

export interface TwinExplanationResult {
  explanation: string;
  suggestions: TwinActionSuggestion[];
}

export interface TwinChatReply {
  answer: string;
  causes: string[];
}

export interface TwinChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  causes?: string[];
}

export interface TwinHabitSnapshot {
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
}

export interface TwinCausalLinkSnapshot {
  cause: string;
  effect: string;
  system: string;
  delta: number;
}

export interface TwinDayHistorySnapshot {
  dayLabel: string;
  dayNumber: number;
  profileTag: string;
  isEarlierDay: boolean;
  scores: Record<string, number>;
  causalLinks: TwinCausalLinkSnapshot[];
  habits: TwinHabitSnapshot;
}

export interface TwinAverageSnapshot {
  dayCount: number;
  basis: 'earlier_days' | 'other_week_days';
  scores: Record<string, number>;
  habits: {
    sleepHours: number;
    calories: number;
    proteinG: number;
    sugarG: number;
    hydrationLiters: number;
    steps: number;
    workoutMinutes: number;
    sittingHours: number;
    screenHours: number;
    stressLevel: number;
    focusHours: number;
  };
}

export interface TwinContextPayload {
  dayLabel: string;
  dayNumber: number;
  profileTag: string;
  isSimulated: boolean;
  scores: Record<string, number>;
  causalLinks: TwinCausalLinkSnapshot[];
  habits: TwinHabitSnapshot;
  previousDays: TwinDayHistorySnapshot[];
  previousDaysAverage: TwinAverageSnapshot | null;
}

function toHabitSnapshot(day: DailyBiometricLog): TwinHabitSnapshot {
  return {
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
  };
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function computeAverageSnapshot(
  snapshots: TwinDayHistorySnapshot[],
  basis: 'earlier_days' | 'other_week_days'
): TwinAverageSnapshot | null {
  if (snapshots.length === 0) {
    return null;
  }

  const count = snapshots.length;
  const scoreKeys = Object.keys(snapshots[0].scores);
  const avgScores: Record<string, number> = {};
  for (const key of scoreKeys) {
    const total = snapshots.reduce((sum, d) => sum + (d.scores[key] ?? 0), 0);
    avgScores[key] = Math.round(total / count);
  }

  const avgOf = (getter: (d: TwinDayHistorySnapshot) => number) =>
    snapshots.reduce((sum, d) => sum + getter(d), 0) / count;

  return {
    dayCount: count,
    basis,
    scores: avgScores,
    habits: {
      sleepHours: round1(avgOf((d) => d.habits.sleepHours)),
      calories: Math.round(avgOf((d) => d.habits.calories)),
      proteinG: Math.round(avgOf((d) => d.habits.proteinG)),
      sugarG: Math.round(avgOf((d) => d.habits.sugarG)),
      hydrationLiters: round1(avgOf((d) => d.habits.hydrationLiters)),
      steps: Math.round(avgOf((d) => d.habits.steps)),
      workoutMinutes: Math.round(avgOf((d) => d.habits.workoutMinutes)),
      sittingHours: round1(avgOf((d) => d.habits.sittingHours)),
      screenHours: round1(avgOf((d) => d.habits.screenHours)),
      stressLevel: round1(avgOf((d) => d.habits.stressLevel)),
      focusHours: round1(avgOf((d) => d.habits.focusHours)),
    },
  };
}

export function buildTwinContextPayload(
  day: DailyBiometricLog,
  evaluation: DailyTwinEvaluation,
  isSimulated: boolean,
  allDays: DailyBiometricLog[] = [],
  selectedDayIndex = 0
): TwinContextPayload {
  const otherDaySnapshots: TwinDayHistorySnapshot[] = allDays
    .slice(0, 7)
    .map((entry, idx) => ({ entry, idx }))
    .filter(({ idx }) => idx !== selectedDayIndex)
    .map(({ entry, idx }) => {
      const evalForDay = evaluateDailySystems(entry);
      return {
        dayLabel: entry.dayLabel,
        dayNumber: entry.dayNumber,
        profileTag: entry.profileTag,
        isEarlierDay: idx < selectedDayIndex,
        scores: { ...evalForDay.scores },
        causalLinks: evalForDay.causalLinks.map((link) => ({
          cause: link.cause,
          effect: link.effect,
          system: link.system,
          delta: link.delta,
        })),
        habits: toHabitSnapshot(entry),
      };
    });

  const earlierOnly = otherDaySnapshots.filter((item) => item.isEarlierDay);
  const averageSource = earlierOnly.length > 0 ? earlierOnly : otherDaySnapshots;
  const averageBasis =
    earlierOnly.length > 0 ? 'earlier_days' : 'other_week_days';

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
    habits: toHabitSnapshot(day),
    previousDays: otherDaySnapshots,
    previousDaysAverage: computeAverageSnapshot(averageSource, averageBasis),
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
  try {
    const data = await postTwinApi<Partial<TwinExplanationResult>>(
      '/api/twin/explain',
      { context },
      signal
    );

    const explanation =
      typeof data.explanation === 'string' ? data.explanation.trim() : '';
    const suggestions = Array.isArray(data.suggestions) ? data.suggestions : [];

    if (!explanation) {
      return buildLocalExplanationFallback(context);
    }

    return {
      explanation,
      suggestions:
        suggestions.length > 0
          ? suggestions
          : buildLocalExplanationFallback(context).suggestions,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    return buildLocalExplanationFallback(context);
  }
}

export async function sendTwinChatMessage(
  message: string,
  history: TwinChatMessage[],
  context: TwinContextPayload,
  signal?: AbortSignal
): Promise<TwinChatReply> {
  try {
    const data = await postTwinApi<{
      answer?: unknown;
      causes?: unknown;
      reply?: unknown;
    }>(
      '/api/twin/chat',
      {
        message,
        history: history.map((turn) => ({ role: turn.role, text: turn.text })),
        context,
      },
      signal
    );

    const answer =
      typeof data.answer === 'string' && data.answer.trim()
        ? data.answer.trim()
        : typeof data.reply === 'string' && data.reply.trim()
          ? data.reply.trim()
          : '';

    const causes = Array.isArray(data.causes)
      ? data.causes
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .map((item) => item.trim())
          .slice(0, 4)
      : [];

    if (!answer) {
      return buildLocalChatFallback(message, context);
    }

    return {
      answer,
      causes:
        causes.length > 0
          ? causes
          : buildLocalChatFallback(message, context).causes,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    return buildLocalChatFallback(message, context);
  }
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

export interface FaceScanApiResponse {
  faceDetected: boolean;
  imageQuality: 'good' | 'poor';
  cues: Array<{
    name: string;
    level: 'low' | 'medium' | 'high';
    note: string;
  }>;
  overallTiredness: number;
  overallStress: number;
  confidence: 'low' | 'medium' | 'high';
  summary: string;
}

export async function analyzeFaceScanImage(
  imageBase64: string,
  mimeType: 'image/jpeg' | 'image/png',
  signal?: AbortSignal
): Promise<FaceScanApiResponse> {
  const data = await postTwinApi<{ result?: Partial<FaceScanApiResponse> }>(
    '/api/twin/face-scan',
    { imageBase64, mimeType },
    signal
  );

  const raw = data.result;
  if (!raw || typeof raw !== 'object') {
    throw new Error(
      'We could not read the analysis result. Please retake or upload another photo.'
    );
  }

  const normalizeLevel = (v: unknown): 'low' | 'medium' | 'high' =>
    v === 'high' || v === 'medium' || v === 'low' ? v : 'low';

  return {
    faceDetected: Boolean(raw.faceDetected),
    imageQuality: raw.imageQuality === 'good' ? 'good' : 'poor',
    cues: Array.isArray(raw.cues)
      ? raw.cues.map((c) => ({
          name: typeof c?.name === 'string' && c.name.trim() ? c.name.trim() : 'Visual cue',
          level: normalizeLevel(c?.level),
          note: typeof c?.note === 'string' && c.note.trim() ? c.note.trim() : '',
        }))
      : [],
    overallTiredness:
      typeof raw.overallTiredness === 'number' && Number.isFinite(raw.overallTiredness)
        ? Math.max(0, Math.min(100, Math.round(raw.overallTiredness)))
        : 0,
    overallStress:
      typeof raw.overallStress === 'number' && Number.isFinite(raw.overallStress)
        ? Math.max(0, Math.min(100, Math.round(raw.overallStress)))
        : 0,
    confidence: normalizeLevel(raw.confidence),
    summary:
      typeof raw.summary === 'string' && raw.summary.trim()
        ? raw.summary.trim()
        : 'Visual wellness estimate completed.',
  };
}

