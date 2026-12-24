"use client";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { ExamShell } from "@/components/layout/exam-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Bookmark,
  ClipboardList,
  Sparkles,
  CheckCircle2,
  Lightbulb,
  XCircle,
  MinusCircle,
  FileText,
  Eraser,
  Star,
  Pin,
  Flag,
  Highlighter,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { nurviaApi } from "@/lib/api-client";
import { fetchSubscriptionStatus } from "@/lib/subscriptions/client-status";
import { createAutosaveTracker } from "@/lib/attempts/autosave-tracker.mjs";
import { TutorModePanel } from "@/components/exam/TutorModePanel";
import { ExamLoadingScreen } from "@/components/exam/ExamLoadingScreen";
import { StageProgressBar } from "@/components/exam/StageProgressBar";
import { AssessmentResultsDashboard } from "@/components/exam/AssessmentResultsDashboard";
import { ReviewWorkspace } from "@/components/exam/ReviewWorkspace";
import { ContextualTutorWorkspace } from "@/components/exam/ContextualTutorWorkspace";
import { QuestionNavigatorModal } from "@/components/exam/QuestionNavigatorModal";
import { SubmitConfirmationModal } from "@/components/exam/SubmitConfirmationModal";
import { TrialSubscriptionGateModal } from "@/components/exam/TrialSubscriptionGateModal";
import { ResponsiveModal } from "@/components/ui/responsive-modal";
import {
  StartAttemptResultDto,
  SubmittedExamResultDto,
  ExamReviewContentDto,
  ReviewQuestionDto,
  ExamLayout,
  ExamModePermissionsDto,
  TutorEvaluateResponseDto,
  TutorHintResponseDto,
} from "@/lib/api-types";
import {
  isOptionAuthoritativelyCorrect,
  isResponseAnswered,
  scoreCanonicalQuestion,
  wasCanonicalOptionSelected,
} from "@/lib/attempts/strata-answer-core.mjs";
import { normalizeExamModeParam } from "@/lib/attempts/exam-mode-utils.mjs";
import {
  canTransitionStage,
  getStageAvailability,
  loadExamViewState,
  resolveAttemptLifecycleStatus,
  resolveExamExperiencePermissions,
  saveExamViewState,
  type ExamExperienceStage,
  type ReviewFilterKey,
} from "@/lib/attempts/exam-experience-state";
import { QuestionRendererRegistry, RendererQuestion } from "@/components/exam/renderers";
import { RichQuestionContent } from "@/components/exam/RichQuestionContent";
import { useAuth } from "@/components/auth/auth-provider";
import {
  LearnerVerificationModal,
  VerificationStatusRecoveryCard,
} from "@/components/auth/LearnerVerificationModal";
import {
  normalizeExhibits,
  isCaseStudyQuestion,
  resolveAuthoritativeCaseStudyId,
  getCaseStudyNavigation,
} from "@/lib/content/case-study-normalizer";
import {
  computeBoundedQuestionIndex,
  resolveArrowKeyDirection,
  shouldIgnoreQuestionArrowKey,
} from "@/lib/attempts/keyboard-navigation";

type DeliveryMode = "Review" | "Exam" | "Tutor";
type LayoutPolicy = "AllInOneOnly" | "SequentialOnly" | "Both" | null;

