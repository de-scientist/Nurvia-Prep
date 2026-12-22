/**
 * Shared Click-to-Highlight visual styling helper for answer options.
 * - Light yellow: highlighted options not selected by the learner.
 * - Dark yellow: highlighted options that are also selected by the learner.
 */
export const HIGHLIGHT_LIGHT_YELLOW_CLASS =
  "border-yellow-400/90 bg-yellow-100/90 text-slate-900 hover:bg-yellow-200/80 dark:border-yellow-600/70 dark:bg-yellow-950/40 dark:text-yellow-100 dark:hover:bg-yellow-900/50";

export const HIGHLIGHT_DARK_YELLOW_CLASS =
  "border-yellow-600 bg-yellow-300 text-slate-950 ring-2 ring-yellow-600/70 font-semibold dark:border-yellow-400 dark:bg-yellow-700/80 dark:text-yellow-50 dark:ring-yellow-400/70";

export function resolveOptionHighlightClass(
  isHighlighted: boolean,
  isSelected: boolean
): string | null {
  if (!isHighlighted) return null;
  return isSelected ? HIGHLIGHT_DARK_YELLOW_CLASS : HIGHLIGHT_LIGHT_YELLOW_CLASS;
}
