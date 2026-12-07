import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Loader2,
  Mic,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import {
  ParsedVoiceLog,
  parseVoiceLogTranscript,
} from '../ai/geminiTwinClient';
import { DailyBiometricLog } from '../data/demoProfile';

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
}

interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionResultList {
  length: number;
  [index: number]: BrowserSpeechRecognitionResult;
}

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: BrowserSpeechRecognitionResultList;
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
}

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type BrowserSpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

interface WindowWithSpeechRecognition extends Window {
  SpeechRecognition?: BrowserSpeechRecognitionConstructor;
  webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
}

function getSpeechRecognitionConstructor(): BrowserSpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const win = window as WindowWithSpeechRecognition;
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

interface EditableDraft {
  sleepHours: string;
  calories: string;
  proteinG: string;
  sugarG: string;
  hydrationLiters: string;
  steps: string;
  workoutMinutes: string;
  screenHours: string;
  stressLevel: string;
  focusHours: string;
}

function toDraftString(value: number | null): string {
  return value === null ? '' : String(value);
}

function parsedToEditableDraft(parsed: ParsedVoiceLog): EditableDraft {
  return {
    sleepHours: toDraftString(parsed.sleepHours),
    calories: toDraftString(parsed.meals.calories),
    proteinG: toDraftString(parsed.meals.proteinG),
    sugarG: toDraftString(parsed.meals.sugarG),
    hydrationLiters: toDraftString(parsed.hydrationLiters),
    steps: toDraftString(parsed.steps),
    workoutMinutes: toDraftString(parsed.workoutMinutes),
    screenHours: toDraftString(parsed.screenHours),
    stressLevel: toDraftString(parsed.stressLevel),
    focusHours: toDraftString(parsed.focusHours),
  };
}

function parseDraftNumber(
  raw: string,
  min: number,
  max: number,
  decimals = 0
): number | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    return null;
  }
  const clamped = Math.max(min, Math.min(max, num));
  if (decimals <= 0) {
    return Math.round(clamped);
  }
  const factor = 10 ** decimals;
  return Math.round(clamped * factor) / factor;
}

const EXAMPLE_TRANSCRIPT =
  'I slept 6 hours, walked 8000 steps and felt very stressed.';

interface VoiceLogIntakeProps {
  selectedDay: DailyBiometricLog;
  onConfirmParsedLog: (parsed: ParsedVoiceLog) => void;
}

