import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = 'gemini-4-hydrogen';

interface TwinDayHistoryPayload {
  dayLabel: string;
  dayNumber: number;
  profileTag: string;
  isEarlierDay?: boolean;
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

interface TwinAveragePayload {
  dayCount: number;
  basis?: string;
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

interface TwinContextPayload {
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
  previousDays?: TwinDayHistoryPayload[];
  previousDaysAverage?: TwinAveragePayload | null;
}

interface ChatHistoryTurn {
  role: 'user' | 'model';
  text: string;
}

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
    );
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function serializeTwinContext(ctx: TwinContextPayload): string {
  const scoreLines = Object.entries(ctx.scores)
    .map(([system, score]) => `- ${system}: ${score}/100`)
    .join('\n');

  const linkLines =
    ctx.causalLinks.length > 0
      ? ctx.causalLinks
          .map(
            (link) =>
              `- [${link.system}] cause="${link.cause}" -> effect="${link.effect}" (impact ${link.delta})`
          )
          .join('\n')
      : '- No non-baseline causal adjustments triggered.';

  const sections: string[] = [
    `TODAY — Day ${ctx.dayNumber} (${ctx.dayLabel}) — ${ctx.profileTag}${
      ctx.isSimulated ? ' [What-If Simulation Preview]' : ''
    }`,
    '',
    'Today Logged Habits:',
    `- Sleep: ${ctx.habits.sleepHours} hours (${ctx.habits.sleepQuality} quality)`,
    `- Nutrition: ${ctx.habits.calories} kcal, ${ctx.habits.proteinG}g protein, ${ctx.habits.sugarG}g sugar`,
    `- Hydration: ${ctx.habits.hydrationLiters} L`,
    `- Movement: ${ctx.habits.steps} steps, ${ctx.habits.workoutMinutes} min workout (${ctx.habits.workoutIntensity})`,
    `- Sedentary & Screen: ${ctx.habits.sittingHours}h sitting, ${ctx.habits.screenHours}h screen`,
    `- Stress & Focus: stress ${ctx.habits.stressLevel}/10, focus ${ctx.habits.focusHours}h`,
    '',
    'Today Engine System Scores (for internal reasoning only — do NOT print raw numbers like 27/100 or -55 to the user):',
    scoreLines,
    '',
    'Today Engine Causal Links (ordered by impact for internal reasoning only):',
    linkLines,
  ];

  if (ctx.previousDaysAverage) {
    const avg = ctx.previousDaysAverage;
    const avgScoreLine = Object.entries(avg.scores)
      .map(([system, score]) => `${system} ${score}`)
      .join(', ');
    const avgTitle =
      avg.basis === 'earlier_days'
        ? `AVERAGE OF EARLIER DAYS THIS WEEK (${avg.dayCount} days)`
        : `AVERAGE OF OTHER DAYS THIS WEEK (${avg.dayCount} days)`;

    sections.push(
      '',
      `${avgTitle}:`,
      `- Sleep: ${avg.habits.sleepHours} hours`,
      `- Nutrition: ${avg.habits.calories} kcal, ${avg.habits.proteinG}g protein, ${avg.habits.sugarG}g sugar`,
      `- Hydration: ${avg.habits.hydrationLiters} L`,
      `- Movement: ${avg.habits.steps} steps, ${avg.habits.workoutMinutes} min workout`,
      `- Sedentary & Screen: ${avg.habits.sittingHours}h sitting, ${avg.habits.screenHours}h screen`,
      `- Stress & Focus: stress ${avg.habits.stressLevel}/10, focus ${avg.habits.focusHours}h`,
      `- Average System Scores: ${avgScoreLine}`
    );
  }

  if (Array.isArray(ctx.previousDays) && ctx.previousDays.length > 0) {
    sections.push('', 'OTHER DAYS IN THIS SAME WEEK (up to 7-day window):');
    for (const prev of ctx.previousDays.slice(0, 6)) {
      const prevScores = Object.entries(prev.scores)
        .map(([system, score]) => `${system}:${score}`)
        .join(', ');
      const topPrevLinks =
        prev.causalLinks
          .slice(0, 3)
          .map((l) => `${l.cause} (${l.system} ${l.delta})`)
          .join('; ') || 'balanced baseline';
      sections.push(
        `- Day ${prev.dayNumber} (${prev.dayLabel}, ${prev.profileTag}): sleep ${prev.habits.sleepHours}h (${prev.habits.sleepQuality}), ${prev.habits.calories} kcal, ${prev.habits.sugarG}g sugar, ${prev.habits.hydrationLiters}L water, ${prev.habits.steps} steps, ${prev.habits.workoutMinutes}m workout, ${prev.habits.screenHours}h screen, stress ${prev.habits.stressLevel}/10, focus ${prev.habits.focusHours}h | scores [${prevScores}] | links: ${topPrevLinks}`
      );
    }
  }

  return sections.join('\n');
}

function isValidContext(value: unknown): value is TwinContextPayload {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.dayLabel === 'string' &&
    typeof obj.scores === 'object' &&
    obj.scores !== null &&
    Array.isArray(obj.causalLinks) &&
    typeof obj.habits === 'object' &&
    obj.habits !== null
  );
}

