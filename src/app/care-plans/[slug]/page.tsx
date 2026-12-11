import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CarePlanDetailClient } from "@/components/care-plans/CarePlanDetailClient";
import {
  getCarePlanBySlug,
  getRelatedCarePlans,
  loadCarePlansCatalogue,
} from "@/lib/content/care-plans-service";
import { buildPageMetadata } from "@/lib/seo/quiznurse-seo";

export const dynamicParams = true;
export const revalidate = 3600;

export async function generateStaticParams() {
  const { plans } = await loadCarePlansCatalogue();
  return plans
    .filter((p) => p.publicationStatus === "Published" && p.slug)
    .map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const plan = getCarePlanBySlug(slug);
  if (!plan || plan.publicationStatus !== "Published") {
    notFound();
  }

  return buildPageMetadata({
    title: `${plan.title} — Nursing Care Plan`,
    description: plan.shortSummary,
    path: `/care-plans/${plan.slug}`,
    keywords: [plan.title, plan.bodySystem, plan.category, "nursing care plan", "QuizNurse"],
    openGraphType: "article",
  });
}

export default async function CarePlanDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const plan = getCarePlanBySlug(slug);
  if (!plan || plan.publicationStatus !== "Published") {
    notFound();
  }

  const relatedPlans = getRelatedCarePlans(plan);
  return <CarePlanDetailClient plan={plan} relatedPlans={relatedPlans} />;
}
