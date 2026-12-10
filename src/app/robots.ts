import type { MetadataRoute } from "next";
import { QUIZNURSE_SITE_URL } from "@/lib/seo/quiznurse-seo";

const PROTECTED_DISALLOW_PATHS = [
  "/api/",
  "/admin/",
  "/learner/account/",
  "/learner/settings/",
  "/exam-session/",
  "/system/",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: PROTECTED_DISALLOW_PATHS,
      },
      {
        userAgent: [
          "Googlebot",
          "Bingbot",
          "OAI-SearchBot",
          "PerplexityBot",
          "ClaudeBot",
        ],
        allow: "/",
        disallow: PROTECTED_DISALLOW_PATHS,
      },
      {
        userAgent: ["GPTBot", "Google-Extended"],
        allow: [
          "/",
          "/nursing-qbank",
          "/questions/",
          "/study-guides/",
          "/nursing-exams/",
          "/editorial-policy",
          "/faq",
        ],
        disallow: PROTECTED_DISALLOW_PATHS,
      },
    ],
    sitemap: `${QUIZNURSE_SITE_URL}/sitemap.xml`,
    host: QUIZNURSE_SITE_URL,
  };
}
