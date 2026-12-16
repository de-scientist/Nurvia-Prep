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
      const parentDir = path.dirname(new URL(context.parentURL).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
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

test('Phase O4.3: CastoLine adapters preserve pagination metadata and reject malformed payloads', async () => {
  const adapter = await import('../src/lib/community/castoline-forum-adapter.ts');

  const spacesRes = adapter.adaptCastoForumSpaces({
    data: {
      items: [
        { guid: '123e4567-e89b-12d3-a456-426614174000', name: 'NCLEX-RN General' },
      ],
      page: 2,
      pageSize: 20,
      totalCount: 45,
      totalPages: 3,
      hasNextPage: true,
      hasPreviousPage: true,
      nextCursor: 'cursor-3',
    },
  });

  assert.equal(spacesRes.ok, true);
  if (spacesRes.ok) {
    assert.equal(spacesRes.data.length, 1);
    assert.deepEqual(spacesRes.pagination, {
      page: 2,
      pageSize: 20,
      totalCount: 45,
      totalPages: 3,
      hasNextPage: true,
      hasPreviousPage: true,
      nextCursor: 'cursor-3',
      previousCursor: undefined,
    });
  }

  const messagesRes = adapter.adaptCastoForumMessages(
    {
      data: {
        messages: [
          { guid: '223e4567-e89b-12d3-a456-426614174000', content: 'Study tip' },
        ],
        totalCount: 12,
        hasNextPage: false,
      },
    },
    { spaceGuid: '123e4567-e89b-12d3-a456-426614174000', spaceName: 'NCLEX-RN General' }
  );

  assert.equal(messagesRes.ok, true);
  if (messagesRes.ok) {
    assert.equal(messagesRes.data.length, 1);
    assert.equal(messagesRes.pagination?.totalCount, 12);
    assert.equal(messagesRes.pagination?.hasNextPage, false);
  }

  const malformed = adapter.adaptCastoForumMembers({ data: { unexpected: 'shape' } });
  assert.equal(malformed.ok, false);
  if (!malformed.ok) {
    assert.equal(malformed.errorCode, 'UNEXPECTED_RESPONSE');
  }
});

test('Phase O4.3: useCastolineForum & CastolineSpacesPanel enforce stale-response protection and safe dates', () => {
  const hookSrc = fs.readFileSync(
    path.join(ROOT, 'src/lib/community/use-castoline-forum.ts'),
    'utf8'
  );
  assert.ok(hookSrc.includes('spaceSeqRef'), 'must guard space fetches with sequence ref');
  assert.ok(hookSrc.includes('AbortController'), 'must abort superseded space fetches');
  assert.ok(hookSrc.includes('contextSeqRef'), 'must guard context fetches with sequence ref');

  const panelSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/community/CastolineSpacesPanel.tsx'),
    'utf8'
  );
  assert.ok(panelSrc.includes('formatDateSafe'), 'must safely format dates without Invalid Date');
  assert.ok(
    panelSrc.includes('spaceDetail.data.guid === selectedSpaceGuid'),
    'must match spaceDetail.data.guid to selectedSpaceGuid'
  );
});

test('Phase O4.4 / O6.2: All 16 documented CastoLine write routes are WRITE_INTEGRATED and fail-closed helper remains intact', async () => {
  const contracts = await import('../src/lib/community/castoline-forum-contracts.ts');
  const client = await import('../src/lib/community/castoline-forum-client.ts');

  const writeRoutes = contracts.CASTOLINE_FORUM_ROUTES.filter((r) => r.operationKind === 'write');
  assert.equal(writeRoutes.length, 16);

  for (const route of writeRoutes) {
    assert.equal(route.integrationStatus, 'WRITE_INTEGRATED', `${route.id} must be WRITE_INTEGRATED in Phase O6.2`);
    assert.equal(route.classification, 'WRITE_INTEGRATED', `${route.id} must be WRITE_INTEGRATED in Phase O6.2`);
    const rejection = client.rejectUnsupportedCastoForumWrite(route.id);
    assert.equal(rejection.ok, false);
    assert.equal(rejection.httpStatus, 501);
    assert.equal(rejection.statusCategory, 'UNSUPPORTED');
    assert.equal(rejection.errorCode, 'CONTRACT_INCOMPLETE');
  }
});

test('Phase O4.5: Shared community allowance enforces 10-unit limit, idempotency, and lock serialization', async () => {
  const allowance = await import('../src/lib/community/community-allowance-service.ts');
  const permissions = await import('../src/lib/community/forum-permissions.ts');

  const memoryStore = new Map();
  allowance.setCommunityAllowanceAdapterForTests({
    kind: 'custom',
    multiInstanceSafe: false,
    loadAll: () => memoryStore,
    saveAll: () => {},
  });

  const userId = 'phase-o4-test-user';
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

  // Failed mutation must NOT consume allowance
  const failed = await permissions.executeCommunityMutationWithAllowance({
    perms,
    targetPathway: 'RN',
    idempotencyKey: 'idem-fail-1',
    mutate: async () => ({ ok: false, status: 400, errorCode: 'VALIDATION_ERROR', message: 'Bad' }),
  });
  assert.equal(failed.status, 400);
  assert.equal(allowance.getCommunityAllowanceStatus(userId).used, 0);

  // Duplicate idempotencyKey must NOT consume twice
  const first = await permissions.executeCommunityMutationWithAllowance({
    perms,
    targetPathway: 'RN',
    idempotencyKey: 'idem-dup-1',
    mutate: async () => ({ ok: true, status: 201, interactionKey: 'post:1' }),
  });
  assert.equal(first.status, 201);
  assert.equal(allowance.getCommunityAllowanceStatus(userId).used, 1);

  const dup = await permissions.executeCommunityMutationWithAllowance({
    perms,
    targetPathway: 'PN_LPN',
    idempotencyKey: 'idem-dup-1',
    mutate: async () => ({ ok: true, status: 201, interactionKey: 'post:1-retry' }),
  });
  assert.equal(dup.status, 201);
  assert.equal(allowance.getCommunityAllowanceStatus(userId).used, 1);

  // Concurrent burst of 15 unique mutations across RN and LPN must cap at 10 total
  const burst = await Promise.all(
    Array.from({ length: 15 }, (_, idx) =>
      permissions.executeCommunityMutationWithAllowance({
        perms,
        targetPathway: idx % 2 === 0 ? 'RN' : 'PN_LPN',
        idempotencyKey: `idem-burst-${idx}`,
        mutate: async () => ({ ok: true, status: 201, interactionKey: `post:burst-${idx}` }),
      })
    )
  );

  const succeeded = burst.filter((r) => r.status === 201).length;
  const blocked = burst.filter((r) => r.status === 403).length;
  assert.equal(succeeded, 9);
  assert.equal(blocked, 6);
  assert.equal(allowance.getCommunityAllowanceStatus(userId).used, 10);
  assert.equal(allowance.getCommunityAllowanceStatus(userId).remaining, 0);
  assert.equal(allowance.getCommunityAllowanceStatus(userId).exhausted, true);

  allowance.setCommunityAllowanceAdapterForTests(null);
});
