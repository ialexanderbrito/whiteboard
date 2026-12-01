import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Loader2,
  RotateCw,
  ShieldAlert,
} from '@/components/ui/icons';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { MirioLogo } from '@/components/layout/MirioLogo';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { Footer } from '@/components/layout/Footer';
import type { Board, CurrentUser } from '@/types/board';
import { boardService, cleanBoardId } from '@/services/boardService';

interface WaitingRoomScreenProps {
  board: Board;
  currentUser: CurrentUser;
  onBackToDashboard: () => void;
}

const getInitials = (name?: string | null): string => {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.substring(0, 2).toUpperCase();
};

const formatCooldown = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

/**
 * Sala de Espera ("Antessala"): silêncio tipográfico sem caixa pesada sobre
 * papel arquitetural pontilhado — mantém a espera leve, transparente e em
 * conformidade estrita com LGPD (nunca expõe nome ou status do proprietário).
 */
export const WaitingRoomScreen: React.FC<WaitingRoomScreenProps> = ({
  board,
  currentUser,
  onBackToDashboard,
}) => {
  const currentRequest = board.joinRequests?.[currentUser.uid];
  const requestStatus = currentRequest?.status || 'pending';

  // Cooldown de re-tentativa quando rejeitado (120 segundos)
  const [cooldownRemaining, setCooldownRemaining] = useState<number>(() => {
    if (requestStatus === 'rejected' && currentRequest?.respondedAt) {
      const elapsed = Math.floor((Date.now() - currentRequest.respondedAt) / 1000);
      return Math.max(0, 120 - elapsed);
    }
    return 0;
  });

  const [isRetrying, setIsRetrying] = useState(false);
  const hasAutoRequestedRef = useRef(false);

  // Envia a solicitação de entrada automaticamente ao carregar a tela, caso ainda não exista
  useEffect(() => {
    if (!currentRequest && !hasAutoRequestedRef.current) {
      hasAutoRequestedRef.current = true;
      boardService.requestBoardAccess(board.id, currentUser).catch((err) => {
        console.warn('Falha ao registrar solicitação inicial na Sala de Espera:', err);
      });
    }
  }, [board.id, currentUser, currentRequest]);

  // Atualiza cooldown regressivo quando rejeitado
  useEffect(() => {
    if (requestStatus !== 'rejected') {
      return;
    }

    const calculateRemaining = () => {
      if (!currentRequest?.respondedAt) return 0;
      const elapsed = Math.floor((Date.now() - currentRequest.respondedAt) / 1000);
      return Math.max(0, 120 - elapsed);
    };

    const initialTimer = window.setTimeout(() => {
      setCooldownRemaining(calculateRemaining());
    }, 0);

    const timer = window.setInterval(() => {
      const left = calculateRemaining();
      setCooldownRemaining(left);
      if (left <= 0) {
        window.clearInterval(timer);
      }
    }, 1000);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
    };
  }, [requestStatus, currentRequest?.respondedAt]);

  const handleRetryRequest = async () => {
    if (cooldownRemaining > 0 || isRetrying) return;
    setIsRetrying(true);
    try {
      await boardService.requestBoardAccess(board.id, currentUser);
    } catch (err) {
      console.error('Erro ao reenviar solicitação:', err);
    } finally {
      setIsRetrying(false);
    }
  };

  const isRejected = requestStatus === 'rejected';
  const shortBoardId = cleanBoardId(board.id);

  return (
    <div className="relative h-screen h-[100dvh] w-full flex flex-col justify-between bg-background text-foreground overflow-hidden select-none selection:bg-foreground selection:text-background">
      {/* Papel Arquitetural Pontilhado Silencioso */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(#e4e4e7_1px,transparent_1px)] dark:bg-[radial-gradient(#27272a_1px,transparent_1px)] [background-size:24px_24px] opacity-55"
      />

      {/* Cabeçalho Minimalista */}
      <header className="relative z-10 flex h-12 w-full shrink-0 items-center justify-between px-4 sm:px-8">
        <button
          type="button"
          onClick={onBackToDashboard}
          className="invite-logo-btn flex items-center cursor-pointer"
          aria-label="Voltar ao workspace"
        >
          <MirioLogo variant="compact" className="h-6 w-auto" />
        </button>

        <ThemeToggle />
      </header>

      {/* Conteúdo Principal: Silêncio Tipográfico sem Caixa ("Antessala") */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-6 py-4 overflow-y-auto">
        <div className="animate-invite-reveal flex w-full max-w-[440px] flex-col items-center text-center">
          <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
            {isRejected ? 'Acesso negado' : 'Sala de espera'} · #b/{shortBoardId}
          </p>

          <h1 className="mt-3 text-3xl sm:text-[2rem] font-bold tracking-tight leading-[1.12] text-foreground">
            {isRejected ? 'Entrada não autorizada' : 'Aguardando aprovação'}
          </h1>

          <p className="mt-2.5 max-w-[360px] text-sm text-muted-foreground leading-relaxed">
            {isRejected
              ? 'Sua solicitação de acesso não foi aprovada pelo proprietário do quadro.'
              : 'Aguardando aprovação do proprietário ao quadro...'}
          </p>

          {/* Trilho linear silencioso enquanto aguarda, ou status de cooldown quando recusado */}
          <div className="mt-6 w-full max-w-[260px]">
            {!isRejected ? (
              <div
                aria-hidden="true"
                className="relative h-[2px] w-full overflow-hidden rounded-full bg-border/80"
              >
                <div className="animate-mirio-beam absolute inset-y-0 left-0 w-1/3 rounded-full bg-foreground" />
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 rounded-full border border-destructive/25 bg-destructive/10 px-3 py-1 text-xs text-destructive">
                <ShieldAlert className="size-3.5 shrink-0" />
                <span className="tabular-nums">
                  {cooldownRemaining > 0
                    ? `Libera nova tentativa em ${formatCooldown(cooldownRemaining)}`
                    : 'Liberado para tentar novamente'}
                </span>
              </div>
            )}
          </div>

          {/* Identidade inline apenas do visitante solicitante (LGPD) */}
          <div className="mt-7 inline-flex max-w-full items-center gap-2.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-left shadow-2xs">
            <Avatar className="size-6 shrink-0 border border-border/80">
              {currentUser.photoURL && (
                <AvatarImage src={currentUser.photoURL} alt={currentUser.displayName} />
              )}
              <AvatarFallback
                className="text-[10px] font-semibold text-white"
                style={{ backgroundColor: currentUser.color || '#3b82f6' }}
              >
                {getInitials(currentUser.displayName)}
              </AvatarFallback>
            </Avatar>
            <span className="truncate text-xs font-medium text-foreground max-w-[160px]">
              {currentUser.displayName}
            </span>
            <span className="truncate font-mono text-[10px] text-muted-foreground max-w-[150px]">
              · {currentUser.email || (currentUser.isAnonymous ? 'Convidado via link' : 'Usuário')}
            </span>
          </div>

          {/* Ações */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
            {isRejected && (
              <Button
                type="button"
                disabled={cooldownRemaining > 0 || isRetrying}
                onClick={handleRetryRequest}
                className="invite-cta h-9 gap-2 px-4 text-xs font-semibold shadow-none"
              >
                {isRetrying ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    <span>Reenviando...</span>
                  </>
                ) : (
                  <>
                    <RotateCw className="size-3.5" />
                    <span className="tabular-nums">
                      {cooldownRemaining > 0
                        ? `Tentar novamente em ${formatCooldown(cooldownRemaining)}`
                        : 'Pedir permissão novamente'}
                    </span>
                  </>
                )}
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              onClick={onBackToDashboard}
              className="invite-cta h-9 gap-2 bg-background px-4 text-xs font-medium shadow-none"
            >
              <ArrowLeft className="size-3.5" />
              <span>Voltar ao workspace</span>
            </Button>
          </div>
        </div>
      </main>

      {/* Rodapé Oficial Mirio */}
      <Footer contextText="SALA DE ESPERA • CONTROLE DE ACESSO" />
    </div>
  );
};
