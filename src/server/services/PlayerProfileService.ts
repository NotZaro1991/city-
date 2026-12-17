import {
  buildPublicProfileBadge,
  computeLevelProgressFromExp,
  getEffectiveTitleBonuses,
  isFrameUnlockedForProfile,
  isTitleUnlockedForProfile,
  MESSAGE_FRAMES_30,
  PLAYER_TITLES_40,
  PROFILE_FRAMES_30,
  RANK_TIERS_10,
  type AvatarGenerationOptions,
  type GeneratedAvatarItem,
  type PlayerIdentityProfile,
  type PlayerPublicIdentityBadge,
} from '../../shared/profileCatalog.ts';
import { env } from 'cloudflare:workers';

// ---------------------------------------------------------------------------
// Storage layer — D1 replaces the old fs-backed profiles.json
// ---------------------------------------------------------------------------

function sanitizeKey(raw: unknown): string {
  const s = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 64);
  return s || 'guest_tycoon';
}

async function readProfile(key: string): Promise<PlayerIdentityProfile | null> {
  const row = await env.DB.prepare(
    'SELECT profile_json FROM player_profiles WHERE player_key = ?'
  )
    .bind(key)
    .first<{ profile_json: string }>();
  if (!row?.profile_json) return null;
  try {
    return JSON.parse(row.profile_json) as PlayerIdentityProfile;
  } catch {
    return null;
  }
}

async function writeProfile(profile: PlayerIdentityProfile): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO player_profiles (player_key, display_name, profile_json, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(player_key) DO UPDATE SET
       display_name = excluded.display_name,
       profile_json = excluded.profile_json,
       updated_at   = excluded.updated_at`
  )
    .bind(profile.playerKey, profile.displayName, JSON.stringify(profile), Date.now())
    .run();
}

async function saveAvatarSvg(id: string, playerKey: string, svg: string): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO player_avatars (id, player_key, svg, created_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET svg = excluded.svg`
  )
    .bind(id, playerKey, svg, Date.now())
    .run();
}

