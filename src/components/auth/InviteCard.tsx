import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Clock,
  Layers,
  Loader2,
  MousePointer,
  ShieldCheck,
} from '@/components/ui/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { formatAuthError } from '@/utils/authErrors';

export interface InviteCardProps {
  onGoogleLogin?: () => Promise<void>;
  onGuestLogin: (name: string) => Promise<void>;
  isFirebaseConfigured?: boolean;
  /** ID do quadro compartilhado (ex: "k9m2px4a") */
  boardId?: string;
  /** Nome real do anfitrião (dono do quadro), quando disponível no snapshot público */
  hostName?: string;
  /** Título real do quadro compartilhado */
  boardTitle?: string;
  /** Timestamp da última atualização do snapshot público do convite */
  updatedAt?: number;
  className?: string;
}

function getInitials(name?: string | null, fallback?: string): string {
  const clean = name?.trim();
  if (clean) {
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return clean.slice(0, 2).toUpperCase();
  }
  return (fallback?.trim() || '?').charAt(0).toUpperCase();
}

function formatRelativeUpdate(updatedAt?: number): string | null {
  if (!updatedAt || !Number.isFinite(updatedAt)) return null;
  const diffMs = Math.max(0, Date.now() - updatedAt);
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return 'Atualizado agora';
  if (minutes < 60) return `Atualizado há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Atualizado há ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Atualizado ontem';
  if (days < 30) return `Atualizado há ${days} dias`;
  return null;
}

/**
 * Passe horizontal de convite ("Cartão"): duas colunas equilibradas sobre
 * papel arquitetural silencioso — contexto real do convite à esquerda e
 * porta de entrada (Google + convidado) à direita.
 */
export const InviteCard: React.FC<InviteCardProps> = ({
  onGoogleLogin,
  onGuestLogin,
  isFirebaseConfigured = false,
  boardId,
  hostName,
  boardTitle,
  updatedAt,
  className,
}) => {
  const [guestName, setGuestName] = useState('');
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [loadingGuest, setLoadingGuest] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const trimmedHost = hostName?.trim() || '';
  const trimmedTitle = boardTitle?.trim() || '';
  const trimmedGuest = guestName.trim();
  const hostInitials = getInitials(trimmedHost, boardId);
  const updatedLabel = formatRelativeUpdate(updatedAt);
  const boardAddress = `#b/${boardId || 'compartilhado'}`;

  const handleGoogle = () => {
    if (!onGoogleLogin || loadingGoogle || loadingGuest) return;
    setErrorMessage('');

    // Dispara a autenticação síncrona dentro do evento de clique para preservar
    // a ativação de usuário transitória (User Gesture) e evitar bloqueio de popup
    let authPromise: Promise<void>;
    try {
      authPromise = onGoogleLogin();
    } catch (err: unknown) {
      const message = formatAuthError(err);
      if (message) {
        setErrorMessage(message);
      }
      return;
    }

    setLoadingGoogle(true);
    authPromise
      .catch((err: unknown) => {
        const message = formatAuthError(err);
        if (message) {
          setErrorMessage(message);
        }
      })
      .finally(() => {
        setLoadingGoogle(false);
      });
  };

  const handleGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmedGuest || loadingGuest || loadingGoogle) return;
    setLoadingGuest(true);
    setErrorMessage('');
    try {
      await onGuestLogin(trimmedGuest);
    } catch (err: unknown) {
      const message = formatAuthError(err);
      setErrorMessage(message || 'Falha ao entrar como convidado.');
    } finally {
      setLoadingGuest(false);
    }
  };

  return (
    <div
      className={cn(
        'w-full max-w-[760px] overflow-hidden rounded-2xl border border-border bg-card shadow-[0_12px_40px_-20px_rgba(0,0,0,0.16)]',
        className
      )}
    >
      <div className="grid grid-cols-1 md:grid-cols-12">
        {/* Coluna Esquerda: Dossiê do Convite (apenas dados reais do snapshot público) */}
        <section className="flex flex-col justify-between gap-6 p-6 sm:p-8 md:col-span-7 md:border-r md:border-border/80">
          <div>
            {/* Identidade do anfitrião e status da sala */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className="flex size-7 shrink-0 items-center justify-center rounded-full bg-indigo-500 text-[11px] font-bold text-white"
                  aria-hidden="true"
                >
                  {hostInitials}
                </span>
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-xs font-semibold text-foreground">
                    {trimmedHost || 'Convite de quadro'}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {trimmedHost
                      ? 'te convidou para este quadro'
                      : 'Você recebeu acesso a esta sala'}
                  </p>
                </div>
              </div>

              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                <span className="size-1.5 rounded-full bg-emerald-500" />
                SALA ABERTA
              </span>
            </div>

            {/* Título editorial do quadro */}
            <h1 className="mt-6 break-words text-2xl sm:text-[1.75rem] font-bold tracking-tight leading-[1.15] text-foreground">
              {trimmedTitle || `Quadro ${boardAddress}`}
            </h1>

            {/* Metadados objetivos da sala */}
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
                <Layers className="size-3.5 text-muted-foreground/80 shrink-0" />
                {boardAddress}
              </span>
              {updatedLabel && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="size-3.5 text-muted-foreground/80 shrink-0" />
                  {updatedLabel}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="size-3.5 text-muted-foreground/80 shrink-0" />
                Colaboração em tempo real
              </span>
            </div>
          </div>

          {/* Rodapé do dossiê: quem chamou + prévia silenciosa do seu cursor */}
          <div className="border-t border-border/70 pt-5">
            <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
              <span>Presença na entrada</span>
              <span>{boardAddress}</span>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {trimmedHost && (
                <div className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-lg border border-border/80 bg-muted/40 px-2.5 py-1 text-xs text-foreground">
                  <span className="size-2 shrink-0 rounded-full bg-indigo-500" />
                  <span className="truncate font-medium">{trimmedHost}</span>
                  <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                    · anfitrião
                  </span>
                </div>
              )}

              <div className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-lg border border-border/70 bg-background px-2.5 py-1 text-xs text-muted-foreground">
                <MousePointer className="size-3 shrink-0 text-foreground/75" />
                <span className="truncate font-medium text-foreground">
                  {trimmedGuest || 'Você'}
                </span>
                <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                  · seu cursor
                </span>
              </div>
            </div>

            <p className="mt-2.5 text-xs text-muted-foreground leading-relaxed">
              {trimmedHost
                ? `Ao entrar, você cai direto no canvas compartilhado por ${trimmedHost} com post-its, desenhos e cursores ao vivo.`
                : 'Ao entrar, você cai direto no canvas compartilhado com post-its, desenhos e cursores ao vivo.'}
            </p>
          </div>
        </section>

        {/* Coluna Direita: A Porta (Google + Convidado) */}
        <section className="flex flex-col justify-center bg-muted/20 p-6 sm:p-8 md:col-span-5">
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            Entrar na sala
          </p>

          {errorMessage && (
            <div
              role="alert"
              className="animate-invite-alert mt-3 flex items-start gap-2 rounded-md border border-destructive/20 bg-destructive/10 p-2.5 text-xs text-destructive"
            >
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span className="leading-snug">{errorMessage}</span>
            </div>
          )}

          {/* Opção 1: Google */}
          <div className="mt-3 flex flex-col gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleGoogle}
              disabled={loadingGoogle || loadingGuest || !isFirebaseConfigured}
              className="invite-cta h-10 w-full gap-2.5 bg-background text-xs font-medium shadow-none"
            >
              {loadingGoogle ? (
                <>
                  <Loader2 className="size-4 animate-spin text-muted-foreground" />
                  <span>Conectando ao Google...</span>
                </>
              ) : (
                <>
                  <svg className="size-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                  <span>Continuar com Google</span>
                </>
              )}
            </Button>

            {!isFirebaseConfigured && (
              <div className="flex items-center justify-center rounded border border-border bg-muted/40 px-2 py-1 font-mono text-[11px] text-muted-foreground">
                Modo local ativo (Firebase não configurado)
              </div>
            )}
          </div>

          {/* Divisor */}
          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-border" />
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              ou convidado
            </span>
            <div className="h-px flex-1 bg-border" />
          </div>

          {/* Opção 2: Convidado */}
          <form onSubmit={handleGuest} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="invite-guest-input"
                className="text-xs font-medium text-foreground"
              >
                Seu nome na sala
              </label>

              <div className="relative">
                <Input
                  id="invite-guest-input"
                  type="text"
                  placeholder="Digite seu nome..."
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className="h-10 bg-background pr-9 text-sm"
                  required
                  maxLength={32}
                  autoFocus
                />
                <kbd
                  aria-hidden="true"
                  className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-border bg-muted/60 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground"
                >
                  ↵
                </kbd>
              </div>
            </div>

            <Button
              type="submit"
              disabled={loadingGuest || loadingGoogle || !trimmedGuest}
              className="invite-cta h-10 w-full justify-between px-3.5 text-xs font-semibold shadow-none"
            >
              {loadingGuest ? (
                <span className="mx-auto inline-flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin" />
                  Entrando...
                </span>
              ) : (
                <>
                  <span className="truncate">
                    {trimmedGuest ? `Entrar como ${trimmedGuest}` : 'Entrar na sala'}
                  </span>
                  <ArrowRight className="invite-cta-arrow size-3.5 shrink-0" />
                </>
              )}
            </Button>

            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Sem cadastro nem senha. Seu nome aparece apenas no cursor durante a sessão.
            </p>
          </form>
        </section>
      </div>
    </div>
  );
};
