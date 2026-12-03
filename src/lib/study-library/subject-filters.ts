const EXCLUDED_SUBJECT_FILTER_PATTERNS: RegExp[] = [
  /^maternity$/i,
  /^maternal(?:\s*(?:&|and|-)\s*newborn)?(?:\s+nursing)?(?:\s*\(ob\))?$/i,
  /^gastrointestinal(?:\s+system)?$/i,
  /^endocrinology$/i,
  /^all\s+exits?$/i,
  /^exit[-\s]*exams?$/i,
  /\bexit\s+exams?\b/i,
  /^(?:h-?s|hesi|a-?t|ati)\s+exit\b/i,
];

/**
 * Identifies inappropriate search/filter entries that must not appear in subject filter UIs.
 * Note: Standalone EXIT-EXAMS entries are excluded from ordinary subject filters because
 * Exit Examinations are presented in the dedicated ALL EXIT EXAMS section.
 * Does NOT delete or alter underlying examination or subject records.
 */
export function isExcludedSubjectFilterEntry(name: string): boolean {
  const trimmed = String(name ?? "").trim();
  if (!trimmed) return true;
  return EXCLUDED_SUBJECT_FILTER_PATTERNS.some((pattern) => pattern.test(trimmed));
}

/**
 * Simplifies raw subject names into canonical, human-readable filter labels
 * while preserving distinct collections such as Concept-Based Assessment, Capstone,
 * Custom Exams, and a single adaptive Predictor filter.
 */
export function simplifySubjectName(name: string): string {
  const trimmed = String(name ?? "").trim();
  const lower = trimmed.toLowerCase();
  if (!trimmed || lower === "all" || lower === "all subjects") return "All Subjects";
  if (lower.includes("predictor")) return "Predictor";
  if (lower.includes("concept-based") || lower.includes("concept based")) return "Concept-Based Assessment";
  if (lower.includes("capstone")) return "Capstone";
  if (lower === "custom" || /^custom[\s-]*(?:rn|lpn|exams?)(?:\s+exams?)?$/i.test(lower)) return "Custom Exams";
  if (/\bcustom\b/i.test(lower)) return trimmed;
  if (lower.includes("medical-surgical") || lower.includes("med-surg") || lower.includes("med surg") || lower.includes("medical surgical")) return "Medical-Surgical";
  if (lower.includes("pediatric") || lower.includes("peds") || lower.includes("child")) return "Pediatrics";
  if (lower.includes("mental health") || lower.includes("psych")) return "Mental Health";
  if (lower.includes("fundamental") || lower.includes("foundation")) return "Fundamentals";
  if (lower.includes("pharmacol")) return "Pharmacology";
  if (lower.includes("leadership") || lower.includes("delegation") || lower.includes("management")) return "Leadership";
  if (lower.includes("adult health")) return "Adult Health";
  if (lower.includes("health assessment") || lower.includes("physical assessment")) return "Health Assessment";
  if (lower.includes("maternal") || lower.includes("newborn") || lower.includes("obstetric") || lower.includes("maternity") || lower.includes("women")) return "Maternity";
  if (lower.includes("dosage") || lower.includes("calculation")) return "Dosage Calculations";
  if (lower.includes("nutrition")) return "Nutrition";
  if (lower.includes("community")) return "Community Health";
  if (lower.includes("pathophysiology")) return "Pathophysiology";
  return trimmed;
}

export interface NormalizedSubjectFilterOption {
  id: string;
  label: string;
}

/**
 * Normalizes and deduplicates subject filter entries by canonical display label,
 * removing duplicate entries (e.g. duplicate Health Assessment) and excluding
 * inappropriate search/filter labels without mutating underlying records.
 */
export function normalizeSubjectFilterEntries(rawNames: readonly string[]): NormalizedSubjectFilterOption[] {
  const seenLabels = new Set<string>();
  const normalized: NormalizedSubjectFilterOption[] = [];

  for (const raw of rawNames) {
    const trimmed = String(raw ?? "").trim();
    if (!trimmed) continue;
    const lowerRaw = trimmed.toLowerCase();
    if (lowerRaw === "all" || lowerRaw === "all subjects") continue;

    if (isExcludedSubjectFilterEntry(trimmed)) continue;

    const label = simplifySubjectName(trimmed);
    if (isExcludedSubjectFilterEntry(label)) continue;

    const canonicalKey = label.toLowerCase();
    if (seenLabels.has(canonicalKey)) continue;
    seenLabels.add(canonicalKey);

    normalized.push({ id: label, label });
  }

  return normalized;
}

/**
 * Consistent subject-card matching against a canonical subject filter selection.
 */
export function matchesSubjectFilter(subjectTitle: string, selectedFilter: string): boolean {
  const filterTrimmed = String(selectedFilter ?? "").trim();
  if (!filterTrimmed || filterTrimmed === "All" || filterTrimmed === "All Subjects") {
    return true;
  }

  const titleTrimmed = String(subjectTitle ?? "").trim();
  const targetLower = filterTrimmed.toLowerCase();
  const titleLower = titleTrimmed.toLowerCase();

  if (titleLower === targetLower || titleLower.includes(targetLower)) {
    return true;
  }

  const canonicalTitle = simplifySubjectName(titleTrimmed).toLowerCase();
  const canonicalFilter = simplifySubjectName(filterTrimmed).toLowerCase();
  return canonicalTitle === canonicalFilter;
}
