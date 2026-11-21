import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('Footer: component exists and exports properly', () => {
  const filePath = path.resolve('src/components/layout/Footer.tsx');
  assert.ok(fs.existsSync(filePath), 'Footer.tsx must exist as a dedicated layout component');

  const content = fs.readFileSync(filePath, 'utf-8');

  // Validação do portfólio oficial de Alexander
  assert.ok(content.includes('ialexanderbrito.dev'), 'Footer must contain Alexander portfolio domain');
  assert.ok(content.includes('https://ialexanderbrito.dev'), 'Footer must link to https://ialexanderbrito.dev');
  assert.ok(content.includes('Alexander'), 'Footer must credit creator Alexander');
  assert.ok(!content.includes('Alexander Brito'), 'Footer should display only Alexander without surname');

  // Princípios de Emil Kowalski (/emil-design-eng)
  assert.ok(content.includes('active:scale-[0.97]'), 'Footer interactive links must have responsive :active scale feedback');
  assert.ok(content.includes('ease-out'), 'Footer transitions must use crisp ease-out curve');
  assert.ok(content.includes('duration-150'), 'Footer transitions must be under 300ms');
  assert.ok(content.includes('focus-visible:ring-1'), 'Footer links must have accessible keyboard focus rings');

  // Identidade e Status em Tempo Real
  assert.ok(content.includes('MirioLogo'), 'Footer must display Mirio logo mark');
  assert.ok(content.includes('mirio'), 'Footer must display mirio brand in lowercase');
  assert.ok(!content.includes('>MIRIO<'), 'Footer must never display MIRIO in uppercase');
  assert.ok(content.includes('realtime'), 'Footer must show realtime operational indicator');
  assert.ok(content.includes('PRIVACIDADE'), 'Footer must link to Privacy policy');
});

test('Footer: integrated across key application pages', () => {
  const loginPath = path.resolve('src/pages/LoginPage.tsx');
  const invitePath = path.resolve('src/pages/InvitePage.tsx');
  const dashPath = path.resolve('src/pages/DashboardPage.tsx');
  const notFoundPath = path.resolve('src/pages/NotFoundPage.tsx');
  const privacyPath = path.resolve('src/pages/PrivacyPage.tsx');

  const loginContent = fs.readFileSync(loginPath, 'utf-8');
  const inviteContent = fs.readFileSync(invitePath, 'utf-8');
  const dashContent = fs.readFileSync(dashPath, 'utf-8');
  const notFoundContent = fs.readFileSync(notFoundPath, 'utf-8');
  const privacyContent = fs.readFileSync(privacyPath, 'utf-8');

  assert.ok(loginContent.includes('<Footer'), 'LoginPage must embed Footer');
  assert.ok(inviteContent.includes('<Footer'), 'InvitePage must embed Footer');
  assert.ok(dashContent.includes('<Footer'), 'DashboardPage must embed Footer');
  assert.ok(notFoundContent.includes('<Footer'), 'NotFoundPage must embed Footer');
  assert.ok(privacyContent.includes('<Footer'), 'PrivacyPage must embed Footer');

  // Preservação de contratos existentes
  assert.ok(inviteContent.includes('CONVITE • SALA EM TEMPO REAL'), 'InvitePage must pass contextual tag');
  assert.ok(!loginContent.includes('animate-pulse'), 'LoginPage must remain free of pulsing dot badges');
});
