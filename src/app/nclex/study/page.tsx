"use client";

import * as React from "react";
import Link from "next/link";
import { PublicShell } from "@/components/layout/public-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BookOpen, Layers, FileText, ArrowRight, GraduationCap, Stethoscope } from "lucide-react";

const STUDY_RESOURCES = [
  {
    title: "Unified Study Library",
    description: "Browse RN, LPN, RN Exit, and LPN Exit subject sets and practice exams.",
    href: "/learner/library",
    icon: Layers,
    cta: "Open Study Library",
  },
  {
    title: "Nursing Study Guides",
    description: "High-yield pathophysiology, pharmacology, and clinical nursing review sheets.",
    href: "/study-guides",
    icon: BookOpen,
    cta: "Browse Study Guides",
  },
  {
    title: "Mark K. Lecture Rules",
    description: "Core prioritization, delegation, and clinical decision frameworks.",
    href: "/mark-k",
    icon: GraduationCap,
    cta: "Review Lecture Rules",
  },
  {
    title: "Clinical Care Plans",
    description: "Structured nursing diagnoses, interventions, and evaluation criteria.",
    href: "/care-plans",
    icon: Stethoscope,
    cta: "Explore Care Plans",
  },
  {
    title: "Flashcard Decks",
    description: "Active-recall decks for lab values, pharmacology, and core nursing concepts.",
    href: "/learner/flashcards",
    icon: FileText,
    cta: "Practice Flashcards",
  },
];

export default function NclexStudyPage() {
  return (
    <PublicShell>
      <div className="bg-background text-foreground py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center max-w-3xl mx-auto space-y-4">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-teal/10 text-brand-teal text-xs font-bold uppercase tracking-wider">
              QuizNurse Licensure Study Hub
            </span>
            <h1 className="font-brand text-3xl sm:text-5xl font-extrabold tracking-tight">
              RN &amp; LPN Licensure Study Hub
            </h1>
            <p className="text-foreground-secondary text-base leading-relaxed">
              Access structured study guides, flashcards, lecture summaries, and practice exam tracks directly on QuizNurse.
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-3">
              <Link href="/exams">
                <Button className="bg-brand-navy text-white hover:bg-brand-navyDeep dark:bg-brand-teal">
                  Launch Practice Exams
                  <ArrowRight className="w-4 h-4 ml-1.5" />
                </Button>
              </Link>
              <Link href="/nclex">
                <Button variant="outline">Back to Licensure Overview</Button>
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {STUDY_RESOURCES.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.title} className="border-border bg-surface flex flex-col justify-between">
                  <CardHeader>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-teal/10 text-brand-teal mb-2">
                      <Icon className="w-5 h-5" />
                    </div>
                    <CardTitle className="text-lg">{item.title}</CardTitle>
                    <CardDescription className="text-foreground-secondary">
                      {item.description}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Link href={item.href}>
                      <Button variant="outline" size="sm" className="w-full justify-between">
                        <span>{item.cta}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </div>
    </PublicShell>
  );
}
