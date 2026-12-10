'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { Search, X, Loader2, AlertTriangle, ExternalLink } from 'lucide-react';
import { extractSeekItems, normalizeSearchText, type NormalizedSeekItem } from '@/lib/search/search-normalization';

export type SeekItem = NormalizedSeekItem;

interface SeekModalProps {
  isOpen?: boolean;
  open?: boolean;
  onClose: () => void;
  defaultScope?: string;
}

export function SeekModal({ isOpen: isOpenProp, open, onClose, defaultScope = 'all' }: SeekModalProps) {
  const isOpen = Boolean(isOpenProp ?? open);
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState(defaultScope);
  const [items, setItems] = useState<SeekItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const runSearch = useCallback(async (q: string, s: string) => {
    const trimmed = q.trim();
    const normalized = normalizeSearchText(trimmed);
    if (!normalized) {
      abortRef.current?.abort();
      setItems([]);
      setError(null);
      setLoading(false);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++requestSeqRef.current;

    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        fetchtype: s === 'all' ? 'absolute' : 'distinct',
        query: trimmed,
        perPage: '25',
      });
      if (s !== 'all') {
        params.set('scope', s);
      }
      const res = await fetch(`/api/seek?${params.toString()}`, {
        credentials: 'include',
        signal: controller.signal,
      });
      const data = await res.json();
      if (seq !== requestSeqRef.current) return;
      if (!res.ok) {
        setError(data?.message || 'Search failed.');
        setItems([]);
      } else {
        setItems(extractSeekItems(data, s, trimmed));
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (seq !== requestSeqRef.current) return;
      setError('Unable to reach search service.');
      setItems([]);
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!isOpen) {
      abortRef.current?.abort();
      return;
    }
    const timer = setTimeout(() => {
      void runSearch(query, scope);
    }, 250);
    return () => {
      clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [isOpen, query, scope, runSearch]);

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[220] flex items-start justify-center bg-slate-950/60 p-3 pt-6 sm:p-4 sm:pt-20 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search QuizNurse"
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-2xl max-h-[calc(100dvh-3rem)] flex-col overflow-hidden rounded-2xl border border-border bg-surface text-foreground shadow-2xl"
      >
        <div className="flex items-center gap-2.5 border-b border-border bg-[#193B42] px-3.5 py-2.5 sm:px-4 sm:py-3 text-white">
          <Search className="h-5 w-5 shrink-0 text-[#0D9488]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            aria-label="Search nursing exams, subjects, or questions"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search nursing exams, subjects, or questions..."
            className="min-w-0 flex-1 bg-transparent text-base sm:text-sm text-white placeholder:text-slate-300 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-border bg-surface-muted/70 px-3.5 py-2 sm:px-4 text-xs">
          {['all', 'exam', 'question', 'subject', 'course', 'program'].map((sc) => (
            <button
              key={sc}
              type="button"
              aria-pressed={scope === sc}
              onClick={() => setScope(sc)}
              className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 min-h-[34px] font-semibold capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal ${
                scope === sc
                  ? 'bg-[#0A6265] text-white'
                  : 'bg-surface text-foreground-secondary border border-border hover:bg-surface-muted hover:text-foreground'
              }`}
            >
              {sc}
            </button>
          ))}
        </div>

        <div className="flex-1 max-h-[min(24rem,55dvh)] overflow-y-auto p-3.5 sm:p-4" aria-live="polite">
          {loading && (
            <div className="flex items-center justify-center py-8 text-sm text-foreground-muted">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0A6265]" />
              Searching...
            </div>
          )}

          {!loading && error && (
            <div role="alert" className="flex items-center gap-2 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 text-sm text-amber-800 dark:text-amber-200">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {!loading && !error && query.trim() && items.length === 0 && (
            <p className="py-8 text-center text-sm text-foreground-muted">
              No matching {scope} records found for &ldquo;{query}&rdquo;.
            </p>
          )}

          {!loading && items.length > 0 && (
            <ul className="space-y-2">
              {items.map((item) => {
                const targetHref =
                  item.scope === 'subject'
                    ? `/exams?subject=${encodeURIComponent(item.name)}`
                    : item.scope === 'question' && item.examGuidId
                      ? `/exams?examId=${encodeURIComponent(item.examGuidId)}&q=${encodeURIComponent(item.examTitle || item.name)}`
                      : `/exams?q=${encodeURIComponent(item.code || item.name)}`;

                return (
                  <li key={`${item.scope || 'item'}-${item.guidId}`}>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        router.push(targetHref);
                      }}
                      className="flex w-full min-h-[44px] items-center justify-between rounded-xl border border-border bg-background p-3 text-left transition-colors hover:border-[#0A6265] hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
                    >
                      <div className="min-w-0 pr-3">
                        <div className="flex items-center gap-2">
                          {item.code && (
                            <span className="shrink-0 rounded bg-[#0A6265]/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#0A6265] dark:text-teal-300">
                              {item.code}
                            </span>
                          )}
                          <p className="truncate text-sm font-semibold text-foreground">{item.name}</p>
                        </div>
                        {(item.description || item.subjectName || item.programName) && (
                          <p className="truncate text-xs text-foreground-secondary">
                            {[item.programName, item.subjectName, item.description].filter(Boolean).join(' · ')}
                          </p>
                        )}
                      </div>
                      <ExternalLink className="h-4 w-4 shrink-0 text-[#0A6265] dark:text-teal-400" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

export default SeekModal;
