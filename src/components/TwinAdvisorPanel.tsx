import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import {
  Brain,
  Footprints,
  Loader2,
  Mic,
  Monitor,
  Moon,
  RefreshCw,
  Send,
  Square,
  Trash2,
  Utensils,
  Volume2,
} from 'lucide-react';
import {
  buildTwinContextPayload,
  requestTwinExplanation,
  sendTwinChatMessage,
  TwinChatMessage,
  TwinExplanationResult,
} from '../ai/geminiTwinClient';
import { DailyBiometricLog } from '../data/demoProfile';
import { DailyTwinEvaluation } from '../engine/systemScoringEngine';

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

interface WindowWithSpeech extends Window {
  SpeechRecognition?: BrowserSpeechRecognitionConstructor;
  webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
}

function getSpeechRecognitionConstructor(): BrowserSpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const win = window as WindowWithSpeech;
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

type CauseIconKind = 'sleep' | 'food' | 'stress' | 'screen' | 'movement';

function detectCauseIcon(causeText: string): CauseIconKind {
  const lower = causeText.toLowerCase();
  if (/\b(sleep|slept|bed|rest|nap|wake|tired)\b/.test(lower)) {
    return 'sleep';
  }
  if (/\b(screen|phone|laptop|computer|monitor|scroll|tv|blue light)\b/.test(lower)) {
    return 'screen';
  }
  if (/\b(stress|stressed|tense|anxious|calm|overwhelm|pressure|worry|focus)\b/.test(lower)) {
    return 'stress';
  }
  if (
    /\b(food|meal|sugar|sweet|water|drink|drank|hydrat|protein|calor|eat|ate|snack|diet)\b/.test(
      lower
    )
  ) {
    return 'food';
  }
  if (/\b(walk|walked|step|steps|move|movement|workout|exercise|sit|sat|sitting|run|active)\b/.test(lower)) {
    return 'movement';
  }
  return 'stress';
}

function CauseIcon({ text }: { text: string }) {
  const kind = detectCauseIcon(text);
  if (kind === 'sleep') {
    return <Moon className="h-3.5 w-3.5 shrink-0 text-cyan-300" aria-hidden="true" />;
  }
  if (kind === 'food') {
    return <Utensils className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />;
  }
  if (kind === 'screen') {
    return <Monitor className="h-3.5 w-3.5 shrink-0 text-indigo-300" aria-hidden="true" />;
  }
  if (kind === 'movement') {
    return <Footprints className="h-3.5 w-3.5 shrink-0 text-emerald-300" aria-hidden="true" />;
  }
  return <Brain className="h-3.5 w-3.5 shrink-0 text-rose-300" aria-hidden="true" />;
}

interface TwinAdvisorPanelProps {
  days: DailyBiometricLog[];
  selectedDayIndex: number;
  selectedDay: DailyBiometricLog;
  evaluation: DailyTwinEvaluation;
  isWhatIfActive: boolean;
}

const STARTER_QUESTIONS = [
  'Why am I tired today?',
  'How does today compare to earlier?',
  'What small thing helps most tonight?',
];