export function VoiceLogIntake({
  selectedDay,
  onConfirmParsedLog,
}: VoiceLogIntakeProps) {
  const isSpeechSupported = useMemo(
    () => getSpeechRecognitionConstructor() !== null,
    []
  );

  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [draft, setDraft] = useState<EditableDraft | null>(null);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const parseAbortRef = useRef<AbortController | null>(null);
  const spokenFinalRef = useRef('');
  const spokenInterimRef = useRef('');
  const shouldAutoParseRef = useRef(false);

  const runGeminiParse = useCallback(async (textToParse: string) => {
    const cleaned = textToParse.trim();
    if (!cleaned) {
      setErrorMessage('Please speak or type a daily update to parse.');
      return;
    }

    parseAbortRef.current?.abort();
    const controller = new AbortController();
    parseAbortRef.current = controller;

    setIsParsing(true);
    setErrorMessage(null);
    setSavedNotice(null);

    try {
      const parsed = await parseVoiceLogTranscript(cleaned, controller.signal);
      if (!controller.signal.aborted) {
        setDraft(parsedToEditableDraft(parsed));
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to parse your update right now. Please try again.'
      );
    } finally {
      if (!controller.signal.aborted) {
        setIsParsing(false);
      }
    }
  }, []);

  const stopListening = useCallback((autoParse: boolean) => {
    shouldAutoParseRef.current = autoParse;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore if recognition already stopped
      }
    }
  }, []);

  // Reset transient state when switching days and clean up on unmount
  useEffect(() => {
    shouldAutoParseRef.current = false;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore abort errors
      }
      recognitionRef.current = null;
    }
    parseAbortRef.current?.abort();
    setIsListening(false);
    setInterimTranscript('');
    setIsParsing(false);
    setDraft(null);
    setErrorMessage(null);
    setSavedNotice(null);
  }, [selectedDay.id]);

  useEffect(() => {
    return () => {
      shouldAutoParseRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
        recognitionRef.current = null;
      }
      parseAbortRef.current?.abort();
    };
  }, []);

  const handleToggleListening = () => {
    if (isListening) {
      stopListening(true);
      return;
    }

    const SpeechRecognitionCtor = getSpeechRecognitionConstructor();
    if (!SpeechRecognitionCtor) {
      return;
    }

    setErrorMessage(null);
    setSavedNotice(null);
    setDraft(null);
    spokenFinalRef.current = '';
    spokenInterimRef.current = '';
    setTranscript('');
    setInterimTranscript('');
    shouldAutoParseRef.current = true;

    const recognition = new SpeechRecognitionCtor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event) => {
      let finalChunk = '';
      let interimChunk = '';

      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        const piece = result[0]?.transcript ?? '';
        if (result.isFinal) {
          finalChunk += piece;
        } else {
          interimChunk += piece;
        }
      }

      spokenFinalRef.current = finalChunk.trim();
      spokenInterimRef.current = interimChunk.trim();
      setTranscript(spokenFinalRef.current);
      setInterimTranscript(spokenInterimRef.current);
    };

    recognition.onerror = (event) => {
      if (event.error === 'aborted') {
        return;
      }
      shouldAutoParseRef.current = false;
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setErrorMessage(
          'Microphone permission was denied. You can still type your daily update below.'
        );
      } else if (event.error === 'no-speech') {
        setErrorMessage(
          'No speech was detected. Try speaking again or type your update below.'
        );
      } else if (event.error === 'audio-capture') {
        setErrorMessage(
          'No microphone was found on this device. Type your update below instead.'
        );
      } else {
        setErrorMessage(
          'Voice capture stopped unexpectedly. You can try again or type your update below.'
        );
      }
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      setIsListening(false);

      const combined = [spokenFinalRef.current, spokenInterimRef.current]
        .filter(Boolean)
        .join(' ')
        .trim();

      if (combined) {
        setTranscript(combined);
      }
      setInterimTranscript('');

      if (shouldAutoParseRef.current && combined) {
        shouldAutoParseRef.current = false;
        void runGeminiParse(combined);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      setErrorMessage(
        'Could not start the microphone. You can type your daily update below instead.'
      );
    }
  };

  const handleUseExample = () => {
    if (isListening) {
      stopListening(false);
    }
    setTranscript(EXAMPLE_TRANSCRIPT);
    setInterimTranscript('');
    void runGeminiParse(EXAMPLE_TRANSCRIPT);
  };

  const updateDraftField = (key: keyof EditableDraft, value: string) => {
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const detectedCount = useMemo(() => {
    if (!draft) {
      return 0;
    }
    return Object.values(draft).filter((val) => val.trim() !== '').length;
  }, [draft]);

  const handleConfirmSave = () => {
    if (!draft) {
      return;
    }

    const confirmed: ParsedVoiceLog = {
      sleepHours: parseDraftNumber(draft.sleepHours, 0, 16, 1),
      meals: {
        calories: parseDraftNumber(draft.calories, 500, 6000, 0),
        proteinG: parseDraftNumber(draft.proteinG, 0, 400, 0),
        sugarG: parseDraftNumber(draft.sugarG, 0, 300, 0),
      },
      hydrationLiters: parseDraftNumber(draft.hydrationLiters, 0, 8, 1),
      steps: parseDraftNumber(draft.steps, 0, 50000, 0),
      workoutMinutes: parseDraftNumber(draft.workoutMinutes, 0, 300, 0),
      screenHours: parseDraftNumber(draft.screenHours, 0, 24, 1),
      stressLevel: parseDraftNumber(draft.stressLevel, 1, 10, 0),
      focusHours: parseDraftNumber(draft.focusHours, 0, 16, 1),
    };

    const nonNullFields = [
      confirmed.sleepHours,
      confirmed.meals.calories,
      confirmed.meals.proteinG,
      confirmed.meals.sugarG,
      confirmed.hydrationLiters,
      confirmed.steps,
      confirmed.workoutMinutes,
      confirmed.screenHours,
      confirmed.stressLevel,
      confirmed.focusHours,
    ].filter((val) => val !== null).length;

    if (nonNullFields === 0) {
      setErrorMessage(
        'Enter at least one parsed value above before saving, or discard.'
      );
      return;
    }

    onConfirmParsedLog(confirmed);
    setDraft(null);
    setErrorMessage(null);
    setSavedNotice(
      `Saved ${nonNullFields} ${nonNullFields === 1 ? 'field' : 'fields'} to Day ${selectedDay.dayNumber} (${selectedDay.dayLabel}).`
    );
  };

  const liveDisplayValue = isListening
    ? [transcript, interimTranscript].filter(Boolean).join(' ')
    : transcript;

  return (
    <div className="border-b border-slate-800 px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="font-display text-sm font-semibold tracking-wide text-slate-100">
              {isSpeechSupported ? 'Voice & Natural-Language Log' : 'Quick Natural-Language Log'}
            </h3>

            {isListening && (
              <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-rose-300"
              >
                <span className="h-2 w-2 animate-pulse rounded-full bg-rose-400" />
                Listening…
              </span>
            )}
          </div>

          <p className="mt-0.5 text-xs text-slate-400">
            {isSpeechSupported
              ? 'Speak or type your day naturally — Gemini extracts matching fields for you to review before saving.'
              : 'Voice recognition is not supported in this browser. Type your daily update below and Gemini will parse it.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isSpeechSupported && (
            <button
              type="button"
              onClick={handleToggleListening}
              disabled={isParsing}
              aria-pressed={isListening}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer md:min-h-[38px] ${
                isListening
                  ? 'border border-rose-500/60 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30'
                  : 'bg-cyan-400 text-slate-950 hover:bg-cyan-300 disabled:opacity-60'
              }`}
            >
              {isListening ? (
                <>
                  <Square className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true" />
                  <span>Stop & Parse</span>
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Voice Input</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={handleUseExample}
            disabled={isParsing}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-800 bg-[#07090E] px-3 py-2 text-xs font-medium text-slate-300 whitespace-nowrap transition-colors hover:border-slate-700 hover:text-slate-100 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer md:min-h-[38px]"
          >
            <span>Try Example</span>
          </button>
        </div>
      </div>

      {/* Live Transcript / Typing Fallback Bar */}
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-stretch">
        <div className="relative flex-1">
          <label htmlFor="voice-log-transcript" className="sr-only">
            Daily update transcript
          </label>
          <textarea
            id="voice-log-transcript"
            rows={2}
            value={liveDisplayValue}
            readOnly={isListening}
            onChange={(e) => {
              setTranscript(e.target.value);
              setSavedNotice(null);
            }}
            placeholder='Example: "I slept 6 hours, walked 8000 steps and felt very stressed."'
            className={`w-full resize-none rounded-md border bg-[#07090E] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none focus:ring-1 focus:ring-cyan-400/40 ${
              isListening ? 'border-rose-500/60' : 'border-slate-800'
            }`}
          />
          {isListening && interimTranscript && (
            <div className="mt-1 font-mono text-[11px] text-slate-400">
              Live speech: <span className="text-cyan-300">{interimTranscript}</span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => void runGeminiParse(liveDisplayValue)}
          disabled={isParsing || isListening || !liveDisplayValue.trim()}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-cyan-400/50 bg-cyan-500/12 px-4 py-2 text-xs font-semibold text-cyan-200 whitespace-nowrap shrink-0 transition-colors hover:bg-cyan-500/20 disabled:border-slate-800 disabled:bg-[#07090E] disabled:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer sm:self-stretch"
        >
          {isParsing ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
              <span>Parsing…</span>
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Parse with Gemini</span>
            </>
          )}
        </button>
      </div>

      {/* Error Message */}
      {errorMessage && (
        <div
          role="alert"
          className="mt-3 rounded-md border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-rose-200"
        >
          {errorMessage}
        </div>
      )}

      {/* Saved Notice */}
      {savedNotice && !draft && (
        <div
          role="status"
          aria-live="polite"
          className="mt-3 flex items-center gap-2 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300"
        >
          <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* Editable Confirmation Form */}
      {draft && (
        <div className="fade-in-subtle mt-4 rounded-md border border-cyan-400/40 bg-[#070A12] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div>
              <h4 className="font-display text-sm font-semibold text-slate-100">
                Confirm Parsed Values — Day {selectedDay.dayNumber} ({selectedDay.dayLabel})
              </h4>
              <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-400">
                {detectedCount} {detectedCount === 1 ? 'field' : 'fields'} detected · blank fields stay at their current value
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setDraft(null);
                  setErrorMessage(null);
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-700 bg-[#0B0F19] px-3 py-2 text-xs font-medium text-slate-300 whitespace-nowrap transition-colors hover:border-slate-600 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer md:min-h-[36px]"
              >
                <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Discard</span>
              </button>

              <button
                type="button"
                onClick={handleConfirmSave}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-cyan-400 px-3.5 py-2 text-xs font-semibold text-slate-950 whitespace-nowrap transition-colors hover:bg-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 touch-manipulation cursor-pointer md:min-h-[36px]"
              >
                <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Confirm & Save</span>
              </button>
            </div>
          </div>

          <div className="mt-3.5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <ConfirmField
              id="confirm-sleep"
              label="Sleep"
              unit="hrs"
              value={draft.sleepHours}
              currentFallback={`${selectedDay.sleepHours}`}
              min={0}
              max={16}
              step={0.1}
              onChange={(v) => updateDraftField('sleepHours', v)}
            />
            <ConfirmField
              id="confirm-calories"
              label="Calories"
              unit="kcal"
              value={draft.calories}
              currentFallback={`${selectedDay.meals.calories}`}
              min={500}
              max={6000}
              step={10}
              onChange={(v) => updateDraftField('calories', v)}
            />
            <ConfirmField
              id="confirm-protein"
              label="Protein"
              unit="g"
              value={draft.proteinG}
              currentFallback={`${selectedDay.meals.proteinG}`}
              min={0}
              max={400}
              step={1}
              onChange={(v) => updateDraftField('proteinG', v)}
            />
            <ConfirmField
              id="confirm-sugar"
              label="Sugar"
              unit="g"
              value={draft.sugarG}
              currentFallback={`${selectedDay.meals.sugarG}`}
              min={0}
              max={300}
              step={1}
              onChange={(v) => updateDraftField('sugarG', v)}
            />
            <ConfirmField
              id="confirm-hydration"
              label="Hydration"
              unit="L"
              value={draft.hydrationLiters}
              currentFallback={`${selectedDay.hydrationLiters}`}
              min={0}
              max={8}
              step={0.1}
              onChange={(v) => updateDraftField('hydrationLiters', v)}
            />
            <ConfirmField
              id="confirm-steps"
              label="Steps"
              unit="steps"
              value={draft.steps}
              currentFallback={`${selectedDay.steps}`}
              min={0}
              max={50000}
              step={100}
              onChange={(v) => updateDraftField('steps', v)}
            />
            <ConfirmField
              id="confirm-workout"
              label="Workout"
              unit="min"
              value={draft.workoutMinutes}
              currentFallback={`${selectedDay.workoutMinutes}`}
              min={0}
              max={300}
              step={5}
              onChange={(v) => updateDraftField('workoutMinutes', v)}
            />
            <ConfirmField
              id="confirm-screen"
              label="Screen"
              unit="hrs"
              value={draft.screenHours}
              currentFallback={`${selectedDay.screenHours}`}
              min={0}
              max={24}
              step={0.2}
              onChange={(v) => updateDraftField('screenHours', v)}
            />
            <ConfirmField
              id="confirm-stress"
              label="Stress"
              unit="/10"
              value={draft.stressLevel}
              currentFallback={`${selectedDay.stressLevel}`}
              min={1}
              max={10}
              step={1}
              onChange={(v) => updateDraftField('stressLevel', v)}
            />
            <ConfirmField
              id="confirm-focus"
              label="Focus"
              unit="hrs"
              value={draft.focusHours}
              currentFallback={`${selectedDay.focusHours}`}
              min={0}
              max={16}
              step={0.2}
              onChange={(v) => updateDraftField('focusHours', v)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

interface ConfirmFieldProps {
  id: string;
  label: string;
  unit: string;
  value: string;
  currentFallback: string;
  min: number;
  max: number;
  step: number;
  onChange: (value: string) => void;
}

function ConfirmField({
  id,
  label,
  unit,
  value,
  currentFallback,
  min,
  max,
  step,
  onChange,
}: ConfirmFieldProps) {
  const isPopulated = value.trim() !== '';

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-1">
        <label
          htmlFor={id}
          className={`text-xs font-medium whitespace-nowrap ${
            isPopulated ? 'text-cyan-300' : 'text-slate-400'
          }`}
        >
          {label}
        </label>
        <span className="font-mono text-[10px] text-slate-500">
          {isPopulated ? 'Detected' : 'Unchanged'}
        </span>
      </div>
      <div
        className={`flex items-center rounded-md border px-2.5 focus-within:border-cyan-400/80 focus-within:ring-1 focus-within:ring-cyan-400/40 ${
          isPopulated
            ? 'border-cyan-400/50 bg-cyan-500/8'
            : 'border-slate-800 bg-[#0B0F19]'
        }`}
      >
        <input
          id={id}
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          placeholder={`Keep ${currentFallback}`}
          onChange={(e) => onChange(e.target.value)}
          className="min-h-[44px] w-full bg-transparent font-mono text-sm font-medium tabular-nums text-slate-100 placeholder:text-xs placeholder:text-slate-600 focus:outline-none md:min-h-[36px]"
        />
        <span className="ml-1.5 shrink-0 font-mono text-[11px] text-slate-500">
          {unit}
        </span>
      </div>
    </div>
  );
}
