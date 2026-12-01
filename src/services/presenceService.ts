import { 
  ref, 
  set, 
  update, 
  remove, 
  onValue,
  onChildAdded,
  onChildChanged,
  onChildRemoved,
  onDisconnect, 
  serverTimestamp 
} from 'firebase/database';
import { rtdb, isFirebaseConfigured } from '../config/firebase';
import type { CurrentUser, UserPresence } from '../types/board';
import { reactionService } from './reactionService';
import {
  resolveAvatarUrlFromSync,
  serializeAvatarUrlForSync,
} from '../utils/avatarPresets';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function sanitizePresenceName(name?: string | null): string {
  const clean = (name || '').trim();
  return clean ? clean.slice(0, 50) : 'Colega';
}

function sanitizePresenceColor(color?: string | null): string {
  return color && HEX_COLOR_RE.test(color) ? color : '#3b82f6';
}

export const presenceService = {
  joinBoard(
    boardId: string, 
    user: CurrentUser, 
    onPresenceUpdate: (users: UserPresence[]) => void
  ): {
    updateCursor: (
      x: number, 
      y: number, 
      activeTool?: string,
      laser?: { isDrawing: boolean; points?: Array<[number, number]>; color?: string; timestamp: number } | null
    ) => boolean;
    updateSelection: (elementId: string | null) => void;
    sendCursorMessage: (message: string | null) => void;
    triggerCursorClick: () => void;
    sendReaction?: (emoji: string, origin?: { x: number; y: number }) => void;
    updateProfile: (name: string, color?: string, photoURL?: string | null) => void;
    leaveBoard: () => void;
  } {
    let lastCursorUpdate = 0;
    let lastSentX = -9999;
    let lastSentY = -9999;
    let lastSentTool: string | undefined = undefined;
    let lastSentLaserColor: string | undefined = undefined;

    // Calibrado para 50ms (~20 fps de rede): com a interpolação LERP de 60/120fps no cliente,
    // o movimento permanece 100% fluido enquanto reduz em 40% as gravações e o consumo de dados do RTDB
    const THROTTLE_MS = 50;
    const MIN_DISTANCE_PX = 2; // Ignora tremores ou micro-movimentos menores que 2px

    if (!isFirebaseConfigured || !rtdb) {
      // Fallback BroadcastChannel para testar cursores entre abas locais
      const channel = new BroadcastChannel(`mirio_presence_${boardId}`);
      const localUsers: Record<string, UserPresence> = {};

      const broadcastState = (partial: Partial<UserPresence>) => {
        const current = localUsers[user.uid] || {
          userId: user.uid,
          name: user.displayName || 'Colega',
          color: user.color || '#3b82f6',
          photoURL: user.photoURL || null,
          isAnonymous: user.isAnonymous,
          cursor: null,
          selectedElementId: null,
          lastSeen: Date.now(),
        };

        const payload: UserPresence = {
          ...current,
          ...partial,
          userId: user.uid,
          name: partial.name || current.name || user.displayName || 'Colega',
          color: partial.color || current.color || user.color || '#3b82f6',
          photoURL: user.photoURL || null,
          isAnonymous: user.isAnonymous,
          lastSeen: Date.now(),
        };
        localUsers[user.uid] = payload;
        channel.postMessage({ type: 'presence', data: payload });
        onPresenceUpdate(Object.values(localUsers).filter(u => u.userId !== user.uid));
      };

      channel.onmessage = (event) => {
        if (event.data?.type === 'presence') {
          const remote = event.data.data as UserPresence;
          if (remote) {
            remote.userId = remote.userId || 'remote';
            remote.name = remote.name || 'Colega';
            remote.color = remote.color || '#3b82f6';
          }
          if (remote.reaction && remote.reaction.id && remote.userId !== user.uid) {
            reactionService.dispatchReaction(boardId, {
              id: remote.reaction.id,
              emoji: remote.reaction.emoji,
              userName: remote.reaction.userName || remote.name || 'Colega',
              timestamp: remote.reaction.timestamp,
              originX: remote.reaction.originX,
              originY: remote.reaction.originY,
            });
          }
          localUsers[remote.userId] = remote;
          const now = Date.now();
          Object.keys(localUsers).forEach(id => {
            if (now - localUsers[id].lastSeen > 15000) {
              delete localUsers[id];
            }
          });
          onPresenceUpdate(Object.values(localUsers).filter(u => u.userId !== user.uid));
        } else if (event.data?.type === 'leave') {
          delete localUsers[event.data.userId];
          onPresenceUpdate(Object.values(localUsers).filter(u => u.userId !== user.uid));
        }
      };

      // Anuncia entrada
      broadcastState({ cursor: null, selectedElementId: null });

      return {
        updateCursor: (
          x: number, 
          y: number, 
          activeTool?: string,
          laser?: { isDrawing: boolean; points?: Array<[number, number]>; color?: string; timestamp: number } | null
        ): boolean => {
          const now = Date.now();
          const dist = Math.hypot(x - lastSentX, y - lastSentY);
          const hasLaserActivity = Boolean(laser?.isDrawing || (laser?.points && laser.points.length > 0));
          const laserColorChanged = Boolean(laser?.color && laser.color !== lastSentLaserColor);
          if (
            laserColorChanged ||
            (now - lastCursorUpdate >= THROTTLE_MS &&
              (dist >= MIN_DISTANCE_PX || activeTool !== lastSentTool || hasLaserActivity))
          ) {
            lastCursorUpdate = now;
            lastSentX = x;
            lastSentY = y;
            lastSentTool = activeTool;
            if (laser?.color) lastSentLaserColor = laser.color;
            broadcastState({ 
              cursor: { x: Math.round(x), y: Math.round(y) }, 
              activeTool,
              ...(laser !== undefined ? { laser } : {})
            });
            return true;
          }
          return false;
        },
        updateSelection: (selectedElementId: string | null) => {
          broadcastState({ selectedElementId });
        },
        sendCursorMessage: (message: string | null) => {
          broadcastState({ 
            message, 
            messageTimestamp: message ? Date.now() : null 
          });
        },
        triggerCursorClick: () => {
          broadcastState({ lastClickTimestamp: Date.now() });
        },
        sendReaction: (emoji: string, origin?: { x: number; y: number }) => {
          const eventId = `${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
          broadcastState({
            reaction: {
              id: eventId,
              emoji,
              userName: user.displayName,
              timestamp: Date.now(),
              originX: origin?.x,
              originY: origin?.y,
            }
          });
        },
        updateProfile: (name: string, color?: string, photoURL?: string | null) => {
          if (localUsers[user.uid]) {
            localUsers[user.uid].name = name;
            if (color) localUsers[user.uid].color = color;
            if (photoURL !== undefined) localUsers[user.uid].photoURL = photoURL;
          }
          broadcastState({
            name,
            ...(color ? { color } : {}),
            ...(photoURL !== undefined ? { photoURL } : {}),
          });
        },
        leaveBoard: () => {
          channel.postMessage({ type: 'leave', userId: user.uid });
          channel.close();
        }
      };
    }

    const userRef = ref(rtdb, `presence/${boardId}/${user.uid}`);
    const boardPresenceRef = ref(rtdb, `presence/${boardId}`);
    const connectedRef = ref(rtdb, '.info/connected');

    const latestBaseState: UserPresence = {
      userId: user.uid,
      name: sanitizePresenceName(user.displayName),
      color: sanitizePresenceColor(user.color),
      photoURL: serializeAvatarUrlForSync(user.photoURL),
      isAnonymous: Boolean(user.isAnonymous),
      cursor: null,
      selectedElementId: null,
      lastSeen: Date.now(),
    };

    const seedPresence = () => {
      onDisconnect(userRef).remove().catch(() => {});
      set(userRef, {
        ...latestBaseState,
        lastSeen: Date.now(),
      }).catch((err) => {
        console.warn('Falha ao registrar presença no RTDB:', err);
      });
    };

    // Registra presença imediatamente e re-registra automaticamente após reconexões do RTDB
    seedPresence();
    const unsubConnected = onValue(connectedRef, (snap) => {
      if (snap.val() === true) {
        seedPresence();
      }
    });

    // Heartbeat leve a cada 20 segundos para manter status sem sobrecarregar com timestamp a cada tick do mouse
    const heartbeatInterval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        update(userRef, { lastSeen: serverTimestamp() }).catch(() => {});
      }
    }, 20000);

    // Quando o usuário minimiza a aba, remove o cursor para que os colegas não vejam cursor fantasma
    const handleVisibilityChange = () => {
      if (document.hidden) {
        update(userRef, { cursor: null }).catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Otimização de Egress de Rede no RTDB (Plano Gratuito Spark com 10 GB/mês):
    // Em vez de escutar onValue(boardPresenceRef) que transfere todos os usuários a cada movimento de qualquer mouse,
    // usamos escutas granulares de nós filhos (onChildAdded, onChildChanged, onChildRemoved).
    // O tráfego de download é reduzido em até 85%, e a notificação é sincronizada com requestAnimationFrame
    // para evitar múltiplos re-renders desnecessários do React.
    const remoteUsersMap = new Map<string, UserPresence>();
    let rafNotifyId: number | null = null;

    const scheduleNotify = () => {
      if (rafNotifyId !== null) return;
      rafNotifyId = requestAnimationFrame(() => {
        rafNotifyId = null;
        const remoteUsers = Array.from(remoteUsersMap.values()).filter((u) => u.userId !== user.uid);
        onPresenceUpdate(remoteUsers);
      });
    };

    const handleRemoteReaction = (data: UserPresence | null) => {
      if (data && data.reaction && data.reaction.id && data.userId !== user.uid) {
        reactionService.dispatchReaction(boardId, {
          id: data.reaction.id,
          emoji: data.reaction.emoji,
          userName: data.reaction.userName || data.name || 'Colega',
          timestamp: data.reaction.timestamp,
          originX: data.reaction.originX,
          originY: data.reaction.originY,
        });
      }
    };

    const unsubAdded = onChildAdded(boardPresenceRef, (snapshot) => {
      const data = snapshot.val() as UserPresence | null;
      if (data && snapshot.key) {
        const remoteUid = data.userId || snapshot.key;
        if (remoteUid !== user.uid) {
          const sanitized: UserPresence = {
            ...data,
            userId: remoteUid,
            name: data.name || 'Colega',
            color: data.color || '#3b82f6',
            photoURL: resolveAvatarUrlFromSync(data.photoURL),
            isAnonymous: data.isAnonymous,
          };
          if (sanitized.reaction?.timestamp && Date.now() - sanitized.reaction.timestamp < 4000) {
            handleRemoteReaction(sanitized);
          }
          remoteUsersMap.set(snapshot.key, sanitized);
          scheduleNotify();
        }
      }
    });

    const hasVisualPresenceChanged = (prev: UserPresence | undefined, next: UserPresence): boolean => {
      if (!prev) return true;
      return (
        prev.name !== next.name ||
        prev.color !== next.color ||
        prev.photoURL !== next.photoURL ||
        prev.selectedElementId !== next.selectedElementId ||
        prev.activeTool !== next.activeTool ||
        prev.message !== next.message ||
        prev.messageTimestamp !== next.messageTimestamp ||
        prev.lastClickTimestamp !== next.lastClickTimestamp ||
        prev.cursor?.x !== next.cursor?.x ||
        prev.cursor?.y !== next.cursor?.y ||
        prev.laser?.isDrawing !== next.laser?.isDrawing ||
        prev.laser?.color !== next.laser?.color ||
        prev.laser?.timestamp !== next.laser?.timestamp
      );
    };

    const unsubChanged = onChildChanged(boardPresenceRef, (snapshot) => {
      const data = snapshot.val() as UserPresence | null;
      if (data && snapshot.key) {
        const remoteUid = data.userId || snapshot.key;
        if (remoteUid !== user.uid) {
          const sanitized: UserPresence = {
            ...data,
            userId: remoteUid,
            name: data.name || 'Colega',
            color: data.color || '#3b82f6',
            photoURL: resolveAvatarUrlFromSync(data.photoURL),
            isAnonymous: data.isAnonymous,
          };
          handleRemoteReaction(sanitized);
          const prev = remoteUsersMap.get(snapshot.key);
          remoteUsersMap.set(snapshot.key, sanitized);
          // Evita re-renderizar BoardPage/cursores remotos quando apenas 'reaction' ou 'lastSeen' mudarem
          if (hasVisualPresenceChanged(prev, sanitized)) {
            scheduleNotify();
          }
        }
      }
    });

    const unsubRemoved = onChildRemoved(boardPresenceRef, (snapshot) => {
      if (snapshot.key) {
        remoteUsersMap.delete(snapshot.key);
        scheduleNotify();
      }
    });

    return {
      updateCursor: (
        x: number, 
        y: number, 
        activeTool?: string,
        laser?: { isDrawing: boolean; points?: Array<[number, number]>; color?: string; timestamp: number } | null
      ): boolean => {
        if (document.hidden) return false;
        const now = Date.now();
        const dist = Math.hypot(x - lastSentX, y - lastSentY);
        const hasLaserActivity = Boolean(laser?.isDrawing || (laser?.points && laser.points.length > 0));
        const laserColorChanged = Boolean(laser?.color && laser.color !== lastSentLaserColor);

        if (
          laserColorChanged ||
          (now - lastCursorUpdate >= THROTTLE_MS &&
            (dist >= MIN_DISTANCE_PX || activeTool !== lastSentTool || hasLaserActivity))
        ) {
          lastCursorUpdate = now;
          lastSentX = x;
          lastSentY = y;
          lastSentTool = activeTool;
          if (laser?.color) lastSentLaserColor = laser.color;

          // Envia coordenadas, ferramenta e estado do laser efêmero
          update(userRef, {
            cursor: { x: Math.round(x), y: Math.round(y) },
            ...(activeTool ? { activeTool } : {}),
            ...(laser !== undefined ? { laser } : {})
          }).catch(() => {});
          return true;
        }
        return false;
      },
      updateSelection: (selectedElementId: string | null) => {
        update(userRef, {
          selectedElementId,
        }).catch(() => {});
      },
      sendCursorMessage: (message: string | null) => {
        update(userRef, {
          message,
          messageTimestamp: message ? Date.now() : null,
          lastSeen: serverTimestamp(),
        }).catch(() => {});
      },
      triggerCursorClick: () => {
        update(userRef, {
          lastClickTimestamp: Date.now(),
        }).catch(() => {});
      },
      sendReaction: (emoji: string, origin?: { x: number; y: number }) => {
        const eventId = `${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
        update(userRef, {
          reaction: {
            id: eventId,
            emoji,
            userName: user.displayName,
            timestamp: Date.now(),
            originX: origin?.x,
            originY: origin?.y,
          },
          lastSeen: serverTimestamp(),
        }).catch(() => {});
      },
      updateProfile: (name: string, color?: string, photoURL?: string | null) => {
        const cleanName = sanitizePresenceName(name);
        const cleanColor = color ? sanitizePresenceColor(color) : undefined;
        const cleanPhoto = photoURL !== undefined ? serializeAvatarUrlForSync(photoURL) : undefined;
        latestBaseState.name = cleanName;
        if (cleanColor) latestBaseState.color = cleanColor;
        if (cleanPhoto !== undefined) latestBaseState.photoURL = cleanPhoto;
        update(userRef, {
          name: cleanName,
          ...(cleanColor ? { color: cleanColor } : {}),
          ...(cleanPhoto !== undefined ? { photoURL: cleanPhoto } : {}),
        }).catch(() => {});
      },
      leaveBoard: () => {
        clearInterval(heartbeatInterval);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        if (rafNotifyId !== null) {
          cancelAnimationFrame(rafNotifyId);
        }
        unsubConnected();
        unsubAdded();
        unsubChanged();
        unsubRemoved();
        remove(userRef).catch(() => {});
      }
    };
  }
};
