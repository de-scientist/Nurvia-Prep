"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Mail, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { nurviaApi } from "@/lib/api-client";
import { useAuth } from "@/components/auth/auth-provider";
import {
  LearnerVerificationModal,
  VerificationStatusRecoveryCard,
} from "@/components/auth/LearnerVerificationModal";
import type {
  StudyLibraryFiltersDto,
  StudyLibrarySummaryDto,
  StudySetCardDto,
  SubjectCardDto,
} from "@/lib/api-types";
import type { AdvancedFilterState } from "./StudyLibraryAdvancedFilters";
import {
  StudyLibraryCategoryTabs,
  PATHWAY_LABELS,
  RN_EXAM_BODY_CATEGORIES,
  LPN_EXAM_BODY_CATEGORIES,
} from "./StudyLibraryCategoryTabs";
import {
  compareExitExams,
  compareExamsByNewest,
  extractExamYear,
  isAtiBody,
  isExitExam,
  isHesiBody,
} from "@/lib/utils/exams/compareExams";
import {
  normalizeSubjectFilterEntries,
  matchesSubjectFilter,
  simplifySubjectName,
} from "@/lib/study-library/subject-filters";
import { isCourseValidForPathway } from "@/lib/study-library/exam-body-filters";
import {
  reconcileYearSeasonSelection,
  resolveAvailableSeasons,
  resolveAvailableYears,
} from "@/lib/study-library/year-season-filters";
import { StudyLibraryHeader, type StudyLibraryTrackHeader } from "./StudyLibraryHeader";
import { StudyLibrarySearch } from "./StudyLibrarySearch";
import {
  FilterRecoveryDialog,
  StudyLibraryEmptyState,
  StudyLibraryLoadingState,
  StudyLibraryPagination,
  StudyLibraryResultsHeader,
} from "./StudyLibraryStates";
import {
  resolvePathwayAfterFilterReset,
  shouldShowFilterRecoveryPopup,
} from "@/lib/study-library/filter-recovery";
import { StudySetCard } from "./StudySetCard";
import { SubjectCard } from "./SubjectCard";
import { useFeedback } from "@/lib/feedback/feedback-context";
import {
  isPathwayMatch,
  programIdForPathway,
} from "@/lib/study-library/curriculum-consolidation";

interface StudyLibraryViewProps {
  isPublic?: boolean;
  initialTrack?: string;
  initialCategory?: string;
  trackHeader?: StudyLibraryTrackHeader;
}

const DEFAULT_ADVANCED: AdvancedFilterState = {
  school: "",
  academicYear: "",
  subject: "",
  season: "",
  examId: "",
  topic: "",
  difficulty: "",
  questionType: "",
  savedOnly: false,
  program: "",
  course: "",
};

const PAGE_SIZE = 100;

function getSubjectSortRank(title: string): number {
  const lower = title.toLowerCase();
  if (lower.includes("med-surg") || lower.includes("medical-surgical") || lower.includes("med surg") || lower.includes("medical surgical")) return 1;
  if (lower.includes("pediatric") || lower.includes("peds") || lower.includes("child")) return 2;
  if (lower.includes("mental health") || lower.includes("psych")) return 3;
  if (lower.includes("fundamental")) return 4;
  if (lower.includes("pharmacol") || lower.includes("dosage") || lower.includes("drug")) return 5;
  if (lower.includes("leadership") || lower.includes("management") || lower.includes("professional")) return 6;
  if (lower.includes("adult health")) return 7;
  if (lower.includes("health assessment") || lower.includes("physical assessment")) return 8;
  if (lower.includes("maternal") || lower.includes("newborn") || lower.includes("obstetric") || lower.includes("maternity") || lower.includes("women")) return 9;
  return 10;
}

const VALID_LIBRARY_TRACKS = new Set(["All", "RN", "PN_LPN", "RN_Exit", "PN_Exit", "HESI_A2", "ATI_TEAS"]);
const VALID_LIBRARY_CATEGORIES = new Map<string, string>([
  ["all", "All"],
  ["ati", "ATI"],
  ["ati exams", "ATI EXAMS"],
  ["hesi", "HESI"],
  ["hesi exams", "HESI EXAMS"],
  ["regularcourse", "RegularCourse"],
  ["core", "Core"],
  ["general exams", "GENERAL EXAMS"],
  ["general", "GENERAL EXAMS"],
  ["examplify", "EXAMPLIFY EXAMS"],
  ["examplify exams", "EXAMPLIFY EXAMS"],
  ["kaplan", "Kaplan"],
  ["kap-lan exams", "KAP-LAN EXAMS"],
  ["kaplan exams", "KAP-LAN EXAMS"],
  ["exitpredictor", "ExitPredictor"],
  ["ati exit", "ATI Exit"],
  ["ati exit exams", "ATI EXIT EXAMS"],
  ["hesi exit", "HESI Exit"],
  ["hesi exit exams", "HESI EXIT EXAMS"],
  ["certification", "Certification"],
]);

function normalizeQueryTrack(raw: string | null | undefined, fallback = "All"): string {
  const candidate = String(raw ?? "").trim();
  if (!candidate) return fallback;
  return VALID_LIBRARY_TRACKS.has(candidate) ? candidate : fallback;
}

function normalizeQueryCategory(raw: string | null | undefined, fallback = "All"): string {
  const candidate = String(raw ?? "").trim();
  if (!candidate) return fallback;
  return VALID_LIBRARY_CATEGORIES.get(candidate.toLowerCase()) ?? candidate;
}

