/**
 * src/server/roomDurableObject.ts
 * Durable Object: 1 instance = 1 ห้องเกม (room_code)
 *  - เก็บ RoomState ใน DO storage (SQLite-backed)
 *  - snapshot ลง D1 (room_snapshots) เพื่อกู้คืน / ดูย้อนหลัง
 *  - WebSocket แบบ hibernation (ไม่กิน CPU ตอนไม่มีข้อความ)
 */

import { DurableObject } from 'cloudflare:workers';

export interface Env {
  DB: D1Database;
  ROOMS: DurableObjectNamespace;
}

export interface RoomPlayer {
  accountId: string | null;
  name: string;
  level: number;
  sect: string;
  x: number;
  y: number;
  facing: string;
  hp: number;
  joinedAt: number;
  lastSeenAt: number;
}

export interface RoomState {
  code: string;
  status: 'waiting' | 'playing' | 'finished';
  round: number;
  players: Record<string, RoomPlayer>;
  startedAt: number | null;
  updatedAt: number;
}

const STATE_KEY = 'state';
const SNAPSHOT_TABLE = 'room_snapshots';
const AUTOSAVE_MS = 30_000;
const MAX_PLAYERS = 32;

let snapshotTableReady = false;

const nowSec = () => Math.floor(Date.now() / 1000);

function emptyState(code: string): RoomState {
  return {
    code,
    status: 'waiting',
    round: 0,
    players: {},
    startedAt: null,
    updatedAt: nowSec(),
  };
}

