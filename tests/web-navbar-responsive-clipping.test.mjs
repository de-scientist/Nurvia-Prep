import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = process.cwd();
const readSrc = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('1. Shared (web) navbar uses max-w-[1440px] container and responsive nav spacing to prevent desktop clipping', () => {
  const navbar = readSrc('src/app/(web)/includes/navbar/index.tsx');

  // Container expands beyond 1280px (max-w-7xl) up to 1440px
  assert.match(navbar, /max-w-\[1440px\]/);
  assert.doesNotMatch(navbar, /mx-auto flex h-14 sm:h-15 max-w-7xl/);

  // Desktop nav uses min-w-0 and tighter xl padding/gaps before 1400px
  assert.match(navbar, /hidden xl:flex items-center gap-0\.5 min-\[1400px\]:gap-1 min-w-0/);
  assert.match(navbar, /px-1\.5 min-\[1400px\]:px-2\.5 py-1\.5 rounded-md text-xs min-\[1400px\]:text-\[13px\]/);

  // Search button compacts label/kbd at xl (1280-1399px) so Register & Explore Exams stay unclipped
  assert.match(navbar, /hidden md:inline xl:hidden min-\[1400px\]:inline/);
  assert.match(navbar, /hidden lg:inline-flex xl:hidden min-\[1400px\]:inline-flex/);

  // Primary CTAs remain present
  assert.match(navbar, />[\s\n]*Log In[\s\n]*</);
  assert.match(navbar, />[\s\n]*Register[\s\n]*</);
  assert.match(navbar, />[\s\n]*Explore Exams[\s\n]*</);
});

test('2. Narrow mobile (<360px) header controls and support button scale down cleanly for 320px viewports', () => {
  const navbar = readSrc('src/app/(web)/includes/navbar/index.tsx');
  const supportBtn = readSrc('src/components/support/NavbarSupportMessaging.tsx');

  assert.match(navbar, /flex items-center gap-1 min-\[360px\]:gap-2 sm:gap-2\.5 shrink-0/);
  assert.match(navbar, /h-8 w-8 min-\[360px\]:h-9 min-\[360px\]:w-9/);
  assert.match(supportBtn, /h-8 w-8 min-\[360px\]:h-9 min-\[360px\]:w-9/);
});
