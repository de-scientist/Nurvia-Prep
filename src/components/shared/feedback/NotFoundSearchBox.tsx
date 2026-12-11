"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, Search, X } from "lucide-react";
import type { GlobalSearchResponseDto, GlobalSearchResultItemDto } from "@/lib/api-types";
import { normalizeSearchText } from "@/lib/search/search-normalization";

const QUICK_SEARCH_TOPICS = [
  "Pharmacology",
  "Prioritization",
  "Fluid and Electrolytes",
  "Dosage Calculations",
] as const;

export function NotFoundSearchBox() {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<GlobalSearchResultItemDto[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [hasSearched, setHasSearched] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [activeIndex, setActiveIndex] = React.useState(-1);
  const [isOpen, setIsOpen] = React.useState(false);

  const listboxId = React.useId();
  const inputId = React.useId();
  const abortRef = React.useRef<AbortController | null>(null);
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  React.useEffect(() => {
    const normalized = normalizeSearchText(query);
    if (!normalized) {
      abortRef.current?.abort();
      setResults([]);
      setHasSearched(false);
      setError(null);
      setLoading(false);
      setActiveIndex(-1);
      setIsOpen(false);
      return;
    }

    const timer = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/search/global?q=${encodeURIComponent(query.trim())}`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          throw new Error("Search unavailable");
        }
        const payload = (await res.json()) as {
          success?: boolean;
          data?: GlobalSearchResponseDto;
        };
        const items = payload?.data?.items ?? [];
        setResults(items.slice(0, 6));
        setHasSearched(true);
        setActiveIndex(-1);
        setIsOpen(true);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError("Search is temporarily unavailable. Try browsing the pathways below.");
        setResults([]);
        setHasSearched(true);
        setIsOpen(true);
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [query]);

  const navigateToSearchPage = (searchText: string) => {
    const trimmed = searchText.trim();
    if (!trimmed) return;
    setIsOpen(false);
    router.push(`/search?q=${encodeURIComponent(trimmed)}&type=all`);
  };

  const navigateToResult = (item: GlobalSearchResultItemDto) => {
    setIsOpen(false);
    router.push(item.url || `/search?q=${encodeURIComponent(query.trim())}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeIndex >= 0 && results[activeIndex]) {
      navigateToResult(results[activeIndex]);
      return;
    }
    navigateToSearchPage(query);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen && results.length > 0 && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      setIsOpen(true);
    }

    if (e.key === "ArrowDown") {
      if (results.length === 0) return;
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      if (results.length === 0) return;
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
    } else if (e.key === "Escape") {
      setIsOpen(false);
      setActiveIndex(-1);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full max-w-2xl">
      <form onSubmit={handleSubmit} role="search" aria-label="Search QuizNurse">
        <label
          htmlFor={inputId}
          className="mb-1.5 block text-xs font-semibold text-[#193B42] dark:text-slate-200"
        >
          Search QuizNurse exams, exam codes, subjects, or study guides
        </label>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex min-w-0 flex-1 items-center rounded-lg border border-[#D6E9E3] bg-white shadow-xs focus-within:border-[#0A6265] focus-within:ring-2 focus-within:ring-[#0A6265]/25 dark:border-slate-700 dark:bg-slate-900">
            <Search
              className="ml-3 h-4 w-4 shrink-0 text-[#0A6265] dark:text-teal-400"
              aria-hidden="true"
            />
            <input
              id={inputId}
              type="text"
              role="combobox"
              aria-expanded={isOpen}
              aria-controls={listboxId}
              aria-autocomplete="list"
              aria-activedescendant={
                activeIndex >= 0 && results[activeIndex]
                  ? `${listboxId}-opt-${activeIndex}`
                  : undefined
              }
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => {
                if (results.length > 0 || hasSearched) setIsOpen(true);
              }}
              onKeyDown={handleKeyDown}
              placeholder="Search exam codes (e.g. D444), Pharmacology, RN, LPN..."
              className="min-h-[44px] w-full min-w-0 bg-transparent px-3 py-2 text-sm text-[#193B42] placeholder:text-[#193B42]/55 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-400"
            />
            {loading && (
              <Loader2
                className="mr-2.5 h-4 w-4 shrink-0 animate-spin text-[#0A6265]"
                aria-label="Searching"
              />
            )}
            {query && !loading && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setResults([]);
                  setHasSearched(false);
                  setIsOpen(false);
                }}
                aria-label="Clear search query"
                className="mr-1.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#193B42]/60 hover:bg-[#F1F6F4] hover:text-[#193B42] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <button
            type="submit"
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#0A6265] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#084e51] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265] focus-visible:ring-offset-2"
          >
            <span>Search</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </form>

      {/* Quick topic suggestions */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
        <span className="font-medium text-[#193B42]/70 dark:text-slate-400">Try:</span>
        {QUICK_SEARCH_TOPICS.map((topic) => (
          <button
            key={topic}
            type="button"
            onClick={() => setQuery(topic)}
            className="rounded-md border border-[#D6E9E3] bg-white px-2.5 py-1 text-xs font-medium text-[#193B42] transition-colors hover:border-[#0A6265] hover:bg-[#F1F6F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {topic}
          </button>
        ))}
      </div>

      {/* Accessible Suggestions Popover */}
      {isOpen && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Search suggestions"
          className="absolute left-0 right-0 z-30 mt-2 max-h-80 overflow-y-auto rounded-lg border border-[#D6E9E3] bg-white p-2 shadow-lg dark:border-slate-700 dark:bg-slate-900"
        >
          {error ? (
            <p role="status" className="px-3 py-3 text-xs text-[#193B42]/80 dark:text-slate-300">
              {error}
            </p>
          ) : results.length > 0 ? (
            <ul className="space-y-1">
              {results.map((item, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <li key={item.id} role="presentation">
                    <button
                      id={`${listboxId}-opt-${idx}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => navigateToResult(item)}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className={`flex w-full min-h-[44px] items-center justify-between gap-3 rounded-md px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265] ${
                        isSelected
                          ? "bg-[#D6E9E3]/60 text-[#193B42] dark:bg-teal-950/60 dark:text-white"
                          : "hover:bg-[#F1F6F4] dark:hover:bg-slate-800"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-[#193B42] dark:text-slate-100">
                            {item.title}
                          </span>
                          {item.badge && (
                            <span className="shrink-0 rounded bg-[#F5EDE2] px-1.5 py-0.5 text-[10px] font-semibold text-[#193B42]">
                              {item.badge}
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-[#193B42]/70 dark:text-slate-400">
                          {item.category}
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-[#0A6265] dark:text-teal-400" />
                    </button>
                  </li>
                );
              })}
              <li className="border-t border-[#D6E9E3]/70 pt-1 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => navigateToSearchPage(query)}
                  className="flex w-full min-h-[40px] items-center justify-between rounded-md px-3 py-1.5 text-xs font-semibold text-[#0A6265] hover:bg-[#F1F6F4] dark:text-teal-300 dark:hover:bg-slate-800"
                >
                  <span>View all results for &ldquo;{query.trim()}&rdquo;</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </li>
            </ul>
          ) : hasSearched && !loading ? (
            <div className="px-3 py-3 text-xs text-[#193B42]/80 dark:text-slate-300 space-y-1.5">
              <p className="font-semibold">
                No direct matches found for &ldquo;{query.trim()}&rdquo;.
              </p>
              <p className="text-[#193B42]/70 dark:text-slate-400">
                Try searching by subject (e.g., Pharmacology, Med-Surg), pathway (RN, LPN), or browse the pathways below.
              </p>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
