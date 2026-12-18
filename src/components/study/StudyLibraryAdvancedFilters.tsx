"use client";

import * as React from "react";
import { ChevronDown, ChevronUp, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { StudyLibraryFiltersDto } from "@/lib/api-types";
import {
  isPathwayMatch,
  programIdForPathway,
} from "@/lib/study-library/curriculum-consolidation";
import { normalizeSubjectFilterEntries } from "@/lib/study-library/subject-filters";
import {
  reconcileYearSeasonSelection,
  resolveAvailableSeasons,
  resolveAvailableYears,
} from "@/lib/study-library/year-season-filters";

export interface AdvancedFilterState {
  school: string;
  academicYear: string;
  subject: string;
  season: string;
  examId: string;
  topic: string;
  difficulty: string;
  questionType: string;
  savedOnly: boolean;
  program: string;
  course: string;
}

interface StudyLibraryAdvancedFiltersProps {
  filtersData: StudyLibraryFiltersDto | null;
  filtersLoading?: boolean;
  selectedPathway?: string;
  selectedCategory?: string;
  value: AdvancedFilterState;
  isPublic?: boolean;
  onChange: (patch: Partial<AdvancedFilterState>) => void;
  onClearAll: () => void;
}

export function StudyLibraryAdvancedFilters({
  filtersData,
  filtersLoading = false,
  selectedPathway = "All",
  selectedCategory = "All",
  value,
  isPublic = false,
  onChange,
  onClearAll,
}: StudyLibraryAdvancedFiltersProps) {
  const [expanded, setExpanded] = React.useState(false);

  const filteredExams = React.useMemo(() => {
    const list = filtersData?.exams ?? [];
    return list.filter((ex) => {
      if (selectedPathway && selectedPathway !== "All") {
        const p = String(ex.pathway ?? "").trim();
        if (p && !isPathwayMatch(p, selectedPathway)) return false;
      }
      if (selectedCategory && selectedCategory !== "All") {
        const c = String(ex.category ?? "").trim().toLowerCase();
        if (c && !c.includes(selectedCategory.toLowerCase())) return false;
      }
      if (value.program && value.program !== "All" && (ex as { program?: string }).program) {
        const pr = String((ex as { program?: string }).program ?? "").trim().toLowerCase();
        if (pr && !pr.includes(value.program.toLowerCase())) return false;
      }
      if (value.course && value.course !== "All" && (ex as { course?: string }).course) {
        const cr = String((ex as { course?: string }).course ?? "").trim().toLowerCase();
        if (cr && !cr.includes(value.course.toLowerCase())) return false;
      }
      return true;
    });
  }, [filtersData?.exams, selectedPathway, selectedCategory, value.program, value.course]);

  const programOptions = React.useMemo(
    () => (filtersData?.programs ?? []).map((p) => p.name).filter(Boolean),
    [filtersData?.programs]
  );

  // Cascade: when a program or track is selected, only offer courses that belong to it
  // (courses without a programId link remain available).
  const courseOptions = React.useMemo(() => {
    const courses = filtersData?.courses ?? [];
    const selected = value.program
      ? (filtersData?.programs ?? []).find((p) => p.name === value.program)
      : undefined;
    const trackProgramId =
      !selected && selectedPathway && selectedPathway !== "All"
        ? programIdForPathway(selectedPathway)
        : null;
    return courses
      .filter((c) => {
        if (selected) {
          return !c.programId || c.programId === selected.id;
        }
        if (trackProgramId !== null && c.programId) {
          return Number(c.programId) === trackProgramId;
        }
        return true;
      })
      .map((c) => c.name)
      .filter(Boolean);
  }, [filtersData?.courses, filtersData?.programs, value.program, selectedPathway]);

  const activeEntries: Array<{ key: keyof AdvancedFilterState; label: string; display: string }> = [];
  if (value.school) activeEntries.push({ key: "school", label: "School", display: value.school });
  if (value.academicYear) activeEntries.push({ key: "academicYear", label: "Year", display: value.academicYear });
  if (value.subject) activeEntries.push({ key: "subject", label: "Subject", display: value.subject });
  if (value.season) activeEntries.push({ key: "season", label: "Season", display: value.season });
  if (value.examId) {
    const examName = filtersData?.exams.find((e) => e.id === value.examId)?.title ?? "Selected exam";
    activeEntries.push({ key: "examId", label: "Examination", display: examName });
  }
  if (value.topic) activeEntries.push({ key: "topic", label: "Topic", display: value.topic });
  if (value.difficulty) activeEntries.push({ key: "difficulty", label: "Difficulty", display: value.difficulty });
  if (value.questionType) {
    activeEntries.push({
      key: "questionType",
      label: "Question Type",
      display: value.questionType.replace(/([a-z])([A-Z])/g, "$1 $2"),
    });
  }
  if (value.savedOnly) activeEntries.push({ key: "savedOnly", label: "Library", display: "Saved Only" });
  if (value.program) activeEntries.push({ key: "program", label: "Program", display: value.program });
  if (value.course) activeEntries.push({ key: "course", label: "Course", display: value.course });

  return (
    <div className="rounded-xl border border-border bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 sm:px-4 py-2.5 sm:py-3">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex min-h-[40px] sm:min-h-0 items-center gap-2 text-left text-sm font-semibold text-foreground hover:text-brand-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal rounded-md"
        >
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-brand-teal" aria-hidden="true" />
          <span>Academic &amp; Examination Filters</span>
          {activeEntries.length > 0 && (
            <span className="rounded-full bg-brand-teal/15 px-2 py-0.5 text-xs font-bold text-brand-teal">
              {activeEntries.length}
            </span>
          )}
          {expanded ? <ChevronUp className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />}
        </button>

        {activeEntries.length > 0 && (
          <Button type="button" variant="ghost" size="sm" onClick={onClearAll}>
            Clear all filters
          </Button>
        )}
      </div>

      {activeEntries.length > 0 && (
        <div className="flex flex-wrap gap-1.5 sm:gap-2 border-t border-border px-3.5 sm:px-4 py-2.5">
          {activeEntries.map((chip) => (
            <span
              key={chip.key}
              className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-brand-teal/30 bg-brand-teal/10 px-3 py-1 text-xs font-medium text-foreground"
            >
              <span className="text-foreground-muted shrink-0">{chip.label}:</span>
              <span className="truncate">{chip.display}</span>
              <button
                type="button"
                aria-label={`Remove ${chip.label} filter`}
                onClick={() => onChange({ [chip.key]: chip.key === "savedOnly" ? false : "" })}
                className="shrink-0 rounded-full p-1 sm:p-0.5 hover:bg-brand-teal/20"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {expanded && (
        <div className="grid gap-3 border-t border-border p-4 sm:grid-cols-2 lg:grid-cols-4">
          <FilterSelect
            id="filter-program"
            label="Program"
            value={value.program}
            options={programOptions}
            loading={filtersLoading}
            placeholder="All programs"
            onChange={(program) => onChange({ program })}
          />
          <FilterSelect
            id="filter-course"
            label="Course"
            value={value.course}
            options={courseOptions}
            loading={filtersLoading}
            placeholder="All courses"
            onChange={(course) => onChange({ course })}
          />
          <FilterSelect
            id="filter-subject"
            label="Subject"
            value={value.subject}
            options={normalizeSubjectFilterEntries(
              (selectedPathway === "RN" || selectedPathway === "RN_Exit") && filtersData?.rnSubjects?.length
                ? filtersData.rnSubjects
                : (selectedPathway === "PN_LPN" || selectedPathway === "PN_Exit") && filtersData?.lpnSubjects?.length
                  ? filtersData.lpnSubjects
                  : filtersData?.subjects ?? []
            ).map((opt) => opt.label)}
            loading={filtersLoading}
            placeholder="All subjects"
            onChange={(subject) => onChange({ subject })}
          />
          <FilterSelect
            id="filter-year"
            label="Year"
            value={value.academicYear}
            options={resolveAvailableYears(filtersData?.academicYears).map(String)}
            loading={filtersLoading}
            placeholder={
              !filtersData
                ? "Unavailable"
                : resolveAvailableYears(filtersData.academicYears).length === 0
                  ? "No years available"
                  : "All years"
            }
            onChange={(academicYear) => {
              const reconciled = reconcileYearSeasonSelection({
                selectedYear: academicYear,
                selectedSeason: value.season,
                academicYears: filtersData?.academicYears,
                seasons: filtersData?.seasons,
                seasonsByYear: filtersData?.seasonsByYear,
              });
              onChange({ academicYear: reconciled.academicYear, season: reconciled.season });
            }}
          />
          <FilterSelect
            id="filter-season"
            label="Season"
            value={value.season}
            options={resolveAvailableSeasons({
              seasons: filtersData?.seasons,
              seasonsByYear: filtersData?.seasonsByYear,
              selectedYear: value.academicYear,
            })}
            loading={filtersLoading}
            placeholder={
              !filtersData
                ? "Unavailable"
                : resolveAvailableSeasons({
                      seasons: filtersData.seasons,
                      seasonsByYear: filtersData.seasonsByYear,
                      selectedYear: value.academicYear,
                    }).length === 0
                  ? "No seasons available"
                  : "All seasons"
            }
            onChange={(season) => onChange({ season })}
          />
          <FilterSelect
            id="filter-school"
            label="School"
            value={value.school}
            options={filtersData?.schools ?? []}
            loading={filtersLoading}
            placeholder="All schools"
            onChange={(school) => onChange({ school })}
          />
          <div className="space-y-1">
            <label htmlFor="filter-exam" className="block text-xs font-medium text-foreground-secondary">
              Examination
            </label>
            <select
              id="filter-exam"
              value={value.examId}
              disabled={filtersLoading || filteredExams.length === 0}
              onChange={(e) => onChange({ examId: e.target.value })}
              className="min-h-[44px] sm:min-h-0 sm:h-9 w-full rounded-lg border border-border bg-background px-3 text-base sm:text-xs text-foreground disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
            >
              <option value="">
                {filtersLoading
                  ? "Loading..."
                  : filteredExams.length === 0
                    ? "No data available"
                    : "All examinations"}
              </option>
              {filteredExams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title}
                </option>
              ))}
            </select>
          </div>
          <FilterSelect
            id="filter-topic"
            label="Topic"
            value={value.topic}
            options={filtersData?.topics ?? []}
            loading={filtersLoading}
            placeholder="All topics"
            onChange={(topic) => onChange({ topic })}
          />
          <FilterSelect
            id="filter-difficulty"
            label="Difficulty"
            value={value.difficulty}
            options={filtersData?.difficulties ?? []}
            loading={filtersLoading}
            placeholder="All difficulties"
            onChange={(difficulty) => onChange({ difficulty })}
          />
          <FilterSelect
            id="filter-qtype"
            label="Question Type"
            value={value.questionType}
            options={(filtersData?.questionTypes ?? []).map(String)}
            loading={filtersLoading}
            formatOption={(v) => v.replace(/([a-z])([A-Z])/g, "$1 $2")}
            placeholder="All question types"
            onChange={(questionType) => onChange({ questionType })}
          />
          {!isPublic && (
            <div className="flex items-end pb-1">
              <label className="inline-flex min-h-[44px] sm:min-h-0 cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
                <input
                  type="checkbox"
                  checked={value.savedOnly}
                  onChange={(e) => onChange({ savedOnly: e.target.checked })}
                  className="h-4 w-4 rounded border-border text-brand-teal focus:ring-brand-teal"
                />
                Saved to My Library only
              </label>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function FilterSelect({
  id,
  label,
  value,
  options,
  loading = false,
  placeholder,
  formatOption,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: string[];
  loading?: boolean;
  placeholder: string;
  formatOption?: (v: string) => string;
  onChange: (next: string) => void;
}) {
  const uniqueOptions = React.useMemo(() => {
    return Array.from(new Set(options.filter(Boolean)));
  }, [options]);

  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-xs font-medium text-foreground-secondary">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={loading || uniqueOptions.length === 0}
        className="min-h-[44px] sm:min-h-0 sm:h-9 w-full rounded-lg border border-border bg-background px-3 text-base sm:text-xs text-foreground disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
      >
        <option value="">
          {loading ? "Loading..." : uniqueOptions.length === 0 ? "No data available" : placeholder}
        </option>
        {uniqueOptions.map((opt) => (
          <option key={opt} value={opt}>
            {formatOption ? formatOption(opt) : opt}
          </option>
        ))}
      </select>
    </div>
  );
}
