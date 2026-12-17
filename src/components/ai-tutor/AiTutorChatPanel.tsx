"use client";

import * as React from "react";
import {
  BotMessageSquare,
  Calendar,
  Check,
  CheckCircle2,
  Layers,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  AlertCircle,
  X,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useAiTutor, type AiTutorMessageItem } from "./AiTutorContext";
import { SafeMarkdown } from "./SafeMarkdown";

export const AI_TUTOR_STARTER_PROMPTS = [
  "How does QuizNurse work?",
  "Create a 2-week Med-Surg study plan for me.",
  "Give me today's Question of the Day.",
  "How am I doing and what should I revise?",
  "Generate flashcards for heart failure.",
] as const;

export interface AiTutorPageContext {
  page: "forum" | "care-plans" | "insights" | "general";
  heading?: string;
  description?: string;
  contextSummary?: string;
  starterPrompts?: readonly string[];
}

interface AiTutorChatPanelProps {
  compact?: boolean;
  className?: string;
  pageContext?: AiTutorPageContext;
}

export function AiTutorChatPanel({ compact = false, className, pageContext }: AiTutorChatPanelProps) {
  const {
    messages,
    isLoading,
    error,
    providerConfigured,
    providerStatus,
    sendMessage,
    retryLastMessage,
    clearConversation,
    approvePendingAction,
    cancelPendingAction,
    submitQotdChallengeOption,
  } = useAiTutor();

  const [inputValue, setInputValue] = React.useState("");
  const [qotdSelections, setQotdSelections] = React.useState<Record<string, string>>({});
  const scrollEndRef = React.useRef<HTMLDivElement>(null);
  const messageRefs = React.useRef<Record<string, HTMLDivElement | null>>({});
  const prevLastMessageIdRef = React.useRef<string | null>(null);

  // Workstream G: Start newly rendered AI responses at their beginning (top),
  // never force-scrolling the learner to the bottom while reading or streaming.
  React.useEffect(() => {
    const lastMsg = messages[messages.length - 1];
    if (!lastMsg) {
      prevLastMessageIdRef.current = null;
      return;
    }
    if (lastMsg.id === prevLastMessageIdRef.current) {
      return;
    }
    prevLastMessageIdRef.current = lastMsg.id;

    requestAnimationFrame(() => {
      if (lastMsg.role === "assistant") {
        const el = messageRefs.current[lastMsg.id];
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
          return;
        }
      }
      scrollEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    });
  }, [messages]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed || isLoading) return;
    setInputValue("");
    await sendMessage(trimmed, pageContext?.contextSummary);
  };

  const activeStarterPrompts =
    pageContext?.starterPrompts && pageContext.starterPrompts.length > 0
      ? pageContext.starterPrompts
      : AI_TUTOR_STARTER_PROMPTS;

  return (
    <div
      className={cn(
        "flex flex-col overflow-hidden rounded-2xl border border-border bg-surface text-foreground min-w-0",
        compact ? "h-[min(76dvh,500px)] sm:h-[520px]" : "h-[calc(100dvh-11rem)] min-h-[420px] max-h-[680px]",
        className
      )}
      data-testid="ai-tutor-chat-panel"
    >
      {/* Header */}
      <div className={cn(
        "flex items-center justify-between border-b border-border bg-gradient-to-r from-[#F1F6F4] via-surface to-[#F5EDE2]/50 dark:from-[#193B42]/50 dark:via-surface dark:to-surface px-3.5 sm:px-4 py-2.5 sm:py-3 shrink-0",
        compact && "pr-20"
      )}>
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-teal/15 text-brand-teal">
            <BotMessageSquare className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-foreground truncate">
                QuizNurse AI
              </h2>
              {providerStatus === "loading" && (
                <span className="inline-flex items-center rounded-full border border-border bg-background px-2 py-0.5 text-[10px] font-medium text-foreground-muted shrink-0">
                  Checking...
                </span>
              )}
              {providerStatus !== "loading" && providerConfigured === false && (
                <span className="inline-flex items-center rounded-full border border-amber-500/35 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:border-amber-400/40 dark:bg-amber-950/40 dark:text-amber-200 shrink-0">
                  Config Required
                </span>
              )}
              {providerStatus === "error" && (
                <span className="inline-flex items-center rounded-full border border-red-500/35 bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-700 dark:border-red-400/40 dark:bg-red-950/40 dark:text-red-200 shrink-0">
                  Status Unavailable
                </span>
              )}
            </div>
            <p className="text-[11px] text-foreground-secondary truncate">
              {pageContext?.description || "Platform guidance, nursing concepts, and exam prep"}
            </p>
          </div>
        </div>

        {messages.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={clearConversation}
            aria-label="Clear AI Tutor conversation"
            title="Clear conversation"
            className="h-8 px-2 text-xs text-foreground-muted hover:text-foreground shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
            <span className="hidden sm:inline">Clear</span>
          </Button>
        )}
      </div>

      {/* Messages Area */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3 sm:p-4 space-y-3 bg-background/40">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center px-2 space-y-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-teal/10 text-brand-teal">
              <Sparkles className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-1 max-w-md">
              <h3 className="font-brand text-base font-bold text-foreground">
                {pageContext?.heading || "Ask QuizNurse AI anything"}
              </h3>
              <p className="text-xs text-foreground-secondary leading-relaxed">
                {pageContext?.description ||
                  "Get help navigating RN & LPN tracks, preparing for ATI, HESI, and Examplify, reviewing nursing concepts, or planning your study schedule."}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 max-w-lg">
              {activeStarterPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendMessage(prompt, pageContext?.contextSummary)}
                  disabled={isLoading}
                  className="rounded-full border border-brand-teal/30 bg-surface px-3 py-1.5 text-xs font-medium text-brand-tealDark hover:bg-brand-teal/10 hover:border-brand-teal/50 dark:text-teal-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg: AiTutorMessageItem) => (
            <div
              key={msg.id}
              ref={(el) => {
                messageRefs.current[msg.id] = el;
              }}
              data-testid={`ai-message-${msg.role}`}
              className={cn(
                "flex flex-col max-w-[92%] sm:max-w-[88%] space-y-1.5 min-w-0 scroll-mt-3",
                msg.role === "user" ? "ml-auto items-end" : "mr-auto items-start"
              )}
            >
              <div
                className={cn(
                  "rounded-2xl px-3 sm:px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm leading-relaxed break-words max-w-full overflow-hidden",
                  msg.role === "user"
                    ? "bg-brand-teal text-white rounded-br-sm whitespace-pre-wrap"
                    : "bg-surface border border-border text-foreground rounded-bl-sm shadow-2xs"
                )}
              >
                {msg.role === "assistant" ? (
                  <>
                    <SafeMarkdown content={msg.content} />
                    {msg.truncated && (
                      <p
                        data-testid="ai-response-truncated-notice"
                        className="mt-2 border-t border-border/60 pt-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300"
                      >
                        Response reached the maximum output length. Ask a follow-up if you&apos;d like me to continue.
                      </p>
                    )}
                  </>
                ) : (
                  msg.content
                )}
              </div>

              {/* Controlled Frontend Action Preview & Approval Card */}
              {msg.pendingAction && (
                <div
                  data-testid="ai-pending-action-card"
                  className="w-full rounded-xl border border-brand-teal/35 bg-surface p-3 space-y-2.5 text-xs shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 font-bold text-foreground">
                      {msg.pendingAction.type === "add_flashcards" ? (
                        <Layers className="w-4 h-4 text-brand-teal shrink-0" />
                      ) : (
                        <Calendar className="w-4 h-4 text-brand-teal shrink-0" />
                      )}
                      <span>{msg.pendingAction.title}</span>
                    </div>
                    <Badge
                      variant={
                        msg.pendingAction.status === "approved"
                          ? "success"
                          : msg.pendingAction.status === "cancelled"
                            ? "outline"
                            : msg.pendingAction.status === "failed"
                              ? "warning"
                              : "teal"
                      }
                      className="text-[10px] shrink-0"
                    >
                      {msg.pendingAction.status === "pending"
                        ? "Awaiting Approval"
                        : msg.pendingAction.status === "approved"
                          ? "Saved"
                          : msg.pendingAction.status === "cancelled"
                            ? "Cancelled"
                            : "Failed"}
                    </Badge>
                  </div>

                  <p className="text-[11px] text-foreground-secondary">{msg.pendingAction.summary}</p>

                  {msg.pendingAction.type === "save_study_plan" && (
                    <div className="rounded-lg border border-border bg-background p-2 space-y-1 max-h-40 overflow-y-auto text-[11px]">
                      {msg.pendingAction.plan.weeks.map((week) => (
                        <div key={week.weekNumber} className="space-y-0.5">
                          <div className="font-semibold text-brand-tealDark dark:text-teal-300">
                            {week.title}
                          </div>
                          {week.days.map((d) => (
                            <div key={d.id} className="text-foreground-secondary pl-2">
                              • <span className="font-medium text-foreground">{d.dayOfWeek}:</span>{" "}
                              {d.isRestDay
                                ? d.restReason || "Rest Day"
                                : `${d.studyFocus} (${d.activities.map((a) => a.title).join(", ")})`}
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}

                  {msg.pendingAction.type === "reschedule_study_plan" && (
                    <ul className="rounded-lg border border-border bg-background p-2 space-y-1 text-[11px] text-foreground-secondary">
                      {msg.pendingAction.moves.map((m) => (
                        <li key={m.activityId}>
                          • <span className="font-medium text-foreground">{m.activityTitle}</span> (from{" "}
                          {m.fromDate})
                        </li>
                      ))}
                    </ul>
                  )}

                  {msg.pendingAction.type === "add_flashcards" &&
                    msg.pendingAction.cards.length > 0 && (
                      <div className="rounded-lg border border-border bg-background p-2 space-y-1.5 max-h-44 overflow-y-auto text-[11px]">
                        {msg.pendingAction.cards.map((card, i) => (
                          <div key={i} className="border-b border-border/50 last:border-0 pb-1 last:pb-0">
                            <div className="font-semibold text-foreground">Q: {card.front}</div>
                            <div className="text-foreground-secondary">A: {card.back}</div>
                          </div>
                        ))}
                      </div>
                    )}

                  {msg.pendingAction.status === "pending" ? (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => approvePendingAction(msg.id)}
                        className="h-7 text-[11px] bg-brand-teal hover:bg-brand-tealDark text-white"
                      >
                        <Check className="w-3 h-3 mr-1" />
                        Approve &amp; Save
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => cancelPendingAction(msg.id)}
                        className="h-7 text-[11px]"
                      >
                        <X className="w-3 h-3 mr-1" />
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    msg.pendingAction.resultMessage && (
                      <p className="text-[11px] font-medium text-brand-tealDark dark:text-teal-300">
                        {msg.pendingAction.resultMessage}
                      </p>
                    )
                  )}
                </div>
              )}

              {/* Interactive Question of the Day Card */}
              {msg.qotdChallenge && (
                <div
                  data-testid="ai-qotd-card"
                  className="w-full rounded-xl border border-brand-teal/35 bg-surface p-3.5 space-y-3 text-xs shadow-2xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="teal" className="text-[10px]">
                      {msg.qotdChallenge.question.category}
                    </Badge>
                    <span className="text-[10px] text-foreground-muted">
                      {msg.qotdChallenge.question.examContext}
                    </span>
                  </div>
                  <p className="font-semibold text-foreground leading-relaxed">
                    {msg.qotdChallenge.question.stem}
                  </p>
                  <div className="space-y-1.5">
                    {msg.qotdChallenge.question.options.map((opt) => {
                      const sub = msg.qotdChallenge?.submission;
                      const isChosen = qotdSelections[msg.id] === opt.id;
                      const isCorrectOpt = sub && sub.correctOptionId === opt.id;
                      const isWrongChosen = sub && isChosen && !sub.isCorrect;

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={Boolean(sub)}
                          onClick={() =>
                            setQotdSelections((prev) => ({ ...prev, [msg.id]: opt.id }))
                          }
                          className={cn(
                            "w-full text-left rounded-lg border p-2 text-[11px] transition-colors flex items-start gap-2",
                            sub
                              ? isCorrectOpt
                                ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30"
                                : isWrongChosen
                                  ? "border-rose-500 bg-rose-50/70 dark:bg-rose-950/30"
                                  : "border-border bg-background opacity-75"
                              : isChosen
                                ? "border-brand-teal bg-brand-teal/10 font-medium"
                                : "border-border bg-background hover:border-brand-teal/45"
                          )}
                        >
                          <span className="font-bold shrink-0">{opt.letter}.</span>
                          <span className="flex-1">{opt.text}</span>
                          {sub && isCorrectOpt && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          )}
                          {sub && isWrongChosen && (
                            <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {!msg.qotdChallenge.submission ? (
                    <Button
                      type="button"
                      size="sm"
                      disabled={!qotdSelections[msg.id]}
                      onClick={() =>
                        submitQotdChallengeOption(msg.id, qotdSelections[msg.id])
                      }
                      className="h-7 text-[11px] bg-brand-teal hover:bg-brand-tealDark text-white"
                    >
                      Submit Answer
                    </Button>
                  ) : (
                    <div className="rounded-lg border border-border bg-background p-2.5 space-y-1.5 text-[11px]">
                      <div className="font-bold text-foreground">
                        {msg.qotdChallenge.submission.isCorrect ? "Correct!" : "Incorrect"} ·
                        Streak: {msg.qotdChallenge.submission.userStreak} · Accuracy:{" "}
                        {msg.qotdChallenge.submission.overallAccuracyPercentage}%
                      </div>
                      <p className="text-foreground-secondary leading-relaxed">
                        {msg.qotdChallenge.submission.explanation}
                      </p>
                      {msg.qotdChallenge.followUpRecommendation && (
                        <p className="text-brand-tealDark dark:text-teal-300 font-medium pt-1">
                          {msg.qotdChallenge.followUpRecommendation}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              <span className="text-[10px] text-foreground-muted px-1">
                {msg.role === "user" ? "You" : "QuizNurse AI"} ·{" "}
                {new Date(msg.createdAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
          ))
        )}

        {isLoading && (
          <div className="flex items-center gap-2 text-xs text-foreground-secondary mr-auto bg-surface border border-border rounded-2xl rounded-bl-sm px-3.5 py-2.5">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-teal" aria-hidden="true" />
            <span>Thinking...</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
          >
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="break-words">{error}</span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void retryLastMessage()}
              className="h-7 px-2 text-[11px] shrink-0"
            >
              <RotateCcw className="h-3 w-3 mr-1" aria-hidden="true" />
              Retry
            </Button>
          </div>
        )}

        <div ref={scrollEndRef} />
      </div>

      {/* Input Form */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-border bg-surface p-2.5 sm:p-3 pb-[max(0.625rem,env(safe-area-inset-bottom))] shrink-0"
      >
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder="Ask about QuizNurse, ATI, HESI, or a nursing topic..."
          aria-label="Message QuizNurse AI"
          disabled={isLoading}
          maxLength={4000}
          className="flex-1 min-w-0 h-11 sm:h-10 rounded-xl border border-border bg-background px-3 sm:px-3.5 text-sm text-foreground placeholder:text-foreground-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal disabled:opacity-60"
        />
        <Button
          type="submit"
          size="sm"
          disabled={!inputValue.trim() || isLoading}
          aria-label="Send message to QuizNurse AI"
          className="h-11 w-11 sm:h-10 sm:w-10 p-0 rounded-xl bg-brand-teal hover:bg-brand-tealDark text-white shrink-0"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
        </Button>
      </form>
    </div>
  );
}
