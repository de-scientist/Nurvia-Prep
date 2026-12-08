"use client";

import * as React from "react";
import Link from "next/link";
import { PublicShell } from "@/components/layout/public-shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  GraduationCap,
  BrainCircuit,
  ArrowRight,
  ShieldCheck,
  Stethoscope,
  Activity,
} from "lucide-react";

export default function NclexPage() {
  const ngnCognitiveSkills = [
    {
      num: 1,
      title: "Recognize Cues",
      desc: "Identify relevant vs. irrelevant clinical findings, abnormal lab values, and vital sign deviations.",
    },
    {
      num: 2,
      title: "Analyze Cues",
      desc: "Connect clinical cues to pathophysiology, anticipating patient complications and immediate hazards.",
    },
    {
      num: 3,
      title: "Prioritize Hypotheses",
      desc: "Rank client needs using ABCs, Maslow's hierarchy, and clinical urgency frameworks.",
    },
    {
      num: 4,
      title: "Generate Solutions",
      desc: "Select safe nursing interventions, medication administrations, and patient education strategies.",
    },
    {
      num: 5,
      title: "Take Action",
      desc: "Implement the highest-priority nursing actions accurately and communicate effectively with the care team.",
    },
    {
      num: 6,
      title: "Evaluate Outcomes",
      desc: "Monitor patient response to interventions and adjust the clinical plan of care.",
    },
  ];

  const pathways = [
    {
      badge: "RN Licensure & Exit",
      title: "RN Clinical & Exit Predictor Track",
      description:
        "Comprehensive RN-level clinical judgment scenarios, Med-Surg, Pharmacology, Maternal-Newborn, Pediatrics, and Mental Health.",
      href: "/exams?track=RN",
      secondaryHref: "/nursing-exams/rn",
      secondaryLabel: "RN Exam Overview",
    },
    {
      badge: "LPN / LVN Licensure & Exit",
      title: "LPN / PN Clinical & Exit Track",
      description:
        "Focused practical nursing scope-of-practice questions, safe medication administration, and LPN Exit Predictor readiness.",
      href: "/exams?track=PN_LPN",
      secondaryHref: "/nursing-exams/lpn",
      secondaryLabel: "LPN Exam Overview",
    },
  ];

  return (
    <PublicShell>
      <div className="bg-background text-foreground">
        {/* Hero Section */}
        <section className="border-b border-border bg-gradient-to-b from-surface/80 via-background to-background py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6 text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-teal/10 text-brand-teal text-xs font-bold uppercase tracking-wider">
              <GraduationCap className="w-3.5 h-3.5" />
              <span>RN &amp; LPN Licensure Readiness</span>
            </div>
            <h1 className="font-brand text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-foreground max-w-4xl mx-auto leading-tight">
              RN &amp; LPN Licensure Preparation
            </h1>
            <p className="text-foreground-secondary text-base sm:text-lg max-w-2xl mx-auto leading-relaxed">
              Build clinical judgment mastery for RN and LPN nursing school exit predictors and licensure readiness with structured Next-Gen case studies, adaptive practice, and evidence-based rationales.
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <Link href="/exams">
                <Button size="lg" className="h-11 px-6 text-xs font-semibold bg-brand-navy text-white hover:bg-brand-navyDeep dark:bg-brand-teal">
                  Explore Practice Examinations
                  <ArrowRight className="w-4 h-4 ml-1.5" />
                </Button>
              </Link>
              <Link href="/nclex/study">
                <Button variant="outline" size="lg" className="h-11 px-6 text-xs font-semibold">
                  Open Licensure Study Hub
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* Pathways */}
        <section className="py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {pathways.map((pathway) => (
                <Card key={pathway.title} className="border-border bg-surface">
                  <CardHeader>
                    <Badge variant="secondary" className="w-fit mb-2">
                      {pathway.badge}
                    </Badge>
                    <CardTitle className="font-brand text-xl">{pathway.title}</CardTitle>
                    <CardDescription className="text-foreground-secondary leading-relaxed">
                      {pathway.description}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-wrap gap-3">
                    <Link href={pathway.href}>
                      <Button size="sm" className="bg-brand-teal text-white hover:bg-brand-teal/90">
                        Browse Practice Sets
                        <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                      </Button>
                    </Link>
                    <Link href={pathway.secondaryHref}>
                      <Button variant="outline" size="sm">
                        {pathway.secondaryLabel}
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Clinical Judgment Model */}
            <div className="space-y-6 pt-4">
              <div className="text-center max-w-2xl mx-auto space-y-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-teal uppercase tracking-wider">
                  <BrainCircuit className="w-4 h-4" />
                  <span>Clinical Judgment Measurement Model</span>
                </div>
                <h2 className="font-brand text-2xl sm:text-3xl font-bold text-foreground">
                  Six Core Clinical Judgment Skills
                </h2>
                <p className="text-sm text-foreground-secondary">
                  Every QuizNurse clinical scenario reinforces the six cognitive steps tested across modern nursing exit and licensure exams.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {ngnCognitiveSkills.map((skill) => (
                  <Card key={skill.num} className="border-border bg-surface/60">
                    <CardHeader className="pb-2">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-teal/10 text-xs font-bold text-brand-teal">
                          {skill.num}
                        </span>
                        <CardTitle className="text-base font-semibold">{skill.title}</CardTitle>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="text-xs text-foreground-secondary leading-relaxed">{skill.desc}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>

            {/* Study Tools Row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
              <Card className="border-border bg-surface">
                <CardContent className="pt-6 space-y-2">
                  <Stethoscope className="w-5 h-5 text-brand-teal" />
                  <h3 className="font-semibold text-sm">Exam &amp; Tutor Modes</h3>
                  <p className="text-xs text-foreground-secondary">
                    Switch between timed simulation and immediate step-by-step clinical rationales.
                  </p>
                </CardContent>
              </Card>
              <Card className="border-border bg-surface">
                <CardContent className="pt-6 space-y-2">
                  <Activity className="w-5 h-5 text-brand-teal" />
                  <h3 className="font-semibold text-sm">Next-Gen Item Formats</h3>
                  <p className="text-xs text-foreground-secondary">
                    Practice SATA, bow-tie, matrix, ordered response, and unfolding clinical case studies.
                  </p>
                </CardContent>
              </Card>
              <Card className="border-border bg-surface">
                <CardContent className="pt-6 space-y-2">
                  <ShieldCheck className="w-5 h-5 text-brand-teal" />
                  <h3 className="font-semibold text-sm">Guest-Friendly Library</h3>
                  <p className="text-xs text-foreground-secondary">
                    Explore subjects and exam blueprints freely in our{" "}
                    <Link href="/learner/library" className="text-brand-teal font-semibold hover:underline">
                      Study Library
                    </Link>
                    .
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>
      </div>
    </PublicShell>
  );
}
