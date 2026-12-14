"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import type { ExamCategory, NursingPathway } from "@/lib/api-types";

interface StudyLibraryCategoryTabsProps {
  isExamView?: boolean;
  selectedPathway: string;
  selectedCategory: string;
  selectedSubject?: string;
  selectedCourse?: string;
  availablePathways?: NursingPathway[];
  availableCategories?: ExamCategory[];
  availableSubjects?: string[];
  rnSubjects?: string[];
  lpnSubjects?: string[];
  courses?: Array<{ id: string; name: string; programId?: string }>;
  filtersLoading?: boolean;
  filtersError?: string | null;
  onSelectPathway: (pathway: string) => void;
  onSelectCategory: (category: string) => void;
  onSelectSubject?: (subject: string) => void;
  onSelectCourse?: (course: string) => void;
}

export const PATHWAY_LABELS: Record<string, string> = {
  All: "All Pathways",
  RN: "RN",
  PN_LPN: "LPN",
  RN_Exit: "RN EXIT",
  PN_Exit: "LPN EXIT",
};

const APPROVED_PATHWAY_IDS = ["RN", "PN_LPN", "RN_Exit", "PN_Exit"] as const;

type ApprovedExamBodySlot =
  | "ATI"
  | "HESI"
  | "EXAMPLIFY"
  | "GENERAL"
  | "KAP-LAN"
  | "ATI EXIT"
  | "HESI EXIT";

const RN_ALLOWED_EXAM_BODY_SLOTS = new Set<ApprovedExamBodySlot>([
  "ATI",
  "HESI",
  "EXAMPLIFY",
  "GENERAL",
  "ATI EXIT",
  "HESI EXIT",
]);

const LPN_ALLOWED_EXAM_BODY_SLOTS = new Set<ApprovedExamBodySlot>([
  "ATI",
  "HESI",
  "EXAMPLIFY",
  "KAP-LAN",
  "ATI EXIT",
  "HESI EXIT",
]);

const EXAM_BODY_SLOT_ORDER: Record<ApprovedExamBodySlot, number> = {
  ATI: 1,
  HESI: 2,
  EXAMPLIFY: 3,
  GENERAL: 4,
  "KAP-LAN": 5,
  "ATI EXIT": 6,
  "HESI EXIT": 7,
};

function resolveApprovedExamBodySlot(rawValue: string): ApprovedExamBodySlot | null {
  const norm = rawValue.trim().toLowerCase();
  if (!norm) return null;
  if (/\bati\b/.test(norm) && /\b(exit|predictor)\b/.test(norm)) return "ATI EXIT";
  if (/\bhesi\b/.test(norm) && /\b(exit|predictor)\b/.test(norm)) return "HESI EXIT";
  if (norm === "exitpredictor" || norm === "exit predictor") return "ATI EXIT";
  if (/\bati\b/.test(norm)) return "ATI";
  if (/\bhesi\b/.test(norm)) return "HESI";
  if (/\b(rhemplify|examplify)\b/.test(norm)) return "EXAMPLIFY";
  if (/\bkap-?lan\b/.test(norm)) return "KAP-LAN";
  if (/\b(general|regularcourse|regular\s*course|course\s*curriculum)\b/.test(norm)) return "GENERAL";
  return null;
}

export const EXAM_BODY_LABELS: Record<string, string> = {
  All: "All Exam Bodies",
  ATI: "ATI",
  HESI: "HESI",
  RegularCourse: "Course Curriculum",
  ExitPredictor: "Exit Predictor",
  Certification: "Certification",
};

import {
  RN_EXAM_BODY_CATEGORIES,
  LPN_EXAM_BODY_CATEGORIES,
  getPathwayExamBodyCategories,
} from "@/lib/utils/exams/compareExams";
import {
  simplifySubjectName,
  normalizeSubjectFilterEntries,
} from "@/lib/study-library/subject-filters";

export {
  RN_EXAM_BODY_CATEGORIES,
  LPN_EXAM_BODY_CATEGORIES,
  getPathwayExamBodyCategories,
  simplifySubjectName,
};

