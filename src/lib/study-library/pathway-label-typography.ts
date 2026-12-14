export interface SubjectTitleSegment {
  text: string;
  isPathwayLabel: boolean;
}

const PATHWAY_LABEL_PATTERN = /\b(RN\s+EXIT|LPN\s+EXIT|RN|LPN)\b/gi;

/**
 * Splits a subject title into normal text and bold-eligible pathway label segments
 * (`RN`, `LPN`, `RN EXIT`, `LPN EXIT`) without altering subject names or mappings.
 */
export function splitSubjectTitlePathway(title: string): SubjectTitleSegment[] {
  if (!title) return [];
  const segments: SubjectTitleSegment[] = [];
  let lastIndex = 0;

  for (const match of title.matchAll(PATHWAY_LABEL_PATTERN)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      segments.push({ text: title.slice(lastIndex, idx), isPathwayLabel: false });
    }
    segments.push({ text: match[0], isPathwayLabel: true });
    lastIndex = idx + match[0].length;
  }

  if (lastIndex < title.length) {
    segments.push({ text: title.slice(lastIndex), isPathwayLabel: false });
  }

  return segments.length > 0 ? segments : [{ text: title, isPathwayLabel: false }];
}
