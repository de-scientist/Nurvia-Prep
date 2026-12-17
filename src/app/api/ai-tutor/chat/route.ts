import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { resolveAttemptLearner } from '@/lib/attempts/auth-helper';
import { attemptStore } from '@/lib/attempts/attempt-store';
import { ensureAttemptLoaded } from '@/lib/attempts/live-exam-loader';
import { resolveAiProviderConfig } from '@/lib/attempts/tutor-service';
import { extractSiteMetadataFromRequestHeaders } from '@/lib/lexmacasto/client';
import { validateSameOriginRequest } from '@/lib/lexmacasto/session';
import {
  QUIZNURSE_PLATFORM_SYSTEM_PROMPT,
  type AiTutorChatMessage,
} from '@/lib/ai-tutor/quiznurse-knowledge';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
};

const PROVIDER_TIMEOUT_MS = 50_000;
const MAX_HISTORY_ITEM_CHARS = 16_000;
const MAX_OUTPUT_TOKENS = 4096;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const learnerRequestLog = new Map<string, number[]>();

function isRateLimited(learnerKey: string, now = Date.now()): boolean {
  const recent = (learnerRequestLog.get(learnerKey) || []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    learnerRequestLog.set(learnerKey, recent);
    return true;
  }
  recent.push(now);
  learnerRequestLog.set(learnerKey, recent);
  return false;
}

function classifyProviderError(
  statusCode: number | undefined,
  message: string,
  provider: 'openai' | 'gemini'
): {
  status: number;
  errorCode: string;
  userMessage: string;
} {
  const lower = message.toLowerCase();
  if (
    statusCode === 401 ||
    statusCode === 403 ||
    lower.includes('api key not valid') ||
    lower.includes('invalid api key') ||
    lower.includes('unauthorized') ||
    lower.includes('permission_denied')
  ) {
    return {
      status: 502,
      errorCode: 'AI_PROVIDER_AUTH_FAILED',
      userMessage: `AI Tutor authentication with the ${provider === 'gemini' ? 'Gemini' : 'AI'} provider failed. Please verify the server API key configuration.`,
    };
  }
  if (
    statusCode === 429 ||
    lower.includes('rate limit') ||
    lower.includes('quota') ||
    lower.includes('resource_exhausted')
  ) {
    return {
      status: 429,
      errorCode: 'AI_PROVIDER_RATE_LIMITED',
      userMessage: 'AI Tutor is temporarily rate-limited by the AI provider. Please wait a moment and try again.',
    };
  }
  if (
    lower.includes('abort') ||
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    statusCode === 504 ||
    statusCode === 408
  ) {
    return {
      status: 504,
      errorCode: 'AI_PROVIDER_TIMEOUT',
      userMessage: 'The AI Tutor request timed out. Please try again.',
    };
  }
  return {
    status: 503,
    errorCode: 'AI_PROVIDER_UNAVAILABLE',
    userMessage: 'The AI Tutor service is temporarily unavailable. Please try again shortly.',
  };
}

