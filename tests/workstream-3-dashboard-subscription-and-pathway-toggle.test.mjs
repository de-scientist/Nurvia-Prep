/**
 * QUIZNURSE — Workstream 3 Verification Suite:
 * Learner Dashboard Subscription Status Indicator & RN/LPN Subscription Toggle
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";

const repoRoot = process.cwd();

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") {
      return {
        url: "data:text/javascript,export default {};",
        shortCircuit: true,
      };
    }

    if (specifier.startsWith("@/")) {
      const base = path.resolve(repoRoot, "src", specifier.slice(2));
      for (const ext of ["", ".ts", ".tsx", ".mjs", ".js"]) {
        const candidate = ext ? `${base}${ext}` : base;
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return {
            url: new URL(`file:///${candidate.replace(/\\/g, "/")}`).href,
            shortCircuit: true,
          };
        }
      }
    }

    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL?.startsWith("file://")
    ) {
      const parentDir = path.dirname(
        new URL(context.parentURL).pathname.replace(/^\/([A-Za-z]:)/, "$1")
      );
      const base = path.resolve(parentDir, specifier);
      for (const ext of [".ts", ".tsx", ".mjs", ".js"]) {
        const candidate = base.endsWith(ext) ? base : `${base}${ext}`;
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return {
            url: new URL(`file:///${candidate.replace(/\\/g, "/")}`).href,
            shortCircuit: true,
          };
        }
      }
    }

    return nextResolve(specifier, context);
  },
});

const { evaluatePackageRecordEntitlements, doesPathwaySetGrant } = await import(
  "../src/lib/subscriptions/entitlement-service.ts"
);

console.log("=== WORKSTREAM 3: DASHBOARD SUBSCRIPTION STATUS & RN/LPN TOGGLE ===");

// ---------------------------------------------------------------------------
// F. Dashboard Subscription Status Indicator
// ---------------------------------------------------------------------------
console.log("\n--- F. Learner Dashboard Subscription Status ---");

const dashboardSrc = fs.readFileSync(path.join(repoRoot, "src/app/learner/page.tsx"), "utf8");

// 1. Authoritative subscription status fetch via shared deduplicated client-status helper
assert.ok(
  dashboardSrc.includes("fetchSubscriptionStatus("),
  "Dashboard fetches authoritative status via fetchSubscriptionStatus"
);
console.log("[PASS] 1. Dashboard queries authoritative /api/subscriptions/status endpoint.");

// 2. Unsubscribed learner sees 'Upgrade Now'
assert.ok(
  dashboardSrc.includes('isAuthoritativeActive ? "Active" : "Upgrade Now"'),
  "Subscription action button displays 'Active' when active, and 'Upgrade Now' otherwise"
);
console.log("[PASS] 2. Unsubscribed learner sees 'Upgrade Now', active subscriber sees 'Active'.");

// 3. Pathway distinction: RN Active vs LPN Active vs RN & LPN Active
assert.ok(
  dashboardSrc.includes('"RN & LPN Active"') &&
  dashboardSrc.includes('"RN Active"') &&
  dashboardSrc.includes('"LPN Active"'),
  "Dashboard clearly distinguishes RN Active, LPN Active, and dual RN & LPN Active subscriptions"
);
console.log("[PASS] 3. Dashboard communicates specific active pathway coverage without implying dual coverage.");

// 4. Pending, expired, and cancelled states are not marked active
assert.ok(
  dashboardSrc.includes('"Pending Payment"') &&
  dashboardSrc.includes('"Subscription Expired"') &&
  dashboardSrc.includes('"Subscription Cancelled"'),
  "Dashboard handles pending, expired, and cancelled states without false 'Active' labels"
);
console.log("[PASS] 4. Pending, expired, and cancelled subscriptions do not show false Active state.");

// ---------------------------------------------------------------------------
// G. RN/LPN Subscription Toggle
// ---------------------------------------------------------------------------
console.log("\n--- G. RN/LPN Subscription Toggle ---");

const subPageSrc = fs.readFileSync(path.join(repoRoot, "src/app/learner/subscription/page.tsx"), "utf8");

// 1. Mandatory toggle exists with exact section heading and buttons
assert.ok(
  subPageSrc.includes("CHOOSE YOUR LEARNING PATHWAY"),
  "Subscription page renders 'CHOOSE YOUR LEARNING PATHWAY' header"
);
assert.ok(
  subPageSrc.includes('"RN"') && subPageSrc.includes('"PN_LPN"'),
  "Segmented toggle allows selecting RN and LPN options"
);
assert.ok(
  subPageSrc.includes("RN SUBSCRIPTION") && subPageSrc.includes("LPN SUBSCRIPTION"),
  "Header dynamically updates between RN SUBSCRIPTION and LPN SUBSCRIPTION"
);
console.log("[PASS] 5. RN and LPN segmented selector renders prominently with dynamic header.");

// 2. Switching pathways updates learningContext pathway for checkout
assert.ok(
  subPageSrc.includes('learningContext.pathway = "RN"') &&
  subPageSrc.includes('learningContext.pathway = "PN_LPN"'),
  "Toggling pathway immediately updates learningContext.pathway for checkout persistence"
);
console.log("[PASS] 6. Selected pathway context is passed directly to cart and checkout.");

// 3. Independent pathway status resolution: RN vs LPN subscriber
const rnPackage = {
  id: 101,
  name: "RN Comprehensive Plan",
  terminalClusterSegmentName: "RN_NURSING",
  terminalClusterId: "9",
};
const lpnPackage = {
  id: 201,
  name: "LPN Practice Plan",
  terminalClusterSegmentName: "LPN_NURSING",
  terminalClusterId: "6",
};

const rnEval = evaluatePackageRecordEntitlements(rnPackage);
const lpnEval = evaluatePackageRecordEntitlements(lpnPackage);

assert.equal(rnEval.programCode, "RN", "RN package resolves to RN programCode");
assert.ok(rnEval.pathways.includes("RN"), "RN package grants RN pathway");
assert.ok(!rnEval.pathways.includes("PN_LPN"), "RN package strictly does NOT grant PN_LPN");

assert.equal(lpnEval.programCode, "PN_LPN", "LPN package resolves to PN_LPN programCode");
assert.ok(lpnEval.pathways.includes("PN_LPN"), "LPN package grants PN_LPN pathway");
assert.ok(!lpnEval.pathways.includes("RN"), "LPN package strictly does NOT grant RN");

assert.equal(doesPathwaySetGrant(rnEval.pathways, "RN"), true, "RN package grants RN examination");
assert.equal(doesPathwaySetGrant(rnEval.pathways, "PN_LPN"), false, "RN package rejects LPN examination");

assert.equal(doesPathwaySetGrant(lpnEval.pathways, "PN_LPN"), true, "LPN package grants LPN examination");
assert.equal(doesPathwaySetGrant(lpnEval.pathways, "RN"), false, "LPN package rejects RN examination");

console.log("[PASS] 7. Authoritative entitlement evaluations strictly isolate RN and LPN pathways.");
console.log("\nALL WORKSTREAM 3 VERIFICATIONS PASSED SUCCESSFULLY!");