async function readAvatarSvg(fileName: string): Promise<string | null> {
  const id = fileName.replace(/\.svg$/i, '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!id) return null;
  const row = await env.DB.prepare('SELECT svg FROM player_avatars WHERE id = ?')
    .bind(id)
    .first<{ svg: string }>();
  return row?.svg ?? null;
}

async function hasClaim(claimId: string): Promise<boolean> {
  const row = await env.DB.prepare('SELECT key FROM idempotency_keys WHERE key = ?')
    .bind(claimId)
    .first<{ key: string }>();
  return Boolean(row);
}

async function markClaim(claimId: string, ownerId: string): Promise<void> {
  await env.DB.prepare(
    'INSERT OR IGNORE INTO idempotency_keys (key, owner_id, result_json, created_at) VALUES (?, ?, ?, ?)'
  )
    .bind(claimId, ownerId, JSON.stringify({ ok: true }), Date.now())
    .run();
}

// ---------------------------------------------------------------------------
// Web Crypto helpers (Workers has no node:crypto sync API)
// ---------------------------------------------------------------------------

function randomHex(bytes: number): string {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

// ---------------------------------------------------------------------------
// Pure profile helpers (unchanged)
// ---------------------------------------------------------------------------

function createDefaultProfile(playerKey: string, displayName = 'ผู้บริหารนีออน'): PlayerIdentityProfile {
  const freeFrames = PROFILE_FRAMES_30.filter((f) => f.unlockType === 'free').map((f) => f.id);
  const freeMsgFrames = MESSAGE_FRAMES_30.filter((f) => f.unlockType === 'free').map((f) => f.id);
  const freeTitles = PLAYER_TITLES_40.filter((t) => t.unlockMetric === 'free').map((t) => t.id);

  return {
    playerKey,
    displayName: displayName.slice(0, 32) || 'ผู้บริหารนีออน',
    nameplateStyle: 'holographic',
    mainIcon: '👑',
    backgroundTheme: 'neon_metropolis',
    neonColor: '#00F5FF',
    animationsEnabled: true,
    level: 1,
    exp: 0,
    rankTier: 'rookie',
    selectedAvatarId: null,
    selectedAvatarUrl: null,
    avatarHistory: [],
    frameConfig: {
      frameId: 'pf_neon_01',
      animated: true,
      glowEnabled: true,
      primaryColor: '#00F5FF',
      secondaryColor: '#A020F0',
      useGradient: true,
      glowIntensity: 78,
      animationSpeed: 1.0,
    },
    messageFrameConfig: {
      frameId: 'mf_neon_01',
      animated: true,
      bgColor: '#071B2F',
      borderColor: '#00F5FF',
      textColor: '#E0F2FE',
      transparency: 0.88,
      neonIntensity: 72,
      victoryStyle: 'cyber_burst',
    },
    equippedTitleId: 'title_01',
    unlockedFrameIds: freeFrames,
    unlockedMessageFrameIds: freeMsgFrames,
    unlockedTitleIds: freeTitles,
    unlockedAchievements: [],
    claimedLevelMilestones: [],
    stats: {
      wins: 0,
      losses: 0,
      draws: 0,
      totalGames: 0,
      totalWealth: 1_000_000,
      highestWealth: 1_000_000,
      diceRolls: 0,
      doubleRolls: 0,
      stockTrades: 0,
      auctionsWon: 0,
      luckyEventsPlayed: 0,
      achievementsCount: 0,
    },
    updatedAt: Date.now(),
  };
}

function recalculateUnlocks(profile: PlayerIdentityProfile): void {
  const prog = computeLevelProgressFromExp(profile.exp);
  profile.level = prog.level;
  profile.rankTier = prog.rank.id;
  profile.stats.achievementsCount = Math.max(
    profile.stats.achievementsCount,
    profile.unlockedAchievements.length
  );

  const frameSet = new Set(profile.unlockedFrameIds);
  for (const f of PROFILE_FRAMES_30) {
    if (isFrameUnlockedForProfile(f, profile)) frameSet.add(f.id);
  }
  profile.unlockedFrameIds = Array.from(frameSet);

  const msgSet = new Set(profile.unlockedMessageFrameIds);
  for (const m of MESSAGE_FRAMES_30) {
    if (isFrameUnlockedForProfile(m, profile)) msgSet.add(m.id);
  }
  profile.unlockedMessageFrameIds = Array.from(msgSet);

  const titleSet = new Set(profile.unlockedTitleIds);
  for (const t of PLAYER_TITLES_40) {
    if (isTitleUnlockedForProfile(t, profile)) titleSet.add(t.id);
  }
  profile.unlockedTitleIds = Array.from(titleSet);
}

/**
 * Cryptographically-unique 2.5D Stylized Portrait Synthesizer
 * - Uses unique crypto entropy (`seedHex`) + user style/customization options.
 * - Produces a rich, multi-layered 2.5D cinematic portrait SVG.
 * - Guaranteed unique hash on every generation request — never reuses previous image!
 */
function synthesizeUniquePortraitSvg(options: AvatarGenerationOptions, seedHex: string): string {
  const byteAt = (i: number) => parseInt(seedHex.slice((i * 2) % seedHex.length, (i * 2) % seedHex.length + 2), 16) || 128;
  const pick = <T,>(arr: T[], idx: number): T => arr[byteAt(idx) % arr.length];

  const isFemale = options.style === 'female';
  const isFantasy = options.style === 'fantasy';

  const skinPalettes = isFantasy
    ? [
        ['#F3E2D8', '#D7B7B0', '#A87D8C'],
        ['#E2E8F8', '#B6C4E8', '#7D8FB8'],
        ['#F7E0C9', '#DCA985', '#A97252'],
        ['#EBD5F2', '#C5A0D8', '#8D64A6'],
      ]
    : [
        ['#F8DFC8', '#DFB08C', '#B67D5C'],
        ['#F2CFB4', '#D19B77', '#A46C4B'],
        ['#FFE7D4', '#E5B99A', '#BA8666'],
        ['#DFB18D', '#B8805B', '#8A5638'],
      ];
  const [skinLight, skinMid, skinShadow] = pick(skinPalettes, 1);

  const backdropThemes: Record<AvatarGenerationOptions['backdrop'], [string, string, string]> = {
    neon_metropolis: ['#060B22', '#12184A', '#240E42'],
    gold_penthouse: ['#150E06', '#2C1E0B', '#140B24'],
    cyber_vault: ['#041524', '#0A2C46', '#10143A'],
    astral_citadel: ['#0B0726', '#21104F', '#0B2442'],
  };
  const [bg1, bg2, bg3] = backdropThemes[options.backdrop] || backdropThemes.neon_metropolis;

  const aura = /^#[0-9a-fA-F]{6}$/.test(options.auraColor) ? options.auraColor : '#00F5FF';
  const hairCol = /^#[0-9a-fA-F]{6}$/.test(options.hairColor) ? options.hairColor : '#1E1B2E';
  const outfitCol = /^#[0-9a-fA-F]{6}$/.test(options.outfitColor) ? options.outfitColor : '#1C2242';
  const eyeColor = isFantasy ? aura : pick(['#38BDF8', '#F59E0B', '#10B981', '#C084FC', '#1E293B'], 3);

  const jawWidth = (isFemale ? 72 : 84) + (byteAt(4) % 9) - 4;
  const cheekY = 236 + (byteAt(5) % 7) - 3;
  const shoulderW = (isFemale ? 148 : 176) + (byteAt(6) % 12) - 6;
  const rimAngle = (byteAt(7) % 120) + 15;
  const starCount = 14 + (byteAt(8) % 14);
  const skylineOffset = (byteAt(9) % 40) - 20;

  const buildings = Array.from({ length: 13 }, (_, idx) => {
    const bw = 26 + ((byteAt(idx + 10) % 28));
    const bh = 90 + ((byteAt(idx + 20) % 175));
    const bx = idx * 42 + skylineOffset - 10;
    const by = 512 - bh;
    const glowWin = idx % 2 === 0 ? aura : '#FFD700';
    return `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="3" fill="#070E26" opacity="0.88" stroke="${glowWin}" stroke-opacity="0.22" stroke-width="1"/>` +
      `<rect x="${bx + 6}" y="${by + 12}" width="${Math.max(4, bw - 12)}" height="3" fill="${glowWin}" opacity="0.45"/>` +
      `<rect x="${bx + 6}" y="${by + 24}" width="${Math.max(4, bw - 16)}" height="3" fill="${glowWin}" opacity="0.28"/>`;
  }).join('');

  const particles = Array.from({ length: starCount }, (_, idx) => {
    const px = 24 + ((byteAt(idx + 3) * 19 + idx * 37) % 464);
    const py = 24 + ((byteAt(idx + 7) * 23 + idx * 53) % 464);
    const pr = 1.4 + (byteAt(idx + 11) % 32) / 10;
    const pCol = idx % 3 === 0 ? '#FFD700' : idx % 2 === 0 ? aura : '#FF28C8';
    return `<circle cx="${px}" cy="${py}" r="${pr.toFixed(1)}" fill="${pCol}" opacity="${(0.35 + (byteAt(idx) % 50) / 100).toFixed(2)}"/>`;
  }).join('');

  const hairBack =
    isFemale || options.hairstyle === 'royal_waves' || options.hairstyle === 'astral_crown_hair'
      ? `<path d="M150 175 C135 245, 132 340, 165 400 L347 400 C380 340, 377 245, 362 175 C350 96, 162 96, 150 175 Z" fill="${hairCol}" />
         <path d="M165 182 C152 245, 150 325, 178 380" stroke="${aura}" stroke-opacity="0.32" stroke-width="4" fill="none"/>
         <path d="M347 182 C360 245, 362 325, 334 380" stroke="#FFD700" stroke-opacity="0.25" stroke-width="3" fill="none"/>`
      : `<path d="M166 185 C162 115, 350 115, 346 185 L340 232 L172 232 Z" fill="${hairCol}" />`;

  const hairFront =
    options.hairstyle === 'cyber_layered'
      ? `<path d="M166 196 C174 118, 340 114, 348 196 C322 152, 286 142, 256 154 C228 140, 192 156, 166 196 Z" fill="${hairCol}"/>
         <path d="M210 135 Q256 168 312 146" stroke="${aura}" stroke-width="5" stroke-linecap="round" fill="none" opacity="0.72"/>`
      : options.hairstyle === 'street_fade'
        ? `<path d="M174 184 C180 124, 332 124, 338 184 C312 156, 200 156, 174 184 Z" fill="${hairCol}"/>`
        : `<path d="M164 202 C170 112, 342 112, 348 202 C320 162, 294 148, 256 150 C216 148, 190 164, 164 202 Z" fill="${hairCol}"/>
           <path d="M192 140 C235 126, 285 128, 322 148" stroke="#FFFFFF" stroke-opacity="0.22" stroke-width="4" fill="none" stroke-linecap="round"/>`;

  const leftShoulder = 256 - shoulderW;
  const rightShoulder = 256 + shoulderW;
  const outfitSvg =
    options.outfit === 'royal_mantle'
      ? `<path d="M${leftShoulder} 512 C${leftShoulder + 12} 395, 175 348, 218 338 L256 368 L294 338 C337 348, ${rightShoulder - 12} 395, ${rightShoulder} 512 Z" fill="${outfitCol}" stroke="#FFD700" stroke-width="3.5"/>
         <path d="M${leftShoulder + 18} 388 Q256 336 ${rightShoulder - 18} 388 Q256 420 ${leftShoulder + 18} 388 Z" fill="#F8FAFC" opacity="0.92"/>
         <circle cx="256" cy="396" r="14" fill="#FFD700" stroke="#78350F" stroke-width="3"/>
         <circle cx="256" cy="396" r="6" fill="#EF4444"/>`
      : options.outfit === 'cyber_jacket'
        ? `<path d="M${leftShoulder} 512 C${leftShoulder + 16} 390, 182 346, 222 338 L256 382 L290 338 C330 346, ${rightShoulder - 16} 390, ${rightShoulder} 512 Z" fill="${outfitCol}" stroke="${aura}" stroke-width="3"/>
           <path d="M214 342 L248 418 L256 418 L264 418 L298 342" fill="none" stroke="${aura}" stroke-width="4"/>
           <path d="M224 445 L288 445" stroke="#FF28C8" stroke-width="3" opacity="0.85"/>`
        : options.outfit === 'astral_armor'
          ? `<path d="M${leftShoulder} 512 L${leftShoulder + 22} 380 L216 338 L256 372 L296 338 L${rightShoulder - 22} 380 L${rightShoulder} 512 Z" fill="${outfitCol}" stroke="${aura}" stroke-width="3"/>
             <polygon points="256,374 274,404 256,434 238,404" fill="${aura}" opacity="0.85" stroke="#FFFFFF" stroke-width="2"/>`
          : `<path d="M${leftShoulder} 512 C${leftShoulder + 14} 394, 180 348, 220 338 L256 422 L292 338 C332 348, ${rightShoulder - 14} 394, ${rightShoulder} 512 Z" fill="${outfitCol}" stroke="#FFD700" stroke-opacity="0.45" stroke-width="2"/>
             <polygon points="222,338 256,422 290,338 274,332 256,356 238,332" fill="#F8FAFC"/>
             <polygon points="256,354 247,424 256,442 265,424" fill="${isFemale ? '#FFD700' : aura}"/>
             <path d="M216 340 L246 426 L216 402 Z" fill="#0B1024" opacity="0.55"/>
             <path d="M296 340 L266 426 L296 402 Z" fill="#0B1024" opacity="0.55"/>`;

  let accessorySvg = '';
  if (options.accessory === 'gold_crown' || (isFantasy && options.mood === 'royal')) {
    accessorySvg += `<g transform="translate(256, 114)">
      <path d="M-52 20 L-42 -26 L-18 2 L0 -36 L18 2 L42 -26 L52 20 Z" fill="url(#goldGrad)" stroke="#FEF08A" stroke-width="2.5"/>
      <circle cx="0" cy="-10" r="6" fill="#FF28C8"/>
      <circle cx="-26" cy="2" r="4.5" fill="#00F5FF"/>
      <circle cx="26" cy="2" r="4.5" fill="#00F5FF"/>
    </g>`;
  }
  if (options.accessory === 'cyber_visor') {
    accessorySvg += `<path d="M186 218 Q256 202 326 218 L318 242 Q256 234 194 242 Z" fill="${aura}" fill-opacity="0.38" stroke="${aura}" stroke-width="3"/>
      <line x1="202" y1="226" x2="246" y2="224" stroke="#FFFFFF" stroke-width="2" opacity="0.7"/>`;
  } else if (options.accessory === 'luxury_shades') {
    accessorySvg += `<rect x="192" y="214" width="54" height="28" rx="9" fill="#090D1F" stroke="#FFD700" stroke-width="2.5"/>
      <rect x="266" y="214" width="54" height="28" rx="9" fill="#090D1F" stroke="#FFD700" stroke-width="2.5"/>
      <line x1="246" y1="224" x2="266" y2="224" stroke="#FFD700" stroke-width="3"/>`;
  } else if (options.accessory === 'diamond_earrings') {
    accessorySvg += `<polygon points="170,256 176,266 170,276 164,266" fill="#00F5FF" stroke="#FFFFFF" stroke-width="1.5"/>
      <polygon points="342,256 348,266 342,276 336,266" fill="#00F5FF" stroke="#FFFFFF" stroke-width="1.5"/>
      <path d="M222 348 Q256 376 290 348" fill="none" stroke="#FFD700" stroke-width="3.5"/>
      <polygon points="256,368 263,378 256,388 249,378" fill="#FFD700"/>`;
  } else if (options.accessory === 'arcane_halo') {
    accessorySvg += `<ellipse cx="256" cy="96" rx="76" ry="18" fill="none" stroke="${aura}" stroke-width="4" opacity="0.88"/>
      <ellipse cx="256" cy="96" rx="64" ry="12" fill="none" stroke="#FFD700" stroke-width="2" stroke-dasharray="8 6"/>`;
  }

  const earsSvg = isFantasy
    ? `<path d="M${256 - jawWidth} 226 L${256 - jawWidth - 26} 210 L${256 - jawWidth + 2} 252 Z" fill="${skinMid}"/>
       <path d="M${256 + jawWidth} 226 L${256 + jawWidth + 26} 210 L${256 + jawWidth - 2} 252 Z" fill="${skinMid}"/>`
    : `<ellipse cx="${256 - jawWidth - 2}" cy="240" rx="11" ry="18" fill="${skinMid}"/>
       <ellipse cx="${256 + jawWidth + 2}" cy="240" rx="11" ry="18" fill="${skinMid}"/>`;

  const smileCurve =
    options.mood === 'charismatic'
      ? 'M234 282 Q256 296 278 282'
      : options.mood === 'mysterious'
        ? 'M238 284 Q256 287 274 282'
        : 'M236 283 Q256 292 276 283';

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bg1}"/>
      <stop offset="55%" stop-color="${bg2}"/>
      <stop offset="100%" stop-color="${bg3}"/>
    </linearGradient>
    <radialGradient id="auraGlow" cx="50%" cy="42%" r="52%">
      <stop offset="0%" stop-color="${aura}" stop-opacity="0.52"/>
      <stop offset="60%" stop-color="#A020F0" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="${bg1}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="skinGrad" x1="0.2" y1="0.1" x2="0.8" y2="0.95">
      <stop offset="0%" stop-color="${skinLight}"/>
      <stop offset="55%" stop-color="${skinMid}"/>
      <stop offset="100%" stop-color="${skinShadow}"/>
    </linearGradient>
    <linearGradient id="goldGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="50%" stop-color="#FFD700"/>
      <stop offset="100%" stop-color="#B45309"/>
    </linearGradient>
    <linearGradient id="rimLight" gradientTransform="rotate(${rimAngle})">
      <stop offset="0%" stop-color="${aura}" stop-opacity="0.8"/>
      <stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.15"/>
      <stop offset="100%" stop-color="#FF28C8" stop-opacity="0.7"/>
    </linearGradient>
  </defs>

  <rect width="512" height="512" fill="url(#bgGrad)"/>
  <circle cx="256" cy="220" r="220" fill="url(#auraGlow)"/>
  <g opacity="0.82">${buildings}</g>
  <g>${particles}</g>

  <!-- Holographic Back Ring -->
  <circle cx="256" cy="226" r="154" fill="none" stroke="url(#rimLight)" stroke-width="2.5" stroke-dasharray="14 8" opacity="0.72"/>
  <circle cx="256" cy="226" r="138" fill="none" stroke="${aura}" stroke-width="1" opacity="0.4"/>

  <!-- Character Hair Back -->
  ${hairBack}

  <!-- Neck & Shoulders / Luxury Outfit -->
  <path d="M226 296 L226 356 L286 356 L286 296 Z" fill="${skinShadow}"/>
  <path d="M234 298 L234 348 L278 348 L278 298 Z" fill="${skinMid}"/>
  ${outfitSvg}

  <!-- Ears & Sculpted Face -->
  ${earsSvg}
  <path d="M${256 - jawWidth} 194 C${256 - jawWidth} 138, ${256 + jawWidth} 138, ${256 + jawWidth} 194 C${256 + jawWidth} ${cheekY}, ${256 + jawWidth * 0.72} 312, 256 322 C${256 - jawWidth * 0.72} 312, ${256 - jawWidth} ${cheekY}, ${256 - jawWidth} 194 Z" fill="url(#skinGrad)" stroke="url(#rimLight)" stroke-width="2"/>

  <!-- Eyes & Brows -->
  <path d="M202 212 Q222 204 242 212" stroke="${hairCol}" stroke-width="5" stroke-linecap="round" fill="none"/>
  <path d="M270 212 Q290 204 310 212" stroke="${hairCol}" stroke-width="5" stroke-linecap="round" fill="none"/>
  <ellipse cx="223" cy="230" rx="14" ry="9" fill="#FFFFFF"/>
  <ellipse cx="289" cy="230" rx="14" ry="9" fill="#FFFFFF"/>
  <circle cx="223" cy="230" r="7" fill="${eyeColor}"/>
  <circle cx="289" cy="230" r="7" fill="${eyeColor}"/>
  <circle cx="223" cy="230" r="3.4" fill="#090D1F"/>
  <circle cx="289" cy="230" r="3.4" fill="#090D1F"/>
  <circle cx="226" cy="227" r="2.2" fill="#FFFFFF"/>
  <circle cx="292" cy="227" r="2.2" fill="#FFFFFF"/>

  <!-- Nose & Expressive Lips -->
  <path d="M256 232 L252 260 Q256 265 262 260" stroke="${skinShadow}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
  <path d="${smileCurve}" stroke="${isFemale ? '#E11D48' : '#9F5848'}" stroke-width="${isFemale ? 5 : 3.6}" stroke-linecap="round" fill="none"/>

  <!-- Character Hair Front & Accessories -->
  ${hairFront}
  ${accessorySvg}

  <!-- Subtle bottom vignette & cryptographic edition signature -->
  <rect x="0" y="454" width="512" height="58" fill="#050817" opacity="0.48"/>
  <text x="256" y="492" text-anchor="middle" font-family="monospace" font-size="13" fill="${aura}" opacity="0.82" letter-spacing="2">NEON TYCOON · #${seedHex.slice(0, 8).toUpperCase()}</text>
</svg>`;
}

/**
 * Server-Authoritative Player Profile & Identity Service (D1-backed)
 * Handles persistence, 30 frames, 30 message frames, 40 titles, levels 1-99, 10 ranks,
 * career statistics, AI Avatar Generation (1 unique image per request), and multiplayer sync.
 */
export const PlayerProfileService = {
  async getOrCreateProfile(rawKey: unknown, displayName?: string): Promise<PlayerIdentityProfile> {
    const key = sanitizeKey(rawKey);
    let profile = await readProfile(key);

    if (!profile) {
      profile = createDefaultProfile(key, displayName);
      recalculateUnlocks(profile);
      await writeProfile(profile);
      return profile;
    }

    if (displayName && displayName.trim() && profile.displayName === 'ผู้บริหารนีออน') {
      profile.displayName = displayName.trim().slice(0, 32);
      recalculateUnlocks(profile);
      await writeProfile(profile);
      return profile;
    }

    recalculateUnlocks(profile);
    return profile;
  },

  async getPublicProfile(rawKey: unknown): Promise<{
    profile: PlayerIdentityProfile;
    badge: PlayerPublicIdentityBadge;
    bonuses: ReturnType<typeof getEffectiveTitleBonuses>;
    levelProgress: ReturnType<typeof computeLevelProgressFromExp>;
  }> {
    const profile = await PlayerProfileService.getOrCreateProfile(rawKey);
    return {
      profile,
      badge: buildPublicProfileBadge(profile),
      bonuses: getEffectiveTitleBonuses(profile.equippedTitleId),
      levelProgress: computeLevelProgressFromExp(profile.exp),
    };
  },

  /** Generate EXACTLY ONE brand-new unique avatar portrait image on user request (never reuses previous image!) */
  async generateNewAvatar(
    rawKey: unknown,
    options: Partial<AvatarGenerationOptions>
  ): Promise<{
    ok: boolean;
    error?: string;
    avatar?: GeneratedAvatarItem;
    profile?: PlayerIdentityProfile;
  }> {
    const key = sanitizeKey(rawKey);
    const profile = await PlayerProfileService.getOrCreateProfile(key);

    const normalized: AvatarGenerationOptions = {
      style: options.style === 'female' || options.style === 'fantasy' ? options.style : 'male',
      hairstyle: String(options.hairstyle || 'executive_slick').slice(0, 32),
      hairColor: String(options.hairColor || '#1E1B2E').slice(0, 16),
      outfit: String(options.outfit || 'billionaire_suit').slice(0, 32),
      outfitColor: String(options.outfitColor || '#1E293B').slice(0, 16),
      accessory: String(options.accessory || 'gold_crown').slice(0, 32),
      auraColor: String(options.auraColor || '#00F5FF').slice(0, 16),
      backdrop:
        options.backdrop === 'gold_penthouse' ||
        options.backdrop === 'cyber_vault' ||
        options.backdrop === 'astral_citadel'
          ? options.backdrop
          : 'neon_metropolis',
      mood:
        options.mood === 'charismatic' || options.mood === 'mysterious' || options.mood === 'royal'
          ? options.mood
          : 'confident',
      customPrompt: options.customPrompt ? String(options.customPrompt).trim().slice(0, 140) : '',
    };

    const existingHashes = new Set(profile.avatarHistory.map((a) => a.seedHash));
    let seedHex = '';
    let svgContent = '';
    let contentHash = '';

    // Guarantee strictly unique output distinct from every prior generated avatar
    for (let attempt = 0; attempt < 5; attempt++) {
      seedHex = randomHex(16);
      svgContent = synthesizeUniquePortraitSvg(normalized, seedHex);
      contentHash = (await sha256Hex(svgContent)).slice(0, 20);
      if (!existingHashes.has(contentHash)) break;
    }

    const avatarId = `av_${Date.now().toString(36)}_${seedHex.slice(0, 8)}`;
    const fileName = `${avatarId}.svg`;

    // Persist the SVG in D1 instead of writing to disk
    await saveAvatarSvg(avatarId, key, svgContent);

    const styleLabels: Record<AvatarGenerationOptions['style'], string> = {
      male: 'Executive Male',
      female: 'Couture Female',
      fantasy: 'Astral Fantasy',
    };

    const avatar: GeneratedAvatarItem = {
      id: avatarId,
      imageUrl: `/api/profile/avatars/${fileName}`,
      seedHash: contentHash,
      style: normalized.style,
      options: normalized,
      personaTag: normalized.customPrompt
        ? `${styleLabels[normalized.style]} · ${normalized.customPrompt.slice(0, 28)}`
        : `${styleLabels[normalized.style]} · #${seedHex.slice(0, 6).toUpperCase()}`,
      createdAt: Date.now(),
    };

    profile.avatarHistory.unshift(avatar);
    if (profile.avatarHistory.length > 24) {
      profile.avatarHistory.length = 24;
    }
    profile.selectedAvatarId = avatar.id;
    profile.selectedAvatarUrl = avatar.imageUrl;
    profile.updatedAt = Date.now();
    await writeProfile(profile);

    return { ok: true, avatar, profile };
  },

  /** Read a saved avatar SVG from D1 (replaces the old fs.readFileSync path) */
  async getAvatarSvg(rawFileName: string): Promise<string | null> {
    return readAvatarSvg(rawFileName);
  },

  /** Server-validated Profile Editor updates (verifies unlock status for frames, message frames & titles) */
  async updateProfileSettings(
    rawKey: unknown,
    patch: Partial<{
      displayName: string;
      nameplateStyle: PlayerIdentityProfile['nameplateStyle'];
      mainIcon: string;
      backgroundTheme: PlayerIdentityProfile['backgroundTheme'];
      neonColor: string;
      animationsEnabled: boolean;
      selectedAvatarId: string | null;
      frameConfig: Partial<PlayerIdentityProfile['frameConfig']>;
      messageFrameConfig: Partial<PlayerIdentityProfile['messageFrameConfig']>;
      equippedTitleId: string;
    }>
  ): Promise<{
    ok: boolean;
    error?: string;
    profile?: PlayerIdentityProfile;
    badge?: PlayerPublicIdentityBadge;
  }> {
    const key = sanitizeKey(rawKey);
    const profile = await PlayerProfileService.getOrCreateProfile(key);
    recalculateUnlocks(profile);

    if (typeof patch.displayName === 'string' && patch.displayName.trim()) {
      profile.displayName = patch.displayName.trim().slice(0, 32);
    }
    if (
      patch.nameplateStyle &&
      ['holographic', 'gold_foil', 'cyber_pulse', 'obsidian_royal'].includes(patch.nameplateStyle)
    ) {
      profile.nameplateStyle = patch.nameplateStyle;
    }
    if (typeof patch.mainIcon === 'string' && patch.mainIcon.trim()) {
      profile.mainIcon = patch.mainIcon.trim().slice(0, 4);
    }
    if (
      patch.backgroundTheme &&
      ['neon_metropolis', 'royal_obsidian', 'cyber_sapphire', 'golden_empire'].includes(
        patch.backgroundTheme
      )
    ) {
      profile.backgroundTheme = patch.backgroundTheme;
    }
    if (typeof patch.neonColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(patch.neonColor)) {
      profile.neonColor = patch.neonColor;
    }
    if (typeof patch.animationsEnabled === 'boolean') {
      profile.animationsEnabled = patch.animationsEnabled;
    }

    if (patch.selectedAvatarId !== undefined) {
      if (patch.selectedAvatarId === null) {
        profile.selectedAvatarId = null;
        profile.selectedAvatarUrl = null;
      } else {
        const found = profile.avatarHistory.find((a) => a.id === patch.selectedAvatarId);
        if (!found) return { ok: false, error: 'ไม่พบอวาตาร์ที่เลือกในประวัติการสร้างของคุณ' };
        profile.selectedAvatarId = found.id;
        profile.selectedAvatarUrl = found.imageUrl;
      }
    }

    if (patch.frameConfig) {
      const nextFrameId = patch.frameConfig.frameId || profile.frameConfig.frameId;
      if (!profile.unlockedFrameIds.includes(nextFrameId)) {
        return { ok: false, error: 'กรอบโปรไฟล์นี้ยังไม่ถูกปลดล็อกตามเงื่อนไข' };
      }
      profile.frameConfig = {
        frameId: nextFrameId,
        animated: patch.frameConfig.animated ?? profile.frameConfig.animated,
        glowEnabled: patch.frameConfig.glowEnabled ?? profile.frameConfig.glowEnabled,
        primaryColor:
          patch.frameConfig.primaryColor && /^#[0-9a-fA-F]{6}$/.test(patch.frameConfig.primaryColor)
            ? patch.frameConfig.primaryColor
            : profile.frameConfig.primaryColor,
        secondaryColor:
          patch.frameConfig.secondaryColor && /^#[0-9a-fA-F]{6}$/.test(patch.frameConfig.secondaryColor)
            ? patch.frameConfig.secondaryColor
            : profile.frameConfig.secondaryColor,
        useGradient: patch.frameConfig.useGradient ?? profile.frameConfig.useGradient,
        glowIntensity: Math.max(
          0,
          Math.min(100, Math.round(patch.frameConfig.glowIntensity ?? profile.frameConfig.glowIntensity))
        ),
        animationSpeed: Math.max(
          0.4,
          Math.min(2.5, Number(patch.frameConfig.animationSpeed ?? profile.frameConfig.animationSpeed))
        ),
      };
    }

    if (patch.messageFrameConfig) {
      const nextMsgId = patch.messageFrameConfig.frameId || profile.messageFrameConfig.frameId;
      if (!profile.unlockedMessageFrameIds.includes(nextMsgId)) {
        return { ok: false, error: 'กรอบข้อความนี้ยังไม่ถูกปลดล็อกตามเงื่อนไข' };
      }
      profile.messageFrameConfig = {
        frameId: nextMsgId,
        animated: patch.messageFrameConfig.animated ?? profile.messageFrameConfig.animated,
        bgColor:
          patch.messageFrameConfig.bgColor && /^#[0-9a-fA-F]{6}$/.test(patch.messageFrameConfig.bgColor)
            ? patch.messageFrameConfig.bgColor
            : profile.messageFrameConfig.bgColor,
        borderColor:
          patch.messageFrameConfig.borderColor &&
          /^#[0-9a-fA-F]{6}$/.test(patch.messageFrameConfig.borderColor)
            ? patch.messageFrameConfig.borderColor
            : profile.messageFrameConfig.borderColor,
        textColor:
          patch.messageFrameConfig.textColor &&
          /^#[0-9a-fA-F]{6}$/.test(patch.messageFrameConfig.textColor)
            ? patch.messageFrameConfig.textColor
            : profile.messageFrameConfig.textColor,
        transparency: Math.max(
          0.35,
          Math.min(1, Number(patch.messageFrameConfig.transparency ?? profile.messageFrameConfig.transparency))
        ),
        neonIntensity: Math.max(
          0,
          Math.min(100, Math.round(patch.messageFrameConfig.neonIntensity ?? profile.messageFrameConfig.neonIntensity))
        ),
        victoryStyle: patch.messageFrameConfig.victoryStyle || profile.messageFrameConfig.victoryStyle,
      };
    }

    if (patch.equippedTitleId) {
      if (!profile.unlockedTitleIds.includes(patch.equippedTitleId)) {
        return { ok: false, error: 'ฉายานี้ยังไม่ถูกปลดล็อกตามเงื่อนไข' };
      }
      profile.equippedTitleId = patch.equippedTitleId;
    }

    profile.updatedAt = Date.now();
    await writeProfile(profile);
    return { ok: true, profile, badge: buildPublicProfileBadge(profile) };
  },

  /** Claim a Rank Tier milestone EXP reward once (server prevents duplicate claims!) */
  async claimRankMilestone(
    rawKey: unknown,
    tierNumber: number
  ): Promise<{
    ok: boolean;
    error?: string;
    profile?: PlayerIdentityProfile;
    expGranted?: number;
    leveledUp?: boolean;
  }> {
    const key = sanitizeKey(rawKey);
    const profile = await PlayerProfileService.getOrCreateProfile(key);
    const tier = RANK_TIERS_10.find((r) => r.tierNumber === Number(tierNumber));
    if (!tier) return { ok: false, error: 'ไม่พบระดับแรงก์นี้' };
    if (profile.level < tier.minLevel) {
      return {
        ok: false,
        error: `ต้องถึงเลเวล ${tier.minLevel} ก่อนจึงจะรับรางวัลแรงก์ ${tier.nameEn} ได้`,
      };
    }
    if (profile.claimedLevelMilestones.includes(tier.tierNumber)) {
      return { ok: false, error: 'รับรางวัลระดับแรงก์นี้ไปแล้ว (ป้องกันการรับซ้ำ)' };
    }

    const prevLevel = profile.level;
    const bonuses = getEffectiveTitleBonuses(profile.equippedTitleId);
    const granted = Math.round(tier.milestoneExpBonus * (1 + bonuses.expBonusPct / 100));
    profile.claimedLevelMilestones.push(tier.tierNumber);
    profile.exp += granted;
    recalculateUnlocks(profile);
    profile.updatedAt = Date.now();
    await writeProfile(profile);

    return {
      ok: true,
      profile,
      expGranted: granted,
      leveledUp: profile.level > prevLevel,
    };
  },

  /** Server-authoritative gameplay progression & career stat tracking (idempotent per eventKey) */
  async recordGameplayStats(
    rawKey: unknown,
    eventKey: string,
    delta: Partial<{
      won: boolean;
      lost: boolean;
      draw: boolean;
      wealthSnapshot: number;
      diceRolls: number;
      doubleRolls: number;
      stockTrades: number;
      auctionsWon: number;
      luckyEventsPlayed: number;
      baseExp: number;
      unlockedAchievementIds: string[];
    }>
  ): Promise<{
    ok: boolean;
    profile?: PlayerIdentityProfile;
    leveledUp?: boolean;
    newLevel?: number;
  }> {
    const key = sanitizeKey(rawKey);
    const claimId = `${key}:${eventKey}`;

    if (eventKey && (await hasClaim(claimId))) {
      return { ok: false };
    }

    const profile = await PlayerProfileService.getOrCreateProfile(key);
    const prevLevel = profile.level;

    if (delta.won) {
      profile.stats.wins += 1;
      profile.stats.totalGames += 1;
    } else if (delta.lost) {
      profile.stats.losses += 1;
      profile.stats.totalGames += 1;
    } else if (delta.draw) {
      profile.stats.draws += 1;
      profile.stats.totalGames += 1;
    }

    if (typeof delta.wealthSnapshot === 'number' && delta.wealthSnapshot > 0) {
      profile.stats.highestWealth = Math.max(
        profile.stats.highestWealth,
        Math.round(delta.wealthSnapshot)
      );
      if (delta.won || delta.lost || delta.draw) {
        profile.stats.totalWealth += Math.round(delta.wealthSnapshot);
      }
    }
    if (delta.diceRolls) profile.stats.diceRolls += Math.max(0, Math.round(delta.diceRolls));
    if (delta.doubleRolls) profile.stats.doubleRolls += Math.max(0, Math.round(delta.doubleRolls));
    if (delta.stockTrades) profile.stats.stockTrades += Math.max(0, Math.round(delta.stockTrades));
    if (delta.auctionsWon) profile.stats.auctionsWon += Math.max(0, Math.round(delta.auctionsWon));
    if (delta.luckyEventsPlayed)
      profile.stats.luckyEventsPlayed += Math.max(0, Math.round(delta.luckyEventsPlayed));

    if (Array.isArray(delta.unlockedAchievementIds)) {
      const set = new Set(profile.unlockedAchievements);
      for (const aid of delta.unlockedAchievementIds) set.add(String(aid));
      profile.unlockedAchievements = Array.from(set);
      profile.stats.achievementsCount = profile.unlockedAchievements.length;
    }

    if (delta.baseExp && delta.baseExp > 0) {
      const bonuses = getEffectiveTitleBonuses(profile.equippedTitleId);
      const awardedExp = Math.round(
        Math.min(5000, delta.baseExp) * (1 + bonuses.expBonusPct / 100)
      );
      profile.exp += awardedExp;
    }

    recalculateUnlocks(profile);
    profile.updatedAt = Date.now();
    await writeProfile(profile);

    if (eventKey) {
      await markClaim(claimId, key);
    }

    return {
      ok: true,
      profile,
      leveledUp: profile.level > newLevel0(prevLevel),
      newLevel: profile.level,
    };
  },
};

function newLevel0(prev: number): number {
  return prev;
}
