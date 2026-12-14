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
  ListChecks,
  Settings,
  Power,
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
  bottomBar?: React.ReactNode;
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
  bottomBar,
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

  const questionsLeft = Math.max(0, totalQuestions - (answeredCount ?? 0));

  return (
    <div
      className="flex min-h-[100dvh] flex-col bg-background text-foreground"
      style={{ "--exam-header-height": "104px" } as React.CSSProperties}
    >
      {/* Focused Compact Exam Top Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur-md pt-safe">
        {/* Primary Header Bar: Branding, Exam Title & Total Questions (left) | Account, Questions Left & Time Left (right) */}
        <div className="mx-auto flex min-h-12 max-w-7xl items-center justify-between gap-2 sm:gap-3 px-3 py-1.5 sm:px-5">
          {/* Left: Brand Identity, Exam Title & Total Question Count */}
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1 overflow-hidden">
            <button
              type="button"
              onClick={handleRequestExit}
              aria-label={shouldConfirmExit ? "Exit examination to dashboard" : "Return to Learner Dashboard"}
              className="shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal flex items-center gap-1.5"
            >
              <Logo size="sm" variant="symbol" withLink={false} />
            </button>
            <div className="flex flex-col min-w-0 flex-1 overflow-hidden">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-xs sm:text-sm font-bold text-[#193B42] dark:text-[#F1F6F4] shrink-0">
                  QuizNurse
                </span>
                <Badge
                  variant={mode === "Review" ? "teal" : mode === "Exam" ? "destructive" : "info"}
                  className="text-[10px] py-0 px-1.5 whitespace-nowrap shrink-0"
                >
                  <span className="hidden sm:inline">{modeBadge || `${mode} Mode`}</span>
                  <span className="sm:hidden">{mode}</span>
                </Badge>
                {pathway && (
                  <Badge variant="outline" className="hidden md:inline-flex text-[10px] py-0 px-2 shrink-0">
                    {pathway}
                  </Badge>
                )}
              </div>
              <h1 className="text-[11px] sm:text-xs font-semibold text-[#0A6265] dark:text-teal-300 truncate">
                {examTitle}
              </h1>
              <span className="text-[10px] sm:text-[11px] font-medium text-foreground-secondary">
                Total Questions : {totalQuestions}
              </span>
            </div>
          </div>

          {/* Right: Learner/Guest Indicator, Questions Left, Time Left & Autosave */}
          <div className="flex flex-col items-end gap-0.5 shrink-0">
            <div className="flex items-center gap-1.5">
              {autosaveStatus !== "idle" && (
                <div role="status" aria-live="polite" className="flex items-center gap-1 text-[10px] font-medium whitespace-nowrap">
                  {autosaveStatus === "saving" && (
                    <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400 animate-pulse" title="Saving answer">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                      <span className="hidden md:inline">Saving...</span>
                    </span>
                  )}
                  {autosaveStatus === "saved" && (
                    <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400" title="Answer saved">
                      <CheckCircle2 className="w-3 h-3" />
                      <span className="hidden md:inline">Saved</span>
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
                      <AlertTriangle className="w-3 h-3" />
                      <span>Retry</span>
                    </button>
                  )}
                </div>
              )}

              {user ? (
                <div className="flex items-center shrink-0">
                  <UserAccountMenu avatarUrl={user.avatarUrl ?? null} />
                </div>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#0A6265]/25 bg-[#F1F6F4] dark:bg-[#193B42] px-2 py-0.5 text-[10px] font-bold text-[#0A6265] dark:text-[#D6E9E3]">
                  GUEST
                </span>
              )}
            </div>

            <div className="flex flex-col items-end text-[10px] sm:text-[11px] leading-tight">
              <span className="font-semibold text-foreground">
                Questions Left : {questionsLeft}
              </span>
              {showTimer && (
                <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                  Time Left : {isTimed ? formatTime(secondsRemaining) : formatTime(internalElapsed)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Secondary Toolbar (Reference Desktop & Mobile): Left (Question List, Settings, Standard Calculator) | Right (Dark Mode, Pause, End) */}
        <div
          data-testid="exam-secondary-toolbar"
          className="border-t border-[#0A6265]/15 bg-[#D6E9E3]/60 dark:bg-[#193B42]/70"
        >
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-1.5 sm:px-5">
            <div className="flex items-center gap-1.5">
              {onOpenQuestionGrid && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onOpenQuestionGrid}
                  aria-label="Open Question List"
                  title="Question List"
                  className="h-8 w-8 sm:h-8 sm:w-9 p-0 bg-surface border-[#0A6265]/30 text-[#0A6265] hover:bg-[#F1F6F4] dark:text-teal-300"
                >
                  <ListChecks className="w-4 h-4" />
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowMobileTools(true)}
                aria-label="Exam tools and settings"
                title="Settings"
                className="h-8 w-8 sm:h-8 sm:w-9 p-0 bg-surface border-[#0A6265]/30 text-[#0A6265] hover:bg-[#F1F6F4] dark:text-teal-300"
              >
                <Settings className="w-4 h-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowCalculator(!showCalculator)}
                aria-label="Open Standard Calculator"
                title="Standard Calculator"
                className={cn(
                  "h-8 w-8 sm:h-8 sm:w-9 p-0 bg-surface border-[#0A6265]/30 text-[#0A6265] hover:bg-[#F1F6F4] dark:text-teal-300",
                  showCalculator && "ring-2 ring-[#0A6265]/40"
                )}
              >
                <Calculator className="w-4 h-4" />
              </Button>
            </div>

            <div className="flex items-center gap-1.5">
              <ThemeToggle />
              {showTimer && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsPaused(!isPaused)}
                  aria-label={isPaused ? "Resume timer" : "Pause timer"}
                  title={isPaused ? "Resume" : "Pause"}
                  className="h-8 px-2.5 text-xs font-semibold bg-[#F5EDE2] hover:bg-[#F5EDE2]/80 border-[#C58B43]/50 text-[#193B42] dark:bg-[#193B42] dark:text-[#F5EDE2] gap-1"
                >
                  {isPaused ? <Play className="w-3.5 h-3.5 text-emerald-600" /> : <Pause className="w-3.5 h-3.5 text-[#C58B43]" />}
                  <span>{isPaused ? "Resume" : "Pause"}</span>
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={showSubmitExam && onSubmitExam ? onSubmitExam : handleRequestExit}
                aria-label={showSubmitExam ? "End examination" : "Exit examination"}
                data-testid="exam-exit-button"
                title={showSubmitExam ? "End Examination" : shouldConfirmExit ? "Save & Exit" : "Exit"}
                className="h-8 px-2.5 text-xs font-semibold bg-surface hover:bg-rose-50 border-rose-500/45 text-rose-700 dark:text-rose-300 dark:hover:bg-rose-950/40 gap-1"
              >
                <Power className="w-3.5 h-3.5" />
                <span>End</span>
              </Button>
            </div>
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

      {/* Viewport-Safe Standard Calculator Modal */}
      <ResponsiveModal
        open={showCalculator}
        onClose={() => setShowCalculator(false)}
        ariaLabel="Standard Calculator"
        panelClassName="max-w-sm p-4 space-y-3"
      >
        <div className="flex items-center justify-between border-b border-border pb-2">
          <span className="font-brand font-bold text-xs flex items-center gap-1.5 text-foreground">
            <Calculator className="w-4 h-4 text-brand-teal" /> Standard Calculator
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

        <CustomMiniCalculator />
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
      <main
        className={cn(
          "flex-1 mx-auto max-w-5xl w-full px-3 py-3 sm:px-5 sm:py-4 lg:px-6 lg:py-4",
          bottomBar && "pb-28 sm:pb-20"
        )}
      >
        {children}
      </main>

      {/* Fixed Bottom Navigation Bar */}
      {bottomBar && (
        <div
          data-testid="exam-bottom-navigation"
          className="fixed bottom-0 inset-x-0 z-30 border-t border-border bg-surface/95 backdrop-blur-md shadow-[0_-2px_10px_rgba(0,0,0,0.06)]"
        >
          <div className="mx-auto max-w-7xl px-3 py-2 sm:px-5">{bottomBar}</div>
        </div>
      )}
    </div>
  );
}
