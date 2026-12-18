import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  normalizeExhibits,
} from "../src/lib/content/case-study-normalizer-core.mjs";
import {
  computeBoundedQuestionIndex,
  resolveArrowKeyDirection,
  shouldIgnoreQuestionArrowKey,
} from "../src/lib/attempts/keyboard-navigation.ts";
import {
  INITIAL_CALCULATOR_STATE,
  handleCalculatorInput,
} from "../src/lib/standard-calculator.ts";

const repoRoot = process.cwd();
const read = (relPath) => fs.readFileSync(path.join(repoRoot, relPath), "utf8");

describe("Final Assessment Experience, Free 10-Question Access, Review Mode & Calculator", () => {
  it("1. Blank Select & Clinical Case Exhibits: excludes BlankSelectData from exhibits, stacks vertically, and prevents duplicate Meta Questions", () => {
    const normalized = normalizeExhibits([
      {
        id: "ex-1",
        title: "Nurses' Notes",
        content: "Day 1, 0900: Client admitted with confusion.",
      },
      {
        id: "ex-blank-data",
        title: "The client is at risk for developing [blank1] based on [blank2].",
        prerequisites: "BlankSelectData",
        content: "BlankSelectData",
      },
    ]);
    assert.equal(normalized.length, 1);
    assert.equal(normalized[0].title, "Nurses' Notes");

    const loaderSrc = read("src/lib/attempts/live-exam-loader.ts");
    assert.ok(loaderSrc.includes("blankselectdata"), "live-exam-loader strips BlankSelectData sentinel");
    assert.ok(loaderSrc.includes("blankSelectContentItem"), "live-exam-loader extracts BlankSelectData sentence template");

    const caseStudySrc = read("src/components/exam/renderers/CaseStudyRenderer.tsx");
    assert.ok(!caseStudySrc.includes("lg:grid-cols-12"), "CaseStudyRenderer must not use side-by-side layout on large screens");
    assert.ok(caseStudySrc.includes("flex flex-col"), "CaseStudyRenderer stacks exhibits above questions across desktop and mobile");
    const exhPos = caseStudySrc.indexOf('data-testid="clinical-case-exhibits"');
    const metaPos = caseStudySrc.indexOf('data-testid="meta-question-instruction"');
    const innerPos = caseStudySrc.indexOf("{innerContent}");
    assert.ok(exhPos !== -1 && metaPos > exhPos && innerPos > metaPos, "Exhibits -> Meta Question -> Answer controls order enforced");

    const reviewWorkspaceSrc = read("src/components/exam/ReviewWorkspace.tsx");
    assert.ok(
      reviewWorkspaceSrc.includes("!isCaseStudyQuestion(question.questionType)"),
      "ReviewWorkspace suppresses duplicate top metaStem for case-study items"
    );

    const blankSelectSrc = read("src/components/exam/renderers/BlankSelectRenderer.tsx");
    assert.ok(blankSelectSrc.includes("isMetaDuplicate"), "BlankSelectRenderer prevents duplicating metaStem as passage");
  });

  it("2. Keyboard navigation: Up/Down scroll page (null nav), Left/Right navigate questions, calculator & inputs ignored", () => {
    assert.equal(resolveArrowKeyDirection("ArrowUp"), null);
    assert.equal(resolveArrowKeyDirection("ArrowDown"), null);
    assert.equal(resolveArrowKeyDirection("ArrowLeft"), "prev");
    assert.equal(resolveArrowKeyDirection("ArrowRight"), "next");

    assert.equal(computeBoundedQuestionIndex(0, 10, "prev"), 0);
    assert.equal(computeBoundedQuestionIndex(9, 10, "next"), 9);

    assert.equal(shouldIgnoreQuestionArrowKey({ tagName: "INPUT" }), true);
    assert.equal(shouldIgnoreQuestionArrowKey({ tagName: "SELECT" }), true);
    assert.equal(shouldIgnoreQuestionArrowKey({ tagName: "TEXTAREA" }), true);
    assert.equal(shouldIgnoreQuestionArrowKey({ tagName: "DIV", isContentEditable: true }), true);
    assert.equal(
      shouldIgnoreQuestionArrowKey({
        tagName: "BUTTON",
        getAttribute: () => null,
        closest: (sel) => (sel.includes("data-quiznurse-calculator") ? {} : null),
      }),
      true
    );
  });

  it("3. Subscription CTA: Subscribe Now wording with preserved checkout flow", () => {
    const subPage = read("src/app/learner/subscription/page.tsx");
    assert.ok(subPage.includes('"Subscribe Now"'), "Subscription card CTA must read Subscribe Now");
    assert.ok(!subPage.includes('"Add to Cart"'), "Add to Cart CTA must be replaced");
    assert.ok(subPage.includes("handleProceedCheckout") && subPage.includes("isCheckoutInFlightRef"));
  });

  it("4. Dedicated Review Mode: Tutor Mode -> Exam Mode -> Review Mode order, faint blue styling, and first-10 restriction", () => {
    const actionsSrc = read("src/components/study/StudySetCardActions.tsx");
    const gridSlice = actionsSrc.slice(actionsSrc.indexOf("grid-cols-3"));
    const tutorIdx = gridSlice.indexOf('"Tutor Mode"');
    const examIdx = gridSlice.indexOf('"Exam Mode"');
    const reviewIdx = gridSlice.indexOf('"Review Mode"');
    assert.ok(tutorIdx !== -1 && examIdx > tutorIdx && reviewIdx > examIdx, "Button order must be Tutor Mode -> Exam Mode -> Review Mode");
    assert.ok(actionsSrc.includes("bg-blue-500/10"), "Review button uses faint blue styling");

    const reviewContentRoute = read("src/app/api/exams/[examId]/review-content/route.ts");
    assert.ok(reviewContentRoute.includes("loaded.questions.slice(0, 10)"), "Free learners only receive first 10 questions in Review Mode");
    assert.ok(!reviewContentRoute.includes("hasSavedResponses"), "Independent Review Mode must not require previous saved responses");

    const attemptReviewRoute = read("src/app/api/attempts/[attemptId]/review/route.ts");
    assert.ok(attemptReviewRoute.includes("reviewQuestions.slice(0, 10)"), "Attempt review route enforces first-10 limit for free learners");
  });

  it("5. QuizNurse Standard Calculator: arithmetic, decimals, %, ±, C, CE, backspace, chained ops, divide-by-zero, branding", () => {
    const runSeq = (keys) => keys.reduce((s, k) => handleCalculatorInput(s, k), INITIAL_CALCULATOR_STATE);

    assert.equal(runSeq(["2", "+", "3", "="]).display, "5");
    assert.equal(runSeq(["9", "-", "4", "="]).display, "5");
    assert.equal(runSeq(["6", "×", "7", "="]).display, "42");
    assert.equal(runSeq(["8", "÷", "2", "="]).display, "4");
    assert.equal(runSeq(["0", ".", "1", "+", "0", ".", "2", "="]).display, "0.3");
    assert.equal(runSeq(["5", "0", "+", "1", "0", "%", "="]).display, "55");
    assert.equal(runSeq(["5", "±"]).display, "-5");
    assert.equal(runSeq(["1", "2", "3", "⌫"]).display, "12");
    assert.equal(runSeq(["5", "+", "9", "CE", "3", "="]).display, "8");
    assert.equal(runSeq(["5", "+", "3", "C"]).display, "0");
    assert.equal(runSeq(["2", "+", "3", "×", "4", "="]).display, "20");

    const divZero = runSeq(["8", "÷", "0", "="]);
    assert.equal(divZero.display, "Error");
    assert.equal(divZero.error, "Cannot divide by 0");

    const calcSrc = read("src/components/panel/exam/tools/CustomMiniCalculator.tsx");
    assert.ok(!calcSrc.includes("eval("), "Calculator must never use eval()");
    assert.ok(calcSrc.includes('data-quiznurse-calculator="true"'));
    assert.ok(calcSrc.includes("#0A6265") && calcSrc.includes("#193B42") && calcSrc.includes("#F1F6F4") && calcSrc.includes("#C58B43"));

    const examShellSrc = read("src/components/layout/exam-shell.tsx");
    assert.ok(examShellSrc.includes("<CustomMiniCalculator />"));
  });

  it("6. Global per-exam free 10-question access, gate modal, All-in-One blur, and Sequential Next disable", async () => {
    const trialService = await import("../src/lib/subscriptions/free-trial-service.ts");
    const uid = `per-exam-user-${Date.now()}`;
    const validResp = JSON.stringify({ selectedOptionId: "opt-1", kind: "single-choice" });

    // Answer 10 questions in Exam A
    for (let i = 1; i <= 10; i++) {
      const rec = trialService.recordValidAnsweredQuestion(uid, `q-${i}`, validResp, "exam-a");
      assert.equal(rec.newlyCounted, true);
    }
    assert.equal(trialService.getLearnerTrialStatus(uid, "exam-a").isExhausted, true);
    assert.equal(trialService.canLearnerAnswerQuestion(uid, "q-11", "exam-a").allowed, false);

    // Exam B must still have full 10 free questions available
    const examBStatus = trialService.getLearnerTrialStatus(uid, "exam-b");
    assert.equal(examBStatus.totalAnswered, 0);
    assert.equal(examBStatus.remaining, 10);
    assert.equal(examBStatus.isAllowed, true);
    assert.equal(trialService.canLearnerAnswerQuestion(uid, "q-1", "exam-b").allowed, true);

    const startRoute = read("src/app/api/attempts/start/[examId]/route.ts");
    assert.ok(startRoute.includes("sanitized.questions.slice(0, 10)"), "Start attempt route enforces 10-question payload boundary for free learners");
    const attemptRoute = read("src/app/api/attempts/[attemptId]/route.ts");
    assert.ok(attemptRoute.includes("sanitized.questions.slice(0, 10)"), "Active attempt route enforces 10-question payload boundary for free learners");
    const responsesRoute = read("src/app/api/attempts/[attemptId]/responses/route.ts");
    assert.ok(responsesRoute.includes("qIndex >= 10"), "Responses route blocks question 11+ for unsubscribed learners");

    const modalSrc = read("src/components/exam/TrialSubscriptionGateModal.tsx");
    assert.ok(modalSrc.includes("completed your 10 free questions"));
    assert.ok(modalSrc.includes("Review Results"));
    assert.ok(modalSrc.includes("Subscribe Now"));
    assert.ok(modalSrc.includes("Return to Library"));

    const examSessionSrc = read("src/app/exam-session/page.tsx");
    assert.ok(examSessionSrc.includes("isFreeLimited && currentIndex >= 9"), "Sequential Next disabled at question 10 boundary");
    assert.ok(examSessionSrc.includes('data-testid="all-in-one-free-gate"'), "All-in-One blurred gate present");
  });

  it("7. Performance Attempt History: displays real attempt history, filters, pagination, and review/resume links", () => {
    const perfSrc = read("src/app/learner/performance/page.tsx");
    assert.ok(perfSrc.includes('data-testid="performance-attempt-history"'));
    assert.ok(perfSrc.includes("All Attempted Exams"));
    assert.ok(perfSrc.includes("fetchAll: true"));
    assert.ok(perfSrc.includes("mode=Review"));
    assert.ok(perfSrc.includes("nurviaApi.getAttemptHistory"));
  });
});
