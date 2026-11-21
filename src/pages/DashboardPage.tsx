import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Plus, 
  Trash2, 
  Share2, 
  ExternalLink, 
  LogOut, 
  Clock, 
  Check, 
  Search,
  Layers,
  LayoutGrid,
  List,
  MoreHorizontal,
  UserPen,
  Palette,
  Pencil,
  Lock,
  KeyRound,
  Users,
  Star,
  CopyPlus,
  Upload,
  RotateCcw,
  SlidersHorizontal
} from '@/components/ui/icons';
import { useAuth } from '../context/AuthContext';
import { boardService } from '../services/boardService';
import type { Board } from '../types/board';
import { Button } from '@/components/ui/button';
import { EditProfileModal } from '../components/whiteboard/EditProfileModal';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { BuyMeACoffeeModal } from '@/components/layout/BuyMeACoffeeModal';
import { MirioLogo } from '@/components/layout/MirioLogo';
import { Footer } from '@/components/layout/Footer';
import { BoardPasswordSettingsModal } from '@/components/whiteboard/BoardPasswordSettingsModal';
import { BoardPermissionsModal } from '@/components/whiteboard/BoardPermissionsModal';
import { 
  AdaptiveBoardSkeleton, 
  getAdaptiveSnapshot, 
  saveAdaptiveSnapshot 
} from '@/components/whiteboard/AdaptiveBoardSkeleton';
import { BoardCardPreview } from '@/components/whiteboard/BoardCardPreview';
import { QuickStartTemplatesStrip } from '@/components/whiteboard/QuickStartTemplatesStrip';
import { Skeleton } from '@/components/ui/skeleton';
import { cleanBoardId, type CreateBoardOptions } from '@/services/boardService';
import { elementService } from '@/services/elementService';
import { SPRINT_TEMPLATES, generateTemplateElements, type SprintTemplate } from '@/utils/sprintTemplates';
import type { CanvasElement } from '@/types/element';
import { isBoardOwner } from '@/utils/permissions';
import { CommandPalette } from '@/components/command/CommandPalette';
import { KeyboardShortcutsModal } from '@/components/whiteboard/KeyboardShortcutsModal';
import { useTheme } from '@/context/ThemeContext';
import { cn } from '@/lib/utils';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser, updateGuestProfile, isConfigured, logout } = useAuth();
  const { isDark, toggleTheme, resolvedTheme } = useTheme();
  const [boards, setBoards] = useState<Board[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | 'owned' | 'shared' | 'favorites' | 'trash'>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'alpha' | 'created'>('recent');
  const [prevFavUid, setPrevFavUid] = useState<string | undefined>(currentUser?.uid);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(() =>
    boardService.getFavoriteIds(currentUser?.uid || '')
  );
  if (currentUser?.uid !== prevFavUid) {
    setPrevFavUid(currentUser?.uid);
    setFavoriteIds(boardService.getFavoriteIds(currentUser?.uid || ''));
  }
  const [duplicatingBoardId, setDuplicatingBoardId] = useState<string | null>(null);
  const importBackupInputRef = React.useRef<HTMLInputElement | null>(null);

  // Carrega o estado adaptativo salvo da última interação (modo de visão e quantidade prévia de quadros)
  const initialAdaptive = getAdaptiveSnapshot(currentUser?.uid);
  const [viewMode, setViewMode] = useState<'grid' | 'table'>(initialAdaptive.viewMode);
  const [cachedBoardCount, setCachedBoardCount] = useState<number>(initialAdaptive.count);
  const [isLoading, setIsLoading] = useState(true);

  const [isCreating, setIsCreating] = useState(false);
  const [creatingTemplateId, setCreatingTemplateId] = useState<string | null>(null);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState(false);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [isCoffeeModalOpen, setIsCoffeeModalOpen] = useState(false);
  const isMac = typeof window !== 'undefined' && /Mac|iPod|iPhone|iPad/.test(navigator.platform);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Define o título da aba do navegador para o Dashboard
  useEffect(() => {
    document.title = 'Quadros de Ideias - Mirio';
  }, []);

  // Estado para exclusão com confirmação elegante do AlertDialog
  const [boardToDelete, setBoardToDelete] = useState<Board | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Estados para modais de configurações dedicados
  const [passwordModalBoard, setPasswordModalBoard] = useState<Board | null>(null);
  const [permissionsModalBoard, setPermissionsModalBoard] = useState<Board | null>(null);

  // Estados para edição inline do título
  const [inlineEditingBoardId, setInlineEditingBoardId] = useState<string | null>(null);
  const [inlineTitleValue, setInlineTitleValue] = useState('');

  const handleToggleViewMode = (mode: 'grid' | 'table') => {
    setViewMode(mode);
    saveAdaptiveSnapshot({ viewMode: mode }, currentUser?.uid);
  };

  useEffect(() => {
    if (!currentUser) return;
    const startTime = Date.now();
    const unsubscribe = boardService.subscribeBoards(currentUser, (list) => {
      // Suave tempo mínimo (250ms) para que o skeleton adaptativo transicione sem piscar
      const elapsed = Date.now() - startTime;
      const remaining = Math.max(0, 250 - elapsed);

      setTimeout(() => {
        setBoards(list);
        setIsLoading(false);
        if (list.length > 0) {
          setCachedBoardCount(list.length);
          saveAdaptiveSnapshot({ count: list.length, viewMode }, currentUser.uid);
        }
      }, remaining);
    });
    return () => unsubscribe();
  }, [currentUser, viewMode]);

  const handleConfirmCreateBoard = async (options: CreateBoardOptions) => {
    if (!currentUser || isCreating) return;
    setIsCreating(true);
    try {
      const boardId = await boardService.createBoard(options, currentUser);
      if (options.templateId) {
        const tmpl = SPRINT_TEMPLATES.find((t) => t.id === options.templateId);
        if (tmpl) {
          const generated = generateTemplateElements(
            tmpl,
            { x: 88, y: 88 },
            { uid: currentUser.uid, displayName: currentUser.displayName },
            1
          );
          const now = Date.now();
          const withIds: CanvasElement[] = generated.map((el, idx) => ({
            ...el,
            id: 'elem_' + Math.random().toString(36).substring(2, 11) + idx,
            updatedAt: now,
          }));
          await elementService.batchAddElements(boardId, withIds);
        }
      }
      navigate(options.templateId ? `/b/${boardId}?fit=1` : `/b/${boardId}`);
    } catch (e) {
      console.error('Erro ao criar quadro:', e);
    } finally {
      setIsCreating(false);
      setCreatingTemplateId(null);
    }
  };

  const handleCreateBlankBoard = async () => {
    if (!currentUser || isCreating) return;
    setCreatingTemplateId('blank');
    await handleConfirmCreateBoard({
      title: 'Quadro sem título',
      defaultPermission: 'edit',
    });
  };

  const handleQuickCreateFromTemplate = async (template: SprintTemplate) => {
    if (!currentUser || isCreating) return;
    setCreatingTemplateId(template.id);
    await handleConfirmCreateBoard({
      title: template.shortTitle || template.title,
      defaultPermission: 'edit',
      templateId: template.id,
    });
  };

  const handleConfirmDelete = async () => {
    if (!boardToDelete || !currentUser) return;
    const isOwner = isBoardOwner(boardToDelete, currentUser);

    setIsDeleting(true);
    const targetId = boardToDelete.id;

    // Atualização otimista imediata na interface
    setBoards((prev) => {
      const next = prev.filter((b) => b.id !== targetId);
      setCachedBoardCount(next.length);
      saveAdaptiveSnapshot({ count: next.length, viewMode }, currentUser?.uid);
      return next;
    });

    try {
      if (isOwner) {
        await boardService.deleteBoard(targetId);
      } else {
        await boardService.removeBoardFromUser(targetId, currentUser);
      }
      setBoardToDelete(null);
    } catch (err) {
      console.error('Erro ao excluir/remover quadro:', err);
      const b = await boardService.getBoard(targetId);
      if (b) {
        setBoards((prev) => [b, ...prev]);
      }
      alert('Não foi possível concluir esta operação. Verifique suas permissões.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleMoveToTrash = async (e: React.MouseEvent, board: Board) => {
    e.stopPropagation();
    if (!currentUser || !isBoardOwner(board, currentUser)) {
      setBoardToDelete(board);
      return;
    }
    const now = Date.now();
    setBoards((prev) =>
      prev.map((b) => (b.id === board.id ? { ...b, deletedAt: now, updatedAt: now } : b))
    );
    try {
      await boardService.moveBoardToTrash(board.id);
    } catch (err) {
      console.error('Erro ao mover quadro para a lixeira:', err);
      const fresh = await boardService.getBoard(board.id);
      if (fresh) {
        setBoards((prev) => prev.map((b) => (b.id === board.id ? fresh : b)));
      }
    }
  };

  const handleRestoreFromTrash = async (e: React.MouseEvent, board: Board) => {
    e.stopPropagation();
    const now = Date.now();
    setBoards((prev) =>
      prev.map((b) => (b.id === board.id ? { ...b, deletedAt: null, updatedAt: now } : b))
    );
    try {
      await boardService.restoreBoardFromTrash(board.id);
    } catch (err) {
      console.error('Erro ao restaurar quadro da lixeira:', err);
      const fresh = await boardService.getBoard(board.id);
      if (fresh) {
        setBoards((prev) => prev.map((b) => (b.id === board.id ? fresh : b)));
      }
    }
  };

  const handleToggleFavorite = (e: React.MouseEvent, rawBoardId: string) => {
    e.stopPropagation();
    if (!currentUser) return;
    boardService.toggleFavorite(rawBoardId, currentUser.uid);
    setFavoriteIds(boardService.getFavoriteIds(currentUser.uid));
  };

  const handleDuplicateBoard = async (e: React.MouseEvent, board: Board) => {
    e.stopPropagation();
    if (!currentUser || duplicatingBoardId) return;
    setDuplicatingBoardId(board.id);
    try {
      const clonedId = await boardService.duplicateBoard(board.id, currentUser);
      navigate(`/b/${clonedId}?fit=1`);
    } catch (err) {
      console.error('Erro ao duplicar quadro:', err);
      alert('Não foi possível duplicar este quadro.');
    } finally {
      setDuplicatingBoardId(null);
    }
  };

  const handleImportBackupChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !currentUser) return;
    setIsCreating(true);
    try {
      const rawText = await file.text();
      const parsed = JSON.parse(rawText);
      const { boardId } = await boardService.importBoardBackup(parsed, currentUser);
      navigate(`/b/${boardId}?fit=1`);
    } catch (err) {
      console.error('Erro ao importar backup JSON:', err);
      alert('Arquivo JSON inválido. Selecione um backup exportado pelo Mirio.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleCopyLink = (e: React.MouseEvent, rawBoardId: string) => {
    e.stopPropagation();
    const cleanId = cleanBoardId(rawBoardId);
    const themeParam = resolvedTheme === 'light' ? '?theme=light' : '';
    const url = `${window.location.origin}/b/${cleanId}${themeParam}`;
    navigator.clipboard.writeText(url);
    setCopiedId(rawBoardId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleStartRename = (e: React.MouseEvent, board: Board) => {
    e.stopPropagation();
    setInlineEditingBoardId(board.id);
    setInlineTitleValue(board.title);
  };

  const handleSaveRename = async (boardId: string) => {
    const trimmed = inlineTitleValue.trim();
    if (!trimmed) {
      setInlineEditingBoardId(null);
      return;
    }

    // Atualização otimista imediata
    setBoards((prev) =>
      prev.map((b) => (b.id === boardId ? { ...b, title: trimmed, updatedAt: Date.now() } : b))
    );
    setInlineEditingBoardId(null);

    try {
      await boardService.updateBoardTitle(boardId, trimmed);
    } catch (err) {
      console.error('Erro ao renomear quadro:', err);
      const fresh = await boardService.getBoard(boardId);
      if (fresh) {
        setBoards((prev) => prev.map((b) => (b.id === boardId ? fresh : b)));
      }
    }
  };

  const handleCancelRename = () => {
    setInlineEditingBoardId(null);
  };

  const handleUpdateBoardSettings = async (
    boardId: string,
    updates: Partial<Pick<Board, 'title' | 'defaultPermission' | 'collaborators' | 'collaboratorEmails' | 'members' | 'removedMemberIds' | 'waitingRoomEnabled' | 'joinRequests' | 'isPasswordProtected' | 'password'>>
  ) => {
    // Atualização otimista
    setBoards((prev) =>
      prev.map((b) => (b.id === boardId ? { ...b, ...updates, updatedAt: Date.now() } : b))
    );

    setPasswordModalBoard((prev) => (prev && prev.id === boardId ? { ...prev, ...updates } : prev));
    setPermissionsModalBoard((prev) => (prev && prev.id === boardId ? { ...prev, ...updates } : prev));

    try {
      await boardService.updateBoardSettings(boardId, updates);
    } catch (err) {
      console.error('Erro ao atualizar configurações do quadro:', err);
      const fresh = await boardService.getBoard(boardId);
      if (fresh) {
        setBoards((prev) => prev.map((b) => (b.id === boardId ? fresh : b)));
        setPasswordModalBoard((prev) => (prev && prev.id === boardId ? fresh : prev));
        setPermissionsModalBoard((prev) => (prev && prev.id === boardId ? fresh : prev));
      }
    }
  };

  const handleSavePasswordSettings = async (
    boardId: string,
    settings: { isPasswordProtected: boolean; password?: string }
  ) => {
    await handleUpdateBoardSettings(boardId, settings);
  };

  const trashedCount = boards.filter((b) => Boolean(b.deletedAt) && isBoardOwner(b, currentUser)).length;

  const filteredBoards = boards
    .filter((b) => {
      const isTrashed = Boolean(b.deletedAt);
      if (filterTab === 'trash') {
        if (!isTrashed || !isBoardOwner(b, currentUser)) return false;
      } else if (isTrashed) {
        return false;
      }

      const title = (b?.title || '').toLowerCase();
      const owner = (b?.ownerName || '').toLowerCase();
      const idStr = cleanBoardId(b?.id || '').toLowerCase();
      const query = (searchQuery || '').toLowerCase().trim();
      const matchesSearch = !query || title.includes(query) || owner.includes(query) || idStr.includes(query);
      if (!matchesSearch) return false;

      const isOwner = isBoardOwner(b, currentUser);
      const isFav = favoriteIds.has(cleanBoardId(b.id));
      if (filterTab === 'owned') return isOwner;
      if (filterTab === 'shared') return !isOwner;
      if (filterTab === 'favorites') return isFav;
      return true;
    })
    .sort((a, b) => {
      // Favoritos ganham prioridade sutil no topo na aba geral quando ambos ou um deles é favorito
      const aFav = favoriteIds.has(cleanBoardId(a.id)) ? 1 : 0;
      const bFav = favoriteIds.has(cleanBoardId(b.id)) ? 1 : 0;
      if (filterTab === 'all' && aFav !== bFav) return bFav - aFav;

      if (sortBy === 'alpha') {
        return (a.title || '').localeCompare(b.title || '', 'pt-BR');
      }
      if (sortBy === 'created') {
        return (b.createdAt || 0) - (a.createdAt || 0);
      }
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });

  const formatDate = (timestamp?: number) => {
    if (!timestamp) return 'Recente';
    try {
      return new Intl.DateTimeFormat('pt-BR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(new Date(timestamp));
    } catch {
      return new Date(timestamp).toLocaleDateString('pt-BR');
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col text-foreground selection:bg-foreground selection:text-background">
      {/* Barra de Navegação Superior do Dashboard (Estilo Linear / Vercel) */}
      <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 font-semibold tracking-tight text-foreground">
              <MirioLogo variant="full" className="h-6 w-auto" />
            </div>
            <span className="text-border">/</span>
            <span className="text-xs text-muted-foreground font-mono font-medium hidden sm:inline">Workspace</span>
          </div>

          <div className="flex items-center gap-2">
            {/* Botão Buy me a coffee */}
            <BuyMeACoffeeModal
              open={isCoffeeModalOpen}
              onOpenChange={setIsCoffeeModalOpen}
            />

            {/* Alternador de Tema Claro / Escuro */}
            <ThemeToggle />

            {/* Menu do Usuário */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="flex items-center gap-2 h-8 px-2 rounded-md hover:bg-muted"
                >
                  <Avatar className="size-6 text-[10px]">
                    {currentUser?.photoURL ? (
                      <AvatarImage
                        src={currentUser.photoURL}
                        alt={currentUser?.displayName || 'U'}
                        referrerPolicy="no-referrer"
                      />
                    ) : null}
                    <AvatarFallback
                      className="text-white font-medium"
                      style={{ backgroundColor: currentUser?.color || '#3b82f6' }}
                    >
                      {(currentUser?.displayName || 'U').charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  {currentUser ? (
                    <span className="text-xs font-medium text-foreground max-w-[100px] truncate hidden md:inline">
                      {currentUser.displayName}
                    </span>
                  ) : (
                    <Skeleton className="h-3 w-16 hidden md:inline-block rounded" />
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuLabel>
                  <div className="flex flex-col space-y-0.5">
                    <span className="text-xs font-semibold">{currentUser?.displayName}</span>
                    <span className="text-[11px] text-muted-foreground font-normal truncate">
                      {currentUser?.email || 'Usuário Convidado'}
                    </span>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => setIsEditProfileOpen(true)}
                  className="cursor-pointer gap-2 text-xs"
                >
                  {currentUser?.isAnonymous ? (
                    <>
                      <UserPen className="size-3.5 text-muted-foreground" />
                      <span>Trocar Nome de Convidado</span>
                    </>
                  ) : (
                    <>
                      <Palette className="size-3.5 text-muted-foreground" />
                      <span>Personalizar Cor do Cursor</span>
                    </>
                  )}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={logout}
                  className="text-destructive focus:bg-destructive/10 focus:text-destructive cursor-pointer gap-2 text-xs"
                >
                  <LogOut className="size-3.5" />
                  <span>Sair da conta</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* Banner Informativo Discreto de Demonstração se o Firebase não estiver configurado */}
      {!isConfigured && (
        <div className="border-b border-border bg-muted/40 py-2 px-6">
          <div className="max-w-7xl mx-auto flex items-center justify-between text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-amber-500 animate-pulse" />
              <span>Modo Local ativo: dados sincronizados nesta máquina. Para colaboração remota, configure o <code className="font-mono text-[11px] bg-muted px-1 py-0.5 rounded">.env</code>.</span>
            </span>
          </div>
        </div>
      )}

      {/* Conteúdo Principal do Workspace */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full flex flex-col">
        {/* Faixa de Início Rápido com Templates por Perfil ("Comece algo novo") */}
        <QuickStartTemplatesStrip
          userName={currentUser?.displayName}
          onCreateBlankBoard={handleCreateBlankBoard}
          onQuickCreateFromTemplate={handleQuickCreateFromTemplate}
          creatingTemplateId={creatingTemplateId}
          isCreating={isCreating}
        />

        {/* Cabeçalho da Seção com Layout Fluido e Mobile-First */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 pb-6 border-b border-border">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-foreground">
                Quadros de Ideias
              </h1>
              <Badge variant="secondary" className="text-xs font-mono min-w-6 flex items-center justify-center tabular-nums">
                {isLoading ? (
                  <Skeleton className="h-3 w-3.5 rounded-xs" />
                ) : (
                  boards.length
                )}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
              Espaço compartilhado para planejamento, retrospectivas ágeis e fluxos de trabalho.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto">
            {/* Busca */}
            <div className="relative flex-1 sm:w-64 sm:flex-initial">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground pointer-events-none" />
              <Input
                placeholder="Buscar quadro..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-16 h-10 sm:h-9 text-xs"
              />
              <button
                type="button"
                onClick={() => setIsCommandPaletteOpen(true)}
                className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1 px-1.5 py-0.5 rounded bg-muted/80 hover:bg-muted border border-border/80 text-[10px] font-mono font-bold text-muted-foreground hover:text-foreground transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] cursor-pointer select-none active:scale-[0.97]"
                title={`Abrir Paleta de Comandos (${isMac ? '⌘K' : 'Ctrl+K'})`}
              >
                {isMac ? '⌘K' : 'Ctrl+K'}
              </button>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-2">
              {/* Alternador de Visualização Grid / Tabela com Persistência Imediata */}
              <div 
                role="group" 
                aria-label="Modo de visualização dos quadros"
                className="flex items-center border border-border/80 rounded-lg p-0.5 bg-muted/40 shadow-2xs backdrop-blur-xs shrink-0 select-none h-10 sm:h-9"
              >
                <Button
                  variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
                  size="icon-sm"
                  onClick={() => handleToggleViewMode('grid')}
                  aria-pressed={viewMode === 'grid'}
                  className={cn(
                    "h-8.5 sm:h-7.5 w-auto sm:w-7.5 px-3 sm:px-0 gap-1.5 rounded-md active:scale-[0.97] transition-[background-color,color,box-shadow,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] cursor-pointer select-none",
                    viewMode === 'grid'
                      ? "bg-background text-foreground shadow-xs font-semibold dark:border dark:border-border/60"
                      : "text-muted-foreground hover:text-foreground hover:bg-background/40"
                  )}
                  title="Visualização em Grade"
                >
                  <LayoutGrid className="size-3.5 shrink-0" />
                  <span className="text-xs font-medium sm:hidden">Grade</span>
                </Button>
                <Button
                  variant={viewMode === 'table' ? 'secondary' : 'ghost'}
                  size="icon-sm"
                  onClick={() => handleToggleViewMode('table')}
                  aria-pressed={viewMode === 'table'}
                  className={cn(
                    "h-8.5 sm:h-7.5 w-auto sm:w-7.5 px-3 sm:px-0 gap-1.5 rounded-md active:scale-[0.97] transition-[background-color,color,box-shadow,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] cursor-pointer select-none",
                    viewMode === 'table'
                      ? "bg-background text-foreground shadow-xs font-semibold dark:border dark:border-border/60"
                      : "text-muted-foreground hover:text-foreground hover:bg-background/40"
                  )}
                  title="Visualização em Lista"
                >
                  <List className="size-3.5 shrink-0" />
                  <span className="text-xs font-medium sm:hidden">Lista</span>
                </Button>
              </div>

              {/* Importar Backup JSON */}
              <input
                ref={importBackupInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={handleImportBackupChange}
              />
              <Button
                type="button"
                variant="outline"
                disabled={isCreating}
                onClick={() => importBackupInputRef.current?.click()}
                className="gap-1.5 h-10 sm:h-9 px-3 text-xs font-medium shrink-0 active:scale-[0.97] transition-transform cursor-pointer"
                title="Importar backup de quadro (.json)"
              >
                <Upload className="size-3.5 shrink-0" />
                <span className="hidden md:inline">Importar JSON</span>
              </Button>

              {/* Botão Novo Quadro (Criação Instantânea em 1 Clique) */}
              <Button
                type="button"
                disabled={isCreating}
                onClick={handleCreateBlankBoard}
                className="gap-1.5 h-10 sm:h-9 px-3.5 text-xs font-medium shrink-0 shadow-xs active:scale-[0.97] transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] flex-1 sm:flex-initial cursor-pointer"
              >
                <Plus className="size-4 shrink-0" />
                <span className="truncate">{creatingTemplateId === 'blank' ? 'Criando...' : 'Novo Quadro'}</span>
              </Button>
            </div>
          </div>
        </div>

        {/* Barra de Filtros de Workspace e Ordenação */}
        {!isLoading && boards.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-muted/40 border border-border/70 text-xs">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'owned', label: 'Meus' },
                  { id: 'shared', label: 'Compartilhados' },
                  { id: 'favorites', label: 'Favoritos' },
                  { id: 'trash', label: trashedCount > 0 ? `Lixeira (${trashedCount})` : 'Lixeira' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterTab(tab.id)}
                  className={cn(
                    'px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer active:scale-[0.97]',
                    filterTab === tab.id
                      ? 'bg-background text-foreground shadow-2xs font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 px-2.5 text-xs gap-1.5 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <SlidersHorizontal className="size-3.5" />
                  <span>
                    {sortBy === 'recent'
                      ? 'Modificados recentemente'
                      : sortBy === 'alpha'
                      ? 'Ordem alfabética (A–Z)'
                      : 'Data de criação'}
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 text-xs">
                <DropdownMenuItem onClick={() => setSortBy('recent')} className="justify-between cursor-pointer">
                  <span>Modificados recentemente</span>
                  {sortBy === 'recent' && <Check className="size-3 text-primary" />}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setSortBy('alpha')} className="justify-between cursor-pointer">
                  <span>Ordem alfabética (A–Z)</span>
                  {sortBy === 'alpha' && <Check className="size-3 text-primary" />}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setSortBy('created')} className="justify-between cursor-pointer">
                  <span>Data de criação</span>
                  {sortBy === 'created' && <Check className="size-3 text-primary" />}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}

        {/* Lista / Grade de Quadros com Skeleton Adaptativo ao Último Estado da Tela */}
        {isLoading ? (
          <AdaptiveBoardSkeleton viewMode={viewMode} count={cachedBoardCount} />
        ) : boards.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-12 text-center max-w-md mx-auto my-auto bg-card/50">
            <div className="size-10 rounded-md border border-border bg-muted/60 flex items-center justify-center mx-auto mb-3 text-muted-foreground">
              <Layers className="size-5" />
            </div>
            <h3 className="text-sm font-semibold text-foreground mb-1">Nenhum quadro ainda</h3>
            <p className="text-xs text-muted-foreground mb-4 leading-relaxed">
              Crie seu primeiro quadro colaborativo para começar a organizar sprints, desenhar e brainstormar com a equipe.
            </p>
            <Button
              type="button"
              disabled={isCreating}
              onClick={handleCreateBlankBoard}
              className="gap-1.5 h-8 text-xs font-medium active:scale-[0.97] cursor-pointer"
            >
              <Plus className="size-3.5" />
              <span>Criar Primeiro Quadro</span>
            </Button>
          </div>
        ) : filteredBoards.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            <Search className="size-8 mx-auto mb-2 opacity-30" />
            <p className="text-xs">Nenhum quadro encontrado com o termo "{searchQuery}".</p>
            <Button
              variant="link"
              size="sm"
              onClick={() => setSearchQuery('')}
              className="mt-1 text-xs"
            >
              Limpar busca
            </Button>
          </div>
        ) : viewMode === 'grid' ? (
          /* Visualização em Grade Arquitetônica com Mini-Mapa em Tempo Real e Composições Táteis */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
            {filteredBoards.map((b, idx) => {
              const isOwner = isBoardOwner(b, currentUser);
              const canManage = isOwner;
              const staggerDelay = `${Math.min(idx, 10) * 35}ms`;
              const ownerInitial = (b.ownerName || 'U').charAt(0).toUpperCase();

              return (
                <Card
                  key={b.id}
                  onClick={() => navigate(`/b/${cleanBoardId(b.id)}`)}
                  style={{ animationDelay: staggerDelay }}
                  className="group relative cursor-pointer border-border/80 bg-card hover:border-foreground/25 hover:shadow-md transition-[transform,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] [@media(hover:hover)_and_(pointer:fine)]:hover:-translate-y-0.5 active:scale-[0.99] flex flex-col justify-between overflow-hidden animate-in fade-in duration-200"
                >
                  {/* Visual Header do Card (Mini-Mapa SVG Real ou Composição Arquitetônica Viva) */}
                  <div className="relative">
                    <BoardCardPreview board={b} />

                    {/* Botão Favorito (Estrela) e Menu de Ações (Proprietários e Convidados) */}
                    <div className="absolute top-2.5 left-2.5 z-10">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={(e) => handleToggleFavorite(e, b.id)}
                        className={cn(
                          'size-7 rounded-md bg-background/85 backdrop-blur-xs border border-border/50 shadow-2xs active:scale-[0.95] cursor-pointer transition-[opacity,transform,color]',
                          favoriteIds.has(cleanBoardId(b.id))
                            ? 'text-amber-500 opacity-100'
                            : 'text-muted-foreground hover:text-foreground opacity-100 [@media(hover:hover)_and_(pointer:fine)]:opacity-0 [@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-100'
                        )}
                        title={favoriteIds.has(cleanBoardId(b.id)) ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
                      >
                        <Star className="size-3.5" />
                      </Button>
                    </div>

                    <div className="absolute top-2.5 right-2.5 z-10">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="size-7 rounded-md bg-background/85 backdrop-blur-xs text-muted-foreground hover:text-foreground opacity-100 [@media(hover:hover)_and_(pointer:fine)]:opacity-0 [@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100 transition-[opacity,transform,color,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] border border-border/50 shadow-2xs active:scale-[0.97] cursor-pointer"
                            title="Mais opções do quadro"
                          >
                            <MoreHorizontal className="size-3.5" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          align="end"
                          className="w-52 origin-(--radix-dropdown-menu-content-transform-origin) animate-in fade-in zoom-in-95 duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]"
                        >
                          {canManage && (
                            <>
                              <DropdownMenuItem
                                onClick={(e) => handleStartRename(e, b)}
                                className="gap-2 text-xs cursor-pointer"
                              >
                                <Pencil className="size-3.5 text-muted-foreground" />
                                <span>Renomear</span>
                              </DropdownMenuItem>

                              <DropdownMenuItem
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPermissionsModalBoard(b);
                                }}
                                className="gap-2 text-xs cursor-pointer"
                              >
                                <Users className="size-3.5 text-muted-foreground" />
                                <span>Permissões de Acesso</span>
                              </DropdownMenuItem>

                              <DropdownMenuItem
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPasswordModalBoard(b);
                                }}
                                className="gap-2 text-xs cursor-pointer"
                              >
                                <KeyRound className="size-3.5 text-muted-foreground" />
                                <span>Proteção por Senha</span>
                                {b.isPasswordProtected && (
                                  <span className="ml-auto flex items-center gap-1 text-[10px] text-amber-500 font-medium">
                                    <Lock className="size-2.5" />
                                    Ativa
                                  </span>
                                )}
                              </DropdownMenuItem>

                              <DropdownMenuSeparator />
                            </>
                          )}

                          <DropdownMenuItem
                            onClick={(e) => handleToggleFavorite(e, b.id)}
                            className="gap-2 text-xs cursor-pointer"
                          >
                            <Star className="size-3.5 text-muted-foreground" />
                            <span>
                              {favoriteIds.has(cleanBoardId(b.id)) ? 'Remover favorito' : 'Favoritar quadro'}
                            </span>
                          </DropdownMenuItem>

                          <DropdownMenuItem
                            onClick={(e) => handleDuplicateBoard(e, b)}
                            disabled={duplicatingBoardId === b.id}
                            className="gap-2 text-xs cursor-pointer"
                          >
                            <CopyPlus className="size-3.5 text-muted-foreground" />
                            <span>{duplicatingBoardId === b.id ? 'Duplicando...' : 'Duplicar quadro'}</span>
                          </DropdownMenuItem>

                          <DropdownMenuItem
                            onClick={(e) => handleCopyLink(e, b.id)}
                            className="gap-2 text-xs cursor-pointer"
                          >
                            {copiedId === b.id ? (
                              <>
                                <Check className="size-3.5 text-emerald-500" />
                                <span className="text-emerald-500 font-medium">Link copiado!</span>
                              </>
                            ) : (
                              <>
                                <Share2 className="size-3.5 text-muted-foreground" />
                                <span>Copiar link</span>
                              </>
                            )}
                          </DropdownMenuItem>

                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/b/${cleanBoardId(b.id)}`);
                            }}
                            className="gap-2 text-xs cursor-pointer"
                          >
                            <ExternalLink className="size-3.5 text-muted-foreground" />
                            <span>Abrir quadro</span>
                          </DropdownMenuItem>

                          <DropdownMenuSeparator />

                          {b.deletedAt ? (
                            <>
                              <DropdownMenuItem
                                onClick={(e) => handleRestoreFromTrash(e, b)}
                                className="gap-2 text-xs cursor-pointer text-emerald-600 dark:text-emerald-400"
                              >
                                <RotateCcw className="size-3.5" />
                                <span>Restaurar quadro</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setBoardToDelete(b);
                                }}
                                className="text-destructive focus:bg-destructive/10 focus:text-destructive gap-2 text-xs cursor-pointer"
                              >
                                <Trash2 className="size-3.5" />
                                <span>Excluir permanentemente</span>
                              </DropdownMenuItem>
                            </>
                          ) : (
                            <DropdownMenuItem
                              onClick={(e) =>
                                canManage ? handleMoveToTrash(e, b) : (e.stopPropagation(), setBoardToDelete(b))
                              }
                              className="text-destructive focus:bg-destructive/10 focus:text-destructive gap-2 text-xs cursor-pointer"
                            >
                              <Trash2 className="size-3.5" />
                              <span>{canManage ? 'Mover para a lixeira' : 'Remover da lista'}</span>
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>

                  {/* Conteúdo do Card */}
                  <CardContent className="p-3.5 sm:p-4 flex flex-col justify-between gap-3 flex-1">
                    <div>
                      {inlineEditingBoardId === b.id ? (
                        <div 
                          className="flex items-center gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Input
                            type="text"
                            value={inlineTitleValue}
                            onChange={(e) => setInlineTitleValue(e.target.value)}
                            autoFocus
                            onFocus={(e) => e.target.select()}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSaveRename(b.id);
                              } else if (e.key === 'Escape') {
                                e.preventDefault();
                                handleCancelRename();
                              }
                            }}
                            onBlur={() => handleSaveRename(b.id)}
                            className="h-7 text-xs font-semibold px-2 py-0 border-primary focus-visible:ring-1"
                          />
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            onClick={() => handleSaveRename(b.id)}
                            className="size-7 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-500/10 shrink-0 active:scale-[0.97] transition-transform cursor-pointer"
                            title="Salvar nome"
                          >
                            <Check className="size-3.5" />
                          </Button>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-1.5">
                          <h4 className="text-xs sm:text-[13px] font-semibold text-foreground truncate group-hover:text-primary transition-colors flex-1">
                            {b.title}
                          </h4>
                          {b.isPasswordProtected && (
                            <span 
                              className="shrink-0 flex items-center text-amber-500 bg-amber-500/10 border border-amber-500/20 rounded p-0.5" 
                              title="Protegido por senha"
                            >
                              <Lock className="size-2.5" />
                            </span>
                          )}
                        </div>
                      )}
                      <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-1">
                        <Clock className="size-3 shrink-0" />
                        <span>{formatDate(b.updatedAt)}</span>
                        {b.defaultPermission === 'none' && (
                          <>
                            <span>•</span>
                            <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">Privado</span>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2.5 border-t border-border/50 text-[11px] text-muted-foreground">
                      <div className="flex items-center gap-1.5 min-w-0 pr-2">
                        <span
                          className="size-4 rounded-full bg-muted border border-border/80 text-[9px] font-semibold text-foreground/80 flex items-center justify-center shrink-0"
                          aria-hidden="true"
                        >
                          {ownerInitial}
                        </span>
                        <span className="truncate max-w-[105px]">{b.ownerName}</span>
                        {isOwner ? (
                          <Badge variant="outline" className="text-[9px] px-1 py-0 h-4 font-normal shrink-0">
                            Meu
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[9px] px-1 py-0 h-4 font-normal shrink-0">
                            Compartilhado
                          </Badge>
                        )}
                      </div>
                      {canManage ? (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={(e) => handleCopyLink(e, b.id)}
                          className="size-6 text-muted-foreground hover:text-foreground rounded active:scale-[0.95] transition-[color,background-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] cursor-pointer shrink-0"
                          title="Copiar link"
                        >
                          {copiedId === b.id ? (
                            <Check className="size-3 text-emerald-500" />
                          ) : (
                            <Share2 className="size-3" />
                          )}
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/b/${cleanBoardId(b.id)}`);
                          }}
                          className="h-6 px-2 text-[11px] gap-1 text-primary hover:text-primary hover:bg-primary/10 rounded font-medium active:scale-[0.97] transition-[color,background-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] cursor-pointer shrink-0"
                          title="Entrar no quadro"
                        >
                          <span>Entrar</span>
                          <ExternalLink className="size-2.5" />
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : (
          /* Visualização em Tabela shadcn */
          <div className="rounded-md border border-border bg-card overflow-hidden">
            <Table className="min-w-[540px] sm:min-w-full">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-[45%] text-xs font-medium">Nome do Quadro</TableHead>
                  <TableHead className="text-xs font-medium">Criador</TableHead>
                  <TableHead className="text-xs font-medium">Última Modificação</TableHead>
                  <TableHead className="text-right text-xs font-medium">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredBoards.map((b) => {
                  const isOwner = isBoardOwner(b, currentUser);
                  const canManage = isOwner;

                  return (
                    <TableRow
                      key={b.id}
                      onClick={() => navigate(`/b/${cleanBoardId(b.id)}`)}
                      className="cursor-pointer hover:bg-muted/50"
                    >
                      <TableCell className="font-medium text-xs">
                        <div className="flex items-center gap-2">
                          <div className="size-6 rounded border border-border bg-muted/60 flex items-center justify-center text-muted-foreground shrink-0">
                            <Layers className="size-3" />
                          </div>
                          {inlineEditingBoardId === b.id ? (
                            <div 
                              className="flex items-center gap-1.5 flex-1 max-w-sm"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Input
                                type="text"
                                value={inlineTitleValue}
                                onChange={(e) => setInlineTitleValue(e.target.value)}
                                autoFocus
                                onFocus={(e) => e.target.select()}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleSaveRename(b.id);
                                  } else if (e.key === 'Escape') {
                                    e.preventDefault();
                                    handleCancelRename();
                                  }
                                }}
                                onBlur={() => handleSaveRename(b.id)}
                                className="h-7 text-xs font-semibold px-2 py-0 border-primary focus-visible:ring-1"
                              />
                              <Button
                                type="button"
                                size="icon-sm"
                                variant="ghost"
                                onClick={() => handleSaveRename(b.id)}
                                className="size-7 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-500/10 shrink-0 active:scale-[0.97] transition-transform cursor-pointer"
                                title="Salvar nome"
                              >
                                <Check className="size-3.5" />
                              </Button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 truncate max-w-xs">
                              <span className="font-semibold text-foreground truncate">{b.title}</span>
                              {b.isPasswordProtected && (
                                <span 
                                  title="Protegido por senha" 
                                  className="text-amber-500 bg-amber-500/10 border border-amber-500/20 rounded p-0.5 shrink-0"
                                >
                                  <Lock className="size-2.5" />
                                </span>
                              )}
                              {b.defaultPermission === 'none' && (
                                <Badge variant="outline" className="text-[9px] px-1 py-0 h-4 font-normal text-amber-600 dark:text-amber-400 border-amber-500/30">
                                  Privado
                                </Badge>
                              )}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        <div className="flex items-center gap-1.5">
                          <span>{b.ownerName}</span>
                          {isOwner ? (
                            <Badge variant="outline" className="text-[9px] px-1 py-0 h-4 font-normal">
                              Meu
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="text-[9px] px-1 py-0 h-4 font-normal">
                              Compartilhado
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDate(b.updatedAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={(e) => handleToggleFavorite(e, b.id)}
                            className={cn(
                              'size-7 rounded-md cursor-pointer active:scale-[0.95]',
                              favoriteIds.has(cleanBoardId(b.id))
                                ? 'text-amber-500'
                                : 'text-muted-foreground hover:text-foreground'
                            )}
                            title={favoriteIds.has(cleanBoardId(b.id)) ? 'Remover favorito' : 'Favoritar'}
                          >
                            <Star className="size-3.5" />
                          </Button>

                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                className="size-7 rounded-md text-muted-foreground hover:text-foreground active:scale-[0.97] transition-transform cursor-pointer"
                                title="Mais opções do quadro"
                              >
                                <MoreHorizontal className="size-3.5" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-52 animate-in zoom-in-95 duration-150">
                              {canManage && (
                                <>
                                  <DropdownMenuItem
                                    onClick={(e) => handleStartRename(e, b)}
                                    className="gap-2 text-xs cursor-pointer"
                                  >
                                    <Pencil className="size-3.5 text-muted-foreground" />
                                    <span>Renomear</span>
                                  </DropdownMenuItem>

                                  <DropdownMenuItem
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setPermissionsModalBoard(b);
                                    }}
                                    className="gap-2 text-xs cursor-pointer"
                                  >
                                    <Users className="size-3.5 text-muted-foreground" />
                                    <span>Permissões de Acesso</span>
                                  </DropdownMenuItem>

                                  <DropdownMenuItem
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setPasswordModalBoard(b);
                                    }}
                                    className="gap-2 text-xs cursor-pointer"
                                  >
                                    <KeyRound className="size-3.5 text-muted-foreground" />
                                    <span>Proteção por Senha</span>
                                    {b.isPasswordProtected && (
                                      <span className="ml-auto flex items-center gap-1 text-[10px] text-amber-500 font-medium">
                                        <Lock className="size-2.5" />
                                        Ativa
                                      </span>
                                    )}
                                  </DropdownMenuItem>

                                  <DropdownMenuSeparator />
                                </>
                              )}

                              <DropdownMenuItem
                                onClick={(e) => handleDuplicateBoard(e, b)}
                                disabled={duplicatingBoardId === b.id}
                                className="gap-2 text-xs cursor-pointer"
                              >
                                <CopyPlus className="size-3.5 text-muted-foreground" />
                                <span>{duplicatingBoardId === b.id ? 'Duplicando...' : 'Duplicar quadro'}</span>
                              </DropdownMenuItem>

                              <DropdownMenuItem
                                onClick={(e) => handleCopyLink(e, b.id)}
                                className="gap-2 text-xs cursor-pointer"
                              >
                                {copiedId === b.id ? (
                                  <>
                                    <Check className="size-3.5 text-emerald-500" />
                                    <span className="text-emerald-500 font-medium">Link copiado!</span>
                                  </>
                                ) : (
                                  <>
                                    <Share2 className="size-3.5 text-muted-foreground" />
                                    <span>Copiar link</span>
                                  </>
                                )}
                              </DropdownMenuItem>

                              <DropdownMenuSeparator />

                              {b.deletedAt ? (
                                <>
                                  <DropdownMenuItem
                                    onClick={(e) => handleRestoreFromTrash(e, b)}
                                    className="gap-2 text-xs cursor-pointer text-emerald-600 dark:text-emerald-400"
                                  >
                                    <RotateCcw className="size-3.5" />
                                    <span>Restaurar quadro</span>
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setBoardToDelete(b);
                                    }}
                                    className="text-destructive focus:bg-destructive/10 focus:text-destructive gap-2 text-xs cursor-pointer"
                                  >
                                    <Trash2 className="size-3.5" />
                                    <span>Excluir permanentemente</span>
                                  </DropdownMenuItem>
                                </>
                              ) : (
                                <DropdownMenuItem
                                  onClick={(e) =>
                                    canManage ? handleMoveToTrash(e, b) : (e.stopPropagation(), setBoardToDelete(b))
                                  }
                                  className="text-destructive focus:bg-destructive/10 focus:text-destructive gap-2 text-xs cursor-pointer"
                                >
                                  <Trash2 className="size-3.5" />
                                  <span>{canManage ? 'Mover para a lixeira' : 'Remover da lista'}</span>
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>

                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => navigate(`/b/${cleanBoardId(b.id)}`)}
                            className="h-7 px-2.5 text-xs gap-1 text-primary hover:text-primary hover:bg-primary/10 font-medium active:scale-[0.97] transition-transform cursor-pointer"
                            title="Entrar no quadro"
                          >
                            <span>Entrar</span>
                            <ExternalLink className="size-3" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </main>

      {/* Rodapé Oficial Mirio */}
      <Footer variant="flow" />

      {/* Diálogo de Confirmação de Exclusão ou Remoção */}
      <AlertDialog open={Boolean(boardToDelete)} onOpenChange={(open) => !open && setBoardToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isBoardOwner(boardToDelete, currentUser)
                ? 'Excluir quadro de ideias?'
                : 'Remover quadro da lista?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {isBoardOwner(boardToDelete, currentUser) ? (
                <>
                  Esta ação removerá permanentemente o quadro <strong>"{boardToDelete?.title}"</strong> e todos os seus elementos. Esta ação não poderá ser desfeita.
                </>
              ) : (
                <>
                  Deseja remover o quadro <strong>"{boardToDelete?.title}"</strong> da sua lista de acesso? O quadro original continuará intacto com o proprietário.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className={
                isBoardOwner(boardToDelete, currentUser)
                  ? 'bg-destructive hover:bg-destructive/90 text-destructive-foreground'
                  : ''
              }
            >
              {isDeleting
                ? 'Processando...'
                : boardToDelete?.ownerId === currentUser?.uid
                ? 'Sim, excluir quadro'
                : 'Sim, remover'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {/* Paleta de Comandos Global (Cmd+K / Ctrl+K) */}
      <CommandPalette
        open={isCommandPaletteOpen}
        onOpenChange={setIsCommandPaletteOpen}
        dashboardContext={{
          boards,
          isAnonymous: currentUser?.isAnonymous,
          onCreateBoard: handleCreateBlankBoard,
          onImportJSON: () => importBackupInputRef.current?.click(),
          onCreateFromTemplate: handleQuickCreateFromTemplate,
          onOpenEditProfile: () => setIsEditProfileOpen(true),
          onOpenCoffee: () => setIsCoffeeModalOpen(true),
          onOpenBoardPermissions: boards.some((b) => isBoardOwner(b, currentUser))
            ? (b) => {
                const target = isBoardOwner(b, currentUser)
                  ? b
                  : boards.find((item) => isBoardOwner(item, currentUser)) || null;
                setPermissionsModalBoard(target);
              }
            : undefined,
          onOpenBoardPassword: boards.some((b) => isBoardOwner(b, currentUser))
            ? (b) => {
                const target = isBoardOwner(b, currentUser)
                  ? b
                  : boards.find((item) => isBoardOwner(item, currentUser)) || null;
                setPasswordModalBoard(target);
              }
            : undefined,
          onToggleViewMode: () => {
            const next = viewMode === 'grid' ? 'table' : 'grid';
            handleToggleViewMode(next);
          },
          viewMode,
          onOpenShortcuts: () => setIsShortcutsModalOpen(true),
          onToggleTheme: toggleTheme,
          isDarkMode: isDark,
          onLogout: logout,
        }}
      />

      {/* Modal de Troca de Nome e Perfil (Convidado & Usuário) */}
      {currentUser && (
        <EditProfileModal
          open={isEditProfileOpen}
          onOpenChange={setIsEditProfileOpen}
          currentUser={currentUser}
          onSave={updateGuestProfile}
        />
      )}

      {/* Modal de Atalhos de Teclado */}
      <KeyboardShortcutsModal
        open={isShortcutsModalOpen}
        onOpenChange={setIsShortcutsModalOpen}
      />

      {/* Modal Focado de Proteção por Senha do Quadro */}
      <BoardPasswordSettingsModal
        open={Boolean(passwordModalBoard)}
        onOpenChange={(open) => !open && setPasswordModalBoard(null)}
        board={passwordModalBoard}
        onSavePasswordSettings={handleSavePasswordSettings}
      />

      {/* Modal Focado de Permissões de Acesso e Colaboradores */}
      {currentUser && (
        <BoardPermissionsModal
          open={Boolean(permissionsModalBoard)}
          onOpenChange={(open) => !open && setPermissionsModalBoard(null)}
          board={permissionsModalBoard}
          currentUser={currentUser}
          onUpdateBoardSettings={handleUpdateBoardSettings}
        />
      )}
    </div>
  );
};
