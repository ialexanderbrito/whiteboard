import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('InvitePage: editorial horizontal invitation pass (Cartão) with real snapshot & auth', () => {
  const filePath = path.resolve('src/pages/InvitePage.tsx');
  assert.ok(fs.existsSync(filePath), 'InvitePage.tsx must exist as a dedicated route');

  const content = fs.readFileSync(filePath, 'utf-8');

  // Busca o snapshot público real (nome do anfitrião, título e atualização)
  assert.ok(content.includes('getInviteSnapshot'), 'InvitePage must fetch the real invite snapshot');
  assert.ok(content.includes('InviteCard'), 'InvitePage must render the horizontal InviteCard pass');
  assert.ok(!content.includes('InviteBoardShowcase'), 'InvitePage must not render the old simulated board showcase');

  // Identidade editorial de convite (caminho no header, reveal e rodapé oficial)
  assert.ok(content.includes('/ invite /'), 'InvitePage header must display the invite route breadcrumb');
  assert.ok(content.includes('CONVITE • SALA EM TEMPO REAL'), 'InvitePage footer must carry the invite context');
  assert.ok(content.includes('invite-reveal'), 'InvitePage must use the invite reveal animation');

  // Mecânica de autenticação preservada (Google com user gesture + convidado)
  assert.ok(content.includes('signInWithGoogle'), 'InvitePage must support Google sign-in');
  assert.ok(content.includes('signInAsGuest'), 'InvitePage must support guest sign-in');
  assert.ok(content.includes('mirio_auth_redirect'), 'InvitePage must persist redirect for Google flow');

  // Encaixe em viewport completo
  assert.ok(content.includes('h-screen') || content.includes('100dvh'), 'InvitePage must fit viewport height');
  assert.ok(content.includes('overflow-hidden'), 'InvitePage outer shell must clip page overflow');
});

test('InviteCard: two-column horizontal pass with truthful room data and dual entry', () => {
  const filePath = path.resolve('src/components/auth/InviteCard.tsx');
  assert.ok(fs.existsSync(filePath), 'InviteCard.tsx must exist');

  const content = fs.readFileSync(filePath, 'utf-8');

  // Layout editorial em duas colunas (dossiê à esquerda, porta à direita)
  assert.ok(content.includes('md:grid-cols-12'), 'InviteCard must use a 12-column horizontal pass layout on desktop');
  assert.ok(content.includes('md:col-span-7'), 'InviteCard left dossier must occupy 7 columns');
  assert.ok(content.includes('md:col-span-5'), 'InviteCard right entry door must occupy 5 columns');

  // Dados reais do anfitrião e do quadro (sem participantes fictícios)
  assert.ok(content.includes('hostName'), 'InviteCard must accept the real host name');
  assert.ok(content.includes('boardTitle'), 'InviteCard must accept the real board title');
  assert.ok(content.includes('updatedAt'), 'InviteCard must accept the snapshot update timestamp');
  assert.ok(content.includes('#b/'), 'InviteCard must display the board address');
  assert.ok(content.includes('SALA ABERTA'), 'InviteCard must show room-open status');
  assert.ok(content.includes('Continuar com Google'), 'InviteCard must offer Google entry');
  assert.ok(content.includes('Seu nome na sala'), 'InviteCard guest field must be room-framed');
  assert.ok(content.includes('Entrar como'), 'InviteCard CTA must personalize with guest name');

  // Sem faixa decorativa no topo e reaproveitando formatação de erro compartilhada
  assert.ok(!content.includes('h-0.5'), 'InviteCard must NOT have a decorative accent strip');
  assert.ok(content.includes('formatAuthError'), 'InviteCard must reuse the shared auth error formatting');
});

test('boardService: public invite snapshot with only safe fields', () => {
  const filePath = path.resolve('src/services/boardService.ts');
  const content = fs.readFileSync(filePath, 'utf-8');

  assert.ok(content.includes('syncInviteSnapshot'), 'boardService must write the invite snapshot');
  assert.ok(content.includes('getInviteSnapshot'), 'boardService must read the invite snapshot');
  assert.ok(content.includes("'invites'"), 'boardService must target the invites collection');

  // O snapshot NUNCA pode conter dados sensíveis (senha, membros, permissões)
  const snapshotBlock = content.slice(content.indexOf('async syncInviteSnapshot'), content.indexOf('async getInviteSnapshot'));
  assert.ok(!snapshotBlock.includes('password'), 'Invite snapshot must never include the password hash');
  assert.ok(!snapshotBlock.includes('members'), 'Invite snapshot must never include members');
  assert.ok(snapshotBlock.includes('ownerName'), 'Invite snapshot must carry the real owner name');
});

test('firestore.rules: invites collection readable publicly, writable only by the board owner', () => {
  const rulesPath = path.resolve('firestore.rules');
  const content = fs.readFileSync(rulesPath, 'utf-8');

  const invitesIndex = content.indexOf('match /invites/{boardId}');
  assert.ok(invitesIndex > -1, 'Rules must define the invites collection');
  const invitesBlock = content.slice(invitesIndex, content.indexOf('}', content.indexOf('allow update', invitesIndex)));

  assert.ok(invitesBlock.includes('allow read: if true'), 'Invite snapshot must be readable without authentication');
  assert.ok(invitesBlock.includes('ownerId == request.auth.uid'), 'Invite snapshot writes must be restricted to the board owner');
});

test('BoardPage: unauthenticated access redirects to the invite screen, not generic login', () => {
  const filePath = path.resolve('src/pages/BoardPage.tsx');
  const content = fs.readFileSync(filePath, 'utf-8');

  assert.ok(content.includes('/invite/'), 'BoardPage must redirect unauthenticated users to /invite/:boardId');
  assert.ok(!content.includes('/login?redirect='), 'BoardPage must not fall back to the generic login screen');
});

test('index.css: invite animations exist and reduced motion keeps content visible', () => {
  const cssPath = path.resolve('src/index.css');
  const css = fs.readFileSync(cssPath, 'utf-8');

  assert.ok(css.includes('@keyframes invite-reveal'), 'Must define invite-reveal keyframes');

  const reducedIndex = css.indexOf('prefers-reduced-motion');
  const revealIndex = css.indexOf('.animate-invite-reveal {', reducedIndex);
  assert.ok(revealIndex > -1, 'Reduced motion must keep invite-reveal content visible (opacity override)');
});
