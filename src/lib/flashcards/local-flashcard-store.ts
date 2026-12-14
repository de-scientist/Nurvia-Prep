import type { ApiResponse, FlashcardDto } from "../api-types";

const STORAGE_PREFIX = "quiznurse:flashcards:v1:";
const AGAIN_DELAY_MS = 10 * 60 * 1000;

export interface LocalFlashcardFilters {
  category?: string;
  dueOnly?: boolean;
  pathway?: string;
  now?: Date;
}

export interface LocalFlashcardInput {
  category: string;
  pathway: string;
  front: string;
  back: string;
  hint?: string;
}

interface ReviewState {
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  lastRating: string;
  nextReviewAtUtc: string;
  lastReviewedAtUtc: string | null;
}

interface StoredFlashcardData {
  version: 1;
  personalCards: FlashcardDto[];
  reviews: Record<string, ReviewState>;
}

type FlashcardStorage = Pick<Storage, "getItem" | "setItem">;

const SYSTEM_CARDS: Omit<
  FlashcardDto,
  | "repetitions"
  | "intervalDays"
  | "easeFactor"
  | "lastRating"
  | "nextReviewAtUtc"
  | "lastReviewedAtUtc"
>[] = [
  {
    id: "system-rn-pharmacology-digoxin",
    category: "Pharmacology",
    pathway: "RN",
    front: "Before administering digoxin to an adult, which focused assessment should the nurse perform?",
    back: "Assess the apical pulse for a full minute and compare it with the prescribed hold parameters. Report findings and follow the order and facility policy before administration.",
    hint: "Check the cardiac rate before giving this medication.",
    isSystemCard: true,
    isOwnedByCaller: false,
  },
  {
    id: "system-rn-med-surg-dyspnea",
    category: "Med-Surg",
    pathway: "RN",
    front: "A patient develops new dyspnea with a falling oxygen saturation. What should the nurse prioritize?",
    back: "Immediately assess airway and breathing, support oxygenation within the prescription or emergency protocol, summon help for acute deterioration, and reassess the response.",
    hint: "Prioritize immediate respiratory assessment and escalation.",
    isSystemCard: true,
    isOwnedByCaller: false,
  },
  {
    id: "system-rn-maternal-postpartum",
    category: "Maternal-Newborn",
    pathway: "RN",
    front: "A postpartum patient has heavy bleeding and a boggy fundus. What is the priority nursing response?",
    back: "Begin fundal massage while calling for assistance, assess bleeding and maternal status, and administer prescribed uterotonic treatment according to protocol.",
    hint: "A boggy uterus can indicate uterine atony.",
    isSystemCard: true,
    isOwnedByCaller: false,
  },
  {
    id: "system-rn-fundamentals-medication",
    category: "Fundamentals",
    pathway: "RN",
    front: "What should the nurse do immediately before administering a medication?",
    back: "Use the required patient identifiers and compare the medication with the current medication administration record, following the rights of medication administration and facility policy.",
    hint: "Confirm the correct patient and current order.",
    isSystemCard: true,
    isOwnedByCaller: false,
  },
  {
    id: "system-pn-pharmacology-medication",
    category: "Pharmacology",
    pathway: "PN",
    front: "What should a practical nurse do if a medication order appears unclear or inconsistent with the medication record?",
    back: "Pause the administration and promptly clarify the discrepancy with the supervising RN or prescriber according to the care setting's policy and scope of practice.",
    hint: "Do not guess when an order is unclear.",
    isSystemCard: true,
    isOwnedByCaller: false,
  },
  {
    id: "system-pn-med-surg-deterioration",
    category: "Med-Surg",
    pathway: "PN",
    front: "During routine care, a patient develops new shortness of breath. What should the practical nurse do?",
    back: "Stay with the patient, obtain and report relevant observations promptly to the supervising RN, and follow the facility's escalation protocol for acute changes.",
    hint: "Recognize the change and promptly escalate it.",
    isSystemCard: true,
    isOwnedByCaller: false,
  },
  {
    id: "system-pn-maternal-postpartum",
    category: "Maternal-Newborn",
    pathway: "PN",
    front: "Which postpartum findings should a practical nurse promptly report to the supervising RN?",
    back: "Report increased bleeding, a boggy uterus, dizziness, or concerning vital-sign changes promptly, and follow assigned responsibilities and the unit's escalation protocol.",
    hint: "Watch for signs of postpartum hemorrhage or instability.",
    isSystemCard: true,
    isOwnedByCaller: false,
  },
  {
    id: "system-pn-fundamentals-identification",
    category: "Fundamentals",
    pathway: "PN",
    front: "How should a practical nurse verify a patient's identity before a medication or procedure?",
    back: "Use the identifiers required by facility policy and match them with the current record; do not rely on room number or recognition alone.",
    hint: "Use approved identifiers, not location.",
    isSystemCard: true,
    isOwnedByCaller: false,
  },
];

