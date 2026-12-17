import type { AvatarConfig, MatchState } from '../shared/types.ts';

export interface MultiplayerCallbacks {
  onStateSync: (state: MatchState, toast?: string) => void;
  onJoined: (info: { roomCode: string; playerId: string; isSpectator: boolean; state: MatchState }) => void;
  onError: (message: string) => void;
  onConnectionChange: (connected: boolean) => void;
}

const SESSION_KEY = 'bto_active_session';

export function getSavedSession(): { roomCode: string; playerId: string; playerName: string } | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveSession(roomCode: string, playerId: string, playerName: string): void {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ roomCode, playerId, playerName }));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSession(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore
  }
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private callbacks: MultiplayerCallbacks;
  private joinPayload: Record<string, unknown> | null = null;
  private reconnectTimer: number | null = null;
  private reconnectAttempts = 0;
  private manualClose = false;
  private lastSyncedUpdatedAt = 0;
  private lastRollSentAt = 0;

  constructor(callbacks: MultiplayerCallbacks) {
    this.callbacks = callbacks;
  }

  connectAndJoin(params: {
    roomCode: string;
    playerId?: string;
    playerName: string;
    userId?: string | null;
    profileKey?: string | null;
    asSpectator?: boolean;
    avatar?: AvatarConfig;
    equippedDiceId?: string;
  }): void {
    this.manualClose = false;
    this.lastSyncedUpdatedAt = 0;
    this.joinPayload = {
      type: 'room:join',
      roomCode: params.roomCode.toUpperCase(),
      playerId: params.playerId,
      playerName: params.playerName,
      userId: params.userId ?? null,
      profileKey: params.profileKey ?? null,
      asSpectator: Boolean(params.asSpectator),
      avatar: params.avatar,
      equippedDiceId: params.equippedDiceId,
    };
    this.openSocket();
  }

  private openSocket(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      this.ws.close();
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.reconnectAttempts = 0;
      this.callbacks.onConnectionChange(true);
      if (this.joinPayload) {
        ws.send(JSON.stringify(this.joinPayload));
      }
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg.type === 'room:joined') {
          if (this.joinPayload) {
            this.joinPayload.playerId = msg.playerId;
          }
          if (!msg.isSpectator) {
            saveSession(msg.roomCode, msg.playerId, String(this.joinPayload?.playerName || 'ผู้บริหาร'));
          }
          const incoming = msg.state as MatchState;
          this.lastSyncedUpdatedAt = incoming?.updatedAt || 0;
          this.callbacks.onJoined({
            roomCode: msg.roomCode,
            playerId: msg.playerId,
            isSpectator: Boolean(msg.isSpectator),
            state: incoming,
          });
        } else if (msg.type === 'state:sync') {
          const incoming = msg.state as MatchState;
          // Discard stale out-of-order frames under high network jitter
          if (incoming?.updatedAt && incoming.updatedAt < this.lastSyncedUpdatedAt) {
            return;
          }
          this.lastSyncedUpdatedAt = incoming?.updatedAt || this.lastSyncedUpdatedAt;
          this.callbacks.onStateSync(incoming, msg.toast);
        } else if (msg.type === 'error') {
          this.callbacks.onError(String(msg.message || 'เกิดข้อผิดพลาดจากเซิร์ฟเวอร์'));
        }
      } catch {
        // Ignore non-JSON frames
      }
    };

    ws.onclose = () => {
      this.callbacks.onConnectionChange(false);
      if (!this.manualClose && this.joinPayload) {
        const delay = Math.min(8000, 1000 * Math.pow(1.6, this.reconnectAttempts));
        this.reconnectAttempts += 1;
        this.reconnectTimer = window.setTimeout(() => this.openSocket(), delay);
      }
    };

    ws.onerror = () => {
      // Handled via onclose reconnect
    };
  }

  sendAction(type: string, payload: Record<string, unknown> = {}): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.callbacks.onError('กำลังเชื่อมต่อเซิร์ฟเวอร์เกมอีกครั้ง... กรุณาลองใหม่ในอีกสักครู่');
      return false;
    }
    if (type === 'game:roll') {
      const now = Date.now();
      if (now - this.lastRollSentAt < 450) {
        return false;
      }
      this.lastRollSentAt = now;
    }
    const idempotencyKey = `k_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    this.ws.send(JSON.stringify({ type, idempotencyKey, ...payload }));
    return true;
  }

  disconnect(): void {
    this.manualClose = true;
    this.joinPayload = null;
    this.lastSyncedUpdatedAt = 0;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    clearSession();
  }
}
