import { buildPriorityDestinationsItemListJsonLd } from "@/lib/seo/quiznurse-seo";
import { JsonLdScript } from "./JsonLdScript";

export function SiteNavigationJsonLd() {
  return <JsonLdScript data={buildPriorityDestinationsItemListJsonLd()} />;
}
