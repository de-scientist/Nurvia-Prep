import type { MetadataRoute } from "next";
import { QUIZNURSE_SITE_URL } from "@/lib/seo/quiznurse-seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = QUIZNURSE_SITE_URL;
  const lastModified = new Date();

  const publicRoutes = [
    "",
    "/exams",
    "/nursing-exams",
    "/nursing-exams/rn",
    "/nursing-exams/lpn",
    "/nursing-exams/rn-exit",
    "/nursing-exams/lpn-exit",
    "/study",
    "/study-guides",
    "/care-plans",
    "/mark-k",
    "/community",
    "/faq",
    "/qotd",
    "/nclex",
    "/teas",
    "/privacy",
    "/terms",
    "/sign-in",
    "/sign-up",
  ];

  return publicRoutes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified,
    changeFrequency: route === "" || route === "/exams" ? "daily" : "weekly",
    priority:
      route === ""
        ? 1.0
        : route.startsWith("/nursing-exams/") || route === "/sign-up"
          ? 0.9
          : 0.8,
  }));
}
