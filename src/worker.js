/**
 * Land of Fist Reborn — Backend API + Room Durable Object
 * Cloudflare Worker + D1 (binding: DB) + DO (binding: ROOMS)
 */

const enc = new TextEncoder();

const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
const randHex = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const nowSec = () => Math.floor(Date.now() / 1000);

/* FIX: makeToken เดิมใช้ env.AUTH_SECRET ตรง ๆ แต่ readToken ใช้ || "change-me"
   ถ้า secret ไม่ถูกตั้ง จะเซ็นกับ "undefined" แต่ตรวจกับ "change-me" → token ใช้ไม่ได้ทุกใบ */
const authSecret = (env) => env.AUTH_SECRET || "change-me";

function cors(origin) {
  return {
    "access-control-allow-origin": origin || "*",
    "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    "access-control-allow-headers": "content-type,authorization",
    "access-control-max-age": "86400",
    vary: "origin",
  };
}

function json(data, status = 200, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...cors(origin) },
  });
}

function fail(error, status = 400, origin, code) {
  return json({ ok: false, error, code }, status, origin);
}

/* ---------------- crypto ---------------- */

async function sha256Hex(s) {
  return hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
}

async function hmacKey(secret) {
  return crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
}

/* FIX: btoa/atob รับได้แค่ Latin-1 ทำให้ username ภาษาไทยพัง 500
   แปลงเป็น UTF-8 bytes ก่อน แล้วค่อย base64url */
