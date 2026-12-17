import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  collection,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup connection check per Firebase integration guidelines
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export interface UserProfileDoc {
  uid: string;
  displayName: string;
  xp: number;
  level: number;
  title: string;
  frame: string;
  equippedDiceId?: string;
  wins: number;
  matchesPlayed: number;
  peakNetWorth: number;
  unlockedAchievements: string[];
  unlockedBusinesses: string[];
  unlockedProperties: string[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MatchSaveDoc {
  saveId: string;
  ownerId: string;
  roomCode: string;
  matchName: string;
  round: number;
  maxRounds: number;
  playerCount: number;
  status: 'active' | 'paused' | 'finished';
  stateData: Record<string, unknown>;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface LeaderboardDoc {
  userId: string;
  displayName: string;
  title: string;
  level: number;
  wins: number;
  matchesPlayed: number;
  peakNetWorth: number;
  rating: number;
  updatedAt?: Timestamp;
}

export interface AuditLogDoc {
  logId: string;
  actorId: string;
  actorName: string;
  category: 'anti_collusion' | 'admin_config' | 'match_recovery' | 'moderation' | 'economy';
  severity: 'info' | 'warning' | 'critical';
  message: string;
  roomCode: string;
  createdAt?: Timestamp;
}

export interface EconomyConfigDoc {
  configId: string;
  startingCapital: number;
  baseTaxRate: number;
  baseInterestRate: number;
  inflationTarget: number;
  maxRounds: number;
  turnTimerSec: number;
  updatedBy: string;
  updatedAt?: Timestamp;
}

export const ADMIN_EMAIL = 'hs8vqy@gmail.com';

export function isUserAdmin(user: User | null): boolean {
  return Boolean(user && user.emailVerified && user.email === ADMIN_EMAIL);
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || 'id_default';
}

export async function ensureUserProfile(user: User): Promise<UserProfileDoc> {
  const uid = sanitizeId(user.uid);
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfileDoc;
    }
    const displayName = (user.displayName || user.email?.split('@')[0] || 'ผู้บริหาร').slice(0, 48);
    const fresh: UserProfileDoc = {
      uid,
      displayName,
      xp: 0,
      level: 1,
      title: 'ผู้ก่อตั้งธุรกิจ',
      frame: 'obsidian-gold',
      wins: 0,
      matchesPlayed: 0,
      peakNetWorth: 1000000,
      unlockedAchievements: [],
      unlockedBusinesses: [],
      unlockedProperties: [],
    };
    await setDoc(ref, {
      ...fresh,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    // Save isolated private info
    const privateRef = doc(db, 'users', uid, 'private', 'info');
    await setDoc(privateRef, {
      uid,
      email: (user.email || 'user@tycoon.local').slice(0, 160),
      preferredGraphics: 'high',
      audioEnabled: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    // Initialize leaderboard entry
    const lbRef = doc(db, 'leaderboard', uid);
    await setDoc(lbRef, {
      userId: uid,
      displayName,
      title: fresh.title,
      level: 1,
      wins: 0,
      matchesPlayed: 0,
      peakNetWorth: 1000000,
      rating: 1200,
      updatedAt: serverTimestamp(),
    });
    return fresh;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProgression(
  user: User,
  updates: Partial<
    Pick<
      UserProfileDoc,
      | 'displayName'
      | 'xp'
      | 'level'
      | 'title'
      | 'frame'
      | 'equippedDiceId'
      | 'wins'
      | 'matchesPlayed'
      | 'peakNetWorth'
      | 'unlockedAchievements'
      | 'unlockedBusinesses'
      | 'unlockedProperties'
    >
  >
): Promise<void> {
  const uid = sanitizeId(user.uid);
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await ensureUserProfile(user);
    }
    const merged = { ...(existingSnap.data() as UserProfileDoc | undefined), ...updates };
    const safePayload: Record<string, unknown> = {
      displayName: (merged.displayName || 'ผู้บริหาร').slice(0, 48),
      xp: Math.max(0, Math.min(100000000, Math.round(merged.xp ?? 0))),
      level: Math.max(1, Math.min(500, Math.round(merged.level ?? 1))),
      title: (merged.title || 'ผู้ก่อตั้งธุรกิจ').slice(0, 64),
      frame: (merged.frame || 'obsidian-gold').slice(0, 64),
      wins: Math.max(0, Math.min(1000000, Math.round(merged.wins ?? 0))),
      matchesPlayed: Math.max(0, Math.min(1000000, Math.round(merged.matchesPlayed ?? 0))),
      peakNetWorth: Math.max(0, Math.min(1000000000000, Math.round(merged.peakNetWorth ?? 1000000))),
      unlockedAchievements: (merged.unlockedAchievements ?? []).slice(0, 60),
      unlockedBusinesses: (merged.unlockedBusinesses ?? []).slice(0, 40),
      unlockedProperties: (merged.unlockedProperties ?? []).slice(0, 60),
      updatedAt: serverTimestamp(),
    };
    if (typeof merged.equippedDiceId === 'string' && merged.equippedDiceId.trim().length > 0) {
      safePayload.equippedDiceId = merged.equippedDiceId.trim().slice(0, 40);
    }
    await updateDoc(ref, safePayload);

    // Logarithmic wealth scaling prevents early saturation at 10,000 while rewarding career progression
    const wealthScore = Math.round(
      Math.log10(Math.max(1, (safePayload.peakNetWorth as number) / 100_000)) * 340
    );
    const rating = Math.max(
      1000,
      Math.min(
        10000,
        Math.round(1000 + (safePayload.wins as number) * 55 + (safePayload.level as number) * 15 + wealthScore)
      )
    );
    const lbRef = doc(db, 'leaderboard', uid);
    await setDoc(
      lbRef,
      {
        userId: uid,
        displayName: safePayload.displayName,
        title: safePayload.title,
        level: safePayload.level,
        wins: safePayload.wins,
        matchesPlayed: safePayload.matchesPlayed,
        peakNetWorth: safePayload.peakNetWorth,
        rating,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/** Compacts MatchState payload before Firestore save to stay well under the 1 MiB document limit */
function compactStateForCloudSave(raw: Record<string, unknown>): Record<string, unknown> {
  const clone: Record<string, unknown> = { ...raw };
  // Strip ephemeral per-viewer intelligence cache (recomputed dynamically by server)
  delete clone.financialIntelligence;
  if (Array.isArray(clone.ledger) && clone.ledger.length > 120) {
    clone.ledger = clone.ledger.slice(0, 120);
  }
  if (Array.isArray(clone.chat) && clone.chat.length > 60) {
    clone.chat = clone.chat.slice(-60);
  }
  if (Array.isArray(clone.auditAlerts) && clone.auditAlerts.length > 60) {
    clone.auditAlerts = clone.auditAlerts.slice(0, 60);
  }
  if (Array.isArray(clone.processedIdempotencyKeys) && clone.processedIdempotencyKeys.length > 120) {
    clone.processedIdempotencyKeys = clone.processedIdempotencyKeys.slice(-120);
  }
  return clone;
}

export async function saveMatchToCloud(
  user: User,
  saveId: string,
  roomCode: string,
  matchName: string,
  round: number,
  maxRounds: number,
  playerCount: number,
  status: 'active' | 'paused' | 'finished',
  stateData: Record<string, unknown>
): Promise<void> {
  const safeSaveId = sanitizeId(saveId);
  const path = `matchSaves/${safeSaveId}`;
  try {
    const ref = doc(db, 'matchSaves', safeSaveId);
    const existingSnap = await getDoc(ref);
    const cleanRoom = roomCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12) || 'ROOM01';
    const safeRound = Math.max(1, Math.min(9999, Math.round(round)));
    // Preserve 0 for Unlimited Rounds, otherwise clamp 5..500 to match rules & server config
    const safeMaxRounds = maxRounds === 0 ? 0 : Math.max(5, Math.min(500, Math.round(maxRounds)));
    const compactState = compactStateForCloudSave(stateData);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        matchName: matchName.slice(0, 80),
        round: safeRound,
        playerCount: Math.max(2, Math.min(10, Math.round(playerCount))),
        status,
        stateData: compactState,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        saveId: safeSaveId,
        ownerId: sanitizeId(user.uid),
        roomCode: cleanRoom,
        matchName: matchName.slice(0, 80),
        round: safeRound,
        maxRounds: safeMaxRounds,
        playerCount: Math.max(2, Math.min(10, Math.round(playerCount))),
        status,
        stateData: compactState,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listUserMatchSaves(user: User): Promise<MatchSaveDoc[]> {
  const path = 'matchSaves';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', sanitizeId(user.uid)),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as MatchSaveDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteCloudMatchSave(saveId: string): Promise<void> {
  const safeSaveId = sanitizeId(saveId);
  const path = `matchSaves/${safeSaveId}`;
  try {
    await deleteDoc(doc(db, 'matchSaves', safeSaveId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchLeaderboard(): Promise<LeaderboardDoc[]> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, path),
      where('rating', '>=', 0),
      orderBy('rating', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as LeaderboardDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function writeCloudAuditLog(
  user: User,
  category: AuditLogDoc['category'],
  severity: AuditLogDoc['severity'],
  message: string,
  roomCode: string
): Promise<void> {
  const logId = sanitizeId(`log_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  const path = `auditLogs/${logId}`;
  try {
    await setDoc(doc(db, 'auditLogs', logId), {
      logId,
      actorId: sanitizeId(user.uid),
      actorName: (user.displayName || user.email?.split('@')[0] || 'Executive').slice(0, 48),
      category,
      severity,
      message: message.slice(0, 300),
      roomCode: roomCode.slice(0, 12),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchAuditLogs(user: User): Promise<AuditLogDoc[]> {
  const path = 'auditLogs';
  try {
    const q = isUserAdmin(user)
      ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(50))
      : query(
          collection(db, path),
          where('actorId', '==', sanitizeId(user.uid)),
          limit(30)
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AuditLogDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveEconomyConfig(
  user: User,
  cfg: Omit<EconomyConfigDoc, 'configId' | 'updatedBy' | 'updatedAt'>
): Promise<void> {
  const path = 'economyConfig/default';
  try {
    const safeMaxRounds = cfg.maxRounds === 0 ? 0 : Math.max(10, Math.min(500, Math.round(cfg.maxRounds)));
    await setDoc(doc(db, 'economyConfig', 'default'), {
      configId: 'default',
      startingCapital: Math.max(100000, Math.min(50000000, cfg.startingCapital)),
      baseTaxRate: Math.max(0.01, Math.min(0.45, cfg.baseTaxRate)),
      baseInterestRate: Math.max(0.01, Math.min(0.3, cfg.baseInterestRate)),
      inflationTarget: Math.max(0, Math.min(0.2, cfg.inflationTarget)),
      maxRounds: safeMaxRounds,
      turnTimerSec: Math.max(15, Math.min(180, cfg.turnTimerSec)),
      updatedBy: sanitizeId(user.uid),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadEconomyConfig(): Promise<EconomyConfigDoc | null> {
  try {
    const snap = await getDoc(doc(db, 'economyConfig', 'default'));
    return snap.exists() ? (snap.data() as EconomyConfigDoc) : null;
  } catch {
    return null;
  }
}

export async function savePersistentEmpireToCloud(
  user: User,
  backup: {
    owner_id: string;
    player: { display_name: string; treasury_cash: number };
    persistent_assets: unknown[];
    empire_valuations: Array<{ net_worth?: number }>;
    financial_transactions?: unknown[];
  }
): Promise<void> {
  const uid = sanitizeId(user.uid);
  const path = `empires/${uid}`;
  try {
    const ref = doc(db, 'empires', uid);
    const existingSnap = await getDoc(ref);
    const latestVal = backup.empire_valuations[backup.empire_valuations.length - 1];
    const safeNetWorth = Math.max(0, Math.min(100_000_000_000_000, Math.round(latestVal?.net_worth ?? backup.player.treasury_cash)));
    const safeAssetCount = Math.max(0, Math.min(500, backup.persistent_assets.length));
    const compactBackup: Record<string, unknown> = {
      ...backup,
      financial_transactions: Array.isArray(backup.financial_transactions)
        ? backup.financial_transactions.slice(0, 60)
        : [],
      empire_valuations: backup.empire_valuations.slice(-30),
    };
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        displayName: (backup.player.display_name || user.displayName || 'เจ้าสัวธุรกิจ').slice(0, 48),
        netWorth: safeNetWorth,
        assetCount: safeAssetCount,
        backupData: compactBackup,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        displayName: (backup.player.display_name || user.displayName || 'เจ้าสัวธุรกิจ').slice(0, 48),
        netWorth: safeNetWorth,
        assetCount: safeAssetCount,
        backupData: compactBackup,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadPersistentEmpireFromCloud(user: User): Promise<Record<string, unknown> | null> {
  const uid = sanitizeId(user.uid);
  const path = `empires/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'empires', uid));
    if (!snap.exists()) return null;
    const data = snap.data() as { backupData?: Record<string, unknown> };
    return data.backupData || null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

