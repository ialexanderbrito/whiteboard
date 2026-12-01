import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check, ExternalLink, ShieldCheck } from '@/components/ui/icons';
import { MirioLogo } from '@/components/layout/MirioLogo';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { BuyMeACoffeeModal } from '@/components/layout/BuyMeACoffeeModal';
import { Footer } from '@/components/layout/Footer';
import { cn } from '@/lib/utils';

interface PrivacyClause {
  number: string;
  id: string;
  title: string;
  paragraphs?: string[];
  bullets?: string[];
  link?: {
    before: string;
    label: string;
    href: string;
    after?: string;
  };
  callout?: {
    title: string;
    body: string;
  };
}

const GUARANTEES = [
  {
    label: 'Zero anúncios',
    detail: 'Não vendemos seus dados nem fazemos rastreamento publicitário.',
  },
  {
    label: 'Dados mínimos',
    detail: 'Só o necessário para autenticar e sincronizar seus quadros.',
  },
  {
    label: 'Sem cadastro obrigatório',
    detail: 'Convidados entram apenas com nome e ID anônimo de sessão.',
  },
] as const;

const CLAUSES: PrivacyClause[] = [
  {
    number: '01',
    id: 'dados',
    title: 'Dados que coletamos',
    paragraphs: [
      'Quando você entra com o Google, recebemos apenas o necessário para criar e manter sua sessão: identificador único da conta, nome exibido, endereço de e-mail e foto de perfil, quando disponibilizada pelo Google. Não recebemos sua senha.',
      'Se escolher entrar como convidado, tratamos o nome ou apelido informado e um identificador anônimo gerado pelo Firebase Authentication.',
      'Ao usar um quadro, tratamos o conteúdo que você cria ou altera, como textos, formas, desenhos, reações, votos, cursores e informações de colaboração.',
    ],
  },
  {
    number: '02',
    id: 'uso',
    title: 'Como usamos os dados',
    bullets: [
      'Autenticar sua identidade e manter sua sessão.',
      'Salvar, sincronizar e exibir quadros e ações dos participantes.',
      'Identificar autores e aplicar permissões do quadro.',
      'Proteger o serviço, diagnosticar falhas e manter sua segurança.',
      'Cumprir obrigações legais quando aplicável.',
    ],
  },
  {
    number: '03',
    id: 'terceiros',
    title: 'Serviços de terceiros',
    link: {
      before:
        'O Mirio usa o Google Sign-In e serviços do Firebase, fornecidos pela Google LLC, para autenticação, banco de dados e sincronização em tempo real. Esses serviços podem tratar dados conforme suas próprias políticas. Consulte a ',
      label: 'Política de Privacidade do Google',
      href: 'https://policies.google.com/privacy',
      after: '.',
    },
    callout: {
      title: 'Sem publicidade personalizada',
      body: 'Não vendemos seus dados pessoais e não os usamos para publicidade personalizada.',
    },
  },
  {
    number: '04',
    id: 'armazenamento',
    title: 'Cookies e armazenamento',
    paragraphs: [
      'Usamos cookies e armazenamento do navegador para manter a autenticação e preferências da interface, como tema e cor do cursor. O Firebase também pode usar armazenamento local e IndexedDB para manter a sessão e permitir o funcionamento offline ou com conexão instável. Apagar esses dados pode encerrar sua sessão e remover preferências locais.',
    ],
  },
  {
    number: '05',
    id: 'compartilhamento',
    title: 'Compartilhamento e retenção',
    paragraphs: [
      'Os dados são compartilhados com os provedores técnicos necessários para operar o Mirio, especialmente o Google/Firebase. O conteúdo de um quadro pode ser visto pelos participantes que receberam acesso. Mantemos os dados enquanto sua conta ou quadro estiverem ativos, ou pelo período necessário para cumprir obrigações legais e resolver disputas.',
    ],
  },
  {
    number: '06',
    id: 'direitos',
    title: 'Seus direitos',
    paragraphs: [
      'Você pode solicitar acesso, correção ou exclusão dos dados associados à sua conta, além de esclarecimentos sobre este tratamento. Também é possível sair da conta a qualquer momento pelo aplicativo. A exclusão de um quadro ou conta pode afetar a colaboração e não poderá ser desfeita.',
    ],
  },
  {
    number: '07',
    id: 'seguranca',
    title: 'Segurança',
    paragraphs: [
      'Adotamos controles de autenticação e regras de acesso do Firebase para proteger os dados. Nenhum serviço de internet é completamente livre de riscos; por isso, não compartilhe informações sensíveis nos quadros.',
    ],
  },
  {
    number: '08',
    id: 'contato',
    title: 'Alterações e contato',
    link: {
      before:
        'Podemos atualizar esta política para refletir mudanças no Mirio ou na legislação. Publicaremos a versão atualizada nesta página. Para dúvidas ou solicitações relacionadas à privacidade, abra uma solicitação no ',
      label: 'repositório oficial do Mirio',
      href: 'https://github.com/ialexanderbrito/whiteboard',
      after: '.',
    },
  },
];

/**
 * Política de Privacidade ("Manual"): documentação editorial com índice sticky
 * sincronizado com a rolagem, resumo executivo "Em 30 segundos" e leitura
 * confortável sobre papel arquitetural silencioso.
 */