export function getExamBodyLabel(categoryId: string): string {
  return EXAM_BODY_LABELS[categoryId] || categoryId.replace(/([a-z])([A-Z])/g, "$1 $2");
}

export function simplifyExamBodyLabel(label: string): string {
  if (label === "Exit Predictor" || label === "ExitPredictor") return "EXIT";
  if (label === "Course Curriculum" || label === "RegularCourse") return "Core";
  if (/\bKAPLAN\b/i.test(label)) return "KAPLAN";
  if (/\bHESI\b/i.test(label)) return "HESI";
  if (/\bATI\b/i.test(label)) return "ATI";
  if (/\bEXIT\b/i.test(label)) return "EXIT";
  return label;
}

export const NURSING_SUBJECT_FILTERS = [
  { id: "All", label: "All Subjects" },
  { id: "Medical-Surgical Nursing", label: "Medical-Surgical" },
  { id: "Pediatrics", label: "Pediatrics" },
  { id: "Mental Health Nursing", label: "Mental Health" },
  { id: "Fundamentals of Nursing", label: "Fundamentals" },
  { id: "Pharmacology", label: "Pharmacology" },
  { id: "Leadership & Delegation", label: "Leadership" },
  { id: "Adult Health Nursing", label: "Adult Health" },
  { id: "Health Assessment", label: "Health Assessment" },
  { id: "Concept-Based Assessment", label: "Concept-Based Assessment" },
  { id: "Capstone", label: "Capstone" },
  { id: "Dosage Calculations", label: "Dosage Calculations" },
  { id: "Nutrition", label: "Nutrition" },
  { id: "Community Health Nursing", label: "Community Health" },
  { id: "Pathophysiology", label: "Pathophysiology" },
] as const;

export const EXAM_BODIES = [
  { id: "All", label: "All Exam Bodies" },
  { id: "ATI", label: "ATI" },
  { id: "HESI", label: "HESI" },
  { id: "RegularCourse", label: "Core" },
  { id: "ExitPredictor", label: "EXIT" },
] as const;

