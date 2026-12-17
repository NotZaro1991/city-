import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Award,
  BarChart3,
  Briefcase,
  Building2,
  ChevronDown,
  ChevronUp,
  Clock,
  CloudFog,
  CloudRain,
  Compass,
  Crown,
  Dices,
  Eye,
  Flag,
  Focus,
  FolderClock,
  FolderOpen,
  Gavel,
  Globe,
  Infinity as InfinityIcon,
  Landmark,
  Layers,
  Lock,
  LogIn,
  LogOut,
  Map,
  Maximize2,
  Menu,
  MessageSquare,
  Minimize2,
  Moon,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Save,
  Scale,
  Send,
  Settings,
  Shield,
  Shirt,
  Skull,
  Sparkles,
  Sun,
  Sunset,
  Swords,
  Trash2,
  Trophy,
  Unlock,
  User as UserIcon,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  ACHIEVEMENTS_50,
  AI_DIFFICULTY_LABELS,
  ECONOMIC_STATE_LABELS,
  formatCurrency,
  formatExactCurrency,
  getParcelOwnershipStatus,
  getPropertyLandSizeSqm,
  getPropertyRentAtLevel,
  getTileCityDistrict,
  MEGA_CITY_DISTRICTS,
  PARCEL_STATUS_VISUALS,
  PROPERTY_TIER_META,
  RANK_BADGE_META,
  TILE_TYPE_LABELS,
} from './shared/gameCatalog.ts';
import {
  computeEmpireOverview,
  type StrategicRecommendation,
} from './shared/analyticsEngine.ts';
import {
  biText,
  deleteLocalSaveSlot,
  loadGameSettings,
  loadLocalSaveSlots,
  loadLocalWardrobe,
  saveGameSettings,
  saveLocalSaveSlot,
  saveLocalWardrobe,
} from './shared/settings.ts';
import type {
  AIDifficulty,
  AvatarConfig,
  DoubleRollOutcome,
  GameSettings,
  LocalSaveSlot,
  MapFilterMode,
  MatchState,
  PlayerState,
  PlayerWardrobeState,
} from './shared/types.ts';
import {
  ensureUserProfile,
  loadPersistentEmpireFromCloud,
  saveMatchToCloud,
  savePersistentEmpireToCloud,
  signInWithGoogle,
  signOutUser,
  subscribeAuth,
  updateUserProgression,
  writeCloudAuditLog,
  type UserProfileDoc,
} from './lib/firebase.ts';
import {
  clearSession,
  getSavedSession,
  MultiplayerClient,
} from './lib/multiplayerClient.ts';
import { soundFx } from './lib/soundFx.ts';
import { ttsEngine } from './lib/ttsEngine.ts';
import type { CharacterMovementController } from './lib/movementController.ts';
import {
  IsometricBoard3D,
  type CameraCommand,
  type CameraPresetMode,
  type EnvironmentTimeOfDay,
  type EnvironmentWeather,
  type HoverTileInfo,
} from './components/IsometricBoard3D.tsx';
import { PropertyManagerPanel } from './components/PropertyManagerPanel.tsx';
import { PropertyDeedModal } from './components/PropertyDeedModal.tsx';
import { BusinessManagerPanel } from './components/BusinessManagerPanel.tsx';
import { FinancialCommandCenter } from './components/financial/FinancialCommandCenter.tsx';
import { FinancialAlertStrip } from './components/financial/FinancialAlertStrip.tsx';
import { BusinessIntelligencePanel, type BISubTab } from './components/BusinessIntelligencePanel.tsx';
import { CorporateTakeoverPanel } from './components/CorporateTakeoverPanel.tsx';
import { MegaCityMapModal } from './components/MegaCityMapModal.tsx';
import { CharacterHubPanel } from './components/CharacterHubPanel.tsx';
import { LoadingScreen } from './components/LoadingScreen.tsx';
import { SettingsModal } from './components/SettingsModal.tsx';
import { LobbyScreen } from './components/LobbyScreen.tsx';
import { MetaHubPanel } from './components/MetaHubPanel.tsx';
import { AdminDashboardPanel } from './components/AdminDashboardPanel.tsx';
import { SpecialEventPopup } from './components/SpecialEventPopup.tsx';
import { BankruptcyLiquidationModal } from './components/BankruptcyLiquidationModal.tsx';
import { RightCornerMiniPanel, type RightMiniTab } from './components/RightCornerMiniPanel.tsx';
import {
  BusinessCategoryManager,
  DiceCollectionManager,
  EventManager,
  LuckyWheelManager,
  NotificationManager,
} from './managers';
import type {
  AnnouncementCtaAction,
  AnnouncementItem,
  DiceSkinId,
  GameEventItem,
  NeonBusinessCategoryId,
  PlayerNeonProfile,
} from './shared/neonCatalog.ts';
import { NeonToastOverlay } from './components/neon/NeonToastOverlay.tsx';
import {
  AnnouncementDetailModal,
  EventDetailModal,
} from './components/neon/AnnouncementAndEventModals.tsx';
import { LuckyWheelModal } from './components/neon/LuckyWheelModal.tsx';
import { BusinessCategoryShowcaseModal } from './components/neon/BusinessCategoryShowcaseModal.tsx';
import { DiceCollectionModal } from './components/neon/DiceCollectionModal.tsx';
import { NeonHubShowcase } from './components/neon/NeonHubShowcase.tsx';
import { BusinessMotionBackground } from './components/BusinessMotionBackground.tsx';
import type {
  PlayerIdentityProfile,
  PlayerPublicIdentityBadge,
} from './shared/profileCatalog.ts';
import { PlayerProfileHub } from './components/profile/PlayerProfileHub.tsx';
import { TopGameProfileCard } from './components/profile/TopGameProfileCard.tsx';
import { OtherPlayerProfileModal } from './components/profile/OtherPlayerProfileModal.tsx';
import { MessageFrameRenderer } from './components/profile/MessageFrameRenderer.tsx';
import { LuckyEventModal } from './components/events/LuckyEventModal.tsx';
import { DynamicAuctionModal } from './components/events/DynamicAuctionModal.tsx';
import { SpecialStatusHudBar } from './components/events/SpecialStatusHudBar.tsx';
import { RewardVfxCanvas, type RewardVfxMode } from './components/events/RewardVfxCanvas.tsx';
import { LivingEmpireHubModal } from './components/empire/LivingEmpireHubModal.tsx';
import type { EmpireBackupPayload } from './shared/empireTypes.ts';

type AppScreen = 'menu' | 'lobby' | 'game' | 'collection' | 'leaderboard' | 'saves' | 'admin' | 'profile';
type GameTab = 'board' | 'properties' | 'business' | 'finance' | 'takeover' | 'bi';

interface RoomSummary {
  roomCode: string;
  matchName: string;
  phase: 'lobby' | 'playing' | 'finished';
  round: number;
  maxRounds: number;
  playerCount: number;
  maxPlayers: number;
  humanCount: number;
  sandboxMode: boolean;
  createdAt?: number;
  updatedAt?: number;
  expiresAt?: number;
  remainingMs?: number;
}

interface BoardUpgradeCelebration {
  id: number;
  tileIndex: number;
  tileName: string;
  fromLevel: number;
  toLevel: number;
  tierName: string;
  ownerName: string;
}

const EVENT_CATEGORY_LABELS: Record<string, string> = {
  boom: 'เศรษฐกิจเฟื่องฟู',
  market: 'ตลาดการเงิน',
  civic: 'นโยบายมหานคร',
  crisis: 'ความท้าทายตลาด',
};

