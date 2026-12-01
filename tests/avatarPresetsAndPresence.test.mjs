import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

test('avatarPresets: exports valid presets, unique IDs and working helpers', async () => {
  const filePath = path.join(rootDir, 'src', 'utils', 'avatarPresets.ts');
  assert.ok(fs.existsSync(filePath), 'avatarPresets.ts must exist');

  const content = fs.readFileSync(filePath, 'utf-8');
  assert.ok(content.includes('PRESET_AVATARS'), 'must export PRESET_AVATARS');
  assert.ok(content.includes('getRandomPresetAvatar'), 'must export getRandomPresetAvatar');
  assert.ok(content.includes('isPresetAvatar'), 'must export isPresetAvatar');
  assert.ok(content.includes('data:image/svg+xml'), 'presets must be lightweight data:image/svg+xml URIs');

  // Verify unique IDs in preset definitions
  const idMatches = [...content.matchAll(/id:\s*['"]([^'"]+)['"]/g)].map(m => m[1]);
  assert.ok(idMatches.length >= 10, 'must have at least 10 curated preset avatars');
  const uniqueIds = new Set(idMatches);
  assert.equal(idMatches.length, uniqueIds.size, 'all avatar preset IDs must be unique');

  // Verify OpenBot and Grok models instead of animal avatars
  assert.ok(!content.includes('capybara'), 'animal avatars must not be present');
  assert.ok(!content.includes('Capivara'), 'animal avatars must not be present');
  assert.ok(content.includes('grok-core') && content.includes('open-bot-avatar'), 'must use open-bot-avatar and Grok models');
  assert.ok(content.includes('extractBotIdFromUrl'), 'must export extractBotIdFromUrl');
  assert.ok(content.includes('renderBotAvatarWithColor'), 'must export renderBotAvatarWithColor');
  assert.ok(content.includes('FIXED_AVATAR_COLORS'), 'must define fixed avatar signature colors');

  // Verify names: none of the preset names may contain 'bot' or 'Bot'
  const nameMatches = [...content.matchAll(/name:\s*['"]([^'"]+)['"]/g)].map(m => m[1]);
  assert.ok(nameMatches.length >= 12, 'must have explicit curated avatar names');
  for (const name of nameMatches) {
    assert.ok(!name.toLowerCase().includes('bot'), `avatar name "${name}" must not contain "bot"`);
  }
});

test('Navbar.tsx: implements Facepile stack, interactive +N popover and cursor following', () => {
  const navbarPath = path.join(rootDir, 'src', 'components', 'layout', 'Navbar.tsx');
  const content = fs.readFileSync(navbarPath, 'utf-8');

  // Verify Facepile stack grouping
  assert.ok(content.includes('-space-x-1.5'), 'must use Facepile negative horizontal spacing');
  assert.ok(content.includes('Popover'), 'must use Popover for overflowing participants');
  assert.ok(content.includes('PopoverTrigger'), 'must use PopoverTrigger on +N');
  assert.ok(content.includes('PopoverContent'), 'must provide PopoverContent');

  // Verify +N calculation and interactive button
  assert.ok(content.includes('+{remoteUsers.length - 4}'), 'must calculate +N for participants exceeding 4');
  assert.ok(content.includes('onFollowUser'), 'must support onFollowUser inside the popover list');

  // Verify minimal, clean navbar (no horizontal text name clutter)
  assert.ok(!content.includes('max-w-[110px]'), 'should not have separate wide guest text button taking navbar width');
});