/** สร้างตาราง room_snapshots ถ้ายังไม่มี (idempotent) */
async function ensureSnapshotTable(db: D1Database): Promise<void> {
  if (snapshotTableReady) return;
  try {
    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS ${SNAPSHOT_TABLE} (
          room_code TEXT PRIMARY KEY,
          state_json TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        )`
      )
      .run();
    await db
      .prepare(
        `CREATE INDEX IF NOT EXISTS idx_room_snapshots_updated
         ON ${SNAPSHOT_TABLE} (updated_at DESC)`
      )
      .run();
    snapshotTableReady = true;
  } catch (err) {
    console.error('ensureSnapshotTable failed', err);
  }
}

export class RoomDurableObject extends DurableObject<Env> {
  private cache: RoomState | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
  }

  /* ---------------- state ---------------- */

  private roomCode(): string {
    return (this.ctx.id as DurableObjectId & { name?: string }).name ?? 'default';
  }

  private async load(): Promise<RoomState> {
    if (this.cache) return this.cache;
    const stored = await this.ctx.storage.get<RoomState>(STATE_KEY);
    this.cache = stored ?? emptyState(this.roomCode());
    return this.cache;
  }

  private async save(): Promise<RoomState> {
    const s = await this.load();
    s.updatedAt = nowSec();
    await this.ctx.storage.put(STATE_KEY, s);
    return s;
  }

  /** เขียน snapshot ลง D1 */
  private async snapshot(): Promise<void> {
    const s = await this.load();
    await ensureSnapshotTable(this.env.DB);
    const ts = nowSec();
    try {
      await this.env.DB.prepare(
        `INSERT INTO ${SNAPSHOT_TABLE} (room_code, state_json, created_at, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(room_code) DO UPDATE SET
           state_json = excluded.state_json,
           updated_at = excluded.updated_at`
      )
        .bind(s.code, JSON.stringify(s), ts, ts)
        .run();
    } catch (err) {
      console.error('snapshot failed', err);
    }
  }

  /* ---------------- websocket helpers ---------------- */

  private attachment(ws: WebSocket): { key: string; accountId: string | null; name: string } | null {
    try {
      return (ws.deserializeAttachment() as any) ?? null;
    } catch {
      return null;
    }
  }

  private broadcast(payload: unknown, exclude?: WebSocket): void {
    const text = JSON.stringify(payload);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === exclude) continue;
      try {
        ws.send(text);
      } catch {
        /* ปิดไปแล้ว */
      }
    }
  }

  /* ---------------- HTTP / WS entry ---------------- */

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    // GET ธรรมดา = ดูสถานะห้อง
    if (request.headers.get('Upgrade') !== 'websocket') {
      const s = await this.load();
      return Response.json({
        ok: true,
        room: s,
        sockets: this.ctx.getWebSockets().length,
      });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
    this.ctx.acceptWebSocket(server);
    await this.ctx.storage.setAlarm(Date.now() + AUTOSAVE_MS);

    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== 'string') return;

    let msg: any;
    try {
      msg = JSON.parse(message);
    } catch {
      return;
    }

    const s = await this.load();

    switch (msg?.type) {
      case 'join': {
        if (Object.keys(s.players).length >= MAX_PLAYERS) {
          ws.send(JSON.stringify({ type: 'error', error: 'room is full' }));
          return;
        }
        const key = String(msg.accountId ?? crypto.randomUUID());
        const player: RoomPlayer = {
          accountId: msg.accountId ?? null,
          name: String(msg.name ?? 'unknown').slice(0, 32),
          level: Number(msg.level) || 1,
          sect: String(msg.sect ?? 'tiger_fist').slice(0, 32),
          x: Number(msg.x) || 0,
          y: Number(msg.y) || 0,
          facing: String(msg.facing ?? 'down').slice(0, 16),
          hp: Number(msg.hp) || 100,
          joinedAt: nowSec(),
          lastSeenAt: nowSec(),
        };
        s.players[key] = player;
        ws.serializeAttachment({ key, accountId: player.accountId, name: player.name });
        await this.save();

        ws.send(JSON.stringify({ type: 'welcome', key, room: s }));
        this.broadcast({ type: 'joined', key, player }, ws);
        break;
      }

      case 'move': {
        const me = this.attachment(ws);
        if (!me) return;
        const p = s.players[me.key];
        if (!p) return;
        p.x = Number(msg.x) || p.x;
        p.y = Number(msg.y) || p.y;
        p.facing = String(msg.facing ?? p.facing).slice(0, 16);
        p.lastSeenAt = nowSec();
        await this.save();
        this.broadcast({ type: 'moved', key: me.key, x: p.x, y: p.y, facing: p.facing }, ws);
        break;
      }

      case 'action': {
        const me = this.attachment(ws);
        if (!me) return;
        const p = s.players[me.key];
        if (p) p.lastSeenAt = nowSec();
        this.broadcast(
          { type: 'action', key: me.key, action: msg.action ?? null, payload: msg.payload ?? null, at: nowSec() },
          ws
        );
        break;
      }

      case 'chat': {
        const me = this.attachment(ws);
        this.broadcast({
          type: 'chat',
          from: me?.name ?? 'unknown',
          text: String(msg.text ?? '').slice(0, 500),
          at: nowSec(),
        });
        break;
      }

      case 'start': {
        s.status = 'playing';
        s.round += 1;
        s.startedAt = nowSec();
        await this.save();
        this.broadcast({ type: 'started', round: s.round, startedAt: s.startedAt });
        break;
      }

      case 'finish': {
        s.status = 'finished';
        await this.save();
        await this.snapshot();
        this.broadcast({ type: 'finished', room: s });
        break;
      }

      case 'ping': {
        ws.send(JSON.stringify({ type: 'pong', at: nowSec() }));
        break;
      }

      default:
        break;
    }
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string): Promise<void> {
    const me = this.attachment(ws);
    const s = await this.load();

    if (me && s.players[me.key]) {
      delete s.players[me.key];
      await this.save();
      this.broadcast({ type: 'left', key: me.key, name: me.name });
    }

    try {
      ws.close(code, reason);
    } catch {
      /* ปิดไปแล้ว */
    }
  }

  async webSocketError(ws: WebSocket, error: unknown): Promise<void> {
    console.error('room websocket error', error);
    try {
      ws.close(1011, 'error');
    } catch {
      /* ปิดไปแล้ว */
    }
  }

  /* ---------------- alarm: autosave ---------------- */

  async alarm(): Promise<void> {
    await this.snapshot();
    if (this.ctx.getWebSockets().length > 0) {
      await this.ctx.storage.setAlarm(Date.now() + AUTOSAVE_MS);
    }
  }

  /* ---------------- RPC (เรียกจาก Worker) ---------------- */

  async getState(): Promise<RoomState> {
    return await this.load();
  }

  async reset(): Promise<RoomState> {
    this.cache = emptyState(this.roomCode());
    await this.ctx.storage.put(STATE_KEY, this.cache);
    await this.snapshot();
    return this.cache;
  }

  async snapshotNow(): Promise<void> {
    await this.snapshot();
  }
}
