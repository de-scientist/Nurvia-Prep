import type { MetadataRoute } from "next";
import { QUIZNURSE_SITE_URL } from "@/lib/seo/quiznurse-seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/admin/",
          "/learner/account/",
          "/learner/settings/",
          "/exam-session/",
          "/system/",
        ],
      },
    ],
    sitemap: `${QUIZNURSE_SITE_URL}/sitemap.xml`,
    host: QUIZNURSE_SITE_URL,
  };
}