function isRetryableGeminiError(err: unknown): boolean {
  const rawMessage = err instanceof Error ? err.message : String(err);
  if (
    rawMessage.includes('GEMINI_API_KEY is not configured') ||
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('PERMISSION_DENIED') ||
    rawMessage.includes('INVALID_ARGUMENT') ||
    rawMessage.includes('NOT_FOUND')
  ) {
    return false;
  }
  return (
    rawMessage.includes('503') ||
    rawMessage.includes('502') ||
    rawMessage.includes('504') ||
    rawMessage.includes('500') ||
    rawMessage.includes('UNAVAILABLE') ||
    rawMessage.includes('INTERNAL') ||
    rawMessage.includes('DEADLINE_EXCEEDED') ||
    rawMessage.includes('fetch failed') ||
    rawMessage.includes('ECONNRESET') ||
    rawMessage.includes('ETIMEDOUT') ||
    rawMessage.includes('Empty response') ||
    rawMessage.includes('Empty reply')
  );
}

async function withGeminiRetry<T>(
  operation: () => Promise<T>,
  maxRetries = 2
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries && isRetryableGeminiError(err)) {
        const delayMs = 500 * (attempt + 1);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

/**
 * Map Gemini SDK errors to JSON-safe HTTP status codes.
 * Intentionally avoids 403, 502, 503, and 504 because the preview reverse proxy
 * intercepts those statuses and replaces JSON bodies with HTML pages.
 */
function formatGeminiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);

  if (rawMessage.includes('GEMINI_API_KEY is not configured')) {
    return { status: 500, message: rawMessage };
  }
  if (
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('PERMISSION_DENIED') ||
    rawMessage.includes('403')
  ) {
    return {
      status: 401,
      message:
        'The Gemini API rejected the configured key. Please verify your API key in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')) {
    return {
      status: 429,
      message:
        'Gemini API quota limit reached. Please wait a moment or check your billing key in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('UNAVAILABLE') || rawMessage.includes('503')) {
    return {
      status: 500,
      message:
        'The Gemini service is momentarily busy. Please try again in a few seconds.',
    };
  }

  return {
    status: 500,
    message: `Gemini request failed: ${rawMessage}`,
  };
}

