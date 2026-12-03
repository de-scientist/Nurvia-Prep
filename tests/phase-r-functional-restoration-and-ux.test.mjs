import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { registerHooks } from "node:module";
import ts from "typescript";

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
          return {
            url: new URL(`file:///${candidate.replace(/\\/g, "/")}`).href,
            shortCircuit: true,
          };
        }
      }
    }
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL?.startsWith("file://")
    ) {
      const parentDir = path.dirname(
        new URL(context.parentURL).pathname.replace(/^\/([A-Za-z]:)/, "$1")
      );
      const base = path.resolve(parentDir, specifier);
      for (const ext of ["", ".ts", ".tsx", ".mjs", ".js"]) {
        const candidate = ext && !base.endsWith(ext) ? `${base}${ext}` : base;
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return {
            url: new URL(`file:///${candidate.replace(/\\/g, "/")}`).href,
            shortCircuit: true,
          };
        }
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
          jsx: ts.JsxEmit.Preserve,
          esModuleInterop: true,
        },
        fileName: filePath,
      });
      return { format: "module", source: compiled.outputText, shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});

const consolidation = await import("../src/lib/study-library/curriculum-consolidation.ts");
const subjectFilters = await import("../src/lib/study-library/subject-filters.ts");
const { sanitizeInternalDestination } = await import("../src/lib/subscriptions/subscriptionCart.ts");

const {
  buildCoursesByIdMap,
  buildProgramsByIdMap,
  partitionAuthorizedSubjects,
  consolidateRnAndLpnSubjects,
  buildExamsBySubjectMap,
  extractExitSubjectYear,
} = consolidation;

const {
  isExcludedSubjectFilterEntry,
  simplifySubjectName,
  normalizeSubjectFilterEntries,
  matchesSubjectFilter,
} = subjectFilters;

console.log("=== PHASE R: FUNCTIONAL RESTORATION, CONSOLIDATION & UX REGRESSION SUITE ===\n");

