"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LearnerShell } from "@/components/layout/learner-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { nurviaApi } from "@/lib/api-client";
import type { ExamDto } from "@/lib/api-types";
import {
  formatDiyPathwayLabel,
  mergeAndSortDiyExams,
  resolveSelectedExamQuestionAllocation,
  type DiyExamListItem,
} from "@/lib/utils/exams/diyHelpers";
import { Sparkles, CheckCircle2, AlertCircle, BookOpen } from "lucide-react";

const pathways = ["RN", "PN_LPN", "RN_Exit", "PN_Exit"] as const;
type PracticePathway = (typeof pathways)[number];

function isPracticePathway(value: string | null): value is PracticePathway {
  return value !== null && (pathways as readonly string[]).includes(value);
}

type DiySourceTab = "exams" | "subjects" | "sections" | "questions";

interface DiySourceOption {
  id: string;
  label: string;
  meta?: string;
}

function resolveStrataSelectorId(item: Record<string, unknown>): string {
  const raw = item.guidId ?? item.GuidId ?? item.id ?? item.Id;
  return typeof raw === "string" || typeof raw === "number" ? String(raw).trim() : "";
}

function resolveStrataOptionLabel(
  item: Record<string, unknown>,
  fallbackPrefix: string,
  index: number
): string {
  const candidates = [
    item.title,
    item.Title,
    item.name,
    item.Name,
    item.stem,
    item.Stem,
    item.questionText,
    item.prompt,
  ];
  for (const c of candidates) {
    if (typeof c === "string" && c.trim()) return c.trim();
  }
  return `${fallbackPrefix} ${index + 1}`;
}

