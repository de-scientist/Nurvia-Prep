import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { describe, it } from "node:test";

const repoRoot = process.cwd();

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const target = path.join(repoRoot, "src", `${specifier.slice(2)}.ts`);
      return nextResolve(pathToFileURL(target).href, context);
    }
    return nextResolve(specifier, context);
  },
});

const {
  PUBLIC_NAV_ITEMS,
  FOOTER_LINKS,
  PUBLIC_MORE_LINKS,
  normalizeDestination,
  getUniqueMoreLinks,
} = await import(pathToFileURL(path.join(repoRoot, "src/lib/config/public-navigation.ts")).href);

describe("Phase O6.6 — More Dropdown Navigation De-duplication", () => {
  it("normalizes trailing slashes, absolute vs relative internal URLs, origins, queries, hashes, and route aliases", () => {
    assert.equal(normalizeDestination("/"), "/");
    assert.equal(normalizeDestination("/faq/"), "/faq");
    assert.equal(normalizeDestination("https://www.quiznurse.com/faq"), "/faq");
    assert.equal(normalizeDestination("https://quiznurse.com/faq/"), "/faq");
    assert.equal(normalizeDestination("https://www.quiznurse.com/pages/faqs"), "/faq");
    assert.equal(normalizeDestination("/pages/faqs/#top"), "/faq");
    assert.equal(normalizeDestination("/pages/faqs/?"), "/faq");
    assert.equal(normalizeDestination("/learner/library?track=RN#section"), "/learner/library?track=RN");
    assert.equal(normalizeDestination("https://prepford.com/"), "https://prepford.com/");
    assert.equal(normalizeDestination("https://prepford.com"), "https://prepford.com/");
  });

  it("excludes FAQ (/pages/faqs) from PUBLIC_MORE_LINKS because /faq is in PUBLIC_NAV_ITEMS", () => {
    const hasFaqInPrimary = PUBLIC_NAV_ITEMS.some(
      (item) => normalizeDestination(item.href) === "/faq"
    );
    assert.ok(hasFaqInPrimary, "PUBLIC_NAV_ITEMS must include /faq");

    const moreDestinations = new Set(
      PUBLIC_MORE_LINKS.map((item) => normalizeDestination(item.href))
    );
    assert.ok(
      !moreDestinations.has("/faq"),
      "PUBLIC_MORE_LINKS must not contain /faq or /pages/faqs when FAQ is in PUBLIC_NAV_ITEMS"
    );
    assert.ok(
      !PUBLIC_MORE_LINKS.some((item) => item.href === "/pages/faqs"),
      "FAQs (/pages/faqs) must be excluded from More dropdown"
    );
  });

  it("excludes any destination in nav-items from More even when labels differ or URLs vary", () => {
    const primaryNav = [
      { name: "Home", href: "/", icon: "home" },
      { name: "Help Center", href: "https://www.quiznurse.com/faq/", icon: "faq" },
      { name: "Blog", href: "/blog", icon: "study" },
    ];
    const candidateMore = [
      { name: "FAQs", href: "/pages/faqs", icon: "help-circle" },
      { name: "Articles", href: "https://www.quiznurse.com/blog/#latest", icon: "file-text" },
      { name: "Contact Us", href: "/pages/contact-us", icon: "mail" },
      { name: "Contact Duplicate", href: "/pages/contact-us/", icon: "mail" },
    ];

    const filtered = getUniqueMoreLinks(primaryNav, candidateMore);
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0].name, "Contact Us");
    assert.equal(filtered[0].href, "/pages/contact-us");
  });

  it("preserves all 14 legitimate unique More entries, keeps 7 scoped primary nav items, and keeps 15 footer links", () => {
    assert.equal(PUBLIC_NAV_ITEMS.length, 7, "Primary nav items must contain the 7 scoped public items (Care Plans and Mark K. are learner-sidebar only)");
    assert.equal(FOOTER_LINKS.length, 15, "Authoritative FOOTER_LINKS must retain all 15 approved links");
    assert.equal(
      PUBLIC_MORE_LINKS.length,
      14,
      "PUBLIC_MORE_LINKS must contain the 14 unique non-duplicate destinations"
    );

    const primarySet = new Set(PUBLIC_NAV_ITEMS.map((item) => normalizeDestination(item.href)));
    for (const moreItem of PUBLIC_MORE_LINKS) {
      assert.ok(
        !primarySet.has(normalizeDestination(moreItem.href)),
        `More item ${moreItem.name} (${moreItem.href}) must not duplicate primary nav`
      );
    }
  });
});
