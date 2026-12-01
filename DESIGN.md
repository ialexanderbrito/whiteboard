# Mirio — Design Rules

Project-scoped UI and motion rules captured from confirmed design decisions. Every rule applies across `src/` unless an exception is explicitly stated.

## Surfaces

- **Entry and supporting screens (`LoadingScreen`, `InvitePage`, `LoginPage`, `NotFoundPage`, `PrivacyPage`, `WaitingRoomScreen`, `InviteCard`, `AuthCard`) never use looping simulated collaborator cursors, fake chat bubbles, `animate-pulse` / `animate-ping` status rings, or decorative `blur-lg` glow auras.** Any visual preview outside the real whiteboard canvas must be static or user-triggered on click (as in `LoginPage`'s `Notas / Fluxo / Retro` tabs).
  Why: looping fake cursors and decorative glows add visual noise and feel theatrical; calm, user-controlled surfaces read as faster and more trustworthy.
  Enforced by: `tests/designGuardrails.test.mjs`.
  <!-- 2026-12-01: "loading que precisa melhorar" -> "keep Monólito", "keep cartão", "keep Atelier", "keep Prancheta", "keep Antessala" -->

## Spacing & layout

- **Focused single-task decision screens (invites, 404/recovery states) always use a centered `max-w-[760px]` two-column horizontal card (`md:grid-cols-12`) over the quiet `24px` dotted canvas (`opacity-55`):** `md:col-span-7` on the left for real context/diagnosis and `md:col-span-5 bg-muted/20` on the right for entry or recovery actions, never a narrow vertical box next to a separate animated showcase.
  Why: separates "what is happening" (left) from "what to do next" (right) inside one contained, scannable surface without visual clutter.
  <!-- 2026-12-01: "keep cartão" (InvitePage), "keep Prancheta" (NotFoundPage) -->

- **Passive waiting states (`WaitingRoomScreen`) stay unboxed in a centered `max-w-[440px]` typographic column over the `24px` dotted canvas (`opacity-55`), paired with the `2px` hairline linear rail (`.animate-mirio-beam`) and an inline visitor identity pill — never wrapped in a heavy glassmorphic card or concentric radar rings.**
  Why: passive waiting feels lighter and less like a closed wall when freed from card borders and pulsing sonar graphics.
  <!-- 2026-12-01: "Arrume a sala de espera /prototype" -> "keep Antessala" -->

- **Long-form public documentation and policy pages (`/privacy`, terms, guides) always use a two-column docs layout (`220px` sticky left ToC synced to scroll + open linear prose column) with a concise top summary card ("Em 30 segundos"), never hiding clauses inside collapsed accordions.**
  Why: lets hurried readers scan the key guarantees immediately at the top while keeping the entire document open for `Ctrl+F` and anchor navigation.
  <!-- 2026-12-01: "keep Manual" (PrivacyPage) -->

## Motion

- **Global and route loading states (`LoadingScreen` and `#initial-loader` in `index.html`) always render only the compact Mirio mark, a `2px` hairline linear progress rail (`1.35s linear infinite`, GPU `transform` only), and an optional monospace status line over the `24px` dotted canvas — never circular spinners, full-page skeleton theater, or decorative blur auras.**
  Why: short loads feel faster and calmer when the loader is lightweight and unobtrusive, avoiding visual flashes before the app settles.
  Enforced by: `tests/loadingScreen.test.mjs` and `tests/designGuardrails.test.mjs`.
  <!-- 2026-12-01: "loading que precisa melhorar" -> "keep Monólito" -->
