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

test('Phase O CastoLine forum contract inventory & path validation', async (t) => {
  const contracts = await import('../src/lib/community/castoline-forum-contracts.ts');

  await t.test('records all 22 documented CastoLineSystemForum routes with exact RouteKeys', () => {
    const summary = contracts.getCastoForumContractInventorySummary();
    assert.equal(summary.totalRoutes, 22);
    assert.equal(summary.readRouteCount, 6);
    assert.equal(summary.writeRouteCount, 16);
    assert.equal(summary.readIntegratedCount, 6);
    assert.equal(summary.writeIntegratedCount, 16);
    assert.equal(summary.unsupportedWriteCount, 0);

    const routeKeys = new Set(summary.routes.map((r) => r.routeKey));
    assert.equal(routeKeys.size, 22);
    assert.ok(routeKeys.has('CASTO_BLANC_DASHBOARDS_AUTH_USERS_FORUM_FORUM_SPACES_ME_READ'));
    assert.ok(routeKeys.has('CASTO_BLANC_DASHBOARDS_AUTH_USERS_FORUM_FORUM_SPACES_LIST'));
    assert.ok(routeKeys.has('CASTO_BLANC_DASHBOARDS_AUTH_USERS_FORUM_FORUM_SPACES_MESSAGES_LIST'));
    assert.ok(routeKeys.has('CASTO_BLANC_DASHBOARDS_AUTH_USERS_FORUM_FORUM_SPACES_USERS_LIST'));
  });

  await t.test('validates GUIDs and blocks traversal/non-GUID path parameters', () => {
    const validGuid = '123e4567-e89b-12d3-a456-426614174000';
    assert.equal(
      contracts.buildCastoForumPath('readForumMessages', { guid: validGuid }),
      `/api/castoline/users/forum/spaces/${validGuid}/messages`
    );

    assert.throws(() => contracts.buildCastoForumPath('readForumMessages', { guid: '../admin' }));
    assert.throws(() => contracts.buildCastoForumPath('readForumMessages', { guid: 'not-a-guid' }));
    assert.throws(() =>
      contracts.buildCastoForumPath('updateForumMember', { guid: validGuid, memberGuid: 'bad' })
    );
  });
});

test('Phase O CastoLine forum adapters preserve non-fabrication rules', async (t) => {
  const adapter = await import('../src/lib/community/castoline-forum-adapter.ts');

  await t.test('adaptCastoForumMe extracts castoUserGuid and rejects missing GUID', () => {
    const ok = adapter.adaptCastoForumMe({
      data: { guidId: '123e4567-e89b-12d3-a456-426614174000', displayName: 'Nurse Ada' },
    });
    assert.equal(ok.ok, true);
    if (ok.ok) {
      assert.equal(ok.data.castoUserGuid, '123e4567-e89b-12d3-a456-426614174000');
      assert.equal(ok.data.displayName, 'Nurse Ada');
    }

    const bad = adapter.adaptCastoForumMe({ data: { displayName: 'No Guid' } });
    assert.equal(bad.ok, false);
    if (!bad.ok) {
      assert.equal(bad.errorCode, 'CONTRACT_INCOMPLETE');
    }
  });

  await t.test('adaptCastoForumSpaces handles empty arrays and rejects malformed payloads', () => {
    const empty = adapter.adaptCastoForumSpaces({ data: { items: [] } });
    assert.equal(empty.ok, true);
    if (empty.ok) {
      assert.deepEqual(empty.data, []);
    }

    const malformed = adapter.adaptCastoForumSpaces({ data: { unexpected: true } });
    assert.equal(malformed.ok, false);
    if (!malformed.ok) {
      assert.equal(malformed.errorCode, 'UNEXPECTED_RESPONSE');
    }
  });

  await t.test('adaptCastoForumMessages does not fabricate polls, solved status, tags, or examResultMeta', () => {
    const spaceGuid = '123e4567-e89b-12d3-a456-426614174000';
    const adapted = adapter.adaptCastoForumMessages(
      {
        data: {
          items: [
            {
              guid: '223e4567-e89b-12d3-a456-426614174000',
              title: 'Med-Surg Fluid Balance Question',
              content: 'How do you prioritize SIADH vs DI interventions?',
              authorName: 'RN Candidate',
              createdAtUtc: '2026-12-16T08:00:00Z',
            },
          ],
        },
      },
      { spaceGuid, spaceName: 'NCLEX-RN Space' }
    );

    assert.equal(adapted.ok, true);
    if (adapted.ok) {
      assert.equal(adapted.data.length, 1);
      const post = adapted.data[0];
      assert.equal(post.pollMeta, undefined);
      assert.equal(post.examResultMeta, undefined);
      assert.equal(post.region, undefined);
      assert.deepEqual(post.tags, []);
      assert.equal(post.status, 'Open');
    }
  });
});

test('Phase O CastoLine forum client error normalization & security boundaries', async (t) => {
  const client = await import('../src/lib/community/castoline-forum-client.ts');

  await t.test('normalizes distinct backend failure statuses without collapsing to empty feed', () => {
    assert.equal(
      client.normalizeCastoForumBackendFailure({ ok: false, status: 401, message: 'Unauthorized', errorCode: 'UNAUTHORIZED' }).statusCategory,
      'AUTHENTICATION_REQUIRED'
    );
    assert.equal(
      client.normalizeCastoForumBackendFailure({ ok: false, status: 403, message: 'Forbidden', errorCode: 'FORBIDDEN' }).statusCategory,
      'AUTHORIZATION_REQUIRED'
    );
    assert.equal(
      client.normalizeCastoForumBackendFailure({ ok: false, status: 404, message: 'Not found', errorCode: 'NOT_FOUND' }).statusCategory,
      'NOT_FOUND'
    );
    assert.equal(
      client.normalizeCastoForumBackendFailure({ ok: false, status: 429, message: 'Rate limited', errorCode: 'RATE_LIMITED' }).statusCategory,
      'RATE_LIMITED'
    );
    assert.equal(
      client.normalizeCastoForumBackendFailure({ ok: false, status: 503, message: 'Down', errorCode: 'NETWORK_ERROR' }).statusCategory,
      'BACKEND_UNAVAILABLE'
    );
  });

  await t.test('unverified write operations fail closed with 501 UNSUPPORTED', () => {
    const res = client.rejectUnsupportedCastoForumWrite('createForumMessage');
    assert.equal(res.ok, false);
    assert.equal(res.httpStatus, 501);
    assert.equal(res.statusCategory, 'UNSUPPORTED');
    assert.equal(res.errorCode, 'CONTRACT_INCOMPLETE');
  });

  await t.test('browser community code never calls /api/castoline directly or references Casto credentials', () => {
    const browserFiles = [
      'src/app/forum/page.tsx',
      'src/app/community/page.tsx',
      'src/app/community/categories/page.tsx',
      'src/app/new/page.tsx',
      'src/lib/api-client.ts',
    ];
    for (const rel of browserFiles) {
      const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert.equal(src.includes('/api/castoline'), false, `${rel} must not call /api/castoline directly`);
      assert.equal(src.includes('x-casto-line'), false, `${rel} must not reference x-casto-line`);
      assert.equal(src.includes('x-casto-badge'), false, `${rel} must not reference x-casto-badge`);
      assert.equal(src.includes('x-site-key'), false, `${rel} must not reference x-site-key`);
    }
  });
});
