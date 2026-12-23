import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const CONTACT_PATH = path.join(ROOT, 'src/app/(web)/components/sections/Contact.tsx');
const NEXT_CONFIG_PATH = path.join(ROOT, 'next.config.ts');

test('Contact.tsx references an existing, valid PNG asset under public/ and bypasses /_next/image', () => {
  const source = fs.readFileSync(CONTACT_PATH, 'utf8');

  const srcMatch = source.match(/<Image[\s\S]*?src=["']([^"']+)["'][\s\S]*?\/>/);
  assert.ok(srcMatch, 'Expected Contact.tsx to render a Next.js <Image> with a src attribute');

  const imageSrc = srcMatch[1];
  assert.equal(imageSrc, '/components/sections/support.png');

  const imageTag = srcMatch[0];
  assert.match(
    imageTag,
    /\bunoptimized\b/,
    'Contact.tsx <Image> must include unoptimized so production serves the static PNG directly instead of hitting /_next/image'
  );

  const assetPath = path.join(ROOT, 'public', imageSrc.replace(/^\//, ''));
  assert.ok(fs.existsSync(assetPath), `Expected support image asset to exist at ${assetPath}`);

  const buf = fs.readFileSync(assetPath);
  assert.ok(buf.length > 1000, 'Support image asset must be non-empty');

  // Verify PNG magic header: 89 50 4E 47 0D 0A 1A 0A
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.ok(buf.subarray(0, 8).equals(pngMagic), 'Support image must have a valid PNG header');

  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  assert.ok(width > 0 && height > 0, `Support image dimensions must be positive (got ${width}x${height})`);
  assert.ok(buf.includes(Buffer.from('IEND')), 'Support image PNG must contain an IEND chunk');
});

test('next.config.ts does not globally disable Next.js image optimization', () => {
  const config = fs.readFileSync(NEXT_CONFIG_PATH, 'utf8');
  assert.doesNotMatch(
    config,
    /unoptimized\s*:\s*true/,
    'Global unoptimized: true in next.config.ts is not allowed'
  );
});

test('Exam pages rendering Contact.tsx exist and include Contact', () => {
  const examPages = [
    'src/app/(web)/pages/exams/hesi-a2/page.tsx',
    'src/app/(web)/pages/exams/ati-teas/page.tsx',
    'src/app/(web)/pages/exams/lpn-nursing/page.tsx',
    'src/app/(web)/pages/exams/nclex-pn/page.tsx',
    'src/app/(web)/pages/exams/nclex-rn/page.tsx',
    'src/app/(web)/pages/exams/rn-nursing/page.tsx',
  ];

  for (const relPath of examPages) {
    const fullPath = path.join(ROOT, relPath);
    assert.ok(fs.existsSync(fullPath), `Expected exam page ${relPath} to exist`);
    const content = fs.readFileSync(fullPath, 'utf8');
    assert.match(content, /components\/sections\/Contact/, `Expected ${relPath} to import Contact`);
    assert.match(content, /<Contact\b/, `Expected ${relPath} to render <Contact />`);
  }
});
