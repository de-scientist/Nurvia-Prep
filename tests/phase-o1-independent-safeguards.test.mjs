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

test('Phase O1 independent safeguards: moderation report permissions & CSRF', async (t) => {
  const { checkForumModerationPermission, checkForumParticipationPermission } = await import(
    '../src/lib/community/forum-permissions.ts'
  );
  const allowance = await import('../src/lib/community/community-allowance-service.ts');

  await t.test('moderation report rejects unauthenticated and unverified callers', () => {
    const unauth = checkForumModerationPermission(
      { authenticated: false, emailVerified: false, isSuperadmin: false, entitledPathways: [] },
      'RN'
    );
    assert.equal(unauth.allowed, false);
    assert.equal(unauth.status, 401);
    assert.equal(unauth.errorCode, 'UNAUTHORIZED');

    const unverified = checkForumModerationPermission(
      { authenticated: true, emailVerified: false, isSuperadmin: false, entitledPathways: [] },
      'RN'
    );
    assert.equal(unverified.allowed, false);
    assert.equal(unverified.status, 403);
    assert.equal(unverified.errorCode, 'UNVERIFIED_EMAIL');
  });

  await t.test('moderation report remains allowed when 10-interaction free allowance is exhausted', () => {
    const participationBlocked = checkForumParticipationPermission(
      {
        authenticated: true,
        emailVerified: true,
        isSuperadmin: false,
        entitledPathways: [],
        status: 'None',
        freeAllowanceRemaining: 0,
      },
      'RN'
    );
    assert.equal(participationBlocked.allowed, false);
    assert.equal(participationBlocked.errorCode, 'SUBSCRIPTION_REQUIRED');

    const moderationAllowed = checkForumModerationPermission(
      { authenticated: true, emailVerified: true, isSuperadmin: false, entitledPathways: [] },
      'RN'
    );
    assert.equal(moderationAllowed.allowed, true);
    assert.equal(moderationAllowed.status, 200);
  });

  await t.test('moderation report still enforces RN/LPN pathway isolation for subscribed learners', () => {
    const rnToLpn = checkForumModerationPermission(
      { authenticated: true, emailVerified: true, isSuperadmin: false, entitledPathways: ['RN'] },
      'PN_LPN'
    );
    assert.equal(rnToLpn.allowed, false);
    assert.equal(rnToLpn.status, 403);
    assert.equal(rnToLpn.errorCode, 'PATHWAY_ENTITLEMENT_REQUIRED');

    const lpnToLpn = checkForumModerationPermission(
      { authenticated: true, emailVerified: true, isSuperadmin: false, entitledPathways: ['PN_LPN'] },
      'PN_LPN'
    );
    assert.equal(lpnToLpn.allowed, true);
  });

  await t.test('community POST routes enforce validateSameOriginRequest and report route does not consume allowance', () => {
    const postRoutes = [
      'src/app/api/community/posts/route.ts',
      'src/app/api/community/posts/[id]/replies/route.ts',
      'src/app/api/community/posts/[id]/vote/route.ts',
      'src/app/api/community/posts/[id]/report/route.ts',
    ];
    for (const relPath of postRoutes) {
      const content = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
      assert.match(content, /validateSameOriginRequest\(request\)/, `${relPath} must enforce same-origin CSRF guard`);
    }

    const reportSource = fs.readFileSync(
      path.join(ROOT, 'src/app/api/community/posts/[id]/report/route.ts'),
      'utf8'
    );
    assert.equal(
      reportSource.includes('executeCommunityMutationWithAllowance'),
      false,
      'report route must not consume participation allowance'
    );
    assert.match(reportSource, /checkForumModerationPermission/);
  });

  await t.test('local JSON allowance adapter honestly reports multiInstanceSafe: false', () => {
    allowance.setCommunityAllowanceAdapterForTests(null);
    const status = allowance.getCommunityAllowanceStatus('phase-o1-check-user');
    assert.equal(status.limit, 10);
    const allowanceSource = fs.readFileSync(
      path.join(ROOT, 'src/lib/community/community-allowance-service.ts'),
      'utf8'
    );
    assert.match(allowanceSource, /multiInstanceSafe:\s*false/);
  });
});
