import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Loader2,
} from '@/components/ui/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { formatAuthError } from '@/utils/authErrors';

export interface AuthCardProps {
  onGoogleLogin?: () => Promise<void>;
  onGuestLogin: (name: string) => Promise<void>;
  isFirebaseConfigured?: boolean;
  eyebrow?: string;
  title?: string;
  description?: string;
  className?: string;
}

/**
 * Superfície limpa de autenticação do Mirio ("Atelier"):
 * sem caixa pesada — Google oficial (com preservação de User Gesture) + entrada
 * instantânea como convidado com CTA dinâmico e microfeedback tátil.
 */
export const AuthCard: React.FC<AuthCardProps> = ({
  onGoogleLogin,
  onGuestLogin,
  isFirebaseConfigured = false,
  eyebrow = 'Entrar no Mirio',
  title = 'Abra seu próximo quadro.',
  description = 'Entre com Google para salvar seus quadros na nuvem ou comece agora só com seu nome.',
  className,
}) => {
  const [guestName, setGuestName] = useState('');
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [loadingGuest, setLoadingGuest] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const trimmedGuest = guestName.trim();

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
    <div className={cn('w-full max-w-[340px]', className)}>
      <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
        {eyebrow}
      </p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground">
        {title}
      </h1>
      <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
        {description}
      </p>

      {errorMessage && (
        <div
          role="alert"
          className="animate-invite-alert mt-4 flex items-start gap-2 rounded-md border border-destructive/20 bg-destructive/10 p-2.5 text-xs text-destructive"
        >
          <AlertCircle className="size-4 shrink-0 mt-0.5" />
          <span className="leading-snug">{errorMessage}</span>
        </div>
      )}

      {/* Opção 1: Google */}
      <div className="mt-6 flex flex-col gap-2">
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
            htmlFor="guest-input"
            className="text-xs font-medium text-foreground"
          >
            Seu nome
          </label>
          <div className="relative">
            <Input
              id="guest-input"
              type="text"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Digite seu nome..."
              required
              maxLength={32}
              autoFocus
              className="h-10 bg-background pr-9 text-sm"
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
          disabled={!trimmedGuest || loadingGuest || loadingGoogle}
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
                {trimmedGuest ? `Entrar como ${trimmedGuest}` : 'Entrar no workspace'}
              </span>
              <ArrowRight className="invite-cta-arrow size-3.5 shrink-0" />
            </>
          )}
        </Button>
      </form>
    </div>
  );
};
