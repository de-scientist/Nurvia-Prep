"use client";

import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Lightbulb,
  Lock,
  Sparkles,
  XCircle,
} from "lucide-react";
import { nurviaApi } from "@/lib/api-client";
import { RichQuestionContent } from "@/components/exam/RichQuestionContent";
import {
  isOptionAuthoritativelyCorrect,
  wasCanonicalOptionSelected,
} from "@/lib/attempts/strata-answer-core.mjs";
import {
  isSataQuestion,
  validateQuestionResponseCompleteness,
} from "@/lib/attempts/sata-validation";
import { shouldSuppressDuplicateGeneralRationale } from "@/lib/attempts/rationale-deduplication";
import { extractCanonicalCorrectAnswers } from "@/lib/attempts/correct-answers-extractor";
import { feedback } from "@/lib/feedback/feedback-context";
import type {
  QuestionCorrectAnswerMetaDto,
  QuestionMatrixDto,
  QuestionMediaDto,
  TutorEvaluateResponseDto,
  TutorHintResponseDto,
} from "@/lib/api-types";

interface TutorModePanelProps {
  attemptId: string;
  questionId: string;
  question?: {
    questionType?: string | number | null;
    stem?: string;
    instructions?: string;
    metaStem?: string;
    options?: Array<{
      id: string;
      numericId?: number;
      optionIndex?: number | string;
      optionText: string;
      label?: string;
      description?: string;
      isCorrect?: boolean;
    }>;
    media?: QuestionMediaDto[];
    matrix?: QuestionMatrixDto;
    correctAnswerMeta?: QuestionCorrectAnswerMetaDto;
  };
  hasSelectedAnswer: boolean;
  serializedAnswer: string | null;
  evaluation: TutorEvaluateResponseDto | null;
  responseJson: string | null;
  initialHints?: TutorHintResponseDto[];
  onHintReceived?: (hint: TutorHintResponseDto, questionId?: string) => void;
  onEvaluated: (result: TutorEvaluateResponseDto) => void;
  onTrialExhausted?: () => void;
  onTrialStatusUpdate?: (remaining: number) => void;
  hideSupplemental?: boolean;
}

