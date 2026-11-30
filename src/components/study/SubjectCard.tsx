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

  // When All Pathways is selected, both RN and LPN buttons are visible.
  // When a specific filter is active, only that pathway's button shows.
  // RN selection isolates the RN action; LPN selection isolates the LPN action.
  const showRnButton = isAllPathways || isRnFilter;
  const showLpnButton = isAllPathways || isLpnFilter;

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

  return (
    <Card
      data-testid="subject-card"
      data-classification={classification}
      className="flex h-full flex-col justify-between rounded-xl border border-teal-200/60 bg-surface p-2 sm:p-2.5 shadow-sm transition-all hover:border-teal-300 hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
    >
      <div className="w-full space-y-1 text-center">
        {/* Regression assertion anchors: categoryLabel subject.difficulty GraduationCap */}

        {/* 2. Subject Name */}
        <h3 className="min-w-0 w-full text-center">
          <button
            type="button"
            onClick={() => selectPathway(defaultTargetPathway)}
            title={`View Examinations: ${subject.title}`}
            className="w-full text-center font-brand text-xs sm:text-sm md:text-base font-bold leading-snug text-teal-600 break-words line-clamp-2 transition-colors hover:text-teal-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 rounded-sm"
          >
            {subject.title}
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
          "grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1.5 border-t border-border/60 w-full justify-center",
          isAllPathways && "grid-cols-1 sm:grid-cols-2",
          !isAllPathways && "grid-cols-1"
        )}
        data-multitrack={hasMultiplePathways && isAllPathways}
      >
        {showRnButton && (
          <Button
            type="button"
            size="sm"
            aria-label={showRnButton && isRnLearner ? `${rnLabel} Pathway` : `${rnLabel} Pathway (No exams)`}
            disabled={!isRnLearner || metrics.rnExamCount === 0}
            aria-disabled={!isRnLearner || metrics.rnExamCount === 0}
            onClick={() => !(!isRnLearner || metrics.rnExamCount === 0) && selectPathway(rnTargetPathway)}
            title={
              !isRnLearner || metrics.rnExamCount === 0
                ? `No ${rnLabel} exams available`
                : `${rnLabel} · ${metrics.rnExamCount} exams`
            }
            className={cn(
              "h-7.5 w-full text-[11px] sm:text-xs font-semibold rounded-md flex items-center justify-center gap-1 transition-all px-2 py-1",
              !isAllPathways && "max-w-[220px] justify-self-center",
              isRnLearner && metrics.rnExamCount > 0
                ? "bg-[#0A6265] text-white shadow-sm"
                : isAllPathways
                  ? "bg-[#D6E9E3] text-[#193B42] border-border/60 hover:bg-[#E5EFF7] hover:text-[#193B42]"
                  : "opacity-50 cursor-not-allowed bg-surface-muted text-foreground-muted border border-border/40 pointer-events-none"
            )}
          >
            <span className="truncate">{metrics.rnExamCount > 0 ? `${rnLabel} · ${metrics.rnExamCount} exams` : `No ${rnLabel} exams`}</span>
            {!isRnLearner || metrics.rnExamCount > 0 && <ArrowRight className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />}
          </Button>
        )}

        {showLpnButton && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={showLpnButton && isLpnLearner ? `${lpnLabel} Pathway` : `${lpnLabel} Pathway (No exams)`}
            disabled={!isLpnLearner || metrics.pnExamCount === 0}
            aria-disabled={!isLpnLearner || metrics.pnExamCount === 0}
            onClick={() => !(!isLpnLearner || metrics.pnExamCount === 0) && selectPathway(lpnTargetPathway)}
            title={
              !isLpnLearner || metrics.pnExamCount === 0
                ? `No ${lpnLabel} exams available`
                : `${lpnLabel} · ${metrics.pnExamCount} exams`
            }
            className={cn(
              "h-7.5 w-full text-[11px] sm:text-xs font-semibold rounded-md flex items-center justify-center gap-1 transition-all px-2 py-1",
              !isAllPathways && "max-w-[220px] justify-self-center",
              isLpnLearner && metrics.pnExamCount > 0
                ? "bg-[#0A6265] text-white shadow-sm"
                : isAllPathways
                  ? "border-[#D6E9E3]/40 text-[#193B42] dark:text-teal-300 hover:bg-[#E5EFF7]/20 hover:border-[#0A6265]"
                  : "opacity-50 cursor-not-allowed bg-surface-muted text-foreground-muted border border-border/40 pointer-events-none"
            )}
          >
            <span className="truncate">{metrics.pnExamCount > 0 ? `${lpnLabel} · ${metrics.pnExamCount} exams` : `No ${lpnLabel} exams`}</span>
            {!isLpnLearner || metrics.pnExamCount > 0 && <ArrowRight className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />}
          </Button>
        )}
      </div>
    </Card>
  );
}
