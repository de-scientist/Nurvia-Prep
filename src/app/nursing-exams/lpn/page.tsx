"use client";

import * as React from "react";
import Link from "next/link";
import { PublicShell } from "@/components/layout/public-shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  ShieldCheck,
  Users,
  Sparkles,
  HeartPulse,
} from "lucide-react";
import { LearnerDashboardCta } from "@/components/shared/LearnerDashboardCta";

const PN_SCOPE_RULES = [
  {
    title: "Data Collection vs. Initial Assessment",
    rule: "LPNs collect clinical data and observe signs/symptoms. Comprehensive initial assessments and discharge evaluations remain RN responsibility.",
  },
  {
    title: "Client Stability & Predictability",
    rule: "LPNs provide direct care to stable clients with predictable health outcomes under the direction of an RN or physician.",
  },
  {
    title: "Medication Administration & IV Scope",
    rule: "LPNs administer oral, subcutaneous, and intramuscular medications. IV push medications and blood product administration are restricted by state practice acts.",
  },
  {
    title: "Care Planning Collaboration",
    rule: "LPNs actively contribute to and update the nursing care plan, reinforcing patient education originally established by the RN.",
  },
];

export default function LPNExamPathwayPage() {
  return (
    <PublicShell learnerSidebar>
      <div className="min-h-screen bg-background text-foreground py-10">
        <div className="container mx-auto max-w-5xl px-4 sm:px-6 space-y-10">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-teal mb-4">
            <Link href="/" className="hover:underline">
              Home
            </Link>
            <span>/</span>
            <Link href="/nursing-exams" className="hover:underline">
              Exams
            </Link>
            <span>/</span>
            <span className="text-foreground-secondary">LPN/LVN Pathway</span>
          </div>

          {/* Hero Banner */}
          <div className="rounded-3xl bg-gradient-to-r from-slate-900 via-teal-900 to-slate-950 p-8 sm:p-10 text-white shadow-xl mb-10">
            <Badge className="bg-teal-500/20 text-teal-300 border-teal-500/30 font-semibold mb-3">
              Practical & Vocational Nurse (LPN / LVN) Suite
            </Badge>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              LPN/LVN NCLEX & Scope Hub
            </h1>
            <p className="mt-3 text-base text-slate-300 max-w-2xl leading-relaxed">
              Targeted preparation for NextGen LPN NCLEX, LPN exit examinations, pharmacology math, and scope-of-practice decision questions.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/exams?track=PN_LPN">
                <Button className="rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold px-5 py-2.5">
                  Browse LPN Practice Exams
                </Button>
              </Link>
              <Link href="/nursing-exams/lpn-exit">
                <Button variant="outline" className="rounded-xl border-teal-300 text-teal-100 hover:bg-teal-800/40 font-semibold px-5 py-2.5">
                  LPN Exit Predictors
                </Button>
              </Link>
              <Link href="/learner/library?pathway=PN_LPN">
                <Button variant="outline" className="rounded-xl border-teal-300 text-teal-100 hover:bg-teal-800/40 font-semibold px-5 py-2.5">
                  LPN Study Library
                </Button>
              </Link>
            </div>
          </div>

          {/* Scope of Practice Critical Rules */}
          <div className="mb-10">
            <h2 className="font-brand text-2xl font-bold text-foreground">
              LPN/LVN Scope of Practice Guidelines
            </h2>
            <p className="mt-1 text-sm text-foreground-secondary">
              Delegation and assignment questions test whether you understand the legal boundaries between RN, LPN, and UAP.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {PN_SCOPE_RULES.map((item, idx) => (
                <Card key={idx} className="rounded-2xl border-border bg-surface p-5 shadow-sm">
                  <div className="flex items-center gap-2 mb-2 text-brand-teal font-bold text-sm">
                    <ShieldCheck className="h-5 w-5 text-brand-teal flex-shrink-0" />
                    <span>{item.title}</span>
                  </div>
                  <p className="text-xs text-foreground-secondary leading-relaxed">{item.rule}</p>
                </Card>
              ))}
            </div>
          </div>

          {/* Quick Links */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            <Link href="/groups?track=PN_LPN">
              <Card className="rounded-2xl border-border bg-surface p-5 shadow-sm hover:border-brand-teal/50 hover:shadow-md transition-all h-full">
                <Users className="h-5 w-5 text-rose-600 mb-2" />
                <h3 className="font-bold text-foreground text-sm">PN Study Groups</h3>
                <p className="mt-1 text-xs text-foreground-secondary">
                  Connect with fellow practical nursing candidates studying for upcoming test dates.
                </p>
              </Card>
            </Link>

            <Link href="/qotd">
              <Card className="rounded-2xl border-border bg-surface p-5 shadow-sm hover:border-brand-teal/50 hover:shadow-md transition-all h-full">
                <HeartPulse className="h-5 w-5 text-brand-teal mb-2" />
                <h3 className="font-bold text-foreground text-sm">Question of the Day</h3>
                <p className="mt-1 text-xs text-foreground-secondary">
                  Build daily testing stamina with daily clinical practice items and rationales.
                </p>
              </Card>
            </Link>

            <Link href="/insights">
              <Card className="rounded-2xl border-border bg-surface p-5 shadow-sm hover:border-brand-teal/50 hover:shadow-md transition-all h-full">
                <Sparkles className="h-5 w-5 text-amber-600 mb-2" />
                <h3 className="font-bold text-foreground text-sm">PN Pass Rates</h3>
                <p className="mt-1 text-xs text-foreground-secondary">
                  Review self-reported outcomes and high-yield resources for PN candidates.
                </p>
              </Card>
            </Link>
          </div>

          <LearnerDashboardCta
            guestLabel="Start LPN Exam Prep"
            authenticatedLabel="Open LPN Learning Dashboard"
            heading="Continue your LPN/LVN preparation in your workspace"
            description="Practice LPN scope-of-practice scenarios, pharmacology math, and exit predictors in your QuizNurse learner dashboard."
            returnTo="/learner?track=PN_LPN"
          />
        </div>
      </div>
    </PublicShell>
  );
}
