import { buildPublicQuestionJsonLd } from "@/lib/seo/quiznurse-seo";
import { JsonLdScript } from "./JsonLdScript";

export function QuestionJsonLd(props: {
  name: string;
  stem: string;
  path: string;
  options: ReadonlyArray<{ label: string; text: string }>;
  correctOptionText?: string;
  rationale?: string;
  subject: string;
  datePublished?: string;
  dateModified?: string;
  includeAnswer?: boolean;
}) {
  return <JsonLdScript data={buildPublicQuestionJsonLd(props)} />;
}