const b64url = (s) => {
  const bytes = new TextEncoder().encode(String(s));
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

const b64urlDecode = (s) => {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
};

async function makeToken(account, secret) {
  const payload = { sub: account.id, u: account.username, g: account.is_guest ? 1 : 0, exp: nowSec() + 60 * 60 * 24 * 30 };
  const body = b64url(JSON.stringify(payload));
  const sig = hex(await crypto.subtle.sign("HMAC", await hmacKey(secret), enc.encode(body)));
  return `${body}.${sig}`;
}

async function readToken(request, secret) {
  const m = (request.headers.get("authorization") || "").match(/^Bearer\s+(.+)$/i);
  if (!m) return null;
  const [body, sig] = m[1].split(".");
  if (!body || !sig) return null;
  const expect = hex(await crypto.subtle.sign("HMAC", await hmacKey(secret), enc.encode(body)));
  if (expect !== sig) return null;
  try {
    const p = JSON.parse(b64urlDecode(body));
    if (p.exp && p.exp < nowSec()) return null;
    return p;
  } catch {
    return null;
  }
}

async function verifyPassword(password, hash, salt) {
  const stored = String(hash || "").toLowerCase();
  const candidates = [await sha256Hex(salt + password), await sha256Hex(password + salt)];
  return candidates.some((c) => c === stored);
}

/* ---------------- helpers ---------------- */

async function body(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

const str = (v, max = 200) => (v === undefined || v === null ? null : String(v).slice(0, max));
const int = (v, dflt = 0) => (Number.isFinite(Number(v)) ? Math.trunc(Number(v)) : dflt);
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : null);

/* ---------------- handlers ---------------- */

async function handleRegister(request, env, origin) {
  const b = await body(request);
  const username = str(b.username, 32);
  const password = str(b.password, 128);
  if (!username || username.length < 3) return fail("username must be at least 3 characters", 400, origin);
  if (!password || password.length < 4) return fail("password must be at least 4 characters", 400, origin);

  const exists = await env.DB.prepare("SELECT id FROM accounts WHERE username = ?").bind(username).first();
  if (exists) return fail("username already taken", 409, origin, "USERNAME_TAKEN");

  const id = crypto.randomUUID();
  const salt = randHex(16);
  const hash = await sha256Hex(salt + password);
  const ts = nowSec();

  await env.DB.prepare(
    "INSERT INTO accounts (id, username, password_hash, password_salt, is_guest, created_at, last_login_at) VALUES (?, ?, ?, ?, 0, ?, ?)"
  )
    .bind(id, username, hash, salt, ts, ts)
    .run();

  const account = { id, username, is_guest: 0 };
  return json({ ok: true, token: await makeToken(account, authSecret(env)), account }, 201, origin);
}

async function handleLogin(request, env, origin) {
  const b = await body(request);
  const username = str(b.username, 32);
  const password = str(b.password, 128);
  if (!username || !password) return fail("username and password are required", 400, origin);

  const account = await env.DB.prepare(
    "SELECT id, username, password_hash, password_salt, is_guest FROM accounts WHERE username = ?"
  )
    .bind(username)
    .first();

  if (!account) return fail("invalid username or password", 401, origin, "INVALID_CREDENTIALS");
  const ok = await verifyPassword(password, account.password_hash, account.password_salt);
  if (!ok) return fail("invalid username or password", 401, origin, "INVALID_CREDENTIALS");

  await env.DB.prepare("UPDATE accounts SET last_login_at = ? WHERE id = ?").bind(nowSec(), account.id).run();

  return json(
    { ok: true, token: await makeToken(account, authSecret(env)), account: { id: account.id, username: account.username, is_guest: account.is_guest } },
    200,
    origin
  );
}

async function handleGuest(request, env, origin) {
  const b = await body(request);
  /* FIX: frontend ส่ง displayName ไม่ใช่ name */
  const base = str(b.name, 20) || str(b.displayName, 20) || "จอมยุทธ";
  const suffix = randHex(3).toUpperCase();
  const username = `${base}_${suffix}`;
  const id = crypto.randomUUID();
  const salt = randHex(16);
  const hash = await sha256Hex(salt + randHex(16));
  const ts = nowSec();

  await env.DB.prepare(
    "INSERT INTO accounts (id, username, password_hash, password_salt, is_guest, created_at, last_login_at) VALUES (?, ?, ?, ?, 1, ?, ?)"
  )
    .bind(id, username, hash, salt, ts, ts)
    .run();

  const account = { id, username, is_guest: 1 };
  return json({ ok: true, token: await makeToken(account, authSecret(env)), account }, 201, origin);
}

/* FIX: ฟังก์ชันที่ router เรียกแต่ไม่มีในไฟล์เดิม */

async function handleRoomsList(env, origin) {
  await ensureSnapshotTable(env.DB);
  const rs = await env.DB.prepare(
    "SELECT room_code, state_json, updated_at FROM " + SNAPSHOT_TABLE + " ORDER BY updated_at DESC LIMIT 100"
  ).all();
  const rooms = (rs.results || []).map((row) => {
    let s = {};
    try {
      s = JSON.parse(row.state_json) || {};
    } catch {
      s = {};
    }
    const players = s.players && typeof s.players === "object" ? Object.keys(s.players).length : 0;
    return {
      code: row.room_code,
      status: s.status || "waiting",
      players,
      max_players: MAX_PLAYERS,
      updated_at: row.updated_at,
    };
  });
  return json({ ok: true, rooms }, 200, origin);
}

async function handleRoomCreate(request, env, origin, accountId) {
  if (!env.ROOMS) return fail("ROOMS binding is not configured", 500, origin, "NO_ROOMS");
  const b = await body(request);
  const requested = (str(b.code, 32) || "").toLowerCase().replace(/[^a-z0-9-]/g, "");
  const code = requested || randHex(4);

  const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
  const res = await stub.fetch("https://room.internal/" + encodeURIComponent(code));
  const data = await res.json();
  const state = (data && data.room) || emptyRoomState(code);

  await ensureSnapshotTable(env.DB);
  const ts = nowSec();
  await env.DB.prepare(
    "INSERT INTO " +
      SNAPSHOT_TABLE +
      " (room_code, state_json, created_at, updated_at) VALUES (?, ?, ?, ?) " +
      "ON CONFLICT(room_code) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at"
  )
    .bind(code, JSON.stringify(state), ts, ts)
    .run();

  return json(
    { ok: true, room: { code, status: state.status || "waiting", players: 0, max_players: MAX_PLAYERS, created_by: accountId, updated_at: ts } },
    201,
    origin
  );
}

async function handleProfileGet(env, origin, id) {
  const key = str(id, 64) || "";

  let acct = await env.DB.prepare(
    "SELECT id, username, email, is_guest, created_at, last_login_at FROM accounts WHERE id = ?"
  )
    .bind(key)
    .first();

  if (!acct) {
    acct = await env.DB.prepare(
      "SELECT id, username, email, is_guest, created_at, last_login_at FROM accounts WHERE username = ?"
    )
      .bind(key)
      .first();
  }

  /* FIX: frontend ใช้ key ที่สร้างเองฝั่ง client (guest_xxxx) ซึ่งไม่ใช่ account id
     คืนโปรไฟล์ guest เปล่า ๆ แทน 404 เพื่อให้แอปบูตต่อได้ */
  if (!acct) {
    if (key.startsWith("guest_")) {
      return json(
        {
          ok: true,
          profile: { id: key, username: key, email: null, is_guest: 1, created_at: null, last_login_at: null },
          characters: [],
        },
        200,
        origin
      );
    }
    return fail("profile not found", 404, origin, "PROFILE_NOT_FOUND");
  }

  const chars = await env.DB.prepare(
    "SELECT server_id, player_name, level, sect, zone_id, silver, guild_id, updated_at FROM characters WHERE account_id = ?"
  )
    .bind(acct.id)
    .all();

  return json(
    {
      ok: true,
      profile: {
        id: acct.id,
        username: acct.username,
        email: acct.email || null,
        is_guest: acct.is_guest,
        created_at: acct.created_at,
        last_login_at: acct.last_login_at,
      },
      characters: chars.results || [],
    },
    200,
    origin
  );
}

async function handleGetCharacter(env, origin, accountId, serverId) {
  const row = await env.DB.prepare(
    "SELECT account_id, server_id, player_name, level, sect, zone_id, silver, guild_id, state_json, updated_at FROM characters WHERE account_id = ? AND server_id = ?"
  )
    .bind(accountId, serverId)
    .first();

  if (!row) return json({ ok: true, character: null }, 200, origin);
  let state = null;
  try {
    state = JSON.parse(row.state_json);
  } catch {
    state = null;
  }
  return json({ ok: true, character: { ...row, state, state_json: undefined } }, 200, origin);
}

async function handleSaveCharacter(request, env, origin, accountId, serverId) {
  const b = await body(request);
  const playerName = str(b.player_name, 32);
  if (!playerName) return fail("player_name is required", 400, origin);

  const level = int(b.level, 1);
  const sect = str(b.sect, 32) || "tiger_fist";
  const zoneId = str(b.zone_id, 64) || "starter_town";
  const silver = int(b.silver, 0);
  const guildId = str(b.guild_id, 64);
  const stateJson = JSON.stringify(b.state ?? {});
  const ts = nowSec();

  await env.DB.prepare(
    `INSERT INTO characters (account_id, server_id, player_name, level, sect, zone_id, silver, guild_id, state_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(account_id, server_id) DO UPDATE SET
       player_name = excluded.player_name,
       level = excluded.level,
       sect = excluded.sect,
       zone_id = excluded.zone_id,
       silver = excluded.silver,
       guild_id = excluded.guild_id,
       state_json = excluded.state_json,
       updated_at = excluded.updated_at`
  )
    .bind(accountId, serverId, playerName, level, sect, zoneId, silver, guildId, stateJson, ts)
    .run();

  return json({ ok: true, saved_at: ts }, 200, origin);
}

async function handleHeartbeat(request, env, origin, accountId) {
  const b = await body(request);
  const serverId = str(b.server_id, 64);
  const playerName = str(b.player_name, 32);
  if (!serverId || !playerName) return fail("server_id and player_name are required", 400, origin);

  const ts = nowSec();
  const values = [
    playerName,
    int(b.level, 1),
    str(b.sect, 32) || "tiger_fist",
    str(b.zone_id, 64) || "starter_town",
    str(b.guild_id, 64),
    str(b.guild_name, 64),
    str(b.party_id, 64),
    ts,
    num(b.pos_x),
    num(b.pos_y),
    str(b.facing, 16),
  ];

  const upd = await env.DB.prepare(
    `UPDATE online_sessions SET player_name=?, level=?, sect=?, zone_id=?, guild_id=?, guild_name=?, party_id=?,
       last_seen_at=?, pos_x=?, pos_y=?, facing=? WHERE account_id=? AND server_id=?`
  )
    .bind(...values, accountId, serverId)
    .run();

  if (!upd.meta || upd.meta.changes === 0) {
    await env.DB.prepare(
      `INSERT INTO online_sessions (player_name, level, sect, zone_id, guild_id, guild_name, party_id,
         last_seen_at, pos_x, pos_y, facing, account_id, server_id)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`
    )
      .bind(...values, accountId, serverId)
      .run();
  }

  return json({ ok: true, last_seen_at: ts }, 200, origin);
}

async function handleOnline(env, origin, serverId) {
  if (!serverId) return fail("server_id is required", 400, origin);
  const cutoff = nowSec() - 120;
  const rs = await env.DB.prepare(
    `SELECT account_id, player_name, level, sect, zone_id, guild_id, guild_name, party_id, last_seen_at, pos_x, pos_y, facing
     FROM online_sessions WHERE server_id = ? AND last_seen_at >= ? ORDER BY level DESC LIMIT 200`
  )
    .bind(serverId, cutoff)
    .all();
  return json({ ok: true, players: rs.results || [], count: (rs.results || []).length }, 200, origin);
}

async function handleChatGet(env, origin, url) {
  const serverId = url.searchParams.get("server_id");
  if (!serverId) return fail("server_id is required", 400, origin);
  const channel = url.searchParams.get("channel");
  const limit = Math.min(Math.max(int(url.searchParams.get("limit"), 50), 1), 200);
  const since = int(url.searchParams.get("since"), 0);

  const sql = channel
    ? `SELECT * FROM chat_messages WHERE server_id = ? AND channel = ? AND created_at > ? ORDER BY created_at DESC LIMIT ?`
    : `SELECT * FROM chat_messages WHERE server_id = ? AND created_at > ? ORDER BY created_at DESC LIMIT ?`;
  const stmt = channel
    ? env.DB.prepare(sql).bind(serverId, channel, since, limit)
    : env.DB.prepare(sql).bind(serverId, since, limit);

  const rs = await stmt.all();
  const messages = (rs.results || []).reverse();
  return json({ ok: true, messages }, 200, origin);
}

async function handleChatPost(request, env, origin, accountId) {
  const b = await body(request);
  const serverId = str(b.server_id, 64);
  const text = str(b.text, 500);
  if (!serverId || !text) return fail("server_id and text are required", 400, origin);

  const id = crypto.randomUUID();
  const ts = nowSec();
  await env.DB.prepare(
    `INSERT INTO chat_messages (id, server_id, channel, sender_account_id, sender_name, sender_level, sender_sect,
       sender_guild_name, zone_id, target_name, party_id, guild_id, text, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
  )
    .bind(
      id,
      serverId,
      str(b.channel, 16) || "world",
      accountId,
      str(b.sender_name, 32) || "unknown",
      int(b.sender_level, 1),
      str(b.sender_sect, 32),
      str(b.sender_guild_name, 64),
      str(b.zone_id, 64),
      str(b.target_name, 32),
      str(b.party_id, 64),
      str(b.guild_id, 64),
      text,
      ts
    )
    .run();

  return json({ ok: true, message: { id, created_at: ts } }, 201, origin);
}

async function handleGuildCreate(request, env, origin, accountId) {
  const b = await body(request);
  const serverId = str(b.server_id, 64);
  const name = str(b.name, 32);
  const leaderName = str(b.leader_name, 32);
  if (!serverId || !name || !leaderName) return fail("server_id, name and leader_name are required", 400, origin);

  const dup = await env.DB.prepare("SELECT id FROM guilds WHERE server_id = ? AND name = ?").bind(serverId, name).first();
  if (dup) return fail("guild name already exists on this server", 409, origin, "GUILD_NAME_TAKEN");

  const id = crypto.randomUUID();
  const ts = nowSec();

  await env.DB.prepare(
    `INSERT INTO guilds (id, server_id, name, emblem_id, motto, alignment, level, leader_account_id, leader_name, treasury_silver, announcement, created_at)
     VALUES (?,?,?,?,?,?,1,?,?,0,'',?)`
  )
    .bind(id, serverId, name, int(b.emblem_id, 1), str(b.motto, 120) || "", str(b.alignment, 32) || "neutral", accountId, leaderName, ts)
    .run();

  await env.DB.prepare(
    `INSERT INTO guild_members (guild_id, account_id, player_name, level, sect, role, joined_at) VALUES (?,?,?,?,?,?,?)`
  )
    .bind(id, accountId, leaderName, int(b.level, 1), str(b.sect, 32) || "tiger_fist", "leader", ts)
    .run();

  return json({ ok: true, guild: { id, name, server_id: serverId } }, 201, origin);
}

async function handleGuildGet(env, origin, guildId) {
  const guild = await env.DB.prepare("SELECT * FROM guilds WHERE id = ?").bind(guildId).first();
  if (!guild) return fail("guild not found", 404, origin, "GUILD_NOT_FOUND");
  const members = await env.DB.prepare(
    "SELECT account_id, player_name, level, sect, role, joined_at FROM guild_members WHERE guild_id = ? ORDER BY joined_at ASC LIMIT 200"
  )
    .bind(guildId)
    .all();
  return json({ ok: true, guild, members: members.results || [] }, 200, origin);
}

async function handleGuildJoin(request, env, origin, accountId, guildId) {
  const b = await body(request);
  const guild = await env.DB.prepare("SELECT id, server_id FROM guilds WHERE id = ?").bind(guildId).first();
  if (!guild) return fail("guild not found", 404, origin, "GUILD_NOT_FOUND");

  const ts = nowSec();
  await env.DB.prepare(
    `INSERT INTO guild_members (guild_id, account_id, player_name, level, sect, role, joined_at) VALUES (?,?,?,?,?,?,?)
     ON CONFLICT(guild_id, account_id) DO UPDATE SET level = excluded.level, player_name = excluded.player_name`
  )
    .bind(guildId, accountId, str(b.player_name, 32) || "unknown", int(b.level, 1), str(b.sect, 32) || "tiger_fist", "member", ts)
    .run();

  await env.DB.prepare("UPDATE characters SET guild_id = ? WHERE account_id = ? AND server_id = ?")
    .bind(guildId, accountId, guild.server_id)
    .run();

  return json({ ok: true, guild_id: guildId }, 200, origin);
}

async function handleGuildLeave(env, origin, accountId, guildId) {
  const guild = await env.DB.prepare("SELECT id, server_id, leader_account_id FROM guilds WHERE id = ?").bind(guildId).first();
  if (!guild) return fail("guild not found", 404, origin, "GUILD_NOT_FOUND");
  if (guild.leader_account_id === accountId) {
    return fail("the guild leader cannot leave; transfer leadership or disband the guild", 409, origin, "LEADER_CANNOT_LEAVE");
  }

  await env.DB.prepare("DELETE FROM guild_members WHERE guild_id = ? AND account_id = ?").bind(guildId, accountId).run();
  await env.DB.prepare("UPDATE characters SET guild_id = NULL WHERE account_id = ? AND server_id = ?")
    .bind(accountId, guild.server_id)
    .run();

  return json({ ok: true }, 200, origin);
}

async function handleLeaderboard(env, origin, url) {
  const serverId = url.searchParams.get("server_id");
  const limit = Math.min(Math.max(int(url.searchParams.get("limit"), 50), 1), 200);
  const rs = serverId
    ? await env.DB.prepare(
        "SELECT player_name, level, sect, zone_id, silver, guild_id FROM characters WHERE server_id = ? ORDER BY level DESC, silver DESC LIMIT ?"
      )
        .bind(serverId, limit)
        .all()
    : await env.DB.prepare(
        "SELECT player_name, level, sect, zone_id, silver, guild_id FROM characters ORDER BY level DESC, silver DESC LIMIT ?"
      )
        .bind(limit)
        .all();
  return json({ ok: true, entries: rs.results || [] }, 200, origin);
}

/* ---------------- Google Sign-In ---------------- */

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_TOKENINFO_URL = "https://oauth2.googleapis.com/tokeninfo";

const STATE_TTL_SEC = 600;

async function signState(payload, secret) {
  const body = b64url(JSON.stringify({ ...payload, exp: nowSec() + STATE_TTL_SEC }));
  const sig = hex(await crypto.subtle.sign("HMAC", await hmacKey(secret), enc.encode(body)));
  return `${body}.${sig}`;
}

async function verifyState(state, secret) {
  if (!state) return null;
  const [body, sig] = String(state).split(".");
  if (!body || !sig) return null;
  const expect = hex(await crypto.subtle.sign("HMAC", await hmacKey(secret), enc.encode(body)));
  if (expect !== sig) return null;
  try {
    const p = JSON.parse(b64urlDecode(body));
    /* FIX: state เดิมไม่มีวันหมดอายุ */
    if (p.exp && p.exp < nowSec()) return null;
    return p;
  } catch {
    return null;
  }
}

async function googleInfoFromIdToken(env, idToken) {
  const res = await fetch(GOOGLE_TOKENINFO_URL + "?id_token=" + encodeURIComponent(idToken));
  const info = await res.json();
  if (!res.ok || !info.sub) throw new Error("google id_token invalid");
  if (env.GOOGLE_CLIENT_ID && info.aud !== env.GOOGLE_CLIENT_ID) throw new Error("google audience mismatch");
  return info;
}

async function upsertGoogleAccount(env, info) {
  const sub = String(info.sub);
  const email = info.email ? String(info.email).toLowerCase() : null;
  const displayName = String(info.name || (email ? email.split("@")[0] : "player"));

  let account = await env.DB.prepare("SELECT id, username, is_guest FROM accounts WHERE google_sub = ?").bind(sub).first();

  if (!account && email) {
    account = await env.DB.prepare("SELECT id, username, is_guest FROM accounts WHERE email = ?").bind(email).first();
    if (account) {
      await env.DB.prepare("UPDATE accounts SET google_sub = ?, last_login_at = ? WHERE id = ?")
        .bind(sub, nowSec(), account.id)
        .run();
    }
  }

  if (!account) {
    const id = crypto.randomUUID();
    let username = displayName.replace(/[^a-zA-Z0-9_.-]/g, "").slice(0, 24) || "player";
    const taken = await env.DB.prepare("SELECT id FROM accounts WHERE username = ?").bind(username).first();
    if (taken) username = (username + "_" + randHex(3)).slice(0, 32);
    const salt = randHex(16);
    const hash = await sha256Hex(salt + randHex(16));
    const ts = nowSec();
    await env.DB.prepare(
      "INSERT INTO accounts (id, username, password_hash, password_salt, is_guest, created_at, last_login_at, google_sub, email) VALUES (?,?,?,?,0,?,?,?,?)"
    )
      .bind(id, username, hash, salt, ts, ts, sub, email)
      .run();
    account = { id, username, is_guest: 0 };
  } else {
    await env.DB.prepare("UPDATE accounts SET last_login_at = ? WHERE id = ?").bind(nowSec(), account.id).run();
  }

  return account;
}

/** POST /api/auth/google  { credential }  ← จาก Google Identity Services */
async function handleGoogleCredential(request, env, origin) {
  if (!env.GOOGLE_CLIENT_ID) return fail("GOOGLE_CLIENT_ID is not configured", 500, origin, "NO_GOOGLE_CLIENT_ID");
  const b = await body(request);
  const credential = str(b.credential, 4096);
  if (!credential) return fail("credential is required", 400, origin);
  try {
    const info = await googleInfoFromIdToken(env, credential);
    const account = await upsertGoogleAccount(env, info);
    return json({ ok: true, token: await makeToken(account, authSecret(env)), account }, 200, origin);
  } catch (err) {
    return fail(String(err && err.message ? err.message : err), 401, origin, "GOOGLE_AUTH_FAILED");
  }
}

/** GET /api/auth/google/start?redirect=/ */
async function handleGoogleStart(env, origin, url) {
  if (!env.GOOGLE_CLIENT_ID) return fail("GOOGLE_CLIENT_ID is not configured", 500, origin, "NO_GOOGLE_CLIENT_ID");
  const redirectTo = url.searchParams.get("redirect") || "/";
  const state = await signState({ r: redirectTo, n: randHex(8) }, authSecret(env));
  const u = new URL(GOOGLE_AUTH_URL);
  u.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  u.searchParams.set("redirect_uri", url.origin + "/api/auth/google/callback");
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", "openid email profile");
  u.searchParams.set("state", state);
  u.searchParams.set("prompt", "select_account");
  return Response.redirect(u.toString(), 302);
}

/** GET /api/auth/google/callback?code=&state= */
async function handleGoogleCallback(env, origin, url) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    return fail("Google OAuth is not configured", 500, origin, "NO_GOOGLE_CONFIG");
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const st = await verifyState(state, authSecret(env));

  /* FIX: ผู้ใช้กดยกเลิกที่หน้า Google → Google ส่ง ?error=access_denied กลับมาโดยไม่มี code
     เดิมจะได้ JSON ดิบ 400 แทนที่จะกลับไปหน้าแอป */
  const gerr = url.searchParams.get("error");
  if (gerr) {
    const dest = new URL((st && st.r) || "/", url.origin);
    dest.hash = "error=" + encodeURIComponent(gerr);
    return Response.redirect(dest.toString(), 302);
  }

  if (!code) return fail("missing code", 400, origin);
  if (!st) return fail("invalid state", 400, origin, "BAD_STATE");

  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: url.origin + "/api/auth/google/callback",
      grant_type: "authorization_code",
    }).toString(),
  });
  const tok = await res.json();
  if (!res.ok || !tok.id_token) return fail("google token exchange failed", 401, origin, "GOOGLE_TOKEN_FAILED");

  try {
    const info = await googleInfoFromIdToken(env, tok.id_token);
    const account = await upsertGoogleAccount(env, info);
    const token = await makeToken(account, authSecret(env));
    const dest = new URL(st.r || "/", url.origin);
    dest.hash = "token=" + token;
    return Response.redirect(dest.toString(), 302);
  } catch (err) {
    return fail(String(err && err.message ? err.message : err), 401, origin, "GOOGLE_AUTH_FAILED");
  }
}

/* ---------------- router ---------------- */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("origin") || "";

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors(origin) });
    }

    if (!url.pathname.startsWith("/api/")) {
      if (env.ASSETS) return env.ASSETS.fetch(request);
      return new Response("Not Found", { status: 404, headers: cors(origin) });
    }

    if (!env.DB) return fail("D1 binding DB is not configured on this Worker", 500, origin, "NO_DB");

    const seg = url.pathname.slice(5).split("/").filter(Boolean);
    const method = request.method;
    const secret = authSecret(env);

    try {
      if (seg[0] === "health") {
        const row = await env.DB.prepare("SELECT count(*) AS n FROM accounts").first();
        return json(
          {
            ok: true,
            service: "land-of-fist-reborn-api",
            accounts: row ? row.n : 0,
            rooms: !!env.ROOMS,
            google: !!env.GOOGLE_CLIENT_ID,
            time: nowSec(),
          },
          200,
          origin
        );
      }

      if (seg[0] === "rooms" && seg[1]) {
        if (!env.ROOMS) return fail("ROOMS binding is not configured", 500, origin, "NO_ROOMS");
        const stub = env.ROOMS.get(env.ROOMS.idFromName(seg[1]));
        const target = new URL(request.url);
        target.pathname = "/" + seg[1];
        return stub.fetch(new Request(target.toString(), request));
      }

      if (seg[0] === "auth") {
        if (seg[1] === "google" && seg[2] === "start" && method === "GET") return await handleGoogleStart(env, origin, url);
        if (seg[1] === "google" && seg[2] === "callback" && method === "GET") return await handleGoogleCallback(env, origin, url);
        if (method !== "POST") return fail("method not allowed", 405, origin);
        if (seg[1] === "google") return await handleGoogleCredential(request, env, origin);
        if (seg[1] === "register") return await handleRegister(request, env, origin);
        if (seg[1] === "login") return await handleLogin(request, env, origin);
        if (seg[1] === "guest") return await handleGuest(request, env, origin);
        return fail("unknown auth route", 404, origin);
      }

      const auth = await readToken(request, secret);
      if (!auth) return fail("authentication required", 401, origin, "UNAUTHORIZED");

      if (seg[0] === "rooms" && !seg[1]) {
        if (method === "GET") return await handleRoomsList(env, origin);
        if (method === "POST") return await handleRoomCreate(request, env, origin, auth.sub);
        return fail("method not allowed", 405, origin);
      }
      if (seg[0] === "profile" && seg[1] && method === "GET") return await handleProfileGet(env, origin, seg[1]);
      if (seg[0] === "empire" && seg[1] && method === "GET") return await handleProfileGet(env, origin, seg[1]);
      if (seg[0] === "neon" && seg[1] === "hub" && method === "GET") {
        return json({ ok: true, hub: null, playerKey: url.searchParams.get("playerKey") || null }, 200, origin);
      }

      if (seg[0] === "me" && method === "GET") {
        return json({ ok: true, account: { id: auth.sub, username: auth.u, is_guest: auth.g } }, 200, origin);
      }

      if (seg[0] === "characters") {
        if (method === "GET" && !seg[1]) {
          const serverId = url.searchParams.get("server_id");
          const rs = serverId
            ? await env.DB.prepare(
                "SELECT server_id, player_name, level, sect, zone_id, silver, guild_id, updated_at FROM characters WHERE account_id = ? AND server_id = ?"
              )
                .bind(auth.sub, serverId)
                .all()
            : await env.DB.prepare(
                "SELECT server_id, player_name, level, sect, zone_id, silver, guild_id, updated_at FROM characters WHERE account_id = ?"
              )
                .bind(auth.sub)
                .all();
          return json({ ok: true, characters: rs.results || [] }, 200, origin);
        }
        if (seg[1] && method === "GET") return await handleGetCharacter(env, origin, auth.sub, seg[1]);
        if (seg[1] && (method === "PUT" || method === "POST"))
          return await handleSaveCharacter(request, env, origin, auth.sub, seg[1]);
        return fail("method not allowed", 405, origin);
      }

      if (seg[0] === "sessions") {
        if (seg[1] === "heartbeat" && method === "POST") return await handleHeartbeat(request, env, origin, auth.sub);
        if (seg[1] === "online" && method === "GET") return await handleOnline(env, origin, url.searchParams.get("server_id"));
        if (seg[1] === "logout" && method === "POST") {
          const b = await body(request);
          const serverId = str(b.server_id, 64);
          if (serverId) {
            await env.DB.prepare("DELETE FROM online_sessions WHERE account_id = ? AND server_id = ?").bind(auth.sub, serverId).run();
          } else {
            await env.DB.prepare("DELETE FROM online_sessions WHERE account_id = ?").bind(auth.sub).run();
          }
          return json({ ok: true }, 200, origin);
        }
        return fail("unknown sessions route", 404, origin);
      }

      if (seg[0] === "chat") {
        if (method === "GET") return await handleChatGet(env, origin, url);
        if (method === "POST") return await handleChatPost(request, env, origin, auth.sub);
        return fail("method not allowed", 405, origin);
      }

      if (seg[0] === "guilds") {
        if (!seg[1] && method === "GET") {
          const serverId = url.searchParams.get("server_id");
          const rs = serverId
            ? await env.DB.prepare(
                "SELECT id, server_id, name, emblem_id, motto, alignment, level, leader_name, treasury_silver FROM guilds WHERE server_id = ? ORDER BY level DESC LIMIT 100"
              )
                .bind(serverId)
                .all()
            : await env.DB.prepare(
                "SELECT id, server_id, name, emblem_id, motto, alignment, level, leader_name, treasury_silver FROM guilds ORDER BY level DESC LIMIT 100"
              )
                .all();
          return json({ ok: true, guilds: rs.results || [] }, 200, origin);
        }
        if (!seg[1] && method === "POST") return await handleGuildCreate(request, env, origin, auth.sub);
        if (seg[1] && !seg[2] && method === "GET") return await handleGuildGet(env, origin, seg[1]);
        if (seg[1] && seg[2] === "join" && method === "POST") return await handleGuildJoin(request, env, origin, auth.sub, seg[1]);
        if (seg[1] && seg[2] === "leave" && method === "POST") return await handleGuildLeave(env, origin, auth.sub, seg[1]);
        return fail("unknown guilds route", 404, origin);
      }

      if (seg[0] === "leaderboard" && method === "GET") return await handleLeaderboard(env, origin, url);

      return fail(`no route for ${url.pathname}`, 404, origin, "NO_ROUTE");
    } catch (err) {
      return fail(`server error: ${err && err.message ? err.message : String(err)}`, 500, origin, "INTERNAL");
    }
  },
};

/* ---------------- Durable Object: game room ---------------- */

const STATE_KEY = "state";
const SNAPSHOT_TABLE = "room_snapshots";
const AUTOSAVE_MS = 30000;
const MAX_PLAYERS = 32;

let snapshotTableReady = false;

function emptyRoomState(code) {
  return { code, status: "waiting", round: 0, players: {}, startedAt: null, updatedAt: nowSec() };
}

async function ensureSnapshotTable(db) {
  if (snapshotTableReady) return;
  try {
    await db
      .prepare(
        "CREATE TABLE IF NOT EXISTS " +
          SNAPSHOT_TABLE +
          " (room_code TEXT PRIMARY KEY, state_json TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)"
      )
      .run();
    await db
      .prepare("CREATE INDEX IF NOT EXISTS idx_room_snapshots_updated ON " + SNAPSHOT_TABLE + " (updated_at DESC)")
      .run();
    snapshotTableReady = true;
  } catch (err) {
    console.error("ensureSnapshotTable failed", err);
  }
}

export class RoomDurableObject {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.cache = null;
  }

  roomCode() {
    return (this.ctx.id && this.ctx.id.name) || "default";
  }

  async load() {
    if (this.cache) return this.cache;
    const stored = await this.ctx.storage.get(STATE_KEY);
    this.cache = stored || emptyRoomState(this.roomCode());
    return this.cache;
  }

  async save() {
    const s = await this.load();
    s.updatedAt = nowSec();
    await this.ctx.storage.put(STATE_KEY, s);
    return s;
  }

  async snapshot() {
    const s = await this.load();
    await ensureSnapshotTable(this.env.DB);
    const ts = nowSec();
    try {
      await this.env.DB.prepare(
        "INSERT INTO " +
          SNAPSHOT_TABLE +
          " (room_code, state_json, created_at, updated_at) VALUES (?, ?, ?, ?) " +
          "ON CONFLICT(room_code) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at"
      )
        .bind(s.code, JSON.stringify(s), ts, ts)
        .run();
    } catch (err) {
      console.error("snapshot failed", err);
    }
  }

  attachment(ws) {
    try {
      return ws.deserializeAttachment() || null;
    } catch {
      return null;
    }
  }

  broadcast(payload, exclude) {
    const text = JSON.stringify(payload);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === exclude) continue;
      try {
        ws.send(text);
      } catch (e) {}
    }
  }

  async fetch(request) {
    if (request.headers.get("Upgrade") !== "websocket") {
      const s = await this.load();
      return Response.json({ ok: true, room: s, sockets: this.ctx.getWebSockets().length });
    }

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    this.ctx.acceptWebSocket(server);
    await this.ctx.storage.setAlarm(Date.now() + AUTOSAVE_MS);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, message) {
    if (typeof message !== "string") return;

    let msg;
    try {
      msg = JSON.parse(message);
    } catch (e) {
      return;
    }

    const s = await this.load();
    const type = msg && msg.type;

    if (type === "join") {
      if (Object.keys(s.players).length >= MAX_PLAYERS) {
        ws.send(JSON.stringify({ type: "error", error: "room is full" }));
        return;
      }
      const key = String(msg.accountId || crypto.randomUUID());
      const player = {
        accountId: msg.accountId || null,
        name: String(msg.name || "unknown").slice(0, 32),
        level: Number(msg.level) || 1,
        sect: String(msg.sect || "tiger_fist").slice(0, 32),
        x: Number(msg.x) || 0,
        y: Number(msg.y) || 0,
        facing: String(msg.facing || "down").slice(0, 16),
        hp: Number(msg.hp) || 100,
        joinedAt: nowSec(),
        lastSeenAt: nowSec(),
      };
      s.players[key] = player;
      ws.serializeAttachment({ key: key, accountId: player.accountId, name: player.name });
      await this.save();
      ws.send(JSON.stringify({ type: "welcome", key: key, room: s }));
      this.broadcast({ type: "joined", key: key, player: player }, ws);
      return;
    }

    if (type === "move") {
      const me = this.attachment(ws);
      if (!me) return;
      const p = s.players[me.key];
      if (!p) return;
      p.x = Number(msg.x) || p.x;
      p.y = Number(msg.y) || p.y;
      p.facing = String(msg.facing || p.facing).slice(0, 16);
      p.lastSeenAt = nowSec();
      await this.save();
      this.broadcast({ type: "moved", key: me.key, x: p.x, y: p.y, facing: p.facing }, ws);
      return;
    }

    if (type === "action") {
      const me = this.attachment(ws);
      if (!me) return;
      const p = s.players[me.key];
      if (p) p.lastSeenAt = nowSec();
      this.broadcast({ type: "action", key: me.key, action: msg.action || null, payload: msg.payload || null, at: nowSec() }, ws);
      return;
    }

    if (type === "chat") {
      const me = this.attachment(ws);
      this.broadcast({ type: "chat", from: (me && me.name) || "unknown", text: String(msg.text || "").slice(0, 500), at: nowSec() });
      return;
    }

    if (type === "start") {
      s.status = "playing";
      s.round = (s.round || 0) + 1;
      s.startedAt = nowSec();
      await this.save();
      this.broadcast({ type: "started", round: s.round, startedAt: s.startedAt });
      return;
    }

    if (type === "finish") {
      s.status = "finished";
      await this.save();
      await this.snapshot();
      this.broadcast({ type: "finished", room: s });
      return;
    }

    if (type === "ping") {
      ws.send(JSON.stringify({ type: "pong", at: nowSec() }));
    }
  }

  async webSocketClose(ws, code, reason) {
    const me = this.attachment(ws);
    const s = await this.load();
    if (me && s.players[me.key]) {
      delete s.players[me.key];
      await this.save();
      this.broadcast({ type: "left", key: me.key, name: me.name });
    }
    try {
      ws.close(code, reason);
    } catch (e) {}
  }

  async webSocketError(ws, error) {
    console.error("room websocket error", error);
    try {
      ws.close(1011, "error");
    } catch (e) {}
  }

  async alarm() {
    await this.snapshot();
    if (this.ctx.getWebSockets().length > 0) {
      await this.ctx.storage.setAlarm(Date.now() + AUTOSAVE_MS);
    }
  }

  async getState() {
    return await this.load();
  }

  async reset() {
    this.cache = emptyRoomState(this.roomCode());
    await this.ctx.storage.put(STATE_KEY, this.cache);
    await this.snapshot();
    return this.cache;
  }

  async snapshotNow() {
    await this.snapshot();
  }
}