function formatUtcTimestamp(iso?: string | null): string {
  if (!iso) return "—";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatAllocatedMinutes(minutes?: number | null): string {
  if (typeof minutes !== "number" || !Number.isFinite(minutes) || minutes <= 0) {
    return "Untimed";
  }
  return `${Math.round(minutes)} min`;
}

function formatElapsedDuration(seconds?: number | null): string {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 0) {
    return "—";
  }
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  if (mins === 0) return `${secs}s`;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

function toReviewQuestionDto(
  q: RendererQuestion,
  answer?: string | null,
  isFlagged = false,
  tutorEval?: TutorEvaluateResponseDto | null
): ReviewQuestionDto {
  const effectiveAnswer = answer ?? q.learnerResponse ?? undefined;
  const isUnanswered = !isResponseAnswered(effectiveAnswer);
  const scored = tutorEval
    ? {
        isCorrect: tutorEval.isCorrect,
        isPartiallyCorrect:
          !tutorEval.isCorrect &&
          tutorEval.pointsAwarded > 0 &&
          tutorEval.pointsAwarded < tutorEval.maxPoints,
        pointsAwarded: tutorEval.pointsAwarded,
        maxPoints: tutorEval.maxPoints,
      }
    : scoreCanonicalQuestion(q as unknown as Record<string, unknown>, effectiveAnswer);
  const isCorrect = tutorEval
    ? tutorEval.isCorrect
    : !isUnanswered && (scored.isCorrect || Boolean(q.isCorrect));
  const isPartiallyCorrect = tutorEval
    ? scored.isPartiallyCorrect
    : !isUnanswered && Boolean(q.isPartiallyCorrect ?? scored.isPartiallyCorrect);

  return {
    questionId: q.id,
    numericId: q.numericId,
    guidId: q.guidId,
    sectionId: q.sectionId,
    sectionGuidId: q.sectionGuidId,
    sectionName: q.sectionName,
    orderIndex: q.orderIndex ?? 0,
    stem: q.stem,
    metaStem: q.metaStem,
    instructions: q.instructions,
    questionType: q.questionType as ReviewQuestionDto["questionType"],
    cognitiveSkill: (q.cognitiveSkill ?? "RecognizeCues") as ReviewQuestionDto["cognitiveSkill"],
    clientNeedCategory: (q.clientNeedCategory ?? "ManagementOfCare") as ReviewQuestionDto["clientNeedCategory"],
    difficulty: q.difficulty,
    learningObjectives: q.learningObjectives,
    resources: q.resources,
    prerequisites: q.prerequisites,
    generalRationale: q.generalRationale,
    learnerResponse: effectiveAnswer,
    isCorrect,
    isPartiallyCorrect,
    isUnanswered,
    isFlagged,
    allowPartialCredit: q.allowPartialCredit,
    pointsAwarded: q.pointsAwarded ?? (isUnanswered ? 0 : scored.pointsAwarded),
    maxPoints: q.maxPoints ?? scored.maxPoints ?? 1,
    options: q.options.map((o) => ({
      id: o.id,
      numericId: o.numericId,
      optionIndex: o.optionIndex,
      optionText: o.optionText,
      description: o.description,
      data: o.data,
      label: o.label,
      order: o.order,
      link: o.link,
      isCorrect: isOptionAuthoritativelyCorrect(o, q.correctAnswerMeta),
      specificRationale: o.specificRationale,
      wasSelected:
        Boolean(o.wasSelected) ||
        wasCanonicalOptionSelected(o.id, effectiveAnswer) ||
        (o.numericId !== undefined &&
          wasCanonicalOptionSelected(String(o.numericId), effectiveAnswer)),
    })),
    caseStudyId: q.caseStudyId || resolveAuthoritativeCaseStudyId(q as any) || undefined,
    caseStudyTitle: q.caseStudyTitle,
    exhibits: (normalizeExhibits(q.exhibits) as ReviewQuestionDto["exhibits"]),
    media: q.media,
    matrix: q.matrix,
    blankSelectPassage: q.blankSelectPassage,
    highlightPassage: q.highlightPassage,
    correctAnswerMeta: q.correctAnswerMeta,
    contentIntegrityError: q.contentIntegrityError,
  };
}

function ExamSessionContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const {
    status,
    user,
    verificationStatus,
    verificationError,
    requiresEmailVerification,
    recheckVerification,
    signOut,
  } = useAuth();
  const [retryingVerification, setRetryingVerification] = React.useState(false);

  const attemptIdParam = searchParams?.get("attemptId");
  const examIdParam = searchParams?.get("examId");
  const modeParam = normalizeExamModeParam(searchParams?.get("mode"));
  const layoutParam = searchParams?.get("layout") as ExamLayout | null;
  const targetParam = searchParams?.get("target") || searchParams?.get("questionId");

  // Core session & explicit experience stage state
  const [attemptId, setAttemptId] = React.useState<string | null>(attemptIdParam);
  const [examTitle, setExamTitle] = React.useState<string>("QuizNurse Examination");
  const [pathway, setPathway] = React.useState<string | undefined>(undefined);
  const [examCategory, setExamCategory] = React.useState<string | undefined>(undefined);
  const [isTimed, setIsTimed] = React.useState<boolean>(true);
  const [attemptStatus, setAttemptStatus] = React.useState<string>("InProgress");
  const [stage, setStage] = React.useState<ExamExperienceStage>(
    modeParam === "Review" || modeParam === "Preview" ? "review" : "assessment"
  );

  const [questions, setQuestions] = React.useState<RendererQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = React.useState<number>(0);
  const targetAppliedRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (!targetParam || questions.length === 0) return;
    if (targetAppliedRef.current === targetParam) return;
    const normTarget = targetParam.trim().toLowerCase();
    const idx = questions.findIndex(
      (q) =>
        q.id.trim().toLowerCase() === normTarget ||
        (q.guidId && q.guidId.trim().toLowerCase() === normTarget) ||
        (q.numericId !== undefined && String(q.numericId) === targetParam.trim())
    );
    if (idx >= 0) {
      targetAppliedRef.current = targetParam;
      setCurrentIndex(idx);
    }
  }, [targetParam, questions]);
  const questionTopRef = React.useRef<HTMLDivElement | null>(null);
  const hasMountedQuestionNavRef = React.useRef(false);
  const [answers, setAnswers] = React.useState<Record<string, string>>({});
  const [flags, setFlags] = React.useState<Record<string, boolean>>({});
  const [highlightMode, setHighlightMode] = React.useState<boolean>(false);
  const [highlightedOptions, setHighlightedOptions] = React.useState<Record<string, string[]>>({});

  React.useEffect(() => {
    if (!attemptId || typeof window === "undefined") return;
    try {
      const raw = window.sessionStorage.getItem(`qn_highlights_${attemptId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          setHighlightedOptions(parsed as Record<string, string[]>);
        }
      } else {
        setHighlightedOptions({});
      }
    } catch {
      setHighlightedOptions({});
    }
  }, [attemptId]);

  const handleToggleHighlightOption = React.useCallback(
    (questionId: string, optionId: string) => {
      setHighlightedOptions((prev) => {
        const current = prev[questionId] ?? [];
        const exists = current.includes(optionId);
        const nextList = exists
          ? current.filter((id) => id !== optionId)
          : [...current, optionId];
        const next = { ...prev, [questionId]: nextList };
        if (attemptId && typeof window !== "undefined") {
          try {
            window.sessionStorage.setItem(`qn_highlights_${attemptId}`, JSON.stringify(next));
          } catch {
            // ignore storage quota errors
          }
        }
        return next;
      });
    },
    [attemptId]
  );
  const [secondsRemaining, setSecondsRemaining] = React.useState<number | undefined>(undefined);
  const [examInstructions, setExamInstructions] = React.useState<string | undefined>(undefined);
  const [deliveryMode, setDeliveryMode] = React.useState<DeliveryMode>(
    modeParam === "Tutor" ? "Tutor" : modeParam === "Preview" ? "Review" : modeParam || "Exam"
  );
  const [autosaveStatus, setAutosaveStatus] = React.useState<"saving" | "saved" | "idle" | "error">("idle");
  const [isLoading, setIsLoading] = React.useState<boolean>(false);
  const [loadingStage, setLoadingStage] = React.useState<number>(1);
  const [isSubmitting, setIsSubmitting] = React.useState<boolean>(false);

  // Layout state â€” defaults to Sequential during active exams and AllInOne during Review.
  const [layout, setLayout] = React.useState<ExamLayout>(
    layoutParam || (modeParam === "Review" || modeParam === "Preview" ? "AllInOne" : "Sequential")
  );
  const [layoutPolicy, setLayoutPolicy] = React.useState<LayoutPolicy>(null);
  const [modePermissions, setModePermissions] = React.useState<ExamModePermissionsDto | undefined>(undefined);
  const [configuredQuestionCount, setConfiguredQuestionCount] = React.useState<number | undefined>(undefined);
  const [integrityWarnings, setIntegrityWarnings] = React.useState<string[]>([]);
  const [modeSwitchNotice, setModeSwitchNotice] = React.useState<string | null>(null);
  const [reviewFilter, setReviewFilter] = React.useState<ReviewFilterKey>("All");

  // Contextual Tutor & Review return-state memory
  const [tutorQuestionId, setTutorQuestionId] = React.useState<string | null>(null);
  const [returnContext, setReturnContext] = React.useState<{
    questionId: string;
    filter: ReviewFilterKey;
    layout: ExamLayout;
  } | null>(null);

  // Review-mode study session (no graded attempt) and progressive Tutor reveal state.
  const [isReviewContent, setIsReviewContent] = React.useState<boolean>(false);
  const [isPreview, setIsPreview] = React.useState<boolean>(false);
  const [tutorEvaluations, setTutorEvaluations] = React.useState<Record<string, TutorEvaluateResponseDto>>({});
  const [tutorResponseJsons, setTutorResponseJsons] = React.useState<Record<string, string | null>>({});
  const [tutorHints, setTutorHints] = React.useState<Record<string, TutorHintResponseDto[]>>({});

  // Submission & modal state
  const [isSubmitModalOpen, setIsSubmitModalOpen] = React.useState<boolean>(false);
  const [isSubmitted, setIsSubmitted] = React.useState<boolean>(false);
  const [submittedResult, setSubmittedResult] = React.useState<SubmittedExamResultDto | null>(null);
  const [isQuestionGridOpen, setIsQuestionGridOpen] = React.useState<boolean>(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [submissionError, setSubmissionError] = React.useState<string | null>(null);
  const [failedSaveCount, setFailedSaveCount] = React.useState<number>(0);

  // Free trial allowance state
  const [isTrialSession, setIsTrialSession] = React.useState<boolean>(false);
  const [trialQuestionsRemaining, setTrialQuestionsRemaining] = React.useState<number | null>(null);
  const [isTrialGateOpen, setIsTrialGateOpen] = React.useState<boolean>(false);
  const [isFreeLimited, setIsFreeLimited] = React.useState<boolean>(false);
  const [freeAccessLimit, setFreeAccessLimit] = React.useState<number>(10);
  const [totalExamQuestions, setTotalExamQuestions] = React.useState<number | null>(null);
  const hasTriggeredTenthGateRef = React.useRef<boolean>(false);
  const [unfinishedChoiceAttemptId, setUnfinishedChoiceAttemptId] = React.useState<string | null>(null);
  const [isAttemptChoiceBusy, setIsAttemptChoiceBusy] = React.useState(false);
  const attemptChoiceBusyRef = React.useRef(false);

  // Font-size & Question Marker Preferences (persisted for active session)
  const DEFAULT_EXAM_FONT_SIZE = 15;
  const MIN_EXAM_FONT_SIZE = 12;
  const MAX_EXAM_FONT_SIZE = 24;
  const [examFontSize, setExamFontSize] = React.useState<number>(() => {
    if (typeof window === "undefined") return DEFAULT_EXAM_FONT_SIZE;
    const saved = Number(window.sessionStorage.getItem("quiznurse:exam-font-size"));
    return Number.isFinite(saved) && saved >= MIN_EXAM_FONT_SIZE && saved <= MAX_EXAM_FONT_SIZE
      ? saved
      : DEFAULT_EXAM_FONT_SIZE;
  });
  const [starred, setStarred] = React.useState<Record<string, boolean>>({});
  const [pinned, setPinned] = React.useState<Record<string, boolean>>({});
  const [bookmarked, setBookmarked] = React.useState<Record<string, boolean>>({});

  const updateExamFontSize = React.useCallback((nextSize: number) => {
    const clamped = Math.min(MAX_EXAM_FONT_SIZE, Math.max(MIN_EXAM_FONT_SIZE, nextSize));
    setExamFontSize(clamped);
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem("quiznurse:exam-font-size", String(clamped));
    }
  }, []);
  const decreaseFontSize = React.useCallback(() => updateExamFontSize(examFontSize - 2), [examFontSize, updateExamFontSize]);
  const increaseFontSize = React.useCallback(() => updateExamFontSize(examFontSize + 2), [examFontSize, updateExamFontSize]);
  const resetFontSize = React.useCallback(() => updateExamFontSize(DEFAULT_EXAM_FONT_SIZE), [updateExamFontSize]);

  // Query subscription & trial status on mount
  React.useEffect(() => {
    let cancelled = false;
    fetchSubscriptionStatus({ endpoint: "/api/subscriptions/status" })
      .then((data) => {
        if (cancelled) return;
        if (data?.trial && (data.isTrial || !data.allowed)) {
          setIsTrialSession(true);
          setTrialQuestionsRemaining(data.trial.remaining);
          if (data.trial.isExhausted && !data.allowed) {
            setIsTrialGateOpen(true);
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Refs for concurrent-safe debounced autosaves without stale closure bugs
  const hasHydratedSessionRef = React.useRef<boolean>(false);
  const autosaveTimeoutsRef = React.useRef<Record<string, NodeJS.Timeout | null>>({});
  const inFlightSavesRef = React.useRef(createAutosaveTracker());
  const autosaveRetryTimerRef = React.useRef<NodeJS.Timeout | null>(null);
  const allInOneRefs = React.useRef<Record<string, HTMLDivElement | null>>({});
  const latestAnswersRef = React.useRef<Record<string, string>>({});
  const latestFlagsRef = React.useRef<Record<string, boolean>>({});
  const saveSeqRef = React.useRef<Record<string, number>>({});
  const failedSaveQuestionsRef = React.useRef<Record<string, boolean>>({});

  React.useEffect(() => {
    latestAnswersRef.current = answers;
  }, [answers]);

  React.useEffect(() => {
    latestFlagsRef.current = flags;
  }, [flags]);

  React.useEffect(() => {
    if (status === "unauthenticated") {
      const returnTo = typeof window === "undefined"
        ? "/exam-session"
        : `${window.location.pathname}${window.location.search}`;
      router.replace(`/sign-in?returnTo=${encodeURIComponent(returnTo)}`);
    } else if (status === "authenticated" && user?.role !== "Learner" && user?.role !== "Superadmin") {
      router.replace("/access-denied");
    } else if (status === "authenticated" && requiresEmailVerification && user?.emailVerified === false) {
      setLoadError("Email verification is required before accessing protected examination or tutor sessions. Please verify your email address to continue.");
    } else if (status === "authenticated" && verificationStatus === "verified") {
      setLoadError((prev) =>
        prev && prev.includes("Email verification is required") ? null : prev
      );
    }
  }, [status, user, requiresEmailVerification, verificationStatus, router]);

  // 1. Initialize session from the API
  React.useEffect(() => {
    let cancelled = false;

    async function loadSession() {
      if (attemptIdParam) {
        setIsLoading(true);
        setLoadingStage(2);
        setLoadError(null);
        if (modeParam === "Review") {
          const reviewRes = await nurviaApi.getAttemptReview(attemptIdParam);
          if (cancelled) return;
          if (reviewRes.success && reviewRes.data) {
            setLoadingStage(4);
            hydrateFromReview(reviewRes.data);
            setLoadingStage(5);
            setIsLoading(false);
            return;
          } else {
            // NEVER silently fall back to Exam mode when the learner explicitly requested Review mode!
            setLoadError(
              reviewRes.message ||
                "Review mode is not available for this attempt until it has been submitted and graded."
            );
            setIsLoading(false);
            return;
          }
        }

        setLoadingStage(3);
        const res = await nurviaApi.getActiveAttempt(attemptIdParam, {
          mode: (modeParam as "Exam" | "Tutor" | "Review") ?? undefined,
        });
        if (!cancelled && res.success && res.data) {
          setLoadingStage(4);
          hydrateFromAttempt(res.data);
          setLoadingStage(5);
        } else if (!cancelled) {
          // Attempt may already be submitted, try loading completed review
          const reviewRes = await nurviaApi.getAttemptReview(attemptIdParam);
          if (reviewRes.success && reviewRes.data) {
            setLoadingStage(4);
            hydrateFromReview(reviewRes.data);
            setLoadingStage(5);
          } else {
            setLoadError(reviewRes.message || res.message || "Unable to load this exam attempt.");
          }
        }
        if (!cancelled) setIsLoading(false);
      } else if (examIdParam && (modeParam === "Review" || modeParam === "Preview")) {
        setIsLoading(true);
        setLoadingStage(2);
        setLoadError(null);
        const res = modeParam === "Preview"
          ? await nurviaApi.getExamPreviewContent(examIdParam)
          : await nurviaApi.getExamReviewContent(examIdParam);
        if (!cancelled && res.success && res.data) {
          setLoadingStage(4);
          hydrateFromReviewContent(res.data);
          if (modeParam === "Preview") setIsPreview(true);
          setLoadingStage(5);
        } else if (!cancelled) {
          setLoadError(res.message || "Review is not available for this examination.");
        }
        if (!cancelled) setIsLoading(false);
      } else if (examIdParam) {
        const initialLayout: ExamLayout = layoutParam === "AllInOne" ? "AllInOne" : "Sequential";
        if (modeParam === "Tutor") {
          await startFreshAttempt(initialLayout, true);
          return;
        }

        const historyRes = await nurviaApi.getAttemptHistory({ fetchAll: true, status: "InProgress" });
        if (cancelled) return;
        const unfinished = historyRes.success && historyRes.data
          ? historyRes.data.find((attempt) => attempt.examId === examIdParam && attempt.status === "InProgress")
          : undefined;
        if (unfinished?.attemptId) {
          setLoadingStage(1);
          setIsLoading(false);
          setUnfinishedChoiceAttemptId(unfinished.attemptId);
          return;
        }

        await startFreshAttempt(initialLayout, true);
      } else {
        setLoadError("Choose a published exam before opening an exam session.");
      }
    }

    async function startFreshAttempt(chosenLayout: ExamLayout, forceFresh = false) {
      setIsLoading(true);
      setLoadingStage(2);
      setLoadError(null);
      const res = await nurviaApi.startAttempt(examIdParam!, {
        deliveryMode: modeParam === "Tutor" ? "Tutor" : "Exam",
        layoutMode: chosenLayout,
        freshAttempt: forceFresh || modeParam === "Tutor",
      });
      if (cancelled) return;
      if (res.success && res.data) {
        setLoadingStage(4);
        setAttemptId(res.data.attemptId);
        hydrateFromAttempt(res.data);
        setLoadingStage(5);
        if (typeof window !== "undefined") {
          const canonicalUrl = `/exam-session?attemptId=${encodeURIComponent(res.data.attemptId)}&examId=${encodeURIComponent(examIdParam!)}&mode=${encodeURIComponent(res.data.deliveryMode)}&layout=${encodeURIComponent(chosenLayout)}`;
          window.history.replaceState(null, "", canonicalUrl);
        }
      } else {
        const isTrialExhausted =
          (res as unknown as Record<string, unknown>)?.trialExhausted ||
          (res as unknown as Record<string, unknown>)?.errorCode === "TRIAL_EXHAUSTED" ||
          (res.message || "").toLowerCase().includes("trial");
        if (isTrialExhausted) {
          setIsTrialGateOpen(true);
        }
        setLoadError(res.message || "Unable to start this exam. Please choose another published exam.");
      }
      setIsLoading(false);
    }

    loadSession();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attemptIdParam, examIdParam, modeParam, layoutParam]);

  // Cancel pending autosaves when unmounted
  React.useEffect(() => {
    const timeouts = autosaveTimeoutsRef.current;
    return () => {
      Object.values(timeouts).forEach((timer) => {
        if (timer) clearTimeout(timer);
      });
      if (autosaveRetryTimerRef.current) clearTimeout(autosaveRetryTimerRef.current);
    };
  }, []);

  const hydrateFromReviewContent = (data: ExamReviewContentDto) => {
    hasHydratedSessionRef.current = true;
    setExamTitle(data.examTitle);
    setPathway(data.pathway ? String(data.pathway) : undefined);
    setExamCategory(data.category ? String(data.category) : undefined);
    setIsTimed((data.timeLimitMinutes ?? 0) > 0);
    setIsReviewContent(true);
    setAnswers({});
    setFlags({});
    latestAnswersRef.current = {};
    latestFlagsRef.current = {};
    setAttemptStatus("Graded");
    setDeliveryMode("Review");
    setLayout(layoutParam === "Sequential" ? "Sequential" : "AllInOne");
    setStage("review");
    if (data.modePermissions) setModePermissions(data.modePermissions);
    if (data.configuredQuestionCount) setConfiguredQuestionCount(data.configuredQuestionCount);

    const mapped: RendererQuestion[] = data.questions.map((q) => ({
      id: q.questionId,
      numericId: q.numericId,
      guidId: q.guidId,
      caseStudyId: q.caseStudyId || resolveAuthoritativeCaseStudyId(q as any) || undefined,
      caseStudyTitle: q.caseStudyTitle,
      sectionId: q.sectionId,
      sectionGuidId: q.sectionGuidId,
      sectionName: q.sectionName,
      orderIndex: q.orderIndex,
      stem: q.stem,
      metaStem: q.metaStem,
      instructions: q.instructions,
      questionType: q.questionType,
      cognitiveSkill: q.cognitiveSkill,
      clientNeedCategory: q.clientNeedCategory,
      difficulty: q.difficulty,
      learningObjectives: q.learningObjectives,
      resources: q.resources,
      prerequisites: q.prerequisites,
      generalRationale: q.generalRationale,
      learnerResponse: undefined,
      isCorrect: false,
      isPartiallyCorrect: false,
      allowPartialCredit: q.allowPartialCredit,
      pointsAwarded: 0,
      maxPoints: q.maxPoints,
      isFlagged: false,
      options: q.options.map((o) => ({
        id: o.id,
        numericId: o.numericId,
        optionIndex: o.optionIndex,
        optionText: o.optionText,
        description: o.description,
        data: o.data,
        label: o.label,
        order: o.order,
        link: o.link,
        isCorrect: o.isCorrect,
        specificRationale: o.specificRationale,
        wasSelected: false,
        displayOrder: o.optionIndex,
      })),
      exhibits: normalizeExhibits(q.exhibits),
      media: q.media,
      matrix: q.matrix,
      blankSelectPassage: q.blankSelectPassage,
      highlightPassage: q.highlightPassage,
      correctAnswerMeta: q.correctAnswerMeta,
      contentIntegrityError: q.contentIntegrityError,
    }));
    setQuestions(mapped);
  };

  const hydrateFromReview = (data: SubmittedExamResultDto, preferredStage?: ExamExperienceStage) => {
    hasHydratedSessionRef.current = true;
    const savedView = loadExamViewState(data.attemptId);

    setAttemptId(data.attemptId);
    setExamTitle(data.examTitle);
    setExamInstructions(data.instructions || undefined);
    setPathway(data.pathway ? String(data.pathway) : undefined);
    setExamCategory(data.examCategory ? String(data.examCategory) : undefined);
    setIsTimed(data.isTimed ?? ((data.timeLimitMinutes ?? 0) > 0));
    setAttemptStatus(data.status || "Graded");
    setIsSubmitted(true);
    setSubmittedResult(data);
    setDeliveryMode("Review");
    setLayout(
      layoutParam === "Sequential"
        ? "Sequential"
        : layoutParam === "AllInOne"
          ? "AllInOne"
          : savedView?.reviewLayout || "AllInOne"
    );
    if (data.modePermissions) setModePermissions(data.modePermissions);

    if (savedView?.reviewFilter) {
      setReviewFilter(savedView.reviewFilter);
    }
    if (savedView?.returnQuestionId) {
      setReturnContext({
        questionId: savedView.returnQuestionId,
        filter: savedView.returnFilter || savedView.reviewFilter || "All",
        layout: savedView.returnLayout || savedView.reviewLayout || "AllInOne",
      });
    }

    if (data.reviewQuestions && data.reviewQuestions.length > 0) {
      const mapped: RendererQuestion[] = data.reviewQuestions.map((q) => ({
        id: q.questionId,
        numericId: q.numericId,
        guidId: q.guidId,
        caseStudyId: q.caseStudyId || resolveAuthoritativeCaseStudyId(q as any) || undefined,
        caseStudyTitle: q.caseStudyTitle,
        sectionId: q.sectionId,
        sectionGuidId: q.sectionGuidId,
        sectionName: q.sectionName,
        orderIndex: q.orderIndex,
        stem: q.stem,
        metaStem: q.metaStem,
        instructions: q.instructions,
        questionType: q.questionType,
        cognitiveSkill: q.cognitiveSkill,
        clientNeedCategory: q.clientNeedCategory,
        difficulty: q.difficulty,
        learningObjectives: q.learningObjectives,
        resources: q.resources,
        prerequisites: q.prerequisites,
        generalRationale: q.generalRationale,
        learnerResponse: q.learnerResponse,
        isCorrect: q.isCorrect,
        isPartiallyCorrect: q.isPartiallyCorrect,
        allowPartialCredit: q.allowPartialCredit,
        pointsAwarded: q.pointsAwarded,
        maxPoints: q.maxPoints,
        isFlagged: q.isFlagged,
        options: q.options.map((o) => ({
          id: o.id,
          numericId: o.numericId,
          optionIndex: o.optionIndex,
          optionText: o.optionText,
          description: o.description,
          data: o.data,
          label: o.label,
          order: o.order,
          link: o.link,
          isCorrect: o.isCorrect,
          specificRationale: o.specificRationale,
          wasSelected: o.wasSelected,
          displayOrder: o.optionIndex,
        })),
        exhibits: normalizeExhibits(q.exhibits),
        media: q.media,
        matrix: q.matrix,
        blankSelectPassage: q.blankSelectPassage,
        highlightPassage: q.highlightPassage,
        correctAnswerMeta: q.correctAnswerMeta,
        contentIntegrityError: q.contentIntegrityError,
      }));
      setQuestions(mapped);

      const initialAnswers: Record<string, string> = {};
      const initialFlags: Record<string, boolean> = {};
      data.reviewQuestions.forEach((q) => {
        if (q.learnerResponse) {
          initialAnswers[q.questionId] = q.learnerResponse;
        }
        if (q.isFlagged) {
          initialFlags[q.questionId] = true;
        }
      });
      data.flaggedQuestionIds?.forEach((qid) => {
        initialFlags[qid] = true;
      });
      latestAnswersRef.current = initialAnswers;
      latestFlagsRef.current = initialFlags;
      setAnswers(initialAnswers);
      setFlags(initialFlags);

      if (savedView?.currentQuestionId) {
        const restoredIdx = mapped.findIndex((q) => q.id === savedView.currentQuestionId);
        if (restoredIdx >= 0) setCurrentIndex(restoredIdx);
      }
      if (savedView?.tutorQuestionId) {
        setTutorQuestionId(savedView.tutorQuestionId);
      }
    }

    if (preferredStage) {
      setStage(preferredStage);
    } else if (modeParam === "Tutor" && data.reviewReleased) {
      setStage("tutor");
      setDeliveryMode("Tutor");
    } else if (savedView && savedView.stage !== "assessment") {
      if ((savedView.stage === "review" || savedView.stage === "tutor") && !data.reviewReleased) {
        setStage("results");
      } else {
        setStage(savedView.stage);
        if (savedView.stage === "tutor") {
          setDeliveryMode("Tutor");
        }
      }
    } else if (modeParam === "Review" && data.reviewReleased) {
      setStage("review");
    } else {
      setStage("results");
    }

    const shouldHydrateTutorSession =
      data.reviewReleased &&
      (preferredStage === "tutor" || modeParam === "Tutor" || savedView?.stage === "tutor");

    if (shouldHydrateTutorSession) {
      void (async () => {
        try {
          const res = await nurviaApi.getTutorSessionState(data.attemptId);
          if (res.success && res.data) {
            const recoveredEvals: Record<string, TutorEvaluateResponseDto> = {};
            const recoveredHints: Record<string, TutorHintResponseDto[]> = {};
            res.data.questions.forEach((q) => {
              if (q.evaluation) recoveredEvals[q.questionId] = q.evaluation;
              if (Array.isArray(q.hints) && q.hints.length > 0) {
                recoveredHints[q.questionId] = q.hints;
              }
              setTutorResponseJsons((prev) => ({
                ...prev,
                [q.questionId]: q.responseJson ?? null,
              }));
            });
            if (Object.keys(recoveredEvals).length > 0) {
              setTutorEvaluations((prev) => ({ ...recoveredEvals, ...prev }));
            }
            if (Object.keys(recoveredHints).length > 0) {
              setTutorHints((prev) => ({ ...recoveredHints, ...prev }));
            }
          }
        } catch {
          // Best-effort tutor session recovery on completed review hydration
        }
      })();
    }
  };

  const hydrateFromAttempt = (data: StartAttemptResultDto) => {
    hasHydratedSessionRef.current = true;
    const savedView = loadExamViewState(data.attemptId);

    setAttemptId(data.attemptId);
    setExamTitle(data.examTitle);
    setExamInstructions(data.instructions || undefined);
    setPathway(data.pathway ? String(data.pathway) : undefined);
    setExamCategory(data.examCategory ? String(data.examCategory) : undefined);
    setIsTimed(data.isTimed ?? ((data.timeLimitMinutes ?? 0) > 0));
    setAttemptStatus("InProgress");
    setSecondsRemaining(data.remainingSeconds);
    setLayoutPolicy(data.allowedLayouts);
    setLayout(data.layoutMode || "Sequential");
    const canUseExamMode = data.modePermissions ? data.modePermissions.canExam !== false : true;
    const canUseTutorMode = data.modePermissions ? data.modePermissions.canTutor !== false : true;
    const effectiveDeliveryMode: DeliveryMode =
      modeParam === "Exam" && canUseExamMode
        ? "Exam"
        : modeParam === "Tutor" && canUseTutorMode
          ? "Tutor"
          : modeParam === "Review"
            ? "Review"
            : (data.deliveryMode as string) === "Tutor" && canUseTutorMode
              ? "Tutor"
              : (data.deliveryMode as string) === "Review"
                ? "Review"
                : "Exam";
    setDeliveryMode(effectiveDeliveryMode);
    setStage(
      effectiveDeliveryMode === "Tutor" && modeParam !== "Exam" && savedView?.stage === "tutor"
        ? "tutor"
        : "assessment"
    );
    if (savedView?.tutorQuestionId) {
      setTutorQuestionId(savedView.tutorQuestionId);
    }
    if (data.modePermissions) setModePermissions(data.modePermissions);
    if (data.configuredQuestionCount) setConfiguredQuestionCount(data.configuredQuestionCount);
    setIsFreeLimited(Boolean(data.isFreeLimited));
    if (typeof data.freeAccessLimit === "number" && data.freeAccessLimit > 0) {
      setFreeAccessLimit(data.freeAccessLimit);
    }
    setTotalExamQuestions(typeof data.totalExamQuestions === "number" ? data.totalExamQuestions : null);
    if (Array.isArray(data.integrityWarnings)) setIntegrityWarnings(data.integrityWarnings);

    if (data.questions && data.questions.length > 0) {
      const mapped: RendererQuestion[] = data.questions.map((q) => ({
        id: q.id,
        numericId: q.numericId,
        guidId: q.guidId,
        caseStudyId: q.caseStudyId || resolveAuthoritativeCaseStudyId(q as any) || undefined,
        caseStudyTitle: q.caseStudyTitle,
        sectionId: q.sectionId,
        sectionGuidId: q.sectionGuidId,
        sectionName: q.sectionName,
        orderIndex: q.orderIndex,
        stem: q.stem,
        metaStem: q.metaStem,
        instructions: q.instructions,
        questionType: q.questionType,
        cognitiveSkill: q.cognitiveSkill,
        clientNeedCategory: q.clientNeedCategory,
        difficulty: q.difficulty,
        learningObjectives: q.learningObjectives,
        resources: q.resources,
        prerequisites: q.prerequisites,
        contentJsonData: q.contentJsonData,
        generalRationale: q.generalRationale,
        options: q.options.map((o) => ({
          id: o.id,
          numericId: o.numericId,
          optionIndex: o.optionIndex,
          optionText: o.optionText,
          displayOrder: o.displayOrder,
          description: o.description,
          data: o.data,
          label: o.label,
          order: o.order,
          link: o.link,
          isCorrect: o.isCorrect,
          specificRationale: o.specificRationale,
        })),
        exhibits: normalizeExhibits(q.exhibits),
        media: q.media,
        matrix: q.matrix,
        blankSelectPassage: q.blankSelectPassage,
        highlightPassage: q.highlightPassage,
        correctAnswerMeta: q.correctAnswerMeta,
        contentIntegrityError: q.contentIntegrityError,
      }));
      setQuestions(mapped);

      if (savedView?.currentQuestionId) {
        const idx = mapped.findIndex((q) => q.id === savedView.currentQuestionId);
        if (idx >= 0) setCurrentIndex(idx);
      }
    }

    if (data.savedResponses) {
      const initialAnswers: Record<string, string> = {};
      const initialFlags: Record<string, boolean> = {};
      Object.entries(data.savedResponses).forEach(([qId, st]) => {
        if (st.responseJson) initialAnswers[qId] = st.responseJson;
        if (st.isFlagged) initialFlags[qId] = true;
      });
      latestAnswersRef.current = initialAnswers;
      latestFlagsRef.current = initialFlags;
      setAnswers(initialAnswers);
      setFlags(initialFlags);
    }

    if (data.deliveryMode === "Tutor" && data.modePermissions?.canTutor) {
      void (async () => {
        try {
          const res = await nurviaApi.getTutorSessionState(data.attemptId);
          if (res.success && res.data) {
            const recovered: Record<string, TutorEvaluateResponseDto> = {};
            const recoveredHints: Record<string, TutorHintResponseDto[]> = {};
            res.data.questions.forEach((q) => {
              if (q.evaluation) recovered[q.questionId] = q.evaluation;
              if (Array.isArray(q.hints) && q.hints.length > 0) {
                recoveredHints[q.questionId] = q.hints;
              }
              setTutorResponseJsons((prev) => ({ ...prev, [q.questionId]: q.responseJson ?? null }));
            });
            if (Object.keys(recovered).length > 0) {
              setTutorEvaluations((prev) => ({ ...recovered, ...prev }));
            }
            if (Object.keys(recoveredHints).length > 0) {
              setTutorHints((prev) => ({ ...recoveredHints, ...prev }));
            }
          }
        } catch {
          // Recovery is best-effort; learner can re-evaluate if unavailable.
        }
      })();
    }
  };

  // Persist non-sensitive UI view state (current question, stage, active filter/layout)
  React.useEffect(() => {
    if (!attemptId || !hasHydratedSessionRef.current) return;
    const currentQId = questions[currentIndex]?.id;
    saveExamViewState(attemptId, {
      stage,
      currentQuestionId: currentQId,
      reviewFilter,
      reviewLayout: layout,
      tutorQuestionId: tutorQuestionId ?? undefined,
      returnQuestionId: returnContext?.questionId,
      returnFilter: returnContext?.filter,
      returnLayout: returnContext?.layout,
    });
  }, [attemptId, stage, questions, currentIndex, reviewFilter, layout, tutorQuestionId, returnContext]);

  // 2. Concurrent-safe Debounced Autosave Handler (tracks every in-flight promise)
  const persistResponse = async (
    questionId: string,
    payloadJson: string | null,
    isFlagged: boolean,
    layoutMode?: ExamLayout
  ): Promise<boolean> => {
    if (!attemptId) return false;
    const nextSeq = (saveSeqRef.current[questionId] ?? 0) + 1;
    saveSeqRef.current[questionId] = nextSeq;

    return inFlightSavesRef.current.track(questionId, nextSeq, async () => {
      try {
        const res = await nurviaApi.autosaveResponse(attemptId, {
          questionId,
          responseJson: payloadJson,
          isFlagged,
          layoutMode: layoutMode ?? null,
        });

        const resRecord = res as unknown as Record<string, unknown>;
        const isTrialExhausted =
          resRecord?.errorCode === "TRIAL_EXHAUSTED" ||
          resRecord?.freeTrialExhausted === true ||
          (res.statusCode === 403 && (res.message || "").toLowerCase().includes("trial"));

        if (isTrialExhausted) {
          setIsTrialGateOpen(true);
          setAutosaveStatus("error");
          return false;
        }

        const trialData = (res.data as unknown as Record<string, unknown>)?.trialStatus as
          | { remaining?: number }
          | undefined;
        if (typeof trialData?.remaining === "number") {
          setTrialQuestionsRemaining(trialData.remaining);
        }

        const backendConfirmed = Boolean(res.success && res.data?.backendSynced !== false);
        if (saveSeqRef.current[questionId] === nextSeq) {
          if (backendConfirmed) {
            delete failedSaveQuestionsRef.current[questionId];
            const remainingFailures = Object.keys(failedSaveQuestionsRef.current).length;
            setFailedSaveCount(remainingFailures);
            setAutosaveStatus(remainingFailures > 0 ? "error" : "saved");

            // Trigger first-ten-question subscription popup immediately after the 10th response is recorded in Exam Mode
            if (
              isFreeLimited &&
              deliveryMode === "Exam" &&
              stage === "assessment" &&
              !isSubmitted &&
              !hasTriggeredTenthGateRef.current &&
              isResponseAnswered(payloadJson)
            ) {
              const answeredInSession = questions.filter((q) =>
                isResponseAnswered(q.id === questionId ? payloadJson : latestAnswersRef.current[q.id])
              ).length;
              const gateThreshold = questions.length > 0 ? Math.min(10, questions.length) : 10;
              if (answeredInSession >= gateThreshold) {
                hasTriggeredTenthGateRef.current = true;
                setIsTrialGateOpen(true);
              }
            }
          } else {
            failedSaveQuestionsRef.current[questionId] = true;
            setFailedSaveCount(Object.keys(failedSaveQuestionsRef.current).length);
            setAutosaveStatus("error");
          }
        }
        return backendConfirmed;
      } catch {
        if (saveSeqRef.current[questionId] === nextSeq) {
          failedSaveQuestionsRef.current[questionId] = true;
          setFailedSaveCount(Object.keys(failedSaveQuestionsRef.current).length);
          setAutosaveStatus("error");
        }
        return false;
      }
    });
  };

  const scheduleSaveRetry = (questionId: string) => {
    if (autosaveRetryTimerRef.current) clearTimeout(autosaveRetryTimerRef.current);
    autosaveRetryTimerRef.current = setTimeout(async () => {
      autosaveRetryTimerRef.current = null;
      setAutosaveStatus("saving");
      await persistResponse(
        questionId,
        latestAnswersRef.current[questionId] ?? null,
        Boolean(latestFlagsRef.current[questionId])
      );
    }, 4000);
  };

  const retrySaveNow = () => {
    if (!attemptId || isSubmitted) return;
    if (autosaveRetryTimerRef.current) {
      clearTimeout(autosaveRetryTimerRef.current);
      autosaveRetryTimerRef.current = null;
    }
    const failedIds = Object.keys(failedSaveQuestionsRef.current);
    const currentQid = questions[currentIndex]?.id;
    const targets = failedIds.length > 0 ? failedIds : currentQid ? [currentQid] : [];
    if (targets.length === 0) return;

    setAutosaveStatus("saving");
    void Promise.all(
      targets.map((qid) =>
        persistResponse(
          qid,
          latestAnswersRef.current[qid] ?? null,
          Boolean(latestFlagsRef.current[qid])
        )
      )
    );
  };

  React.useEffect(() => {
    if (autosaveStatus !== "error" || !attemptId || isSubmitted) return;
    const failedQid = Object.keys(failedSaveQuestionsRef.current)[0] ?? questions[currentIndex]?.id;
    if (!failedQid) return;
    scheduleSaveRetry(failedQid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autosaveStatus]);

  const flushPendingAutosave = async (questionId: string): Promise<boolean> => {
    const pending = autosaveTimeoutsRef.current[questionId];
    if (pending) {
      clearTimeout(pending);
      autosaveTimeoutsRef.current[questionId] = null;
    }
    if (!pending && !failedSaveQuestionsRef.current[questionId]) {
      return true;
    }
    return persistResponse(
      questionId,
      latestAnswersRef.current[questionId] ?? null,
      Boolean(latestFlagsRef.current[questionId])
    );
  };

  const flushAllPendingAutosaves = async (): Promise<boolean> => {
    if (!attemptId) return true;

    const currentQ = questions[currentIndex];
    if (currentQ) {
      saveExamViewState(attemptId, {
        stage,
        currentQuestionId: currentQ.id,
        reviewFilter,
        reviewLayout: layout,
        tutorQuestionId: tutorQuestionId ?? undefined,
        returnQuestionId: returnContext?.questionId,
        returnFilter: returnContext?.filter,
        returnLayout: returnContext?.layout,
      });
    }

    if (autosaveRetryTimerRef.current) {
      clearTimeout(autosaveRetryTimerRef.current);
      autosaveRetryTimerRef.current = null;
    }

    let allFlushesSucceeded = true;

    // Loop until all pending debounce timers, failed saves, and already-dispatched
    // in-flight requests have settled (bounded to avoid infinite loops).
    for (let pass = 0; pass < 5; pass += 1) {
      const pendingIds = Object.keys(autosaveTimeoutsRef.current).filter((qid) =>
        Boolean(autosaveTimeoutsRef.current[qid])
      );
      const failedIds = Object.keys(failedSaveQuestionsRef.current);
      const targetIds = Array.from(new Set([...pendingIds, ...failedIds]));

      if (targetIds.length === 0 && !inFlightSavesRef.current.hasInFlight()) {
        break;
      }

      setAutosaveStatus("saving");

      if (targetIds.length > 0) {
        const flushResults = await Promise.all(targetIds.map((qid) => flushPendingAutosave(qid)));
        if (!flushResults.every(Boolean)) {
          allFlushesSucceeded = false;
        }
      }

      if (inFlightSavesRef.current.hasInFlight()) {
        const inFlightResult = await inFlightSavesRef.current.awaitInFlight();
        if (!inFlightResult.allSucceeded) {
          allFlushesSucceeded = false;
        }
      }

      // If any failure occurred on this pass, stop retrying automatically so caller can surface error
      if (!allFlushesSucceeded || Object.keys(failedSaveQuestionsRef.current).length > 0) {
        return false;
      }
    }

    const remainingPending = Object.keys(autosaveTimeoutsRef.current).some((qid) =>
      Boolean(autosaveTimeoutsRef.current[qid])
    );
    const remainingFailed = Object.keys(failedSaveQuestionsRef.current).length > 0;
    const stillInFlight = inFlightSavesRef.current.hasInFlight();

    return allFlushesSucceeded && !remainingPending && !remainingFailed && !stillInFlight;
  };

  const handleAnswerChange = (questionId: string, payloadJson: string) => {
    if (isSubmitted || isReviewContent) return;
    const updatedMap = { ...latestAnswersRef.current, [questionId]: payloadJson };
    latestAnswersRef.current = updatedMap;
    setAnswers((prev) => ({ ...prev, [questionId]: payloadJson }));

    if (!attemptId) return;

    setAutosaveStatus("saving");
    if (autosaveTimeoutsRef.current[questionId]) {
      clearTimeout(autosaveTimeoutsRef.current[questionId]!);
    }
    if (autosaveRetryTimerRef.current) {
      clearTimeout(autosaveRetryTimerRef.current);
      autosaveRetryTimerRef.current = null;
    }

    autosaveTimeoutsRef.current[questionId] = setTimeout(async () => {
      autosaveTimeoutsRef.current[questionId] = null;
      await persistResponse(
        questionId,
        latestAnswersRef.current[questionId] ?? null,
        Boolean(latestFlagsRef.current[questionId])
      );
    }, 600);
  };

  // 3. Toggle Flag Handler
  const handleToggleFlag = async () => {
    const currentQ = questions[currentIndex];
    if (!currentQ || isSubmitted || isReviewContent) return;
    const nextFlag = !latestFlagsRef.current[currentQ.id];
    latestFlagsRef.current = { ...latestFlagsRef.current, [currentQ.id]: nextFlag };
    setFlags((prev) => ({ ...prev, [currentQ.id]: nextFlag }));

    if (attemptId) {
      setAutosaveStatus("saving");
      if (autosaveTimeoutsRef.current[currentQ.id]) {
        clearTimeout(autosaveTimeoutsRef.current[currentQ.id]!);
        autosaveTimeoutsRef.current[currentQ.id] = null;
      }
      await persistResponse(
        currentQ.id,
        latestAnswersRef.current[currentQ.id] ?? null,
        nextFlag
      );
    }
  };

  const continueUnfinishedAttempt = async () => {
    if (!unfinishedChoiceAttemptId || attemptChoiceBusyRef.current) return;
    attemptChoiceBusyRef.current = true;
    setIsAttemptChoiceBusy(true);
    setIsLoading(true);
    setLoadingStage(3);
    setLoadError(null);
    const res = await nurviaApi.getActiveAttempt(unfinishedChoiceAttemptId, { mode: "Exam" });
    if (res.success && res.data) {
      setAttemptId(res.data.attemptId);
      hydrateFromAttempt(res.data);
      setLoadingStage(5);
      setUnfinishedChoiceAttemptId(null);
      if (typeof window !== "undefined") {
        const canonicalUrl = `/exam-session?attemptId=${encodeURIComponent(res.data.attemptId)}&examId=${encodeURIComponent(examIdParam!)}&mode=${encodeURIComponent(res.data.deliveryMode)}&layout=${encodeURIComponent(res.data.layoutMode)}`;
        window.history.replaceState(null, "", canonicalUrl);
      }
    } else {
      setLoadError(res.message || "Unable to restore the unfinished attempt.");
    }
    setIsLoading(false);
    setIsAttemptChoiceBusy(false);
    attemptChoiceBusyRef.current = false;
  };

  const startFreshFromChoice = async () => {
    if (!examIdParam || attemptChoiceBusyRef.current) return;
    attemptChoiceBusyRef.current = true;
    setIsAttemptChoiceBusy(true);
    setIsLoading(true);
    setLoadingStage(2);
    setLoadError(null);
    const chosenLayout: ExamLayout = layoutParam === "AllInOne" ? "AllInOne" : "Sequential";
    const res = await nurviaApi.startAttempt(examIdParam, {
      deliveryMode: "Exam",
      layoutMode: chosenLayout,
      freshAttempt: true,
    });
    if (res.success && res.data) {
      setAttemptId(res.data.attemptId);
      hydrateFromAttempt(res.data);
      setLoadingStage(5);
      setUnfinishedChoiceAttemptId(null);
      if (typeof window !== "undefined") {
        const canonicalUrl = `/exam-session?attemptId=${encodeURIComponent(res.data.attemptId)}&examId=${encodeURIComponent(examIdParam)}&mode=${encodeURIComponent(res.data.deliveryMode)}&layout=${encodeURIComponent(res.data.layoutMode)}`;
        window.history.replaceState(null, "", canonicalUrl);
      }
    } else {
      setLoadError(res.message || "Unable to create a fresh examination attempt.");
    }
    setIsLoading(false);
    setIsAttemptChoiceBusy(false);
    attemptChoiceBusyRef.current = false;
  };

  const handleLayoutChange = async (nextLayout: ExamLayout) => {
    if (layoutPolicy === "AllInOneOnly" || layoutPolicy === "SequentialOnly") return;
    if (nextLayout === layout) return;
    setLayout(nextLayout);
    if (attemptId && !isSubmitted) {
      const currentQ = questions[currentIndex];
      if (currentQ) {
        setAutosaveStatus("saving");
        await persistResponse(
          currentQ.id,
          latestAnswersRef.current[currentQ.id] ?? null,
          Boolean(latestFlagsRef.current[currentQ.id]),
          nextLayout
        );
      }
    }
  };

  const lifecycleStatus = resolveAttemptLifecycleStatus(
    isSubmitted ? submittedResult?.status || "Graded" : attemptStatus
  );

  const stageContext = React.useMemo(
    () => ({
      lifecycleStatus,
      deliveryMode,
      reviewReleased: isReviewContent
        ? true
        : submittedResult
          ? Boolean(submittedResult.reviewReleased)
          : false,
      modePermissions,
      isReviewStudyContent: isReviewContent,
      hasAttemptId: Boolean(attemptId),
    }),
    [lifecycleStatus, deliveryMode, isReviewContent, submittedResult, modePermissions, attemptId]
  );

  const stageAvailability = React.useMemo(
    () => getStageAvailability(stageContext),
    [stageContext]
  );

  const effectiveModePermissions = React.useMemo(
    () => resolveExamExperiencePermissions(stageContext),
    [stageContext]
  );

  const transitionToStage = (target: ExamExperienceStage, focusQuestionId?: string) => {
    setModeSwitchNotice(null);
    const check = canTransitionStage(stage, target, stageContext);
    if (!check.allowed) {
      setModeSwitchNotice(check.reason || "That stage is unavailable in the current session state.");
      return;
    }
    if (target === "tutor") {
      const chosenQid = focusQuestionId || currentQ?.id || questions[0]?.id || null;
      if (stage === "review" && currentQ?.id) {
        setReturnContext({
          questionId: currentQ.id,
          filter: reviewFilter,
          layout,
        });
      }
      setTutorQuestionId(chosenQid);
      setDeliveryMode("Tutor");
    } else if (target === "review") {
      setDeliveryMode("Review");
    }
    setStage(target);
  };

  // Mode switch: enforces exam backend permissions & prevents key leakage mid-exam
  const handleModeChange = (nextMode: DeliveryMode) => {
    setModeSwitchNotice(null);
    if (nextMode === deliveryMode && stage !== "results") return;

    if (nextMode === "Review") {
      if (!isSubmitted && !isReviewContent) {
        setModeSwitchNotice(
          "Submit your examination first (click Finish Exam) to unlock Review mode with answer keys and rationales."
        );
        return;
      }
      if (isSubmitted && submittedResult && !submittedResult.reviewReleased) {
        setModeSwitchNotice(
          modePermissions?.reviewReason ||
            "Detailed Review rationales are withheld for this examination by backend policy."
        );
        return;
      }
      setDeliveryMode("Review");
      setLayout("AllInOne");
      setStage("review");
      return;
    }

    if (nextMode === "Tutor") {
      const tutorPermitted = modePermissions?.canTutor ?? stageAvailability.tutor.canEnter;
      if (!tutorPermitted) {
        setModeSwitchNotice(
          modePermissions?.tutorReason ||
            stageAvailability.tutor.reason ||
            "Tutor mode is not enabled for this examination by backend policy."
        );
        return;
      }
      setDeliveryMode("Tutor");
      if (isSubmitted) {
        transitionToStage("tutor");
      } else {
        setStage("tutor");
      }
      return;
    }

    if (nextMode === "Exam") {
      if (isSubmitted || isReviewContent) {
        setModeSwitchNotice(
          "Graded reviews are read-only. Return to the Study Library to begin a new timed Exam attempt."
        );
        return;
      }
      setDeliveryMode("Exam");
      setStage("assessment");
    }
  };

  // 4. Submit Examination Handler (Transitions into Results Dashboard first)
  const canAdvancePastCurrentQuestion = (_targetIndex: number): boolean => {
    // Exam Mode must never block question progression due to SATA selection counts
    // or unanswered items; learners can freely navigate and return later.
    return true;
  };

  const isSubmittingRef = React.useRef<boolean>(false);

  const handleSubmitExam = async () => {
    if (isSubmitting) return;
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setSubmissionError(null);
    if (!attemptId) {
      isSubmittingRef.current = false;
      setSubmissionError("There is no persisted exam attempt to submit.");
      return;
    }

    setIsSubmitting(true);

    try {
      const pendingFlushIds = Array.from(
        new Set([
          ...Object.keys(autosaveTimeoutsRef.current),
          ...Object.keys(failedSaveQuestionsRef.current),
        ])
      );
      await Promise.all(pendingFlushIds.map((qid) => flushPendingAutosave(qid)));

      const response = await nurviaApi.submitAttempt(attemptId);
      if (!response.success || !response.data) {
        setSubmissionError(
          response.message || "The exam could not be submitted. Your attempt has not been marked complete."
        );
      } else {
        setIsSubmitModalOpen(false);
        setIsSubmitted(true);
        setSubmittedResult(response.data);
        setAttemptStatus(response.data.status || "Graded");

        if (response.data.reviewReleased) {
          hydrateFromReview(response.data, "results");
          const canonicalUrl = `/exam-session?attemptId=${encodeURIComponent(attemptId)}&mode=Review`;
          window.history.replaceState(null, "", canonicalUrl);
        } else {
          setStage("results");
        }
      }
    } catch (error) {
      setSubmissionError(error instanceof Error ? error.message : "The exam could not be submitted.");
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const currentQ = questions[currentIndex];
  const isCurrentFlagged = currentQ ? Boolean(flags[currentQ.id]) : false;

  const answeredCount = React.useMemo(
    () => questions.filter((q) => isResponseAnswered(answers[q.id])).length,
    [questions, answers]
  );
  const flaggedCount = Object.values(flags).filter(Boolean).length;

  const isTutorRevealed = (q: RendererQuestion) =>
    deliveryMode === "Tutor" &&
    !isSubmitted &&
    Boolean(
      tutorEvaluations[q.id] &&
      tutorResponseJsons[q.id] !== null &&
      tutorResponseJsons[q.id] === (answers[q.id] ?? null)
    );

  // STRICT EXAM MODE INTEGRITY: During an active Exam Mode session (before submission),
  // NEVER reveal correctness, green/red indicators, correct answers, hints, or rationales.
  // Correctness and rationales are revealed ONLY after submission in Results/Review, or in Tutor Mode.
  const isActiveExamMode = deliveryMode === "Exam" && !isSubmitted && !isReviewContent;

  const reviewStateFor = (q: RendererQuestion) => {
    if (isActiveExamMode) return false;
    return isSubmitted || isReviewContent || deliveryMode === "Review" || isTutorRevealed(q);
  };

  const scrollToQuestion = (qId: string) => {
    const el = allInOneRefs.current[qId];
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const isQuestionNavInFlightRef = React.useRef(false);

  const navigateToPreviousQuestion = async () => {
    if (isQuestionNavInFlightRef.current) return;
    const prevIndex = computeBoundedQuestionIndex(currentIndex, questions.length, "prev");
    if (prevIndex === currentIndex) return;
    isQuestionNavInFlightRef.current = true;
    try {
      if (currentQ) await flushPendingAutosave(currentQ.id);
      setCurrentIndex(prevIndex);
    } finally {
      isQuestionNavInFlightRef.current = false;
    }
  };

  const navigateToNextQuestion = async () => {
    if (isQuestionNavInFlightRef.current) return;
    if (
      isFreeLimited &&
      currentIndex >= questions.length - 1 &&
      (totalExamQuestions ?? questions.length) > questions.length
    ) {
      if (!hasTriggeredTenthGateRef.current) {
        hasTriggeredTenthGateRef.current = true;
      }
      setIsTrialGateOpen(true);
      return;
    }
    const nextIndex = computeBoundedQuestionIndex(currentIndex, questions.length, "next");
    if (nextIndex === currentIndex) return;
    if (!canAdvancePastCurrentQuestion(nextIndex)) return;
    isQuestionNavInFlightRef.current = true;
    try {
      if (currentQ) await flushPendingAutosave(currentQ.id);
      setCurrentIndex(nextIndex);
    } finally {
      isQuestionNavInFlightRef.current = false;
    }
  };

  const navigateToPrevRef = React.useRef(navigateToPreviousQuestion);
  navigateToPrevRef.current = navigateToPreviousQuestion;
  const navigateToNextRef = React.useRef(navigateToNextQuestion);
  navigateToNextRef.current = navigateToNextQuestion;

  // Arrow-key question navigation for Exam Mode and Tutor Mode (Sequential layout only).
  React.useEffect(() => {
    if (
      stage !== "assessment" ||
      layout !== "Sequential" ||
      (deliveryMode !== "Exam" && deliveryMode !== "Tutor") ||
      questions.length <= 1
    ) {
      return;
    }

    const handleQuestionArrowKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat) return;
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;

      const direction = resolveArrowKeyDirection(event.key);
      if (!direction) return;

      if (
        isSubmitModalOpen ||
        isQuestionGridOpen ||
        isTrialGateOpen ||
        Boolean(unfinishedChoiceAttemptId)
      ) {
        return;
      }

      if (
        typeof document !== "undefined" &&
        document.querySelector('[role="dialog"][aria-modal="true"]')
      ) {
        return;
      }

      if (
        shouldIgnoreQuestionArrowKey(event.target) ||
        (typeof document !== "undefined" && shouldIgnoreQuestionArrowKey(document.activeElement))
      ) {
        return;
      }

      event.preventDefault();
      if (direction === "next") {
        void navigateToNextRef.current();
      } else {
        void navigateToPrevRef.current();
      }
    };

    window.addEventListener("keydown", handleQuestionArrowKey);
    return () => {
      window.removeEventListener("keydown", handleQuestionArrowKey);
    };
  }, [
    stage,
    layout,
    deliveryMode,
    questions.length,
    isSubmitModalOpen,
    isQuestionGridOpen,
    isTrialGateOpen,
    unfinishedChoiceAttemptId,
  ]);

  // Post-render scroll reset when navigating between examination items (Next Item / Previous Item / Question List).
  // Resets only viewing position and focus — never answers, flags, progress, timer, or attempt state.
  React.useEffect(() => {
    if (stage !== "assessment" || layout !== "Sequential") {
      return;
    }
    if (!hasMountedQuestionNavRef.current) {
      hasMountedQuestionNavRef.current = true;
      return;
    }

    const resetViewport = () => {
      if (typeof window === "undefined") return;
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
      if (document.documentElement) {
        document.documentElement.scrollTop = 0;
      }
      if (document.body) {
        document.body.scrollTop = 0;
      }

      const anchor = questionTopRef.current;
      if (anchor) {
        let parent = anchor.parentElement;
        while (parent && parent !== document.body && parent !== document.documentElement) {
          const style = window.getComputedStyle(parent);
          if (
            (style.overflowY === "auto" || style.overflowY === "scroll") &&
            parent.scrollTop > 0
          ) {
            parent.scrollTop = 0;
          }
          parent = parent.parentElement;
        }
        anchor.focus({ preventScroll: true });
      }
    };

    resetViewport();
    const rafId = window.requestAnimationFrame(resetViewport);
    return () => window.cancelAnimationFrame(rafId);
  }, [currentIndex, stage, layout]);

  const reviewQuestionsList = React.useMemo<ReviewQuestionDto[]>(() => {
    if (submittedResult?.reviewQuestions && submittedResult.reviewQuestions.length > 0) {
      return submittedResult.reviewQuestions;
    }
    return questions.map((q) =>
      toReviewQuestionDto(q, answers[q.id], Boolean(flags[q.id]), tutorEvaluations[q.id])
    );
  }, [submittedResult, questions, answers, flags, tutorEvaluations]);

  const activeTutorEntry = React.useMemo(() => {
    if (reviewQuestionsList.length === 0) return null;
    const targetId = tutorQuestionId || currentQ?.id || reviewQuestionsList[0].questionId;
    const idx = reviewQuestionsList.findIndex((q) => q.questionId === targetId);
    const resolvedIdx = idx >= 0 ? idx : 0;
    return {
      question: reviewQuestionsList[resolvedIdx],
      questionNumber: resolvedIdx + 1,
    };
  }, [reviewQuestionsList, tutorQuestionId, currentQ]);

  const handleOpenTutorFromReview = (qId: string) => {
    setReturnContext({
      questionId: qId,
      filter: reviewFilter,
      layout,
    });
    const idx = questions.findIndex((q) => q.id === qId);
    if (idx >= 0) setCurrentIndex(idx);
    transitionToStage("tutor", qId);
  };

  const handleReturnFromTutor = () => {
    if (returnContext) {
      setReviewFilter(returnContext.filter);
      setLayout(returnContext.layout);
      const idx = questions.findIndex((q) => q.id === returnContext.questionId);
      if (idx >= 0) setCurrentIndex(idx);
    }
    if (isSubmitted || isReviewContent) {
      setDeliveryMode("Review");
      setStage("review");
    } else {
      setStage("assessment");
    }
  };

  if (status !== "authenticated" || (user?.role !== "Learner" && user?.role !== "Superadmin")) {
    return (
      <ExamLoadingScreen
        title={examTitle}
        currentStage={2}
        mode={deliveryMode}
      />
    );
  }

  if (isLoading) {
    return (
      <ExamLoadingScreen
        title={examTitle}
        currentStage={loadingStage}
        totalQuestions={questions.length || null}
        mode={deliveryMode}
      />
    );
  }

  if (status === "authenticated" && verificationStatus === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <VerificationStatusRecoveryCard mode="loading" />
      </div>
    );
  }

  if (status === "authenticated" && verificationStatus === "error") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <VerificationStatusRecoveryCard
          mode="error"
          errorMessage={verificationError}
          retrying={retryingVerification}
          onRetry={() => {
            setRetryingVerification(true);
            void recheckVerification({ force: true }).finally(() =>
              setRetryingVerification(false)
            );
          }}
          onSignOut={() => void signOut()}
        />
      </div>
    );
  }

  if (status === "authenticated" && requiresEmailVerification && user?.emailVerified === false) {
    const currentReturnTo =
      typeof window === "undefined"
        ? "/exam-session"
        : `${window.location.pathname}${window.location.search}`;
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <LearnerVerificationModal
          isOpen={true}
          returnTo={currentReturnTo}
          onVerified={() => window.location.reload()}
        />
      </div>
    );
  }

  if (loadError && !questions.length) {
    return (
      <ExamLoadingScreen
        title={examTitle}
        error={loadError}
        onRetry={() => window.location.reload()}
        mode={deliveryMode}
      />
    );
  }

  const renderAssessmentQuestion = (
    q: RendererQuestion,
    index: number,
    isSequential: boolean,
    suppressCaseContext = false
  ) => {
    const showReview = reviewStateFor(q);
    return (
      <div
        key={q.id}
        id={`question-card-${q.id}`}
        ref={(el) => {
          if (!isSequential) allInOneRefs.current[q.id] = el;
        }}
        className="scroll-mt-28"
      >
        <Card className="p-3 sm:p-3.5 space-y-2">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-foreground-muted">
              <span className="font-semibold text-brand-teal">
                Item {index + 1}
                {!isSequential && ` of ${questions.length}`}
              </span>
              <div className="flex items-center gap-2">
                {showReview &&
                  (() => {
                    const rq = submittedResult?.reviewQuestions?.find((item) => item.questionId === q.id);
                    const tEval = tutorEvaluations[q.id];
                    const effectiveAns = answers[q.id] ?? rq?.learnerResponse;
                    const isUnans = !isResponseAnswered(effectiveAns);
                    if (isUnans) {
                      return (
                        <Badge variant="outline" className="text-foreground-muted text-[10px] gap-1">
                          <MinusCircle className="w-3 h-3" /> Unanswered
                        </Badge>
                      );
                    }
                    const scored = scoreCanonicalQuestion(
                      q as unknown as Record<string, unknown>,
                      effectiveAns
                    );
                    const isCorrect = rq
                      ? rq.isCorrect
                      : tEval
                        ? tEval.isCorrect
                        : scored.isCorrect || q.options.some((o) => o.wasSelected && o.isCorrect);
                    const isPartial = rq
                      ? Boolean(rq.isPartiallyCorrect)
                      : tEval
                        ? !tEval.isCorrect &&
                          tEval.pointsAwarded > 0 &&
                          tEval.pointsAwarded < tEval.maxPoints
                        : Boolean(scored.isPartiallyCorrect);
                    if (isCorrect) {
                      return (
                        <Badge
                          variant="outline"
                          className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold gap-1"
                        >
                          <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> Correct
                        </Badge>
                      );
                    }
                    if (isPartial) {
                      return (
                        <Badge
                          variant="outline"
                          className="border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-[10px] font-bold gap-1"
                        >
                          <AlertTriangle className="w-3 h-3 text-amber-600 dark:text-amber-400" /> Partially Correct
                        </Badge>
                      );
                    }
                    return (
                      <Badge
                        variant="outline"
                        className="border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-400 text-[10px] font-bold gap-1"
                      >
                        <XCircle className="w-3 h-3 text-rose-500" /> Incorrect
                      </Badge>
                    );
                  })()}
                {q.cognitiveSkill && (
                  <Badge variant="outline" className="text-[10px]">
                    <Sparkles className="w-3 h-3 mr-1 text-brand-teal" />
                    {String(q.cognitiveSkill)}
                  </Badge>
                )}
                {isSequential && flags[q.id] && !showReview && (
                  <Badge
                    variant="destructive"
                    className="text-[10px] bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30"
                  >
                    <Bookmark className="w-3 h-3 mr-1 fill-amber-500" /> Flagged
                  </Badge>
                )}
              </div>
            </div>

            <div
              className="space-y-2.5"
              data-testid="exam-font-scaled-content"
              style={{ fontSize: `${examFontSize}px` }}
            >
              <RichQuestionContent
                content={q.stem}
                as="h2"
                className="font-brand font-bold text-foreground leading-snug"
              />

              {q.exhibits &&
                q.exhibits.length > 0 &&
                !isCaseStudyQuestion(q.questionType) && (
                  <div className="rounded-md border border-border bg-surface-muted overflow-hidden text-xs">
                    <div className="bg-surface border-b border-border px-2.5 py-1.5 flex items-center gap-1.5 font-bold text-foreground text-[11px]">
                      <ClipboardList className="w-3.5 h-3.5 text-brand-teal" />
                      <span>EHR Clinical Exhibits ({normalizeExhibits(q.exhibits).length})</span>
                    </div>
                    <div className="p-2.5 space-y-2">
                      {normalizeExhibits(q.exhibits).map((exh, eIdx) => (
                        <div
                          key={exh.id ? `ehr-exh-${exh.id}` : `ehr-exh-idx-${eIdx}`}
                          className="rounded-md border border-border/70 bg-surface p-2.5 space-y-1"
                        >
                          <p className="font-semibold text-foreground flex items-center gap-1 text-[11px]">
                            <FileText className="w-3 h-3 text-brand-teal" /> {exh.title}
                          </p>
                          <RichQuestionContent
                            content={exh.content}
                            className="text-foreground-secondary leading-relaxed text-[11px]"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              {!isCaseStudyQuestion(q.questionType) &&
                q.metaStem &&
                q.metaStem.trim() !== "" &&
                q.metaStem.trim() !== q.stem?.trim() &&
                !/^(celldataabsent|casebaseddata|casestudydata)$/i.test(
                  q.metaStem.replace(/<[^>]+>/g, "").trim()
                ) && (
                  <RichQuestionContent
                    content={q.metaStem}
                    as="div"
                    data-testid="meta-question-instruction"
                    className="text-xs sm:text-sm italic font-medium text-[#1D4ED8] dark:text-blue-300 leading-snug"
                  />
                )}
            </div>
          </div>

          <div className="pt-1" style={{ fontSize: `${examFontSize}px` }}>
              <QuestionRendererRegistry
                question={q}
                value={answers[q.id] ?? null}
                onChange={(val) => handleAnswerChange(q.id, val)}
                disabled={isSubmitted || isReviewContent}
                isReview={showReview}
                hideSataCount={deliveryMode === "Exam"}
                hideRationaleBox={deliveryMode === "Tutor" || !showReview}
                canAskTutor={stageAvailability.tutor.canEnter}
                onAskTutor={(qid) => handleOpenTutorFromReview(qid)}
                suppressCaseContext={suppressCaseContext}
                highlightMode={highlightMode && !isSubmitted && !isReviewContent}
                highlightedOptionIds={highlightedOptions[q.id] ?? []}
                onToggleHighlightOption={(optId) => handleToggleHighlightOption(q.id, optId)}
              />
            </div>

            {/* Question Action Controls Bar (Clear, Markers, Next — never exposes Hints/Answers in Exam Mode) */}
            {isSequential && !isSubmitted && !isReviewContent && (
              <div
                data-testid="question-action-controls"
                className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-dashed border-border"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleAnswerChange(q.id, "")}
                    className="h-8 px-2.5 text-xs gap-1 text-foreground-secondary hover:text-foreground"
                    title="Clear current selection"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    data-testid="toggle-click-to-highlight"
                    aria-pressed={highlightMode}
                    onClick={() => setHighlightMode((prev) => !prev)}
                    className={cn(
                      "h-8 px-2.5 text-xs gap-1 transition-colors",
                      highlightMode
                        ? "border-yellow-500 bg-yellow-100 text-yellow-950 hover:bg-yellow-200 dark:border-yellow-500 dark:bg-yellow-900/50 dark:text-yellow-100"
                        : "text-foreground-secondary hover:text-foreground"
                    )}
                    title={
                      highlightMode
                        ? "Click-to-Highlight active: click options to highlight without selecting"
                        : "Enable Click-to-Highlight mode for answer options"
                    }
                  >
                    <Highlighter className="w-3.5 h-3.5" />
                    <span>{highlightMode ? "Highlighting" : "Highlight"}</span>
                  </Button>

                  {/* Desktop Marker Icons (Star, Pin, Bookmark, Flag) */}
                  <div className="hidden sm:flex items-center gap-1 ml-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label="Star question"
                      aria-pressed={Boolean(starred[q.id])}
                      onClick={() => setStarred((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
                      className={cn(
                        "h-8 w-8 p-0",
                        starred[q.id] && "border-amber-500 bg-amber-50 text-amber-600 dark:bg-amber-950/40"
                      )}
                      title="Star question"
                    >
                      <Star className={cn("w-3.5 h-3.5", starred[q.id] && "fill-amber-500")} />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label="Pin question"
                      aria-pressed={Boolean(pinned[q.id])}
                      onClick={() => setPinned((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
                      className={cn(
                        "h-8 w-8 p-0",
                        pinned[q.id] && "border-brand-teal bg-brand-teal/10 text-brand-teal"
                      )}
                      title="Pin question"
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label="Bookmark question"
                      aria-pressed={Boolean(bookmarked[q.id])}
                      onClick={() => setBookmarked((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
                      className={cn(
                        "h-8 w-8 p-0",
                        bookmarked[q.id] && "border-blue-500 bg-blue-50 text-blue-600 dark:bg-blue-950/40"
                      )}
                      title="Bookmark question"
                    >
                      <Bookmark className={cn("w-3.5 h-3.5", bookmarked[q.id] && "fill-blue-500")} />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label="Flag question"
                      aria-pressed={Boolean(flags[q.id])}
                      onClick={() => void handleToggleFlag()}
                      className={cn(
                        "h-8 w-8 p-0",
                        flags[q.id] && "border-rose-500 bg-rose-50 text-rose-600 dark:bg-rose-950/40"
                      )}
                      title="Flag question"
                    >
                      <Flag className={cn("w-3.5 h-3.5", flags[q.id] && "fill-rose-500")} />
                    </Button>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={currentIndex >= questions.length - 1 && !(isFreeLimited && (totalExamQuestions ?? questions.length) > questions.length)}
                  onClick={() => void navigateToNextQuestion()}
                  className="h-8 px-3 text-xs font-semibold border-[#0A6265]/40 text-[#0A6265] hover:bg-[#F1F6F4] dark:text-teal-300"
                >
                  Next →
                </Button>
              </div>
            )}

          {deliveryMode === "Tutor" &&
            attemptId &&
            (isSubmitted ? Boolean(submittedResult?.reviewReleased) : true) && (
              <TutorModePanel
                key={q.id}
                attemptId={attemptId}
                questionId={q.id}
                question={q}
                hasSelectedAnswer={isResponseAnswered(answers[q.id])}
                serializedAnswer={answers[q.id] ?? null}
                evaluation={tutorEvaluations[q.id] ?? null}
                responseJson={tutorResponseJsons[q.id] ?? null}
                initialHints={tutorHints[q.id]}
                onHintReceived={(hint) =>
                  setTutorHints((prev) => {
                    const existing = prev[q.id] ?? [];
                    if (existing.some((h) => h.stage === hint.stage)) return prev;
                    return { ...prev, [q.id]: [...existing, hint] };
                  })
                }
                onEvaluated={(result) => {
                  const evaluatedAnswer = answers[q.id] ?? null;
                  setTutorEvaluations((prev) => ({ ...prev, [q.id]: result }));
                  setTutorResponseJsons((prev) => ({
                    ...prev,
                    [q.id]: evaluatedAnswer,
                  }));
                }}
                onTrialExhausted={() => setIsTrialGateOpen(true)}
                onTrialStatusUpdate={(remaining) => {
                  setIsTrialSession(true);
                  setTrialQuestionsRemaining(remaining);
                }}
                hideSupplemental={true}
              />
            )}

          {!isSequential && !isSubmitted && !isReviewContent && attemptId && (
            <button
              type="button"
              onClick={async () => {
                const nextFlag = !latestFlagsRef.current[q.id];
                latestFlagsRef.current = { ...latestFlagsRef.current, [q.id]: nextFlag };
                setFlags((prev) => ({ ...prev, [q.id]: nextFlag }));
                setAutosaveStatus("saving");
                await persistResponse(q.id, latestAnswersRef.current[q.id] ?? null, nextFlag);
              }}
              className={cn(
                "text-xs font-semibold inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition-colors",
                flags[q.id]
                  ? "border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                  : "border-border text-foreground-secondary hover:bg-surface-muted"
              )}
            >
              <Bookmark className={cn("w-3.5 h-3.5", flags[q.id] && "fill-amber-500")} />
              {flags[q.id] ? "Flagged" : "Flag for review"}
            </button>
          )}
        </Card>
      </div>
    );
  };

  return (
    <ExamShell
      examTitle={examTitle}
      instructions={examInstructions}
      pathway={pathway}
      examCategory={examCategory}
      isTimed={isTimed}
      totalQuestions={totalExamQuestions ?? configuredQuestionCount ?? questions.length}
      provisionedQuestions={questions.length}
      freeAccessLimit={freeAccessLimit}
      configuredQuestionCount={configuredQuestionCount}
      currentQuestion={Math.min(currentIndex + 1, Math.max(questions.length, 1))}
      mode={deliveryMode}
      onModeChange={handleModeChange}
      modePermissions={effectiveModePermissions}
      layoutMode={layout}
      allowLayoutSwitching={layoutPolicy !== "AllInOneOnly" && layoutPolicy !== "SequentialOnly"}
      onLayoutChange={(next) => void handleLayoutChange(next)}
      isFlagged={isCurrentFlagged}
      onToggleFlag={handleToggleFlag}
      onSubmitExam={() => {
        setIsSubmitModalOpen(true);
      }}
      secondsRemaining={secondsRemaining}
      onTimerExpired={handleSubmitExam}
      autosaveStatus={autosaveStatus}
      onRetrySave={retrySaveNow}
      answeredCount={answeredCount}
      onOpenQuestionGrid={
        stage === "assessment" ? () => setIsQuestionGridOpen(true) : undefined
      }
      showTimer={!isReviewContent && !isSubmitted}
      showSubmitExam={!isReviewContent && !isSubmitted && deliveryMode === "Tutor" && stage === "tutor"}
      showFlag={stage === "assessment" && layout === "Sequential" && !isReviewContent && !isSubmitted}
      isActiveAttempt={Boolean(
        !isReviewContent &&
          !isSubmitted &&
          attemptId &&
          (deliveryMode === "Exam" || deliveryMode === "Tutor")
      )}
      onSaveAndExit={flushAllPendingAutosaves}
      bottomBar={
        stage === "assessment" && layout === "Sequential" ? (
          <div className="space-y-2">
            {/* Mobile Row 1: Font controls + Star/Bookmark/Pin/Flag */}
            <div className="flex sm:hidden items-center justify-between gap-1">
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={decreaseFontSize}
                  aria-label="Decrease font size"
                  className="h-8 px-2 text-xs font-bold border-rose-400/50 text-rose-700 dark:text-rose-300"
                >
                  A-
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={increaseFontSize}
                  aria-label="Increase font size"
                  className="h-8 px-2 text-xs font-bold border-[#0A6265]/40 text-[#0A6265] dark:text-teal-300"
                >
                  A+
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={resetFontSize}
                  aria-label="Reset font size"
                  className="h-8 px-2 text-[11px] font-medium"
                >
                  Reset font
                </Button>
              </div>
              {currentQ && (
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label="Star question"
                    onClick={() => setStarred((prev) => ({ ...prev, [currentQ.id]: !prev[currentQ.id] }))}
                    className={cn("h-8 w-8 p-0", starred[currentQ.id] && "border-amber-500 text-amber-600")}
                  >
                    <Star className={cn("w-3.5 h-3.5", starred[currentQ.id] && "fill-amber-500")} />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label="Bookmark question"
                    onClick={() => setBookmarked((prev) => ({ ...prev, [currentQ.id]: !prev[currentQ.id] }))}
                    className={cn("h-8 w-8 p-0", bookmarked[currentQ.id] && "border-blue-500 text-blue-600")}
                  >
                    <Bookmark className={cn("w-3.5 h-3.5", bookmarked[currentQ.id] && "fill-blue-500")} />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label="Pin question"
                    onClick={() => setPinned((prev) => ({ ...prev, [currentQ.id]: !prev[currentQ.id] }))}
                    className={cn("h-8 w-8 p-0", pinned[currentQ.id] && "border-brand-teal text-brand-teal")}
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label="Flag question"
                    onClick={() => void handleToggleFlag()}
                    className={cn("h-8 w-8 p-0", flags[currentQ.id] && "border-rose-500 text-rose-600")}
                  >
                    <Flag className={cn("w-3.5 h-3.5", flags[currentQ.id] && "fill-rose-500")} />
                  </Button>
                </div>
              )}
            </div>

            {/* Desktop Single Row / Mobile Row 2: Choose Different Exam | Font Controls (desktop) | Next */}
            <div className="flex items-center justify-between gap-2">
              <div className="hidden sm:block w-24" />
              <div className="flex items-center gap-1.5 mx-auto sm:mx-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => router.push("/learner/exams")}
                  className="h-9 sm:h-8 px-3 text-xs font-semibold border-[#0A6265]/45 bg-[#D6E9E3]/50 text-[#0A6265] hover:bg-[#D6E9E3] dark:bg-[#193B42] dark:text-[#D6E9E3]"
                >
                  ← Choose Different Exam
                </Button>
                <div className="hidden sm:flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={decreaseFontSize}
                    aria-label="Decrease font size"
                    className="h-8 px-2.5 text-xs font-bold border-rose-400/50 text-rose-700 dark:text-rose-300"
                  >
                    A-
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={increaseFontSize}
                    aria-label="Increase font size"
                    className="h-8 px-2.5 text-xs font-bold border-[#0A6265]/40 text-[#0A6265] dark:text-teal-300"
                  >
                    A+
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={resetFontSize}
                    aria-label="Reset font size"
                    className="h-8 px-2.5 text-xs font-medium"
                  >
                    Reset Font
                  </Button>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={currentIndex >= questions.length - 1 && !(isFreeLimited && (totalExamQuestions ?? questions.length) > questions.length)}
                onClick={() => void navigateToNextQuestion()}
                className="h-9 sm:h-8 px-3 text-xs font-semibold border-[#0A6265]/40 text-[#0A6265] hover:bg-[#F1F6F4] dark:text-teal-300"
              >
                Next →
              </Button>
            </div>
          </div>
        ) : undefined
      }
      modeBadge={
        stage === "results"
          ? "Results Summary"
          : stage === "tutor"
            ? "Contextual Tutor"
            : deliveryMode === "Tutor"
              ? "Tutor Mode · Immediate Feedback"
              : undefined
      }
      stageBar={
        stage !== "assessment" ? (
          <StageProgressBar
            currentStage={stage}
            availability={stageAvailability}
            onSelectStage={(next) => transitionToStage(next)}
            tutorQuestionNumber={stage === "tutor" ? activeTutorEntry?.questionNumber : undefined}
          />
        ) : undefined
      }
      desktopStageBar={
        stage !== "assessment" ? (
          <StageProgressBar
            compact
            currentStage={stage}
            availability={stageAvailability}
            onSelectStage={(next) => transitionToStage(next)}
            tutorQuestionNumber={stage === "tutor" ? activeTutorEntry?.questionNumber : undefined}
          />
        ) : undefined
      }
    >
      <div className="space-y-4">
        {isTrialSession && !isSubmitted && !isReviewContent && (
          <div
            data-testid="free-trial-banner"
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-teal-600/30 bg-teal-50/80 dark:bg-teal-950/30 text-teal-900 dark:text-teal-100 text-xs shadow-xs"
          >
            <div className="flex items-center gap-2">
              <span className="font-semibold uppercase tracking-wider text-[10px] px-2 py-0.5 rounded-full bg-teal-600 text-white">
                Free Trial
              </span>
              <span>
                {trialQuestionsRemaining !== null && trialQuestionsRemaining !== undefined
                  ? `${trialQuestionsRemaining} of 10 free trial questions remaining.`
                  : "Free trial mode: 10 answered questions included."}
              </span>
            </div>
            <Link
              href={`/learner/subscription?pathway=${encodeURIComponent(pathway || "RN")}`}
              className="font-medium underline hover:text-teal-700 dark:hover:text-teal-300"
            >
              Upgrade for Unlimited Access
            </Link>
          </div>
        )}

        {modeSwitchNotice && (
          <div
            role="status"
            className="rounded-xl border border-amber-500/40 bg-amber-50/90 dark:bg-amber-950/40 px-4 py-3 text-xs text-amber-950 dark:text-amber-100 flex items-center justify-between gap-3"
          >
            <span>{modeSwitchNotice}</span>
            <button
              type="button"
              onClick={() => setModeSwitchNotice(null)}
              className="font-semibold underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {integrityWarnings.length > 0 && stage === "assessment" && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200 space-y-1">
            <div className="font-semibold flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>Examination Delivery Integrity Notice</span>
            </div>
            <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
              {integrityWarnings.slice(0, 3).map((warn, idx) => (
                <li key={idx}>{warn}</li>
              ))}
              {integrityWarnings.length > 3 && (
                <li>And {integrityWarnings.length - 3} additional item warning(s).</li>
              )}
            </ul>
          </div>
        )}

        {/* STAGE 2: RESULTS DASHBOARD */}
        {stage === "results" && submittedResult && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-[11px] text-foreground-muted">
              <span>
                Started: <strong className="text-foreground-secondary">{formatUtcTimestamp(submittedResult.startedAtUtc)}</strong>
              </span>
              <span>
                Submitted: <strong className="text-foreground-secondary">{formatUtcTimestamp(submittedResult.submittedAtUtc)}</strong>
              </span>
              <span>
                Allocated: <strong className="text-foreground-secondary">{formatAllocatedMinutes(submittedResult.timeLimitMinutes)}</strong>
              </span>
              <span>
                Used: <strong className="text-foreground-secondary">{formatElapsedDuration(submittedResult.timeSpentSeconds)}</strong>
              </span>
            </div>

            <AssessmentResultsDashboard
              result={submittedResult}
              canAskTutor={stageAvailability.tutor.canEnter}
              isFreeLimited={isFreeLimited}
              upgradeUrl={`/learner/subscription?requiredMode=${encodeURIComponent(deliveryMode)}&pathway=${encodeURIComponent(
                pathway?.toUpperCase().includes("PN") || pathway?.toUpperCase().includes("LPN") ? "LPN" : "RN"
              )}&examId=${encodeURIComponent(examIdParam || examTitle)}${
                typeof window !== "undefined"
                  ? `&returnTo=${encodeURIComponent(`${window.location.pathname}${window.location.search}`)}`
                  : ""
              }`}
              onEnterReview={(initialFilter) => {
                setReviewFilter(initialFilter || "All");
                transitionToStage("review");
              }}
              onEnterTutor={(qId) => transitionToStage("tutor", qId)}
              onViewPerformance={() => router.push("/learner/performance")}
              onBackToDashboard={() => router.push("/learner")}
            />
          </div>
        )}

        {/* STAGE 3: READ-ONLY REVIEW WORKSPACE */}
        {stage === "review" && (
          <div className="space-y-5">
            {isReviewContent && (
              <div className="p-4 rounded-2xl border border-brand-teal/30 bg-brand-teal/5 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-brand-teal shrink-0 mt-0.5" />
                <div className="text-xs text-foreground-secondary space-y-1">
                  <p className="font-brand font-bold text-sm text-foreground">
                    {isPreview ? "Admin Preview — Content Validation" : "Review Mode — Study Session"}
                  </p>
                  <p>
                    {isPreview
                      ? "Previewing every question with its approved answer keys and rationales. This preview does not create an attempt and never affects examination statistics."
                      : "Study each question with its approved correct answers and clinical rationales. This session is separate from any graded examination attempt and is not scored."}
                  </p>
                </div>
              </div>
            )}

            {questions.length === 0 ? (
              <Card
                data-testid="review-empty-state"
                className="p-6 sm:p-8 text-center space-y-3 border-blue-500/25 bg-surface"
              >
                <h2 className="font-brand text-base sm:text-lg font-bold text-foreground">
                  No Attempt Available to Review Yet
                </h2>
                <p className="text-xs sm:text-sm text-foreground-secondary max-w-md mx-auto leading-relaxed">
                  You haven&apos;t answered any questions in this examination yet. Start Exam Mode or Tutor Mode to complete your first 10 free questions, then return here to review your responses and rationales.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                  {examIdParam && (
                    <Link href={`/exam-session?examId=${encodeURIComponent(examIdParam)}&mode=Exam&layout=Sequential${pathway ? `&pathway=${encodeURIComponent(pathway)}` : ""}`}>
                      <Button size="sm" className="bg-brand-teal hover:bg-brand-tealDark text-white text-xs">
                        Start Exam Mode
                      </Button>
                    </Link>
                  )}
                  <Link href="/learner/exams">
                    <Button variant="outline" size="sm" className="text-xs">
                      Return to Library
                    </Button>
                  </Link>
                </div>
              </Card>
            ) : (
              <ReviewWorkspace
                questions={reviewQuestionsList}
                activeFilter={reviewFilter}
                onFilterChange={setReviewFilter}
                layout={layout}
                allowLayoutSwitching={layoutPolicy !== "AllInOneOnly" && layoutPolicy !== "SequentialOnly"}
                onLayoutChange={(next) => setLayout(next)}
                currentQuestionId={
                  currentQ?.id || reviewQuestionsList[0]?.questionId || ""
                }
                onSelectQuestion={(qid) => {
                  const idx = questions.findIndex((q) => q.id === qid);
                  if (idx >= 0) setCurrentIndex(idx);
                }}
                flaggedMap={flags}
                canAskTutor={stageAvailability.tutor.canEnter}
                onAskTutor={(qid) => handleOpenTutorFromReview(qid)}
                onBackToResults={submittedResult ? () => transitionToStage("results") : undefined}
                isIndependentReview={isReviewContent}
              />
            )}
          </div>
        )}

        {/* STAGE 4: CONTEXTUAL TUTOR WORKSPACE */}
        {stage === "tutor" && attemptId && activeTutorEntry && (
          <ContextualTutorWorkspace
            attemptId={attemptId}
            examTitle={examTitle}
            pathway={pathway}
            question={activeTutorEntry.question}
            questionNumber={activeTutorEntry.questionNumber}
            totalQuestions={reviewQuestionsList.length}
            keysReleased={
              isSubmitted
                ? Boolean(submittedResult?.reviewReleased)
                : Boolean(
                    tutorEvaluations[activeTutorEntry.question.questionId] &&
                    tutorResponseJsons[activeTutorEntry.question.questionId] !== null &&
                    tutorResponseJsons[activeTutorEntry.question.questionId] ===
                      (answers[activeTutorEntry.question.questionId] ??
                        activeTutorEntry.question.learnerResponse ??
                        null)
                  )
            }
            initialEvaluation={
              tutorEvaluations[activeTutorEntry.question.questionId] ?? null
            }
            initialResponseJson={
              tutorResponseJsons[activeTutorEntry.question.questionId] ??
              activeTutorEntry.question.learnerResponse ??
              null
            }
            initialHints={
              tutorHints[activeTutorEntry.question.questionId] ?? []
            }
            returnLabel={
              isSubmitted || isReviewContent
                ? `Return to Question #${returnContext?.questionId ? (reviewQuestionsList.findIndex((q) => q.questionId === returnContext.questionId) + 1 || activeTutorEntry.questionNumber) : activeTutorEntry.questionNumber} in Review`
                : "Back to Assessment"
            }
            onReturnToReview={handleReturnFromTutor}
            onBackToResults={submittedResult ? () => transitionToStage("results") : undefined}
          />
        )}

        {/* STAGE 1: ACTIVE ASSESSMENT EXPERIENCE */}
        {stage === "assessment" && (
          <>
            {layout === "Sequential" ? (
              <>
                <div
                  ref={questionTopRef}
                  tabIndex={-1}
                  data-testid="active-question-top"
                  className="flex items-center justify-between border-b border-border pb-3 scroll-mt-24 outline-none focus-visible:ring-2 focus-visible:ring-brand-teal/40 rounded-lg"
                >
                  <div className="flex items-center gap-2">
                    {(() => {
                      const nav = getCaseStudyNavigation(questions, currentIndex);
                      if (nav.isCaseStudy && nav.totalQuestionsInCase > 1) {
                        return (
                          <Badge variant="teal" className="text-xs font-sans">
                            Case Item {nav.questionIndexInCase + 1} of {nav.totalQuestionsInCase}
                          </Badge>
                        );
                      }
                      return null;
                    })()}
                  </div>
                </div>

                {currentQ ? (
                  renderAssessmentQuestion(currentQ, currentIndex, true)
                ) : (
                  <div className="p-12 text-center text-xs text-foreground-muted">
                    No questions available for this session.
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-border/60">
                  <div className="flex items-center justify-between sm:justify-start gap-2 w-full sm:w-auto">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={currentIndex === 0}
                      aria-keyshortcuts="ArrowLeft"
                      onClick={() => void navigateToPreviousQuestion()}
                      className="text-xs gap-1 min-h-[40px] sm:min-h-0 bg-[#C58B43] hover:bg-[#A67232] text-[#193B42] border-[#B07834] font-semibold shadow-xs focus-visible:ring-2 focus-visible:ring-[#C58B43]/60 disabled:opacity-45 disabled:bg-[#C58B43]/60 dark:bg-[#C58B43] dark:hover:bg-[#A67232] dark:text-[#10262B] dark:border-[#C58B43]"
                    >
                      <ChevronLeft className="w-4 h-4" /> Previous Item
                    </Button>

                    <Button
                      size="sm"
                      disabled={
                        currentIndex === questions.length - 1 ||
                        (isFreeLimited && currentIndex >= 9)
                      }
                      aria-keyshortcuts="ArrowRight"
                      onClick={() => void navigateToNextQuestion()}
                      className="text-xs gap-1 min-h-[40px] sm:min-h-0 ml-auto sm:ml-0 bg-brand-navy hover:bg-brand-navyDeep text-white dark:bg-brand-teal disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      Next Item <ChevronRight className="w-4 h-4" />
                    </Button>

                    <span className="hidden lg:inline-flex items-center text-[11px] text-foreground-muted ml-1">
                      Use ← / → keys
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {deliveryMode === "Tutor" && attemptId && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => transitionToStage("tutor", currentQ?.id)}
                        className="text-xs gap-1.5 border-brand-teal/40 text-brand-teal hover:bg-brand-teal/10"
                      >
                        <Lightbulb className="w-3.5 h-3.5 text-amber-500" /> Open Deep Tutor Workspace
                      </Button>
                    )}
                    <span className="text-xs font-medium text-foreground-muted hidden sm:inline-block">
                      Question {currentIndex + 1} of {questions.length}
                      {isFreeLimited && totalExamQuestions && totalExamQuestions > questions.length
                        ? ` (${totalExamQuestions} total)`
                        : ""}
                    </span>
                  </div>
                </div>

                {isFreeLimited &&
                  currentIndex === questions.length - 1 &&
                  (totalExamQuestions ?? questions.length) > questions.length && (
                    <div
                      data-testid="sequential-free-limit-banner"
                      className="rounded-xl border border-[#0A6265]/30 bg-[#F1F6F4] dark:bg-[#193B42]/40 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                    >
                      <div className="space-y-0.5">
                        <p className="font-bold text-[#193B42] dark:text-[#F1F6F4]">
                          You&apos;ve reached the 10-question free access limit for this exam.
                        </p>
                        <p className="text-foreground-secondary">
                          Review your 10 questions or subscribe to unlock questions 11–{totalExamQuestions}.
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => setIsTrialGateOpen(true)}
                        className="shrink-0 bg-[#0A6265] hover:bg-[#193B42] text-white text-xs font-semibold"
                      >
                        Subscribe Now
                      </Button>
                    </div>
                  )}
              </>
            ) : (
              <>
                <div className="sticky top-[var(--exam-header-height,58px)] z-30 rounded-xl border border-border bg-surface/95 backdrop-blur-md p-3 shadow-xs space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="outline" className="text-xs font-mono">
                      All-in-One View · {questions.length} items
                    </Badge>
                  </div>
                </div>

                <div className="space-y-6">
                  {questions.map((q, idx) => {
                    const prevQ = idx > 0 ? questions[idx - 1] : null;
                    const qCaseId = q.caseStudyId || resolveAuthoritativeCaseStudyId(q as any);
                    const prevCaseId = prevQ
                      ? prevQ.caseStudyId || resolveAuthoritativeCaseStudyId(prevQ as any)
                      : null;
                    const isSharedContinuation = Boolean(
                      qCaseId && prevCaseId && qCaseId === prevCaseId
                    );
                    return renderAssessmentQuestion(q, idx, false, isSharedContinuation);
                  })}

                  {isFreeLimited && (totalExamQuestions ?? questions.length) > questions.length && (
                    <div data-testid="all-in-one-free-gate" className="relative space-y-4">
                      {/* Non-interactive blurred placeholder cards for gated questions 11+ (no protected content sent from server) */}
                      <div
                        aria-hidden="true"
                        className="space-y-3 pointer-events-none select-none blur-[5px] opacity-55"
                      >
                        {Array.from({
                          length: Math.min((totalExamQuestions ?? questions.length) - questions.length, 3),
                        }).map((_, bIdx) => (
                          <Card key={`locked-q-${bIdx}`} className="p-4 space-y-2.5 border-border/70">
                            <div className="text-xs font-semibold text-brand-teal">
                              Item {questions.length + bIdx + 1} of {totalExamQuestions}
                            </div>
                            <div className="h-4 w-3/4 rounded bg-foreground/15" />
                            <div className="h-3.5 w-1/2 rounded bg-foreground/10" />
                            <div className="space-y-1.5 pt-1">
                              <div className="h-8 w-full rounded-md border border-border bg-surface-muted/60" />
                              <div className="h-8 w-full rounded-md border border-border bg-surface-muted/60" />
                              <div className="h-8 w-full rounded-md border border-border bg-surface-muted/60" />
                            </div>
                          </Card>
                        ))}
                      </div>

                      <div className="rounded-xl border border-[#0A6265]/35 bg-[#F1F6F4] dark:bg-[#193B42]/90 p-5 text-center space-y-3 shadow-md">
                        <h3 className="font-brand text-base sm:text-lg font-bold text-[#193B42] dark:text-[#F1F6F4]">
                          You&apos;ve completed your 10 free questions.
                        </h3>
                        <p className="text-xs sm:text-sm text-foreground-secondary max-w-md mx-auto">
                          Review the questions you&apos;ve attempted or subscribe to continue your preparation with the full exam ({totalExamQuestions} questions).
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              const firstQ = questions[0];
                              if (firstQ) allInOneRefs.current[firstQ.id]?.scrollIntoView({ behavior: "smooth" });
                            }}
                            className="text-xs border-blue-600/35 bg-blue-500/10 text-blue-800 hover:bg-blue-500/20 dark:border-blue-400/35 dark:bg-blue-500/15 dark:text-blue-200"
                          >
                            Review 10 Questions
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => setIsTrialGateOpen(true)}
                            className="text-xs bg-[#0A6265] hover:bg-[#193B42] text-white font-semibold"
                          >
                            Subscribe Now
                          </Button>
                          <Link href="/learner/exams">
                            <Button variant="outline" size="sm" className="text-xs">
                              Return to Library
                            </Button>
                          </Link>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </>
        )}
      </div>

      <ResponsiveModal
        open={Boolean(unfinishedChoiceAttemptId)}
        onClose={() => {
          if (!attemptChoiceBusyRef.current) setUnfinishedChoiceAttemptId(null);
        }}
        ariaLabelledBy="unfinished-attempt-title"
        ariaDescribedBy="unfinished-attempt-description"
        closeOnBackdrop={!isAttemptChoiceBusy}
        panelClassName="max-w-md p-5 sm:p-6"
      >
        <div className="space-y-4">
          <div>
            <h2 id="unfinished-attempt-title" className="font-brand text-lg font-bold text-foreground">
              You have an unfinished attempt
            </h2>
            <p id="unfinished-attempt-description" className="mt-1 text-sm text-foreground-secondary">
              Choose whether to restore your previous progress or begin a separate fresh attempt.
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button
              type="button"
              variant="primary"
              onClick={() => void continueUnfinishedAttempt()}
              disabled={isAttemptChoiceBusy}
              className="w-full"
            >
              Continue Previous Attempt
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => void startFreshFromChoice()}
              disabled={isAttemptChoiceBusy}
              className="w-full"
            >
              Start Fresh Attempt
            </Button>
          </div>
        </div>
      </ResponsiveModal>

      <QuestionNavigatorModal
        open={isQuestionGridOpen}
        onClose={() => setIsQuestionGridOpen(false)}
        questions={questions.map((q) => ({
          id: q.id,
          orderIndex: q.orderIndex,
          isAnswered: isResponseAnswered(answers[q.id]),
          isFlagged: Boolean(flags[q.id]),
        }))}
        currentIndex={currentIndex}
        onSelectIndex={(idx) => {
          if (!canAdvancePastCurrentQuestion(idx)) return;

          setCurrentIndex(idx);
          const targetQ = questions[idx];
          if (layout === "AllInOne" && targetQ) {
            scrollToQuestion(targetQ.id);
          }
        }}
      />

      <SubmitConfirmationModal
        open={isSubmitModalOpen}
        onCancel={() => {
          if (!isSubmitting) {
            setSubmissionError(null);
            setIsSubmitModalOpen(false);
          }
        }}
        onConfirm={() => void handleSubmitExam()}
        examTitle={examTitle}
        totalQuestions={questions.length}
        answeredCount={answeredCount}
        flaggedCount={flaggedCount}
        failedSaveCount={failedSaveCount}
        isSubmitting={isSubmitting}
        isLoading={isSubmitting}
        submissionError={submissionError}
        isTutorPractice={deliveryMode === "Tutor"}
      />

      <TrialSubscriptionGateModal
        open={isTrialGateOpen}
        pathway={pathway || "RN"}
        examId={examIdParam || examTitle}
        mode={deliveryMode}
        isSubmittingResults={isSubmitting}
        returnTo={
          typeof window !== "undefined"
            ? `${window.location.pathname}${window.location.search}`
            : undefined
        }
        onReviewQuestions={async () => {
          if (attemptId && !isSubmitted) {
            await handleSubmitExam();
          }
          setIsTrialGateOpen(false);
        }}
        onClose={() => setIsTrialGateOpen(false)}
      />
    </ExamShell>
  );
}

export default function ExamSessionPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-xs text-foreground-muted">
          Loading QuizNurse examination session...
        </div>
      }
    >
      <ExamSessionContent />
    </Suspense>
  );
}
