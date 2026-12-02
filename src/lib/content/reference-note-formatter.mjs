/**
 * QuizNurse — Learner-Friendly Reference Note Formatter (Pure ESM)
 *
 * Detects structured JSON metadata stored in `question.resources` and converts it
 * into readable, labeled entries without discarding metadata, inventing citations,
 * or using unsafe HTML rendering. Gracefully preserves plain text, HTML, and
 * malformed JSON strings.
 */

const ACRONYMS = new Set(['id', 'url', 'uri', 'isbn', 'doi', 'rn', 'lpn', 'pn', 'ati', 'hesi', 'nclex', 'ngn', 'pdf', 'ehr', 'iv', 'abg', 'ecg', 'ekg']);

export function formatReferenceKeyLabel(rawKey) {
  const cleaned = String(rawKey ?? '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_\-.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'Detail';
  return cleaned
    .split(' ')
    .map((word) => {
      const lower = word.toLowerCase();
      if (ACRONYMS.has(lower)) return lower.toUpperCase();
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

function isSafeHttpUrl(val) {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  return /^https?:\/\/[^\s]+$/i.test(trimmed);
}

function flattenReferenceValue(value, prefix, out, depth = 0) {
  if (value === null || value === undefined || depth > 4) return;

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return;
    out.push({
      label: prefix || 'Reference',
      value: trimmed,
      isUrl: isSafeHttpUrl(trimmed),
    });
    return;
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    out.push({
      label: prefix || 'Reference',
      value: typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value),
      isUrl: false,
    });
    return;
  }

  if (Array.isArray(value)) {
    const nonEmpty = value.filter((item) => item !== null && item !== undefined && String(item).trim() !== '');
    if (nonEmpty.length === 0) return;
    const allPrimitives = nonEmpty.every(
      (item) => typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean'
    );
    if (allPrimitives) {
      const joined = nonEmpty.map((item) => String(item).trim()).filter(Boolean).join(', ');
      if (joined) {
        out.push({
          label: prefix || 'References',
          value: joined,
          isUrl: nonEmpty.length === 1 && isSafeHttpUrl(String(nonEmpty[0])),
        });
      }
      return;
    }
    nonEmpty.forEach((item, idx) => {
      const itemPrefix = prefix ? `${prefix} (${idx + 1})` : `Reference ${idx + 1}`;
      flattenReferenceValue(item, itemPrefix, out, depth + 1);
    });
    return;
  }

  if (typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (v === null || v === undefined) continue;
      if (typeof v === 'string' && !v.trim()) continue;
      const keyLabel = formatReferenceKeyLabel(k);
      const nextPrefix = prefix ? `${prefix} — ${keyLabel}` : keyLabel;
      flattenReferenceValue(v, nextPrefix, out, depth + 1);
    }
  }
}

export function parseReferenceNote(rawResources) {
  if (typeof rawResources !== 'string') {
    return { kind: 'empty', entries: [], text: '' };
  }

  const trimmed = rawResources.trim();
  if (!trimmed) {
    return { kind: 'empty', entries: [], text: '' };
  }

  // Strip simple wrapping <p>...</p> if cleanWordHtml wrapped a JSON payload
  const unwrapped = trimmed
    .replace(/^<p[^>]*>\s*/i, '')
    .replace(/\s*<\/p>$/i, '')
    .replace(/&quot;/g, '"')
    .replace(/&#34;/g, '"')
    .replace(/&amp;/g, '&')
    .trim();

  if (
    (unwrapped.startsWith('{') && unwrapped.endsWith('}')) ||
    (unwrapped.startsWith('[') && unwrapped.endsWith(']'))
  ) {
    try {
      const parsed = JSON.parse(unwrapped);
      if (parsed && typeof parsed === 'object') {
        const entries = [];
        flattenReferenceValue(parsed, '', entries, 0);
        if (entries.length > 0) {
          return { kind: 'structured', entries, text: '' };
        }
        return { kind: 'empty', entries: [], text: '' };
      }
    } catch {
      // Malformed JSON: fall through safely to plain-text rendering
    }
  }

  return { kind: 'text', entries: [], text: trimmed };
}
