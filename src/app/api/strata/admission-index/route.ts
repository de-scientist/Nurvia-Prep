import { NextRequest, NextResponse } from "next/server";
import { extractSiteMetadataFromRequestHeaders } from "@/lib/lexmacasto/client";
import { getServerCastoSession } from "@/lib/lexmacasto/session";
import { getAdmissionStudyLibraryIndex } from "@/lib/lexmacasto/admission-library-index";
import {
  admissionProgramIdForPathway,
  normalizeAdmissionPathway,
  parseAdmissionProgramId,
  type AdmissionProgramId,
} from "@/lib/study-library/admission-programs";
import { resolveAttemptLearner } from "@/lib/attempts/auth-helper";

const CACHE_HEADERS = {
  "Cache-Control": "private, no-store",
};

export async function GET(request: NextRequest) {
  const rawProgramId = request.nextUrl.searchParams.get("programId");
  const rawPathway = request.nextUrl.searchParams.get("pathway");

  let requestedProgramId: AdmissionProgramId | null = null;
  if (rawProgramId !== null && rawProgramId.trim() !== "") {
    requestedProgramId = parseAdmissionProgramId(rawProgramId);
    if (requestedProgramId === null) {
      return NextResponse.json(
        {
          success: false,
          message: "Requested program is outside the authorized ATI TEAS (3) and HESI A2 (5) admission allowlist.",
          errorCode: "FORBIDDEN",
        },
        { status: 403, headers: CACHE_HEADERS }
      );
    }
  } else if (rawPathway !== null && rawPathway.trim() !== "") {
    const norm = normalizeAdmissionPathway(rawPathway);
    if (!norm) {
      return NextResponse.json(
        {
          success: false,
          message: "Requested admission pathway is invalid.",
          errorCode: "VALIDATION_ERROR",
        },
        { status: 400, headers: CACHE_HEADERS }
      );
    }
    requestedProgramId = admissionProgramIdForPathway(norm);
  }

  const session = await getServerCastoSession();
  if (!session) {
    return NextResponse.json(
      {
        success: false,
        message: "Authentication is required to access admission examinations.",
        errorCode: "UNAUTHORIZED",
      },
      { status: 401, headers: CACHE_HEADERS }
    );
  }

  const learner = await resolveAttemptLearner(request);
  if (learner && learner.emailVerified === false) {
    return NextResponse.json(
      {
        success: false,
        message: "Email verification is required before browsing examinations.",
        errorCode: "UNVERIFIED_EMAIL",
      },
      { status: 403, headers: CACHE_HEADERS }
    );
  }

  const siteMeta = extractSiteMetadataFromRequestHeaders(
    request.headers,
    "/api/strata/admission-index"
  );

  const index = await getAdmissionStudyLibraryIndex(siteMeta, session);

  if (!index.complete && index.subjects.length === 0) {
    return NextResponse.json(
      {
        success: false,
        message: "Unable to retrieve the ATI TEAS / HESI A2 admission curriculum from the backend.",
        errorCode: "BACKEND_ERROR",
      },
      { status: 502, headers: CACHE_HEADERS }
    );
  }

  const programs = requestedProgramId
    ? index.programs.filter((p) => parseAdmissionProgramId(p.id) === requestedProgramId)
    : index.programs;

  const courses = requestedProgramId
    ? index.courses.filter((c) => parseAdmissionProgramId(c.programId) === requestedProgramId)
    : index.courses;

  const subjects = requestedProgramId
    ? index.subjects.filter((s) => parseAdmissionProgramId(s.programId) === requestedProgramId)
    : index.subjects;

  const allowedSubjectKeys = new Set(
    subjects
      .map((s) => String(s.guidId ?? s.id ?? "").trim().toLowerCase())
      .filter(Boolean)
  );

  const examsBySubjectGuid: Record<string, typeof index.allAdmissionExams> = {};
  for (const [key, list] of Object.entries(index.examsBySubjectGuid)) {
    if (!requestedProgramId || allowedSubjectKeys.has(key.toLowerCase())) {
      examsBySubjectGuid[key] = list;
    }
  }

  return NextResponse.json(
    {
      success: true,
      message: "OK",
      data: {
        complete: index.complete,
        fetchedAt: index.fetchedAt,
        programs,
        courses,
        subjects,
        examsBySubjectGuid,
        failedSubjectIds: index.failedSubjectIds,
      },
    },
    { headers: CACHE_HEADERS }
  );
}
