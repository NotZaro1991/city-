import { DurableObject } from 'cloudflare:workers';
import type { MatchState } from '../shared/types.ts';

interface Env {
  DB: D1Database;
  ROOMS: DurableObjectNamespace;
}

const STATE_KEY = 'state';
const SNAPSHOT_TABLE = 'room_snapshots';

let snapshotTableReady = false;

/** สร้างตาราง room_snapshots ให้อัตโนมัติถ้ายังไม่มี (idempotent) */
async function ensureSnapshotTable(db: D1Database): Promise<void> {
  if (snapshotTableReady) return;
  try {
    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS ${SNAPSHOT_TABLE} (
           room_code  TEXT PRIMARY KEY,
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
    console.error('[room_snapshots] bootstrap failed:', err);
  }
}

function createdAtOf(state: MatchState): number {
  const s = state as unknown as { createdAt?: number; updatedAt?: number };
  return typeof s.createdAt === 'number' && s.createdAt > 0 ? s.createdAt : s.updatedAt || Date.now();
}

export class RoomDurableObject extends DurableObject<Env> {
  private cache: MatchState | null = null;

  // -------------------------------------------------------------------------
  // HTTP bridge — ตรงกับ roomFetch() ใน server.ts
  // -------------------------------------------------------------------------

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    switch (url.pathname) {
      case '/__room/ws':
        return this.handleWebSocket(request);

      case '/__room/state': {
        if (request.method !== 'GET') {
          return Response.json({ error: 'method not allowed' }, { status: 405 });
        }
        const state = await this.load();
        if (!state) return Response.json({ error: 'room not found' }, { status: 404 });
        return Response.json({ state });
      }

      case '/__room/create': {
        if (request.method !== 'POST') {
          return Response.json({ error: 'method not allowed' }, { status: 405 });
        }
        const body = (await request.json().catch(() => null)) as { state?: MatchState } | null;
        if (!body?.state) return Response.json({ error: 'state required' }, { status: 400 });
        await this.save(body.state);
        return Response.json({ ok: true, roomCode: body.state.roomCode });
      }

      case '/__room/delete': {
        if (request.method !== 'POST') {
          return Response.json({ error: 'method not allowed' }, { status: 405 });
        }
        await this.destroy();
        return Response.json({ ok: true });
      }

      default:
        return Response.json({ error: 'not found' }, { status: 404 });
    }
  }

  // -------------------------------------------------------------------------
  // Storage
  // -------------------------------------------------------------------------

  private async load(): Promise<MatchState | null> {
    if (this.cache) return this.cache;
    const stored = await this.ctx.storage.get<MatchState>(STATE_KEY);
    this.cache = stored ?? null;
    return this.cache;
  }

  private async save(state: MatchState): Promise<void> {
    this.cache = state;
    await this.ctx.storage.put(STATE_KEY, state);
    await this.persistSnapshot(state);
    this.broadcast({ type: 'state', state });
  }

  private async destroy(): Promise<void> {
    const state = await this.load();
    const roomCode = state?.roomCode ?? '';

    this.cache = null;
    await this.ctx.storage.deleteAll();

    if (roomCode && this.env.DB) {
      try {
        await this.env.DB.prepare(`DELETE FROM ${SNAPSHOT_TABLE} WHERE room_code = ?`)
          .bind(roomCode)
          .run();
      } catch (err) {
        console.error('[room_snapshots] delete failed:', err);
      }
    }

    this.broadcast({ type: 'room-deleted', roomCode });
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.close(1000, 'room deleted');
      } catch {
        /* ignore */
      }
    }
  }

  /** เขียน snapshot ลง D1 เพื่อให้ listPublicRooms() ใน server.ts อ่านได้ */
  private async persistSnapshot(state: MatchState): Promise<void> {
    const db = this.env.DB;
    if (!db) return;
    await ensureSnapshotTable(db);

    try {
      await db
        .prepare(
          `INSERT INTO ${SNAPSHOT_TABLE} (room_code, state_json, created_at, updated_at)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(room_code) DO UPDATE SET
             state_json = excluded.state_json,
             updated_at = excluded.updated_at`
        )
        .bind(state.roomCode, JSON.stringify(state), createdAtOf(state), Date.now())
        .run();
    } catch (err) {
      console.error('[room_snapshots] persist failed:', err);
    }
  }

  // -------------------------------------------------------------------------
  // WebSocket — hibernation API (ctx.acceptWebSocket)
  // -------------------------------------------------------------------------

  private async handleWebSocket(request: Request): Promise<Response> {
    if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') {
      return new Response('Expected Upgrade: websocket', { status: 426 });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];

    const playerId = new URL(request.url).searchParams.get('playerId') || '';
    this.ctx.acceptWebSocket(server, [playerId ? `player:${playerId}` : 'player']);

    const state = await this.load();
    try {
      server.send(
        JSON.stringify(
          state ? { type: 'state', state } : { type: 'room-empty', roomCode: null }
        )
      );
    } catch {
      /* client may have gone away already */
    }

    return new Response(null, { status: 101, webSocket: client });
  }

  private broadcast(payload: unknown): void {
    const message = JSON.stringify(payload);
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(message);
      } catch {
        try {
          ws.close(1011, 'send failed');
        } catch {
          /* ignore */
        }
      }
    }
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== 'string') return;

    let parsed: { type?: string } | null = null;
    try {
      parsed = JSON.parse(message) as { type?: string };
    } catch {
      return;
    }

    if (parsed?.type === 'ping') {
      try {
        ws.send(JSON.stringify({ type: 'pong', at: Date.now() }));
      } catch {
        /* ignore */
      }
      return;
    }

    if (parsed?.type === 'sync') {
      const state = await this.load();
      try {
        ws.send(JSON.stringify(state ? { type: 'state', state } : { type: 'room-empty' }));
      } catch {
        /* ignore */
      }
    }
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string): Promise<void> {
    try {
      ws.close(code === 1005 || code === 1006 ? 1000 : code, reason || 'closed');
    } catch {
      /* ignore */
    }
  }

  async webSocketError(_ws: WebSocket, err: unknown): Promise<void> {
    console.error('[room-ws] error:', err);
  }
}
