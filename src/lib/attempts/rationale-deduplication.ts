/**
 * Pure utility for detecting when a general/summary rationale duplicates
 * content already presented in the detailed option-by-option breakdown.
 * Never suppresses the general rationale when option-level rationales are absent
 * or when the general rationale contains substantial distinct clinical teaching.
 */

export function normalizeRationaleText(raw?: string | null): string {
  if (!raw || typeof raw !== "string") return "";
  return raw
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[^a-z0-9\s]/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function shouldSuppressDuplicateGeneralRationale(
  generalRationale?: string | null,
  optionRationales?: ReadonlyArray<{ specificRationale?: string | null }> | null
): boolean {
  const normGeneral = normalizeRationaleText(generalRationale);
  if (!normGeneral) return true;

  if (!Array.isArray(optionRationales) || optionRationales.length === 0) {
    return false;
  }

  const normalizedOptions = optionRationales
    .map((o) => normalizeRationaleText(o?.specificRationale))
    .filter((text) => text.length > 0);

  if (normalizedOptions.length === 0) {
    return false;
  }

  // Exact match or direct containment inside any single option rationale
  if (normalizedOptions.some((optText) => optText === normGeneral || optText.includes(normGeneral))) {
    return true;
  }

  // Containment inside the combined option breakdown text
  const combinedOptions = normalizedOptions.join(" ");
  if (combinedOptions.includes(normGeneral)) {
    return true;
  }

  // High lexical overlap (>= 80% of meaningful general rationale words already present in option breakdown)
  const generalWords = normGeneral.split(" ").filter((w) => w.length >= 4);
  if (generalWords.length >= 5) {
    const optionWordSet = new Set(combinedOptions.split(" ").filter((w) => w.length >= 4));
    const coveredCount = generalWords.filter((w) => optionWordSet.has(w)).length;
    if (coveredCount / generalWords.length >= 0.8) {
      return true;
    }
  }

  return false;
}
