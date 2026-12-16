import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Module from 'node:module';
import ts from 'typescript';

const ROOT = process.cwd();

Module.registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'next/headers' || specifier === 'next/server') {
      return nextResolve(`${specifier}.js`, context);
    }
    if (specifier.startsWith('@/')) {
      const target = path.join(ROOT, 'src', specifier.slice(2));
      for (const ext of ['', '.ts', '.tsx', '.js', '.mjs']) {
        const candidate = `${target}${ext}`;
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return { url: new URL(`file:///${candidate.replace(/\\/g, '/')}`).href, shortCircuit: true };
        }
      }
      const indexTs = path.join(target, 'index.ts');
      if (fs.existsSync(indexTs)) {
        return { url: new URL(`file:///${indexTs.replace(/\\/g, '/')}`).href, shortCircuit: true };
      }
    }
    if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.startsWith('file:')) {
      const parentDir = path.dirname(new URL(context.parentURL).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
      const target = path.resolve(parentDir, specifier);
      for (const ext of ['', '.ts', '.tsx', '.js', '.mjs']) {
        const candidate = `${target}${ext}`;
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return { url: new URL(`file:///${candidate.replace(/\\/g, '/')}`).href, shortCircuit: true };
        }
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.endsWith('.ts') || url.endsWith('.tsx')) {
      const filePath = new URL(url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
      const source = fs.readFileSync(filePath, 'utf8');
      const compiled = ts.transpileModule(source, {
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
        },
      });
      return { format: 'module', source: compiled.outputText, shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});

const ROUTE_TO_BFF_FILE = {
  openForumDirect: 'src/app/api/community/direct/route.ts',
  readForumMe: 'src/app/api/community/forum-context/route.ts',
  updateForumMessage: 'src/app/api/community/messages/[guid]/route.ts',
  deleteForumMessage: 'src/app/api/community/messages/[guid]/route.ts',
  flagForumMessage: 'src/app/api/community/messages/[guid]/flag/route.ts',
  pinForumMessage: 'src/app/api/community/messages/[guid]/pin/route.ts',
  reactForumMessage: 'src/app/api/community/messages/[guid]/reactions/route.ts',
  starForumMessage: 'src/app/api/community/messages/[guid]/star/route.ts',
  readForumSpaces: 'src/app/api/community/spaces/route.ts',
  createForumSpace: 'src/app/api/community/spaces/route.ts',
  readForumSpace: 'src/app/api/community/spaces/[guid]/route.ts',
  updateForumSpace: 'src/app/api/community/spaces/[guid]/route.ts',
  deleteForumSpace: 'src/app/api/community/spaces/[guid]/route.ts',
  joinForumSpace: 'src/app/api/community/spaces/[guid]/join/route.ts',
  leaveForumSpace: 'src/app/api/community/spaces/[guid]/leave/route.ts',
  readForumMembers: 'src/app/api/community/spaces/[guid]/members/route.ts',
  createForumMember: 'src/app/api/community/spaces/[guid]/members/route.ts',
  updateForumMember: 'src/app/api/community/spaces/[guid]/members/[memberGuid]/route.ts',
  readForumMessages: 'src/app/api/community/spaces/[guid]/messages/route.ts',
  createForumMessage: 'src/app/api/community/spaces/[guid]/messages/route.ts',
  markForumSpaceRead: 'src/app/api/community/spaces/[guid]/read/route.ts',
  readForumUsers: 'src/app/api/community/users/route.ts',
};

const MODERATOR_ONLY_ROUTES = new Set([
  'createForumSpace',
  'updateForumSpace',
  'deleteForumSpace',
  'createForumMember',
  'updateForumMember',
  'pinForumMessage',
]);

test('Phase O6.3: All 22 CastoLineSystemForum routes match contract & BFF security controls', async () => {
  const { CASTOLINE_FORUM_ROUTES } = await import('../src/lib/community/castoline-forum-contracts.ts');
  assert.equal(CASTOLINE_FORUM_ROUTES.length, 22);

  for (const route of CASTOLINE_FORUM_ROUTES) {
    const relBff = ROUTE_TO_BFF_FILE[route.id];
    assert.ok(relBff, `Missing BFF mapping for ${route.id}`);
    const absBff = path.join(ROOT, relBff);
    assert.ok(fs.existsSync(absBff), `Missing BFF file ${relBff}`);
    const src = fs.readFileSync(absBff, 'utf8');

    assert.ok(
      src.includes('requireForumSession') || src.includes('resolveServerForumPermissions'),
      `${relBff} must enforce server session resolution`
    );

    if (route.operationKind === 'write') {
      assert.ok(src.includes('requireSameOrigin: true'), `${relBff} must enforce CSRF same-origin`);
    }

    if (MODERATOR_ONLY_ROUTES.has(route.id)) {
      assert.ok(src.includes('requireForumModerator'), `${relBff} must enforce requireForumModerator for ${route.id}`);
    }

    if (route.pathParams.length > 0) {
      assert.ok(
        src.includes('validateForumGuidOrResponse') || src.includes('isValidCastoGuid'),
        `${relBff} must validate GUID path parameters`
      );
    }
  }
});

test('Phase O6.3: Idempotent retry short-circuits before mutate() even when allowance is exhausted', async () => {
  const allowance = await import('../src/lib/community/community-allowance-service.ts');
  const permissions = await import('../src/lib/community/forum-permissions.ts');

  const memoryStore = new Map();
  allowance.setCommunityAllowanceAdapterForTests({
    kind: 'custom',
    multiInstanceSafe: false,
    loadAll: () => memoryStore,
    saveAll: () => {},
  });

  const userId = 'o6-3-idem-user';
  allowance.resetCommunityAllowanceForUser(userId);

  const perms = {
    authenticated: true,
    emailVerified: true,
    isSuperadmin: false,
    entitledPathways: [],
    canReadRN: true,
    canReadLPN: true,
    canParticipateRN: true,
    canParticipateLPN: true,
    activePathway: null,
    status: 'None',
    expiresAt: null,
    learner: { userId, emailVerified: true },
  };

  // Consume all 10 interactions across RN and LPN
  for (let i = 0; i < 10; i++) {
    const res = await permissions.executeCommunityMutationWithAllowance({
      perms,
      targetPathway: i % 2 === 0 ? 'RN' : 'PN_LPN',
      idempotencyKey: `o63-idem-${i}`,
      mutate: async () => ({ ok: true, status: 201, interactionKey: `casto_msg:${i}` }),
    });
    assert.equal(res.status, 201);
  }

  assert.equal(allowance.getCommunityAllowanceStatus(userId).remaining, 0);

  // Retry the 10th interaction with the same idempotencyKey: must NOT hit mutate() and must return 200 deduplicated
  let mutateCalled = false;
  const retryRes = await permissions.executeCommunityMutationWithAllowance({
    perms,
    targetPathway: 'PN_LPN',
    idempotencyKey: 'o63-idem-9',
    mutate: async () => {
      mutateCalled = true;
      return { ok: true, status: 201, interactionKey: 'casto_msg:9' };
    },
  });

  assert.equal(mutateCalled, false, 'Idempotent retry must not re-execute backend mutate()');
  assert.equal(retryRes.status, 201);
  assert.equal(retryRes.body.success, true);
  assert.equal(retryRes.body.deduplicated, true);
  assert.equal(allowance.getCommunityAllowanceStatus(userId).used, 10);

  // Failed mutation consumes 0 units
  const freshUserId = 'o6-3-fail-user';
  allowance.resetCommunityAllowanceForUser(freshUserId);
  const failPerms = { ...perms, learner: { userId: freshUserId, emailVerified: true } };
  const failRes = await permissions.executeCommunityMutationWithAllowance({
    perms: failPerms,
    targetPathway: 'RN',
    idempotencyKey: 'o63-fail-1',
    mutate: async () => ({ ok: false, status: 502, errorCode: 'BACKEND_ERROR', message: 'Upstream failed' }),
  });
  assert.equal(failRes.status, 502);
  assert.equal(allowance.getCommunityAllowanceStatus(freshUserId).used, 0);

  // Same interactionKey (e.g. unchanged reaction) does not consume a second unit
  const react1 = await permissions.executeCommunityMutationWithAllowance({
    perms: failPerms,
    targetPathway: 'RN',
    idempotencyKey: 'o63-react-1',
    mutate: async () => ({ ok: true, status: 200, interactionKey: 'casto_react:msg1:like' }),
  });
  assert.equal(react1.status, 200);
  assert.equal(allowance.getCommunityAllowanceStatus(freshUserId).used, 1);

  const react2 = await permissions.executeCommunityMutationWithAllowance({
    perms: failPerms,
    targetPathway: 'RN',
    idempotencyKey: 'o63-react-2',
    mutate: async () => ({ ok: true, status: 200, interactionKey: 'casto_react:msg1:like' }),
  });
  assert.equal(react2.status, 200);
  assert.equal(allowance.getCommunityAllowanceStatus(freshUserId).used, 1);

  allowance.setCommunityAllowanceAdapterForTests(null);
});

test('Phase O6.3: Concurrent burst is serialized at 10-interaction cap and openCastoForumDirect forwards Idempotency-Key', async () => {
  const allowance = await import('../src/lib/community/community-allowance-service.ts');
  const permissions = await import('../src/lib/community/forum-permissions.ts');
  const client = await import('../src/lib/community/castoline-forum-client.ts');

  const memoryStore = new Map();
  allowance.setCommunityAllowanceAdapterForTests({
    kind: 'custom',
    multiInstanceSafe: false,
    loadAll: () => memoryStore,
    saveAll: () => {},
  });

  const burstUser = 'o6-3-burst-user';
  allowance.resetCommunityAllowanceForUser(burstUser);
  const perms = {
    authenticated: true,
    emailVerified: true,
    isSuperadmin: false,
    entitledPathways: [],
    canReadRN: true,
    canReadLPN: true,
    canParticipateRN: true,
    canParticipateLPN: true,
    activePathway: null,
    status: 'None',
    expiresAt: null,
    learner: { userId: burstUser, emailVerified: true },
  };

  const results = await Promise.all(
    Array.from({ length: 20 }, (_, i) =>
      permissions.executeCommunityMutationWithAllowance({
        perms,
        targetPathway: i % 2 === 0 ? 'RN' : 'PN_LPN',
        idempotencyKey: `o63-burst-${i}`,
        mutate: async () => ({ ok: true, status: 201, interactionKey: `casto_burst:${i}` }),
      })
    )
  );

  const successes = results.filter((r) => r.status === 201);
  const rejected = results.filter((r) => r.status === 403);
  assert.equal(successes.length, 10);
  assert.equal(rejected.length, 10);
  assert.equal(allowance.getCommunityAllowanceStatus(burstUser).used, 10);

  // Verify openCastoForumDirect forwards Idempotency-Key
  process.env.SKEW_LINE_ACTIVE_BACKEND = 'dotnet';
  process.env.SKEW_LINE_DOTNET_BASE_URL = 'https://casto.example.test';
  process.env.SKEW_LINE_APP_KEY = 'test-site-key';
  process.env.SKEW_LINE_APP_DOMAIN = 'https://quiznurse.com';
  const originalFetch = globalThis.fetch;
  let capturedHeaders = null;
  globalThis.fetch = async (_url, init) => {
    capturedHeaders = init?.headers;
    return new Response(
      JSON.stringify({ data: { guid: '11111111-1111-4111-8111-111111111111', name: 'Direct' } }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };
  try {
    await client.openCastoForumDirect(
      { targetUserGuid: '22222222-2222-4222-8222-222222222222' },
      { castoLine: 'line-secret', castoBadge: 'badge-secret' },
      undefined,
      'direct-idem-key-1'
    );
    const headerRecord = capturedHeaders instanceof Headers
      ? Object.fromEntries(capturedHeaders.entries())
      : capturedHeaders;
    assert.equal(headerRecord['Idempotency-Key'] || headerRecord['idempotency-key'], 'direct-idem-key-1');
  } finally {
    globalThis.fetch = originalFetch;
  }

  allowance.setCommunityAllowanceAdapterForTests(null);
});
