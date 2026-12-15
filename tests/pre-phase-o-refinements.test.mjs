import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const readRel = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

test("Workstream A: Support messaging removes Start Conversation, keeps always-visible composer, chat bubbles, and auto-selects most recent", async () => {
  const src = readRel("src/components/support/NavbarSupportMessaging.tsx");
  assert.ok(!src.includes("Start A New Conversation"), "Must remove separate Start Conversation button");
  assert.ok(src.includes("Your message"), "Must include clear 'Your message' composer heading");
  assert.ok(src.includes('data-testid="support-always-visible-composer"'), "Composer must be rendered directly below filters/search");
  assert.ok(src.includes('data-testid="support-learner-bubble"'), "Must render learner message bubble");
  assert.ok(src.includes('data-testid="support-response-bubble"'), "Must render support response bubble");
  assert.ok(src.includes('data-testid="support-empty-state"'), "Must render welcoming empty state");
  assert.ok(src.includes("selectMostRecentConversation"), "Must auto-select most recent conversation");
  assert.ok(src.includes("filterAndSearchSupportConversations"), "Must retain filter and search logic");
});

test("Workstream B: Learner sidebar preserved on supported learner-facing pages and excluded on NCLEX", () => {
  const publicShell = readRel("src/components/layout/public-shell.tsx");
  assert.ok(publicShell.includes("learnerSidebar?: boolean"), "PublicShell must support learnerSidebar prop");
  assert.ok(publicShell.includes('pathname === "/nclex" || pathname.startsWith("/nclex/")'), "PublicShell must exclude NCLEX routes");
  assert.ok(publicShell.includes("<LearnerShell allowPublic>{children}</LearnerShell>"), "PublicShell must render LearnerShell for authenticated learners");

  const supportedRoutes = [
    "src/app/qotd/page.tsx",
    "src/app/study-guides/page.tsx",
    "src/app/care-plans/page.tsx",
    "src/app/mark-k/page.tsx",
    "src/app/nursing-exams/page.tsx",
    "src/app/forum/page.tsx",
    "src/app/community/page.tsx",
    "src/app/groups/page.tsx",
    "src/app/mentors/page.tsx",
    "src/app/insights/page.tsx",
    "src/app/study/page.tsx",
  ];
  for (const rel of supportedRoutes) {
    assert.ok(readRel(rel).includes("<PublicShell learnerSidebar>"), `${rel} must pass learnerSidebar to PublicShell`);
  }

  for (const nclexRel of ["src/app/nclex/page.tsx", "src/app/nclex/study/page.tsx"]) {
    assert.ok(!readRel(nclexRel).includes("learnerSidebar"), `${nclexRel} must remain excluded from learnerSidebar`);
  }
});

test("Workstream C & D: Entrance page and Public Navbar contain QuizNurse-only offerings and destinations", () => {
  const entrance = readRel("src/app/(web)/pages/entrance/page.tsx");
  assert.ok(!entrance.includes("NCLEX_RN") && !entrance.includes("NCLEX_PN"), "Entrance page must exclude NCLEX offerings");
  assert.ok(!entrance.includes("PRE_NURSING") && !entrance.includes("CERTIFICATION"), "Entrance page must exclude unrelated Qlex offerings");
  assert.ok(entrance.includes('displayTitle: "RN Nursing Exams"') && entrance.includes("/learner/library?track=RN"));
  assert.ok(entrance.includes('displayTitle: "LPN Nursing Exams"') && entrance.includes("/learner/library?track=PN_LPN"));
  assert.ok(entrance.includes('practiceHref: "/teas"'));
  assert.ok(entrance.includes('practiceHref: "/pages/exams/hesi-a2"'));

  const pubNav = readRel("src/lib/config/public-navigation.ts");
  const fallbackSection = pubNav.slice(pubNav.indexOf("export const FALLBACK_DASHBOARDS"));
  assert.ok(!fallbackSection.includes("nclex-rn") && !fallbackSection.includes("nclex-pn"), "FALLBACK_DASHBOARDS must not include NCLEX dashboards");
  assert.ok(pubNav.includes("QUIZNURSE_NAV_DESTINATIONS"), "Must export QUIZNURSE_NAV_DESTINATIONS");
  const navbar = readRel("src/app/(web)/includes/navbar/index.tsx");
  assert.ok(navbar.includes("QUIZNURSE_NAV_DESTINATIONS"), "Navbar must use QUIZNURSE_NAV_DESTINATIONS");
});

test("Workstream F: RN/LPN display labels standardized while preserving internal IDs", () => {
  const tabs = readRel("src/components/study/StudyLibraryCategoryTabs.tsx");
  assert.ok(tabs.includes('RN: "RN Nursing Exams"'), "RN display label must be RN Nursing Exams");
  assert.ok(tabs.includes('PN_LPN: "LPN Nursing Exams"'), "PN_LPN display label must be LPN Nursing Exams");
  assert.ok(tabs.includes('"RN", "PN_LPN", "RN_Exit", "PN_Exit"'), "Internal pathway IDs must be preserved");
});

test("Workstream G: /exams redirect, Year/Season filters, freshness, NEW flag, and single-pathway subject cards", () => {
  const examsPage = readRel("src/app/exams/page.tsx");
  assert.ok(examsPage.includes("redirect(") && examsPage.includes("/learner/library"), "/exams must redirect to /learner/library");

  const libraryView = readRel("src/components/study/study-library-view.tsx");
  assert.ok(libraryView.includes("YearSeasonFilterBar"), "Library view must render YearSeasonFilterBar");
  assert.ok(libraryView.includes("Clear Year filter") && libraryView.includes("Clear Season filter"), "Year and Season filters must be independently clearable");
  assert.ok(libraryView.includes("latestRequestIdRef"), "Library view must guard against out-of-order filter requests");

  const studyCard = readRel("src/components/study/StudySetCard.tsx");
  assert.ok(studyCard.includes("studySet.isNew === true"), "NEW badge must remain backend-driven");

  const subjectCard = readRel("src/components/study/SubjectCard.tsx");
  assert.ok(subjectCard.includes("data-single-pathway={isSinglePathwayView"), "SubjectCard must apply compact single-pathway layout");
});
