import {
  isOptionAuthoritativelyCorrect,
  resolveNormalizedQuestionType,
} from "./strata-answer-core.mjs";
import type {
  QuestionCorrectAnswerMetaDto,
  QuestionMatrixDto,
  QuestionMediaDto,
  TutorEvaluateResponseDto,
} from "../api-types";

export interface CorrectAnswerOptionInput {
  id: string;
  numericId?: number;
  optionIndex?: number | string;
  optionText: string;
  label?: string;
  description?: string;
  isCorrect?: boolean;
}

export interface CorrectAnswerQuestionInput {
  questionType?: string | number | null;
  options?: CorrectAnswerOptionInput[];
  media?: QuestionMediaDto[];
  matrix?: QuestionMatrixDto;
  correctAnswerMeta?: QuestionCorrectAnswerMetaDto;
}

export interface CanonicalCorrectAnswerItem {
  key: string;
  label?: string;
  text: string;
  optionId?: string;
}

function extractBlankLabel(rawLabel?: string): string {
  const cleaned = (rawLabel || "").trim();
  if (!cleaned) return "Blank 1";
  const match = cleaned.match(/^\[?\s*blank\s*[-_:#]?\s*(\d+)\s*\]?/i);
  if (match) return `Blank ${match[1]}`;
  if (/^\d+$/.test(cleaned)) return `Blank ${cleaned}`;
  return cleaned;
}

/**
 * Extracts canonical correct answers for all QuizNurse question types using
 * authoritative backend evaluation data and question metadata.
 */
export function extractCanonicalCorrectAnswers(
  question: CorrectAnswerQuestionInput | undefined,
  evaluation: TutorEvaluateResponseDto | null | undefined
): CanonicalCorrectAnswerItem[] {
  const meta = question?.correctAnswerMeta;
  const options = question?.options ?? [];
  const { baseType } = resolveNormalizedQuestionType(question?.questionType);

  // 1. Multi-blank / Select-based CASE (BlankSelect)
  if (baseType === "blankselect") {
    const byBlank = new Map<string, CanonicalCorrectAnswerItem>();
    const evaluatedCorrect = (evaluation?.optionRationales ?? []).filter((opt) =>
      isOptionAuthoritativelyCorrect({ id: opt.optionId, isCorrect: opt.isCorrect }, meta)
    );
    const sourceOpts =
      evaluatedCorrect.length > 0
        ? evaluatedCorrect.map((e) => {
            const matched = options.find((o) => o.id === e.optionId);
            return {
              id: e.optionId,
              optionText: e.optionText,
              label: matched?.label,
            };
          })
        : options.filter((o) => isOptionAuthoritativelyCorrect(o, meta));

    for (const opt of sourceOpts) {
      const blankLabel = extractBlankLabel(opt.label);
      if (!byBlank.has(blankLabel)) {
        byBlank.set(blankLabel, {
          key: `blank-${blankLabel}-${opt.id}`,
          label: blankLabel,
          text: opt.optionText,
          optionId: opt.id,
        });
      }
    }

    if (byBlank.size === 0 && meta?.correctBlanks) {
      for (const [blankKey, val] of Object.entries(meta.correctBlanks)) {
        const blankLabel = extractBlankLabel(blankKey);
        const matchedOpt = options.find((o) => o.id === val || String(o.numericId) === val);
        byBlank.set(blankLabel, {
          key: `blank-meta-${blankKey}`,
          label: blankLabel,
          text: matchedOpt ? matchedOpt.optionText : val,
          optionId: matchedOpt?.id,
        });
      }
    }

    if (byBlank.size > 0) {
      return Array.from(byBlank.values());
    }
  }

  // 2. Fill-in-the-Blank (BlankFill / Cloze)
  if (baseType === "blankfill" || baseType === "fillintheblank" || baseType === "cloze") {
    if (meta?.correctBlanks && Object.keys(meta.correctBlanks).length > 0) {
      return Object.entries(meta.correctBlanks).map(([blankKey, val]) => ({
        key: `fill-${blankKey}`,
        label: extractBlankLabel(blankKey),
        text: val,
      }));
    }
    if (meta?.modelAnswerHtml?.trim()) {
      return [{ key: "fill-model", text: meta.modelAnswerHtml.trim() }];
    }
  }

  // 3. Numeric Calculation
  if (baseType === "numericcalculation" || baseType === "numericresponse") {
    if (meta?.expectedNumeric?.trim()) {
      return [{ key: "numeric-expected", label: "Expected Value", text: meta.expectedNumeric.trim() }];
    }
    if (meta?.modelAnswerHtml?.trim()) {
      return [{ key: "numeric-model", label: "Expected Value", text: meta.modelAnswerHtml.trim() }];
    }
  }

  // 4. Matching
  if (baseType === "matching" && meta?.correctMatches && Object.keys(meta.correctMatches).length > 0) {
    const items: CanonicalCorrectAnswerItem[] = [];
    for (const [optId, matchText] of Object.entries(meta.correctMatches)) {
      const opt = options.find((o) => o.id === optId || String(o.numericId) === optId);
      items.push({
        key: `match-${optId}`,
        label: opt ? opt.optionText : `Item ${optId}`,
        text: matchText,
        optionId: opt?.id,
      });
    }
    if (items.length > 0) return items;
  }

  // 5. Ordered Response / Drag-and-Drop Sequencing
  if (
    (baseType === "orderedresponse" ||
      baseType === "orderingitem" ||
      baseType === "orderingnumber" ||
      baseType === "orderingdragdrop") &&
    meta?.correctOrderIds &&
    meta.correctOrderIds.length > 0
  ) {
    const ordered: CanonicalCorrectAnswerItem[] = [];
    meta.correctOrderIds.forEach((id, idx) => {
      const opt = options.find((o) => o.id === id || String(o.numericId) === id);
      if (opt) {
        ordered.push({
          key: `order-${idx}-${opt.id}`,
          label: `Step ${idx + 1}`,
          text: opt.optionText,
          optionId: opt.id,
        });
      }
    });
    if (ordered.length > 0) return ordered;
  }

  // 6. Matrix Grid (MatrixSingleChoice / MatrixMultipleSelect)
  if (
    (baseType === "matrixsinglechoice" || baseType === "matrixmultipleselect" || baseType === "matrixgrid") &&
    question?.matrix
  ) {
    const matrix = question.matrix;
    const correctCellSet = new Set(meta?.correctCellIds ?? []);
    const correctCells = matrix.cells.filter(
      (c) => c.isCorrect || correctCellSet.has(c.id)
    );
    if (correctCells.length > 0) {
      return correctCells.map((c) => {
        const rowLabel = matrix.rowHeaders[c.rowIndex] || `Row ${c.rowIndex + 1}`;
        const colLabel = matrix.columnHeaders[c.columnIndex] || `Column ${c.columnIndex + 1}`;
        return {
          key: `matrix-${c.id}`,
          label: rowLabel,
          text: c.cellValue ? `${colLabel} (${c.cellValue})` : colLabel,
        };
      });
    }
  }

  // 7. Multiple Image Selection
  if ((baseType === "multipleimage" || baseType === "multipleimageselection") && question?.media?.length) {
    const correctMediaSet = new Set(meta?.correctMediaIds ?? []);
    const matchedMedia = question.media.filter((m) => correctMediaSet.has(m.id));
    if (matchedMedia.length > 0) {
      return matchedMedia.map((m, idx) => ({
        key: `media-${m.id}`,
        label: `Image ${idx + 1}`,
        text: m.description || m.instructions || `Selected Media (${m.id})`,
      }));
    }
  }

  // 8. Open-Ended / Short Answer / Extended Response
  if (
    (baseType === "shortanswer" || baseType === "extendedresponse" || baseType === "openended") &&
    meta?.modelAnswerHtml?.trim()
  ) {
    return [{ key: "model-answer", label: "Model Answer", text: meta.modelAnswerHtml.trim() }];
  }

  // 9. Standard option-based questions (SingleChoice, MultipleResponse/SATA, TrueFalse, Highlight, Hotspot, Audio, Video, Tabular)
  const evaluatedOptions = (evaluation?.optionRationales ?? []).map((opt) => ({
    ...opt,
    isCorrect: isOptionAuthoritativelyCorrect({ id: opt.optionId, isCorrect: opt.isCorrect }, meta),
  }));
  const correctFromEval = evaluatedOptions.filter((opt) => opt.isCorrect);

  if (correctFromEval.length > 0) {
    return correctFromEval.map((opt) => ({
      key: opt.optionId,
      text: opt.optionText,
      optionId: opt.optionId,
    }));
  }

  const correctFromOptions = options.filter((o) => isOptionAuthoritativelyCorrect(o, meta));
  if (correctFromOptions.length > 0) {
    return correctFromOptions.map((o) => ({
      key: o.id,
      text: o.optionText,
      optionId: o.id,
    }));
  }

  // Final fallback to modelAnswerHtml or correctBlanks if present on any type
  if (meta?.modelAnswerHtml?.trim()) {
    return [{ key: "fallback-model", text: meta.modelAnswerHtml.trim() }];
  }

  return [];
}
