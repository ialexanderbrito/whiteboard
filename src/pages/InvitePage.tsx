import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { InviteCard } from '@/components/auth/InviteCard';
import { MirioLogo } from '@/components/layout/MirioLogo';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { BuyMeACoffeeModal } from '@/components/layout/BuyMeACoffeeModal';
import { Footer } from '@/components/layout/Footer';
import { boardService, cleanBoardId, type BoardInviteSnapshot } from '../services/boardService';

/**
 * Tela de convite (rota /invite/:boardId): direção editorial silenciosa ("Cartão").
 * Um único passe horizontal centralizado sobre papel arquitetural pontilhado,
 * separando contexto real do convite à esquerda e porta de entrada à direita.
 */
export const InvitePage: React.FC = () => {
  const { boardId: rawBoardId } = useParams<{ boardId: string }>();
  const boardId = cleanBoardId(rawBoardId || '');
  const navigate = useNavigate();
  const { currentUser, isConfigured, signInWithGoogle, signInAsGuest } = useAuth();

  // Snapshot público do convite: nome real do anfitrião, título real e atualização
  // (coleção /invites/{boardId} — dados não sensíveis, leitura aberta por regra)
  const [invite, setInvite] = useState<BoardInviteSnapshot | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (boardId) {
      boardService
        .getInviteSnapshot(boardId)
        .then((snap) => {
          if (!cancelled) setInvite(snap);
        })
        .catch(() => {
          // Snapshot indisponível: a tela cai para o endereço #b/{boardId}
        });
    }
    return () => {
      cancelled = true;
    };
  }, [boardId]);

  // Já autenticado: vai direto para o quadro do convite (sem pedágio)
  useEffect(() => {
    document.title = invite?.title
      ? `${invite.title} — Convite Mirio`
      : 'Convite para o quadro - Mirio';
    if (currentUser && boardId) {
      navigate(`/b/${boardId}`, { replace: true });
    }
  }, [currentUser, boardId, invite?.title, navigate]);

  const handleGoogleLogin = () => {
    // Registra o destino ANTES do popup: o fluxo do Google retorna à raiz e o
    // redirect em sessionStorage leva o usuário direto para o quadro convidado
    if (boardId) {
      sessionStorage.setItem('mirio_auth_redirect', `/b/${boardId}`);
    }
    return signInWithGoogle();
  };

  const handleGuestLogin = async (name: string) => {
    await signInAsGuest(name);
    navigate(`/b/${boardId}`, { replace: true });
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
            / invite / {boardId || 'sala'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <BuyMeACoffeeModal />
          <ThemeToggle />
        </div>
      </header>

      {/* Conteúdo Principal: Passe Horizontal Centralizado */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-8 py-4 w-full min-h-0 overflow-y-auto">
        <div className="animate-invite-reveal w-full max-w-[760px]">
          <InviteCard
            boardId={boardId}
            hostName={invite?.ownerName}
            boardTitle={invite?.title}
            updatedAt={invite?.updatedAt}
            onGoogleLogin={handleGoogleLogin}
            onGuestLogin={handleGuestLogin}
            isFirebaseConfigured={isConfigured}
          />
        </div>
      </main>

      {/* Rodapé Oficial Mirio */}
      <Footer contextText="CONVITE • SALA EM TEMPO REAL" />
    </div>
  );
};
