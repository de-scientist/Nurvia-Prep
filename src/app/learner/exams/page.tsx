"use client";

import * as React from "react";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { LearnerShell } from "@/components/layout/learner-shell";
import { StudyLibraryView } from "@/components/study/study-library-view";
import { formatPathwayShortLabel } from "@/lib/study-library/curriculum-consolidation";

function LearnerExamsContent() {
  const searchParams = useSearchParams();
  const track = searchParams?.get("track") || "RN";
  const category = searchParams?.get("category") || "";

  const trackTitles: Record<string, { title: string; subtitle: string }> = {
    All: {
      title: "All Nursing & Clinical Examination Tracks",
      subtitle: "Complete published catalogue across RN, LPN, Exit Predictors, and Dosage Math.",
    },
    RN: {
      title: "RN Nursing Exams",
      subtitle: "Comprehensive ATI proctored, HESI specialty, and semester course exams for RN students.",
    },
    PN_LPN: {
      title: "LPN Nursing Exams",
      subtitle: "Focused ATI Practical exams, HESI PN benchmarks, and core skills assessments.",
    },
    RN_Exit: {
      title: "RN Exit & NCLEX Predictor Exams",
      subtitle: "High-stakes benchmark simulations for ATI Comprehensive Predictor and HESI Exit assessments.",
    },
    PN_Exit: {
      title: "LPN Exit & Benchmark Predictor Exams",
      subtitle: "Predictive exit examinations assessing readiness for LPN NCLEX.",
    },
    HESI_A2: {
      title: "HESI A2 Admission Assessment Exams",
      subtitle: "Admission preparation across Anatomy & Physiology, Biology, Math, Grammar, Reading Comprehension, and Vocabulary.",
    },
    ATI_TEAS: {
      title: "ATI TEAS 7 Admission Exams",
      subtitle: "Pre-nursing entrance preparation across Science, Reading Comprehension, Mathematics, English, and Comprehensive TEAS practice.",
    },
    NursingMath: {
      title: "Nursing Math & Dosage Calculation Exams",
      subtitle: "Targeted clinical math, dimensional analysis, and IV drip-rate assessments.",
    },
  };

  const currentTrackInfo = trackTitles[track] || trackTitles.RN;

  return (
    <StudyLibraryView
      initialTrack={track}
      initialCategory={category}
      trackHeader={{
        badge: `Pathway Track: ${formatPathwayShortLabel(track)}`,
        categoryBadge: category || undefined,
        title: currentTrackInfo.title,
        subtitle: currentTrackInfo.subtitle,
      }}
    />
  );
}

export default function LearnerExamsPage() {
  return (
    <LearnerShell>
      <Suspense fallback={<div className="p-8 text-center text-xs text-foreground-muted">Loading exam track...</div>}>
        <LearnerExamsContent />
      </Suspense>
    </LearnerShell>
  );
}
