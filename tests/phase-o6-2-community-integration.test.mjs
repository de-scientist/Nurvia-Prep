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
      const candidates = [
        target,
        `${target}.ts`,
        `${target}.tsx`,
        `${target}.mjs`,
        `${target}.js`,
        path.join(target, 'index.ts'),
        path.join(target, 'index.tsx'),
      ];
      const found = candidates.find((c) => fs.existsSync(c) && fs.statSync(c).isFile());
      if (found) {
        return { url: new URL(`file:///${found.replace(/\\/g, '/')}`).href, shortCircuit: true };
      }
    }
    if (specifier.startsWith('.') && context.parentURL) {
      const parentDir = path.dirname(
        new URL(context.parentURL).pathname.replace(/^\/([A-Za-z]:)/, '$1')
      );
      const target = path.resolve(parentDir, specifier);
      const candidates = [`${target}.ts`, `${target}.tsx`, target];
      const found = candidates.find((c) => fs.existsSync(c) && fs.statSync(c).isFile());
      if (found) {
        return { url: new URL(`file:///${found.replace(/\\/g, '/')}`).href, shortCircuit: true };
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

const VALID_SPACE_GUID = '123e4567-e89b-12d3-a456-426614174000';
const VALID_MSG_GUID = '223e4567-e89b-12d3-a456-426614174000';
const VALID_USER_GUID = '323e4567-e89b-12d3-a456-426614174000';
const VALID_MEMBER_GUID = '423e4567-e89b-12d3-a456-426614174000';

test('Phase O6.2: All 22 CastoLine forum routes have BFF route files and complete contract status', async () => {
  const contracts = await import('../src/lib/community/castoline-forum-contracts.ts');
  const summary = contracts.getCastoForumContractInventorySummary();

  assert.equal(summary.totalRoutes, 22);
  assert.equal(summary.readRouteCount, 6);
  assert.equal(summary.writeRouteCount, 16);
  assert.equal(summary.readIntegratedCount, 6);
  assert.equal(summary.writeIntegratedCount, 16);
  assert.equal(summary.unsupportedWriteCount, 0);

  const requiredBffFiles = [
    'src/app/api/community/forum-context/route.ts',
    'src/app/api/community/users/route.ts',
    'src/app/api/community/direct/route.ts',
    'src/app/api/community/spaces/route.ts',
    'src/app/api/community/spaces/[guid]/route.ts',
    'src/app/api/community/spaces/[guid]/join/route.ts',
    'src/app/api/community/spaces/[guid]/leave/route.ts',
    'src/app/api/community/spaces/[guid]/read/route.ts',
    'src/app/api/community/spaces/[guid]/members/route.ts',
    'src/app/api/community/spaces/[guid]/members/[memberGuid]/route.ts',
    'src/app/api/community/spaces/[guid]/messages/route.ts',
    'src/app/api/community/messages/[guid]/route.ts',
    'src/app/api/community/messages/[guid]/flag/route.ts',
    'src/app/api/community/messages/[guid]/pin/route.ts',
    'src/app/api/community/messages/[guid]/reactions/route.ts',
    'src/app/api/community/messages/[guid]/star/route.ts',
  ];

  for (const rel of requiredBffFiles) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing BFF route file: ${rel}`);
  }
});

test('Phase O6.2: CastoLine forum write client constructs exact paths, methods, and fails closed on missing session or bad GUID', async () => {
  const client = await import('../src/lib/community/castoline-forum-client.ts');
  const session = { castoLine: 'test-line-token', castoBadge: 'test-badge-token' };

  // Unauthenticated must fail closed with 401 before network
  const unauth = await client.createCastoForumMessage(
    VALID_SPACE_GUID,
    { content: 'Hello' },
    null
  );
  assert.equal(unauth.ok, false);
  assert.equal(unauth.httpStatus, 401);
  assert.equal(unauth.statusCategory, 'AUTHENTICATION_REQUIRED');

  // Invalid GUID must fail closed with 400 VALIDATION_ERROR before network
  const badGuid = await client.flagCastoForumMessage(
    '../etc/passwd',
    { reason: 'spam' },
    session
  );
  assert.equal(badGuid.ok, false);
  assert.equal(badGuid.httpStatus, 400);
  assert.equal(badGuid.statusCategory, 'VALIDATION_ERROR');

  const badMemberGuid = await client.updateCastoForumMember(
    VALID_SPACE_GUID,
    'not-a-guid',
    { role: 'moderator' },
    session
  );
  assert.equal(badMemberGuid.ok, false);
  assert.equal(badMemberGuid.httpStatus, 400);
  assert.equal(badMemberGuid.statusCategory, 'VALIDATION_ERROR');
});

test('Phase O6.2: CastoLine forum write client forwards to exact CastoLine routes when configured (mocked fetch)', async () => {
  process.env.SKEW_LINE_ACTIVE_BACKEND = 'dotnet';
  process.env.SKEW_LINE_DOTNET_BASE_URL = 'https://casto.example.test';
  process.env.SKEW_LINE_APP_KEY = 'test-site-key';
  process.env.SKEW_LINE_APP_DOMAIN = 'https://quiznurse.com';

  const client = await import('../src/lib/community/castoline-forum-client.ts');
  const session = { castoLine: 'line-secret', castoBadge: 'badge-secret' };

  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), method: init?.method, headers: init?.headers, body: init?.body });
    return new Response(
      JSON.stringify({
        data: {
          guid: VALID_MSG_GUID,
          message: 'OK',
          isJoined: true,
          isPinned: true,
          isStarred: true,
          likedByCaller: true,
          reactionCount: 4,
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  try {
    const postRes = await client.createCastoForumMessage(
      VALID_SPACE_GUID,
      { title: 'NCLEX Tip', content: 'Review prioritization' },
      session,
      undefined,
      'idem-msg-1'
    );
    assert.equal(postRes.ok, true);
    assert.equal(postRes.data?.guid, VALID_MSG_GUID);

    await client.updateCastoForumMessage(VALID_MSG_GUID, { content: 'Updated tip' }, session);
    await client.deleteCastoForumMessage(VALID_MSG_GUID, session);
    await client.flagCastoForumMessage(VALID_MSG_GUID, { reason: 'PHI' }, session);
    await client.pinCastoForumMessage(VALID_MSG_GUID, session, undefined, { pinned: true });
    await client.reactCastoForumMessage(VALID_MSG_GUID, { reaction: 'like' }, session);
    await client.starCastoForumMessage(VALID_MSG_GUID, session, undefined, { starred: true });
    await client.joinCastoForumSpace(VALID_SPACE_GUID, session);
    await client.leaveCastoForumSpace(VALID_SPACE_GUID, session);
    await client.markCastoForumSpaceRead(VALID_SPACE_GUID, session, undefined, {
      lastReadMessageGuid: VALID_MSG_GUID,
    });
    await client.openCastoForumDirect({ targetUserGuid: VALID_USER_GUID }, session);
    await client.createCastoForumSpace({ name: 'RN Study Hub' }, session);
    await client.updateCastoForumSpace(VALID_SPACE_GUID, { name: 'RN Study Hub v2' }, session);
    await client.deleteCastoForumSpace(VALID_SPACE_GUID, session);
    await client.createCastoForumMember(VALID_SPACE_GUID, { userGuid: VALID_USER_GUID }, session);
    await client.updateCastoForumMember(
      VALID_SPACE_GUID,
      VALID_MEMBER_GUID,
      { role: 'moderator' },
      session
    );

    assert.equal(calls.length, 16);
    assert.deepEqual(
      calls.map((c) => `${c.method} ${new URL(c.url).pathname}`),
      [
        `POST /api/castoline/users/forum/spaces/${VALID_SPACE_GUID}/messages`,
        `PUT /api/castoline/users/forum/messages/${VALID_MSG_GUID}`,
        `DELETE /api/castoline/users/forum/messages/${VALID_MSG_GUID}`,
        `POST /api/castoline/users/forum/messages/${VALID_MSG_GUID}/flag`,
        `POST /api/castoline/users/forum/messages/${VALID_MSG_GUID}/pin`,
        `POST /api/castoline/users/forum/messages/${VALID_MSG_GUID}/reactions`,
        `POST /api/castoline/users/forum/messages/${VALID_MSG_GUID}/star`,
        `POST /api/castoline/users/forum/spaces/${VALID_SPACE_GUID}/join`,
        `POST /api/castoline/users/forum/spaces/${VALID_SPACE_GUID}/leave`,
        `POST /api/castoline/users/forum/spaces/${VALID_SPACE_GUID}/read`,
        `POST /api/castoline/users/forum/direct`,
        `POST /api/castoline/users/forum/spaces`,
        `PUT /api/castoline/users/forum/spaces/${VALID_SPACE_GUID}`,
        `DELETE /api/castoline/users/forum/spaces/${VALID_SPACE_GUID}`,
        `POST /api/castoline/users/forum/spaces/${VALID_SPACE_GUID}/members`,
        `PUT /api/castoline/users/forum/spaces/${VALID_SPACE_GUID}/members/${VALID_MEMBER_GUID}`,
      ]
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Phase O6.2: Allowance, RN/LPN isolation, and moderation exemption rules hold for CastoLine writes', async () => {
  const allowance = await import('../src/lib/community/community-allowance-service.ts');
  const permissions = await import('../src/lib/community/forum-permissions.ts');

  const memoryStore = new Map();
  allowance.setCommunityAllowanceAdapterForTests({
    kind: 'custom',
    multiInstanceSafe: false,
    loadAll: () => memoryStore,
    saveAll: () => {},
  });

  const freeUserId = 'o6-2-free-learner';
  allowance.resetCommunityAllowanceForUser(freeUserId);

  const freePerms = {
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
    learner: { userId: freeUserId, emailVerified: true },
  };

  // Use 5 in RN + 5 in LPN = 10 total
  for (let i = 0; i < 10; i++) {
    const res = await permissions.executeCommunityMutationWithAllowance({
      perms: freePerms,
      targetPathway: i < 5 ? 'RN' : 'PN_LPN',
      idempotencyKey: `o62-k-${i}`,
      mutate: async () => ({ ok: true, status: 201, interactionKey: `casto_msg:${i}` }),
    });
    assert.equal(res.status, 201);
  }

  assert.equal(allowance.getCommunityAllowanceStatus(freeUserId).remaining, 0);
  assert.equal(allowance.getCommunityAllowanceStatus(freeUserId).exhausted, true);

  // 11th participation write must be rejected
  const blocked = await permissions.executeCommunityMutationWithAllowance({
    perms: freePerms,
    targetPathway: 'RN',
    idempotencyKey: 'o62-k-11',
    mutate: async () => ({ ok: true, status: 201, interactionKey: 'casto_msg:11' }),
  });
  assert.equal(blocked.status, 403);
  assert.equal(blocked.body.errorCode, 'SUBSCRIPTION_REQUIRED');

  // Moderation report remains permitted even when allowance is exhausted
  const modDecision = permissions.checkForumModerationPermission(freePerms, 'RN');
  assert.equal(modDecision.allowed, true);
  assert.equal(allowance.getCommunityAllowanceStatus(freeUserId).used, 10);

  // RN subscriber cannot participate in LPN pathway
  const rnSubPerms = {
    ...freePerms,
    entitledPathways: ['RN'],
    status: 'Active',
    canParticipateLPN: false,
    learner: { userId: 'o6-2-rn-sub', emailVerified: true },
  };
  const crossPathway = await permissions.executeCommunityMutationWithAllowance({
    perms: rnSubPerms,
    targetPathway: 'PN_LPN',
    mutate: async () => ({ ok: true, status: 201, interactionKey: 'casto_msg:cross' }),
  });
  assert.equal(crossPathway.status, 403);
  assert.equal(crossPathway.body.errorCode, 'PATHWAY_ENTITLEMENT_REQUIRED');

  allowance.setCommunityAllowanceAdapterForTests(null);
});

test('Phase O6.2: Frontend security, moderator gating, and public navigation checks', () => {
  const hookSrc = fs.readFileSync(path.join(ROOT, 'src/lib/community/use-castoline-forum.ts'), 'utf8');
  const panelSrc = fs.readFileSync(path.join(ROOT, 'src/components/community/CastolineSpacesPanel.tsx'), 'utf8');
  const learnerCommSrc = fs.readFileSync(path.join(ROOT, 'src/app/learner/community/page.tsx'), 'utf8');
  const publicNavSrc = fs.readFileSync(path.join(ROOT, 'src/lib/config/public-navigation.ts'), 'utf8');

  for (const [name, src] of [
    ['use-castoline-forum.ts', hookSrc],
    ['CastolineSpacesPanel.tsx', panelSrc],
  ]) {
    assert.equal(src.includes('/api/castoline'), false, `${name} must not call /api/castoline directly`);
    assert.equal(src.includes('x-casto-line'), false, `${name} must not reference x-casto-line`);
    assert.equal(src.includes('x-casto-badge'), false, `${name} must not reference x-casto-badge`);
    assert.equal(src.includes('x-site-key'), false, `${name} must not reference x-site-key`);
  }

  assert.ok(panelSrc.includes('isModerator && showCreateSpace'), 'Space creation must be moderator-gated');
  assert.ok(panelSrc.includes('isModerator && ('), 'Pin button must be moderator-gated');
  assert.ok(learnerCommSrc.includes('canParticipateRN || json.data.canParticipateLPN'), 'Learner community page must respect free allowance');
  assert.ok(publicNavSrc.includes('href: "/forum"'), 'Public More navigation must include /forum');
});
