import type { AppLanguage, GameSettings, LocalSaveSlot, PlayerWardrobeState } from './types.ts';
import { createDefaultWardrobe } from './avatarCatalog.ts';

const SETTINGS_KEY = 'bto_game_settings_v4';
const LEGACY_SETTINGS_KEY = 'bto_game_settings_v3';
const WARDROBE_KEY = 'bto_player_wardrobe_v1';
const SAVES_KEY = 'bto_local_save_slots_v1';

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  graphics: 'high',
  resolutionScale: 1,
  fullscreen: false,
  vsync: true,
  fpsLimit: 60,
  musicVolume: 45,
  sfxVolume: 80,
  ambientVolume: 50,
  animationsEnabled: true,
  cameraZoomSpeed: 1.0,
  cameraRotateEnabled: true,
  cameraAutoFollow: true,
  cameraCinematicDice: true,
  cameraLocked: false,
  notificationsEnabled: true,
  autoSaveEnabled: true,
  language: 'th',
  textSize: 'large',
  clearTextMode: false,
  uiScale: 1,
  ttsEnabled: true,
  ttsVolume: 85,
  ttsRate: 1.0,
  highContrast: false,
  reducedMotion: false,
  lowBandwidthMode: false,
  allowSpectators: true,
  analyticsOptIn: true,
};

export function loadGameSettings(): GameSettings {
  try {
    const rawV4 = localStorage.getItem(SETTINGS_KEY);
    if (rawV4) {
      return { ...DEFAULT_GAME_SETTINGS, ...(JSON.parse(rawV4) as Partial<GameSettings>) };
    }
    const rawLegacy = localStorage.getItem(LEGACY_SETTINGS_KEY);
    if (!rawLegacy) return { ...DEFAULT_GAME_SETTINGS };
    const parsedLegacy = JSON.parse(rawLegacy) as Partial<GameSettings>;
    return {
      ...DEFAULT_GAME_SETTINGS,
      ...parsedLegacy,
      // Upgrade legacy default 'standard' to new recommended default 'large' while respecting explicit 'small'/'xlarge'
      textSize: parsedLegacy.textSize === 'standard' ? 'large' : parsedLegacy.textSize || 'large',
    };
  } catch {
    return { ...DEFAULT_GAME_SETTINGS };
  }
}

export function saveGameSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLocalWardrobe(): PlayerWardrobeState {
  try {
    const raw = localStorage.getItem(WARDROBE_KEY);
    if (!raw) return createDefaultWardrobe();
    const parsed = JSON.parse(raw) as Partial<PlayerWardrobeState>;
    const def = createDefaultWardrobe();
    return {
      styleCoins: typeof parsed.styleCoins === 'number' ? parsed.styleCoins : def.styleCoins,
      ownedItemIds: Array.isArray(parsed.ownedItemIds) ? parsed.ownedItemIds : def.ownedItemIds,
      claimedRewardIds: Array.isArray(parsed.claimedRewardIds) ? parsed.claimedRewardIds : [],
      equipped: parsed.equipped ? { ...def.equipped, ...parsed.equipped } : def.equipped,
      presets: Array.isArray(parsed.presets) && parsed.presets.length > 0 ? parsed.presets : def.presets,
      purchaseHistory: Array.isArray(parsed.purchaseHistory) ? parsed.purchaseHistory : [],
    };
  } catch {
    return createDefaultWardrobe();
  }
}

export function saveLocalWardrobe(wardrobe: PlayerWardrobeState): void {
  try {
    localStorage.setItem(WARDROBE_KEY, JSON.stringify(wardrobe));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLocalSaveSlots(): LocalSaveSlot[] {
  try {
    const raw = localStorage.getItem(SAVES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LocalSaveSlot[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalSaveSlot(slot: LocalSaveSlot): LocalSaveSlot[] {
  const existing = loadLocalSaveSlots().filter((s) => s.slotId !== slot.slotId);
  const next = [slot, ...existing].slice(0, 12);
  try {
    localStorage.setItem(SAVES_KEY, JSON.stringify(next));
  } catch {
    try {
      localStorage.setItem(SAVES_KEY, JSON.stringify(next.slice(0, 4)));
    } catch {
      // Ignore
    }
  }
  return next;
}

export function deleteLocalSaveSlot(slotId: string): LocalSaveSlot[] {
  const next = loadLocalSaveSlots().filter((s) => s.slotId !== slotId);
  try {
    localStorage.setItem(SAVES_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

export function biText(lang: AppLanguage, th: string, en: string): string {
  return lang === 'en' ? en : th;
}
