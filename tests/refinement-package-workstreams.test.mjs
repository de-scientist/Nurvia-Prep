import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { registerHooks } from "node:module";
import ts from "typescript";
import { describe, it } from "node:test";

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8").replace(/\r\n/g, "\n");

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/headers" || specifier === "next/server") {
      return nextResolve(`${specifier}.js`, context);
    }
    if (specifier.startsWith("@/")) {
      const base = path.resolve(ROOT, "src", specifier.slice(2));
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
      for (const ext of ["", ".ts", ".tsx", ".mjs", ".js"]) {
        const candidate = ext && !base.endsWith(ext) ? `${base}${ext}` : base;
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
  load(url, context, nextLoad) {
    if (url.endsWith(".ts") || url.endsWith(".tsx")) {
      const filePath = new URL(url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
      const source = fs.readFileSync(filePath, "utf8");
      const compiled = ts.transpileModule(source, {
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
          esModuleInterop: true,
        },
        fileName: filePath,
      });
      return { format: "module", source: compiled.outputText, shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});

const { evaluatePackagesForLearner } = await import("../src/lib/subscriptions/entitlement-service.ts");
const { checkForumParticipationPermission, resolveForumPathway } = await import("../src/lib/community/forum-permissions.ts");
const { communityStore } = await import("../src/lib/community/community-store.ts");
const { extractEntitledPathwaysFromStatus, filterAttemptsByEntitlements } = await import("../src/lib/analytics/performance-visibility.ts");

describe("Workstream A — Learner Identity Display (Initials across all viewports)", () => {
  it("removes visible full-name span from UserAccountMenu trigger while preserving aria-label and dropdown", () => {
    const src = read("src/components/layout/user-account-menu.tsx");
    assert.ok(!src.includes("sm:block\">\n          {user?.name"));
    assert.ok(src.includes("Open account menu for ${user.name}"));
    assert.ok(src.includes("<UserAvatar name={user?.name} avatarUrl={avatarUrl} size=\"sm\" />"));
  });

  it("UserAvatar safely derives initials for single, multiple, and missing names", () => {
    const avatarSrc = read("src/components/shared/avatar/UserAvatar.tsx");
    assert.ok(avatarSrc.includes('split(/\\s+/).slice(0, 2)'));
    assert.ok(avatarSrc.includes('|| "?"'));
  });
});

describe("Workstream B — Subject Card Typography", () => {
  it("bolds subject names and pathway labels while keeping examination counts regular weight", () => {
    const src = read("src/components/study/SubjectCard.tsx");
    assert.ok(src.includes("font-bold leading-snug text-brand-tealDark"));
    assert.ok(src.includes('<strong className="font-bold">{rnLabel}</strong>'));
    assert.ok(src.includes('<strong className="font-bold">{lpnLabel}</strong>'));
    assert.ok(src.includes('<span className="font-normal">'));
  });
});

describe("Workstream C — Backend-Driven NEW Examination Badge", () => {
  it("api-client does not fabricate isNew from createdAt dates", () => {
    const src = read("src/lib/api-client.ts");
    const isNewBlock = src.slice(src.indexOf("isNew:"), src.indexOf("isNew:") + 350);
    assert.ok(!isNewBlock.includes("isExamNew("));
    assert.ok(isNewBlock.includes("typeof item.isNew === 'boolean'"));
  });

  it("StudySetCard renders NEW badge beside exam-body-badge only when studySet.isNew === true", () => {
    const src = read("src/components/study/StudySetCard.tsx");
    assert.ok(src.includes("const showNewBadge = studySet.isNew === true;"));
    assert.ok(!src.includes("isExamNew("));
    const bodyIdx = src.indexOf('data-testid="exam-body-badge"');
    const newIdx = src.indexOf('data-testid="exam-new-badge"');
    assert.ok(bodyIdx > 0 && newIdx > bodyIdx);
  });
});

describe("Workstream D — Exam Session Countdown Timer", () => {
  it("formats durations > 99 minutes as MM:SS and labels timed sessions TIME LEFT", () => {
    const src = read("src/components/layout/exam-shell.tsx");
    assert.ok(src.includes("const totalMins = Math.floor(safeSecs / 60);"));
    assert.ok(src.includes("TIME LEFT : {formatTime(secondsRemaining)}"));
    assert.ok(src.includes("ELAPSED : {formatTime(internalElapsed)}"));
    assert.ok(src.includes('visibilitychange'));
    assert.ok(src.includes('online'));
  });
});

describe("Workstream E — Duplicated Mobile Navbar Fix", () => {
  it("prevents nested PublicShell inside (web)/layout.tsx from mounting a duplicate Navbar", () => {
    const layoutSrc = read("src/app/(web)/layout.tsx");
    const shellSrc = read("src/components/layout/public-shell.tsx");
    assert.ok(layoutSrc.includes("PublicShellPresenceProvider"));
    assert.ok(shellSrc.includes("hasOuterPublicShell"));
    assert.ok(shellSrc.includes("if (hasOuterPublicShell) {\n    return <>{children}</>;\n  }"));
  });
});

describe("Workstream F — Payment Consent & Branded Checkout", () => {
  it("requires explicit consent checkbox before initiating checkout on subscription page", () => {
    const modalSrc = read("src/components/subscriptions/PaymentConsentModal.tsx");
    const subSrc = read("src/app/learner/subscription/page.tsx");
    const termsSrc = read("src/app/terms/page.tsx");

    assert.ok(modalSrc.includes("const [agreed, setAgreed] = React.useState(false);"));
    assert.ok(modalSrc.includes("disabled={!agreed || isSubmitting}"));
    assert.ok(modalSrc.includes("/terms#refund-policy"));
    assert.ok(modalSrc.includes("Click to Pay"));
    assert.ok(modalSrc.includes("QuizNurseLogo"));

    assert.ok(subSrc.includes("setConsentTargetItem(addResult.item);"));
    assert.ok(subSrc.includes("<PaymentConsentModal"));
    assert.ok(termsSrc.includes('id="refund-policy"'));
  });
});

describe("Workstream G — Reference-Aligned Email Verification Popup", () => {
  it("renders QuizNurseLogo, code input, Submit & Confirm Code, Resend cooldown, Back, and Contact Support", () => {
    const src = read("src/components/auth/LearnerVerificationModal.tsx");
    assert.ok(src.includes("QuizNurseLogo"));
    assert.ok(src.includes("confirmEmailVerificationCode"));
    assert.ok(src.includes('data-testid="verification-code-input"'));
    assert.ok(src.includes("Submit &amp; Confirm Code"));
    assert.ok(src.includes("Resend in ${resendCooldown}s"));
    assert.ok(src.includes("Having Trouble ? Contact Support"));
  });
});

describe("Workstream H — Forum Pathway Entitlements & Idempotency", () => {
  it("resolves RN vs LPN forum channels accurately", () => {
    assert.equal(resolveForumPathway({ channelId: "nclex-study-plans" }), "RN");
    assert.equal(resolveForumPathway({ channelId: "pn-study-resources" }), "PN_LPN");
    assert.equal(resolveForumPathway({ channelId: "dosage-calculations" }), "GENERAL");
  });

  it("enforces unsubscribed read-only, RN-only, and LPN-only participation rules", () => {
    const unsubscribed = {
      authenticated: true,
      emailVerified: true,
      isSuperadmin: false,
      entitledPathways: [],
    };
    assert.equal(checkForumParticipationPermission(unsubscribed, "RN").allowed, false);
    assert.equal(checkForumParticipationPermission(unsubscribed, "RN").errorCode, "SUBSCRIPTION_REQUIRED");

    const rnOnly = {
      authenticated: true,
      emailVerified: true,
      isSuperadmin: false,
      entitledPathways: ["RN"],
    };
    assert.equal(checkForumParticipationPermission(rnOnly, "RN").allowed, true);
    assert.equal(checkForumParticipationPermission(rnOnly, "PN_LPN").allowed, false);
    assert.equal(checkForumParticipationPermission(rnOnly, "PN_LPN").errorCode, "PATHWAY_ENTITLEMENT_REQUIRED");

    const lpnOnly = {
      authenticated: true,
      emailVerified: true,
      isSuperadmin: false,
      entitledPathways: ["PN_LPN"],
    };
    assert.equal(checkForumParticipationPermission(lpnOnly, "PN_LPN").allowed, true);
    assert.equal(checkForumParticipationPermission(lpnOnly, "RN").allowed, false);
  });

  it("prevents duplicate posts and replies when idempotencyKey is reused", () => {
    const key = `idem-${Date.now()}`;
    const p1 = communityStore.createPost("NurseTest", {
      channelId: "nclex-study-plans",
      title: "Idempotent Post",
      content: "Testing deduplication",
    }, key);
    const p2 = communityStore.createPost("NurseTest", {
      channelId: "nclex-study-plans",
      title: "Idempotent Post",
      content: "Testing deduplication",
    }, key);
    assert.equal(p1.id, p2.id);

    const rKey = `reply-idem-${Date.now()}`;
    const r1 = communityStore.addReply(p1.id, "NurseTest", "First reply", rKey);
    const r2 = communityStore.addReply(p1.id, "NurseTest", "First reply", rKey);
    assert.equal(r1?.id, r2?.id);
  });
});

describe("Workstream I & J — Performance Visibility & Subscription Lifecycle", () => {
  const sampleAttempts = [
    { attemptId: "a1", examId: "e1", examTitle: "RN Med-Surg", pathway: "RN", status: "Graded" },
    { attemptId: "a2", examId: "e2", examTitle: "LPN Fundamentals", pathway: "PN_LPN", status: "Graded" },
    { attemptId: "a3", examId: "e3", examTitle: "RN Exit", pathway: "RN_Exit", status: "Graded" },
  ];

  it("implements PRESERVE. HIDE. RESTORE. across unsubscribed, RN, LPN, and dual entitlements", () => {
    // Unsubscribed sees all personal attempts
    assert.equal(filterAttemptsByEntitlements(sampleAttempts, []).length, 3);

    // RN subscriber sees RN attempts only
    const rnView = filterAttemptsByEntitlements(sampleAttempts, ["RN"]);
    assert.deepEqual(rnView.map((a) => a.attemptId), ["a1", "a3"]);

    // Switching to LPN hides RN and shows LPN without deleting RN
    const lpnView = filterAttemptsByEntitlements(sampleAttempts, ["PN_LPN"]);
    assert.deepEqual(lpnView.map((a) => a.attemptId), ["a2"]);

    // Regaining RN restores RN attempts
    const restoredRn = filterAttemptsByEntitlements(sampleAttempts, ["RN"]);
    assert.deepEqual(restoredRn.map((a) => a.attemptId), ["a1", "a3"]);

    // Multiple legitimate entitlements include both
    const bothView = filterAttemptsByEntitlements(sampleAttempts, ["RN", "PN_LPN"]);
    assert.equal(bothView.length, 3);
  });

  it("retains cancelled subscription access until authoritative paid-through expiry date", () => {
    const nowMs = Date.parse("2026-12-15T12:00:00Z");
    const packages = [
      {
        id: 10,
        name: "RN Pro Plan",
        target: "RN",
        userSubscriptions: [
          {
            subscriptionId: 101,
            subscriptionStatus: "Cancelled",
            subscriptionHasPaid: "true",
            validUntil: "2026-12-30T23:59:59Z",
          },
        ],
      },
    ];

    const beforeExpiry = evaluatePackagesForLearner(packages, {
      mode: "Exam",
      pathway: "RN",
      nowMs,
    });
    assert.equal(beforeExpiry.allowed, true);
    assert.equal(beforeExpiry.status, "Active");
    assert.deepEqual(
      extractEntitledPathwaysFromStatus({
        entitlements: beforeExpiry.entitlements,
        activeSubscriptions: beforeExpiry.activeSubscriptions,
      }),
      ["RN"]
    );

    // After 30 December expiry, access is revoked
    const afterExpiry = evaluatePackagesForLearner(packages, {
      mode: "Exam",
      pathway: "RN",
      nowMs: Date.parse("2026-12-31T01:00:00Z"),
    });
    assert.equal(afterExpiry.allowed, false);
    assert.equal(afterExpiry.status, "Expired");
  });
});