export const PrivacyPage: React.FC = () => {
  const [activeId, setActiveId] = useState<string>(CLAUSES[0].id);

  useEffect(() => {
    document.title = 'Política de Privacidade - Mirio';
  }, []);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const elements = CLAUSES.map((c) => document.getElementById(c.id)).filter(
      (el): el is HTMLElement => el !== null
    );
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: '-80px 0px -65% 0px', threshold: 0 }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="relative flex min-h-screen flex-col bg-background text-foreground selection:bg-foreground selection:text-background">
      {/* Papel Arquitetural Pontilhado Silencioso */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(#e4e4e7_1px,transparent_1px)] dark:bg-[radial-gradient(#27272a_1px,transparent_1px)] [background-size:24px_24px] opacity-55"
      />

      {/* Cabeçalho Sticky Minimalista */}
      <header className="sticky top-0 z-20 flex h-12 w-full shrink-0 items-center justify-between border-b border-border/60 bg-background/85 px-4 sm:px-8 backdrop-blur-md">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/"
            className="invite-logo-btn flex shrink-0 items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-sm"
          >
            <MirioLogo variant="full" className="h-6 sm:h-7 w-auto" />
          </Link>
          <span className="hidden sm:inline-block truncate font-mono text-[11px] text-muted-foreground">
            / privacy
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            to="/"
            className="invite-cta inline-flex h-8 items-center gap-1.5 rounded-md border border-border/80 bg-background px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="size-3.5" />
            <span className="hidden sm:inline">Workspace</span>
          </Link>
          <BuyMeACoffeeModal />
          <ThemeToggle />
        </div>
      </header>

      {/* Conteúdo Principal: Índice Sticky + Coluna Editorial */}
      <main className="relative z-10 flex-1 px-4 sm:px-8 py-10 sm:py-14">
        <div className="mx-auto grid max-w-[980px] grid-cols-1 gap-10 md:grid-cols-[220px_minmax(0,1fr)] md:gap-14">
          {/* Índice lateral */}
          <nav
            aria-label="Índice da política"
            className="md:sticky md:top-20 md:h-fit"
          >
            <p className="mb-3 font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
              Nesta página
            </p>
            <ul className="flex gap-1.5 overflow-x-auto pb-2 md:block md:space-y-0.5 md:overflow-visible md:border-l md:border-border/80 custom-scrollbar-thin">
              {CLAUSES.map((clause) => {
                const active = activeId === clause.id;
                return (
                  <li key={clause.id} className="shrink-0">
                    <a
                      href={`#${clause.id}`}
                      onClick={() => setActiveId(clause.id)}
                      aria-current={active ? 'location' : undefined}
                      className={cn(
                        'privacy-toc-link block rounded-md border px-2.5 py-1.5 text-xs md:-ml-px md:rounded-none md:border-y-0 md:border-r-0 md:border-l-2 md:px-3.5 md:py-1.5',
                        active
                          ? 'border-foreground bg-muted/50 font-medium text-foreground md:bg-transparent'
                          : 'border-border/70 text-muted-foreground md:border-transparent'
                      )}
                    >
                      <span className="mr-1.5 font-mono text-[10px] opacity-65">
                        {clause.number}
                      </span>
                      {clause.title}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Artigo Principal */}
          <article className="animate-invite-reveal min-w-0">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                <span className="size-1.5 rounded-full bg-emerald-500" />
                Política vigente
              </span>
              <span aria-hidden="true">·</span>
              <span>Atualizada em 09 nov 2026</span>
              <span aria-hidden="true">·</span>
              <span>Leitura de 4 min</span>
            </div>

            <h1 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-foreground leading-[1.12]">
              Política de Privacidade
            </h1>

            <p className="mt-3 text-sm sm:text-base leading-relaxed text-muted-foreground">
              Esta política explica, sem juridiquês desnecessário, quais dados o Mirio trata para manter sua colaboração visual segura e em tempo real.
            </p>

            {/* Resumo executivo "Em 30 segundos" */}
            <div className="mt-7 rounded-xl border border-border bg-card p-5">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Em 30 segundos
              </p>
              <ul className="mt-3 space-y-2">
                {GUARANTEES.map((g) => (
                  <li
                    key={g.label}
                    className="flex items-start gap-2.5 text-xs text-muted-foreground leading-relaxed"
                  >
                    <Check className="mt-0.5 size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>
                      <strong className="font-semibold text-foreground">{g.label}:</strong>{' '}
                      {g.detail}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Cláusulas numeradas */}
            <div className="mt-10 divide-y divide-border/80">
              {CLAUSES.map((clause) => (
                <section
                  key={clause.id}
                  id={clause.id}
                  className="scroll-mt-20 py-7 first:pt-2"
                >
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-mono text-[11px] font-semibold text-muted-foreground">
                      {clause.number}
                    </span>
                    <h2 className="text-lg font-semibold tracking-tight text-foreground">
                      {clause.title}
                    </h2>
                  </div>

                  <div className="mt-3 space-y-3 text-sm leading-7 text-muted-foreground">
                    {clause.paragraphs?.map((p) => (
                      <p key={p}>{p}</p>
                    ))}

                    {clause.bullets && (
                      <ul className="space-y-2">
                        {clause.bullets.map((b) => (
                          <li key={b} className="flex items-start gap-2.5">
                            <Check className="mt-1.5 size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {clause.link && (
                      <p>
                        {clause.link.before}
                        <a
                          href={clause.link.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="invite-link-hover inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-4"
                        >
                          {clause.link.label}
                          <ExternalLink className="size-3" />
                        </a>
                        {clause.link.after}
                      </p>
                    )}

                    {clause.callout && (
                      <div className="mt-4 flex items-start gap-3 rounded-lg border border-border bg-muted/30 p-3.5">
                        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <div>
                          <p className="text-xs font-semibold text-foreground">
                            {clause.callout.title}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {clause.callout.body}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              ))}
            </div>
          </article>
        </div>
      </main>

      {/* Rodapé Oficial Mirio */}
      <Footer variant="flow" contextText="DOCUMENTO PÚBLICO • VERSÃO 1.0" />
    </div>
  );
};

export default PrivacyPage;
