import React from 'react';
import { MirioLogo } from './MirioLogo';
import { ExternalLink, Code2 } from '@/components/ui/icons';
import { cn } from '@/lib/utils';

export interface FooterProps extends React.HTMLAttributes<HTMLElement> {
  contextText?: string;
  variant?: 'compact' | 'flow';
  className?: string;
}

export const Footer: React.FC<FooterProps> = ({
  contextText,
  variant = 'compact',
  className,
  ...props
}) => {
  return (
    <footer
      className={cn(
        'relative z-10 w-full shrink-0 border-t border-border/40 bg-background/80 backdrop-blur-md text-[11px] text-muted-foreground font-mono select-none transition-colors',
        variant === 'compact'
          ? 'h-11 sm:h-12 flex items-center px-4 sm:px-8'
          : 'py-4 px-4 sm:px-8 mt-auto',
        className
      )}
      {...props}
    >
      <div className="w-full max-w-7xl mx-auto flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap">
        {/* Lado Esquerdo: Identidade Visual e Status Operacional */}
        <div className="flex items-center gap-2.5 shrink-0">
          <a
            href="/"
            className="flex items-center gap-2 text-foreground font-semibold tracking-tight transition-opacity hover:opacity-80 active:scale-[0.97]"
            title="mirio — realtime collaborative whiteboard"
          >
            <MirioLogo variant="compact" className="h-4 w-auto" alt="mirio" />
            <span className="text-xs font-bold tracking-tight lowercase">mirio</span>
          </a>
          <span className="text-border/60 hidden xs:inline" aria-hidden="true">/</span>
          <span className="hidden xs:inline-flex items-center gap-1.5 text-[10.5px] text-muted-foreground">
            <span
              className="size-1.5 rounded-full bg-emerald-500 ring-2 ring-emerald-500/20 shadow-[0_0_8px_rgba(16,185,129,0.5)]"
              aria-hidden="true"
            />
            <span className="tracking-wide text-[10px] uppercase">realtime</span>
          </span>
        </div>

        {/* Centro: Assinatura de Design/Engenharia & Link Direto do Portfólio ialexanderbrito.dev */}
        <div className="flex items-center gap-1.5 text-[11px] shrink-0">
          <span className="text-muted-foreground/60 hidden md:inline font-sans">Feito por</span>
          <a
            href="https://ialexanderbrito.dev"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Portfólio de Alexander (ialexanderbrito.dev)"
            className="group inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-border/60 bg-muted/30 hover:bg-muted/70 hover:border-foreground/20 text-foreground/90 hover:text-foreground font-sans font-medium text-[11px] transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            title="Visite o portfólio oficial de Alexander — ialexanderbrito.dev"
          >
            <span className="tracking-tight">Alexander</span>
            <span className="text-muted-foreground/40 hidden sm:inline" aria-hidden="true">•</span>
            <span className="font-mono text-[10px] text-muted-foreground/80 group-hover:text-foreground transition-colors">
              ialexanderbrito.dev
            </span>
            <ExternalLink className="size-3 text-muted-foreground/60 group-hover:text-foreground group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-150 ease-out" />
          </a>
        </div>

        {/* Lado Direito: Ações Rápidas, Código Aberto e Contexto da Página */}
        <div className="flex items-center gap-3 shrink-0">
          <a
            href="https://github.com/ialexanderbrito/whiteboard"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1 text-[11px] hover:text-foreground transition-colors duration-150 uppercase tracking-wider active:scale-[0.97] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            title="Código-fonte oficial no GitHub"
          >
            <Code2 className="size-3 text-muted-foreground" />
            <span className="hidden md:inline">GITHUB</span>
          </a>

          <a
            href="/privacy"
            className="text-[11px] hover:text-foreground transition-colors duration-150 uppercase tracking-wider active:scale-[0.97] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            PRIVACIDADE
          </a>

          {contextText && (
            <span className="hidden lg:inline-flex items-center px-1.5 py-0.5 rounded border border-border/50 bg-muted/20 text-[9.5px] uppercase tracking-wider text-muted-foreground/70 select-none">
              {contextText}
            </span>
          )}
        </div>
      </div>
    </footer>
  );
};
