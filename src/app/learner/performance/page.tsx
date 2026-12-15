"use client";

import * as React from "react";
import Link from "next/link";
import { LearnerShell } from "@/components/layout/learner-shell";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { nurviaApi } from "@/lib/api-client";
import type { ExamAttemptSummaryDto } from "@/lib/api-types";
import { useAuth } from "@/components/auth/auth-provider";
import { fetchSubscriptionStatus } from "@/lib/subscriptions/client-status";
import {
  computePerformanceSummary,
  normalizeTrackLabel,
} from "@/lib/analytics/performance-analytics";
import {
  extractEntitledPathwaysFromStatus,
  filterAttemptsByEntitlements,
  type PerformancePathway,
} from "@/lib/analytics/performance-visibility";
import { ScoreProgressionChart } from "@/components/analytics/ScoreProgressionChart";
import { CategoryPerformanceChart } from "@/components/analytics/CategoryPerformanceChart";
import { AnswerBreakdownChart } from "@/components/analytics/AnswerBreakdownChart";
import { AttemptHistoryChart } from "@/components/analytics/AttemptHistoryChart";
import {
  Award,
  BarChart3,
  CheckCircle2,
  Compass,
  Sparkles,
  TrendingUp,
} from "lucide-react";

export default function PerformancePage() {
  const { status: authStatus } = useAuth();
  const [attempts, setAttempts] = React.useState<ExamAttemptSummaryDto[]>([]);
  const [entitledPathways, setEntitledPathways] = React.useState<PerformancePathway[]>([]);
  const [historyStatusFilter, setHistoryStatusFilter] = React.useState<"All" | "Completed" | "InProgress">("All");
  const [historySubjectFilter, setHistorySubjectFilter] = React.useState<string>("All");
  const [historyVisibleCount, setHistoryVisibleCount] = React.useState<number>(10);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (authStatus === "loading") return;
    let active = true;

    async function loadPerformanceAndPathway() {
      setLoading(true);
      setError(null);

      // 1. Resolve authoritative entitlements strictly from backend subscription status
      let resolvedPathways: PerformancePathway[] = [];
      if (authStatus === "authenticated") {
        try {
          const subStatus = await fetchSubscriptionStatus();
          resolvedPathways = extractEntitledPathwaysFromStatus(subStatus);
        } catch {
          // On transient failure, fall back to server-filtered attempts response
        }
      }

      if (!active) return;
      setEntitledPathways(resolvedPathways);

      try {
        const res = await fetch("/api/attempts/history?fetchAll=true&entitlementAware=true", {
          cache: "no-store",
        });
        const json = await res.json().catch(() => ({}));
        if (!active) return;
        if (res.ok && json?.success) {
          setAttempts(Array.isArray(json.data) ? json.data : []);
        } else {
          setError(json?.message || "Unable to load saved performance records.");
        }
      } catch {
        if (!active) return;
        const response = await nurviaApi.getAttemptHistory({ fetchAll: true });
        if (!active) return;
        if (response.success) {
          setAttempts(response.data || []);
        } else {
          setError(response.message || "Unable to load saved performance records.");
        }
      }
      setLoading(false);
    }

    void loadPerformanceAndPathway();
    return () => {
      active = false;
    };
  }, [authStatus]);

  const filteredAttempts = React.useMemo(
    () => filterAttemptsByEntitlements(attempts, entitledPathways),
    [attempts, entitledPathways]
  );

  const authoritativePathway: PerformancePathway | "BOTH" | null =
    entitledPathways.length === 2
      ? "BOTH"
      : entitledPathways.length === 1
        ? entitledPathways[0]
        : null;

  const summary = React.useMemo(
    () => computePerformanceSummary(filteredAttempts),
    [filteredAttempts]
  );

  const completed = React.useMemo(
    () =>
      filteredAttempts.filter(
        (attempt) =>
          ["Graded", "Submitted"].includes(attempt.status) &&
          typeof attempt.scorePercentage === "number"
      ),
    [filteredAttempts]
  );

  const availableHistorySubjects = React.useMemo(() => {
    const subjects = new Set<string>();
    for (const a of filteredAttempts) {
      if (a.subjectName && a.subjectName.trim()) {
        subjects.add(a.subjectName.trim());
      }
    }
    return Array.from(subjects).sort((a, b) => a.localeCompare(b));
  }, [filteredAttempts]);

  const attemptHistoryList = React.useMemo(() => {
    return [...filteredAttempts]
      .filter((a) => {
        if (historyStatusFilter === "Completed") {
          return a.status === "Graded" || a.status === "Submitted";
        }
        if (historyStatusFilter === "InProgress") {
          return a.status === "InProgress" || a.status === "Expired";
        }
        return true;
      })
      .filter((a) => {
        if (historySubjectFilter === "All") return true;
        return (a.subjectName || "").trim() === historySubjectFilter;
      })
      .sort((a, b) => {
        const tA = new Date(a.submittedAtUtc || a.startedAtUtc || 0).getTime();
        const tB = new Date(b.submittedAtUtc || b.startedAtUtc || 0).getTime();
        return tB - tA;
      });
  }, [filteredAttempts, historyStatusFilter, historySubjectFilter]);

  const formatDuration = (seconds?: number) => {
    if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 0) return null;
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
  };

  return (
    <LearnerShell>
      <div className="space-y-8">
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <Badge variant="teal">
              {authoritativePathway === "BOTH"
                ? "RN & LPN Performance Intelligence"
                : authoritativePathway === "PN_LPN"
                  ? "LPN Performance Intelligence"
                  : authoritativePathway === "RN"
                    ? "RN Performance Intelligence"
                    : "All Pathways Performance"}
            </Badge>
            <h1 className="font-brand text-2xl font-bold text-foreground sm:text-3xl">
              Clinical Performance &amp; Analytics
            </h1>
            <p className="max-w-2xl text-sm text-foreground-secondary">
              {authoritativePathway === "BOTH"
                ? "Showing performance across your entitled RN and LPN pathways."
                : authoritativePathway === "PN_LPN"
                  ? "Every score, pass rate, and domain metric below is scoped to your authoritative LPN subscription."
                  : authoritativePathway === "RN"
                    ? "Every score, pass rate, and domain metric below is scoped to your authoritative RN subscription."
                    : "Showing all your personal examination attempts and historical records across pathways."}
            </p>
          </div>

          <div
            data-testid="performance-pathway-badge"
            className="inline-flex items-center rounded-full border border-brand-teal/30 bg-brand-teal/10 px-3.5 py-1.5 text-xs font-semibold text-brand-teal"
          >
            {authoritativePathway === "BOTH"
              ? "RN & LPN Entitled"
              : authoritativePathway === "PN_LPN"
                ? "LPN Pathway"
                : authoritativePathway === "RN"
                  ? "RN Pathway"
                  : "All Pathways (Unsubscribed View)"}
          </div>
        </header>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"
          >
            {error}
          </p>
        )}

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i} className="h-28 animate-pulse p-5" />
            ))}
          </div>
        ) : (
          !error && (
            <>
              {/* Authoritative KPI Summary */}
              <section
                className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
                aria-label="Performance summary"
              >
                <Card className="p-5 space-y-1">
                  <div className="flex items-center justify-between text-xs text-foreground-secondary">
                    <span>Average Recorded Score</span>
                    <TrendingUp className="h-4 w-4 text-brand-teal" />
                  </div>
                  <p className="font-brand text-3xl font-bold text-foreground">
                    {summary.averageScore === null ? "—" : `${summary.averageScore}%`}
                  </p>
                  <p className="text-[11px] text-foreground-muted">
                    {summary.scoredAttempts > 0
                      ? `Across ${summary.scoredAttempts} graded attempt${summary.scoredAttempts > 1 ? "s" : ""}`
                      : "No graded attempts recorded yet"}
                  </p>
                </Card>

                <Card className="p-5 space-y-1">
                  <div className="flex items-center justify-between text-xs text-foreground-secondary">
                    <span>Pass Rate (≥75%)</span>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  </div>
                  <p className="font-brand text-3xl font-bold text-foreground">
                    {summary.passRate === null ? "—" : `${summary.passRate}%`}
                  </p>
                  <p className="text-[11px] text-foreground-muted">
                    {summary.passedCount} passed of {summary.scoredAttempts} scored
                  </p>
                </Card>

                <Card className="p-5 space-y-1">
                  <div className="flex items-center justify-between text-xs text-foreground-secondary">
                    <span>Highest Recorded Score</span>
                    <Award className="h-4 w-4 text-amber-500" />
                  </div>
                  <p className="font-brand text-3xl font-bold text-foreground">
                    {summary.bestScore === null ? "—" : `${summary.bestScore}%`}
                  </p>
                  <p className="text-[11px] text-foreground-muted">
                    Latest:{" "}
                    {summary.latestScore === null ? "—" : `${summary.latestScore}%`}
                  </p>
                </Card>

                <Card className="p-5 space-y-1">
                  <div className="flex items-center justify-between text-xs text-foreground-secondary">
                    <span>Submitted / Graded Exams</span>
                    <BarChart3 className="h-4 w-4 text-brand-teal" />
                  </div>
                  <p className="font-brand text-3xl font-bold text-foreground">
                    {summary.completedAttempts}
                  </p>
                  <p className="text-[11px] text-foreground-muted">
                    {summary.inProgressAttempts} active in progress
                  </p>
                </Card>
              </section>

              {/* Charts Grid */}
              <section className="grid gap-6 lg:grid-cols-2">
                <Card className="p-5 space-y-3">
                  <div>
                    <h2 className="font-brand text-base font-bold text-foreground">
                      Score Progression Over Time
                    </h2>
                    <p className="text-xs text-foreground-secondary">
                      Longitudinal score trajectory compared to the 75% benchmark.
                    </p>
                  </div>
                  <ScoreProgressionChart data={summary.progression} />
                </Card>

                <Card className="p-5 space-y-3">
                  <div>
                    <h2 className="font-brand text-base font-bold text-foreground">
                      Accuracy by Clinical Category / Subject
                    </h2>
                    <p className="text-xs text-foreground-secondary">
                      Sorted from lowest to highest average accuracy to highlight priority topics.
                    </p>
                  </div>
                  <CategoryPerformanceChart data={summary.byCategory} />
                </Card>

                <Card className="p-5 space-y-3 md:col-span-2">
                  <div>
                    <h2 className="font-brand text-base font-bold text-foreground">
                      Cumulative Question Outcomes
                    </h2>
                    <p className="text-xs text-foreground-secondary">
                      Total correct, incorrect, and unanswered items across graded attempts.
                    </p>
                  </div>
                  <AnswerBreakdownChart
                    correct={summary.totalCorrect}
                    wrong={summary.totalWrong}
                    unanswered={summary.totalUnanswered}
                  />
                </Card>
              </section>

              {/* Personalized Data-Driven Recommendations */}
              <section className="space-y-3">
                <div className="flex items-center gap-2">
                  <Compass className="h-5 w-5 text-brand-teal" />
                  <h2 className="font-brand text-xl font-bold text-foreground">
                    Personalized Study Recommendations
                  </h2>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  {summary.recommendations.map((rec) => (
                    <Card
                      key={rec.id}
                      className="p-5 flex flex-col justify-between gap-4 border-l-4 border-l-brand-teal"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          <Sparkles className="h-4 w-4 text-brand-teal shrink-0" />
                          <h3 className="font-semibold text-sm text-foreground">{rec.title}</h3>
                        </div>
                        <p className="text-xs leading-relaxed text-foreground-secondary">
                          {rec.description}
                        </p>
                      </div>
                      <Link href={rec.href}>
                        <Button variant="outline" size="sm" className="text-xs">
                          {rec.actionLabel}
                        </Button>
                      </Link>
                    </Card>
                  ))}
                </div>
              </section>

              {/* Attempt History (All Recorded Attempts, Newest First) */}
              <section
                id="attempt-history"
                data-testid="performance-attempt-history"
                className="space-y-3"
                aria-label="Attempt History"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="font-brand text-xl font-bold text-foreground">
                      Attempt History
                    </h2>
                    <p className="text-xs text-foreground-secondary">
                      Chronological record of your examinations and study attempts, newest first.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-lg border border-border bg-surface p-0.5 text-xs">
                      {(["All", "Completed", "InProgress"] as const).map((statusOpt) => (
                        <button
                          key={statusOpt}
                          type="button"
                          onClick={() => {
                            setHistoryStatusFilter(statusOpt);
                            setHistoryVisibleCount(10);
                          }}
                          className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                            historyStatusFilter === statusOpt
                              ? "bg-[#0A6265] text-white"
                              : "text-foreground-secondary hover:text-foreground"
                          }`}
                        >
                          {statusOpt === "InProgress" ? "In Progress" : statusOpt}
                        </button>
                      ))}
                    </div>

                    {availableHistorySubjects.length > 0 && (
                      <select
                        aria-label="Filter attempt history by subject"
                        value={historySubjectFilter}
                        onChange={(e) => {
                          setHistorySubjectFilter(e.target.value);
                          setHistoryVisibleCount(10);
                        }}
                        className="h-8 rounded-lg border border-border bg-surface px-2.5 text-xs text-foreground"
                      >
                        <option value="All">All Subjects</option>
                        {availableHistorySubjects.map((subj) => (
                          <option key={subj} value={subj}>
                            {subj}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>

                <AttemptHistoryChart attempts={attemptHistoryList} />

                {attemptHistoryList.length === 0 ? (
                  <Card className="p-6 text-center space-y-2">
                    <p className="font-semibold text-sm text-foreground">No attempt history recorded yet.</p>
                    <p className="text-xs text-foreground-secondary">
                      Start an examination in Exam Mode or Tutor Mode to build your performance history.
                    </p>
                    <div className="pt-1">
                      <Link href="/learner/exams">
                        <Button size="sm" className="bg-[#0A6265] hover:bg-[#193B42] text-white text-xs">
                          Browse Examinations
                        </Button>
                      </Link>
                    </div>
                  </Card>
                ) : (
                  <div className="space-y-2.5">
                    {attemptHistoryList.slice(0, historyVisibleCount).map((attempt) => {
                      const isCompleted = attempt.status === "Graded" || attempt.status === "Submitted";
                      const durationLabel = formatDuration(attempt.timeSpentSeconds);
                      const dateIso = attempt.submittedAtUtc || attempt.startedAtUtc;
                      const pathwayDisplay =
                        attempt.pathway === "PN_LPN" || attempt.pathway === "PN_Exit"
                          ? "LPN"
                          : attempt.pathway === "RN" || attempt.pathway === "RN_Exit"
                            ? "RN"
                            : normalizeTrackLabel(attempt.pathway, attempt.examTitle);

                      return (
                        <Card
                          key={attempt.attemptId}
                          data-testid="attempt-history-row"
                          className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-border/80"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-sm text-foreground break-words">
                                {attempt.examTitle}
                              </span>
                              <Badge variant="outline" className="text-[10px]">
                                {pathwayDisplay}
                              </Badge>
                              {attempt.subjectName && (
                                <Badge variant="outline" className="text-[10px]">
                                  {attempt.subjectName}
                                </Badge>
                              )}
                              <Badge
                                variant="outline"
                                className={
                                  isCompleted
                                    ? "text-[10px] border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                    : "text-[10px] border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                                }
                              >
                                {attempt.status === "InProgress" ? "In Progress" : attempt.status}
                              </Badge>
                              {attempt.passed === true && (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] border-emerald-600/40 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200"
                                >
                                  Passed
                                </Badge>
                              )}
                              {attempt.passed === false && (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                                >
                                  Below Pass Mark
                                </Badge>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-foreground-muted">
                              <span>
                                {dateIso ? new Date(dateIso).toLocaleString() : "Date unavailable"}
                              </span>
                              {typeof attempt.totalAnswered === "number" && (
                                <span>
                                  Answered: {attempt.totalAnswered}
                                  {attempt.totalQuestions > 0 ? ` / ${attempt.totalQuestions}` : ""}
                                </span>
                              )}
                              {typeof attempt.scorePercentage === "number" && (
                                <span className="font-semibold text-foreground">
                                  Score: {attempt.scorePercentage}%
                                </span>
                              )}
                              {durationLabel && <span>Time: {durationLabel}</span>}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            {attempt.status === "InProgress" && (
                              <Link
                                href={`/exam-session?attemptId=${encodeURIComponent(attempt.attemptId)}&examId=${encodeURIComponent(attempt.examId)}`}
                              >
                                <Button size="sm" className="h-8 text-xs bg-[#0A6265] hover:bg-[#193B42] text-white">
                                  Resume
                                </Button>
                              </Link>
                            )}
                            {attempt.canReview && (
                              <Link
                                href={`/exam-session?attemptId=${encodeURIComponent(attempt.attemptId)}&mode=Review`}
                              >
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-8 text-xs border-blue-600/35 bg-blue-500/10 text-blue-800 hover:bg-blue-500/20 dark:border-blue-400/35 dark:bg-blue-500/15 dark:text-blue-200"
                                >
                                  Review
                                </Button>
                              </Link>
                            )}
                            <Link href={`/learner/attempts/${encodeURIComponent(attempt.attemptId)}`}>
                              <Button variant="outline" size="sm" className="h-8 text-xs">
                                Details
                              </Button>
                            </Link>
                          </div>
                        </Card>
                      );
                    })}

                    {attemptHistoryList.length > historyVisibleCount && (
                      <div className="pt-2 text-center">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setHistoryVisibleCount((c) => c + 10)}
                          className="text-xs"
                        >
                          Load More Attempts ({attemptHistoryList.length - historyVisibleCount} remaining)
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* Attempt Breakdown Table */}
              <section className="space-y-3">
                <h2 className="font-brand text-xl font-bold text-foreground">
                  Score by Submitted Attempt
                </h2>
                {completed.length ? (
                  <div className="space-y-4">
                    {completed.map((attempt) => {
                      const score = Math.max(0, Math.min(100, attempt.scorePercentage || 0));
                      return (
                        <Card key={attempt.attemptId} className="space-y-3 p-5">
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <h3 className="font-semibold text-foreground">{attempt.examTitle}</h3>
                              <p className="mt-1 text-xs text-foreground-muted">
                                {normalizeTrackLabel(attempt.pathway, attempt.examTitle)} ·{" "}
                                {attempt.submittedAtUtc
                                  ? new Date(attempt.submittedAtUtc).toLocaleString()
                                  : "Submission date recorded"}
                              </p>
                            </div>
                            <span className="shrink-0 font-bold text-foreground">{score}%</span>
                          </div>
                          <div
                            className="h-3 overflow-hidden rounded-full bg-surface-muted"
                            role="img"
                            aria-label={`${attempt.examTitle}: ${score} percent score`}
                          >
                            <div
                              className="h-full rounded-full bg-brand-teal"
                              style={{ width: `${score}%` }}
                            />
                          </div>
                          <p className="text-xs text-foreground-secondary">
                            {score}% across {attempt.totalQuestions} questions.
                            {attempt.passed === true
                              ? " Passed."
                              : attempt.passed === false
                                ? " Did not meet the exam's configured passing score."
                                : ""}
                          </p>
                          <Link
                            href={`/learner/attempts/${encodeURIComponent(attempt.attemptId)}`}
                            className="inline-block text-sm font-semibold text-brand-teal hover:underline"
                          >
                            View result and review
                          </Link>
                        </Card>
                      );
                    })}
                  </div>
                ) : (
                  <Card className="p-6">
                    <p className="font-semibold text-foreground">No submitted results yet.</p>
                    <p className="mt-1 text-sm text-foreground-secondary">
                      Once you submit an exam, its saved score will appear here.
                    </p>
                    <Link
                      href="/learner/exams"
                      className="mt-4 inline-block text-sm font-semibold text-brand-teal hover:underline"
                    >
                      Choose an exam
                    </Link>
                  </Card>
                )}
              </section>
            </>
          )
        )}
      </div>
    </LearnerShell>
  );
}
