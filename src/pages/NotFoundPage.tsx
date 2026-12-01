import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { boardService } from '../services/boardService';
import { MirioLogo } from '@/components/layout/MirioLogo';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { BuyMeACoffeeModal } from '@/components/layout/BuyMeACoffeeModal';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  Copy,
  Loader2,
  Plus,
} from '@/components/ui/icons';

export interface NotFoundPageProps {
  requestedBoardId?: string;
  title?: string;
  description?: string;
}

/**
 * Página 404 ("Prancheta"): passe horizontal em 2 colunas (irmã direta do
 * "Cartão" da InvitePage) sobre papel arquitetural silencioso — diagnóstico e
 * endereço à esquerda; ações de recuperação e quadros recentes à direita.
 */
export const NotFoundPage: React.FC<NotFoundPageProps> = ({
  requestedBoardId,
  title = 'Essa página não existe.',
  description = 'O link do quadro pode conter um erro de digitação, ter sido removido pelo proprietário ou nunca ter existido.',
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser } = useAuth();

  const [copied, setCopied] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [recentBoardIds, setRecentBoardIds] = useState<string[]>(() => {
    if (currentUser?.uid) {
      try {
        const ids = boardService.getVisitedBoardIds(currentUser.uid);
        return ids.filter((id) => id !== requestedBoardId).slice(0, 3);
      } catch {
        return [];
      }
    }
    return [];
  });

  const userKey = `${currentUser?.uid || ''}_${requestedBoardId || ''}`;
  const [prevUserKey, setPrevUserKey] = useState(userKey);
  if (userKey !== prevUserKey) {
    setPrevUserKey(userKey);
    if (currentUser?.uid) {
      try {
        const ids = boardService.getVisitedBoardIds(currentUser.uid);
        setRecentBoardIds(ids.filter((id) => id !== requestedBoardId).slice(0, 3));
      } catch {
        setRecentBoardIds([]);
      }
    } else {
      setRecentBoardIds([]);
    }
  }

  useEffect(() => {
    if (requestedBoardId) {
      document.title = `Quadro ${requestedBoardId} não encontrado - Mirio`;
    } else {
      document.title = '404 - Página Não Encontrada - Mirio';
    }
  }, [requestedBoardId]);

  const displayPath = requestedBoardId ? `/b/${requestedBoardId}` : location.pathname;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard indisponível no contexto atual
    }
  };

  const handleCreateNewBoard = async () => {
    if (isCreating) return;
    setIsCreating(true);
    try {
      if (currentUser) {
        const newBoardId = await boardService.createBoard(
          { title: 'Novo Quadro de Ideias' },
          currentUser
        );
        navigate(`/b/${newBoardId}`);
      } else {
        navigate('/');
      }
    } catch (err) {
      console.error('Erro ao criar quadro novo:', err);
      navigate('/');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="relative h-screen h-[100dvh] w-full flex flex-col justify-between bg-background text-foreground overflow-hidden selection:bg-foreground selection:text-background">
      {/* Papel Arquitetural Pontilhado Silencioso */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(#e4e4e7_1px,transparent_1px)] dark:bg-[radial-gradient(#27272a_1px,transparent_1px)] [background-size:24px_24px] opacity-55"
      />

      {/* Cabeçalho Minimalista */}
      <header className="relative z-10 flex h-12 w-full shrink-0 items-center justify-between px-4 sm:px-8 border-b border-border/60 backdrop-blur-md bg-background/85">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="invite-logo-btn flex shrink-0 items-center gap-3 cursor-pointer"
          >
            <MirioLogo variant="full" className="h-6 sm:h-7 w-auto" />
          </button>
          <span className="hidden sm:inline-block truncate font-mono text-[11px] text-muted-foreground">
            / 404
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <BuyMeACoffeeModal />
          <ThemeToggle />
        </div>
      </header>

      {/* Conteúdo Principal: Passe Horizontal ("Prancheta") */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-8 py-4 w-full min-h-0 overflow-y-auto">
        <div className="animate-invite-reveal w-full max-w-[760px]">
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_12px_40px_-20px_rgba(0,0,0,0.16)]">
            <div className="grid grid-cols-1 md:grid-cols-12">
              {/* Coluna Esquerda: Diagnóstico 404 + Endereço */}
              <section className="flex flex-col justify-between gap-6 p-6 sm:p-8 md:col-span-7 md:border-r md:border-border/80">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-muted/40 text-foreground"
                      aria-hidden="true"
                    >
                      <Compass className="size-4" />
                    </span>
                    <span className="rounded-full border border-border bg-muted/50 px-2.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
                      HTTP 404
                    </span>
                  </div>

                  <h1 className="mt-5 text-2xl sm:text-[1.75rem] font-bold tracking-tight leading-[1.15] text-foreground">
                    {title}
                  </h1>
                  <p className="mt-2.5 text-xs sm:text-sm text-muted-foreground leading-relaxed">
                    {description}
                  </p>
                </div>

                {/* Endereço solicitado com cópia rápida */}
                <div className="border-t border-border/70 pt-5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    Endereço solicitado
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/35 px-3 py-2 font-mono text-xs">
                    <span className="truncate select-all text-foreground">{displayPath}</span>
                    <button
                      type="button"
                      onClick={handleCopyUrl}
                      title="Copiar link"
                      className="invite-cta inline-flex shrink-0 items-center gap-1 rounded border border-border/80 bg-background px-2 py-0.5 text-[10px] text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <Check className="size-3 text-emerald-500" />
                          <span className="text-emerald-600 dark:text-emerald-400">Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="size-3" />
                          <span>Copiar</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </section>

              {/* Coluna Direita: Recuperação e Quadros Recentes */}
              <section className="flex flex-col justify-between gap-5 bg-muted/20 p-6 sm:p-8 md:col-span-5">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    Para onde ir
                  </p>

                  <div className="mt-3 flex flex-col gap-2.5">
                    <Button
                      type="button"
                      onClick={() => navigate('/')}
                      className="invite-cta h-10 w-full justify-between px-3.5 text-xs font-semibold shadow-none"
                    >
                      <span>Voltar ao workspace</span>
                      <ArrowLeft className="size-3.5 shrink-0" />
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleCreateNewBoard}
                      disabled={isCreating}
                      className="invite-cta h-10 w-full justify-between bg-background px-3.5 text-xs font-medium shadow-none"
                    >
                      {isCreating ? (
                        <span className="mx-auto inline-flex items-center gap-2">
                          <Loader2 className="size-3.5 animate-spin text-muted-foreground" />
                          Criando quadro...
                        </span>
                      ) : (
                        <>
                          <span>Criar novo quadro</span>
                          <Plus className="size-3.5 shrink-0" />
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                {recentBoardIds.length > 0 ? (
                  <div className="border-t border-border/70 pt-4">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      Recentes
                    </p>
                    <div className="mt-2 flex flex-col gap-1.5">
                      {recentBoardIds.map((id) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => navigate(`/b/${id}`)}
                          className="invite-cta flex items-center justify-between rounded-lg border border-border/70 bg-background px-2.5 py-2 text-left text-xs hover:bg-muted/60 cursor-pointer"
                        >
                          <span className="truncate font-mono text-[11px] text-foreground">
                            /b/{id}
                          </span>
                          <ArrowRight className="invite-cta-arrow size-3 shrink-0 text-muted-foreground" />
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="border-t border-border/70 pt-4 text-[11px] text-muted-foreground leading-relaxed">
                    Dica: pressione{' '}
                    <kbd className="rounded border border-border bg-background px-1 py-0.5 font-mono text-[10px]">
                      ⌘K
                    </kbd>{' '}
                    no workspace para localizar qualquer quadro.
                  </p>
                )}
              </section>
            </div>
          </div>
        </div>
      </main>

      {/* Rodapé Oficial Mirio */}
      <Footer contextText="ERRO 404 • COORDENADA INEXISTENTE" />
    </div>
  );
};

export default NotFoundPage;
