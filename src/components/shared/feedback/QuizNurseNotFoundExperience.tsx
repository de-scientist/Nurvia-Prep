import Link from "next/link";
import { PublicShell } from "@/components/layout/public-shell";
import { NotFoundSearchBox } from "@/components/shared/feedback/NotFoundSearchBox";
import {
  ArrowRight,
  Award,
  BookOpen,
  Compass,
  FileText,
  GraduationCap,
  HelpCircle,
  Home,
  LifeBuoy,
  Search,
  Stethoscope,
} from "lucide-react";

export interface NotFoundSampleQuestion {
  slug: string;
  stem: string;
  subject: string;
  pathway: "RN" | "LPN" | "Both";
}

export interface NotFoundRecentArticle {
  slug: string;
  title: string;
  categoryName: string;
  readingTimeMinutes: number;
}

interface QuizNurseNotFoundExperienceProps {
  sampleQuestions: NotFoundSampleQuestion[];
  recentArticles: NotFoundRecentArticle[];
}

const LEARNING_PATHWAYS = [
  {
    title: "RN Preparation",
    description:
      "Clinical judgment, comprehensive assessment, delegation, and core RN subject practice.",
    href: "/nursing-exams/rn",
    cta: "Explore RN Prep",
    icon: Stethoscope,
    accentClass: "bg-[#D6E9E3] text-[#0A6265]",
  },
  {
    title: "LPN Preparation",
    description:
      "Practical nursing scope, data collection, medication safety, and LPN exam readiness.",
    href: "/nursing-exams/lpn",
    cta: "Explore LPN Prep",
    icon: BookOpen,
    accentClass: "bg-[#F5EDE2] text-[#193B42]",
  },
  {
    title: "RN Exit Exam",
    description:
      "End-of-program RN predictor practice across ATI-style and HESI-style nursing topics.",
    href: "/nursing-exams/rn-exit",
    cta: "Explore RN Exit",
    icon: GraduationCap,
    accentClass: "bg-[#D6E9E3] text-[#0A6265]",
  },
  {
    title: "LPN Exit Exam",
    description:
      "Comprehensive LPN exit review covering fundamentals, pharmacology, and clinical priorities.",
    href: "/nursing-exams/lpn-exit",
    cta: "Explore LPN Exit",
    icon: Award,
    accentClass: "bg-[#F5EDE2] text-[#193B42]",
  },
] as const;

const EDUCATION_RESOURCES = [
  {
    label: "Nursing Study Guides",
    description: "Structured topic summaries and safety alerts",
    href: "/study-guides",
  },
  {
    label: "Public Practice Questions",
    description: "Sample RN and LPN questions with rationales",
    href: "/questions",
  },
  {
    label: "Nursing Fundamentals",
    description: "Safety, infection control, and basic care",
    href: "/study-guides/fundamentals",
  },
  {
    label: "Medical-Surgical Nursing",
    description: "Adult health, electrolytes, and acute care",
    href: "/study-guides/med-surg",
  },
  {
    label: "Pharmacology",
    description: "Drug classes, therapeutic ranges, and antidotes",
    href: "/study-guides/pharmacology",
  },
  {
    label: "Maternal & Newborn Nursing",
    description: "Antepartum, intrapartum, and newborn priorities",
    href: "/study-guides/maternity",
  },
  {
    label: "Clinical Judgment",
    description: "Case-based reasoning and cue recognition",
    href: "/blog/category/clinical-case-based-questions",
  },
  {
    label: "Nursing Prioritization",
    description: "ABC, Maslow, delegation, and priority setting",
    href: "/study-guides/leadership",
  },
  {
    label: "Nursing Education Blog",
    description: "Evidence-informed study strategies and guides",
    href: "/blog",
  },
] as const;

