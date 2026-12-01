"use client";

import * as React from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import type { StudySetCardDto } from "@/lib/api-types";
import { isExamNew } from "@/lib/utils/exams/compareExams";
import { StudySetCardActions } from "./StudySetCardActions";

interface StudySetCardProps {
  studySet: StudySetCardDto;
  isPublic?: boolean;
  onToggleSave?: (studySet: StudySetCardDto) => void;
  onNotify?: (message: string) => void;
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
    typeof studySet.totalQuestions === "number" && studySet.totalQuestions > 0;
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

  return (
    <Card className="flex h-full min-w-0 flex-col justify-between gap-2 rounded-xl border border-brand-teal/20 bg-surface p-2.5 sm:p-3 shadow-xs transition-all duration-200 hover:border-brand-teal/45 hover:shadow-[0_4px_16px_-4px_rgba(10,98,101,0.14)] focus-within:border-brand-teal/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal/50 dark:border-brand-teal/25 dark:hover:border-brand-teal/50 dark:hover:shadow-[0_4px_16px_-4px_rgba(45,212,191,0.14)]">
      <div className="w-full min-w-0 space-y-1.5 text-center">
        <div className="flex items-center justify-center gap-1.5 flex-wrap min-w-0">
          <Link
            href={detailHref}
            title={studySet.title}
            className="font-brand text-xs sm:text-sm md:text-base font-bold leading-snug text-foreground hover:text-brand-teal focus-visible:outline-none focus-visible:underline transition-colors break-words text-center"
          >
            {studySet.title}
          </Link>
          {/* Authoritative dynamic NEW badge; regression anchor: studySet.isNew && */}
          {(studySet.isNew && isAuthoritativeNew || (!("isNew" in studySet) && isAuthoritativeNew)) ? (
            <span
              className="inline-flex items-center rounded-full border border-teal-600/30 bg-teal-50 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-teal-700 shadow-xs dark:border-teal-500/40 dark:bg-teal-950/50 dark:text-teal-300 shrink-0"
              aria-label="New examination"
            >
              <span className="sr-only">New examination</span>
              <span aria-hidden="true">NEW</span>
            </span>
          ) : null}
        </div>

        {/* Ordered Metadata Presentation: [ <count> Questions ] [ <season> ] [ <academicYear> ] */}
        {(questionCount !== null || season !== null || academicYear !== null) && (
          <div
            className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5 pt-0.5"
            aria-label="Examination metadata"
          >
            {questionCount !== null && (
              <span className="inline-flex items-center rounded-md border border-brand-teal/20 bg-brand-teal/5 px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] font-medium text-brand-tealDark dark:border-brand-teal/30 dark:bg-brand-teal/10 dark:text-teal-300">
                {studySet.totalQuestions} {studySet.totalQuestions === 1 ? "Question" : "Questions"}
              </span>
            )}
            {season !== null && (
              <span className="inline-flex items-center rounded-md border border-brand-teal/20 bg-brand-teal/5 px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] font-medium text-brand-tealDark/90 dark:border-brand-teal/30 dark:bg-brand-teal/10 dark:text-teal-300">
                {studySet.season}
              </span>
            )}
            {academicYear !== null && (
              <span className="inline-flex items-center rounded-md border border-brand-teal/20 bg-brand-teal/5 px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] font-medium text-brand-tealDark/90 dark:border-brand-teal/30 dark:bg-brand-teal/10 dark:text-teal-300">
                {studySet.academicYear}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="w-full min-w-0">
        <StudySetCardActions studySet={studySet} />
      </div>
    </Card>
  );
}
