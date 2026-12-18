import { NextRequest, NextResponse } from 'next/server';
import { LEXMACASTO_EXTRA_ENDPOINTS } from '@/lib/lexmacasto/contracts';
import { extractSiteMetadataFromRequestHeaders, lexmaCastoRequest } from '@/lib/lexmacasto/client';
import { getServerCastoSession, validateSameOriginRequest } from '@/lib/lexmacasto/session';
import { getAuthorizedStudyLibraryIndex } from '@/lib/lexmacasto/study-library-index';
import { matchesNormalizedQuery, normalizeSearchText, type NormalizedSeekItem } from '@/lib/search/search-normalization';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

const FETCHTYPE_TO_SEGMENT: Record<string, string> = {
  absolute: 'absolute',
  distinct: 'distinct',
  suggest: 'suggest',
  history: 'history',
};

const ALLOWED_SEEK_QUERY_PARAMS = new Set([
  'query',
  'q',
  'scope',
  'mode',
  'sort',
  'sortBy',
  'page',
  'skewPage',
  'perPage',
  'skewPerPage',
  'limit',
  'status',
  'type',
  'level',
  'difficulty',
  'isFeatured',
  'isFree',
  'record',
  'domainId',
  'categoryId',
  'subCategoryId',
  'programId',
  'courseId',
  'subjectId',
]);

const CANONICAL_PARAM_MAP = new Map<string, string>(
  Array.from(ALLOWED_SEEK_QUERY_PARAMS).map((k) => [k.toLowerCase(), k])
);

