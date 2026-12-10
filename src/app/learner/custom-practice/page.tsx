"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LearnerShell } from "@/components/layout/learner-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { nurviaApi } from "@/lib/api-client";
import type { ExamDto } from "@/lib/api-types";
import { Sparkles } from "lucide-react";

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

function resolveStrataOptionLabel(item: Record<string, unknown>, fallbackPrefix: string, index: number): string {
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
  const [exams, setExams] = React.useState<ExamDto[]>([]);
  const [subjectOptions, setSubjectOptions] = React.useState<DiySourceOption[]>([]);
  const [sectionOptions, setSectionOptions] = React.useState<DiySourceOption[]>([]);
  const [questionOptions, setQuestionOptions] = React.useState<DiySourceOption[]>([]);
  const [activeSourceTab, setActiveSourceTab] = React.useState<DiySourceTab>("exams");
  const [loading, setLoading] = React.useState(true);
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
    void Promise.all([
      nurviaApi.getStrata<Record<string, unknown>>("subjects", { fetchtype: "absolute", page: 1, perPage: 50 }),
      nurviaApi.getStrata<Record<string, unknown>>("sections", { fetchtype: "absolute", page: 1, perPage: 50 }),
      nurviaApi.getStrata<Record<string, unknown>>("questions", { fetchtype: "absolute", page: 1, perPage: 50 }),
    ]).then(([subjectsRes, sectionsRes, questionsRes]) => {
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
    });
    return () => { active = false; };
  }, []);

  React.useEffect(() => {
    if (!pathway) return;
    let active = true;
    setLoading(true);
    setError(null);
    setSelectedExamIds([]);
    void nurviaApi.getExams({ status: "Published", pathway, pageSize: 50 }).then((response) => {
      if (!active) return;
      if (response.success) {
        setExams(response.data?.items || []);
      } else {
        setError(response.message || "Unable to load published exams.");
      }
      setLoading(false);
    });
    return () => { active = false; };
  }, [pathway]);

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
      setDiyError("Select at least one learning level, Exam, Section or Question from the list below.");
      return;
    }
    setDiyCreating(true);
    setDiyError(null);
    setDiySuccess(null);
    const segment = pathway === "PN_LPN" || pathway === "PN_Exit" ? "LPN" : "RN";
    const res = await nurviaApi.createDiyExam({
      title: diyTitle.trim(),
      Title: diyTitle.trim(),
      totalQuestions: Number(diyCount) || 25,
      TotalQuestions: Number(diyCount) || 25,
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
      if (createdId) {
        router.push(`/exam-session?examId=${encodeURIComponent(createdId)}`);
        return;
      }
      setDiySuccess("Custom DIY practice exam created on the server.");
      setDiyTitle("");
    } else {
      setDiyError(res.message || "Unable to create custom DIY exam on the server.");
    }
    setDiyCreating(false);
  };

  return (
    <LearnerShell>
      <div className="space-y-6">
        <header className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-brand-teal">Quick practice</p>
          <h1 className="font-brand text-2xl font-bold text-foreground sm:text-3xl">Custom Practice &amp; Published Exams</h1>
          <p className="max-w-2xl text-sm text-foreground-secondary">
            Build a custom DIY practice exam on QuizNurse or select an available published assessment below.
          </p>
        </header>

        <Card className="p-5 space-y-4">
          <h2 className="font-brand text-base font-bold text-foreground flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-brand-teal" /> Create Custom DIY Practice Exam
          </h2>
          {diyError && (
            <p role="alert" className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">
              {diyError}
            </p>
          )}
          {diySuccess && (
            <p role="status" className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
              {diySuccess}
            </p>
          )}
          <form onSubmit={handleCreateDiy} className="grid gap-4 sm:grid-cols-4 items-end">
            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="diy-title">Practice Title</Label>
              <Input
                id="diy-title"
                value={diyTitle}
                onChange={(e) => setDiyTitle(e.target.value)}
                placeholder="e.g., Pharmacology Timed Drill"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="diy-count">Questions</Label>
              <Input
                id="diy-count"
                type="number"
                min={5}
                max={150}
                value={diyCount}
                onChange={(e) => setDiyCount(Number(e.target.value))}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="diy-minutes">Minutes</Label>
              <Input
                id="diy-minutes"
                type="number"
                min={5}
                max={360}
                value={diyMinutes}
                onChange={(e) => setDiyMinutes(Number(e.target.value))}
                required
              />
            </div>
            <div className="sm:col-span-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="text-xs font-semibold">
                  Source Pool ({totalSelectedCount} selected) *
                </Label>
                <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="DIY source selection level">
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
                      className="h-7 px-2.5 text-xs"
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
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        onClick={() => setSelectedExamIds(exams.map(resolveExamSelectorId).filter(Boolean))}
                      >
                        Select All Exams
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
                  )}
                  {loading ? (
                    <p className="text-xs text-foreground-secondary">Loading source exams...</p>
                  ) : exams.length === 0 ? (
                    <p className="text-xs text-foreground-secondary">No published exams found for this pathway.</p>
                  ) : (
                    <div className="max-h-48 overflow-y-auto rounded-lg border border-border bg-background p-2 grid gap-1.5 sm:grid-cols-2">
                      {exams.map((exam) => {
                        const selectorId = resolveExamSelectorId(exam);
                        const checked = selectedExamIds.includes(selectorId);
                        return (
                          <label
                            key={exam.id}
                            className="flex items-start gap-2 rounded-md border border-border/60 px-2.5 py-2 text-xs cursor-pointer hover:bg-surface-muted/60"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSelection(setSelectedExamIds, selectorId)}
                              className="mt-0.5 h-4 w-4 rounded border-border text-brand-teal focus:ring-brand-teal"
                            />
                            <span className="min-w-0 flex-1">
                              <span className="font-semibold text-foreground block truncate">{exam.title}</span>
                              <span className="text-[11px] text-foreground-muted">
                                {exam.totalQuestions} questions · {exam.category}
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
                  {subjectOptions.length === 0 ? (
                    <p className="text-xs text-foreground-secondary">No curriculum subjects available.</p>
                  ) : (
                    <div className="max-h-48 overflow-y-auto rounded-lg border border-border bg-background p-2 grid gap-1.5 sm:grid-cols-2">
                      {subjectOptions.map((opt) => (
                        <label
                          key={opt.id}
                          className="flex items-start gap-2 rounded-md border border-border/60 px-2.5 py-2 text-xs cursor-pointer hover:bg-surface-muted/60"
                        >
                          <input
                            type="checkbox"
                            checked={selectedSubjectIds.includes(opt.id)}
                            onChange={() => toggleSelection(setSelectedSubjectIds, opt.id)}
                            className="mt-0.5 h-4 w-4 rounded border-border text-brand-teal focus:ring-brand-teal"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="font-semibold text-foreground block truncate">{opt.label}</span>
                            {opt.meta && <span className="text-[11px] text-foreground-muted">{opt.meta}</span>}
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </>
              )}

              {activeSourceTab === "sections" && (
                <>
                  {sectionOptions.length === 0 ? (
                    <p className="text-xs text-foreground-secondary">No assessment sections available.</p>
                  ) : (
                    <div className="max-h-48 overflow-y-auto rounded-lg border border-border bg-background p-2 grid gap-1.5 sm:grid-cols-2">
                      {sectionOptions.map((opt) => (
                        <label
                          key={opt.id}
                          className="flex items-start gap-2 rounded-md border border-border/60 px-2.5 py-2 text-xs cursor-pointer hover:bg-surface-muted/60"
                        >
                          <input
                            type="checkbox"
                            checked={selectedSectionIds.includes(opt.id)}
                            onChange={() => toggleSelection(setSelectedSectionIds, opt.id)}
                            className="mt-0.5 h-4 w-4 rounded border-border text-brand-teal focus:ring-brand-teal"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="font-semibold text-foreground block truncate">{opt.label}</span>
                            {opt.meta && <span className="text-[11px] text-foreground-muted">{opt.meta}</span>}
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </>
              )}

              {activeSourceTab === "questions" && (
                <>
                  {questionOptions.length === 0 ? (
                    <p className="text-xs text-foreground-secondary">No individual questions available.</p>
                  ) : (
                    <div className="max-h-48 overflow-y-auto rounded-lg border border-border bg-background p-2 grid gap-1.5 sm:grid-cols-2">
                      {questionOptions.map((opt) => (
                        <label
                          key={opt.id}
                          className="flex items-start gap-2 rounded-md border border-border/60 px-2.5 py-2 text-xs cursor-pointer hover:bg-surface-muted/60"
                        >
                          <input
                            type="checkbox"
                            checked={selectedQuestionIds.includes(opt.id)}
                            onChange={() => toggleSelection(setSelectedQuestionIds, opt.id)}
                            className="mt-0.5 h-4 w-4 rounded border-border text-brand-teal focus:ring-brand-teal"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="font-semibold text-foreground block truncate">{opt.label}</span>
                            {opt.meta && <span className="text-[11px] text-foreground-muted">{opt.meta}</span>}
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
            <div className="sm:col-span-4 flex justify-end">
              <Button type="submit" disabled={diyCreating}>
                {diyCreating ? "Creating..." : "Create & Start DIY Practice"}
              </Button>
            </div>
          </form>
        </Card>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by nursing pathway">
          {pathways.map((item) => (
            <Button
              key={item}
              type="button"
              variant={pathway === item ? "primary" : "outline"}
              aria-pressed={pathway === item}
              onClick={() => {
                setPathway(item);
                window.history.replaceState(null, "", `?pathway=${encodeURIComponent(item)}`);
              }}
            >
              {item.replace("_", " ")}
            </Button>
          ))}
        </div>

        {loading && <p className="py-8 text-center text-sm text-foreground-secondary" aria-live="polite">Loading published exams...</p>}
        {error && <p role="alert" className="rounded-lg border border-rose-300 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">{error}</p>}
        {!loading && !error && exams.length === 0 && (
          <Card className="p-6 text-sm text-foreground-secondary">No published exams are available for this pathway yet.</Card>
        )}
        {!loading && !error && exams.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2">
            {exams.map((exam) => (
              <Card key={exam.id} className="flex flex-col justify-between gap-4 p-5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-brand-teal">{exam.pathway} · {exam.category}</p>
                  <h2 className="mt-2 font-brand text-lg font-bold text-foreground">{exam.title}</h2>
                  <p className="mt-2 text-sm text-foreground-secondary">{exam.description}</p>
                  <p className="mt-3 text-xs text-foreground-muted">{exam.totalQuestions} questions · {exam.timeLimitMinutes} minutes</p>
                </div>
                <Link href={`/exam-session?examId=${encodeURIComponent(exam.id)}`}>
                  <Button className="w-full">Start practice</Button>
                </Link>
              </Card>
            ))}
          </div>
        )}
      </div>
    </LearnerShell>
  );
}