function storageKey(accountKey: string): string {
  const normalized = String(accountKey || "").trim().toLowerCase();
  if (!normalized) throw new Error("Sign in to use learner-specific flashcards.");
  return `${STORAGE_PREFIX}${encodeURIComponent(normalized)}`;
}

function browserStorage(): FlashcardStorage {
  if (typeof window === "undefined") {
    throw new Error("Flashcard storage is only available in a browser.");
  }
  return window.localStorage;
}

function readData(accountKey: string, storage: FlashcardStorage): StoredFlashcardData {
  const raw = storage.getItem(storageKey(accountKey));
  if (!raw) return { version: 1, personalCards: [], reviews: {} };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Saved flashcard data could not be read. Clear the corrupted browser storage or contact support.");
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    (parsed as Partial<StoredFlashcardData>).version !== 1 ||
    !Array.isArray((parsed as Partial<StoredFlashcardData>).personalCards) ||
    typeof (parsed as Partial<StoredFlashcardData>).reviews !== "object" ||
    !(parsed as Partial<StoredFlashcardData>).reviews ||
    Array.isArray((parsed as Partial<StoredFlashcardData>).reviews)
  ) {
    throw new Error("Saved flashcard data has an unsupported format and was not changed.");
  }

  return parsed as StoredFlashcardData;
}

function writeData(accountKey: string, data: StoredFlashcardData, storage: FlashcardStorage): void {
  storage.setItem(storageKey(accountKey), JSON.stringify(data));
}

function defaultReviewState(now: Date): ReviewState {
  return {
    repetitions: 0,
    intervalDays: 0,
    easeFactor: 2.5,
    lastRating: "Not rated",
    nextReviewAtUtc: now.toISOString(),
    lastReviewedAtUtc: null,
  };
}

function applyReviewState(card: typeof SYSTEM_CARDS[number] | FlashcardDto, state: ReviewState): FlashcardDto {
  return {
    ...card,
    ...state,
  };
}

export function isFlashcardFeatureUnprovisioned(
  response: Pick<ApiResponse<unknown>, "success" | "statusCode" | "errorCode" | "message">
): boolean {
  return (
    response.success === false &&
    response.statusCode === 501 &&
    response.errorCode === "NOT_PROVISIONED" &&
    response.message.includes("Spaced Repetition Flashcards")
  );
}

export function listLocalFlashcards(
  accountKey: string,
  filters: LocalFlashcardFilters = {},
  storage: FlashcardStorage = browserStorage()
): FlashcardDto[] {
  const now = filters.now ?? new Date();
  const data = readData(accountKey, storage);
  const cards = [
    ...SYSTEM_CARDS.map((card) =>
      applyReviewState(card, data.reviews[card.id] ?? defaultReviewState(now))
    ),
    ...data.personalCards,
  ];
  const category = filters.category?.trim().toLowerCase();
  const pathway = filters.pathway?.trim().toLowerCase();

  return cards.filter((card) => {
    if (category && card.category.toLowerCase() !== category) return false;
    if (pathway && normalizeFlashcardPathway(card.pathway) !== normalizeFlashcardPathway(pathway)) return false;
    if (filters.dueOnly && new Date(card.nextReviewAtUtc).getTime() > now.getTime()) return false;
    return true;
  });
}

export function normalizeFlashcardPathway(pathway: string): "RN" | "PN" | null {
  const normalized = pathway.trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (normalized === "RN" || normalized.includes("REGISTERED")) return "RN";
  if (normalized === "PN" || normalized === "LPN" || normalized === "PN_LPN" || normalized.includes("PRACTICAL")) {
    return "PN";
  }
  return null;
}

export function createLocalFlashcard(
  accountKey: string,
  input: LocalFlashcardInput,
  now = new Date(),
  storage: FlashcardStorage = browserStorage()
): FlashcardDto {
  const category = input.category.trim();
  const front = input.front.trim();
  const back = input.back.trim();
  const pathway = normalizeFlashcardPathway(input.pathway);
  if (!category || !front || !back || !pathway) {
    throw new Error("Enter a category, front, back, and a valid RN or PN pathway.");
  }

  const card: FlashcardDto = {
    id: `personal-${globalThis.crypto.randomUUID()}`,
    category,
    pathway,
    front,
    back,
    hint: input.hint?.trim() || null,
    isSystemCard: false,
    isOwnedByCaller: true,
    ...defaultReviewState(now),
  };
  const data = readData(accountKey, storage);
  data.personalCards.push(card);
  writeData(accountKey, data, storage);
  return card;
}

export function deleteLocalFlashcard(
  accountKey: string,
  id: string,
  storage: FlashcardStorage = browserStorage()
): boolean {
  const data = readData(accountKey, storage);
  const nextCards = data.personalCards.filter((card) => card.id !== id);
  if (nextCards.length === data.personalCards.length) return false;
  data.personalCards = nextCards;
  writeData(accountKey, data, storage);
  return true;
}

