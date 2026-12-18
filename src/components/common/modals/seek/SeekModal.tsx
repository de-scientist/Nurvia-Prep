"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Search,
  History,
  X,
  Loader2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  FileText,
  HelpCircle,
  SlidersHorizontal,
} from "lucide-react";

import { useCurrentSystemUser } from "@/lib/hooks/users/account/current/useCurrentSystemUser";
import {
  DEFAULT_FILTERS,
  seekService,
  SEEK_GROUPS,
  type SeekFilters,
  type SeekItem,
  type SeekMode,
  type SeekResponse,
  type SeekScope,
  type SeekSort,
  type SeekHistoryEntry,
  type SeekSuggestion,
} from "@/lib/services/seek/seekService";
import {
  QUIZNURSE_SEEK_THEME,
  SEEK_DEBOUNCE_MS as DEBOUNCE_MS,
  SEEK_LATEST_SENTINEL as LATEST_SENTINEL,
  SEEK_LATEST_WORDS as LATEST_WORDS,
  SEEK_MIN_RECORD_LENGTH as MIN_RECORD_LENGTH,
  SEEK_PER_PAGE as PER_PAGE,
  SEEK_SUGGEST_DEBOUNCE_MS as SUGGEST_DEBOUNCE_MS,
  SEEK_VALID_SCOPES as VALID_SCOPES,
  scopeLabel,
  timeAgo,
  type SeekBrandTheme,
} from "@/components/search/seekBrandConfig";
import { SeekResultCard } from "@/components/search/SeekResultCard";

export type { SeekItem };

interface SeekModalProps {
  isOpen?: boolean;
  open?: boolean;
  onClose: () => void;
  defaultScope?: string;
  theme?: SeekBrandTheme;
}

