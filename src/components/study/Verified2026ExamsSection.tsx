"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Calendar, Loader2 } from "lucide-react";
import { nurviaApi } from "@/lib/api-client";
import type { StudySetCardDto } from "@/lib/api-types";
import { isVerified2026Exam } from "@/lib/utils/exams/compareExams";
import { StudySetCard } from "@/components/study/StudySetCard";
import { Button } from "@/components/ui/button";

interface Verified2026ExamsSectionProps {
  examFamily: "ATI_TEAS" | "HESI_A2";
}

function matchesExamFamily(exam: StudySetCardDto, family: "ATI_TEAS" | "HESI_A2"): boolean {
  const text = `${exam.category || ""} ${exam.courseName || ""} ${exam.title || ""}`.toLowerCase();
  if (family === "ATI_TEAS") {
    return text.includes("ati") || text.includes("teas");
  }
  return text.includes("hesi");
}

export function Verified2026ExamsSection({ examFamily }: Verified2026ExamsSectionProps) {
  const [exams, setExams] = React.useState<StudySetCardDto[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const isTeas = examFamily === "ATI_TEAS";
  const categoryParam = isTeas ? "ATI" : "HESI";
  const label = isTeas ? "ATI TEAS" : "HESI A2";

  const loadExams = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await nurviaApi.getStudyLibrary({
        category: categoryParam,
        academicYear: 2026,
        pageSize: 24,
      });
      if (!res.success || !res.data) {
        setError(res.message || `Unable to load 2026 ${label} examinations.`);
        setExams([]);
      } else {
        const verified = (res.data.items || []).filter(
          (item) => isVerified2026Exam(item) && matchesExamFamily(item, examFamily)
        );
        setExams(verified);
      }
    } catch {
      setError(`Unable to load 2026 ${label} examinations right now.`);
      setExams([]);
    } finally {
      setLoading(false);
    }
  }, [categoryParam, examFamily, label]);

  React.useEffect(() => {
    void loadExams();
  }, [loadExams]);

  return (
    <section
      data-testid={`verified-2026-${isTeas ? "ati-teas" : "hesi-a2"}-exams`}
      className="py-8 sm:py-10 border-b border-border bg-[#F1F6F4]/60 dark:bg-[#193B42]/20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#0A6265]/25 bg-surface px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#0A6265] dark:text-teal-300">
              <Calendar className="h-3 w-3" />
              <span>2026 {label} Catalogue</span>
            </div>
            <h2 className="font-brand text-xl sm:text-2xl font-bold text-foreground">
              2026 {label} Practice Examinations
            </h2>
            <p className="text-xs sm:text-sm text-foreground-secondary max-w-2xl">
              Verified 2026 {label} examinations loaded directly from the QuizNurse assessment bank.
            </p>
          </div>
          <Link
            href={`/exams?category=${encodeURIComponent(categoryParam)}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0A6265] hover:underline dark:text-teal-300 shrink-0"
          >
            <span>Browse all {categoryParam} exams</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loading && (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-foreground-secondary">
            <Loader2 className="h-4 w-4 animate-spin text-[#0A6265]" />
            <span>Loading verified 2026 {label} examinations...</span>
          </div>
        )}

        {!loading && error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-300 bg-rose-50/80 dark:border-rose-900 dark:bg-rose-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-rose-800 dark:text-rose-200"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => void loadExams()}>
              Retry
            </Button>
          </div>
        )}

        {!loading && !error && exams.length === 0 && (
          <div className="rounded-xl border border-dashed border-border bg-surface p-6 text-center text-xs text-foreground-secondary">
            No verified 2026 {label} examinations are currently published. Check the full{" "}
            <Link href={`/exams?category=${encodeURIComponent(categoryParam)}`} className="font-semibold text-[#0A6265] underline">
              {categoryParam} examination library
            </Link>{" "}
            for additional practice sets.
          </div>
        )}

        {!loading && !error && exams.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {exams.map((exam) => (
              <StudySetCard key={exam.id} studySet={exam} isPublic />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
