import {
  isResponseAnswered,
  resolveNormalizedQuestionType,
} from "./strata-answer-core.mjs";

/**
 * Frontend SATA (Select All That Apply) Selection Validation
 * 
 * IMPORTANT ARCHITECTURAL NOTE:
 * This validation is strictly CLIENT-SIDE / FRONTEND-ONLY.
 * The upstream assessment backend is immutable and does not enforce selection counts.
 * This helper ensures learners select the exact required number of options specified in the stem/instructions
 * before submitting their response, preventing incomplete submissions while preserving their selections.
 */

const WORD_TO_NUM: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

function parseNumOrWord(token: string): number | null {
  if (!token) return null;
  if (/^\d+$/.test(token)) {
    return parseInt(token, 10);
  }
  const lower = token.toLowerCase();
  return WORD_TO_NUM[lower] ?? null;
}

export function isSataQuestion(questionType: string | number | undefined | null): boolean {
  if (questionType === undefined || questionType === null) return false;

  // Numeric strings must follow the same canonical mapping as numeric enums.
  const normalizedInput =
    typeof questionType === "string" && /^\d+$/.test(questionType.trim())
      ? Number(questionType.trim())
      : questionType;

  const { baseType } = resolveNormalizedQuestionType(normalizedInput);

  return (
    baseType === "multipleselect" ||
    baseType === "multipleresponse" ||
    baseType === "selectallthatapply" ||
    baseType === "sata"
  );
}

export function normalizeSelectedOptionIds(
  serializedAnswer: string | null | undefined,
  validOptions?: Array<{ id: string; numericId?: number | string }>
): string[] {
  if (!serializedAnswer || (typeof serializedAnswer !== 'string' && typeof serializedAnswer !== 'object')) {
    return [];
  }
  try {
    const parsed = typeof serializedAnswer === 'string' ? JSON.parse(serializedAnswer) : serializedAnswer;
    let rawList: unknown[] = [];
    if (Array.isArray(parsed)) {
      rawList = parsed;
    } else if (parsed && typeof parsed === 'object') {
      const list = parsed.SelectedOptionIds ?? parsed.selectedOptionIds ?? parsed.SelectedMediaIds ?? parsed.selectedMediaIds;
      if (Array.isArray(list)) {
        rawList = list;
      } else if (parsed.SelectedOptionId || parsed.selectedOptionId) {
        rawList = [parsed.SelectedOptionId || parsed.selectedOptionId];
      }
    }

    // Clean and deduplicate strings
    const uniqueStrings = Array.from(
      new Set(
        rawList
          .map((item) => (item === null || item === undefined ? '' : String(item).trim()))
          .filter((s) => s.length > 0)
      )
    );

    // If authoritative question options are provided, normalize against valid options
    if (validOptions && Array.isArray(validOptions) && validOptions.length > 0) {
      const canonicalIds = new Set<string>();
      for (const sel of uniqueStrings) {
        const matchingOpt = validOptions.find(
          (opt) => opt.id === sel || (opt.numericId !== undefined && String(opt.numericId) === sel)
        );
        if (matchingOpt) {
          canonicalIds.add(matchingOpt.id);
        }
      }
      return Array.from(canonicalIds);
    }

    return uniqueStrings;
  } catch {
    // Non-JSON string or malformed JSON
    if (typeof serializedAnswer === 'string') {
      const trimmed = serializedAnswer.trim();
      // If it looks like JSON or contains whitespace like "invalid json", it is invalid
      if (trimmed.startsWith('{') || trimmed.startsWith('[') || /\s/.test(trimmed)) {
        return [];
      }
      if (validOptions && Array.isArray(validOptions) && validOptions.length > 0) {
        const items = trimmed.split(',').map((s) => s.trim()).filter(Boolean);
        const matched = items.filter((item) =>
          validOptions.some(
            (opt) => opt.id === item || (opt.numericId !== undefined && String(opt.numericId) === item)
          )
        );
        return Array.from(new Set(matched));
      }
      // Single token without whitespace
      if (trimmed.length > 0 && !/\s/.test(trimmed)) {
        return Array.from(new Set(trimmed.split(',').map((s) => s.trim()).filter(Boolean)));
      }
    }
  }
  return [];
}

