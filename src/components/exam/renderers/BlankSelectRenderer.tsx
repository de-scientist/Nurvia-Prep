"use client";

import * as React from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import parse, { DOMNode, Element, Text } from "html-react-parser";
import type { QuestionRendererProps } from "./types";

const BLANK_PLACEHOLDER_SOURCE = "(\\[blank\\s*\\d+\\]|\\{\\{\\s*(?:blank\\s*)?\\d+\\s*\\}\\}|_{3,})";
const BLANK_PLACEHOLDER_TEST = new RegExp(BLANK_PLACEHOLDER_SOURCE, "i");
import { cn } from "@/lib/utils";
import { cleanWordHtml, containsHtmlTags } from "@/lib/content/html-normalizer";
import { RichQuestionContent } from "@/components/exam/RichQuestionContent";
import { ContentIntegrityAlert } from "./ContentIntegrityAlert";
import { ReviewRationaleBox } from "./ReviewRationaleBox";
import type { RendererOption } from "./types";

interface BlankDropdownProps {
  questionId: string;
  blankKey: string;
  options: RendererOption[];
  selectedValue: string;
  onSelect: (blankKey: string, optionId: string) => void;
  disabled: boolean;
  isReview: boolean;
  variant: "inline" | "card";
}

/**
 * Reusable blank dropdown shared across inline and card-based multi-blank questions
 * so Blank 1, Blank 2, and any additional blanks behave identically.
 */
function BlankDropdown({
  questionId,
  blankKey,
  options,
  selectedValue,
  onSelect,
  disabled,
  isReview,
  variant,
}: BlankDropdownProps) {
  const selectedOpt = options.find((o) => o.id === selectedValue);
  const correctOpt = options.find((o) => o.isCorrect);
  const isBlankCorrect = Boolean(selectedOpt && correctOpt && selectedOpt.id === correctOpt.id);

  return (
    <select
      id={`blank-${questionId}-${blankKey}`}
      data-blank-key={blankKey}
      aria-label={`Blank ${blankKey} completion choice`}
      disabled={disabled}
      value={selectedValue}
      onChange={(e) => onSelect(blankKey, e.target.value)}
      className={cn(
        variant === "inline"
          ? "min-h-[34px] max-w-full rounded-md border px-2.5 py-1 text-xs sm:text-sm font-medium bg-surface text-foreground focus:outline-brand-teal"
          : "min-h-[44px] sm:min-h-0 sm:h-10 w-full sm:w-auto sm:min-w-[220px] rounded-lg border px-3 text-base sm:text-sm font-medium bg-surface text-foreground focus:outline-brand-teal",
        isReview
          ? isBlankCorrect
            ? "border-emerald-500 text-emerald-900 dark:text-emerald-100 bg-emerald-50/70 dark:bg-emerald-950/30"
            : selectedOpt
              ? "border-rose-500 text-rose-900 dark:text-rose-100 bg-rose-50/70 dark:bg-rose-950/30"
              : "border-border"
          : variant === "inline"
            ? "border-brand-teal/50"
            : "border-border"
      )}
    >
      <option value="">Blank {blankKey} Select</option>
      {options.map((opt) => (
        <option key={opt.id} value={opt.id}>
          {opt.optionText}
        </option>
      ))}
    </select>
  );
}

/**
 * Interactive BlankSelect (Cloze Dropdown) renderer.
 * Supports grouped dropdown blanks (by `option.label` or `[blankN]` placeholders)
 * and single-blank option selection serialized as `{ BlankSelections: Record<string, string> }`.
 */
