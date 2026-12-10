"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BotMessageSquare, Maximize2, X } from "lucide-react";
import { useAiTutor } from "./AiTutorContext";
import { AiTutorChatPanel } from "./AiTutorChatPanel";

export function FloatingAiTutorButton() {
  const pathname = usePathname();
  const { isFloatingOpen, setFloatingOpen } = useAiTutor();

  // Never show floating AI Tutor during an active exam session or on the dedicated AI Tutor page
  if (
    !pathname ||
    pathname.startsWith("/exam-session") ||
    pathname === "/learner/ai-tutor"
  ) {
    return null;
  }

  return (
    <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-3 sm:right-6 lg:bottom-6 z-40 flex flex-col items-end gap-2.5 max-w-[calc(100vw-1.5rem)]">
      {isFloatingOpen && (
        <div
          role="dialog"
          aria-label="QuizNurse AI"
          className="w-[min(calc(100vw-1.5rem),400px)] max-h-[min(78dvh,560px)] shadow-2xl rounded-2xl overflow-hidden relative"
        >
          <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1">
            <Link
              href="/learner/ai-tutor"
              onClick={() => setFloatingOpen(false)}
              aria-label="Open full-page QuizNurse AI"
              title="Open full page"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-foreground-secondary hover:bg-surface-muted hover:text-foreground transition-colors"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => setFloatingOpen(false)}
              aria-label="Close QuizNurse AI"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-foreground-secondary hover:bg-surface-muted hover:text-foreground transition-colors"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <AiTutorChatPanel compact className="pr-0" />
        </div>
      )}

      <button
        type="button"
        onClick={() => setFloatingOpen((prev) => !prev)}
        aria-expanded={isFloatingOpen}
        aria-label={isFloatingOpen ? "Close QuizNurse AI" : "Open QuizNurse AI"}
        data-testid="floating-ai-tutor-button"
        className="inline-flex items-center gap-2 rounded-full bg-brand-teal px-3.5 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm font-bold text-white shadow-lg hover:bg-brand-tealDark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal focus-visible:ring-offset-2 transition-all min-h-[44px]"
      >
        <BotMessageSquare className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span>QuizNurse AI</span>
      </button>
    </div>
  );
}
