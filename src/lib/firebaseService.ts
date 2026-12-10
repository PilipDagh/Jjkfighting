import type { User } from 'firebase/auth';
import { signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { GameSettings } from '../game/hudTypes';
import type { GameMode, PlayableId } from '../game/rosterData';
import {
  createInitialOpenWorldProfile,
  HistoricalEra,
  LifetimeStage,
  OpenWorldCharacterProfile,
  PotentialTier,
} from '../shared/openWorldTypes';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import {
  clampSettings,
  EMAIL_MAX_LEN,
  isValidCharacter,
  isValidMode,
  makeSafeMatchId,
  normalizeYawRadians,
  sanitizeCallsign,
  sanitizeDisplayName,
  sanitizeOpponentName,
} from './firebaseValidation';

export interface SorcererProfileData {
  uid: string;
  callsign: string;
  favoriteCharacter: PlayableId;
  matchesPlayed: number;
  wins: number;
  kills: number;
  totalDamageDealt: number;
  blackFlashes: number;
  mouseSensitivity: number;
  fov: number;
  invertY: boolean;
  muted: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MatchRecordData {
  id: string;
  ownerUid: string;
  callsign: string;
  mode: GameMode;
  characterId: PlayableId;
  opponentName: string;
  isVictory: boolean;
  kills: number;
  damageDealt: number;
  blackFlashes: number;
  clearTimeSec: number;
  structuresCollapsed: number;
  createdAtMs: number;
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export async function bootstrapSignedInUser(
  user: User,
  fallbackCallsign: string,
  fallbackCharacter: PlayableId,
  fallbackSettings: GameSettings,
): Promise<SorcererProfileData> {
  const uid = user.uid;
  const email = (user.email ?? `${uid}@firebase.local`).slice(0, EMAIL_MAX_LEN);
  const displayName = sanitizeDisplayName(user.displayName ?? user.email?.split('@')[0]);

  const privatePath = `users_private/${uid}`;
  const privateRef = doc(db, 'users_private', uid);
  try {
    const existingPrivate = await getDoc(privateRef);
    if (!existingPrivate.exists()) {
      await setDoc(privateRef, {
        uid,
        email,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(privateRef, {
        email,
        displayName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, privatePath);
  }

  const sorcererPath = `sorcerers/${uid}`;
  const sorcererRef = doc(db, 'sorcerers', uid);
  try {
    const snap = await getDoc(sorcererRef);
    if (!snap.exists()) {
      const clamped = clampSettings(fallbackSettings);
      const callsign = sanitizeCallsign(fallbackCallsign || displayName);
      const favChar: PlayableId = isValidCharacter(fallbackCharacter) ? fallbackCharacter : 'gojo';
      const initialDoc = {
        uid,
        callsign,
        favoriteCharacter: favChar,
        matchesPlayed: 0,
        wins: 0,
        kills: 0,
        totalDamageDealt: 0,
        blackFlashes: 0,
        mouseSensitivity: clamped.mouseSensitivity,
        fov: clamped.fov,
        invertY: clamped.invertY,
        muted: clamped.muted,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(sorcererRef, initialDoc);
      return {
        ...initialDoc,
        createdAt: undefined,
        updatedAt: undefined,
      };
    }
    return snap.data() as SorcererProfileData;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, sorcererPath);
  }
}

export function subscribeSorcererProfile(
  uid: string,
  onProfile: (profile: SorcererProfileData | null) => void,
): () => void {
  const path = `sorcerers/${uid}`;
  return onSnapshot(
    doc(db, 'sorcerers', uid),
    (snap) => {
      onProfile(snap.exists() ? (snap.data() as SorcererProfileData) : null);
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, path);
    },
  );
}

export function subscribeUserMatchHistory(
  uid: string,
  onMatches: (matches: MatchRecordData[]) => void,
): () => void {
  const path = 'matches';
  const q = query(
    collection(db, 'matches'),
    where('ownerUid', '==', uid),
    limit(25),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: MatchRecordData[] = snapshot.docs.map((d) => {
        const raw = d.data();
        const ts = raw.createdAt instanceof Timestamp ? raw.createdAt.toMillis() : Date.now();
        return {
          id: d.id,
          ownerUid: String(raw.ownerUid ?? uid),
          callsign: String(raw.callsign ?? 'Sorcerer'),
          mode: isValidMode(String(raw.mode)) ? (raw.mode as GameMode) : 'versus',
          characterId: isValidCharacter(String(raw.characterId))
            ? (raw.characterId as PlayableId)
            : 'gojo',
          opponentName: String(raw.opponentName ?? 'Opponent'),
          isVictory: Boolean(raw.isVictory),
          kills: Number(raw.kills ?? 0),
          damageDealt: Number(raw.damageDealt ?? 0),
          blackFlashes: Number(raw.blackFlashes ?? 0),
          clearTimeSec: Number(raw.clearTimeSec ?? 0),
          structuresCollapsed: Number(raw.structuresCollapsed ?? 0),
          createdAtMs: ts,
        };
      });
      items.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onMatches(items);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    },
  );
}

export async function saveSorcererPreferences(
  uid: string,
  patch: {
    callsign: string;
    favoriteCharacter: PlayableId;
    settings: GameSettings;
  },
): Promise<void> {
  const path = `sorcerers/${uid}`;
  const clamped = clampSettings(patch.settings);
  try {
    await updateDoc(doc(db, 'sorcerers', uid), {
      callsign: sanitizeCallsign(patch.callsign),
      favoriteCharacter: isValidCharacter(patch.favoriteCharacter)
        ? patch.favoriteCharacter
        : 'gojo',
      mouseSensitivity: clamped.mouseSensitivity,
      fov: clamped.fov,
      invertY: clamped.invertY,
      muted: clamped.muted,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function recordMatchOutcome(
  uid: string,
  profile: SorcererProfileData | null,
  input: {
    callsign: string;
    mode: GameMode;
    characterId: PlayableId;
    opponentName: string;
    isVictory: boolean;
    kills: number;
    damageDealt: number;
    blackFlashes: number;
    clearTimeSec: number;
    structuresCollapsed: number;
  },
): Promise<void> {
  const matchId = makeSafeMatchId(uid);
  const matchPath = `matches/${matchId}`;

  const safeKills = Math.min(99, Math.max(0, Math.round(input.kills)));
  const safeDamage = Math.min(1000000, Math.max(0, Math.round(input.damageDealt)));
  const safeBf = Math.min(999, Math.max(0, Math.round(input.blackFlashes)));
  const safeTime = Number(Math.min(86400, Math.max(0, input.clearTimeSec)).toFixed(2));
  const safeStructures = Math.min(8, Math.max(0, Math.round(input.structuresCollapsed)));
  const safeChar: PlayableId = isValidCharacter(input.characterId) ? input.characterId : 'gojo';
  const safeMode: GameMode = isValidMode(input.mode) ? input.mode : 'versus';
  const safeCallsign = sanitizeCallsign(input.callsign);

  try {
    await setDoc(doc(db, 'matches', matchId), {
      ownerUid: uid,
      callsign: safeCallsign,
      mode: safeMode,
      characterId: safeChar,
      opponentName: sanitizeOpponentName(input.opponentName),
      isVictory: Boolean(input.isVictory),
      kills: safeKills,
      damageDealt: safeDamage,
      blackFlashes: safeBf,
      clearTimeSec: safeTime,
      structuresCollapsed: safeStructures,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, matchPath);
  }

  if (profile) {
    const sorcererPath = `sorcerers/${uid}`;
    const nextMatches = Math.min(1000000, profile.matchesPlayed + 1);
    const nextWins = Math.min(nextMatches, profile.wins + (input.isVictory ? 1 : 0));
    try {
      await updateDoc(doc(db, 'sorcerers', uid), {
        callsign: safeCallsign,
        favoriteCharacter: safeChar,
        matchesPlayed: nextMatches,
        wins: nextWins,
        kills: Math.min(10000000, profile.kills + safeKills),
        totalDamageDealt: Math.min(1000000000, profile.totalDamageDealt + safeDamage),
        blackFlashes: Math.min(10000000, profile.blackFlashes + safeBf),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, sorcererPath);
    }
  }
}

export async function deleteMatchRecord(matchId: string): Promise<void> {
  const path = `matches/${matchId}`;
  try {
    await deleteDoc(doc(db, 'matches', matchId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function loadOrCreateOpenWorldCharacter(
  uid: string,
  fallbackDisplayName: string,
  fallbackBaseFighterId: PlayableId,
): Promise<OpenWorldCharacterProfile> {
  const path = `open_world_characters/${uid}`;
  const ref = doc(db, 'open_world_characters', uid);
  const safeBase: PlayableId = isValidCharacter(fallbackBaseFighterId) ? fallbackBaseFighterId : 'gojo';
  const safeName = sanitizeCallsign(fallbackDisplayName);
  const seed = createInitialOpenWorldProfile({
    accountUid: uid,
    characterId: `owc_${uid}`.slice(0, 128),
    displayName: safeName,
    baseFighterId: safeBase,
  });

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        characterId: seed.characterId,
        displayName: seed.displayName,
        baseFighterId: seed.appearance.baseFighterId,
        innateTechniqueName: seed.innateTechnique.name.slice(0, 60),
        cursedEnergyCurrent: Math.round(seed.cursedEnergy.current),
        cursedEnergyMax: Math.round(seed.cursedEnergy.max),
        potentialTier: seed.attributes.potentialTier,
        techniqueMastery: Math.round(seed.techniqueMastery),
        age: Math.round(seed.age),
        lifetimeStage: seed.lifetimeStage,
        historicalEra: seed.historicalEra,
        reincarnationGen: seed.reincarnationLineage.generation,
        cursedRemnants: Math.round(seed.cursedRemnants),
        purifiedWards: Math.round(seed.purifiedWards),
        discoveredLocations: seed.discoveredLocations.slice(0, 20),
        completedInteractions: seed.completedInteractions.slice(0, 64),
        lastDistrictId: seed.lastDistrictId.slice(0, 40),
        lastX: Number(seed.lastPosition.x.toFixed(2)),
        lastY: Number(seed.lastPosition.y.toFixed(2)),
        lastZ: Number(seed.lastPosition.z.toFixed(2)),
        lastYaw: normalizeYawRadians(seed.lastPosition.yaw),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return seed;
    }

    const raw = snap.data();
    const baseId: PlayableId = isValidCharacter(String(raw.baseFighterId))
      ? (raw.baseFighterId as PlayableId)
      : safeBase;
    const merged = createInitialOpenWorldProfile({
      accountUid: uid,
      characterId: String(raw.characterId ?? seed.characterId),
      displayName: sanitizeCallsign(String(raw.displayName ?? safeName)),
      baseFighterId: baseId,
    });
    merged.innateTechnique.name = String(raw.innateTechniqueName ?? merged.innateTechnique.name).slice(0, 60);
    merged.cursedEnergy.current = Math.min(10000, Math.max(0, Number(raw.cursedEnergyCurrent ?? merged.cursedEnergy.current)));
    merged.cursedEnergy.max = Math.min(10000, Math.max(100, Number(raw.cursedEnergyMax ?? merged.cursedEnergy.max)));
    merged.attributes.potentialTier = (raw.potentialTier as PotentialTier) || merged.attributes.potentialTier;
    merged.techniqueMastery = Math.min(100, Math.max(0, Number(raw.techniqueMastery ?? merged.techniqueMastery)));
    merged.age = Math.min(1200, Math.max(10, Number(raw.age ?? merged.age)));
    merged.lifetimeStage = (raw.lifetimeStage as LifetimeStage) || merged.lifetimeStage;
    merged.historicalEra = (raw.historicalEra as HistoricalEra) || merged.historicalEra;
    merged.reincarnationLineage.generation = Math.min(99, Math.max(1, Number(raw.reincarnationGen ?? 1)));
    merged.cursedRemnants = Math.min(1000000, Math.max(0, Number(raw.cursedRemnants ?? 0)));
    merged.purifiedWards = Math.min(1000000, Math.max(0, Number(raw.purifiedWards ?? 0)));
    merged.discoveredLocations = Array.isArray(raw.discoveredLocations)
      ? raw.discoveredLocations.map(String).slice(0, 20)
      : ['shibuya_crossing'];
    merged.completedInteractions = Array.isArray(raw.completedInteractions)
      ? raw.completedInteractions.map(String).slice(0, 64)
      : [];
    merged.lastDistrictId = String(raw.lastDistrictId ?? 'shibuya_crossing').slice(0, 40);
    merged.lastPosition = {
      x: Math.min(72, Math.max(-72, Number(raw.lastX ?? 0))),
      y: Math.min(30, Math.max(0, Number(raw.lastY ?? 0))),
      z: Math.min(72, Math.max(-72, Number(raw.lastZ ?? 8))),
      yaw: normalizeYawRadians(Number(raw.lastYaw ?? 0)),
    };
    return merged;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveOpenWorldCharacter(
  uid: string,
  profile: OpenWorldCharacterProfile,
): Promise<void> {
  const path = `open_world_characters/${uid}`;
  const ref = doc(db, 'open_world_characters', uid);
  const safeBase: PlayableId = isValidCharacter(profile.appearance.baseFighterId)
    ? profile.appearance.baseFighterId
    : 'gojo';

  try {
    await updateDoc(ref, {
      displayName: sanitizeCallsign(profile.displayName),
      baseFighterId: safeBase,
      innateTechniqueName: (profile.innateTechnique.name || 'Limitless').slice(0, 60),
      cursedEnergyCurrent: Math.round(Math.min(10000, Math.max(0, profile.cursedEnergy.current))),
      cursedEnergyMax: Math.round(Math.min(10000, Math.max(100, profile.cursedEnergy.max))),
      potentialTier: profile.attributes.potentialTier,
      techniqueMastery: Math.round(Math.min(100, Math.max(0, profile.techniqueMastery))),
      age: Math.round(Math.min(1200, Math.max(10, profile.age))),
      lifetimeStage: profile.lifetimeStage,
      historicalEra: profile.historicalEra,
      reincarnationGen: Math.round(Math.min(99, Math.max(1, profile.reincarnationLineage.generation))),
      cursedRemnants: Math.round(Math.min(1000000, Math.max(0, profile.cursedRemnants))),
      purifiedWards: Math.round(Math.min(1000000, Math.max(0, profile.purifiedWards))),
      discoveredLocations: profile.discoveredLocations.slice(0, 20),
      completedInteractions: profile.completedInteractions.slice(0, 64),
      lastDistrictId: (profile.lastDistrictId || 'shibuya_crossing').slice(0, 40),
      lastX: Number(Math.min(75, Math.max(-75, profile.lastPosition.x)).toFixed(2)),
      lastY: Number(Math.min(35, Math.max(-2, profile.lastPosition.y)).toFixed(2)),
      lastZ: Number(Math.min(75, Math.max(-75, profile.lastPosition.z)).toFixed(2)),
      lastYaw: normalizeYawRadians(profile.lastPosition.yaw),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

