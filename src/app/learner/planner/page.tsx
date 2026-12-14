"use client";

import * as React from "react";
import Link from "next/link";
import { LearnerShell } from "@/components/layout/learner-shell";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Clock,
  CheckCircle2,
  Circle,
  Plus,
  Trash2,
  Pencil,
  CalendarClock,
  AlertTriangle,
  HardDrive,
} from "lucide-react";
import { nurviaApi } from "@/lib/api-client";
import type { ExamDto } from "@/lib/api-types";
import { useAuth } from "@/components/auth/auth-provider";
import { getAuthAccountKey } from "@/lib/auth/verification-state";
import {
  addStudyPlanActivity,
  classifyPlannerTask,
  createLocalPlannerTask,
  deleteLocalPlannerTask,
  deleteLocalStudyPlan,
  isPlannerFeatureUnprovisioned,
  listLocalPlannerTasks,
  listLocalStudyPlans,
  removeStudyPlanActivity,
  rescheduleStudyPlanActivity,
  saveLocalStudyPlan,
  sortPlannerTasks,
  toggleStudyPlanPause,
  updateLocalPlannerTask,
  updateStudyPlanActivityStatus,
  type LocalPlannerTask,
  type StudyActivityStatus,
  type StudyActivityType,
  type StudyPlanRecord,
} from "@/lib/planner/local-planner-store";
import { StudyPlanWizard } from "@/components/planner/StudyPlanWizard";
import { StudyPlanDetailView } from "@/components/planner/StudyPlanDetailView";
import { useAiTutor } from "@/components/ai-tutor/AiTutorContext";
import { Sparkles } from "lucide-react";

type PlannerTab = "all" | "upcoming" | "overdue" | "completed";

