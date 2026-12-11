"use client";

import * as React from "react";
import {
  AlertTriangle,
  BookOpenCheck,
  CheckCircle2,
  GraduationCap,
  Info,
  MinusCircle,
  Sparkles,
  XCircle,
} from "lucide-react";
import type { RendererQuestion } from "./types";
import { RichQuestionContent } from "@/components/exam/RichQuestionContent";
import { normalizeMediaUrl } from "@/lib/content/html-normalizer";
import {
  isOptionAuthoritativelyCorrect,
  isResponseAnswered,
  scoreCanonicalQuestion,
  wasCanonicalOptionSelected,
} from "@/lib/attempts/strata-answer-adapter";
import { parseReferenceNote } from "@/lib/content/reference-note-formatter.mjs";

interface ReviewRationaleBoxProps {
  question: RendererQuestion;
  value?: string | null;
  includeOptionRationales?: boolean;
  onAskTutor?: (questionId: string) => void;
  canAskTutor?: boolean;
}

/**
 * Renders the authoritative inline Review outcome, Official Examination Bank Rationale,
 * distractor analysis, matrix cell explanations, and a clearly separated Tutor CTA.
 */
export function ReviewRationaleBox({
  question,
  value,
  includeOptionRationales = false,
  onAskTutor,
  canAskTutor = false,
}: ReviewRationaleBoxProps) {
  const effectiveValue = value ?? question.learnerResponse ?? null;
  const hasAttempted =
    isResponseAnswered(effectiveValue) ||
    question.options.some((o) => o.wasSelected);

  const scored = React.useMemo(() => {
    const computed = scoreCanonicalQuestion(
      {
        id: question.id,
        numericId: question.numericId,
        questionType: question.questionType,
        options: question.options,
        media: question.media,
        matrix: question.matrix,
        correctAnswerMeta: question.correctAnswerMeta,
        contentJsonData: question.contentJsonData,
      },
      effectiveValue
    );

    const isCorrect =
      typeof question.isCorrect === "boolean" ? question.isCorrect : computed.isCorrect;
    const isPartiallyCorrect =
      typeof question.isPartiallyCorrect === "boolean"
        ? question.isPartiallyCorrect
        : computed.isPartiallyCorrect;
    const pointsAwarded =
      typeof question.pointsAwarded === "number" ? question.pointsAwarded : computed.pointsAwarded;
    const maxPoints =
      typeof question.maxPoints === "number" ? question.maxPoints : computed.maxPoints;

    return {
      isCorrect,
      isPartiallyCorrect,
      pointsAwarded,
      maxPoints,
    };
  }, [question, effectiveValue]);

  const rationaleText = (question.generalRationale || "").trim();
  const modelAnswer = (question.correctAnswerMeta?.modelAnswerHtml || "").trim();
  const explanationImages = question.correctAnswerMeta?.explanationImages || [];

  const hasCanonicalAnswerKey = React.useMemo(() => {
    const meta = question.correctAnswerMeta;
    return Boolean(
      question.options.some((o) => o.isCorrect === true) ||
        question.matrix?.cells?.some((c) => c.isCorrect === true) ||
        (meta?.correctOptionIds && meta.correctOptionIds.length > 0) ||
        (meta?.correctMediaIds && meta.correctMediaIds.length > 0) ||
        (meta?.correctCellIds && meta.correctCellIds.length > 0) ||
        (meta?.correctOrderIds && meta.correctOrderIds.length > 0) ||
        (meta?.correctMatches && Object.keys(meta.correctMatches).length > 0) ||
        (meta?.correctBlanks && Object.keys(meta.correctBlanks).length > 0) ||
        Boolean(meta?.expectedNumeric && meta.expectedNumeric.trim()) ||
        Boolean(modelAnswer)
    );
  }, [question.options, question.matrix, question.correctAnswerMeta, modelAnswer]);

  const hasAnyOptionRationale = question.options.some(
    (o) => Boolean(o.specificRationale && o.specificRationale.trim())
  );
  const optionBreakdownItems =
    includeOptionRationales || hasAnyOptionRationale
      ? question.options.filter(
          (o) =>
            Boolean(o.specificRationale && o.specificRationale.trim()) ||
            isOptionAuthoritativelyCorrect(o, question.correctAnswerMeta) ||
            Boolean(o.wasSelected) ||
            wasCanonicalOptionSelected(o.id, effectiveValue)
        )
      : [];

  const parsedReferenceNote = React.useMemo(
    () => parseReferenceNote(question.resources),
    [question.resources]
  );

  const matrixExplanations = React.useMemo(() => {
    if (!question.matrix) return [];
    const rows: Array<{ rowLabel: string; correctCols: string[]; notes: string[] }> = [];
    for (let r = 0; r < question.matrix.rowCount; r += 1) {
      const cells = question.matrix.cells.filter((c) => c.rowIndex === r);
      const correctCols = cells
        .filter((c) => c.isCorrect)
        .map((c) => question.matrix?.columnHeaders[c.columnIndex] ?? `Col ${c.columnIndex + 1}`);
      const notes = cells
        .map((c) => (c.explanation || "").trim())
        .filter(Boolean);
      if (notes.length > 0) {
        rows.push({
          rowLabel: question.matrix.rowHeaders[r] ?? `Row ${r + 1}`,
          correctCols,
          notes,
        });
      }
    }
    return rows;
  }, [question.matrix]);

  const objectives = question.learningObjectives?.filter((o) => Boolean(o?.trim())) ?? [];

  const optionLetterById = React.useMemo(() => {
    const map = new Map<string, string>();
    question.options.forEach((opt, idx) => {
      const explicitLabel = typeof opt.label === "string" ? opt.label.trim() : "";
      const letter =
        explicitLabel && explicitLabel.length <= 3
          ? explicitLabel.toUpperCase()
          : idx < 26
            ? String.fromCharCode(65 + idx)
            : String(idx + 1);
      map.set(opt.id, letter);
    });
    return map;
  }, [question.options]);

  const outcomeTone = !hasAttempted
    ? "unanswered"
    : scored.isCorrect
      ? "correct"
      : scored.isPartiallyCorrect
        ? "partial"
        : "incorrect";

  const outcomeAccentClass =
    outcomeTone === "correct"
      ? "border-l-emerald-600 dark:border-l-emerald-500"
      : outcomeTone === "partial"
        ? "border-l-clinical-amber dark:border-l-amber-400"
        : outcomeTone === "incorrect"
          ? "border-l-rose-600 dark:border-l-rose-500"
          : "border-l-clinical-teal dark:border-l-brand-teal";

  const headingId = `review-rationale-heading-${question.id}`;

  return (
    <section
      data-review-rationale="true"
      aria-labelledby={headingId}
      className={`mt-5 rounded-xl border border-clinical-sage/90 dark:border-slate-700/80 border-l-4 ${outcomeAccentClass} bg-clinical-mist/75 dark:bg-slate-900/70 p-3.5 sm:p-5 space-y-4 text-sm text-foreground shadow-2xs min-w-0`}
    >
      {/* Header: Title + Authoritative Source + Score & Outcome Status */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pb-3 border-b border-clinical-sage/80 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <BookOpenCheck className="h-4 w-4 text-clinical-teal dark:text-brand-teal shrink-0" aria-hidden="true" />
          <h3
            id={headingId}
            className="text-sm sm:text-[15px] font-bold tracking-tight text-clinical-slate dark:text-slate-100"
          >
            Clinical Review &amp; Authoritative Rationale
          </h3>
          <span className="inline-flex items-center rounded-md bg-clinical-sage/75 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-clinical-slate dark:text-slate-300">
            Official Examination Bank
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {scored.maxPoints > 0 && (
            <span className="inline-flex items-center rounded-md border border-clinical-sage dark:border-slate-700 bg-white dark:bg-slate-950/70 px-2.5 py-0.5 text-xs font-semibold text-clinical-slate dark:text-slate-200">
              {scored.pointsAwarded} / {scored.maxPoints} pt{scored.maxPoints === 1 ? "" : "s"}
            </span>
          )}

          {hasAttempted ? (
            scored.isCorrect ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> Correct Response
              </span>
            ) : scored.isPartiallyCorrect ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 px-2.5 py-0.5 text-xs font-semibold text-amber-900 dark:text-amber-200">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> Partially Correct
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700 px-2.5 py-0.5 text-xs font-semibold text-rose-800 dark:text-rose-200">
                <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> Incorrect Response
              </span>
            )
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-200/80 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:text-slate-300">
              <MinusCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> Unanswered
            </span>
          )}
        </div>
      </header>

      {/* Canonical Answer Key Unavailable Notice */}
      {!hasCanonicalAnswerKey && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-amber-300/80 dark:border-amber-700/60 bg-amber-50/80 dark:bg-amber-950/30 px-3 py-2.5 text-xs sm:text-sm text-amber-900 dark:text-amber-200"
        >
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <span>
            Authoritative canonical answer key is currently unavailable for this item. Your submitted response is not treated as the answer key.
          </span>
        </div>
      )}

      {/* Primary Clinical Rationale */}
      {rationaleText ? (
        <div className="space-y-1.5 max-w-[72ch]">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-clinical-teal dark:text-brand-teal">
            Clinical Rationale
          </h4>
          <div className="text-sm text-clinical-slate dark:text-slate-200 leading-relaxed">
            <RichQuestionContent content={rationaleText} />
          </div>
        </div>
      ) : modelAnswer ? null : (
        <div className="flex items-start gap-2 rounded-lg border border-border/70 bg-white/70 dark:bg-slate-950/40 px-3 py-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400 italic">
          <Info className="h-4 w-4 mt-0.5 shrink-0 text-clinical-teal/70 dark:text-brand-teal/70" aria-hidden="true" />
          <span>No narrative rationale was supplied by the examination bank for this item.</span>
        </div>
      )}

      {/* Expected Answer Key / Model Response */}
      {modelAnswer && modelAnswer !== rationaleText && (
        <div className="rounded-lg border border-emerald-300/80 dark:border-emerald-700/60 bg-emerald-50/80 dark:bg-emerald-950/35 p-3.5 space-y-1.5 max-w-[72ch]">
          <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Expected Answer Key / Model Response</span>
          </h4>
          <RichQuestionContent
            content={modelAnswer}
            className="text-sm text-emerald-950 dark:text-emerald-100 leading-relaxed"
          />
        </div>
      )}

      {/* Option & Distractor Breakdown */}
      {optionBreakdownItems.length > 0 && (
        <div className="space-y-2.5 pt-1">
          <h4 className="text-xs font-bold uppercase tracking-wider text-clinical-slate dark:text-slate-200">
            Option &amp; Distractor Breakdown
          </h4>
          <ul className="space-y-2" aria-label="Option and distractor rationales">
            {optionBreakdownItems.map((opt) => {
              const isOptCorrect = isOptionAuthoritativelyCorrect(opt, question.correctAnswerMeta);
              const wasChosen =
                Boolean(opt.wasSelected) || wasCanonicalOptionSelected(opt.id, effectiveValue);
              const letter = optionLetterById.get(opt.id);
              const cardClasses = isOptCorrect
                ? "border-emerald-300/90 dark:border-emerald-700/70 bg-emerald-50/60 dark:bg-emerald-950/25"
                : wasChosen
                  ? "border-rose-300/90 dark:border-rose-700/70 bg-rose-50/60 dark:bg-rose-950/25"
                  : "border-clinical-sage/80 dark:border-slate-800 bg-white/90 dark:bg-slate-950/50";

              return (
                <li
                  key={opt.id}
                  className={`rounded-lg border p-3 sm:p-3.5 flex items-start gap-2.5 sm:gap-3 transition-colors ${cardClasses}`}
                >
                  <div className="flex flex-col items-center gap-1 shrink-0 pt-0.5">
                    {letter && (
                      <span
                        aria-hidden="true"
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full border text-[11px] font-bold ${
                          isOptCorrect
                            ? "border-emerald-400 bg-emerald-100 text-emerald-900 dark:border-emerald-600 dark:bg-emerald-900/60 dark:text-emerald-100"
                            : wasChosen
                              ? "border-rose-400 bg-rose-100 text-rose-900 dark:border-rose-600 dark:bg-rose-900/60 dark:text-rose-100"
                              : "border-slate-300 bg-clinical-mist text-clinical-slate dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        }`}
                      >
                        {letter}
                      </span>
                    )}
                    {isOptCorrect ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    ) : (
                      <XCircle
                        className={`h-3.5 w-3.5 ${
                          wasChosen
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-slate-400 dark:text-slate-500"
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <div className="space-y-1.5 flex-1 min-w-0 max-w-[70ch]">
                    <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-1.5 text-sm font-semibold text-clinical-slate dark:text-slate-100">
                      <RichQuestionContent content={opt.optionText} as="span" className="min-w-0 break-words" />
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            isOptCorrect
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200"
                              : wasChosen
                                ? "bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-200"
                                : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          }`}
                        >
                          {isOptCorrect ? "Correct Key" : "Distractor"}
                        </span>
                        {wasChosen && (
                          <span className="inline-flex items-center rounded-full bg-clinical-teal/15 dark:bg-brand-teal/20 text-clinical-teal dark:text-brand-teal px-2 py-0.5 text-[11px] font-semibold">
                            Your Choice
                          </span>
                        )}
                      </div>
                    </div>
                    {opt.specificRationale && opt.specificRationale.trim() ? (
                      <RichQuestionContent
                        content={opt.specificRationale}
                        className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed"
                      />
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Matrix Cell Explanations */}
      {matrixExplanations.length > 0 && (
        <div className="space-y-2 pt-1">
          <h4 className="text-xs font-bold uppercase tracking-wider text-clinical-slate dark:text-slate-200">
            Matrix Cell Explanations
          </h4>
          <ul className="space-y-2" aria-label="Matrix cell rationales">
            {matrixExplanations.map((row, idx) => (
              <li
                key={`${row.rowLabel}-${idx}`}
                className="rounded-lg border border-clinical-sage/80 dark:border-slate-800 bg-white/90 dark:bg-slate-950/50 p-3 space-y-1.5 max-w-[72ch]"
              >
                <div className="flex flex-wrap items-baseline gap-1.5 text-sm font-semibold text-clinical-slate dark:text-slate-100">
                  <RichQuestionContent content={row.rowLabel} as="span" />
                  <span className="inline-flex items-center rounded-md bg-emerald-100/80 dark:bg-emerald-950/60 px-2 py-0.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                    {row.correctCols.join(", ")}
                  </span>
                </div>
                {row.notes.map((n, nIdx) => (
                  <RichQuestionContent
                    key={nIdx}
                    content={n}
                    className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed"
                  />
                ))}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Key Learning Points & Reference Notes */}
      {(objectives.length > 0 || parsedReferenceNote.kind !== "empty") && (
        <div className="rounded-lg border border-clinical-amber/35 dark:border-amber-700/50 bg-clinical-sand/75 dark:bg-amber-950/20 p-3.5 space-y-2.5 max-w-[72ch]">
          {objectives.length > 0 && (
            <div className="space-y-1.5">
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-clinical-slate dark:text-amber-200">
                <GraduationCap className="h-4 w-4 text-clinical-teal dark:text-brand-teal shrink-0" aria-hidden="true" />
                <span>Learning Objective{objectives.length === 1 ? "" : "s"}</span>
              </h4>
              {objectives.length === 1 ? (
                <p className="text-xs sm:text-sm text-clinical-slate dark:text-slate-200 leading-relaxed">
                  {objectives[0]}
                </p>
              ) : (
                <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm text-clinical-slate dark:text-slate-200 leading-relaxed">
                  {objectives.map((obj, idx) => (
                    <li key={idx}>{obj}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {parsedReferenceNote.kind === "structured" && (
            <div
              className={`space-y-1.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed ${
                objectives.length > 0 ? "pt-2 border-t border-clinical-amber/25 dark:border-amber-800/40" : ""
              }`}
            >
              <h4 className="text-xs font-bold uppercase tracking-wider text-clinical-slate dark:text-slate-100">
                Reference Details
              </h4>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
                {parsedReferenceNote.entries.map((entry, idx) => (
                  <div key={`${entry.label}-${idx}`} className="min-w-0">
                    <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      {entry.label}
                    </dt>
                    <dd className="text-xs sm:text-sm text-clinical-slate dark:text-slate-200 break-words whitespace-pre-line">
                      {entry.isUrl ? (
                        <a
                          href={entry.value}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-clinical-teal dark:text-brand-teal underline underline-offset-2 hover:opacity-80 break-all"
                        >
                          {entry.value}
                        </a>
                      ) : (
                        entry.value
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          {parsedReferenceNote.kind === "text" && (
            <div
              className={`text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed ${
                objectives.length > 0 ? "pt-2 border-t border-clinical-amber/25 dark:border-amber-800/40" : ""
              }`}
            >
              <span className="font-semibold text-clinical-slate dark:text-slate-100">Reference Note: </span>
              <RichQuestionContent content={parsedReferenceNote.text} as="span" />
            </div>
          )}
        </div>
      )}

      {/* Supporting Explanation Images */}
      {explanationImages.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          {explanationImages.map((imgUrl, idx) => {
            const safeUrl = normalizeMediaUrl(imgUrl) || imgUrl;
            return (
              <img
                key={`${safeUrl}-${idx}`}
                src={safeUrl}
                alt={`Rationale exhibit ${idx + 1}`}
                className="max-h-64 w-full sm:w-auto max-w-full rounded-lg border border-border object-contain bg-white"
                loading="lazy"
              />
            );
          })}
        </div>
      )}

      {/* Ask Tutor Handoff CTA */}
      {canAskTutor && onAskTutor && (
        <div className="pt-3 border-t border-clinical-sage/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <span className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Need deeper step-by-step guidance beyond the official bank rationale?
          </span>
          <button
            type="button"
            onClick={() => onAskTutor(question.id)}
            className="inline-flex w-full sm:w-auto min-h-[44px] sm:min-h-[36px] items-center justify-center gap-1.5 rounded-lg border border-clinical-teal/40 dark:border-brand-teal/40 bg-clinical-teal/10 dark:bg-brand-teal/15 hover:bg-clinical-teal/20 dark:hover:bg-brand-teal/25 px-3.5 py-2 text-xs font-semibold text-clinical-teal dark:text-brand-teal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinical-teal dark:focus-visible:ring-brand-teal shrink-0"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Ask Tutor to Explain This Question</span>
          </button>
        </div>
      )}
    </section>
  );
}
