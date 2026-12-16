import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Module from 'node:module';
import ts from 'typescript';

const ROOT = process.cwd();

/**
 * Minimal React hook test harness that executes real hook implementations,
 * tracks dependency-array changes across renders, runs effects after commit,
 * and throws if a component enters an infinite re-render loop.
 */
function createHookHarness() {
  const states = [];
  const refs = [];
  const memos = [];
  const effects = [];
  let stateIdx = 0;
  let refIdx = 0;
  let memoIdx = 0;
  let effectIdx = 0;
  let scheduledRender = false;
  let renderCount = 0;

  function depsChanged(prev, next) {
    if (!prev || !next) return true;
    if (prev.length !== next.length) return true;
    for (let i = 0; i < prev.length; i += 1) {
      if (!Object.is(prev[i], next[i])) return true;
    }
    return false;
  }

  const reactMock = {
    useState(initial) {
      const idx = stateIdx++;
      if (!(idx in states)) {
        states[idx] = typeof initial === 'function' ? initial() : initial;
      }
      const setState = (updater) => {
        const prev = states[idx];
        const next = typeof updater === 'function' ? updater(prev) : updater;
        if (!Object.is(prev, next)) {
          states[idx] = next;
          scheduledRender = true;
        }
      };
      return [states[idx], setState];
    },
    useRef(initial) {
      const idx = refIdx++;
      if (!(idx in refs)) {
        refs[idx] = { current: initial };
      }
      return refs[idx];
    },
    useMemo(factory, deps) {
      const idx = memoIdx++;
      const prev = memos[idx];
      if (!prev || depsChanged(prev.deps, deps)) {
        memos[idx] = { value: factory(), deps };
      }
      return memos[idx].value;
    },
    useCallback(fn, deps) {
      return reactMock.useMemo(() => fn, deps);
    },
    useEffect(fn, deps) {
      const idx = effectIdx++;
      const prev = effects[idx];
      if (!prev || depsChanged(prev.deps, deps)) {
        effects[idx] = { fn, deps, cleanup: prev?.cleanup, pending: true };
      }
    },
  };

  async function render(hookFn, maxLoops = 20) {
    let result;
    let loop = 0;
    do {
      if (loop >= maxLoops) {
        throw new Error(`Maximum update depth exceeded in test harness (${loop} renders)`);
      }
      loop += 1;
      renderCount += 1;
      scheduledRender = false;
      stateIdx = 0;
      refIdx = 0;
      memoIdx = 0;
      effectIdx = 0;

      result = hookFn();

      for (let i = 0; i < effects.length; i += 1) {
        const eff = effects[i];
        if (eff?.pending) {
          eff.pending = false;
          if (typeof eff.cleanup === 'function') eff.cleanup();
          eff.cleanup = eff.fn();
        }
      }
      // Allow microtasks from async effects to settle if needed
      await Promise.resolve();
    } while (scheduledRender);

    return result;
  }

  function unmount() {
    for (let i = 0; i < effects.length; i += 1) {
      if (typeof effects[i]?.cleanup === 'function') {
        effects[i].cleanup();
      }
    }
  }

  return {
    reactMock,
    render,
    unmount,
    getRenderCount: () => renderCount,
  };
}

let activeReactMock = null;
let activeAuthUser = null;

