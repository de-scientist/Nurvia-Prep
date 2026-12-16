import { NextRequest, NextResponse } from 'next/server';
import { resolveServerForumPermissions } from '@/lib/community/forum-permissions';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

export async function GET(request: NextRequest) {
  const perms = await resolveServerForumPermissions(request);
  return NextResponse.json(
    {
      success: true,
      data: {
        authenticated: perms.authenticated,
        emailVerified: perms.emailVerified,
        isSuperadmin: perms.isSuperadmin,
        entitledPathways: perms.entitledPathways,
        canReadRN: perms.canReadRN,
        canReadLPN: perms.canReadLPN,
        canParticipateRN: perms.canParticipateRN,
        canParticipateLPN: perms.canParticipateLPN,
        activePathway: perms.activePathway,
        status: perms.status,
        expiresAt: perms.expiresAt,
        freeAllowance: perms.freeAllowance ?? null,
      },
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
