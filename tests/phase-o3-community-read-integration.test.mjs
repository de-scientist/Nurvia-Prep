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

test('Phase O3 BFF routes enforce auth, GUID validation, and read-only CastoLine transport', async (t) => {
  await t.test('spaces/[guid] and spaces/[guid]/members routes exist and enforce session + GUID checks', () => {
    const spaceDetailRoute = fs.readFileSync(
      path.join(ROOT, 'src/app/api/community/spaces/[guid]/route.ts'),
      'utf8'
    );
    const spaceMembersRoute = fs.readFileSync(
      path.join(ROOT, 'src/app/api/community/spaces/[guid]/members/route.ts'),
      'utf8'
    );
    const spaceMessagesRoute = fs.readFileSync(
      path.join(ROOT, 'src/app/api/community/spaces/[guid]/messages/route.ts'),
      'utf8'
    );

    for (const src of [spaceDetailRoute, spaceMembersRoute, spaceMessagesRoute]) {
      assert.ok(src.includes('resolveServerForumPermissions'), 'must resolve server permissions');
      assert.ok(
        src.includes('isValidCastoGuid') || src.includes('validateForumGuidOrResponse'),
        'must validate CastoLine GUID'
      );
      assert.ok(src.includes('AUTHENTICATION_REQUIRED'), 'must return AUTHENTICATION_REQUIRED when unauthenticated');
      assert.ok(src.includes('VALIDATION_ERROR'), 'must return VALIDATION_ERROR for invalid GUID');
      assert.ok(src.includes('requireSameOrigin: true'), 'writes must enforce same-origin CSRF protection');
    }
    assert.ok(spaceDetailRoute.includes('requireForumModerator'), 'space PUT/DELETE must be moderator-gated');
    assert.ok(spaceMembersRoute.includes('requireForumModerator'), 'member POST must be moderator-gated');
    assert.ok(spaceMessagesRoute.includes('executeCommunityMutationWithAllowance'), 'message POST must enforce allowance & pathway isolation');

    assert.ok(spaceDetailRoute.includes('fetchCastoForumSpace('));
    assert.ok(spaceMembersRoute.includes('fetchCastoForumSpaceMembers('));
    assert.ok(spaceMessagesRoute.includes('fetchCastoForumSpaceMessages('));
  });
});

test('Phase O3 frontend connection preserves security boundaries and data-source separation', async (t) => {
  await t.test('hook and panel only call QuizNurse BFF routes and never expose Casto credentials', () => {
    const files = [
      'src/lib/community/use-castoline-forum.ts',
      'src/components/community/CastolineSpacesPanel.tsx',
      'src/app/forum/page.tsx',
      'src/app/learner/community/page.tsx',
      'src/app/community/page.tsx',
    ];

    for (const rel of files) {
      const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert.ok(!content.includes('/api/castoline'), `${rel} must never call /api/castoline directly`);
      assert.ok(!content.includes('X-Casto-Token'), `${rel} must never reference Casto credentials`);
      assert.ok(!content.includes('X-Casto-User'), `${rel} must never reference Casto credentials`);
      assert.ok(!content.includes('communityStore'), `${rel} must not import server communityStore`);
    }
  });

  await t.test('connected screens consume CastoLine BFF endpoints and separate Local Store', () => {
    const hookSrc = fs.readFileSync(
      path.join(ROOT, 'src/lib/community/use-castoline-forum.ts'),
      'utf8'
    );
    assert.ok(hookSrc.includes('/api/community/forum-context'));
    assert.ok(hookSrc.includes('/api/community/spaces/${encoded}'));
    assert.ok(hookSrc.includes('/api/community/spaces/${encoded}/messages'));
    assert.ok(hookSrc.includes('/api/community/spaces/${encoded}/members'));

    const forumSrc = fs.readFileSync(path.join(ROOT, 'src/app/forum/page.tsx'), 'utf8');
    const learnerSrc = fs.readFileSync(
      path.join(ROOT, 'src/app/learner/community/page.tsx'),
      'utf8'
    );
    const communitySrc = fs.readFileSync(path.join(ROOT, 'src/app/community/page.tsx'), 'utf8');

    assert.ok(forumSrc.includes('CastolineSpacesPanel'));
    assert.ok(forumSrc.includes('Local Store'));
    assert.ok(learnerSrc.includes('CastolineSpacesPanel'));
    assert.ok(learnerSrc.includes('Local Store'));
    assert.ok(communitySrc.includes('/api/community/forum-context'));
  });

  await t.test('describeForumStatusCategory distinguishes all required failure and auth states', async () => {
    const mod = await import('../src/lib/community/use-castoline-forum.ts');
    const categories = [
      'AUTHENTICATION_REQUIRED',
      'AUTHORIZATION_REQUIRED',
      'NOT_FOUND',
      'VALIDATION_ERROR',
      'RATE_LIMITED',
      'UNSUPPORTED',
      'UNEXPECTED_RESPONSE',
      'BACKEND_UNAVAILABLE',
    ];
    const titles = new Set();
    for (const cat of categories) {
      const info = mod.describeForumStatusCategory(cat);
      assert.ok(info.title.length > 0);
      assert.ok(info.description.length > 0);
      titles.add(info.title);
    }
    assert.ok(titles.size >= 7, 'Distinct status categories should map to distinct user-facing titles');
  });
});
