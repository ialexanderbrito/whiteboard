import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('LoginPage: Atelier 50/50 architectural split without looping fake cursors or jargon', () => {
  const filePath = path.resolve('src/pages/LoginPage.tsx');
  assert.ok(fs.existsSync(filePath), 'LoginPage.tsx must exist');

  const content = fs.readFileSync(filePath, 'utf-8');

  // Sem jargão técnico cru nem badges pulsantes
  assert.ok(!content.includes('Konva Engine'), 'LoginPage must not show raw "Konva Engine" tech jargon');
  assert.ok(!content.includes('60 FPS'), 'LoginPage must not show raw "60 FPS" tech metric');
  assert.ok(!content.includes('RTDB // ONLINE'), 'LoginPage must not show raw backend status');
  assert.ok(!content.includes('BRAINSTORM_CANVAS'), 'LoginPage must not show raw "01 // BRAINSTORM_CANVAS"');
  assert.ok(!content.includes('CANVAS_COLLAB'), 'LoginPage must not show raw "00 // CANVAS_COLLAB"');
  assert.ok(!content.includes('Whiteboard Colaborativo'), 'LoginPage must not show generic badge');
  assert.ok(!content.includes('animate-pulse'), 'LoginPage must not have pulsing dot badge');

  // Encaixe em viewport único + split 50/50 Atelier
  assert.ok(content.includes('h-screen') || content.includes('100dvh'), 'LoginPage must fit viewport height');
  assert.ok(content.includes('overflow-hidden'), 'LoginPage must clip outer vertical overflow');
  assert.ok(content.includes('lg:grid-cols-2'), 'LoginPage must use the Atelier 50/50 desktop split');
  assert.ok(!content.includes('LoginBoardShowcase'), 'LoginPage must not render the old looping cursor showcase');

  // Blueprint interativo controlado pelo clique (Notas / Fluxo / Retro)
  assert.ok(content.includes('FRAME 01 · DESCOBERTA'), 'Atelier blueprint must include Notas mode');
  assert.ok(content.includes('FRAME 02 · ARQUITETURA'), 'Atelier blueprint must include Fluxo mode');
  assert.ok(content.includes('FRAME 03 · RETROSPECTIVA'), 'Atelier blueprint must include Retro mode');
  assert.ok(content.includes('<AuthCard'), 'LoginPage must embed AuthCard');
  assert.ok(content.includes('<Footer'), 'LoginPage must embed Footer');
});

test('AuthCard: clean borderless auth surface with Google user-gesture & guest entry', () => {
  const filePath = path.resolve('src/components/auth/AuthCard.tsx');
  assert.ok(fs.existsSync(filePath), 'AuthCard.tsx must exist');

  const content = fs.readFileSync(filePath, 'utf-8');

  assert.ok(!content.includes('Acesso seguro sem cadastro complexo'), 'AuthCard must not contain legacy wording');
  assert.ok(!content.includes('cadastro complexo'), 'AuthCard must not contain legacy wording');
  assert.ok(content.includes('Continuar com Google'), 'AuthCard must support Google entry');
  assert.ok(content.includes('Entrar como'), 'AuthCard submit CTA must personalize with guest name');
  assert.ok(content.includes('formatAuthError'), 'AuthCard must reuse shared auth error formatting');
  assert.ok(content.includes('invite-cta'), 'AuthCard CTAs must use shared tactile press & arrow motion');
});
