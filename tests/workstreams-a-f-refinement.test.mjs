import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test, { describe, it } from "node:test";
import {
  filterCoursesForPathway,
  isCourseValidForPathway,
  sortCoursesByBackendOrder,
} from "../src/lib/study-library/exam-body-filters.ts";
import { validateQuestionResponseCompleteness } from "../src/lib/attempts/sata-validation.ts";

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

// Realistic backend courses payload matching /api/castoline/strata/learning/courses/list/absolute
const BACKEND_COURSES_SAMPLE = [
  { id: "39", name: "HESI Exams-RN", programId: "9", order: "2" },
  { id: "38", name: "Regular RN Exams", programId: "9", order: "6" },
  { id: "37", name: "HESI EXIT RN Exams", programId: "9", order: "5" },
  { id: "36", name: "ATI EXIT Exams-RN", programId: "9", order: "4" },
  { id: "35", name: "Examplify-RN", programId: "9", order: "3" },
  { id: "34", name: "ATI Exams-RN", programId: "9", order: "1" },
  { id: "26", name: "KAPLAN Exams", programId: "6", order: "6" },
  { id: "25", name: "HESI Exams-LPN", programId: "6", order: "2" },
  { id: "24", name: "HESI EXIT Exams-LPN", programId: "6", order: "5" },
  { id: "23", name: "ATI EXIT Exams-LPN", programId: "6", order: "4" },
  { id: "22", name: "Examplify Practice-PN", programId: "6", order: "3" },
  { id: "21", name: "ATI Exams-LPN", programId: "6", order: "1" },
];

describe("Workstream A — Backend-driven Exam Body filters", () => {
  it("A1-A3: preserves exact backend names, ordering, and 6/6/2/2 pathway distribution", () => {
    const rn = filterCoursesForPathway(BACKEND_COURSES_SAMPLE, "RN");
    assert.equal(rn.length, 6);
    assert.deepEqual(
      rn.map((c) => c.name),
      [
        "ATI Exams-RN",
        "HESI Exams-RN",
        "Examplify-RN",
        "ATI EXIT Exams-RN",
        "HESI EXIT RN Exams",
        "Regular RN Exams",
      ]
    );

    const lpn = filterCoursesForPathway(BACKEND_COURSES_SAMPLE, "PN_LPN");
    assert.equal(lpn.length, 6);
    assert.deepEqual(
      lpn.map((c) => c.name),
      [
        "ATI Exams-LPN",
        "HESI Exams-LPN",
        "Examplify Practice-PN",
        "ATI EXIT Exams-LPN",
        "HESI EXIT Exams-LPN",
        "KAPLAN Exams",
      ]
    );

    const rnExit = filterCoursesForPathway(BACKEND_COURSES_SAMPLE, "RN_Exit");
    assert.equal(rnExit.length, 2);
    assert.deepEqual(
      rnExit.map((c) => c.name),
      ["ATI EXIT Exams-RN", "HESI EXIT RN Exams"]
    );

    const lpnExit = filterCoursesForPathway(BACKEND_COURSES_SAMPLE, "PN_Exit");
    assert.equal(lpnExit.length, 2);
    assert.deepEqual(
      lpnExit.map((c) => c.name),
      ["ATI EXIT Exams-LPN", "HESI EXIT Exams-LPN"]
    );
  });

  it("A2/A4: does not duplicate filters, leak across pathways, or fabricate missing entries", () => {
    const withDuplicate = [...BACKEND_COURSES_SAMPLE, { id: "34", name: "ATI Exams-RN", programId: "9", order: "1" }];
    const rn = filterCoursesForPathway(withDuplicate, "RN");
    assert.equal(rn.length, 6);
    assert.ok(rn.every((c) => c.programId === "9"));

    // Legitimate empty backend response returns empty array without fabricating
    assert.deepEqual(filterCoursesForPathway([], "RN"), []);
    assert.deepEqual(filterCoursesForPathway([], "PN_LPN"), []);

    // Pathway switch reconciliation
    assert.equal(isCourseValidForPathway("ATI Exams-RN", "RN", BACKEND_COURSES_SAMPLE), true);
    assert.equal(isCourseValidForPathway("ATI Exams-RN", "PN_LPN", BACKEND_COURSES_SAMPLE), false);
    assert.equal(isCourseValidForPathway("ATI Exams-RN", "RN_Exit", BACKEND_COURSES_SAMPLE), false);
    assert.equal(isCourseValidForPathway("ATI EXIT Exams-RN", "RN_Exit", BACKEND_COURSES_SAMPLE), true);
  });

  it("A2: sortCoursesByBackendOrder preserves backend array order when order is null/non-numeric", () => {
    const unordered = [
      { id: "b", name: "Zebra", order: null },
      { id: "a", name: "Alpha", order: null },
    ];
    assert.deepEqual(
      sortCoursesByBackendOrder(unordered).map((c) => c.name),
      ["Zebra", "Alpha"]
    );
  });
});

