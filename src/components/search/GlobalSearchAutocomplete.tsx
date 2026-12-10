"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Search, Loader2, ArrowRight, X } from "lucide-react";
import type { GlobalSearchResultItemDto } from "@/lib/api-types";
import { cn } from "@/lib/utils";

const TYPE_GROUP_LABELS: Record<string, string> = {
  pathway: "Exam Pathways",
  subject: "Nursing Subjects",
  topic: "Topic Study Guides",
  public_question: "Public Practice Questions",
  study_set: "Practice Exam Sets",
  care_plan: "Care Plans",
  lecture: "Mark K. Lectures",
  study_guide: "Study Guides",
};

function HighlightMatch({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return <>{text}</>;
  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + q.length);
  const after = text.slice(idx + q.length);
  return (
    <>
      {before}
      <mark className="rounded bg-brand-teal/20 px-0.5 font-semibold text-foreground">
        {match}
      </mark>
      {after}
    </>
  );
}

interface GlobalSearchAutocompleteProps {
  placeholder?: string;
  initialQuery?: string;
  className?: string;
  label?: string;
}

export function GlobalSearchAutocomplete({
  placeholder = "Search nursing topics, conditions, medications, or exam codes (e.g. hyperkalemia, digoxin, D444)...",
  initialQuery = "",
  className = "",
  label = "Search QuizNurse nursing exams, topics, and practice questions",
}: GlobalSearchAutocompleteProps) {
  const router = useRouter();
  const [query, setQuery] = React.useState(initialQuery);
  const [suggestions, setSuggestions] = React.useState<GlobalSearchResultItemDto[]>([]);
  const [open, setOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [activeIndex, setActiveIndex] = React.useState(-1);

  const containerRef = React.useRef<HTMLDivElement>(null);
  const abortRef = React.useRef<AbortController | null>(null);
  const seqRef = React.useRef(0);
  const listboxId = React.useId();

  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  React.useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      abortRef.current?.abort();
      setSuggestions([]);
      setLoading(false);
      setError(null);
      setActiveIndex(-1);
      return;
    }

    const timer = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const seq = ++seqRef.current;

      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/search/suggestions?q=${encodeURIComponent(trimmed)}&limit=10`,
          { signal: controller.signal }
        );
        const data = await res.json();
        if (seq !== seqRef.current) return;
        if (!res.ok) {
          setError(data?.message || "Unable to load suggestions.");
          setSuggestions([]);
        } else {
          setSuggestions(Array.isArray(data.suggestions) ? data.suggestions : []);
          setActiveIndex(-1);
          setOpen(true);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (seq !== seqRef.current) return;
        setError("Search service temporarily unavailable.");
        setSuggestions([]);
      } finally {
        if (seq === seqRef.current) {
          setLoading(false);
        }
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [query]);

  const navigateTo = (url: string) => {
    setOpen(false);
    router.push(url);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeIndex >= 0 && suggestions[activeIndex]) {
      navigateTo(suggestions[activeIndex].url);
      return;
    }
    const trimmed = query.trim();
    if (trimmed) {
      navigateTo(`/search?q=${encodeURIComponent(trimmed)}`);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
      return;
    }
    if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp") && suggestions.length > 0) {
      setOpen(true);
      setActiveIndex(0);
      e.preventDefault();
      return;
    }
    if (e.key === "ArrowDown" && suggestions.length > 0) {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === "ArrowUp" && suggestions.length > 0) {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    }
  };

  // Group suggestions while keeping flat index for keyboard navigation
  const groupedEntries = React.useMemo(() => {
    const groups: Array<{ label: string; items: Array<{ item: GlobalSearchResultItemDto; flatIndex: number }> }> = [];
    const groupMap = new Map<string, Array<{ item: GlobalSearchResultItemDto; flatIndex: number }>>();

    suggestions.forEach((item, flatIndex) => {
      const label = TYPE_GROUP_LABELS[item.type] || "Resources";
      if (!groupMap.has(label)) {
        const arr: Array<{ item: GlobalSearchResultItemDto; flatIndex: number }> = [];
        groupMap.set(label, arr);
        groups.push({ label, items: arr });
      }
      groupMap.get(label)!.push({ item, flatIndex });
    });

    return groups;
  }, [suggestions]);

  return (
    <div ref={containerRef} className={cn("relative w-full", className)}>
      <form onSubmit={handleSubmit} role="search" aria-label={label}>
        <label htmlFor="quiznurse-global-autocomplete" className="sr-only">
          {label}
        </label>
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-4 h-4 w-4 text-foreground-muted" />
          <input
            id="quiznurse-global-autocomplete"
            type="search"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={listboxId}
            aria-activedescendant={
              activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined
            }
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (e.target.value.trim().length >= 2) setOpen(true);
            }}
            onFocus={() => {
              if (suggestions.length > 0) setOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className="w-full rounded-2xl border border-border bg-surface py-3.5 pl-11 pr-24 text-sm text-foreground shadow-xs placeholder:text-foreground-muted focus:border-brand-teal focus:outline-none focus:ring-2 focus:ring-brand-teal/20"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setSuggestions([]);
                setOpen(false);
              }}
              aria-label="Clear search"
              className="absolute right-20 rounded-lg p-1 text-foreground-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="submit"
            className="absolute right-2 rounded-xl bg-brand-teal px-3.5 py-1.5 text-xs font-bold text-white hover:bg-brand-teal/90 transition-colors"
          >
            Search
          </button>
        </div>
      </form>

      {open && query.trim().length >= 2 && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Search suggestions"
          className="absolute left-0 right-0 z-50 mt-2 max-h-96 overflow-y-auto rounded-2xl border border-border bg-surface p-2 shadow-xl"
        >
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-6 text-xs text-foreground-muted">
              <Loader2 className="h-4 w-4 animate-spin text-brand-teal" />
              Searching QuizNurse resources...
            </div>
          ) : error ? (
            <div className="px-4 py-4 text-xs text-rose-600">{error}</div>
          ) : suggestions.length === 0 ? (
            <div className="px-4 py-5 text-center text-xs text-foreground-secondary">
              No matching nursing topics, questions, or exam sets found for &ldquo;{query.trim()}&rdquo;.
            </div>
          ) : (
            <div className="space-y-2">
              {groupedEntries.map((group) => (
                <div key={group.label}>
                  <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-foreground-muted">
                    {group.label}
                  </p>
                  {group.items.map(({ item, flatIndex }) => {
                    const isActive = flatIndex === activeIndex;
                    return (
                      <button
                        key={item.id}
                        id={`${listboxId}-opt-${flatIndex}`}
                        role="option"
                        aria-selected={isActive}
                        type="button"
                        onClick={() => navigateTo(item.url)}
                        onMouseEnter={() => setActiveIndex(flatIndex)}
                        className={cn(
                          "w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors",
                          isActive
                            ? "bg-brand-teal/10 text-foreground"
                            : "hover:bg-surface-muted/70 text-foreground"
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">
                            <HighlightMatch text={item.title} query={query} />
                          </p>
                          <p className="truncate text-xs text-foreground-secondary">
                            {item.category}
                          </p>
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-foreground-muted" />
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
