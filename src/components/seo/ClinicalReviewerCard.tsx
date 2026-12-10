import Link from "next/link";
import { ShieldCheck, Calendar, ExternalLink, BookOpen } from "lucide-react";

export interface ClinicalReference {
  title: string;
  source: string;
  url?: string;
}

export interface ClinicalReviewerCardProps {
  reviewStatus?: string;
  reviewedBy?: string;
  publishedDate?: string;
  updatedDate?: string;
  reviewedDate?: string;
  references?: ReadonlyArray<ClinicalReference>;
  className?: string;
}

export function ClinicalReviewerCard({
  reviewStatus = "Editorial Review Completed (Academic Study Resource)",
  reviewedBy = "QuizNurse Nursing Editorial Team",
  publishedDate,
  updatedDate,
  reviewedDate,
  references = [],
  className = "",
}: ClinicalReviewerCardProps) {
  return (
    <aside
      aria-label="Editorial Review and Clinical References"
      className={`rounded-2xl border border-border bg-surface p-5 sm:p-6 space-y-4 ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-teal/10 text-brand-teal">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-brand-teal">
              Editorial &amp; Clinical Transparency
            </p>
            <h2 className="text-sm font-bold text-foreground mt-0.5">{reviewedBy}</h2>
            <p className="text-xs text-foreground-secondary mt-0.5">{reviewStatus}</p>
          </div>
        </div>
        <Link
          href="/editorial-policy"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-teal hover:underline"
        >
          Editorial Methodology
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>

      {(publishedDate || updatedDate || reviewedDate) && (
        <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-border/70 pt-3 text-xs text-foreground-secondary">
          {publishedDate && (
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-foreground-muted" />
              <span>Originally published: {publishedDate}</span>
            </span>
          )}
          {updatedDate && (
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-foreground-muted" />
              <span>Last editorially updated: {updatedDate}</span>
            </span>
          )}
          {reviewedDate && (
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-foreground-muted" />
              <span>Last clinically reviewed: {reviewedDate}</span>
            </span>
          )}
        </div>
      )}

      {references.length > 0 && (
        <div className="border-t border-border/70 pt-3 space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <BookOpen className="h-3.5 w-3.5 text-brand-teal" />
            Authoritative References
          </p>
          <ul className="space-y-1.5 text-xs text-foreground-secondary">
            {references.map((ref, idx) => (
              <li key={`${ref.source}-${idx}`} className="flex items-start gap-2">
                <span className="text-foreground-muted font-mono">[{idx + 1}]</span>
                <span>
                  <span className="font-semibold text-foreground">{ref.source}:</span>{" "}
                  {ref.url ? (
                    <a
                      href={ref.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-brand-teal hover:underline"
                    >
                      {ref.title}
                    </a>
                  ) : (
                    ref.title
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="border-t border-border/70 pt-3 text-[11px] leading-relaxed text-foreground-muted">
        Educational disclaimer: QuizNurse study materials are intended for nursing examination
        preparation and academic review only. They do not replace clinical judgment, licensed
        healthcare provider orders, or institutional protocols.
      </p>
    </aside>
  );
}