export function TutorModePanel({
  attemptId,
  questionId,
  question,
  hasSelectedAnswer,
  serializedAnswer,
  evaluation,
  responseJson,
  initialHints,
  onHintReceived,
  onEvaluated,
  onTrialExhausted,
  onTrialStatusUpdate,
  hideSupplemental = false,
}: TutorModePanelProps) {
  const [hints, setHints] = React.useState<TutorHintResponseDto[]>(initialHints ?? []);
  const [isRequestingHint, setIsRequestingHint] = React.useState<boolean>(false);
  const [hintError, setHintError] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [isEvaluating, setIsEvaluating] = React.useState<boolean>(false);
  const [lastEvaluatedAnswer, setLastEvaluatedAnswer] = React.useState<string | null>(
    evaluation && responseJson ? responseJson : null
  );

  // Track the current answer independently of an in-flight API request.
  const currentAnswerRef = React.useRef<string | null>(serializedAnswer);
  const evaluationRequestRef = React.useRef<string | null>(null);
  const autoHintAttemptedRef = React.useRef<Set<string>>(new Set());
  const onHintReceivedRef = React.useRef(onHintReceived);
  const mountedRef = React.useRef(true);

  currentAnswerRef.current = serializedAnswer;
  onHintReceivedRef.current = onHintReceived;

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Reset question-specific state when the active question changes.
  React.useEffect(() => {
    setHints(initialHints ?? []);
    setHintError(null);
    setIsRequestingHint(false);
    setError(null);
    setLastEvaluatedAnswer(responseJson || null);
    evaluationRequestRef.current = null;
  }, [attemptId, questionId]);

  React.useEffect(() => {
    setHints(initialHints ?? []);
    if (initialHints && initialHints.length > 0) {
      autoHintAttemptedRef.current.add(`${attemptId}:${questionId}`);
    }
  }, [attemptId, questionId, initialHints]);

  const completeness = React.useMemo(
    () => validateQuestionResponseCompleteness(question, serializedAnswer),
    [question, serializedAnswer]
  );

  const isReadyForTutorEvaluation = Boolean(
    hasSelectedAnswer && serializedAnswer && completeness.isComplete
  );

  // Automatic hint revelation in Tutor Mode when a complete answer is selected and no hint was requested yet.
  React.useEffect(() => {
    if (!isReadyForTutorEvaluation) return;
    if (hints.length > 0 || (initialHints && initialHints.length > 0)) {
      autoHintAttemptedRef.current.add(`${attemptId}:${questionId}`);
      return;
    }
    const hintKey = `${attemptId}:${questionId}`;
    if (autoHintAttemptedRef.current.has(hintKey) || isRequestingHint) return;

    // Mark before the request so re-renders never trigger a duplicate reveal.
    autoHintAttemptedRef.current.add(hintKey);

    void (async () => {
      try {
        const res = await nurviaApi.requestTutorHint(attemptId, {
          questionId,
          stage: "FirstHint",
        });
        // Only the unmount guard applies; re-renders must not cancel the single auto-reveal.
        if (!mountedRef.current) return;
        if (res.success && res.data && res.data.content?.trim()) {
          const receivedHint = res.data;
          setHints((prev) =>
            prev.some((h) => h.stage === receivedHint.stage)
              ? prev
              : [...prev, receivedHint]
          );
          onHintReceivedRef.current?.(receivedHint, questionId);
        }
        // Questions without an available hint fail silently; manual "Show Hint" remains available.
      } catch {
        // Gracefully ignore missing/unavailable hints during automatic revelation
      }
    })();
  }, [attemptId, questionId, isReadyForTutorEvaluation, hints.length, initialHints, isRequestingHint]);

  // Keep the evaluated-answer marker aligned with parent/session restoration.
  React.useEffect(() => {
    if (evaluation && responseJson) {
      setLastEvaluatedAnswer(responseJson);
    }
  }, [evaluation, responseJson]);

  const isCurrentAnswerEvaluated = Boolean(
    evaluation && lastEvaluatedAnswer && serializedAnswer === lastEvaluatedAnswer
  );

  const handleLockedGuidanceClick = () => {
    feedback.warn("Select your answer before viewing the learning guidance.");
  };

  const handleShowHint = async () => {
    if (isRequestingHint) return;
    const nextStage = hints.length === 0 ? "FirstHint" : "GuidedReasoning";
    setIsRequestingHint(true);
    setHintError(null);
    try {
      const res = await nurviaApi.requestTutorHint(attemptId, {
        questionId,
        stage: nextStage,
      });
      if (res.success && res.data) {
        const receivedHint = res.data;
        setHints((prev) =>
          prev.some((h) => h.stage === receivedHint.stage)
            ? prev
            : [...prev, receivedHint]
        );
        onHintReceived?.(receivedHint, questionId);
      } else {
        const resRecord = res as unknown as Record<string, unknown>;
        const isTrialExhausted =
          resRecord?.errorCode === "TRIAL_EXHAUSTED" ||
          resRecord?.freeTrialExhausted === true ||
          (res.statusCode === 403 && (res.message || "").toLowerCase().includes("trial"));
        if (isTrialExhausted) {
          onTrialStatusUpdate?.(0);
          onTrialExhausted?.();
        }
        setHintError(res.message || "Unable to load hint for this question.");
      }
    } catch {
      setHintError("Unable to load hint for this question. Please try again.");
    } finally {
      setIsRequestingHint(false);
    }
  };

  // Tutor evaluation is triggered only once all required response fields are complete.
  // The request key prevents duplicate calls for the same answer.
  React.useEffect(() => {
    if (!hasSelectedAnswer || !serializedAnswer) {
      setError(null);
      return;
    }
    if (isEvaluating) return;

    if (!completeness.isComplete) {
      if (question && isSataQuestion(question.questionType)) {
        setError(
          completeness.message ||
            (completeness.requiredCount
              ? `Please select exactly ${completeness.requiredCount} answers.`
              : "Please select the required number of answers.")
        );
      } else {
        setError(null);
      }
      return;
    }

    if (evaluation && lastEvaluatedAnswer === serializedAnswer) return;

    const requestKey = `${attemptId}:${questionId}:${serializedAnswer}`;
    if (evaluationRequestRef.current === requestKey) return;

    evaluationRequestRef.current = requestKey;
    setIsEvaluating(true);
    setError(null);

    const answerBeingEvaluated = serializedAnswer;

    void (async () => {
      let evaluationSucceeded = false;

      try {
        const res = await nurviaApi.evaluateTutorAnswer(attemptId, {
          questionId,
          responseJson: answerBeingEvaluated,
        });

        // Ignore stale results if the learner has already changed the answer.
        if (currentAnswerRef.current !== answerBeingEvaluated) return;

        if (res.success && res.data) {
          evaluationSucceeded = true;
          onEvaluated(res.data);
          setLastEvaluatedAnswer(answerBeingEvaluated);
          const trialData = (res.data as unknown as Record<string, unknown>)?.trialStatus as
            | { remaining?: number }
            | undefined;
          if (typeof trialData?.remaining === "number") {
            onTrialStatusUpdate?.(trialData.remaining);
          }
        } else {
          const resRecord = res as unknown as Record<string, unknown>;
          const isTrialExhausted =
            resRecord?.errorCode === "TRIAL_EXHAUSTED" ||
            resRecord?.freeTrialExhausted === true ||
            (res.statusCode === 403 && (res.message || "").toLowerCase().includes("trial"));
          if (isTrialExhausted) {
            onTrialStatusUpdate?.(0);
            onTrialExhausted?.();
          }
          setError(res.message || "Unable to evaluate your answer.");
        }
      } catch {
        if (currentAnswerRef.current === answerBeingEvaluated) {
          setError("Unable to evaluate your answer. Please try again.");
        }
      } finally {
        // Failed requests must be retryable for the same selected answer.
        if (!evaluationSucceeded && evaluationRequestRef.current === requestKey) {
          evaluationRequestRef.current = null;
        }
        setIsEvaluating(false);
      }
    })();
  }, [
    attemptId,
    questionId,
    question,
    hasSelectedAnswer,
    serializedAnswer,
    completeness,
    evaluation,
    lastEvaluatedAnswer,
    isEvaluating,
    onEvaluated,
  ]);

  const panelHeadingId = `tutor-panel-heading-${questionId}`;

  return (
    <section
      aria-labelledby={panelHeadingId}
      className="space-y-4 rounded-xl border border-clinical-teal/30 dark:border-brand-teal/30 bg-clinical-mist/70 dark:bg-brand-teal/5 p-3.5 sm:p-5 min-w-0"
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-clinical-sage/80 dark:border-brand-teal/20 pb-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <Sparkles className="h-4 w-4 text-clinical-teal dark:text-brand-teal shrink-0" aria-hidden="true" />
          <h3
            id={panelHeadingId}
            className="text-sm font-bold tracking-tight text-clinical-teal dark:text-brand-teal"
          >
            Guided Tutor Mode
          </h3>
          {isEvaluating && (
            <span role="status" className="text-xs font-medium text-clinical-slate/80 dark:text-slate-300">
              Evaluating your answer…
            </span>
          )}
          {isCurrentAnswerEvaluated && (
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-clinical-teal/15 dark:bg-brand-teal/20 text-clinical-teal dark:text-brand-teal">
              Evaluated
            </span>
          )}
        </div>
      </header>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-rose-300/80 dark:border-rose-700/60 bg-rose-50/80 dark:bg-rose-950/35 px-3 py-2 text-xs sm:text-sm font-medium text-rose-700 dark:text-rose-300"
        >
          {error}
        </p>
      )}

      {/* 3 Learning Guidance Sections in Exact Required Order:
          1. Hint
          2. Correct Answers
          3. Rationale */}
      <div className="space-y-3.5">
        {/* SECTION 1: HINT */}
        <div className="rounded-xl border border-clinical-sage/80 dark:border-border bg-white/95 dark:bg-surface p-3.5 sm:p-4 space-y-2.5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="flex items-center gap-2 text-xs sm:text-sm font-bold text-clinical-slate dark:text-foreground">
              <Lightbulb className="h-4 w-4 text-clinical-amber dark:text-amber-400 shrink-0" aria-hidden="true" />
              <span>1. Hint</span>
            </h4>
            {hints.length < 2 && (
              <button
                type="button"
                onClick={() => void handleShowHint()}
                disabled={isRequestingHint}
                className="inline-flex items-center gap-1.5 rounded-lg border border-clinical-amber/50 bg-clinical-sand/80 px-3 py-1.5 text-xs font-semibold text-clinical-slate transition-colors hover:bg-clinical-amber/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinical-teal disabled:opacity-50 dark:border-amber-700/60 dark:bg-amber-950/35 dark:text-amber-200 dark:hover:bg-amber-900/50"
              >
                <Lightbulb className="h-3.5 w-3.5 text-clinical-amber dark:text-amber-400 shrink-0" aria-hidden="true" />
                <span>{isRequestingHint ? "Loading Hint..." : hints.length === 0 ? "Show Hint" : "Show Next Hint"}</span>
              </button>
            )}
          </div>

          {hintError && (
            <p role="alert" className="rounded-lg border border-rose-300/80 bg-rose-50/80 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-700/60 dark:bg-rose-950/35 dark:text-rose-300">
              {hintError}
            </p>
          )}

          {hints.length > 0 ? (
            /* Revealed State: Render actual backend-supplied hint content */
            <div className="space-y-2.5 max-w-[72ch] animate-in fade-in duration-300">
              {hints.map((hint) => (
                <div
                  key={hint.stage}
                  className="rounded-lg border border-clinical-amber/35 dark:border-amber-700/50 bg-clinical-sand/75 dark:bg-amber-950/25 p-3 sm:p-3.5 text-sm text-clinical-slate dark:text-slate-200 space-y-1"
                >
                  <p className="text-xs sm:text-sm font-bold text-clinical-slate dark:text-amber-200">{hint.title}</p>
                  <RichQuestionContent content={hint.content} className="leading-relaxed text-slate-700 dark:text-slate-200" />
                </div>
              ))}
            </div>
          ) : (
            <div
              role="button"
              tabIndex={0}
              aria-label="Hint locked. Select an answer to unlock."
              onClick={() => void handleShowHint()}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  void handleShowHint();
                }
              }}
              className="relative min-h-[48px] cursor-pointer select-none rounded-lg border border-dashed border-clinical-sage dark:border-border/80 bg-clinical-mist/40 dark:bg-surface-muted/30 p-3 transition-colors hover:bg-clinical-mist/70 dark:hover:bg-surface-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinical-teal dark:focus-visible:ring-brand-teal"
            >
              <div className="filter blur-[5px] select-none pointer-events-none opacity-50 space-y-1">
                <p className="font-semibold text-foreground">Clinical Guidance &amp; Diagnostic Hint</p>
                <p className="text-xs text-foreground-secondary leading-relaxed">
                  Click Show Hint to reveal a clinical clue for this question without exposing the answer.
                </p>
              </div>
              <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-background/50 backdrop-blur-[2px]">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-clinical-sage dark:border-border bg-white dark:bg-surface px-3 py-1.5 text-xs font-semibold text-clinical-slate dark:text-foreground shadow-xs">
                  <Lock className="h-3.5 w-3.5 text-clinical-teal dark:text-brand-teal shrink-0" aria-hidden="true" />
                  <span>Click Show Hint to Reveal</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* SECTION 2: CORRECT ANSWERS */}
        <div
          id={`correct-answers-${questionId}`}
          className="rounded-xl border border-clinical-sage/80 dark:border-border bg-white/95 dark:bg-surface p-3.5 sm:p-4 space-y-2.5 shadow-2xs"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <h4 className="flex items-center gap-2 text-xs sm:text-sm font-bold text-clinical-slate dark:text-foreground">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
              <span>2. Correct Answers</span>
            </h4>
            {isCurrentAnswerEvaluated && evaluation && (
              <div className="flex items-center gap-1.5 text-xs font-bold shrink-0">
                {evaluation.isCorrect ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700 px-2.5 py-0.5 text-emerald-800 dark:text-emerald-200">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> Correct ({evaluation.pointsAwarded}/{evaluation.maxPoints} pt)
                  </span>
                ) : evaluation.pointsAwarded > 0 && evaluation.pointsAwarded < evaluation.maxPoints ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 px-2.5 py-0.5 text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> Partially Correct ({evaluation.pointsAwarded}/{evaluation.maxPoints} pt)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700 px-2.5 py-0.5 text-rose-800 dark:text-rose-200">
                    <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> Incorrect ({evaluation.pointsAwarded}/{evaluation.maxPoints} pt)
                  </span>
                )}
              </div>
            )}
          </div>

          {!isCurrentAnswerEvaluated ? (
            /* Protected State: Content selectively blurred; section heading remains readable and unblurred */
            <div
              role="button"
              tabIndex={0}
              aria-label="Correct answers locked. Select an answer to unlock."
              onClick={handleLockedGuidanceClick}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleLockedGuidanceClick();
                }
              }}
              className="relative min-h-[48px] cursor-pointer select-none rounded-lg border border-dashed border-clinical-sage dark:border-border/80 bg-clinical-mist/40 dark:bg-surface-muted/30 p-3 transition-colors hover:bg-clinical-mist/70 dark:hover:bg-surface-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinical-teal dark:focus-visible:ring-brand-teal"
            >
              <div className="filter blur-[5px] select-none pointer-events-none opacity-50 space-y-1">
                <p className="text-xs text-foreground-secondary leading-relaxed">
                  Official answer key verification, correct option badges, and distractor comparison.
                </p>
                <div className="rounded-md border border-emerald-500/20 bg-emerald-500/5 p-2 text-xs">
                  <span className="font-semibold text-emerald-800 dark:text-emerald-300">Protected Answer Option</span>
                </div>
              </div>
              <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-background/50 backdrop-blur-[2px]">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-clinical-sage dark:border-border bg-white dark:bg-surface px-3 py-1.5 text-xs font-semibold text-clinical-slate dark:text-foreground shadow-xs">
                  <Lock className="h-3.5 w-3.5 text-clinical-teal dark:text-brand-teal shrink-0" aria-hidden="true" />
                  <span>Correct Answers Locked</span>
                </div>
              </div>
            </div>
          ) : (
            /* Revealed State: Display ALL canonical correct answers for every supported question type */
            <div className="space-y-2 animate-in fade-in duration-300">
              {(() => {
                const correctItems = extractCanonicalCorrectAnswers(question, evaluation);

                if (correctItems.length === 0) {
                  return (
                    <div className="rounded-lg border border-border/60 bg-surface-muted/50 p-3 text-xs sm:text-sm text-foreground-secondary">
                      No correct answers specified for this item.
                    </div>
                  );
                }

                return correctItems.map((item) => {
                  const wasPicked = item.optionId
                    ? wasCanonicalOptionSelected(
                        item.optionId,
                        lastEvaluatedAnswer ?? serializedAnswer ?? undefined
                      )
                    : false;

                  return (
                    <div
                      key={item.key}
                      className="rounded-lg border border-emerald-400/60 dark:border-emerald-700/70 bg-emerald-50/75 dark:bg-emerald-950/30 p-3 text-sm text-clinical-slate dark:text-emerald-50"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 min-w-0">
                        <span className="font-semibold inline-flex items-start gap-2 min-w-0 flex-1 leading-relaxed">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                          <span className="min-w-0 break-words">
                            {item.label && (
                              <span className="mr-1.5 inline-block rounded bg-emerald-100/90 dark:bg-emerald-900/60 px-1.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-200">
                                {item.label}:
                              </span>
                            )}
                            <RichQuestionContent content={item.text} as="span" className="min-w-0 break-words" />
                          </span>
                        </span>

                        {wasPicked ? (
                          <span className="inline-flex items-center self-start gap-1 rounded-full bg-emerald-100 dark:bg-emerald-900/70 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-200 shrink-0">
                            <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" /> Your Answer · Correct
                          </span>
                        ) : (
                          <span className="inline-flex items-center self-start gap-1 rounded-full bg-emerald-100 dark:bg-emerald-900/70 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-200 shrink-0">
                            <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" /> Correct Answer
                          </span>
                        )}
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          )}
        </div>

        {/* SECTION 3: RATIONALE */}
        <div className="rounded-xl border border-clinical-sage/80 dark:border-border bg-white/95 dark:bg-surface p-3.5 sm:p-4 space-y-3.5 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
            <h4 className="flex items-center gap-2 text-xs sm:text-sm font-bold text-clinical-slate dark:text-foreground">
              <Sparkles className="h-4 w-4 text-clinical-teal dark:text-brand-teal shrink-0" aria-hidden="true" />
              <span>3. Rationale</span>
            </h4>
            {isCurrentAnswerEvaluated && evaluation?.nursingPrinciple && (
              <span className="inline-flex items-center self-start sm:self-auto rounded-md bg-clinical-mist dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-clinical-slate dark:text-slate-300">
                {evaluation.nursingPrinciple}
              </span>
            )}
          </div>

          {!isCurrentAnswerEvaluated ? (
            /* Protected State: Content selectively blurred; section heading remains readable and unblurred */
            <div
              role="button"
              tabIndex={0}
              aria-label="Rationale locked. Select an answer to unlock."
              onClick={handleLockedGuidanceClick}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleLockedGuidanceClick();
                }
              }}
              className="relative min-h-[48px] cursor-pointer select-none rounded-lg border border-dashed border-clinical-sage dark:border-border/80 bg-clinical-mist/40 dark:bg-surface-muted/30 p-3 transition-colors hover:bg-clinical-mist/70 dark:hover:bg-surface-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinical-teal dark:focus-visible:ring-brand-teal"
            >
              <div className="filter blur-[5px] select-none pointer-events-none opacity-50 space-y-2">
                <p className="font-semibold text-foreground text-xs">Official Examination Bank Rationale</p>
                <p className="text-xs text-foreground-secondary leading-relaxed">
                  Authoritative clinical rationale, pathophysiological principles, and evidence-based practice explanations.
                </p>
                <div className="rounded-md border border-border/60 p-2 text-[11px] text-foreground-muted">
                  Option-by-option distractor analysis and clinical takeaway.
                </div>
              </div>
              <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-background/50 backdrop-blur-[2px]">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-clinical-sage dark:border-border bg-white dark:bg-surface px-3 py-1.5 text-xs font-semibold text-clinical-slate dark:text-foreground shadow-xs">
                  <Lock className="h-3.5 w-3.5 text-clinical-teal dark:text-brand-teal shrink-0" aria-hidden="true" />
                  <span>Rationale Locked</span>
                </div>
              </div>
            </div>
          ) : (
            /* Revealed State: Display coherent rationale without duplicating option breakdown */
            evaluation && (() => {
              const suppressGeneralRationale = shouldSuppressDuplicateGeneralRationale(
                evaluation.generalRationale,
                evaluation.optionRationales
              );
              return (
              <div className="space-y-4 animate-in fade-in duration-300">
                {/* Official Bank Rationale — shown only when it adds distinct clinical context not already duplicated in the option breakdown */}
                {!suppressGeneralRationale && (
                  <div className="space-y-1.5 max-w-[72ch]">
                    <h5 className="text-[11px] font-bold uppercase tracking-wider text-clinical-teal dark:text-brand-teal">
                      Official Examination Bank Rationale
                    </h5>
                    <RichQuestionContent
                      content={evaluation.generalRationale}
                      className="text-sm leading-relaxed text-clinical-slate dark:text-slate-200"
                    />
                  </div>
                )}

                {/* Option Breakdown */}
                {evaluation.optionRationales.length > 0 && (
                  <div className={suppressGeneralRationale ? "space-y-2" : "space-y-2 border-t border-clinical-sage/70 dark:border-border pt-3"}>
                    <h5 className="text-[11px] font-bold uppercase tracking-wider text-clinical-slate dark:text-slate-200">
                      Detailed Option Breakdown
                    </h5>
                    <ul className="space-y-2" aria-label="Detailed option rationales">
                      {evaluation.optionRationales.map((opt, idx) => {
                        const isOptCorrect = isOptionAuthoritativelyCorrect(
                          { id: opt.optionId, isCorrect: opt.isCorrect },
                          question?.correctAnswerMeta
                        );
                        const wasPicked = wasCanonicalOptionSelected(
                          opt.optionId,
                          lastEvaluatedAnswer ?? serializedAnswer ?? undefined
                        );
                        const letter = idx < 26 ? String.fromCharCode(65 + idx) : String(idx + 1);
                        return (
                          <li
                            key={opt.optionId}
                            className={`rounded-lg border p-3 text-sm transition-colors ${
                              isOptCorrect
                                ? "border-emerald-300/90 dark:border-emerald-700/70 bg-emerald-50/60 dark:bg-emerald-950/25 text-clinical-slate dark:text-slate-100"
                                : wasPicked
                                  ? "border-rose-300/90 dark:border-rose-700/70 bg-rose-50/60 dark:bg-rose-950/25 text-clinical-slate dark:text-slate-100"
                                  : "border-clinical-sage/80 dark:border-border/70 bg-clinical-mist/40 dark:bg-background/60 text-foreground-secondary"
                            }`}
                          >
                            <div className="flex items-start gap-2.5 max-w-[70ch]">
                              <span
                                aria-hidden="true"
                                className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold ${
                                  isOptCorrect
                                    ? "border-emerald-400 bg-emerald-100 text-emerald-900 dark:border-emerald-600 dark:bg-emerald-900/60 dark:text-emerald-100"
                                    : wasPicked
                                      ? "border-rose-400 bg-rose-100 text-rose-900 dark:border-rose-600 dark:bg-rose-900/60 dark:text-rose-100"
                                      : "border-slate-300 bg-white text-clinical-slate dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                                }`}
                              >
                                {letter}
                              </span>
                              <div className="flex-1 min-w-0 space-y-1.5">
                                <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-1.5 font-semibold text-clinical-slate dark:text-slate-100">
                                  <span className="inline-flex items-start gap-1.5 min-w-0">
                                    {isOptCorrect ? (
                                      <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                                    ) : (
                                      <XCircle
                                        className={`h-3.5 w-3.5 mt-0.5 shrink-0 ${
                                          wasPicked
                                            ? "text-rose-600 dark:text-rose-400"
                                            : "text-slate-400 dark:text-slate-500"
                                        }`}
                                        aria-hidden="true"
                                      />
                                    )}
                                    <RichQuestionContent content={opt.optionText} as="span" className="min-w-0 break-words" />
                                  </span>
                                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                    <span
                                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                        isOptCorrect
                                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200"
                                          : wasPicked
                                            ? "bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-200"
                                            : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                      }`}
                                    >
                                      {isOptCorrect ? "Correct Key" : "Distractor"}
                                    </span>
                                    {wasPicked && (
                                      <span className="inline-flex items-center rounded-full bg-clinical-teal/15 dark:bg-brand-teal/20 text-clinical-teal dark:text-brand-teal px-2 py-0.5 text-[10px] font-semibold">
                                        Your Choice
                                      </span>
                                    )}
                                  </div>
                                </div>
                                {opt.specificRationale && (
                                  <div className="text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                                    <RichQuestionContent content={opt.specificRationale} />
                                  </div>
                                )}
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}

                {/* Supplementary Takeaway */}
                {!hideSupplemental && evaluation.takeaway && (
                  <div className="rounded-lg border border-clinical-teal/30 dark:border-brand-teal/35 bg-clinical-mist dark:bg-brand-teal/10 p-3.5 text-clinical-slate dark:text-foreground space-y-1.5 max-w-[72ch]">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-clinical-teal dark:text-brand-teal">
                      Supplementary Study Takeaway{evaluation.clinicalConcept ? ` · ${evaluation.clinicalConcept}` : ""}
                    </h5>
                    <RichQuestionContent
                      content={evaluation.takeaway}
                      className="text-sm leading-relaxed text-slate-700 dark:text-slate-200"
                    />
                  </div>
                )}
              </div>
              );
            })()
          )}
        </div>
      </div>
    </section>
  );
}