export default function CustomPracticePage() {
  const router = useRouter();
  const [pathway, setPathway] = React.useState<PracticePathway | null>(null);
  const [exams, setExams] = React.useState<DiyExamListItem[]>([]);
  const [subjectOptions, setSubjectOptions] = React.useState<DiySourceOption[]>([]);
  const [sectionOptions, setSectionOptions] = React.useState<DiySourceOption[]>([]);
  const [questionOptions, setQuestionOptions] = React.useState<DiySourceOption[]>([]);
  const [activeSourceTab, setActiveSourceTab] = React.useState<DiySourceTab>("exams");
  const [loading, setLoading] = React.useState(true);
  const [sourcesLoading, setSourcesLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [diyTitle, setDiyTitle] = React.useState("");
  const [diyCount, setDiyCount] = React.useState(25);
  const [diyMinutes, setDiyMinutes] = React.useState(45);
  const [selectedExamIds, setSelectedExamIds] = React.useState<string[]>([]);
  const [selectedSubjectIds, setSelectedSubjectIds] = React.useState<string[]>([]);
  const [selectedSectionIds, setSelectedSectionIds] = React.useState<string[]>([]);
  const [selectedQuestionIds, setSelectedQuestionIds] = React.useState<string[]>([]);
  const [diyCreating, setDiyCreating] = React.useState(false);
  const [diyError, setDiyError] = React.useState<string | null>(null);
  const [diySuccess, setDiySuccess] = React.useState<string | null>(null);

  React.useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("pathway");
    setPathway(isPracticePathway(requested) ? requested : "RN");
  }, []);

  React.useEffect(() => {
    let active = true;
    setSourcesLoading(true);
    void Promise.all([
      nurviaApi.getStrata<Record<string, unknown>>("subjects", {
        fetchtype: "absolute",
        page: 1,
        perPage: 50,
      }),
      nurviaApi.getStrata<Record<string, unknown>>("sections", {
        fetchtype: "absolute",
        page: 1,
        perPage: 50,
      }),
      nurviaApi.getStrata<Record<string, unknown>>("questions", {
        fetchtype: "absolute",
        page: 1,
        perPage: 50,
      }),
    ])
      .then(([subjectsRes, sectionsRes, questionsRes]) => {
        if (!active) return;
        if (subjectsRes.success && subjectsRes.data?.items) {
          setSubjectOptions(
            subjectsRes.data.items
              .map((item, idx) => ({
                id: resolveStrataSelectorId(item),
                label: resolveStrataOptionLabel(item, "Subject", idx),
                meta: typeof item.code === "string" ? item.code : undefined,
              }))
              .filter((o) => Boolean(o.id))
          );
        }
        if (sectionsRes.success && sectionsRes.data?.items) {
          setSectionOptions(
            sectionsRes.data.items
              .map((item, idx) => ({
                id: resolveStrataSelectorId(item),
                label: resolveStrataOptionLabel(item, "Section", idx),
                meta: typeof item.category === "string" ? item.category : undefined,
              }))
              .filter((o) => Boolean(o.id))
          );
        }
        if (questionsRes.success && questionsRes.data?.items) {
          setQuestionOptions(
            questionsRes.data.items
              .map((item, idx) => ({
                id: resolveStrataSelectorId(item),
                label: resolveStrataOptionLabel(item, "Question", idx),
                meta: typeof item.questionType === "string" ? item.questionType : undefined,
              }))
              .filter((o) => Boolean(o.id))
          );
        }
      })
      .finally(() => {
        if (active) setSourcesLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadExamsForPathway = React.useCallback(async (targetPathway: PracticePathway) => {
    setLoading(true);
    setError(null);
    const [diyList, publishedRes] = await Promise.all([
      nurviaApi.getDiyExams(),
      nurviaApi.getExams({ status: "Published", pathway: targetPathway, pageSize: 50 }),
    ]);

    const filteredDiy = diyList.filter(
      (item) => !item.pathway || item.pathway === targetPathway
    );

    if (publishedRes.success) {
      const merged = mergeAndSortDiyExams(filteredDiy, publishedRes.data?.items || []);
      setExams(merged);
    } else if (filteredDiy.length > 0) {
      setExams(mergeAndSortDiyExams(filteredDiy, []));
    } else {
      setError(publishedRes.message || "Unable to load published exams.");
    }
    setLoading(false);
  }, []);

  React.useEffect(() => {
    if (!pathway) return;
    setSelectedExamIds([]);
    void loadExamsForPathway(pathway);
  }, [pathway, loadExamsForPathway]);

  const resolveExamSelectorId = (exam: ExamDto): string => {
    const raw = (exam as unknown as { guidId?: string }).guidId || exam.id;
    return String(raw || "").trim();
  };

  const toggleSelection = (
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    selectorId: string
  ) => {
    if (!selectorId) return;
    setDiyError(null);
    setter((prev) =>
      prev.includes(selectorId) ? prev.filter((id) => id !== selectorId) : [...prev, selectorId]
    );
  };

  const selectedExamObjs = React.useMemo(
    () => exams.filter((ex) => selectedExamIds.includes(resolveExamSelectorId(ex))),
    [exams, selectedExamIds]
  );

  const hasOtherSources =
    selectedSubjectIds.length + selectedSectionIds.length + selectedQuestionIds.length > 0;

  const questionAllocation = React.useMemo(
    () =>
      resolveSelectedExamQuestionAllocation({
        requestedCount: diyCount,
        selectedExams: selectedExamObjs,
        hasOtherSources,
        minCount: 1,
        maxCount: 150,
      }),
    [diyCount, selectedExamObjs, hasOtherSources]
  );

  const totalSelectedCount =
    selectedExamIds.length +
    selectedSubjectIds.length +
    selectedSectionIds.length +
    selectedQuestionIds.length;

  const handleCreateDiy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!diyTitle.trim()) {
      setDiyError("Please enter a title for your custom DIY practice exam.");
      return;
    }
    if (totalSelectedCount === 0) {
      setDiyError(
        "Select at least one Exam, Subject, Section, or Question from the source pool below."
      );
      return;
    }
    if (!Number.isFinite(diyCount) || diyCount < 1 || diyCount > 150) {
      setDiyError("Question count must be between 1 and 150.");
      return;
    }

    const finalQuestionCount = questionAllocation.effectiveCount;
    setDiyCreating(true);
    setDiyError(null);
    setDiySuccess(null);

    const segment = pathway === "PN_LPN" || pathway === "PN_Exit" ? "LPN" : "RN";
    const res = await nurviaApi.createDiyExam({
      title: diyTitle.trim(),
      Title: diyTitle.trim(),
      totalQuestions: finalQuestionCount,
      TotalQuestions: finalQuestionCount,
      timeLimitMinutes: Number(diyMinutes) || 45,
      Duration: Number(diyMinutes) || 45,
      pathway: pathway || "RN",
      Segment: segment,
      Module: "DIY",
      Tag: "DIY-EXAM",
      ...(selectedSubjectIds.length > 0 ? { SubjectIds: selectedSubjectIds } : {}),
      ...(selectedExamIds.length > 0 ? { ExamIds: selectedExamIds } : {}),
      ...(selectedSectionIds.length > 0 ? { SectionIds: selectedSectionIds } : {}),
      ...(selectedQuestionIds.length > 0 ? { QuestionIds: selectedQuestionIds } : {}),
    });

    if (res.success && res.data) {
      const createdId =
        typeof res.data.id === "string" || typeof res.data.id === "number"
          ? String(res.data.id)
          : typeof res.data.guidId === "string"
            ? res.data.guidId
            : null;
      if (pathway) {
        void loadExamsForPathway(pathway);
      }
      if (createdId) {
        router.push(`/exam-session?examId=${encodeURIComponent(createdId)}`);
        return;
      }
      setDiySuccess("Custom DIY practice exam created and added to the top of your list.");
      setDiyTitle("");
    } else {
      setDiyError(res.message || "Unable to create custom DIY exam on the server.");
    }
    setDiyCreating(false);
  };

  return (
    <LearnerShell>
      <div className="min-w-0 space-y-5">
        <header className="space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-brand-teal">
            Custom Practice Builder
          </p>
          <h1 className="font-brand text-xl font-bold text-foreground sm:text-2xl">
            Custom Practice &amp; DIY Exams
          </h1>
          <p className="max-w-2xl text-xs sm:text-sm text-foreground-secondary">
            Build a focused DIY practice session by choosing your pathway, question count, and source pool.
          </p>
        </header>

        {/* Step 1: Pathway Selection */}
        <section aria-label="Step 1: Nursing pathway" className="space-y-2">
          <p className="text-xs font-semibold text-foreground-secondary">
            1. Choose Nursing Pathway
          </p>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by nursing pathway">
            {pathways.map((item) => (
              <Button
                key={item}
                type="button"
                size="sm"
                variant={pathway === item ? "primary" : "outline"}
                aria-pressed={pathway === item}
                onClick={() => {
                  setPathway(item);
                  window.history.replaceState(null, "", `?pathway=${encodeURIComponent(item)}`);
                }}
                className="h-8 px-3 text-xs"
              >
                {formatDiyPathwayLabel(item)}
              </Button>
            ))}
          </div>
        </section>

        {/* Step 2 & 3: DIY Configuration & Source Selection */}
        <Card className="p-3.5 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2.5">
            <h2 className="font-brand text-sm sm:text-base font-bold text-foreground flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-brand-amber shrink-0" />
              2. Configure &amp; Build Custom DIY Exam
            </h2>
            {totalSelectedCount > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-mist px-2.5 py-0.5 text-[11px] font-semibold text-brand-teal dark:bg-brand-teal/15 dark:text-teal-300">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {totalSelectedCount} source{totalSelectedCount === 1 ? "" : "s"} ·{" "}
                {questionAllocation.effectiveCount} Qs
              </span>
            )}
          </div>

          {diyError && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-300 bg-rose-50 p-2.5 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{diyError}</span>
            </p>
          )}
          {diySuccess && (
            <p
              role="status"
              className="flex items-start gap-2 rounded-lg border border-emerald-300 bg-emerald-50 p-2.5 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{diySuccess}</span>
            </p>
          )}

          <form onSubmit={handleCreateDiy} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-4 items-end">
              <div className="sm:col-span-2 space-y-1">
                <Label htmlFor="diy-title" className="text-xs font-semibold">
                  Practice Title
                </Label>
                <Input
                  id="diy-title"
                  value={diyTitle}
                  onChange={(e) => setDiyTitle(e.target.value)}
                  placeholder="e.g., Pharmacology Timed Drill"
                  className="h-9 text-sm"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="diy-count" className="text-xs font-semibold">
                  Questions
                </Label>
                <Input
                  id="diy-count"
                  type="number"
                  min={1}
                  max={150}
                  value={diyCount}
                  onChange={(e) => {
                    const nextVal = e.target.value === "" ? 1 : Number(e.target.value);
                    setDiyCount(nextVal);
                  }}
                  className="h-9 text-sm"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="diy-minutes" className="text-xs font-semibold">
                  Minutes
                </Label>
                <Input
                  id="diy-minutes"
                  type="number"
                  min={5}
                  max={360}
                  value={diyMinutes}
                  onChange={(e) => setDiyMinutes(Number(e.target.value))}
                  className="h-9 text-sm"
                  required
                />
              </div>
            </div>

            {questionAllocation.validationMessage && (
              <p
                role="status"
                data-testid="diy-count-adjustment"
                className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
              >
                {questionAllocation.validationMessage}
              </p>
            )}

            {/* Step 3: Source Pool */}
            <div className="space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <Label className="text-xs font-semibold">
                  3. Source Pool ({totalSelectedCount} selected) *
                </Label>
                <div
                  className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0"
                  role="tablist"
                  aria-label="DIY source selection level"
                >
                  {(
                    [
                      { id: "exams", label: "Exams", count: selectedExamIds.length },
                      { id: "subjects", label: "Subjects", count: selectedSubjectIds.length },
                      { id: "sections", label: "Sections", count: selectedSectionIds.length },
                      { id: "questions", label: "Questions", count: selectedQuestionIds.length },
                    ] as const
                  ).map((tab) => (
                    <Button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={activeSourceTab === tab.id}
                      variant={activeSourceTab === tab.id ? "primary" : "outline"}
                      size="sm"
                      className="h-7 shrink-0 px-2.5 text-xs"
                      onClick={() => setActiveSourceTab(tab.id)}
                    >
                      {tab.label}
                      {tab.count > 0 ? ` (${tab.count})` : ""}
                    </Button>
                  ))}
                </div>
              </div>

              {activeSourceTab === "exams" && (
                <>
                  {exams.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-foreground-muted">
                        Selected exams prefill with{" "}
                        <strong className="text-foreground">
                          {questionAllocation.effectiveCount}
                        </strong>{" "}
                        question{questionAllocation.effectiveCount === 1 ? "" : "s"}.
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          onClick={() =>
                            setSelectedExamIds(
                              exams.map(resolveExamSelectorId).filter(Boolean)
                            )
                          }
                        >
                          Select All
                        </Button>
                        {selectedExamIds.length > 0 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs text-foreground-secondary"
                            onClick={() => setSelectedExamIds([])}
                          >
                            Clear
                          </Button>
                        )}
                      </div>
                    </div>
                  )}
                  {loading ? (
                    <p className="text-xs text-foreground-secondary py-2">
                      Loading source exams...
                    </p>
                  ) : exams.length === 0 ? (
                    <p className="text-xs text-foreground-secondary py-2">
                      No published exams found for this pathway.
                    </p>
                  ) : (
                    <div className="max-h-56 overflow-y-auto rounded-lg border border-border bg-background p-2 grid gap-1.5 sm:grid-cols-2">
                      {exams.map((exam) => {
                        const selectorId = resolveExamSelectorId(exam);
                        const checked = selectedExamIds.includes(selectorId);
                        const perExamPreselected = checked
                          ? Math.min(
                              questionAllocation.effectiveCount,
                              exam.totalQuestions > 0
                                ? exam.totalQuestions
                                : questionAllocation.effectiveCount
                            )
                          : null;
                        return (
                          <label
                            key={exam.id}
                            className={`flex items-start gap-2 rounded-md border px-2.5 py-2 text-xs cursor-pointer transition-colors ${
                              checked
                                ? "border-brand-teal/50 bg-brand-mist/60 dark:bg-brand-teal/10"
                                : "border-border/60 hover:bg-surface-muted/60"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSelection(setSelectedExamIds, selectorId)}
                              className="mt-0.5 h-4 w-4 shrink-0 rounded border-border text-brand-teal focus:ring-brand-teal"
                            />
                            <span className="min-w-0 flex-1">
                              <span className="font-semibold text-foreground block truncate">
                                {exam.title}
                              </span>
                              <span className="text-[11px] text-foreground-muted flex flex-wrap items-center gap-x-2">
                                <span>
                                  {exam.totalQuestions} questions · {exam.category}
                                </span>
                                {checked && perExamPreselected !== null && (
                                  <span
                                    data-testid="selected-exam-question-count"
                                    className="font-semibold text-brand-teal dark:text-teal-300"
                                  >
                                    {perExamPreselected} preselected
                                  </span>
                                )}
                              </span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {activeSourceTab === "subjects" && (
                <>
                  {sourcesLoading ? (
                    <p className="text-xs text-foreground-secondary py-2">
                      Loading subjects...
                    </p>
                  ) : subjectOptions.length === 0 ? (
                    <p className="text-xs text-foreground-secondary py-2">
                      No curriculum subjects available.
                    </p>
                  ) : (
                    <div className="max-h-56 overflow-y-auto rounded-lg border border-border bg-background p-2 grid gap-1.5 sm:grid-cols-2">
                      {subjectOptions.map((opt) => (
                        <label
                          key={opt.id}
                          className="flex items-start gap-2 rounded-md border border-border/60 px-2.5 py-2 text-xs cursor-pointer hover:bg-surface-muted/60"
                        >
                          <input
                            type="checkbox"
                            checked={selectedSubjectIds.includes(opt.id)}
                            onChange={() => toggleSelection(setSelectedSubjectIds, opt.id)}
                            className="mt-0.5 h-4 w-4 shrink-0 rounded border-border text-brand-teal focus:ring-brand-teal"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="font-semibold text-foreground block truncate">
                              {opt.label}
                            </span>
                            {opt.meta && (
                              <span className="text-[11px] text-foreground-muted">{opt.meta}</span>
                            )}
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </>
              )}

              {activeSourceTab === "sections" && (
                <>
                  {sourcesLoading ? (
                    <p className="text-xs text-foreground-secondary py-2">
                      Loading sections...
                    </p>
                  ) : sectionOptions.length === 0 ? (
                    <p className="text-xs text-foreground-secondary py-2">
                      No assessment sections available.
                    </p>
                  ) : (
                    <div className="max-h-56 overflow-y-auto rounded-lg border border-border bg-background p-2 grid gap-1.5 sm:grid-cols-2">
                      {sectionOptions.map((opt) => (
                        <label
                          key={opt.id}
                          className="flex items-start gap-2 rounded-md border border-border/60 px-2.5 py-2 text-xs cursor-pointer hover:bg-surface-muted/60"
                        >
                          <input
                            type="checkbox"
                            checked={selectedSectionIds.includes(opt.id)}
                            onChange={() => toggleSelection(setSelectedSectionIds, opt.id)}
                            className="mt-0.5 h-4 w-4 shrink-0 rounded border-border text-brand-teal focus:ring-brand-teal"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="font-semibold text-foreground block truncate">
                              {opt.label}
                            </span>
                            {opt.meta && (
                              <span className="text-[11px] text-foreground-muted">{opt.meta}</span>
                            )}
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </>
              )}

              {activeSourceTab === "questions" && (
                <>
                  {sourcesLoading ? (
                    <p className="text-xs text-foreground-secondary py-2">
                      Loading questions...
                    </p>
                  ) : questionOptions.length === 0 ? (
                    <p className="text-xs text-foreground-secondary py-2">
                      No individual questions available.
                    </p>
                  ) : (
                    <div className="max-h-56 overflow-y-auto rounded-lg border border-border bg-background p-2 grid gap-1.5 sm:grid-cols-2">
                      {questionOptions.map((opt) => (
                        <label
                          key={opt.id}
                          className="flex items-start gap-2 rounded-md border border-border/60 px-2.5 py-2 text-xs cursor-pointer hover:bg-surface-muted/60"
                        >
                          <input
                            type="checkbox"
                            checked={selectedQuestionIds.includes(opt.id)}
                            onChange={() => toggleSelection(setSelectedQuestionIds, opt.id)}
                            className="mt-0.5 h-4 w-4 shrink-0 rounded border-border text-brand-teal focus:ring-brand-teal"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="font-semibold text-foreground block truncate">
                              {opt.label}
                            </span>
                            {opt.meta && (
                              <span className="text-[11px] text-foreground-muted">{opt.meta}</span>
                            )}
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Compact Summary + Primary CTA */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-border/60 pt-3">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-foreground-secondary">
                <span className="font-semibold text-foreground">Summary:</span>
                <span>{questionAllocation.effectiveCount} questions</span>
                <span>·</span>
                <span>{diyMinutes} min</span>
                {selectedExamIds.length > 0 && (
                  <span>· {selectedExamIds.length} exam(s)</span>
                )}
                {selectedSubjectIds.length > 0 && (
                  <span>· {selectedSubjectIds.length} subject(s)</span>
                )}
                {selectedSectionIds.length > 0 && (
                  <span>· {selectedSectionIds.length} section(s)</span>
                )}
                {selectedQuestionIds.length > 0 && (
                  <span>· {selectedQuestionIds.length} question(s)</span>
                )}
              </div>
              <Button
                type="submit"
                disabled={diyCreating}
                className="w-full sm:w-auto shrink-0"
              >
                {diyCreating ? "Creating..." : "Create & Start DIY Practice"}
              </Button>
            </div>
          </form>
        </Card>

        {/* Available & Custom DIY Exams List */}
        <section aria-label="Available practice exams" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-brand text-sm sm:text-base font-bold text-foreground flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-brand-teal shrink-0" />
              Your Custom DIY &amp; Published Exams
            </h2>
            <span className="text-xs text-foreground-muted">
              {exams.length} available
            </span>
          </div>

          {loading && (
            <p className="py-6 text-center text-xs sm:text-sm text-foreground-secondary" aria-live="polite">
              Loading practice exams...
            </p>
          )}
          {error && (
            <p
              role="alert"
              className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs sm:text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"
            >
              {error}
            </p>
          )}
          {!loading && !error && exams.length === 0 && (
            <Card className="p-5 text-xs sm:text-sm text-foreground-secondary">
              No published exams are available for this pathway yet.
            </Card>
          )}
          {!loading && !error && exams.length > 0 && (
            <div className="grid gap-3 md:grid-cols-2">
              {exams.map((exam) => (
                <Card
                  key={exam.id}
                  data-testid={exam.isDiy ? "diy-exam-card" : "published-exam-card"}
                  className="flex flex-col justify-between gap-3 p-4"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-teal">
                        {formatDiyPathwayLabel(exam.pathway)} · {exam.category}
                      </p>
                      {exam.isDiy && (
                        <Badge
                          variant="outline"
                          className="text-[10px] border-[#C58B43]/50 bg-[#C58B43]/15 text-[#193B42] dark:text-[#F5EDE2]"
                        >
                          Custom DIY
                        </Badge>
                      )}
                    </div>
                    <h3 className="font-brand text-base font-bold text-foreground break-words">
                      {exam.title}
                    </h3>
                    {exam.description && (
                      <p className="text-xs text-foreground-secondary line-clamp-2">
                        {exam.description}
                      </p>
                    )}
                    <p className="text-[11px] text-foreground-muted">
                      {exam.totalQuestions} questions · {exam.timeLimitMinutes} minutes
                    </p>
                  </div>
                  <Link href={`/exam-session?examId=${encodeURIComponent(exam.id)}`}>
                    <Button size="sm" className="w-full">
                      Start practice
                    </Button>
                  </Link>
                </Card>
              ))}
            </div>
          )}
        </section>
      </div>
    </LearnerShell>
  );
}
