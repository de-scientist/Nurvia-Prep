import { NextRequest, NextResponse } from 'next/server';
import { NO_STORE_HEADERS, resolveAttemptLearner } from '@/lib/attempts/auth-helper';
import { fetchLiveExamFromBackend } from '@/lib/attempts/live-exam-loader';
import { extractSiteMetadataFromRequestHeaders } from '@/lib/lexmacasto/client';
import type { ExamReviewContentDto, ReviewQuestionDto } from '@/lib/api-types';
import { normalizeExhibits, resolveAuthoritativeCaseStudyId } from '@/lib/content/case-study-normalizer';
import { verifyLearnerEntitlement } from '@/lib/subscriptions/entitlement-service';

/**
 * Authoritative direct Review Mode content endpoint.
 * Loads all pages of the exam from `exams/list/live` and strictly enforces
 * backend `allowReview` permission before releasing answer keys or rationales.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ examId: string }> }
) {
  const learner = await resolveAttemptLearner(request);
  if (!learner) {
    return NextResponse.json(
      { success: false, message: 'Authentication is required.', errorCode: 'UNAUTHORIZED' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  if (learner.emailVerified === false) {
    return NextResponse.json(
      {
        success: false,
        message: 'Email verification is required before accessing review content.',
        errorCode: 'UNVERIFIED_EMAIL',
      },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const { examId } = await context.params;
  const trimmedExamId = (examId || '').trim();
  if (!trimmedExamId) {
    return NextResponse.json(
      { success: false, message: 'Exam ID is required.', errorCode: 'VALIDATION_ERROR' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const siteMeta = extractSiteMetadataFromRequestHeaders(
    request.headers,
    `/api/exams/${trimmedExamId}/review-content`
  );

  const loaded = await fetchLiveExamFromBackend({
    examId: trimmedExamId,
    session: learner.session,
    siteMeta,
    layoutMode: 'AllInOne',
    deliveryMode: 'Review',
  });

  if (!loaded.ok) {
    return NextResponse.json(
      { success: false, message: loaded.message, errorCode: loaded.errorCode },
      { status: loaded.status, headers: NO_STORE_HEADERS }
    );
  }

  const entitlement = await verifyLearnerEntitlement({
    session: learner.session,
    mode: 'Review',
    pathway: loaded.pathway,
    siteMeta,
    isSuperadmin: learner.role === 'Superadmin',
    isEmailVerified: Boolean(learner.emailVerified),
  });

  if (!loaded.modePermissions.canReview) {
    return NextResponse.json(
      {
        success: false,
        message:
          loaded.modePermissions.reviewReason ||
          'Review mode is disabled by this examination’s backend configuration.',
        errorCode: 'REVIEW_NOT_PERMITTED',
      },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  // Free learners can access up to the first 10 questions in independent Review Mode.
  // Never expose questions 11 onward to an unentitled client.
  // Independent Review Mode must NEVER require previous attempt responses.
  const isFreeLimited = !entitlement.allowed;
  const permittedQuestions = isFreeLimited
    ? loaded.questions.slice(0, 10)
    : loaded.questions;

  const reviewQuestions: ReviewQuestionDto[] = permittedQuestions.map((q) => {
    return {
      questionId: q.id,
      numericId: q.numericId,
      guidId: q.guidId,
      caseStudyId: q.caseStudyId || resolveAuthoritativeCaseStudyId(q as any) || undefined,
      caseStudyTitle: q.caseStudyTitle,
      sectionId: q.sectionId,
      sectionGuidId: q.sectionGuidId,
      sectionName: q.sectionName,
      orderIndex: q.orderIndex,
      stem: q.stem,
      metaStem: q.metaStem,
      instructions: q.instructions,
      questionType: q.questionType,
      cognitiveSkill: q.cognitiveSkill,
      clientNeedCategory: q.clientNeedCategory,
      generalRationale: q.generalRationale,
      learnerResponse: undefined,
      isCorrect: false,
      isPartiallyCorrect: false,
      isUnanswered: false,
      pointsAwarded: 0,
      maxPoints: q.options.filter((o) => o.isCorrect).length || 1,
      options: q.options.map((opt) => ({
        id: opt.id,
        numericId: opt.numericId,
        optionIndex: opt.optionIndex,
        optionText: opt.optionText,
        description: opt.description,
        data: opt.data,
        label: opt.label,
        order: opt.order,
        link: opt.link,
        isCorrect: opt.isCorrect,
        specificRationale: opt.specificRationale,
        wasSelected: false,
      })),
      exhibits: normalizeExhibits(q.exhibits) as ReviewQuestionDto['exhibits'],
      media: q.media,
      matrix: q.matrix,
      blankSelectPassage: q.blankSelectPassage,
      highlightPassage: q.highlightPassage,
      correctAnswerMeta: q.correctAnswerMeta,
      contentIntegrityError: q.contentIntegrityError,
    };
  });

  const payload: ExamReviewContentDto = {
    examId: loaded.examId,
    examTitle: loaded.examTitle,
    pathway: loaded.pathway,
    category: loaded.examCategory,
    instructions: loaded.instructions,
    timeLimitMinutes: loaded.timeLimitMinutes,
    configuredQuestionCount: loaded.configuredQuestionCount,
    loadedQuestionCount: reviewQuestions.length,
    modePermissions: loaded.modePermissions,
    reviewReleased: true,
    questions: reviewQuestions,
  };

  return NextResponse.json(
    {
      success: true,
      message: 'Review mode content retrieved.',
      data: payload,
    },
    { headers: NO_STORE_HEADERS }
  );
}
