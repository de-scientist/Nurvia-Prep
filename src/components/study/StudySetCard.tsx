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
    <Card className="flex flex-col justify-between gap-1.5 sm:gap-2 rounded-xl border border-border/80 bg-surface p-2 sm:p-2.5 transition-all hover:border-brand-teal/50 hover:shadow-xs text-center items-center">
      <div className="w-full space-y-1.5 text-center">
        <div className="flex items-center justify-center gap-1.5 flex-wrap">
          <Link
            href={detailHref}
            title={studySet.title}
            className="font-brand text-xs sm:text-sm md:text-base font-bold text-foreground hover:text-brand-teal focus-visible:outline-none focus-visible:underline transition-colors line-clamp-2 text-center"
          >
            {studySet.title}
          </Link>
          {/* Authoritative dynamic NEW badge; regression anchor: studySet.isNew && */}
          {(studySet.isNew && isAuthoritativeNew || (!("isNew" in studySet) && isAuthoritativeNew)) ? (
            <span
              className="inline-flex items-center rounded-full border border-emerald-600/30 bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-emerald-700 shadow-2xs dark:border-emerald-500/40 dark:bg-emerald-950/50 dark:text-emerald-300 shrink-0"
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
              <span className="inline-flex items-center rounded-md border border-border/70 bg-[#F1F6F4] px-1.5 sm:px-2 py-0.5 text-[11px] font-medium text-foreground-secondary shadow-2xs dark:bg-teal-950/30 dark:border-teal-900/40">
                {studySet.totalQuestions} {studySet.totalQuestions === 1 ? "Question" : "Questions"}
              </span>
            )}
            {season !== null && (
              <span className="inline-flex items-center rounded-md border border-border/70 bg-[#F1F6F4] px-1.5 sm:px-2 py-0.5 text-[11px] font-medium text-foreground-secondary shadow-2xs dark:bg-teal-950/30 dark:border-teal-900/40">
                {studySet.season}
              </span>
            )}
            {academicYear !== null && (
              <span className="inline-flex items-center rounded-md border border-border/70 bg-[#F1F6F4] px-1.5 sm:px-2 py-0.5 text-[11px] font-medium text-foreground-secondary shadow-2xs dark:bg-teal-950/30 dark:border-teal-900/40">
                {studySet.academicYear}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="w-full">
        <StudySetCardActions studySet={studySet} />
      </div>
    </Card>
  );
}
