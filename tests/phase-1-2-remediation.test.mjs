import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

function read(relPath) {
  return fs.readFileSync(path.join(root, relPath), "utf8");
}

function walk(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else if (p.endsWith(".ts") || p.endsWith(".tsx")) out.push(p);
  }
  return out;
}

console.log("=== PHASE 1.2 REMEDIATION REGRESSION SUITE ===");

// 1. Program Tracks on /learner & programRegistry
{
  const learnerSrc = read("src/app/learner/page.tsx");
  assert.ok(learnerSrc.includes('href: "/learner/exams?track=RN"'));
  assert.ok(learnerSrc.includes('href: "/learner/exams?track=PN_LPN"'));
  assert.ok(learnerSrc.includes('href: "/learner/exams?track=RN_Exit"'));
  assert.ok(learnerSrc.includes('href: "/learner/exams?track=PN_Exit"'));
  assert.ok(learnerSrc.includes('href: "/learner/exams?track=HESI_A2"'));
  assert.ok(learnerSrc.includes('href: "/learner/exams?track=ATI_TEAS"'));
  assert.ok(!learnerSrc.includes("/learner/library?category=HESI"));
  assert.ok(!learnerSrc.includes("/learner/library?category=ATI"));

  const registrySrc = read("src/lib/programs/programRegistry.ts");
  assert.ok(registrySrc.includes("examEntryHref: '/learner/exams?track=ATI_TEAS'"));
  assert.ok(registrySrc.includes("examEntryHref: '/learner/exams?track=HESI_A2'"));
  console.log("[PASS] 1. Program tracks on /learner and programRegistry route to distinct authoritative tracks");
}

// 2. HESI A2 (programId=5) and ATI TEAS (programId=3) admission isolation & filtering
{
  const admissionSrc = read("src/lib/study-library/admission-programs.ts");
  assert.ok(admissionSrc.includes("ATI_TEAS_PROGRAM_ID = 3"));
  assert.ok(admissionSrc.includes("HESI_A2_PROGRAM_ID = 5"));

  const admissionRouteSrc = read("src/app/api/strata/admission-index/route.ts");
  assert.ok(admissionRouteSrc.includes("getAdmissionStudyLibraryIndex"));
  assert.ok(admissionRouteSrc.includes("emailVerified === false"));

  const apiClientSrc = read("src/lib/api-client.ts");
  assert.ok(apiClientSrc.includes("fetchAdmissionIndex"));
  assert.ok(apiClientSrc.includes("normalizeAdmissionPathway"));

  const viewSrc = read("src/components/study/study-library-view.tsx");
  assert.ok(viewSrc.includes('"HESI_A2", "ATI_TEAS"'));
  assert.ok(viewSrc.includes("isAdmissionTrack"));

  const examsPageSrc = read("src/app/learner/exams/page.tsx");
  assert.ok(examsPageSrc.includes("HESI_A2:"));
  assert.ok(examsPageSrc.includes("ATI_TEAS:"));

  const examBodyFiltersSrc = read("src/lib/study-library/exam-body-filters.ts");
  assert.ok(examBodyFiltersSrc.includes("ATI_TEAS_PROGRAM_ID = 3"));
  assert.ok(examBodyFiltersSrc.includes("HESI_A2_PROGRAM_ID = 5"));

  const verified2026Src = read("src/components/study/Verified2026ExamsSection.tsx");
  assert.ok(verified2026Src.includes("pathway: examFamily"));
  assert.ok(!verified2026Src.includes("category: categoryParam"));

  // Ensure RN/LPN {6, 9} allowlist remains untouched
  const consolidationSrc = read("src/lib/study-library/curriculum-consolidation.ts");
  assert.ok(consolidationSrc.includes("new Set<number>([LPN_PROGRAM_ID, RN_PROGRAM_ID])"));
  console.log("[PASS] 2. HESI A2 and ATI TEAS use dedicated admission-program pathway without leaking RN/LPN");
}

// 3. Zero active /dashboards navigation & legacy redirects preserved
{
  const srcFiles = walk(path.join(root, "src"));
  const staleRefs = [];
  for (const f of srcFiles) {
    const content = fs.readFileSync(f, "utf8");
    if (!content.includes("/dashboards")) continue;
    for (const line of content.split(/\r?\n/)) {
      if (!line.includes("/dashboards")) continue;
      if (/^\s*import\s+/.test(line) || /^\s*\/\//.test(line)) continue;
      staleRefs.push(`${path.relative(root, f)}: ${line.trim()}`);
    }
  }
  assert.equal(
    staleRefs.length,
    0,
    `Expected zero non-import /dashboards references in src/, found:\n${staleRefs.join("\n")}`
  );

  const authUtilsSrc = read("src/lib/utils/auth-utils.ts");
  const navUtilsSrc = read("src/lib/utils/navigation-utils.ts");
  assert.ok(!authUtilsSrc.includes("/learner/dashboard"));
  assert.ok(!navUtilsSrc.includes("/learner/dashboard"));

  const nextConfigSrc = read("next.config.ts");
  assert.ok(/source:\s*["']\/dashboards["']/.test(nextConfigSrc));
  assert.ok(/source:\s*["']\/dashboards\/:path\*["']/.test(nextConfigSrc));
  assert.ok(/destination:\s*["']\/learner["']/.test(nextConfigSrc));

  const middlewareSrc = read("src/middleware.ts");
  assert.ok(!middlewareSrc.includes("/dashboards"));
  console.log("[PASS] 3. Zero stale /dashboards navigation in src/ and permanent 308 redirects preserved");
}

// 4. Authentication redirect correction & open-redirect protection
{
  for (const rel of [
    "src/app/(web)/auth/modals/auth.tsx",
    "src/app/(web)/auth/modals/Login.tsx",
    "src/app/(web)/auth/modals/Annex.tsx",
    "src/app/(web)/auth/page.tsx",
  ]) {
    const src = read(rel);
    assert.ok(src.includes('DEFAULT_LANDING_PATH = "/learner"'), `${rel} must default to /learner`);
    assert.ok(!src.includes('DEFAULT_LANDING_PATH = "/pages/entrance"'), `${rel} must not default to /pages/entrance`);
  }

  const authModalSrc = read("src/app/(web)/auth/modals/auth.tsx");
  assert.ok(authModalSrc.includes("sanitizeInternalDestination(redirectPath) || DEFAULT_LANDING_PATH"));
  assert.ok(authModalSrc.includes('{ provider, context: "login", redirectPath: safeTarget }'));
  assert.ok(authModalSrc.includes('{ provider, context: "register", redirectPath: safeTarget }'));

  const cartStoreSrc = read("src/lib/subscriptions/cart-store.ts");
  assert.ok(cartStoreSrc.includes("sanitizeInternalDestination"));
  const socialSrc = read("src/lib/services/auth/socialService.ts");
  assert.ok(socialSrc.includes('sanitizeInternalDestination(redirectPath) || "/learner"'));
  console.log("[PASS] 4. Social and email/password auth default to /learner and sanitize return destinations");
}

// 5. Qlex bridge retained strictly as internal BFF header helper
{
  const bridgeSrc = read("src/lib/lexmacasto/qlexSessionBridge.ts");
  assert.ok(bridgeSrc.includes('import "server-only"'));
  assert.ok(bridgeSrc.includes("getNurviaCastoSessionHeaders"));
  assert.ok(!/\bqlex\b/i.test(bridgeSrc));
  console.log("[PASS] 5. qlexSessionBridge.ts retained as server-only internal BFF session-header helper");
}

console.log("\nALL PHASE 1.2 REMEDIATION TESTS PASSED!");
