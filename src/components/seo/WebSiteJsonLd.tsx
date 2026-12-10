import { buildWebSiteJsonLd } from "@/lib/seo/quiznurse-seo";
import { JsonLdScript } from "./JsonLdScript";

export function WebSiteJsonLd() {
  return <JsonLdScript data={buildWebSiteJsonLd()} />;
}
