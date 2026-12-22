import type { SeekItem, SeekScope } from "@/lib/services/seek/seekService";

export const SEEK_DEBOUNCE_MS = 250;
export const SEEK_SUGGEST_DEBOUNCE_MS = 120;
export const SEEK_PER_PAGE = 20;
export const SEEK_MIN_RECORD_LENGTH = 3;
export const SEEK_LATEST_SENTINEL = "__latest__";

export const SEEK_LATEST_WORDS = new Set([
  "new", "newest", "latest", "recent", "recents", "current", "newly", "fresh",
  "new exam", "new exams", "new question", "new questions",
  "latest exam", "latest exams", "latest question", "latest questions",
  "recent exam", "recent exams", "recent question", "recent questions",
  "newest exam", "newest exams", "newest question", "newest questions",
  "whats new", "what's new", "most recent", "just added", "recently added",
]);

export const SEEK_EXAM_MODES = ["Assessment", "Tutor", "Exam"] as const;

export function resolveSeekExamMode(mode?: string | null): "Review" | "Tutor" | "Exam" {
  const normalized = String(mode ?? "").trim().toLowerCase();
  if (normalized === "tutor") return "Tutor";
  if (normalized === "assessment" || normalized === "review" || normalized === "practice") {
    return "Review";
  }
  return "Exam";
}
export const SEEK_SCOPE_LABELS: Record<SeekScope, string> = {
  program: "Programs",
  course: "Courses",
  subject: "Subjects",
  unit: "Units",
  topic: "Topics",
  lesson: "Lessons",
  concept: "Concepts",
  fact: "Facts",
  exam: "Exams",
  assessment: "Assessments",
  section: "Sections",
  question: "Questions",
  diy_exam: "DIY Exams",
  content: "Content",
  category: "Categories",
  subcategory: "Subcategories",
  domain: "Domains",
  institution: "Institutions",
  school: "Schools",
  department: "Departments",
  division: "Divisions",
  cohort: "Cohorts",
  class: "Classes",
  chat: "Chats",
  event: "Events",
  media: "Media",
  space: "Spaces",
  forum_user: "People",
};
export const SEEK_VALID_SCOPES = Object.keys(SEEK_SCOPE_LABELS) as SeekScope[];

export interface SeekBrandTheme {
  brandName: string;
  primaryButtonClass: string;
  secondaryHoverClass: string;
  focusBorderClass: string;
  accentTextClass: string;
  accentBadgeClass: string;
  headerBgClass: string;
  activeChipClass: string;
}

export const QUIZNURSE_SEEK_THEME: SeekBrandTheme = {
  brandName: "QuizNurse",
  primaryButtonClass:
    "border-[#0A6265] bg-[#0A6265] text-white hover:bg-[#084F52]",
  secondaryHoverClass:
    "hover:bg-[#F1F6F4] hover:border-[#0A6265]/40 dark:hover:bg-slate-800",
  focusBorderClass:
    "focus:border-[#0A6265] focus-within:border-[#0A6265] focus-visible:ring-[#0A6265]",
  accentTextClass:
    "text-[#0A6265] hover:text-[#084F52] dark:text-teal-400 dark:hover:text-teal-300",
  accentBadgeClass:
    "bg-[#F1F6F4] text-[#193B42] border-[#D6E9E3] dark:bg-teal-950/50 dark:text-teal-200 dark:border-teal-800",
  headerBgClass:
    "bg-[#193B42] border-[#10262B] text-white",
  activeChipClass:
    "border-[#0A6265] bg-[#0A6265] text-white",
};

export type QuizNurseSeekDashboard =
  | "rn-nursing"
  | "lpn-nursing"
  | "ati-teas"
  | "hesi-a2";

