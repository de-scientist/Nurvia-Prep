import { buildOrganizationJsonLd } from "@/lib/seo/quiznurse-seo";
import { JsonLdScript } from "./JsonLdScript";

export function OrganizationJsonLd() {
  return <JsonLdScript data={buildOrganizationJsonLd()} />;
}
