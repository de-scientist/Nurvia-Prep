import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const repoRoot = process.cwd();
const swPath = path.join(repoRoot, "public", "sw.js");
const pwaProviderPath = path.join(repoRoot, "src", "components", "pwa", "PwaInstallProvider.tsx");

function createSwHarness({ failUrls = new Set(), networkMap = new Map() } = {}) {
  const listeners = new Map();
  const cacheStore = new Map();

  // Seed stale caches to verify activate cleanup
  cacheStore.set("nurvia-shell-v1", new Map([["/", { ok: true, status: 200 }]]));
  cacheStore.set("quiznurse-shell-v2", new Map([["/manifest.json", { ok: true, status: 200 }]]));

  let skipWaitingCalled = false;
  let clientsClaimCalled = false;

  const cachesApi = {
    async open(name) {
      if (!cacheStore.has(name)) cacheStore.set(name, new Map());
      const bucket = cacheStore.get(name);
      return {
        async add(url) {
          if (failUrls.has(url)) throw new Error(`Failed to fetch ${url}`);
          bucket.set(url, { ok: true, status: 200, url, clone() { return this; } });
        },
        async addAll(urls) {
          for (const url of urls) await this.add(url);
        },
        async put(req, res) {
          const key = typeof req === "string" ? req : new URL(req.url).pathname;
          bucket.set(key, res);
        },
        async match(req) {
          const key = typeof req === "string" ? req : new URL(req.url).pathname;
          return bucket.get(key) ?? undefined;
        },
      };
    },
    async keys() {
      return [...cacheStore.keys()];
    },
    async delete(name) {
      return cacheStore.delete(name);
    },
    async match(req) {
      const key = typeof req === "string" ? req : new URL(req.url).pathname;
      for (const bucket of cacheStore.values()) {
        if (bucket.has(key)) return bucket.get(key);
      }
      return undefined;
    },
  };

  const selfObj = {
    location: { origin: "https://www.quiznurse.com" },
    addEventListener(type, fn) {
      listeners.set(type, fn);
    },
    skipWaiting() {
      skipWaitingCalled = true;
    },
    clients: {
      async claim() {
        clientsClaimCalled = true;
      },
    },
  };

  const fetchFn = async (req) => {
    const urlStr = typeof req === "string" ? req : req.url;
    const pathname = new URL(urlStr, "https://www.quiznurse.com").pathname;
    if (networkMap.has(pathname)) {
      const entry = networkMap.get(pathname);
      if (entry instanceof Error) throw entry;
      return entry;
    }
    return { ok: true, status: 200, url: urlStr, clone() { return { ...this }; } };
  };

  const swCode = fs.readFileSync(swPath, "utf8");
  vm.runInNewContext(swCode, {
    self: selfObj,
    caches: cachesApi,
    fetch: fetchFn,
    URL,
    Promise,
  });

  return {
    listeners,
    cacheStore,
    get skipWaitingCalled() {
      return skipWaitingCalled;
    },
    get clientsClaimCalled() {
      return clientsClaimCalled;
    },
  };
}

test("PwaInstallProvider registers /sw.js with updateViaCache:none before standalone early return", () => {
  const src = fs.readFileSync(pwaProviderPath, "utf8");
  const swRegIdx = src.indexOf('navigator.serviceWorker');
  const installedReturnIdx = src.indexOf("if (checkInstalled())");
  assert.ok(swRegIdx !== -1, "PwaInstallProvider must register serviceWorker");
  assert.ok(installedReturnIdx !== -1, "PwaInstallProvider must check installed state");
  assert.ok(
    swRegIdx < installedReturnIdx,
    "Service worker registration must run before standalone early return so installed PWAs receive updates"
  );
  assert.ok(
    src.includes('register("/sw.js", { scope: "/", updateViaCache: "none" })'),
    "Service worker registration must specify scope '/' and updateViaCache: 'none'"
  );
});

