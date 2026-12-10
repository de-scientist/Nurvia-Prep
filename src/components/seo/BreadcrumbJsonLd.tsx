import { buildBreadcrumbJsonLd } from "@/lib/seo/quiznurse-seo";
import { JsonLdScript } from "./JsonLdScript";

export function BreadcrumbJsonLd({
  items,
}: {
  items: ReadonlyArray<{ name: string; path: string }>;
}) {
  return <JsonLdScript data={buildBreadcrumbJsonLd(items)} />;
}
