"use client";

import * as React from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import type { StudySetCardDto } from "@/lib/api-types";
import { isExamNew, resolveExamBodyLabel } from "@/lib/utils/exams/compareExams";
import { StudySetCardActions } from "./StudySetCardActions";

interface StudySetCardProps {
  studySet: StudySetCardDto;
  isPublic?: boolean;
  onToggleSave?: (studySet: StudySetCardDto) => void;
  onNotify?: (message: string) => void;
}

export function getExamBodyBadgeClasses(examBody: string): string {
  switch (examBody) {
    case "ATI":
      return "border-rose-500/35 bg-rose-50 text-rose-800 dark:border-rose-400/40 dark:bg-rose-950/40 dark:text-rose-200";
    case "ATI EXIT":
      return "border-rose-600/45 bg-rose-100 text-rose-900 dark:border-rose-400/50 dark:bg-rose-950/60 dark:text-rose-100";
    case "HESI":
      return "border-amber-500/35 bg-amber-50 text-amber-800 dark:border-amber-400/40 dark:bg-amber-950/40 dark:text-amber-200";
    case "HESI EXIT":
      return "border-amber-600/45 bg-amber-100 text-amber-900 dark:border-amber-400/50 dark:bg-amber-950/60 dark:text-amber-100";
    case "Examplify":
    case "Examplify EXIT":
      return "border-blue-500/35 bg-blue-50 text-blue-800 dark:border-blue-400/40 dark:bg-blue-950/40 dark:text-blue-200";
    case "Kaplan":
    case "Kaplan EXIT":
      return "border-indigo-400/35 bg-indigo-50 text-indigo-700 dark:border-indigo-400/40 dark:bg-indigo-950/40 dark:text-indigo-200";
    case "EXIT":
      return "border-teal-600/40 bg-teal-50 text-teal-800 dark:border-teal-400/45 dark:bg-teal-950/45 dark:text-teal-200";
    case "General":
      return "border-emerald-600/35 bg-emerald-50 text-emerald-800 dark:border-emerald-400/40 dark:bg-emerald-950/40 dark:text-emerald-200";
    default:
      return "border-border bg-surface-muted text-foreground-secondary";
  }
}

export function StudySetCard({
  studySet,
  isPublic = false,
  onToggleSave: _onToggleSave,
  onNotify: _onNotify,
}: StudySetCardProps) {
  const detailHref = isPublic ? `/exams/${studySet.id}` : `/learner/library/${studySet.id}`;

  const isAuthoritativeNew =
    typeof studySet.isNew === "boolean"
      ? studySet.isNew && (studySet.createdAt ? isExamNew(studySet.createdAt) : true)
      : isExamNew(studySet.createdAt);

  const hasQuestions =
    typeof studySet.totalQuestions === "number" && studySet.totalQuestions >= 0;
  const questionCount = hasQuestions ? studySet.totalQuestions : null;
  const season =
    typeof studySet.season === "string" && studySet.season.trim() !== ""
      ? studySet.season.trim()
      : null;
  const academicYear =
    typeof studySet.academicYear === "number" &&
    studySet.academicYear > 1900 &&
    studySet.academicYear < 2100
      ? String(studySet.academicYear)
      : typeof studySet.academicYear === "string" &&
        String(studySet.academicYear).trim() !== ""
        ? String(studySet.academicYear).trim()
        : null;

  const examBody = resolveExamBodyLabel(studySet);
  const showNewBadge =
    (studySet.isNew && isAuthoritativeNew) || (!("isNew" in studySet) && isAuthoritativeNew);

  return (
    <Card
      data-testid="examination-card"
      className="flex h-full min-w-0 flex-col justify-between gap-2 rounded-xl border border-brand-teal/20 bg-surface py-2.5 px-1.5 sm:py-3 sm:px-2 shadow-xs transition-all duration-200 hover:border-brand-teal/45 hover:shadow-[0_4px_16px_-4px_rgba(10,98,101,0.14)] focus-within:border-brand-teal/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal/50 dark:border-brand-teal/25 dark:hover:border-brand-teal/50 dark:hover:shadow-[0_4px_16px_-4px_rgba(45,212,191,0.14)]"
    >
      {/* Top Row: Number of questions (left) | Exam Body tag (center) | Season and year (right) */}
      {(questionCount !== null || examBody !== null || season !== null || academicYear !== null || showNewBadge) && (
        <div
          data-testid="exam-card-metadata-row"
          className="grid grid-cols-[1fr_auto_1fr] items-center gap-1 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:items-center border-b border-border/50 pb-1.5"
          aria-label="Examination metadata"
        >
          <div className="flex flex-wrap items-center gap-1.5 min-w-0 sm:justify-self-start">
            {questionCount !== null && (
              <span className="inline-flex items-center rounded-md border border-brand-teal/20 bg-brand-teal/5 px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold text-brand-tealDark dark:border-brand-teal/30 dark:bg-brand-teal/10 dark:text-teal-300">
                {studySet.totalQuestions} {studySet.totalQuestions === 1 ? "Question" : "Questions"}
              </span>
            )}
            {/* Authoritative dynamic NEW badge; regression anchor: studySet.isNew && */}
            {showNewBadge ? (
              <span
                className="inline-flex items-center rounded-full border border-teal-600/30 bg-teal-50 px-1.5 py-0.5 text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wide text-teal-700 shadow-xs dark:border-teal-500/40 dark:bg-teal-950/50 dark:text-teal-300 shrink-0"
                aria-label="New examination"
              >
                <span className="sr-only">New examination</span>
                <span aria-hidden="true">NEW</span>
              </span>
            ) : null}
          </div>

          <div className="flex items-center justify-center sm:justify-self-center min-w-0">
            {examBody && (
              <span
                data-testid="exam-body-badge"
                className={`inline-flex items-center justify-center rounded-full border px-2 sm:px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap ${getExamBodyBadgeClasses(examBody)}`}
              >
                {examBody}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 text-right ml-auto sm:ml-0 sm:justify-self-end min-w-0">
            {(season !== null || academicYear !== null) && (
              <span className="inline-flex items-center gap-1 rounded-md border border-border/70 bg-surface-muted/70 px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] font-medium text-foreground-secondary dark:border-border dark:bg-surface-muted/50 whitespace-nowrap">
                {season !== null && <span>{studySet.season}</span>}
                {academicYear !== null && <span className="font-semibold text-foreground">{studySet.academicYear}</span>}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Middle Section: Examination title */}
      <div
        data-testid="exam-card-title-wrapper"
        className="flex w-full flex-1 flex-col items-start justify-center gap-1 px-0.5 py-0.5 text-left min-w-0"
      >
        <Link
          href={detailHref}
          title={studySet.title}
          className="block w-full font-brand text-xs sm:text-[13px] md:text-sm font-bold leading-snug text-foreground hover:text-brand-teal focus-visible:outline-none focus-visible:underline transition-colors break-words text-left"
        >
          {studySet.title}
        </Link>
      </div>

      {/* Action Section: Exam Mode & Tutor Mode */}
      <div className="w-full min-w-0">
        <StudySetCardActions studySet={studySet} />
      </div>
    </Card>
  );
}