// ---------------------------------------------------------------------------
// 1. Workstream A: RN/LPN Consolidation & Exit Exam Year-Based Merging
// ---------------------------------------------------------------------------
{
  const programs = [
    { id: 6, name: "LPN Nursing Exams" },
    { id: 9, name: "RN Nursing Exams" },
  ];
  const courses = [
    { id: 34, guidId: "c-ati-rn", programId: 9, name: "Rhenis A-T Exams-RN" },
    { id: 38, guidId: "c-gen-rn", programId: 9, name: "Rhenis GENERAL Exams" },
    { id: 36, guidId: "c-ati-exit-rn", programId: 9, name: "Rhenis A-T EXIT Exams-RN" },
    { id: 37, guidId: "c-hesi-exit-rn", programId: 9, name: "Rhenis H-S EXIT RN Exams" },
    { id: 21, guidId: "c-ati-lpn", programId: 6, name: "Rhenis A-T Exams-LPN" },
    { id: 23, guidId: "c-ati-exit-lpn", programId: 6, name: "Rhenis A-T EXIT Exams-LPN" },
    { id: 24, guidId: "c-hesi-exit-lpn", programId: 6, name: "Rhenis H-S EXIT Exams-LPN" },
  ];
  const rawSubjects = [
    { id: 122, guidId: "s-cap-rn", courseId: 34, name: "Capstone-RN" },
    { id: 51, guidId: "s-cap-lpn", courseId: 21, name: "Capstone-LPN" },
    { id: 124, guidId: "s-cust-rn", courseId: 34, name: "Custom RN Exams" },
    { id: 52, guidId: "s-cust-lpn", courseId: 21, name: "Custom LPN Exams" },
    { id: 135, guidId: "s-cba-1", courseId: 34, name: "Concept-Based Assessment Level Exams" },
    { id: 160, guidId: "s-cba-2", courseId: 38, name: "Concept Based Level Assessment (RN Gen)" },
    { id: 152, guidId: "s-ati-exit-rn-26", courseId: 36, name: "RN Rhenis predictor Exams-2026" },
    { id: 77, guidId: "s-ati-exit-lpn-26", courseId: 23, name: "LPN Rhenis Predictor Exam-2026" },
    { id: 151, guidId: "s-ati-exit-rn-25", courseId: 36, name: "RN Rhenis predictor Exams-2025" },
    { id: 76, guidId: "s-ati-exit-lpn-25", courseId: 23, name: "LPN Rhenis Predictor Exam-2025" },
    { id: 156, guidId: "s-hesi-exit-rn-26", courseId: 37, name: "H-S Exit exams (RN)-2026" },
    { id: 155, guidId: "s-hesi-exit-rn-25", courseId: 37, name: "H-S Exit exams (RN)-2025" },
    { id: 80, guidId: "s-hesi-exit-lpn-25", courseId: 24, name: "H-S Exit exams (LPN)-2025" },
  ];
  const rawExams = [
    { id: "e1", programId: 9, subjectId: 122, subjectGuidId: "s-cap-rn", title: "Capstone RN 1", questionsCount: 50, academicYear: 2026 },
    { id: "e2", programId: 6, subjectId: 51, subjectGuidId: "s-cap-lpn", title: "Capstone LPN 1", questionsCount: 40, academicYear: 2026 },
    { id: "e3", programId: 9, subjectId: 124, subjectGuidId: "s-cust-rn", title: "Custom RN 1", questionsCount: 60, academicYear: 2026 },
    { id: "e4", programId: 6, subjectId: 52, subjectGuidId: "s-cust-lpn", title: "Custom LPN 1", questionsCount: 30, academicYear: 2026 },
    { id: "e5", programId: 9, subjectId: 135, subjectGuidId: "s-cba-1", title: "CBA Level 1", questionsCount: 75, academicYear: 2026 },
    { id: "e6", programId: 9, subjectId: 160, subjectGuidId: "s-cba-2", title: "CBA Gen 1", questionsCount: 55, academicYear: 2025 },
    { id: "e7", programId: 9, subjectId: 152, subjectGuidId: "s-ati-exit-rn-26", title: "ATI RN 2026", questionsCount: 150, academicYear: 2026 },
    { id: "e8", programId: 6, subjectId: 77, subjectGuidId: "s-ati-exit-lpn-26", title: "ATI LPN 2026", questionsCount: 150, academicYear: 2026 },
    { id: "e9", programId: 9, subjectId: 151, subjectGuidId: "s-ati-exit-rn-25", title: "ATI RN 2025", questionsCount: 150, academicYear: 2026 }, // intentionally mislabeled 2026 on exam
    { id: "e10", programId: 6, subjectId: 76, subjectGuidId: "s-ati-exit-lpn-25", title: "ATI LPN 2025", questionsCount: 150, academicYear: 2025 },
    { id: "e11", programId: 9, subjectId: 156, subjectGuidId: "s-hesi-exit-rn-26", title: "HESI RN 2026", questionsCount: 120, academicYear: 2026 },
    { id: "e12", programId: 9, subjectId: 155, subjectGuidId: "s-hesi-exit-rn-25", title: "HESI RN 2025", questionsCount: 120, academicYear: 2026 },
    { id: "e13", programId: 6, subjectId: 80, subjectGuidId: "s-hesi-exit-lpn-25", title: "HESI LPN 2025", questionsCount: 120, academicYear: 2025 },
  ];

  const coursesById = buildCoursesByIdMap(courses);
  const programsById = buildProgramsByIdMap(programs);
  const { rnSubjects, lpnSubjects } = partitionAuthorizedSubjects(rawSubjects, coursesById, programsById);
  const examsBySubject = buildExamsBySubjectMap(rawExams);
  const cards = consolidateRnAndLpnSubjects(rnSubjects, lpnSubjects, examsBySubject);

  // Capstone merged COMMON
  const capCard = cards.find((c) => c.title === "Capstone");
  assert.ok(capCard, "Capstone must be consolidated into a single card");
  assert.equal(capCard.classification, "COMMON");
  assert.equal(capCard.rnExamCount, 1);
  assert.equal(capCard.pnExamCount, 1);
  assert.equal(capCard.totalQuestions, 90);

  // Custom Exams merged COMMON
  const customCard = cards.find((c) => c.title === "Custom Exams");
  assert.ok(customCard, "Custom RN & LPN must be consolidated into Custom Exams");
  assert.equal(customCard.classification, "COMMON");
  assert.equal(customCard.rnExamCount, 1);
  assert.equal(customCard.pnExamCount, 1);
  assert.equal(customCard.totalQuestions, 90);

  // Concept-Based Assessment merged within RN
  const cbaCards = cards.filter((c) => c.title.toLowerCase().includes("concept"));
  assert.equal(cbaCards.length, 1, "Concept-Based Assessment RN sources must consolidate into 1 RN_ONLY card");
  assert.equal(cbaCards[0].classification, "RN_ONLY");
  assert.equal(cbaCards[0].rnExamCount, 2);
  assert.equal(cbaCards[0].totalQuestions, 130);

  // Exit exams merged by provider series + year, preserving true authoritative year (2025 stays 2025!)
  assert.equal(extractExitSubjectYear("RN Rhenis predictor Exams-2025"), 2025);
  assert.equal(extractExitSubjectYear("H-S Exit exams (RN)-2026"), 2026);
  const ati2026 = cards.find((c) => c.title === "ATI Predictor Exams (2026)");
  const ati2025 = cards.find((c) => c.title === "ATI Predictor Exams (2025)");
  const hesi2026 = cards.find((c) => c.title === "HESI Exit Exams (2026)");
  const hesi2025 = cards.find((c) => c.title === "HESI Exit Exams (2025)");
  assert.ok(ati2026 && ati2025 && hesi2026 && hesi2025, "All 4 year-grouped exit cards must exist");
  assert.equal(ati2026.classification, "COMMON");
  assert.equal(ati2026.academicYear, 2026);
  assert.equal(ati2025.academicYear, 2025, "2025 exit collection must retain year 2025 even if an exam inside has 2026");
  assert.equal(hesi2026.classification, "RN_ONLY");
  assert.equal(hesi2026.academicYear, 2026);
  assert.equal(hesi2025.classification, "COMMON");
  assert.equal(hesi2025.academicYear, 2025);

  // Total exams accounted for (13/13)
  const totalAccounted = cards.reduce((sum, c) => sum + c.totalExams, 0);
  assert.equal(totalAccounted, rawExams.length, "Zero examinations may be lost during consolidation");

  // Verify dedicated ALL EXIT EXAMS section and year grouping in StudyLibraryView
  const librarySrc = fs.readFileSync(
    path.join(repoRoot, "src/components/study/study-library-view.tsx"),
    "utf8"
  );
  assert.ok(librarySrc.includes('data-testid="all-exit-exams-section"'), "Dedicated ALL EXIT EXAMS section must be rendered");
  assert.ok(librarySrc.includes('data-testid="regular-subjects-grid"'), "Ordinary subjects must remain separate from Exit Exams");
  assert.ok(librarySrc.includes("exitYearGroups"), "ALL EXIT EXAMS must organize cards by year");
  assert.ok(librarySrc.includes("exit-year-group-"), "Year groups must expose visible year containers");
  console.log("[PASS] Workstream A: RN/LPN consolidation, Exit Exam year-based merging, and dedicated ALL EXIT EXAMS section verified");
}

