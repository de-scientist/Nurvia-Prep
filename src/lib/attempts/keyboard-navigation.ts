export type QuestionArrowDirection = 'next' | 'prev';

const EDITABLE_TAG_NAMES = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'OPTION']);
const INTERACTIVE_WIDGET_ROLES = new Set([
  'dialog',
  'alertdialog',
  'listbox',
  'menu',
  'menubar',
  'combobox',
  'slider',
  'spinbutton',
  'tablist',
  'tree',
  'grid',
]);

/**
 * Maps supported arrow keys to sequential question navigation directions.
 * ArrowRight -> next question; ArrowLeft -> previous question.
 * ArrowUp and ArrowDown are reserved for vertical page scrolling.
 */
export function resolveArrowKeyDirection(key: string): QuestionArrowDirection | null {
  switch (key) {
    case 'ArrowRight':
      return 'next';
    case 'ArrowLeft':
      return 'prev';
    default:
      return null;
  }
}

/**
 * Computes the bounded target question index without wrapping around the first or last question.
 */
export function computeBoundedQuestionIndex(
  currentIndex: number,
  totalQuestions: number,
  direction: QuestionArrowDirection
): number {
  if (totalQuestions <= 0) return 0;
  const clamped = Math.max(0, Math.min(totalQuestions - 1, currentIndex));
  if (direction === 'next') {
    return Math.min(totalQuestions - 1, clamped + 1);
  }
  return Math.max(0, clamped - 1);
}

interface ElementLike {
  tagName?: string;
  isContentEditable?: boolean;
  getAttribute?: (name: string) => string | null;
  closest?: (selector: string) => unknown;
}

/**
 * Returns true when arrow-key events belong to an input, textarea, select,
 * contentEditable region, search field, or interactive widget/dialog rather than
 * global question navigation.
 */
export function shouldIgnoreQuestionArrowKey(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as ElementLike;
  const tagName = typeof el.tagName === 'string' ? el.tagName.toUpperCase() : '';

  if (EDITABLE_TAG_NAMES.has(tagName)) {
    return true;
  }
  if (el.isContentEditable) {
    return true;
  }
  if (typeof el.getAttribute === 'function') {
    const contentEditable = el.getAttribute('contenteditable');
    if (contentEditable === '' || contentEditable === 'true' || contentEditable === 'plaintext-only') {
      return true;
    }
    const role = (el.getAttribute('role') || '').trim().toLowerCase();
    if (INTERACTIVE_WIDGET_ROLES.has(role) || role === 'searchbox' || role === 'textbox') {
      return true;
    }
  }
  if (typeof el.closest === 'function') {
    if (
      el.closest(
        'input, textarea, select, [contenteditable="true"], [contenteditable=""], [role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"], [role="combobox"], [role="slider"], [role="spinbutton"], [role="searchbox"], [role="textbox"], [data-quiznurse-calculator="true"]'
      )
    ) {
      return true;
    }
  }
  return false;
}
