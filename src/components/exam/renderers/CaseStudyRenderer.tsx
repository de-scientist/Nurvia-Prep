"use client";

import * as React from "react";
import { QuestionRendererProps } from "./types";
import { cn } from "@/lib/utils";
import { ClipboardList, FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { RichQuestionContent } from "@/components/exam/RichQuestionContent";
import { SingleChoiceRenderer } from "./SingleChoiceRenderer";
import { ReviewRationaleBox } from "./ReviewRationaleBox";
import { normalizeExhibits } from "@/lib/content/case-study-normalizer";

export interface CaseStudyRendererProps extends QuestionRendererProps {
  children?: React.ReactNode;
  /** When true, suppresses duplicate left-hand exhibit panel (e.g. in grouped All-In-One view) */
  suppressCaseContext?: boolean;
}

/**
 * Unfolding Case Study & CaseBased* Clinical Scenario wrapper.
 * Renders normalized `question.exhibits` and `question.metaStem`
 * in a sticky left/top chart viewer alongside the active question-type renderer.
 *
 * Guarantees:
 * - Normalizes exhibits to prevent duplicate tabs for identical exhibit references.
 * - Preserves genuinely distinct exhibits, including distinct notes with identical titles.
 * - Preserves original exhibit ordering and active tab switching.
 * - Preserves active tab when navigating across questions within the same case study.
 * - Never fabricates hardcoded clinical notes, vitals, or lab values.
 */
export function CaseStudyRenderer(props: CaseStudyRendererProps) {
  const {
    question,
    value,
    isReview = false,
    hideRationaleBox = false,
    suppressCaseContext = false,
    children,
  } = props;

  const exhibits = React.useMemo(
    () =>
      normalizeExhibits(
        (question.exhibits ?? []).filter(
          (ex) => Boolean(ex.content?.trim() || ex.title?.trim())
        )
      ),
    [question.exhibits]
  );

  const caseId =
    question.caseStudyId ||
    (question as any).caseId ||
    (question.metaStem ? question.metaStem.trim().slice(0, 100) : null) ||
    question.id;
  const prevCaseRef = React.useRef(caseId);

  const [activeIndex, setActiveIndex] = React.useState(0);

  React.useEffect(() => {
    // Only reset active exhibit tab when switching to a DIFFERENT case study
    if (prevCaseRef.current !== caseId) {
      prevCaseRef.current = caseId;
      setActiveIndex(0);
    } else if (activeIndex >= exhibits.length && exhibits.length > 0) {
      setActiveIndex(0);
    }
  }, [caseId, exhibits.length, activeIndex]);

  const activeExhibit = exhibits[activeIndex] ?? exhibits[0];
  const hasExhibits = !suppressCaseContext && exhibits.length > 0;
  const cleanMetaStem =
    question.metaStem &&
    question.metaStem.trim() !== "" &&
    question.metaStem.trim() !== question.stem?.trim() &&
    !/^(celldataabsent|casebaseddata|casestudydata)$/i.test(
      question.metaStem.replace(/<[^>]+>/g, "").trim()
    )
      ? question.metaStem.trim()
      : null;

  const innerContent = children ?? (
    <SingleChoiceRenderer {...props} hideRationaleBox />
  );

  return (
    <div className="space-y-3">
      <div className={cn("grid grid-cols-1 gap-3 min-w-0", hasExhibits && "lg:grid-cols-12")}>
        {hasExhibits && (
          <div className="lg:col-span-5 min-w-0 space-y-2">
            <div
              data-testid="clinical-case-exhibits"
              className="rounded-md border border-border bg-surface overflow-hidden shadow-xs"
            >
              <div className="bg-surface-muted/80 border-b border-border px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-[11px] font-bold text-foreground flex items-center gap-1.5">
                  <ClipboardList className="w-3.5 h-3.5 shrink-0 text-brand-teal" /> Clinical Case Exhibits
                </span>
                <Badge variant="outline" className="text-[10px] rounded px-1.5 py-0 shrink-0">
                  {exhibits.length} Exhibit{exhibits.length > 1 ? "s" : ""}
                </Badge>
              </div>

              <div
                role="tablist"
                aria-label="Clinical case exhibits"
                className="flex flex-nowrap border-b border-border text-[11px] font-semibold overflow-x-auto no-scrollbar bg-surface-muted/30"
              >
                {exhibits.map((ex, idx) => {
                  const tabKey = ex.id ? `exhibit-id-${ex.id}` : `exhibit-idx-${idx}`;
                  const isActive = activeIndex === idx;
                  return (
                    <button
                      key={tabKey}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveIndex(idx)}
                      className={cn(
                        "px-2.5 py-2 sm:py-1.5 min-h-[44px] sm:min-h-0 flex items-center gap-1 border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal/50",
                        isActive
                          ? "border-brand-teal text-brand-teal bg-surface font-bold"
                          : "border-transparent text-foreground-secondary hover:text-foreground hover:bg-surface/60"
                      )}
                    >
                      <FileText className="w-3 h-3 shrink-0" />
                      <span>{ex.title || `Exhibit ${idx + 1}`}</span>
                    </button>
                  );
                })}
              </div>

              <div
                role="tabpanel"
                className="p-2.5 sm:p-3 text-xs leading-relaxed bg-background/60 min-h-[100px] min-w-0 text-foreground-secondary space-y-2"
              >
                {activeExhibit ? (
                  <RichQuestionContent content={activeExhibit.content} />
                ) : null}
              </div>
            </div>
          </div>
        )}

        <div className={cn(hasExhibits ? "lg:col-span-7" : "w-full", "min-w-0 space-y-3")}>
          {cleanMetaStem && (
            <RichQuestionContent
              content={cleanMetaStem}
              as="div"
              data-testid="meta-question-instruction"
              className="text-xs sm:text-sm italic font-medium text-[#1D4ED8] dark:text-blue-300 leading-snug"
            />
          )}
          {innerContent}
        </div>
      </div>

      {isReview && !hideRationaleBox && (
        <ReviewRationaleBox
          question={question}
          value={value}
          onAskTutor={props.onAskTutor}
          canAskTutor={props.canAskTutor}
        />
      )}
    </div>
  );
}