export default function App() {
  const [screen, setScreen] = useState<AppScreen>('menu');
  const [gameTab, setGameTab] = useState<GameTab>('board');
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileDoc | null>(null);
  const [guestName, setGuestName] = useState<string>('ผู้บริหารหนึ่ง');

  const [matchState, setMatchState] = useState<MatchState | null>(null);
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);
  const [isSpectator, setIsSpectator] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [isMovementBusy, setIsMovementBusy] = useState(false);

  const [selectedTileIndex, setSelectedTileIndex] = useState<number | null>(null);
  const [deedModalTileIndex, setDeedModalTileIndex] = useState<number | null>(null);
  const [timeOfDay, setTimeOfDay] = useState<EnvironmentTimeOfDay>('day');
  const [autoDayNight, setAutoDayNight] = useState(true);
  // 15-minute Day (0..899s) / 15-minute Night (900..1799s) real-time cycle
  const [cycleElapsedSec, setCycleElapsedSec] = useState(0);
  const [weather, setWeather] = useState<EnvironmentWeather>('clear');
  const [matchExitModal, setMatchExitModal] = useState<null | 'leave' | 'surrender'>(null);
  const [refreshingRooms, setRefreshingRooms] = useState(false);
  const [autoFocusSelected, setAutoFocusSelected] = useState(true);
  const [inspectionMode, setInspectionMode] = useState(false);
  const [fullscreenBoard, setFullscreenBoard] = useState(false);
  const [hoveredTile, setHoveredTile] = useState<HoverTileInfo | null>(null);
  const nightMode = timeOfDay === 'night';
  const [heroNightPreview, setHeroNightPreview] = useState(false);
  const [audioOn, setAudioOn] = useState(true);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetMode>('overview');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [standingsCollapsed, setStandingsCollapsed] = useState(false);
  const [cameraRailOpen, setCameraRailOpen] = useState(true);
  const [rightMiniTab, setRightMiniTab] = useState<RightMiniTab>('deed');
  const [rightMiniCollapsed, setRightMiniCollapsed] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');

  // New Professional Systems State (Settings, 3D Wardrobe, Local Saves, Loading Screen, BI Shortcut)
  const [gameSettings, setGameSettings] = useState<GameSettings>(() => loadGameSettings());
  const [wardrobe, setWardrobe] = useState<PlayerWardrobeState>(() => loadLocalWardrobe());
  const [localSaves, setLocalSaves] = useState<LocalSaveSlot[]>(() => loadLocalSaveSlots());
  const [showLoading, setShowLoading] = useState(true);
  const [loadingStatus, setLoadingStatus] = useState<string | undefined>(undefined);
  const [characterHubOpen, setCharacterHubOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [loadModalOpen, setLoadModalOpen] = useState(false);
  const [biInitialSubTab, setBiInitialSubTab] = useState<BISubTab>('empire');
  const [suggestedLoanGap, setSuggestedLoanGap] = useState(0);
  const [mapFilter, setMapFilter] = useState<MapFilterMode>('all');
  const [cityMapOpen, setCityMapOpen] = useState(false);
  const [livingEmpireOpen, setLivingEmpireOpen] = useState(false);
  const [livingEmpireTab, setLivingEmpireTab] = useState<'portfolio' | 'journey' | 'showcase' | 'business' | 'city'>('portfolio');
  const lastEmpireRewardMatchRef = useRef<string | null>(null);
  const [takeoverCompanyId, setTakeoverCompanyId] = useState<string | null>(null);
  const [dismissedTakeoverId, setDismissedTakeoverId] = useState<string | null>(null);

  const [openRooms, setOpenRooms] = useState<RoomSummary[]>([]);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [quickDifficulty, setQuickDifficulty] = useState<AIDifficulty>('normal');
  const [toast, setToast] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [turnSecondsLeft, setTurnSecondsLeft] = useState<number>(60);
  const [unlockedToast, setUnlockedToast] = useState<string | null>(null);
  const [upgradeBanner, setUpgradeBanner] = useState<BoardUpgradeCelebration | null>(null);
  const [doubleBanner, setDoubleBanner] = useState<DoubleRollOutcome | null>(null);
  const [cameraCommand, setCameraCommand] = useState<CameraCommand | null>(null);
  const [liquidationModalOpen, setLiquidationModalOpen] = useState(false);

  // Futuristic Neon Gaming Hub State (Announcements, Events, Lucky Wheel, 15 3D Dice, 15 Business Categories)
  const [guestNeonKey] = useState<string>(() => {
    try {
      const existing = localStorage.getItem('bto_guest_neon_key_v1');
      if (existing && /^[a-zA-Z0-9_:@.-]{4,60}$/.test(existing)) return existing;
      const fresh = `guest_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem('bto_guest_neon_key_v1', fresh);
      return fresh;
    } catch {
      return 'guest_tycoon_01';
    }
  });
  const neonPlayerKey = user?.uid || guestNeonKey;
  const [neonProfile, setNeonProfile] = useState<PlayerNeonProfile | null>(null);
  const [neonAnnouncements, setNeonAnnouncements] = useState<AnnouncementItem[]>([]);
  const [neonEvents, setNeonEvents] = useState<GameEventItem[]>([]);
  const [neonCooldownMs, setNeonCooldownMs] = useState<number>(30_000);
  const [neonDailyLimit, setNeonDailyLimit] = useState<number>(3);
  const [equippedDiceId, setEquippedDiceId] = useState<DiceSkinId>(() =>
    DiceCollectionManager.getLocalEquippedDiceId()
  );
  const [diceThumbs, setDiceThumbs] = useState<Record<string, string>>({});
  const [bizThumbs, setBizThumbs] = useState<Record<string, string>>({});
  const [neonAnnOpen, setNeonAnnOpen] = useState(false);
  const [neonEventsOpen, setNeonEventsOpen] = useState(false);
  const [neonWheelOpen, setNeonWheelOpen] = useState(false);
  const [neonCategoriesOpen, setNeonCategoriesOpen] = useState(false);
  const [neonCategoryFocus, setNeonCategoryFocus] = useState<NeonBusinessCategoryId | null>(null);
  const [neonDiceOpen, setNeonDiceOpen] = useState(false);
  const [joiningEventId, setJoiningEventId] = useState<string | null>(null);

  // Advanced Player Profile System & Dynamic Lucky Events / Auction VFX State
  const [identityProfile, setIdentityProfile] = useState<PlayerIdentityProfile | null>(null);
  const [identityBadge, setIdentityBadge] = useState<PlayerPublicIdentityBadge | null>(null);
  const [profilePreviewTarget, setProfilePreviewTarget] = useState<{
    playerKey?: string | null;
    badge?: PlayerPublicIdentityBadge | null;
    name?: string;
    isAI?: boolean;
  } | null>(null);
  const [dismissedLuckyResultId, setDismissedLuckyResultId] = useState<string | null>(null);
  const [vfxMode, setVfxMode] = useState<RewardVfxMode>('none');
  const [vfxTriggerKey, setVfxTriggerKey] = useState<number>(0);
  const [inGameProfileOpen, setInGameProfileOpen] = useState<boolean>(false);
  const [gameMenuOpen, setGameMenuOpen] = useState<boolean>(false);
  const lastVfxLuckyIdRef = useRef<string>('');
  const lastVfxAuctionIdRef = useRef<string>('');
  const lastSyncedProfileBadgeRef = useRef<string>('');

  const triggerRewardVfx = useCallback((mode: RewardVfxMode) => {
    setVfxMode(mode);
    setVfxTriggerKey((k) => k + 1);
  }, []);

  // Load persistent identity profile once per playerKey (NEVER auto-generates avatar on reopen)
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/profile/${encodeURIComponent(neonPlayerKey)}?displayName=${encodeURIComponent(user?.displayName || guestName)}`)
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (data?.ok) {
          if (data.profile) setIdentityProfile(data.profile as PlayerIdentityProfile);
          if (data.badge) setIdentityBadge(data.badge as PlayerPublicIdentityBadge);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [neonPlayerKey, user?.displayName]);

  // Trigger AAA VFX & SFX on Lucky Event Result or Dynamic Auction Reveal
  useEffect(() => {
    const lucky = matchState?.lastLuckyEventResult;
    if (lucky && lucky.id !== lastVfxLuckyIdRef.current) {
      lastVfxLuckyIdRef.current = lucky.id;
      if (lucky.playerId === myPlayerId) {
        if (lucky.isJackpot) {
          soundFx.fireworks();
          triggerRewardVfx('jackpot');
        } else if (lucky.eventKind === 'golden_rain') {
          soundFx.coinRain();
          triggerRewardVfx('coin_rain');
        } else if (lucky.eventKind === 'millionaire_vault') {
          soundFx.vaultOpen();
          triggerRewardVfx('fireworks');
        } else {
          soundFx.cashGain();
          triggerRewardVfx('coin_rain');
        }
      }
    }
  }, [matchState?.lastLuckyEventResult?.id, myPlayerId, triggerRewardVfx]);

  useEffect(() => {
    const auc = matchState?.dynamicAuction;
    if (auc && auc.status === 'revealed') {
      const revealKey = `${auc.id}_revealed`;
      if (lastVfxAuctionIdRef.current !== revealKey) {
        lastVfxAuctionIdRef.current = revealKey;
        soundFx.auctionReveal();
        if (auc.winnerId && auc.winnerId === myPlayerId) {
          triggerRewardVfx('jackpot');
        } else if (auc.winnerId) {
          triggerRewardVfx('fireworks');
        }
      }
    }
  }, [matchState?.dynamicAuction?.id, matchState?.dynamicAuction?.status, myPlayerId, triggerRewardVfx]);

  const clientRef = useRef<MultiplayerClient | null>(null);
  const movementControllerRef = useRef<CharacterMovementController | null>(null);
  const lastRollTsRef = useRef<number>(0);
  const lastDoubleTsRef = useRef<number>(0);
  const lastDistressNotifiedRef = useRef<boolean>(false);
  const lastAutoSaveRoundRef = useRef<number>(0);
  const lastRewardIdRef = useRef<string>('');
  const prevBoardTileLevelsRef = useRef<Record<number, number>>({});
  const toastTimerRef = useRef<number | null>(null);
  const errorTimerRef = useRef<number | null>(null);
  const unlockTimerRef = useRef<number | null>(null);
  const upgradeBannerTimerRef = useRef<number | null>(null);
  const doubleBannerTimerRef = useRef<number | null>(null);
  const matchStateRef = useRef<MatchState | null>(null);
  matchStateRef.current = matchState;

  // Clean up all pending UI timers on unmount to prevent memory leaks
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (errorTimerRef.current) window.clearTimeout(errorTimerRef.current);
      if (unlockTimerRef.current) window.clearTimeout(unlockTimerRef.current);
      if (upgradeBannerTimerRef.current) window.clearTimeout(upgradeBannerTimerRef.current);
      if (doubleBannerTimerRef.current) window.clearTimeout(doubleBannerTimerRef.current);
    };
  }, []);

  // Real-Time 15-Minute Day (900s) / 15-Minute Night (900s) Cycle with 60s Golden-Hour Transitions
  useEffect(() => {
    if (!autoDayNight) return;
    const id = window.setInterval(() => {
      setCycleElapsedSec((prev) => {
        const next = (prev + 1) % 1800;
        const nextTod: EnvironmentTimeOfDay =
          next < 840 ? 'day' : next < 900 ? 'sunset' : next < 1740 ? 'night' : 'sunset';
        setTimeOfDay((cur) => (cur === nextTod ? cur : nextTod));
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [autoDayNight]);

  const cycleHalfRemainingSec = 900 - (cycleElapsedSec % 900);
  const cycleMinStr = String(Math.floor(cycleHalfRemainingSec / 60)).padStart(2, '0');
  const cycleSecStr = String(cycleHalfRemainingSec % 60).padStart(2, '0');
  const cycleClockText = `${cycleMinStr}:${cycleSecStr}`;

  const issueCameraCommand = useCallback((cmd: Omit<CameraCommand, 'seq'>) => {
    setCameraCommand({ ...cmd, seq: Date.now() + Math.random() });
  }, []);

  const lang = gameSettings.language;
  const displayName = profile?.displayName || user?.displayName || guestName || 'ผู้บริหาร';

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setGameSettings(next);
    saveGameSettings(next);
    soundFx.setVolumes(next.sfxVolume);
    setAudioOn(next.sfxVolume > 0);
  }, []);

  const handleUpdateWardrobe = useCallback((next: PlayerWardrobeState) => {
    setWardrobe(next);
    saveLocalWardrobe(next);
  }, []);

  useEffect(() => {
    soundFx.setVolumes(gameSettings.sfxVolume);
  }, [gameSettings.sfxVolume]);

  // Apply Thai Typography, Accessibility & Voice Narration (TTS) Settings Globally
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.textSize = gameSettings.textSize || 'standard';
    if (gameSettings.clearTextMode) root.dataset.clearText = 'true';
    else delete root.dataset.clearText;
    if (gameSettings.highContrast) root.dataset.highContrast = 'true';
    else delete root.dataset.highContrast;
    const scale = gameSettings.uiScale || 1;
    root.style.setProperty('--ui-scale', String(scale));
    ttsEngine.configure({
      enabled: gameSettings.ttsEnabled !== false,
      volume: gameSettings.ttsVolume ?? 85,
      rate: gameSettings.ttsRate ?? 1.0,
      language: gameSettings.language,
    });
  }, [
    gameSettings.textSize,
    gameSettings.clearTextMode,
    gameSettings.highContrast,
    gameSettings.uiScale,
    gameSettings.ttsEnabled,
    gameSettings.ttsVolume,
    gameSettings.ttsRate,
    gameSettings.language,
  ]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3400);
  }, []);

  const showError = useCallback((msg: string) => {
    setErrorBanner(msg);
    if (errorTimerRef.current) window.clearTimeout(errorTimerRef.current);
    errorTimerRef.current = window.setTimeout(() => setErrorBanner((cur) => (cur === msg ? null : cur)), 4500);
  }, []);

  // ติดตามสถานะบัญชี Firebase Auth
  useEffect(() => {
    return subscribeAuth(async (u) => {
      setUser(u);
      if (u) {
        try {
          const p = await ensureUserProfile(u);
          setProfile(p);
          setGuestName(p.displayName);
        } catch {
          // บันทึกข้อผิดพลาดผ่านระบบภายใน
        }
      } else {
        setProfile(null);
      }
    });
  }, []);

  // โหลดรายการห้องออนไลน์ (ลบห้องอายุเกิน 1 วันอัตโนมัติ และจำกัดแสดงสูงสุด 4 ห้อง)
  const refreshRooms = useCallback(() => {
    fetch('/api/rooms')
      .then((r) => r.json())
      .then((d) => setOpenRooms((d.rooms || []).slice(0, 4)))
      .catch(() => {});
  }, []);

  const handlePruneAndRefreshRooms = useCallback(async () => {
    setRefreshingRooms(true);
    try {
      const res = await fetch('/api/rooms/refresh', { method: 'POST' });
      const data = await res.json();
      setOpenRooms((data.rooms || []).slice(0, 4));
      const removed = (data.expiredRemoved || 0) + (data.trimmedRemoved || 0);
      showToast(
        removed > 0
          ? `รีเฟรชห้องออนไลน์แล้ว ลบห้องเกินกำหนด ${removed} ห้อง คงเหลือ ${(data.rooms || []).length}/4 ห้อง`
          : `รีเฟรชรายการห้องออนไลน์แล้ว (${(data.rooms || []).length}/4 ห้อง · อายุห้องละ 24 ชม.)`
      );
    } catch {
      refreshRooms();
    } finally {
      setRefreshingRooms(false);
    }
  }, [refreshRooms, showToast]);

  useEffect(() => {
    if (screen === 'menu') refreshRooms();
  }, [screen, refreshRooms]);

  // เริ่มต้นการเชื่อมต่อ WebSocket มัลติเพลเยอร์
  useEffect(() => {
    const client = new MultiplayerClient({
      onJoined: ({ playerId, isSpectator: spec, state }) => {
        setMyPlayerId(playerId);
        setIsSpectator(spec);
        // รีเซ็ตแผนที่ระดับอาคารของห้องใหม่เพื่อป้องกันแบนเนอร์ลั่นตอนเพิ่งเข้าห้อง
        const initLevels: Record<number, number> = {};
        state.tiles.forEach((t) => {
          initLevels[t.index] = t.developmentLevel;
        });
        prevBoardTileLevelsRef.current = initLevels;
        setMatchState(state);
        setScreen(state.phase === 'lobby' ? 'lobby' : 'game');
      },
      onStateSync: (state, msg) => {
        setMatchState(state);
        if (state.phase === 'playing' || state.phase === 'finished') {
          setScreen((prev) => (prev === 'lobby' ? 'game' : prev));
        }
        if (state.lastDiceRollAt && state.lastDiceRollAt !== lastRollTsRef.current) {
          lastRollTsRef.current = state.lastDiceRollAt;
          soundFx.diceRoll();
        }
        if (msg) showToast(msg);
      },
      onError: (msg) => {
        movementControllerRef.current?.abortDiceRollLock();
        setIsMovementBusy(false);
        showError(msg);
      },
      onConnectionChange: (c) => setWsConnected(c),
    });
    clientRef.current = client;

    // เชื่อมต่อกลับเข้าห้องเดิมอัตโนมัติหากรีเฟรชเบราว์เซอร์ระหว่างแข่งขัน
    const saved = getSavedSession();
    if (saved && saved.roomCode) {
      fetch(`/api/rooms/${saved.roomCode}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.state) {
            client.connectAndJoin({
              roomCode: saved.roomCode,
              playerId: saved.playerId,
              playerName: saved.playerName,
              profileKey: neonPlayerKey,
            });
          } else {
            clearSession();
          }
        })
        .catch(() => {});
    }

    return () => {
      client.disconnect();
    };
  }, [showError, showToast]);

  // ตรวจจับการอัปเกรดระดับอาคาร (1 -> 5 ตึกระฟ้า) เพื่อแสดงแบนเนอร์แอนิเมชัน CSS บนกระดาน 3D
  useEffect(() => {
    if (!matchState) return;
    const prevLevels = prevBoardTileLevelsRef.current;
    const hasSeeded = Object.keys(prevLevels).length > 0;
    let promoted: BoardUpgradeCelebration | null = null;

    matchState.tiles.forEach((tile) => {
      const prev = prevLevels[tile.index];
      if (hasSeeded && prev !== undefined && tile.developmentLevel > prev && tile.tileType === 'property') {
        const owner = matchState.players.find((p) => p.id === tile.ownerId);
        const tierInfo = PROPERTY_TIER_META[tile.developmentLevel] || PROPERTY_TIER_META[5];
        promoted = {
          id: Date.now() + tile.index,
          tileIndex: tile.index,
          tileName: tile.name,
          fromLevel: prev,
          toLevel: tile.developmentLevel,
          tierName: tierInfo.name,
          ownerName: owner?.name || 'ผู้บริหาร',
        };
      }
      prevLevels[tile.index] = tile.developmentLevel;
    });

    if (promoted) {
      const nextPromo = promoted as BoardUpgradeCelebration;
      setUpgradeBanner(nextPromo);
      soundFx.buildUpgrade(nextPromo.toLevel);
      if (upgradeBannerTimerRef.current) {
        window.clearTimeout(upgradeBannerTimerRef.current);
      }
      upgradeBannerTimerRef.current = window.setTimeout(() => {
        setUpgradeBanner((cur) => (cur?.id === nextPromo.id ? null : cur));
      }, 3400);
    }

    // Double Dice Celebration Banner
    if (matchState.lastDoubleEvent && matchState.lastDoubleEvent.rolledAt !== lastDoubleTsRef.current) {
      lastDoubleTsRef.current = matchState.lastDoubleEvent.rolledAt;
      setDoubleBanner(matchState.lastDoubleEvent);
      if (doubleBannerTimerRef.current) window.clearTimeout(doubleBannerTimerRef.current);
      doubleBannerTimerRef.current = window.setTimeout(() => {
        setDoubleBanner(null);
      }, 3800);
    }

    // Auto-alert Financial Distress Modal when player enters cash crisis
    const curMe = myPlayerId ? matchState.players.find((p) => p.id === myPlayerId) : null;
    const isDistressed = Boolean(curMe?.financialDistress?.active && !curMe.isBankrupt);
    if (isDistressed && !lastDistressNotifiedRef.current) {
      lastDistressNotifiedRef.current = true;
      soundFx.bankruptcyAlert();
      setLiquidationModalOpen(true);
    } else if (!isDistressed) {
      lastDistressNotifiedRef.current = false;
    }
  }, [matchState, myPlayerId]);

  // ตัวนับเวลาถอยหลังตาเดินแบบเรียลไทม์
  useEffect(() => {
    if (!matchState || matchState.phase !== 'playing') return;
    const id = window.setInterval(() => {
      setTurnSecondsLeft(Math.max(0, Math.ceil((matchState.turnDeadline - Date.now()) / 1000)));
    }, 500);
    return () => clearInterval(id);
  }, [matchState?.turnDeadline, matchState?.phase]);

  const me: PlayerState | null = useMemo(() => {
    if (!matchState || !myPlayerId) return null;
    return matchState.players.find((p) => p.id === myPlayerId) || null;
  }, [matchState, myPlayerId]);

  const activePlayer: PlayerState | null = useMemo(() => {
    if (!matchState || !matchState.players.length) return null;
    return matchState.players[matchState.turnIndex % matchState.players.length] || null;
  }, [matchState]);

  const isMyTurn = Boolean(matchState?.phase === 'playing' && me && activePlayer && me.id === activePlayer.id && !isSpectator);

  // ประเมินเหรียญความสำเร็จและบันทึกความก้าวหน้าลง Firestore
  useEffect(() => {
    if (!matchState || !me || !user || !profile) return;
    const ownedProps = matchState.tiles.filter((t) => t.ownerId === me.id);
    const ownedBiz = matchState.businesses.filter((b) => b.ownerId === me.id);
    const newlyUnlocked: string[] = [];
    const currentSet = new Set(profile.unlockedAchievements || []);

    const check = (id: string, cond: boolean) => {
      if (cond && !currentSet.has(id)) newlyUnlocked.push(id);
    };

    check('ach_re_01', ownedProps.length >= 1);
    check('ach_re_02', ownedProps.some((t) => t.developmentLevel >= 2));
    check('ach_re_03', ownedProps.some((t) => t.developmentLevel >= 5));
    check('ach_re_05', ownedProps.length >= 6);
    check('ach_biz_01', ownedBiz.length >= 1);
    check('ach_biz_02', ownedBiz.reduce((s, b) => s + b.employees, 0) >= 20);
    check('ach_biz_05', new Set(ownedBiz.map((b) => b.category)).size >= 3);
    check('ach_fin_01', Object.keys(me.holdings).length >= 1);
    check('ach_fin_03', me.depositBalance >= 250_000);
    check('ach_fin_05', me.hasInsurance);
    check('ach_fin_08', me.creditScore >= 800);
    check('ach_ty_01', me.netWorth >= 2_000_000);
    check('ach_ty_02', me.netWorth >= 5_000_000);
    check('ach_ty_05', me.lapsCompleted >= 1);
    check('ach_mp_05', matchState.players.length >= 6);
    check('ach_mp_06', matchState.players.length >= 10);
    check('ach_ty_07', matchState.phase === 'finished' && matchState.winnerId === me.id);

    if (newlyUnlocked.length > 0) {
      const gainedXp = newlyUnlocked.reduce(
        (sum, id) => sum + (ACHIEVEMENTS_50.find((a) => a.id === id)?.xpReward || 100),
        0
      );
      const nextXp = (profile.xp || 0) + gainedXp;
      const nextLevel = Math.max(1, Math.floor(nextXp / 600) + 1);
      const nextAchievements = [...(profile.unlockedAchievements || []), ...newlyUnlocked];
      const nextProfile: UserProfileDoc = {
        ...profile,
        xp: nextXp,
        level: nextLevel,
        frame: identityProfile?.frameConfig?.frameId || profile.frame,
        equippedDiceId: me.equippedDiceId || equippedDiceId,
        peakNetWorth: Math.max(profile.peakNetWorth || 1_000_000, me.netWorth),
        wins: profile.wins + (matchState.phase === 'finished' && matchState.winnerId === me.id ? 1 : 0),
        unlockedAchievements: nextAchievements,
      };
      setProfile(nextProfile);
      const medal = ACHIEVEMENTS_50.find((a) => a.id === newlyUnlocked[0]);
      if (medal) {
        setUnlockedToast(`ปลดล็อกเหรียญความสำเร็จ: ${medal.name} (+${medal.xpReward} XP)`);
        if (unlockTimerRef.current) window.clearTimeout(unlockTimerRef.current);
        unlockTimerRef.current = window.setTimeout(() => setUnlockedToast(null), 4000);
      }
      void updateUserProgression(user, nextProfile).catch(() => {});
    }
  }, [matchState?.updatedAt]);

  const sendAction = useCallback((type: string, payload: Record<string, unknown> = {}) => {
    if (type === 'game:build_business') {
      soundFx.buildUpgrade(1);
    } else if (type === 'game:manage_business' && payload.action === 'upgrade') {
      const biz = matchStateRef.current?.businesses.find((b) => b.id === payload.businessId);
      const nextLevel = Math.min(5, (biz?.level ?? 1) + 1);
      soundFx.buildUpgrade(nextLevel);
    } else if (type === 'game:place_bid' || type === 'game:takeover_place_bid' || type === 'game:takeover_start_auction') {
      soundFx.auctionBid();
    } else if (
      type === 'game:trade_stock' ||
      type === 'game:bank' ||
      type.startsWith('game:takeover_')
    ) {
      soundFx.cashGain();
    }
    return clientRef.current?.sendAction(type, payload) ?? false;
  }, []);

  // Automatically sync player's equipped avatar, frame, and title into active matches once per match/profile change
  useEffect(() => {
    if (!wsConnected || !matchState?.matchId || !myPlayerId || isSpectator || !identityProfile?.playerKey) return;
    const syncSig = `${matchState.matchId}|${myPlayerId}|${identityProfile.playerKey}|${identityProfile.updatedAt || ''}`;
    if (lastSyncedProfileBadgeRef.current === syncSig) return;
    const sent = sendAction('game:sync_profile_badge', { profileKey: neonPlayerKey });
    if (sent) {
      lastSyncedProfileBadgeRef.current = syncSig;
    }
  }, [wsConnected, matchState?.matchId, myPlayerId, isSpectator, identityProfile?.playerKey, identityProfile?.updatedAt, neonPlayerKey, sendAction]);

  useEffect(() => {
    if (screen !== 'game') {
      setInGameProfileOpen(false);
      setGameMenuOpen(false);
    }
  }, [screen]);

  // Automatically credit match earnings into player's Persistent Empire Treasury when a game finishes
  useEffect(() => {
    if (!matchState || matchState.phase !== 'finished' || !me || isSpectator) return;
    if (lastEmpireRewardMatchRef.current === matchState.matchId) return;
    lastEmpireRewardMatchRef.current = matchState.matchId;
    const ownerKey = user?.uid || neonPlayerKey;
    void fetch(`/api/empire/${encodeURIComponent(ownerKey)}/session/reward`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomCode: matchState.roomCode,
        finalMatchNetWorth: me.netWorth,
        wonMatch: matchState.winnerId === me.id,
        idempotencyKey: `match_fin_${matchState.matchId}_${ownerKey}`,
      }),
    }).catch(() => {});
  }, [matchState?.phase, matchState?.matchId, matchState?.roomCode, matchState?.winnerId, me, isSpectator, user?.uid, neonPlayerKey]);

  // Safe dice roll command with MovementController lock (prevents double roll while walking)
  const handleRollDice = useCallback(() => {
    if (!isMyTurn || !me || !matchState || matchState.turnPhase !== 'awaiting_roll') return;
    if (isMovementBusy || movementControllerRef.current?.isMovementActive(me.id)) return;
    movementControllerRef.current?.beginDiceRollLock(me.id);
    setIsMovementBusy(true);
    const sent = sendAction('game:roll');
    if (!sent) {
      movementControllerRef.current?.abortDiceRollLock(me.id);
      setIsMovementBusy(false);
    }
  }, [isMyTurn, me, matchState, isMovementBusy, sendAction]);

  // Route deterministic Strategic Recommendations straight to the matching gameplay panel or 3D tile
  const handleRecommendationAction = useCallback(
    (rec: StrategicRecommendation) => {
      if (rec.actionType === 'open_takeover') {
        setTakeoverCompanyId(rec.actionPayload?.companyId || null);
        setGameTab('takeover');
        return;
      }
      if (rec.actionType === 'open_assets') {
        if (typeof rec.actionPayload?.tileIndex === 'number') {
          setSelectedTileIndex(rec.actionPayload.tileIndex);
        }
        setGameTab('properties');
        return;
      }
      if (rec.actionType === 'open_business') {
        setGameTab('business');
        return;
      }
      if (rec.actionType === 'open_finance') {
        setGameTab('finance');
        return;
      }
      if (rec.actionType === 'open_stocks') {
        setBiInitialSubTab('stocks');
        setGameTab('bi');
        return;
      }
      if (rec.actionType === 'open_map') {
        setCityMapOpen(true);
        return;
      }
      if (rec.actionType === 'focus_tile' && typeof rec.actionPayload?.tileIndex === 'number') {
        const idx = rec.actionPayload.tileIndex;
        setSelectedTileIndex(idx);
        setGameTab('board');
        issueCameraCommand({ type: 'focus_property', tileIndex: idx });
      }
    },
    [issueCameraCommand]
  );

  // ปุ่มลัด Space = ทอยลูกเต๋า, H = พับแถบควบคุม, I = ส่อง 60 โฉนด, V = เต็มจอ, M = แผนที่เมือง, ESC = ปิดหน้าต่าง
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (screen !== 'game') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Escape') {
        if (fullscreenBoard) {
          setFullscreenBoard(false);
          return;
        }
        if (cityMapOpen) {
          setCityMapOpen(false);
          return;
        }
        if (settingsOpen) {
          setSettingsOpen(false);
          return;
        }
        if (characterHubOpen) {
          setCharacterHubOpen(false);
          return;
        }
        if (liquidationModalOpen) {
          setLiquidationModalOpen(false);
          return;
        }
        if (gameTab !== 'board') {
          setGameTab('board');
          return;
        }
        if (selectedTileIndex !== null) {
          setSelectedTileIndex(null);
        }
        return;
      }

      if (characterHubOpen || settingsOpen || liquidationModalOpen) return;

      if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setCityMapOpen((open) => !open);
        return;
      }

      if (gameTab !== 'board' || cityMapOpen) return;

      if (e.key.toLowerCase() === 'i') {
        e.preventDefault();
        setInspectionMode((v) => !v);
        return;
      }

      if (e.key.toLowerCase() === 'v') {
        e.preventDefault();
        setFullscreenBoard((v) => !v);
        return;
      }

      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        handleRollDice();
        return;
      }
      if (e.key.toLowerCase() === 'h') {
        setDockCollapsed((c) => !c);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    screen,
    gameTab,
    fullscreenBoard,
    cityMapOpen,
    characterHubOpen,
    settingsOpen,
    liquidationModalOpen,
    selectedTileIndex,
    handleRollDice,
  ]);

  const createAndJoinRoom = async (opts: {
    matchName: string;
    aiCount: number;
    aiDifficulty?: AIDifficulty;
    autoStart?: boolean;
    maxPlayers?: number;
    sandboxMode?: boolean;
    startingCapital?: number;
    maxRounds?: number;
  }) => {
    try {
      setLoadingStatus(biText(lang, 'กำลังสร้างเกาะมหานคร 3D และเชื่อมต่อห้องแข่งขัน...', 'Building 3D metropolitan island & joining room...'));
      setShowLoading(true);
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hostName: displayName,
          hostUserId: user?.uid || null,
          hostAvatar: wardrobe.equipped,
          hostDiceId: equippedDiceId,
          matchName: opts.matchName,
          aiCount: opts.aiCount,
          aiDifficulty: opts.aiDifficulty || quickDifficulty,
          autoStart: Boolean(opts.autoStart),
          rules: {
            maxPlayers: opts.maxPlayers ?? 10,
            sandboxMode: Boolean(opts.sandboxMode),
            startingCapital: opts.startingCapital ?? 1_000_000,
            maxRounds: opts.maxRounds ?? 50,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ไม่สามารถสร้างห้องได้');
      clientRef.current?.connectAndJoin({
        roomCode: data.roomCode,
        playerId: data.playerId,
        playerName: displayName,
        userId: user?.uid || null,
        profileKey: neonPlayerKey,
        avatar: wardrobe.equipped,
        equippedDiceId,
      });
    } catch (err) {
      setShowLoading(false);
      showError(err instanceof Error ? err.message : 'ไม่สามารถเริ่มแมตช์ได้');
    }
  };

  // Sync Neon Hub state (server-authoritative wheel, dice collection, announcements & timed events)
  const refreshNeonHub = useCallback(async () => {
    try {
      const data = await LuckyWheelManager.fetchHubState(neonPlayerKey);
      setNeonProfile(data.profile);
      setNeonAnnouncements(data.announcements);
      setNeonEvents(data.events);
      setNeonCooldownMs(data.cooldownMs);
      setNeonDailyLimit(data.dailyFreeSpinsLimit);
      if (data.profile?.equippedDiceId) {
        setEquippedDiceId(data.profile.equippedDiceId);
        DiceCollectionManager.saveLocalEquippedDiceId(data.profile.equippedDiceId);
      }
    } catch {
      // Keep UI responsive even during brief server restarts
    }
  }, [neonPlayerKey]);

  useEffect(() => {
    void refreshNeonHub();
  }, [refreshNeonHub, screen]);

  // Preload 15 3D PBR dice thumbnails + 9 studio 3D business thumbnails on idle
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDiceThumbs(DiceCollectionManager.preloadAllThumbnails());
      setBizThumbs(BusinessCategoryManager.preloadStudioThumbnails());
    }, 180);
    return () => clearTimeout(timer);
  }, []);

  const handleDiceEquipped = useCallback(
    (nextDiceId: DiceSkinId) => {
      setEquippedDiceId(nextDiceId);
      DiceCollectionManager.saveLocalEquippedDiceId(nextDiceId);
      if (matchState && wsConnected) {
        clientRef.current?.sendAction('game:equip_dice', { diceId: nextDiceId });
      }
    },
    [matchState, wsConnected]
  );

  const handleQuickEquipDice = useCallback(
    async (diceId: DiceSkinId) => {
      try {
        const res = await DiceCollectionManager.equipDice(neonPlayerKey, diceId);
        if (res.ok) {
          if (res.profile) setNeonProfile(res.profile);
          handleDiceEquipped(diceId);
          soundFx.auctionBid();
          NotificationManager.push(
            `เปลี่ยนลูกเต๋าเป็น ${DiceCollectionManager.getDiceById(diceId).nameTh}`,
            'cyan'
          );
        } else {
          setNeonDiceOpen(true);
        }
      } catch {
        setNeonDiceOpen(true);
      }
    },
    [neonPlayerKey, handleDiceEquipped]
  );

  const handleJoinNeonEvent = useCallback(
    async (eventId: string) => {
      setJoiningEventId(eventId);
      try {
        const res = await EventManager.joinEvent(neonPlayerKey, eventId);
        if (res.ok) {
          if (res.profile) setNeonProfile(res.profile);
          soundFx.specialEventChime(true);
          NotificationManager.push(res.message || 'เข้าร่วมกิจกรรมสำเร็จ!', 'gold');
          void refreshNeonHub();
        } else {
          NotificationManager.push(res.error || 'ไม่สามารถเข้าร่วมกิจกรรมได้', 'error');
        }
      } catch {
        NotificationManager.push('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ', 'error');
      } finally {
        setJoiningEventId(null);
      }
    },
    [neonPlayerKey, refreshNeonHub]
  );

  const handleAnnouncementCta = useCallback((action: AnnouncementCtaAction) => {
    if (action === 'open_wheel') setNeonWheelOpen(true);
    else if (action === 'open_events') setNeonEventsOpen(true);
    else if (action === 'open_dice') setNeonDiceOpen(true);
    else if (action === 'open_categories') setNeonCategoriesOpen(true);
  }, []);

  const joinExistingRoom = (roomCode: string, asSpectator = false) => {
    const clean = roomCode.trim().toUpperCase();
    if (!clean) return showError('กรุณากรอกรหัสห้องที่ถูกต้อง');
    setLoadingStatus(biText(lang, `กำลังเชื่อมต่อห้อง ${clean}...`, `Connecting to room ${clean}...`));
    setShowLoading(true);
    clientRef.current?.connectAndJoin({
      roomCode: clean,
      playerName: displayName,
      userId: user?.uid || null,
      profileKey: neonPlayerKey,
      asSpectator,
      avatar: wardrobe.equipped,
      equippedDiceId,
    });
  };

  // บันทึกเกมแบบ Manual / Quick Save ลงสล็อตในเครื่อง + คลาวด์
  const handleQuickLocalSave = useCallback((isAutoSave = false) => {
    const cur = matchStateRef.current;
    if (!cur) return;
    const currentMe = cur.players.find((p) => p.id === myPlayerId) || cur.players[0];
    const slot: LocalSaveSlot = {
      slotId: isAutoSave ? `autosave_${cur.roomCode}` : `save_${cur.roomCode}_r${cur.round}`,
      slotName: isAutoSave
        ? `${biText(lang, 'บันทึกอัตโนมัติ', 'Auto-Save')} · ${cur.matchName}`
        : `${cur.matchName} (รอบ ${cur.round})`,
      roomCode: cur.roomCode,
      matchName: cur.matchName,
      round: cur.round,
      maxRounds: cur.rules.maxRounds,
      playerCount: cur.players.length,
      netWorth: currentMe?.netWorth || 0,
      cash: currentMe?.cash || 0,
      isAutoSave,
      savedAt: Date.now(),
      stateData: cur,
    };
    const updated = saveLocalSaveSlot(slot);
    setLocalSaves(updated);
    if (!isAutoSave) {
      showToast(biText(lang, `บันทึกเกมด่วนสำเร็จ (รอบที่ ${cur.round})`, `Quick Saved (Round ${cur.round})`));
    }
  }, [myPlayerId, lang, showToast]);

  // ระบบ Auto-Save เมื่อขึ้นรอบใหม่ & ซิงค์เหรียญแฟชั่นจากกิจกรรมสุ่ม
  useEffect(() => {
    if (!matchState || matchState.phase !== 'playing') return;
    if (gameSettings.autoSaveEnabled && matchState.round > lastAutoSaveRoundRef.current) {
      lastAutoSaveRoundRef.current = matchState.round;
      handleQuickLocalSave(true);
    }
    const latestRnd = matchState.randomEventHistory?.[0];
    if (latestRnd && latestRnd.id !== lastRewardIdRef.current && latestRnd.playerId === myPlayerId && latestRnd.styleCoinsDelta) {
      lastRewardIdRef.current = latestRnd.id;
      const nextW = { ...wardrobe, styleCoins: wardrobe.styleCoins + latestRnd.styleCoinsDelta };
      handleUpdateWardrobe(nextW);
    }
  }, [matchState, gameSettings.autoSaveEnabled, handleQuickLocalSave, myPlayerId, wardrobe, handleUpdateWardrobe]);

  const handleSaveMatchCloud = async () => {
    if (!matchState) return;
    handleQuickLocalSave(false);
    if (!user) {
      showToast(biText(lang, 'บันทึกสล็อตในเครื่องเรียบร้อยแล้ว · เข้าสู่ระบบ Google เพื่อซิงค์คลาวด์', 'Saved to local slots · Sign in with Google for Cloud Sync'));
      return;
    }
    try {
      const saveId = `save_${matchState.roomCode}_${matchState.matchId}`;
      await saveMatchToCloud(
        user,
        saveId,
        matchState.roomCode,
        matchState.matchName,
        matchState.round,
        matchState.rules.unlimitedRounds ? 0 : matchState.rules.maxRounds,
        matchState.players.length,
        matchState.phase === 'finished' ? 'finished' : 'active',
        matchState as unknown as Record<string, unknown>
      );
      await writeCloudAuditLog(
        user,
        'match_recovery',
        'info',
        `บันทึกสถานะแมตช์ห้อง ${matchState.roomCode} ที่รอบที่ ${matchState.round}`,
        matchState.roomCode
      );
      showToast(`บันทึกแมตช์ลงเครื่องและคลังคลาวด์เรียบร้อยแล้ว (ห้อง ${matchState.roomCode})`);
    } catch {
      showError('ไม่สามารถบันทึกแมตช์ลงคลังคลาวด์ได้ (บันทึกในเครื่องแล้ว)');
    }
  };

  const handleRestoreSnapshot = async (snapshot: Record<string, unknown>) => {
    try {
      setLoadingStatus(biText(lang, 'กำลังกู้คืนสถานะแมตช์และตึกระฟ้า 3D...', 'Restoring saved empire & 3D city...'));
      setShowLoading(true);
      setLoadModalOpen(false);
      const res = await fetch('/api/rooms/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ snapshot, requesterName: displayName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'กู้คืนแมตช์ไม่สำเร็จ');
      clientRef.current?.connectAndJoin({
        roomCode: data.roomCode,
        playerId: data.playerId,
        playerName: displayName,
        userId: user?.uid || null,
        profileKey: neonPlayerKey,
        avatar: wardrobe.equipped,
      });
      showToast(`กู้คืนห้อง ${data.roomCode} เรียบร้อยแล้ว!`);
    } catch (err) {
      setShowLoading(false);
      showError(err instanceof Error ? err.message : 'กู้คืนแมตช์ไม่สำเร็จ');
    }
  };

  const handleSyncAvatarToMatch = (avatar: AvatarConfig) => {
    if (matchState && myPlayerId && !isSpectator) {
      sendAction('game:update_avatar', { avatar, animState: 'purchase' });
    }
  };

  const playerCollectionStats = useMemo(() => {
    const props = matchState && me ? matchState.tiles.filter((t) => t.ownerId === me.id).length : 0;
    const bizs = matchState && me ? matchState.businesses.filter((b) => b.ownerId === me.id).length : 0;
    return {
      properties: props,
      businesses: bizs,
      wins: profile?.wins || 0,
      netWorth: Math.max(profile?.peakNetWorth || 0, me?.netWorth || 1_000_000),
      matches: profile?.matchesPlayed || 0,
    };
  }, [matchState, me, profile]);

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      showToast('เข้าสู่ระบบด้วย Google แล้ว — ซิงค์ความก้าวหน้าและคลังบันทึกคลาวด์พร้อมใช้งาน');
    } catch {
      showError('ยกเลิกการเข้าสู่ระบบด้วย Google หรือไม่สามารถเชื่อมต่อได้');
    }
  };

  const leaveMatch = () => {
    clientRef.current?.disconnect();
    setMatchState(null);
    setMyPlayerId(null);
    setSelectedTileIndex(null);
    setUpgradeBanner(null);
    prevBoardTileLevelsRef.current = {};
    setScreen('menu');
  };

  const toggleAudio = () => {
    const next = !audioOn;
    soundFx.enabled = next;
    setAudioOn(next);
  };

  // ======================================================
  // การเปลี่ยนหน้าจอหลัก
  // ======================================================
  if (screen === 'lobby' && matchState) {
    return (
      <LobbyScreen
        state={matchState}
        me={me}
        onAction={sendAction}
        onLeave={leaveMatch}
      />
    );
  }

  if (screen === 'collection' || screen === 'leaderboard' || screen === 'saves') {
    return (
      <div className="relative min-h-screen">
        <BusinessMotionBackground intensity="subtle" />
        <div className="relative z-10">
          <MetaHubPanel
            initialTab={screen}
            user={user}
            profile={profile}
            localSaves={localSaves}
            onDeleteLocalSave={(slotId) => setLocalSaves(deleteLocalSaveSlot(slotId))}
            onProfileChange={setProfile}
            onRestoreSnapshot={handleRestoreSnapshot}
            onSignIn={handleSignIn}
            onClose={() => setScreen(matchState ? 'game' : 'menu')}
          />
        </div>
      </div>
    );
  }

  if (screen === 'admin') {
    return (
      <AdminDashboardPanel
        user={user}
        liveAuditAlerts={matchState?.auditAlerts || []}
        onClose={() => setScreen(matchState ? 'game' : 'menu')}
      />
    );
  }

  if (screen === 'profile') {
    return (
      <>
        <PlayerProfileHub
          playerKey={neonPlayerKey}
          initialDisplayName={displayName}
          onBack={() => setScreen(matchState ? (matchState.phase === 'lobby' ? 'lobby' : 'game') : 'menu')}
          onProfileUpdated={(updatedProfile, updatedBadge) => {
            setIdentityProfile(updatedProfile);
            setIdentityBadge(updatedBadge);
            if (!user && updatedProfile.displayName) {
              setGuestName(updatedProfile.displayName);
            }
            if (matchState && myPlayerId && !isSpectator) {
              sendAction('game:sync_profile_badge', { profileKey: neonPlayerKey });
            }
          }}
          onPreviewSelfAsOther={() =>
            setProfilePreviewTarget({
              playerKey: neonPlayerKey,
              badge: identityBadge,
              name: identityProfile?.displayName || displayName,
              isAI: false,
            })
          }
        />
        <OtherPlayerProfileModal
          open={Boolean(profilePreviewTarget)}
          onClose={() => setProfilePreviewTarget(null)}
          playerKey={profilePreviewTarget?.playerKey}
          fallbackBadge={profilePreviewTarget?.badge}
          fallbackName={profilePreviewTarget?.name}
          isAI={profilePreviewTarget?.isAI}
        />
      </>
    );
  }

  // ======================================================
  // หน้าจอการเล่นหลัก
  // ======================================================
  if (screen === 'game' && matchState) {
    const canBuyCurrentTile = Boolean(
      isMyTurn &&
        me &&
        matchState.tiles[me.position]?.tileType === 'property' &&
        matchState.tiles[me.position]?.ownerId === null &&
        me.cash >= matchState.tiles[me.position].purchasePrice
    );

    const sortedRankings = [...matchState.players].sort((a, b) => {
      if (a.isBankrupt !== b.isBankrupt) return a.isBankrupt ? 1 : -1;
      return b.netWorth - a.netWorth;
    });

    const isUnlimitedRounds = Boolean(matchState.rules.unlimitedRounds || matchState.rules.maxRounds === 0);
    const remainingRounds = isUnlimitedRounds ? null : Math.max(0, matchState.rules.maxRounds - matchState.round);
    const roundProgressPct = isUnlimitedRounds
      ? 100
      : Math.min(100, Math.round((matchState.round / Math.max(1, matchState.rules.maxRounds)) * 100));
    const isNearEnd = !isUnlimitedRounds && remainingRounds !== null && remainingRounds <= 3 && matchState.phase === 'playing';
    const empireOverview = me ? computeEmpireOverview(matchState, me.id) : null;
    const pendingTakeoverCount =
      (matchState.takeoverOffers || []).filter(
        (o) =>
          (o.status === 'pending' || o.status === 'countered') &&
          me &&
          (o.sellerId === me.id || o.buyerId === me.id)
      ).length + (matchState.activeTakeoverAuction?.status === 'active' ? 1 : 0);
    const activeTakeoverEvent =
      matchState.lastTakeoverEvent && matchState.lastTakeoverEvent.id !== dismissedTakeoverId
        ? matchState.lastTakeoverEvent
        : null;

    return (
      <div className="h-screen w-screen bg-[#070E1B] text-[#F4F7FB] flex flex-col overflow-hidden">
        {showLoading && (
          <LoadingScreen
            lang={lang}
            statusText={loadingStatus}
            onComplete={() => setShowLoading(false)}
          />
        )}
        {cityMapOpen && (
          <MegaCityMapModal
            state={matchState}
            me={me}
            lang={lang}
            activeFilter={mapFilter}
            onChangeFilter={setMapFilter}
            onSelectTileAndFocus={(idx) => {
              setSelectedTileIndex(idx);
              setCityMapOpen(false);
              setGameTab('board');
              issueCameraCommand({ type: 'focus_property', tileIndex: idx });
            }}
            onOpenDeed={(idx) => {
              setSelectedTileIndex(idx);
              setDeedModalTileIndex(idx);
            }}
            onInspectCompanyTakeover={(companyId) => {
              setTakeoverCompanyId(companyId);
              setCityMapOpen(false);
              setGameTab('takeover');
            }}
            onClose={() => setCityMapOpen(false)}
          />
        )}
        {deedModalTileIndex !== null && matchState.tiles[deedModalTileIndex] && (
          <PropertyDeedModal
            state={matchState}
            tile={matchState.tiles[deedModalTileIndex]}
            myPlayer={me}
            isMyTurn={isMyTurn}
            isThai={lang !== 'en'}
            onClose={() => setDeedModalTileIndex(null)}
            onAction={sendAction}
            onFocusTile={(idx) => {
              setSelectedTileIndex(idx);
              setDeedModalTileIndex(null);
              setGameTab('board');
              issueCameraCommand({ type: 'focus_property', tileIndex: idx });
            }}
            onOpenBusinessTab={() => {
              setDeedModalTileIndex(null);
              setGameTab('business');
            }}
            onOpenTakeoverTab={(companyId) => {
              if (companyId) setTakeoverCompanyId(companyId);
              setDeedModalTileIndex(null);
              setGameTab('takeover');
            }}
            onRequestLoan={(amount) => {
              setSuggestedLoanGap(amount);
              setDeedModalTileIndex(null);
              setBiInitialSubTab('banking');
              setGameTab('bi');
            }}
          />
        )}
        {characterHubOpen && (
          <CharacterHubPanel
            wardrobe={wardrobe}
            onUpdateWardrobe={handleUpdateWardrobe}
            onSyncAvatarToMatch={handleSyncAvatarToMatch}
            onNotify={showToast}
            onClose={() => setCharacterHubOpen(false)}
            lang={lang}
            playerStats={playerCollectionStats}
            accentColor={me?.color || '#D4AF37'}
          />
        )}
        {settingsOpen && (
          <SettingsModal
            settings={gameSettings}
            onUpdate={handleUpdateSettings}
            onClose={() => setSettingsOpen(false)}
          />
        )}
        {matchState.activeSpecialEvent && (
          <SpecialEventPopup
            event={matchState.activeSpecialEvent}
            history={matchState.specialEventHistory || []}
            lang={lang}
            ttsEnabled={gameSettings.ttsEnabled !== false}
            onToggleTts={() => handleUpdateSettings({ ...gameSettings, ttsEnabled: !gameSettings.ttsEnabled })}
            onAcknowledge={(eventId) => sendAction('game:ack_event', { eventId })}
          />
        )}
        {liquidationModalOpen && me && (
          <BankruptcyLiquidationModal
            state={matchState}
            me={me}
            lang={lang}
            onAction={sendAction}
            onClose={() => setLiquidationModalOpen(false)}
          />
        )}
        {inGameProfileOpen && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-[#050814]/95 backdrop-blur-md">
            <PlayerProfileHub
              playerKey={neonPlayerKey}
              initialDisplayName={displayName}
              onBack={() => setInGameProfileOpen(false)}
              onProfileUpdated={(updatedProfile, updatedBadge) => {
                setIdentityProfile(updatedProfile);
                setIdentityBadge(updatedBadge);
                if (!user && updatedProfile.displayName) {
                  setGuestName(updatedProfile.displayName);
                }
                if (matchState && myPlayerId && !isSpectator) {
                  sendAction('game:sync_profile_badge', { profileKey: neonPlayerKey });
                }
              }}
              onPreviewSelfAsOther={() =>
                setProfilePreviewTarget({
                  playerKey: neonPlayerKey,
                  badge: identityBadge,
                  name: identityProfile?.displayName || displayName,
                  isAI: false,
                })
              }
            />
          </div>
        )}

        {/* แถบด้านบนระดับมืออาชีพ: โปรไฟล์ส่องสว่าง + ศูนย์นำทาง + ข้อมูลการเงินและเมนูเกม */}
        {!(fullscreenBoard && gameTab === 'board') && (
        <header className="min-h-[60px] px-3 md:px-4 py-1.5 bg-[#060B18]/98 border-b border-[#00E5FF]/25 flex items-center justify-between gap-2.5 shrink-0 z-30">
          {/* ซ้าย: ปุ่มกลับหน้าหลัก + การ์ดโปรไฟล์เจ้าสัวส่องสว่าง + สถานะห้องและรอบ */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMatchExitModal('leave')}
              className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#FFD700]/25 via-[#111E3A] to-[#00F5FF]/20 border border-[#D4AF37]/45 hover:border-[#FFD700] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              title={biText(lang, 'กลับหน้าหลัก / ออกจากห้องเกม', 'Return to Main Menu / Leave Game')}
            >
              <Crown className="w-4 h-4 text-[#FFD700]" />
            </button>

            <TopGameProfileCard
              profile={identityProfile}
              badge={me?.profileBadge || identityBadge}
              fallbackName={me?.name || displayName}
              onClick={() => {
                setGameMenuOpen(false);
                setInGameProfileOpen(true);
              }}
            />

            {/* Compact Round Progress & Connection Status */}
            <div className="hidden xl:flex items-center gap-2.5 px-2.5 py-1 rounded-xl bg-[#0C172E] border border-slate-800 whitespace-nowrap shrink-0">
              <span
                className={`inline-flex items-center gap-1 text-xs font-bold ${
                  wsConnected ? 'text-emerald-400' : 'text-amber-400'
                }`}
                title={wsConnected ? biText(lang, 'เชื่อมต่อเซิร์ฟเวอร์เรียลไทม์ปกติ', 'Connected to live server') : biText(lang, 'กำลังเชื่อมต่อใหม่', 'Reconnecting')}
              >
                {wsConnected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                <span className="font-number text-[#F5C84C]">{matchState.roomCode}</span>
              </span>
              <div className="flex flex-col gap-0.5 min-w-[92px]">
                <div className="flex items-center justify-between gap-1.5 text-xs font-bold leading-tight">
                  <span className={isNearEnd ? 'text-rose-400' : 'text-white'}>
                    {isUnlimitedRounds ? (
                      <span className="inline-flex items-center gap-1">
                        {biText(lang, 'รอบ', 'R')} {matchState.round} · <InfinityIcon className="w-3.5 h-3.5 text-[#38BDF8]" />
                      </span>
                    ) : (
                      `${biText(lang, 'รอบ', 'R')} ${matchState.round}/${matchState.rules.maxRounds}`
                    )}
                  </span>
                  {!isUnlimitedRounds && (
                    <span className="text-[11px] font-number text-slate-300">
                      {biText(lang, `เหลือ ${remainingRounds}`, `${remainingRounds} left`)}
                    </span>
                  )}
                </div>
                {!isUnlimitedRounds && (
                  <div className="w-full h-1 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${isNearEnd ? 'bg-rose-500' : 'bg-[#F5C84C]'}`}
                      style={{ width: `${roundProgressPct}%` }}
                    />
                  </div>
                )}
              </div>
              {isUnlimitedRounds && me?.isHost && matchState.phase === 'playing' && (
                <button
                  type="button"
                  onClick={() => sendAction('game:end_match_manual')}
                  className="px-2 py-0.5 rounded-lg bg-rose-600/85 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                  title={biText(lang, 'จบเกมและสรุปผลคะแนนตอนนี้', 'End unlimited match and score now')}
                >
                  <Flag className="w-3 h-3" />
                  {biText(lang, 'จบเกม', 'Finish')}
                </button>
              )}
              <span className="hidden 2xl:inline text-xs text-sky-300 font-semibold border-l border-slate-700/80 pl-2">
                {ECONOMIC_STATE_LABELS[matchState.economy.state] || matchState.economy.state}
              </span>
            </div>
          </div>

          {/* กลาง: 6 ศูนย์บริหารหลัก + แผนที่เมือง [M] */}
          <nav className="flex items-center gap-1 p-1 bg-[#0B1328] border border-slate-700/80 rounded-xl overflow-x-auto">
            {(
              [
                ['board', biText(lang, 'กระดาน 3D', '3D Map'), Map, 'bg-gradient-to-r from-[#00F5FF] to-[#176BFF] text-[#041024] shadow-[0_0_12px_rgba(0,245,255,0.4)]'],
                ['properties', biText(lang, 'สินทรัพย์', 'Assets'), Landmark, 'bg-gradient-to-r from-[#34D399] to-[#059669] text-[#041024] shadow-[0_0_12px_rgba(16,185,129,0.4)]'],
                ['business', biText(lang, 'กิจการ', 'Business'), Briefcase, 'bg-gradient-to-r from-[#C084FC] to-[#7C3AED] text-white shadow-[0_0_12px_rgba(168,85,247,0.45)]'],
                ['finance', biText(lang, 'การเงิน', 'Finance'), Building2, 'bg-gradient-to-r from-[#FFD700] to-[#D97706] text-[#080B20] shadow-[0_0_12px_rgba(255,215,0,0.45)]'],
                ['takeover', biText(lang, 'เทกโอเวอร์', 'Takeover'), Swords, 'bg-gradient-to-r from-[#FF28C8] to-[#A020F0] text-white shadow-[0_0_12px_rgba(255,40,200,0.45)]'],
                ['bi', biText(lang, 'BI', 'BI'), BarChart3, 'bg-gradient-to-r from-[#38BDF8] to-[#2563EB] text-white shadow-[0_0_12px_rgba(56,189,248,0.4)]'],
              ] as const
            ).map(([id, label, Icon, activeCls]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  if (id === 'bi') setBiInitialSubTab('empire');
                  setGameTab(id);
                }}
                className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  gameTab === id
                    ? activeCls
                    : 'text-slate-200 hover:text-white hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden md:inline">{label}</span>
                {id === 'takeover' && pendingTakeoverCount > 0 && (
                  <span
                    className={`px-1.5 py-0 rounded text-[10px] font-number font-extrabold ${
                      gameTab === 'takeover' ? 'bg-[#070E1B] text-[#FFD700]' : 'bg-rose-500 text-white'
                    }`}
                  >
                    {pendingTakeoverCount}
                  </span>
                )}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setCityMapOpen((o) => !o)}
              className={`px-2 py-1.5 text-xs font-bold rounded-lg transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer border-l border-slate-700/80 ml-0.5 ${
                cityMapOpen || mapFilter !== 'all'
                  ? 'bg-sky-500/20 text-sky-300'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
              title={biText(lang, 'เปิดแผนที่มหานคร 8 เขต และตัวกรอง (ปุ่ม M)', 'Open 8-District City Map & Filters (M)')}
            >
              <Compass className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden 2xl:inline">{biText(lang, 'แผนที่', 'Map')}</span>
            </button>
          </nav>

          {/* ขวา: ตัวเลขการเงินคมชัด + ปุ่มลัด + เมนูเกม */}
          <div className="flex items-center gap-2 shrink-0">
            {me && empireOverview && (
              <div className="hidden lg:flex items-center gap-3 border-r border-slate-800 pr-3">
                <div className="text-right">
                  <div className="text-[11px] text-slate-400 leading-tight">{biText(lang, 'เงินสด', 'Cash')}</div>
                  <div className="font-number tabular-nums text-sm font-extrabold text-[#F5C84C] leading-snug">
                    {formatCurrency(empireOverview.availableCash)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-slate-400 leading-tight">{biText(lang, 'มูลค่าสุทธิ', 'Net Worth')}</div>
                  <div className="font-number tabular-nums text-sm font-extrabold text-white leading-snug">
                    {formatCurrency(empireOverview.netWorth)}
                  </div>
                </div>
              </div>
            )}

            {me && !isSpectator && me.financialDistress?.active && (
              <button
                type="button"
                onClick={() => setLiquidationModalOpen(true)}
                className="px-2.5 py-1.5 text-xs font-extrabold rounded-xl flex items-center gap-1.5 cursor-pointer whitespace-nowrap bg-rose-600 hover:bg-rose-500 text-white border border-rose-300 shadow-[0_0_12px_rgba(244,63,94,0.45)]"
                title={biText(lang, 'ขายทรัพย์สิน / กอบกู้สภาพคล่องด่วน', 'Urgent Asset Liquidation & Rescue')}
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{biText(lang, 'วิกฤต!', 'Distress!')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setNeonWheelOpen(true)}
              className="p-2 text-[#FFD700] bg-[#161233] hover:bg-[#231B50] border border-[#FFD700]/45 rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors"
              title={biText(lang, 'วงล้อเสี่ยงโชค Lucky Wheel', 'Lucky Wheel')}
            >
              <Sparkles className="w-4 h-4 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => setNeonDiceOpen(true)}
              className="p-2 text-[#00F5FF] bg-[#0D1A38] hover:bg-[#152854] border border-[#00F5FF]/40 rounded-xl flex items-center gap-1 cursor-pointer transition-colors"
              title={biText(lang, 'เปลี่ยนลูกเต๋า 3D ทั้ง 15 แบบ', '15 3D Dice Collection')}
            >
              <Dices className="w-4 h-4 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => {
                setLivingEmpireTab('city');
                setLivingEmpireOpen(true);
              }}
              className="px-2.5 py-2 text-amber-200 bg-[#141E3A] hover:bg-[#1E2E58] border border-amber-400/50 rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              title={biText(lang, 'เปิด Living Tycoon City และพอร์ตอาณาจักรถาวร', 'Open Living Tycoon City & Persistent Empire')}
            >
              <Crown className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="hidden xl:inline text-xs font-bold">{biText(lang, 'อาณาจักรถาวร', 'Empire City')}</span>
            </button>
            <button
              type="button"
              onClick={() => setCharacterHubOpen(true)}
              className="p-2 text-[#F5C84C] bg-[#101D38] hover:bg-[#192C54] border border-[#D4AF37]/40 rounded-xl flex items-center gap-1 cursor-pointer transition-colors"
              title={biText(lang, 'ตัวละคร 3D และห้างแฟชั่น 50 ชุด', '3D Character & 50-Outfit Fashion Mall')}
            >
              <Shirt className="w-4 h-4 shrink-0" />
            </button>

            {/* เมนูจัดการเกมแบบเป็นระเบียบ (ลดความแออัดของแถบด้านบน) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setGameMenuOpen((o) => !o)}
                className={`px-2.5 py-2 text-xs font-bold rounded-xl border flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                  gameMenuOpen
                    ? 'bg-[#172C54] border-[#00F5FF]/60 text-white'
                    : 'bg-[#0F1B33] hover:bg-[#17284A] border-slate-700 text-slate-200'
                }`}
                title={biText(lang, 'เมนูเครื่องมือและจัดการเกม', 'Game Utilities & Exit Menu')}
              >
                <Menu className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">{biText(lang, 'เมนู', 'Menu')}</span>
              </button>

              {gameMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setGameMenuOpen(false)}
                  />
                  <div className="absolute right-0 top-full mt-2 w-64 rounded-2xl bg-[#0A1328]/98 border border-slate-700/90 shadow-2xl p-2 z-50 space-y-1 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setGameMenuOpen(false);
                        setLivingEmpireTab('portfolio');
                        setLivingEmpireOpen(true);
                      }}
                      className="w-full px-3 py-2 rounded-xl hover:bg-white/10 text-amber-300 font-bold flex items-center gap-2.5 cursor-pointer text-left"
                    >
                      <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>{biText(lang, 'Living Tycoon City (อาณาจักรถาวร)', 'Living Tycoon City (Empire)')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setGameMenuOpen(false);
                        setInGameProfileOpen(true);
                      }}
                      className="w-full px-3 py-2 rounded-xl hover:bg-white/10 text-cyan-200 font-semibold flex items-center gap-2.5 cursor-pointer text-left"
                    >
                      <UserIcon className="w-4 h-4 text-[#00F5FF] shrink-0" />
                      <span>{biText(lang, 'ศูนย์โปรไฟล์ กรอบ และฉายา', 'Player Profile & Frames')}</span>
                    </button>
                    {me && !isSpectator && (
                      <button
                        type="button"
                        onClick={() => {
                          setGameMenuOpen(false);
                          setLiquidationModalOpen(true);
                        }}
                        className="w-full px-3 py-2 rounded-xl hover:bg-white/10 text-amber-200 font-semibold flex items-center gap-2.5 cursor-pointer text-left"
                      >
                        <Scale className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>{biText(lang, 'ขายสินทรัพย์ / กอบกู้สภาพคล่อง', 'Asset Liquidation & Rescue')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setGameMenuOpen(false);
                        handleSaveMatchCloud();
                      }}
                      className="w-full px-3 py-2 rounded-xl hover:bg-white/10 text-slate-100 font-semibold flex items-center gap-2.5 cursor-pointer text-left"
                    >
                      <Save className="w-4 h-4 text-[#F5C84C] shrink-0" />
                      <span>{biText(lang, 'บันทึกเกมด่วน (เครื่อง + คลาวด์)', 'Quick Save (Local + Cloud)')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setGameMenuOpen(false);
                        setSettingsOpen(true);
                      }}
                      className="w-full px-3 py-2 rounded-xl hover:bg-white/10 text-slate-100 font-semibold flex items-center gap-2.5 cursor-pointer text-left"
                    >
                      <Settings className="w-4 h-4 text-slate-300 shrink-0" />
                      <span>{biText(lang, 'การตั้งค่าเกมและกราฟิก', 'Game & Graphics Settings')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        toggleAudio();
                      }}
                      className="w-full px-3 py-2 rounded-xl hover:bg-white/10 text-slate-100 font-semibold flex items-center justify-between cursor-pointer text-left"
                    >
                      <span className="flex items-center gap-2.5">
                        {audioOn ? <Volume2 className="w-4 h-4 text-emerald-400 shrink-0" /> : <VolumeX className="w-4 h-4 text-slate-400 shrink-0" />}
                        <span>{biText(lang, 'เสียงเอฟเฟกต์เกม', 'Sound Effects')}</span>
                      </span>
                      <span className={`text-[11px] font-bold ${audioOn ? 'text-emerald-400' : 'text-slate-400'}`}>
                        {audioOn ? biText(lang, 'เปิด', 'ON') : biText(lang, 'ปิด', 'OFF')}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setGameMenuOpen(false);
                        setScreen('admin');
                      }}
                      className="w-full px-3 py-2 rounded-xl hover:bg-white/10 text-slate-200 font-semibold flex items-center gap-2.5 cursor-pointer text-left"
                    >
                      <Shield className="w-4 h-4 text-sky-400 shrink-0" />
                      <span>{biText(lang, 'ห้องทดลองเศรษฐกิจ / ผู้ดูแล', 'Economy Lab & Admin')}</span>
                    </button>

                    <div className="my-1 border-t border-slate-800" />

                    {me && !me.isBankrupt && !isSpectator && matchState.phase === 'playing' && (
                      <button
                        type="button"
                        onClick={() => {
                          setGameMenuOpen(false);
                          setMatchExitModal('surrender');
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-rose-950/60 hover:bg-rose-700/80 text-rose-200 font-bold flex items-center gap-2.5 cursor-pointer text-left"
                      >
                        <Skull className="w-4 h-4 shrink-0" />
                        <span>{biText(lang, 'ยอมแพ้ / ประกาศล้มละลาย', 'Surrender / Bankruptcy')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setGameMenuOpen(false);
                        setMatchExitModal('leave');
                      }}
                      className="w-full px-3 py-2 rounded-xl hover:bg-white/10 text-pink-200 font-bold flex items-center gap-2.5 cursor-pointer text-left"
                    >
                      <LogOut className="w-4 h-4 text-[#FF5CD6] shrink-0" />
                      <span>{biText(lang, 'ออกเกมกลับหน้าหลัก', 'Leave Game to Lobby')}</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>
        )}

        {/* แถบสถานะพิเศษ 6 ประเภท (GOLD_BOOST, TAX_FREE, RENT_BOOST, VIP_LUCKY, STOCK_MASTER, BUSINESS_SHIELD) + คลังไอเทมประมูล */}
        {!fullscreenBoard && me && matchState.phase === 'playing' && (
          <div className="px-3 py-1 bg-[#070B1E]/95 border-b border-cyan-400/20">
            <SpecialStatusHudBar
              statuses={me.specialStatuses || []}
              inventory={me.auctionInventory || []}
              currentRound={matchState.round}
              lastAuctionRound={matchState.lastDynamicAuctionRound || 0}
              escrowLockedCash={me.escrowLockedCash || 0}
              onActivateItem={(instanceId) => sendAction('game:activate_item', { instanceId })}
            />
          </div>
        )}

        {/* แถบแจ้งเตือนความเสี่ยงการเงินอัจฉริยะ (ไม่แจ้งซ้ำจนกว่าข้อมูลจริงจะเปลี่ยน) */}
        {!fullscreenBoard && me && matchState.phase === 'playing' && gameTab !== 'finance' && (
          <FinancialAlertStrip
            alerts={matchState.financialIntelligence?.[me.id]?.alerts ?? []}
            onOpenFinance={() => setGameTab('finance')}
            onDismiss={(fingerprint, titleTh) =>
              sendAction('game:dismiss_financial_alert', { fingerprint, titleTh })
            }
          />
        )}

        {/* แจ้งเตือนระบบ */}
        {(toast || errorBanner || unlockedToast || !wsConnected) && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2 pointer-events-none">
            {!wsConnected && (
              <div className="px-4 py-2 text-xs font-bold bg-amber-950/95 border border-amber-500 text-amber-100 rounded-lg shadow-lg flex items-center gap-2">
                <WifiOff className="w-4 h-4 text-amber-400" />
                {biText(lang, 'กำลังเชื่อมต่อห้องแข่งขันใหม่อัตโนมัติ...', 'Reconnecting to live match server...')}
              </div>
            )}
            {errorBanner && (
              <div className="px-4 py-2 text-xs font-semibold bg-rose-950 border border-rose-600 text-rose-100 rounded-lg shadow-lg">
                {errorBanner}
              </div>
            )}
            {toast && (
              <div className="px-4 py-2 text-xs font-semibold bg-[#0F1E3A] border border-[#D4AF37]/70 text-white rounded-lg shadow-lg">
                {toast}
              </div>
            )}
            {unlockedToast && (
              <div className="px-4 py-2 text-xs font-bold bg-[#D4AF37] text-[#070E1B] rounded-lg shadow-lg flex items-center gap-2">
                <Award className="w-4 h-4" />
                {unlockedToast}
              </div>
            )}
          </div>
        )}

        {/* พื้นที่หน้าจอหลักตามแท็บที่เลือก (คงกระดาน 3D ไว้ในหน่วยความจำและหยุดเรนเดอร์เมื่อซ่อน เพื่อความลื่นไหลสูงสุด) */}
        <div className="flex-1 relative overflow-hidden">
          <div className={gameTab === 'board' ? 'w-full h-full flex overflow-hidden bg-[#050811]' : 'hidden'}>
              {/* Primary 3D Metropolis Board Viewport (~78–80% width with docked dashboard, 100% in Full-Screen) */}
              <div className="flex-1 min-w-0 h-full relative">
                {/* กระดานมหานคร 3D Neon Real Estate Tycoon (60 Property Slots) */}
                <IsometricBoard3D
                  state={matchState}
                  selectedTileIndex={selectedTileIndex}
                  onSelectTile={(idx) => {
                    setSelectedTileIndex(idx);
                    setRightMiniTab('deed');
                    if (!fullscreenBoard) setRightMiniCollapsed(false);
                  }}
                  onHoverTile={setHoveredTile}
                  nightMode={nightMode}
                  timeOfDay={timeOfDay}
                  weather={weather}
                  cameraPreset={cameraPreset}
                  autoFocusSelected={autoFocusSelected}
                  inspectionMode={inspectionMode}
                  activePlayerId={activePlayer?.id}
                  viewerPlayerId={me?.id ?? null}
                  equippedDiceId={equippedDiceId}
                  mapFilter={mapFilter}
                  settings={gameSettings}
                  cameraCommand={cameraCommand}
                  autoFollowActive={gameSettings.cameraAutoFollow !== false}
                  cameraLocked={Boolean(gameSettings.cameraLocked)}
                  cinematicDice={gameSettings.cameraCinematicDice !== false}
                  movementControllerRef={movementControllerRef}
                  onMovementBusyChange={setIsMovementBusy}
                  paused={gameTab !== 'board' || inGameProfileOpen}
                />

                {/* Compact Floating Full-Screen Exit & 60-Lot Inspection Bar */}
                {fullscreenBoard && (
                  <div className="absolute top-3 right-3 z-30 flex items-center gap-1.5 bg-[#060A14] border border-[#00E5FF]/50 rounded-xl p-1.5 shadow-2xl">
                    <button
                      type="button"
                      onClick={() => setInspectionMode((v) => !v)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                        inspectionMode
                          ? 'bg-[#00E5FF] text-[#050811]'
                          : 'bg-[#0D1528] text-slate-200 hover:text-white'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5 shrink-0" />
                      <span>{biText(lang, 'ส่อง 60 โฉนด (I)', 'Inspect 60 (I)')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFullscreenBoard(false)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#FFD166] text-[#050811] text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Minimize2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{biText(lang, 'ออกเต็มจอ (V)', 'Exit Fullscreen (V)')}</span>
                    </button>
                  </div>
                )}

                {/* Floating Hover Deed Tooltip (pointer-events-none, viewport-clamped, zero backdrop-blur) */}
                {hoveredTile && matchState.tiles[hoveredTile.tileIndex] && (() => {
                  const hTile = matchState.tiles[hoveredTile.tileIndex];
                  const hVisual = getParcelOwnershipStatus(matchState, hTile, me?.id ?? null);
                  const hOwner = hTile.ownerId
                    ? matchState.players.find((p) => p.id === hTile.ownerId) || null
                    : null;
                  const hRent =
                    hTile.tileType === 'property'
                      ? getPropertyRentAtLevel(hTile, hTile.developmentLevel, false)
                      : 0;
                  const hSqm = getPropertyLandSizeSqm(hTile);
                  const hDistrict = MEGA_CITY_DISTRICTS[getTileCityDistrict(hTile)];
                  const vpW = typeof window !== 'undefined' ? window.innerWidth : 1280;
                  const vpH = typeof window !== 'undefined' ? window.innerHeight : 720;
                  const tipW = 248;
                  const tipH = 152;
                  const left = Math.max(12, Math.min(vpW - tipW - 12, hoveredTile.clientX + 18));
                  const top = Math.max(64, Math.min(vpH - tipH - 16, hoveredTile.clientY - 24));
                  return (
                    <div
                      className="fixed z-40 pointer-events-none w-[248px] rounded-xl bg-[#060A14] border-2 shadow-[0_16px_42px_rgba(0,0,0,0.92)] overflow-hidden"
                      style={{ left, top, borderColor: hVisual.hex }}
                    >
                      <div className="h-[3px] w-full" style={{ backgroundColor: hVisual.hex }} />
                      <div className="p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
                          <span className="font-mono text-[#00E5FF]">
                            {hTile.deedNumber || `LOT #${String(hTile.index + 1).padStart(2, '0')}`}
                          </span>
                          <span className="inline-flex items-center gap-1 font-extrabold" style={{ color: hVisual.hex }}>
                            <span className="w-2 h-2 rounded-[2px]" style={{ backgroundColor: hVisual.hex }} />
                            {lang === 'en' ? hVisual.labelEn : hVisual.labelTh}
                          </span>
                        </div>
                      <div className="text-sm font-extrabold text-white leading-tight truncate">
                        {hTile.name}
                      </div>
                      <div className="text-[10px] text-slate-300 truncate">
                        {lang === 'en' ? hDistrict.nameEn : hDistrict.nameTh}
                        {hTile.tileType === 'property' ? ` · ${hSqm.toLocaleString('en-US')} ${lang === 'en' ? 'sq.m' : 'ตร.ม.'}` : ''}
                      </div>
                      {hTile.tileType === 'property' ? (
                        <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-white/10 text-[11px]">
                          <div>
                            <div className="text-[9px] text-slate-400">{biText(lang, 'มูลค่าตลาด', 'Market Value')}</div>
                            <div className="font-mono tabular-nums font-extrabold text-[#FDE047]">
                              {formatCurrency(hTile.marketValue)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[9px] text-slate-400">{biText(lang, 'ค่าเช่า / ระดับ', 'Rent / Level')}</div>
                            <div className="font-mono tabular-nums font-extrabold text-emerald-300">
                              {formatCurrency(hRent)} · L{hTile.developmentLevel}
                            </div>
                          </div>
                          <div className="col-span-2 flex items-center justify-between text-[10px] text-slate-200 pt-0.5 border-t border-white/5">
                            <span className="truncate">
                              {hOwner ? `${biText(lang, 'เจ้าของ', 'Owner')}: ${hOwner.name}` : biText(lang, 'ว่างพร้อมจับจอง', 'Open for Purchase')}
                            </span>
                            <span className="font-mono text-[#FCE38A] shrink-0">
                              LOT #{String(hTile.index + 1).padStart(2, '0')}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="pt-1 border-t border-white/10 text-[11px] font-semibold text-sky-300">
                          {TILE_TYPE_LABELS[hTile.tileType]}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Active Map Filter Notice Bar */}
              {mapFilter !== 'all' && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2.5 px-4 py-2 rounded-xl bg-[#0A1326] border border-sky-400/60 shadow-xl">
                  <span className="text-xs font-bold text-sky-300">
                    {biText(lang, 'ตัวกรองแผนที่:', 'Map Filter:')}{' '}
                    <strong className="text-white">
                      {mapFilter.startsWith('district:')
                        ? lang === 'en'
                          ? MEGA_CITY_DISTRICTS[mapFilter.replace('district:', '') as keyof typeof MEGA_CITY_DISTRICTS]?.nameEn
                          : MEGA_CITY_DISTRICTS[mapFilter.replace('district:', '') as keyof typeof MEGA_CITY_DISTRICTS]?.nameTh
                        : mapFilter}
                    </strong>
                  </span>
                  <button
                    onClick={() => setCityMapOpen(true)}
                    className="px-2 py-0.5 rounded bg-sky-500/20 hover:bg-sky-500/35 text-sky-200 text-xs font-bold cursor-pointer"
                  >
                    {biText(lang, 'เปลี่ยน', 'Change')}
                  </button>
                  <button
                    onClick={() => setMapFilter('all')}
                    className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
                  >
                    {biText(lang, 'ล้างตัวกรอง', 'Clear')}
                  </button>
                </div>
              )}

              {/* Corporate Takeover Cinematic Announcement Banner */}
              {activeTakeoverEvent && (
                <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 max-w-xl w-[92vw] bg-[#0A1326] border-2 border-[#F5C84C] rounded-2xl px-5 py-3.5 shadow-2xl flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border border-white/20"
                      style={{ backgroundColor: activeTakeoverEvent.buyerColor }}
                    >
                      <Swords className="w-5 h-5 text-[#071020]" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold uppercase tracking-wider text-[#F5C84C]">
                        {biText(lang, 'ประกาศเปลี่ยนอำนาจควบคุมองค์กร (M&A)', 'Corporate Takeover Completed')}
                      </div>
                      <div className="text-sm md:text-base font-display font-bold text-white truncate">
                        {activeTakeoverEvent.buyerName} {biText(lang, 'เข้าควบคุม', 'acquired')}{' '}
                        {activeTakeoverEvent.companyName}
                      </div>
                      <div className="text-xs text-slate-300 font-number">
                        {biText(lang, 'มูลค่าดีล', 'Deal Value')} {formatCurrency(activeTakeoverEvent.amount)} ·{' '}
                        {activeTakeoverEvent.method.toUpperCase()}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => {
                        setSelectedTileIndex(activeTakeoverEvent.tileIndex);
                        issueCameraCommand({ type: 'focus_property', tileIndex: activeTakeoverEvent.tileIndex });
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer"
                    >
                      {biText(lang, 'ดูตึก 3D', 'Focus 3D')}
                    </button>
                    <button
                      onClick={() => {
                        setTakeoverCompanyId(activeTakeoverEvent.companyId);
                        setDismissedTakeoverId(activeTakeoverEvent.id);
                        setGameTab('takeover');
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#F5C84C] text-xs font-extrabold text-[#071020] cursor-pointer"
                    >
                      {biText(lang, 'ห้อง M&A', 'M&A Room')}
                    </button>
                    <button
                      onClick={() => setDismissedTakeoverId(activeTakeoverEvent.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
                      title={biText(lang, 'ปิดประกาศ', 'Dismiss')}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* DOUBLE DICE Celebration Banner */}
              {doubleBanner && (
                <div
                  key={doubleBanner.rolledAt}
                  className="absolute top-28 left-1/2 -translate-x-1/2 z-30 pointer-events-none"
                >
                  <div className="bg-[#0B172F]/96 border-2 border-[#F5C84C] rounded-2xl px-6 py-3.5 shadow-2xl animate-double-burst flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#FDE047] to-[#D4AF37] text-[#071020] font-number font-black text-xl flex items-center justify-center shadow-lg">
                      {doubleBanner.dice[0]}+{doubleBanner.dice[1]}
                    </div>
                    <div>
                      <div className="text-xs font-extrabold uppercase tracking-widest text-[#F5C84C]">
                        DOUBLE! · {biText(lang, `เบิ้ลติดกันครั้งที่ ${doubleBanner.consecutiveCount}`, `Streak #${doubleBanner.consecutiveCount}`)}
                      </div>
                      <div className="text-base font-display font-bold text-white">
                        {doubleBanner.penaltyTriggered
                          ? doubleBanner.penaltyDescription || biText(lang, 'ทอยเบิ้ลเกินกำหนด ถูกปรับตรวจสอบบัญชี!', 'Excessive doubles penalty triggered!')
                          : doubleBanner.grantedExtraRoll
                          ? biText(lang, `${doubleBanner.playerName} ได้แต้มเบิ้ล! รับสิทธิ์ทอยต่อทันที`, `${doubleBanner.playerName} rolled a Double! Extra Roll granted!`)
                          : biText(lang, `${doubleBanner.playerName} ทอยได้แต้มเบิ้ล ${doubleBanner.sum}!`, `${doubleBanner.playerName} rolled Double ${doubleBanner.sum}!`)}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* แบนเนอร์เฉลิมฉลองการอัปเกรดอาคารสู่ตึกระฟ้า */}
              {upgradeBanner && (
                <div
                  key={upgradeBanner.id}
                  className="absolute top-14 left-1/2 -translate-x-1/2 z-30 pointer-events-none"
                >
                  <div className="relative overflow-hidden bg-[#0A1428]/95 border border-[#F5C84C] rounded-xl px-5 py-3 shadow-2xl animate-tier-rise flex items-center gap-3">
                    <div
                      className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-[#F5C84C]/25 to-transparent animate-beam-sweep"
                      aria-hidden="true"
                    />
                    <div className="w-9 h-9 rounded-lg bg-[#D4AF37]/20 border border-[#F5C84C]/60 flex items-center justify-center shrink-0">
                      <ArrowUpRight className="w-5 h-5 text-[#F5C84C]" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#F5C84C]">
                        อัปเกรดสิ่งปลูกสร้างสำเร็จ · {upgradeBanner.ownerName}
                      </div>
                      <div className="text-sm font-bold text-white whitespace-nowrap">
                        {upgradeBanner.tileName} → ระดับ {upgradeBanner.toLevel} ({upgradeBanner.tierName})
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* แถบอันดับคู่แข่งและตาเดินด้านซ้ายบน (ซ่อนในโหมดเต็มจอ) */}
              {!fullscreenBoard && (
              <div className="absolute top-3 left-3 z-10 w-56 xl:w-64 bg-[#060A14]/95 border border-[#00E5FF]/35 rounded-xl p-2.5 space-y-1.5 pointer-events-auto shadow-2xl">
                <div className="flex items-center justify-between gap-1.5 text-xs border-b border-slate-700/80 pb-1.5">
                  <div className="min-w-0 flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: activePlayer?.color || '#F5C84C' }}
                    />
                    <span className="font-bold text-white truncate">
                      {activePlayer ? `${biText(lang, 'ตาของ', 'Turn:')} ${activePlayer.name}` : biText(lang, 'กำลังแข่งขัน', 'Live Match')}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-number font-bold text-[#F5C84C] text-xs">
                      {turnSecondsLeft}s
                    </span>
                    <button
                      onClick={() => setStandingsCollapsed((c) => !c)}
                      className="p-0.5 rounded bg-white/5 hover:bg-white/15 text-slate-300 cursor-pointer"
                      title={standingsCollapsed ? biText(lang, 'ขยายอันดับผู้เล่น', 'Expand Standings') : biText(lang, 'พับอันดับผู้เล่น', 'Collapse Standings')}
                    >
                      {standingsCollapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
                {!standingsCollapsed && (
                  <div className="space-y-1 max-h-44 overflow-y-auto">
                    {sortedRankings.map((p, idx) => {
                      const seatNum = matchState.players.findIndex((x) => x.id === p.id) + 1;
                      const rankMeta = RANK_BADGE_META[p.rankTier || 'bronze'];
                      return (
                        <div
                          key={p.id}
                          className={`w-full flex items-center justify-between gap-1 px-1.5 py-1 rounded-lg text-xs transition ${
                            activePlayer?.id === p.id
                              ? 'bg-[#172C54] text-white font-bold border border-[#F5C84C]/55'
                              : 'text-slate-200 hover:bg-white/5'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => issueCameraCommand({ type: 'focus_player', playerId: p.id })}
                            className="flex-1 flex items-center justify-between min-w-0 text-left cursor-pointer"
                            title={biText(lang, 'คลิกเพื่อโฟกัสกล้องไปที่ผู้เล่นนี้', 'Click to focus camera on this player')}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className="w-5 h-4 rounded text-[10px] font-number font-extrabold text-[#071020] flex items-center justify-center shrink-0"
                                style={{ backgroundColor: p.color }}
                              >
                                P{seatNum}
                              </span>
                              <span title={rankMeta.labelTh} className="shrink-0 text-[11px]">
                                {p.profileBadge?.rankIcon || rankMeta.icon}
                              </span>
                              <span className="truncate">
                                {idx + 1}. {p.name}
                                {p.isBankrupt ? ' (ล้ม)' : p.financialDistress?.active ? ' ⚠' : ''}
                              </span>
                            </div>
                            <span className="font-number font-bold text-slate-100 ml-1.5 shrink-0">
                              {formatCurrency(p.netWorth)}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setProfilePreviewTarget({
                                playerKey: p.profileKey || p.userId || null,
                                badge: p.profileBadge || null,
                                name: p.name,
                                isAI: p.isAI,
                              })
                            }
                            className="p-1 rounded bg-white/5 hover:bg-cyan-500/30 text-cyan-300 shrink-0 cursor-pointer"
                            title={biText(lang, 'ดูโปรไฟล์ผู้เล่นนี้', 'View Player Profile')}
                          >
                            <Eye className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              )}

              {/* Collapsible Vertical 360° Camera Rail & Compact Neon Legend (Bottom-Left, ซ่อนได้) */}
              {!fullscreenBoard && (
              <div className="absolute bottom-3 left-3 z-10 flex flex-col items-start gap-1.5 pointer-events-auto">
                {/* Collapsible Vertical 360° Camera Stack */}
                {cameraRailOpen && (
                  <div className="flex flex-col items-center gap-1 p-1.5 rounded-xl bg-[#060A14]/95 border border-[#00E5FF]/35 shadow-2xl w-11">
                    <button
                      type="button"
                      onClick={() => {
                        setCameraPreset('overview');
                        issueCameraCommand({ type: 'reset' });
                      }}
                      className="w-8 py-1 rounded-md bg-white/5 hover:bg-white/15 text-[10px] font-extrabold text-[#FFD166] cursor-pointer"
                      title={biText(lang, 'รีเซ็ตกล้องมุมเมือง (R)', 'Reset Overview Camera (R)')}
                    >
                      {biText(lang, 'รี', 'Rst')}
                    </button>
                    <button
                      type="button"
                      onClick={() => issueCameraCommand({ type: 'focus_player', playerId: me?.id })}
                      className="w-8 py-1 rounded-md bg-white/5 hover:bg-white/15 text-[10px] font-extrabold text-slate-100 cursor-pointer"
                      title={biText(lang, 'โฟกัสตัวละครฉัน (F)', 'Focus My Character (F)')}
                    >
                      {biText(lang, 'ฉัน', 'Me')}
                    </button>
                    <div className="w-6 h-px bg-white/10 my-0.5" />
                    <button
                      type="button"
                      onClick={() => issueCameraCommand({ type: 'rotate_left' })}
                      className="w-8 h-7 rounded-md bg-white/5 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
                      title={biText(lang, 'หมุนซ้าย 360° (Q)', 'Rotate Left (Q)')}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => issueCameraCommand({ type: 'rotate_right' })}
                      className="w-8 h-7 rounded-md bg-white/5 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
                      title={biText(lang, 'หมุนขวา 360° (E)', 'Rotate Right (E)')}
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => issueCameraCommand({ type: 'tilt_up' })}
                      className="w-8 h-7 rounded-md bg-white/5 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
                      title={biText(lang, 'เงยกล้อง (Z)', 'Tilt Up (Z)')}
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => issueCameraCommand({ type: 'tilt_down' })}
                      className="w-8 h-7 rounded-md bg-white/5 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
                      title={biText(lang, 'ก้มกล้อง (X)', 'Tilt Down (X)')}
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => issueCameraCommand({ type: 'zoom_in' })}
                      className="w-8 h-7 rounded-md bg-white/5 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
                      title={biText(lang, 'ซูมเข้า (+)', 'Zoom In (+)')}
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => issueCameraCommand({ type: 'zoom_out' })}
                      className="w-8 h-7 rounded-md bg-white/5 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
                      title={biText(lang, 'ซูมออก (-)', 'Zoom Out (-)')}
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <div className="w-6 h-px bg-white/10 my-0.5" />
                    <button
                      type="button"
                      onClick={() => setAutoFocusSelected((v) => !v)}
                      className={`w-8 h-7 rounded-md flex items-center justify-center cursor-pointer ${
                        autoFocusSelected ? 'bg-[#D4AF37] text-[#050811]' : 'bg-white/5 text-slate-300'
                      }`}
                      title={biText(lang, 'โฟกัสอัตโนมัติเมื่อเลือกที่ดิน', 'Auto-Focus Selected Property')}
                    >
                      <Focus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateSettings({ ...gameSettings, cameraAutoFollow: !gameSettings.cameraAutoFollow })
                      }
                      className={`w-8 py-1 rounded-md text-[10px] font-extrabold cursor-pointer ${
                        gameSettings.cameraAutoFollow !== false
                          ? 'bg-[#00E5FF] text-[#050811]'
                          : 'bg-white/5 text-slate-300'
                      }`}
                      title={biText(lang, 'ติดตามผู้เล่นที่กำลังเดินอัตโนมัติ', 'Auto-Follow Active Player')}
                    >
                      {biText(lang, 'ตาม', 'Auto')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateSettings({ ...gameSettings, cameraLocked: !gameSettings.cameraLocked })}
                      className={`w-8 h-7 rounded-md flex items-center justify-center cursor-pointer ${
                        gameSettings.cameraLocked ? 'bg-amber-500 text-[#050811]' : 'bg-white/5 text-slate-200'
                      }`}
                      title={gameSettings.cameraLocked ? biText(lang, 'ปลดล็อกกล้อง', 'Unlock Camera') : biText(lang, 'ล็อกกล้อง', 'Lock Camera')}
                    >
                      {gameSettings.cameraLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                )}

                {/* Bottom Toggle Pill + 4-Color Neon Ownership Legend */}
                <div className="flex items-center gap-2 bg-[#060A14]/95 border border-[#00E5FF]/35 rounded-xl px-2 py-1.5 shadow-xl">
                  <button
                    type="button"
                    onClick={() => setCameraRailOpen((v) => !v)}
                    className="flex items-center gap-1 text-[11px] font-extrabold text-[#00E5FF] hover:text-[#FFD166] transition-colors whitespace-nowrap cursor-pointer"
                    title={
                      cameraRailOpen
                        ? biText(lang, 'ซ่อนแถบกล้อง 360° แนวตั้ง', 'Hide Vertical 360° Camera Rail')
                        : biText(lang, 'เปิดแถบกล้อง 360° แนวตั้ง', 'Show Vertical 360° Camera Rail')
                    }
                  >
                    <Compass className="w-3.5 h-3.5 shrink-0" />
                    <span>360°</span>
                    {cameraRailOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                  </button>

                  <div className="hidden xl:flex items-center gap-2 pl-2 border-l border-white/15 text-[10px] font-bold">
                    {(['owned_mine', 'available', 'owned_rival', 'auction'] as const).map((statusKey) => {
                      const v = PARCEL_STATUS_VISUALS[statusKey];
                      return (
                        <span key={statusKey} className="inline-flex items-center gap-1 text-slate-200 whitespace-nowrap">
                          <span
                            className="w-2.5 h-2.5 rounded-[2px] shrink-0 ring-1 ring-white/25"
                            style={{ backgroundColor: v.hex }}
                          />
                          <span>
                            {lang === 'en'
                              ? v.labelEn.split(' ')[0]
                              : statusKey === 'owned_mine'
                              ? 'ของฉัน'
                              : statusKey === 'available'
                              ? 'ว่าง'
                              : statusKey === 'owned_rival'
                              ? 'คู่แข่ง'
                              : 'ประมูล'}
                          </span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>
              )}

              {/* การ์ดประมูลสด (มุมซ้ายล่างเหนือแถบกล้อง) */}
              {matchState.activeAuction && matchState.activeAuction.status === 'active' && (
                <div className="absolute bottom-24 left-3 z-20 w-64 bg-[#080E1D] border-2 border-[#D4AF37] rounded-xl p-3 space-y-2 shadow-2xl">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#FCE38A] flex items-center gap-1.5">
                      <Gavel className="w-3.5 h-3.5" /> การประมูลสด
                    </span>
                    <span className="font-mono tabular-nums text-white font-bold">
                      {Math.max(0, Math.ceil((matchState.activeAuction.endsAt - Date.now()) / 1000))} วิ
                    </span>
                  </div>
                  <div className="text-sm font-bold text-white truncate">{matchState.activeAuction.assetName}</div>
                  <div className="text-xs text-slate-300 tabular-nums">
                    ราคาปัจจุบัน: <strong className="text-[#FDE047]">{formatCurrency(matchState.activeAuction.currentBid)}</strong>{' '}
                    ({matchState.activeAuction.highestBidderName || 'ราคาเริ่มต้น'})
                  </div>
                  {me && !me.isBankrupt && matchState.activeAuction.sellerId !== me.id && (() => {
                    const nextBid = matchState.activeAuction!.highestBidderId
                      ? matchState.activeAuction!.currentBid + 15_000
                      : matchState.activeAuction!.startingBid;
                    const canBid = me.cash >= nextBid;
                    return (
                      <button
                        disabled={!canBid}
                        onClick={() => sendAction('game:place_bid', { amount: nextBid })}
                        className="w-full py-1.5 text-xs font-extrabold bg-gradient-to-r from-[#FDE047] to-[#D4AF37] text-[#050810] rounded-lg hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                      >
                        {canBid ? `เสนอราคาประมูล (${formatCurrency(nextBid)})` : `เงินสดไม่พอ (${formatCurrency(nextBid)})`}
                      </button>
                    );
                  })()}
                </div>
              )}

              {/* ป้ายวงล้อแห่งโชคลาภ / การ์ดเหตุการณ์ธุรกิจ */}
              {(matchState.activeWheelResult || matchState.activeEventCard) && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 max-w-md w-[90vw] bg-[#0F1E3A] border border-[#D4AF37] rounded-xl px-4 py-3 shadow-xl">
                  {matchState.activeWheelResult && (
                    <div>
                      <div className="text-[11px] font-semibold text-[#F5C84C] flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" /> วงล้อแห่งโชคลาภ
                      </div>
                      <div className="text-sm font-bold text-white mt-0.5">
                        {matchState.activeWheelResult.reward.label}
                      </div>
                      <div className="text-xs text-slate-300 mt-0.5">
                        {matchState.activeWheelResult.reward.description}
                      </div>
                    </div>
                  )}
                  {matchState.activeEventCard && (
                    <div>
                      <div className="text-[11px] font-semibold text-sky-400">
                        การ์ดเหตุการณ์ธุรกิจ · {EVENT_CATEGORY_LABELS[matchState.activeEventCard.card.category] || matchState.activeEventCard.card.category}
                      </div>
                      <div className="text-sm font-bold text-white mt-0.5">
                        {matchState.activeEventCard.card.title}
                      </div>
                      <div className="text-xs text-slate-300 mt-0.5">
                        {matchState.activeEventCard.card.description}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ลิ้นชักแชทและฟีดข่าวสารแบบพับได้ */}
              {chatOpen && (
                <div className="absolute bottom-24 left-3 z-20 w-80 bg-[#0A1326]/95 border border-slate-700 rounded-xl flex flex-col overflow-hidden shadow-xl">
                  <div className="px-3 py-2 bg-[#101C36] border-b border-slate-800 flex items-center justify-between text-xs font-semibold text-white">
                    <span>ฟีดเหตุการณ์และแชทห้อง</span>
                    <button onClick={() => setChatOpen(false)} className="text-slate-400 hover:text-white">
                      ซ่อน
                    </button>
                  </div>
                  <div className="h-56 overflow-y-auto p-3 space-y-2 text-xs">
                    {matchState.chat.slice(-25).map((m) =>
                      m.senderBadge ? (
                        <MessageFrameRenderer
                          key={m.id}
                          config={m.senderBadge.messageFrameConfig}
                          senderName={m.senderName}
                          senderTitle={m.senderBadge.titleNameTh}
                          senderRankIcon={m.senderBadge.rankIcon}
                          senderLevel={m.senderBadge.level}
                          message={m.text}
                          compact
                          onSenderClick={() =>
                            setProfilePreviewTarget({
                              playerKey: m.senderBadge?.playerKey || null,
                              badge: m.senderBadge || null,
                              name: m.senderName,
                              isAI: false,
                            })
                          }
                        />
                      ) : (
                        <div key={m.id}>
                          <span className="font-semibold" style={{ color: m.senderColor }}>
                            {m.senderName}:{' '}
                          </span>
                          <span className="text-slate-200">{m.text}</span>
                        </div>
                      )
                    )}
                  </div>
                  <div className="px-2 py-1.5 border-t border-slate-800 flex flex-wrap gap-1">
                    {['เล่นดีมาก!', 'ดีลสุดคุ้ม!', 'พุ่งทะยาน!', 'มาแลกเปลี่ยนกัน'].map((em) => (
                      <button
                        key={em}
                        onClick={() => sendAction('game:chat', { text: em })}
                        className="px-2 py-1 text-[10px] bg-[#162544] text-slate-300 hover:text-white rounded"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!chatInput.trim()) return;
                      sendAction('game:chat', { text: chatInput });
                      setChatInput('');
                    }}
                    className="p-2 border-t border-slate-800 flex gap-2"
                  >
                    <input
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="พิมพ์ข้อความในห้อง..."
                      className="flex-1 px-2.5 py-1.5 text-xs bg-[#070E1B] border border-slate-700 rounded-lg text-white"
                    />
                    <button
                      type="submit"
                      className="p-1.5 bg-[#D4AF37] text-[#070E1B] rounded-lg"
                      title="ส่งข้อความ"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>
              )}

              {/* แถบควบคุมหลักด้านล่างแบบพับได้ (กระชับ สมดุล ไม่บังกระดาน 3D) */}
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[92vw]">
                <button
                  onClick={() => setDockCollapsed((c) => !c)}
                  className="px-2.5 py-0.5 mb-1 text-[10px] font-semibold bg-[#070C17]/95 border border-slate-700 text-slate-300 hover:text-[#FCE38A] rounded-md flex items-center gap-1 cursor-pointer"
                >
                  {dockCollapsed ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  {dockCollapsed ? 'แสดงแถบควบคุม (H)' : 'ซ่อน (H)'}
                </button>

                {!dockCollapsed && (
                  <div className="bg-[#060A14]/95 border border-[#00E5FF]/45 rounded-2xl px-3.5 py-2 flex flex-wrap items-center justify-center gap-2 shadow-2xl">
                    {/* ผลทอยลูกเต๋า 2D6 ล่าสุด */}
                    <div className="flex items-center gap-2 pr-2.5 border-r border-slate-700">
                      <span className="text-[11px] font-bold text-slate-400">2D6</span>
                      <span className="font-mono font-extrabold text-sm text-[#FDE047] tabular-nums">
                        {matchState.lastDice
                          ? `${matchState.lastDice[0]} + ${matchState.lastDice[1]} = ${matchState.lastDice[0] + matchState.lastDice[1]}`
                          : biText(lang, 'พร้อมทอย', 'Ready')}
                      </span>
                    </div>

                    {/* ปุ่มควบคุมตาเดินหลัก */}
                    {isMyTurn ? (
                      <>
                        {matchState.turnPhase === 'awaiting_roll' ? (
                          <button
                            onClick={handleRollDice}
                            disabled={isMovementBusy}
                            className="px-4 py-2 text-xs sm:text-sm font-extrabold bg-gradient-to-r from-[#FDE047] via-[#E5B84B] to-[#C69222] text-[#050810] hover:brightness-110 disabled:opacity-55 disabled:cursor-not-allowed rounded-xl flex items-center gap-2 transition whitespace-nowrap cursor-pointer shadow-lg"
                          >
                            <Dices className="w-4 h-4" />
                            {isMovementBusy
                              ? biText(lang, 'กำลังเดิน...', 'Moving...')
                              : biText(lang, 'ทอยลูกเต๋า 2D6 (Space)', 'Roll 2D6 (Space)')}
                          </button>
                        ) : (
                          <>
                            {canBuyCurrentTile && me && (
                              <button
                                onClick={() => sendAction('game:buy_property', { tileIndex: me.position })}
                                disabled={isMovementBusy}
                                className="px-4 py-2 text-xs sm:text-sm font-extrabold bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#050810] rounded-xl whitespace-nowrap cursor-pointer"
                              >
                                {biText(lang, 'ซื้อ', 'Buy')} {matchState.tiles[me.position].name} (
                                {formatCurrency(matchState.tiles[me.position].purchasePrice)})
                              </button>
                            )}
                            {me &&
                              matchState.tiles[me.position]?.tileType === 'property' &&
                              matchState.tiles[me.position]?.ownerId === null &&
                              me.cash < matchState.tiles[me.position].purchasePrice && (
                                <button
                                  onClick={() => {
                                    setSuggestedLoanGap(matchState.tiles[me.position].purchasePrice - me.cash);
                                    setBiInitialSubTab('banking');
                                    setGameTab('bi');
                                  }}
                                  className="px-3.5 py-2 text-xs sm:text-sm font-extrabold bg-amber-400 hover:bg-amber-300 text-[#050810] rounded-xl whitespace-nowrap cursor-pointer"
                                >
                                  {biText(lang, 'กู้ฉุกเฉินเพื่อซื้อ', 'Emergency Loan')}
                                </button>
                              )}
                            <button
                              onClick={() => sendAction('game:end_turn')}
                              disabled={isMovementBusy}
                              className="px-4 py-2 text-xs sm:text-sm font-extrabold bg-[#1D4ED8] hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl whitespace-nowrap cursor-pointer"
                            >
                              {biText(lang, 'จบตาเดิน', 'End Turn')}
                            </button>
                          </>
                        )}
                      </>
                    ) : (
                      <div className="px-3 py-1.5 text-xs sm:text-sm font-semibold text-slate-200 whitespace-nowrap">
                        {isSpectator
                          ? biText(lang, 'โหมดผู้ชม', 'Spectating')
                          : matchState.phase === 'finished'
                          ? biText(lang, 'จบการแข่งขันแล้ว', 'Match Complete')
                          : `${biText(lang, 'รอตาของ', 'Waiting:')} ${activePlayer?.name || '...'}...`}
                      </div>
                    )}

                    {/* มุมมองกล้อง กลางวัน/อาทิตย์ตก/กลางคืน สภาพอากาศ และแชท */}
                    <div className="flex items-center gap-1 pl-2.5 border-l border-slate-700">
                      {(['overview', 'land_inspect', 'street_level', 'focus_active'] as const).map((preset) => (
                        <button
                          key={preset}
                          onClick={() => {
                            setCameraPreset(preset);
                            if (preset === 'land_inspect') {
                              const idx = selectedTileIndex ?? me?.position ?? 0;
                              issueCameraCommand({ type: 'land_inspect', tileIndex: idx });
                            } else if (preset === 'street_level') {
                              const idx = selectedTileIndex ?? me?.position ?? 0;
                              issueCameraCommand({ type: 'street_level', tileIndex: idx });
                            }
                          }}
                          className={`px-2 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                            cameraPreset === preset
                              ? 'bg-[#172C54] text-[#FCE38A] border border-[#D4AF37]/40'
                              : 'text-slate-300 hover:text-white hover:bg-white/5'
                          }`}
                        >
                          {preset === 'overview'
                            ? biText(lang, 'มุมเมือง', 'Overview')
                            : preset === 'land_inspect'
                            ? biText(lang, 'ตรวจที่ดิน', 'Inspect')
                            : preset === 'street_level'
                            ? biText(lang, 'ระดับถนน', 'Street')
                            : biText(lang, 'ตามตัวละคร', 'Follow')}
                        </button>
                      ))}

                      {/* 60-Lot Property Inspection Mode Toggle */}
                      <button
                        type="button"
                        onClick={() => setInspectionMode((v) => !v)}
                        className={`px-2 py-1.5 text-xs font-extrabold rounded-lg flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer ${
                          inspectionMode
                            ? 'bg-[#00E5FF] text-[#050811]'
                            : 'bg-[#0D1629] text-slate-200 hover:text-white border border-white/10'
                        }`}
                        title={biText(lang, 'โหมดส่องโฉนดทั้ง 60 แปลง (ปุ่ม I)', '60-Lot Inspection Mode (I)')}
                      >
                        <Layers className="w-3.5 h-3.5 shrink-0" />
                        <span className="hidden sm:inline">{biText(lang, 'ส่อง 60 โฉนด', '60 Lots')}</span>
                      </button>

                      {/* Day / Sunset / Night + Auto 15m/15m Real-Time Cycle */}
                      <div className="flex items-center bg-[#0D1629] rounded-lg p-0.5 border border-white/10 ml-0.5">
                        {([
                          { id: 'day', icon: Sun, title: biText(lang, 'กลางวัน (15 นาที)', 'Day (15m)') },
                          { id: 'sunset', icon: Sunset, title: biText(lang, 'พระอาทิตย์ตก / ยามเย็น', 'Sunset / Dusk') },
                          { id: 'night', icon: Moon, title: biText(lang, 'กลางคืนนีออน (15 นาที)', 'Neon Night (15m)') },
                        ] as const).map(({ id, icon: Icon, title }) => (
                          <button
                            key={id}
                            onClick={() => {
                              setAutoDayNight(false);
                              setTimeOfDay(id);
                              setCycleElapsedSec(id === 'day' ? 0 : id === 'sunset' ? 840 : 900);
                            }}
                            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                              timeOfDay === id
                                ? 'bg-[#D4AF37] text-[#050810]'
                                : 'text-slate-300 hover:text-white'
                            }`}
                            title={title}
                          >
                            <Icon className="w-3.5 h-3.5" />
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setAutoDayNight((v) => !v)}
                          className={`px-1.5 py-1 rounded-md transition-colors cursor-pointer flex items-center gap-1 text-[11px] font-mono font-bold ${
                            autoDayNight
                              ? 'bg-[#00E5FF] text-[#050811]'
                              : 'text-slate-400 hover:text-white'
                          }`}
                          title={biText(
                            lang,
                            'ระบบกลางวัน 15 นาที / กลางคืน 15 นาที อัตโนมัติ',
                            'Auto 15-min Day / 15-min Night Cycle'
                          )}
                        >
                          <RefreshCw className="w-3 h-3 shrink-0" />
                          <span className="hidden md:inline">
                            {autoDayNight ? cycleClockText : '15m'}
                          </span>
                        </button>
                      </div>

                      {/* Weather Toggle: Clear -> Rain -> Fog */}
                      <button
                        onClick={() =>
                          setWeather((w) => (w === 'clear' ? 'rain' : w === 'rain' ? 'fog' : 'clear'))
                        }
                        className={`px-2 py-1.5 text-xs font-bold rounded-lg flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer ${
                          weather === 'clear'
                            ? 'bg-[#13213D] text-slate-200 hover:text-white'
                            : weather === 'rain'
                            ? 'bg-sky-500/25 border border-sky-400/60 text-sky-200'
                            : 'bg-slate-600/40 border border-slate-400/50 text-slate-100'
                        }`}
                        title={biText(lang, 'เปลี่ยนสภาพอากาศ (โปร่งใส / ฝนตก / หมอก)', 'Cycle Weather (Clear / Rain / Fog)')}
                      >
                        {weather === 'rain' ? (
                          <CloudRain className="w-3.5 h-3.5 shrink-0" />
                        ) : weather === 'fog' ? (
                          <CloudFog className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5 shrink-0 text-[#FCE38A]" />
                        )}
                        <span className="hidden sm:inline">
                          {weather === 'rain'
                            ? biText(lang, 'ฝนตก', 'Rain')
                            : weather === 'fog'
                            ? biText(lang, 'หมอก', 'Fog')
                            : biText(lang, 'โปร่ง', 'Clear')}
                        </span>
                      </button>

                      {/* Full-Screen Board Mode Toggle */}
                      <button
                        type="button"
                        onClick={() => setFullscreenBoard((v) => !v)}
                        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                          fullscreenBoard
                            ? 'bg-[#00E5FF] text-[#050811]'
                            : 'text-slate-200 hover:text-white bg-[#13213D]'
                        }`}
                        title={biText(lang, 'โหมดกระดานเต็มจอ (ปุ่ม V)', 'Full-Screen Board Mode (V)')}
                      >
                        {fullscreenBoard ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                      </button>

                      <button
                        onClick={() => setChatOpen((o) => !o)}
                        className="p-1.5 text-slate-200 hover:text-white bg-[#13213D] rounded-lg cursor-pointer"
                        title={biText(lang, 'เปิด/ปิดแชทห้อง', 'Toggle Chat')}
                      >
                        <MessageSquare className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
              </div>

              {/* Docked Corporate Property Management Dashboard (Right Column — Zero Overlap on Eastern Slots) */}
              {!fullscreenBoard && (
                <RightCornerMiniPanel
                  docked
                  state={matchState}
                  me={me}
                  lang={lang}
                  selectedTileIndex={selectedTileIndex}
                  activeTab={rightMiniTab}
                  collapsed={rightMiniCollapsed}
                  recentlyUpgradedTileIndex={upgradeBanner ? upgradeBanner.tileIndex : null}
                  onChangeTab={setRightMiniTab}
                  onToggleCollapsed={() => setRightMiniCollapsed((c) => !c)}
                  onSelectTile={(idx) => setSelectedTileIndex(idx)}
                  onFocusTile={(idx) => {
                    setSelectedTileIndex(idx);
                    setCameraPreset('land_inspect');
                    issueCameraCommand({ type: 'land_inspect', tileIndex: idx });
                  }}
                  onStreetViewTile={(idx) => {
                    setSelectedTileIndex(idx);
                    setCameraPreset('street_level');
                    issueCameraCommand({ type: 'street_level', tileIndex: idx });
                  }}
                  onOpenFullDeed={(idx) => setDeedModalTileIndex(idx)}
                  onAction={sendAction}
                  onOpenBankingWithLoan={(gap) => {
                    setSuggestedLoanGap(gap);
                    setBiInitialSubTab('banking');
                    setGameTab('bi');
                  }}
                  onOpenTakeover={(companyId) => {
                    setTakeoverCompanyId(companyId);
                    setGameTab('takeover');
                  }}
                  onOpenFullBI={(subTab) => {
                    setBiInitialSubTab(subTab || 'empire');
                    setGameTab('bi');
                  }}
                />
              )}
          </div>

          {gameTab === 'properties' && (
            <div className="w-full h-full p-2 bg-[#060A18]">
              <div className="w-full h-full rounded-2xl overflow-hidden neon-frame-emerald">
                <PropertyManagerPanel
                  state={matchState}
                  me={me}
                  selectedTileIndex={selectedTileIndex}
                  onSelectTile={setSelectedTileIndex}
                  onOpenDeed={(idx) => setDeedModalTileIndex(idx)}
                  onAction={sendAction}
                />
              </div>
            </div>
          )}

          {gameTab === 'business' && (
            <div className="w-full h-full p-2 bg-[#060A18]">
              <div className="w-full h-full rounded-2xl overflow-hidden neon-frame-purple">
                <BusinessManagerPanel
                  state={matchState}
                  me={me}
                  bizThumbs={bizThumbs}
                  onPreviewCategory={(catId) => {
                    setNeonCategoryFocus(catId);
                    setNeonCategoriesOpen(true);
                  }}
                  onAction={sendAction}
                />
              </div>
            </div>
          )}

          {gameTab === 'finance' && (
            <div className="w-full h-full p-2 bg-[#060A18]">
              <div className="w-full h-full rounded-xl overflow-hidden border border-slate-800">
                <FinancialCommandCenter
                  state={matchState}
                  me={me}
                  snapshot={me ? matchState.financialIntelligence?.[me.id] ?? null : null}
                  onAction={sendAction}
                  onSwitchTab={(tab) => setGameTab(tab)}
                  onFocusTile={(idx) => {
                    setSelectedTileIndex(idx);
                    issueCameraCommand({ type: 'focus_property', tileIndex: idx });
                  }}
                />
              </div>
            </div>
          )}

          {gameTab === 'takeover' && me && (
            <div className="w-full h-full p-2 bg-[#060A18]">
              <div className="w-full h-full rounded-2xl overflow-hidden neon-frame-magenta">
                <CorporateTakeoverPanel
                  state={matchState}
                  me={me}
                  lang={lang}
                  initialCompanyId={takeoverCompanyId}
                  onAction={sendAction}
                  onFocusTile={(idx) => {
                    setSelectedTileIndex(idx);
                    setGameTab('board');
                    issueCameraCommand({ type: 'focus_property', tileIndex: idx });
                  }}
                />
              </div>
            </div>
          )}

          {gameTab === 'bi' && me && (
            <div className="w-full h-full p-2 bg-[#060A18]">
              <div className="w-full h-full rounded-2xl overflow-hidden neon-frame-sky">
                <BusinessIntelligencePanel
                  state={matchState}
                  me={me}
                  lang={lang}
                  onAction={sendAction}
                  onNotify={showToast}
                  onRecommendationAction={handleRecommendationAction}
                  initialSubTab={biInitialSubTab}
                  suggestedLoanGap={suggestedLoanGap}
                />
              </div>
            </div>
          )}

          {/* หน้าต่างยืนยันการออกจากเกม / ยอมแพ้ / ล้มละลาย */}
          {matchExitModal && (
            <div className="fixed inset-0 z-50 bg-[#050817]/90 flex items-center justify-center p-4">
              <div className="w-full max-w-md bg-[#0B122B] neon-frame-rose rounded-2xl p-6 space-y-5 shadow-2xl animate-neon-popup">
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-xl bg-rose-500/20 border border-rose-400/50 flex items-center justify-center shrink-0">
                    {matchExitModal === 'surrender' ? (
                      <Skull className="w-6 h-6 text-rose-400" />
                    ) : (
                      <LogOut className="w-6 h-6 text-[#FF5CD6]" />
                    )}
                  </div>
                  <div>
                    <h3 className="text-xl font-display font-extrabold text-white">
                      {matchExitModal === 'surrender'
                        ? biText(lang, 'ยืนยันการยอมแพ้และประกาศล้มละลาย', 'Confirm Surrender & Bankruptcy')
                        : biText(lang, 'ออกจากห้องเกมกลับหน้าหลัก?', 'Leave Match to Main Menu?')}
                    </h3>
                    <p className="text-sm text-slate-300 mt-1 leading-relaxed">
                      {matchExitModal === 'surrender'
                        ? biText(
                            lang,
                            'โฉนดที่ดิน กิจการ และสินทรัพย์ทั้งหมดของคุณจะถูกคืนเข้าสู่คลังมหานคร และคุณจะยุติบทบาทในแมตช์นี้ทันที',
                            'All of your deeds, businesses, and assets will be liquidated and your participation in this match will end immediately.'
                          )
                        : biText(
                            lang,
                            'คุณสามารถกลับเข้าห้องนี้ได้อีกครั้งผ่านรายการห้องออนไลน์ (อายุห้อง 24 ชั่วโมง) หรือบันทึกเกมก่อนออก',
                            'You can reconnect later from Online Rooms (24h lifetime) or quick-save before leaving.'
                          )}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setMatchExitModal(null)}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-[#142042] border border-slate-600 text-slate-100 font-bold text-sm hover:border-white/40 cursor-pointer"
                  >
                    {biText(lang, 'ยกเลิก เล่นต่อ', 'Cancel & Resume')}
                  </button>
                  {matchExitModal === 'leave' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          handleSaveMatchCloud();
                          setMatchExitModal(null);
                          leaveMatch();
                        }}
                        className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#00F5FF] to-[#176BFF] text-[#041024] font-extrabold text-sm cursor-pointer"
                      >
                        {biText(lang, 'บันทึกแล้วออก', 'Save & Leave')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMatchExitModal(null);
                          leaveMatch();
                        }}
                        className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-sm cursor-pointer"
                      >
                        {biText(lang, 'ออกเกมทันที', 'Leave Now')}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        sendAction('game:declare_bankruptcy', { voluntary: true });
                        setMatchExitModal(null);
                        showToast('ประกาศยอมแพ้และล้มละลายเรียบร้อยแล้ว');
                      }}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 hover:brightness-110 text-white font-extrabold text-sm cursor-pointer shadow-[0_0_18px_rgba(244,63,94,0.45)]"
                    >
                      {biText(lang, 'ยืนยัน ยอมแพ้ / ล้มละลาย', 'Confirm Surrender / Bankrupt')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* หน้าต่างสรุปผลชัยชนะและรายงานการเงินครบวงจรเมื่อจบแมตช์ */}
          {matchState.phase === 'finished' && (
            <div className="absolute inset-0 z-40 bg-[#050A14]/88 flex items-center justify-center p-4">
              <div className="max-w-2xl w-full bg-[#0C162A] border-2 border-[#D4AF37] rounded-2xl p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto">
                <div className="text-center">
                  <Trophy className="w-12 h-12 text-[#F5C84C] mx-auto mb-2" />
                  <h2 className="text-2xl font-display font-extrabold text-white">
                    {biText(lang, 'สรุปผลการแข่งขันและงบดุลเจ้าสัว', 'Final Match Financial Breakdown')}
                  </h2>
                  <p className="text-sm text-slate-300 mt-1">
                    {biText(
                      lang,
                      `อันดับทรัพย์สินสุทธิอย่างเป็นทางการหลังจบ ${matchState.round} รอบ · ขายทรัพย์สิน ${(matchState.liquidationRecords || []).length} ครั้ง · ล้มละลาย ${(matchState.bankruptcyRecords || []).length} ราย`,
                      `Official standings after ${matchState.round} rounds · ${(matchState.liquidationRecords || []).length} liquidations · ${(matchState.bankruptcyRecords || []).length} bankruptcies`
                    )}
                  </p>
                </div>

                <div className="divide-y divide-slate-800 border-y border-slate-800">
                  {sortedRankings.map((p, idx) => {
                    const rankMeta = RANK_BADGE_META[p.rankTier || 'bronze'];
                    const propCnt = matchState.tiles.filter((t) => t.ownerId === p.id).length;
                    const debt = p.loans.reduce((s, l) => s + l.remainingBalance, 0);
                    return (
                      <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                        <div className="flex items-center gap-2.5">
                          <span className="font-number font-bold text-[#F5C84C] w-6">#{idx + 1}</span>
                          <span className="w-3.5 h-3.5 rounded-sm shrink-0" style={{ backgroundColor: p.color }} />
                          <span className="font-bold text-white">{p.name}</span>
                          <span className="text-xs font-bold" style={{ color: rankMeta.color }}>
                            {rankMeta.icon} {rankMeta.labelTh}
                          </span>
                          {p.isBankrupt && <span className="text-xs text-rose-400 font-bold">(ล้มละลาย)</span>}
                        </div>
                        <div className="flex items-center gap-4 text-xs font-number text-slate-300">
                          <span>โฉนด {propCnt}</span>
                          <span>เงินสด {formatCurrency(p.cash)}</span>
                          <span>หนี้ {formatCurrency(debt)}</span>
                          <span className="text-sm font-extrabold text-white">{formatExactCurrency(p.netWorth)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={handleSaveMatchCloud}
                    className="flex-1 py-3 text-sm font-bold bg-[#162544] border border-slate-700 text-white rounded-xl hover:border-[#D4AF37] cursor-pointer"
                  >
                    {biText(lang, 'บันทึกผลลงคลัง', 'Save Match Result')}
                  </button>
                  <button
                    onClick={leaveMatch}
                    className="flex-1 py-3 text-sm font-extrabold bg-[#D4AF37] text-[#070E1B] rounded-xl hover:bg-[#E5C158] cursor-pointer"
                  >
                    {biText(lang, 'กลับสู่หน้าหลัก', 'Return to Main Menu')}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Shared Futuristic Neon Hub Modals inside Live Game */}
        <NeonToastOverlay />
        <AnnouncementDetailModal
          open={neonAnnOpen}
          announcements={neonAnnouncements}
          onClose={() => setNeonAnnOpen(false)}
          onCtaAction={handleAnnouncementCta}
        />
        <EventDetailModal
          open={neonEventsOpen}
          events={neonEvents}
          joinedEventIds={neonProfile?.joinedEventIds || []}
          joiningId={joiningEventId}
          onJoinEvent={handleJoinNeonEvent}
          onClose={() => setNeonEventsOpen(false)}
        />
        <LuckyWheelModal
          open={neonWheelOpen}
          playerKey={neonPlayerKey}
          profile={neonProfile}
          cooldownMs={neonCooldownMs}
          dailyFreeSpinsLimit={neonDailyLimit}
          activeRoomCode={matchState.roomCode}
          activePlayerId={myPlayerId}
          onProfileUpdated={setNeonProfile}
          onClose={() => setNeonWheelOpen(false)}
        />
        <BusinessCategoryShowcaseModal
          open={neonCategoriesOpen}
          initialCategoryId={neonCategoryFocus}
          onClose={() => setNeonCategoriesOpen(false)}
          onSelectForGame={() => {
            setNeonCategoriesOpen(false);
            setGameTab('business');
          }}
        />
        <DiceCollectionModal
          open={neonDiceOpen}
          playerKey={neonPlayerKey}
          profile={neonProfile}
          equippedDiceId={equippedDiceId}
          diceThumbs={diceThumbs}
          onProfileUpdated={setNeonProfile}
          onDiceEquipped={handleDiceEquipped}
          onClose={() => setNeonDiceOpen(false)}
        />

        {/* Dynamic Lucky Events (6 Board Tiles), Floating Sealed-Bid Auction (Every 5 Rounds), Other Player Profile & AAA VFX */}
        <LuckyEventModal
          pendingEvent={matchState.pendingLuckyEvent || null}
          lastResult={
            matchState.lastLuckyEventResult &&
            matchState.lastLuckyEventResult.id !== dismissedLuckyResultId
              ? matchState.lastLuckyEventResult
              : null
          }
          history={matchState.luckyRewardHistory || []}
          myPlayerId={myPlayerId}
          myCash={me?.cash ?? 0}
          onPlay={() => sendAction('game:lucky_play')}
          onSkip={() => sendAction('game:lucky_skip')}
          onDismissResult={() => {
            if (matchState.lastLuckyEventResult?.id) {
              setDismissedLuckyResultId(matchState.lastLuckyEventResult.id);
            }
          }}
        />
        <DynamicAuctionModal
          auction={matchState.dynamicAuction || null}
          myPlayerId={myPlayerId}
          myCash={me?.cash ?? 0}
          onSubmitBid={(bidAmount) => sendAction('game:dynamic_auction_bid', { bidAmount })}
          onPass={() => sendAction('game:dynamic_auction_pass')}
        />
        <OtherPlayerProfileModal
          open={Boolean(profilePreviewTarget)}
          onClose={() => setProfilePreviewTarget(null)}
          playerKey={profilePreviewTarget?.playerKey}
          fallbackBadge={profilePreviewTarget?.badge}
          fallbackName={profilePreviewTarget?.name}
          isAI={profilePreviewTarget?.isAI}
        />
        <RewardVfxCanvas
          mode={vfxMode}
          triggerKey={vfxTriggerKey}
          onComplete={() => setVfxMode('none')}
        />
        <LivingEmpireHubModal
          isOpen={livingEmpireOpen}
          onClose={() => setLivingEmpireOpen(false)}
          playerId={user?.uid || neonPlayerKey}
          displayName={displayName}
          initialTab={livingEmpireTab}
          onSyncCloudBackup={
            user ? async (backup) => savePersistentEmpireToCloud(user, backup) : undefined
          }
          onLoadCloudBackup={
            user
              ? async () => (await loadPersistentEmpireFromCloud(user)) as EmpireBackupPayload | null
              : undefined
          }
        />
      </div>
    );
  }

  // ======================================================
  // หน้าเมนูหลักระดับมืออาชีพ (+25% ใหญ่คมชัด + Continue / Load / 3D Character / Settings)
  // ======================================================
  const latestLocalSave = localSaves[0] || null;

  return (
    <div className="min-h-screen neon-bg-stage text-[#F4F7FB] flex flex-col relative overflow-x-hidden">
      {/* พื้นหลังเคลื่อนไหวแนวธุรกิจการเงิน (กราฟแท่งเทียน + เส้นแนวโน้มนีออน + เส้นขอบฟ้ามหานคร) */}
      <BusinessMotionBackground intensity="normal" />

      {showLoading && (
        <LoadingScreen
          lang={lang}
          statusText={loadingStatus}
          durationMs={1350}
          onComplete={() => setShowLoading(false)}
        />
      )}
      {characterHubOpen && (
        <CharacterHubPanel
          wardrobe={wardrobe}
          onUpdateWardrobe={handleUpdateWardrobe}
          onSyncAvatarToMatch={handleSyncAvatarToMatch}
          onNotify={showToast}
          onClose={() => setCharacterHubOpen(false)}
          lang={lang}
          playerStats={playerCollectionStats}
        />
      )}
      {settingsOpen && (
        <SettingsModal
          settings={gameSettings}
          onUpdate={handleUpdateSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {/* Multi-Slot Save & Load Modal */}
      {loadModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#050C1B]/95 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[85vh] bg-[#0B152B] neon-frame-sky rounded-2xl shadow-2xl flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-[#00F5FF]/25 bg-[#081022] flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-extrabold neon-text-cyan">
                  {biText(lang, 'คลังบันทึกและกู้คืนแมตช์ (Multi-Slot Save Manager)', 'Load Saved Game Slots')}
                </h2>
                <p className="text-sm text-slate-300">
                  {biText(lang, 'เลือกสล็อตบันทึกในเครื่อง หรือเปิดคลังคลาวด์เพื่อกู้คืนแมตช์ของคุณได้ทันที', 'Resume from local auto/manual save slots or open Cloud Saves')}
                </p>
              </div>
              <button
                onClick={() => setLoadModalOpen(false)}
                className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/15 flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-3">
              {localSaves.length === 0 ? (
                <div className="p-8 rounded-xl bg-[#0F1E3C] text-center text-slate-300 text-base">
                  {biText(lang, 'ยังไม่มีสล็อตบันทึกในเครื่อง ระบบจะบันทึกอัตโนมัติเมื่อเล่นจบแต่ละรอบ', 'No local save slots yet. Games auto-save every round!')}
                </div>
              ) : (
                localSaves.map((slot) => (
                  <div
                    key={slot.slotId}
                    className="p-4 rounded-xl bg-[#0F1E3C] border border-sky-400/30 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div>
                      <div className="text-base font-bold text-white flex items-center gap-2">
                        <span>{slot.slotName}</span>
                        <span className="font-mono text-xs text-[#FFD700]">{slot.roomCode}</span>
                      </div>
                      <div className="text-sm text-slate-300 mt-0.5 tabular-nums">
                        {biText(lang, 'รอบ', 'Round')} {slot.round}/{slot.maxRounds} · {slot.playerCount}{' '}
                        {biText(lang, 'ผู้เล่น', 'Players')} · {biText(lang, 'ทรัพย์สินสุทธิ', 'Net Worth')}{' '}
                        <strong className="text-emerald-400">{formatCurrency(slot.netWorth)}</strong> ·{' '}
                        {new Date(slot.savedAt).toLocaleString('th-TH')}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleRestoreSnapshot(slot.stateData as unknown as Record<string, unknown>)}
                        className="px-5 py-2.5 rounded-xl neon-btn-gold font-extrabold text-sm cursor-pointer"
                      >
                        {biText(lang, 'โหลดเกมนี้', 'Load Match')}
                      </button>
                      <button
                        onClick={() => setLocalSaves(deleteLocalSaveSlot(slot.slotId))}
                        className="p-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 text-rose-300 cursor-pointer"
                        title={biText(lang, 'ลบสล็อตนี้', 'Delete slot')}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
              <div className="pt-3 border-t border-white/10 flex justify-end">
                <button
                  onClick={() => {
                    setLoadModalOpen(false);
                    setScreen('saves');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-sky-500/20 border border-sky-400/50 hover:bg-sky-500/30 text-sm font-bold text-sky-200 cursor-pointer"
                >
                  {biText(lang, 'เปิดคลังบันทึกและกู้คืนแมตช์แบบเต็ม', 'Open Full Save & Restore Vault')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* แถบชื่อเกมนีออนเปลี่ยนสีเลื่อนด้านบนสุด */}
      <div className="relative z-20 w-full bg-[#060A1E]/95 border-b border-[#00F5FF]/40 overflow-hidden py-1.5">
        <div className="neon-title-marquee flex items-center gap-10 text-sm sm:text-base font-display font-extrabold tracking-wide">
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} className="inline-flex items-center gap-4">
              <span className="neon-title-rainbow text-base sm:text-lg">
                ✦ เจ้าสัวธุรกิจออนไลน์ · BUSINESS TYCOON ONLINE ✦
              </span>
              <span className="text-cyan-200/90 text-xs sm:text-sm font-semibold">
                กระดานมหานคร 60 ช่อง · ศูนย์บริหารกิจการ 15 ประเภท 3D · อันดับเจ้าสัวระดับโลก
              </span>
            </span>
          ))}
        </div>
      </div>

      <header className="relative z-20 px-4 sm:px-6 py-3.5 bg-[#080E24]/92 border-b border-[#00F5FF]/30 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FFD700] via-[#FF28C8] to-[#00F5FF] p-[2px] shadow-[0_0_16px_rgba(0,245,255,0.45)]">
            <div className="w-full h-full rounded-[10px] bg-[#080B20] flex items-center justify-center">
              <Crown className="w-5 h-5 text-[#FFD700]" />
            </div>
          </div>
          <div>
            <div className="text-xl md:text-2xl font-extrabold font-display tracking-tight neon-title-rainbow leading-tight">
              {biText(lang, 'เจ้าสัวธุรกิจออนไลน์', 'Business Tycoon Online')}
            </div>
            <div className="text-[11px] text-cyan-200/80 font-semibold">
              FUTURISTIC 3D REAL ESTATE & EMPIRE SIMULATION
            </div>
          </div>
        </div>

        <nav className="hidden lg:flex items-center gap-5 text-sm xl:text-base font-bold text-slate-200">
          <button
            onClick={() => {
              setLivingEmpireTab('portfolio');
              setLivingEmpireOpen(true);
            }}
            className="text-amber-300 hover:text-amber-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
          >
            <Landmark className="w-4 h-4 text-amber-400" />
            <span>{biText(lang, 'อาณาจักร Living City', 'Living Empire')}</span>
          </button>
          <button onClick={() => setScreen('profile')} className="text-[#00F5FF] hover:text-cyan-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5">
            <Crown className="w-4 h-4 text-[#FFD700]" />
            <span>{biText(lang, 'โปรไฟล์เจ้าสัว', 'Tycoon Profile')}</span>
          </button>
          <button onClick={() => setCharacterHubOpen(true)} className="text-[#FFD700] hover:text-[#FFF3B0] transition-colors whitespace-nowrap shrink-0 cursor-pointer">
            {biText(lang, 'ตัวละคร & ร้านแฟชั่น 3D', '3D Avatar & Shop')}
          </button>
          <button onClick={() => setScreen('saves')} className="hover:text-[#00F5FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer">
            {biText(lang, 'คลังบันทึกแมตช์', 'Save Vault')}
          </button>
          <button onClick={() => setScreen('collection')} className="hover:text-[#FF5CD6] transition-colors whitespace-nowrap shrink-0 cursor-pointer">
            {biText(lang, '50 เหรียญความสำเร็จ', 'Achievements')}
          </button>
          <button onClick={() => setScreen('leaderboard')} className="hover:text-[#FFD700] transition-colors whitespace-nowrap shrink-0 cursor-pointer">
            {biText(lang, 'อันดับเจ้าสัวระดับโลก', 'World Rankings')}
          </button>
          <button onClick={() => setSettingsOpen(true)} className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer">
            {biText(lang, 'ตั้งค่าเกม', 'Settings')}
          </button>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <TopGameProfileCard
            profile={identityProfile}
            badge={identityBadge}
            fallbackName={displayName}
            compact
            onClick={() => setScreen('profile')}
          />
          <button
            onClick={() => setSettingsOpen(true)}
            className="p-2.5 bg-[#101A3B] border border-[#00F5FF]/40 text-cyan-200 hover:border-[#FFD700] rounded-xl cursor-pointer"
            title={biText(lang, 'การตั้งค่าเกม', 'Game Settings')}
          >
            <Settings className="w-5 h-5" />
          </button>
          {user ? (
            <button
              onClick={() => signOutUser()}
              className="px-4 py-2.5 text-sm font-bold bg-[#101A3B] border border-[#A020F0]/55 text-slate-100 rounded-xl hover:border-[#FFD700] flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{displayName}</span>
              <LogOut className="w-4 h-4 text-slate-300" />
            </button>
          ) : (
            <button
              onClick={handleSignIn}
              className="px-4 py-2.5 text-sm font-extrabold neon-btn-gold rounded-xl flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              {biText(lang, 'เข้าสู่ระบบ Google', 'Google Sign-In')}
            </button>
          )}
        </div>
      </header>

      {(toast || errorBanner) && (
        <div className="relative z-20 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-4">
          <div
            className={`px-5 py-3 rounded-xl text-sm font-semibold border ${
              errorBanner
                ? 'bg-rose-950/90 border-rose-500 text-rose-100'
                : 'bg-[#0F1B3D]/95 border-[#00F5FF]/60 text-white'
            }`}
          >
            {errorBanner || toast}
          </div>
        </div>
      )}

      {/* พื้นที่หลักหน้าล็อบบี้: จัดวางเป็นระเบียบ ไม่ทับซ้อน มีกรอบนีออนแยกตามหมวดหมู่ */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-6 neon-panel neon-frame-cyan rounded-2xl p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-3.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#00F5FF]/12 border border-[#00F5FF]/45 text-xs font-bold text-[#00F5FF]">
                {biText(
                  lang,
                  'กระดานมหานคร 60 ช่อง · กล้องอิสระ 360° · ตัวละคร 3 มิติข้อต่อสมจริง',
                  '60-Tile Metropolis · 360° Free Camera · Articulated 3D Characters'
                )}
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold font-display tracking-tight text-white leading-snug">
                {biText(lang, 'สร้างอาณาจักรธุรกิจ ครองมหานคร ก้าวสู่เจ้าสัวระดับโลก', 'Build Your Business Empire. Own The City.')}
              </h1>
              <p className="text-sm sm:text-base text-slate-200/90 leading-relaxed">
                {biText(
                  lang,
                  'บริหารโฉนดที่ดิน 60 ช่อง ศูนย์บริหารกิจการ 15 ประเภท 3 มิติ ระบบหุ้นและธนาคารสินเชื่อ การเทกโอเวอร์องค์กร และมัลติเพลเยอร์เรียลไทม์ 2–10 ผู้เล่น',
                  'Command 60 land deeds, 15 3D supplementary business categories, stock markets, banking, corporate takeovers, and 2–10 player multiplayer.'
                )}
              </p>

              {/* Executive Identity Bar */}
              <div className="p-4 rounded-2xl bg-[#0C162A] border border-white/10 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                <div className="sm:col-span-7 flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#F5C84C] to-[#B45309] text-[#071020] flex items-center justify-center shrink-0 font-display font-black text-lg">
                    <UserIcon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-slate-400">
                      {biText(lang, 'โปรไฟล์ผู้บริหาร', 'Executive Profile')} · Lv.{profile?.level || 1}
                    </div>
                    <input
                      type="text"
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      maxLength={24}
                      placeholder={biText(lang, 'ชื่อผู้บริหารของคุณ', 'Executive Name')}
                      className="w-full bg-transparent text-base font-bold text-white focus:outline-none border-b border-transparent focus:border-[#D4AF37]"
                    />
                  </div>
                </div>
                <div className="sm:col-span-5 flex items-center justify-between sm:justify-end gap-2">
                  <select
                    value={quickDifficulty}
                    onChange={(e) => setQuickDifficulty(e.target.value as AIDifficulty)}
                    className="px-3 py-2 text-sm bg-[#081020] border border-slate-700 rounded-xl text-slate-100 font-semibold"
                  >
                    {(['beginner', 'normal', 'advanced', 'expert', 'tycoon_master'] as const).map((d) => (
                      <option key={d} value={d}>
                        AI: {AI_DIFFICULTY_LABELS[d]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* ชุดปุ่มเมนูหลักครบทุกคำสั่ง (New Game / Continue / Load / Multiplayer / Profile / Collection / Settings / Exit) */}
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  onClick={() =>
                    createAndJoinRoom({
                      matchName: `อาณาจักรของ ${displayName}`,
                      aiCount: 3,
                      aiDifficulty: quickDifficulty,
                      autoStart: true,
                      maxPlayers: 4,
                    })
                  }
                  className="px-6 py-3.5 text-base font-extrabold bg-gradient-to-r from-[#F5C84C] to-[#D4AF37] text-[#070E1B] rounded-xl hover:brightness-110 transition flex items-center justify-center gap-2.5 whitespace-nowrap cursor-pointer shadow-lg"
                >
                  <Dices className="w-5 h-5" />
                  {biText(lang, 'เริ่มเกมใหม่', 'New Game')}
                </button>

                {latestLocalSave ? (
                  <button
                    onClick={() => handleRestoreSnapshot(latestLocalSave.stateData as unknown as Record<string, unknown>)}
                    className="px-6 py-3.5 text-base font-extrabold bg-emerald-500 hover:bg-emerald-400 text-[#070E1B] rounded-xl transition flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                  >
                    <Play className="w-5 h-5" />
                    {biText(lang, `เล่นต่อ (รอบ ${latestLocalSave.round})`, `Continue (R${latestLocalSave.round})`)}
                  </button>
                ) : (
                  <button
                    onClick={() =>
                      createAndJoinRoom({
                        matchName: `ห้องส่วนตัวของ ${displayName}`,
                        aiCount: 0,
                        autoStart: false,
                        maxPlayers: 10,
                      })
                    }
                    className="px-6 py-3.5 text-base font-bold bg-[#13223E] border border-slate-600 text-white rounded-xl hover:border-[#D4AF37] transition flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                  >
                    <Users className="w-5 h-5 text-[#F5C84C]" />
                    {biText(lang, 'มัลติเพลเยอร์ (2–10 คน)', 'Multiplayer (2–10)')}
                  </button>
                )}
              </div>

              {/* Prominent Living Tycoon City Persistent Empire Entry Banner */}
              <button
                type="button"
                onClick={() => {
                  setLivingEmpireTab('portfolio');
                  setLivingEmpireOpen(true);
                }}
                className="w-full px-4 py-3 rounded-xl bg-gradient-to-r from-[#0F1B36] via-[#13254A] to-[#1A1A36] border border-amber-400/50 hover:border-amber-300 text-left flex items-center justify-between gap-3 transition-all cursor-pointer group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-amber-500/15 border border-amber-400/40 flex items-center justify-center shrink-0">
                    <Landmark className="w-5 h-5 text-amber-400" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-amber-200 flex items-center gap-2">
                      <span>{biText(lang, 'Living Tycoon City — อาณาจักรธุรกิจถาวร', 'Living Tycoon City — Persistent Empire')}</span>
                    </div>
                    <div className="text-xs text-slate-300 truncate">
                      {biText(
                        lang,
                        'พอร์ตสินทรัพย์ 10 ประเภท · เส้นทางมหาเศรษฐี · โชว์รูม 3D 360° · มหานคร 6 เขต (เก็บถาวรข้ามรอบเกม)',
                        '10 Persistent Asset Classes · Billionaire Journey · 360° 3D Showcase · 6-District Living City'
                      )}
                    </div>
                  </div>
                </div>
                <ArrowUpRight className="w-5 h-5 text-amber-300 shrink-0 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </button>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {latestLocalSave && (
                  <button
                    onClick={() =>
                      createAndJoinRoom({
                        matchName: `ห้องส่วนตัวของ ${displayName}`,
                        aiCount: 0,
                        autoStart: false,
                        maxPlayers: 10,
                      })
                    }
                    className="px-4 py-2.5 text-sm font-bold bg-[#11203D] border border-slate-700 text-white rounded-xl hover:border-[#D4AF37] transition flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                  >
                    <Users className="w-4 h-4 text-[#F5C84C]" />
                    {biText(lang, 'มัลติเพลเยอร์', 'Multiplayer')}
                  </button>
                )}

                <button
                  onClick={() => setLoadModalOpen(true)}
                  className="px-4 py-2.5 text-sm font-bold bg-[#11203D] border border-slate-700 text-slate-100 rounded-xl hover:border-[#38BDF8] transition flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <FolderOpen className="w-4 h-4 text-[#38BDF8]" />
                  {biText(lang, `โหลดเกม (${localSaves.length})`, `Load (${localSaves.length})`)}
                </button>

                <button
                  onClick={() => setCharacterHubOpen(true)}
                  className="px-4 py-2.5 text-sm font-bold bg-[#142547] border border-[#D4AF37]/40 text-[#F5C84C] rounded-xl hover:bg-[#1C3260] transition flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Shirt className="w-4 h-4" />
                  {biText(lang, 'โปรไฟล์ & 3D', 'Profile & 3D')}
                </button>

                <button
                  onClick={() => setScreen('collection')}
                  className="px-4 py-2.5 text-sm font-bold bg-[#11203D] border border-slate-700 text-slate-100 rounded-xl hover:border-[#F5C84C] transition flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Award className="w-4 h-4 text-[#F5C84C]" />
                  {biText(lang, 'คอลเลกชัน', 'Collection')}
                </button>

                <button
                  onClick={() => setSettingsOpen(true)}
                  className="px-4 py-2.5 text-sm font-bold bg-[#11203D] border border-slate-700 text-slate-100 rounded-xl hover:border-white/40 transition flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Settings className="w-4 h-4 text-slate-300" />
                  {biText(lang, 'ตั้งค่าเกม', 'Settings')}
                </button>

                <button
                  onClick={() => {
                    clearSession();
                    if (user) {
                      void signOutUser();
                      showToast(biText(lang, 'ออกจากระบบบัญชีเรียบร้อยแล้ว', 'Signed out cleanly'));
                    } else {
                      showToast(biText(lang, 'รีเซ็ตเซสชันห้องเรียบร้อยแล้ว', 'Cleared active room session'));
                    }
                  }}
                  className="px-4 py-2.5 text-sm font-bold bg-[#161E31] border border-slate-700 text-slate-300 rounded-xl hover:border-rose-500/60 hover:text-rose-200 transition flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  {user ? biText(lang, 'ออกจากระบบ', 'Exit Account') : biText(lang, 'ออกเซสชัน', 'Exit Session')}
                </button>
              </div>
            </div>
          </div>

          {/* การ์ดภาพมหานคร 2.5D โฉมใหม่พร้อมสลับมุมมองกลางวัน / กลางคืน */}
          <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-[#D4AF37]/40 bg-[#0C162A] min-h-[360px] shadow-2xl">
            <img
              src={
                heroNightPreview
                  ? '/src/assets/images/world_metropolis_night_1797144593955.jpg'
                  : '/src/assets/images/world_metropolis_day_1797144592062.jpg'
              }
              alt="มหานครธุรกิจ 2.5D โฉมใหม่ เจ้าสัวธุรกิจออนไลน์"
              className="w-full h-full object-cover transition-opacity duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#070E1B] via-[#070E1B]/20 to-transparent" />
            <div className="absolute top-4 right-4 flex items-center gap-2">
              <button
                onClick={() => setHeroNightPreview((v) => !v)}
                className="px-3.5 py-2 rounded-xl bg-[#071020]/90 border border-[#D4AF37]/50 text-xs font-bold text-[#F5C84C] hover:bg-[#0F1E3A] flex items-center gap-1.5 cursor-pointer"
              >
                {heroNightPreview ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                {heroNightPreview
                  ? biText(lang, 'ชมฉากกลางวัน', 'Day View')
                  : biText(lang, 'ชมฉากกลางคืน', 'Night View')}
              </button>
            </div>
            <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4">
              <div>
                <div className="text-sm text-[#F5C84C] font-bold">
                  {biText(lang, 'โลกมหานคร 360° โฉมใหม่ · ภูเขา ป่าไม้ น้ำตก ท่าเรือ และย่านธุรกิจ', 'New 360° Living World · Mountains, Forest, Harbor & Skyline')}
                </div>
                <div className="text-lg font-extrabold text-white">
                  {biText(lang, 'กระดานขยาย 150% · 50 แบบสถาปัตยกรรม 3 มิติ · อวตารแฟชั่น', '150% Board Scale · 50 3D Buildings · Customizable Avatars')}
                </div>
              </div>
              <span className="font-mono text-sm font-bold text-[#F5C84C] bg-[#070E1B]/90 px-3.5 py-1.5 rounded-lg border border-[#D4AF37]/50 whitespace-nowrap tabular-nums">
                ฿1,000,000
              </span>
            </div>
          </div>
        </section>

        {/* โหมดการเล่นเพิ่มเติม (แยกกรอบนีออนตามหมวดหมู่) */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-5 bg-[#0A132B]/95 neon-frame-sky rounded-2xl flex flex-col justify-between gap-4">
            <div>
              <div className="text-xs text-[#38BDF8] font-bold">โหมดพัฒนาอิสระ</div>
              <h3 className="text-base font-display font-extrabold text-white mt-1">แซนด์บ็อกซ์สร้างเมือง</h3>
              <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                เริ่มต้นด้วยทุน ฿2.5M ซื้อโฉนดและอัปเกรดตึกระฟ้าได้ทุกแปลง เพื่อทดลองธุรกิจ 15 ประเภทและกลยุทธ์ IPO อย่างอิสระ
              </p>
            </div>
            <button
              onClick={() =>
                createAndJoinRoom({
                  matchName: 'แซนด์บ็อกซ์มหานครธุรกิจ',
                  aiCount: 2,
                  autoStart: true,
                  sandboxMode: true,
                  startingCapital: 2_500_000,
                  maxRounds: 45,
                })
              }
              className="w-full py-2.5 text-xs font-bold bg-[#12254D] border border-[#38BDF8]/55 text-sky-200 rounded-xl hover:bg-[#38BDF8] hover:text-[#041024] transition-colors cursor-pointer"
            >
              เปิดโหมดแซนด์บ็อกซ์
            </button>
          </div>

          <div className="p-5 bg-[#12112B]/95 neon-frame-gold rounded-2xl flex flex-col justify-between gap-4">
            <div>
              <div className="text-xs neon-text-gold font-bold">ศึกชิงความเป็นหนึ่งระดับมหานคร</div>
              <h3 className="text-base font-display font-extrabold text-white mt-1">ทัวร์นาเมนต์เจ้าสัว 10 ผู้เล่น</h3>
              <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                ประชันกลยุทธ์พร้อมกันกับองค์กร AI 9 แห่งหลากหลายสไตล์ ทั้งสายอนุรักษ์นิยม เทคโนโลยี อุตสาหกรรม และอสังหาริมทรัพย์
              </p>
            </div>
            <button
              onClick={() =>
                createAndJoinRoom({
                  matchName: 'ศึกสุดยอดเจ้าสัว 10 ผู้เล่น',
                  aiCount: 9,
                  aiDifficulty: 'expert',
                  autoStart: true,
                  maxPlayers: 10,
                  maxRounds: 35,
                })
              }
              className="w-full py-2.5 text-xs font-bold bg-[#2B200B] border border-[#FFD700]/60 text-[#FFD700] rounded-xl hover:bg-[#FFD700] hover:text-[#080B20] transition-colors cursor-pointer"
            >
              เข้าสู่ศึก 10 ผู้เล่น
            </button>
          </div>

          <div className="p-5 bg-[#0A1B26]/95 neon-frame-emerald rounded-2xl flex flex-col justify-between gap-4">
            <div>
              <div className="text-xs neon-text-emerald font-bold">เข้าร่วมด้วยรหัสห้อง</div>
              <h3 className="text-base font-display font-extrabold text-white mt-1">เข้าร่วมหรือเข้าชมแมตช์</h3>
              <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                กรอกรหัสห้อง 6 ตัวอักษรจากเพื่อนเพื่อเข้าร่วมล็อบบี้ กลับเข้าที่นั่งเดิม หรือรับชมการแข่งขันแบบเรียลไทม์
              </p>
            </div>
            <div className="flex gap-2">
              <input
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                maxLength={8}
                placeholder="รหัสห้อง"
                className="flex-1 px-3 py-2 text-xs font-mono bg-[#070E1B] border border-emerald-500/45 rounded-xl text-white uppercase"
              />
              <button
                onClick={() => joinExistingRoom(joinCodeInput, false)}
                className="px-4 py-2 text-xs font-extrabold bg-emerald-400 text-[#041024] rounded-xl hover:bg-emerald-300 whitespace-nowrap cursor-pointer"
              >
                เข้าร่วม
              </button>
            </div>
          </div>
        </section>

        {/* กิจกรรมพิเศษ “ลุ้นรับรางวัลใหญ่” + วงล้อเสี่ยงโชค + ลูกเต๋า 15 แบบ สุดว้าว! (จัดวางบนหมวดห้องออนไลน์ที่กำลังเปิดอยู่) */}
        <NeonHubShowcase
          profile={neonProfile}
          announcements={neonAnnouncements}
          events={neonEvents}
          dailyFreeSpinsLimit={neonDailyLimit}
          equippedDiceId={equippedDiceId}
          diceThumbs={diceThumbs}
          onOpenAnnouncements={() => setNeonAnnOpen(true)}
          onOpenEvents={() => setNeonEventsOpen(true)}
          onOpenWheel={() => setNeonWheelOpen(true)}
          onOpenDiceModal={() => setNeonDiceOpen(true)}
          onQuickEquipDice={handleQuickEquipDice}
          onStartGame={() =>
            createAndJoinRoom({
              matchName: `อาณาจักรของ ${displayName}`,
              aiCount: 3,
              aiDifficulty: quickDifficulty,
              autoStart: true,
              maxPlayers: 4,
            })
          }
        />

        {/* รายการห้องออนไลน์ที่กำลังเปิดอยู่ (สูงสุด 4 ห้อง · อายุ 1 วัน ลบอัตโนมัติ) */}
        <section className="neon-panel neon-frame-cyan rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#00F5FF]/25 flex flex-wrap items-center justify-between gap-3 bg-[#09122D]/90">
            <div className="flex flex-wrap items-center gap-2.5">
              <Globe className="w-5 h-5 text-[#00F5FF] shrink-0" />
              <span className="text-base font-display font-extrabold neon-text-cyan">
                ห้องออนไลน์ที่กำลังเปิดอยู่ ({openRooms.length}/4)
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#00F5FF]/12 border border-[#00F5FF]/35 text-[11px] font-semibold text-cyan-200">
                <Clock className="w-3 h-3" />
                แต่ละห้องมีอายุ 24 ชม. ลบอัตโนมัติ
              </span>
            </div>
            <div className="flex items-center gap-2.5 text-xs">
              <button
                onClick={() => setScreen('saves')}
                className="px-3 py-1.5 rounded-lg bg-[#112046] border border-sky-400/40 text-sky-200 hover:text-white flex items-center gap-1.5 font-semibold cursor-pointer"
              >
                <FolderClock className="w-3.5 h-3.5" /> คลังบันทึกแมตช์
              </button>
              <button
                onClick={handlePruneAndRefreshRooms}
                disabled={refreshingRooms}
                className="px-3.5 py-1.5 rounded-lg bg-[#00F5FF]/15 border border-[#00F5FF]/60 text-[#00F5FF] hover:bg-[#00F5FF] hover:text-[#041024] font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshingRooms ? 'animate-spin' : ''}`} />
                รีเฟรช (เหลือสูงสุด 4 ห้อง)
              </button>
            </div>
          </div>

          {openRooms.length === 0 ? (
            <div className="p-8 text-sm text-slate-300 text-center">
              ยังไม่มีห้องที่เปิดอยู่บนเซิร์ฟเวอร์ กด &quot;เริ่มเกมใหม่&quot; หรือ &quot;มัลติเพลเยอร์&quot; ด้านบนเพื่อเปิดห้องใหม่ได้ทันที
            </div>
          ) : (
            <div className="divide-y divide-[#00F5FF]/15 text-xs">
              {openRooms.slice(0, 4).map((r) => {
                const remMs = typeof r.remainingMs === 'number' ? r.remainingMs : 24 * 60 * 60 * 1000;
                const remHours = Math.floor(remMs / (60 * 60 * 1000));
                const remMins = Math.floor((remMs % (60 * 60 * 1000)) / (60 * 1000));
                return (
                  <div
                    key={r.roomCode}
                    className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 hover:bg-[#101E42]/80 transition-colors"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="font-bold text-sm text-white flex flex-wrap items-center gap-2">
                        <span>{r.matchName}</span>
                        <span className="font-mono text-xs px-2 py-0.5 rounded bg-[#FFD700]/15 border border-[#FFD700]/45 text-[#FFD700]">
                          {r.roomCode}
                        </span>
                      </div>
                      <div className="text-xs text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>
                          {r.phase === 'lobby' ? 'กำลังรอในล็อบบี้' : `รอบที่ ${r.round}/${r.maxRounds}`}
                        </span>
                        <span>·</span>
                        <span>
                          {r.playerCount}/{r.maxPlayers} ผู้เล่น
                          {r.sandboxMode ? ' · แซนด์บ็อกซ์' : ''}
                        </span>
                        <span>·</span>
                        <span className="text-cyan-300 font-mono">
                          เหลือเวลา {remHours} ชม. {remMins} น. ก่อนลบอัตโนมัติ
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => joinExistingRoom(r.roomCode, false)}
                        className="px-4 py-2 text-xs font-extrabold neon-btn-gold rounded-xl cursor-pointer"
                      >
                        {r.phase === 'lobby' ? 'เข้าล็อบบี้' : 'เชื่อมต่ออีกครั้ง'}
                      </button>
                      <button
                        onClick={() => joinExistingRoom(r.roomCode, true)}
                        className="px-3.5 py-2 text-xs font-bold bg-[#132248] border border-[#00F5FF]/45 text-cyan-200 rounded-xl hover:text-white flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" /> เข้าชม
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Shared Futuristic Neon Hub Modals on Main Menu */}
      <NeonToastOverlay />
      <AnnouncementDetailModal
        open={neonAnnOpen}
        announcements={neonAnnouncements}
        onClose={() => setNeonAnnOpen(false)}
        onCtaAction={handleAnnouncementCta}
      />
      <EventDetailModal
        open={neonEventsOpen}
        events={neonEvents}
        joinedEventIds={neonProfile?.joinedEventIds || []}
        joiningId={joiningEventId}
        onJoinEvent={handleJoinNeonEvent}
        onClose={() => setNeonEventsOpen(false)}
      />
      <LuckyWheelModal
        open={neonWheelOpen}
        playerKey={neonPlayerKey}
        profile={neonProfile}
        cooldownMs={neonCooldownMs}
        dailyFreeSpinsLimit={neonDailyLimit}
        onProfileUpdated={setNeonProfile}
        onClose={() => setNeonWheelOpen(false)}
      />
      <BusinessCategoryShowcaseModal
        open={neonCategoriesOpen}
        initialCategoryId={neonCategoryFocus}
        onClose={() => setNeonCategoriesOpen(false)}
        onSelectForGame={(cat) => {
          setNeonCategoriesOpen(false);
          NotificationManager.push(
            `เลือกแนวทาง ${cat.nameTh} แล้ว! กด "เริ่มเกม" เพื่อเปิดกิจการบนกระดาน 3D`,
            'cyan'
          );
        }}
      />
      <DiceCollectionModal
        open={neonDiceOpen}
        playerKey={neonPlayerKey}
        profile={neonProfile}
        equippedDiceId={equippedDiceId}
        diceThumbs={diceThumbs}
        onProfileUpdated={setNeonProfile}
        onDiceEquipped={handleDiceEquipped}
        onClose={() => setNeonDiceOpen(false)}
      />
      <OtherPlayerProfileModal
        open={Boolean(profilePreviewTarget)}
        onClose={() => setProfilePreviewTarget(null)}
        playerKey={profilePreviewTarget?.playerKey}
        fallbackBadge={profilePreviewTarget?.badge}
        fallbackName={profilePreviewTarget?.name}
        isAI={profilePreviewTarget?.isAI}
      />
      <LivingEmpireHubModal
        isOpen={livingEmpireOpen}
        onClose={() => setLivingEmpireOpen(false)}
        playerId={user?.uid || neonPlayerKey}
        displayName={displayName}
        initialTab={livingEmpireTab}
        onSyncCloudBackup={
          user ? async (backup) => savePersistentEmpireToCloud(user, backup) : undefined
        }
        onLoadCloudBackup={
          user
            ? async () => (await loadPersistentEmpireFromCloud(user)) as EmpireBackupPayload | null
            : undefined
        }
      />
    </div>
  );
}
