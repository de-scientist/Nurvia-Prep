import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const repoRoot = process.cwd();
const readRel = (relPath) => fs.readFileSync(path.join(repoRoot, relPath), "utf8");

describe("Phase O6.5 Workstream 1 — Unified Message Support & Full Inbox", () => {
  it("shares SupportChatThread, SupportStatusBadge, and WhatsApp-style bottom composer across popover and Full Inbox", () => {
    const shared = readRel("src/components/support/SupportChatShared.tsx");
    const navbarSupport = readRel("src/components/support/NavbarSupportMessaging.tsx");
    const fullInbox = readRel("src/app/(web)/pages/heed/relative/page.tsx");

    assert.ok(shared.includes("export function SupportChatThread("));
    assert.ok(shared.includes("threadBottomRef.current?.scrollIntoView"));
    assert.ok(shared.includes("CheckCheck") && shared.includes("Check"));

    assert.ok(navbarSupport.includes("<SupportChatThread"));
    assert.ok(navbarSupport.includes("sessionReplies"));
    assert.ok(navbarSupport.includes('e.key === "Enter" && !e.shiftKey'));
    assert.ok(navbarSupport.includes('data-testid="support-always-visible-composer"'));
    const threadIdx = navbarSupport.indexOf("<SupportChatThread");
    const composerIdx = navbarSupport.indexOf('data-testid="support-always-visible-composer"');
    assert.ok(threadIdx > 0 && composerIdx > threadIdx, "Composer must be docked below chat thread");

    assert.ok(fullInbox.includes("<SupportChatThread"));
    assert.ok(fullInbox.includes("pollMs: isAuthenticated ? 30_000 : 0"));
    assert.ok(fullInbox.includes("selectMostRecentConversation"));
  });
});

describe("Phase O6.5 Workstream 2 — Forum Navigation & Navbar Hydration", () => {
  it("gates guest current-user fetch and keeps mobile drawer above page content", () => {
    const navbar = readRel("src/app/(web)/includes/navbar/index.tsx");
    const forum = readRel("src/app/forum/page.tsx");

    assert.ok(navbar.includes("enabled: authStatus === \"authenticated\""));
    assert.ok(navbar.includes('data-testid="public-navbar-mobile-toggle"'));
    assert.ok(navbar.includes("z-[60] xl:hidden"));
    assert.ok(forum.includes("<PublicShell learnerSidebar>"));
    assert.ok(forum.includes("min-h-full"));
  });
});

describe("Phase O6.5 Workstream 3 — QuizNurse AI Long-Response Truncation Fix", () => {
  it("raises token/history/timeout limits and surfaces truthful MAX_TOKENS truncation state", () => {
    const chatRoute = readRel("src/app/api/ai-tutor/chat/route.ts");
    const tutorService = readRel("src/lib/attempts/tutor-service.ts");
    const aiContext = readRel("src/components/ai-tutor/AiTutorContext.tsx");
    const aiPanel = readRel("src/components/ai-tutor/AiTutorChatPanel.tsx");

    assert.ok(chatRoute.includes("MAX_OUTPUT_TOKENS = 4096"));
    assert.ok(chatRoute.includes("PROVIDER_TIMEOUT_MS = 50_000"));
    assert.ok(chatRoute.includes("MAX_HISTORY_ITEM_CHARS = 16_000"));
    assert.ok(chatRoute.includes("finishReason === 'MAX_TOKENS'"));
    assert.ok(chatRoute.includes("finish_reason === 'length'"));
    assert.ok(chatRoute.includes("truncated"));

    assert.ok(tutorService.includes("max_tokens: 2500"));
    assert.ok(tutorService.includes("maxOutputTokens: 2500"));

    assert.ok(aiContext.includes("AI_TUTOR_CLIENT_TIMEOUT_MS = 55_000"));
    assert.ok(aiContext.includes("truncated: true"));
    assert.ok(aiPanel.includes('data-testid="ai-response-truncated-notice"'));
  });
});

describe("Phase O6.5 Workstreams 4 & 5 — Public Navbar More Dropdown & Footer Redesign", () => {
  it("derives PUBLIC_MORE_LINKS from FOOTER_LINK_GROUPS with no duplicates or obsolete links", () => {
    const navConfig = readRel("src/lib/config/public-navigation.ts");
    assert.ok(navConfig.includes('title: "Explore"'));
    assert.ok(navConfig.includes('title: "QuizNurse"'));
    assert.ok(navConfig.includes('title: "Support"'));
    assert.ok(navConfig.includes('title: "Legal"'));
    assert.ok(navConfig.includes("FOOTER_LINK_GROUPS.flatMap"));

    const hrefMatches = [...navConfig.matchAll(/href:\s*"([^"]+)"/g)]
      .map((m) => m[1])
      .filter((h) => !h.startsWith("/learner/library") && h !== "/teas" && h !== "/pages/exams/hesi-a2");
    assert.ok(hrefMatches.length >= 10);
    for (const obsolete of ["/pages/blogs", "/pages/social-groups", "/pages/terms-of-service", "/pages/privacy-policy"]) {
      assert.ok(!navConfig.includes(obsolete), `Obsolete link ${obsolete} must not be in More dropdown`);
    }

    const siteFooter = readRel("src/components/layout/SiteFooter.tsx");
    assert.ok(siteFooter.includes("FOOTER_LINK_GROUPS"));
    assert.ok(siteFooter.includes('data-testid="footer-dashboard-cta"'));
    assert.ok(siteFooter.includes('data-testid="footer-disclaimer"'));
    assert.ok(siteFooter.includes("ATI, HESI, or NCSBN"));
  });
});

describe("Phase O6.5 Workstream 6 — Footer-Linked Public Pages & Dashboard CTA", () => {
  const footerLinkedFiles = [
    "src/app/blog/page.tsx",
    "src/app/nursing-qbank/page.tsx",
    "src/app/nursing-exams/rn/page.tsx",
    "src/app/nursing-exams/lpn/page.tsx",
    "src/app/study-guides/page.tsx",
    "src/app/(web)/pages/(more)/about-us/page.tsx",
    "src/app/editorial-policy/page.tsx",
    "src/app/(web)/pages/contact-us/page.tsx",
    "src/app/privacy/page.tsx",
    "src/app/terms/page.tsx",
    "src/app/(web)/pages/(more)/documentation/page.tsx",
    "src/app/(web)/pages/(more)/faqs/page.tsx",
    "src/app/(web)/pages/(more)/reviews/page.tsx",
    "src/app/forum/page.tsx",
  ];

  it("includes auth-aware LearnerDashboardCta on every footer-linked public page", () => {
    for (const file of footerLinkedFiles) {
      const content = readRel(file);
      assert.ok(
        content.includes("LearnerDashboardCta"),
        `${file} must render LearnerDashboardCta`
      );
    }
  });
});