Module.registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      specifier === 'react' ||
      specifier === '@/components/auth/auth-provider' ||
      specifier === '@/lib/api-client'
    ) {
      return { url: `mock://${specifier}`, shortCircuit: true };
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
    if (specifier.startsWith('.') && context.parentURL?.startsWith('file://')) {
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
    if (url === 'mock://react') {
      return {
        format: 'module',
        source: `
          export const useState = (...a) => globalThis.__TEST_REACT__.useState(...a);
          export const useRef = (...a) => globalThis.__TEST_REACT__.useRef(...a);
          export const useMemo = (...a) => globalThis.__TEST_REACT__.useMemo(...a);
          export const useCallback = (...a) => globalThis.__TEST_REACT__.useCallback(...a);
          export const useEffect = (...a) => globalThis.__TEST_REACT__.useEffect(...a);
          export default { useState, useRef, useMemo, useCallback, useEffect };
        `,
        shortCircuit: true,
      };
    }
    if (url === 'mock://@/components/auth/auth-provider') {
      return {
        format: 'module',
        source: `export function useAuth() { return { user: globalThis.__TEST_AUTH_USER__ ?? null }; }`,
        shortCircuit: true,
      };
    }
    if (url === 'mock://@/lib/api-client') {
      return {
        format: 'module',
        source: `export const nurviaApi = {};`,
        shortCircuit: true,
      };
    }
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

const { useOfflineSyncQueue } = await import('../src/lib/sync/use-offline-sync.ts');
const { useCastolineForum } = await import('../src/lib/community/use-castoline-forum.ts');

test('useOfflineSyncQueue: inline onSynced callback does not trigger Maximum update depth exceeded', async () => {
  const harness = createHookHarness();
  globalThis.__TEST_REACT__ = harness.reactMock;
  globalThis.__TEST_AUTH_USER__ = null;

  let callbackInvocations = 0;
  const firstResult = await harness.render(() =>
    useOfflineSyncQueue(() => {
      callbackInvocations += 1;
    })
  );

  // Should settle immediately without looping
  assert.ok(harness.getRenderCount() <= 3, `Expected <= 3 renders, got ${harness.getRenderCount()}`);
  assert.equal(firstResult.isOnline, true);
  assert.deepEqual(firstResult.activeOperations, []);

  // Re-render with another fresh inline callback; syncNow identity must remain stable
  const secondResult = await harness.render(() =>
    useOfflineSyncQueue(() => {
      callbackInvocations += 10;
    })
  );

  assert.equal(firstResult.syncNow, secondResult.syncNow);
  assert.equal(callbackInvocations, 0);
  harness.unmount();
});

test('useOfflineSyncQueue: initial isOnline is SSR-safe true even when navigator.onLine is false, then syncs in effect', async () => {
  const harness = createHookHarness();
  globalThis.__TEST_REACT__ = harness.reactMock;
  globalThis.__TEST_AUTH_USER__ = null;

  const originalNavigator = globalThis.navigator;
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { onLine: false },
  });

  try {
    let firstRenderIsOnline = null;
    const settled = await harness.render(() => {
      const state = useOfflineSyncQueue();
      if (firstRenderIsOnline === null) {
        firstRenderIsOnline = state.isOnline;
      }
      return state;
    });

    assert.equal(firstRenderIsOnline, true, 'Initial render must match SSR default (true)');
    assert.equal(settled.isOnline, false, 'Effect must sync navigator.onLine after mount');
  } finally {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: originalNavigator,
    });
    harness.unmount();
  }
});

test('useCastolineForum: unauthenticated context loads once without retry loops or repeated requests', async () => {
  const harness = createHookHarness();
  globalThis.__TEST_REACT__ = harness.reactMock;

  const originalFetch = globalThis.fetch;
  const requestedUrls = [];
  globalThis.fetch = async (url) => {
    requestedUrls.push(String(url));
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          success: true,
          data: {
            authenticated: false,
            castoForumMe: { ok: false, statusCategory: 'AUTHENTICATION_REQUIRED' },
            castoForumSpaces: { ok: false, statusCategory: 'AUTHENTICATION_REQUIRED' },
          },
        };
      },
    };
  };

  try {
    let state = await harness.render(() => useCastolineForum());
    await new Promise((r) => setTimeout(r, 10));
    state = await harness.render(() => useCastolineForum());

    assert.deepEqual(requestedUrls, ['/api/community/forum-context']);
    assert.equal(state.contextLoading, false);
    assert.equal(state.contextData?.authenticated, false);
    assert.equal(state.selectedSpaceGuid, null);
    assert.equal(state.spaceDetail.statusCategory, 'IDLE');
    assert.ok(harness.getRenderCount() <= 5);
  } finally {
    globalThis.fetch = originalFetch;
    harness.unmount();
  }
});

