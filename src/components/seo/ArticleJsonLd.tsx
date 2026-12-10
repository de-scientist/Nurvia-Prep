import { buildArticleJsonLd } from "@/lib/seo/quiznurse-seo";
import { JsonLdScript } from "./JsonLdScript";

export function ArticleJsonLd(props: {
  headline: string;
  description: string;
  path: string;
  datePublished?: string;
  dateModified?: string;
  authorName?: string;
  about?: string[];
}) {
  return <JsonLdScript data={buildArticleJsonLd(props)} />;
}