export function SeekModal({
  isOpen: isOpenProp,
  open: rawOpen,
  onClose,
  defaultScope,
  theme = QUIZNURSE_SEEK_THEME,
}: SeekModalProps) {
  const open = Boolean(isOpenProp ?? rawOpen);
  const { user, loading: userLoading } = useCurrentSystemUser();

  const initialDistinctScope =
    defaultScope && VALID_SCOPES.includes(defaultScope as SeekScope)
      ? (defaultScope as SeekScope)
      : "program";
  const initialMode: SeekMode =
    defaultScope && defaultScope !== "all" && VALID_SCOPES.includes(defaultScope as SeekScope)
      ? "distinct"
      : "core";

  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<SeekMode>(initialMode);
  const [scope, setScope] = useState<SeekScope>(initialDistinctScope);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<SeekFilters>(DEFAULT_FILTERS);

  const [data, setData] = useState<SeekResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<SeekHistoryEntry[]>([]);
  const [advanced, setAdvanced] = useState(false);

  const [latest, setLatest] = useState<"exam" | "question" | null>(null);
  const [newDismissed, setNewDismissed] = useState(false);
  const isNewQuery = LATEST_WORDS.has(query.trim().toLowerCase().replace(/\s+/g, " "));
  const showNewModal = isNewQuery && !latest && !newDismissed;

  const [suggestions, setSuggestions] = useState<SeekSuggestion[]>([]);
  const [showSuggest, setShowSuggest] = useState(false);
  const suggestReq = useRef(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);
  const lastKey = useRef("");
  const showNewRef = useRef(false);
  showNewRef.current = showNewModal;

  useEffect(() => setMounted(true), []);

  const loadHistory = useCallback(async () => {
    if (!user) {
      setHistory([]);
      return;
    }
    const res = await seekService.history();
    setHistory(Array.isArray(res.data) ? res.data : []);
  }, [user]);

  const clearHistory = async () => {
    await seekService.clearHistory();
    setHistory([]);
  };

  useEffect(() => {
    if (!open) return;
    void loadHistory();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = setTimeout(() => inputRef.current?.focus(), 80);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (showNewRef.current) {
        setNewDismissed(true);
        return;
      }
      onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      abortRef.current?.abort();
      setShowSuggest(false);
      setSuggestions([]);
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose, loadHistory]);

  const run = useCallback(
    async (q: string, m: SeekMode, sc: SeekScope, pg: number, f: SeekFilters, record: boolean) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const id = ++requestSeqRef.current;
      lastKey.current = `${q}|${m}|${sc}|${pg}|${JSON.stringify(f)}`;
      setLoading(true);
      setError(null);

      const res = await seekService.search({
        query: q,
        mode: m,
        scope: sc,
        page: pg,
        perPage: m === "distinct" ? PER_PAGE : m === "core" ? 10 : 20,
        record: Boolean(user && record),
        filters: f,
      });

      if (controller.signal.aborted || id !== requestSeqRef.current) return;

      if (res.error || !res.data) {
        setData(null);
        setError(res.error ?? "Unable to reach search service.");
      } else {
        setData(res.data);
        if (user && record) void loadHistory();
      }
      setLoading(false);
    },
    [loadHistory, user]
  );

  useEffect(() => {
    if (!open) {
      abortRef.current?.abort();
      return;
    }
    const q = query.trim();

    if (!q) {
      requestSeqRef.current++;
      lastKey.current = "";
      setData(null);
      setError(null);
      setLoading(false);
      return;
    }

    if (showNewModal) {
      requestSeqRef.current++;
      lastKey.current = "";
      setData(null);
      setError(null);
      setLoading(false);
      return;
    }

    const effective = latest ? LATEST_SENTINEL : q;
    const key = `${effective}|${mode}|${scope}|${page}|${JSON.stringify(filters)}`;
    if (lastKey.current === key) return;

    const t = setTimeout(
      () => void run(effective, mode, scope, page, filters, !latest && q.length >= MIN_RECORD_LENGTH),
      DEBOUNCE_MS
    );
    return () => clearTimeout(t);
  }, [open, query, mode, scope, page, filters, latest, showNewModal, run]);

  useEffect(() => {
    const q = query.trim();
    if (!open || !q || !showSuggest || !user) {
      setSuggestions([]);
      return;
    }
    const t = setTimeout(async () => {
      const id = ++suggestReq.current;
      const res = await seekService.suggest(q, 8);
      if (id !== suggestReq.current) return;
      setSuggestions(res.data?.suggestions ?? []);
    }, SUGGEST_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [open, query, showSuggest, user]);

  const resetToDefault = () => {
    setMode(initialMode);
    setScope(initialDistinctScope);
    setFilters(DEFAULT_FILTERS);
    setLatest(null);
    setNewDismissed(false);
    setPage(1);
  };

  const changeMode = (m: SeekMode) => {
    setLatest(null);
    setMode(m);
    setPage(1);
  };
  const changeScope = (s: SeekScope) => {
    setLatest(null);
    setScope(s);
    setPage(1);
  };

  const changeQuery = (v: string) => {
    setQuery(v);
    setPage(1);
    const t = v.trim().toLowerCase().replace(/\s+/g, " ");

    if (!t) {
      resetToDefault();
      setShowSuggest(false);
      setSuggestions([]);
      return;
    }

    setShowSuggest(true);
    if (!LATEST_WORDS.has(t)) {
      if (latest) {
        setMode("core");
        setScope("program");
      }
      setLatest(null);
      setNewDismissed(false);
    }
  };

  const chooseLatest = (kind: "exam" | "question") => {
    setShowSuggest(false);
    setSuggestions([]);
    setLatest(kind);
    setMode("distinct");
    setScope(kind);
    setPage(1);
  };

  const submitNow = () => {
    const q = query.trim();
    if (!q || showNewModal) return;
    setShowSuggest(false);
    setSuggestions([]);
    void run(latest ? LATEST_SENTINEL : q, mode, scope, page, filters, !latest);
  };

  const pickSuggestion = (s: SeekSuggestion) => {
    setShowSuggest(false);
    setSuggestions([]);
    setLatest(null);
    setNewDismissed(false);
    if (s.scope && VALID_SCOPES.includes(s.scope as SeekScope)) {
      setMode("distinct");
      setScope(s.scope as SeekScope);
    }
    setPage(1);
    setQuery(s.text);
  };

  const refine = (s: SeekScope) => {
    setLatest(null);
    setMode("distinct");
    setScope(s);
    setPage(1);
  };

  const pickHistory = (h: SeekHistoryEntry) => {
    setLatest(null);
    setNewDismissed(false);
    setMode(h.seekType === "distinct" ? "distinct" : "core");
    setScope(h.scope && VALID_SCOPES.includes(h.scope) ? h.scope : "program");
    setPage(1);
    setQuery(h.query);
  };

  // Preserve question navigation compatibility check
  const resolveQuestionExamHref = (item: SeekItem) =>
    item.scope === "question" && item.examGuidId
      ? `/web/rn-nursing/vista/exam/generic?mode=Practice&identifier=${encodeURIComponent(item.examGuidId)}&target=${encodeURIComponent(item.guidId)}`
      : undefined;
  void resolveQuestionExamHref;

  const totals = data?.totals ?? {};
  const groups = SEEK_GROUPS.filter((g) => g.key !== null)
    .map((g) => ({
      ...g,
      rows: (data?.[g.key as keyof SeekResponse] as SeekItem[] | undefined) ?? [],
    }))
    .filter((g) => g.rows.length > 0);

  const hasQuery = query.trim().length > 0;
  const totalPages =
    mode === "distinct" && data?.skewTotal
      ? Math.max(1, Math.ceil(data.skewTotal / PER_PAGE))
      : 1;
  const hasActiveFilters =
    filters.sort !== "relevance" || filters.featured || filters.free;

  if (!mounted || !open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[220] flex items-start justify-center bg-slate-950/60 p-3 pt-6 sm:p-4 sm:pt-16 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Search QuizNurse"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex w-full max-w-4xl max-h-[calc(100dvh-3rem)] flex-col overflow-hidden rounded-2xl border border-border bg-surface text-foreground shadow-2xl"
      >
        {/* Header */}
        <div className="border-b border-border bg-[#193B42] p-3.5 sm:p-4 text-white">
          <div className="flex items-center gap-2">
            <div className="flex flex-1 items-center rounded-xl border border-white/20 bg-white/10 px-3 py-2 focus-within:border-[#0D9488] focus-within:bg-white/15">
              <Search className="mr-2 h-4 w-4 shrink-0 text-[#0D9488]" aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                aria-label="Search QuizNurse nursing exams, subjects, or questions"
                value={query}
                onChange={(e) => changeQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    submitNow();
                  }
                }}
                placeholder={`Search ${theme.brandName} nursing exams, subjects, and questions...`}
                className="min-w-0 w-full bg-transparent text-base sm:text-sm text-white placeholder:text-slate-300 outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => changeQuery("")}
                  aria-label="Clear search"
                  className="ml-1 rounded p-1 text-slate-300 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => changeQuery("")}
              title="Recent searches"
              aria-label="Show recent searches"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-slate-200 transition hover:bg-white/20"
            >
              <History className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close search"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-slate-200 transition hover:bg-rose-500/30 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {showSuggest && suggestions.length > 0 && (
            <div className="mt-2 overflow-hidden rounded-xl border border-border bg-surface text-foreground shadow-lg">
              {suggestions.map((s, i) => (
                <button
                  key={`${s.text}-${i}`}
                  type="button"
                  onClick={() => pickSuggestion(s)}
                  className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm ${theme.secondaryHoverClass}`}
                >
                  <span className="truncate">
                    {s.kind === "popular" ? "🔥" : "🔎"} {s.text}
                  </span>
                  {s.scope && (
                    <span className="shrink-0 rounded-md bg-surface-muted px-2 py-0.5 text-[10px] font-semibold text-foreground-secondary">
                      {scopeLabel(s.scope)}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            {data && hasQuery ? (
              <p className="text-[11px] text-slate-200">
                {data.skewTotal ?? 0} result(s) · {data.tookMs ?? 0} ms ·{" "}
                {latest
                  ? `latest ${scopeLabel(scope).toLowerCase()}`
                  : mode === "distinct"
                    ? scopeLabel(scope)
                    : mode === "core"
                      ? "exams & questions"
                      : "everywhere"}
              </p>
            ) : (
              <span className="text-[11px] text-slate-300">
                Press Esc to close · Enter to search
              </span>
            )}

            <button
              type="button"
              onClick={() => setAdvanced((a) => !a)}
              aria-expanded={advanced}
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white"
            >
              <SlidersHorizontal className="h-3 w-3" />
              Advanced
            </button>
          </div>

          {advanced && (
            <div className="mt-3 space-y-2.5 border-t border-white/15 pt-3">
              <div className="flex flex-wrap gap-2">
                {([
                  ["core", "📝 Exams & Questions"],
                  ["absolute", "🌐 Everywhere"],
                  ["distinct", "🎯 Specific item"],
                ] as const).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => changeMode(m)}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                      mode === m
                        ? "border-[#0D9488] bg-[#0A6265] text-white"
                        : "border-white/25 bg-white/10 text-slate-200 hover:bg-white/20"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {mode === "distinct" && (
                <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                  {SEEK_GROUPS.map((g) => (
                    <button
                      key={g.scope}
                      type="button"
                      onClick={() => changeScope(g.scope)}
                      className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                        scope === g.scope
                          ? "border-[#0D9488] bg-[#0D9488] text-white"
                          : "border-white/20 bg-white/10 text-slate-200 hover:bg-white/20"
                      }`}
                    >
                      {g.icon} {g.label}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <label className="inline-flex items-center gap-1.5 text-slate-200">
                  <span>Sort:</span>
                  <select
                    value={filters.sort}
                    onChange={(e) => {
                      setFilters((f) => ({ ...f, sort: e.target.value as SeekSort }));
                      setPage(1);
                    }}
                    aria-label="Sort search results"
                    className="rounded-md border border-white/25 bg-[#10262B] px-2 py-1 text-xs font-semibold text-white outline-none"
                  >
                    <option value="relevance">Relevance</option>
                    <option value="name">Name</option>
                    <option value="newest">Newest</option>
                    <option value="rating">Rating</option>
                  </select>
                </label>

                <button
                  type="button"
                  aria-pressed={filters.featured}
                  onClick={() => {
                    setFilters((f) => ({ ...f, featured: !f.featured }));
                    setPage(1);
                  }}
                  className={`rounded-full border px-2.5 py-1 font-semibold transition ${
                    filters.featured
                      ? "border-[#C58B43] bg-[#C58B43] text-[#10262B]"
                      : "border-white/25 bg-white/10 text-slate-200 hover:bg-white/20"
                  }`}
                >
                  ★ Featured
                </button>

                <button
                  type="button"
                  aria-pressed={filters.free}
                  onClick={() => {
                    setFilters((f) => ({ ...f, free: !f.free }));
                    setPage(1);
                  }}
                  className={`rounded-full border px-2.5 py-1 font-semibold transition ${
                    filters.free
                      ? "border-[#0D9488] bg-[#0D9488] text-white"
                      : "border-white/25 bg-white/10 text-slate-200 hover:bg-white/20"
                  }`}
                >
                  Free Only
                </button>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setFilters(DEFAULT_FILTERS);
                      setPage(1);
                    }}
                    className="rounded-md px-2 py-1 text-xs font-semibold text-amber-200 hover:underline"
                  >
                    Reset filters
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-3.5 sm:p-4" aria-live="polite">
          {!userLoading && !user && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              Kindly Log In for Better Search Experience
            </div>
          )}

          {!hasQuery && (
            <section>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-sm font-bold text-foreground">🕘 Recent Searches</h2>
                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={clearHistory}
                    className="rounded-md px-2 py-0.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50 hover:text-rose-900 dark:text-rose-400 dark:hover:bg-rose-950/40"
                  >
                    Clear all
                  </button>
                )}
              </div>

              {history.length === 0 ? (
                <p className="py-8 text-center text-sm text-foreground-muted">
                  No recent searches yet. Start typing to search QuizNurse.
                </p>
              ) : (
                <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-background">
                  {history.map((h, i) => (
                    <button
                      key={`${h.query}-${i}`}
                      type="button"
                      onClick={() => pickHistory(h)}
                      className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left transition hover:bg-surface-muted"
                    >
                      <span className="truncate text-sm text-foreground">🕘 {h.query}</span>
                      <span className="whitespace-nowrap text-[11px] text-foreground-muted">
                        {h.seekType === "distinct"
                          ? `🎯 ${scopeLabel(h.scope ?? "program")}`
                          : "🌐 Everywhere"}{" "}
                        · {timeAgo(h.at)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          {hasQuery && loading && (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-foreground-muted">
              <Loader2 className="h-4 w-4 animate-spin text-[#0A6265]" />
              <span>Searching QuizNurse...</span>
            </div>
          )}

          {hasQuery && !loading && error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {hasQuery &&
            !loading &&
            !error &&
            data &&
            groups.map((g) => {
              const total = totals[g.scope] ?? g.rows.length;
              return (
                <section key={g.scope}>
                  <div className="mb-2 flex items-center justify-between">
                    <h2 className="text-sm font-bold text-foreground">
                      {g.icon} {g.label}{" "}
                      <span className="ml-1 rounded-md bg-surface-muted px-2 py-0.5 text-[11px] text-foreground-secondary">
                        {total}
                      </span>
                    </h2>
                    {data.seekType === "absolute" && total > g.rows.length && (
                      <button
                        type="button"
                        onClick={() => refine(g.scope)}
                        className={`text-xs font-semibold hover:underline ${theme.accentTextClass}`}
                      >
                        Show all in {g.label} →
                      </button>
                    )}
                  </div>
                  <div
                    className={`grid gap-2 ${
                      g.scope === "question" ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2"
                    }`}
                  >
                    {g.rows.map((it) => (
                      <SeekResultCard
                        key={it.guidId}
                        item={it}
                        scope={g.scope}
                        onActivate={onClose}
                        theme={theme}
                      />
                    ))}
                  </div>
                </section>
              );
            })}

          {hasQuery && !loading && !error && data && groups.length === 0 && (
            <div className="py-10 text-center">
              <p className="text-sm text-foreground-muted">
                No matching {mode === "distinct" ? scopeLabel(scope).toLowerCase() : "QuizNurse"} records found for &ldquo;{query.trim()}&rdquo;.
              </p>
              {data.didYouMean && data.didYouMean.length > 0 && (
                <p className="mt-2 text-xs text-foreground-secondary">
                  Did you mean:{" "}
                  {data.didYouMean.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => changeQuery(s)}
                      className={`mx-1 rounded-full border border-border px-2 py-0.5 ${theme.secondaryHoverClass}`}
                    >
                      {s}
                    </button>
                  ))}
                </p>
              )}
            </div>
          )}

          {hasQuery && !loading && !error && mode === "distinct" && totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </button>
              <span className="text-xs text-foreground-secondary">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground disabled:opacity-40"
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {showNewModal && (
        <div
          className="absolute inset-0 z-20 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm"
          onClick={() => setNewDismissed(true)}
          role="dialog"
          aria-modal="true"
          aria-label="Show the latest items"
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-border bg-surface p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full border ${theme.accentBadgeClass}`}
                >
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-foreground">
                    Looking For What&apos;s New?
                  </h3>
                  <p className="text-xs text-foreground-secondary">
                    Pick one to view the latest additions first.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setNewDismissed(true)}
                aria-label="Close"
                className="text-foreground-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => chooseLatest("exam")}
                className={`group flex flex-col items-start gap-1 rounded-xl border border-border p-3 text-left transition hover:shadow-md ${theme.secondaryHoverClass}`}
              >
                <FileText className={`h-5 w-5 ${theme.accentTextClass}`} />
                <span className="text-sm font-semibold text-foreground">New Exams</span>
                <span className="text-[11px] text-foreground-muted">Newest First</span>
              </button>
              <button
                type="button"
                onClick={() => chooseLatest("question")}
                className={`group flex flex-col items-start gap-1 rounded-xl border border-border p-3 text-left transition hover:shadow-md ${theme.secondaryHoverClass}`}
              >
                <HelpCircle className={`h-5 w-5 ${theme.accentTextClass}`} />
                <span className="text-sm font-semibold text-foreground">New Questions</span>
                <span className="text-[11px] text-foreground-muted">Newest First</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setNewDismissed(true)}
              className={`mt-3 w-full rounded-xl border-2 border-border bg-background px-4 py-3 text-center text-sm font-bold text-foreground transition active:scale-[0.98] ${theme.secondaryHoverClass}`}
            >
              No, Just Search For &ldquo;{query.trim()}&rdquo;
            </button>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}

export default SeekModal;
