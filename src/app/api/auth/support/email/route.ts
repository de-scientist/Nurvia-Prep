import { NextRequest } from 'next/server';
import { forwardSupportResource } from '@/lib/lexmacasto/support-proxy';
import { getServerCastoSession } from '@/lib/lexmacasto/session';
import { invalidateLearnerIdentityCache } from '@/lib/attempts/auth-helper';

export async function POST(req: NextRequest) {
  return forwardSupportResource(req, 'email', 'store', 'POST');
}
export async function PUT(req: NextRequest) {
  const response = await forwardSupportResource(req, 'email', 'update', 'PUT');
  if (response.ok) {
    const session = await getServerCastoSession();
    if (session) {
      invalidateLearnerIdentityCache(session);
    }
  }
  return response;
}
export async function DELETE(req: NextRequest) {
  return forwardSupportResource(req, 'email', 'delete', 'DELETE');
}
export async function GET(req: NextRequest) {
  return forwardSupportResource(req, 'email', 'list', 'GET');
}
