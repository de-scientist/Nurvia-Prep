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

test('Phase O6.4: Community allowance preserves single-instance honesty, atomic UUID temp writes, and 10-interaction shared cap', async () => {
  const allowanceSrc = fs.readFileSync(
    path.join(ROOT, 'src/lib/community/community-allowance-service.ts'),
    'utf8'
  );
  assert.ok(allowanceSrc.includes('multiInstanceSafe: false'), 'local-json adapter must declare multiInstanceSafe: false');
  assert.ok(allowanceSrc.includes('crypto.randomUUID()'), 'temp file writes must use crypto.randomUUID()');
  assert.ok(allowanceSrc.includes('fs.renameSync(tmpPath, filePath)'), 'temp file writes must atomically rename');

  const allowance = await import('../src/lib/community/community-allowance-service.ts');
  assert.equal(allowance.COMMUNITY_FREE_INTERACTION_LIMIT, 10);

  const mem = new Map();
  allowance.setCommunityAllowanceAdapterForTests({
    kind: 'custom',
    multiInstanceSafe: false,
    loadAll: () => mem,
    saveAll: () => {},
  });

  const userId = 'o6-4-user-1';
  for (let i = 1; i <= 10; i++) {
    const res = allowance.recordCommunityInteraction({
      userId,
      interactionKey: `rn_or_lpn_msg:${i}`,
      idempotencyKey: `idem-${i}`,
    });
    assert.equal(res.recorded, true);
    assert.equal(res.status.remaining, 10 - i);
    assert.equal(res.status.sharedAcrossPathways, true);
  }

  const eleventh = allowance.recordCommunityInteraction({
    userId,
    interactionKey: 'rn_or_lpn_msg:11',
    idempotencyKey: 'idem-11',
  });
  assert.equal(eleventh.recorded, false);
  assert.equal(eleventh.deduplicated, false);
  assert.equal(eleventh.status.exhausted, true);
  assert.equal(allowance.hasProcessedCommunityIdempotencyKey(userId, 'idem-5'), true);
});

test('Phase O6.4: Forum permissions preserve RN/LPN isolation, moderation exemption, and exhausted-allowance blocking', async () => {
  const perms = await import('../src/lib/community/forum-permissions.ts');

  const unsubscribedExhausted = {
    authenticated: true,
    emailVerified: true,
    isSuperadmin: false,
    entitledPathways: [],
    status: 'None',
    freeAllowanceRemaining: 0,
  };

  const partDecision = perms.checkForumParticipationPermission(unsubscribedExhausted, 'RN');
  assert.equal(partDecision.allowed, false);
  assert.equal(partDecision.status, 403);
  assert.equal(partDecision.errorCode, 'SUBSCRIPTION_REQUIRED');

  const modDecision = perms.checkForumModerationPermission(unsubscribedExhausted, 'RN');
  assert.equal(modDecision.allowed, true);
  assert.equal(modDecision.status, 200);

  const rnSubscriber = {
    authenticated: true,
    emailVerified: true,
    isSuperadmin: false,
    entitledPathways: ['RN'],
    status: 'Active',
  };
  const crossPathway = perms.checkForumParticipationPermission(rnSubscriber, 'PN_LPN');
  assert.equal(crossPathway.allowed, false);
  assert.equal(crossPathway.status, 403);
  assert.equal(crossPathway.errorCode, 'PATHWAY_ENTITLEMENT_REQUIRED');
});

test('Phase O6.4: Preserves all 22 CastoLine forum routes, O6.3 reports, and Phase 05 audit file', async () => {
  const { CASTOLINE_FORUM_ROUTES } = await import('../src/lib/community/castoline-forum-contracts.ts');
  assert.equal(CASTOLINE_FORUM_ROUTES.length, 22);

  for (const report of [
    'QUIZNURSE_PHASE_O6_3_LIVE_INTEGRATION_VERIFICATION_REPORT.md',
    'QUIZNURSE_PHASE_O6_3_ALLOWANCE_RELIABILITY_REPORT.md',
    'QUIZNURSE_PHASE_O6_3_COMMUNITY_PRODUCTION_READINESS_REPORT.md',
    'docs/audits/QuizNurse_Phase_05.md',
  ]) {
    assert.ok(fs.existsSync(path.join(ROOT, report)), `Required file missing: ${report}`);
  }
});