async function startServer() {
  const app = express();
  const standardJsonParser = express.json({ limit: '256kb' });
  const faceScanJsonParser = express.json({ limit: '6mb' });

  app.use((req, res, next) => {
    if (req.path === '/api/twin/face-scan') {
      faceScanJsonParser(req, res, next);
      return;
    }
    standardJsonParser(req, res, next);
  });

  // Lightweight health endpoint to verify /api routing returns JSON
  app.get('/api/health', (_req, res) => {
    res.type('application/json').json({ ok: true });
  });

  // Endpoint 1: Plain-language explanation + 3 actionable suggestions from engine scores & causal links
  app.post('/api/twin/explain', async (req, res) => {
    try {
      const { context } = req.body as { context?: unknown };
      if (!isValidContext(context)) {
        res.status(400).json({ error: 'Invalid twin context payload.' });
        return;
      }

      const ai = createGeminiClient();
      const contextText = serializeTwinContext(context);

      const parsed = await withGeminiRetry(async () => {
        const response = await ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: `Explain how today went compared with the earlier days in this week, and give 3 small friendly tips:\n\n${contextText}`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction:
              'You are a friendly health explainer for a general user. Answer ONLY from the data provided. ' +
              'Use very simple words, as if talking to a friend. Write 3 to 4 short sentences, each under 15 words. ' +
              'Do not show raw numbers like -55 or 27/100; say things like "a lot less", "much lower" or "about 2 hours". ' +
              'No medical jargon, no diagnosis. Compare today with the earlier days, for example "You usually sleep 7 hours, but today only 2." ' +
              'End with one small tip. For the 3 suggestions, keep every title and action super short, friendly, and simple with no jargon or raw score numbers.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                explanation: {
                  type: Type.STRING,
                  description:
                    '3 to 4 short simple sentences (each under 15 words) comparing today with earlier days and ending with one small tip.',
                },
                suggestions: {
                  type: Type.ARRAY,
                  description: 'Exactly 3 short, friendly, simple lifestyle tips.',
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: {
                        type: Type.STRING,
                        description: 'Very simple short title (3-5 words).',
                      },
                      targetSystem: {
                        type: Type.STRING,
                        description:
                          'Primary affected body system (Neural, Cardio, Respiratory, Muscular, Skeletal, or Digestive).',
                      },
                      action: {
                        type: Type.STRING,
                        description:
                          'One very short plain-language tip under 15 words.',
                      },
                    },
                    required: ['title', 'targetSystem', 'action'],
                  },
                },
              },
              required: ['explanation', 'suggestions'],
            },
          },
        });

        const rawText = (response.text ?? '')
          .trim()
          .replace(/^```json\s*/i, '')
          .replace(/^```\s*/i, '')
          .replace(/\s*```$/i, '')
          .trim();
        if (!rawText) {
          throw new Error('Empty response received from Gemini.');
        }

        return JSON.parse(rawText) as {
          explanation?: string;
          suggestions?: Array<{
            title: string;
            targetSystem: string;
            action: string;
          }>;
        };
      });

      res.type('application/json').json({
        explanation: parsed.explanation ?? '',
        suggestions: Array.isArray(parsed.suggestions)
          ? parsed.suggestions.slice(0, 3)
          : [],
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).type('application/json').json({
        error: formatted.message,
      });
    }
  });

  // Endpoint 2: Strictly data-grounded Q&A chat box
  app.post('/api/twin/chat', async (req, res) => {
    try {
      const { message, history, context } = req.body as {
        message?: unknown;
        history?: unknown;
        context?: unknown;
      };

      if (typeof message !== 'string' || !message.trim()) {
        res.status(400).json({ error: 'Please enter a question.' });
        return;
      }
      if (!isValidContext(context)) {
        res.status(400).json({ error: 'Invalid twin context payload.' });
        return;
      }

      const safeHistory: ChatHistoryTurn[] = Array.isArray(history)
        ? history
            .filter(
              (item): item is ChatHistoryTurn =>
                Boolean(item) &&
                typeof item === 'object' &&
                ((item as ChatHistoryTurn).role === 'user' ||
                  (item as ChatHistoryTurn).role === 'model') &&
                typeof (item as ChatHistoryTurn).text === 'string' &&
                (item as ChatHistoryTurn).text.trim().length > 0
            )
            .slice(-8)
        : [];

      const ai = createGeminiClient();
      const contextText = serializeTwinContext(context);

      const contents = [
        ...safeHistory.map((turn) => ({
          role: turn.role,
          parts: [{ text: turn.text }],
        })),
        {
          role: 'user',
          parts: [{ text: message.trim() }],
        },
      ];

      const parsedChat = await withGeminiRetry(async () => {
        const response = await ai.models.generateContent({
          model: GEMINI_MODEL,
          contents,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction:
              'You are a friendly health explainer for a general user. Answer ONLY from the data provided. ' +
              'Use very simple words, as if talking to a friend. Write 3 to 4 short sentences, each under 15 words. ' +
              'Do not show raw numbers like -55 or 27/100; say things like "a lot less", "much lower" or "about 2 hours". ' +
              'No medical jargon, no diagnosis. Compare today with the earlier days, for example "You usually sleep 7 hours, but today only 2." ' +
              'End with one small tip. If the data does not explain the question, say so honestly.\n\n' +
              'Return JSON with two fields: "answer" (the 3-4 short simple sentences) and "causes" (array of 2 to 3 short plain-language cause lines ordered from biggest to smallest impact, e.g. "You slept only 2 hours (usually 7)"). Never include raw score deltas like -55 or 27/100 in either field.\n\n' +
              `WEEKLY & TODAY ENGINE DATA:\n${contextText}`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                answer: {
                  type: Type.STRING,
                  description:
                    'Short simple paragraph of 3 to 4 short sentences, each under 15 words, comparing today with earlier days and ending with one small tip.',
                },
                causes: {
                  type: Type.ARRAY,
                  description:
                    'Short plain-language causes ordered from biggest to smallest impact (e.g., "You slept only 2 hours (usually 7)").',
                  items: {
                    type: Type.STRING,
                  },
                },
              },
              required: ['answer', 'causes'],
            },
          },
        });

        const rawText = (response.text ?? '')
          .trim()
          .replace(/^```json\s*/i, '')
          .replace(/^```\s*/i, '')
          .replace(/\s*```$/i, '')
          .trim();

        if (!rawText) {
          throw new Error('Empty reply received from Gemini.');
        }

        const parsed = JSON.parse(rawText) as {
          answer?: unknown;
          causes?: unknown;
        };

        const answer =
          typeof parsed.answer === 'string' ? parsed.answer.trim() : '';
        const causes = Array.isArray(parsed.causes)
          ? parsed.causes
              .filter(
                (item): item is string =>
                  typeof item === 'string' && item.trim().length > 0
              )
              .map((item) => item.trim())
              .slice(0, 4)
          : [];

        if (!answer) {
          throw new Error('Empty reply received from Gemini.');
        }

        return { answer, causes };
      });

      res.type('application/json').json(parsedChat);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).type('application/json').json({
        error: formatted.message,
      });
    }
  });

  // Endpoint 3: Parse natural-language voice/text daily log transcript into structured JSON
  app.post('/api/twin/parse-voice-log', async (req, res) => {
    try {
      const { transcript } = req.body as { transcript?: unknown };

      if (typeof transcript !== 'string' || !transcript.trim()) {
        res.status(400).type('application/json').json({
          error: 'Please speak or type a daily update before parsing.',
        });
        return;
      }

      const trimmedTranscript = transcript.trim().slice(0, 2000);
      const ai = createGeminiClient();

      const clampNullable = (
        value: unknown,
        min: number,
        max: number,
        decimals = 0
      ): number | null => {
        if (value === null || value === undefined || typeof value !== 'number') {
          return null;
        }
        if (!Number.isFinite(value)) {
          return null;
        }
        const clamped = Math.max(min, Math.min(max, value));
        if (decimals <= 0) {
          return Math.round(clamped);
        }
        const factor = 10 ** decimals;
        return Math.round(clamped * factor) / factor;
      };

      const parsed = await withGeminiRetry(async () => {
        const response = await ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: `Extract daily health and habit metrics from this user statement:\n\n"${trimmedTranscript}"`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction:
              'You extract structured daily lifestyle metrics from a user’s spoken or typed log for BodyVerse Twin. ' +
              'Return ONLY valid JSON matching the schema. ' +
              'For any metric NOT mentioned or reasonably implied by the user statement, you MUST return null (never guess or invent values). ' +
              'Unit conversion guidelines when mentioned: ' +
              '- sleepHours: hours of sleep (0-16, e.g. "6 hours 30 minutes" -> 6.5). ' +
              '- meals.calories: total kcal (500-6000). ' +
              '- meals.proteinG: protein in grams (0-400). ' +
              '- meals.sugarG: sugar in grams (0-300). ' +
              '- hydrationLiters: water/fluid intake in liters (0-8; 1 glass/cup ≈ 0.25 L, 1 bottle ≈ 0.5 L). ' +
              '- steps: daily step count (0-50000). ' +
              '- workoutMinutes: exercise/workout duration in minutes (0-300). ' +
              '- screenHours: screen time in hours (0-24). ' +
              '- stressLevel: integer 1-10 (1 = very calm, 5 = moderate, 7-8 = stressed/high, 9 = very stressed, 10 = extreme/overwhelmed). Return null if stress is not mentioned. ' +
              '- focusHours: focused/deep work hours (0-16).',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                sleepHours: {
                  type: Type.NUMBER,
                  nullable: true,
                  description: 'Hours of sleep (0-16), or null if not mentioned.',
                },
                meals: {
                  type: Type.OBJECT,
                  properties: {
                    calories: {
                      type: Type.NUMBER,
                      nullable: true,
                      description: 'Total calories in kcal, or null if not mentioned.',
                    },
                    proteinG: {
                      type: Type.NUMBER,
                      nullable: true,
                      description: 'Protein in grams, or null if not mentioned.',
                    },
                    sugarG: {
                      type: Type.NUMBER,
                      nullable: true,
                      description: 'Sugar in grams, or null if not mentioned.',
                    },
                  },
                  required: ['calories', 'proteinG', 'sugarG'],
                },
                hydrationLiters: {
                  type: Type.NUMBER,
                  nullable: true,
                  description: 'Hydration in liters (0-8), or null if not mentioned.',
                },
                steps: {
                  type: Type.NUMBER,
                  nullable: true,
                  description: 'Daily step count, or null if not mentioned.',
                },
                workoutMinutes: {
                  type: Type.NUMBER,
                  nullable: true,
                  description: 'Workout duration in minutes, or null if not mentioned.',
                },
                screenHours: {
                  type: Type.NUMBER,
                  nullable: true,
                  description: 'Screen time in hours (0-24), or null if not mentioned.',
                },
                stressLevel: {
                  type: Type.INTEGER,
                  nullable: true,
                  description: 'Stress level from 1 to 10, or null if not mentioned.',
                },
                focusHours: {
                  type: Type.NUMBER,
                  nullable: true,
                  description: 'Focused work hours (0-16), or null if not mentioned.',
                },
              },
              required: [
                'sleepHours',
                'meals',
                'hydrationLiters',
                'steps',
                'workoutMinutes',
                'screenHours',
                'stressLevel',
                'focusHours',
              ],
            },
          },
        });

        const rawText = (response.text ?? '')
          .trim()
          .replace(/^```json\s*/i, '')
          .replace(/^```\s*/i, '')
          .replace(/\s*```$/i, '')
          .trim();

        if (!rawText) {
          throw new Error('Empty response received from Gemini.');
        }

        const raw = JSON.parse(rawText) as {
          sleepHours?: unknown;
          meals?: {
            calories?: unknown;
            proteinG?: unknown;
            sugarG?: unknown;
          } | null;
          hydrationLiters?: unknown;
          steps?: unknown;
          workoutMinutes?: unknown;
          screenHours?: unknown;
          stressLevel?: unknown;
          focusHours?: unknown;
        };

        const rawMeals =
          raw.meals && typeof raw.meals === 'object' ? raw.meals : {};

        return {
          sleepHours: clampNullable(raw.sleepHours, 0, 16, 1),
          meals: {
            calories: clampNullable(rawMeals.calories, 500, 6000, 0),
            proteinG: clampNullable(rawMeals.proteinG, 0, 400, 0),
            sugarG: clampNullable(rawMeals.sugarG, 0, 300, 0),
          },
          hydrationLiters: clampNullable(raw.hydrationLiters, 0, 8, 1),
          steps: clampNullable(raw.steps, 0, 50000, 0),
          workoutMinutes: clampNullable(raw.workoutMinutes, 0, 300, 0),
          screenHours: clampNullable(raw.screenHours, 0, 24, 1),
          stressLevel: clampNullable(raw.stressLevel, 1, 10, 0),
          focusHours: clampNullable(raw.focusHours, 0, 16, 1),
        };
      });

      res.type('application/json').json({ parsed });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).type('application/json').json({
        error: formatted.message,
      });
    }
  });

  // Endpoint 4: One-shot Face Scan wellness cue analysis via Gemini Vision (image is never stored or logged)
  app.post('/api/twin/face-scan', async (req, res) => {
    try {
      const { imageBase64, mimeType } = req.body as {
        imageBase64?: unknown;
        mimeType?: unknown;
      };

      if (typeof mimeType !== 'string') {
        res.status(400).type('application/json').json({
          error: 'Please upload a valid JPG or PNG image.',
        });
        return;
      }

      const normalizedMime =
        mimeType.toLowerCase() === 'image/jpg'
          ? 'image/jpeg'
          : mimeType.toLowerCase();

      if (normalizedMime !== 'image/jpeg' && normalizedMime !== 'image/png') {
        res.status(400).type('application/json').json({
          error: 'Only JPG and PNG photos are supported.',
        });
        return;
      }

      if (typeof imageBase64 !== 'string' || !imageBase64.trim()) {
        res.status(400).type('application/json').json({
          error: 'No image data was received. Please capture or choose a photo again.',
        });
        return;
      }

      const cleanedBase64 = imageBase64.replace(/\s+/g, '');
      // Cap encoded image payload at ~5.5MB (~4MB decoded)
      if (cleanedBase64.length > 5_600_000 || !/^[A-Za-z0-9+/=]+$/.test(cleanedBase64)) {
        res.status(400).type('application/json').json({
          error: 'This photo is too large or unreadable. Please try another JPG or PNG photo.',
        });
        return;
      }

      // Verify binary magic bytes match declared JPEG or PNG image type
      const magicBytes = Buffer.from(cleanedBase64.slice(0, 16), 'base64');
      const isJpegHeader =
        magicBytes.length >= 3 &&
        magicBytes[0] === 0xff &&
        magicBytes[1] === 0xd8 &&
        magicBytes[2] === 0xff;
      const isPngHeader =
        magicBytes.length >= 4 &&
        magicBytes[0] === 0x89 &&
        magicBytes[1] === 0x50 &&
        magicBytes[2] === 0x4e &&
        magicBytes[3] === 0x47;

      if (
        (normalizedMime === 'image/jpeg' && !isJpegHeader) ||
        (normalizedMime === 'image/png' && !isPngHeader)
      ) {
        res.status(400).type('application/json').json({
          error: 'The file does not look like a valid JPG or PNG image.',
        });
        return;
      }

      const ai = createGeminiClient();

      const FACE_SCAN_INSTRUCTION =
        'Look at the face and estimate visible tiredness and stress cues: under-eye darkness, puffiness, eye redness, eyelid openness, skin paleness and facial tension. ' +
        'Be cautious: lighting, makeup and genetics affect these cues. ' +
        'If the face is not clearly visible, or the image is too dark or blurry, say so and do not guess. ' +
        "Return ONLY JSON: { faceDetected: boolean, imageQuality: 'good'|'poor', cues: [{name, level: 'low'|'medium'|'high', note}], overallTiredness: 0-100, overallStress: 0-100, confidence: 'low'|'medium'|'high', summary: 'two short simple sentences' }. " +
        'Never diagnose.';

      const normalizeLevel = (value: unknown): 'low' | 'medium' | 'high' => {
        const lower = typeof value === 'string' ? value.toLowerCase().trim() : '';
        if (lower === 'high' || lower === 'medium' || lower === 'low') {
          return lower;
        }
        return 'low';
      };

      const clampScore = (value: unknown): number => {
        if (typeof value !== 'number' || !Number.isFinite(value)) {
          return 0;
        }
        return Math.max(0, Math.min(100, Math.round(value)));
      };

      const result = await withGeminiRetry(async () => {
        const response = await ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: normalizedMime,
                  data: cleanedBase64,
                },
              },
              {
                text: FACE_SCAN_INSTRUCTION,
              },
            ],
          },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction: FACE_SCAN_INSTRUCTION,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                faceDetected: {
                  type: Type.BOOLEAN,
                  description: 'True only if a human face is clearly visible in the photo.',
                },
                imageQuality: {
                  type: Type.STRING,
                  enum: ['good', 'poor'],
                  description: 'good if lighting and focus allow cue estimation; poor if too dark, blurry, or obscured.',
                },
                cues: {
                  type: Type.ARRAY,
                  description:
                    'Visible tiredness and stress cues: Under-eye darkness, Puffiness, Eye redness, Eyelid openness, Skin paleness, Facial tension.',
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      level: { type: Type.STRING, enum: ['low', 'medium', 'high'] },
                      note: { type: Type.STRING },
                    },
                    required: ['name', 'level', 'note'],
                  },
                },
                overallTiredness: {
                  type: Type.INTEGER,
                  description: 'Estimated visible tiredness cue score from 0 to 100.',
                },
                overallStress: {
                  type: Type.INTEGER,
                  description: 'Estimated visible facial tension/stress cue score from 0 to 100.',
                },
                confidence: {
                  type: Type.STRING,
                  enum: ['low', 'medium', 'high'],
                  description: 'Confidence in the visual estimate given lighting and clarity.',
                },
                summary: {
                  type: Type.STRING,
                  description: 'Two short simple sentences summarizing visible cues without diagnosing.',
                },
              },
              required: [
                'faceDetected',
                'imageQuality',
                'cues',
                'overallTiredness',
                'overallStress',
                'confidence',
                'summary',
              ],
            },
          },
        });

        const rawText = (response.text ?? '')
          .trim()
          .replace(/^```json\s*/i, '')
          .replace(/^```\s*/i, '')
          .replace(/\s*```$/i, '')
          .trim();

        if (!rawText) {
          throw new Error('Empty response received from Gemini.');
        }

        const parsed = JSON.parse(rawText) as {
          faceDetected?: unknown;
          imageQuality?: unknown;
          cues?: unknown;
          overallTiredness?: unknown;
          overallStress?: unknown;
          confidence?: unknown;
          summary?: unknown;
        };

        const faceDetected = Boolean(parsed.faceDetected);
        const imageQuality =
          typeof parsed.imageQuality === 'string' &&
          parsed.imageQuality.toLowerCase().trim() === 'good'
            ? 'good'
            : 'poor';

        const cues = Array.isArray(parsed.cues)
          ? parsed.cues
              .filter((c): c is Record<string, unknown> => Boolean(c) && typeof c === 'object')
              .map((c) => ({
                name:
                  typeof c.name === 'string' && c.name.trim()
                    ? c.name.trim().slice(0, 60)
                    : 'Visual cue',
                level: normalizeLevel(c.level),
                note:
                  typeof c.note === 'string' && c.note.trim()
                    ? c.note.trim().slice(0, 180)
                    : 'Subtle appearance in current lighting.',
              }))
              .slice(0, 8)
          : [];

        const summary =
          typeof parsed.summary === 'string' && parsed.summary.trim()
            ? parsed.summary.trim().slice(0, 400)
            : faceDetected && imageQuality === 'good'
              ? 'Visible facial cues were estimated from your photo. Lighting and expression can influence these signs.'
              : 'Your face could not be read clearly enough to estimate visual cues.';

        return {
          faceDetected,
          imageQuality,
          cues,
          overallTiredness: faceDetected && imageQuality === 'good' ? clampScore(parsed.overallTiredness) : 0,
          overallStress: faceDetected && imageQuality === 'good' ? clampScore(parsed.overallStress) : 0,
          confidence: faceDetected && imageQuality === 'good' ? normalizeLevel(parsed.confidence) : 'low',
          summary,
        };
      });

      res.type('application/json').json({ result });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).type('application/json').json({
        error: formatted.message,
      });
    }
  });

  // Guarantee unmatched /api/* requests return JSON 404 instead of falling through to SPA index.html
  app.all('/api/*', (_req, res) => {
    res.status(404).type('application/json').json({
      error: 'API route not found.',
    });
  });

  // Guarantee Express middleware errors on /api/* (e.g. malformed JSON) return JSON instead of HTML
  app.use(
    '/api',
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      const message =
        err instanceof SyntaxError
          ? 'Malformed JSON request body.'
          : err instanceof Error
            ? err.message
            : 'Unexpected server error.';
      res.status(400).type('application/json').json({ error: message });
    }
  );

  // Mount Vite middleware in development, or serve static dist/ in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BodyVerse Twin server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BodyVerse Twin server:', err);
  process.exit(1);
});