export function QuizNurseNotFoundExperience({
  sampleQuestions,
  recentArticles,
}: QuizNurseNotFoundExperienceProps) {
  return (
    <PublicShell>
      <div className="bg-[#F1F6F4] text-[#193B42] dark:bg-[#0B1220] dark:text-slate-100">
        {/* A. Main Hero + B. Global Search */}
        <section className="border-b border-[#D6E9E3] bg-gradient-to-b from-[#F1F6F4] via-[#F1F6F4] to-white py-8 sm:py-11 dark:border-slate-800 dark:from-[#0F172A] dark:via-[#0F172A] dark:to-[#0B1220]">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="rounded-xl border border-[#D6E9E3] bg-white/95 p-5 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900/90">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
                <div className="max-w-2xl space-y-3.5">
                  <div className="inline-flex items-center gap-2 rounded-md border border-[#C58B43]/40 bg-[#F5EDE2] px-2.5 py-1 text-xs font-bold tracking-wide text-[#193B42]">
                    <span className="inline-block h-2 w-2 rounded-full bg-[#C58B43]" aria-hidden="true" />
                    <span>404</span>
                  </div>

                  <h1 className="font-brand text-2xl font-extrabold tracking-tight text-[#193B42] sm:text-3xl dark:text-white">
                    Looks like this question took a different route.
                  </h1>

                  <p className="text-sm leading-relaxed text-[#193B42]/80 sm:text-base dark:text-slate-300">
                    The page you&apos;re looking for isn&apos;t available, but your learning journey
                    doesn&apos;t have to stop here. Explore QuizNurse and find the nursing resources
                    you need.
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Link
                      href="/"
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#0A6265] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#084e51] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265] focus-visible:ring-offset-2"
                    >
                      <Home className="h-4 w-4" aria-hidden="true" />
                      <span>Explore QuizNurse</span>
                    </Link>
                    <Link
                      href="/learner/library"
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#0A6265]/30 bg-[#F1F6F4] px-4 py-2.5 text-sm font-semibold text-[#193B42] transition-colors hover:bg-[#D6E9E3]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265] focus-visible:ring-offset-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                    >
                      <Compass className="h-4 w-4 text-[#0A6265] dark:text-teal-400" aria-hidden="true" />
                      <span>Explore Library</span>
                    </Link>
                  </div>
                </div>

                {/* Compact Recovery Summary Card */}
                <div className="w-full rounded-lg border border-[#D6E9E3] bg-[#F5EDE2]/55 p-4 lg:max-w-xs dark:border-slate-800 dark:bg-slate-800/60">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#0A6265] dark:text-teal-300">
                    Quick Recovery
                  </p>
                  <ul className="mt-2.5 space-y-2 text-xs text-[#193B42]/85 dark:text-slate-300">
                    <li>
                      <Link href="/exams" className="inline-flex items-center gap-1.5 font-medium hover:text-[#0A6265] hover:underline">
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#C58B43]" />
                        Browse RN &amp; LPN Practice Exams
                      </Link>
                    </li>
                    <li>
                      <Link href="/study-guides" className="inline-flex items-center gap-1.5 font-medium hover:text-[#0A6265] hover:underline">
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#C58B43]" />
                        Open Nursing Study Guides
                      </Link>
                    </li>
                    <li>
                      <Link href="/questions" className="inline-flex items-center gap-1.5 font-medium hover:text-[#0A6265] hover:underline">
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#C58B43]" />
                        Try Public Practice Questions
                      </Link>
                    </li>
                  </ul>
                </div>
              </div>

              {/* Integrated Global Search */}
              <div className="mt-6 border-t border-[#D6E9E3]/80 pt-5 dark:border-slate-800">
                <NotFoundSearchBox />
              </div>
            </div>
          </div>
        </section>

        {/* C. Learning Pathway Discovery */}
        <section className="py-8 sm:py-10">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-4">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="font-brand text-lg font-bold text-[#193B42] sm:text-xl dark:text-white">
                  Choose Your Nursing Pathway
                </h2>
                <p className="text-xs text-[#193B42]/75 sm:text-sm dark:text-slate-300">
                  Continue directly into QuizNurse&apos;s structured RN, LPN, and Exit Exam tracks.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {LEARNING_PATHWAYS.map((pathway) => {
                const Icon = pathway.icon;
                return (
                  <Link
                    key={pathway.href}
                    href={pathway.href}
                    className="group flex flex-col justify-between rounded-lg border border-[#D6E9E3] bg-white p-4 transition-colors hover:border-[#0A6265] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265] dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="space-y-2.5">
                      <div className={`inline-flex h-9 w-9 items-center justify-center rounded-md ${pathway.accentClass}`}>
                        <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                      </div>
                      <h3 className="font-brand text-base font-bold text-[#193B42] group-hover:text-[#0A6265] dark:text-white dark:group-hover:text-teal-300">
                        {pathway.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-[#193B42]/75 dark:text-slate-300">
                        {pathway.description}
                      </p>
                    </div>
                    <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#0A6265] dark:text-teal-300">
                      <span>{pathway.cta}</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* D. Explore Nursing Education Resources */}
        <section className="border-y border-[#D6E9E3] bg-white py-8 sm:py-10 dark:border-slate-800 dark:bg-slate-900/60">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-4">
            <div>
              <h2 className="font-brand text-lg font-bold text-[#193B42] sm:text-xl dark:text-white">
                Explore Nursing Education Resources
              </h2>
              <p className="text-xs text-[#193B42]/75 sm:text-sm dark:text-slate-300">
                Jump straight to core nursing subjects, study guides, and public practice resources.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {EDUCATION_RESOURCES.map((res) => (
                <Link
                  key={res.href}
                  href={res.href}
                  className="flex min-h-[44px] items-center justify-between gap-3 rounded-lg border border-[#D6E9E3] bg-[#F1F6F4]/60 px-3.5 py-2.5 transition-colors hover:border-[#0A6265] hover:bg-[#D6E9E3]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265] dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-500"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[#193B42] dark:text-slate-100">
                      {res.label}
                    </div>
                    <div className="truncate text-xs text-[#193B42]/70 dark:text-slate-400">
                      {res.description}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#0A6265] dark:text-teal-400" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* E. Sample Question Discovery & F. Educational Content Discovery */}
        <section className="py-8 sm:py-10">
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
            {sampleQuestions.length > 0 && (
              <div className="space-y-3.5 lg:col-span-7">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-brand text-lg font-bold text-[#193B42] dark:text-white">
                    Public Practice Questions
                  </h2>
                  <Link
                    href="/questions"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0A6265] hover:underline dark:text-teal-300"
                  >
                    View all <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>

                <div className="space-y-2.5">
                  {sampleQuestions.map((q) => (
                    <Link
                      key={q.slug}
                      href={`/questions/${q.slug}`}
                      className="block rounded-lg border border-[#D6E9E3] bg-white p-4 transition-colors hover:border-[#0A6265] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265] dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                        <span className="rounded bg-[#D6E9E3] px-2 py-0.5 text-[#0A6265]">
                          {q.subject}
                        </span>
                        <span className="rounded bg-[#F5EDE2] px-2 py-0.5 text-[#193B42]">
                          {q.pathway === "Both" ? "RN & LPN" : q.pathway}
                        </span>
                      </div>
                      <p className="mt-2 line-clamp-2 text-sm font-medium text-[#193B42] dark:text-slate-100">
                        {q.stem}
                      </p>
                      <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#0A6265] dark:text-teal-300">
                        Review question &amp; rationale <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <div className={`space-y-3.5 ${sampleQuestions.length > 0 ? "lg:col-span-5" : "lg:col-span-12"}`}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-brand text-lg font-bold text-[#193B42] dark:text-white">
                  About &amp; Latest Nursing Guides
                </h2>
                <Link
                  href="/blog"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0A6265] hover:underline dark:text-teal-300"
                >
                  All articles <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              <div className="rounded-lg border border-[#D6E9E3] bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap gap-2 border-b border-[#D6E9E3]/70 pb-3 dark:border-slate-800">
                  <Link
                    href="/pages/about-us"
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#F1F6F4] px-2.5 py-1.5 text-xs font-semibold text-[#193B42] hover:bg-[#D6E9E3]/70 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#0A6265]" aria-hidden="true" />
                    About QuizNurse
                  </Link>
                  <Link
                    href="/nursing-exams/rn"
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#F1F6F4] px-2.5 py-1.5 text-xs font-semibold text-[#193B42] hover:bg-[#D6E9E3]/70 dark:bg-slate-800 dark:text-slate-200"
                  >
                    RN Resources
                  </Link>
                  <Link
                    href="/nursing-exams/lpn"
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#F1F6F4] px-2.5 py-1.5 text-xs font-semibold text-[#193B42] hover:bg-[#D6E9E3]/70 dark:bg-slate-800 dark:text-slate-200"
                  >
                    LPN Resources
                  </Link>
                  <Link
                    href="/nursing-exams/rn-exit"
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#F1F6F4] px-2.5 py-1.5 text-xs font-semibold text-[#193B42] hover:bg-[#D6E9E3]/70 dark:bg-slate-800 dark:text-slate-200"
                  >
                    Exit Exam Prep
                  </Link>
                </div>

                {recentArticles.length > 0 && (
                  <ul className="space-y-2.5">
                    {recentArticles.map((article) => (
                      <li key={article.slug}>
                        <Link
                          href={`/blog/${article.slug}`}
                          className="group flex items-start justify-between gap-3 rounded-md p-1.5 transition-colors hover:bg-[#F1F6F4] dark:hover:bg-slate-800"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#193B42] group-hover:text-[#0A6265] dark:text-slate-100 dark:group-hover:text-teal-300">
                              {article.title}
                            </p>
                            <p className="mt-0.5 text-xs text-[#193B42]/70 dark:text-slate-400">
                              {article.categoryName} · {article.readingTimeMinutes} min read
                            </p>
                          </div>
                          <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-[#0A6265] dark:text-teal-400" aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* G. Recovery and Support */}
        <section className="border-t border-[#D6E9E3] bg-[#F5EDE2]/65 py-6 dark:border-slate-800 dark:bg-slate-900/80">
          <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D6E9E3] bg-white px-3 py-2 text-xs font-semibold text-[#193B42] hover:border-[#0A6265] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <Home className="h-3.5 w-3.5 text-[#0A6265]" aria-hidden="true" />
                Return to Homepage
              </Link>
              <Link
                href="/learner/library"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D6E9E3] bg-white px-3 py-2 text-xs font-semibold text-[#193B42] hover:border-[#0A6265] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <Compass className="h-3.5 w-3.5 text-[#0A6265]" aria-hidden="true" />
                Explore Library
              </Link>
              <Link
                href="/search"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D6E9E3] bg-white px-3 py-2 text-xs font-semibold text-[#193B42] hover:border-[#0A6265] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <Search className="h-3.5 w-3.5 text-[#0A6265]" aria-hidden="true" />
                Search QuizNurse
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs">
              <Link
                href="/pages/contact-us"
                className="inline-flex items-center gap-1.5 font-semibold text-[#0A6265] hover:underline dark:text-teal-300"
              >
                <LifeBuoy className="h-3.5 w-3.5" aria-hidden="true" />
                Contact Support
              </Link>
              <Link
                href="/pages/contact-us"
                className="inline-flex items-center gap-1 text-[#193B42]/75 hover:text-[#0A6265] hover:underline dark:text-slate-300"
              >
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Found a broken link?
              </Link>
            </div>
          </div>
        </section>
      </div>
    </PublicShell>
  );
}