// ---------------------------------------------------------------------------
// 2. Workstream B: EXIT-EXAMS removed & Single Adaptive Predictor Filter
// ---------------------------------------------------------------------------
{
  assert.equal(isExcludedSubjectFilterEntry("EXIT-EXAMS"), true);
  assert.equal(isExcludedSubjectFilterEntry("Exit Exams"), true);
  assert.equal(isExcludedSubjectFilterEntry("H-S Exit exams -2026"), true);
  assert.equal(isExcludedSubjectFilterEntry("HESI Exit Exams (2025)"), true);
  assert.equal(isExcludedSubjectFilterEntry("All Exits"), true);
  assert.equal(isExcludedSubjectFilterEntry("Predictor"), false, "Single adaptive Predictor filter must be allowed");

  assert.equal(simplifySubjectName("RN Rhenis predictor Exams-2026"), "Predictor");
  assert.equal(simplifySubjectName("LPN Rhenis Predictor Exam-2025"), "Predictor");
  assert.equal(simplifySubjectName("ATI Predictor Exams (2026)"), "Predictor");

  const normalized = normalizeSubjectFilterEntries([
    "Medical-Surgical Nursing",
    "EXIT-EXAMS",
    "H-S Exit exams -2026",
    "H-S Exit exams -2025",
    "RN Rhenis predictor Exams-2026",
    "RN Rhenis predictor Exams-2025",
    "LPN Rhenis Predictor Exam-2026",
    "LPN Rhenis Predictor Exam-2024",
    "Custom RN",
    "Custom LPN",
    "Capstone",
  ]);
  const labels = normalized.map((x) => x.label);
  assert.equal(labels.filter((l) => l === "Predictor").length, 1, "Must produce exactly ONE Predictor filter");
  assert.ok(!labels.some((l) => /exit/i.test(l)), "No EXIT-EXAMS filter entry may appear in ordinary subject filters");
  assert.equal(labels.filter((l) => l === "Custom Exams").length, 1, "Custom RN & LPN must normalize to one filter");
  assert.equal(matchesSubjectFilter("ATI Predictor Exams (2026)", "Predictor"), true);
  assert.equal(matchesSubjectFilter("Pharmacology", "Predictor"), false);

  const librarySrc = fs.readFileSync(
    path.join(repoRoot, "src/components/study/study-library-view.tsx"),
    "utf8"
  );
  assert.ok(
    librarySrc.includes('const isPredictorFilterActive = selectedSubjectFilter === "Predictor"') &&
      librarySrc.includes('pathway === "RN"') &&
      librarySrc.includes('"RN_Exit"') &&
      librarySrc.includes('"PN_Exit"'),
    "Predictor filter must adapt dynamically to RN, LPN, and All Pathways"
  );
  console.log("[PASS] Workstream B: EXIT-EXAMS excluded from subject filters and single adaptive Predictor filter verified");
}