export function BlankSelectRenderer({
  question,
  value,
  onChange,
  disabled = false,
  isReview = false,
  hideRationaleBox = false,
}: QuestionRendererProps) {
  const selections = React.useMemo<Record<string, string>>(() => {
    if (!value) return {};
    try {
      if (value.startsWith("{")) {
        const parsed = JSON.parse(value);
        return (parsed.BlankSelections || parsed.blankSelections || {}) as Record<string, string>;
      }
      return {};
    } catch {
      return {};
    }
  }, [value]);

  // Group options by blank number/label if provided, otherwise treat as single Blank 1 dropdown
  const blankGroups = React.useMemo(() => {
    const groups = new Map<string, typeof question.options>();
    for (const opt of question.options) {
      const rawKey = (opt.label || "1").replace(/^blank[\s_:-]*/i, "").trim() || "1";
      const list = groups.get(rawKey) ?? [];
      list.push(opt);
      groups.set(rawKey, list);
    }
    return Array.from(groups.entries()).sort((a, b) => Number(a[0]) - Number(b[0]) || a[0].localeCompare(b[0]));
  }, [question.options]);

  const resolveBlankSelectedValue = React.useCallback(
    (blankKey: string, opts: RendererOption[]): string => {
      if (Object.prototype.hasOwnProperty.call(selections, blankKey)) {
        return selections[blankKey] ?? "";
      }
      const prefixedKey = `blank${blankKey}`;
      if (Object.prototype.hasOwnProperty.call(selections, prefixedKey)) {
        return selections[prefixedKey] ?? "";
      }
      return opts.find((o) => o.wasSelected)?.id ?? "";
    },
    [selections]
  );

  const rawPassage = question.blankSelectPassage?.trim() || "";
  const isMetaDuplicate = Boolean(rawPassage && question.metaStem?.trim() && rawPassage === question.metaStem.trim());
  const passageSource = (!isMetaDuplicate && rawPassage) ? rawPassage : (question.stem || "");
  const blankMap = React.useMemo(() => new Map(blankGroups), [blankGroups]);

  const { hasInlinePlaceholders, placedBlankKeys } = React.useMemo(() => {
    const keys = new Set<string>();
    if (!passageSource) return { hasInlinePlaceholders: false, placedBlankKeys: keys };
    const plain = passageSource.replace(/<[^>]+>/g, " ");
    let match: RegExpExecArray | null;
    let underscoreIdx = 0;
    const re = new RegExp(BLANK_PLACEHOLDER_SOURCE, "gi");
    while ((match = re.exec(plain)) !== null) {
      const token = match[0];
      const numMatch = token.match(/\d+/);
      const key = numMatch
        ? numMatch[0]
        : blankGroups[underscoreIdx]?.[0] ?? String(underscoreIdx + 1);
      if (!numMatch) underscoreIdx += 1;
      if (blankMap.has(key)) {
        keys.add(key);
      }
    }
    return { hasInlinePlaceholders: keys.size > 0, placedBlankKeys: keys };
  }, [passageSource, blankGroups, blankMap]);

  const handleSelect = (blankKey: string, optionId: string) => {
    if (disabled) return;
    const updated = { ...selections, [blankKey]: optionId };
    onChange?.(JSON.stringify({ BlankSelections: updated }));
  };

  if (question.contentIntegrityError || question.options.length === 0) {
    return (
      <ContentIntegrityAlert
        questionId={question.id}
        questionType={question.questionType}
        message={question.contentIntegrityError}
      />
    );
  }

  const renderInlineSelect = (blankKey: string, instanceKey: string) => {
    const opts = blankMap.get(blankKey);
    if (!opts) return null;
    const selectedOptId = resolveBlankSelectedValue(blankKey, opts);
    const selectedOpt = opts.find((o) => o.id === selectedOptId);
    const correctOpt = opts.find((o) => o.isCorrect);
    const isBlankCorrect = Boolean(selectedOpt && correctOpt && selectedOpt.id === correctOpt.id);

    return (
      <span key={instanceKey} className="inline-flex flex-wrap items-center gap-1 align-baseline mx-1 my-0.5">
        <BlankDropdown
          questionId={question.id}
          blankKey={blankKey}
          options={opts}
          selectedValue={selectedOptId}
          onSelect={handleSelect}
          disabled={disabled}
          isReview={isReview}
          variant="inline"
        />
        {isReview && !isBlankCorrect && correctOpt && (
          <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
            (Correct: {correctOpt.optionText})
          </span>
        )}
      </span>
    );
  };

  const renderInlineTextWithBlanks = (text: string, state: { underscoreIdx: number }, keyPrefix: string) => {
    const parts = text.split(new RegExp(BLANK_PLACEHOLDER_SOURCE, "gi"));
    return parts.map((part, idx) => {
      if (!part) return null;
      const isPlaceholder = BLANK_PLACEHOLDER_TEST.test(part);
      if (!isPlaceholder) {
        return <React.Fragment key={`${keyPrefix}-t-${idx}`}>{part}</React.Fragment>;
      }
      const numMatch = part.match(/\d+/);
      const key = numMatch
        ? numMatch[0]
        : blankGroups[state.underscoreIdx]?.[0] ?? String(underscoreIdxFallback(state.underscoreIdx));
      if (!numMatch) state.underscoreIdx += 1;
      return renderInlineSelect(key, `${keyPrefix}-s-${idx}`) ?? <React.Fragment key={`${keyPrefix}-f-${idx}`}>{part}</React.Fragment>;
    });
  };

  function underscoreIdxFallback(idx: number): number {
    return idx + 1;
  }

  const renderInlinePassage = () => {
    const state = { underscoreIdx: 0 };
    if (!containsHtmlTags(passageSource)) {
      return <span>{renderInlineTextWithBlanks(passageSource, state, "plain")}</span>;
    }
    const cleaned = cleanWordHtml(passageSource);
    return parse(cleaned, {
      replace: (domNode: DOMNode) => {
        if (domNode instanceof Text && BLANK_PLACEHOLDER_TEST.test(domNode.data)) {
          return <>{renderInlineTextWithBlanks(domNode.data, state, `txt-${state.underscoreIdx}`)}</>;
        }
        if (domNode instanceof Element && domNode.name === "script") {
          return <></>;
        }
        if (domNode instanceof Element && domNode.children?.length) {
          return undefined;
        }
        return undefined;
      },
    });
  };

  const unplacedBlankGroups = hasInlinePlaceholders
    ? blankGroups.filter(([blankKey]) => !placedBlankKeys.has(blankKey))
    : blankGroups;

  return (
    <div className="space-y-3">
      {hasInlinePlaceholders ? (
        <div
          data-testid="inline-blank-select-passage"
          className="rounded-md border border-border bg-surface-muted/40 p-3 text-sm text-foreground leading-relaxed"
        >
          {renderInlinePassage()}
        </div>
      ) : (
        question.blankSelectPassage &&
        !isMetaDuplicate &&
        question.blankSelectPassage !== question.stem && (
          <div className="rounded-md border border-border bg-surface-muted/50 p-2.5 text-sm text-foreground leading-snug">
            <RichQuestionContent content={question.blankSelectPassage} />
          </div>
        )
      )}

      {unplacedBlankGroups.length > 0 && (
      <div className="space-y-2.5">
        {unplacedBlankGroups.map(([blankKey, opts]) => {
          const selectedOptId = resolveBlankSelectedValue(blankKey, opts);
          const selectedOpt = opts.find((o) => o.id === selectedOptId);
          const correctOpt = opts.find((o) => o.isCorrect);
          const isBlankCorrect = Boolean(selectedOpt && correctOpt && selectedOpt.id === correctOpt.id);

          return (
            <div
              key={blankKey}
              className={cn(
                "rounded-md border p-3 transition-colors space-y-2",
                isReview
                  ? isBlankCorrect
                    ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30"
                    : selectedOpt
                      ? "border-rose-500 bg-rose-50/70 dark:bg-rose-950/30"
                      : "border-border bg-background"
                  : "border-border bg-background"
              )}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                <label
                  htmlFor={`blank-${question.id}-${blankKey}`}
                  className="text-xs font-semibold text-foreground-secondary"
                >
                  Blank {blankKey} — Select the most accurate clinical completion:
                </label>

                <BlankDropdown
                  questionId={question.id}
                  blankKey={blankKey}
                  options={opts}
                  selectedValue={selectedOptId}
                  onSelect={handleSelect}
                  disabled={disabled}
                  isReview={isReview}
                  variant="card"
                />
              </div>

              {isReview && (
                <div className="flex flex-wrap items-center gap-3 text-xs pt-1">
                  {selectedOpt && isBlankCorrect ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-semibold">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Your Answer ({selectedOpt.optionText}) · Correct
                    </span>
                  ) : selectedOpt && !isBlankCorrect ? (
                    <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-300 font-semibold">
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Your Answer ({selectedOpt.optionText}) · Incorrect
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400 font-medium">
                      Your Answer: Unanswered
                    </span>
                  )}
                  {correctOpt && !isBlankCorrect && (
                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-semibold">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Correct Answer: {correctOpt.optionText}
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
      )}

      {isReview && !hideRationaleBox && (
        <ReviewRationaleBox question={question} value={value} includeOptionRationales />
      )}
    </div>
  );
}