export function resolveSeekDashboard(item: SeekItem): QuizNurseSeekDashboard {
  const candidate = `${item.programName ?? ""} ${item.segment ?? ""} ${item.name ?? ""}`.toLowerCase();
  if (
    candidate.includes("lpn-nursing") ||
    candidate.includes("lpn nursing") ||
    candidate.includes("lpn") ||
    candidate.includes("practical nurse") ||
    candidate.includes("nclex-pn") ||
    candidate.includes("nclex_pn") ||
    candidate.includes("nclex pn")
  ) {
    return "lpn-nursing";
  }
  if (candidate.includes("ati-teas") || candidate.includes("ati teas")) {
    return "ati-teas";
  }
  if (candidate.includes("hesi-a2") || candidate.includes("hesi a2")) {
    return "hesi-a2";
  }
  return "rn-nursing";
}

export function buildSeekHref(
  scope: SeekScope,
  item: SeekItem,
  mode: string
): string | undefined {
  const id = encodeURIComponent(item.guidId);
  const dash = resolveSeekDashboard(item);
  switch (scope) {
    case "program":
      return `/dashboards/${dash}`;
    case "course":
      return `/dashboards/${dash}/vista/learning/subjects/distinct/overview?identifier=${id}`;
    case "subject":
      return `/dashboards/${dash}/vista/assessment/exams/distinct/overview?level=subject&identifier=${id}`;
    case "exam":
      return `/exam-session?examId=${id}&mode=${encodeURIComponent(resolveSeekExamMode(mode))}`;
    case "question":
      return item.examGuidId
        ? `/exam-session?examId=${encodeURIComponent(item.examGuidId)}&mode=${encodeURIComponent(resolveSeekExamMode(mode))}&target=${id}`
        : undefined;
    default:
      return undefined;
  }
}

export function scopeLabel(s?: string | null): string {
  if (!s) return "";
  return SEEK_SCOPE_LABELS[s as SeekScope] ?? s;
}

export function timeAgo(iso: string): string {
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export const SEEK_CARD_TONES = [
  { bg: "bg-rose-50 dark:bg-rose-950/25", border: "border-rose-200 dark:border-rose-800/60", hover: "hover:border-rose-400", activeBg: "bg-rose-100 dark:bg-rose-950/40", ring: "ring-rose-300", trail: "text-rose-700 dark:text-rose-300", chev: "text-rose-300 dark:text-rose-600" },
  { bg: "bg-sky-50 dark:bg-sky-950/25", border: "border-sky-200 dark:border-sky-800/60", hover: "hover:border-sky-400", activeBg: "bg-sky-100 dark:bg-sky-950/40", ring: "ring-sky-300", trail: "text-sky-700 dark:text-sky-300", chev: "text-sky-300 dark:text-sky-600" },
  { bg: "bg-emerald-50 dark:bg-emerald-950/25", border: "border-emerald-200 dark:border-emerald-800/60", hover: "hover:border-emerald-400", activeBg: "bg-emerald-100 dark:bg-emerald-950/40", ring: "ring-emerald-300", trail: "text-emerald-700 dark:text-emerald-300", chev: "text-emerald-300 dark:text-emerald-600" },
  { bg: "bg-amber-50 dark:bg-amber-950/25", border: "border-amber-200 dark:border-amber-800/60", hover: "hover:border-amber-400", activeBg: "bg-amber-100 dark:bg-amber-950/40", ring: "ring-amber-300", trail: "text-amber-700 dark:text-amber-300", chev: "text-amber-300 dark:text-amber-600" },
  { bg: "bg-teal-50 dark:bg-teal-950/25", border: "border-teal-200 dark:border-teal-800/60", hover: "hover:border-teal-400", activeBg: "bg-teal-100 dark:bg-teal-950/40", ring: "ring-teal-300", trail: "text-teal-700 dark:text-teal-300", chev: "text-teal-300 dark:text-teal-600" },
  { bg: "bg-cyan-50 dark:bg-cyan-950/25", border: "border-cyan-200 dark:border-cyan-800/60", hover: "hover:border-cyan-400", activeBg: "bg-cyan-100 dark:bg-cyan-950/40", ring: "ring-cyan-300", trail: "text-cyan-700 dark:text-cyan-300", chev: "text-cyan-300 dark:text-cyan-600" },
] as const;

export function toneFor(key: string) {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return SEEK_CARD_TONES[h % SEEK_CARD_TONES.length];
}