// ---------------------------------------------------------------------------
// 3. Workstream C & D: Next Item Scroll Reset & Desktop/Mobile Control Order
// ---------------------------------------------------------------------------
{
  const examSessionSrc = fs.readFileSync(
    path.join(repoRoot, "src/app/exam-session/page.tsx"),
    "utf8"
  );
  assert.ok(examSessionSrc.includes("questionTopRef"), "exam-session must maintain questionTopRef");
  assert.ok(examSessionSrc.includes('data-testid="active-question-top"'), "Sequential question top anchor must be present");
  assert.ok(
    examSessionSrc.includes("window.scrollTo({ top: 0, left: 0, behavior:") &&
      examSessionSrc.includes("requestAnimationFrame(resetViewport)") &&
      examSessionSrc.includes("anchor.focus({ preventScroll: true })"),
    "Next Item navigation must perform post-render scroll reset and accessible focus without resetting answers/flags/timer"
  );

  const examShellSrc = fs.readFileSync(
    path.join(repoRoot, "src/components/layout/exam-shell.tsx"),
    "utf8"
  );
  const toolbarStart = examShellSrc.indexOf('data-testid="desktop-exam-control-sequence"');
  assert.ok(toolbarStart > 0, "Desktop exam control sequence container must exist");
  const toolbarSlice = examShellSrc.slice(toolbarStart, toolbarStart + 6500);
  const flagIdx = toolbarSlice.indexOf('data-testid="desktop-flag-button"');
  const stagesIdx = toolbarSlice.indexOf("{desktopStageBar}");
  const layoutIdx = toolbarSlice.indexOf('data-testid="desktop-layout-controls"');
  const qListIdx = toolbarSlice.indexOf('data-testid="desktop-question-list-button"');
  assert.ok(
    flagIdx > 0 && stagesIdx > flagIdx && layoutIdx > stagesIdx && qListIdx > layoutIdx,
    "Desktop control order must be strictly: Flag -> Assessment/Results/Review/Tutor -> Layout Controls -> Question List"
  );

  const stageBarSrc = fs.readFileSync(
    path.join(repoRoot, "src/components/exam/StageProgressBar.tsx"),
    "utf8"
  );
  assert.ok(stageBarSrc.includes('data-testid="desktop-stage-progress-stepper"'), "Compact desktop stage stepper must exist");
  console.log("[PASS] Workstreams C & D: Next Item scroll reset and desktop/mobile control sequence verified");
}

