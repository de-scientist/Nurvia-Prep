export const SUPPORT_ISSUE_OPTIONS = [
  "Exam or Technical Issue",
  "Payment / Billing Issue",
  "Unable To Access Account",
  "Account Recovery Problem",
  "Something Else",
] as const;

export type SupportIssueOption = (typeof SUPPORT_ISSUE_OPTIONS)[number];

export const ISSUE_TEMPLATES: Record<string, string> = {
  "Unable To Access Account":
    "Issue: Unable To Access Account\nDetails: I am having trouble signing in or accessing my QuizNurse account. ",
  "Account Recovery Problem":
    "Issue: Account Recovery Problem\nDetails: I need help recovering my QuizNurse account or resetting my credentials. ",
  "Payment / Billing Issue":
    "Issue: Payment / Billing Issue\nDetails: I need assistance with a subscription payment or billing inquiry. ",
  "Exam or Technical Issue":
    "Issue: Exam or Technical Issue\nDetails: I encountered a technical or examination issue while studying. ",
  "Something Else": "Issue: General Support Inquiry\nDetails: ",
};

/**
 * Inserts the selected support issue text into the composer textarea without
 * unexpectedly overwriting learner-authored text or duplicating the same issue
 * text on repeated clicks.
 */
export function insertIssueTextIntoComposer(
  currentText: string,
  nextCategory: string,
  lastAutofilledText = ""
): { nextText: string; insertedTemplate: string } {
  const template = ISSUE_TEMPLATES[nextCategory] ?? `Issue: ${nextCategory}\nDetails: `;
  const trimmed = currentText.trim();
  const prevAutofill = lastAutofilledText.trim();
  const isDefaultTemplateOnly =
    !trimmed ||
    trimmed === prevAutofill ||
    Object.values(ISSUE_TEMPLATES).some((t) => t.trim() === trimmed);

  if (isDefaultTemplateOnly) {
    return { nextText: template, insertedTemplate: template };
  }

  const normalizedTemplate = template.trim();
  const issuePrefix = `Issue: ${nextCategory}`.toLowerCase();
  if (
    currentText.includes(normalizedTemplate) ||
    currentText.toLowerCase().includes(issuePrefix)
  ) {
    return { nextText: currentText, insertedTemplate: template };
  }

  return {
    nextText: `${currentText.trimEnd()}\n\n${template}`,
    insertedTemplate: template,
  };
}