export default function StudyPlannerPage() {
  const { status: authStatus, user } = useAuth();
  const { setFloatingOpen, sendMessage: sendAiMessage } = useAiTutor();
  const userKey = getAuthAccountKey(user);
  const learnerPathway =
    (user as { pathway?: string | null } | null)?.pathway ?? user?.dashboardName ?? null;
  const defaultProgramme =
    learnerPathway && (learnerPathway.includes("LPN") || learnerPathway.includes("PN"))
      ? "LPN"
      : "RN";

  const [studyPlans, setStudyPlans] = React.useState<StudyPlanRecord[]>([]);
  const [selectedPlanId, setSelectedPlanId] = React.useState<string | null>(null);
  const [showPlanWizard, setShowPlanWizard] = React.useState(false);

  const [tasks, setTasks] = React.useState<LocalPlannerTask[]>([]);
  const [exams, setExams] = React.useState<ExamDto[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [storageMode, setStorageMode] = React.useState<"checking" | "backend" | "local">("checking");
  const [apiState, setApiState] = React.useState<"ready" | "unauthorized" | "unavailable" | "error">("ready");

  const [activeTab, setActiveTab] = React.useState<PlannerTab>("all");
  const [editingTaskId, setEditingTaskId] = React.useState<string | null>(null);

  const [title, setTitle] = React.useState("");
  const [scheduledDate, setScheduledDate] = React.useState(() => new Date().toISOString().slice(0, 16));
  const [durationMinutes, setDurationMinutes] = React.useState("30");
  const [subject, setSubject] = React.useState("");
  const [selectedExamId, setSelectedExamId] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  // Isolate in-memory state when account changes or logs out
  React.useEffect(() => {
    setTasks([]);
    setStudyPlans([]);
    setSelectedPlanId(null);
    setShowPlanWizard(false);
    setError(null);
    setNotice(null);
    setEditingTaskId(null);
    setStorageMode("checking");
  }, [userKey]);

  const loadData = React.useCallback(async () => {
    if (authStatus === "loading") return;

    setLoading(true);
    setError(null);
    setNotice(null);

    if (authStatus !== "authenticated" || !userKey) {
      setTasks([]);
      setApiState("unauthorized");
      setError("Please log in to access your study planner.");
      setLoading(false);
      return;
    }

    const [tasksRes, examsRes] = await Promise.all([
      nurviaApi.getPlannerTasks(),
      nurviaApi.getExams({ status: "Published", pageSize: 25 }),
    ]);

    if (examsRes.success && examsRes.data) {
      setExams(examsRes.data.items);
    }

    const plansRes = listLocalStudyPlans(userKey);
    if (plansRes.ok) {
      setStudyPlans(plansRes.data);
      setSelectedPlanId((prev) =>
        prev && plansRes.data.some((p) => p.id === prev) ? prev : plansRes.data[0]?.id ?? null
      );
    }

    if (tasksRes.success && tasksRes.data) {
      setStorageMode("backend");
      setApiState("ready");
      setTasks(sortPlannerTasks(tasksRes.data));
    } else if (isPlannerFeatureUnprovisioned(tasksRes)) {
      setStorageMode("local");
      setApiState("ready");
      const local = listLocalPlannerTasks(userKey);
      if (local.ok) {
        setTasks(local.data);
        if (local.warning) {
          setNotice(local.warning);
        }
      } else {
        setTasks([]);
        setError(local.error);
      }
    } else if (tasksRes.statusCode === 401 || tasksRes.errorCode === "UNAUTHORIZED") {
      setTasks([]);
      setApiState("unauthorized");
      setError("Please log in to access your study planner.");
    } else if (tasksRes.statusCode && tasksRes.statusCode >= 502) {
      setTasks([]);
      setApiState("unavailable");
      setError(tasksRes.message || "Study Planner service is temporarily unavailable.");
    } else {
      setTasks([]);
      setApiState("error");
      setError(tasksRes.message || "Unable to load study planner tasks.");
    }

    setLoading(false);
  }, [authStatus, userKey]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const resetForm = () => {
    setEditingTaskId(null);
    setTitle("");
    setScheduledDate(new Date().toISOString().slice(0, 16));
    setDurationMinutes("30");
    setSubject("");
    setSelectedExamId("");
  };

  const handleStartEdit = (task: LocalPlannerTask) => {
    setError(null);
    setEditingTaskId(task.id);
    setTitle(task.title);
    const dt = new Date(task.scheduledForUtc);
    setScheduledDate(!Number.isNaN(dt.getTime()) ? dt.toISOString().slice(0, 16) : "");
    setDurationMinutes(String(task.durationMinutes));
    setSubject(task.subject ?? "");
    setSelectedExamId(task.examId ?? "");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!userKey) {
      setError("Please log in to save study tasks.");
      return;
    }

    const trimmed = title.trim();
    const duration = Number(durationMinutes);
    const parsedDate = new Date(scheduledDate);

    if (!trimmed) {
      setError("Please enter a study task title.");
      return;
    }
    if (!Number.isFinite(duration) || duration < 5 || duration > 600) {
      setError("Duration must be between 5 and 600 minutes.");
      return;
    }
    if (Number.isNaN(parsedDate.getTime())) {
      setError("Please choose a valid date and time.");
      return;
    }

    const linkedExam = exams.find((ex) => ex.id === selectedExamId) ?? null;
    setSubmitting(true);

    if (editingTaskId) {
      if (storageMode === "local") {
        const updated = updateLocalPlannerTask(userKey, editingTaskId, {
          title: trimmed,
          scheduledForUtc: parsedDate.toISOString(),
          durationMinutes: duration,
          examId: selectedExamId || null,
          examTitle: linkedExam?.title ?? null,
          subject: subject.trim() || null,
          pathway: learnerPathway,
        });
        setSubmitting(false);
        if (updated.ok) {
          setTasks((prev) => sortPlannerTasks(prev.map((t) => (t.id === editingTaskId ? updated.data : t))));
          resetForm();
        } else {
          setError(updated.error);
        }
        return;
      }

      const res = await nurviaApi.updatePlannerTask(editingTaskId, {
        title: trimmed,
        scheduledForUtc: parsedDate.toISOString(),
        durationMinutes: duration,
        examId: selectedExamId || null,
      });
      setSubmitting(false);
      if (res.success && res.data) {
        setTasks((prev) => sortPlannerTasks(prev.map((t) => (t.id === editingTaskId ? res.data! : t))));
        resetForm();
      } else {
        setError(res.message || "Unable to update study plan task.");
      }
      return;
    }

    if (storageMode === "local") {
      const created = createLocalPlannerTask(userKey, {
        title: trimmed,
        scheduledForUtc: parsedDate.toISOString(),
        durationMinutes: duration,
        examId: selectedExamId || null,
        examTitle: linkedExam?.title ?? null,
        subject: subject.trim() || null,
        pathway: learnerPathway,
      });
      setSubmitting(false);
      if (created.ok) {
        setTasks((prev) => sortPlannerTasks([created.data, ...prev]));
        resetForm();
      } else {
        setError(created.error);
      }
      return;
    }

    const res = await nurviaApi.createPlannerTask({
      title: trimmed,
      scheduledForUtc: parsedDate.toISOString(),
      durationMinutes: duration,
      examId: selectedExamId || null,
    });
    setSubmitting(false);

    if (res.success && res.data) {
      setTasks((prev) => sortPlannerTasks([res.data!, ...prev]));
      resetForm();
    } else if (isPlannerFeatureUnprovisioned(res)) {
      setStorageMode("local");
      const created = createLocalPlannerTask(userKey, {
        title: trimmed,
        scheduledForUtc: parsedDate.toISOString(),
        durationMinutes: duration,
        examId: selectedExamId || null,
        examTitle: linkedExam?.title ?? null,
        subject: subject.trim() || null,
        pathway: learnerPathway,
      });
      if (created.ok) {
        setTasks((prev) => sortPlannerTasks([created.data, ...prev]));
        resetForm();
      } else {
        setError(created.error);
      }
    } else {
      setError(res.message || "Unable to create study plan task.");
    }
  };

  const handleToggleComplete = async (task: LocalPlannerTask) => {
    if (!userKey) return;
    setError(null);

    if (storageMode === "local") {
      const updated = updateLocalPlannerTask(userKey, task.id, {
        isCompleted: !task.isCompleted,
      });
      if (updated.ok) {
        setTasks((prev) => sortPlannerTasks(prev.map((t) => (t.id === task.id ? updated.data : t))));
      } else {
        setError(updated.error);
      }
      return;
    }

    const res = await nurviaApi.updatePlannerTask(task.id, {
      isCompleted: !task.isCompleted,
    });
    if (res.success && res.data) {
      setTasks((prev) => sortPlannerTasks(prev.map((t) => (t.id === task.id ? res.data! : t))));
    } else {
      setError(res.message || "Unable to update task status.");
    }
  };

  const handleDelete = async (taskId: string) => {
    if (!userKey) return;
    setError(null);

    if (storageMode === "local") {
      const removed = deleteLocalPlannerTask(userKey, taskId);
      if (removed.ok) {
        setTasks((prev) => prev.filter((t) => t.id !== taskId));
        if (editingTaskId === taskId) resetForm();
      } else {
        setError(removed.error);
      }
      return;
    }

    const res = await nurviaApi.deletePlannerTask(taskId);
    if (res.success) {
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
      if (editingTaskId === taskId) resetForm();
    } else {
      setError(res.message || "Unable to delete task.");
    }
  };

  const activeStudyPlan = React.useMemo(
    () => studyPlans.find((p) => p.id === selectedPlanId) ?? studyPlans[0] ?? null,
    [studyPlans, selectedPlanId]
  );

  const handleSaveStudyPlan = async (plan: StudyPlanRecord): Promise<boolean> => {
    if (!userKey) return false;
    const saved = saveLocalStudyPlan(userKey, plan);
    if (!saved.ok) {
      setError(saved.error);
      return false;
    }
    setStudyPlans((prev) => {
      const exists = prev.some((p) => p.id === saved.data.id);
      return exists ? prev.map((p) => (p.id === saved.data.id ? saved.data : p)) : [saved.data, ...prev];
    });
    setSelectedPlanId(saved.data.id);
    setShowPlanWizard(false);
    setNotice("Study plan saved locally in this browser for your account.");
    return true;
  };

  const handleTogglePlanActivity = (
    dayId: string,
    activityId: string,
    nextStatus: StudyActivityStatus
  ) => {
    if (!userKey || !activeStudyPlan) return;
    const res = updateStudyPlanActivityStatus(
      userKey,
      activeStudyPlan.id,
      dayId,
      activityId,
      nextStatus
    );
    if (res.ok) {
      setStudyPlans((prev) => prev.map((p) => (p.id === res.data.id ? res.data : p)));
    } else {
      setError(res.error);
    }
  };

  const handleReschedulePlanActivity = (
    fromDayId: string,
    activityId: string,
    toDateStr?: string
  ) => {
    if (!userKey || !activeStudyPlan) return;
    const res = rescheduleStudyPlanActivity(
      userKey,
      activeStudyPlan.id,
      fromDayId,
      activityId,
      toDateStr
    );
    if (res.ok) {
      setStudyPlans((prev) => prev.map((p) => (p.id === res.data.id ? res.data : p)));
      setNotice("Activity rescheduled without disrupting the rest of your schedule.");
    } else {
      setError(res.error);
    }
  };

  const handleAddPlanActivity = (
    dayId: string,
    input: {
      title: string;
      activityType: StudyActivityType;
      subject: string;
      durationMinutes: number;
    }
  ) => {
    if (!userKey || !activeStudyPlan) return;
    const res = addStudyPlanActivity(userKey, activeStudyPlan.id, dayId, input);
    if (res.ok) {
      setStudyPlans((prev) => prev.map((p) => (p.id === res.data.id ? res.data : p)));
    } else {
      setError(res.error);
    }
  };

  const handleRemovePlanActivity = (dayId: string, activityId: string) => {
    if (!userKey || !activeStudyPlan) return;
    const res = removeStudyPlanActivity(userKey, activeStudyPlan.id, dayId, activityId);
    if (res.ok) {
      setStudyPlans((prev) => prev.map((p) => (p.id === res.data.id ? res.data : p)));
    } else {
      setError(res.error);
    }
  };

  const handleTogglePlanPause = () => {
    if (!userKey || !activeStudyPlan) return;
    const res = toggleStudyPlanPause(userKey, activeStudyPlan.id);
    if (res.ok) {
      setStudyPlans((prev) => prev.map((p) => (p.id === res.data.id ? res.data : p)));
    } else {
      setError(res.error);
    }
  };

  const handleDeleteStudyPlan = () => {
    if (!userKey || !activeStudyPlan) return;
    const res = deleteLocalStudyPlan(userKey, activeStudyPlan.id);
    if (res.ok) {
      setStudyPlans((prev) => prev.filter((p) => p.id !== activeStudyPlan.id));
      setSelectedPlanId(null);
    } else {
      setError(res.error);
    }
  };

  const handleOpenAiPlanner = (prompt?: string) => {
    setFloatingOpen(true);
    if (prompt) {
      void sendAiMessage(prompt);
    }
  };

  const now = new Date();
  const upcomingCount = tasks.filter((t) => classifyPlannerTask(t, now) === "upcoming").length;
  const overdueCount = tasks.filter((t) => classifyPlannerTask(t, now) === "overdue").length;
  const completedCount = tasks.filter((t) => t.isCompleted).length;
  const completionPct = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;
  const totalMinutes = tasks.reduce((sum, t) => sum + (t.durationMinutes || 0), 0);

  const visibleTasks = React.useMemo(() => {
    if (activeTab === "all") return tasks;
    return tasks.filter((t) => classifyPlannerTask(t) === activeTab);
  }, [tasks, activeTab]);

  return (
    <LearnerShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="teal">Study Schedule</Badge>
              {learnerPathway && (
                <Badge variant="outline" className="text-[11px]">
                  {learnerPathway === "PN_LPN" ? "LPN Pathway" : `${learnerPathway} Pathway`}
                </Badge>
              )}
            </div>
            <h1 className="font-brand text-2xl sm:text-3xl font-bold text-foreground">
              Study Planner
            </h1>
            <p className="text-xs sm:text-sm text-foreground-secondary">
              Create structured week-by-week study plans, schedule practice and revision, and track daily milestones.
            </p>
          </div>
          {apiState === "ready" && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="primary"
                onClick={() => setShowPlanWizard((prev) => !prev)}
                className="text-xs"
              >
                <Plus className="w-3.5 h-3.5 mr-1.5" />
                {showPlanWizard ? "Close Plan Builder" : "New Study Plan"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  handleOpenAiPlanner(
                    "I want to create a personalized nursing study plan. Can you help me build one?"
                  )
                }
                className="text-xs border-brand-teal/40 text-brand-tealDark dark:text-teal-300"
              >
                <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                Plan with QuizNurse AI
              </Button>
            </div>
          )}
        </div>

        {storageMode === "local" && (
          <div
            role="status"
            className="rounded-xl border border-brand-teal/30 bg-brand-teal/5 p-3.5 text-xs text-foreground-secondary flex items-start gap-2.5"
          >
            <HardDrive className="w-4 h-4 text-brand-teal shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-foreground">Saved locally on this browser/device.</span>{" "}
              Your study tasks are stored privately for your QuizNurse account in this browser. Cross-device sync and cloud backup are not yet available.
            </div>
          </div>
        )}

        {notice && (
          <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
            {notice}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"
          >
            {error}
          </div>
        )}

        {apiState === "ready" && showPlanWizard && (
          <StudyPlanWizard
            defaultProgramme={defaultProgramme}
            onSavePlan={handleSaveStudyPlan}
            onCancel={() => setShowPlanWizard(false)}
            onOpenAiTutor={(prompt) => handleOpenAiPlanner(prompt)}
          />
        )}

        {apiState === "ready" && studyPlans.length > 0 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-brand text-lg font-bold text-foreground">
                Your Structured Study Plans ({studyPlans.length})
              </h2>
              <div className="flex flex-wrap items-center gap-1.5">
                {studyPlans.map((plan) => (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setSelectedPlanId(plan.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      activeStudyPlan?.id === plan.id
                        ? "bg-brand-teal text-white border-brand-teal"
                        : "bg-surface text-foreground-secondary border-border hover:border-brand-teal/40"
                    }`}
                  >
                    {plan.config.title}
                  </button>
                ))}
              </div>
            </div>

            {activeStudyPlan && (
              <StudyPlanDetailView
                plan={activeStudyPlan}
                onToggleActivity={handleTogglePlanActivity}
                onRescheduleActivity={handleReschedulePlanActivity}
                onAddActivity={handleAddPlanActivity}
                onRemoveActivity={handleRemovePlanActivity}
                onTogglePause={handleTogglePlanPause}
                onDeletePlan={handleDeleteStudyPlan}
              />
            )}
          </div>
        )}

        {/* Progress Summary */}
        {apiState === "ready" && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Card className="p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-foreground-muted">Completion</p>
              <p className="text-xl font-bold text-foreground mt-1">{completionPct}%</p>
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-surface-muted overflow-hidden">
                <div className="h-full bg-brand-teal transition-all" style={{ width: `${completionPct}%` }} />
              </div>
            </Card>
            <Card className="p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-foreground-muted">Upcoming</p>
              <p className="text-xl font-bold text-brand-teal mt-1">{upcomingCount}</p>
              <p className="text-[11px] text-foreground-muted mt-0.5">{totalMinutes} min planned</p>
            </Card>
            <Card className="p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-foreground-muted">Overdue</p>
              <p className="text-xl font-bold text-amber-600 dark:text-amber-400 mt-1">{overdueCount}</p>
              <p className="text-[11px] text-foreground-muted mt-0.5">Needs attention</p>
            </Card>
            <Card className="p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-foreground-muted">Completed</p>
              <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">{completedCount}</p>
              <p className="text-[11px] text-foreground-muted mt-0.5">of {tasks.length} tasks</p>
            </Card>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="md:col-span-2">
            <CardHeader className="p-6 pb-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-lg">Your Study Tasks</CardTitle>
                <span className="text-xs text-foreground-muted">
                  {completedCount} of {tasks.length} completed
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter study tasks">
                {(
                  [
                    { key: "all", label: `All (${tasks.length})` },
                    { key: "upcoming", label: `Upcoming (${upcomingCount})` },
                    { key: "overdue", label: `Overdue (${overdueCount})` },
                    { key: "completed", label: `Completed (${completedCount})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.key}
                    onClick={() => setActiveTab(tab.key)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                      activeTab === tab.key
                        ? "bg-brand-teal text-white"
                        : "bg-surface-muted text-foreground-secondary hover:text-foreground"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </CardHeader>
            <CardContent className="p-6 pt-3 space-y-3">
              {loading ? (
                <p className="py-6 text-center text-xs text-foreground-secondary" aria-live="polite">
                  Loading your study tasks…
                </p>
              ) : apiState !== "ready" ? (
                <div className="p-6 rounded-xl border border-dashed border-border text-center space-y-2">
                  <p className="text-sm font-semibold text-foreground">Unable to load study tasks</p>
                  <p className="text-xs text-foreground-secondary">{error}</p>
                </div>
              ) : visibleTasks.length === 0 ? (
                <div className="p-6 rounded-xl border border-dashed border-border text-center space-y-2">
                  <CalendarClock className="w-7 h-7 text-brand-teal mx-auto" />
                  <p className="text-sm font-semibold text-foreground">
                    {tasks.length === 0 ? "No study tasks scheduled yet" : `No ${activeTab} study tasks`}
                  </p>
                  <p className="text-xs text-foreground-secondary">
                    {tasks.length === 0
                      ? "Add your first study task using the form to track your preparation."
                      : "Switch tabs or add a new study milestone."}
                  </p>
                </div>
              ) : (
                visibleTasks.map((t) => {
                  const statusKind = classifyPlannerTask(t, now);
                  return (
                    <div
                      key={t.id}
                      className="p-3.5 rounded-xl border border-border bg-surface-muted/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => void handleToggleComplete(t)}
                          aria-label={t.isCompleted ? "Mark task incomplete" : "Mark task complete"}
                          className={`mt-0.5 shrink-0 ${t.isCompleted ? "text-emerald-600" : "text-foreground-muted hover:text-brand-teal"}`}
                        >
                          {t.isCompleted ? <CheckCircle2 className="w-5 h-5" /> : <Circle className="w-5 h-5" />}
                        </button>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={`font-semibold ${t.isCompleted ? "line-through text-foreground-muted" : "text-foreground"}`}>
                              {t.title}
                            </span>
                            {statusKind === "overdue" && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950/50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-200">
                                <AlertTriangle className="w-3 h-3" /> Overdue
                              </span>
                            )}
                            {t.subject && (
                              <Badge variant="outline" className="text-[10px] py-0">
                                {t.subject}
                              </Badge>
                            )}
                          </div>
                          <div className="text-[11px] text-foreground-muted flex flex-wrap items-center gap-2 mt-0.5">
                            <Clock className="w-3 h-3" />
                            <span>{new Date(t.scheduledForUtc).toLocaleString()} · {t.durationMinutes} min</span>
                            {t.examTitle && <span>• {t.examTitle}</span>}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                        {t.examId ? (
                          <Link href={`/exam-session?examId=${encodeURIComponent(t.examId)}`}>
                            <Button size="sm" className="h-7 text-xs bg-brand-navy hover:bg-brand-navyDeep text-white dark:bg-brand-teal">
                              Start Exam
                            </Button>
                          </Link>
                        ) : (
                          <Link href="/exams">
                            <Button size="sm" variant="outline" className="h-7 text-xs">
                              Browse Exams
                            </Button>
                          </Link>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleStartEdit(t)}
                          aria-label={`Edit ${t.title}`}
                          className="h-7 px-2 text-foreground-secondary hover:text-foreground"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void handleDelete(t.id)}
                          aria-label="Delete task"
                          className="h-7 px-2 text-rose-600 hover:text-rose-700"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="p-6 pb-3">
              <CardTitle className="text-base">
                {editingTaskId ? "Edit Study Task" : "Add Study Task"}
              </CardTitle>
              <CardDescription className="text-xs">
                {storageMode === "local"
                  ? "Stored locally on this browser for your account"
                  : "Saved directly to your account"}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6 pt-3">
              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3 text-xs">
                <div className="space-y-1">
                  <label htmlFor="planner-title" className="font-semibold text-foreground block">
                    Task Title
                  </label>
                  <input
                    id="planner-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Pharmacology Cardiac Review"
                    className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-foreground focus:outline-none focus:ring-1 focus:ring-brand-teal"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="planner-date" className="font-semibold text-foreground block">
                    Scheduled Date &amp; Time
                  </label>
                  <input
                    id="planner-date"
                    type="datetime-local"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-foreground focus:outline-none focus:ring-1 focus:ring-brand-teal"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="planner-duration" className="font-semibold text-foreground block">
                    Duration (minutes)
                  </label>
                  <input
                    id="planner-duration"
                    type="number"
                    min={5}
                    max={600}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-foreground focus:outline-none focus:ring-1 focus:ring-brand-teal"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="planner-subject" className="font-semibold text-foreground block">
                    Subject (optional)
                  </label>
                  <input
                    id="planner-subject"
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g. Med-Surg, Pharmacology"
                    className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-foreground focus:outline-none focus:ring-1 focus:ring-brand-teal"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="planner-exam" className="font-semibold text-foreground block">
                    Link Published Exam (optional)
                  </label>
                  <select
                    id="planner-exam"
                    value={selectedExamId}
                    onChange={(e) => setSelectedExamId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-foreground focus:outline-none focus:ring-1 focus:ring-brand-teal"
                  >
                    <option value="">None</option>
                    {exams.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <Button
                    type="submit"
                    size="sm"
                    disabled={submitting || apiState !== "ready"}
                    className="flex-1 text-xs bg-brand-teal hover:bg-brand-tealDark text-white gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {submitting ? "Saving…" : editingTaskId ? "Save Changes" : "Add Study Task"}
                  </Button>
                  {editingTaskId && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={resetForm}
                      className="text-xs"
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </LearnerShell>
  );
}