// ---------------------------------------------------------------------------
// 4. Workstream E: Exam Body Tag Centered in Top Metadata Row
// ---------------------------------------------------------------------------
{
  const cardSrc = fs.readFileSync(
    path.join(repoRoot, "src/components/study/StudySetCard.tsx"),
    "utf8"
  );
  const metaStart = cardSrc.indexOf('data-testid="exam-card-metadata-row"');
  const middleStart = cardSrc.indexOf("Middle Section:");
  assert.ok(metaStart > 0 && middleStart > metaStart, "Metadata row must precede Middle Section");
  const metaRow = cardSrc.slice(metaStart, middleStart);
  const qCountIdx = metaRow.indexOf("studySet.totalQuestions");
  const bodyIdx = metaRow.indexOf('data-testid="exam-body-badge"');
  const seasonYearIdx = metaRow.indexOf("studySet.season");
  assert.ok(
    qCountIdx > 0 && bodyIdx > qCountIdx && seasonYearIdx > bodyIdx,
    "Exam Body badge must sit centrally in the top metadata row between question count and season/year"
  );
  assert.ok(
    metaRow.includes("sm:grid-cols-[1fr_auto_1fr]") && metaRow.includes("sm:justify-self-center"),
    "Top metadata row must use balanced 3-column desktop alignment with centered Exam Body badge"
  );
  console.log("[PASS] Workstream E: Exam Body tag centered in StudySetCard top metadata row verified");
}

// ---------------------------------------------------------------------------
// 5. Workstreams F & G: Auth Return-To Continuity & Laptop Post-Login Navigation
// ---------------------------------------------------------------------------
{
  const signInSrc = fs.readFileSync(
    path.join(repoRoot, "src/app/sign-in/page.tsx"),
    "utf8"
  );
  const submitIdx = signInSrc.indexOf("async function handleSubmit");
  assert.ok(submitIdx > 0);
  const submitBody = signInSrc.slice(submitIdx);
  const resolveTargetIdx = submitBody.indexOf("const targetDestination = safeReturnTo()");
  const clearCtxIdx = submitBody.indexOf("clearAuthReturnContext()");
  const navIdx = submitBody.indexOf("navigateToDestination(targetDestination)");
  assert.ok(
    resolveTargetIdx > 0 && clearCtxIdx > resolveTargetIdx && navIdx > clearCtxIdx,
    "Sign-in must resolve targetDestination BEFORE clearing authReturnContext, then navigate automatically"
  );
  assert.ok(
    signInSrc.includes("window.location.assign(safeTarget)") &&
      signInSrc.includes("router.refresh()") &&
      signInSrc.includes("isRedirecting"),
    "Post-login navigation must bypass stale unauthenticated RSC cache and transition immediately without manual refresh"
  );

  // Open-redirect guard check
  assert.equal(sanitizeInternalDestination("https://evil.example/exam-session"), null);
  assert.equal(sanitizeInternalDestination("//evil.example/learner"), null);
  assert.equal(
    sanitizeInternalDestination("/exam-session?examId=42&mode=Tutor&layout=Sequential&pathway=RN&subject=Pharmacology"),
    "/exam-session?examId=42&mode=Tutor&layout=Sequential&pathway=RN&subject=Pharmacology"
  );

  const actionsSrc = fs.readFileSync(
    path.join(repoRoot, "src/components/study/StudySetCardActions.tsx"),
    "utf8"
  );
  assert.ok(
    actionsSrc.includes('params.set("pathway", context.pathway)') &&
      actionsSrc.includes('params.set("subject", context.subject)'),
    "StudySetCardActions must preserve pathway and subject alongside examId, mode, and layout in returnTo"
  );
  console.log("[PASS] Workstreams F & G: Return-to continuity and automatic post-login navigation verified");
}

console.log("\nALL PHASE R FUNCTIONAL RESTORATION & UX TESTS PASSED!");