export function StudyLibraryView({
  isPublic = false,
  initialTrack,
  initialCategory,
  trackHeader,
}: StudyLibraryViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const queryTrack = normalizeQueryTrack(searchParams?.get("track"), normalizeQueryTrack(initialTrack, "All"));
  const queryCategory = normalizeQueryCategory(searchParams?.get("category"), normalizeQueryCategory(initialCategory, "All"));

  const [pathway, setPathway] = React.useState<string>(queryTrack);
  const [category, setCategory] = React.useState<string>(queryCategory);
  const [selectedSubjectFilter, setSelectedSubjectFilter] = React.useState<string>("All");
  const [exitFilter, setExitFilter] = React.useState<"All" | "ATI" | "HESI">("All");

  const [searchInput, setSearchInput] = React.useState(searchParams?.get("q") || "");
  const [debouncedSearch, setDebouncedSearch] = React.useState(searchInput);
  const [selectedSubjectIds, setSelectedSubjectIds] = React.useState<string[]>(() =>
    (searchParams?.get("subjectIds") || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  );
  const [selectedProgramId, setSelectedProgramId] = React.useState<string>(
    () => searchParams?.get("programId")?.trim() || ""
  );
  const [advanced, setAdvanced] = React.useState<AdvancedFilterState>({
    school: searchParams?.get("school") || "",
    academicYear: searchParams?.get("year") || "",
    subject: searchParams?.get("subject") || "",
    season: searchParams?.get("season") || "",
    examId: searchParams?.get("examId") || "",
    topic: searchParams?.get("topic") || "",
    difficulty: searchParams?.get("difficulty") || "",
    questionType: searchParams?.get("questionType") || "",
    savedOnly: searchParams?.get("saved") === "true",
    program: searchParams?.get("program") || "",
    course: searchParams?.get("course") || "",
  });
  const [pageNumber, setPageNumber] = React.useState<number>(
    Math.max(1, Number(searchParams?.get("page") || "1") || 1)
  );

  const [subjects, setSubjects] = React.useState<SubjectCardDto[]>([]);
  const [studySets, setStudySets] = React.useState<StudySetCardDto[]>([]);
  const [totalCount, setTotalCount] = React.useState(0);
  const [totalPages, setTotalPages] = React.useState(1);
  const [filtersData, setFiltersData] = React.useState<StudyLibraryFiltersDto | null>(null);
  const [filtersLoading, setFiltersLoading] = React.useState(true);
  const [filtersError, setFiltersError] = React.useState<string | null>(null);
  const [summary, setSummary] = React.useState<StudyLibrarySummaryDto | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [retryCount, setRetryCount] = React.useState(0);
  const [filtersRetryCount, setFiltersRetryCount] = React.useState(0);
  const [unfilteredEligibleCount, setUnfilteredEligibleCount] = React.useState<number | null>(null);
  const [unfilteredCheckFailed, setUnfilteredCheckFailed] = React.useState(false);
  const [dismissedFilterSignature, setDismissedFilterSignature] = React.useState<string | null>(null);
  const unfilteredCheckKeyRef = React.useRef<string | null>(null);
  const hasLoadedOnceRef = React.useRef(false);
  const latestRequestIdRef = React.useRef(0);
  const selectedCardRef = React.useRef<SubjectCardDto | null>(null);
  const lastKnownUrlQsRef = React.useRef<string | null>(null);
  const { showSuccess, showError, showInfo } = useFeedback();

  const isAdmissionTrack = pathway === "HESI_A2" || pathway === "ATI_TEAS";
  const isExamView = Boolean(isAdmissionTrack || advanced.subject || advanced.examId || selectedSubjectIds.length > 0);
  const isInitialLoading = loading && !hasLoadedOnceRef.current;
  const isUpdating = loading && hasLoadedOnceRef.current;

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

  // Public browsing: learners can freely browse subjects and view examinations without premature sign-in gates.
  // Authentication is enforced when launching Exam Mode or Tutor Mode in StudySetCardActions.
  // Preserved auth return boundary reference: sign-in?returnTo=

  // Debounce search input
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch((prev) => {
        if (prev !== searchInput) {
          setPageNumber(1);
        }
        return searchInput;
      });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Sync external URL navigation (e.g., browser Back/Forward, route changes) cleanly
  React.useEffect(() => {
    const currentQs = searchParams?.toString() ?? "";
    if (lastKnownUrlQsRef.current === null) {
      lastKnownUrlQsRef.current = currentQs;
      setPathway(queryTrack);
      setCategory(queryCategory);
      return;
    }
    if (currentQs === lastKnownUrlQsRef.current) {
      return;
    }
    lastKnownUrlQsRef.current = currentQs;
    setPathway(queryTrack);
    setCategory(queryCategory);
    const qSearch = searchParams?.get("q") || "";
    setSearchInput(qSearch);
    setDebouncedSearch(qSearch);
    setSelectedSubjectIds(
      (searchParams?.get("subjectIds") || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    );
    setSelectedProgramId(searchParams?.get("programId")?.trim() || "");
    selectedCardRef.current = null;
    setAdvanced({
      school: searchParams?.get("school") || "",
      academicYear: searchParams?.get("year") || "",
      subject: searchParams?.get("subject") || "",
      season: searchParams?.get("season") || "",
      examId: searchParams?.get("examId") || "",
      topic: searchParams?.get("topic") || "",
      difficulty: searchParams?.get("difficulty") || "",
      questionType: searchParams?.get("questionType") || "",
      savedOnly: searchParams?.get("saved") === "true",
      program: searchParams?.get("program") || "",
      course: searchParams?.get("course") || "",
    });
    setPageNumber(Math.max(1, Number(searchParams?.get("page") || "1") || 1));
  }, [searchParams, queryTrack, queryCategory]);

  // Fetch live catalog summary once
  React.useEffect(() => {
    let active = true;
    void nurviaApi.getStudyLibrarySummary().then((summaryRes) => {
      if (!active) return;
      if (summaryRes.success && summaryRes.data) setSummary(summaryRes.data);
    });
    return () => {
      active = false;
    };
  }, []);

  // Fetch data-driven filters scoped to active pathway/category/subject/course/program
  React.useEffect(() => {
    let active = true;
    setFiltersLoading((prev) => prev || filtersRetryCount > 0);
    void nurviaApi
      .getStudyLibraryFilters({
        forceRefresh: filtersRetryCount > 0,
        pathway: pathway === "All" ? undefined : pathway,
        category: category === "All" ? undefined : category,
        subject: advanced.subject || undefined,
        subjectIds: selectedSubjectIds.length > 0 ? selectedSubjectIds.join(",") : undefined,
        programId: selectedProgramId || undefined,
        course: advanced.course || undefined,
        program: advanced.program || undefined,
      })
      .then((filtersRes) => {
        if (!active) return;
        if (filtersRes.success && filtersRes.data) {
          setFiltersData(filtersRes.data);
          setFiltersError(null);
          setAdvanced((prev) => {
            const reconciled = reconcileYearSeasonSelection({
              selectedYear: prev.academicYear,
              selectedSeason: prev.season,
              academicYears: filtersRes.data?.academicYears,
              seasons: filtersRes.data?.seasons,
              seasonsByYear: filtersRes.data?.seasonsByYear,
            });
            if (
              reconciled.academicYear === prev.academicYear &&
              reconciled.season === prev.season
            ) {
              return prev;
            }
            return {
              ...prev,
              academicYear: reconciled.academicYear,
              season: reconciled.season,
            };
          });
        } else {
          setFiltersError(filtersRes.message || "Unable to load exam-body filters from backend.");
        }
        setFiltersLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    pathway,
    category,
    advanced.subject,
    advanced.course,
    advanced.program,
    selectedSubjectIds,
    selectedProgramId,
    filtersRetryCount,
  ]);

  // Sync URL query params from committed filter/navigation state
  React.useEffect(() => {
    const params = new URLSearchParams();
    if (pathway !== "All") {
      params.set("track", pathway);
    } else if (initialTrack && initialTrack !== "All") {
      params.set("track", "All");
    }
    if (category !== "All") params.set("category", category);
    if (debouncedSearch.trim()) params.set("q", debouncedSearch.trim());
    if (advanced.school) params.set("school", advanced.school);
    if (advanced.academicYear) params.set("year", advanced.academicYear);
    if (advanced.subject) params.set("subject", advanced.subject);
    if (selectedProgramId) params.set("programId", selectedProgramId);
    if (selectedSubjectIds.length > 0) params.set("subjectIds", selectedSubjectIds.join(","));
    if (advanced.season) params.set("season", advanced.season);
    if (advanced.examId) params.set("examId", advanced.examId);
    if (advanced.topic) params.set("topic", advanced.topic);
    if (advanced.difficulty) params.set("difficulty", advanced.difficulty);
    if (advanced.questionType) params.set("questionType", advanced.questionType);
    if (advanced.savedOnly) params.set("saved", "true");
    if (advanced.program) params.set("program", advanced.program);
    if (advanced.course) params.set("course", advanced.course);
    if (pageNumber > 1) params.set("page", String(pageNumber));

    const qs = params.toString();
    if (lastKnownUrlQsRef.current === qs) {
      return;
    }
    lastKnownUrlQsRef.current = qs;
    const nextUrl = qs ? `${pathname}?${qs}` : pathname;
    router.replace(nextUrl, { scroll: false });
  }, [
    pathname,
    router,
    pathway,
    category,
    debouncedSearch,
    advanced,
    selectedProgramId,
    selectedSubjectIds,
    pageNumber,
    initialTrack,
  ]);

  // Fetch paginated subjects (subject-first catalogue) or examinations
  React.useEffect(() => {
    let active = true;
    const currentRequestId = ++latestRequestIdRef.current;
    setLoading(true);
    setError(null);

    const isPredictorFilterActive = selectedSubjectFilter === "Predictor";
    const effectiveSubjectPathway = isPredictorFilterActive
      ? pathway === "RN"
        ? "RN_Exit"
        : pathway === "PN_LPN"
          ? "PN_Exit"
          : pathway
      : pathway;

    const queryParams = {
      pathway: effectiveSubjectPathway === "All" ? undefined : effectiveSubjectPathway,
      category: category === "All" ? undefined : category,
      searchTerm: debouncedSearch.trim() || undefined,
      school: advanced.school || undefined,
      academicYear: advanced.academicYear ? Number(advanced.academicYear) : undefined,
      subject: advanced.subject || undefined,
      subjectIds: selectedSubjectIds.length > 0 ? selectedSubjectIds.join(",") : undefined,
      programId: selectedProgramId || undefined,
      season: advanced.season || undefined,
      examId: advanced.examId || undefined,
      topic: advanced.topic || undefined,
      difficulty: advanced.difficulty || undefined,
      questionType: advanced.questionType || undefined,
      savedOnly: advanced.savedOnly || undefined,
      program: advanced.program || undefined,
      course: advanced.course || undefined,
      pageNumber,
      pageSize: PAGE_SIZE,
    };

    if (isExamView) {
      void nurviaApi
        .getStudyLibrary(queryParams)
        .then((response) => {
          if (!active || currentRequestId !== latestRequestIdRef.current) return;
          if (!response.success || !response.data) {
            setStudySets([]);
            setTotalCount(0);
            setTotalPages(1);
            setError(response.message || "Unable to load examinations for this subject.");
          } else {
            const items = response.data.items || [];
            const sorted = [...items].sort((a, b) => {
              const aExit = isExitExam(a);
              const bExit = isExitExam(b);
              if (aExit && bExit) {
                return compareExitExams(a, b);
              }
              if (aExit && !bExit) return 1;
              if (!aExit && bExit) return -1;
              return compareExamsByNewest(a, b);
            });
            setStudySets(sorted);
            setTotalCount(response.data.totalCount);
            setTotalPages(Math.max(1, response.data.totalPages || Math.ceil(response.data.totalCount / PAGE_SIZE)));
            hasLoadedOnceRef.current = true;
          }
          setLoading(false);
        });
    } else {
      void nurviaApi
        .getStudyLibrarySubjects(queryParams)
        .then((response) => {
          if (!active || currentRequestId !== latestRequestIdRef.current) return;
          if (!response.success || !response.data) {
            setSubjects([]);
            setTotalCount(0);
            setTotalPages(1);
            setError(response.message || "Unable to load published subjects.");
          } else {
            const sorted = [...response.data.items].sort((a, b) => {
              const aExit = isExitExam(a);
              const bExit = isExitExam(b);
              if (aExit && bExit) return compareExitExams(a, b);
              if (aExit && !bExit) return 1;
              if (!aExit && bExit) return -1;
              const rankA = getSubjectSortRank(a.title);
              const rankB = getSubjectSortRank(b.title);
              if (rankA !== rankB) return rankA - rankB;
              return a.title.localeCompare(b.title);
            });
            setSubjects(sorted);
            setTotalCount(response.data.totalCount);
            setTotalPages(Math.max(1, response.data.totalPages || Math.ceil(response.data.totalCount / PAGE_SIZE)));
            hasLoadedOnceRef.current = true;
          }
          setLoading(false);
        });
    }

    return () => {
      active = false;
    };
  }, [pathway, category, debouncedSearch, advanced, selectedSubjectIds, selectedProgramId, selectedSubjectFilter, pageNumber, retryCount, isExamView]);

  const handleToggleSave = async (studySet: StudySetCardDto) => {
    const nextSaved = !studySet.isSaved;
    setStudySets((prev) =>
      prev.map((item) => (item.id === studySet.id ? { ...item, isSaved: nextSaved } : item))
    );

    const res = nextSaved
      ? await nurviaApi.saveStudySet(studySet.id)
      : await nurviaApi.removeSavedStudySet(studySet.id);

    if (!res.success) {
      setStudySets((prev) =>
        prev.map((item) => (item.id === studySet.id ? { ...item, isSaved: !nextSaved } : item))
      );
      showError(res.message || "Could not update your personal library.");
      return;
    }

    showSuccess(nextSaved ? "Saved to My Library." : "Removed from My Library.");
  };

  const handleClearAllFilters = () => {
    selectedCardRef.current = null;
    setSelectedSubjectFilter("All");
    setExitFilter("All");
    setPathway((prev) => resolvePathwayAfterFilterReset(prev));
    setCategory("All");
    setSearchInput("");
    setDebouncedSearch("");
    setSelectedSubjectIds([]);
    setSelectedProgramId("");
    setAdvanced({
      ...DEFAULT_ADVANCED,
      program: "",
      course: "",
    });
    setDismissedFilterSignature(null);
    unfilteredCheckKeyRef.current = null;
    setUnfilteredEligibleCount(null);
    setUnfilteredCheckFailed(false);
    setPageNumber(1);
  };

  const handleBackToSubjectCatalogue = () => {
    // Subject Catalogue / Back to Subject Catalogue breadcrumb return flow
    selectedCardRef.current = null;
    setStudySets([]);
    setSelectedSubjectIds([]);
    setSelectedProgramId("");
    setSelectedSubjectFilter("All");
    setExitFilter("All");
    setAdvanced((prev) => ({ ...prev, subject: "", examId: "", course: "" }));
    setCategory("All");
    setPageNumber(1);
  };

  const handleSelectPathway = (next: string) => {
    setPathway(next);
    setSelectedSubjectFilter("All");
    setExitFilter("All");
    const isNextLpn = next === "PN_LPN" || next === "PN_Exit" || next === "LPN";
    const validCats = isNextLpn ? (LPN_EXAM_BODY_CATEGORIES as readonly string[]) : (RN_EXAM_BODY_CATEGORIES as readonly string[]);
    const canonicalToDisplayCategory: Record<string, string> = {
      ATI: "ATI EXAMS",
      HESI: "HESI EXAMS",
      RegularCourse: "GENERAL EXAMS",
      Core: "GENERAL EXAMS",
      Kaplan: "KAP-LAN EXAMS",
      "ATI Exit": "ATI EXIT EXAMS",
      "HESI Exit": "HESI EXIT EXAMS",
      ExitPredictor: "ATI EXIT EXAMS",
    };
    const mappedCat = canonicalToDisplayCategory[category] ?? category;
    if (category !== "All" && !validCats.includes(category) && !validCats.includes(mappedCat)) {
      setCategory("All");
    }
    const courseStillValid = isCourseValidForPathway(
      advanced.course,
      next,
      filtersData?.courses
    );
    if (!courseStillValid) {
      setAdvanced((prev) => ({ ...prev, course: "" }));
    }
    if (isExamView) {
      const activeCard =
        selectedCardRef.current ??
        subjects.find((s) => s.title === advanced.subject) ??
        null;
      if (next === "All") {
        selectedCardRef.current = null;
        setSelectedSubjectIds([]);
        setSelectedProgramId("");
        setAdvanced((prev) => ({ ...prev, subject: "", examId: "" }));
      } else if (activeCard) {
        const candidateSources = [
          ...(activeCard.sourceSubjects?.rn ?? []),
          ...(activeCard.sourceSubjects?.lpn ?? []),
        ].filter((src) => isPathwayMatch(src.pathway, next));
        if (candidateSources.length > 0) {
          const nextProgId = candidateSources[0].programId;
          const nextIds = candidateSources
            .map((s) => s.subjectGuidId ?? s.subjectId)
            .filter(Boolean);
          setSelectedProgramId(String(nextProgId));
          setSelectedSubjectIds(nextIds);
          setAdvanced((prev) => ({ ...prev, examId: "" }));
        } else {
          selectedCardRef.current = null;
          setSelectedSubjectIds([]);
          setSelectedProgramId("");
          setAdvanced((prev) => ({ ...prev, subject: "", examId: "" }));
        }
      } else {
        const nextProgId = programIdForPathway(next);
        setSelectedSubjectIds([]);
        setSelectedProgramId(nextProgId ? String(nextProgId) : "");
        setAdvanced((prev) => ({ ...prev, examId: "" }));
      }
    } else if (advanced.examId) {
      const selectedExam = filtersData?.exams.find((e) => e.id === advanced.examId);
      if (!selectedExam || (next !== "All" && !isPathwayMatch(String(selectedExam.pathway ?? ""), next))) {
        setAdvanced((prev) => ({ ...prev, examId: "" }));
      }
    }
    setPageNumber(1);
  };

  const isExitSubject = (s: SubjectCardDto) => isExitExam(s);

  const regularSubjects = React.useMemo(() => {
    return subjects.filter((s) => !isExitSubject(s));
  }, [subjects]);

  const exitSubjects = React.useMemo(() => {
    return subjects.filter((s) => isExitSubject(s)).sort(compareExitExams);
  }, [subjects]);

  // Dynamic, deduplicated Subject Filters for the active pathway:
  // Excludes standalone EXIT-EXAMS entries and inappropriate filter entries while
  // consolidating Predictor entries into one adaptive "Predictor" filter.
  const availableSubjectFilters = React.useMemo(() => {
    const isRn = pathway === "RN" || pathway === "RN_Exit";
    const isLpn = pathway === "PN_LPN" || pathway === "PN_Exit";

    let list: string[] = [];
    if (isRn && filtersData?.rnSubjects && filtersData.rnSubjects.length > 0) {
      list = filtersData.rnSubjects;
    } else if (isLpn && filtersData?.lpnSubjects && filtersData.lpnSubjects.length > 0) {
      list = filtersData.lpnSubjects;
    } else if (filtersData?.subjects && filtersData.subjects.length > 0) {
      list = filtersData.subjects;
    } else {
      list = subjects.map((s) => s.title);
    }

    const normalized = normalizeSubjectFilterEntries(list);
    return [{ id: "All", label: "All Subjects" }, ...normalized];
  }, [pathway, filtersData, subjects]);

  const isPredictorFilterSelected = selectedSubjectFilter === "Predictor";

  // Ordinary study subjects only (Exit Exams remain in the dedicated ALL EXIT EXAMS section)
  const visibleRegularSubjects = React.useMemo(() => {
    if (isPredictorFilterSelected) {
      return [];
    }
    if (selectedSubjectFilter === "All Subjects" || selectedSubjectFilter === "All") {
      return regularSubjects;
    }
    return regularSubjects.filter((s) => matchesSubjectFilter(s.title, selectedSubjectFilter));
  }, [regularSubjects, selectedSubjectFilter, isPredictorFilterSelected]);

  // Dedicated Exit Exams collection filtered by provider (All / ATI / HESI) and optional Predictor filter
  const visibleExitSubjects = React.useMemo(() => {
    const isAllSubjectsSelected =
      selectedSubjectFilter === "All Subjects" || selectedSubjectFilter === "All";
    if (!isAllSubjectsSelected && !isPredictorFilterSelected) {
      return [];
    }
    return exitSubjects.filter((s) => {
      if (isPredictorFilterSelected && !matchesSubjectFilter(s.title, "Predictor")) {
        return false;
      }
      if (exitFilter === "ATI") return isAtiBody(s) && !isHesiBody(s);
      if (exitFilter === "HESI") return isHesiBody(s) && !isAtiBody(s);
      return true;
    });
  }, [exitSubjects, exitFilter, selectedSubjectFilter, isPredictorFilterSelected]);

  // Year organization for ALL EXIT EXAMS (newest year first, empty years omitted, ATI before HESI within each year)
  const exitYearGroups = React.useMemo(() => {
    const byYear = new Map<number, SubjectCardDto[]>();
    const undated: SubjectCardDto[] = [];
    for (const s of visibleExitSubjects) {
      const y = extractExamYear(s);
      if (y > 0) {
        const list = byYear.get(y) ?? [];
        list.push(s);
        byYear.set(y, list);
      } else {
        undated.push(s);
      }
    }
    const sortedYears = Array.from(byYear.keys()).sort((a, b) => b - a);
    const groups: Array<{ yearKey: string; yearLabel: string; items: SubjectCardDto[] }> =
      sortedYears.map((y) => ({
        yearKey: String(y),
        yearLabel: String(y),
        items: (byYear.get(y) ?? []).sort(compareExitExams),
      }));
    if (undated.length > 0) {
      groups.push({
        yearKey: "other",
        yearLabel: "Other Years",
        items: undated.sort(compareExitExams),
      });
    }
    return groups;
  }, [visibleExitSubjects]);

  const effectiveExitCardPathway = isPredictorFilterSelected
    ? pathway === "RN"
      ? "RN_Exit"
      : pathway === "PN_LPN"
        ? "PN_Exit"
        : pathway
    : pathway;

  const hasRecoverableFilters =
    category !== "All" ||
    debouncedSearch.trim().length > 0 ||
    selectedSubjectFilter !== "All" ||
    exitFilter !== "All" ||
    selectedSubjectIds.length > 0 ||
    Boolean(selectedProgramId) ||
    Object.values(advanced).some(Boolean);

  const hasActiveFilters = pathway !== "All" || hasRecoverableFilters;

  const currentFilteredCount = isExamView
    ? studySets.length
    : visibleRegularSubjects.length + visibleExitSubjects.length;

  const isBlockedByAuthOrVerification = Boolean(
    isExamView &&
      status === "authenticated" &&
      (verificationStatus === "loading" ||
        verificationStatus === "error" ||
        (requiresEmailVerification && user?.emailVerified === false))
  );

  const currentFilterSignature = React.useMemo(
    () =>
      JSON.stringify({
        isExamView,
        pathway,
        category,
        debouncedSearch: debouncedSearch.trim(),
        selectedSubjectFilter,
        exitFilter,
        selectedSubjectIds,
        selectedProgramId,
        advanced,
      }),
    [
      isExamView,
      pathway,
      category,
      debouncedSearch,
      selectedSubjectFilter,
      exitFilter,
      selectedSubjectIds,
      selectedProgramId,
      advanced,
    ]
  );

  // Confirm via unfiltered query whether eligible subjects/examinations exist when filters yield 0 results
  React.useEffect(() => {
    if (loading || error || isBlockedByAuthOrVerification) return;
    if (currentFilteredCount > 0 || !hasRecoverableFilters) {
      unfilteredCheckKeyRef.current = null;
      setUnfilteredEligibleCount(null);
      setUnfilteredCheckFailed(false);
      return;
    }

    if (unfilteredCheckKeyRef.current === currentFilterSignature) {
      return;
    }
    unfilteredCheckKeyRef.current = currentFilterSignature;

    let active = true;
    const preservedPathway = resolvePathwayAfterFilterReset(pathway);
    const checkPromise = isExamView
      ? nurviaApi.getStudyLibrary({
          pathway: preservedPathway === "All" ? undefined : preservedPathway,
          pageSize: 1,
        })
      : nurviaApi.getStudyLibrarySubjects({
          pathway: preservedPathway === "All" ? undefined : preservedPathway,
          pageSize: 1,
        });

    void checkPromise
      .then((res) => {
        if (!active) return;
        if (!res.success || !res.data) {
          setUnfilteredCheckFailed(true);
          setUnfilteredEligibleCount(null);
          return;
        }
        setUnfilteredCheckFailed(false);
        const count =
          typeof res.data.totalCount === "number"
            ? res.data.totalCount
            : Array.isArray(res.data.items)
              ? res.data.items.length
              : 0;
        setUnfilteredEligibleCount(count);
      })
      .catch(() => {
        if (!active) return;
        setUnfilteredCheckFailed(true);
        setUnfilteredEligibleCount(null);
      });

    return () => {
      active = false;
    };
  }, [
    loading,
    error,
    isBlockedByAuthOrVerification,
    currentFilteredCount,
    hasRecoverableFilters,
    currentFilterSignature,
    pathway,
    isExamView,
  ]);

  const showFilterRecoveryPopup = shouldShowFilterRecoveryPopup({
    isLoading: loading,
    hasError: Boolean(error),
    isBlockedByAuthOrVerification,
    hasActiveFilters: hasRecoverableFilters,
    filteredCount: currentFilteredCount,
    unfilteredEligibleCount,
    unfilteredCheckFailed,
    currentFilterSignature,
    dismissedFilterSignature,
  });

  const pathwayOptions = React.useMemo(() => {
    const approved = ["RN", "PN_LPN", "RN_Exit", "PN_Exit"];
    const approvedSet = new Set(approved);
    const backendPathways = (filtersData?.pathways ?? []).filter((p) => approvedSet.has(p));
    const resolved = backendPathways.length > 0 ? backendPathways : approved;
    return ["All", ...Array.from(new Set(resolved))];
  }, [filtersData?.pathways]);

  const subjectGridClassName =
    pathway !== "All"
      ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2 sm:gap-2.5"
      : "grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5 sm:gap-3.5";

  return (
    <div className="space-y-4">
      {/* 1. Header with Compact Search on Desktop Right / Mobile Stacked */}
      <StudyLibraryHeader
        isPublic={isPublic}
        summary={summary}
        selectedPathway={pathway}
        selectedSubject={advanced.subject}
        trackHeader={trackHeader}
        onBackToCatalogue={handleBackToSubjectCatalogue}
        searchSlot={
          <StudyLibrarySearch
            value={searchInput}
            onChange={setSearchInput}
            isSearching={loading && searchInput !== debouncedSearch}
            placeholder={isExamView ? "Search examinations..." : "Search subjects, exams, or keywords..."}
          />
        }
        resultsCountSlot={
          !isExamView && !isInitialLoading && !error ? (
            <StudyLibraryResultsHeader
              shownCount={visibleRegularSubjects.length + visibleExitSubjects.length}
              totalCount={subjects.length}
              pageNumber={pageNumber}
              totalPages={totalPages}
              itemLabel="subject"
              isUpdating={isUpdating}
            />
          ) : undefined
        }
      />


      {/* Background verification loading or error state (never false verified or false unverified) */}
      {isExamView && status === "authenticated" && verificationStatus === "loading" && (
        <VerificationStatusRecoveryCard mode="loading" />
      )}
      {isExamView && status === "authenticated" && verificationStatus === "error" && (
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
      )}

      {/* Authenticated and authoritatively confirmed unverified state */}
      {isExamView && status === "authenticated" && requiresEmailVerification && user?.emailVerified === false && (
        <div className="py-10 sm:py-16 text-center space-y-4 rounded-2xl border border-clinical-teal/30 bg-surface p-5 sm:p-8 shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-clinical-mist text-clinical-teal">
            <Mail className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <h2 className="font-brand text-xl font-bold text-foreground">
              Email Verification Required
            </h2>
            <p className="text-sm text-foreground-secondary max-w-md mx-auto">
              Progress is built one step at a time. A small confirmation today brings you closer to the future you&apos;re working towards. Please complete email verification to access examinations in {advanced.subject || "this subject"}.
            </p>
          </div>
          <LearnerVerificationModal isOpen={true} returnTo={searchParams?.toString() ? `${pathname}?${searchParams.toString()}` : pathname} />
        </div>
      )}

      {/* ============================================================== */}
      {/* 2. SUBJECT LIBRARY VIEW (/learner/library)                      */}
      {/* ============================================================== */}
      {!isExamView && (
        <div className="space-y-3.5">
          {/* A. Pathway Filters — Single-row horizontal strip (never wraps on mobile) */}
          <div
            className="flex w-full min-w-0 flex-nowrap items-center gap-1.5 overflow-x-auto overflow-y-hidden whitespace-nowrap no-scrollbar [scrollbar-width:none] [&::-webkit-scrollbar]:hidden py-0.5"
            role="tablist"
            aria-label="Available pathway filters"
          >
            {pathwayOptions.map((pathOption) => {
              const isActive = pathway === pathOption;
              const label = PATHWAY_LABELS[pathOption] ?? pathOption.replace("_", " ");
              return (
                <button
                  key={pathOption}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleSelectPathway(pathOption)}
                  className={cn(
                    "whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 min-h-[36px] text-xs font-semibold transition-all border shadow-2xs",
                    isActive
                      ? "bg-brand-teal text-white border-brand-teal shadow-xs font-bold"
                      : "bg-surface text-foreground-secondary border-border hover:bg-surface-muted hover:text-foreground"
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* B. Subject Filters — Directly below Pathway Filters (Single-line Horizontal Scrolling Filter Strip) */}
          <div
            className="w-full min-w-0 flex flex-nowrap items-center gap-2 overflow-x-auto overflow-y-hidden whitespace-nowrap scroll-smooth subject-filter-scrollbar pb-2.5 pt-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand-teal/40"
            role="tablist"
            tabIndex={0}
            aria-label="Available subject filters"
          >
            {availableSubjectFilters.map((filterOpt) => {
              const subName = filterOpt.label;
              const isActive =
                (filterOpt.id === "All" && selectedSubjectFilter === "All") ||
                selectedSubjectFilter === filterOpt.id;
              return (
                <button
                  key={filterOpt.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setSelectedSubjectFilter(filterOpt.id);
                    setPageNumber(1);
                  }}
                  className={cn(
                    "rounded-md px-2.5 py-1.5 sm:py-1 text-xs font-medium transition-all border shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal",
                    isActive
                      ? "bg-brand-teal/15 text-brand-tealDark dark:text-teal-200 border-brand-teal/40 font-semibold shadow-2xs"
                      : "bg-surface text-foreground-secondary border-border hover:bg-surface-muted hover:text-foreground"
                  )}
                >
                  {simplifySubjectName(subName)}
                </button>
              );
            })}
          </div>

          {/* Loading, Error, Empty & Ordinary Subjects Grid */}
          {isInitialLoading && <StudyLibraryLoadingState />}

          {error && (
            <div
              role="alert"
              className="space-y-3 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"
            >
              <p>{error}</p>
              <Button type="button" variant="outline" size="sm" onClick={() => setRetryCount((c) => c + 1)}>
                Retry
              </Button>
            </div>
          )}

          {!loading && !error && visibleRegularSubjects.length === 0 && visibleExitSubjects.length === 0 && (
            <StudyLibraryEmptyState
              hasActiveFilters={hasActiveFilters}
              onClearFilters={handleClearAllFilters}
              itemLabel="subjects"
            />
          )}

          {!isInitialLoading && !error && visibleRegularSubjects.length > 0 && (
            <div
              data-testid="regular-subjects-grid"
              className={cn(
                subjectGridClassName,
                "transition-opacity duration-200",
                isUpdating && "opacity-60 pointer-events-none"
              )}
            >
              {visibleRegularSubjects.map((subject) => (
                <SubjectCard
                  key={subject.presentationId ?? subject.id}
                  subject={subject}
                  isPublic={isPublic}
                  activePathway={pathway}
                  onSelectSubjectSource={(selection) => {
                    selectedCardRef.current = selection.card;
                    setStudySets([]);
                    setPathway(selection.pathway);
                    setSelectedProgramId(String(selection.programId));
                    setSelectedSubjectIds(selection.subjectIds);
                    setAdvanced((prev) => ({
                      ...prev,
                      subject: selection.subjectName,
                      examId: selection.examId ?? "",
                    }));
                    setPageNumber(1);
                  }}
                  onSelectSubject={(subjectName, selectedPathway) => {
                    setStudySets([]);
                    if (selectedPathway) {
                      setPathway(selectedPathway);
                      const pid = programIdForPathway(selectedPathway);
                      setSelectedProgramId(pid ? String(pid) : "");
                    }
                    setSelectedSubjectIds([]);
                    setAdvanced((prev) => ({ ...prev, subject: subjectName, examId: "" }));
                    setPageNumber(1);
                  }}
                />
              ))}
            </div>
          )}

          {/* D. Dedicated ALL EXIT EXAMS Section — Separate from ordinary subjects, organized by year */}
          {!isInitialLoading && !error && exitSubjects.length > 0 && (selectedSubjectFilter === "All" || selectedSubjectFilter === "All Subjects" || isPredictorFilterSelected) && (
            <section
              data-testid="all-exit-exams-section"
              aria-labelledby="all-exit-exams-heading"
              className={cn(
                "space-y-4 transition-opacity duration-200",
                visibleRegularSubjects.length > 0 && "pt-6 border-t border-border",
                isUpdating && "opacity-60 pointer-events-none"
              )}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div>
                  <h2
                    id="all-exit-exams-heading"
                    className="font-brand text-lg sm:text-xl font-bold text-foreground"
                  >
                    {isPredictorFilterSelected ? "Predictor Examinations" : "All Exit Exams"}
                  </h2>
                  <p className="text-xs text-foreground-secondary">
                    Comprehensive exit predictor and readiness examinations organized by year for RN and LPN nursing candidates.
                  </p>
                </div>
                <div
                  className="flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full shrink-0"
                  role="group"
                  aria-label="Exit examination provider filters"
                >
                  <button
                    type="button"
                    aria-pressed={exitFilter === "All"}
                    onClick={() => {
                      setExitFilter("All");
                      setPageNumber(1);
                    }}
                    className={cn(
                      "rounded-lg px-2.5 py-1.5 sm:py-1 text-xs font-semibold transition-colors border shrink-0 whitespace-nowrap shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal",
                      exitFilter === "All"
                        ? "bg-brand-teal text-white border-brand-teal shadow-xs font-bold"
                        : "bg-surface text-foreground-secondary border-border hover:bg-surface-muted hover:text-foreground"
                    )}
                  >
                    All
                  </button>
                  <button
                    type="button"
                    aria-pressed={exitFilter === "ATI"}
                    onClick={() => {
                      setExitFilter((prev) => (prev === "ATI" ? "All" : "ATI"));
                      setPageNumber(1);
                    }}
                    className={cn(
                      "rounded-lg px-2.5 py-1.5 sm:py-1 text-xs font-semibold transition-colors border shrink-0 whitespace-nowrap shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal",
                      exitFilter === "ATI"
                        ? "bg-brand-teal text-white border-brand-teal shadow-xs font-bold"
                        : "bg-surface text-foreground-secondary border-border hover:bg-surface-muted hover:text-foreground"
                    )}
                  >
                    ATI
                  </button>
                  <button
                    type="button"
                    aria-pressed={exitFilter === "HESI"}
                    onClick={() => {
                      setExitFilter((prev) => (prev === "HESI" ? "All" : "HESI"));
                      setPageNumber(1);
                    }}
                    className={cn(
                      "rounded-lg px-2.5 py-1.5 sm:py-1 text-xs font-semibold transition-colors border shrink-0 whitespace-nowrap shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal",
                      exitFilter === "HESI"
                        ? "bg-brand-teal text-white border-brand-teal shadow-xs font-bold"
                        : "bg-surface text-foreground-secondary border-border hover:bg-surface-muted hover:text-foreground"
                    )}
                  >
                    HESI
                  </button>
                  {exitSubjects.some((s) => /\b(examplify|rhemplify)\b/i.test(`${s.name ?? ""} ${s.courseName ?? ""}`)) && (
                    <button
                      type="button"
                      aria-pressed={exitFilter === ("Examplify" as typeof exitFilter)}
                      onClick={() => {
                        setExitFilter((prev) => (prev === ("Examplify" as typeof exitFilter) ? "All" : ("Examplify" as typeof exitFilter)));
                        setPageNumber(1);
                      }}
                      className={cn(
                        "rounded-lg px-2.5 py-1.5 sm:py-1 text-xs font-semibold transition-colors border shrink-0 whitespace-nowrap shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal",
                        exitFilter === ("Examplify" as typeof exitFilter)
                          ? "bg-brand-teal text-white border-brand-teal shadow-xs font-bold"
                          : "bg-surface text-foreground-secondary border-border hover:bg-surface-muted hover:text-foreground"
                      )}
                    >
                      Examplify
                    </button>
                  )}
                </div>
              </div>

              <p className="text-xs text-foreground-muted">
                Showing <span className="font-semibold text-foreground">{visibleExitSubjects.length}</span> of{" "}
                <span className="font-semibold text-foreground">{exitSubjects.length}</span> exit examinations
              </p>

              {visibleExitSubjects.length === 0 ? (
                <div className="rounded-xl border border-border bg-surface p-6 text-center text-xs text-foreground-secondary">
                  No exit examinations match the current filter.
                </div>
              ) : (
                <div className="space-y-5">
                  {exitYearGroups.map((group) => (
                    <div
                      key={group.yearKey}
                      data-testid={`exit-year-group-${group.yearKey}`}
                      className="space-y-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center rounded-md border border-brand-teal/30 bg-brand-teal/10 px-2.5 py-0.5 font-brand text-xs font-bold tracking-wide text-brand-tealDark dark:border-teal-400/35 dark:bg-teal-950/50 dark:text-teal-200">
                          {group.yearLabel}
                        </span>
                        <div className="h-px flex-1 bg-border/70" aria-hidden="true" />
                      </div>
                      <div className={subjectGridClassName}>
                        {group.items.map((subject) => (
                          <SubjectCard
                            key={subject.presentationId ?? subject.id}
                            subject={subject}
                            isPublic={isPublic}
                            activePathway={effectiveExitCardPathway}
                            onSelectSubjectSource={(selection) => {
                              selectedCardRef.current = selection.card;
                              setPathway(selection.pathway);
                              setSelectedProgramId(String(selection.programId));
                              setSelectedSubjectIds(selection.subjectIds);
                              setAdvanced((prev) => ({
                                ...prev,
                                subject: selection.subjectName,
                                examId: selection.examId ?? "",
                              }));
                              setPageNumber(1);
                            }}
                            onSelectSubject={(subjectName, selectedPathway) => {
                              if (selectedPathway) {
                                setPathway(selectedPathway);
                                const pid = programIdForPathway(selectedPathway);
                                setSelectedProgramId(pid ? String(pid) : "");
                              }
                              setSelectedSubjectIds([]);
                              setAdvanced((prev) => ({ ...prev, subject: subjectName, examId: "" }));
                              setPageNumber(1);
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* 3. EXAMINATION LIBRARY VIEW (/learner/library?track=...&subject=...) */}
      {/* ============================================================== */}
      {isExamView && (!user || user?.emailVerified !== false) && !(status === "authenticated" && (verificationStatus === "loading" || verificationStatus === "error")) && (
        <div className="space-y-3.5">
          {/* A. Examination Result Count + Year & Season Filters — Directly below Header Area */}
          {!isInitialLoading && !error && (
            <StudyLibraryResultsHeader
              shownCount={studySets.length}
              totalCount={totalCount}
              pageNumber={pageNumber}
              totalPages={totalPages}
              itemLabel="examination"
              isUpdating={isUpdating}
              filtersSlot={
                <ExaminationYearSeasonFilters
                  academicYear={advanced.academicYear}
                  season={advanced.season}
                  academicYears={filtersData?.academicYears ?? []}
                  seasons={resolveAvailableSeasons({
                    seasons: filtersData?.seasons,
                    seasonsByYear: filtersData?.seasonsByYear,
                    selectedYear: advanced.academicYear,
                  })}
                  loading={filtersLoading}
                  error={filtersError}
                  onRetry={() => setFiltersRetryCount((c) => c + 1)}
                  onChangeYear={(nextYear) => {
                    setAdvanced((prev) => {
                      const reconciled = reconcileYearSeasonSelection({
                        selectedYear: nextYear,
                        selectedSeason: prev.season,
                        academicYears: filtersData?.academicYears,
                        seasons: filtersData?.seasons,
                        seasonsByYear: filtersData?.seasonsByYear,
                      });
                      return {
                        ...prev,
                        academicYear: reconciled.academicYear,
                        season: reconciled.season,
                      };
                    });
                    setPageNumber(1);
                  }}
                  onChangeSeason={(nextSeason) => {
                    setAdvanced((prev) => ({ ...prev, season: nextSeason }));
                    setPageNumber(1);
                  }}
                />
              }
            />
          )}

          {/* B. Exam Bodies Filters — Directly below Result Count (Inline Chips, Not a Dropdown) */}
          <StudyLibraryCategoryTabs
            isExamView={true}
            selectedPathway={pathway}
            selectedCategory={category}
            selectedSubject={advanced.subject}
            selectedCourse={advanced.course}
            availablePathways={filtersData?.pathways ?? []}
            availableCategories={filtersData?.categories ?? []}
            availableSubjects={filtersData?.subjects ?? []}
            rnSubjects={filtersData?.rnSubjects ?? []}
            lpnSubjects={filtersData?.lpnSubjects ?? []}
            courses={filtersData?.courses}
            filtersLoading={filtersLoading}
            filtersError={filtersError}
            onSelectPathway={handleSelectPathway}
            onSelectCategory={(nextCat) => {
              setCategory(nextCat);
              setPageNumber(1);
            }}
            onSelectCourse={(nextCourse) => {
              setAdvanced((prev) => ({ ...prev, course: nextCourse }));
              setPageNumber(1);
            }}
            onSelectSubject={(nextSub) => {
              if (!nextSub || nextSub === "All") {
                handleBackToSubjectCatalogue();
                return;
              }
              setStudySets([]);
              setAdvanced((prev) => ({ ...prev, subject: nextSub, examId: "" }));
              setPageNumber(1);
            }}
          />

          {isInitialLoading && <StudyLibraryLoadingState />}

          {error && (
            <div
              role="alert"
              className="space-y-3 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"
            >
              <p>{error}</p>
              <Button type="button" variant="outline" size="sm" onClick={() => setRetryCount((c) => c + 1)}>
                Retry
              </Button>
            </div>
          )}

          {!loading && !error && studySets.length === 0 && (
            <StudyLibraryEmptyState
              hasActiveFilters={hasActiveFilters}
              onClearFilters={handleClearAllFilters}
              itemLabel="examinations"
            />
          )}

          {!isInitialLoading && !error && studySets.length > 0 && (
            <>
              <div className={cn("grid gap-3 sm:gap-3.5 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 transition-opacity duration-200", isUpdating && "opacity-60 pointer-events-none")}>
                {studySets.map((studySet) => (
                  <StudySetCard
                    key={studySet.id}
                    studySet={studySet}
                    isPublic={isPublic}
                    onToggleSave={handleToggleSave}
                    onNotify={(msg) => showInfo(msg)}
                  />
                ))}
              </div>

              <StudyLibraryPagination
                pageNumber={pageNumber}
                totalPages={totalPages}
                onPageChange={setPageNumber}
              />
            </>
          )}
        </div>
      )}
      <FilterRecoveryDialog
        open={showFilterRecoveryPopup}
        onReset={handleClearAllFilters}
        onDismiss={() => setDismissedFilterSignature(currentFilterSignature)}
      />
    </div>
  );
}

function ExaminationYearSeasonFilters({
  academicYear,
  season,
  academicYears,
  seasons,
  loading,
  error,
  onRetry,
  onChangeYear,
  onChangeSeason,
}: {
  academicYear: string;
  season: string;
  academicYears: number[];
  seasons: string[];
  loading: boolean;
  error?: string | null;
  onRetry?: () => void;
  onChangeYear: (value: string) => void;
  onChangeSeason: (value: string) => void;
}) {
  const yearOptions = React.useMemo(
    () => resolveAvailableYears(academicYears).map(String),
    [academicYears]
  );

  const seasonOptions = React.useMemo(
    () => resolveAvailableSeasons({ seasons }),
    [seasons]
  );

  if (!loading && error && yearOptions.length === 0 && seasonOptions.length === 0) {
    return (
      <div
        role="status"
        data-testid="examination-year-season-filters-error"
        className="flex flex-wrap items-center gap-2 text-xs text-rose-700 dark:text-rose-300"
      >
        <span>Year and season filters are temporarily unavailable.</span>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="underline font-medium hover:text-rose-900 dark:hover:text-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal rounded"
          >
            Retry
          </button>
        )}
      </div>
    );
  }

  if (!loading && yearOptions.length === 0 && seasonOptions.length === 0) {
    return (
      <p
        role="status"
        data-testid="examination-year-season-filters-empty"
        className="text-xs text-foreground-muted"
      >
        No exam years or seasons available.
      </p>
    );
  }

  return (
    <div
      data-testid="examination-year-season-filters"
      className="flex flex-wrap items-center gap-x-2 gap-y-1.5 min-w-0 max-w-full"
      role="group"
      aria-label="Year and Season filters"
    >
      <div className="flex items-center gap-1.5 min-w-0">
        <label
          htmlFor="exam-filter-year"
          className="text-xs font-medium text-foreground-secondary shrink-0"
        >
          Year
        </label>
        <select
          id="exam-filter-year"
          value={academicYear}
          disabled={loading || yearOptions.length === 0}
          onChange={(e) => onChangeYear(e.target.value)}
          className="h-9 sm:h-7.5 min-w-[104px] max-w-full rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-foreground disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
        >
          <option value="">
            {loading ? "Loading…" : yearOptions.length === 0 ? "Unavailable" : "All Years"}
          </option>
          {yearOptions.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
        {academicYear && (
          <button
            type="button"
            onClick={() => onChangeYear("")}
            aria-label="Clear Year filter"
            title="Clear Year filter"
            className="inline-flex h-8 w-8 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-muted text-foreground-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <span className="hidden sm:inline text-border select-none" aria-hidden="true">
        |
      </span>

      <div className="flex items-center gap-1.5 min-w-0">
        <label
          htmlFor="exam-filter-season"
          className="text-xs font-medium text-foreground-secondary shrink-0"
        >
          Season
        </label>
        <select
          id="exam-filter-season"
          value={season}
          disabled={loading || seasonOptions.length === 0}
          onChange={(e) => onChangeSeason(e.target.value)}
          className="h-9 sm:h-7.5 min-w-[114px] max-w-full rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-foreground disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
        >
          <option value="">
            {loading ? "Loading…" : seasonOptions.length === 0 ? "Unavailable" : "All Seasons"}
          </option>
          {seasonOptions.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        {season && (
          <button
            type="button"
            onClick={() => onChangeSeason("")}
            aria-label="Clear Season filter"
            title="Clear Season filter"
            className="inline-flex h-8 w-8 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-muted text-foreground-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
