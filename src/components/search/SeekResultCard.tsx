"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronRight,
  Copy,
  ExternalLink,
  Share2,
  Star,
} from "lucide-react";
import type { SeekItem, SeekScope } from "@/lib/services/seek/seekService";
import {
  buildSeekHref,
  QUIZNURSE_SEEK_THEME,
  SEEK_EXAM_MODES,
  toneFor,
  type SeekBrandTheme,
} from "./seekBrandConfig";

export function SeekResultCard({
  item,
  scope,
  active,
  onActivate,
  theme = QUIZNURSE_SEEK_THEME,
}: {
  item: SeekItem;
  scope: SeekScope;
  active?: boolean;
  onActivate?: () => void;
  theme?: SeekBrandTheme;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<string>("Practice");
  const [copied, setCopied] = useState(false);

  const isExam = scope === "exam";
  const isQuestion = scope === "question";
  const hasMode = isExam || isQuestion;
  const href = buildSeekHref(scope, item, mode);

  const isNew =
    isExam &&
    Boolean(item.createdAt) &&
    Date.now() - new Date(item.createdAt!).getTime() < 14 * 86400000;

  const trailParts = [
    item.programName,
    item.courseName,
    item.subjectName,
    isQuestion ? item.examTitle : null,
  ].filter((v): v is string => Boolean(v) && v!.trim() !== "");

  const tone = toneFor(item.guidId);
  const rawChips: (string | number | null | undefined)[] = isExam
    ? [
        item.season,
        item.year,
        item.totalQuestions != null ? `${item.totalQuestions} Questions` : null,
      ]
    : isQuestion
      ? [item.difficulty]
      : [item.status, item.difficulty, item.segment, item.fragment, item.season, item.year];

  const chips = rawChips
    .filter((v) => v !== null && v !== undefined && v !== "")
    .map(String);
  const countChip =
    isExam && item.totalQuestions != null ? `${item.totalQuestions} Questions` : null;
  const metaChips = isExam ? chips.filter((c) => c !== countChip) : chips;

  const fullUrl = () =>
    href ? `${window.location.origin}${href}` : item.name;
  const go = () => {
    onActivate?.();
    if (href) router.push(href);
  };

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(fullUrl());
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      /* clipboard blocked */
    }
  };

  const copy = async (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    onActivate?.();
    await copyText();
  };

  const share = async (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    onActivate?.();
    if (href && typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: item.name.slice(0, 80),
          url: fullUrl(),
        });
        return;
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
      }
    }
    await copyText();
  };

  return (
    <div
      role={href ? "link" : undefined}
      tabIndex={href ? 0 : undefined}
      onClick={go}
      onKeyDown={(e) => {
        if (e.key === "Enter") go();
      }}
      onMouseEnter={() => {
        if (href) router.prefetch(href);
      }}
      className={`group block rounded-xl border p-3 transition hover:shadow-md ${
        active
          ? `${tone.activeBg} ${tone.border} ring-1 ${tone.ring}`
          : `${tone.bg} ${tone.border} ${tone.hover}`
      } ${href ? "cursor-pointer" : ""}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div
          className={`flex min-w-0 items-start gap-1 text-sm font-semibold text-slate-800 dark:text-slate-100 ${
            isExam ? "md:text-base" : ""
          }`}
        >
          {item.isFeatured && (
            <Star className="mt-0.5 h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-500" />
          )}
          <span className={isQuestion ? "truncate font-medium" : "break-words"}>
            {item.name}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {isNew && (
            <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
              New
            </span>
          )}
          {countChip && (
            <span className="rounded-full border border-slate-300 bg-white/80 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {countChip}
            </span>
          )}
        </div>
      </div>

      {hasMode && trailParts.length > 0 && (
        <div
          className="mt-1 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <p
            className={`flex w-max items-center gap-1 whitespace-nowrap text-[10px] font-semibold uppercase tracking-wide md:text-[11px] ${tone.trail}`}
          >
            {trailParts.map((part, i) => (
              <span key={i} className="flex shrink-0 items-center gap-1">
                {i > 0 && (
                  <ChevronRight className={`h-3 w-3 shrink-0 ${tone.chev}`} />
                )}
                <span>{part}</span>
              </span>
            ))}
          </p>
        </div>
      )}

      {!hasMode && item.description && (
        <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
          {item.description}
        </p>
      )}

      {!hasMode && chips.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {chips.map((c, i) => (
            <span
              key={i}
              className="rounded-full border border-slate-300 bg-white/80 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {c}
            </span>
          ))}
        </div>
      )}

      <div
        className="mt-2 flex items-center justify-between gap-2"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          {hasMode &&
            metaChips.map((c, i) => (
              <span
                key={i}
                className="rounded-full border border-slate-300 bg-white/80 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {c}
              </span>
            ))}
          {hasMode && href && (
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              aria-label="Exam mode"
              className={`hidden rounded-md border border-slate-300 bg-white px-1.5 py-0.5 text-xs font-semibold text-slate-700 outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 md:block ${theme.focusBorderClass}`}
            >
              {SEEK_EXAM_MODES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {href && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                go();
              }}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold transition cursor-pointer ${theme.primaryButtonClass}`}
            >
              <ExternalLink className="h-3 w-3" /> Open
            </button>
          )}

          <button
            type="button"
            onClick={share}
            className={`inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-0.5 text-xs font-semibold text-slate-700 transition cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 ${theme.secondaryHoverClass}`}
          >
            <Share2 className="h-3 w-3" /> Share
          </button>

          <button
            type="button"
            onClick={copy}
            className={`inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-0.5 text-xs font-semibold text-slate-700 transition cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 ${theme.secondaryHoverClass}`}
          >
            {copied ? (
              <Check className="h-3 w-3 text-emerald-600" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>
    </div>
  );
}
