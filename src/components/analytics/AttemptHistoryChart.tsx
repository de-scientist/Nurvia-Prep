"use client";

import * as React from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ExamAttemptSummaryDto } from "@/lib/api-types";
import {
  buildAttemptHistorySeries,
  type AttemptHistoryPoint,
} from "@/lib/analytics/attempt-history-series";
import { CheckCircle2, ClipboardCheck, HelpCircle, XCircle } from "lucide-react";

export { buildAttemptHistorySeries, type AttemptHistoryPoint };

interface AttemptHistoryChartProps {
  attempts: ExamAttemptSummaryDto[];
}

export function AttemptHistoryChart({ attempts }: AttemptHistoryChartProps) {
  const { points, totals } = React.useMemo(
    () => buildAttemptHistorySeries(attempts),
    [attempts]
  );

  if (points.length === 0) {
    return (
      <div
        data-testid="attempt-history-empty"
        className="rounded-xl border border-dashed border-border bg-surface-muted/30 p-6 text-center text-xs text-foreground-secondary"
      >
        No examination attempts recorded for the current filter. Start an examination to track your activity and performance trends.
      </div>
    );
  }

  return (
    <div
      data-testid="attempt-history-analytics"
      className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-4 shadow-xs"
    >
      {/* Authoritative Attempt Activity Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-xl border border-[#0A6265]/20 bg-[#F1F6F4] dark:bg-[#193B42]/40 p-3 space-y-0.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#193B42] dark:text-[#D6E9E3]">
            <ClipboardCheck className="h-3.5 w-3.5 text-[#0A6265] dark:text-teal-300" />
            <span>Examinations</span>
          </div>
          <div className="font-brand text-xl font-bold text-[#193B42] dark:text-[#F1F6F4]">
            {totals.examinationsAttempted}
          </div>
          <div className="text-[10px] text-foreground-muted">
            {totals.completionRate}% avg completion
          </div>
        </div>

        <div className="rounded-xl border border-border bg-background p-3 space-y-0.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-foreground-secondary">
            <HelpCircle className="h-3.5 w-3.5 text-[#0A6265]" />
            <span>Answered</span>
          </div>
          <div className="font-brand text-xl font-bold text-foreground">
            {totals.questionsAnswered}
          </div>
          <div className="text-[10px] text-foreground-muted">
            of {totals.totalQuestionsAvailable} available
          </div>
        </div>

        <div className="rounded-xl border border-emerald-500/25 bg-emerald-50/60 dark:bg-emerald-950/25 p-3 space-y-0.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Correct</span>
          </div>
          <div className="font-brand text-xl font-bold text-emerald-700 dark:text-emerald-300">
            {totals.correctAnswers}
          </div>
          <div className="text-[10px] text-foreground-muted">Verified items</div>
        </div>

        <div className="rounded-xl border border-[#C58B43]/30 bg-[#F5EDE2]/70 dark:bg-amber-950/25 p-3 space-y-0.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#193B42] dark:text-amber-200">
            <XCircle className="h-3.5 w-3.5 text-[#C58B43]" />
            <span>Incorrect</span>
          </div>
          <div className="font-brand text-xl font-bold text-[#193B42] dark:text-amber-300">
            {totals.incorrectAnswers}
          </div>
          <div className="text-[10px] text-foreground-muted">Excluding unanswered</div>
        </div>
      </div>

      {/* Responsive Activity & Performance Chart */}
      <div className="h-64 sm:h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={points}
            margin={{ top: 10, right: 8, left: -16, bottom: 4 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10, fill: "#64748B" }}
              interval="preserveStartEnd"
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              yAxisId="questions"
              allowDecimals={false}
              tick={{ fontSize: 10, fill: "#64748B" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              yAxisId="score"
              orientation="right"
              domain={[0, 100]}
              unit="%"
              tick={{ fontSize: 10, fill: "#C58B43" }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const pt = payload[0].payload as AttemptHistoryPoint;
                return (
                  <div className="rounded-xl border border-border bg-surface p-3 shadow-lg text-xs space-y-1 max-w-xs">
                    <p className="font-bold text-foreground line-clamp-2">{pt.examTitle}</p>
                    <p className="text-[11px] text-foreground-muted">
                      {pt.status} · {pt.fullDate}
                    </p>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 pt-1 text-[11px]">
                      <span className="text-foreground-secondary">
                        Answered: <strong>{pt.questionsAnswered}/{pt.totalQuestions}</strong>
                      </span>
                      <span className="text-foreground-secondary">
                        Progress: <strong>{pt.completionRate}%</strong>
                      </span>
                      <span className="text-[#0A6265] dark:text-teal-300 font-semibold">
                        Correct: {pt.correctAnswers}
                      </span>
                      <span className="text-rose-600 dark:text-rose-400 font-semibold">
                        Incorrect: {pt.incorrectAnswers}
                      </span>
                      {pt.scorePercentage !== null && (
                        <span className="col-span-2 text-[#C58B43] font-bold pt-0.5">
                          Score: {pt.scorePercentage}%
                        </span>
                      )}
                    </div>
                  </div>
                );
              }}
            />
            <Legend wrapperStyle={{ fontSize: "11px" }} />
            <Bar
              yAxisId="questions"
              dataKey="correctAnswers"
              name="Correct"
              stackId="outcomes"
              fill="#0A6265"
              radius={[0, 0, 0, 0]}
              maxBarSize={28}
            />
            <Bar
              yAxisId="questions"
              dataKey="incorrectAnswers"
              name="Incorrect"
              stackId="outcomes"
              fill="#C58B43"
              radius={[0, 0, 0, 0]}
              maxBarSize={28}
            />
            <Bar
              yAxisId="questions"
              dataKey="unansweredQuestions"
              name="Unanswered"
              stackId="outcomes"
              fill="#D6E9E3"
              radius={[4, 4, 0, 0]}
              maxBarSize={28}
            />
            <Line
              yAxisId="score"
              type="monotone"
              dataKey="scorePercentage"
              name="Score %"
              stroke="#193B42"
              strokeWidth={2}
              dot={{ r: 3, fill: "#193B42" }}
              connectNulls
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