test('EditProfileModal.tsx: includes preset avatar gallery, preview and photoURL onSave', () => {
  const modalPath = path.join(rootDir, 'src', 'components', 'whiteboard', 'EditProfileModal.tsx');
  const content = fs.readFileSync(modalPath, 'utf-8');

  assert.ok(content.includes('PRESET_AVATARS'), 'must import PRESET_AVATARS');
  assert.ok(content.includes('selectedAvatar'), 'must manage selectedAvatar state');
  assert.ok(content.includes('onSave'), 'must pass newPhotoURL to onSave');
  assert.ok(content.includes('Usar inicial com cor') || content.includes('Inicial clássica'), 'must support reverting to initial with solid color');
  assert.ok(content.includes('active:scale-95') || content.includes('active:scale-[0.93]'), 'must follow Emil Kowalski active press feedback');
  assert.ok(!content.includes('Avatar Bot'), 'modal title or section must not include "Avatar Bot"');
  assert.ok(content.includes('size-11') || content.includes('size-12'), 'avatar selector must be enlarged');
  assert.ok(content.includes('size-14') || content.includes('size-15'), 'preview avatar must be comfortably large');
});

test('presenceService.ts: updateProfile propagates photoURL to remote clients', () => {
  const presencePath = path.join(rootDir, 'src', 'services', 'presenceService.ts');
  const content = fs.readFileSync(presencePath, 'utf-8');

  assert.ok(
    content.includes('updateProfile: (name: string, color?: string, photoURL?: string | null) => void'),
    'updateProfile signature must accept photoURL'
  );
  assert.ok(
    content.includes('photoURL !== undefined'),
    'must check and broadcast photoURL when provided'
  );
});

test('AuthContext.tsx: automatically assigns avatar preset on guest entry and persists changes', () => {
  const authPath = path.join(rootDir, 'src', 'context', 'AuthContext.tsx');
  const content = fs.readFileSync(authPath, 'utf-8');

  assert.ok(content.includes('AVATAR_STORAGE_KEY'), 'must define storage key for guest avatar');
  assert.ok(content.includes('getRandomPresetAvatar'), 'must import getRandomPresetAvatar');
  assert.ok(content.includes('updateGuestProfile'), 'must support photoURL update in updateGuestProfile');
  assert.ok(content.includes('serializeAvatarUrlForSync'), 'must compact preset photoURL before Firebase Auth updateProfile');
});

test('avatarPresets & presenceService: preset avatars serialize <= 2048 chars for RTDB rules and round-trip cleanly', async () => {
  const {
    PRESET_AVATARS,
    serializeAvatarUrlForSync,
    resolveAvatarUrlFromSync,
  } = await import('../src/utils/avatarPresets.ts');

  for (const preset of PRESET_AVATARS) {
    const compact = serializeAvatarUrlForSync(preset.url);
    assert.ok(compact, `preset ${preset.id} must serialize to a compact token`);
    assert.equal(compact, `preset:${preset.id}`, `preset ${preset.id} must serialize as preset:<id>`);
    assert.ok(
      compact.length <= 2048,
      `serialized photoURL for ${preset.id} (${compact.length} chars) must respect database.rules.json <= 2048 limit`
    );

    const restored = resolveAvatarUrlFromSync(compact);
    assert.equal(restored, preset.url, `preset ${preset.id} must round-trip back to its SVG data URI`);
  }

  // External Google URL stays intact; oversized arbitrary data URI safely degrades to null
  const googleUrl = 'https://lh3.googleusercontent.com/a/ACg8ocExample=s96-c';
  assert.equal(serializeAvatarUrlForSync(googleUrl), googleUrl);
  assert.equal(serializeAvatarUrlForSync('data:image/png;base64,' + 'A'.repeat(3000)), null);

  // presenceService must serialize on write and resolve on read
  const presenceContent = fs.readFileSync(
    path.join(rootDir, 'src', 'services', 'presenceService.ts'),
    'utf-8'
  );
  assert.ok(presenceContent.includes('serializeAvatarUrlForSync'), 'presenceService must serialize photoURL before RTDB write');
  assert.ok(presenceContent.includes('resolveAvatarUrlFromSync'), 'presenceService must resolve compact photoURL on RTDB read');
  assert.ok(presenceContent.includes('.info/connected'), 'presenceService must re-seed presence after RTDB reconnects');
});
