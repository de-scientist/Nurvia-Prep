import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const repoRoot = process.cwd();
const heedSrc = fs.readFileSync(
  path.join(repoRoot, "src/app/(web)/pages/heed/partials/HeedReplyBox.tsx"),
  "utf8"
);

console.log("=== SUPPORT MESSAGE MOBILE REDESIGN TESTS ===");

assert.ok(heedSrc.includes("New Message to Support"), "Clear heading present");
assert.ok(heedSrc.includes('htmlFor="heed-support-subject"'), "Subject field is properly labelled");
assert.ok(heedSrc.includes('id="heed-support-subject"'), "Subject input has matching id");
assert.ok(heedSrc.includes('htmlFor="heed-support-message"'), "Message textarea is properly labelled");
assert.ok(heedSrc.includes('id="heed-support-message"'), "Message textarea has matching id");
assert.ok(heedSrc.includes("w-full sm:w-auto"), "CTA is full-width on mobile");
assert.ok(heedSrc.includes("disabled={isSending}"), "Submit button disabled while sending");
assert.ok(heedSrc.includes("submitSupportIssue"), "Preserves existing supportService submission");
assert.ok(heedSrc.includes("ISSUE_TEMPLATES") && heedSrc.includes("selectIssueCategory"), "Preserves issue templates");

console.log("[PASS] Support message mobile-first redesign verified.");
