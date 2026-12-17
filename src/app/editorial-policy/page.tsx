import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/layout/public-shell";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import {
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
} from "@/lib/seo/quiznurse-seo";
import { JsonLdScript } from "@/components/seo/JsonLdScript";
import { EditorialReviewJsonLd } from "@/components/seo/EditorialReviewJsonLd";
import { LearnerDashboardCta } from "@/components/shared/LearnerDashboardCta";

const pageTitle = "Editorial Policy & Clinical Review Methodology";
const pageDescription =
  "Learn how QuizNurse develops, reviews, updates, and references nursing practice questions, study guides, and clinical rationales for RN and LPN exam preparation.";

export const metadata: Metadata = buildPageMetadata({
  title: pageTitle,
  description: pageDescription,
  path: "/editorial-policy",
  keywords: [
    "QuizNurse editorial policy",
    "nursing question review methodology",
    "clinical accuracy nursing education",
    "YMYL nursing education standards",
  ],
});

const EDITORIAL_PILLARS = [
  {
    title: "1. Question Development & Curriculum Alignment",
    icon: BookOpen,
    detail:
      "Every practice item and study guide is mapped to established RN and LPN nursing curricula—including Pharmacology, Adult Medical-Surgical, Fundamentals, Maternal-Newborn, Pediatrics, Mental Health, and Clinical Judgment—with clear distinctions between RN and LPN/PN scope of practice.",
  },
  {
    title: "2. Clinical Accuracy & Rationale Verification",
    icon: ClipboardCheck,
    detail:
      "Public sample questions and study summaries are evaluated for clinical safety, physiologic accuracy, unambiguous distractors, and evidence-based rationales that explain both why the correct option is safest and why distractors are less appropriate.",
  },
  {
    title: "3. Authoritative Reference Selection",
    icon: CheckCircle2,
    detail:
      "Clinical statements, laboratory thresholds, and safety priorities are cross-checked against recognized public health and clinical standards including NCSBN clinical judgment frameworks, CDC infection prevention guidelines, WHO standards, and American Heart Association (AHA) guidance.",
  },
  {
    title: "4. Continuous Updates & Error Correction",
    icon: RefreshCw,
    detail:
      "When clinical guidelines evolve or a learner reports an ambiguity through QuizNurse support, the editorial team flags the item, verifies the updated clinical standard, revises the rationale, and updates the revision date.",
  },
];

export default function EditorialPolicyPage() {
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Editorial Policy", path: "/editorial-policy" },
  ]);

  return (
    <PublicShell>
      <JsonLdScript data={breadcrumbJsonLd} />
      <EditorialReviewJsonLd
        path="/editorial-policy"
        headline={pageTitle}
        description={pageDescription}
        datePublished="2026-01-15"
        dateModified="2026-12-01"
      />

      <div className="bg-background py-10 text-foreground sm:py-14">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-10">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-semibold text-foreground-muted">
            <Link href="/" className="hover:text-brand-teal hover:underline">
              Home
            </Link>
            <span>/</span>
            <span className="text-foreground">Editorial Policy</span>
          </nav>

          <header className="rounded-3xl border border-border bg-surface p-7 sm:p-10 space-y-4 shadow-xs">
            <Badge variant="teal">Clinical Trust &amp; Editorial Transparency</Badge>
            <h1 className="font-brand text-3xl font-extrabold tracking-tight sm:text-4xl text-foreground">
              QuizNurse Editorial &amp; Clinical Review Methodology
            </h1>
            <p className="text-sm sm:text-base leading-relaxed text-foreground-secondary">
              Nursing education is high-stakes health-related learning. QuizNurse is committed to
              transparent, evidence-based educational content, clear source attribution, and honest
              communication about the scope and limits of our study materials.
            </p>
            <div className="flex flex-wrap gap-4 text-xs text-foreground-muted pt-1">
              <span>Originally published: 2026-01-15</span>
              <span>Last editorially updated: 2026-12-01</span>
            </div>
          </header>

          {/* Editorial Process */}
          <section aria-label="Editorial Review Process" className="grid gap-5 sm:grid-cols-2">
            {EDITORIAL_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <Card key={pillar.title} className="rounded-2xl border-border bg-surface p-6 space-y-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-teal/10 text-brand-teal">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="font-brand text-base font-bold text-foreground">
                    {pillar.title}
                  </h2>
                  <p className="text-sm leading-relaxed text-foreground-secondary">
                    {pillar.detail}
                  </p>
                </Card>
              );
            })}
          </section>

          {/* Editorial Board Status */}
          <section className="rounded-2xl border border-border bg-surface p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 text-brand-teal" />
              <h2 className="font-brand text-xl font-bold text-foreground">
                Editorial Oversight &amp; Reviewer Attribution
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-foreground-secondary">
              QuizNurse public study guides, care plans, and sample practice questions are maintained
              by the <strong>QuizNurse Nursing Editorial Team</strong>. When individual clinical
              reviewer profiles are verified and published, their full names, credentials, and
              review dates are displayed directly on the reviewed resource. Where individual
              attribution is not listed, content is presented under collective editorial review
              rather than fabricated individual credentials.
            </p>
          </section>

          {/* Medical & Exam Independence Disclaimer */}
          <section className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-6 sm:p-8 space-y-3">
            <div className="flex items-center gap-2.5 text-amber-700 dark:text-amber-400">
              <ShieldAlert className="h-5 w-5 shrink-0" />
              <h2 className="font-brand text-lg font-bold">
                Educational Scope, Institutional Protocols &amp; Independence
              </h2>
            </div>
            <ul className="space-y-2 text-sm leading-relaxed text-foreground-secondary list-disc list-inside">
              <li>
                QuizNurse is an academic nursing examination preparation platform and is{" "}
                <strong>not</strong> a substitute for professional clinical judgment, licensed
                provider orders, or local hospital/institutional protocols.
              </li>
              <li>
                When clinical thresholds or medication protocols vary by facility or regional
                regulatory council (including NCSBN, NCK, or state/provincial boards), learners
                should always defer to their current institutional policy and official exam blueprints.
              </li>
              <li>
                QuizNurse is an independent educational platform and is not affiliated with or
                endorsed by ATI, HESI, NCSBN, or NCK.
              </li>
            </ul>
          </section>

          <div className="flex flex-wrap gap-3">
            <Link href="/questions" className={buttonVariants({ size: "sm" })}>
              Explore Public Practice Questions
            </Link>
            <Link
              href="/nursing-qbank"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Visit Nursing Q-Bank
            </Link>
            <Link
              href="/study-guides"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Browse Study Guides
            </Link>
          </div>
          <LearnerDashboardCta
            guestLabel="Start Learning with QuizNurse"
            authenticatedLabel="Continue to Dashboard"
            heading="Study with clinically reviewed rationales"
            description="Open your QuizNurse learner dashboard to practice RN and LPN questions aligned with our editorial review standards."
          />
        </div>
      </div>
    </PublicShell>
  );
}
