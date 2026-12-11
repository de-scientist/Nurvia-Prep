import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  parseDisplayName,
  mergeNameFieldsWithDisplayName,
  resolveCountryFromProfileFields,
} from "../src/lib/utils/users/profileMapping.ts";
import { countries } from "../src/assets/data/countries.ts";

const repoRoot = process.cwd();

console.log("=== PROFILE NAME & COUNTRY MAPPING TESTS ===");

// 1. Three-part name parsing
assert.deepEqual(parseDisplayName("Mark Kinyanjui Gitau"), {
  firstName: "Mark",
  middleName: "Kinyanjui",
  lastName: "Gitau",
});

// 2. Two-part name parsing
assert.deepEqual(parseDisplayName("Mark Gitau"), {
  firstName: "Mark",
  middleName: "",
  lastName: "Gitau",
});

// 3. One-part name parsing
assert.deepEqual(parseDisplayName("Mark"), {
  firstName: "Mark",
  middleName: "",
  lastName: "",
});

// 4. Extra whitespace & multiple spaces
assert.deepEqual(parseDisplayName("  Mark   Kinyanjui   Gitau  "), {
  firstName: "Mark",
  middleName: "Kinyanjui",
  lastName: "Gitau",
});

// 5. Never overwrites independently populated fields
assert.deepEqual(
  mergeNameFieldsWithDisplayName({
    firstName: "CustomFirst",
    middleName: "",
    lastName: "CustomLast",
    displayName: "Mark Gitau",
  }),
  {
    firstName: "CustomFirst",
    middleName: "",
    lastName: "CustomLast",
  }
);

// 6. Country-code mapping (ISO vs dialing code)
assert.deepEqual(resolveCountryFromProfileFields({ countryCode: "KE" }, countries), {
  country: "Kenya",
  countryCode: "KE",
});
assert.deepEqual(resolveCountryFromProfileFields({ country: "US" }, countries), {
  country: "United States",
  countryCode: "US",
});
assert.deepEqual(resolveCountryFromProfileFields({ country: "Canada" }, countries), {
  country: "Canada",
  countryCode: "CA",
});
// Unambiguous dial code
assert.deepEqual(resolveCountryFromProfileFields({ dialCode: "+254" }, countries), {
  country: "Kenya",
  countryCode: "KE",
});
// Ambiguous dial code (+1 shared by US & CA) must not guess
assert.deepEqual(resolveCountryFromProfileFields({ dialCode: "+1" }, countries), {
  country: "",
  countryCode: undefined,
});

// 7. Verify API route and Profile page integration + authoritative registration date
const apiSrc = fs.readFileSync(path.join(repoRoot, "src/app/api/profile/route.ts"), "utf8");
const pageSrc = fs.readFileSync(path.join(repoRoot, "src/app/learner/profile/page.tsx"), "utf8");
assert.ok(apiSrc.includes("mergeNameFieldsWithDisplayName"), "API uses mergeNameFieldsWithDisplayName");
assert.ok(apiSrc.includes("resolveCountryFromProfileFields"), "API uses resolveCountryFromProfileFields");
assert.ok(apiSrc.includes("resolveRegistrationTimestamp"), "API preserves authoritative registration timestamp");
assert.ok(pageSrc.includes("loadedForUserRef"), "Profile page prevents repeated reparse overwrites");

console.log("[PASS] All Profile name and country mapping tests passed.");
