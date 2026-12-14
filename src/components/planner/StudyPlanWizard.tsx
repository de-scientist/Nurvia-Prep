"use client";

import * as React from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  ALL_WEEKDAYS,
  generateStudyPlanFromConfig,
  getTodayDateStr,
  parseNaturalLanguageStudyPlanRequest,
} from "@/lib/planner/study-plan-generator";
import type {
  PracticeFrequency,
  RevisionFrequency,
  StudyPlanConfig,
  StudyPlanProgramme,
  StudyPlanRecord,
  WeekdayName,
} from "@/lib/planner/study-plan-types";
import { Calendar, Sparkles, Check, X, Wand2 } from "lucide-react";
import { cn } from "@/lib/utils";

const SUBJECT_OPTIONS = [
  "Medical-Surgical",
  "Pharmacology",
  "Maternal-Newborn",
  "Pediatrics",
  "Fundamentals",
  "Mental Health",
  "Exit Predictor",
];

interface StudyPlanWizardProps {
  defaultProgramme?: StudyPlanProgramme;
  weakAreas?: string[];
  onSavePlan: (plan: StudyPlanRecord) => Promise<boolean> | boolean;
  onCancel: () => void;
  onOpenAiTutor?: (prompt: string) => void;
}

export function StudyPlanWizard({
  defaultProgramme = "RN",
  weakAreas = [],
  onSavePlan,
  onCancel,
  onOpenAiTutor,
}: StudyPlanWizardProps) {
  const [setupMode, setSetupMode] = React.useState<"manual" | "ai">("manual");
  const [aiPrompt, setAiPrompt] = React.useState("");
  const [aiSummary, setAiSummary] = React.useState<string[]>([]);

  const [title, setTitle] = React.useState("Personalized Nursing Study Plan");
  const [programme, setProgramme] = React.useState<StudyPlanProgramme>(defaultProgramme);
  const [subjects, setSubjects] = React.useState<string[]>(["Medical-Surgical"]);
  const [topicsText, setTopicsText] = React.useState("");
  const [subtopicsText, setSubtopicsText] = React.useState("");
  const [durationWeeks, setDurationWeeks] = React.useState("2");
  const [startDate, setStartDate] = React.useState(() => getTodayDateStr());
  const [targetExamDate, setTargetExamDate] = React.useState("");
  const [dailyStudyMinutes, setDailyStudyMinutes] = React.useState("60");
  const [preferredStudyDays, setPreferredStudyDays] = React.useState<WeekdayName[]>([
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ]);
  const [preferredStudyTime, setPreferredStudyTime] = React.useState("18:00");
  const [restDays, setRestDays] = React.useState<WeekdayName[]>(["Sunday"]);
  const [restDayNote, setRestDayNote] = React.useState("Rest and personal recovery");
  const [practiceFrequency, setPracticeFrequency] = React.useState<PracticeFrequency>("weekly");
  const [revisionFrequency, setRevisionFrequency] = React.useState<RevisionFrequency>("every-2-days");
  const [prioritiesText, setPrioritiesText] = React.useState("");
  const [focusAreasText, setFocusAreasText] = React.useState(weakAreas.join(", "));

  const [previewPlan, setPreviewPlan] = React.useState<StudyPlanRecord | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const toggleSubject = (subj: string) => {
    setSubjects((prev) =>
      prev.includes(subj) ? prev.filter((s) => s !== subj) : [...prev, subj]
    );
  };

  const toggleStudyDay = (day: WeekdayName) => {
    if (restDays.includes(day)) {
      setRestDays((prev) => prev.filter((d) => d !== day));
    }
    setPreferredStudyDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const toggleRestDay = (day: WeekdayName) => {
    const nextIsRest = !restDays.includes(day);
    setRestDays((prev) =>
      nextIsRest ? [...prev, day] : prev.filter((d) => d !== day)
    );
    if (nextIsRest) {
      setPreferredStudyDays((prev) => prev.filter((d) => d !== day));
    } else if (!preferredStudyDays.includes(day)) {
      setPreferredStudyDays((prev) => [...prev, day]);
    }
  };

  const handleGenerateFromAiText = () => {
    setError(null);
    if (!aiPrompt.trim()) {
      setError("Describe your desired study schedule, subjects, daily time, and rest days.");
      return;
    }
    const { config, extractedSummary } = parseNaturalLanguageStudyPlanRequest(aiPrompt, {
      programme,
      weakAreas,
    });
    setAiSummary(extractedSummary);
    setTitle(config.title);
    setProgramme(config.programme);
    setSubjects(config.subjects);
    setTopicsText(config.topics.join(", "));
    setDurationWeeks(String(config.durationWeeks));
    setDailyStudyMinutes(String(config.dailyStudyMinutes));
    setPreferredStudyDays(config.preferredStudyDays);
    setRestDays(config.restDays);
    if (config.restDayNote) setRestDayNote(config.restDayNote);
    setPracticeFrequency(config.practiceFrequency);
    setRevisionFrequency(config.revisionFrequency);

    const generated = generateStudyPlanFromConfig(config, {
      source: "ai-assisted",
      weakAreas,
    });
    setPreviewPlan(generated);
  };

  const handleGeneratePreview = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim()) {
      setError("Please enter a study plan title.");
      return;
    }
    if (subjects.length === 0) {
      setError("Select at least one nursing subject.");
      return;
    }
    if (preferredStudyDays.length === 0) {
      setError("Select at least one study day.");
      return;
    }
    const weeksNum = Number(durationWeeks);
    const minsNum = Number(dailyStudyMinutes);
    if (!Number.isFinite(weeksNum) || weeksNum < 1 || weeksNum > 16) {
      setError("Duration must be between 1 and 16 weeks.");
      return;
    }
    if (!Number.isFinite(minsNum) || minsNum < 15 || minsNum > 480) {
      setError("Daily study duration must be between 15 and 480 minutes.");
      return;
    }

    const config: StudyPlanConfig = {
      title: title.trim(),
      programme,
      subjects,
      topics: topicsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      subtopics: subtopicsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      durationWeeks: weeksNum,
      startDate: startDate || getTodayDateStr(),
      targetExamDate: targetExamDate || null,
      dailyStudyMinutes: minsNum,
      preferredStudyDays,
      preferredStudyTime: preferredStudyTime || null,
      restDays,
      restDayNote: restDayNote.trim() || null,
      practiceFrequency,
      revisionFrequency,
      learningPriorities: prioritiesText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      focusAreas: focusAreasText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    };

    const generated = generateStudyPlanFromConfig(config, {
      source: setupMode === "ai" ? "ai-assisted" : "manual",
      weakAreas,
    });
    setPreviewPlan(generated);
  };

  const handleConfirmSave = async () => {
    if (!previewPlan || saving) return;
    setSaving(true);
    try {
      const ok = await onSavePlan(previewPlan);
      if (!ok) {
        setError("Unable to save study plan. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="border-brand-teal/30 bg-surface shadow-sm" data-testid="study-plan-wizard">
      <CardHeader className="border-b border-border/70 pb-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-lg font-brand font-bold text-foreground">
              Create Structured Study Plan
            </CardTitle>
            <CardDescription className="text-xs text-foreground-secondary">
              Build a realistic week-by-week schedule manually or describe your goals in plain language.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSetupMode("manual")}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors",
                setupMode === "manual"
                  ? "bg-brand-teal text-white border-brand-teal"
                  : "bg-background text-foreground-secondary border-border hover:border-brand-teal/40"
              )}
            >
              Guided Manual Setup
            </button>
            <button
              type="button"
              onClick={() => setSetupMode("ai")}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors inline-flex items-center gap-1.5",
                setupMode === "ai"
                  ? "bg-brand-teal text-white border-brand-teal"
                  : "bg-background text-foreground-secondary border-border hover:border-brand-teal/40"
              )}
            >
              <Sparkles className="w-3.5 h-3.5" />
              AI-Assisted Setup
            </button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-5 space-y-5">
        {setupMode === "ai" && (
          <div className="rounded-xl border border-brand-teal/25 bg-[#F1F6F4]/70 dark:bg-[#193B42]/30 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="ai-plan-prompt" className="text-xs font-bold text-foreground">
                Describe your study plan naturally
              </Label>
              {onOpenAiTutor && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    onOpenAiTutor(
                      aiPrompt.trim() ||
                        "I want a two-week Medical-Surgical study plan. I can study one hour daily from Monday to Saturday. Sundays are reserved for church and rest."
                    )
                  }
                  className="h-7 text-[11px]"
                >
                  <Sparkles className="w-3 h-3 mr-1" />
                  Plan in QuizNurse AI Chat
                </Button>
              )}
            </div>
            <Textarea
              id="ai-plan-prompt"
              rows={3}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder='Example: "I want a two-week Medical-Surgical study plan. I can study one hour daily from Monday to Saturday. Sundays are reserved for church and rest. I want to cover cardiovascular, respiratory, neurological, gastrointestinal, renal and endocrine conditions, with practice assessments included."'
              className="text-xs bg-background"
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={handleGenerateFromAiText}
                className="bg-brand-teal hover:bg-brand-tealDark text-white text-xs"
              >
                <Wand2 className="w-3.5 h-3.5 mr-1.5" />
                Parse &amp; Preview Schedule
              </Button>
              <span className="text-[11px] text-foreground-secondary">
                You can review and adjust any extracted field below before saving.
              </span>
            </div>
            {aiSummary.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {aiSummary.map((item) => (
                  <Badge key={item} variant="teal" className="text-[10px]">
                    {item}
                  </Badge>
                ))}
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleGeneratePreview} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2 space-y-1.5">
              <Label htmlFor="plan-title" className="text-xs font-semibold">
                Plan Title
              </Label>
              <Input
                id="plan-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Two-Week Medical-Surgical Study Plan"
                className="text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Programme</Label>
              <div className="grid grid-cols-2 gap-2">
                {(["RN", "LPN"] as const).map((prog) => (
                  <button
                    key={prog}
                    type="button"
                    onClick={() => setProgramme(prog)}
                    className={cn(
                      "h-10 rounded-lg border text-xs font-bold transition-colors",
                      programme === prog
                        ? "border-brand-teal bg-brand-teal/10 text-brand-tealDark dark:text-teal-300"
                        : "border-border bg-background text-foreground-secondary hover:border-brand-teal/40"
                    )}
                  >
                    {prog}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Subjects</Label>
            <div className="flex flex-wrap gap-2">
              {SUBJECT_OPTIONS.map((subj) => {
                const selected = subjects.includes(subj);
                return (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => toggleSubject(subj)}
                    className={cn(
                      "px-3 py-1.5 rounded-full text-xs font-medium border transition-colors",
                      selected
                        ? "border-brand-teal bg-brand-teal text-white"
                        : "border-border bg-background text-foreground-secondary hover:border-brand-teal/40"
                    )}
                  >
                    {subj}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="plan-topics" className="text-xs font-semibold">
                Topics (comma-separated, optional)
              </Label>
              <Input
                id="plan-topics"
                value={topicsText}
                onChange={(e) => setTopicsText(e.target.value)}
                placeholder="Cardiovascular, Respiratory, Neurological, GI, Renal, Endocrine"
                className="text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="plan-subtopics" className="text-xs font-semibold">
                Subtopics (comma-separated, optional)
              </Label>
              <Input
                id="plan-subtopics"
                value={subtopicsText}
                onChange={(e) => setSubtopicsText(e.target.value)}
                placeholder="Heart failure, ECG interpretation, ABGs, DKA"
                className="text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="plan-weeks" className="text-xs font-semibold">
                Duration (Weeks)
              </Label>
              <Input
                id="plan-weeks"
                type="number"
                min={1}
                max={16}
                value={durationWeeks}
                onChange={(e) => setDurationWeeks(e.target.value)}
                className="text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="plan-daily-mins" className="text-xs font-semibold">
                Daily Minutes
              </Label>
              <Input
                id="plan-daily-mins"
                type="number"
                min={15}
                max={480}
                step={5}
                value={dailyStudyMinutes}
                onChange={(e) => setDailyStudyMinutes(e.target.value)}
                className="text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="plan-start-date" className="text-xs font-semibold">
                Start Date
              </Label>
              <Input
                id="plan-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="plan-target-exam" className="text-xs font-semibold">
                Target Exam Date
              </Label>
              <Input
                id="plan-target-exam"
                type="date"
                value={targetExamDate}
                onChange={(e) => setTargetExamDate(e.target.value)}
                className="text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="plan-study-time" className="text-xs font-semibold">
                Preferred Time
              </Label>
              <Input
                id="plan-study-time"
                type="time"
                value={preferredStudyTime}
                onChange={(e) => setPreferredStudyTime(e.target.value)}
                className="text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Preferred Study Days</Label>
              <div className="flex flex-wrap gap-1.5">
                {ALL_WEEKDAYS.map((day) => (
                  <button
                    key={`study-${day}`}
                    type="button"
                    onClick={() => toggleStudyDay(day)}
                    className={cn(
                      "px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors",
                      preferredStudyDays.includes(day)
                        ? "border-brand-teal bg-brand-teal/15 text-brand-tealDark dark:text-teal-300"
                        : "border-border bg-background text-foreground-muted"
                    )}
                  >
                    {day.slice(0, 3)}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Rest Days (Never Marked Missed)</Label>
              <div className="flex flex-wrap gap-1.5">
                {ALL_WEEKDAYS.map((day) => (
                  <button
                    key={`rest-${day}`}
                    type="button"
                    onClick={() => toggleRestDay(day)}
                    className={cn(
                      "px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors",
                      restDays.includes(day)
                        ? "border-[#C58B43] bg-[#F5EDE2] text-[#7A521E] dark:bg-amber-950/50 dark:text-amber-200"
                        : "border-border bg-background text-foreground-muted"
                    )}
                  >
                    {day.slice(0, 3)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="plan-rest-note" className="text-xs font-semibold">
                Rest Day Label
              </Label>
              <Input
                id="plan-rest-note"
                value={restDayNote}
                onChange={(e) => setRestDayNote(e.target.value)}
                placeholder="e.g. Church and personal rest"
                className="text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="plan-practice-freq" className="text-xs font-semibold">
                Practice Assessment Frequency
              </Label>
              <select
                id="plan-practice-freq"
                value={practiceFrequency}
                onChange={(e) => setPracticeFrequency(e.target.value as PracticeFrequency)}
                className="h-10 w-full rounded-md border border-border bg-background px-3 text-xs text-foreground"
              >
                <option value="weekly">Weekly (End of week)</option>
                <option value="twice-weekly">Twice Weekly</option>
                <option value="every-2-days">Every 2 Study Days</option>
                <option value="daily">Daily</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="plan-revision-freq" className="text-xs font-semibold">
                Revision Frequency
              </Label>
              <select
                id="plan-revision-freq"
                value={revisionFrequency}
                onChange={(e) => setRevisionFrequency(e.target.value as RevisionFrequency)}
                className="h-10 w-full rounded-md border border-border bg-background px-3 text-xs text-foreground"
              >
                <option value="every-2-days">Every 2 Study Days</option>
                <option value="weekly">Weekly</option>
                <option value="daily">Daily</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="plan-priorities" className="text-xs font-semibold">
                Learning Priorities (comma-separated)
              </Label>
              <Input
                id="plan-priorities"
                value={prioritiesText}
                onChange={(e) => setPrioritiesText(e.target.value)}
                placeholder="e.g. Pharmacology, ECG interpretation"
                className="text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="plan-focus" className="text-xs font-semibold">
                Areas Requiring Additional Attention
              </Label>
              <Input
                id="plan-focus"
                value={focusAreasText}
                onChange={(e) => setFocusAreasText(e.target.value)}
                placeholder="e.g. Heart failure, Insulin pharmacokinetics"
                className="text-xs"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs text-rose-600 dark:text-rose-400 font-medium">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={onCancel}>
              <X className="w-3.5 h-3.5 mr-1" />
              Cancel
            </Button>
            <Button type="submit" variant="outline" size="sm" className="border-brand-teal text-brand-teal">
              <Calendar className="w-3.5 h-3.5 mr-1.5" />
              Preview Schedule
            </Button>
          </div>
        </form>

        {previewPlan && (
          <div className="rounded-xl border border-brand-teal/40 bg-background p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <Badge variant="teal">{previewPlan.config.programme}</Badge>
                  <Badge variant="outline">
                    {previewPlan.config.durationWeeks} Week{previewPlan.config.durationWeeks === 1 ? "" : "s"}
                  </Badge>
                  <Badge variant="outline">{previewPlan.config.dailyStudyMinutes} min/day</Badge>
                </div>
                <h4 className="font-brand font-bold text-sm text-foreground mt-1">
                  Schedule Preview: {previewPlan.config.title}
                </h4>
              </div>
              <Button
                type="button"
                size="sm"
                disabled={saving}
                onClick={() => void handleConfirmSave()}
                className="bg-brand-teal hover:bg-brand-tealDark text-white"
              >
                <Check className="w-3.5 h-3.5 mr-1.5" />
                {saving ? "Saving..." : "Approve & Save Plan"}
              </Button>
            </div>

            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {previewPlan.weeks.map((week) => (
                <div key={week.weekNumber} className="space-y-2">
                  <h5 className="text-xs font-bold text-brand-tealDark dark:text-teal-300">
                    {week.title}
                  </h5>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    {week.days.map((day) => (
                      <div
                        key={day.id}
                        className={cn(
                          "rounded-lg border p-2.5 text-[11px] space-y-1",
                          day.isRestDay
                            ? "border-[#C58B43]/40 bg-[#F5EDE2]/60 dark:bg-amber-950/20"
                            : "border-border bg-surface"
                        )}
                      >
                        <div className="flex items-center justify-between font-semibold">
                          <span>{day.dayOfWeek}</span>
                          <span className="text-foreground-muted">{day.dateStr}</span>
                        </div>
                        <div className="font-medium text-brand-tealDark dark:text-teal-300">
                          {day.isRestDay ? day.restReason || "Rest Day" : day.studyFocus}
                        </div>
                        {!day.isRestDay && (
                          <ul className="space-y-0.5 text-foreground-secondary">
                            {day.activities.map((act) => (
                              <li key={act.id} className="truncate">
                                • {act.title} ({act.durationMinutes}m)
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
