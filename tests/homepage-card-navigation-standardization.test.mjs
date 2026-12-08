import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  initialStudySets,
  resolveStudySetCategory,
} from "../src/lib/study-sets-data.ts";

const rootDir = process.cwd();
const readSource = (relPath) =>
  fs.readFileSync(path.join(rootDir, relPath), "utf8");

const homePageSrc = readSource("src/app/page.tsx");
const studyLibraryViewSrc = readSource("src/components/study/study-library-view.tsx");
const categoryTabsSrc = readSource("src/components/study/StudyLibraryCategoryTabs.tsx");

function buildBrowseHref(set) {
  const params = new URLSearchParams();
  if (set.pathway !== "All") params.set("track", set.pathway);
  if (set.subject) {
    params.set("subject", set.subject);
    return `/exams?${params.toString()}`;
  }
  params.set("category", resolveStudySetCategory(set));
  return `/exams?${params.toString()}`;
}

function buildStartHref(set) {
  const params = new URLSearchParams();
  if (set.pathway !== "All") params.set("track", set.pathway);
  if (set.subject) {
    params.set("subject", set.subject);
  }
  params.set("category", resolveStudySetCategory(set));
  return `/learner/library?${params.toString()}`;
}

test("1. All homepage study-set cards define canonical subjects and valid tracks", () => {
  assert.ok(initialStudySets.length >= 17, "Expected all 17 homepage study sets");
  const unauthorizedPattern = /\bnclex\b|\bged\b|\bati\s*teas\b|\bhesi\s*a2\b|\baccuplacer\b/i;

  for (const set of initialStudySets) {
    assert.ok(
      typeof set.subject === "string" && set.subject.trim().length > 0,
      `Study set ${set.id} (${set.title}) must define a non-empty subject`
    );
    assert.ok(
      !unauthorizedPattern.test(set.subject),
      `Study set ${set.id} subject "${set.subject}" must not contain unauthorized exam-family names`
    );
    assert.ok(
      ["RN", "PN_LPN", "RN_Exit", "PN_Exit", "All"].includes(set.pathway),
      `Study set ${set.id} has invalid pathway "${set.pathway}"`
    );
  }
});

test("2. Leadership card reference destinations remain exact", () => {
  const leadership = initialStudySets.find((s) => s.id === "set-ati-lead");
  assert.ok(leadership, "ATI Leadership reference card must exist");
  assert.equal(
    buildStartHref(leadership),
    "/learner/library?track=RN&subject=Leadership&category=ATI"
  );
  assert.equal(
    buildBrowseHref(leadership),
    "/exams?track=RN&subject=Leadership"
  );
});

test("3. Every study-set card resolves primary and secondary destinations without category/track conflicts", () => {
  for (const set of initialStudySets) {
    const startHref = buildStartHref(set);
    const browseHref = buildBrowseHref(set);

    assert.ok(startHref.startsWith("/learner/library?"), `${set.id} primary must route to /learner/library`);
    assert.ok(browseHref.startsWith("/exams?"), `${set.id} secondary must route to /exams`);
    assert.ok(!startHref.includes("/sign-in"), `${set.id} must not gate public library browsing at /sign-in`);

    const startParams = new URLSearchParams(startHref.split("?")[1]);
    const browseParams = new URLSearchParams(browseHref.split("?")[1]);

    if (set.pathway !== "All") {
      assert.equal(startParams.get("track"), set.pathway, `${set.id} primary track mismatch`);
      assert.equal(browseParams.get("track"), set.pathway, `${set.id} secondary track mismatch`);
    }
    assert.equal(startParams.get("subject"), set.subject, `${set.id} primary subject mismatch`);
    assert.equal(browseParams.get("subject"), set.subject, `${set.id} secondary subject mismatch`);
    assert.equal(browseParams.get("category"), null, `${set.id} secondary browse must not lock category`);

    const expectedCat = resolveStudySetCategory(set);
    assert.equal(startParams.get("category"), expectedCat, `${set.id} primary category mismatch`);
  }
});

test("4. LPN and Exit cards preserve track and exit-specific category distinctions", () => {
  const lpnCard = initialStudySets.find((s) => s.id === "set-lpn-ati-maternity");
  assert.ok(lpnCard);
  assert.equal(lpnCard.pathway, "PN_LPN");
  assert.equal(
    buildStartHref(lpnCard),
    "/learner/library?track=PN_LPN&subject=Maternal+Newborn&category=ATI"
  );
  assert.equal(
    buildBrowseHref(lpnCard),
    "/exams?track=PN_LPN&subject=Maternal+Newborn"
  );

  const exitCard = initialStudySets.find((s) => s.id === "set-ati-predictor");
  assert.ok(exitCard);
  assert.equal(exitCard.pathway, "RN_Exit");
  assert.equal(
    buildStartHref(exitCard),
    "/learner/library?track=RN_Exit&subject=Predictor&category=ATI+Exit"
  );
  assert.equal(
    buildBrowseHref(exitCard),
    "/exams?track=RN_Exit&subject=Predictor"
  );
});

test("5. Homepage uses resolveStudySetCategory and provides accessible, responsive card controls", () => {
  assert.ok(homePageSrc.includes("resolveStudySetCategory(set)"));
  assert.ok(homePageSrc.includes("aria-label={`Browse matching exams for ${set.title}`}"));
  assert.ok(homePageSrc.includes("aria-label={`Find an exam for ${set.title}`}"));
  assert.ok(homePageSrc.includes("min-h-[40px]"));
  assert.ok(homePageSrc.includes("min-w-0 rounded-2xl"));
  assert.ok(homePageSrc.includes("focus-visible:ring-2"));
});

test("6. StudyLibraryView and StudyLibraryCategoryTabs safely synchronize and validate URL filter params", () => {
  assert.ok(studyLibraryViewSrc.includes("normalizeQueryTrack"));
  assert.ok(studyLibraryViewSrc.includes("normalizeQueryCategory"));
  assert.ok(studyLibraryViewSrc.includes("VALID_LIBRARY_TRACKS"));
  assert.ok(studyLibraryViewSrc.includes("VALID_LIBRARY_CATEGORIES"));
  assert.ok(studyLibraryViewSrc.includes("router.replace(nextUrl, { scroll: false })"));

  assert.ok(categoryTabsSrc.includes('catName === "ATI EXIT EXAMS"'));
  assert.ok(categoryTabsSrc.includes('catName === "HESI EXIT EXAMS"'));
  assert.ok(categoryTabsSrc.includes("if (isAllOption || isActive)"));
});
