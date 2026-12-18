import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = process.cwd();
const readRel = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Support interfaces use compact intro copy and unified shared components', () => {
  const navbarSupport = readRel('src/components/support/NavbarSupportMessaging.tsx');
  const heedRelative = readRel('src/app/(web)/pages/heed/relative/page.tsx');
  const heedReplyBox = readRel('src/app/(web)/pages/heed/partials/HeedReplyBox.tsx');

  assert.ok(navbarSupport.includes('Need help?'), 'Navbar support must use compact Need help? heading');
  assert.ok(
    !navbarSupport.includes('Send your message above right away'),
    'Navbar support must not retain verbose outdated intro copy'
  );
  assert.ok(heedRelative.includes('Need help?'), '/pages/heed/relative must use compact Need help? heading');
  assert.ok(
    heedRelative.includes('Send us a message or sign in to view your conversations.'),
    '/pages/heed/relative must use concise supporting copy'
  );

  assert.ok(
    heedReplyBox.includes('SupportSendButton') && heedReplyBox.includes('SupportComposerStatus'),
    'HeedReplyBox must reuse shared SupportSendButton and SupportComposerStatus'
  );
  assert.ok(
    heedRelative.includes('SupportChatThread') && navbarSupport.includes('SupportChatThread'),
    'Both support surfaces must render shared SupportChatThread'
  );
});

test('WhatsApp-like chat composition, smart auto-scroll, deduplication, and polling', () => {
  const sharedChat = readRel('src/components/support/SupportChatShared.tsx');
  const navbarSupport = readRel('src/components/support/NavbarSupportMessaging.tsx');
  const heedRelative = readRel('src/app/(web)/pages/heed/relative/page.tsx');
  const hookSrc = readRel('src/lib/hooks/users/heed/relative/useRelativeHeedMessage.tsx');

  assert.ok(
    sharedChat.includes('isNearBottom') && sharedChat.includes('switchedConversation'),
    'SupportChatThread must only auto-scroll when near bottom, switching conversations, or sending'
  );
  assert.ok(
    sharedChat.includes('uniqueReplies'),
    'SupportChatThread must deduplicate session replies'
  );
  assert.ok(
    navbarSupport.includes('e.key === "Enter" && !e.shiftKey') &&
      heedRelative.includes('pollMs: isAuthenticated ? 10_000 : 0'),
    'Support chat must support Enter-to-send / Shift+Enter newline and 10s active polling'
  );
  assert.ok(
    hookSrc.includes("document.visibilityState === \"visible\""),
    'Polling hook must pause background polling when tab is hidden'
  );
});
