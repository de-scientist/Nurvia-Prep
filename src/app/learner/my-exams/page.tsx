"use client";

import * as React from "react";
import Link from "next/link";
import { LearnerShell } from "@/components/layout/learner-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BookMarked, Play, Eye, ArrowRight, Clock, CheckCircle2 } from "lucide-react";
import { nurviaApi } from "@/lib/api-client";
import { ExamAttemptSummaryDto, StudySetCardDto } from "@/lib/api-types";
import { StudySetCard } from "@/components/study/StudySetCard";
import { compareExamsChronologically } from "@/lib/utils/exams/compareExams";

// My Library is driven by the learner's persisted saved study sets and attempt history.
export default function MyExamsPage() {
  const [attempts, setAttempts] = React.useState<ExamAttemptSummaryDto[]>([]);
  const [savedSets, setSavedSets] = React.useState<StudySetCardDto[]>([]);
  const [isLoading, setIsLoading] = React.useState<boolean>(true);
  const [loadFailed, setLoadFailed] = React.useState<boolean>(false);

  React.useEffect(() => {
    let cancelled = false;
    async function loadLibrary() {
      try {
        const [attemptsRes, savedRes] = await Promise.all([
          nurviaApi.getAttemptHistory(),
          nurviaApi.getSavedStudySets(),
        ]);
        if (!cancelled) {
          if (attemptsRes.success && attemptsRes.data) {
            setAttempts(attemptsRes.data);
          } else {
            setLoadFailed(true);
          }
          if (savedRes.success && savedRes.data) {
            setSavedSets([...savedRes.data].sort(compareExamsChronologically));
          }
        }
      } catch {
        if (!cancelled) setLoadFailed(true);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void loadLibrary();
    return () => { cancelled = true; };
  }, []);

  const handleToggleSave = async (studySet: StudySetCardDto) => {
    const res = await nurviaApi.removeSavedStudySet(studySet.id);
    if (res.success) {
      setSavedSets((prev) => prev.filter((item) => item.id !== studySet.id));
    }
  };

  const inProgress = attempts.filter((a) => a.status === "InProgress");
  const completed = attempts.filter((a) => a.status !== "InProgress").slice(0, 6);

  return (
    <LearnerShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-brand text-2xl sm:text-3xl font-bold text-foreground">
              My Library
            </h1>
            <p className="text-xs sm:text-sm text-foreground-secondary">
              Resume examinations in progress and revisit completed attempts saved to your account.
            </p>
          </div>
          <Link href="/learner/exams">
            <Button size="sm" className="text-xs bg-brand-navy hover:bg-brand-navyDeep text-white dark:bg-brand-teal">
              Browse the Study Library
              <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
            </Button>
          </Link>
        </div>

        {isLoading ? (
          <div
            role="status"
            aria-busy="true"
            aria-label="Loading library examinations"
            className="grid grid-cols-1 md:grid-cols-2 gap-5"
          >
            {[0, 1, 2, 3].map((i) => (
              <Card key={i} className="p-5 space-y-3">
                <div className="h-4 w-24 rounded bg-surface-muted animate-pulse" />
                <div className="h-5 w-3/4 rounded bg-surface-muted animate-pulse" />
                <div className="h-8 w-full rounded bg-surface-muted animate-pulse" />
              </Card>
            ))}
          </div>
        ) : attempts.length === 0 && savedSets.length === 0 ? (
          <Card className="p-10 text-center space-y-3">
            <BookMarked className="w-8 h-8 mx-auto text-foreground-muted" />
            <p className="font-brand font-bold text-sm text-foreground">
              {loadFailed ? "Your library could not be loaded." : "Your library is empty."}
            </p>
            <p className="text-xs text-foreground-secondary">
              {loadFailed
                ? "Please try again later."
                : "Save exams or start an examination from the Study Library to see them here."}
            </p>
            <Link href="/learner/library">
              <Button size="sm" className="text-xs bg-brand-teal hover:bg-brand-tealDark text-white">
                Open the Study Library
              </Button>
            </Link>
          </Card>
        ) : (
          <div className="space-y-8">
            {savedSets.length > 0 && (
              <section aria-labelledby="saved-sets-heading" className="space-y-4">
                <h2 id="saved-sets-heading" className="font-brand text-base font-bold text-foreground flex items-center gap-2">
                  <BookMarked className="w-4 h-4 text-brand-teal" /> Saved Exams
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {savedSets.map((studySet) => (
                    <StudySetCard
                      key={studySet.id}
                      studySet={studySet}
                      onToggleSave={handleToggleSave}
                    />
                  ))}
                </div>
              </section>
            )}
            {inProgress.length > 0 && (
              <section aria-labelledby="continue-heading" className="space-y-4">
                <h2 id="continue-heading" className="font-brand text-base font-bold text-foreground flex items-center gap-2">
                  <Clock className="w-4 h-4 text-brand-teal" /> Continue where you left off
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {inProgress.map((attempt) => (
                    <Card key={attempt.attemptId} className="p-5 flex flex-col justify-between space-y-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Badge variant="teal">In Progress</Badge>
                          <span className="text-xs text-foreground-muted">
                            Started {new Date(attempt.startedAtUtc).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                          </span>
                        </div>
                        <p className="font-brand font-bold text-sm text-foreground">{attempt.examTitle}</p>
                        <p className="text-xs text-foreground-muted">{attempt.totalQuestions} questions</p>
                      </div>
                      <div className="pt-2 border-t border-border">
                        <Link href={`/exam-session?attemptId=${attempt.attemptId}&mode=Exam`}>
                          <Button size="sm" className="w-full text-xs h-8 gap-1.5 bg-brand-navy hover:bg-brand-navyDeep text-white dark:bg-brand-teal">
                            <Play className="w-3.5 h-3.5 fill-white" />
                            <span>Resume Exam</span>
                          </Button>
                        </Link>
                      </div>
                    </Card>
                  ))}
                </div>
              </section>
            )}

            {completed.length > 0 && (
              <section aria-labelledby="recent-heading" className="space-y-4">
                <h2 id="recent-heading" className="font-brand text-base font-bold text-foreground flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-brand-teal" /> Recent completed attempts
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {completed.map((attempt) => (
                    <Card key={attempt.attemptId} className="p-5 flex flex-col justify-between space-y-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Badge variant="outline">Completed</Badge>
                          {attempt.scorePercentage !== undefined && attempt.scorePercentage !== null ? (
                            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                              {attempt.scorePercentage.toFixed(1)}%
                            </span>
                          ) : null}
                        </div>
                        <p className="font-brand font-bold text-sm text-foreground">{attempt.examTitle}</p>
                        <p className="text-xs text-foreground-muted">
                          {attempt.submittedAtUtc
                            ? `Submitted ${new Date(attempt.submittedAtUtc).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
                            : `${attempt.totalQuestions} questions`}
                        </p>
                      </div>
                      <div className="pt-2 border-t border-border">
                        <Link href={`/exam-session?attemptId=${attempt.attemptId}&mode=Review`}>
                          <Button
                            variant="outline"
                            size="sm"
                            className="w-full text-xs h-8 gap-1.5 rounded-md border border-brand-teal/40 bg-brand-teal/15 text-brand-tealDark shadow-2xs transition-all hover:bg-brand-teal/25 hover:border-brand-teal/70 hover:text-brand-tealDark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal focus-visible:ring-offset-2 dark:border-brand-teal/40 dark:bg-brand-teal/15 dark:text-teal-200 dark:hover:bg-brand-teal/25 dark:hover:border-brand-teal/70 dark:hover:text-teal-100"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Review Answers</span>
                          </Button>
                        </Link>
                      </div>
                    </Card>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </LearnerShell>
  );
}
