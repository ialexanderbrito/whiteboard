import React from 'react';
import { MirioLogo } from '@/components/layout/MirioLogo';
import { cn } from '@/lib/utils';

export interface LoadingScreenProps {
  /** Se deve ocupar a tela inteira com position fixed (padrão: true) */
  fullscreen?: boolean;
  /** Mensagem contextual de carregamento (opcional) */
  message?: string;
  /** Classes CSS adicionais */
  className?: string;
}

/**
 * LoadingScreen ("Monólito") — Tela de carregamento arquitetural silenciosa do Mirio.
 *
 * - 100% acelerado na GPU (apenas transform e opacity).
 * - Entrada contida em escala (0.985 -> 1) com var(--ease-out) sub-300ms.
 * - Trilho hairline de 2px com feixe linear contínuo (sem ruído decorativo).
 * - Redução de movimento suave (fade de opacidade, sem deslocamento).
 */
export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  fullscreen = true,
  message,
  className,
}) => {
  return (
    <div
      role="status"
      aria-label={message || 'Carregando...'}
      className={cn(
        'relative flex flex-col items-center justify-center bg-background text-foreground select-none overflow-hidden',
        fullscreen ? 'fixed inset-0 w-screen h-screen h-[100dvh] z-50' : 'w-full h-full min-h-[340px]',
        className
      )}
    >
      {/* Papel Arquitetural Pontilhado Silencioso */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(#e4e4e7_1px,transparent_1px)] dark:bg-[radial-gradient(#27272a_1px,transparent_1px)] [background-size:24px_24px] opacity-55"
      />

      {/* Emblema Central + Trilho Hairline Linear */}
      <div className="relative z-10 animate-mirio-entrance flex flex-col items-center justify-center gap-5">
        <MirioLogo variant="compact" className="h-8 w-auto object-contain select-none" />

        <div
          aria-hidden="true"
          className="relative h-[2px] w-44 rounded-full bg-border/80 overflow-hidden"
        >
          <div className="absolute inset-y-0 left-0 w-1/3 rounded-full bg-foreground animate-mirio-beam" />
        </div>

        {message && (
          <p className="font-mono text-[11px] tracking-tight text-muted-foreground select-none">
            {message}
          </p>
        )}
      </div>
    </div>
  );
};

export const PageLoader: React.FC<LoadingScreenProps> = (props) => (
  <LoadingScreen {...props} />
);