test("sw.js declares quiznurse-shell-v3 and all SHELL_ASSETS exist on disk", () => {
  const swSrc = fs.readFileSync(swPath, "utf8");
  assert.ok(swSrc.includes('const CACHE_NAME = "quiznurse-shell-v3"'));
  assert.ok(!swSrc.includes("client.navigate"), "sw.js must not force-navigate open exam clients");
  assert.ok(!swSrc.includes("location.reload"), "sw.js must not force-reload open exam clients");

  const expectedAssets = [
    "/manifest.json",
    "/brand/quiznurse/icon-192.png",
    "/brand/quiznurse/icon-512.png",
    "/brand/quiznurse/favicon.svg",
  ];
  for (const asset of expectedAssets) {
    assert.ok(swSrc.includes(`"${asset}"`), `SHELL_ASSETS must include ${asset}`);
    const diskPath = path.join(repoRoot, "public", asset.replace(/^\//, ""));
    assert.ok(fs.existsSync(diskPath), `Shell asset must exist on disk: ${diskPath}`);
  }
});

test("sw.js install caches resiliently with allSettled and activate cleans up stale caches", async () => {
  const harness = createSwHarness({ failUrls: new Set(["/brand/quiznurse/icon-512.png"]) });

  let installPromise;
  harness.listeners.get("install")({
    waitUntil(p) {
      installPromise = p;
    },
  });
  await installPromise;
  assert.equal(harness.skipWaitingCalled, true);

  const shellBucket = harness.cacheStore.get("quiznurse-shell-v3");
  assert.ok(shellBucket, "quiznurse-shell-v3 cache must be created");
  assert.ok(shellBucket.has("/"), "Root shell must be cached even if another asset failed");
  assert.ok(shellBucket.has("/manifest.json"), "Manifest must be cached");
  assert.ok(shellBucket.has("/brand/quiznurse/icon-192.png"), "192px icon must be cached");
  assert.equal(shellBucket.has("/brand/quiznurse/icon-512.png"), false);

  let activatePromise;
  harness.listeners.get("activate")({
    waitUntil(p) {
      activatePromise = p;
    },
  });
  await activatePromise;
  assert.equal(harness.clientsClaimCalled, true);
  assert.equal(harness.cacheStore.has("nurvia-shell-v1"), false, "Stale v1 cache must be deleted");
  assert.equal(harness.cacheStore.has("quiznurse-shell-v2"), false, "Stale v2 cache must be deleted");
  assert.equal(harness.cacheStore.has("quiznurse-shell-v3"), true, "Active v3 cache must be preserved");
});

test("sw.js never caches /api/* or /_next/data/* or authenticated /learner/* navigation HTML", async () => {
  const harness = createSwHarness({
    networkMap: new Map([
      ["/learner/library", new Error("Offline")],
    ]),
  });

  let installPromise;
  harness.listeners.get("install")({ waitUntil: (p) => { installPromise = p; } });
  await installPromise;

  let activatePromise;
  harness.listeners.get("activate")({ waitUntil: (p) => { activatePromise = p; } });
  await activatePromise;

  // 1. /api/auth/me must pass through untouched (no respondWith)
  let responded = false;
  harness.listeners.get("fetch")({
    request: { method: "GET", url: "https://www.quiznurse.com/api/auth/me", mode: "cors" },
    respondWith() { responded = true; },
  });
  assert.equal(responded, false, "/api/* requests must bypass service worker fetch interception");

  // 2. /_next/data/* must pass through untouched
  harness.listeners.get("fetch")({
    request: { method: "GET", url: "https://www.quiznurse.com/_next/data/build/learner.json", mode: "cors" },
    respondWith() { responded = true; },
  });
  assert.equal(responded, false, "/_next/data/* requests must bypass service worker fetch interception");

  // 3. Offline navigation to /learner/library falls back to cached "/" without caching /learner/library
  let navResponsePromise;
  harness.listeners.get("fetch")({
    request: { method: "GET", url: "https://www.quiznurse.com/learner/library", mode: "navigate" },
    respondWith(p) { navResponsePromise = p; },
  });
  const fallbackRes = await navResponsePromise;
  assert.equal(fallbackRes.url, "/", "Offline navigation must fall back to cached public shell '/'");
  assert.equal(
    harness.cacheStore.get("quiznurse-shell-v3").has("/learner/library"),
    false,
    "Authenticated learner routes must never be stored in Cache Storage"
  );
});
