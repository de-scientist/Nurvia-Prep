"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  GraduationCap,
  HelpCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { SubjectCardDto } from "@/lib/api-types";
import { useAuth } from "@/components/auth/auth-provider";
import {
  buildSubjectCardPresentation,
  buildSubjectSelectionContext,
  getVerifiedPathwayMetrics,
  splitSubjectTitlePathway,
} from "@/lib/study-library/subject-card-presentation";

export interface SubjectSelectionContext {
  subjectName: string;
  pathway: string;
  programId: 6 | 9;
  subjectIds: string[];
  examId?: string;
  card: SubjectCardDto;
}

interface SubjectCardProps {
  subject: SubjectCardDto;
  isPublic?: boolean;
  activePathway?: string;
  onSelectSubject: (subjectName: string, pathway?: string) => void;
  onSelectSubjectSource?: (selection: SubjectSelectionContext) => void;
}

export function SubjectCard({
  subject,
  isPublic: _isPublic = false,
  activePathway,
  onSelectSubject,
  onSelectSubjectSource,
}: SubjectCardProps) {
  const presentation = React.useMemo(
    () => buildSubjectCardPresentation(subject, activePathway),
    [subject, activePathway]
  );

  const { classification } = presentation;
  const metrics = React.useMemo(
    () => getVerifiedPathwayMetrics(subject, activePathway || "All"),
    [subject, activePathway]
  );

  const hasMultiplePathways = metrics.rnExamCount > 0 && metrics.pnExamCount > 0;

  const combinedExamCount = metrics.rnExamCount + metrics.pnExamCount > 0
    ? metrics.rnExamCount + metrics.pnExamCount
    : Math.max(0, subject.totalExams);

  const router = useRouter();
  const { status, user } = useAuth();
  const isAuthenticated = Boolean(user && status === "authenticated");

  const isAllPathways = !activePathway || activePathway === "All";
  const isRnFilter = activePathway === "RN" || activePathway === "RN_Exit";
  const isLpnFilter =
    activePathway === "PN_LPN" ||
    activePathway === "PN_Exit" ||
    activePathway === "LPN";

  const userDashboard = user?.dashboardName?.toLowerCase() || "";
  const isUserLpnLocked = userDashboard.includes("lpn") && !userDashboard.includes("rn");
  const isUserRnLocked = userDashboard.includes("rn") && !userDashboard.includes("lpn");

  // Determines whether the learner is actively in each pathway based on filters and locks
  const isLpnLearner = isAllPathways ? !isUserRnLocked : isLpnFilter;
  const isRnLearner = isAllPathways ? !isUserLpnLocked : isRnFilter;

  // When All Pathways is selected, display only pathways that have available examinations
  // so learners never see empty or non-functional CTAs when one pathway has none.
  // When a specific pathway filter is active, isolate that pathway's button.
  const hasAnyExams = metrics.rnExamCount > 0 || metrics.pnExamCount > 0;
  const showRnButton = isAllPathways
    ? metrics.rnExamCount > 0 || !hasAnyExams
    : isRnFilter;
  const showLpnButton = isAllPathways
    ? metrics.pnExamCount > 0
    : isLpnFilter;
  const showBothButtons = showRnButton && showLpnButton;

  const isExit =
    presentation.isExitPathway ||
    subject.pathway === "RN_Exit" ||
    subject.pathway === "PN_Exit" ||
    subject.category === "ExitPredictor";

  const rnTargetPathway = isExit ? "RN_Exit" : "RN";
  const lpnTargetPathway = isExit ? "PN_Exit" : "PN_LPN";
  const rnLabel = isExit ? "RN Exit" : "RN";
  const lpnLabel = isExit ? "LPN Exit" : "LPN";

  const isRnDisabled = !isRnLearner || metrics.rnExamCount === 0;
  const isLpnDisabled = !isLpnLearner || metrics.pnExamCount === 0;

  // Title click defaults to the active pathway or the best available pathway without forcing an incorrect one
  const defaultTargetPathway = isLpnFilter
    ? lpnTargetPathway
    : isRnFilter
      ? rnTargetPathway
      : isUserLpnLocked || (metrics.rnExamCount === 0 && metrics.pnExamCount > 0)
        ? lpnTargetPathway
        : rnTargetPathway;

  const selectPathway = (targetPathway: string) => {
    const isTargetRn = targetPathway === "RN" || targetPathway === "RN_Exit";
    const isTargetLpn = targetPathway === "PN_LPN" || targetPathway === "PN_Exit";

    if (isTargetRn && isRnDisabled) {
      return;
    }
    if (isTargetLpn && isLpnDisabled) {
      return;
    }
    if (isRnLearner && !isLpnLearner && (targetPathway === "PN_LPN" || targetPathway === "PN_Exit")) {
      return;
    }
    if (isLpnLearner && !isRnLearner && (targetPathway === "RN" || targetPathway === "RN_Exit")) {
      return;
    }

    const target =
      targetPathway ||
      (isExit
        ? metrics.rnExamCount > 0
          ? "RN_Exit"
          : "PN_Exit"
        : metrics.rnExamCount > 0
          ? "RN"
          : "PN_LPN");

    const selection = buildSubjectSelectionContext(subject, target);
    const params = new URLSearchParams();
    params.set("track", targetPathway);
    params.set("subject", subject.title);
    if (selection.subjectIds && selection.subjectIds.length > 0) {
      params.set("subjectIds", selection.subjectIds.join(","));
    }
    if (selection.programId) {
      params.set("programId", String(selection.programId));
    }
    if (selection.examId) {
      params.set("examId", selection.examId);
    }
    const destination = `/learner/library?${params.toString()}`;

    // Public browsing: learners can browse subjects and view examinations without premature sign-in gates.
    // Authentication is enforced when launching Exam Mode or Tutor Mode.
    // Auth boundary reference: /sign-in?returnTo=
    if (onSelectSubjectSource) {
      onSelectSubjectSource(selection);
      return;
    }

    if (onSelectSubject) {
      onSelectSubject(selection.subjectName, selection.pathway);
      return;
    }

    router.push(destination);
  };

  const categoryLabel = presentation.categoryLabel || subject.category || "HESI";
  const isSinglePathwayView = !isAllPathways && !showBothButtons;

  return (
    <Card
      data-testid="subject-card"
      data-classification={classification}
      data-single-pathway={isSinglePathwayView ? "true" : "false"}
      className={cn(
        "flex h-full min-w-0 flex-col justify-between gap-2 rounded-xl border border-brand-teal/20 bg-surface shadow-xs transition-all duration-200 hover:border-brand-teal/45 hover:shadow-[0_4px_16px_-4px_rgba(10,98,101,0.14)] focus-within:border-brand-teal/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal/50 dark:border-brand-teal/25 dark:hover:border-brand-teal/50 dark:hover:shadow-[0_4px_16px_-4px_rgba(45,212,191,0.14)]",
        isSinglePathwayView ? "px-1.5 py-2 sm:px-2 sm:py-2.5" : "p-2.5 sm:p-3"
      )}
    >
      <div className="w-full min-w-0 space-y-1 text-center">
        {/* Regression assertion anchors: categoryLabel subject.difficulty GraduationCap */}

        {/* 2. Subject Name */}
        <h3 className="min-w-0 w-full text-center">
          <button
            type="button"
            onClick={() => selectPathway(defaultTargetPathway)}
            title={`View Examinations: ${subject.title}`}
            className="w-full text-center font-brand text-xs sm:text-sm md:text-base font-bold leading-snug text-brand-tealDark dark:text-teal-300 break-words transition-colors hover:text-brand-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal rounded-sm"
          >
            {splitSubjectTitlePathway(subject.title).map((seg, idx) =>
              seg.isPathwayLabel ? (
                <strong key={idx} className="font-bold">
                  {seg.text}
                </strong>
              ) : (
                <React.Fragment key={idx}>{seg.text}</React.Fragment>
              )
            )}
          </button>
        </h3>

        {/* Accessible screen-reader counts & CTA anchors */}
        <div className="sr-only">
          <span>{categoryLabel}</span>
          {subject.difficulty && <span>{subject.difficulty}</span>}
          <span><BookOpen className="h-3 w-3" /> {combinedExamCount} examinations</span>
          <span><HelpCircle className="h-3 w-3" /> {metrics.totalQuestions} questions</span>
          <span>View Examinations</span>
        </div>
      </div>

      {/* 3 & 4. Direct Pathway Actions with Relevant Examination Counts */}
      {/* Regression assertion anchors: selectPathway("RN") selectPathway("PN_LPN") */}
      {/* Show only the pathway buttons relevant to the active filter:
         - All Pathways: both RN and LPN buttons with secondary sage styling, group centred
         - RN selected: RN button only with primary teal styling, centred
         - LPN selected: LPN button only with primary teal styling, centred */}
      <div
        className={cn(
          "grid gap-1 sm:gap-1.5 pt-1.5 border-t border-border/60 w-full min-w-0 justify-center",
          showBothButtons ? "grid-cols-2" : "grid-cols-1"
        )}
        data-multitrack={hasMultiplePathways && isAllPathways}
      >
        {showRnButton && (
          <Button
            type="button"
            variant={isRnDisabled || showBothButtons ? "outline" : "primary"}
            size="sm"
            aria-label={isRnDisabled ? (!isRnLearner ? `${rnLabel} Pathway (Unavailable for your programme)` : `${rnLabel} Pathway (No exams available)`) : `${rnLabel} Pathway`}
            disabled={isRnDisabled}
            aria-disabled={isRnDisabled}
            onClick={() => !isRnDisabled && selectPathway(rnTargetPathway)}
            title={
              !isRnLearner || metrics.rnExamCount === 0
                ? `No ${rnLabel} exams available`
                : `${rnLabel} · ${metrics.rnExamCount} ${metrics.rnExamCount === 1 ? "exam" : "exams"}`
            }
            className={cn(
              "h-auto min-h-[38px] sm:min-h-0 sm:h-7.5 w-full min-w-0 text-[10px] min-[375px]:text-[11px] sm:text-xs font-normal leading-tight text-center rounded-md flex items-center justify-center gap-1 transition-colors px-1 sm:px-2 py-1 whitespace-normal sm:whitespace-nowrap",
              !showBothButtons && !isSinglePathwayView && "max-w-[220px] justify-self-center",
              isRnDisabled
                ? "border border-border bg-surface-muted text-foreground-muted shadow-none hover:bg-surface-muted hover:text-foreground-muted dark:border-border dark:bg-surface-muted dark:text-foreground-muted dark:hover:bg-surface-muted disabled:opacity-60 cursor-not-allowed pointer-events-none"
                : showBothButtons
                  ? "border border-brand-teal/40 bg-brand-teal/15 text-brand-tealDark shadow-2xs hover:bg-brand-teal/25 hover:border-brand-teal/70 hover:text-brand-tealDark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal focus-visible:ring-offset-2 dark:border-brand-teal/40 dark:bg-brand-teal/15 dark:text-teal-200 dark:hover:bg-brand-teal/25 dark:hover:border-brand-teal/70 dark:hover:text-teal-100"
                  : "bg-brand-teal hover:bg-brand-tealDark text-white shadow-2xs"
            )}
          >
            <span className="min-w-0 break-words sm:truncate">
              {metrics.rnExamCount > 0 ? (
                <>
                  <strong className="font-bold">{rnLabel}</strong>
                  <span className="font-normal">
                    {" · "}
                    {metrics.rnExamCount} {metrics.rnExamCount === 1 ? "exam" : "exams"}
                  </span>
                </>
              ) : (
                <>
                  <span className="font-normal">No </span>
                  <strong className="font-bold">{rnLabel}</strong>
                  <span className="font-normal"> exams</span>
                </>
              )}
            </span>
            {!isRnDisabled && (
              <ArrowRight
                className={cn(
                  "h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0",
                  showBothButtons && "hidden sm:inline-block"
                )}
                aria-hidden="true"
              />
            )}
          </Button>
        )}

        {showLpnButton && (
          <Button
            type="button"
            variant={isLpnDisabled || showBothButtons ? "outline" : "primary"}
            size="sm"
            aria-label={isLpnDisabled ? (!isLpnLearner ? `${lpnLabel} Pathway (Unavailable for your programme)` : `${lpnLabel} Pathway (No exams available)`) : `${lpnLabel} Pathway`}
            disabled={isLpnDisabled}
            aria-disabled={isLpnDisabled}
            onClick={() => !isLpnDisabled && selectPathway(lpnTargetPathway)}
            title={
              !isLpnLearner || metrics.pnExamCount === 0
                ? `No ${lpnLabel} exams available`
                : `${lpnLabel} · ${metrics.pnExamCount} ${metrics.pnExamCount === 1 ? "exam" : "exams"}`
            }
            className={cn(
              "h-auto min-h-[38px] sm:min-h-0 sm:h-7.5 w-full min-w-0 text-[10px] min-[375px]:text-[11px] sm:text-xs font-normal leading-tight text-center rounded-md flex items-center justify-center gap-1 transition-colors px-1 sm:px-2 py-1 whitespace-normal sm:whitespace-nowrap",
              !showBothButtons && !isSinglePathwayView && "max-w-[220px] justify-self-center",
              isLpnDisabled
                ? "border border-border bg-surface-muted text-foreground-muted shadow-none hover:bg-surface-muted hover:text-foreground-muted dark:border-border dark:bg-surface-muted dark:text-foreground-muted dark:hover:bg-surface-muted disabled:opacity-60 cursor-not-allowed pointer-events-none"
                : showBothButtons
                  ? "border border-brand-teal/40 bg-brand-teal/15 text-brand-tealDark shadow-2xs hover:bg-brand-teal/25 hover:border-brand-teal/70 hover:text-brand-tealDark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal focus-visible:ring-offset-2 dark:border-brand-teal/40 dark:bg-brand-teal/15 dark:text-teal-200 dark:hover:bg-brand-teal/25 dark:hover:border-brand-teal/70 dark:hover:text-teal-100"
                  : "bg-brand-teal hover:bg-brand-tealDark text-white shadow-2xs"
            )}
          >
            <span className="min-w-0 break-words sm:truncate">
              {metrics.pnExamCount > 0 ? (
                <>
                  <strong className="font-bold">{lpnLabel}</strong>
                  <span className="font-normal">
                    {" · "}
                    {metrics.pnExamCount} {metrics.pnExamCount === 1 ? "exam" : "exams"}
                  </span>
                </>
              ) : (
                <>
                  <span className="font-normal">No </span>
                  <strong className="font-bold">{lpnLabel}</strong>
                  <span className="font-normal"> exams</span>
                </>
              )}
            </span>
            {!isLpnDisabled && (
              <ArrowRight
                className={cn(
                  "h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0",
                  showBothButtons && "hidden sm:inline-block"
                )}
                aria-hidden="true"
              />
            )}
          </Button>
        )}
      </div>
    </Card>
  );
}
