import React, { useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback, Suspense, lazy } from 'react';
import Konva from 'konva';
import { useParams, useNavigate, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { boardService, cleanBoardId } from '../services/boardService';
import { elementService } from '../services/elementService';
import { presenceService } from '../services/presenceService';
import type { Board, UserPresence } from '../types/board';
import type { CanvasElement, ToolType } from '../types/element';
import type { SprintTemplate } from '../utils/sprintTemplates';
import { generateTemplateElements } from '../utils/sprintTemplates';
import { WhiteboardCanvas } from '../components/whiteboard/WhiteboardCanvas';
import { LayersPanel } from '../components/whiteboard/LayersPanel';
import { type GridType, type GridSize, DEFAULT_GRID_OPACITY } from '../components/whiteboard/CanvasGrid';
import { Toolbar } from '../components/whiteboard/Toolbar';
import { RemoteCursors } from '../components/whiteboard/RemoteCursors';
import { LaserTrailOverlay, type LaserPoint } from '../components/whiteboard/LaserTrailOverlay';
import { DEFAULT_LASER_COLOR, sanitizeLaserColor } from '../utils/laserGeometry.ts';
import { CursorChat } from '../components/whiteboard/CursorChat';
import { Navbar } from '../components/layout/Navbar';
import { FollowUserBanner } from '../components/whiteboard/FollowUserBanner';
import { BoardTimerWidget } from '../components/whiteboard/BoardTimerWidget';
import { timerService, sanitizeTimerState, type BoardTimerState } from '../services/timerService';
import { VotingSessionBar } from '../components/whiteboard/VotingSessionBar';
import { GlobalReactionsOverlay } from '../components/whiteboard/GlobalReactionsOverlay';
import { PresentationControlBar } from '../components/whiteboard/PresentationControlBar';
import { BoardPasswordLockModal } from '../components/whiteboard/BoardPasswordLockModal';
import { votingService, canEndVotingSession, type BoardVotingData, type VotingSessionConfig } from '../services/votingService';
import { playChimeSound } from '../utils/audioChime';
import { STICKY_COLORS } from '../utils/colors';
import { alignElements, type AlignmentType } from '../utils/alignment';
import {
  sortFramesSpatially,
  exportFullBoardToDataUrl,
  generateBoardSvgMarkup,
  exportBoardOrFramesToPdfBytes,
} from '../utils/boardExport';
import { setActiveStorageBoardId } from '../services/storageService';
import { MobileCollabDock } from '../components/whiteboard/MobileCollabDock';
import {
  createGroupUpdates,
  createUngroupUpdates,
  generateGroupId,
} from '../utils/grouping';
import { CanvasSearchBar } from '../components/whiteboard/CanvasSearchBar';
import { BoardMinimap } from '../components/whiteboard/BoardMinimap';
import { getNextZIndex } from '../utils/layerOrder';
import { getUserBoardPermission, isBoardOwner, shouldShowWaitingRoom } from '../utils/permissions';
import { verifyBoardPassword } from '../utils/security';
import { WaitingRoomScreen } from '../components/whiteboard/WaitingRoomScreen';
import { HostJoinRequestBanner } from '../components/whiteboard/HostJoinRequestBanner';
import { Button } from '@/components/ui/button';
import { Lock, Vote, Edit3 } from '@/components/ui/icons';
import { CommandPalette } from '../components/command/CommandPalette';
import { useTheme } from '../context/ThemeContext';
import { SprintTemplatesModal } from '../components/whiteboard/SprintTemplatesModal';
import { EditProfileModal } from '../components/whiteboard/EditProfileModal';
import { NotFoundPage } from './NotFoundPage';
import { LoadingScreen } from '../components/layout/LoadingScreen';
import { MobileReadOnlyDrawer } from '../components/whiteboard/MobileReadOnlyDrawer';
import { MobileBoardNavbar } from '../components/whiteboard/MobileBoardNavbar';
import { reactionService } from '../services/reactionService';
import {
  MIRIO_REACTION,
  isMirioReaction,
  isMirioReactionUnlocked,
  unlockMirioReaction,
  DITADOR_REACTION,
  isDitadorReaction,
  isDitadorReactionUnlocked,
  unlockDitadorReaction,
  BRIGADEIRO_REACTION,
  isBrigadeiroReaction,
  isBrigadeiroReactionUnlocked,
  unlockBrigadeiroReaction,
} from '../utils/mirioReaction';
import { publishCursorReadout } from '../utils/cursorReadout';
import { computeFitToContentViewport } from '../utils/viewport';
import { getElementWorldBounds } from '../utils/elementBounds';
import { normalizeTableData } from '../utils/tableAndKanban';
import { computeImageGridLayout } from '../utils/imageUpload';
import {
  diffElementsToPatch,
  applyPatchToState,
  shouldCoalescePatches,
  mergePatches,
  MAX_PATCHES,
  type UndoPatch,
} from '../utils/undoHistory';
import type { MediaInsertItem } from '../components/whiteboard/StickersModal';

// Modais pesados carregados sob demanda (Code-Splitting) para carregamento instantâneo do quadro
const StickersModal = lazy(() => import('../components/whiteboard/StickersModal').then(m => ({ default: m.StickersModal })));
const VotingLeaderboardModal = lazy(() => import('../components/whiteboard/VotingLeaderboardModal').then(m => ({ default: m.VotingLeaderboardModal })));
const VotingSetupModal = lazy(() => import('../components/whiteboard/VotingSetupModal').then(m => ({ default: m.VotingSetupModal })));
const KeyboardShortcutsModal = lazy(() => import('../components/whiteboard/KeyboardShortcutsModal').then(m => ({ default: m.KeyboardShortcutsModal })));

export const BoardPage: React.FC = () => {
  const { boardId: rawBoardId } = useParams<{ boardId: string }>();
  const boardId = (rawBoardId || '').replace(/^board_/, '');
  const navigate = useNavigate();

  // Redireciona links com o prefixo redundante "board_" (ex: /b/board_xyz -> /b/xyz) mantendo o estado
  useEffect(() => {
    if (rawBoardId && rawBoardId.startsWith('board_')) {
      navigate(`/b/${boardId}`, { replace: true });
    }
  }, [rawBoardId, boardId, navigate]);
  const { currentUser, loading: authLoading, updateGuestProfile, logout } = useAuth();

  const [board, setBoard] = useState<Board | null>(null);
  const [boardLoading, setBoardLoading] = useState<boolean>(() => Boolean(boardId));
  const [boardNotFound, setBoardNotFound] = useState<boolean>(() => !boardId);
  const [rawElements, setElements] = useState<CanvasElement[]>([]);
  const elements = useMemo(
    () =>
      rawElements.some(
        (el) =>
          el.type === 'table' &&
          (!Array.isArray(el.tableData) || !Array.isArray(el.tableData[0]))
      )
        ? rawElements.map((el) =>
            el.type === 'table' ? { ...el, tableData: normalizeTableData(el.tableData) } : el
          )
        : rawElements,
    [rawElements]
  );
  // Espelho síncrono da lista para callbacks estáveis (evita recriar handlers
  // e re-renderizar todos os itens a cada alteração de elemento).
  const elementsRef = useRef(elements);
  useLayoutEffect(() => {
    elementsRef.current = elements;
  }, [elements]);
  const [remoteUsers, setRemoteUsers] = useState<UserPresence[]>([]);
  const [currentTool, setCurrentTool] = useState<ToolType>('select');
  const [selectedColor, setSelectedColor] = useState(STICKY_COLORS[0].value);
  const [selectedElementIds, setSelectedElementIds] = useState<string[]>([]);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches
  );
  const [isMobileNoticeOpen, setIsMobileNoticeOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    const isMob = window.matchMedia('(max-width: 767px)').matches;
    if (!isMob) return false;
    const dismissedKey = boardId ? `mirio_mobile_notice_${boardId}` : 'mirio_mobile_notice';
    return sessionStorage.getItem(dismissedKey) !== '1';
  });
  const [mirioReactionUnlocked, setMirioReactionUnlocked] = useState(isMirioReactionUnlocked);
  const [ditadorReactionUnlocked, setDitadorReactionUnlocked] = useState(isDitadorReactionUnlocked);
  const [brigadeiroReactionUnlocked, setBrigadeiroReactionUnlocked] = useState(isBrigadeiroReactionUnlocked);

  useEffect(() => {
    const konamiCode = [
      'ArrowUp',
      'ArrowUp',
      'ArrowDown',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'ArrowLeft',
      'ArrowRight',
      'b',
      'a',
    ];
    let keyBuffer: string[] = [];

    const handleUnlockKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName || '')) {
        return;
      }

      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      keyBuffer = [...keyBuffer, key].slice(-Math.max(konamiCode.length, 12));
      const isSimpleCode = keyBuffer.slice(-5).join('') === 'mirio';
      const isDitadorCode = keyBuffer.slice(-7).join('') === 'ditador';
      const isBrigadeiroCode =
        keyBuffer.slice(-10).join('') === 'brigadeiro' ||
        keyBuffer.slice(-10).join('') === 'brisadeiro';
      const isKonamiCode =
        keyBuffer.length >= konamiCode.length &&
        keyBuffer.slice(-konamiCode.length).every((value, index) => value === konamiCode[index]);

      if (isSimpleCode || isKonamiCode) {
        unlockMirioReaction();
        setMirioReactionUnlocked(true);
        keyBuffer = [];
      } else if (isDitadorCode) {
        unlockDitadorReaction();
        setDitadorReactionUnlocked(true);
        keyBuffer = [];
      } else if (isBrigadeiroCode) {
        unlockBrigadeiroReaction();
        setBrigadeiroReactionUnlocked(true);
        keyBuffer = [];
      }
    };

    const handleUnlockedEvent = () => {
      setMirioReactionUnlocked(true);
      if (boardId && currentUser) {
        void reactionService.triggerReaction(boardId, MIRIO_REACTION, currentUser.displayName);
      }
    };

    const handleDitadorUnlockedEvent = () => {
      setDitadorReactionUnlocked(true);
      if (boardId && currentUser) {
        void reactionService.triggerReaction(boardId, DITADOR_REACTION, currentUser.displayName);
      }
    };

    const handleBrigadeiroUnlockedEvent = () => {
      setBrigadeiroReactionUnlocked(true);
      if (boardId && currentUser) {
        void reactionService.triggerReaction(boardId, BRIGADEIRO_REACTION, currentUser.displayName);
      }
    };

    window.addEventListener('keydown', handleUnlockKeyDown);
    window.addEventListener('mirio-reaction-unlocked', handleUnlockedEvent);
    window.addEventListener('ditador-reaction-unlocked', handleDitadorUnlockedEvent);
    window.addEventListener('brigadeiro-reaction-unlocked', handleBrigadeiroUnlockedEvent);
    return () => {
      window.removeEventListener('keydown', handleUnlockKeyDown);
      window.removeEventListener('mirio-reaction-unlocked', handleUnlockedEvent);
      window.removeEventListener('ditador-reaction-unlocked', handleDitadorUnlockedEvent);
      window.removeEventListener('brigadeiro-reaction-unlocked', handleBrigadeiroUnlockedEvent);
    };
  }, [boardId, currentUser]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 767px)');
    const handleViewportChange = (event: MediaQueryListEvent) => {
      setIsMobile(event.matches);
      if (!event.matches) {
        setIsMobileNoticeOpen(false);
      } else {
        const dismissedKey = boardId ? `mirio_mobile_notice_${boardId}` : 'mirio_mobile_notice';
        if (sessionStorage.getItem(dismissedKey) !== '1') {
          setIsMobileNoticeOpen(true);
        }
      }
    };
    mediaQuery.addEventListener('change', handleViewportChange);
    return () => mediaQuery.removeEventListener('change', handleViewportChange);
  }, [boardId]);

  const handleMobileNoticeOpenChange = useCallback(
    (nextOpen: boolean) => {
      setIsMobileNoticeOpen(nextOpen);
      if (!nextOpen && typeof sessionStorage !== 'undefined') {
        const dismissedKey = boardId ? `mirio_mobile_notice_${boardId}` : 'mirio_mobile_notice';
        sessionStorage.setItem(dismissedKey, '1');
      }
    },
    [boardId]
  );

  const handleOpenMobileGuide = useCallback(() => {
    setIsMobileNoticeOpen(true);
  }, []);

  // Configurações avançadas da caneta e desenho inteligente (persistido no localStorage)
  const [penMode, setPenMode] = useState<'pen' | 'highlighter' | 'eraser'>('pen');
  const [penStrokeWidth, setPenStrokeWidth] = useState<number>(4);
  const [smartDrawing, setSmartDrawing] = useState<boolean>(() => {
    const saved = localStorage.getItem('mirio_smart_drawing_enabled');
    return saved !== null ? saved !== 'false' : true;
  });

  const handleToggleSmartDrawing = useCallback((enabled?: boolean) => {
    setSmartDrawing((prev) => {
      const next = typeof enabled === 'boolean' ? enabled : !prev;
      localStorage.setItem('mirio_smart_drawing_enabled', String(next));
      return next;
    });
  }, []);
  const [eraserMode, setEraserMode] = useState<'whole' | 'partial'>('whole');
  const [eraserSize, setEraserSize] = useState<number>(22);

  // Histórico de Undo/Redo por usuário, baseado em patches por operação
  // (diff antes/depois por elemento) em vez de snapshots do quadro inteiro.
  // Vive apenas na sessão (morre no refresh) e o Ctrl+Z reverte somente as
  // operações locais, preservando edições alheias em campos não tocados.
  const historyRef = useRef<{ past: UndoPatch[]; future: UndoPatch[] }>({ past: [], future: [] });
  const pendingBeforeRef = useRef<CanvasElement[] | null>(null);
  const isLocalMutationRef = useRef<boolean>(false);
  const importJsonInputRef = useRef<HTMLInputElement | null>(null);
  const [historyMeta, setHistoryMeta] = useState({ canUndo: false, canRedo: false });

  // Registro das edições locais recentes: permite detectar quando outro usuário
  // sobrescreve (last-write-wins) um elemento que eu acabei de alterar, exibindo
  // um aviso discreto em vez de perda silenciosa.
  const myRecentEditsRef = useRef<Map<string, number>>(new Map());
  const [overwriteToast, setOverwriteToast] = useState<{ id: number; names: string[] } | null>(null);
  const overwriteToastTimerRef = useRef<number | null>(null);

  // Rastreia a posição atual do mouse sem provocar re-render desnecessário
  const currentMousePosRef = useRef<{ x: number; y: number }>({
    x: window.innerWidth / 2,
    y: window.innerHeight / 2,
  });

  useEffect(() => {
    if (isMobile) return;
    const handleMouseMove = (e: MouseEvent) => {
      currentMousePosRef.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [isMobile]);

  // Chat do Cursor Flutuante (Estilo Figma)
  const [isCursorChatOpen, setIsCursorChatOpen] = useState(false);
  const [mouseScreenPos, setMouseScreenPos] = useState<{ x: number; y: number }>({
    x: window.innerWidth / 2,
    y: window.innerHeight / 2,
  });
  const [myActiveMessage, setMyActiveMessage] = useState<string | null>(null);
  const messageTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Modal de Stickers, Emojis e GIFs
  const [isStickersModalOpen, setIsStickersModalOpen] = useState(false);
  // Modal de Ajuda & Atalhos de Teclado
  const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState(false);
  // Modal da Paleta de Comandos (Cmd+K / Spotlight)
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  // Modal de Edição de Perfil / Nome de Convidado
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  // Modal de Templates de Sprint (Disparado via Toolbar / Atalho S / Command Palette)
  const [isSprintTemplatesOpen, setIsSprintTemplatesOpen] = useState(false);
  // Modal de Compartilhamento e Permissões disparado via Navbar ou Command K
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  // Modal de Apoiar (PIX) disparado via Navbar ou Command K
  const [isCoffeeModalOpen, setIsCoffeeModalOpen] = useState(false);
  // Painel de Camadas (desktop)
  const [isLayersPanelOpen, setIsLayersPanelOpen] = useState(false);
  // Busca no Quadro (Ctrl+F), Minimapa Retrátil (M) e Modo Interativo Mobile
  const [isCanvasSearchOpen, setIsCanvasSearchOpen] = useState(false);
  const [mobileInteractActive, setMobileInteractActive] = useState(false);
  const [showMinimap, setShowMinimap] = useState<boolean>(() => {
    return localStorage.getItem('mirio_show_minimap') === 'true';
  });

  const handleToggleMinimap = useCallback((show?: boolean) => {
    setShowMinimap((prev) => {
      const next = typeof show === 'boolean' ? show : !prev;
      localStorage.setItem('mirio_show_minimap', String(next));
      return next;
    });
  }, []);

  const { isDark, toggleTheme, resolvedTheme } = useTheme();

  // Zoom e Posição do Canvas
  const [scale, setScale] = useState(1);
  const [stagePos, setStagePos] = useState({ x: 0, y: 0 });

  // Modo Seguir Usuário (Spectator Mode)
  const [followingUserId, setFollowingUserId] = useState<string | null>(null);
  const [followingUserName, setFollowingUserName] = useState<string>('');

  // Posicionamento da barra de ferramentas (persistido em localStorage)
  const [toolbarPosition, setToolbarPosition] = useState<'left' | 'bottom'>(() => {
    return (localStorage.getItem('mirio_toolbar_position') as 'left' | 'bottom') || 'left';
  });

  const handleChangeToolbarPosition = (pos: 'left' | 'bottom') => {
    setToolbarPosition(pos);
    localStorage.setItem('mirio_toolbar_position', pos);
  };

  // Configurações da grade do canvas (estilo, densidade e visibilidade com persistência no localStorage)
  const [showGrid, setShowGrid] = useState<boolean>(() => {
    const saved = localStorage.getItem('mirio_show_grid');
    return saved !== null ? saved !== 'false' : true;
  });
  const [gridType, setGridType] = useState<GridType>(() => {
    return (localStorage.getItem('mirio_grid_type') as GridType) || 'hybrid';
  });
  const [gridSize, setGridSize] = useState<GridSize>(() => {
    return (localStorage.getItem('mirio_grid_size') as GridSize) || 'medium';
  });
  const [gridOpacity, setGridOpacity] = useState<number>(() => {
    const saved = localStorage.getItem('mirio_grid_opacity');
    if (saved !== null) {
      const parsed = parseFloat(saved);
      if (!isNaN(parsed) && parsed >= 0.1 && parsed <= 1.0) {
        return parsed;
      }
    }
    return DEFAULT_GRID_OPACITY;
  });

  const handleToggleGrid = useCallback((show?: boolean) => {
    setShowGrid((prev) => {
      const next = typeof show === 'boolean' ? show : !prev;
      localStorage.setItem('mirio_show_grid', String(next));
      return next;
    });
  }, []);

  const handleChangeGridType = (type: GridType) => {
    setGridType(type);
    localStorage.setItem('mirio_grid_type', type);
  };

  // Configurações das Guias Inteligentes e Encaixe Magnético (Smart Guides)
  const [smartGuidesEnabled, setSmartGuidesEnabled] = useState<boolean>(() => {
    const saved = localStorage.getItem('mirio_smart_guides_enabled');
    return saved !== null ? saved !== 'false' : true;
  });

  const handleToggleSmartGuides = useCallback((enabled?: boolean) => {
    setSmartGuidesEnabled((prev) => {
      const next = typeof enabled === 'boolean' ? enabled : !prev;
      localStorage.setItem('mirio_smart_guides_enabled', String(next));
      return next;
    });
  }, []);

  const handleChangeGridSize = (size: GridSize) => {
    setGridSize(size);
    localStorage.setItem('mirio_grid_size', size);
  };

  const handleChangeGridOpacity = (opacity: number) => {
    const clamped = Math.max(0.1, Math.min(1.0, opacity));
    setGridOpacity(clamped);
    localStorage.setItem('mirio_grid_opacity', String(clamped));
  };

  // Configuração de exibição dos cursores remotos dos colegas (persistido em localStorage)
  const [showRemoteCursors, setShowRemoteCursors] = useState<boolean>(() => {
    const saved = localStorage.getItem('mirio_show_remote_cursors');
    return saved !== null ? saved !== 'false' : true;
  });

  const handleToggleRemoteCursors = (show?: boolean) => {
    setShowRemoteCursors((prev) => {
      const next = typeof show === 'boolean' ? show : !prev;
      localStorage.setItem('mirio_show_remote_cursors', String(next));
      return next;
    });
  };

  // Modo Apresentação em Tela Cheia
  const [isPresentationMode, setIsPresentationMode] = useState(false);
  const [currentFrameIndex, setCurrentFrameIndex] = useState(0);

  // Frames ordenados espacialmente (topo->base, esquerda->direita) para navegação previsível de slides
  const frames = React.useMemo(
    () => sortFramesSpatially(elements.filter((e) => e.type === 'frame')),
    [elements]
  );

  const handleEnterPresentation = () => {
    setIsPresentationMode(true);
    try {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      }
    } catch {}
  };

  const handleExitPresentation = () => {
    setIsPresentationMode(false);
    try {
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    } catch {}
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        setIsPresentationMode(false);
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const handleNavigateFrame = (index: number) => {
    const frame = frames[index];
    if (frame) {
      setCurrentFrameIndex(index);
      const fw = frame.width || 460;
      const fh = frame.height || 560;
      const scaleX = (window.innerWidth - 80) / fw;
      const scaleY = (window.innerHeight - 120) / fh;
      const targetScale = Math.max(0.2, Math.min(1.4, Math.min(scaleX, scaleY)));
      const targetX = (window.innerWidth - fw * targetScale) / 2 - frame.x * targetScale;
      const targetY = (window.innerHeight - fh * targetScale) / 2 - frame.y * targetScale;
      setStagePos({ x: Math.round(targetX), y: Math.round(targetY) });
      setScale(targetScale);
    }
  };

  const handleJumpToFrame = (frame: CanvasElement) => {
    const frameIndex = frames.findIndex((f) => f.id === frame.id);
    if (frameIndex !== -1) {
      handleNavigateFrame(frameIndex);
    }
  };

  const handleExportJSON = () => {
    if (!board) return;
    const data = JSON.stringify({ board, elements }, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(board.title || 'quadro').replace(/\s+/g, '_')}_backup.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPNG = () => {
    try {
      let dataUrl: string | null = null;
      if (typeof Konva !== 'undefined' && Konva.stages && Konva.stages.length > 0) {
        const stage = Konva.stages[0];
        dataUrl = exportFullBoardToDataUrl(stage, elementsRef.current, isDark);
      } else {
        const canvas = document.querySelector('.konvajs-content canvas') as HTMLCanvasElement | null;
        if (canvas) {
          dataUrl = canvas.toDataURL('image/png');
        }
      }

      if (!dataUrl) return;
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${(board?.title || 'quadro').replace(/\s+/g, '_')}_export.png`;
      a.click();
    } catch (err) {
      console.warn('Erro ao exportar canvas para PNG (imagem com restrição de CORS no navegador):', err);
      try {
        const canvas = document.querySelector('.konvajs-content canvas') as HTMLCanvasElement | null;
        if (canvas) {
          const a = document.createElement('a');
          a.href = canvas.toDataURL('image/png');
          a.download = `${(board?.title || 'quadro').replace(/\s+/g, '_')}_export.png`;
          a.click();
        }
      } catch {}
    }
  };

  const handleExportSVG = () => {
    if (!board) return;
    const svg = generateBoardSvgMarkup(elementsRef.current, board.title || 'Mirio', isDark);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(board.title || 'quadro').replace(/\s+/g, '_')}_export.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPDF = () => {
    if (!board) return;
    if (typeof Konva === 'undefined' || !Konva.stages || Konva.stages.length === 0) return;
    const stage = Konva.stages[0];
    const pdfBytes = exportBoardOrFramesToPdfBytes(stage, elementsRef.current, isDark);
    if (!pdfBytes) return;
    const blob = new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(board.title || 'quadro').replace(/\s+/g, '_')}_slides.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleStartTimerQuick = (seconds: number) => {
    if (!boardId) return;
    const name = currentUser?.displayName || 'Participante';
    setIsTimerOpen(true);
    timerService.startTimer(boardId, seconds, seconds, name);
  };

  const handleCopyShareLink = async () => {
    try {
      const cleanId = (boardId || '').replace(/^board_/, '');
      const themeParam = resolvedTheme === 'light' ? '?theme=light' : '';
      const shareUrl = cleanId
        ? `${window.location.origin}/b/${cleanId}${themeParam}`
        : window.location.href;
      await navigator.clipboard.writeText(shareUrl);
    } catch {}
  };

  // Atualização em tempo real do perfil/nome do convidado
  const handleSaveProfile = async (newName: string, newColor: string, newPhotoURL?: string | null) => {
    await updateGuestProfile(newName, newColor, newPhotoURL);
    if (presenceControls.current) {
      presenceControls.current.updateProfile(newName, newColor, newPhotoURL);
    }
  };

  // Proteção por Senha do Quadro
  const [isUnlocked, setIsUnlocked] = useState(() => {
    if (!boardId || typeof sessionStorage === 'undefined') return false;
    return sessionStorage.getItem(`mirio_unlocked_${boardId}`) === 'true';
  });

  const isPasswordRequired = Boolean(
    board?.isPasswordProtected &&
    board.password &&
    currentUser &&
    board.ownerId !== currentUser.uid &&
    !isUnlocked
  );

  const isOwner = isBoardOwner(board, currentUser);
  const isWaitingInRoom = shouldShowWaitingRoom(board, currentUser, isUnlocked);
  const boardPermission = getUserBoardPermission(board, currentUser, isUnlocked);
  const canMobileEdit = isOwner || boardPermission === 'edit';
  const canMobileComment = boardPermission === 'comment';
  const isCommentOnly = !isOwner && boardPermission === 'comment';
  const isReadOnly =
    (isMobile ? !mobileInteractActive || (!canMobileEdit && !canMobileComment) : false) ||
    (!isOwner && boardPermission === 'view');
  const hasNoAccess = !isOwner && (boardPermission === 'none' || isWaitingInRoom || isPasswordRequired) && !isUnlocked;
  const isAccessBlocked = isPasswordRequired || isWaitingInRoom || hasNoAccess;

  const handleUnlockPassword = async (passwordEntered: string): Promise<boolean> => {
    const isMatch = await verifyBoardPassword(passwordEntered, board?.password, boardId);
    if (isMatch) {
      setIsUnlocked(true);
      if (boardId) {
        sessionStorage.setItem(`mirio_unlocked_${boardId}`, 'true');
      }
      return true;
    }
    return false;
  };

  // Timer Colaborativo Sincronizado
  const [isTimerOpen, setIsTimerOpen] = useState(false);
  const [timerState, setTimerState] = useState<BoardTimerState | null>(null);

  useEffect(() => {
    if (!boardId || !currentUser || isAccessBlocked) return;
    const unsubscribe = timerService.subscribeTimer(boardId, (state) => {
      setTimerState(state);
    });
    return unsubscribe;
  }, [boardId, currentUser, isAccessBlocked]);

  const handleToggleTimer = () => {
    const isCurrentlyActive = isTimerOpen || Boolean(timerState?.isOpenForEveryone) || Boolean(timerState?.isRunning);
    const name = currentUser?.displayName || 'Participante';
    if (isCurrentlyActive) {
      setIsTimerOpen(false);
      timerService.closeTimer(boardId, name);
    } else {
      setIsTimerOpen(true);
      timerService.openTimer(boardId, name);
    }
  };

  // Votação Colaborativa Estruturada
  const [votingData, setVotingData] = useState<BoardVotingData | null>(null);
  const [isLeaderboardOpen, setIsLeaderboardOpen] = useState(false);
  const [isVotingSetupOpen, setIsVotingSetupOpen] = useState(false);

  useEffect(() => {
    if (!boardId || isAccessBlocked) return;
    const unsubscribe = votingService.subscribeVoting(boardId, (data) => {
      setVotingData(data);
    });
    return unsubscribe;
  }, [boardId, isAccessBlocked]);

  // Notificação com áudio quando uma nova sessão de votação é iniciada para alertar todos na sala
  const prevSessionIdRef = useRef<string | null>(null);
  const [showVotingToast, setShowVotingToast] = useState(false);

  useEffect(() => {
    const currentSession = votingData?.session;
    if (currentSession && currentSession.status === 'active') {
      if (prevSessionIdRef.current !== currentSession.id) {
        try {
          playChimeSound();
        } catch {}
        setShowVotingToast(true);
        const timer = setTimeout(() => setShowVotingToast(false), 8000);
        return () => clearTimeout(timer);
      }
    }
    prevSessionIdRef.current = currentSession?.id || null;
  }, [votingData?.session]);

  // Monitora encerramento remoto ou por timer para abrir o pódio/resultados
  const prevSessionStatusRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    const currentStatus = votingData?.session?.status;
    if (prevSessionStatusRef.current === 'active' && currentStatus === 'ended') {
      setIsLeaderboardOpen(true);
    }
    prevSessionStatusRef.current = currentStatus;
  }, [votingData?.session?.status]);

  const handleStartVotingSession = async (config: VotingSessionConfig) => {
    if (!boardId || !currentUser) return;
    await votingService.startSession(boardId, config, currentUser);
  };

  const handleEndVotingSession = async () => {
    if (!boardId || !currentUser) return;
    await votingService.endSession(boardId, currentUser, isReadOnly);
  };

  const handleAddVote = useCallback(async (elementId: string) => {
    if (!boardId || !currentUser) return;
    await votingService.addVote(boardId, elementId, currentUser);
  }, [boardId, currentUser]);

  const handleRemoveVote = useCallback(async (elementId: string) => {
    if (!boardId || !currentUser) return;
    await votingService.removeVote(boardId, elementId, currentUser);
  }, [boardId, currentUser]);

  const handleToggleVotingComplete = async () => {
    if (!boardId || !currentUser) return;
    await votingService.toggleUserCompleted(boardId, currentUser);
  };

  const handleOpenVoting = () => {
    if (votingData?.session?.status === 'ended') {
      setIsLeaderboardOpen(true);
    } else if (votingData?.session?.status === 'active') {
      setIsLeaderboardOpen(true);
    } else if (!isReadOnly && !isCommentOnly) {
      // Somente quem pode editar inicia uma nova sessão de votação
      setIsVotingSetupOpen(true);
    }
  };

  const handleFocusElement = (elementId: string) => {
    const el = elements.find((e) => e.id === elementId);
    if (!el) return;
    setSelectedElementIds([elementId]);
    const fw = el.width || 140;
    const fh = el.height || 140;
    const targetScale = Math.max(0.6, Math.min(1.2, (window.innerWidth - 100) / (fw * 3)));
    const targetX = (window.innerWidth - fw * targetScale) / 2 - el.x * targetScale;
    const targetY = (window.innerHeight - fh * targetScale) / 2 - el.y * targetScale;
    setStagePos({ x: Math.round(targetX), y: Math.round(targetY) });
    setScale(targetScale);
  };

  // Referência para os controles de presença
  const presenceControls = useRef<ReturnType<typeof presenceService.joinBoard> | null>(null);

  // Marca o estado pré-mutação local. Edições remotas vindas do Firestore não consomem este snapshot.
  const recordSnapshot = useCallback(() => {
    if (pendingBeforeRef.current === null) {
      pendingBeforeRef.current = elementsRef.current;
    }
    isLocalMutationRef.current = true;
  }, []);

  // Converte a mutação local pendente em um patch e empilha no histórico.
  useEffect(() => {
    if (!isLocalMutationRef.current) return;
    const beforeState = pendingBeforeRef.current;
    if (beforeState === null) return;
    isLocalMutationRef.current = false;
    pendingBeforeRef.current = null;

    const patch = diffElementsToPatch(beforeState, elements);
    if (!patch) return;

    // Registra a versão que eu acabei de gravar de cada elemento tocado
    const afterMap = new Map(elements.map((e) => [e.id, e] as const));
    for (const entry of patch.entries) {
      const el = afterMap.get(entry.id);
      if (el && typeof el.updatedAt === 'number') {
        myRecentEditsRef.current.set(entry.id, el.updatedAt);
      }
    }
    if (myRecentEditsRef.current.size > 1000) myRecentEditsRef.current.clear();

    const history = historyRef.current;
    history.future = [];
    const top = history.past[history.past.length - 1];
    if (top && shouldCoalescePatches(top, patch)) {
      history.past[history.past.length - 1] = mergePatches(top, patch);
    } else {
      history.past.push(patch);
      if (history.past.length > MAX_PATCHES) history.past.shift();
    }
    setHistoryMeta({ canUndo: true, canRedo: false });
  }, [elements]);

  const [prevBoardId, setPrevBoardId] = useState(boardId);
  if (boardId !== prevBoardId) {
    setPrevBoardId(boardId);
    setBoardLoading(Boolean(boardId));
    setBoardNotFound(false);
  }

  // Carrega e escuta metadados do quadro em tempo real
  useEffect(() => {
    if (!boardId) return;

    const unsubscribe = boardService.subscribeBoard(boardId, (b) => {
      if (b) {
        setBoard(b);
        setBoardNotFound(false);
        setBoardLoading(false);
        if ((b as any).voting) {
          setVotingData((b as any).voting);
        }
        if ((b as any).timer) {
          setTimerState(sanitizeTimerState((b as any).timer));
        }
      } else {
        // Quadro não existe! Não cria nada automaticamente, apenas marca como não encontrado
        setBoard(null);
        setBoardLoading(false);
        setBoardNotFound(true);
      }
    });
    return () => unsubscribe();
  }, [boardId]);

  // Atualiza título da aba no navegador dinamicamente com o nome real do quadro
  useEffect(() => {
    if (board?.title) {
      document.title = `${board.title} - Mirio`;
    } else {
      document.title = 'Mirio - Whiteboard Colaborativo';
    }
  }, [board?.title]);

  // Ajusta automaticamente a ferramenta ativa se as permissões do usuário mudarem em tempo real
  const [prevReadOnly, setPrevReadOnly] = useState(isReadOnly);
  const [prevCommentOnly, setPrevCommentOnly] = useState(isCommentOnly);
  if (isReadOnly !== prevReadOnly || isCommentOnly !== prevCommentOnly) {
    setPrevReadOnly(isReadOnly);
    setPrevCommentOnly(isCommentOnly);
    if (isReadOnly && !['select', 'pan', 'laser'].includes(currentTool)) {
      setCurrentTool('select');
    } else if (isCommentOnly && !['select', 'pan', 'laser', 'sticky'].includes(currentTool)) {
      setCurrentTool('select');
    }
  }

  // Registra que o usuário acessou o quadro através do link (se tiver permissão e não estiver com acesso bloqueado)
  useEffect(() => {
    if (boardId && currentUser && board && !isAccessBlocked && !boardNotFound) {
      boardService.recordVisitedBoard(boardId, currentUser.uid);
      if (!isOwner) {
        if (!board.members || !board.members[currentUser.uid]) {
          boardService.registerBoardMember(boardId, currentUser, board.defaultPermission || 'edit');
        }
      }
    }
  }, [boardId, currentUser, board, isAccessBlocked, isOwner, boardNotFound]);

  // Limpa members caso o proprietário estivesse duplicado na lista de participantes
  useEffect(() => {
    if (boardId && currentUser && board && isOwner && !boardNotFound) {
      const hasSelfInMembers = Boolean(board.members && board.members[currentUser.uid]);
      if (hasSelfInMembers && board.members) {
        const cleaned = { ...board.members };
        delete cleaned[currentUser.uid];
        boardService.updateBoardSettings(boardId, { members: cleaned });
      }
    }
  }, [boardId, currentUser, board, isOwner, boardNotFound]);

  // Escuta os elementos do canvas em tempo real com o elementService aprimorado
  const isBoardReady = Boolean(board);
  const currentUid = currentUser?.uid;

  useEffect(() => {
    if (!boardId || !currentUid || isAccessBlocked || boardNotFound || !isBoardReady) return;
    const unsubscribe = elementService.subscribeElements(boardId, (elems) => {
      // LWW com sinal: quando outro usuário sobrescreve um elemento que eu
      // editei recentemente, exibe um aviso discreto (o estado remoto prevalece).
      const recentEdits = myRecentEditsRef.current;
      if (recentEdits.size > 0) {
        const editors = new Set<string>();
        for (const el of elems) {
          if (recentEdits.has(el.id) && el.updatedBy && el.updatedBy !== currentUid) {
            if (el.updatedByName) editors.add(el.updatedByName);
            // Consome o registro: edições remotas seguintes do mesmo elemento não reavisam
            recentEdits.delete(el.id);
          }
        }
        if (editors.size > 0) {
          setOverwriteToast({ id: Date.now(), names: Array.from(editors) });
          if (overwriteToastTimerRef.current !== null) {
            window.clearTimeout(overwriteToastTimerRef.current);
          }
          overwriteToastTimerRef.current = window.setTimeout(() => {
            setOverwriteToast(null);
          }, 5000);
        }
      }
      setElements(elems);
    });
    return () => unsubscribe();
  }, [boardId, currentUid, isAccessBlocked, boardNotFound, isBoardReady]);

  // Conecta ao serviço de presença e cursores em tempo real
  useEffect(() => {
    if (!boardId || !currentUser || isAccessBlocked || boardNotFound || !isBoardReady) return;

    const controls = presenceService.joinBoard(boardId, currentUser, (users) => {
      setRemoteUsers((prev) => {
        if (isMobile) {
          const prevKey = prev.map((u) => `${u.userId}:${u.selectedElementId || ''}`).join('|');
          const nextKey = users.map((u) => `${u.userId}:${u.selectedElementId || ''}`).join('|');
          if (prevKey === nextKey) return prev;
        }
        return users;
      });
    });
    presenceControls.current = controls;

    return () => {
      controls.leaveBoard();
      presenceControls.current = null;
    };
  }, [boardId, currentUser, isAccessBlocked, boardNotFound, isBoardReady, isMobile]);

  // Acompanhamento suave da câmera quando seguindo outro usuário
  useEffect(() => {
    if (!followingUserId) return;

    const targetUser = remoteUsers.find((u) => u.userId === followingUserId);
    if (!targetUser) {
      const timer = window.setTimeout(() => setFollowingUserId(null), 0);
      return () => window.clearTimeout(timer);
    }

    if (targetUser.cursor) {
      const targetX = Math.round(window.innerWidth / 2 - targetUser.cursor.x * scale);
      const targetY = Math.round(window.innerHeight / 2 - targetUser.cursor.y * scale);

      const raf = requestAnimationFrame(() => {
        setStagePos((prev) => {
          const dx = targetX - prev.x;
          const dy = targetY - prev.y;
          if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return prev;
          return {
            x: prev.x + dx * 0.4,
            y: prev.y + dy * 0.4,
          };
        });
      });
      return () => cancelAnimationFrame(raf);
    }
  }, [remoteUsers, followingUserId, scale]);

  // Cancelar modo seguidor ao apertar ESC
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && followingUserId) {
        setFollowingUserId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [followingUserId]);

  const handleFollowUser = (userId: string, userName: string) => {
    if (followingUserId === userId) {
      setFollowingUserId(null);
    } else {
      setFollowingUserId(userId);
      setFollowingUserName(userName);
    }
  };

  const handleStopFollowing = () => {
    setFollowingUserId(null);
  };

  // Transmite seleção para os colegas
  const handleSelectionChange = useCallback((ids: string[]) => {
    setSelectedElementIds(ids);
    presenceControls.current?.updateSelection(ids.length > 0 ? ids[0] : null);
  }, []);

  const handleStageChange = useCallback((pos: { x: number; y: number }, newScale: number) => {
    if (followingUserId) {
      setFollowingUserId(null);
    }
    setStagePos(pos);
    setScale(newScale);
  }, [followingUserId]);

  const handleCanvasClick = useCallback(() => {
    presenceControls.current?.triggerCursorClick();
    if (isCursorChatOpen) {
      setIsCursorChatOpen(false);
      presenceControls.current?.sendCursorMessage(null);
    }
    if (myActiveMessage) {
      if (messageTimerRef.current) {
        clearTimeout(messageTimerRef.current);
      }
      setMyActiveMessage(null);
      presenceControls.current?.sendCursorMessage(null);
    }
  }, [isCursorChatOpen, myActiveMessage]);

  // Atalho do teclado [/] para abrir o Chat do Cursor (Estilo Figma)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/' && !isCursorChatOpen) {
        const target = e.target as HTMLElement;
        const isInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
        if (!isInput) {
          e.preventDefault();
          setMouseScreenPos(currentMousePosRef.current);
          setIsCursorChatOpen(true);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCursorChatOpen]);

  // Atalho do teclado [Esc] para fechar o Chat do Cursor ou balão de mensagem ativo imediatamente
  useEffect(() => {
    if (!isCursorChatOpen && !myActiveMessage) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();

        if (isCursorChatOpen) {
          setIsCursorChatOpen(false);
          presenceControls.current?.sendCursorMessage(null);
        }

        if (myActiveMessage) {
          if (messageTimerRef.current) {
            clearTimeout(messageTimerRef.current);
          }
          setMyActiveMessage(null);
          presenceControls.current?.sendCursorMessage(null);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isCursorChatOpen, myActiveMessage]);

  // Estado e refs de alta performance para o Apontador Laser (60/120fps sem re-render)
  const [laserColor, setLaserColor] = useState<string>(() => {
    const saved = localStorage.getItem('mirio_laser_color');
    return saved ? sanitizeLaserColor(saved) : DEFAULT_LASER_COLOR;
  });
  const laserColorRef = useRef<string>(laserColor);
  const localLaserPosRef = useRef<{ x: number; y: number } | null>(null);
  const localLaserPointsRef = useRef<LaserPoint[]>([]);
  const isLocalLaserDrawingRef = useRef(false);
  const bufferedLaserPointsRef = useRef<Array<[number, number]>>([]);

  const handleSelectLaserColor = useCallback((color: string) => {
    const normalized = sanitizeLaserColor(color);
    laserColorRef.current = normalized;
    setLaserColor(normalized);
    localStorage.setItem('mirio_laser_color', normalized);
    if (localLaserPosRef.current) {
      presenceControls.current?.updateCursor(
        localLaserPosRef.current.x,
        localLaserPosRef.current.y,
        'laser',
        {
          isDrawing: isLocalLaserDrawingRef.current,
          color: normalized,
          timestamp: Date.now(),
        }
      );
    }
  }, []);

  const handleLaserDown = useCallback((worldPos: { x: number; y: number }) => {
    isLocalLaserDrawingRef.current = true;
    localLaserPosRef.current = worldPos;
    bufferedLaserPointsRef.current = [[Math.round(worldPos.x), Math.round(worldPos.y)]];
    const dispatched = presenceControls.current?.updateCursor(worldPos.x, worldPos.y, 'laser', {
      isDrawing: true,
      points: bufferedLaserPointsRef.current,
      color: laserColorRef.current,
      timestamp: Date.now(),
    });
    if (dispatched) {
      bufferedLaserPointsRef.current = [];
    }
  }, []);

  const handleLaserMove = useCallback((worldPos: { x: number; y: number }, isDrawing: boolean) => {
    localLaserPosRef.current = worldPos;
    if (isDrawing) {
      bufferedLaserPointsRef.current.push([Math.round(worldPos.x), Math.round(worldPos.y)]);
    } else {
      bufferedLaserPointsRef.current = [];
    }
    const dispatched = presenceControls.current?.updateCursor(worldPos.x, worldPos.y, 'laser', {
      isDrawing,
      points: bufferedLaserPointsRef.current,
      color: laserColorRef.current,
      timestamp: Date.now(),
    });
    if (dispatched) {
      bufferedLaserPointsRef.current = [];
    }
  }, []);

  const handleLaserUp = useCallback(() => {
    isLocalLaserDrawingRef.current = false;
    bufferedLaserPointsRef.current = [];
    if (localLaserPosRef.current) {
      presenceControls.current?.updateCursor(
        localLaserPosRef.current.x,
        localLaserPosRef.current.y,
        'laser',
        {
          isDrawing: false,
          color: laserColorRef.current,
          timestamp: Date.now(),
        }
      );
    }
  }, []);

  // Transmite movimento do cursor para os colegas e atualiza coordenadas locais com throttle
  const lastPosUpdateRef = useRef(0);
  const handleCursorMove = useCallback((x: number, y: number) => {
    if (currentTool === 'laser') {
      localLaserPosRef.current = { x, y };
      presenceControls.current?.updateCursor(x, y, 'laser', {
        isDrawing: isLocalLaserDrawingRef.current,
        color: laserColorRef.current,
        timestamp: Date.now(),
      });
    } else {
      presenceControls.current?.updateCursor(x, y, currentTool);
    }

    const now = performance.now();
    if (now - lastPosUpdateRef.current >= 250) {
      lastPosUpdateRef.current = now;
      // A leitura das coordenadas é atualizada direto no DOM pela Toolbar,
      // sem re-renderizar o quadro inteiro a cada movimento do mouse.
      publishCursorReadout({ x: Math.round(x), y: Math.round(y) });
    }
  }, [currentTool]);

  // Atualiza posição do mouse na tela APENAS se o CursorChat ou balão de mensagem estiverem visíveis
  const handleMouseScreenPosChange = useCallback((pos: { x: number; y: number }) => {
    if (isCursorChatOpen || myActiveMessage) {
      setMouseScreenPos(pos);
    }
  }, [isCursorChatOpen, myActiveMessage]);

  // Confirma e exibe a mensagem de chat no cursor por 7 segundos
  const handleCommitMessage = useCallback((msg: string) => {
    presenceControls.current?.sendCursorMessage(msg);
    setMyActiveMessage(msg);

    if (messageTimerRef.current) {
      clearTimeout(messageTimerRef.current);
    }
    messageTimerRef.current = setTimeout(() => {
      presenceControls.current?.sendCursorMessage(null);
      setMyActiveMessage(null);
    }, 7000);
  }, []);

  useEffect(() => {
    return () => {
      if (messageTimerRef.current) clearTimeout(messageTimerRef.current);
    };
  }, []);

  const handleUpdateTitle = async (newTitle: string) => {
    if (!boardId || !board || isReadOnly || isCommentOnly) return;
    setBoard({ ...board, title: newTitle });
    await boardService.updateBoardTitle(boardId, newTitle);
  };

  const handleUpdateBoardSettings = async (
    updates: Partial<Pick<Board, 'defaultPermission' | 'collaborators' | 'collaboratorEmails' | 'members' | 'removedMemberIds' | 'waitingRoomEnabled' | 'joinRequests' | 'isPasswordProtected' | 'password'>>
  ) => {
    if (!boardId || !board || !isOwner) return;
    setBoard({ ...board, ...updates });
    await boardService.updateBoardSettings(boardId, updates);
  };

  // Helper para sincronizar APENAS as diferenças atômicas no Firestore em Undo/Redo.
  // Evita reescrever o quadro inteiro, reduzindo o consumo de escritas/leituras em até 99.5%
  // e protegendo a cota diária do plano gratuito (Spark) do Firebase.
  const syncDeltaSnapshot = async (
    targetBoardId: string,
    currentSnapshot: CanvasElement[],
    targetSnapshot: CanvasElement[]
  ) => {
    const currentMap = new Map(currentSnapshot.map((e) => [e.id, e]));
    const targetMap = new Map(targetSnapshot.map((e) => [e.id, e]));

    // 1. Elementos removidos no snapshot de destino
    const toDelete = currentSnapshot
      .filter((e) => !targetMap.has(e.id))
      .map((e) => e.id);

    // 2. Elementos novos no snapshot de destino
    const toAdd = targetSnapshot.filter((e) => !currentMap.has(e.id));

    // 3. Elementos existentes em ambos: envia APENAS os campos que mudaram (e `undefined` para chaves removidas -> deleteField)
    const VOLATILE_SYNC_KEYS = new Set(['id', 'updatedAt', 'updatedBy', 'updatedByName']);
    const toUpdate: { id: string; updates: Partial<CanvasElement> }[] = [];
    for (const targetEl of targetSnapshot) {
      const currentEl = currentMap.get(targetEl.id);
      if (!currentEl) continue;

      const deltaFields: Record<string, unknown> = {};
      const allKeys = new Set([...Object.keys(currentEl), ...Object.keys(targetEl)]);
      let hasFieldDiff = false;

      for (const key of allKeys) {
        if (VOLATILE_SYNC_KEYS.has(key)) continue;
        const curVal = (currentEl as unknown as Record<string, unknown>)[key];
        const nextVal = (targetEl as unknown as Record<string, unknown>)[key];
        const same =
          curVal === nextVal ||
          (curVal !== undefined &&
            nextVal !== undefined &&
            typeof curVal === 'object' &&
            typeof nextVal === 'object' &&
            JSON.stringify(curVal) === JSON.stringify(nextVal));
        if (!same) {
          deltaFields[key] = nextVal;
          hasFieldDiff = true;
        }
      }

      if (hasFieldDiff) {
        toUpdate.push({ id: targetEl.id, updates: deltaFields as Partial<CanvasElement> });
      }
    }

    const promises: Promise<any>[] = [];
    if (toDelete.length > 0) {
      promises.push(elementService.batchDeleteElements(targetBoardId, toDelete));
    }
    if (toAdd.length > 0) {
      promises.push(elementService.batchAddElements(targetBoardId, toAdd));
    }
    if (toUpdate.length > 0) {
      promises.push(elementService.batchUpdateElements(targetBoardId, toUpdate));
    }

    await Promise.all(promises);
  };

  // Operação Desfazer (Undo): reverte o último patch do usuário,
  // preservando edições alheias em campos que o patch não toca.
  const handleUndo = useCallback(async () => {
    const history = historyRef.current;
    if (history.past.length === 0 || !boardId || isReadOnly || isCommentOnly) return;
    const patch = history.past[history.past.length - 1];
    const preState = elementsRef.current;
    const postState = applyPatchToState(preState, patch, 'undo');

    history.past.pop();
    history.future.unshift(patch);
    if (history.future.length > MAX_PATCHES) history.future.pop();
    setHistoryMeta({ canUndo: history.past.length > 0, canRedo: history.future.length > 0 });
    setElements(postState);

    await syncDeltaSnapshot(boardId, preState, postState);
  }, [boardId, isReadOnly, isCommentOnly]);

  // Operação Refazer (Redo): reaplica o próximo patch desfeito.
  const handleRedo = useCallback(async () => {
    const history = historyRef.current;
    if (history.future.length === 0 || !boardId || isReadOnly || isCommentOnly) return;
    const patch = history.future[0];
    const preState = elementsRef.current;
    const postState = applyPatchToState(preState, patch, 'redo');

    history.future.shift();
    history.past.push(patch);
    if (history.past.length > MAX_PATCHES) history.past.shift();
    setHistoryMeta({ canUndo: history.past.length > 0, canRedo: history.future.length > 0 });
    setElements(postState);

    await syncDeltaSnapshot(boardId, preState, postState);
  }, [boardId, isReadOnly, isCommentOnly]);

  // Atalhos de teclado para Desfazer / Refazer (Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) {
        if (e.shiftKey) {
          e.preventDefault();
          handleRedo();
        } else {
          e.preventDefault();
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || e.key === 'Y')) {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && (e.key === "'" || e.key === '"')) {
        e.preventDefault();
        handleToggleGrid();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleUndo, handleRedo, handleToggleGrid]);

  // Adição de elemento (otimista, 0ms de latência para a UI)
  const handleAddElement = useCallback(async (elem: Omit<CanvasElement, 'id' | 'updatedAt'>) => {
    if (!boardId || !currentUser || isReadOnly) return '';
    // Modo comentarista só permite adicionar post-its (notas de comentário)
    if (isCommentOnly && elem.type !== 'sticky') return '';

    recordSnapshot();
    const newId = 'elem_' + Math.random().toString(36).substring(2, 11);
    const fullElem: CanvasElement = {
      ...elem,
      id: newId,
      updatedBy: currentUser.uid,
      updatedByName: currentUser.displayName,
      updatedAt: Date.now(),
    };
    setElements((prev) => [...prev, fullElem]);
    elementService.addElement(boardId, fullElem).catch((err) => {
      console.warn('Erro ao sincronizar novo elemento no Firestore:', err);
    });
    return newId;
  }, [boardId, currentUser, isReadOnly, isCommentOnly, recordSnapshot]);

  // Atualização individual
  const handleUpdateElement = useCallback(async (id: string, updates: Partial<CanvasElement>) => {
    if (!boardId || !currentUser || isReadOnly) return;
    // Comentarista só pode alterar notas criadas por ele mesmo
    if (isCommentOnly) {
      const existing = elementsRef.current.find((e) => e.id === id);
      if (!existing || existing.updatedBy !== currentUser.uid) return;
    }

    recordSnapshot();
    const enrichedUpdates = {
      ...updates,
      updatedBy: currentUser.uid,
      updatedByName: currentUser.displayName,
    };
    setElements((prev) =>
      prev.map((el) => {
        if (el.id !== id) return el;
        const next: Record<string, unknown> = { ...el, updatedAt: Date.now() };
        for (const [k, v] of Object.entries(enrichedUpdates)) {
          if (v === undefined) delete next[k];
          else next[k] = v;
        }
        return next as unknown as CanvasElement;
      })
    );
    await elementService.updateElement(boardId, id, enrichedUpdates);
  }, [boardId, currentUser, isReadOnly, isCommentOnly, recordSnapshot]);

  // Atualização em lote (ex.: mover múltiplos elementos juntos)
  const handleBatchUpdateElements = useCallback(async (
    updatesList: { id: string; updates: Partial<CanvasElement> }[]
  ) => {
    if (!boardId || !currentUser || updatesList.length === 0 || isReadOnly) return;
    const allowedUpdates = isCommentOnly
      ? updatesList.filter((u) => {
          const existing = elementsRef.current.find((e) => e.id === u.id);
          return existing && existing.updatedBy === currentUser.uid;
        })
      : updatesList;

    if (allowedUpdates.length === 0) return;

    recordSnapshot();
    const now = Date.now();
    const updateMap = new Map(allowedUpdates.map((u) => [u.id, u.updates]));
    setElements((prev) =>
      prev.map((el) => {
        const up = updateMap.get(el.id);
        if (up) {
          const next: Record<string, unknown> = {
            ...el,
            updatedBy: currentUser.uid,
            updatedByName: currentUser.displayName,
            updatedAt: now,
          };
          for (const [k, v] of Object.entries(up)) {
            if (v === undefined) delete next[k];
            else next[k] = v;
          }
          return next as unknown as CanvasElement;
        }
        return el;
      })
    );
    await elementService.batchUpdateElements(
      boardId,
      allowedUpdates.map((u) => ({
        id: u.id,
        updates: {
          ...u.updates,
          updatedBy: currentUser.uid,
          updatedByName: currentUser.displayName,
        },
      }))
    );
  }, [boardId, currentUser, isReadOnly, isCommentOnly, recordSnapshot]);

  // Alinhamento em lote dos elementos atualmente selecionados
  const handleAlignSelectedElements = (type: AlignmentType) => {
    if (selectedElementIds.length < 2) return;
    const selected = elements.filter((el) => selectedElementIds.includes(el.id));
    const updates = alignElements(selected, type);
    if (updates.length > 0) {
      handleBatchUpdateElements(updates);
    }
  };

  // Deleção individual
  const handleDeleteElement = useCallback(async (id: string) => {
    if (!boardId || !currentUser || isReadOnly) return;
    if (isCommentOnly) {
      const existing = elementsRef.current.find((e) => e.id === id);
      if (!existing || existing.updatedBy !== currentUser.uid) return;
    }

    recordSnapshot();
    setElements((prev) => prev.filter((el) => el.id !== id));
    await elementService.deleteElement(boardId, id);
    setSelectedElementIds((prev) => prev.filter((item) => item !== id));
    presenceControls.current?.updateSelection(null);
  }, [boardId, currentUser, isReadOnly, isCommentOnly, recordSnapshot]);

  // Deleção em lote
  const handleBatchDeleteElements = useCallback(async (ids: string[]) => {
    if (!boardId || !currentUser || ids.length === 0 || isReadOnly) return;
    const allowedIds = isCommentOnly
      ? ids.filter((id) => {
          const existing = elementsRef.current.find((e) => e.id === id);
          return existing && existing.updatedBy === currentUser.uid;
        })
      : ids;

    if (allowedIds.length === 0) return;

    recordSnapshot();
    const idSet = new Set(allowedIds);
    setElements((prev) => prev.filter((el) => !idSet.has(el.id)));
    await elementService.batchDeleteElements(boardId, allowedIds);
    setSelectedElementIds([]);
    presenceControls.current?.updateSelection(null);
  }, [boardId, currentUser, isReadOnly, isCommentOnly, recordSnapshot]);

  // Deleção de itens selecionados pela barra lateral
  const handleDeleteSelected = () => {
    if (selectedElementIds.length > 0 && !isReadOnly) {
      handleBatchDeleteElements(selectedElementIds);
    }
  };

  // Duplicação em lote com preservação inteligente de conexões de setas
  const handleBatchDuplicateElements = useCallback(async (elemsToDup: CanvasElement[]) => {
    if (!boardId || !currentUser || elemsToDup.length === 0 || isReadOnly || isCommentOnly) return;
    recordSnapshot();
    const now = Date.now();
    const idMap = new Map<string, string>();
    const groupMap = new Map<string, string>();
    elemsToDup.forEach((elem, idx) => {
      idMap.set(elem.id, 'elem_' + Math.random().toString(36).substring(2, 11) + idx);
      if (elem.groupId && !groupMap.has(elem.groupId)) {
        groupMap.set(elem.groupId, generateGroupId());
      }
    });

    const duplicates: CanvasElement[] = elemsToDup.map((elem, idx) => {
      const { id: _id, updatedAt: _up, ...rest } = elem;
      const newId = idMap.get(elem.id)!;
      const dup: CanvasElement = {
        ...rest,
        id: newId,
        x: elem.x + 30,
        y: elem.y + 30,
        zIndex: getNextZIndex(elementsRef.current) + idx,
        updatedBy: currentUser.uid,
        updatedByName: currentUser.displayName,
        updatedAt: now,
        ...(elem.groupId ? { groupId: groupMap.get(elem.groupId) } : {}),
      };

      // Remapeia conectores se ambos os elementos ou um deles foi duplicado junto
      if (dup.startBinding && idMap.has(dup.startBinding.elementId)) {
        dup.startBinding = {
          ...dup.startBinding,
          elementId: idMap.get(dup.startBinding.elementId)!,
        };
      }
      if (dup.endBinding && idMap.has(dup.endBinding.elementId)) {
        dup.endBinding = {
          ...dup.endBinding,
          elementId: idMap.get(dup.endBinding.elementId)!,
        };
      }
      return dup;
    });

    setElements((prev) => [...prev, ...duplicates]);
    await elementService.batchAddElements(boardId, duplicates);
    setSelectedElementIds(duplicates.map((d) => d.id));
  }, [boardId, currentUser, isReadOnly, isCommentOnly, recordSnapshot]);

  // Adição de múltiplos elementos (ex: colar em lote ou templates)
  const handleBatchAddElements = useCallback(async (newElements: CanvasElement[]) => {
    if (!boardId || !currentUser || newElements.length === 0 || isReadOnly || isCommentOnly) return;
    recordSnapshot();
    setElements((prev) => [...prev, ...newElements]);
    await elementService.batchAddElements(boardId, newElements);
    setSelectedElementIds(newElements.map((el) => el.id));
  }, [boardId, currentUser, isReadOnly, isCommentOnly, recordSnapshot]);

  // Alternar reação de emoji em post-its e stickers (escrita atômica concorrente)
  const handleToggleReaction = useCallback(
    async (elementId: string, emoji: string) => {
      if (!boardId || !currentUser || isReadOnly) return;
      if (isMirioReaction(emoji) && !mirioReactionUnlocked) return;
      if (isDitadorReaction(emoji) && !ditadorReactionUnlocked) return;
      if (isBrigadeiroReaction(emoji) && !brigadeiroReactionUnlocked) return;
      const elem = elementsRef.current.find((e) => e.id === elementId);
      if (!elem) return;

      const targetEmoji = isMirioReaction(emoji)
        ? MIRIO_REACTION
        : isDitadorReaction(emoji)
        ? DITADOR_REACTION
        : isBrigadeiroReaction(emoji)
        ? BRIGADEIRO_REACTION
        : emoji;
      const reactions = { ...(elem.reactions || {}) };
      let legacyRemoved: string | undefined;

      // Se houver chave legada __mirio_original__, migra para mirio_original para não quebrar no Firestore
      if (reactions['__mirio_original__']) {
        const legacyUsers = reactions['__mirio_original__'] || [];
        reactions[MIRIO_REACTION] = [
          ...new Set([...(reactions[MIRIO_REACTION] || []), ...legacyUsers]),
        ];
        delete reactions['__mirio_original__'];
        legacyRemoved = '__mirio_original__';
      }

      if (reactions['__ditador_original__']) {
        const legacyUsers = reactions['__ditador_original__'] || [];
        reactions[DITADOR_REACTION] = [
          ...new Set([...(reactions[DITADOR_REACTION] || []), ...legacyUsers]),
        ];
        delete reactions['__ditador_original__'];
        legacyRemoved = '__ditador_original__';
      }

      if (reactions['__brigadeiro_original__']) {
        const legacyUsers = reactions['__brigadeiro_original__'] || [];
        reactions[BRIGADEIRO_REACTION] = [
          ...new Set([...(reactions[BRIGADEIRO_REACTION] || []), ...legacyUsers]),
        ];
        delete reactions['__brigadeiro_original__'];
        legacyRemoved = '__brigadeiro_original__';
      }

      if (reactions['__brisadeiro_original__']) {
        const legacyUsers = reactions['__brisadeiro_original__'] || [];
        reactions[BRIGADEIRO_REACTION] = [
          ...new Set([...(reactions[BRIGADEIRO_REACTION] || []), ...legacyUsers]),
        ];
        delete reactions['__brisadeiro_original__'];
        legacyRemoved = '__brisadeiro_original__';
      }

      const currentUsers = reactions[targetEmoji] || [];
      const shouldAdd = !currentUsers.includes(currentUser.uid);

      const updatedUsers = shouldAdd
        ? [...currentUsers, currentUser.uid]
        : currentUsers.filter((uid) => uid !== currentUser.uid);

      if (updatedUsers.length > 0) {
        reactions[targetEmoji] = updatedUsers;
      } else {
        delete reactions[targetEmoji];
      }

      // Otimista
      setElements((prev) =>
        prev.map((el) => (el.id === elementId ? { ...el, reactions } : el))
      );
      await elementService.toggleElementReaction(
        boardId,
        elementId,
        targetEmoji,
        currentUser.uid,
        shouldAdd,
        reactions,
        legacyRemoved
      );
    },
    [boardId, currentUser, isReadOnly, mirioReactionUnlocked, ditadorReactionUnlocked, brigadeiroReactionUnlocked]
  );

  // Início de sessão de borracha parcial: captura o estado inicial de forma isolada
  const partialEraseBeforeRef = useRef<CanvasElement[] | null>(null);
  const handleStartPartialErase = useCallback(() => {
    partialEraseBeforeRef.current = elementsRef.current;
  }, []);

  // Finalização da borracha parcial ao soltar o mouse: atualiza UI + Undo local e persiste em lote no Firestore
  const handleFinishPartialErase = useCallback(
    async (
      updatedList: { id: string; points: number[] }[],
      addedList: CanvasElement[],
      deletedIds: string[]
    ) => {
      if (!boardId || !currentUser) return;
      const now = Date.now();

      if (partialEraseBeforeRef.current) {
        pendingBeforeRef.current = partialEraseBeforeRef.current;
        partialEraseBeforeRef.current = null;
        isLocalMutationRef.current = true;
      }

      const deletedSet = new Set(deletedIds);
      const updatedPointsMap = new Map(updatedList.map((u) => [u.id, u.points]));
      setElements((prev) => [
        ...prev
          .filter((el) => !deletedSet.has(el.id))
          .map((el) =>
            updatedPointsMap.has(el.id)
              ? {
                  ...el,
                  points: updatedPointsMap.get(el.id)!,
                  updatedBy: currentUser.uid,
                  updatedByName: currentUser.displayName,
                  updatedAt: now,
                }
              : el
          ),
        ...addedList,
      ]);

      if (deletedIds.length > 0) {
        await elementService.batchDeleteElements(boardId, deletedIds);
      }
      if (updatedList.length > 0) {
        await elementService.batchUpdateElements(
          boardId,
          updatedList.map((u) => ({
            id: u.id,
            updates: {
              points: u.points,
              updatedBy: currentUser.uid,
              updatedByName: currentUser.displayName,
              updatedAt: now,
            },
          }))
        );
      }
      if (addedList.length > 0) {
        await elementService.batchAddElements(boardId, addedList);
      }
    },
    [boardId, currentUser]
  );

  // Inserção atômica de Templates de Sprint com 1 clique
  const handleInsertSprintTemplate = async (template: SprintTemplate) => {
    if (!boardId || !currentUser || isReadOnly || isCommentOnly) return;
    recordSnapshot();

    // Posiciona na área visível central do usuário
    const centerWorldX = Math.round((-stagePos.x + window.innerWidth / 2) / scale - 450);
    const centerWorldY = Math.round((-stagePos.y + window.innerHeight / 2) / scale - 260);

    const newElements = generateTemplateElements(
      template,
      { x: centerWorldX, y: centerWorldY },
      { uid: currentUser.uid, displayName: currentUser.displayName },
      getNextZIndex(elements)
    );

    const now = Date.now();
    const withIds: CanvasElement[] = newElements.map((el, idx) => ({
      ...el,
      id: 'elem_' + Math.random().toString(36).substring(2, 11) + idx,
      updatedAt: now,
    }));

    setElements((prev) => [...prev, ...withIds]);
    await elementService.batchAddElements(boardId, withIds);
    // Seleciona com destaque limpo apenas a moldura pai ao inserir, pronta para reposicionamento imediato
    if (withIds.length > 0) {
      setSelectedElementIds([withIds[0].id]);
    }
  };

  // Inserção de Stickers, Imagens e GIFs (individual ou em lote organizado em grade)
  const handleInsertMedia = async (
    type: 'sticker' | 'gif',
    src: string,
    alt?: string,
    text?: string,
    dimensions?: { width: number; height: number }
  ) => {
    if (!boardId || !currentUser || isReadOnly || isCommentOnly) return;
    recordSnapshot();

    const w = dimensions?.width || (type === 'gif' ? 220 : 120);
    const h = dimensions?.height || (type === 'gif' ? 160 : 120);

    const centerWorldX = Math.round(
      (-stagePos.x + window.innerWidth / 2) / scale - w / 2
    );
    const centerWorldY = Math.round(
      (-stagePos.y + window.innerHeight / 2) / scale - h / 2
    );

    const newMedia: CanvasElement = {
      id: 'elem_' + Math.random().toString(36).substring(2, 11),
      type,
      src: src || '',
      alt: alt || '',
      text: text || '',
      x: centerWorldX,
      y: centerWorldY,
      width: w,
      height: h,
      zIndex: getNextZIndex(elements),
      updatedBy: currentUser.uid,
      updatedByName: currentUser.displayName,
      updatedAt: Date.now(),
    };

    setElements((prev) => [...prev, newMedia]);
    await elementService.addElement(boardId, newMedia);
    setSelectedElementIds([newMedia.id]);
  };

  const handleBatchInsertMedia = async (items: MediaInsertItem[]) => {
    if (!boardId || !currentUser || isReadOnly || isCommentOnly || items.length === 0) return;
    recordSnapshot();

    const centerWorld = {
      x: Math.round((-stagePos.x + window.innerWidth / 2) / scale),
      y: Math.round((-stagePos.y + window.innerHeight / 2) / scale),
    };

    const normalizedDims = items.map((item) => ({
      width: item.width || (item.type === 'gif' ? 220 : 240),
      height: item.height || (item.type === 'gif' ? 160 : 180),
    }));

    const positions = computeImageGridLayout(normalizedDims, centerWorld);
    const now = Date.now();

    const newElements: CanvasElement[] = items.map((item, idx) => ({
      id: 'elem_' + Math.random().toString(36).substring(2, 11) + idx,
      type: item.type,
      src: item.src || '',
      alt: item.alt || '',
      text: item.text || '',
      x: positions[idx]?.x ?? centerWorld.x,
      y: positions[idx]?.y ?? centerWorld.y,
      width: normalizedDims[idx].width,
      height: normalizedDims[idx].height,
      zIndex: getNextZIndex(elements) + idx,
      updatedBy: currentUser.uid,
      updatedByName: currentUser.displayName,
      updatedAt: now,
    }));

    setElements((prev) => [...prev, ...newElements]);
    await elementService.batchAddElements(boardId, newElements);
    setSelectedElementIds(newElements.map((el) => el.id));
  };

  // Controles de zoom ancorados exatamente no centro da tela (evita deslocamento brusco para (0,0))
  const applyCenteredZoom = useCallback((factor: number) => {
    setScale((prevScale) => {
      const nextScale = Math.max(0.1, Math.min(5, prevScale * factor));
      if (nextScale === prevScale) return prevScale;
      const cx = typeof window !== 'undefined' ? window.innerWidth / 2 : 640;
      const cy = typeof window !== 'undefined' ? window.innerHeight / 2 : 360;
      setStagePos((prevPos) => {
        const worldX = (cx - prevPos.x) / prevScale;
        const worldY = (cy - prevPos.y) / prevScale;
        return {
          x: Math.round(cx - worldX * nextScale),
          y: Math.round(cy - worldY * nextScale),
        };
      });
      return nextScale;
    });
  }, []);

  const handleZoomIn = useCallback(() => applyCenteredZoom(1.2), [applyCenteredZoom]);
  const handleZoomOut = useCallback(() => applyCenteredZoom(1 / 1.2), [applyCenteredZoom]);
  const handleResetZoom = useCallback(() => {
    setScale(1);
    setStagePos({ x: 0, y: 0 });
  }, []);

  // Atalhos de teclado de Zoom (+, -, Ctrl+0) sincronizados com os tooltips e central de ajuda (?)
  useEffect(() => {
    const handleZoomKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === '0' || e.code === 'Digit0')) {
        e.preventDefault();
        handleResetZoom();
        return;
      }

      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.key === '+' || e.key === '=') {
          e.preventDefault();
          handleZoomIn();
        } else if (e.key === '-' || e.key === '_') {
          e.preventDefault();
          handleZoomOut();
        }
      }
    };

    window.addEventListener('keydown', handleZoomKeyDown);
    return () => window.removeEventListener('keydown', handleZoomKeyDown);
  }, [handleZoomIn, handleZoomOut, handleResetZoom]);

  const handleNavigateMinimapPoint = useCallback(
    (worldX: number, worldY: number) => {
      const cx = typeof window !== 'undefined' ? window.innerWidth / 2 : 640;
      const cy = typeof window !== 'undefined' ? window.innerHeight / 2 : 360;
      setStagePos({
        x: Math.round(cx - worldX * scale),
        y: Math.round(cy - worldY * scale),
      });
    },
    [scale]
  );

  const handleGroupSelectedFromBoard = useCallback(() => {
    if (isReadOnly || isCommentOnly || selectedElementIds.length < 2) return;
    const res = createGroupUpdates(elementsRef.current, selectedElementIds);
    if (res && res.updates.length > 0) {
      void handleBatchUpdateElements(res.updates);
    }
  }, [isReadOnly, isCommentOnly, selectedElementIds, handleBatchUpdateElements]);

  const handleUngroupSelectedFromBoard = useCallback(() => {
    if (isReadOnly || isCommentOnly || selectedElementIds.length === 0) return;
    const updates = createUngroupUpdates(elementsRef.current, selectedElementIds);
    if (updates.length > 0) {
      void handleBatchUpdateElements(updates);
    }
  }, [isReadOnly, isCommentOnly, selectedElementIds, handleBatchUpdateElements]);

  const handleFitToContent = useCallback(() => {
    const currentElements = elementsRef.current;
    if (currentElements.length === 0) {
      setScale(1);
      setStagePos({ x: 0, y: 0 });
      return;
    }
    const bounds = currentElements.map((el) => getElementWorldBounds(el));
    const fitted = computeFitToContentViewport(bounds, window.innerWidth, window.innerHeight, {
      topInset: isMobile ? 64 : 56,
      padding: isMobile ? 24 : 48,
      minScale: 0.15,
      maxScale: 1.15,
    });
    if (fitted) {
      setStagePos({ x: fitted.x, y: fitted.y });
      setScale(fitted.scale);
    }
  }, [isMobile]);

  const handleTriggerImportJSON = () => {
    if (isReadOnly || isCommentOnly) return;
    importJsonInputRef.current?.click();
  };

  const handleImportJSONFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !boardId || !currentUser || isReadOnly || isCommentOnly) return;

    try {
      const rawText = await file.text();
      const parsed = JSON.parse(rawText);
      recordSnapshot();
      await boardService.importBoardBackup(parsed, currentUser, boardId);
      setTimeout(() => handleFitToContent(), 120);
    } catch (err) {
      console.error('Erro ao importar backup JSON:', err);
      alert('Não foi possível importar este arquivo JSON. Verifique se é um backup válido do Mirio.');
    }
  };

  // Sincroniza o boardId ativo no serviço de Object Storage e salva previewSnapshot leve em background
  useEffect(() => {
    setActiveStorageBoardId(boardId || '');
  }, [boardId]);

  useEffect(() => {
    if (!boardId || !isOwner || isAccessBlocked || elements.length === 0) return;
    const timer = setTimeout(() => {
      void boardService.saveBoardPreviewSnapshot(boardId, elementsRef.current);
    }, 3500);
    return () => clearTimeout(timer);
  }, [boardId, isOwner, isAccessBlocked, elements]);

  const handleMobileQuickAddSticky = useCallback(async () => {
    if (!boardId || !currentUser || (!canMobileEdit && !canMobileComment)) return;
    setMobileInteractActive(true);
    const cx = typeof window !== 'undefined' ? window.innerWidth / 2 : 195;
    const cy = typeof window !== 'undefined' ? window.innerHeight / 2 : 400;
    const worldX = Math.round((cx - stagePos.x) / scale - 90);
    const worldY = Math.round((cy - stagePos.y) / scale - 90);
    const newId = await handleAddElement({
      type: 'sticky',
      x: worldX,
      y: worldY,
      width: 180,
      height: 180,
      fill: selectedColor || '#fef08a',
      text: 'Nova nota',
      zIndex: getNextZIndex(elementsRef.current),
      updatedBy: currentUser.uid,
      updatedByName: currentUser.displayName,
    });
    if (newId) setSelectedElementIds([newId]);
  }, [boardId, currentUser, canMobileEdit, canMobileComment, stagePos.x, stagePos.y, scale, selectedColor, handleAddElement]);

  const handleMobileQuickAddComment = useCallback(async () => {
    if (!boardId || !currentUser || (!canMobileEdit && !canMobileComment)) return;
    setMobileInteractActive(true);
    const cx = typeof window !== 'undefined' ? window.innerWidth / 2 : 195;
    const cy = typeof window !== 'undefined' ? window.innerHeight / 2 : 400;
    const worldX = Math.round((cx - stagePos.x) / scale - 18);
    const worldY = Math.round((cy - stagePos.y) / scale - 18);
    const newId = await handleAddElement({
      type: 'comment',
      x: worldX,
      y: worldY,
      width: 38,
      height: 38,
      text: 'Comentário pelo celular',
      commentAuthorColor: currentUser.color || '#2563eb',
      commentResolved: false,
      commentReplies: [],
      zIndex: getNextZIndex(elementsRef.current) + 100,
      updatedBy: currentUser.uid,
      updatedByName: currentUser.displayName,
    });
    if (newId) setSelectedElementIds([newId]);
  }, [boardId, currentUser, canMobileEdit, canMobileComment, stagePos.x, stagePos.y, scale, handleAddElement]);

  const hasAutoFittedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!boardId || elements.length === 0) return;
    const shouldFitFromUrl =
      typeof window !== 'undefined' && window.location.search.includes('fit=1');
    if (!isMobile && !shouldFitFromUrl) return;
    if (hasAutoFittedRef.current === boardId) return;
    hasAutoFittedRef.current = boardId;
    handleFitToContent();
    if (shouldFitFromUrl && typeof window !== 'undefined') {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [isMobile, boardId, elements.length, handleFitToContent]);

  const handleOpenShortcuts = useCallback(() => setIsShortcutsModalOpen(true), []);
  const handleOpenTemplates = useCallback(() => setIsSprintTemplatesOpen(true), []);
  const handleOpenStickers = useCallback(() => setIsStickersModalOpen(true), []);

  if (authLoading) {
    return <LoadingScreen />;
  }

  // Se o quadro não existe ou o link é inválido, exibe a página de erro moderna no estilo do login
  if (boardNotFound) {
    return <NotFoundPage requestedBoardId={boardId} />;
  }

  // Se o usuário acessou o link do quadro sem estar logado, mostra a tela de CONVITE
  // (experiência própria de ingresso, distinta da tela de login comum)
  if (!currentUser) {
    return <Navigate to={`/invite/${cleanBoardId(boardId || '')}`} replace />;
  }

  // Se o quadro ainda está carregando do Firestore ou banco local
  if (boardLoading || !board) {
    return <LoadingScreen />;
  }

  // Se o quadro exige senha antes de liberar o acesso
  if (isPasswordRequired) {
    return (
      <div className="relative min-h-screen w-full flex flex-col items-center justify-center bg-background p-4 text-center select-none">
        <div className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(#e4e4e7_1px,transparent_1px)] dark:bg-[radial-gradient(#27272a_1px,transparent_1px)] [background-size:20px_20px] opacity-70" />
        <BoardPasswordLockModal
          isOpen={true}
          boardTitle={board?.title || 'Quadro de Ideias'}
          onUnlock={handleUnlockPassword}
          onBackToDashboard={() => navigate('/')}
        />
      </div>
    );
  }

  // Se o usuário precisa aguardar na Sala de Espera para o proprietário autorizar
  if (board && isWaitingInRoom) {
    return (
      <WaitingRoomScreen
        board={board}
        currentUser={currentUser}
        onBackToDashboard={() => navigate('/')}
      />
    );
  }

  // Se o usuário acessou um quadro privado sem permissão
  if (board && (boardPermission === 'none' || hasNoAccess)) {
    return (
      <div className="relative min-h-screen w-full flex flex-col items-center justify-center bg-background p-4 text-center select-none">
        <div className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(#e4e4e7_1px,transparent_1px)] dark:bg-[radial-gradient(#27272a_1px,transparent_1px)] [background-size:20px_20px] opacity-70" />
        <div className="relative z-10 max-w-sm rounded-xl border border-border bg-card p-6 shadow-sm flex flex-col items-center text-center">
          <div className="size-12 rounded-full bg-destructive/10 text-destructive flex items-center justify-center mb-4">
            <Lock className="size-5" />
          </div>
          <h2 className="text-base font-semibold text-foreground mb-1">Acesso Restrito</h2>
          <p className="text-xs text-muted-foreground mb-6 leading-relaxed">
            Este quadro é privado. Apenas o proprietário e participantes autorizados têm acesso a este conteúdo.
          </p>
          <Button
            size="sm"
            onClick={() => navigate('/')}
            className="w-full text-xs"
          >
            Voltar ao Workspace
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-background selection:bg-foreground selection:text-background">
      {isMobile && !isPresentationMode && (
        <>
          <MobileBoardNavbar
            boardTitle={board.title || 'Quadro sem título'}
            scale={scale}
            elementCount={elements.length}
            onlineCount={remoteUsers.length}
            onBackToDashboard={() => navigate('/')}
            onFitToContent={handleFitToContent}
            onOpenMobileGuide={handleOpenMobileGuide}
          />
          <MobileCollabDock
            boardId={boardId || ''}
            userName={currentUser.displayName || 'Participante'}
            canEdit={canMobileEdit}
            canComment={canMobileComment}
            mobileInteractActive={mobileInteractActive}
            onToggleInteractMode={setMobileInteractActive}
            onQuickAddSticky={handleMobileQuickAddSticky}
            onQuickAddComment={handleMobileQuickAddComment}
          />
        </>
      )}

      <MobileReadOnlyDrawer
        open={isMobileNoticeOpen && isMobile}
        boardTitle={board.title || 'Quadro sem título'}
        elementCount={elements.length}
        onOpenChange={handleMobileNoticeOpenChange}
        onBackToDashboard={() => navigate('/')}
        onFitToContent={handleFitToContent}
      />

      {/* Barra de Navegação Superior (Oculta no Modo Apresentação) */}
      {!isPresentationMode && !isMobile && (
        <Navbar
          title={board?.title || 'Quadro sem título'}
          board={board}
          onUpdateTitle={handleUpdateTitle}
          onUpdateBoardSettings={isOwner ? handleUpdateBoardSettings : undefined}
          onBackToDashboard={() => navigate('/')}
          onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
          onOpenEditProfile={() => setIsEditProfileOpen(true)}
          currentUser={currentUser}
          remoteUsers={remoteUsers}
          followingUserId={followingUserId}
          onFollowUser={handleFollowUser}
          onLogout={logout}
          isReadOnly={isReadOnly}
          isCommentOnly={isCommentOnly}
          onEnterPresentation={handleEnterPresentation}
          isTimerOpen={isTimerOpen || Boolean(timerState?.isOpenForEveryone) || Boolean(timerState?.isRunning)}
          onToggleTimer={handleToggleTimer}
          onOpenVoting={handleOpenVoting}
          hasActiveVote={Boolean(
            (votingData?.session && (votingData.session.status === 'active' || votingData.session.status === 'ended')) ||
            (votingData?.votesByUser && Object.keys(votingData.votesByUser).length > 0)
          )}
          isVotingActive={votingData?.session?.status === 'active'}
          toolbarPosition={toolbarPosition}
          onChangeToolbarPosition={handleChangeToolbarPosition}
          gridType={gridType}
          onChangeGridType={handleChangeGridType}
          gridSize={gridSize}
          onChangeGridSize={handleChangeGridSize}
          gridOpacity={gridOpacity}
          onChangeGridOpacity={handleChangeGridOpacity}
          showGrid={showGrid}
          onToggleGrid={handleToggleGrid}
          showRemoteCursors={showRemoteCursors}
          onToggleRemoteCursors={handleToggleRemoteCursors}
          smartGuides={smartGuidesEnabled}
          onToggleSmartGuides={handleToggleSmartGuides}
          mirioReactionUnlocked={mirioReactionUnlocked}
          ditadorReactionUnlocked={ditadorReactionUnlocked}
          brigadeiroReactionUnlocked={brigadeiroReactionUnlocked}
          isShareModalOpen={isShareModalOpen}
          onShareModalOpenChange={setIsShareModalOpen}
          isCoffeeModalOpen={isCoffeeModalOpen}
          onCoffeeModalOpenChange={setIsCoffeeModalOpen}
          isLayersPanelOpen={isLayersPanelOpen}
          onToggleLayersPanel={() => setIsLayersPanelOpen((open) => !open)}
        />
      )}

      {/* Banner Flutuante de Solicitações de Entrada na Sala de Espera para o Anfitrião */}
      {isOwner && (
        <HostJoinRequestBanner
          board={board}
          onOpenShareModal={() => setIsShareModalOpen(true)}
        />
      )}

      {/* Barra Flutuante de Controle no Modo Apresentação */}
      {isPresentationMode && (
        <PresentationControlBar
          frames={frames}
          currentFrameIndex={currentFrameIndex}
          onNavigateFrame={handleNavigateFrame}
          onExitPresentation={handleExitPresentation}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onResetZoom={handleResetZoom}
          scale={scale}
          isLaserActive={currentTool === 'laser'}
          onToggleLaser={() => setCurrentTool((prev) => (prev === 'laser' ? 'select' : 'laser'))}
          laserColor={laserColor}
          onSelectLaserColor={handleSelectLaserColor}
        />
      )}

      {/* Container Central Flutuante: Timer no topo, Barra de Votação logo abaixo (Acessível em Desktop e Mobile!) */}
      <div className={`fixed ${isMobile ? 'top-16' : 'top-14'} left-1/2 -translate-x-1/2 z-40 flex flex-col items-center gap-2 pointer-events-none max-w-[95vw]`}>
        {/* Timer Colaborativo Flutuante Sincronizado */}
        <BoardTimerWidget
          boardId={boardId || ''}
          userName={currentUser.displayName}
          isOpen={isTimerOpen}
          onClose={() => setIsTimerOpen(false)}
        />

        {/* Barra Flutuante de Votação Ativa */}
        {votingData?.session && votingData.session.status === 'active' && (
          <VotingSessionBar
            boardId={boardId || ''}
            session={votingData.session}
            currentUser={currentUser}
            // Apenas quem criou a sessão pode encerrá-la manualmente
            canManageSession={canEndVotingSession(votingData.session, currentUser, isReadOnly)}
            onEndSession={handleEndVotingSession}
            onToggleComplete={handleToggleVotingComplete}
          />
        )}
      </div>

      {/* Overlay de Reações Flutuantes Globais em Tempo Real */}
      <GlobalReactionsOverlay boardId={boardId || ''} />

      {/* Input oculto para importação de Backup JSON */}
      <input
        ref={importJsonInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleImportJSONFileChange}
      />

      {/* Barra Flutuante de Busca no Quadro (Ctrl+F) */}
      <CanvasSearchBar
        open={isCanvasSearchOpen}
        elements={elements}
        onClose={() => setIsCanvasSearchOpen(false)}
        onFocusElement={handleFocusElement}
      />

      {/* Minimapa Interativo Retrátil (M) */}
      {!isMobile && !isPresentationMode && (
        <BoardMinimap
          open={showMinimap}
          elements={elements}
          stagePos={stagePos}
          scale={scale}
          onNavigateToWorldPoint={handleNavigateMinimapPoint}
          onClose={() => handleToggleMinimap(false)}
        />
      )}

      {/* Toast discreto: outro usuário sobrescreveu um elemento que você editou (LWW) */}
      {overwriteToast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 animate-in fade-in slide-in-from-top-4 duration-300 pointer-events-auto">
          <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-card text-card-foreground shadow-2xl border border-border font-medium text-xs select-none">
            <Edit3 className="size-5 shrink-0 text-muted-foreground" />
            <span>
              {overwriteToast.names.length === 1
                ? `${overwriteToast.names[0]} editou um elemento que você alterou`
                : overwriteToast.names.length === 2
                ? `${overwriteToast.names[0]} e ${overwriteToast.names[1]} editaram elementos que você alterou`
                : `${overwriteToast.names[0]} e ${overwriteToast.names.length - 1} outros editaram elementos que você alterou`}
            </span>
            <button
              type="button"
              onClick={() => setOverwriteToast(null)}
              className="size-5 rounded-full hover:bg-muted flex items-center justify-center text-xs ml-2 cursor-pointer font-bold"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Toast Notificação de Início de Votação para todos na sala */}
      {!isMobile && showVotingToast && votingData?.session && votingData.session.status === 'active' && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 animate-in fade-in slide-in-from-top-4 duration-300 pointer-events-auto">
          <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-amber-500 text-white shadow-2xl border border-amber-600 font-medium text-xs select-none">
            <Vote className="size-5 shrink-0" />
            <div>
              <p className="font-bold">Sessão de Votação Iniciada: {votingData.session.title}</p>
              <p className="text-[11px] text-amber-100">
                Você tem {votingData.session.votesPerPerson} {votingData.session.votesPerPerson === 1 ? 'voto' : 'votos'}. Clique no botão <strong>Votar +</strong> nos itens para participar!
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowVotingToast(false)}
              className="size-5 rounded-full hover:bg-black/20 flex items-center justify-center text-xs ml-2 cursor-pointer font-bold"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Modal de Configuração de Nova Votação */}
      {!isMobile && isVotingSetupOpen && (
        <Suspense fallback={null}>
          <VotingSetupModal
            open={isVotingSetupOpen}
            onOpenChange={setIsVotingSetupOpen}
            currentUser={currentUser}
            selectedElementIds={selectedElementIds}
            lastSession={votingData?.session}
            onStartSession={handleStartVotingSession}
            onOpenResults={() => setIsLeaderboardOpen(true)}
          />
        </Suspense>
      )}

      {/* Modal de Placar / Pódio dos Votos */}
      {!isMobile && isLeaderboardOpen && (
        <Suspense fallback={null}>
          <VotingLeaderboardModal
            boardId={boardId || ''}
            votingData={votingData}
            elements={elements}
            open={isLeaderboardOpen}
            onOpenChange={setIsLeaderboardOpen}
            onFocusElement={handleFocusElement}
            onStartNewSession={() => setIsVotingSetupOpen(true)}
            // Durante sessão ativa, ações administrativas apenas para o criador;
            // com a sessão encerrada, qualquer editor pode gerenciar
            canManage={
              votingData?.session?.status === 'active'
                ? canEndVotingSession(votingData.session, currentUser, isReadOnly)
                : !isReadOnly
            }
          />
        </Suspense>
      )}

      {/* Banner de Modo Seguir Usuário */}
      {followingUserId && !isPresentationMode && !isMobile && (
        <FollowUserBanner
          followingUserName={followingUserName}
          onStopFollowing={handleStopFollowing}
        />
      )}

      {/* Barra de Ferramentas Estilo Miro (Oculta no Modo Apresentação) */}
      {!isPresentationMode && !isMobile && (
        <Toolbar
          currentTool={currentTool}
          onSelectTool={setCurrentTool}
          selectedColor={selectedColor}
          laserColor={laserColor}
          onSelectLaserColor={handleSelectLaserColor}
          onSelectColor={(color) => {
            setSelectedColor(color);
            if (selectedElementIds.length > 0) {
              const batchUpdates: { id: string; updates: Partial<CanvasElement> }[] = [];
              selectedElementIds.forEach((id) => {
                const elem = elements.find((e) => e.id === id);
                if (elem && !elem.locked) {
                  if (['pen', 'line', 'arrow'].includes(elem.type)) {
                    batchUpdates.push({ id, updates: { stroke: color } });
                  } else {
                    batchUpdates.push({ id, updates: { fill: color } });
                  }
                }
              });
              if (batchUpdates.length > 0) {
                void handleBatchUpdateElements(batchUpdates);
              }
            }
          }}
          hasSelection={selectedElementIds.length > 0}
          selectionCount={selectedElementIds.length}
          onDeleteSelected={handleDeleteSelected}
          scale={scale}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onResetZoom={handleResetZoom}
          onOpenStickersModal={() => setIsStickersModalOpen(true)}
          canUndo={historyMeta.canUndo}
          canRedo={historyMeta.canRedo}
          onUndo={handleUndo}
          onRedo={handleRedo}
          penMode={penMode}
          onSelectPenMode={setPenMode}
          penStrokeWidth={penStrokeWidth}
          onSelectPenStrokeWidth={(width) => {
            setPenStrokeWidth(width);
            if (selectedElementIds.length > 0) {
              const batchUpdates: { id: string; updates: Partial<CanvasElement> }[] = [];
              selectedElementIds.forEach((id) => {
                const elem = elements.find((e) => e.id === id);
                if (elem && !elem.locked && ['pen', 'line', 'arrow'].includes(elem.type)) {
                  batchUpdates.push({ id, updates: { strokeWidth: width } });
                }
              });
              if (batchUpdates.length > 0) {
                void handleBatchUpdateElements(batchUpdates);
              }
            }
          }}
          smartDrawing={smartDrawing}
          onToggleSmartDrawing={handleToggleSmartDrawing}
          eraserMode={eraserMode}
          onSelectEraserMode={setEraserMode}
          eraserSize={eraserSize}
          onSelectEraserSize={setEraserSize}
          isCursorChatOpen={isCursorChatOpen}
          onToggleCursorChat={() => {
            setIsCursorChatOpen((prev) => {
              if (!prev) {
                setMouseScreenPos(currentMousePosRef.current);
              }
              return !prev;
            });
          }}
          readOnly={isReadOnly}
          canCommentOnly={isCommentOnly}
          position={toolbarPosition}
          onOpenShortcuts={() => setIsShortcutsModalOpen(true)}
          showMinimap={showMinimap}
          onToggleMinimap={() => handleToggleMinimap()}
          onOpenTemplates={() => setIsSprintTemplatesOpen(true)}
        />
      )}

      {/* Chat do Cursor Interativo (Figma Style) */}
      {!isPresentationMode && !isMobile && (
        <CursorChat
          boardId={boardId || ''}
          currentUser={currentUser}
          isOpen={isCursorChatOpen}
          onClose={() => setIsCursorChatOpen(false)}
          onSendMessage={(msg) => presenceControls.current?.sendCursorMessage(msg)}
          onCommitMessage={handleCommitMessage}
          mouseScreenPos={mouseScreenPos}
        />
      )}

      {/* Balão de Mensagem do Próprio Usuário Flutuando no Cursor Local */}
      {myActiveMessage && !isCursorChatOpen && !isPresentationMode && !isMobile && (
        <div
          className="fixed pointer-events-none z-50 animate-cursor-bubble origin-top-left w-max max-w-[320px]"
          style={{
            left: mouseScreenPos.x + 16,
            top: mouseScreenPos.y + 20,
          }}
        >
          {/^(\p{Extended_Pictographic}|\s)+$/u.test(myActiveMessage.trim()) ? (
            <div className="text-3xl filter drop-shadow-md select-none transform hover:scale-110 transition-transform">
              {myActiveMessage}
            </div>
          ) : (
            <div className="relative bg-card/95 dark:bg-card/95 text-foreground px-3.5 py-1.5 rounded-2xl rounded-tl-xs border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.18)] backdrop-blur-md w-max max-w-[320px] text-xs font-medium leading-relaxed whitespace-normal break-words">
              {myActiveMessage}
              {/* Rabicho do balão */}
              <div className="absolute -top-1.5 left-2 size-2.5 bg-card/95 border-l border-t border-border/80 rotate-45" />
            </div>
          )}
        </div>
      )}

      {/* Modal de Imagens, Stickers, Emojis e GIFs */}
      {!isMobile && isStickersModalOpen && (
        <Suspense fallback={null}>
          <StickersModal
            open={isStickersModalOpen}
            onOpenChange={setIsStickersModalOpen}
            onInsertMedia={handleInsertMedia}
            onBatchInsertMedia={handleBatchInsertMedia}
          />
        </Suspense>
      )}

      {/* Modal de Atalhos do Teclado */}
      {!isMobile && isShortcutsModalOpen && (
        <Suspense fallback={null}>
          <KeyboardShortcutsModal
            open={isShortcutsModalOpen}
            onOpenChange={setIsShortcutsModalOpen}
          />
        </Suspense>
      )}

      {/* Modal de Troca de Nome e Perfil (Convidado & Usuário) */}
      {!isMobile && currentUser && (
        <EditProfileModal
          open={isEditProfileOpen}
          onOpenChange={setIsEditProfileOpen}
          currentUser={currentUser}
          onSave={handleSaveProfile}
        />
      )}

      {/* Paleta de Comandos Global e Contextual (Cmd+K / Ctrl+K) */}
      {!isMobile && <CommandPalette
        open={isCommandPaletteOpen}
        onOpenChange={setIsCommandPaletteOpen}
        boardContext={{
          boardTitle: board?.title || 'Quadro sem título',
          isAnonymous: currentUser?.isAnonymous,
          isReadOnly,
          isCommentOnly,
          frames,
          currentTool,
          selectedCount: selectedElementIds.length,
          canUndo: historyMeta.canUndo,
          onUndo: handleUndo,
          canRedo: historyMeta.canRedo,
          onRedo: handleRedo,
          onAlignElements: handleAlignSelectedElements,
          onOpenEditProfile: () => setIsEditProfileOpen(true),
          onOpenCoffee: () => setIsCoffeeModalOpen(true),
          onSelectTool: setCurrentTool,
          onJumpToFrame: handleJumpToFrame,
          onStartTimer: handleStartTimerQuick,
          onToggleTimer: handleToggleTimer,
          onOpenVoting: handleOpenVoting,
          onEnterPresentation: handleEnterPresentation,
          onOpenTemplates: () => setIsSprintTemplatesOpen(true),
          onOpenStickers: () => setIsStickersModalOpen(true),
          onOpenShortcuts: () => setIsShortcutsModalOpen(true),
          onExportPNG: handleExportPNG,
          onExportSVG: handleExportSVG,
          onExportPDF: handleExportPDF,
          onExportJSON: handleExportJSON,
          onImportJSON: handleTriggerImportJSON,
          onOpenSearch: () => setIsCanvasSearchOpen(true),
          onToggleMinimap: () => handleToggleMinimap(),
          showMinimap,
          onGroupElements: handleGroupSelectedFromBoard,
          onUngroupElements: handleUngroupSelectedFromBoard,
          onShare: () => setIsShareModalOpen(true),
          onCopyLink: handleCopyShareLink,
          onResetZoom: handleResetZoom,
          onFitToContent: handleFitToContent,
          onOpenCursorChat: () => {
            setMouseScreenPos(currentMousePosRef.current);
            setIsCursorChatOpen(true);
          },
          onBackToDashboard: () => navigate('/'),
          onLogout: logout,
          onToggleTheme: toggleTheme,
          isDarkMode: isDark,
          showGrid,
          onToggleGrid: handleToggleGrid,
          smartGuides: smartGuidesEnabled,
          onToggleSmartGuides: handleToggleSmartGuides,
          smartDrawing,
          onToggleSmartDrawing: handleToggleSmartDrawing,
          showRemoteCursors,
          onToggleRemoteCursors: handleToggleRemoteCursors,
          gridType,
          onChangeGridType: handleChangeGridType,
          gridSize,
          onChangeGridSize: handleChangeGridSize,
          gridOpacity,
          onChangeGridOpacity: handleChangeGridOpacity,
        }}
      />}

      {/* Modal de Templates de Sprint (Disparado via Toolbar / Atalho S / Command Palette) */}
      {!isMobile && isSprintTemplatesOpen && (
        <SprintTemplatesModal
          open={isSprintTemplatesOpen}
          onOpenChange={setIsSprintTemplatesOpen}
          onInsertTemplate={handleInsertSprintTemplate}
        />
      )}

      {/* Camada de Feixes e Ponteiros Laser ao Vivo (Colaborativo e Local para todas as telas) */}
      <LaserTrailOverlay
        currentTool={currentTool}
        currentUser={currentUser}
        laserColor={laserColor}
        localLaserPosRef={localLaserPosRef}
        isLocalDrawingRef={isLocalLaserDrawingRef}
        localPointsRef={localLaserPointsRef}
        remoteUsers={remoteUsers}
      />

      {/* Camada de Cursores Remotos Voando na Tela */}
      {showRemoteCursors && !isMobile && (
        <RemoteCursors
          remoteUsers={remoteUsers}
        />
      )}

      {/* Canvas Principal com Konva */}
      <WhiteboardCanvas
        boardId={boardId || ''}
        currentUser={currentUser}
        elements={elements}
        remoteUsers={remoteUsers}
        currentTool={currentTool}
        selectedColor={selectedColor}
        onSelectTool={setCurrentTool}
        onLaserDown={handleLaserDown}
        onLaserMove={handleLaserMove}
        onLaserUp={handleLaserUp}
        laserColor={laserColor}
        localLaserPosRef={localLaserPosRef}
        isLocalLaserDrawingRef={isLocalLaserDrawingRef}
        localLaserPointsRef={localLaserPointsRef}
        onAddElement={handleAddElement}
        onBatchAddElements={handleBatchAddElements}
        onUpdateElement={handleUpdateElement}
        onBatchUpdateElements={handleBatchUpdateElements}
        onDeleteElement={handleDeleteElement}
        onBatchDeleteElements={handleBatchDeleteElements}
        onBatchDuplicateElements={handleBatchDuplicateElements}
        onCursorMove={handleCursorMove}
        selectedIds={selectedElementIds}
        onSelectionChange={handleSelectionChange}
        scale={scale}
        stagePos={stagePos}
        onStageChange={handleStageChange}
        onToggleReaction={handleToggleReaction}
        penMode={penMode}
        penStrokeWidth={penStrokeWidth}
        smartDrawing={smartDrawing}
        onToggleSmartDrawing={handleToggleSmartDrawing}
        eraserMode={eraserMode}
        eraserSize={eraserSize}
        onStartPartialErase={handleStartPartialErase}
        onFinishPartialErase={handleFinishPartialErase}
        onCanvasClick={handleCanvasClick}
        onMouseScreenPosChange={handleMouseScreenPosChange}
        votingData={votingData}
        onToggleVote={handleAddVote}
        onAddVote={handleAddVote}
        onRemoveVote={handleRemoveVote}
        readOnly={isReadOnly}
        canCommentOnly={isCommentOnly}
        onOpenShortcuts={handleOpenShortcuts}
        onOpenTemplates={handleOpenTemplates}
        onOpenStickers={handleOpenStickers}
        onResetZoom={handleResetZoom}
        onOpenSearch={() => setIsCanvasSearchOpen(true)}
        onToggleMinimap={() => handleToggleMinimap()}
        showMinimap={showMinimap}
        isDarkMode={isDark}
        gridType={gridType}
        gridSize={gridSize}
        gridOpacity={gridOpacity}
        showGrid={showGrid}
        onToggleGrid={handleToggleGrid}
        smartGuidesEnabled={smartGuidesEnabled}
        onToggleSmartGuides={handleToggleSmartGuides}
        mirioReactionUnlocked={mirioReactionUnlocked}
        ditadorReactionUnlocked={ditadorReactionUnlocked}
        brigadeiroReactionUnlocked={brigadeiroReactionUnlocked}
        boardMembers={board?.members}
        boardOwner={{ id: board?.ownerId, name: board?.ownerName }}
      />

      {/* Painel de Camadas (somente desktop) */}
      {!isMobile && isLayersPanelOpen && (
        <LayersPanel
          elements={elements}
          selectedIds={selectedElementIds}
          onSelectionChange={handleSelectionChange}
          onReorder={handleBatchUpdateElements}
          onClose={() => setIsLayersPanelOpen(false)}
          isReadOnly={isReadOnly}
          isCommentOnly={isCommentOnly}
        />
      )}
    </div>
  );
};