export function TwinAdvisorPanel({
  days,
  selectedDayIndex,
  selectedDay,
  evaluation,
  isWhatIfActive,
}: TwinAdvisorPanelProps) {
  const isSpeechSupported = useMemo(
    () => getSpeechRecognitionConstructor() !== null,
    []
  );
  const isTtsSupported = useMemo(
    () => typeof window !== 'undefined' && 'speechSynthesis' in window,
    []
  );

  const [explanationResult, setExplanationResult] =
    useState<TwinExplanationResult | null>(null);
  const [analyzedSignature, setAnalyzedSignature] = useState<string | null>(null);
  const [isExplaining, setIsExplaining] = useState(false);

  const [messages, setMessages] = useState<TwinChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);

  // Voice input state
  const [isListening, setIsListening] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [micHint, setMicHint] = useState<string | null>(null);

  // Speech synthesis (read aloud) state
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);

  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const explainAbortRef = useRef<AbortController | null>(null);
  const chatAbortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const spokenFinalRef = useRef('');
  const spokenInterimRef = useRef('');
  const autoSendOnEndRef = useRef(false);

  const contextPayload = useMemo(
    () =>
      buildTwinContextPayload(
        selectedDay,
        evaluation,
        isWhatIfActive,
        days,
        selectedDayIndex
      ),
    [selectedDay, evaluation, isWhatIfActive, days, selectedDayIndex]
  );

  const currentSignature = useMemo(
    () =>
      JSON.stringify({
        day: selectedDay.id,
        scores: evaluation.scores,
        links: evaluation.causalLinks.length,
        sim: isWhatIfActive,
      }),
    [selectedDay.id, evaluation.scores, evaluation.causalLinks.length, isWhatIfActive]
  );

  const isStale =
    analyzedSignature !== null && analyzedSignature !== currentSignature;

  const stopSpeechOutput = useCallback(() => {
    if (isTtsSupported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser cancel quirks
      }
    }
    setSpeakingMessageId(null);
  }, [isTtsSupported]);

  // Reset chat thread and stop voice/TTS when switching days
  useEffect(() => {
    explainAbortRef.current?.abort();
    chatAbortRef.current?.abort();
    autoSendOnEndRef.current = false;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore abort errors
      }
      recognitionRef.current = null;
    }
    stopSpeechOutput();
    setMessages([]);
    setIsListening(false);
    setLiveTranscript('');
    setMicHint(null);
    setIsSending(false);
    setIsExplaining(false);
  }, [selectedDay.id, stopSpeechOutput]);

  useEffect(() => {
    return () => {
      explainAbortRef.current?.abort();
      chatAbortRef.current?.abort();
      autoSendOnEndRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
        recognitionRef.current = null;
      }
      stopSpeechOutput();
    };
  }, [stopSpeechOutput]);

  // Keep latest chat turn scrolled into view
  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, isSending]);

  const handleGenerateExplanation = async () => {
    explainAbortRef.current?.abort();
    const controller = new AbortController();
    explainAbortRef.current = controller;

    setIsExplaining(true);

    try {
      const result = await requestTwinExplanation(
        contextPayload,
        controller.signal
      );
      if (!controller.signal.aborted) {
        setExplanationResult(result);
        setAnalyzedSignature(currentSignature);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsExplaining(false);
      }
    }
  };

  const submitQuestion = useCallback(
    async (rawQuestion: string) => {
      const question = rawQuestion.trim();
      if (!question || isSending) {
        return;
      }

      chatAbortRef.current?.abort();
      const controller = new AbortController();
      chatAbortRef.current = controller;

      const userMsg: TwinChatMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        text: question,
      };

      const previousHistory = messages;
      setMessages([...previousHistory, userMsg]);
      setInputText('');
      setLiveTranscript('');
      setMicHint(null);
      setIsSending(true);

      try {
        const reply = await sendTwinChatMessage(
          question,
          previousHistory,
          contextPayload,
          controller.signal
        );
        if (!controller.signal.aborted) {
          const modelMsg: TwinChatMessage = {
            id: `model-${Date.now()}`,
            role: 'model',
            text: reply.answer,
            causes: reply.causes,
          };
          setMessages((prev) => [...prev, modelMsg]);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSending(false);
        }
      }
    },
    [contextPayload, isSending, messages]
  );

  const submitQuestionRef = useRef(submitQuestion);
  useEffect(() => {
    submitQuestionRef.current = submitQuestion;
  }, [submitQuestion]);

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submitQuestion(inputText);
  };

  const handleToggleMic = () => {
    if (isListening) {
      autoSendOnEndRef.current = true;
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore stop errors
      }
      return;
    }

    const SpeechRecognitionCtor = getSpeechRecognitionConstructor();
    if (!SpeechRecognitionCtor) {
      return;
    }

    stopSpeechOutput();
    setMicHint(null);
    spokenFinalRef.current = '';
    spokenInterimRef.current = '';
    setLiveTranscript('');
    autoSendOnEndRef.current = true;

    const recognition = new SpeechRecognitionCtor();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event) => {
      let finalChunk = '';
      let interimChunk = '';
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        const piece = res[0]?.transcript ?? '';
        if (res.isFinal) {
          finalChunk += piece;
        } else {
          interimChunk += piece;
        }
      }
      spokenFinalRef.current = finalChunk.trim();
      spokenInterimRef.current = interimChunk.trim();
      const combined = [spokenFinalRef.current, spokenInterimRef.current]
        .filter(Boolean)
        .join(' ');
      setLiveTranscript(combined);
      setInputText(combined);
    };

    recognition.onerror = (event) => {
      if (event.error === 'aborted') {
        return;
      }
      autoSendOnEndRef.current = false;
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setMicHint('Microphone permission was denied. You can type your question below.');
      } else if (event.error === 'no-speech') {
        setMicHint('Did not catch that — try tapping the mic again or typing.');
      } else {
        setMicHint('Could not hear the microphone. Try typing your question instead.');
      }
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      setIsListening(false);
      const finalText = [spokenFinalRef.current, spokenInterimRef.current]
        .filter(Boolean)
        .join(' ')
        .trim();

      setLiveTranscript('');
      if (finalText) {
        setInputText(finalText);
      }

      if (autoSendOnEndRef.current && finalText) {
        autoSendOnEndRef.current = false;
        void submitQuestionRef.current(finalText);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      setMicHint('Could not start the microphone. Try typing your question below.');
    }
  };

  const handleToggleSpeakAnswer = (msg: TwinChatMessage) => {
    if (!isTtsSupported) {
      return;
    }

    if (speakingMessageId === msg.id) {
      stopSpeechOutput();
      return;
    }

    stopSpeechOutput();
    const speechText =
      msg.causes && msg.causes.length > 0
        ? `${msg.text} Why you feel tired: ${msg.causes.join('. ')}.`
        : msg.text;

    const utterance = new SpeechSynthesisUtterance(speechText);
    utterance.rate = 1;
    utterance.onend = () => setSpeakingMessageId(null);
    utterance.onerror = () => setSpeakingMessageId(null);

    setSpeakingMessageId(msg.id);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <section
      id="ai-insights"
      aria-labelledby="ai-insights-heading"
      className="rounded-lg border border-slate-800 bg-[#0B0F19]"
    >
      {/* Top Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 px-5 py-4">
        <div className="min-w-0">
          <h2
            id="ai-insights-heading"
            className="font-display text-lg font-semibold tracking-tight text-slate-100"
          >
            AI Insights & Simple Q&A
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
            <span>
              Day {selectedDay.dayNumber} · {selectedDay.dayLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span>{selectedDay.profileTag}</span>
            {isWhatIfActive && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-300">Using What if? Preview</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="text-slate-300">
              Compares today with your {days.length}-day week
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleGenerateExplanation()}
          disabled={isExplaining}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-cyan-400 px-4 py-2 text-xs font-semibold text-slate-950 whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-cyan-300 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 touch-manipulation cursor-pointer md:min-h-[40px]"
        >
          {isExplaining ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>
            {isExplaining
              ? 'Thinking...'
              : explanationResult
                ? 'Refresh Summary'
                : 'Explain Today'}
          </span>
        </button>
      </div>

      {/* Two-Column Split: [Left: Simple Explanation + 3 Small Tips] | [Right: Friendly Voice-Enabled Chat] */}
      <div className="grid grid-cols-1 divide-y divide-slate-800 lg:grid-cols-2 lg:divide-x lg:divide-y-0">
        {/* Left Pane: Simple Summary + 3 Small Tips */}
        <div className="flex flex-col px-5 py-5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-display text-sm font-semibold tracking-wide text-slate-200">
              Simple Summary & Small Tips
            </h3>
            {isStale && (
              <span className="text-xs text-amber-300">
                Updated — tap Refresh Summary
              </span>
            )}
          </div>

          {isExplaining && (
            <div
              aria-busy="true"
              aria-live="polite"
              className="mt-4 flex flex-col gap-5"
            >
              <div className="flex items-center gap-2.5 text-xs text-cyan-300">
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                <span>Comparing today with earlier days this week...</span>
              </div>

              <div className="flex flex-col gap-2">
                <div className="h-3.5 w-full animate-pulse rounded bg-slate-800/90" />
                <div className="h-3.5 w-11/12 animate-pulse rounded bg-slate-800/80" />
                <div className="h-3.5 w-4/5 animate-pulse rounded bg-slate-800/70" />
              </div>

              <div className="border-t border-slate-800 pt-4">
                <div className="mb-3 h-3 w-36 animate-pulse rounded bg-slate-800/80" />
                <div className="flex flex-col gap-3.5">
                  {[0, 1, 2].map((idx) => (
                    <div key={idx} className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-4">
                        <div className="h-3.5 w-44 animate-pulse rounded bg-slate-800/90" />
                        <div className="h-3 w-16 animate-pulse rounded bg-slate-800/70" />
                      </div>
                      <div className="h-3 w-full animate-pulse rounded bg-slate-800/60" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {!isExplaining && !explanationResult && (
            <div className="mt-4 max-w-prose">
              <p className="text-sm leading-relaxed text-slate-400">
                Tap <strong className="font-medium text-slate-200">Explain Today</strong> for a short, friendly look at how today compares with earlier days this week, plus three small tips to try.
              </p>
            </div>
          )}

          {!isExplaining && explanationResult && (
            <div className="fade-in-subtle mt-4 flex flex-col gap-5">
              <p className="max-w-prose text-sm leading-relaxed text-slate-200">
                {explanationResult.explanation}
              </p>

              <div className="border-t border-slate-800 pt-4">
                <div className="mb-3 text-xs font-medium tracking-wide text-slate-400">
                  3 Small Tips for Today
                </div>
                <ol className="divide-y divide-slate-800/70">
                  {explanationResult.suggestions.map((item, idx) => (
                    <li key={`${item.title}-${idx}`} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-100">
                          <span className="mr-2 font-mono text-xs text-cyan-300">
                            0{idx + 1}.
                          </span>
                          {item.title}
                        </span>
                        <span className="font-mono text-xs text-slate-400">
                          {item.targetSystem}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-400">
                        {item.action}
                      </p>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </div>

        {/* Right Pane: Friendly Grounded Chat with Causes, Mic, and Speaker */}
        <div className="flex flex-col px-5 py-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold tracking-wide text-slate-200">
              Ask About Your Week
            </h3>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  stopSpeechOutput();
                  setMessages([]);
                }}
                className="inline-flex min-h-[44px] items-center gap-1 px-2 text-xs text-slate-400 transition-colors hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-sm touch-manipulation cursor-pointer md:min-h-0 md:px-0"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
          </div>

          {/* Starter question buttons */}
          <div className="mt-3 flex flex-wrap gap-2">
            {STARTER_QUESTIONS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={isSending || isListening}
                onClick={() => void submitQuestion(prompt)}
                className="min-h-[44px] rounded-md border border-slate-800 bg-[#07090E] px-3.5 py-2 text-xs text-slate-300 whitespace-nowrap transition-colors hover:border-cyan-400/50 hover:text-cyan-200 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer md:min-h-[34px] md:px-3 md:py-1.5"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Message Transcript */}
          <div
            ref={chatScrollRef}
            className="mt-4 flex min-h-[220px] max-h-[360px] flex-1 flex-col gap-3.5 overflow-y-auto rounded-md border border-slate-800 bg-[#07090E] p-4"
            aria-live="polite"
          >
            {messages.length === 0 && !isSending ? (
              <p className="my-auto text-center text-xs leading-relaxed text-slate-500">
                Ask a question like &ldquo;Why am I tired today?&rdquo; Answers compare today with your earlier days in plain, simple words.
              </p>
            ) : (
              messages.map((msg) => {
                const isSpeaking = speakingMessageId === msg.id;

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <span className="mb-1 font-mono text-[10px] text-slate-500">
                      {msg.role === 'user' ? 'You' : 'BodyVerse Twin'}
                    </span>

                    <div
                      className={`max-w-[94%] rounded-md px-3.5 py-2.5 text-xs leading-relaxed sm:text-sm ${
                        msg.role === 'user'
                          ? 'bg-cyan-500/15 text-slate-100 ring-1 ring-inset ring-cyan-400/35'
                          : 'bg-[#0F1522] text-slate-100 ring-1 ring-inset ring-slate-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <p className="flex-1">{msg.text}</p>
                        {msg.role === 'model' && isTtsSupported && (
                          <button
                            type="button"
                            onClick={() => handleToggleSpeakAnswer(msg)}
                            aria-label={isSpeaking ? 'Stop reading aloud' : 'Read answer aloud'}
                            aria-pressed={isSpeaking}
                            className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer md:h-8 md:w-8 ${
                              isSpeaking
                                ? 'border-cyan-400/70 bg-cyan-500/15 text-cyan-300'
                                : 'border-slate-800 bg-[#07090E] text-slate-400 hover:border-slate-700 hover:text-slate-100'
                            }`}
                          >
                            {isSpeaking ? (
                              <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                            ) : (
                              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Directly below assistant answer: "Why you feel tired" bulleted causes with icons */}
                    {msg.role === 'model' && msg.causes && msg.causes.length > 0 && (
                      <div className="mt-2 w-full max-w-[94%] rounded-md border border-slate-800/90 bg-[#0B0F19] px-3.5 py-2.5">
                        <div className="text-[11px] font-semibold tracking-wide text-slate-300">
                          Why you feel tired
                        </div>
                        <ul className="mt-2 flex flex-col gap-1.5">
                          {msg.causes.map((cause, idx) => (
                            <li
                              key={`${msg.id}-cause-${idx}`}
                              className="flex items-center gap-2 text-xs leading-snug text-slate-200"
                            >
                              <CauseIcon text={cause} />
                              <span>{cause}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {isSending && (
              <div
                aria-busy="true"
                className="fade-in-subtle flex flex-col items-start"
              >
                <span className="mb-1 font-mono text-[10px] text-slate-500">
                  BodyVerse Twin
                </span>
                <div className="flex w-4/5 max-w-[320px] flex-col gap-2 rounded-md bg-[#0F1522] px-3.5 py-3 ring-1 ring-inset ring-slate-800">
                  <div className="flex items-center gap-2 text-xs text-cyan-300">
                    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                    <span>Checking today against earlier days...</span>
                  </div>
                  <div className="h-2.5 w-full animate-pulse rounded bg-slate-800/80" />
                  <div className="h-2.5 w-3/4 animate-pulse rounded bg-slate-800/60" />
                </div>
              </div>
            )}
          </div>

          {/* Listening Indicator & Live Transcript */}
          {isListening && (
            <div
              role="status"
              aria-live="polite"
              className="mt-2.5 flex items-center justify-between gap-2 rounded-md border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
            >
              <span className="inline-flex items-center gap-2 font-medium">
                <span className="h-2 w-2 animate-pulse rounded-full bg-rose-400" />
                Listening…
              </span>
              <span className="truncate font-mono text-[11px] text-slate-200">
                {liveTranscript || 'Speak your question, then pause to send'}
              </span>
            </div>
          )}

          {micHint && !isListening && (
            <p className="mt-2 text-xs text-amber-300">{micHint}</p>
          )}

          {/* Chat Input Form with Mic + Send */}
          <form onSubmit={handleFormSubmit} className="mt-3 flex items-center gap-2">
            <label htmlFor="twin-chat-input" className="sr-only">
              Ask a question about today and earlier days
            </label>
            <input
              id="twin-chat-input"
              type="text"
              value={isListening ? liveTranscript : inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Why am I tired today?"
              disabled={isSending || isListening}
              className="min-h-[44px] flex-1 rounded-md border border-slate-800 bg-[#07090E] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none focus:ring-1 focus:ring-cyan-400/40 disabled:opacity-60 md:min-h-[40px]"
            />

            {isSpeechSupported && (
              <button
                type="button"
                onClick={handleToggleMic}
                disabled={isSending}
                aria-label={isListening ? 'Stop listening and send' : 'Ask with voice'}
                aria-pressed={isListening}
                className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 touch-manipulation cursor-pointer md:h-10 md:w-10 ${
                  isListening
                    ? 'border-rose-500/70 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30'
                    : 'border-slate-800 bg-[#07090E] text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200 disabled:opacity-50'
                }`}
              >
                {isListening ? (
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                ) : (
                  <Mic className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            )}

            <button
              type="submit"
              disabled={isSending || isListening || !inputText.trim()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-cyan-400 px-4 py-2 text-xs font-semibold text-slate-950 whitespace-nowrap shrink-0 transition-colors hover:bg-cyan-300 disabled:bg-slate-800 disabled:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 touch-manipulation cursor-pointer md:min-h-[40px]"
            >
              <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Send</span>
            </button>
          </form>

          <p className="mt-2 text-[11px] text-slate-500">
            Simple educational answers based only on your logged week. Not medical advice.
          </p>
        </div>
      </div>
    </section>
  );
}
