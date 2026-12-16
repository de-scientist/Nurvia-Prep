import { NextRequest, NextResponse } from 'next/server';
import { resolveServerForumPermissions } from '@/lib/community/forum-permissions';
import {
  buildForumSiteMeta,
  fetchCastoForumMe,
  fetchCastoForumSpaces,
} from '@/lib/community/castoline-forum-client';
import { getCastoForumContractInventorySummary } from '@/lib/community/castoline-forum-contracts';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
};

/**
 * QuizNurse BFF endpoint for Phase O2: Current learner & CastoLine forum context.
 * Calls GET /api/castoline/users/forum/me and GET /api/castoline/users/forum/spaces
 * strictly server-side using HttpOnly session credentials.
 */
export async function GET(request: NextRequest) {
  const perms = await resolveServerForumPermissions(request);
  const inventory = getCastoForumContractInventorySummary();

  if (!perms.authenticated || !perms.learner?.session) {
    return NextResponse.json(
      {
        success: true,
        data: {
          authenticated: false,
          activePathway: perms.activePathway,
          entitledPathways: perms.entitledPathways,
          castoForumMe: {
            ok: false,
            statusCategory: 'AUTHENTICATION_REQUIRED',
            message: 'Sign in to resolve your CastoLine forum profile.',
          },
          castoForumSpaces: {
            ok: false,
            statusCategory: 'AUTHENTICATION_REQUIRED',
            message: 'Sign in to load your CastoLine forum spaces.',
          },
          contractSummary: {
            totalRoutes: inventory.totalRoutes,
            readIntegratedCount: inventory.readIntegratedCount,
            writeIntegratedCount: inventory.writeIntegratedCount,
            unsupportedWriteCount: inventory.unsupportedWriteCount,
          },
        },
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }

  const siteMeta = buildForumSiteMeta(request, '/api/community/forum-context');
  const [meRes, spacesRes] = await Promise.all([
    fetchCastoForumMe(perms.learner.session, siteMeta),
    fetchCastoForumSpaces(perms.learner.session, siteMeta),
  ]);

  return NextResponse.json(
    {
      success: true,
      data: {
        authenticated: true,
        quiznurseIdentity: {
          userId: perms.learner.userId,
          guidId: perms.learner.guidId ?? null,
          emailVerified: perms.emailVerified,
          isSuperadmin: perms.isSuperadmin,
          activePathway: perms.activePathway,
          entitledPathways: perms.entitledPathways,
          canParticipateRN: perms.canParticipateRN,
          canParticipateLPN: perms.canParticipateLPN,
          freeAllowance: perms.freeAllowance ?? null,
        },
        castoForumMe: meRes.ok
          ? {
              ok: true,
              statusCategory: 'OK',
              data: meRes.data,
              gaps: meRes.gaps ?? [],
            }
          : {
              ok: false,
              statusCategory: meRes.statusCategory,
              errorCode: meRes.errorCode,
              message: meRes.message,
            },
        castoForumSpaces: spacesRes.ok
          ? {
              ok: true,
              statusCategory: 'OK',
              data: spacesRes.data,
              gaps: spacesRes.gaps ?? [],
              ...(spacesRes.pagination ? { pagination: spacesRes.pagination } : {}),
            }
          : {
              ok: false,
              statusCategory: spacesRes.statusCategory,
              errorCode: spacesRes.errorCode,
              message: spacesRes.message,
            },
        contractSummary: {
          totalRoutes: inventory.totalRoutes,
          readIntegratedCount: inventory.readIntegratedCount,
          writeIntegratedCount: inventory.writeIntegratedCount,
          unsupportedWriteCount: inventory.unsupportedWriteCount,
        },
      },
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
