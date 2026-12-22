import type { ExamAttemptSummaryDto } from "@/lib/api-types";

export interface AttemptHistoryPoint {
  attemptId: string;
  label: string;
  fullDate: string;
  examTitle: string;
  status: string;
  totalQuestions: number;
  questionsAnswered: number;
  correctAnswers: number;
  incorrectAnswers: number;
  unansweredQuestions: number;
  completionRate: number;
  scorePercentage: number | null;
}

export function buildAttemptHistorySeries(attempts: ExamAttemptSummaryDto[]): {
  points: AttemptHistoryPoint[];
  totals: {
    examinationsAttempted: number;
    questionsAnswered: number;
    totalQuestionsAvailable: number;
    correctAnswers: number;
    incorrectAnswers: number;
    completionRate: number;
  };
} {
  // Deduplicate by attemptId so reopened attempts are never double-counted.
  const uniqueMap = new Map<string, ExamAttemptSummaryDto>();
  for (const a of attempts) {
    if (a?.attemptId && !uniqueMap.has(a.attemptId)) {
      uniqueMap.set(a.attemptId, a);
    }
  }

  const ordered = Array.from(uniqueMap.values()).sort((a, b) => {
    const tA = new Date(a.submittedAtUtc || a.startedAtUtc || 0).getTime();
    const tB = new Date(b.submittedAtUtc || b.startedAtUtc || 0).getTime();
    return tA - tB;
  });

  let sumAnswered = 0;
  let sumAvailable = 0;
  let sumCorrect = 0;
  let sumIncorrect = 0;

  const points: AttemptHistoryPoint[] = ordered.map((a) => {
    const rawDate = a.submittedAtUtc || a.startedAtUtc;
    const d = rawDate ? new Date(rawDate) : null;
    const validDate = d && !Number.isNaN(d.getTime()) ? d : null;
    const label = validDate
      ? validDate.toLocaleDateString(undefined, { month: "short", day: "numeric" })
      : "Attempt";
    const fullDate = validDate ? validDate.toLocaleString() : "Date unavailable";

    const totalQuestions = Math.max(0, Number(a.totalQuestions) || 0);
    const hasExplicitCounts =
      typeof a.totalCorrect === "number" && typeof a.totalWrong === "number";
    const derivedAnswered =
      typeof a.totalAnswered === "number"
        ? Math.max(0, a.totalAnswered)
        : hasExplicitCounts
          ? Math.max(0, Number(a.totalCorrect) || 0) + Math.max(0, Number(a.totalWrong) || 0)
          : totalQuestions;
    const questionsAnswered =
      totalQuestions > 0 ? Math.min(totalQuestions, derivedAnswered) : derivedAnswered;
    let correctAnswers = Math.max(0, Number(a.totalCorrect) || 0);
    let incorrectAnswers = Math.max(0, Number(a.totalWrong) || 0);
    if (!hasExplicitCounts && questionsAnswered > 0 && typeof a.scorePercentage === "number") {
      const approxCorrect = Math.round((a.scorePercentage / 100) * questionsAnswered);
      correctAnswers = Math.min(approxCorrect, questionsAnswered);
      incorrectAnswers = Math.max(0, questionsAnswered - correctAnswers);
    }
    const unansweredQuestions = Math.max(0, totalQuestions - questionsAnswered);
    const completionRate =
      totalQuestions > 0 ? Math.round((questionsAnswered / totalQuestions) * 100) : 0;

    sumAnswered += questionsAnswered;
    sumAvailable += totalQuestions;
    sumCorrect += correctAnswers;
    sumIncorrect += incorrectAnswers;

    return {
      attemptId: a.attemptId,
      label,
      fullDate,
      examTitle: a.examTitle || "Examination",
      status: a.status,
      totalQuestions,
      questionsAnswered,
      correctAnswers,
      incorrectAnswers,
      unansweredQuestions,
      completionRate,
      scorePercentage: typeof a.scorePercentage === "number" ? Math.round(a.scorePercentage) : null,
    };
  });

  const overallCompletion =
    sumAvailable > 0 ? Math.round((sumAnswered / sumAvailable) * 100) : 0;

  return {
    points,
    totals: {
      examinationsAttempted: points.length,
      questionsAnswered: sumAnswered,
      totalQuestionsAvailable: sumAvailable,
      correctAnswers: sumCorrect,
      incorrectAnswers: sumIncorrect,
      completionRate: overallCompletion,
    },
  };
}