export function getSelectedOptionCount(
  serializedAnswer: string | null | undefined,
  validOptions?: Array<{ id: string; numericId?: number | string }>
): number {
  return normalizeSelectedOptionIds(serializedAnswer, validOptions).length;
}

export function extractRequiredSataCount(question: {
  stem?: string;
  instructions?: string;
  metaStem?: string;
  correctAnswerMeta?: { correctOptionIds?: string[]; correctCellIds?: string[] };
  options?: Array<{ id: string; optionIndex?: number | string; optionText?: string; isCorrect?: boolean; numericId?: number | string }>;
  requiredSelections?: number;
  expectedCount?: number;
  correctCount?: number;
  maxSelections?: number;
}): number | null {
  // 1. Authoritative backend correct-answer collection
  if (question.correctAnswerMeta) {
    if (Array.isArray(question.correctAnswerMeta.correctOptionIds) && question.correctAnswerMeta.correctOptionIds.length > 0) {
      return question.correctAnswerMeta.correctOptionIds.length;
    }
    if (Array.isArray(question.correctAnswerMeta.correctCellIds) && question.correctAnswerMeta.correctCellIds.length > 0) {
      return question.correctAnswerMeta.correctCellIds.length;
    }
  }

  if (Array.isArray(question.options) && question.options.length > 0) {
    const correctCount = question.options.filter((o) => o && o.isCorrect === true).length;
    if (correctCount > 0) {
      return correctCount;
    }
  }

  // 2. Explicit count fields
  if (typeof question.requiredSelections === 'number' && question.requiredSelections > 0) {
    return question.requiredSelections;
  }
  if (typeof question.expectedCount === 'number' && question.expectedCount > 0) {
    return question.expectedCount;
  }
  if (typeof question.correctCount === 'number' && question.correctCount > 0) {
    return question.correctCount;
  }
  if (typeof question.maxSelections === 'number' && question.maxSelections > 0) {
    return question.maxSelections;
  }

  // 3. Fallback: Parse from stem/instructions if backend answer metadata is absent (e.g. mock test items)
  const textToSearch = `${question.instructions || ''} ${question.metaStem || ''} ${question.stem || ''}`;

  // Pattern 1: "(Select 4)" or "(Choose 3)" or "[Select 3]" or "(Select exactly 4)"
  const parenMatch = textToSearch.match(
    /[([{](?:select|choose|pick)\s+(?:all\s+that\s+apply[.,;]?\s*)?(?:exactly\s+)?(\d+|one|two|three|four|five|six|seven|eight|nine|ten)[)\]}]/i
  );
  if (parenMatch) {
    const parsed = parseNumOrWord(parenMatch[1]);
    if (parsed !== null) return parsed;
  }

  // Pattern 2: "Select 4 findings", "Select all that apply. (Select 4)", "Select 3 interventions"
  const selectMatch = textToSearch.match(
    /\b(?:select|choose|pick)\s+(?:all\s+that\s+apply[.,;]?\s*(?:\()?)?(?:exactly\s+)?(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/i
  );
  if (selectMatch) {
    const parsed = parseNumOrWord(selectMatch[1]);
    if (parsed !== null) return parsed;
  }

  // Pattern 3: "(N options)" or "Select N options"
  const optionsMatch = textToSearch.match(
    /\b(?:select|choose|pick)\s+(?:exactly\s+)?(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:options|answers|findings|interventions|actions|manifestations|cues|items|statements|symptoms|prescriptions|orders)\b/i
  );
  if (optionsMatch) {
    const parsed = parseNumOrWord(optionsMatch[1]);
    if (parsed !== null) return parsed;
  }

  return null;
}

export interface SataValidationResult {
  isValid: boolean;
  requiredCount: number | null;
  selectedCount: number;
  message?: string;
}

export function validateSataSelection(
  question: {
    questionType?: string | number | null;
    stem?: string;
    instructions?: string;
    metaStem?: string;
    correctAnswerMeta?: { correctOptionIds?: string[]; correctCellIds?: string[] };
    options?: Array<{ id: string; optionIndex?: number | string; optionText?: string; isCorrect?: boolean; numericId?: number | string }>;
    requiredSelections?: number;
    expectedCount?: number;
    correctCount?: number;
    maxSelections?: number;
  },
  serializedAnswer: string | null | undefined
): SataValidationResult {
  if (!isSataQuestion(question.questionType)) {
    return {
      isValid: true,
      requiredCount: null,
      selectedCount: getSelectedOptionCount(serializedAnswer, question.options),
    };
  }

  const selectedCount = getSelectedOptionCount(serializedAnswer, question.options);
  const requiredCount = extractRequiredSataCount(question);

  if (requiredCount !== null && requiredCount > 0) {
    if (selectedCount !== requiredCount) {
      return {
        isValid: false,
        requiredCount,
        selectedCount,
        message: `Please select exactly ${requiredCount} answers before submitting.`,
      };
    }
    return { isValid: true, requiredCount, selectedCount };
  }

  // When no explicit count is specified in the stem/instructions and authoritative
  // answer-key metadata is withheld (e.g. Exam Mode pre-submission sanitization),
  // require at least 1 selected option rather than blocking valid submissions.
  if (selectedCount === 0) {
    return {
      isValid: false,
      requiredCount: null,
      selectedCount: 0,
      message: "Please select at least one answer before continuing.",
    };
  }

  return {
    isValid: true,
    requiredCount: null,
    selectedCount,
  };
}

export interface QuestionCompletenessInput {
  questionType?: string | number | null;
  stem?: string;
  instructions?: string;
  metaStem?: string;
  blankSelectPassage?: string | null;
  correctAnswerMeta?: {
    correctOptionIds?: string[];
    correctCellIds?: string[];
    correctBlanks?: Record<string, string>;
  };
  matrix?: {
    rowCount?: number;
    rowHeaders?: string[];
    responseType?: string | null;
    cells?: Array<{ id?: string; rowIndex?: number }>;
  } | null;
  options?: Array<{
    id: string;
    optionIndex?: number | string;
    optionText?: string;
    description?: string | null;
    label?: string | null;
    data?: string | null;
    link?: string | null;
    isCorrect?: boolean;
    numericId?: number | string;
  }>;
  requiredSelections?: number;
  expectedCount?: number;
  correctCount?: number;
  maxSelections?: number;
}

export interface QuestionCompletenessResult {
  isComplete: boolean;
  isSata: boolean;
  requiredCount: number | null;
  completedCount: number;
  message?: string;
}

function isNonEmptyResponseValue(val: unknown): boolean {
  if (val === null || val === undefined) return false;
  const str = String(val).trim();
  if (!str) return false;
  if (/^(__select__|placeholder)$/i.test(str)) return false;
  return true;
}

export function extractBlankKeyFromOptionMeta(opt: {
  label?: string | null;
  data?: string | null;
  link?: string | null;
}): string {
  const label = (opt.label || "").trim();
  if (label) {
    const blankMatch = label.match(/^\[?\s*blank\s*[-_:#]?\s*(\d+)\s*\]?/i);
    if (blankMatch) return blankMatch[1];
    const leadingNum = label.match(/^(\d+)\s*(?:$|[.:-])/);
    if (leadingNum) return leadingNum[1];
    return label;
  }

  const metaSource = `${opt.data ?? ""} ${opt.link ?? ""}`.trim();
  if (metaSource) {
    const metaMatch = metaSource.match(/\bblank\s*[-_:#]?\s*(\d+)\b/i);
    if (metaMatch) return metaMatch[1];
  }

  return "1";
}

function extractPlaceholderBlankKeys(text: string): string[] {
  if (!text) return [];
  const plain = text.replace(/<[^>]+>/g, " ");
  const re = /(\[blank\s*\d+\]|\{\{\s*(?:blank\s*)?\d+\s*\}\})/gi;
  const keys = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = re.exec(plain)) !== null) {
    const numMatch = match[0].match(/\d+/);
    if (numMatch) keys.add(numMatch[0]);
  }
  return Array.from(keys);
}

/**
 * Shared completeness gate for Tutor Mode evaluation across all single-response
 * and multi-response question types (including SATA, BlankSelect, CaseBasedBlankSelect,
 * multi-blank FillInTheBlank, BowTie, MultipleTrueFalse, MatrixGrid, Matching, OrderedResponse).
 */
export function validateQuestionResponseCompleteness(
  question: QuestionCompletenessInput | undefined | null,
  serializedAnswer: string | null | undefined
): QuestionCompletenessResult {
  const isSata = Boolean(question && isSataQuestion(question.questionType));

  if (!serializedAnswer || !isResponseAnswered(serializedAnswer)) {
    return {
      isComplete: false,
      isSata,
      requiredCount: null,
      completedCount: 0,
    };
  }

  if (!question) {
    return {
      isComplete: true,
      isSata: false,
      requiredCount: null,
      completedCount: 1,
    };
  }

  if (isSata) {
    const sataRes = validateSataSelection(question, serializedAnswer);
    return {
      isComplete: sataRes.isValid,
      isSata: true,
      requiredCount: sataRes.requiredCount,
      completedCount: sataRes.selectedCount,
      message: sataRes.message,
    };
  }

  let parsed: Record<string, unknown> | null = null;
  try {
    const raw = String(serializedAnswer).trim();
    if (raw.startsWith("{") || raw.startsWith("[")) {
      const candidate = JSON.parse(raw);
      if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
        parsed = candidate as Record<string, unknown>;
      }
    }
  } catch {
    parsed = null;
  }

  const { baseType } = resolveNormalizedQuestionType(question.questionType);
  const options = question.options ?? [];

  if (baseType === "blankselect") {
    const blankKeys = new Set<string>();
    for (const opt of options) {
      blankKeys.add(extractBlankKeyFromOptionMeta(opt));
    }
    if (blankKeys.size === 0 && question.correctAnswerMeta?.correctBlanks) {
      for (const k of Object.keys(question.correctAnswerMeta.correctBlanks)) {
        blankKeys.add(k);
      }
    }
    if (blankKeys.size === 0) {
      blankKeys.add("1");
    }

    const selections = ((parsed?.BlankSelections || parsed?.blankSelections || {}) as Record<
      string,
      unknown
    >);
    let completedCount = 0;
    for (const key of blankKeys) {
      const val = selections[key] ?? selections[`blank${key}`];
      if (isNonEmptyResponseValue(val)) {
        completedCount += 1;
      }
    }
    const requiredCount = blankKeys.size;
    return {
      isComplete: completedCount >= requiredCount,
      isSata: false,
      requiredCount,
      completedCount,
    };
  }

  if (
    baseType === "4" ||
    baseType === "blankfill" ||
    baseType === "fillintheblank" ||
    baseType === "cloze"
  ) {
    const metaKeys = question.correctAnswerMeta?.correctBlanks
      ? Object.keys(question.correctAnswerMeta.correctBlanks)
      : [];
    const stemKeys = extractPlaceholderBlankKeys(
      `${question.blankSelectPassage ?? ""} ${question.stem ?? ""}`
    );
    const requiredKeys =
      metaKeys.length > 1 ? metaKeys : stemKeys.length > 1 ? stemKeys : [];

    const blankMap = (parsed?.BlankFills ||
      parsed?.blankFills ||
      parsed?.BlankSelections ||
      parsed?.blankSelections) as Record<string, unknown> | undefined;

    if (requiredKeys.length > 1) {
      let completedCount = 0;
      if (blankMap && typeof blankMap === "object") {
        for (const k of requiredKeys) {
          if (isNonEmptyResponseValue(blankMap[k] ?? blankMap[`blank${k}`])) {
            completedCount += 1;
          }
        }
      }
      return {
        isComplete: completedCount >= requiredKeys.length,
        isSata: false,
        requiredCount: requiredKeys.length,
        completedCount,
      };
    }

    if (blankMap && typeof blankMap === "object") {
      const vals = Object.values(blankMap);
      const completedCount = vals.filter(isNonEmptyResponseValue).length;
      const requiredCount = Math.max(1, vals.length);
      return {
        isComplete: completedCount >= requiredCount,
        isSata: false,
        requiredCount,
        completedCount,
      };
    }

    return {
      isComplete: true,
      isSata: false,
      requiredCount: 1,
      completedCount: 1,
    };
  }

  if (baseType === "10" || baseType === "bowtie" || baseType === "dynamiclabbowtie") {
    const actions = Array.isArray(parsed?.Actions || parsed?.actions)
      ? ((parsed?.Actions || parsed?.actions) as unknown[]).filter(isNonEmptyResponseValue)
      : [];
    const condition = parsed?.Condition ?? parsed?.condition;
    const hasCondition = isNonEmptyResponseValue(condition);
    const params = Array.isArray(parsed?.Parameters || parsed?.parameters)
      ? ((parsed?.Parameters || parsed?.parameters) as unknown[]).filter(isNonEmptyResponseValue)
      : [];

    const completedCount = actions.length + (hasCondition ? 1 : 0) + params.length;
    return {
      isComplete: actions.length >= 2 && hasCondition && params.length >= 2,
      isSata: false,
      requiredCount: 5,
      completedCount,
    };
  }

  if (baseType === "11" || baseType === "multipletruefalse") {
    const tfMap = (parsed?.TrueFalseMap || parsed?.trueFalseMap || {}) as Record<string, unknown>;
    const requiredCount = options.length;
    if (requiredCount > 0) {
      let completedCount = 0;
      for (const opt of options) {
        if (isNonEmptyResponseValue(tfMap[opt.id])) {
          completedCount += 1;
        }
      }
      return {
        isComplete: completedCount >= requiredCount,
        isSata: false,
        requiredCount,
        completedCount,
      };
    }
  }

  if (baseType === "7" || baseType === "matching") {
    const hasDescriptions = options.some((o) => Boolean((o.description || "").trim()));
    const premises = hasDescriptions ? options : options.filter((_, idx) => idx % 2 === 0);
    const pairs = (parsed?.Pairs || parsed?.pairs || {}) as Record<string, unknown>;
    if (premises.length > 0) {
      let completedCount = 0;
      for (const p of premises) {
        if (isNonEmptyResponseValue(pairs[p.id])) {
          completedCount += 1;
        }
      }
      return {
        isComplete: completedCount >= premises.length,
        isSata: false,
        requiredCount: premises.length,
        completedCount,
      };
    }
  }

  if (
    baseType === "6" ||
    baseType === "orderingitem" ||
    baseType === "orderingdragdrop" ||
    baseType === "orderingnumber" ||
    baseType === "orderedresponse"
  ) {
    const requiredCount = options.length;
    if (requiredCount > 0) {
      const ordered = parsed?.OrderedOptionIds || parsed?.orderedOptionIds;
      if (Array.isArray(ordered)) {
        const completedCount = ordered.filter(isNonEmptyResponseValue).length;
        return {
          isComplete: completedCount >= requiredCount,
          isSata: false,
          requiredCount,
          completedCount,
        };
      }
      const orderMap = (parsed?.OrderingNumbers || parsed?.orderingNumbers || {}) as Record<
        string,
        unknown
      >;
      if (Object.keys(orderMap).length > 0) {
        let completedCount = 0;
        for (const opt of options) {
          if (isNonEmptyResponseValue(orderMap[opt.id])) {
            completedCount += 1;
          }
        }
        return {
          isComplete: completedCount >= requiredCount,
          isSata: false,
          requiredCount,
          completedCount,
        };
      }
    }
  }

  if (
    baseType === "8" ||
    baseType === "matrixsinglechoice" ||
    baseType === "matrixmultipleselect" ||
    baseType === "matrixgrid"
  ) {
    const legacyMap = parsed?.MatrixSelections || parsed?.matrixSelections;
    if (legacyMap && typeof legacyMap === "object" && !Array.isArray(legacyMap)) {
      const rowCount = Math.max(
        question.matrix?.rowCount ?? 0,
        question.matrix?.rowHeaders?.length ?? 0,
        options.length
      );
      if (rowCount > 0) {
        const completedCount = Object.values(legacyMap as Record<string, unknown>).filter(
          isNonEmptyResponseValue
        ).length;
        return {
          isComplete: completedCount >= rowCount,
          isSata: false,
          requiredCount: rowCount,
          completedCount,
        };
      }
    }
  }

  return {
    isComplete: true,
    isSata: false,
    requiredCount: 1,
    completedCount: 1,
  };
}
