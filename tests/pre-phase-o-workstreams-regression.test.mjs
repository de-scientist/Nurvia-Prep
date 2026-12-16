import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module from "node:module";
import ts from "typescript";

const ROOT = process.cwd();
const readRel = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

// Register lightweight TypeScript loader for importing src/lib/*.ts modules directly
Module.registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/headers" || specifier === "next/server") {
      return nextResolve(`${specifier}.js`, context);
    }
    if (specifier.startsWith("@/")) {
      const target = path.join(ROOT, "src", specifier.slice(2));
      const candidates = [
        target,
        `${target}.ts`,
        `${target}.tsx`,
        `${target}.mjs`,
        `${target}.js`,
        path.join(target, "index.ts"),
        path.join(target, "index.tsx"),
      ];
      const found = candidates.find((c) => fs.existsSync(c) && fs.statSync(c).isFile());
      if (found) {
        return { url: new URL(`file:///${found.replace(/\\/g, "/")}`).href, shortCircuit: true };
      }
    }
    if (specifier.startsWith(".") && context.parentURL) {
      const parentDir = path.dirname(new URL(context.parentURL).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
      const target = path.resolve(parentDir, specifier);
      const candidates = [`${target}.ts`, `${target}.tsx`, target];
      const found = candidates.find((c) => fs.existsSync(c) && fs.statSync(c).isFile());
      if (found) {
        return { url: new URL(`file:///${found.replace(/\\/g, "/")}`).href, shortCircuit: true };
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.endsWith(".ts") || url.endsWith(".tsx")) {
      const filePath = new URL(url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
      const source = fs.readFileSync(filePath, "utf8");
      const compiled = ts.transpileModule(source, {
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
        },
      });
      return { format: "module", source: compiled.outputText, shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});

const { insertIssueTextIntoComposer, SUPPORT_ISSUE_OPTIONS } = await import(
  "../src/app/(web)/pages/heed/partials/heedIssueHelpers.ts"
);
const {
  COMMUNITY_FREE_INTERACTION_LIMIT,
  getCommunityAllowanceStatus,
  recordCommunityInteraction,
  resetCommunityAllowanceForUser,
  setCommunityAllowanceAdapterForTests,
  withUserAllowanceLock,
} = await import("../src/lib/community/community-allowance-service.ts");
const { checkForumParticipationPermission, executeCommunityMutationWithAllowance } = await import(
  "../src/lib/community/forum-permissions.ts"
);
const { PUBLIC_NAV_ITEMS, PUBLIC_MORE_LINKS } = await import(
  "../src/lib/config/public-navigation.ts"
);

describe("Workstream A — Support Inbox Messaging Experience", () => {
  it("removes Topic and Category dropdowns and exposes supported issue options", () => {
    const heedBox = readRel("src/app/(web)/pages/heed/partials/HeedReplyBox.tsx");
    const navSupport = readRel("src/components/support/NavbarSupportMessaging.tsx");
    const relativePage = readRel("src/app/(web)/pages/heed/relative/page.tsx");

    assert.ok(!heedBox.includes("<select"), "HeedReplyBox must not render a dropdown");
    assert.ok(!heedBox.includes("Start A New Conversation"), "Start A New Conversation button must be removed");
    assert.ok(!navSupport.includes('aria-label="Support Category"'), "NavbarSupportMessaging must remove Support Category select dropdown");
    assert.ok(navSupport.includes('data-testid="support-issue-chips"'), "NavbarSupportMessaging must display visible issue chips");
    assert.ok(!relativePage.includes("Start A New Conversation"), "Support inbox must remove Start Conversation button");
    assert.equal(SUPPORT_ISSUE_OPTIONS.length, 5);
  });

  it("inserts editable issue text without overwriting learner text or duplicating on repeated clicks", () => {
    const first = insertIssueTextIntoComposer("", "Payment / Billing Issue", "");
    assert.ok(first.nextText.includes("Payment / Billing Issue"));

    const custom = "My card was charged twice today.";
    const appended = insertIssueTextIntoComposer(custom, "Payment / Billing Issue", "");
    assert.ok(appended.nextText.startsWith(custom), "Must preserve learner-entered text");
    assert.ok(appended.nextText.includes("Payment / Billing Issue"));

    const repeated = insertIssueTextIntoComposer(appended.nextText, "Payment / Billing Issue", appended.insertedTemplate);
    assert.equal(repeated.nextText, appended.nextText, "Repeated click must not duplicate issue text");
  });

  it("renders chronological chat bubbles, auto-opens most recent conversation, and provides empty state + composer", () => {
    const relativePage = readRel("src/app/(web)/pages/heed/relative/page.tsx");
    assert.ok(relativePage.includes("selectMostRecentConversation"), "Must auto-open most recent conversation");
    assert.ok(relativePage.includes('data-testid="heed-learner-message"'), "Must render learner message bubble");
    assert.ok(relativePage.includes('data-testid="heed-support-response"'), "Must render QuizNurse Support response bubble");
    assert.ok(relativePage.includes("QuizNurse Support"), "Must use QuizNurse branding");
    assert.ok(relativePage.includes('data-testid="heed-empty-state"'), "Must render welcoming empty state");
    assert.ok(relativePage.includes('data-testid="heed-conversation-list"'), "Must retain multi-conversation switcher");

    const whatsapp = readRel("src/app/(web)/includes/partials/Whastapp.tsx");
    assert.ok(whatsapp.includes("/pages/heed/relative") && whatsapp.includes("/pages/heed/current"));
  });
});

describe("Workstream B — Public Navbar Icons", () => {
  it("keeps all navigation destinations intact and renders icons across desktop and mobile", () => {
    const navbar = readRel("src/app/(web)/includes/navbar/index.tsx");
    assert.ok(PUBLIC_NAV_ITEMS.length >= 9);
    assert.ok(PUBLIC_MORE_LINKS.length >= 10);
    assert.ok(!navbar.includes("hidden 2xl:inline-block"), "Desktop nav icons must be visible on xl+ desktop, not hidden until 2xl");
    assert.ok(navbar.includes("<NavItemIcon icon={item.icon}"), "Primary nav items must render NavItemIcon");
    assert.ok(navbar.includes("<LayoutGrid"), "More button must include an icon");
    assert.ok(navbar.includes("<LogIn"), "Log In button must include an icon");
    assert.ok(navbar.includes("<UserPlus"), "Register button must include an icon");
  });
});

describe("Workstream C — Forum Filters & Community Participation Rules", () => {
  it("removes the screenshot-identified filter pill bar from /forum while preserving categories in community-store", () => {
    const forumSrc = readRel("src/app/forum/page.tsx");
    const storeSrc = readRel("src/lib/community/community-store.ts");
    assert.ok(!forumSrc.includes("Category Pill Filter"), "Giant filter pill bar must be removed from /forum");
    assert.ok(!forumSrc.includes("group.categories.map"), "Category filter pills must not be dumped onto /forum");
    assert.ok(!forumSrc.includes('enqueue("forum_'), "Offline participation writes must be disabled to prevent allowance bypass");
    assert.ok(storeSrc.includes("COMMUNITY_CATEGORY_GROUPS"), "Actual forum categories in community-store must remain intact");
  });

  it("enforces 10 shared interactions across RN and LPN Communities with idempotency and concurrency safety", async () => {
    const memoryStore = new Map();
    setCommunityAllowanceAdapterForTests({
      kind: "custom",
      multiInstanceSafe: true,
      loadAll: () => new Map(memoryStore),
      saveAll: (m) => {
        memoryStore.clear();
        for (const [k, v] of m.entries()) memoryStore.set(k, v);
      },
    });

    const userId = "test-learner-shared-10";
    resetCommunityAllowanceForUser(userId);
    assert.equal(COMMUNITY_FREE_INTERACTION_LIMIT, 10);

    // 4 interactions in RN + 6 interactions in LPN = 10 total
    for (let i = 1; i <= 4; i++) {
      const r = recordCommunityInteraction({ userId, interactionKey: `rn-post-${i}`, idempotencyKey: `idem-rn-${i}` });
      assert.equal(r.recorded, true);
    }
    for (let i = 1; i <= 6; i++) {
      const r = recordCommunityInteraction({ userId, interactionKey: `lpn-reply-${i}`, idempotencyKey: `idem-lpn-${i}` });
      assert.equal(r.recorded, true);
    }

    const statusAfter10 = getCommunityAllowanceStatus(userId);
    assert.equal(statusAfter10.used, 10);
    assert.equal(statusAfter10.remaining, 0);
    assert.equal(statusAfter10.exhausted, true);

    // Duplicate/retry does not consume or succeed past 10
    const dup = recordCommunityInteraction({ userId, interactionKey: "rn-post-1", idempotencyKey: "idem-rn-1" });
    assert.equal(dup.recorded, false);
    assert.equal(dup.deduplicated, true);

    // 11th unique interaction is blocked
    const eleventh = recordCommunityInteraction({ userId, interactionKey: "rn-post-11" });
    assert.equal(eleventh.recorded, false);
    assert.equal(getCommunityAllowanceStatus(userId).used, 10);

    // Concurrent requests cannot exceed 10
    const concurrentUser = "test-learner-concurrent";
    resetCommunityAllowanceForUser(concurrentUser);
    const perms = {
      authenticated: true,
      emailVerified: true,
      isSuperadmin: false,
      entitledPathways: [],
      canReadRN: true,
      canReadLPN: true,
      canParticipateRN: true,
      canParticipateLPN: true,
      activePathway: null,
      status: "None",
      expiresAt: null,
      learner: { userId: concurrentUser, role: "Learner", emailVerified: true, session: null },
    };

    const results = await Promise.all(
      Array.from({ length: 15 }, (_, idx) =>
        executeCommunityMutationWithAllowance({
          perms,
          targetPathway: idx % 2 === 0 ? "RN" : "PN_LPN",
          mutate: async () => ({
            ok: true,
            status: 201,
            interactionKey: `concurrent-${idx}`,
            data: { id: idx },
          }),
        })
      )
    );
    const succeeded = results.filter((r) => r.status === 201).length;
    const blocked = results.filter((r) => r.status === 403).length;
    assert.equal(succeeded, 10, "Exactly 10 concurrent interactions must succeed");
    assert.equal(blocked, 5, "Remaining 5 concurrent interactions must be blocked with 403");

    // Failed mutations do not consume allowance
    const failUser = "test-learner-fail-no-consume";
    resetCommunityAllowanceForUser(failUser);
    const failRes = await executeCommunityMutationWithAllowance({
      perms: { ...perms, learner: { ...perms.learner, userId: failUser } },
      targetPathway: "RN",
      mutate: async () => ({ ok: false, status: 404, message: "Not found" }),
    });
    assert.equal(failRes.status, 404);
    assert.equal(getCommunityAllowanceStatus(failUser).used, 0);

    setCommunityAllowanceAdapterForTests(null);
  });

  it("enforces strict RN-only and LPN-only subscription isolation", () => {
    const rnSub = { authenticated: true, emailVerified: true, isSuperadmin: false, entitledPathways: ["RN"], status: "Active" };
    assert.equal(checkForumParticipationPermission(rnSub, "RN").allowed, true);
    assert.equal(checkForumParticipationPermission(rnSub, "PN_LPN").allowed, false);
    assert.equal(checkForumParticipationPermission(rnSub, "PN_LPN").errorCode, "PATHWAY_ENTITLEMENT_REQUIRED");

    const lpnSub = { authenticated: true, emailVerified: true, isSuperadmin: false, entitledPathways: ["PN_LPN"], status: "Active" };
    assert.equal(checkForumParticipationPermission(lpnSub, "PN_LPN").allowed, true);
    assert.equal(checkForumParticipationPermission(lpnSub, "RN").allowed, false);
    assert.equal(checkForumParticipationPermission(lpnSub, "RN").errorCode, "PATHWAY_ENTITLEMENT_REQUIRED");
  });
});

describe("Workstream D — Learner Library Filters & Subject Count", () => {
  it("removes Year and Season filters and positions published subject count directly below Search", () => {
    const libraryView = readRel("src/components/study/study-library-view.tsx");
    const header = readRel("src/components/study/StudyLibraryHeader.tsx");

    assert.ok(!libraryView.includes("YearSeasonFilterBar"), "YearSeasonFilterBar must be removed");
    assert.ok(!libraryView.includes("library-filter-year"), "Year filter select must be removed");
    assert.ok(!libraryView.includes("library-filter-season"), "Season filter select must be removed");
    assert.ok(header.includes("resultsCountSlot"), "StudyLibraryHeader must accept resultsCountSlot");
    assert.ok(header.includes('data-testid="subject-count-below-search"'), "Subject count must render immediately below Search");
  });
});

describe("Workstream E — Backend-Driven Exam NEW Badge", () => {
  it("renders NEW badge strictly from backend isNew === true without frontend date inference", () => {
    const card = readRel("src/components/study/StudySetCard.tsx");
    const apiClient = readRel("src/lib/api-client.ts");

    assert.ok(card.includes("const showNewBadge = studySet.isNew === true;"));
    assert.ok(!card.includes("Date.now()") && !card.includes("isExamNew("), "No frontend date inference in StudySetCard");
    assert.ok(apiClient.includes("typeof item.isNew === 'boolean'"), "api-client reads backend isNew boolean");
  });
});