export function StudyLibraryCategoryTabs({
  isExamView = false,
  selectedPathway,
  selectedCategory,
  selectedSubject = "",
  selectedCourse = "",
  availablePathways: _availablePathways,
  availableCategories,
  availableSubjects,
  rnSubjects,
  lpnSubjects,
  courses,
  filtersLoading = false,
  filtersError = null,
  onSelectPathway,
  onSelectCategory,
  onSelectSubject,
  onSelectCourse,
}: StudyLibraryCategoryTabsProps) {
  const pathwayOptions: string[] = React.useMemo(() => {
    const approvedSet = new Set<string>(APPROVED_PATHWAY_IDS);
    const backendFiltered = (_availablePathways ?? []).filter((p) => approvedSet.has(p));
    const ordered = backendFiltered.length > 0 ? backendFiltered : [...APPROVED_PATHWAY_IDS];
    return ["All", ...Array.from(new Set(ordered))];
  }, [_availablePathways]);

  const examBodyOptions = React.useMemo(() => {
    const isRn = selectedPathway === "RN" || selectedPathway === "RN_Exit";
    const isLpn = selectedPathway === "PN_LPN" || selectedPathway === "PN_Exit";
    const allowedSlots = isRn
      ? RN_ALLOWED_EXAM_BODY_SLOTS
      : isLpn
        ? LPN_ALLOWED_EXAM_BODY_SLOTS
        : new Set<ApprovedExamBodySlot>([
            ...RN_ALLOWED_EXAM_BODY_SLOTS,
            ...LPN_ALLOWED_EXAM_BODY_SLOTS,
          ]);

    const items: Array<{
      id: string;
      label: string;
      displayLabel: string;
      type: "all" | "category" | "course";
      order: number;
    }> = [{ id: "All", label: "All Exam Bodies", displayLabel: "All", type: "all", order: 0 }];

    const seenSlots = new Set<ApprovedExamBodySlot>();
    const seenLabels = new Set<string>(["all", "all exam bodies"]);

    // 1. Authoritative backend courses (preserve backend IDs & exact names, restricted to approved RN/LPN bodies)
    if (courses && courses.length > 0) {
      for (const c of courses) {
        const name = (c.name || "").trim();
        if (!name) continue;
        const slot = resolveApprovedExamBodySlot(name);
        if (!slot || !allowedSlots.has(slot) || seenSlots.has(slot)) continue;
        const key = name.toLowerCase();
        if (seenLabels.has(key)) continue;
        seenSlots.add(slot);
        seenLabels.add(key);
        items.push({
          id: c.id || name,
          label: name,
          displayLabel: name,
          type: "course",
          order: EXAM_BODY_SLOT_ORDER[slot],
        });
      }
    }

    // 2. Authoritative backend categories (if not already represented by a course)
    if (availableCategories && availableCategories.length > 0) {
      for (const cat of availableCategories) {
        const label = getExamBodyLabel(cat);
        const slot = resolveApprovedExamBodySlot(label) ?? resolveApprovedExamBodySlot(String(cat));
        if (!slot || !allowedSlots.has(slot) || seenSlots.has(slot)) continue;
        const key = label.toLowerCase();
        if (seenLabels.has(key) || seenLabels.has(String(cat).toLowerCase())) continue;
        seenSlots.add(slot);
        seenLabels.add(key);
        seenLabels.add(String(cat).toLowerCase());
        items.push({
          id: cat,
          label,
          displayLabel: simplifyExamBodyLabel(label),
          type: "category",
          order: EXAM_BODY_SLOT_ORDER[slot],
        });
      }
    }

    return items.sort((a, b) => a.order - b.order);
  }, [availableCategories, courses, selectedPathway]);

  const subjectOptions = React.useMemo(() => {
    const isRn = selectedPathway === "RN" || selectedPathway === "RN_Exit";
    const isLpn = selectedPathway === "PN_LPN" || selectedPathway === "PN_Exit";

    let list: string[] = [];
    if (isRn && rnSubjects && rnSubjects.length > 0) {
      list = rnSubjects;
    } else if (isLpn && lpnSubjects && lpnSubjects.length > 0) {
      list = lpnSubjects;
    } else if (availableSubjects && availableSubjects.length > 0) {
      list = availableSubjects;
    } else {
      list = [
        "Medical-Surgical Nursing",
        "Pediatrics",
        "Mental Health Nursing",
        "Fundamentals of Nursing",
        "Foundation of Nursing",
        "Pharmacology",
        "Leadership & Delegation",
        "Adult Health Nursing",
        "Health Assessment",
        "Concept-Based Assessment",
        "Capstone",
        "Dosage Calculations",
        "Nutrition",
        "Community Health Nursing",
        "Pathophysiology",
      ];
      if (isLpn) {
        list = list.filter((s) => !s.toLowerCase().includes("leadership"));
      }
    }

    return [
      { id: "All", label: "All Subjects" },
      ...normalizeSubjectFilterEntries(list),
    ];
  }, [selectedPathway, rnSubjects, lpnSubjects, availableSubjects]);

  const currentSubject = selectedSubject || "All";

  return (
    <div className="space-y-2.5 w-full min-w-0" role="group" aria-label="Study library filters">
      {/* 1. Visible Pathway Filters — Single-row horizontal strip (never wraps on mobile) */}
      {!isExamView && (
        <div
          className="flex w-full min-w-0 flex-nowrap items-center gap-1.5 overflow-x-auto overflow-y-hidden whitespace-nowrap no-scrollbar [scrollbar-width:none] [&::-webkit-scrollbar]:hidden py-0.5"
          role="tablist"
          aria-label="Pathway filter tabs"
        >
          {pathwayOptions.map((pathOption) => {
            const isActive = selectedPathway === pathOption;
            const label = PATHWAY_LABELS[pathOption] ?? pathOption.replace("_", " ");
            return (
              <button
                key={pathOption}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectPathway(pathOption)}
                className={cn(
                  "whitespace-nowrap shrink-0 rounded-md px-2.5 py-1.5 min-h-[36px] sm:min-h-0 sm:py-1 text-xs font-semibold transition-all shadow-2xs border",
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
      )}

      {/* 2. Visible Exam Bodies Filters — Sourced dynamically from backend */}
      {isExamView && (
        <div className="w-full min-w-0 relative" aria-label="Exam Bodies filter chips">
          {filtersLoading && examBodyOptions.length <= 1 ? (
            <div className="flex items-center gap-2 py-1">
              <span className="h-7 w-16 rounded-lg bg-surface-muted animate-pulse" />
              <span className="h-7 w-24 rounded-lg bg-surface-muted animate-pulse" />
              <span className="h-7 w-24 rounded-lg bg-surface-muted animate-pulse" />
            </div>
          ) : filtersError && examBodyOptions.length <= 1 ? (
            <div
              role="status"
              className="rounded-lg border border-amber-500/30 bg-amber-50/70 dark:bg-amber-950/30 px-3 py-1.5 text-xs text-amber-800 dark:text-amber-200"
            >
              {filtersError}
            </div>
          ) : (
            <div
              className="flex w-full min-w-0 flex-nowrap items-center gap-2 overflow-x-auto overflow-y-hidden whitespace-nowrap no-scrollbar [scrollbar-width:none] [&::-webkit-scrollbar]:hidden py-1 scroll-smooth focus:outline-none"
              role="tablist"
              aria-label="Filter examinations by category"
            >
              {examBodyOptions.map((opt) => {
                const isAllOption = opt.type === "all";
                const isActive = isAllOption
                  ? (!selectedCategory || selectedCategory === "All" || selectedCategory.toLowerCase() === "all") &&
                    !selectedCourse
                  : opt.type === "course"
                    ? selectedCourse === opt.label || selectedCourse === opt.id || selectedCategory === opt.label
                    : selectedCategory === opt.id || selectedCategory === opt.label;

                return (
                  <button
                    key={`${opt.type}-${opt.id}`}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      if (isAllOption || isActive) {
                        onSelectCategory("All");
                        if (onSelectCourse) onSelectCourse("");
                      } else if (opt.type === "course") {
                        onSelectCategory("All");
                        if (onSelectCourse) onSelectCourse(opt.label);
                      } else {
                        onSelectCategory(opt.id);
                        if (onSelectCourse) onSelectCourse("");
                      }
                    }}
                    className={cn(
                      "rounded-lg px-2.5 sm:px-3 py-1.5 sm:py-1 text-xs font-semibold transition-all border whitespace-nowrap shrink-0 shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal",
                      isActive
                        ? "bg-brand-teal text-white border-brand-teal shadow-xs font-bold"
                        : "bg-surface text-foreground-secondary border-border hover:bg-surface-muted hover:text-foreground"
                    )}
                  >
                    {opt.displayLabel}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Accessible DOM Fallback / Hidden Selects for Full Test and Assistive Technology Compatibility */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="filter-pathway-select">Pathway</label>
        <select
          id="filter-pathway-select"
          tabIndex={-1}
          value={selectedPathway}
          onChange={(e) => onSelectPathway(e.target.value)}
        >
          {pathwayOptions.map((item) => (
            <option key={item} value={item}>
              {PATHWAY_LABELS[item] ?? item.replace("_", " ")}
            </option>
          ))}
        </select>

        <label htmlFor="filter-subject-category-select">Filter by subject</label>
        <select
          id="filter-subject-category-select"
          tabIndex={-1}
          value={currentSubject}
          onChange={(e) => {
            const nextSub = e.target.value;
            if (onSelectSubject) {
              onSelectSubject(nextSub);
            } else {
              onSelectCategory(nextSub);
            }
          }}
        >
          {subjectOptions.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>

        <label htmlFor="filter-exam-body-select">Filter by exam body</label>
        <select
          id="filter-exam-body-select"
          tabIndex={-1}
          value={selectedCategory}
          onChange={(e) => onSelectCategory(e.target.value)}
        >
          {examBodyOptions.map((body) => (
            <option key={body.id} value={body.id}>
              {body.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