export async function GET(request: NextRequest) {
  const fetchtype = (request.nextUrl.searchParams.get('fetchtype') || 'absolute').trim().toLowerCase();
  const segment = FETCHTYPE_TO_SEGMENT[fetchtype];
  if (!segment) {
    return NextResponse.json(
      { success: false, message: `Unsupported seek fetchtype: "${fetchtype}".`, errorCode: 'VALIDATION_ERROR' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const session = await getServerCastoSession();
  // Live probes confirmed /seek/suggest requires authentication; /seek/history is user-scoped.
  if ((segment === 'suggest' || segment === 'history') && !session) {
    return NextResponse.json(
      { success: false, message: 'Authentication is required.', errorCode: 'UNAUTHORIZED' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const params = new URLSearchParams();
  for (const [key, value] of request.nextUrl.searchParams.entries()) {
    if (key === 'fetchtype') continue;
    const canonicalKey = CANONICAL_PARAM_MAP.get(key.toLowerCase());
    if (!canonicalKey) {
      return NextResponse.json(
        { success: false, message: `Unsupported seek parameter: "${key}".`, errorCode: 'VALIDATION_ERROR' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    // Backend /seek/absolute and /seek/distinct expect `query` (also accept `q` / `Query` aliases from callers).
    if (canonicalKey === 'q' && !request.nextUrl.searchParams.has('query') && !request.nextUrl.searchParams.has('Query')) {
      params.set('query', value.slice(0, 200));
    } else {
      params.set(canonicalKey, value.slice(0, 200));
    }
  }

  if ((segment === 'absolute' || segment === 'distinct') && !params.get('query')?.trim()) {
    return NextResponse.json(
      { success: false, message: 'Search query is required.', errorCode: 'VALIDATION_ERROR' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const qs = params.toString();
  const backendPath = `${LEXMACASTO_EXTRA_ENDPOINTS.SEEK_BASE}/${segment}${qs ? `?${qs}` : ''}`;
  const siteMeta = extractSiteMetadataFromRequestHeaders(request.headers, '/api/seek');

  const result = await lexmaCastoRequest(backendPath, {
    method: 'GET',
    session,
    siteMeta,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        success: false,
        message: result.message,
        errorCode: result.errorCode,
        errors: result.errors,
      },
      { status: result.status, headers: NO_STORE_HEADERS }
    );
  }

  const rawQuery = params.get('query') || '';
  const reqScope = (params.get('scope') || '').trim().toLowerCase();
  const shouldSupplementCatalog =
    (segment === 'absolute' || segment === 'distinct') &&
    normalizeSearchText(rawQuery).length > 0 &&
    reqScope !== 'question';

  if (shouldSupplementCatalog && result.data && typeof result.data === 'object') {
    try {
      const index = await getAuthorizedStudyLibraryIndex(siteMeta, session);
      const matchedExams: NormalizedSeekItem[] = [];
      if (!reqScope || reqScope === 'all' || reqScope === 'exam') {
        for (const ex of index.allAuthorizedExams) {
          const title = String(ex.title ?? ex.name ?? '').trim();
          const code = String(ex.code ?? ex.examCode ?? '').trim();
          const guidId = String(ex.guidId ?? ex.id ?? '').trim();
          const desc = typeof ex.description === 'string' ? ex.description : null;
          const subjectName = typeof ex.subjectName === 'string' ? ex.subjectName : typeof ex.subject === 'string' ? ex.subject : null;
          const courseName = typeof ex.courseName === 'string' ? ex.courseName : typeof ex.course === 'string' ? ex.course : null;
          const programName = typeof ex.programName === 'string' ? ex.programName : typeof ex.program === 'string' ? ex.program : null;

          if (matchesNormalizedQuery([title, code, guidId, desc, subjectName, courseName, programName], rawQuery)) {
            matchedExams.push({
              guidId: guidId || title,
              name: title || code || guidId,
              code: code || null,
              description: desc,
              scope: 'exam',
              programName,
              courseName,
              subjectName,
            });
          }
        }
      }

      if (matchedExams.length > 0) {
        const payload = result.data as Record<string, unknown>;
        const target =
          payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)
            ? (payload.data as Record<string, unknown>)
            : payload;
        const existingExams = Array.isArray(target.exams) ? (target.exams as Array<Record<string, unknown>>) : [];
        const seenIds = new Set(
          existingExams.map((e) => String(e.guidId ?? e.id ?? '').trim().toLowerCase()).filter(Boolean)
        );
        const mergedExams = [...existingExams];
        for (const m of matchedExams) {
          if (!seenIds.has(m.guidId.toLowerCase())) {
            seenIds.add(m.guidId.toLowerCase());
            mergedExams.push(m as unknown as Record<string, unknown>);
          }
        }
        target.exams = mergedExams;
      }
    } catch {
      // Preserve backend /seek response if catalog supplement is unavailable
    }
  }

  return NextResponse.json(result.data ?? { success: true, data: [] }, {
    headers: NO_STORE_HEADERS,
  });
}

export async function DELETE(request: NextRequest) {
  const csrf = validateSameOriginRequest(request);
  if (!csrf.ok) {
    return NextResponse.json({ success: false, message: csrf.reason, errorCode: 'FORBIDDEN' }, { status: 403, headers: NO_STORE_HEADERS });
  }

  const session = await getServerCastoSession();
  if (!session) {
    return NextResponse.json(
      { success: false, message: 'Authentication is required.', errorCode: 'UNAUTHORIZED' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const fetchtype = (request.nextUrl.searchParams.get('fetchtype') || 'history').trim().toLowerCase();
  if (fetchtype !== 'history') {
    return NextResponse.json(
      { success: false, message: 'Only seek history deletion is supported.', errorCode: 'VALIDATION_ERROR' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const siteMeta = extractSiteMetadataFromRequestHeaders(request.headers, '/api/seek');
  const result = await lexmaCastoRequest(`${LEXMACASTO_EXTRA_ENDPOINTS.SEEK_BASE}/history`, {
    method: 'DELETE',
    session,
    siteMeta,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        success: false,
        message: result.message,
        errorCode: result.errorCode,
        errors: result.errors,
      },
      { status: result.status, headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(result.data ?? { success: true, message: 'Search history cleared.' }, {
    headers: NO_STORE_HEADERS,
  });
}
