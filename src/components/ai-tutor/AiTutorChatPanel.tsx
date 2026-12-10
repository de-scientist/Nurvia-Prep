"use client";

import * as React from "react";
import {
  BotMessageSquare,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAiTutor } from "./AiTutorContext";
import { SafeMarkdown } from "./SafeMarkdown";

export const AI_TUTOR_STARTER_PROMPTS = [
  "How does QuizNurse work?",
  "Help me prepare for ATI.",
  "Explain a nursing concept.",
  "Create a study plan for me.",
  "Help me understand HESI exams.",
] as const;

interface AiTutorChatPanelProps {
  compact?: boolean;
  className?: string;
}

export function AiTutorChatPanel({ compact = false, className }: AiTutorChatPanelProps) {
  const {
    messages,
    isLoading,
    error,
    providerConfigured,
    providerStatus,
    sendMessage,
    retryLastMessage,
    clearConversation,
  } = useAiTutor();

  const [inputValue, setInputValue] = React.useState("");
  const scrollEndRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isLoading]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed || isLoading) return;
    setInputValue("");
    await sendMessage(trimmed);
  };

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
              Platform guidance, nursing concepts, and exam prep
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
                Ask QuizNurse AI anything
              </h3>
              <p className="text-xs text-foreground-secondary leading-relaxed">
                Get help navigating RN &amp; LPN tracks, preparing for ATI, HESI, and Examplify, reviewing nursing concepts, or planning your study schedule.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 max-w-lg">
              {AI_TUTOR_STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendMessage(prompt)}
                  disabled={isLoading}
                  className="rounded-full border border-brand-teal/30 bg-surface px-3 py-1.5 text-xs font-medium text-brand-tealDark hover:bg-brand-teal/10 hover:border-brand-teal/50 dark:text-teal-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                "flex flex-col max-w-[92%] sm:max-w-[88%] space-y-1 min-w-0",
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
                  <SafeMarkdown content={msg.content} />
                ) : (
                  msg.content
                )}
              </div>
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
