import { buildEditorialReviewJsonLd } from "@/lib/seo/quiznurse-seo";
import { JsonLdScript } from "./JsonLdScript";

export function EditorialReviewJsonLd(props: {
  path: string;
  headline: string;
  description: string;
  datePublished: string;
  dateModified: string;
}) {
  return <JsonLdScript data={buildEditorialReviewJsonLd(props)} />;
}
