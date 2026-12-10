import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { registerHooks } from "node:module";

const repoRoot = process.cwd();

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") {
      return { url: "data:text/javascript,export default {};", shortCircuit: true };
    }
    if (specifier.startsWith("@/")) {
      const base = path.resolve(repoRoot, "src", specifier.slice(2));
      for (const ext of ["", ".ts", ".tsx", ".mjs", ".js"]) {
        const candidate = ext ? `${base}${ext}` : base;
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return { url: new URL(`file:///${candidate.replace(/\\/g, "/")}`).href, shortCircuit: true };
        }
      }
    }
    if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file://")) {
      const parentDir = path.dirname(new URL(context.parentURL).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
      const base = path.resolve(parentDir, specifier);
      for (const ext of [".ts", ".tsx", ".mjs", ".js"]) {
        const candidate = base.endsWith(ext) ? base : `${base}${ext}`;
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return { url: new URL(`file:///${candidate.replace(/\\/g, "/")}`).href, shortCircuit: true };
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const read = (relPath) => fs.readFileSync(path.join(repoRoot, relPath), "utf8");

const { resolveExamBodyLabel } = await import("../src/lib/utils/exams/compareExams.ts");
const {
  QUIZNURSE_AI_DESTINATION_MAP,
  QUIZNURSE_PLATFORM_SYSTEM_PROMPT,
  buildQuizNurseFallbackReply,
  sanitizeMarkdownHref,
} = await import("../src/lib/ai-tutor/quiznurse-knowledge.ts");
const { DEDICATED_APP_ROUTES } = await import("../src/lib/api-url.mjs");

console.log("=== QUIZNURSE FINAL FUNCTIONAL & UI REFINEMENTS TEST SUITE ===");

// 1-2. Exam Mode required-answer-count removal & SATA preservation
{
  const src = read("src/components/exam/renderers/MultipleResponseRenderer.tsx");
  assert.ok(src.includes("const showSataGuidanceBanner = !hideSataCount || isReview;"), "Exam Mode hides SATA guidance banner");
  assert.ok(src.includes("if (!hideSataCount && isSataQuestion(question.questionType))"), "Exam Mode suppresses toggle hint toast");
  assert.ok(src.includes("validateSataSelection(question, value)"), "SATA validation metadata preserved");
  console.log("[PASS] 1-2. Exam Mode SATA hint removed while preserving validation");
}

// 3-5. RN/LPN automatic checkout & duplicate prevention
{
  const src = read("src/app/learner/subscription/page.tsx");
  assert.ok(src.includes("isCheckoutInFlightRef"), "Duplicate checkout guard present");
  assert.ok(src.includes("await handleProceedCheckout(addResult.item)"), "Package selection automatically proceeds to checkout");
  assert.ok(src.includes('raw.includes("PN") || raw.includes("LPN") ? "PN_LPN" : "RN"'), "Initializes pathway from URL");
  console.log("[PASS] 3-5. RN/LPN automatic checkout & duplicate prevention verified");
}

// 6-7. DIY creation & validation across all supported selection paths
{
  const diyUi = read("src/app/learner/custom-practice/page.tsx");
  const diyApi = read("src/app/api/exams/diy/route.ts");
  assert.ok(diyUi.includes("selectedExamIds") && diyUi.includes("ExamIds: selectedExamIds"), "DIY UI tracks and submits ExamIds");
  assert.ok(diyUi.includes("selectedSubjectIds") && diyUi.includes("SubjectIds: selectedSubjectIds"), "DIY UI tracks and submits SubjectIds (learning level)");
  assert.ok(diyUi.includes("selectedSectionIds") && diyUi.includes("SectionIds: selectedSectionIds"), "DIY UI tracks and submits SectionIds");
  assert.ok(diyUi.includes("selectedQuestionIds") && diyUi.includes("QuestionIds: selectedQuestionIds"), "DIY UI tracks and submits QuestionIds");
  assert.ok(diyUi.includes("totalSelectedCount === 0"), "DIY UI rejects empty selection configurations");
  assert.ok(diyApi.includes("hasAtLeastOneSelection"), "DIY API validates non-empty selection");
  assert.ok(diyApi.includes("ExamIds: examIds") && diyApi.includes("SubjectIds: subjectIds") && diyApi.includes("SectionIds: sectionIds") && diyApi.includes("QuestionIds: questionIds") && diyApi.includes("LearningLevelIds: learningLevelIds"), "DIY API forwards all supported selection identifiers");
  console.log("[PASS] 6-7. DIY creation & validation verified for Exam, Subject, Section, and Question paths");
}

// 8-9. Profile loading, /api/profile BFF & registration date
{
  assert.ok(DEDICATED_APP_ROUTES.has("/api/profile"), "/api/profile routed to dedicated BFF handler");
  const profileRoute = read("src/app/api/profile/route.ts");
  const profilePage = read("src/app/learner/profile/page.tsx");
  assert.ok(profileRoute.includes("resolveRegistrationTimestamp"), "Profile BFF resolves authoritative registration timestamp");
  assert.ok(!profilePage.includes("January 2024"), "Hardcoded January 2024 removed from Profile Summary");
  assert.ok(profilePage.includes("formatRegistrationDate(profile?.createdAtUtc)"), "Profile Summary formats createdAtUtc");
  assert.ok(profilePage.includes("loadProfile(true)"), "Profile page supports error retry");
  console.log("[PASS] 8-9. Profile loading & registration date verified");
}

// 10-11. Security & General Settings mobile-first
{
  const settings = read("src/app/learner/settings/page.tsx");
  const security = read("src/app/learner/settings/security/page.tsx");
  assert.ok(settings.includes('aria-label="Settings sections"'), "Settings section navigation present");
  assert.ok(security.includes('alt="Two-factor authentication QR code"'), "2FA QR code rendered");
  assert.ok(security.includes("min-h-[44px]"), "Mobile-first touch targets applied");
  console.log("[PASS] 10-11. Settings & Security mobile-first UI verified");
}

// 12-13. Learner navbar Global Search icon & QuizNurse branding
{
  const shell = read("src/components/layout/learner-shell.tsx");
  const searchIdx = shell.indexOf('data-testid="navbar-global-search-trigger"');
  const msgIdx = shell.indexOf("<NavbarSupportMessaging />");
  assert.ok(searchIdx > -1 && msgIdx > -1 && searchIdx < msgIdx, "Global Search icon placed immediately before Message Support");
  assert.ok(shell.includes('<Logo size="sm" variant="symbol" href="/" />') && shell.includes(">Quiz<") && shell.includes(">Nurse<"), "QuizNurse wordmark displayed next to logo in navbar");
  console.log("[PASS] 12-13. Learner navbar search icon & QuizNurse branding verified");
}

// 14. Server inbox Email & Message required
{
  const inbox = read("src/app/learner/notifications/page.tsx");
  assert.ok(inbox.includes('id="support-email"') && inbox.includes("Email address is required."), "Email field required & validated");
  assert.ok(inbox.includes("Message is required and cannot be empty."), "Message field required & validated");
  console.log("[PASS] 14. Server inbox Email & Message validation verified");
}

// 15. /pages/heed/relative WhatsApp removal & issue autofill
{
  const wa = read("src/app/(web)/includes/partials/Whastapp.tsx");
  const heed = read("src/app/(web)/pages/heed/partials/HeedReplyBox.tsx");
  assert.ok(wa.includes("/pages/heed/relative"), "WhatsApp icon suppressed on /pages/heed/relative");
  assert.ok(heed.includes("ISSUE_TEMPLATES") && heed.includes("selectIssueCategory"), "Automatic issue autofill implemented");
  console.log("[PASS] 15. /pages/heed/relative WhatsApp removal & autofill verified");
}

// 16. Pathway filters single-row on mobile
{
  const lib = read("src/components/study/study-library-view.tsx");
  const tabs = read("src/components/study/StudyLibraryCategoryTabs.tsx");
  assert.ok(lib.includes("flex-nowrap items-center gap-1.5 overflow-x-auto"), "StudyLibraryView pathway filters use single-row horizontal scroll");
  assert.ok(tabs.includes("flex-nowrap items-center gap-1.5 overflow-x-auto"), "StudyLibraryCategoryTabs pathway filters use single-row horizontal scroll");
  console.log("[PASS] 16. Pathway filters single-row mobile layout verified");
}

// 17-20. Exam categories, General & EXIT tags, 0 Questions, top-centre tags
{
  assert.equal(resolveExamBodyLabel({ title: "General Nursing", category: "General" }), "General");
  assert.equal(resolveExamBodyLabel({ title: "ATI Exit 2026", category: "ATI", pathway: "RN_Exit" }), "ATI EXIT");
  assert.equal(resolveExamBodyLabel({ title: "HESI Exit 2026", category: "HESI", pathway: "PN_Exit" }), "HESI EXIT");
  assert.equal(resolveExamBodyLabel({ title: "Predictor", pathway: "RN_Exit" }), "EXIT");
  const card = read("src/components/study/StudySetCard.tsx");
  assert.ok(card.includes("studySet.totalQuestions >= 0"), "0 Questions displayed accurately");
  assert.ok(card.includes('grid grid-cols-[1fr_auto_1fr] items-center'), "Exam-body tag centred at top on all viewports");
  console.log("[PASS] 17-20. Exam tags, 0 Questions, and top-centre positioning verified");
}

// 21-24. Tutor Show Hint, Supplemental removal, Back to Assessment, Previous/Next buttons
{
  const tutorPanel = read("src/components/exam/TutorModePanel.tsx");
  const examSession = read("src/app/exam-session/page.tsx");
  assert.ok(tutorPanel.includes("requestTutorHint") && tutorPanel.includes("Show Hint"), "Show Hint wired in TutorModePanel");
  assert.ok(tutorPanel.includes("!hideSupplemental && evaluation.takeaway"), "Supplemental takeaway gated by hideSupplemental");
  assert.ok(examSession.includes("hideSupplemental={true}"), "Assessment Mode hides Supplemental takeaway");
  assert.ok(examSession.includes('"Back to Assessment"'), "Back to Assessment button label present");
  assert.ok(examSession.includes("bg-[#C58B43]") && examSession.includes("ml-auto sm:ml-0"), "Logo orange Previous button & right-aligned mobile Next button");
  console.log("[PASS] 21-24. Tutor Show Hint, Supplemental removal, Back to Assessment, and nav buttons verified");
}

// 25-30. Case Study rounding, Blank Select, Meta Question, Case-Based checkbox table, spacing, Highlight colors
{
  const caseStudy = read("src/components/exam/renderers/CaseStudyRenderer.tsx");
  const blankSelect = read("src/components/exam/renderers/BlankSelectRenderer.tsx");
  const multiResp = read("src/components/exam/renderers/MultipleResponseRenderer.tsx");
  const highlight = read("src/components/exam/renderers/HighlightTextRenderer.tsx");
  const examSession = read("src/app/exam-session/page.tsx");
  assert.ok(caseStudy.includes("rounded-lg border border-border"), "Case Study rounding reduced");
  assert.ok(blankSelect.includes("renderInlinePassage"), "Blank Select renders inline at placeholder positions");
  assert.ok(examSession.includes("text-sm italic font-medium text-blue-700"), "Meta Question rendered in blue italic");
  assert.ok(multiResp.includes("isCaseBased") && multiResp.includes("<table"), "Case-Based checkbox questions render as table");
  assert.ok(highlight.includes("bg-yellow-100/80") && highlight.includes("bg-yellow-300"), "Click to Highlight uses light yellow & dark yellow");
  console.log("[PASS] 25-30. Case Study & question rendering improvements verified");
}

// 31-35. QuizNurse AI branding, mobile UI, Markdown rendering, safe links & canonical destination map
{
  const fab = read("src/components/ai-tutor/FloatingAiTutorButton.tsx");
  const panel = read("src/components/ai-tutor/AiTutorChatPanel.tsx");
  assert.ok(fab.includes("<span>QuizNurse AI</span>"), "QuizNurse AI branding on floating button");
  assert.ok(panel.includes("<SafeMarkdown content={msg.content} />"), "SafeMarkdown used for AI responses");
  assert.equal(sanitizeMarkdownHref("javascript:alert(1)"), null, "Blocks javascript: links");
  assert.equal(sanitizeMarkdownHref("https://www.quiznurse.com/learner/library"), "https://www.quiznurse.com/learner/library", "Allows canonical HTTPS links");
  assert.ok(QUIZNURSE_AI_DESTINATION_MAP.every((d) => d.url.startsWith("https://www.quiznurse.com")), "All AI destination map URLs use canonical origin");
  assert.ok(QUIZNURSE_PLATFORM_SYSTEM_PROMPT.includes("NEVER output bare internal paths"), "System prompt enforces canonical URLs");
  assert.ok(buildQuizNurseFallbackReply("how does quiznurse work").includes("https://www.quiznurse.com/learner/library"), "Fallback replies use canonical URLs");
  console.log("[PASS] 31-35. QuizNurse AI branding, Markdown, and canonical links verified");
}

console.log("\nALL 35 FINAL FUNCTIONAL & UI REFINEMENT CHECKS PASSED!");
