import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ENTRY_AND_SUPPORT_SCREENS = [
  'src/pages/InvitePage.tsx',
  'src/pages/LoginPage.tsx',
  'src/pages/NotFoundPage.tsx',
  'src/pages/PrivacyPage.tsx',
  'src/components/auth/InviteCard.tsx',
  'src/components/auth/AuthCard.tsx',
  'src/components/layout/LoadingScreen.tsx',
  'src/components/whiteboard/WaitingRoomScreen.tsx',
];

const FORBIDDEN_PATTERNS = [
  { pattern: /\banimate-pulse\b/, reason: 'must not use pulsing decorative badges or dots' },
  { pattern: /\banimate-ping\b/, reason: 'must not use pinging radar rings' },
  { pattern: /\bblur-lg\b/, reason: 'must not use decorative blur-lg glow auras' },
  { pattern: /BoardShowcase/, reason: 'must not embed looping fake-cursor board showcases' },
  { pattern: /CollaboratorCursors/, reason: 'must not embed simulated collaborator cursors' },
];

test('DESIGN.md guardrails: entry and supporting screens stay free of fake cursors, pulsing dots, and glow auras', () => {
  for (const relPath of ENTRY_AND_SUPPORT_SCREENS) {
    const absPath = path.resolve(relPath);
    assert.ok(fs.existsSync(absPath), `${relPath} must exist`);
    const content = fs.readFileSync(absPath, 'utf-8');

    for (const { pattern, reason } of FORBIDDEN_PATTERNS) {
      assert.ok(
        !pattern.test(content),
        `${relPath} violates DESIGN.md (${reason}): matched ${pattern}`
      );
    }
  }
});
