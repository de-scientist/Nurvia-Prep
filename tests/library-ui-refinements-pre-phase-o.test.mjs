import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

function readRel(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

describe("Library UI Refinements Before Phase O", () => {
  it("FIX 1: reduces single-pathway SubjectCard CTA dimensions consistently across RN and LPN", () => {
    const subjectCard = readRel("src/components/study/SubjectCard.tsx");

    assert.ok(
      subjectCard.includes("getPathwayButtonClasses"),
      "RN and LPN buttons should share getPathwayButtonClasses for consistent styling"
    );
    assert.ok(
      subjectCard.includes("isSinglePathwayView"),
      "Single-pathway view detection must remain intact"
    );
    assert.ok(
      subjectCard.includes("min-h-[32px] sm:min-h-0 sm:h-7 w-fit max-w-full justify-self-center px-2.5 sm:px-3 py-1 sm:py-0.5 text-[11px]"),
      "Single-pathway CTA must use compact, balanced dimensions without stretching full-width"
    );
    assert.ok(
      subjectCard.includes('getPathwayButtonClasses(isRnDisabled)') &&
        subjectCard.includes('getPathwayButtonClasses(isLpnDisabled)'),
      "Both RN and LPN buttons must use getPathwayButtonClasses"
    );
  });

  it("FIX 2: positions Year and Season filters beside published-examination count in exam view only", () => {
    const libraryView = readRel("src/components/study/study-library-view.tsx");
    const states = readRel("src/components/study/StudyLibraryStates.tsx");
    const header = readRel("src/components/study/StudyLibraryHeader.tsx");

    // StudyLibraryResultsHeader supports inline filtersSlot beside the count
    assert.ok(states.includes("filtersSlot?: React.ReactNode"), "StudyLibraryResultsHeader must accept filtersSlot");
    assert.ok(states.includes("{filtersSlot && ("), "StudyLibraryResultsHeader must render filtersSlot beside the count");

    // Examination view passes ExaminationYearSeasonFilters via filtersSlot
    assert.ok(
      libraryView.includes("ExaminationYearSeasonFilters"),
      "Examination view must render ExaminationYearSeasonFilters"
    );
    assert.ok(
      libraryView.includes('id="exam-filter-year"') && libraryView.includes('id="exam-filter-season"'),
      "Examination Year and Season select controls must be present with accessible IDs"
    );

    // Subject view keeps published-subject count below Search without Year/Season filters
    assert.ok(
      header.includes('data-testid="subject-count-below-search"'),
      "Subject count must remain below Search in StudyLibraryHeader"
    );
    const subjectResultsHeaderMatch = libraryView.match(/itemLabel="subject"[\s\S]{0,120}\/>/);
    assert.ok(subjectResultsHeaderMatch, "Subject results header must exist");
    assert.ok(
      !subjectResultsHeaderMatch[0].includes("filtersSlot"),
      "Subject count must not include ExaminationYearSeasonFilters"
    );
  });
});