export function reviewLocalFlashcard(
  accountKey: string,
  id: string,
  rating: "Again" | "Hard" | "Good" | "Easy",
  now = new Date(),
  storage: FlashcardStorage = browserStorage()
): FlashcardDto | null {
  const data = readData(accountKey, storage);
  const systemCard = SYSTEM_CARDS.find((card) => card.id === id);
  let card: typeof SYSTEM_CARDS[number] | FlashcardDto;
  let previous: ReviewState;
  if (systemCard) {
    card = systemCard;
    previous = data.reviews[id] ?? defaultReviewState(now);
  } else {
    const personalCard = data.personalCards.find((candidate) => candidate.id === id);
    if (!personalCard) return null;
    card = personalCard;
    previous = {
      repetitions: personalCard.repetitions,
      intervalDays: personalCard.intervalDays,
      easeFactor: personalCard.easeFactor,
      lastRating: personalCard.lastRating,
      nextReviewAtUtc: personalCard.nextReviewAtUtc,
      lastReviewedAtUtc: personalCard.lastReviewedAtUtc ?? null,
    };
  }
  let repetitions = previous.repetitions;
  let intervalDays = previous.intervalDays;
  let easeFactor = previous.easeFactor;
  let nextReviewAt = now.getTime();

  if (rating === "Again") {
    repetitions = 0;
    intervalDays = 0;
    easeFactor = Math.max(1.3, easeFactor - 0.2);
    nextReviewAt += AGAIN_DELAY_MS;
  } else if (rating === "Hard") {
    intervalDays = repetitions === 0 ? 1 : Math.max(1, Math.ceil(intervalDays * 1.2));
    repetitions += 1;
    easeFactor = Math.max(1.3, easeFactor - 0.15);
    nextReviewAt += intervalDays * 24 * 60 * 60 * 1000;
  } else if (rating === "Good") {
    intervalDays = repetitions === 0 ? 1 : repetitions === 1 ? 6 : Math.max(1, Math.round(intervalDays * easeFactor));
    repetitions += 1;
    nextReviewAt += intervalDays * 24 * 60 * 60 * 1000;
  } else {
    intervalDays = repetitions === 0 ? 4 : Math.max(1, Math.round(intervalDays * (easeFactor + 0.3)));
    repetitions += 1;
    easeFactor += 0.15;
    nextReviewAt += intervalDays * 24 * 60 * 60 * 1000;
  }

  const state: ReviewState = {
    repetitions,
    intervalDays,
    easeFactor,
    lastRating: rating,
    nextReviewAtUtc: new Date(nextReviewAt).toISOString(),
    lastReviewedAtUtc: now.toISOString(),
  };

  if (systemCard) {
    data.reviews[id] = state;
  } else {
    const index = data.personalCards.findIndex((candidate) => candidate.id === id);
    data.personalCards[index] = { ...card, ...state };
  }
  writeData(accountKey, data, storage);
  return applyReviewState(card, state);
}

export interface LocalFlashcardDeckSummary {
  category: string;
  pathway: "RN" | "PN";
  totalCards: number;
  dueCards: number;
  reviewedCards: number;
}

export function listLocalFlashcardDecks(
  accountKey: string,
  now = new Date(),
  storage: FlashcardStorage = browserStorage()
): LocalFlashcardDeckSummary[] {
  const cards = listLocalFlashcards(accountKey, { now }, storage);
  const deckMap = new Map<string, LocalFlashcardDeckSummary>();

  for (const card of cards) {
    const pathway = normalizeFlashcardPathway(card.pathway) ?? "RN";
    const key = `${pathway}::${card.category.toLowerCase()}`;
    const existing = deckMap.get(key) ?? {
      category: card.category,
      pathway,
      totalCards: 0,
      dueCards: 0,
      reviewedCards: 0,
    };
    existing.totalCards += 1;
    if (new Date(card.nextReviewAtUtc).getTime() <= now.getTime()) {
      existing.dueCards += 1;
    }
    if (card.lastReviewedAtUtc) {
      existing.reviewedCards += 1;
    }
    deckMap.set(key, existing);
  }

  return Array.from(deckMap.values()).sort((a, b) => a.category.localeCompare(b.category));
}

export function addAiFlashcardsBatch(
  accountKey: string,
  inputs: LocalFlashcardInput[],
  now = new Date(),
  storage: FlashcardStorage = browserStorage()
): { added: FlashcardDto[]; skippedDuplicates: number } {
  const existing = listLocalFlashcards(accountKey, { now }, storage);
  const existingFronts = new Set(
    existing.map((c) => c.front.trim().toLowerCase().replace(/\s+/g, " "))
  );

  const added: FlashcardDto[] = [];
  let skippedDuplicates = 0;

  for (const input of inputs) {
    const normFront = input.front.trim().toLowerCase().replace(/\s+/g, " ");
    if (!normFront || existingFronts.has(normFront)) {
      skippedDuplicates += 1;
      continue;
    }
    const created = createLocalFlashcard(accountKey, input, now, storage);
    existingFronts.add(normFront);
    added.push(created);
  }

  return { added, skippedDuplicates };
}