test('useCastolineForum: backend error state does not trigger unbounded retry loops', async () => {
  const harness = createHookHarness();
  globalThis.__TEST_REACT__ = harness.reactMock;

  const originalFetch = globalThis.fetch;
  let fetchCount = 0;
  globalThis.fetch = async () => {
    fetchCount += 1;
    return {
      ok: false,
      status: 503,
      async json() {
        return {
          success: false,
          statusCategory: 'BACKEND_UNAVAILABLE',
          message: 'Service temporarily unavailable',
        };
      },
    };
  };

  try {
    await harness.render(() => useCastolineForum());
    await new Promise((r) => setTimeout(r, 10));
    const state = await harness.render(() => useCastolineForum());

    assert.equal(fetchCount, 1);
    assert.equal(state.contextLoading, false);
    assert.equal(state.contextError, 'Service temporarily unavailable');
  } finally {
    globalThis.fetch = originalFetch;
    harness.unmount();
  }
});

test('useCastolineForum: switching spaces aborts superseded requests and ignores stale responses', async () => {
  const harness = createHookHarness();
  globalThis.__TEST_REACT__ = harness.reactMock;

  const SPACE_A = '11111111-1111-4111-8111-111111111111';
  const SPACE_B = '22222222-2222-4222-8222-222222222222';
  const originalFetch = globalThis.fetch;

  const abortedUrls = [];
  let resolveSpaceADetail;

  globalThis.fetch = (url, init) => {
    const u = String(url);
    if (u === '/api/community/forum-context') {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: {
            authenticated: true,
            castoForumMe: { ok: true, statusCategory: 'OK', data: { displayName: 'Nurse A' } },
            castoForumSpaces: {
              ok: true,
              statusCategory: 'OK',
              data: [
                { guid: SPACE_A, name: 'Space A' },
                { guid: SPACE_B, name: 'Space B' },
              ],
            },
          },
        }),
      });
    }
    if (u.includes(SPACE_A) && u.endsWith(SPACE_A)) {
      return new Promise((resolve) => {
        resolveSpaceADetail = resolve;
        init?.signal?.addEventListener('abort', () => {
          abortedUrls.push(u);
          resolve({
            ok: true,
            status: 200,
            json: async () => ({ success: true, data: { guid: SPACE_A, name: 'Stale Space A' } }),
          });
        });
      });
    }
    if (u.includes(SPACE_B) && u.endsWith(SPACE_B)) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({ success: true, data: { guid: SPACE_B, name: 'Fresh Space B' } }),
      });
    }
    return Promise.resolve({
      ok: true,
      status: 200,
      json: async () => ({ success: true, data: [] }),
    });
  };

  try {
    await harness.render(() => useCastolineForum());
    await new Promise((r) => setTimeout(r, 10));
    let state = await harness.render(() => useCastolineForum());
    assert.equal(state.selectedSpaceGuid, SPACE_A);

    // Switch to Space B while Space A detail is still pending
    state.selectSpace(SPACE_B);
    state = await harness.render(() => useCastolineForum());
    await new Promise((r) => setTimeout(r, 10));
    // Resolve Space A late if not already resolved by abort
    resolveSpaceADetail?.({
      ok: true,
      status: 200,
      json: async () => ({ success: true, data: { guid: SPACE_A, name: 'Stale Space A' } }),
    });
    await new Promise((r) => setTimeout(r, 10));
    state = await harness.render(() => useCastolineForum());

    assert.ok(abortedUrls.some((u) => u.includes(SPACE_A)), 'Space A request should be aborted');
    assert.equal(state.selectedSpaceGuid, SPACE_B);
    assert.equal(state.spaceDetail.data?.guid, SPACE_B);
    assert.equal(state.spaceDetail.data?.name, 'Fresh Space B');
  } finally {
    globalThis.fetch = originalFetch;
    harness.unmount();
  }
});

test('src/app/forum/page.tsx: passes a useCallback-stabilized handler to useOfflineSyncQueue', () => {
  const forumSource = fs.readFileSync(path.join(ROOT, 'src/app/forum/page.tsx'), 'utf8');
  assert.match(forumSource, /useOfflineSyncQueue\(handleOfflineSynced\)/);
  assert.doesNotMatch(forumSource, /useOfflineSyncQueue\(\(\)\s*=>/);
});
