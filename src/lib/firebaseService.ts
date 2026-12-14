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
import { getBackgroundDefinition, getTechniqueDefinition } from '../game/sorcererGeneration';
import {
  createInitialOpenWorldProfile,
  getLifetimeStageForAge,
  HISTORICAL_ERAS,
  POTENTIAL_TIERS,
  TECHNIQUE_RARITIES,
  type DiscoveredApplicationEntry,
  type HistoricalEra,
  type OpenWorldCharacterProfile,
  type PotentialTier,
  type TechniqueRarity,
} from '../shared/openWorldTypes';
import type { PlayerJournalState } from '../shared/openWorldNpcQuestTypes';
import type { PlayerSocietyState } from '../shared/openWorldSocietyTypes';
import { createInitialPlayerSocietyState } from '../game/openWorldOrganizations';
import { createInitialPlayerJournal } from '../game/openWorldQuests';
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
  sanitizeHexColor,
  sanitizeOpponentName,
  sanitizePlayerJournalState,
  sanitizePlayerSocietyState,
  sanitizeSlug,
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

function buildMutableOpenWorldFields(profile: OpenWorldCharacterProfile) {
  const safeBase: PlayableId = isValidCharacter(profile.appearance.baseFighterId)
    ? profile.appearance.baseFighterId
    : 'gojo';
  const usesCe = Boolean(profile.innateTechnique.usesCursedEnergy);
  const maxCe = usesCe
    ? Math.round(Math.min(10000, Math.max(0, profile.cursedEnergy.max)))
    : 0;
  const curCe = usesCe
    ? Math.round(Math.min(maxCe, Math.max(0, profile.cursedEnergy.current)))
    : 0;
  const safeAge = Math.round(Math.min(1200, Math.max(10, profile.age)));

  return {
    displayName: sanitizeCallsign(profile.displayName),
    baseFighterId: safeBase,
    outfitColor: sanitizeHexColor(profile.appearance.outfitColor, '#1e293b'),
    primaryColor: sanitizeHexColor(profile.appearance.primaryColor, '#38bdf8'),
    accentColor: sanitizeHexColor(profile.appearance.accentColor, '#a78bfa'),
    hairColor: sanitizeHexColor(profile.appearance.hairColor, '#18181b'),
    accessoryType: sanitizeSlug(profile.appearance.accessoryType, 'none', 30),
    weaponType: sanitizeSlug(profile.appearance.weaponType, 'none', 30),
    discoveredApplicationIds: profile.innateTechnique.discoveredApplications
      .map((a) => String(a.id).slice(0, 40))
      .slice(0, 12),
    cursedEnergyCurrent: curCe,
    cursedEnergyMax: maxCe,
    strength: Math.round(Math.min(100, Math.max(1, profile.attributes.strength))),
    agility: Math.round(Math.min(100, Math.max(1, profile.attributes.agility))),
    vitality: Math.round(Math.min(100, Math.max(1, profile.attributes.vitality))),
    cursedEnergyReserves: usesCe
      ? Math.round(Math.min(100, Math.max(0, profile.attributes.cursedEnergyReserves)))
      : 0,
    cursedControl: usesCe
      ? Math.round(Math.min(100, Math.max(0, profile.attributes.cursedControl)))
      : 0,
    perception: Math.round(Math.min(100, Math.max(1, profile.attributes.perception))),
    mentalFortitude: Math.round(Math.min(100, Math.max(1, profile.attributes.mentalFortitude))),
    techniqueAptitude: Math.round(Math.min(100, Math.max(1, profile.attributes.techniqueAptitude))),
    techniqueMastery: Math.round(Math.min(100, Math.max(0, profile.techniqueMastery))),
    fatigue: Math.round(Math.min(100, Math.max(0, profile.progression.fatigue))),
    simDaysElapsed: Math.round(Math.min(1000000, Math.max(0, profile.progression.simDaysElapsed))),
    totalTrainingSessions: Math.round(
      Math.min(1000000, Math.max(0, profile.progression.totalTrainingSessions)),
    ),
    practicalCombatExp: Math.round(
      Math.min(1000000, Math.max(0, profile.progression.practicalCombatExp)),
    ),
    age: safeAge,
    lifetimeStage: getLifetimeStageForAge(safeAge),
    cursedRemnants: Math.round(Math.min(1000000, Math.max(0, profile.cursedRemnants))),
    purifiedWards: Math.round(Math.min(1000000, Math.max(0, profile.purifiedWards))),
    discoveredLocations: profile.discoveredLocations.map((s) => String(s).slice(0, 40)).slice(0, 20),
    completedInteractions: profile.completedInteractions
      .map((s) => String(s).slice(0, 48))
      .slice(0, 64),
    lifeEvents: profile.progression.lifeEvents.map((s) => String(s).slice(0, 120)).slice(0, 24),
    lastDistrictId: (profile.lastDistrictId || 'shibuya_crossing').slice(0, 40),
    lastX: Number(Math.min(75, Math.max(-75, profile.lastPosition.x)).toFixed(2)),
    lastY: Number(Math.min(35, Math.max(-2, profile.lastPosition.y)).toFixed(2)),
    lastZ: Number(Math.min(75, Math.max(-75, profile.lastPosition.z)).toFixed(2)),
    lastYaw: normalizeYawRadians(profile.lastPosition.yaw),
  };
}

