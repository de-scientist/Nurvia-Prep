import assert from "node:assert/strict";
import { describe, it } from "node:test";
import fs from "node:fs";
import path from "node:path";
import {
  createLocalFlashcard,
  deleteLocalFlashcard,
  isFlashcardFeatureUnprovisioned,
  listLocalFlashcards,
  reviewLocalFlashcard,
} from "../src/lib/flashcards/local-flashcard-store.ts";

function createStorage() {
  const values = new Map();
  return {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
  };
}

describe("Local flashcard fallback", () => {
  it("keeps normal backend success primary and gates local mode on the unprovisioned response", () => {
    const page = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/learner/flashcards/page.tsx"),
      "utf8"
    );
    assert.ok(page.includes("nurviaApi.getFlashcards"));
    assert.ok(page.includes("isFlashcardFeatureUnprovisioned(res)"));
    assert.ok(page.includes('storageModeRef.current = "local"'));
    assert.ok(page.includes("getAuthAccountKey(user)"));
  });

  it("activates only for the explicit unprovisioned flashcard response", () => {
    assert.equal(
      isFlashcardFeatureUnprovisioned({
        success: false,
        statusCode: 501,
        errorCode: "NOT_PROVISIONED",
        message: "Spaced Repetition Flashcards is not provisioned.",
      }),
      true
    );
    assert.equal(
      isFlashcardFeatureUnprovisioned({
        success: false,
        statusCode: 503,
        errorCode: "SERVICE_UNAVAILABLE",
        message: "Spaced Repetition Flashcards is temporarily unavailable.",
      }),
      false
    );
    assert.equal(
      isFlashcardFeatureUnprovisioned({
        success: false,
        statusCode: 501,
        errorCode: "NOT_PROVISIONED",
        message: "Care Plans is not provisioned.",
      }),
      false
    );
  });

  it("provides system cards filtered by category and pathway", () => {
    const cards = listLocalFlashcards("learner-a", {
      category: "Med-Surg",
      pathway: "PN",
      now: new Date("2026-01-01T00:00:00.000Z"),
    }, createStorage());

    assert.ok(cards.length > 0);
    assert.ok(cards.every((card) => card.category === "Med-Surg" && card.pathway === "PN"));
    assert.ok(cards.every((card) => card.isSystemCard && !card.isOwnedByCaller));
  });

  it("supports personal-card create, review, persistence, and owner-only delete", () => {
    const storage = createStorage();
    const createdAt = new Date("2026-01-01T00:00:00.000Z");
    const card = createLocalFlashcard(
      "learner-a",
      {
        category: "Fundamentals",
        pathway: "RN",
        front: "  How should identity be verified? ",
        back: "Use the identifiers required by facility policy.",
        hint: "Do not use room number.",
      },
      createdAt,
      storage
    );

    assert.equal(card.front, "How should identity be verified?");
    assert.equal(card.isOwnedByCaller, true);
    assert.equal(card.isSystemCard, false);
    assert.ok(listLocalFlashcards("learner-a", {}, storage).some((entry) => entry.id === card.id));
    assert.ok(!listLocalFlashcards("learner-b", {}, storage).some((entry) => entry.id === card.id));
    assert.equal(deleteLocalFlashcard("learner-a", "system-rn-pharmacology-digoxin", storage), false);

    const reviewed = reviewLocalFlashcard(
      "learner-a",
      card.id,
      "Again",
      new Date("2026-01-01T01:00:00.000Z"),
      storage
    );
    assert.equal(reviewed?.lastRating, "Again");
    assert.equal(reviewed?.repetitions, 0);
    assert.equal(reviewed?.nextReviewAtUtc, "2026-01-01T01:10:00.000Z");

    const persisted = listLocalFlashcards("learner-a", {}, storage).find((entry) => entry.id === card.id);
    assert.equal(persisted?.lastRating, "Again");
    assert.equal(
      deleteLocalFlashcard("learner-a", card.id, storage),
      true
    );
    assert.ok(!listLocalFlashcards("learner-a", {}, storage).some((entry) => entry.id === card.id));
  });

  it("updates spaced-repetition intervals for all four ratings and filters future-due cards", () => {
    const storage = createStorage();
    const start = new Date("2026-01-01T00:00:00.000Z");
    const card = createLocalFlashcard(
      "learner-a",
      { category: "General", pathway: "PN", front: "Prompt", back: "Answer" },
      start,
      storage
    );

    const hard = reviewLocalFlashcard("learner-a", card.id, "Hard", start, storage);
    assert.equal(hard?.intervalDays, 1);
    const good = reviewLocalFlashcard("learner-a", card.id, "Good", start, storage);
    assert.equal(good?.intervalDays, 6);
    const easy = reviewLocalFlashcard("learner-a", card.id, "Easy", start, storage);
    assert.ok((easy?.intervalDays ?? 0) > 6);
    assert.ok(
      !listLocalFlashcards(
        "learner-a",
        { category: "General", dueOnly: true, now: start },
        storage
      ).some((entry) => entry.id === card.id)
    );
  });
});
