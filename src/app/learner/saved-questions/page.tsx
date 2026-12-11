"use client";

import * as React from "react";
import Link from "next/link";
import { LearnerShell } from "@/components/layout/learner-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Bookmark, RotateCcw, Trash2, Search, HardDrive, AlertCircle } from "lucide-react";
import { nurviaApi } from "@/lib/api-client";
import { useAuth } from "@/components/auth/auth-provider";
import { getAuthAccountKey } from "@/lib/auth/verification-state";
import {
  filterLocalSavedQuestions,
  isSavedQuestionsFeatureUnprovisioned,
  listLocalSavedQuestions,
  removeLocalQuestion,
  type LocalSavedQuestionItem,
} from "@/lib/saved-questions/local-saved-questions-store";

export default function SavedQuestionsPage() {
  const { status: authStatus, user } = useAuth();
  const userKey = getAuthAccountKey(user);

  const [items, setItems] = React.useState<LocalSavedQuestionItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [removingId, setRemovingId] = React.useState<string | null>(null);
  const [storageMode, setStorageMode] = React.useState<"checking" | "backend" | "local">("checking");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [subjectFilter, setSubjectFilter] = React.useState("All");

  // Isolate in-memory state when account changes or logs out
  React.useEffect(() => {
    setItems([]);
    setError(null);
    setNotice(null);
    setStorageMode("checking");
    setSearchQuery("");
    setSubjectFilter("All");
  }, [userKey]);

  const loadSaved = React.useCallback(async () => {
    if (authStatus === "loading") return;

    setLoading(true);
    setError(null);
    setNotice(null);

    if (authStatus !== "authenticated" || !userKey) {
      setItems([]);
      setError("Please log in to view your saved questions.");
      setLoading(false);
      return;
    }

    const res = await nurviaApi.getSavedQuestions();
    if (res.success && res.data) {
      setStorageMode("backend");
      setItems(res.data);
    } else if (isSavedQuestionsFeatureUnprovisioned(res)) {
      setStorageMode("local");
      const local = listLocalSavedQuestions(userKey);
      if (local.ok) {
        setItems(local.data);
        if (local.warning) {
          setNotice(local.warning);
        }
      } else {
        setItems([]);
        setError(local.error);
      }
    } else if (res.statusCode === 401 || res.errorCode === "UNAUTHORIZED") {
      setItems([]);
      setError("Please log in to access your saved questions.");
    } else {
      setItems([]);
      setError(res.message || "Unable to load saved questions.");
    }
    setLoading(false);
  }, [authStatus, userKey]);

  React.useEffect(() => {
    void loadSaved();
  }, [loadSaved]);

  const handleRemove = async (questionId: string) => {
    if (!userKey) return;
    setRemovingId(questionId);
    setError(null);

    if (storageMode === "local") {
      const removed = removeLocalQuestion(userKey, questionId);
      if (removed.ok) {
        setItems((prev) => prev.filter((item) => item.questionId !== questionId));
      } else {
        setError(removed.error);
      }
      setRemovingId(null);
      return;
    }

    const res = await nurviaApi.removeSavedQuestion(questionId);
    if (res.success) {
      setItems((prev) => prev.filter((item) => item.questionId !== questionId));
    } else {
      setError(res.message || "Unable to remove saved question.");
    }
    setRemovingId(null);
  };

  const subjects = React.useMemo(() => {
    const set = new Set<string>();
    items.forEach((item) => {
      if (item.subject) set.add(item.subject);
    });
    return ["All", ...Array.from(set).sort()];
  }, [items]);

  const filteredItems = React.useMemo(
    () => filterLocalSavedQuestions(items, { query: searchQuery, subject: subjectFilter }),
    [items, searchQuery, subjectFilter]
  );

  return (
    <LearnerShell>
      <div className="space-y-6">
        <div className="space-y-1">
          <Badge variant="teal">Saved Questions</Badge>
          <h1 className="font-brand text-2xl sm:text-3xl font-bold text-foreground">
            Saved &amp; Flagged Questions
          </h1>
          <p className="text-xs sm:text-sm text-foreground-secondary">
            Bookmarked questions for focused rationale review and authorized practice.
          </p>
        </div>

        {storageMode === "local" && (
          <div
            role="status"
            className="rounded-xl border border-brand-teal/30 bg-brand-teal/5 p-3.5 text-xs text-foreground-secondary flex items-start gap-2.5"
          >
            <HardDrive className="w-4 h-4 text-brand-teal shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-foreground">Saved locally on this browser/device.</span>{" "}
              Your bookmarked questions are stored privately for your QuizNurse account in this browser. Opening a question remains subject to your active pathway, email verification, and subscription access rules.
            </div>
          </div>
        )}

        {notice && (
          <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
            {notice}
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">
            {error}
          </div>
        )}

        {!loading && items.length > 0 && (
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-foreground-muted absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search saved questions by keyword, subject, or topic..."
                aria-label="Search saved questions"
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-border bg-surface text-xs sm:text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-brand-teal"
              />
            </div>
            {subjects.length > 1 && (
              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                aria-label="Filter saved questions by subject"
                className="h-9 px-3 rounded-lg border border-border bg-surface text-xs sm:text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-brand-teal"
              >
                {subjects.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub === "All" ? "All Subjects" : sub}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        {loading ? (
          <p className="py-10 text-center text-sm text-foreground-secondary" aria-live="polite">
            Loading saved questions…
          </p>
        ) : items.length === 0 ? (
          <Card className="p-8 text-center space-y-3">
            <Bookmark className="w-8 h-8 text-brand-teal mx-auto" />
            <h2 className="font-brand text-lg font-bold text-foreground">No saved questions yet</h2>
            <p className="text-xs sm:text-sm text-foreground-secondary max-w-md mx-auto">
              Questions you bookmark during practice or review appear here for focused follow-up.
            </p>
            <div className="pt-2">
              <Link href="/learner/library">
                <Button size="sm" className="text-xs bg-brand-navy hover:bg-brand-navyDeep text-white dark:bg-brand-teal">
                  Browse Study Library
                </Button>
              </Link>
            </div>
          </Card>
        ) : filteredItems.length === 0 ? (
          <Card className="p-8 text-center space-y-2">
            <p className="text-sm font-semibold text-foreground">No matching saved questions</p>
            <p className="text-xs text-foreground-secondary">
              Try clearing your search query or selecting All Subjects.
            </p>
          </Card>
        ) : (
          <div className="space-y-4">
            {filteredItems.map((q) => {
              const hasExamRoute = Boolean(q.examId && q.examId.trim());
              return (
                <Card key={q.id} className="p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <Badge variant="outline">{q.subject}</Badge>
                      <span className="text-foreground-muted">{q.topic}</span>
                      <span className="text-foreground-muted">• {q.questionType}</span>
                      <span className="text-foreground-muted">
                        • Saved {new Date(q.savedAtUtc).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm font-semibold text-foreground leading-snug break-words">
                      {q.stem}
                    </p>
                    {q.notes && (
                      <p className="text-xs text-foreground-secondary italic">Note: {q.notes}</p>
                    )}
                    {!hasExamRoute && (
                      <p className="inline-flex items-center gap-1 text-[11px] text-amber-700 dark:text-amber-300">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>Source examination link is unavailable (the exam may have been moved or removed).</span>
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {hasExamRoute ? (
                      <Link href={`/exam-session?examId=${encodeURIComponent(q.examId!)}`}>
                        <Button size="sm" className="text-xs h-8 gap-1.5 bg-brand-navy hover:bg-brand-navyDeep text-white dark:bg-brand-teal">
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Open Exam</span>
                        </Button>
                      </Link>
                    ) : (
                      <Button size="sm" variant="outline" disabled className="text-xs h-8">
                        Unavailable
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={removingId === q.questionId}
                      onClick={() => void handleRemove(q.questionId)}
                      aria-label="Remove saved question"
                      className="text-xs h-8 text-rose-600 hover:text-rose-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </LearnerShell>
  );
}