export async function GET(request: NextRequest) {
  const learner = await resolveAttemptLearner(request);
  if (!learner) {
    return NextResponse.json(
      { success: false, message: 'Authentication required.', errorCode: 'UNAUTHORIZED' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const providerConfig = resolveAiProviderConfig();
  return NextResponse.json(
    {
      success: true,
      providerConfigured: providerConfig.configured,
      provider: providerConfig.provider,
      model: providerConfig.model ?? null,
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}

export async function POST(request: NextRequest) {
  const csrf = validateSameOriginRequest(request);
  if (!csrf.ok) {
    return NextResponse.json(
      { success: false, message: csrf.reason, errorCode: 'CSRF_REJECTED' },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const learner = await resolveAttemptLearner(request);
  if (!learner) {
    return NextResponse.json(
      { success: false, message: 'Please sign in to use the QuizNurse AI Tutor.', errorCode: 'UNAUTHORIZED' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  if (learner.emailVerified === false) {
    return NextResponse.json(
      {
        success: false,
        message: 'Email verification is required before using the QuizNurse AI Tutor.',
        errorCode: 'UNVERIFIED_EMAIL',
      },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  if (isRateLimited(learner.userId)) {
    return NextResponse.json(
      {
        success: false,
        message: 'Too many AI Tutor requests. Please wait a moment before sending another message.',
        errorCode: 'RATE_LIMITED',
      },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  let body: {
    message?: unknown;
    history?: unknown;
    attemptId?: unknown;
    activeExamMode?: unknown;
    examMode?: unknown;
    mode?: unknown;
    questionContext?: unknown;
  } | null = null;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, message: 'Invalid JSON request body.', errorCode: 'BAD_REQUEST' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json(
      { success: false, message: 'Invalid request payload.', errorCode: 'BAD_REQUEST' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const requestedAttemptId =
    typeof body.attemptId === 'string' && body.attemptId.trim().length > 0
      ? body.attemptId.trim()
      : undefined;

  if (requestedAttemptId) {
    const siteMeta = extractSiteMetadataFromRequestHeaders(
      request.headers,
      '/api/ai-tutor/chat'
    );
    const loaded = await ensureAttemptLoaded(learner, requestedAttemptId, siteMeta);
    if (!loaded.ok) {
      return NextResponse.json(
        { success: false, message: loaded.message, errorCode: loaded.errorCode },
        { status: loaded.status, headers: NO_STORE_HEADERS }
      );
    }
    if (
      loaded.attempt.deliveryMode === 'Exam' &&
      (loaded.attempt.status === 'Created' || loaded.attempt.status === 'InProgress')
    ) {
      return NextResponse.json(
        {
          success: false,
          message: 'AI Tutor is locked during an active Exam Mode session to preserve exam integrity.',
          errorCode: 'TUTOR_LOCKED_DURING_ACTIVE_EXAM',
        },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }
  }

  // Authoritative server-side Exam Mode check (never rely solely on client flags)
  const hasServerActiveExam = attemptStore.hasActiveExamModeAttempt(
    learner.userId,
    requestedAttemptId
  );

  if (
    hasServerActiveExam ||
    body.activeExamMode === true ||
    body.examMode === true ||
    (typeof body.mode === 'string' && body.mode.toLowerCase() === 'exam')
  ) {
    return NextResponse.json(
      {
        success: false,
        message: 'AI Tutor is locked during an active Exam Mode session to preserve exam integrity.',
        errorCode: 'TUTOR_LOCKED_DURING_ACTIVE_EXAM',
      },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (!message) {
    return NextResponse.json(
      { success: false, message: 'Please enter a message for the AI Tutor.', errorCode: 'VALIDATION_ERROR' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  if (message.length > 4000) {
    return NextResponse.json(
      { success: false, message: 'Message is too long (maximum 4,000 characters).', errorCode: 'VALIDATION_ERROR' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  if (body.history !== undefined && !Array.isArray(body.history)) {
    return NextResponse.json(
      { success: false, message: 'Conversation history must be an array.', errorCode: 'VALIDATION_ERROR' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const rawHistory = Array.isArray(body.history) ? body.history : [];
  for (const item of rawHistory) {
    if (
      !item ||
      typeof item !== 'object' ||
      (item.role !== 'user' && item.role !== 'assistant') ||
      typeof item.content !== 'string' ||
      item.content.length > MAX_HISTORY_ITEM_CHARS
    ) {
      return NextResponse.json(
        { success: false, message: 'Conversation history contains an invalid entry.', errorCode: 'VALIDATION_ERROR' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
  }

  const history: AiTutorChatMessage[] = rawHistory
    .filter((item): item is AiTutorChatMessage => item.content.trim().length > 0)
    .slice(-12);

  const questionContext =
    typeof body.questionContext === 'string' && body.questionContext.trim().length > 0
      ? body.questionContext.trim().slice(0, 1500)
      : null;

  const systemInstruction = questionContext
    ? `${QUIZNURSE_PLATFORM_SYSTEM_PROMPT}\n\nAdditional study context:\n${questionContext}`
    : QUIZNURSE_PLATFORM_SYSTEM_PROMPT;

  const providerConfig = resolveAiProviderConfig();
  if (!providerConfig.configured || !providerConfig.apiKey || providerConfig.provider === 'none') {
    return NextResponse.json(
      {
        success: false,
        message: 'AI Tutor is not configured on the server. Missing AI provider API key.',
        errorCode: 'AI_PROVIDER_NOT_CONFIGURED',
        providerConfigured: false,
        provider: 'none',
      },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }

  if (providerConfig.provider === 'openai') {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);
    try {
      const res = await fetch(`${providerConfig.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${providerConfig.apiKey}`,
        },
        body: JSON.stringify({
          model: providerConfig.model || 'gpt-4o-mini',
          temperature: 0.4,
          max_tokens: MAX_OUTPUT_TOKENS,
          messages: [
            { role: 'system', content: systemInstruction },
            ...history.map((h) => ({ role: h.role, content: h.content })),
            { role: 'user', content: message },
          ],
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errPayload = await res.json().catch(() => null);
        const errMsg =
          typeof errPayload?.error?.message === 'string' ? errPayload.error.message : `HTTP ${res.status}`;
        const classified = classifyProviderError(res.status, errMsg, 'openai');
        return NextResponse.json(
          {
            success: false,
            message: classified.userMessage,
            errorCode: classified.errorCode,
            providerConfigured: true,
            provider: 'openai',
          },
          { status: classified.status, headers: NO_STORE_HEADERS }
        );
      }

      const data = (await res.json().catch(() => null)) as {
        choices?: Array<{ message?: { content?: string }; finish_reason?: string }>;
      } | null;
      const choice = data?.choices?.[0];
      const reply = choice?.message?.content?.trim();
      const truncated = choice?.finish_reason === 'length';
      if (!reply) {
        return NextResponse.json(
          {
            success: false,
            message: 'The AI Tutor received an invalid response from the AI provider. Please try again.',
            errorCode: 'AI_PROVIDER_INVALID_RESPONSE',
            providerConfigured: true,
            provider: 'openai',
          },
          { status: 502, headers: NO_STORE_HEADERS }
        );
      }

      return NextResponse.json(
        {
          success: true,
          reply,
          truncated,
          mode: 'llm',
          providerConfigured: true,
          provider: 'openai',
          model: providerConfig.model || 'gpt-4o-mini',
        },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Request failed';
      const classified = classifyProviderError(undefined, errMsg, 'openai');
      return NextResponse.json(
        {
          success: false,
          message: classified.userMessage,
          errorCode: classified.errorCode,
          providerConfigured: true,
          provider: 'openai',
        },
        { status: classified.status, headers: NO_STORE_HEADERS }
      );
    } finally {
      clearTimeout(timeoutId);
    }
  }

  // Gemini via official @google/genai SDK (server-side only)
  const model = providerConfig.model || 'gemini-3.5-flash-lite';
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);
  try {
    const ai = new GoogleGenAI({ apiKey: providerConfig.apiKey });
    const response = await ai.models.generateContent({
      model,
      contents: [
        ...history.map((h) => ({
          role: h.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: h.content }],
        })),
        { role: 'user', parts: [{ text: message }] },
      ],
      config: {
        systemInstruction,
        temperature: 0.4,
        maxOutputTokens: MAX_OUTPUT_TOKENS,
        abortSignal: controller.signal,
      },
    });

    const reply = response?.text?.trim();
    const finishReason = response?.candidates?.[0]?.finishReason;
    const truncated = finishReason === 'MAX_TOKENS';
    if (!reply) {
      return NextResponse.json(
        {
          success: false,
          message: 'The AI Tutor received an invalid or empty response from Gemini. Please try again.',
          errorCode: 'AI_PROVIDER_INVALID_RESPONSE',
          providerConfigured: true,
          provider: 'gemini',
        },
        { status: 502, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        success: true,
        reply,
        truncated,
        mode: 'llm',
        providerConfigured: true,
        provider: 'gemini',
        model,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    const statusCode =
      typeof (err as { status?: unknown })?.status === 'number'
        ? (err as { status: number }).status
        : undefined;
    const errMsg = err instanceof Error ? err.message : 'Gemini request failed';
    const classified = classifyProviderError(statusCode, errMsg, 'gemini');
    return NextResponse.json(
      {
        success: false,
        message: classified.userMessage,
        errorCode: classified.errorCode,
        providerConfigured: true,
        provider: 'gemini',
      },
      { status: classified.status, headers: NO_STORE_HEADERS }
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