export async function loadExistingOpenWorldCharacter(
  uid: string,
): Promise<OpenWorldCharacterProfile | null> {
  const path = `open_world_characters/${uid}`;
  const ref = doc(db, 'open_world_characters', uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;

    const raw = snap.data();
    const baseId: PlayableId = isValidCharacter(String(raw.baseFighterId))
      ? (raw.baseFighterId as PlayableId)
      : 'yuji';
    const era: HistoricalEra = (HISTORICAL_ERAS as readonly string[]).includes(String(raw.historicalEra))
      ? (raw.historicalEra as HistoricalEra)
      : 'Modern Era (2018)';

    const techDef = getTechniqueDefinition(String(raw.innateTechniqueId ?? 'residual_reinforcement'));
    const bgDef = getBackgroundDefinition(String(raw.backgroundId ?? 'alley_survivor'));
    const potentialTier: PotentialTier = (POTENTIAL_TIERS as readonly string[]).includes(
      String(raw.potentialTier),
    )
      ? (raw.potentialTier as PotentialTier)
      : 'Grade 3';
    const techniqueRarity: TechniqueRarity = (TECHNIQUE_RARITIES as readonly string[]).includes(
      String(raw.techniqueRarity),
    )
      ? (raw.techniqueRarity as TechniqueRarity)
      : techDef.rarity;

    const baseline = createInitialOpenWorldProfile({
      accountUid: uid,
      characterId: String(raw.characterId ?? `owc_${uid}`).slice(0, 128),
      displayName: sanitizeCallsign(String(raw.displayName ?? 'Sorcerer')),
      baseFighterId: baseId,
    });

    const appIdSet = new Set(
      Array.isArray(raw.discoveredApplicationIds) ? raw.discoveredApplicationIds.map(String) : [],
    );
    const discoveredApps: DiscoveredApplicationEntry[] = techDef.applications
      .filter((app, idx) => idx === 0 || appIdSet.has(app.id))
      .map((app) => ({
        id: app.id,
        name: app.name,
        description: app.description,
        unlockMastery: app.unlockMastery,
        unlockedAtDay: 0,
      }));

    const age = Math.min(1200, Math.max(10, Math.round(Number(raw.age ?? baseline.age))));
    const mastery = Math.min(100, Math.max(0, Math.round(Number(raw.techniqueMastery ?? 10))));
    const usesCe = typeof raw.usesCursedEnergy === 'boolean' ? raw.usesCursedEnergy : techDef.usesCursedEnergy;
    const ceMax = usesCe ? Math.min(10000, Math.max(0, Math.round(Number(raw.cursedEnergyMax ?? 100)))) : 0;
    const ceCur = usesCe
      ? Math.min(ceMax, Math.max(0, Math.round(Number(raw.cursedEnergyCurrent ?? ceMax))))
      : 0;
    const ceControl = usesCe
      ? Math.min(100, Math.max(0, Math.round(Number(raw.cursedControl ?? baseline.attributes.cursedControl))))
      : 0;
    const ceReserves = usesCe
      ? Math.min(100, Math.max(0, Math.round(Number(raw.cursedEnergyReserves ?? baseline.attributes.cursedEnergyReserves))))
      : 0;
    const strength = Math.min(100, Math.max(1, Math.round(Number(raw.strength ?? baseline.attributes.strength))));

    const hydrated: OpenWorldCharacterProfile = {
      ...baseline,
      accountUid: uid,
      characterId: String(raw.characterId ?? baseline.characterId).slice(0, 128),
      displayName: sanitizeCallsign(String(raw.displayName ?? baseline.displayName)),
      appearance: {
        ...baseline.appearance,
        baseFighterId: baseId,
        outfitColor: sanitizeHexColor(raw.outfitColor, baseline.appearance.outfitColor),
        primaryColor: sanitizeHexColor(raw.primaryColor, baseline.appearance.primaryColor),
        accentColor: sanitizeHexColor(raw.accentColor, baseline.appearance.accentColor),
        hairColor: sanitizeHexColor(raw.hairColor, baseline.appearance.hairColor),
        accessoryType: sanitizeSlug(raw.accessoryType, baseline.appearance.accessoryType, 30),
        weaponType: sanitizeSlug(raw.weaponType, baseline.appearance.weaponType, 30),
      },
      background: {
        id: bgDef.id,
        name: String(raw.backgroundName ?? bgDef.eraTitles[era] ?? bgDef.name).slice(0, 60),
        socialStanding: bgDef.socialStanding,
        summary: bgDef.summary,
        startingResourcesDesc: bgDef.startingResourcesDesc,
        affinities: [...bgDef.affinities],
        quirks: [...bgDef.quirks],
      },
      innateTechnique: {
        id: techDef.id,
        name: String(raw.innateTechniqueName ?? techDef.name).slice(0, 60),
        category: String(raw.techniqueCategory ?? techDef.category).slice(0, 50),
        rarity: techniqueRarity,
        originKind: techDef.originKind,
        complexity: techDef.complexity,
        ceiling: Math.min(100, Math.max(40, Math.round(Number(raw.techniqueCeiling ?? techDef.ceiling)))),
        masteryRank: Math.max(1, Math.floor(mastery / 20) + 1),
        usesCursedEnergy: usesCe,
        summary: techDef.summary,
        discoveredApplications: discoveredApps,
        latentApplicationsCount: Math.max(0, techDef.applications.length - discoveredApps.length),
      },
      cursedEnergy: {
        current: ceCur,
        max: ceMax,
        controlRating: ceControl,
        outputRating: Math.round((strength + ceReserves + mastery) / 3),
      },
      attributes: {
        strength,
        agility: Math.min(100, Math.max(1, Math.round(Number(raw.agility ?? baseline.attributes.agility)))),
        vitality: Math.min(100, Math.max(1, Math.round(Number(raw.vitality ?? baseline.attributes.vitality)))),
        cursedEnergyReserves: ceReserves,
        cursedControl: ceControl,
        perception: Math.min(100, Math.max(1, Math.round(Number(raw.perception ?? baseline.attributes.perception)))),
        mentalFortitude: Math.min(100, Math.max(1, Math.round(Number(raw.mentalFortitude ?? baseline.attributes.mentalFortitude)))),
        techniqueAptitude: Math.min(100, Math.max(1, Math.round(Number(raw.techniqueAptitude ?? baseline.attributes.techniqueAptitude)))),
        potentialTier,
        potentialImpression: String(raw.potentialImpression ?? baseline.attributes.potentialImpression).slice(0, 60),
      },
      progression: {
        fatigue: Math.min(100, Math.max(0, Math.round(Number(raw.fatigue ?? 0)))),
        simDaysElapsed: Math.min(1000000, Math.max(0, Math.round(Number(raw.simDaysElapsed ?? 0)))),
        dailyTrainingCount: 0,
        trainingCountsByActivity: {},
        totalTrainingSessions: Math.min(1000000, Math.max(0, Math.round(Number(raw.totalTrainingSessions ?? 0)))),
        practicalCombatExp: Math.min(1000000, Math.max(0, Math.round(Number(raw.practicalCombatExp ?? 0)))),
        lifeEvents: Array.isArray(raw.lifeEvents) && raw.lifeEvents.length > 0
          ? raw.lifeEvents.map(String).slice(0, 24)
          : baseline.progression.lifeEvents,
      },
      techniqueMastery: mastery,
      age,
      lifetimeStage: getLifetimeStageForAge(age),
      historicalEra: era,
      reincarnationLineage: {
        ...baseline.reincarnationLineage,
        generation: Math.min(99, Math.max(1, Math.round(Number(raw.reincarnationGen ?? 1)))),
      },
      cursedRemnants: Math.min(1000000, Math.max(0, Math.round(Number(raw.cursedRemnants ?? 0)))),
      purifiedWards: Math.min(1000000, Math.max(0, Math.round(Number(raw.purifiedWards ?? 0)))),
      discoveredLocations: Array.isArray(raw.discoveredLocations)
        ? raw.discoveredLocations.map(String).slice(0, 20)
        : ['shibuya_crossing'],
      completedInteractions: Array.isArray(raw.completedInteractions)
        ? raw.completedInteractions.map(String).slice(0, 64)
        : [],
      lastDistrictId: String(raw.lastDistrictId ?? 'shibuya_crossing').slice(0, 40),
      lastPosition: {
        x: Math.min(72, Math.max(-72, Number(raw.lastX ?? 0))),
        y: Math.min(30, Math.max(0, Number(raw.lastY ?? 0))),
        z: Math.min(72, Math.max(-72, Number(raw.lastZ ?? 8))),
        yaw: normalizeYawRadians(Number(raw.lastYaw ?? 0)),
      },
    };
    return hydrated;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function createOpenWorldCharacter(
  uid: string,
  profile: OpenWorldCharacterProfile,
): Promise<void> {
  const path = `open_world_characters/${uid}`;
  const ref = doc(db, 'open_world_characters', uid);
  const mutable = buildMutableOpenWorldFields(profile);
  const techRarity: TechniqueRarity = (TECHNIQUE_RARITIES as readonly string[]).includes(
    profile.innateTechnique.rarity,
  )
    ? profile.innateTechnique.rarity
    : 'Common';
  const potentialTier: PotentialTier = (POTENTIAL_TIERS as readonly string[]).includes(
    profile.attributes.potentialTier,
  )
    ? profile.attributes.potentialTier
    : 'Grade 3';
  const era: HistoricalEra = (HISTORICAL_ERAS as readonly string[]).includes(profile.historicalEra)
    ? profile.historicalEra
    : 'Modern Era (2018)';

  try {
    await setDoc(ref, {
      uid,
      characterId: profile.characterId.slice(0, 128),
      ...mutable,
      backgroundId: sanitizeSlug(profile.background.id, 'alley_survivor', 40),
      backgroundName: (profile.background.name || 'Alley Survivor').slice(0, 60),
      innateTechniqueId: sanitizeSlug(profile.innateTechnique.id, 'residual_reinforcement', 40),
      innateTechniqueName: (profile.innateTechnique.name || 'Residual CE Reinforcement').slice(0, 60),
      techniqueCategory: (profile.innateTechnique.category || 'Reinforcement / Strike').slice(0, 50),
      techniqueRarity: techRarity,
      techniqueCeiling: Math.round(Math.min(100, Math.max(40, profile.innateTechnique.ceiling))),
      usesCursedEnergy: Boolean(profile.innateTechnique.usesCursedEnergy),
      potentialTier,
      potentialImpression: (profile.attributes.potentialImpression || 'Measured Flow').slice(0, 60),
      historicalEra: era,
      reincarnationGen: Math.round(Math.min(99, Math.max(1, profile.reincarnationLineage.generation))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function saveOpenWorldCharacter(
  uid: string,
  profile: OpenWorldCharacterProfile,
): Promise<void> {
  const path = `open_world_characters/${uid}`;
  const ref = doc(db, 'open_world_characters', uid);
  const mutable = buildMutableOpenWorldFields(profile);

  try {
    await updateDoc(ref, {
      ...mutable,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

const existingJournalDocUids = new Set<string>();

export async function loadOpenWorldJournal(uid: string): Promise<PlayerJournalState | null> {
  const path = `open_world_journals/${uid}`;
  const ref = doc(db, 'open_world_journals', uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    existingJournalDocUids.add(uid);
    const baseline = createInitialPlayerJournal();
    const loaded = sanitizePlayerJournalState(snap.data());
    return {
      ...loaded,
      relationships: {
        ...baseline.relationships,
        ...loaded.relationships,
      },
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveOpenWorldJournal(
  uid: string,
  journal: PlayerJournalState,
): Promise<void> {
  const path = `open_world_journals/${uid}`;
  const ref = doc(db, 'open_world_journals', uid);
  const sanitized = sanitizePlayerJournalState(journal);
  const mutableFields = {
    relationships: sanitized.relationships,
    quests: sanitized.quests,
    discoveredClues: sanitized.discoveredClues,
    verifiedClues: sanitized.verifiedClues,
    inventoryItems: sanitized.inventoryItems,
    playerFlags: sanitized.playerFlags,
    claimedRewardIds: sanitized.claimedRewardIds,
    updatedAtMs: sanitized.updatedAtMs,
  };

  try {
    if (!existingJournalDocUids.has(uid)) {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        existingJournalDocUids.add(uid);
      } else {
        await setDoc(ref, {
          uid,
          ...mutableFields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        existingJournalDocUids.add(uid);
        return;
      }
    }

    await updateDoc(ref, {
      ...mutableFields,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

const existingSocietyDocUids = new Set<string>();

export async function loadOpenWorldSocietyLedger(uid: string): Promise<PlayerSocietyState | null> {
  const path = `open_world_society_ledgers/${uid}`;
  const ref = doc(db, 'open_world_society_ledgers', uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    existingSocietyDocUids.add(uid);
    const baseline = createInitialPlayerSocietyState();
    const loaded = sanitizePlayerSocietyState(snap.data());
    return {
      ...loaded,
      reputation: {
        ...baseline.reputation,
        ...loaded.reputation,
        organizationalStanding: {
          ...baseline.reputation.organizationalStanding,
          ...loaded.reputation.organizationalStanding,
        },
        clanRecognition: {
          ...baseline.reputation.clanRecognition,
          ...loaded.reputation.clanRecognition,
        },
      },
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveOpenWorldSocietyLedger(
  uid: string,
  societyState: PlayerSocietyState,
): Promise<void> {
  const path = `open_world_society_ledgers/${uid}`;
  const ref = doc(db, 'open_world_society_ledgers', uid);
  const sanitized = sanitizePlayerSocietyState(societyState);
  const mutableFields = {
    yen: sanitized.yen,
    ownedItems: sanitized.ownedItems,
    memberships: sanitized.memberships,
    affiliatedClanId: sanitized.affiliatedClanId,
    reputation: sanitized.reputation,
    workCooldowns: sanitized.workCooldowns,
    claimedTransactionIds: sanitized.claimedTransactionIds,
    knownSecretIds: sanitized.knownSecretIds,
    updatedAtMs: sanitized.updatedAtMs,
  };

  try {
    if (!existingSocietyDocUids.has(uid)) {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        existingSocietyDocUids.add(uid);
      } else {
        await setDoc(ref, {
          uid,
          ...mutableFields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        existingSocietyDocUids.add(uid);
        return;
      }
    }

    await updateDoc(ref, {
      ...mutableFields,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}


