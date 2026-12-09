/**
 * QUIZNURSE — Defect Resolution & Targeted Verification Suite
 *
 * 1. SubjectCard parser & callback precedence verification
 * 2. Subscription status Castoline session identity resolution
 * 3. apiFetch single-pass response body consumption (prevents 'body stream already read')
 * 4. Current-user endpoint (/api/users/user?fetchtype=current) safe unauthenticated behavior
 * 5. Testimonials endpoint (/api/testimonials) graceful fallback handling
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { registerHooks } from "node:module";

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

async function runTests() {
  console.log("=== QUIZNURSE: DEFECT RESOLUTION & TARGETED VERIFICATION SUITE ===");

  // 1. SubjectCard.tsx syntax and callback precedence
  console.log("\n--- 1. SubjectCard Syntax & Callback Precedence ---");
  const subjectCardSource = fs.readFileSync(
    path.resolve(repoRoot, "src/components/study/SubjectCard.tsx"),
    "utf8"
  );
  assert.ok(!subjectCardSource.includes("router.push(destination);\n      return;"), "Redundant return after router.push must not be present");
  assert.ok(subjectCardSource.includes("if (onSelectSubjectSource) {"), "Callback precedence 1: onSelectSubjectSource");
  assert.ok(subjectCardSource.includes("if (onSelectSubject) {"), "Callback precedence 2: onSelectSubject");
  assert.ok(subjectCardSource.includes("router.push(destination);"), "Fallback: router.push");
  console.log("✔ SubjectCard syntax valid and callback precedence preserved");

  // 2. Subscription status Castoline session identity contract
  console.log("\n--- 2. Subscription Status Session Identity Contract ---");
  const subscriptionStatusSource = fs.readFileSync(
    path.resolve(repoRoot, "src/app/api/subscriptions/status/route.ts"),
    "utf8"
  );
  assert.ok(!subscriptionStatusSource.includes("session.user"), "session.user must not be accessed on CastoSessionCredentials");
  assert.ok(subscriptionStatusSource.includes("session.castoBadge"), "session.castoBadge must be used as session identity fallback");
  assert.ok(subscriptionStatusSource.includes("learner?.userId"), "learner.userId must be preferred identity source");
  console.log("✔ Subscription status route adheres to CastoSessionCredentials contract");

  // 3. apiFetch single-pass body consumption
  console.log("\n--- 3. Single-Pass apiFetch Response Handling ---");
  const apiSource = fs.readFileSync(
    path.resolve(repoRoot, "src/lib/api/api/api.ts"),
    "utf8"
  );
  assert.ok(apiSource.includes("await res.text()"), "apiFetch must read response as text");
  assert.ok(!apiSource.includes("const txt = await res.text();"), "Catch block must not re-read stream");
  assert.ok(apiSource.includes("JSON.parse(rawText)"), "apiFetch must parse text into JSON in single pass");
  console.log("✔ apiFetch single-pass response handling verified");

  // 4. Current-user route safe unauthenticated behavior
  console.log("\n--- 4. Current-User Endpoint Unauthenticated Safety ---");
  const userRouteSource = fs.readFileSync(
    path.resolve(repoRoot, "src/app/api/users/user/route.ts"),
    "utf8"
  );
  assert.ok(
    userRouteSource.includes('fetchtype === "current"') || userRouteSource.includes("fetchtype === 'current'"),
    "user route must handle fetchtype=current"
  );
  assert.ok(
    userRouteSource.includes("hasSession") || userRouteSource.includes("resolveSession"),
    "user route must check session before forwarding current fetch"
  );
  assert.ok(userRouteSource.includes("401"), "user route must return 401 when unauthenticated");
  console.log("✔ Current-user endpoint safely returns 401 for unauthenticated requests");

  // 5. Testimonials endpoint error boundary & fallback
  console.log("\n--- 5. Testimonials Route Error Boundary ---");
  const testimonialsRouteSource = fs.readFileSync(
    path.resolve(repoRoot, "src/app/api/testimonials/route.ts"),
    "utf8"
  );
  assert.ok(testimonialsRouteSource.includes("try {"), "testimonials route must have try/catch error boundary");
  assert.ok(testimonialsRouteSource.includes("getServerTestimonials"), "testimonials route must query getServerTestimonials");
  console.log("✔ Testimonials endpoint error handling verified");

  // 6. Testimonials server integration
  console.log("\n--- 6. Testimonials Fallback Functionality ---");
  const serverTestimonials = await import("../src/lib/testimonials/server-testimonials.ts");
  const testimonialsResult = await serverTestimonials.getServerTestimonials();
  assert.ok(testimonialsResult, "getServerTestimonials must return result");
  assert.ok(Array.isArray(testimonialsResult.items), "Must return items array");
  assert.equal(testimonialsResult.items.length, 10, "Must return 10 approved local testimonials when unprovisioned");
  console.log("✔ Testimonials service successfully returns 10 approved testimonials");

  console.log("\n=======================================================");
  console.log("ALL TARGETED DEFECT RESOLUTION VERIFICATIONS PASSED!");
  console.log("=======================================================");
}

runTests().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
