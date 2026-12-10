import { NextRequest, NextResponse } from "next/server";
import { searchGlobalContent } from "@/lib/search/search-service";
import { normalizeSearchText } from "@/lib/search/search-normalization";
import type { GlobalSearchResultItemDto } from "@/lib/api-types";

const MIN_QUERY_LENGTH = 2;
const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 25;

function scoreSuggestion(item: GlobalSearchResultItemDto, normalizedQuery: string): number {
  const title = normalizeSearchText(item.title);
  const badge = normalizeSearchText(item.badge);
  const category = normalizeSearchText(item.category);
  const excerpt = normalizeSearchText(item.excerpt);
  const tags = (item.tags || []).map((t) => normalizeSearchText(t)).join(" ");

  let score = 0;

  if (badge && badge === normalizedQuery) score += 1000;
  else if (badge && badge.startsWith(normalizedQuery)) score += 800;

  if (title === normalizedQuery) score += 900;
  else if (title.startsWith(normalizedQuery)) score += 650;
  else if (title.includes(normalizedQuery)) score += 450;

  if (item.type === "pathway") score += 120;
  if (item.type === "subject" || item.type === "topic") score += 100;
  if (item.type === "public_question") score += 90;

  if (category.includes(normalizedQuery)) score += 80;
  if (tags.includes(normalizedQuery)) score += 70;
  if (excerpt.includes(normalizedQuery)) score += 40;

  return score;
}

export async function GET(request: NextRequest) {
  const rawQuery = request.nextUrl.searchParams.get("q") || "";
  const normalized = normalizeSearchText(rawQuery);
  const rawLimit = Number(request.nextUrl.searchParams.get("limit") || DEFAULT_LIMIT);
  const limit = Number.isFinite(rawLimit)
    ? Math.max(1, Math.min(MAX_LIMIT, Math.floor(rawLimit)))
    : DEFAULT_LIMIT;

  if (normalized.length < MIN_QUERY_LENGTH) {
    return NextResponse.json(
      {
        success: true,
        query: rawQuery.trim(),
        suggestions: [],
        grouped: {},
      },
      {
        status: 200,
        headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" },
      }
    );
  }

  try {
    const response = await searchGlobalContent(rawQuery);
    const ranked = [...response.items]
      .sort((a, b) => scoreSuggestion(b, normalized) - scoreSuggestion(a, normalized))
      .slice(0, limit);

    const grouped: Record<string, GlobalSearchResultItemDto[]> = {};
    for (const item of ranked) {
      const groupKey = item.type;
      if (!grouped[groupKey]) grouped[groupKey] = [];
      grouped[groupKey].push(item);
    }

    return NextResponse.json(
      {
        success: true,
        query: rawQuery.trim(),
        suggestions: ranked,
        grouped,
      },
      {
        status: 200,
        headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" },
      }
    );
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "Unable to load search suggestions.",
        suggestions: [],
        grouped: {},
      },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
