import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AuthCard } from '@/components/auth/AuthCard';
import { MirioLogo } from '@/components/layout/MirioLogo';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { BuyMeACoffeeModal } from '@/components/layout/BuyMeACoffeeModal';
import { Footer } from '@/components/layout/Footer';
import { GitBranch, LayoutGrid, StickyNote } from '@/components/ui/icons';
import { cn } from '@/lib/utils';
import { sanitizeRedirectPath } from '../utils/security';

type BlueprintMode = 'notas' | 'fluxo' | 'retro';

const BLUEPRINT_TABS = [
  { id: 'notas' as const, label: 'Notas', icon: StickyNote },
  { id: 'fluxo' as const, label: 'Fluxo', icon: GitBranch },
  { id: 'retro' as const, label: 'Retro', icon: LayoutGrid },
];

/**
 * Tela de Login ("Atelier"): split 50/50 de tela cheia — blueprint arquitetural
 * calmo e interativo à esquerda (Notas / Fluxo / Retro, sem cursores fakes em
 * loop) e superfície de autenticação sem caixa à direita.
 */
export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryRedirect = searchParams.get('redirect');
  const rawRedirect =
    queryRedirect ||
    (typeof window !== 'undefined' ? sessionStorage.getItem('mirio_auth_redirect') : null);
  const redirectUrl = sanitizeRedirectPath(rawRedirect, '/');
  const { currentUser, isConfigured, signInWithGoogle, signInAsGuest } = useAuth();

  const [mode, setMode] = useState<BlueprintMode>('notas');

  // Se já estiver logado, redireciona para a rota solicitada ou para o workspace principal
  useEffect(() => {
    document.title = 'Entrar - Mirio';
    if (currentUser) {
      const savedRedirect = sanitizeRedirectPath(
        sessionStorage.getItem('mirio_auth_redirect'),
        '/'
      );
      sessionStorage.removeItem('mirio_auth_redirect');
      const target = redirectUrl && redirectUrl !== '/' ? redirectUrl : savedRedirect;
      navigate(target, { replace: true });
    }
  }, [currentUser, navigate, redirectUrl]);

  return (
    <div className="relative h-screen h-[100dvh] w-full flex flex-col bg-background text-foreground overflow-hidden selection:bg-foreground selection:text-background">
      {/* Split 50/50 principal */}
      <main className="grid flex-1 min-h-0 w-full grid-cols-1 lg:grid-cols-2 overflow-hidden">
        {/* METADE ESQUERDA (Desktop): Blueprint Arquitetural Interativo */}
        <section className="relative hidden lg:flex flex-col justify-between border-r border-border/80 bg-muted/20 p-8 overflow-hidden select-none">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(#d4d4d8_1px,transparent_1px)] dark:bg-[radial-gradient(#27272a_1px,transparent_1px)] [background-size:22px_22px] opacity-65"
          />

          {/* Topo esquerdo: Marca + seletor calmo de modo do blueprint */}
          <div className="relative z-10 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="invite-logo-btn flex items-center cursor-pointer"
            >
              <MirioLogo variant="full" className="h-6 w-auto" />
            </button>

            <div
              role="tablist"
              aria-label="Exemplos de uso do Mirio"
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-card/90 p-1 backdrop-blur-md"
            >
              {BLUEPRINT_TABS.map(({ id, label, icon: Icon }) => {
                const active = mode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setMode(id)}
                    className={cn(
                      'invite-tab inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium cursor-pointer',
                      active
                        ? 'bg-foreground text-background'
                        : 'text-muted-foreground'
                    )}
                  >
                    <Icon className="size-3" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Composição central do blueprint */}
          <div className="animate-invite-reveal relative z-10 my-auto flex items-center justify-center py-6">
            <div className="w-full max-w-[460px] rounded-2xl border border-border/90 bg-card/90 p-6 shadow-[0_14px_36px_-22px_rgba(0,0,0,0.2)] backdrop-blur-md">
              <div className="flex items-center justify-between border-b border-border/60 pb-3 font-mono text-[10px] text-muted-foreground">
                <span>
                  {mode === 'notas' && 'FRAME 01 · DESCOBERTA'}
                  {mode === 'fluxo' && 'FRAME 02 · ARQUITETURA'}
                  {mode === 'retro' && 'FRAME 03 · RETROSPECTIVA'}
                </span>
                <span>100%</span>
              </div>

              {mode === 'notas' && (
                <div className="mt-5 grid grid-cols-2 gap-3.5">
                  <div className="rounded-xl border border-amber-300/80 bg-[#fef3c7] p-3.5 text-[#78350f]">
                    <p className="font-mono text-[9px] uppercase opacity-70">#ideia</p>
                    <p className="mt-1.5 text-xs font-semibold leading-snug">
                      Organizar notas, decisões e diagramas no mesmo canvas.
                    </p>
                  </div>
                  <div className="rounded-xl border border-indigo-300/80 bg-[#e0e7ff] p-3.5 text-[#312e81]">
                    <p className="font-mono text-[9px] uppercase opacity-70">#decisão</p>
                    <p className="mt-1.5 text-xs font-semibold leading-snug">
                      Convidar o time com um link curto, sem cadastro obrigatório.
                    </p>
                  </div>
                  <div className="col-span-2 flex items-center justify-between rounded-xl border border-dashed border-border bg-muted/30 px-3.5 py-2.5 text-[11px] text-muted-foreground">
                    <span>Próximo item do time</span>
                    <span className="font-mono text-[10px]">S · novo post-it</span>
                  </div>
                </div>
              )}

              {mode === 'fluxo' && (
                <div className="mt-6 flex items-center justify-between gap-2 py-4">
                  <div className="w-28 rounded-lg border border-border bg-background p-3 text-center">
                    <p className="font-mono text-[9px] text-muted-foreground">01</p>
                    <p className="mt-1 text-xs font-semibold">Link aberto</p>
                  </div>
                  <div className="h-px flex-1 bg-border" />
                  <div className="w-28 rounded-lg border border-foreground/40 bg-background p-3 text-center">
                    <p className="font-mono text-[9px] text-indigo-500">02</p>
                    <p className="mt-1 text-xs font-semibold">Canvas vivo</p>
                  </div>
                  <div className="h-px flex-1 bg-border" />
                  <div className="w-28 rounded-lg border border-border bg-background p-3 text-center">
                    <p className="font-mono text-[9px] text-muted-foreground">03</p>
                    <p className="mt-1 text-xs font-semibold">Exportar PDF</p>
                  </div>
                </div>
              )}

              {mode === 'retro' && (
                <div className="mt-5 grid grid-cols-3 gap-2.5">
                  {[
                    { col: 'Funcionou', items: ['Sync em tempo real', 'Links curtos'] },
                    { col: 'Ajustar', items: ['Fluxo mobile', 'Atalhos'] },
                    { col: 'Ações', items: ['Revisar layout', 'Publicar v2'] },
                  ].map((lane) => (
                    <div
                      key={lane.col}
                      className="rounded-lg border border-border/80 bg-muted/25 p-2.5"
                    >
                      <p className="font-mono text-[10px] font-semibold text-foreground">
                        {lane.col}
                      </p>
                      <div className="mt-2 space-y-1.5">
                        {lane.items.map((text) => (
                          <div
                            key={text}
                            className="rounded border border-border/70 bg-background px-2 py-1.5 text-[10px] text-muted-foreground"
                          >
                            {text}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Legenda editorial na base */}
          <div className="relative z-10 max-w-md">
            <p className="text-sm font-semibold tracking-tight text-foreground">
              Feito para pensar em voz alta no canvas.
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Rápido para abrir, silencioso para trabalhar e pronto para colaborar em tempo real.
            </p>
          </div>
        </section>

        {/* METADE DIREITA (Mobile + Desktop): Superfície Limpa de Autenticação */}
        <section className="relative flex h-full flex-col justify-between px-6 sm:px-12 py-5 overflow-y-auto">
          <div className="flex items-center justify-between lg:justify-end gap-2">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="invite-logo-btn flex items-center lg:hidden cursor-pointer"
            >
              <MirioLogo variant="full" className="h-6 w-auto" />
            </button>
            <div className="flex items-center gap-2">
              <BuyMeACoffeeModal />
              <ThemeToggle />
            </div>
          </div>

          <div className="animate-invite-reveal mx-auto my-auto w-full max-w-[340px] py-6">
            <AuthCard
              onGoogleLogin={() => {
                if (redirectUrl && redirectUrl !== '/') {
                  sessionStorage.setItem('mirio_auth_redirect', redirectUrl);
                }
                return signInWithGoogle();
              }}
              onGuestLogin={async (name: string) => {
                await signInAsGuest(name);
                const saved = sanitizeRedirectPath(
                  sessionStorage.getItem('mirio_auth_redirect'),
                  '/'
                );
                sessionStorage.removeItem('mirio_auth_redirect');
                const target = redirectUrl && redirectUrl !== '/' ? redirectUrl : saved;
                navigate(target, { replace: true });
              }}
              isFirebaseConfigured={isConfigured}
            />
          </div>

          <p className="text-[11px] text-muted-foreground lg:text-right">
            Sem senha, sem cartão, pronto em segundos.
          </p>
        </section>
      </main>

      {/* Rodapé Oficial Mirio */}
      <Footer />
    </div>
  );
};