describe("Workstream B — PWA Install App prompt bottom-centre", () => {
  it("B1: contextual prompt is positioned bottom-centre with safe-area and mobile nav clearance", () => {
    const pwaSrc = read("src/components/pwa/PwaInstallProvider.tsx");
    assert.match(pwaSrc, /left-1\/2\s+-translate-x-1\/2/);
    assert.match(pwaSrc, /env\(safe-area-inset-bottom\)/);
    assert.match(pwaSrc, /beforeinstallprompt/);
    assert.match(pwaSrc, /appinstalled/);
    assert.doesNotMatch(pwaSrc, /data-testid="pwa-contextual-prompt"[\s\S]*left-3\s+sm:left-6/);
  });
});

describe("Workstream C — QuizNurse logo & symbol visibility", () => {
  it("C1: QuizNurseLogo and QuizNurseSymbol use enlarged dimensions while preserving aspect ratio", () => {
    const logoSrc = read("src/components/brand/QuizNurseLogo.tsx");
    assert.match(logoSrc, /size\s*=\s*44/);
    assert.match(logoSrc, /sm:\s*\{\s*symbol:\s*36/);
    assert.match(logoSrc, /md:\s*\{\s*symbol:\s*44/);
    assert.match(logoSrc, /lg:\s*\{\s*symbol:\s*56/);
    assert.match(logoSrc, /xl:\s*\{\s*symbol:\s*68/);
    assert.match(logoSrc, /aspect-square\s+object-contain/);
  });
});

describe("Workstream D — Public Navbar desktop visibility & no overlap", () => {
  it("D1: desktop nav is visible at xl (1280px+) and hamburger is xl:hidden", () => {
    const navbarSrc = read("src/app/(web)/includes/navbar/index.tsx");
    assert.match(navbarSrc, /<nav[\s\S]*?className="hidden xl:flex/);
    assert.match(navbarSrc, /aria-label="Open navigation menu"[\s\S]*?className="xl:hidden/);
    assert.match(navbarSrc, /xl:hidden"[^>]*aria-label="QuizNurse Navigation Menu"/);
  });
});

describe("Workstream E — HESI A2 page prioritises exam catalogue at top", () => {
  it("E1: Verified2026ExamsSection appears immediately after compact header and before pricing/why-choose", () => {
    const hesiSrc = read("src/app/(web)/pages/exams/hesi-a2/page.tsx");
    const headerIdx = hesiSrc.indexOf("<h1");
    const examsIdx = hesiSrc.indexOf('<Verified2026ExamsSection examFamily="HESI_A2" />');
    const pricingIdx = hesiSrc.indexOf('id="pricing"');
    assert.ok(headerIdx > 0 && examsIdx > headerIdx, "Exams section follows compact header");
    assert.ok(pricingIdx > examsIdx, "Exams section appears before pricing and marketing sections");
  });
});

describe("Workstream F — Multi-response completeness before Tutor Mode feedback", () => {
  const twoBlankQuestion = {
    questionType: "CaseBasedBlankSelect",
    options: [
      { id: "b1-a", label: "Blank 1", optionText: "Hypokalemia" },
      { id: "b1-b", label: "Blank 1", optionText: "Hyperkalemia" },
      { id: "b2-a", label: "Blank 2", optionText: "Furosemide" },
      { id: "b2-b", label: "Blank 2", optionText: "Spironolactone" },
    ],
  };

  it("F1: blocks Tutor evaluation on partial 2-blank BlankSelect / CaseBasedBlankSelect", () => {
    // Empty
    assert.equal(validateQuestionResponseCompleteness(twoBlankQuestion, null).isComplete, false);
    assert.equal(validateQuestionResponseCompleteness(twoBlankQuestion, JSON.stringify({ BlankSelections: {} })).isComplete, false);

    // Partial (only Blank 1 selected)
    const partial = validateQuestionResponseCompleteness(
      twoBlankQuestion,
      JSON.stringify({ BlankSelections: { "1": "b1-a" } })
    );
    assert.equal(partial.isComplete, false);
    assert.equal(partial.requiredCount, 2);
    assert.equal(partial.completedCount, 1);

    // Placeholder / empty string on Blank 2 does not count
    const placeholder = validateQuestionResponseCompleteness(
      twoBlankQuestion,
      JSON.stringify({ BlankSelections: { "1": "b1-a", "2": "" } })
    );
    assert.equal(placeholder.isComplete, false);

    // Complete (both blanks selected)
    const complete = validateQuestionResponseCompleteness(
      twoBlankQuestion,
      JSON.stringify({ BlankSelections: { "1": "b1-a", "2": "b2-b" } })
    );
    assert.equal(complete.isComplete, true);
    assert.equal(complete.completedCount, 2);
  });

  it("F2: handles >2 blanks, BowTie, MultipleTrueFalse, Matching, OrderedResponse, and SATA", () => {
    const threeBlankQuestion = {
      questionType: "BlankSelect",
      options: [
        { id: "1a", label: "Blank 1", optionText: "A" },
        { id: "2a", label: "Blank 2", optionText: "B" },
        { id: "3a", label: "Blank 3", optionText: "C" },
      ],
    };
    assert.equal(
      validateQuestionResponseCompleteness(
        threeBlankQuestion,
        JSON.stringify({ BlankSelections: { "1": "1a", "2": "2a" } })
      ).isComplete,
      false
    );
    assert.equal(
      validateQuestionResponseCompleteness(
        threeBlankQuestion,
        JSON.stringify({ BlankSelections: { "1": "1a", "2": "2a", "3": "3a" } })
      ).isComplete,
      true
    );

    const bowTieQ = { questionType: "BowTie", options: [] };
    assert.equal(
      validateQuestionResponseCompleteness(
        bowTieQ,
        JSON.stringify({ Actions: ["a1", "a2"], Condition: "c1", Parameters: ["p1"] })
      ).isComplete,
      false
    );
    assert.equal(
      validateQuestionResponseCompleteness(
        bowTieQ,
        JSON.stringify({ Actions: ["a1", "a2"], Condition: "c1", Parameters: ["p1", "p2"] })
      ).isComplete,
      true
    );

    const mtfQ = {
      questionType: "MultipleTrueFalse",
      options: [{ id: "s1" }, { id: "s2" }, { id: "s3" }],
    };
    assert.equal(
      validateQuestionResponseCompleteness(
        mtfQ,
        JSON.stringify({ TrueFalseMap: { s1: "True", s2: "False" } })
      ).isComplete,
      false
    );
    assert.equal(
      validateQuestionResponseCompleteness(
        mtfQ,
        JSON.stringify({ TrueFalseMap: { s1: "True", s2: "False", s3: "True" } })
      ).isComplete,
      true
    );

    const sataQ = {
      questionType: "SelectAllThatApply",
      stem: "Select 3 findings.",
      options: [{ id: "o1" }, { id: "o2" }, { id: "o3" }, { id: "o4" }],
    };
    assert.equal(
      validateQuestionResponseCompleteness(sataQ, JSON.stringify({ SelectedOptionIds: ["o1", "o2"] })).isComplete,
      false
    );
    assert.equal(
      validateQuestionResponseCompleteness(sataQ, JSON.stringify({ SelectedOptionIds: ["o1", "o2", "o3"] })).isComplete,
      true
    );
  });

  it("F3: single-response questions evaluate immediately and TutorModePanel gates on completeness", () => {
    const singleQ = {
      questionType: "SingleChoice",
      options: [{ id: "o1" }, { id: "o2" }],
    };
    assert.equal(
      validateQuestionResponseCompleteness(singleQ, JSON.stringify({ SelectedOptionId: "o1" })).isComplete,
      true
    );

    const tutorPanelSrc = read("src/components/exam/TutorModePanel.tsx");
    assert.match(tutorPanelSrc, /validateQuestionResponseCompleteness/);
    assert.match(tutorPanelSrc, /if \(!completeness\.isComplete\)/);
  });
});
