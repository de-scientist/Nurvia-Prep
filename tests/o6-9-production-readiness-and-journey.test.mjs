import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();

function read(relPath) {
  return fs.readFileSync(path.join(root, relPath), "utf8");
}

test("O6.9 Security & BFF: staff role check is case-insensitive, role route does not log credentials, and tutor evaluate checks email verification", () => {
  const backendsRoute = read("src/app/api/system/backends/route.ts");
  assert.ok(
    backendsRoute.includes("STAFF_ROLES.has(user.role.toLowerCase())"),
    "system/backends must normalize user.role to lowercase before checking STAFF_ROLES"
  );

  const roleRoute = read("src/app/api/system/role/route.ts");
  assert.ok(
    !roleRoute.includes("Forwarded session headers") && !roleRoute.includes("Backend Response Body"),
    "system/role must not log forwarded x-casto-line/x-casto-badge headers or raw backend response bodies"
  );

  const tutorEvaluateRoute = read("src/app/api/attempts/[attemptId]/tutor/evaluate/route.ts");
  assert.ok(
    tutorEvaluateRoute.includes("learner.emailVerified === false") &&
      tutorEvaluateRoute.includes("UNVERIFIED_EMAIL"),
    "tutor/evaluate must enforce email verification before evaluation"
  );
});

test("O6.9 Assessment & Entitlement: ExamShell expires at 0s, StudySetDetails passes examId, SubscriptionPage derives pathway from state", () => {
  const examShell = read("src/components/layout/exam-shell.tsx");
  assert.ok(
    examShell.includes("propSecondsRemaining !== undefined &&") &&
      examShell.includes("propSecondsRemaining >= 0 &&"),
    "ExamShell auto-expiry must handle resumed timed attempts with 0 seconds remaining"
  );

  const studySetDetails = read("src/components/study/StudySetDetails.tsx");
  assert.ok(
    studySetDetails.includes("/api/subscriptions/status?mode=${mode}&pathway=${pathwayParam}&examId=${encodeURIComponent(detail.id)}"),
    "StudySetDetails must pass examId when checking subscription/trial status"
  );

  const subscriptionPage = read("src/app/learner/subscription/page.tsx");
  assert.ok(
    subscriptionPage.includes('const pathway = selectedPathwayFilter || learningContext.pathway || "RN";') &&
      !subscriptionPage.includes("learningContext.pathway ="),
    "SubscriptionPage must derive pathway from selectedPathwayFilter without mutating useMemo learningContext"
  );
});

test("O6.9 Learner Journey, Support & Community: history, community allowance refresh, support category, and register password minimum", () => {
  const historyPage = read("src/app/learner/history/page.tsx");
  assert.ok(
    historyPage.includes("nurviaApi.getAttemptHistory({ fetchAll: true })"),
    "AttemptHistoryPage must request uncapped attempt history with fetchAll: true"
  );
  assert.ok(
    historyPage.includes('a.status === "InProgress" || a.status === "Created"') &&
      historyPage.includes('a.status !== "InProgress" && a.status !== "Created"'),
    "AttemptHistoryPage must treat both InProgress and Created attempts as resumable"
  );
  assert.ok(
    historyPage.includes("/exam-session?attemptId=${encodeURIComponent(a.id)}&examId=${encodeURIComponent(a.examId)}&mode=Exam"),
    "AttemptHistoryPage Resume link must preserve both attemptId and examId"
  );
  assert.ok(
    historyPage.includes('a.pathway === "PN_LPN"') &&
      historyPage.includes('"LPN"') &&
      historyPage.includes('"LPN Exit"'),
    "AttemptHistoryPage must format PN_LPN and PN_Exit as LPN and LPN Exit"
  );

  const communityPage = read("src/app/learner/community/page.tsx");
  assert.ok(
    communityPage.includes("refreshPermissions") &&
      communityPage.includes("await Promise.all([loadPosts(), refreshPermissions()])"),
    "LearnerCommunityPage must refresh /api/community/permissions after mutations"
  );

  const supportPage = read("src/app/(web)/auth/support/page.tsx");
  assert.ok(
    supportPage.includes("useState<IssueCategory>('Unable To Access Account')"),
    "SupportPage initial category must match the first <select> option value"
  );
  assert.ok(
    !supportPage.includes('layout="fill"') && !supportPage.includes('objectFit="cover"'),
    "SupportPage must use modern Next.js Image fill prop"
  );

  const registerPage = read("src/app/(web)/auth/register/page.tsx");
  assert.ok(
    registerPage.includes("form.password.length < 12") &&
      registerPage.includes('placeholder="Min 12 characters"'),
    "Legacy RegisterPage must enforce the 12-character password minimum matching /api/auth/register"
  );
});
