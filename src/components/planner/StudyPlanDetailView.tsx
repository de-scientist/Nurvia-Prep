"use client";

import * as React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  computeDayProgress,
  computeStudyPlanProgress,
  isActivityMissed,
} from "@/lib/planner/study-plan-generator";
import type {
  StudyActivityStatus,
  StudyActivityType,
  StudyPlanActivity,
  StudyPlanDay,
  StudyPlanRecord,
} from "@/lib/planner/study-plan-types";
import {
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Circle,
  Clock,
  Coffee,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Target,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface StudyPlanDetailViewProps {
  plan: StudyPlanRecord;
  onToggleActivity: (dayId: string, activityId: string, nextStatus: StudyActivityStatus) => void;
  onRescheduleActivity: (fromDayId: string, activityId: string, toDateStr?: string) => void;
  onAddActivity: (
    dayId: string,
    input: {
      title: string;
      activityType: StudyActivityType;
      subject: string;
      durationMinutes: number;
    }
  ) => void;
  onRemoveActivity: (dayId: string, activityId: string) => void;
  onTogglePause: () => void;
  onDeletePlan: () => void;
}

function getActivityTypeStyles(type: StudyActivityType) {
  switch (type) {
    case "learning":
      return {
        label: "Learning",
        badgeClass: "border-[#0A6265]/30 bg-[#D6E9E3]/60 text-[#0A6265] dark:bg-teal-950/50 dark:text-teal-200",
        Icon: BookOpen,
      };
    case "practice":
      return {
        label: "Practice Assessment",
        badgeClass: "border-[#C58B43]/40 bg-[#F5EDE2] text-[#7A521E] dark:bg-amber-950/40 dark:text-amber-200",
        Icon: Target,
      };
    case "revision":
      return {
        label: "Revision",
        badgeClass: "border-[#193B42]/30 bg-[#F1F6F4] text-[#193B42] dark:bg-slate-800 dark:text-slate-200",
        Icon: RefreshCw,
      };
    case "rest":
      return {
        label: "Rest Day",
        badgeClass: "border-[#C58B43]/35 bg-[#F5EDE2]/80 text-[#7A521E] dark:bg-amber-950/30 dark:text-amber-200",
        Icon: Coffee,
      };
  }
}

export function StudyPlanDetailView({
  plan,
  onToggleActivity,
  onRescheduleActivity,
  onAddActivity,
  onRemoveActivity,
  onTogglePause,
  onDeletePlan,
}: StudyPlanDetailViewProps) {
  const [selectedWeek, setSelectedWeek] = React.useState<number>(1);
  const [addingToDayId, setAddingToDayId] = React.useState<string | null>(null);
  const [newActTitle, setNewActTitle] = React.useState("");
  const [newActType, setNewActType] = React.useState<StudyActivityType>("learning");
  const [newActDuration, setNewActDuration] = React.useState("30");
  const [rescheduleTarget, setRescheduleTarget] = React.useState<{
    dayId: string;
    activityId: string;
    dateStr: string;
  } | null>(null);

  React.useEffect(() => {
    setSelectedWeek(1);
    setAddingToDayId(null);
    setRescheduleTarget(null);
  }, [plan.id]);

  const progress = React.useMemo(() => computeStudyPlanProgress(plan), [plan]);
  const activeWeek =
    plan.weeks.find((w) => w.weekNumber === selectedWeek) ?? plan.weeks[0] ?? null;

  const handleAddSubmit = (day: StudyPlanDay) => {
    if (!newActTitle.trim()) return;
    onAddActivity(day.id, {
      title: newActTitle.trim(),
      activityType: newActType,
      subject: day.studyFocus !== "Rest" ? day.studyFocus : plan.config.subjects[0] || "Nursing",
      durationMinutes: Number(newActDuration) || 30,
    });
    setNewActTitle("");
    setAddingToDayId(null);
  };

  return (
    <div className="space-y-4" data-testid="study-plan-detail">
      {/* Plan Overview Card */}
      <Card className="border-brand-teal/25 bg-surface shadow-xs">
        <CardHeader className="pb-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="teal">{plan.config.programme}</Badge>
                <Badge variant={plan.status === "paused" ? "outline" : "success"}>
                  {plan.status === "paused" ? "Paused" : "Active"}
                </Badge>
                <Badge variant="outline">
                  {plan.source === "ai-assisted" ? "AI-Assisted" : "Manual Setup"}
                </Badge>
                {plan.config.targetExamDate && (
                  <Badge variant="outline">Target Exam: {plan.config.targetExamDate}</Badge>
                )}
              </div>
              <CardTitle className="font-brand text-xl font-bold text-foreground">
                {plan.config.title}
              </CardTitle>
              <p className="text-xs text-foreground-secondary">
                {plan.config.subjects.join(" · ")} · {plan.config.durationWeeks} week
                {plan.config.durationWeeks === 1 ? "" : "s"} · {plan.config.dailyStudyMinutes} min/day
                {plan.config.restDays.length > 0
                  ? ` · Rest: ${plan.config.restDays.join(", ")}`
                  : ""}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={onTogglePause}>
                {plan.status === "paused" ? (
                  <>
                    <Play className="w-3.5 h-3.5 mr-1.5" />
                    Resume Plan
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5 mr-1.5" />
                    Pause Plan
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onDeletePlan}
                className="text-rose-600 hover:text-rose-700 hover:border-rose-300"
              >
                <Trash2 className="w-3.5 h-3.5 mr-1" />
                Delete Plan
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-0 space-y-3">
          {/* Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-foreground">Overall Plan Progress</span>
              <span className="font-bold text-brand-teal">{progress.completionPercentage}%</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-[#F1F6F4] dark:bg-surface-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-brand-teal transition-all duration-300"
                style={{ width: `${progress.completionPercentage}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="rounded-lg border border-border bg-background p-2.5">
              <div className="text-foreground-secondary">Completed</div>
              <div className="text-lg font-bold text-emerald-600">{progress.completedActivities}</div>
            </div>
            <div className="rounded-lg border border-border bg-background p-2.5">
              <div className="text-foreground-secondary">Pending</div>
              <div className="text-lg font-bold text-brand-teal">{progress.pendingActivities}</div>
            </div>
            <div className="rounded-lg border border-border bg-background p-2.5">
              <div className="text-foreground-secondary">Missed (Reschedulable)</div>
              <div className="text-lg font-bold text-amber-600">{progress.missedActivities}</div>
            </div>
            <div className="rounded-lg border border-[#C58B43]/30 bg-[#F5EDE2]/50 dark:bg-amber-950/20 p-2.5">
              <div className="text-foreground-secondary">Rest Days</div>
              <div className="text-lg font-bold text-[#7A521E] dark:text-amber-200">
                {progress.restDaysCount}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Week Tabs */}
      {plan.weeks.length > 0 && (
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Study plan weeks">
          {plan.weeks.map((week) => (
            <button
              key={week.weekNumber}
              type="button"
              role="tab"
              aria-selected={activeWeek?.weekNumber === week.weekNumber}
              onClick={() => setSelectedWeek(week.weekNumber)}
              className={cn(
                "px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors",
                activeWeek?.weekNumber === week.weekNumber
                  ? "bg-brand-teal text-white border-brand-teal"
                  : "bg-surface text-foreground-secondary border-border hover:border-brand-teal/40"
              )}
            >
              Week {week.weekNumber}
            </button>
          ))}
        </div>
      )}

      {/* Selected Week Daily Cards */}
      {activeWeek && (
        <div className="space-y-3">
          <h3 className="font-brand text-base font-bold text-foreground">{activeWeek.title}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {activeWeek.days.map((day) => {
              const dayProg = computeDayProgress(day);
              return (
                <Card
                  key={day.id}
                  data-testid={`study-day-${day.dateStr}`}
                  className={cn(
                    "border transition-colors",
                    day.isRestDay
                      ? "border-[#C58B43]/40 bg-[#F5EDE2]/45 dark:bg-amber-950/15"
                      : "border-border bg-surface"
                  )}
                >
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-brand font-bold text-sm text-foreground">
                            {day.dayOfWeek}
                          </span>
                          <span className="text-xs text-foreground-muted">{day.dateStr}</span>
                        </div>
                        <p className="text-xs font-semibold text-brand-tealDark dark:text-teal-300 mt-0.5">
                          {day.isRestDay ? day.restReason || "Rest & Recovery" : day.studyFocus}
                        </p>
                      </div>

                      {day.isRestDay ? (
                        <Badge className="bg-[#F5EDE2] text-[#7A521E] border-[#C58B43]/40 text-[10px]">
                          Rest Day
                        </Badge>
                      ) : (
                        <span className="text-[11px] font-semibold text-foreground-secondary">
                          {dayProg.completed}/{dayProg.total} done ({dayProg.percentage}%)
                        </span>
                      )}
                    </div>

                    {!day.isRestDay && (
                      <div className="space-y-2">
                        {day.activities.map((act: StudyPlanActivity) => {
                          const missed = isActivityMissed(act, day);
                          const completed = act.status === "completed";
                          const style = getActivityTypeStyles(act.activityType);
                          const TypeIcon = style.Icon;
                          const isRescheduling =
                            rescheduleTarget?.dayId === day.id &&
                            rescheduleTarget?.activityId === act.id;

                          return (
                            <div
                              key={act.id}
                              className={cn(
                                "rounded-lg border p-2.5 space-y-2 transition-colors",
                                completed
                                  ? "border-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-950/20"
                                  : missed
                                    ? "border-amber-500/45 bg-amber-50/50 dark:bg-amber-950/25"
                                    : "border-border bg-background"
                              )}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onToggleActivity(
                                      day.id,
                                      act.id,
                                      completed ? "pending" : "completed"
                                    )
                                  }
                                  className="flex items-start gap-2 text-left min-w-0 flex-1"
                                >
                                  {completed ? (
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                  ) : (
                                    <Circle className="w-4 h-4 text-brand-teal shrink-0 mt-0.5" />
                                  )}
                                  <div className="min-w-0">
                                    <div
                                      className={cn(
                                        "text-xs font-semibold break-words",
                                        completed
                                          ? "line-through text-foreground-muted"
                                          : "text-foreground"
                                      )}
                                    >
                                      {act.title}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                      <span
                                        className={cn(
                                          "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                                          style.badgeClass
                                        )}
                                      >
                                        <TypeIcon className="w-2.5 h-2.5" />
                                        {style.label}
                                      </span>
                                      <span className="inline-flex items-center gap-1 text-[10px] text-foreground-muted">
                                        <Clock className="w-2.5 h-2.5" />
                                        {act.durationMinutes} min
                                      </span>
                                      {missed && (
                                        <Badge variant="warning" className="text-[10px]">
                                          Missed
                                        </Badge>
                                      )}
                                    </div>
                                    {act.notes && (
                                      <p className="text-[10px] text-foreground-muted mt-1">
                                        {act.notes}
                                      </p>
                                    )}
                                  </div>
                                </button>

                                <div className="flex items-center gap-1 shrink-0">
                                  {!completed && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setRescheduleTarget(
                                          isRescheduling
                                            ? null
                                            : {
                                                dayId: day.id,
                                                activityId: act.id,
                                                dateStr: day.dateStr,
                                              }
                                        )
                                      }
                                      title="Reschedule activity"
                                      aria-label={`Reschedule ${act.title}`}
                                      className="p-1 rounded text-foreground-muted hover:text-brand-teal hover:bg-surface-muted"
                                    >
                                      <CalendarClock className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => onRemoveActivity(day.id, act.id)}
                                    title="Remove activity"
                                    aria-label={`Remove ${act.title}`}
                                    className="p-1 rounded text-foreground-muted hover:text-rose-600 hover:bg-surface-muted"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              {isRescheduling && (
                                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-border/60">
                                  <Input
                                    type="date"
                                    value={rescheduleTarget.dateStr}
                                    onChange={(e) =>
                                      setRescheduleTarget((prev) =>
                                        prev ? { ...prev, dateStr: e.target.value } : null
                                      )
                                    }
                                    className="h-7 w-36 text-[11px]"
                                  />
                                  <Button
                                    type="button"
                                    size="sm"
                                    className="h-7 text-[11px] bg-brand-teal text-white"
                                    onClick={() => {
                                      onRescheduleActivity(
                                        day.id,
                                        act.id,
                                        rescheduleTarget.dateStr
                                      );
                                      setRescheduleTarget(null);
                                    }}
                                  >
                                    Move
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-[11px]"
                                    onClick={() => {
                                      onRescheduleActivity(day.id, act.id);
                                      setRescheduleTarget(null);
                                    }}
                                  >
                                    Next Study Day
                                  </Button>
                                </div>
                              )}
                            </div>
                          );
                        })}

                        {addingToDayId === day.id ? (
                          <div className="rounded-lg border border-brand-teal/30 bg-background p-2.5 space-y-2">
                            <Input
                              value={newActTitle}
                              onChange={(e) => setNewActTitle(e.target.value)}
                              placeholder="Activity title (e.g. Review ECG rhythms)"
                              className="h-8 text-xs"
                            />
                            <div className="flex flex-wrap items-center gap-2">
                              <select
                                value={newActType}
                                onChange={(e) =>
                                  setNewActType(e.target.value as StudyActivityType)
                                }
                                className="h-8 rounded-md border border-border bg-background px-2 text-xs"
                              >
                                <option value="learning">Learning</option>
                                <option value="practice">Practice</option>
                                <option value="revision">Revision</option>
                              </select>
                              <Input
                                type="number"
                                min={5}
                                max={240}
                                value={newActDuration}
                                onChange={(e) => setNewActDuration(e.target.value)}
                                className="h-8 w-20 text-xs"
                              />
                              <Button
                                type="button"
                                size="sm"
                                className="h-8 text-xs bg-brand-teal text-white"
                                onClick={() => handleAddSubmit(day)}
                              >
                                Add
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="h-8 text-xs"
                                onClick={() => setAddingToDayId(null)}
                              >
                                Cancel
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setAddingToDayId(day.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-teal hover:underline pt-1"
                          >
                            <Plus className="w-3 h-3" />
                            Add activity
                          </button>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
