"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ResponsiveModal } from "@/components/ui/responsive-modal";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { UserAccountMenu } from "@/components/layout/user-account-menu";
import { ExamExitConfirmationModal } from "@/components/exam/ExamExitConfirmationModal";
import { CustomMiniCalculator } from "@/components/panel/exam/tools/CustomMiniCalculator";
import { useOptionalAuth } from "@/components/auth/auth-provider";
import { evaluateCountdownTick } from "@/lib/attempts/autosave-tracker.mjs";
import type { ExamLayout, ExamModePermissionsDto } from "@/lib/api-types";
import {
  Clock,
  Pause,
  Play,
  Bookmark,
  Calculator,
  AlertTriangle,
  CheckCircle2,
  FileText,
  LogOut,
  Lock,
  Rows3,
  LayoutList,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface ExamShellProps {
  children: React.ReactNode;
  examTitle?: string;
  totalQuestions?: number;
  configuredQuestionCount?: number;
  currentQuestion?: number;
  mode?: "Review" | "Exam" | "Tutor";
  onModeChange?: (mode: "Review" | "Exam" | "Tutor") => void;
  modePermissions?: ExamModePermissionsDto;
  layoutMode?: ExamLayout;
  allowLayoutSwitching?: boolean;
  onLayoutChange?: (layout: ExamLayout) => void;
  isFlagged?: boolean;
  onToggleFlag?: () => void;
  onSubmitExam?: () => void;
  secondsRemaining?: number;
  onTimerExpired?: () => void;
  autosaveStatus?: "saving" | "saved" | "idle" | "error";
  onRetrySave?: () => void;
  onOpenQuestionGrid?: () => void;
  answeredCount?: number;
  showTimer?: boolean;
  showSubmitExam?: boolean;
  showFlag?: boolean;
  modeBadge?: string;
  pathway?: string;
  examCategory?: string;
  isTimed?: boolean;
  elapsedSeconds?: number;
  stageBar?: React.ReactNode;
  desktopStageBar?: React.ReactNode;
  isActiveAttempt?: boolean;
  onSaveAndExit?: () => Promise<boolean>;
  exitHref?: string;
}

export function ExamShell({
  children,
  examTitle = "QuizNurse Clinical Examination",
  totalQuestions = 0,
  configuredQuestionCount,
  currentQuestion = 1,
  mode = "Review",
  onModeChange,
  modePermissions,
  layoutMode = "Sequential",
  allowLayoutSwitching = true,
  onLayoutChange,
  isFlagged = false,
  onToggleFlag,
  onSubmitExam,
  secondsRemaining: propSecondsRemaining,
  onTimerExpired,
  autosaveStatus = "idle",
  onRetrySave,
  onOpenQuestionGrid,
  answeredCount,
  showTimer = true,
  showSubmitExam = true,
  showFlag = true,
  modeBadge,
  pathway,
  examCategory,
  isTimed = true,
  elapsedSeconds: propElapsedSeconds = 0,
  stageBar,
  desktopStageBar,
  isActiveAttempt = false,
  onSaveAndExit,
  exitHref = "/learner",
}: ExamShellProps) {
  const router = useRouter();
  const auth = useOptionalAuth();
  const user = auth?.user;
  const [internalSeconds, setInternalSeconds] = React.useState(propSecondsRemaining ?? 5400);
  const [isPaused, setIsPaused] = React.useState(false);
  const [internalElapsed, setInternalElapsed] = React.useState(propElapsedSeconds);
  const [showCalculator, setShowCalculator] = React.useState(false);
  const [showMobileTools, setShowMobileTools] = React.useState(false);
  const [modeNotice, setModeNotice] = React.useState<string | null>(null);

  // Explicit Exit Confirmation state for active attempts
  const [showExitModal, setShowExitModal] = React.useState(false);
  const [isExiting, setIsExiting] = React.useState(false);
  const [exitError, setExitError] = React.useState<string | null>(null);
  const isExitingRef = React.useRef(false);
  const hasExitedRef = React.useRef(false);

  const shouldConfirmExit = Boolean(isActiveAttempt && (mode === "Exam" || mode === "Tutor"));

  // Browser-level guard against accidental tab close / reload during active attempts
  React.useEffect(() => {
    if (!shouldConfirmExit) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (hasExitedRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [shouldConfirmExit]);

  const handleRequestExit = React.useCallback(() => {
    setShowMobileTools(false);
    if (shouldConfirmExit) {
      setExitError(null);
      setShowExitModal(true);
      return;
    }
    router.push(exitHref);
  }, [shouldConfirmExit, router, exitHref]);

  const handleConfirmSaveAndExit = React.useCallback(async () => {
    if (isExitingRef.current || hasExitedRef.current) return;
    isExitingRef.current = true;
    setIsExiting(true);
    setExitError(null);

    try {
      const saved = onSaveAndExit ? await onSaveAndExit() : true;
      if (!saved) {
        isExitingRef.current = false;
        setIsExiting(false);
        setExitError(
          "Your latest answers could not be saved. You are still in your active session—check your connection and retry."
        );
        return;
      }
      hasExitedRef.current = true;
      setShowExitModal(false);
      router.push(exitHref);
    } catch {
      isExitingRef.current = false;
      setIsExiting(false);
      setExitError(
        "A network error prevented saving your progress. You are still in your active session—please retry."
      );
    }
  }, [onSaveAndExit, router, exitHref]);

  // Real Interactive Nursing Calculator State (Standard + Dosage + IV Drip)
  const [calcTab, setCalcTab] = React.useState<"standard" | "dosage" | "iv">("standard");
  const [desiredDose, setDesiredDose] = React.useState("500");
  const [doseOnHand, setDoseOnHand] = React.useState("250");
  const [vehicleQty, setVehicleQty] = React.useState("1");
  const [ivVolume, setIvVolume] = React.useState("1000");
  const [ivDropFactor, setIvDropFactor] = React.useState("15");
  const [ivMinutes, setIvMinutes] = React.useState("480");

  React.useEffect(() => {
    if (propSecondsRemaining !== undefined) {
      setInternalSeconds(propSecondsRemaining);
    }
  }, [propSecondsRemaining]);

  React.useEffect(() => {
    if (isPaused || isExiting || hasExitedRef.current || !showTimer) return;
    if (!isTimed) {
      const elapsedInterval = setInterval(() => {
        if (isExitingRef.current || hasExitedRef.current) return;
        setInternalElapsed((prev) => prev + 1);
      }, 1000);
      return () => clearInterval(elapsedInterval);
    }
    const interval = setInterval(() => {
      setInternalSeconds((prev) => {
        const tick = evaluateCountdownTick({
          prevSeconds: prev,
          isExiting: isExitingRef.current,
          hasExited: hasExitedRef.current,
        });
        if (tick.shouldExpire) {
          clearInterval(interval);
          onTimerExpired?.();
        }
        return tick.nextSeconds;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isPaused, isExiting, isTimed, onTimerExpired, showTimer]);

  React.useEffect(() => {
    setInternalElapsed(propElapsedSeconds);
  }, [propElapsedSeconds]);

  const secondsRemaining = internalSeconds;

  const formatTime = (secs: number) => {
    const hours = Math.floor(secs / 3600);
    const mins = Math.floor((secs % 3600) / 60);
    const remainingSecs = secs % 60;
    return `${hours.toString().padStart(2, "0")}:${mins
      .toString()
      .padStart(2, "0")}:${remainingSecs.toString().padStart(2, "0")}`;
  };

  const progressPct =
    totalQuestions > 0
      ? Math.min(100, Math.max(0, (((answeredCount !== undefined ? answeredCount : currentQuestion) / totalQuestions) * 100)))
      : 0;

  const dosageResult = React.useMemo(() => {
    const d = Number(desiredDose);
    const h = Number(doseOnHand);
    const v = Number(vehicleQty);
    if (!Number.isFinite(d) || !Number.isFinite(h) || !Number.isFinite(v) || h <= 0) {
      return null;
    }
    return ((d / h) * v).toFixed(2).replace(/\.00$/, "");
  }, [desiredDose, doseOnHand, vehicleQty]);

  const ivResult = React.useMemo(() => {
    const vol = Number(ivVolume);
    const df = Number(ivDropFactor);
    const mins = Number(ivMinutes);
    if (!Number.isFinite(vol) || !Number.isFinite(df) || !Number.isFinite(mins) || mins <= 0) {
      return null;
    }
    const gttPerMin = (vol * df) / mins;
    const mlPerHr = vol / (mins / 60);
    return {
      gttPerMin: Math.round(gttPerMin * 10) / 10,
      mlPerHr: Math.round(mlPerHr * 10) / 10,
    };
  }, [ivVolume, ivDropFactor, ivMinutes]);

  const modeOptions: Array<{
    key: "Exam" | "Review" | "Tutor";
    allowed: boolean;
    reason?: string;
  }> = [
    {
      key: "Exam",
      allowed: modePermissions ? modePermissions.canExam : true,
      reason: modePermissions?.examReason,
    },
    {
      key: "Review",
      allowed: modePermissions ? modePermissions.canReview : mode === "Review",
      reason:
        modePermissions?.reviewReason ||
        "Review mode is unavailable until authorized by the exam configuration or after graded review release.",
    },
    {
      key: "Tutor",
      allowed: modePermissions ? modePermissions.canTutor : mode === "Tutor",
      reason:
        modePermissions?.tutorReason ||
        "Tutor mode is not enabled for this examination by backend policy.",
    },
  ];

  const handleModeClick = (opt: (typeof modeOptions)[number]) => {
    if (!opt.allowed && opt.key !== mode) {
      setModeNotice(opt.reason || `${opt.key} mode is unavailable for this exam.`);
      return;
    }
    setModeNotice(null);
    onModeChange?.(opt.key);
  };

  return (
    <div
      className="flex min-h-[100dvh] flex-col bg-background text-foreground"
      style={{ "--exam-header-height": "50px" } as React.CSSProperties}
    >
      {/* Focused Compact Exam Top Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur-md pt-safe">
        {/* Primary Header Bar: Brand Identity (left, truncatable) + Essential Controls (right, shrink-0) */}
        <div className="mx-auto flex min-h-12 max-w-7xl items-center justify-between gap-2 sm:gap-3 px-3 py-1.5 sm:px-5">
          {/* Left: Brand Monogram & Compact Exam Identity */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 overflow-hidden">
            <button
              type="button"
              onClick={handleRequestExit}
              aria-label={shouldConfirmExit ? "Exit examination to dashboard" : "Return to Learner Dashboard"}
              className="shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
            >
              <Logo size="sm" variant="symbol" withLink={false} />
            </button>
            <div className="flex flex-col min-w-0 flex-1 overflow-hidden">
              <h1 className="text-xs sm:text-sm font-bold text-foreground truncate">
                {examTitle}
              </h1>
              <div className="flex items-center gap-1.5 text-[11px] text-foreground-secondary min-w-0 overflow-hidden">
                <Badge
                  variant={mode === "Review" ? "teal" : mode === "Exam" ? "destructive" : "info"}
                  className="text-[10px] py-0 px-1.5 sm:px-2 whitespace-nowrap shrink-0"
                >
                  <span className="hidden sm:inline">{modeBadge || `${mode} Mode`}</span>
                  <span className="sm:hidden">{mode}</span>
                </Badge>
                {pathway && (
                  <Badge variant="outline" className="hidden md:inline-flex text-[10px] py-0 px-2 shrink-0">
                    {pathway}
                  </Badge>
                )}
                {examCategory && (
                  <Badge variant="outline" className="hidden xl:inline-flex text-[10px] py-0 px-2 truncate max-w-[140px]">
                    {examCategory}
                  </Badge>
                )}
              </div>
            </div>
          </div>

          {/* Right: Essential Exam Controls (Compact on mobile; full toolbar split cleanly on lg+) */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <div
              className="flex flex-col items-end text-[9px] sm:text-[10px] leading-tight text-foreground-secondary whitespace-nowrap"
              aria-label={`Item ${Math.min(currentQuestion, Math.max(totalQuestions, 1))} of ${totalQuestions}; Question List (${answeredCount ?? 0}/${totalQuestions})`}
            >
              <span>Item {Math.min(currentQuestion, Math.max(totalQuestions, 1))} of {totalQuestions}</span>
              <span>Question List ({answeredCount ?? 0}/{totalQuestions})</span>
            </div>
            {showTimer && (
              <div className="flex items-center gap-1 px-2 py-1 rounded-md bg-surface-muted border border-border font-mono text-[11px] sm:text-xs font-bold text-foreground whitespace-nowrap">
                <Clock className="w-3.5 h-3.5 text-brand-teal shrink-0" aria-hidden="true" />
                <span>{isTimed ? formatTime(secondsRemaining) : formatTime(internalElapsed)}</span>
                <button
                  type="button"
                  onClick={() => setIsPaused(!isPaused)}
                  className="ml-0.5 inline-flex h-6 w-6 items-center justify-center rounded hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
                  title={isPaused ? "Resume exam" : "Pause exam"}
                  aria-label={isPaused ? "Resume timer" : "Pause timer"}
                >
                  {isPaused ? <Play className="w-3 h-3 text-emerald-600" /> : <Pause className="w-3 h-3" />}
                </button>
              </div>
            )}

            {autosaveStatus !== "idle" && (
              <div role="status" aria-live="polite" className="flex items-center gap-1 px-1 py-1 rounded text-[11px] font-medium whitespace-nowrap">
                {autosaveStatus === "saving" && (
                  <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400 animate-pulse" title="Saving answer">
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                    <span className="hidden md:inline">Saving...</span>
                  </span>
                )}
                {autosaveStatus === "saved" && (
                  <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400" title="Answer saved">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span className="hidden md:inline">Answer saved.</span>
                  </span>
                )}
                {autosaveStatus === "error" && (
                  <button
                    type="button"
                    onClick={onRetrySave}
                    className="flex items-center gap-1 text-rose-500 hover:text-rose-600 underline underline-offset-2"
                    title="Retry saving your latest answer"
                    aria-label="Retry saving your latest answer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Retry save</span>
                  </button>
                )}
              </div>
            )}

            {onOpenQuestionGrid && (
              <Button
                variant="outline"
                size="sm"
                onClick={onOpenQuestionGrid}
                aria-label="Open Question Grid"
                className={cn(
                  "text-xs h-9 w-9 sm:h-8 sm:w-auto px-0 sm:px-2.5 text-foreground shrink-0",
                  desktopStageBar && "lg:hidden"
                )}
                title="Open Question Grid"
              >
                <FileText className="w-4 h-4 sm:w-3.5 sm:h-3.5 sm:mr-1 text-brand-teal" />
                <span className="hidden sm:inline">
                  Grid{answeredCount !== undefined ? ` (${answeredCount}/${totalQuestions})` : ""}
                </span>
              </Button>
            )}

            {/* Mobile Tools Trigger (<lg) — exposes Mode, Layout, Calc, Flag, Theme, Account without header bloat */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowMobileTools(true)}
              aria-label="Exam tools and settings"
              className="lg:hidden h-9 w-9 p-0 shrink-0 text-foreground"
              title="Exam tools & settings"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </Button>

            <div className="hidden lg:flex items-center shrink-0">
              <ThemeToggle />
            </div>

            {user && (
              <div className="hidden lg:flex items-center shrink-0">
                <UserAccountMenu avatarUrl={user.avatarUrl ?? null} />
              </div>
            )}

            {/* Always-discoverable Exit Action (intercepts active attempts for Save & Exit confirmation) */}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleRequestExit}
              aria-label="Exit examination"
              data-testid="exam-exit-button"
              className="text-xs h-9 w-9 sm:h-8 sm:w-auto px-0 sm:px-2 text-foreground-secondary hover:text-foreground shrink-0"
              title={shouldConfirmExit ? "Save & Exit to Dashboard" : "Return to Learner Dashboard"}
            >
              <LogOut className="w-4 h-4 sm:w-3.5 sm:h-3.5 sm:mr-1" />
              <span className="hidden sm:inline">Exit</span>
            </Button>

            {showSubmitExam && (
              <Button
                variant="primary"
                size="sm"
                onClick={onSubmitExam}
                className="text-xs h-9 sm:h-8 px-2.5 sm:px-3 font-semibold whitespace-nowrap shrink-0"
              >
                <span className="hidden sm:inline">Finish Exam</span>
                <span className="sm:hidden">Finish</span>
              </Button>
            )}
          </div>
        </div>

        {/* Desktop Secondary Exam Toolbar (lg+) — Flag -> Assessment -> Results -> Review -> Tutor -> Layout Controls -> Question List */}
        <div
          data-testid="desktop-exam-toolbar"
          className="hidden lg:block border-t border-border/70 bg-surface-muted/40"
        >
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-5 py-1.5">
            <div
              data-testid="desktop-exam-control-sequence"
              className="flex items-center gap-1.5 min-w-0 flex-wrap"
            >
              {onModeChange && (
                <div
                  role="group"
                  aria-label="Examination Mode Switcher"
                  className="inline-flex items-center rounded-lg border border-border bg-surface p-0.5 text-[11px] shrink-0"
                >
                  {modeOptions.map((opt) => {
                    const isActive = mode === opt.key;
                    const locked = !opt.allowed && !isActive;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        aria-disabled={locked}
                        title={locked ? opt.reason : `Switch to ${opt.key} mode`}
                        onClick={() => handleModeClick(opt)}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition-all",
                          isActive
                            ? "bg-brand-teal text-white shadow-xs"
                            : locked
                              ? "text-foreground-muted/60 hover:text-foreground-secondary cursor-not-allowed"
                              : "text-foreground-secondary hover:bg-surface-muted hover:text-foreground"
                        )}
                      >
                        {locked && <Lock className="w-3 h-3 opacity-70" />}
                        <span>{opt.key}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowCalculator(!showCalculator)}
                aria-label="Open Clinical Dosage and IV Calculator"
                className={cn(
                  "text-xs h-7 px-2 shrink-0 bg-surface",
                  showCalculator && "border-brand-teal text-brand-teal"
                )}
                title="Clinical Dosage & IV Calculator"
              >
                <Calculator className="w-3.5 h-3.5 mr-1" />
                <span>Calc</span>
              </Button>

              {/* 1. Flag */}
              {showFlag && (
                <Button
                  variant="outline"
                  size="sm"
                  data-testid="desktop-flag-button"
                  onClick={onToggleFlag}
                  aria-label={isFlagged ? "Unflag question" : "Flag question for review"}
                  className={cn(
                    "text-xs h-7 px-2.5 shrink-0 bg-surface",
                    isFlagged &&
                      "border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-400 font-semibold"
                  )}
                  title="Flag question for review"
                >
                  <Bookmark className={cn("w-3.5 h-3.5 mr-1", isFlagged && "fill-amber-500")} />
                  <span>{isFlagged ? "Flagged" : "Flag"}</span>
                </Button>
              )}

              {/* 2-5. Assessment -> Results -> Review -> Tutor */}
              {desktopStageBar}

              {/* 6. Layout-Switching Controls */}
              {onLayoutChange && allowLayoutSwitching && (
                <div
                  role="group"
                  aria-label="Question Layout"
                  data-testid="desktop-layout-controls"
                  className="inline-flex items-center rounded-lg border border-border bg-surface p-0.5 text-[11px] shrink-0"
                >
                  <button
                    type="button"
                    onClick={() => onLayoutChange("Sequential")}
                    aria-label="Sequential layout: one question per step"
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold transition-all",
                      layoutMode === "Sequential"
                        ? "bg-surface-muted text-foreground shadow-xs border border-border/60"
                        : "text-foreground-secondary hover:text-foreground"
                    )}
                    title="One question per step (Sequential)"
                  >
                    <Rows3 className="w-3 h-3 text-brand-teal" />
                    <span>Sequential</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onLayoutChange("AllInOne")}
                    aria-label="All-in-One layout: all questions scrollable together"
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold transition-all",
                      layoutMode === "AllInOne"
                        ? "bg-surface-muted text-foreground shadow-xs border border-border/60"
                        : "text-foreground-secondary hover:text-foreground"
                    )}
                    title="All questions scrollable together (All-in-One)"
                  >
                    <LayoutList className="w-3 h-3 text-brand-teal" />
                    <span>All-in-One</span>
                  </button>
                </div>
              )}

              {/* 7. Question List */}
              {onOpenQuestionGrid && (
                <Button
                  variant="outline"
                  size="sm"
                  data-testid="desktop-question-list-button"
                  onClick={onOpenQuestionGrid}
                  aria-label="Open Question List"
                  className="text-xs h-7 px-2.5 shrink-0 bg-surface text-foreground"
                  title="Open Question List"
                >
                  <FileText className="w-3.5 h-3.5 mr-1 text-brand-teal" />
                  <span>
                    Question List{answeredCount !== undefined ? ` (${answeredCount}/${totalQuestions})` : ""}
                  </span>
                </Button>
              )}
            </div>

            <div className="flex items-center gap-2 w-36 xl:w-44 shrink-0">
              <span className="text-[11px] text-foreground-muted font-medium whitespace-nowrap">
                Progress {Math.round(progressPct)}%
              </span>
              <div className="flex-1 h-2 rounded-full bg-surface border border-border/60 overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Thin compact mobile/tablet progress hairline (<lg) */}
        <div className="lg:hidden h-0.5 w-full bg-surface-muted overflow-hidden" aria-hidden="true">
          <div
            className="h-full bg-brand-teal transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {modeNotice && (
          <div className="mx-auto max-w-7xl px-3 sm:px-6 pb-2">
            <div className="rounded-lg border border-amber-500/40 bg-amber-50 dark:bg-amber-950/50 px-3 py-1.5 text-xs text-amber-900 dark:text-amber-100 flex items-center justify-between gap-2">
              <span>{modeNotice}</span>
              <button
                type="button"
                onClick={() => setModeNotice(null)}
                className="text-[11px] font-semibold underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Stage Progress Bar on mobile/tablet (<lg) — desktop renders compact stages inline after Flag */}
      {stageBar && (
        <div className={cn("border-b border-border/60 bg-surface/60 px-2.5 py-1.5 sm:px-5", desktopStageBar && "lg:hidden")}>
          {stageBar}
        </div>
      )}

      {/* Mobile Tools Sheet (<lg) */}
      <ResponsiveModal
        open={showMobileTools}
        onClose={() => setShowMobileTools(false)}
        ariaLabel="Examination Tools and Controls"
        panelClassName="max-w-sm p-4 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-border pb-2.5">
          <h2 className="font-brand text-sm font-bold text-foreground">Exam Tools &amp; Controls</h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setShowMobileTools(false)}
            aria-label="Close exam tools"
            className="h-10 w-10"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {onModeChange && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-foreground-muted">
              Learning Mode
            </p>
            <div role="group" aria-label="Examination Mode Switcher" className="grid grid-cols-3 gap-1.5">
              {modeOptions.map((opt) => {
                const isActive = mode === opt.key;
                const locked = !opt.allowed && !isActive;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    aria-disabled={locked}
                    onClick={() => {
                      handleModeClick(opt);
                      if (!locked) setShowMobileTools(false);
                    }}
                    className={cn(
                      "min-h-[44px] inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-2 text-xs font-semibold transition-all",
                      isActive
                        ? "bg-brand-teal text-white border-brand-teal"
                        : locked
                          ? "border-border bg-surface-muted/50 text-foreground-muted/70"
                          : "border-border bg-background text-foreground hover:bg-surface-muted"
                    )}
                  >
                    {locked && <Lock className="w-3 h-3" />}
                    <span>{opt.key}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {onLayoutChange && allowLayoutSwitching && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-foreground-muted">
              Question Layout
            </p>
            <div role="group" aria-label="Question Layout" className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onLayoutChange("Sequential");
                  setShowMobileTools(false);
                }}
                className={cn(
                  "min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold",
                  layoutMode === "Sequential"
                    ? "border-brand-teal bg-brand-teal/10 text-brand-teal"
                    : "border-border bg-background text-foreground-secondary"
                )}
              >
                <Rows3 className="w-3.5 h-3.5" />
                <span>Sequential</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onLayoutChange("AllInOne");
                  setShowMobileTools(false);
                }}
                className={cn(
                  "min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold",
                  layoutMode === "AllInOne"
                    ? "border-brand-teal bg-brand-teal/10 text-brand-teal"
                    : "border-border bg-background text-foreground-secondary"
                )}
              >
                <LayoutList className="w-3.5 h-3.5" />
                <span>All-in-One</span>
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setShowMobileTools(false);
              setShowCalculator(true);
            }}
            className="min-h-[44px] text-xs justify-center gap-1.5"
          >
            <Calculator className="w-4 h-4 text-brand-teal" />
            <span>Calculator</span>
          </Button>
          {showFlag && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                onToggleFlag?.();
                setShowMobileTools(false);
              }}
              className={cn(
                "min-h-[44px] text-xs justify-center gap-1.5",
                isFlagged && "border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-400"
              )}
            >
              <Bookmark className={cn("w-4 h-4", isFlagged && "fill-amber-500")} />
              <span>{isFlagged ? "Flagged" : "Flag Item"}</span>
            </Button>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border pt-3">
          <div className="flex items-center gap-2">
            {user && <UserAccountMenu avatarUrl={user.avatarUrl ?? null} />}
            <ThemeToggle />
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={handleRequestExit}
            className="min-h-[44px] text-xs gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{shouldConfirmExit ? "Save & Exit" : "Exit"}</span>
          </Button>
        </div>
      </ResponsiveModal>

      {/* Viewport-Safe Clinical Calculator Modal */}
      <ResponsiveModal
        open={showCalculator}
        onClose={() => setShowCalculator(false)}
        ariaLabel="Clinical Nursing Calculator"
        panelClassName="max-w-sm p-4 space-y-3"
      >
        <div className="flex items-center justify-between border-b border-border pb-2">
          <span className="font-brand font-bold text-xs flex items-center gap-1.5 text-foreground">
            <Calculator className="w-4 h-4 text-brand-teal" /> Clinical Nursing Calculator
          </span>
          <button
            type="button"
            onClick={() => setShowCalculator(false)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-foreground-secondary hover:text-foreground hover:bg-surface-muted text-xs"
            aria-label="Close calculator"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1 rounded-lg bg-surface-muted p-0.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setCalcTab("standard")}
            className={cn(
              "min-h-[38px] rounded-md py-1.5 transition-colors",
              calcTab === "standard" ? "bg-surface text-foreground shadow-xs" : "text-foreground-secondary"
            )}
          >
            Standard
          </button>
          <button
            type="button"
            onClick={() => setCalcTab("dosage")}
            className={cn(
              "min-h-[38px] rounded-md py-1.5 transition-colors",
              calcTab === "dosage" ? "bg-surface text-foreground shadow-xs" : "text-foreground-secondary"
            )}
          >
            Dosage (D/H × V)
          </button>
          <button
            type="button"
            onClick={() => setCalcTab("iv")}
            className={cn(
              "min-h-[38px] rounded-md py-1.5 transition-colors",
              calcTab === "iv" ? "bg-surface text-foreground shadow-xs" : "text-foreground-secondary"
            )}
          >
            IV Drip Rate
          </button>
        </div>

        {calcTab === "standard" ? (
          <CustomMiniCalculator />
        ) : calcTab === "dosage" ? (
          <div className="space-y-2.5 text-xs">
            <div>
              <label htmlFor="calc-desired-dose" className="text-[11px] font-semibold text-foreground-secondary">Desired Dose (D)</label>
              <input
                id="calc-desired-dose"
                type="number"
                step="any"
                value={desiredDose}
                onChange={(e) => setDesiredDose(e.target.value)}
                className="w-full h-10 sm:h-9 px-2.5 rounded-lg border border-border bg-background text-base sm:text-xs font-mono"
              />
            </div>
            <div>
              <label htmlFor="calc-dose-on-hand" className="text-[11px] font-semibold text-foreground-secondary">Dose on Hand (H)</label>
              <input
                id="calc-dose-on-hand"
                type="number"
                step="any"
                value={doseOnHand}
                onChange={(e) => setDoseOnHand(e.target.value)}
                className="w-full h-10 sm:h-9 px-2.5 rounded-lg border border-border bg-background text-base sm:text-xs font-mono"
              />
            </div>
            <div>
              <label htmlFor="calc-vehicle-qty" className="text-[11px] font-semibold text-foreground-secondary">Vehicle Quantity (V)</label>
              <input
                id="calc-vehicle-qty"
                type="number"
                step="any"
                value={vehicleQty}
                onChange={(e) => setVehicleQty(e.target.value)}
                className="w-full h-10 sm:h-9 px-2.5 rounded-lg border border-border bg-background text-base sm:text-xs font-mono"
              />
            </div>
            <div className="pt-2 border-t border-border flex justify-between font-bold text-xs text-brand-teal">
              <span>(D / H) × V</span>
              <span className="font-mono">
                {dosageResult !== null ? `Result: ${dosageResult}` : "Enter H > 0"}
              </span>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5 text-xs">
            <div>
              <label htmlFor="calc-iv-volume" className="text-[11px] font-semibold text-foreground-secondary">Total Volume (mL)</label>
              <input
                id="calc-iv-volume"
                type="number"
                step="any"
                value={ivVolume}
                onChange={(e) => setIvVolume(e.target.value)}
                className="w-full h-10 sm:h-9 px-2.5 rounded-lg border border-border bg-background text-base sm:text-xs font-mono"
              />
            </div>
            <div>
              <label htmlFor="calc-iv-drop-factor" className="text-[11px] font-semibold text-foreground-secondary">Drop Factor (gtt/mL)</label>
              <input
                id="calc-iv-drop-factor"
                type="number"
                step="any"
                value={ivDropFactor}
                onChange={(e) => setIvDropFactor(e.target.value)}
                className="w-full h-10 sm:h-9 px-2.5 rounded-lg border border-border bg-background text-base sm:text-xs font-mono"
              />
            </div>
            <div>
              <label htmlFor="calc-iv-minutes" className="text-[11px] font-semibold text-foreground-secondary">Infusion Time (minutes)</label>
              <input
                id="calc-iv-minutes"
                type="number"
                step="any"
                value={ivMinutes}
                onChange={(e) => setIvMinutes(e.target.value)}
                className="w-full h-10 sm:h-9 px-2.5 rounded-lg border border-border bg-background text-base sm:text-xs font-mono"
              />
            </div>
            <div className="pt-2 border-t border-border flex flex-col gap-0.5 font-bold text-xs text-brand-teal">
              <div className="flex justify-between">
                <span>Manual Flow Rate:</span>
                <span className="font-mono">
                  {ivResult ? `${ivResult.gttPerMin} gtt/min` : "Enter time > 0"}
                </span>
              </div>
              <div className="flex justify-between text-[11px] text-foreground-secondary">
                <span>Pump Rate:</span>
                <span className="font-mono">
                  {ivResult ? `${ivResult.mlPerHr} mL/hr` : "—"}
                </span>
              </div>
            </div>
          </div>
        )}
      </ResponsiveModal>

      {/* Explicit Exit Confirmation Modal for Active Exam/Tutor Attempts */}
      <ExamExitConfirmationModal
        open={showExitModal}
        examTitle={examTitle}
        mode={mode}
        answeredCount={answeredCount}
        totalQuestions={totalQuestions}
        isSaving={isExiting}
        saveError={exitError}
        onCancel={() => {
          setExitError(null);
          setShowExitModal(false);
        }}
        onConfirmSaveAndExit={() => void handleConfirmSaveAndExit()}
      />

      {/* Main Examination Canvas */}
      <main className="flex-1 mx-auto max-w-5xl w-full px-3 py-3 sm:px-5 sm:py-4 lg:px-6 lg:py-5">{children}</main>
    </div>
  );
}
