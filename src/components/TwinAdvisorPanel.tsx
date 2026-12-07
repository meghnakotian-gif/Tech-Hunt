import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Loader2, RefreshCw, Send, Trash2 } from 'lucide-react';
import {
  buildTwinContextPayload,
  requestTwinExplanation,
  sendTwinChatMessage,
  TwinChatMessage,
  TwinExplanationResult,
} from '../ai/geminiTwinClient';
import { DailyBiometricLog } from '../data/demoProfile';
import { DailyTwinEvaluation } from '../engine/systemScoringEngine';

interface TwinAdvisorPanelProps {
  selectedDay: DailyBiometricLog;
  evaluation: DailyTwinEvaluation;
  isWhatIfActive: boolean;
}

const STARTER_QUESTIONS = [
  'Why am I tired today?',
  'Which system needs attention first?',
  'How did my habits affect my scores?',
];

export function TwinAdvisorPanel({
  selectedDay,
  evaluation,
  isWhatIfActive,
}: TwinAdvisorPanelProps) {
  const [explanationResult, setExplanationResult] =
    useState<TwinExplanationResult | null>(null);
  const [analyzedSignature, setAnalyzedSignature] = useState<string | null>(null);
  const [isExplaining, setIsExplaining] = useState(false);
  const [explainError, setExplainError] = useState<string | null>(null);

  const [messages, setMessages] = useState<TwinChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const explainAbortRef = useRef<AbortController | null>(null);
  const chatAbortRef = useRef<AbortController | null>(null);

  const contextPayload = useMemo(
    () => buildTwinContextPayload(selectedDay, evaluation, isWhatIfActive),
    [selectedDay, evaluation, isWhatIfActive]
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

  // Reset chat thread and cancel in-flight requests when switching days so answers stay scoped to the selected day
  useEffect(() => {
    explainAbortRef.current?.abort();
    chatAbortRef.current?.abort();
    setMessages([]);
    setChatError(null);
    setExplainError(null);
    setIsSending(false);
    setIsExplaining(false);
  }, [selectedDay.id]);

  useEffect(() => {
    return () => {
      explainAbortRef.current?.abort();
      chatAbortRef.current?.abort();
    };
  }, []);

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
    setExplainError(null);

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
      setExplainError(
        err instanceof Error
          ? err.message
          : 'Unable to generate explanation right now. Please try again.'
      );
    } finally {
      if (!controller.signal.aborted) {
        setIsExplaining(false);
      }
    }
  };

  const submitQuestion = async (rawQuestion: string) => {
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
    setIsSending(true);
    setChatError(null);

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
          text: reply,
        };
        setMessages((prev) => [...prev, modelMsg]);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setChatError(
        err instanceof Error
          ? err.message
          : 'Unable to get an answer right now. Please try again.'
      );
    } finally {
      if (!controller.signal.aborted) {
        setIsSending(false);
      }
    }
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submitQuestion(inputText);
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
            Twin Analysis & Grounded Q&A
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
            <span className="font-mono tabular-nums text-slate-300">
              {evaluation.causalLinks.length} causal links in context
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
              ? 'Analyzing...'
              : explanationResult
                ? 'Refresh Summary'
                : 'Explain Today'}
          </span>
        </button>
      </div>

      {/* Two-Column Split: [Left: Plain-Language Explanation + 3 Suggestions] | [Right: Grounded Chat Box] */}
      <div className="grid grid-cols-1 divide-y divide-slate-800 lg:grid-cols-2 lg:divide-x lg:divide-y-0">
        {/* Left Pane: Explanation + 3 Actionable Suggestions */}
        <div className="flex flex-col px-5 py-5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-display text-sm font-semibold tracking-wide text-slate-200">
              Plain-Language Summary & Action Plan
            </h3>
            {isStale && (
              <span className="text-xs text-amber-300">
                Inputs changed — click Refresh Summary
              </span>
            )}
          </div>

          {explainError && (
            <div
              role="alert"
              className="mt-4 rounded-md border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs leading-relaxed text-rose-200"
            >
              {explainError}
            </div>
          )}

          {isExplaining && (
            <div
              aria-busy="true"
              aria-live="polite"
              className="mt-4 flex flex-col gap-5"
            >
              <div className="flex items-center gap-2.5 text-xs text-cyan-300">
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                <span>Interpreting today&apos;s scores and causal links with Gemini...</span>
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

          {!isExplaining && !explanationResult && !explainError && (
            <div className="mt-4 max-w-prose">
              <p className="text-sm leading-relaxed text-slate-400">
                Send today&apos;s six physiological scores and{' '}
                <span className="font-mono tabular-nums text-slate-200">
                  {evaluation.causalLinks.length}
                </span>{' '}
                causal links to generate a plain-language summary and three concrete lifestyle adjustments tailored strictly to this day&apos;s data.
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
                  3 Actionable Suggestions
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

        {/* Right Pane: Grounded Q&A Chat Box */}
        <div className="flex flex-col px-5 py-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold tracking-wide text-slate-200">
              Ask About Today&apos;s Data
            </h3>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setChatError(null);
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
                disabled={isSending}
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
            className="mt-4 flex min-h-[200px] max-h-[300px] flex-1 flex-col gap-3 overflow-y-auto rounded-md border border-slate-800 bg-[#07090E] p-4"
            aria-live="polite"
          >
            {messages.length === 0 && !isSending ? (
              <p className="my-auto text-center text-xs leading-relaxed text-slate-500">
                Ask a question such as &ldquo;Why am I tired today?&rdquo; Responses reference only the selected day&apos;s scores, habits, and causal links.
              </p>
            ) : (
              messages.map((msg) => (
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
                    className={`max-w-[90%] rounded-md px-3.5 py-2.5 text-xs leading-relaxed sm:text-sm ${
                      msg.role === 'user'
                        ? 'bg-cyan-500/15 text-slate-100 ring-1 ring-inset ring-cyan-400/35'
                        : 'bg-[#0F1522] text-slate-200 ring-1 ring-inset ring-slate-800'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              ))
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
                    <span>Reading today&apos;s scores and causal links...</span>
                  </div>
                  <div className="h-2.5 w-full animate-pulse rounded bg-slate-800/80" />
                  <div className="h-2.5 w-3/4 animate-pulse rounded bg-slate-800/60" />
                </div>
              </div>
            )}
          </div>

          {chatError && (
            <div
              role="alert"
              className="mt-3 rounded-md border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
            >
              {chatError}
            </div>
          )}

          {/* Chat Input Form */}
          <form onSubmit={handleFormSubmit} className="mt-3 flex items-center gap-2">
            <label htmlFor="twin-chat-input" className="sr-only">
              Ask a question about today&apos;s biometric data
            </label>
            <input
              id="twin-chat-input"
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Why am I tired today?"
              disabled={isSending}
              className="min-h-[44px] flex-1 rounded-md border border-slate-800 bg-[#07090E] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none focus:ring-1 focus:ring-cyan-400/40 disabled:opacity-60 md:min-h-[40px]"
            />
            <button
              type="submit"
              disabled={isSending || !inputText.trim()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-cyan-400 px-4 py-2 text-xs font-semibold text-slate-950 whitespace-nowrap shrink-0 transition-colors hover:bg-cyan-300 disabled:bg-slate-800 disabled:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 touch-manipulation cursor-pointer md:min-h-[40px]"
            >
              <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Send</span>
            </button>
          </form>

          <p className="mt-2 text-[11px] text-slate-500">
            Answers are grounded strictly in the selected day&apos;s engine scores and causal links. Educational use only.
          </p>
        </div>
      </div>
    </section>
  );
}
