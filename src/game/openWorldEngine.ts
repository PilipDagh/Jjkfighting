import fs from 'node:fs';
import path from 'node:path';
import { getFpsForwardVector, getFpsMoveVector } from '../game/combatEngine.ts';
import { PLAYABLE_FIGHTERS, type PlayableId } from '../game/rosterData.ts';
import {
  getDistrictAtPosition,
  getLifetimeStageForAge,
  getOpenWorldGroundHeight,
  HISTORICAL_ERAS,
  OPEN_WORLD_DISTRICTS,
  OPEN_WORLD_DASH_SPEED,
  OPEN_WORLD_GRAVITY,
  OPEN_WORLD_HALF_SIZE,
  OPEN_WORLD_INTERACTABLES,
  OPEN_WORLD_JUMP_VELOCITY,
  OPEN_WORLD_TARGET_CAPACITY,
  OPEN_WORLD_WALK_SPEED,
  POTENTIAL_TIERS,
  resolveOpenWorldCollisions,
  type DiscoveredApplicationEntry,
  type HistoricalEra,
  type OpenWorldCharacterProfile,
  type OpenWorldCreationInput,
  type OpenWorldInteractableDef,
  type PotentialTier,
  type TrainingActivityId,
} from '../shared/openWorldTypes.ts';
import type {
  NetOpenWorldPlayer,
  NetWorldInstanceInfo,
  ServerToClientMessage,
  WorldInteractionResultMsg,
  WorldProgressionResultMsg,
} from '../shared/protocol.ts';
import {
  generateFirstLifeSorcerer,
  getBackgroundDefinition,
  getTechniqueDefinition,
} from './sorcererGeneration.ts';
import {
  advanceSimulationTime,
  applyTrainingActivity,
  checkAndUnlockTechniqueApplications,
  DEFAULT_SIM_SECONDS_PER_DAY,
  TRAINING_ACTIVITIES,
} from './sorcererProgression.ts';
import type {
  CoOpPartyState,
  OpenWorldAnomalyState,
  OpenWorldDialogueView,
  OpenWorldSimulationSnapshot,
  PlayerJournalState,
  PlayerNpcRelationship,
  PlayerQuestProgress,
} from '../shared/openWorldNpcQuestTypes.ts';
import {
  applyRelationshipDelta,
  buildNpcDialogueView,
  createDefaultRelationship,
  createEmptyPlayerJournal,
  createInitialNpcRuntimeMap,
  findDialogueOption,
  getNpcDefinition,
  getRumorClueDefinition,
  getWorldClockInfo,
  INITIAL_WORLD_HOUR,
  NpcRuntimeRecord,
  propagateSocialReputation,
  serializeNpcSnapshots,
  SHIBUYA_ANOMALIES,
  SHIBUYA_NPCS,
  SHIBUYA_RUMORS_AND_CLUES,
  stepNpcRuntimeMap,
  evaluateDialogueCondition,
} from './openWorldNpcs.ts';
import {
  areAllObjectivesComplete,
  completeAndClaimQuestReward,
  failQuestForPlayer,
  getQuestDefinition,
  recordQuestProgress,
  SHIBUYA_QUESTS,
  startQuestForPlayer,
} from './openWorldQuests.ts';
import {
  VALID_CLAN_IDS,
  VALID_MARKET_ITEM_IDS,
  VALID_ORG_IDS,
  type ClanId,
  type GlobalWorldSocietyState,
  type OpenWorldSocietySnapshot,
  type OrganizationId,
  type PlayerOrgMembership,
  type PlayerOwnedItemEntry,
  type PlayerSocietyState,
  type SocietyActionPayload,
} from '../shared/openWorldSocietyTypes.ts';
import {
  applyReputationChange,
  checkOrgJoinEligibility,
  createInitialPlayerSocietyState,
  createMembershipEntry,
  getOrganizationDefinition,
} from './openWorldOrganizations.ts';
import {
  executeBuyItem,
  executeExchangeRemnant,
  executeSellItem,
  executeUseMarketItem,
  executeWorkShift,
  isValidBusinessId,
  isValidMarketItemId,
  recomputeEconomyPricesAndConditions,
  recordTransactionNonce,
} from './openWorldEconomy.ts';
import {
  catchUpSocietySimulation,
  createInitialGlobalSocietyState,
  executePoliticalAction,
  serializeSocietySnapshot,
  stepSingleSocietyCycle,
} from './openWorldSocietySim.ts';

export interface OpenWorldMovementValidationResult {
  accepted: boolean;
  reason?: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  isMoving: boolean;
}

export function validateAndStepOpenWorldMovement(params: {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  forward: number;
  right: number;
  yaw: number;
  jump: boolean;
  dash: boolean;
  dashCooldownRemaining: number;
  dt: number;
  reportedX?: number;
  reportedZ?: number;
}): OpenWorldMovementValidationResult {
  const {
    forward,
    right,
    yaw,
    jump,
    dash,
    dashCooldownRemaining,
    dt,
    reportedX,
    reportedZ,
  } = params;

  if (
    !Number.isFinite(forward) ||
    !Number.isFinite(right) ||
    !Number.isFinite(yaw) ||
    !Number.isFinite(dt) ||
    dt <= 0 ||
    dt > 0.25
  ) {
    return {
      accepted: false,
      reason: 'INVALID_MOVEMENT_PARAMS',
      x: params.x,
      y: params.y,
      z: params.z,
      vx: params.vx,
      vy: params.vy,
      vz: params.vz,
      isMoving: false,
    };
  }

  let accepted = true;
  let reason: string | undefined;

  if (
    reportedX !== undefined &&
    reportedZ !== undefined &&
    Number.isFinite(reportedX) &&
    Number.isFinite(reportedZ)
  ) {
    const maxStep = OPEN_WORLD_DASH_SPEED * Math.max(dt, 0.08) * 2.2 + 2.5;
    const distFromAuth = Math.hypot(reportedX - params.x, reportedZ - params.z);
    if (
      distFromAuth > maxStep ||
      Math.abs(reportedX) > OPEN_WORLD_HALF_SIZE + 1 ||
      Math.abs(reportedZ) > OPEN_WORLD_HALF_SIZE + 1
    ) {
      accepted = false;
      reason = 'TELEPORT_OR_SPEED_VIOLATION';
    }
  }

  const clampedFwd = Math.max(-1, Math.min(1, forward));
  const clampedRgt = Math.max(-1, Math.min(1, right));
  const mv = getFpsMoveVector(yaw, clampedFwd, clampedRgt);
  const isMoving = Math.abs(mv.x) > 0.01 || Math.abs(mv.z) > 0.01;

  let nx = params.x + mv.x * OPEN_WORLD_WALK_SPEED * dt;
  let nz = params.z + mv.z * OPEN_WORLD_WALK_SPEED * dt;
  let nvx = params.vx;
  let nvy = params.vy;
  let nvz = params.vz;
  let ny = params.y;

  if (dash && dashCooldownRemaining <= 0) {
    const fwdVec = getFpsForwardVector(yaw, 0);
    const dx = isMoving ? mv.x : fwdVec.x;
    const dz = isMoving ? mv.z : fwdVec.z;
    nvx = dx * OPEN_WORLD_DASH_SPEED;
    nvz = dz * OPEN_WORLD_DASH_SPEED;
  }

  nx += nvx * dt;
  nz += nvz * dt;
  const damp = Math.exp(-9.5 * dt);
  nvx *= damp;
  nvz *= damp;

  const groundY = getOpenWorldGroundHeight(nx, nz);
  if (jump && ny <= groundY + 0.05) {
    nvy = OPEN_WORLD_JUMP_VELOCITY;
  }
  if (ny > groundY || nvy > 0) {
    nvy -= OPEN_WORLD_GRAVITY * dt;
    ny += nvy * dt;
    if (ny <= groundY) {
      ny = groundY;
      nvy = 0;
    }
  } else {
    ny = groundY;
  }

  const resolved = resolveOpenWorldCollisions(nx, ny, nz);
  return {
    accepted,
    reason,
    x: resolved.x,
    y: ny,
    z: resolved.z,
    vx: nvx,
    vy: nvy,
    vz: nvz,
    isMoving,
  };
}

interface PlayerInputBuffer {
  seq: number;
  forward: number;
  right: number;
  yaw: number;
  pitch: number;
  jump: boolean;
  dash: boolean;
  reportedX?: number;
  reportedZ?: number;
}

interface WorldPlayerSession {
  id: string;
  authenticated: boolean;
  verifiedUid: string | null;
  connected: boolean;
  disconnectedAt: number | null;
  instanceId: string;
  profile: OpenWorldCharacterProfile;
  journal: PlayerJournalState;
  society: PlayerSocietyState;
  partyId: string | null;
  talkingNpcId: string | null;
  talkingNodeId: string | null;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  isMoving: boolean;
  isDashing: boolean;
  dashTimer: number;
  dashCooldown: number;
  interactableCooldownUntil: Map<string, number>;
  trainingCooldownUntil: Map<string, number>;
  advanceTimeCooldownUntil: number;
  anomalyCooldownUntil: Map<string, number>;
  simTimeAccum: number;
  input: PlayerInputBuffer;
}

export interface WorldInstance {
  id: string;
  index: number;
  regionId: string;
  regionName: string;
  capacity: number;
  createdAt: number;
  players: Map<string, WorldPlayerSession>;
  worldClockSec: number;
  npcs: Map<string, NpcRuntimeRecord>;
  anomalies: Map<string, OpenWorldAnomalyState>;
  worldEventFlags: Set<string>;
  parties: Map<string, CoOpPartyState>;
  nextPartySeq: number;
}

export interface VerifiedConnectionAuth {
  uid: string;
  email: string | null;
  emailVerified: boolean;
}

export interface OpenWorldEngineCallbacks {
  sendToPlayer: (playerId: string, msg: ServerToClientMessage) => void;
  targetCapacity?: number;
  reconnectGraceMs?: number;
  simSecondsPerDay?: number;
  societyCycleRealSec?: number;
  societyStatePath?: string | null;
  rng?: () => number;
}

function clampAttr(val: unknown, fallback: number, min = 0, max = 100): number {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return Math.max(min, Math.min(max, Math.round(val)));
  }
  return fallback;
}

function sanitizeSavedProfileMerge(
  base: OpenWorldCharacterProfile,
  saved?: Partial<OpenWorldCharacterProfile>,
): OpenWorldCharacterProfile {
  if (!saved) return base;

  const techDef = saved.innateTechnique?.id
    ? getTechniqueDefinition(saved.innateTechnique.id)
    : getTechniqueDefinition(base.innateTechnique.id);
  const bgDef = saved.background?.id
    ? getBackgroundDefinition(saved.background.id)
    : getBackgroundDefinition(base.background.id);

  const era: HistoricalEra =
    saved.historicalEra && (HISTORICAL_ERAS as readonly string[]).includes(saved.historicalEra)
      ? saved.historicalEra
      : base.historicalEra;

  const potentialTier: PotentialTier =
    saved.attributes?.potentialTier &&
    (POTENTIAL_TIERS as readonly string[]).includes(saved.attributes.potentialTier)
      ? saved.attributes.potentialTier
      : base.attributes.potentialTier;

  const age =
    typeof saved.age === 'number' && Number.isFinite(saved.age)
      ? Math.min(1200, Math.max(10, Math.round(saved.age)))
      : base.age;

  const mastery = clampAttr(saved.techniqueMastery, base.techniqueMastery, 0, 100);
  const ceReserves = techDef.usesCursedEnergy
    ? clampAttr(saved.attributes?.cursedEnergyReserves, base.attributes.cursedEnergyReserves, 5, 100)
    : 0;
  const ceControl = techDef.usesCursedEnergy
    ? clampAttr(saved.attributes?.cursedControl, base.attributes.cursedControl, 5, 100)
    : 0;

  const maxCe = techDef.usesCursedEnergy
    ? Math.max(
        60,
        Math.min(
          10000,
          Math.round(saved.cursedEnergy?.max ?? Math.round(65 + ceReserves * 3.2)),
        ),
      )
    : 0;

  const savedAppIds = new Set(
    Array.isArray(saved.innateTechnique?.discoveredApplications)
      ? saved.innateTechnique.discoveredApplications.map((a) => a.id)
      : [],
  );
  const discoveredApps: DiscoveredApplicationEntry[] = techDef.applications
    .filter((app, idx) => idx === 0 || savedAppIds.has(app.id))
    .map((app) => ({
      id: app.id,
      name: app.name,
      description: app.description,
      unlockMastery: app.unlockMastery,
      unlockedAtDay: 0,
    }));

  const merged: OpenWorldCharacterProfile = {
    ...base,
    characterId:
      typeof saved.characterId === 'string' && /^[a-zA-Z0-9_\-]{1,128}$/.test(saved.characterId)
        ? saved.characterId
        : base.characterId,
    displayName:
      typeof saved.displayName === 'string' && saved.displayName.trim().length > 0
        ? saved.displayName.trim().slice(0, 20)
        : base.displayName,
    appearance: {
      baseFighterId:
        saved.appearance?.baseFighterId && PLAYABLE_FIGHTERS[saved.appearance.baseFighterId]
          ? saved.appearance.baseFighterId
          : base.appearance.baseFighterId,
      outfitColor: saved.appearance?.outfitColor || base.appearance.outfitColor,
      primaryColor: saved.appearance?.primaryColor || base.appearance.primaryColor,
      accentColor: saved.appearance?.accentColor || base.appearance.accentColor,
      hairColor: saved.appearance?.hairColor || base.appearance.hairColor,
      skinColor: saved.appearance?.skinColor || base.appearance.skinColor,
      accessoryType: saved.appearance?.accessoryType || base.appearance.accessoryType,
      weaponType: saved.appearance?.weaponType || base.appearance.weaponType,
    },
    background: {
      id: bgDef.id,
      name: bgDef.eraTitles[era] ?? bgDef.name,
      socialStanding: bgDef.socialStanding,
      summary: bgDef.summary,
      startingResourcesDesc: bgDef.startingResourcesDesc,
      affinities: [...bgDef.affinities],
      quirks: [...bgDef.quirks],
    },
    innateTechnique: {
      id: techDef.id,
      name: techDef.name,
      category: techDef.category,
      rarity: techDef.rarity,
      originKind: techDef.originKind,
      complexity: techDef.complexity,
      ceiling: techDef.ceiling,
      masteryRank: Math.max(1, Math.floor(mastery / 20) + 1),
      usesCursedEnergy: techDef.usesCursedEnergy,
      summary: techDef.summary,
      discoveredApplications: discoveredApps,
      latentApplicationsCount: Math.max(0, techDef.applications.length - discoveredApps.length),
    },
    cursedEnergy: {
      current: techDef.usesCursedEnergy
        ? Math.min(maxCe, Math.max(0, Math.round(saved.cursedEnergy?.current ?? maxCe)))
        : 0,
      max: maxCe,
      controlRating: ceControl,
      outputRating: Math.round((clampAttr(saved.attributes?.strength, base.attributes.strength) + ceReserves + mastery) / 3),
    },
    attributes: {
      strength: clampAttr(saved.attributes?.strength, base.attributes.strength, 1, 100),
      agility: clampAttr(saved.attributes?.agility, base.attributes.agility, 1, 100),
      vitality: clampAttr(saved.attributes?.vitality, base.attributes.vitality, 1, 100),
      cursedEnergyReserves: ceReserves,
      cursedControl: ceControl,
      perception: clampAttr(saved.attributes?.perception, base.attributes.perception, 1, 100),
      mentalFortitude: clampAttr(saved.attributes?.mentalFortitude, base.attributes.mentalFortitude, 1, 100),
      techniqueAptitude: clampAttr(saved.attributes?.techniqueAptitude, base.attributes.techniqueAptitude, 1, 100),
      potentialTier,
      potentialImpression: saved.attributes?.potentialImpression || base.attributes.potentialImpression,
    },
    progression: {
      fatigue: clampAttr(saved.progression?.fatigue, 0, 0, 100),
      simDaysElapsed:
        typeof saved.progression?.simDaysElapsed === 'number' && Number.isFinite(saved.progression.simDaysElapsed)
          ? Math.max(0, Math.min(1000000, Math.floor(saved.progression.simDaysElapsed)))
          : 0,
      dailyTrainingCount: 0,
      trainingCountsByActivity: {},
      totalTrainingSessions:
        typeof saved.progression?.totalTrainingSessions === 'number' && Number.isFinite(saved.progression.totalTrainingSessions)
          ? Math.max(0, Math.min(1000000, Math.floor(saved.progression.totalTrainingSessions)))
          : 0,
      practicalCombatExp:
        typeof saved.progression?.practicalCombatExp === 'number' && Number.isFinite(saved.progression.practicalCombatExp)
          ? Math.max(0, Math.min(1000000, Math.floor(saved.progression.practicalCombatExp)))
          : 0,
      lifeEvents:
        Array.isArray(saved.progression?.lifeEvents) && saved.progression.lifeEvents.length > 0
          ? saved.progression.lifeEvents.slice(0, 24).map(String)
          : base.progression.lifeEvents,
    },
    techniqueMastery: mastery,
    age,
    lifetimeStage: getLifetimeStageForAge(age),
    historicalEra: era,
    cursedRemnants:
      typeof saved.cursedRemnants === 'number' && Number.isFinite(saved.cursedRemnants)
        ? Math.min(1000000, Math.max(0, Math.round(saved.cursedRemnants)))
        : base.cursedRemnants,
    purifiedWards:
      typeof saved.purifiedWards === 'number' && Number.isFinite(saved.purifiedWards)
        ? Math.min(1000000, Math.max(0, Math.round(saved.purifiedWards)))
        : base.purifiedWards,
    discoveredLocations: Array.isArray(saved.discoveredLocations)
      ? Array.from(
          new Set([
            'shibuya_crossing',
            ...saved.discoveredLocations.filter(
              (id): id is string =>
                typeof id === 'string' && OPEN_WORLD_DISTRICTS.some((d) => d.id === id),
            ),
          ]),
        )
      : base.discoveredLocations,
    completedInteractions: Array.isArray(saved.completedInteractions)
      ? Array.from(
          new Set(
            saved.completedInteractions.filter(
              (id): id is string =>
                typeof id === 'string' && OPEN_WORLD_INTERACTABLES.some((i) => i.id === id),
            ),
          ),
        ).slice(0, 64)
      : base.completedInteractions,
    relics: Array.isArray(saved.relics) ? saved.relics.slice(0, 24) : base.relics,
  };

  if (
    saved.lastPosition &&
    Number.isFinite(saved.lastPosition.x) &&
    Number.isFinite(saved.lastPosition.z) &&
    Number.isFinite(saved.lastPosition.yaw)
  ) {
    const safePos = resolveOpenWorldCollisions(
      saved.lastPosition.x,
      Math.max(0, Math.min(10, Number(saved.lastPosition.y) || 0)),
      saved.lastPosition.z,
    );
    const groundY = getOpenWorldGroundHeight(safePos.x, safePos.z);
    merged.lastPosition = {
      x: safePos.x,
      y: groundY,
      z: safePos.z,
      yaw: saved.lastPosition.yaw,
    };
  }
  return merged;
}

function sanitizeSavedJournalMerge(
  saved?: Partial<PlayerJournalState>,
): PlayerJournalState {
  const base = createEmptyPlayerJournal();
  if (!saved) return base;

  if (saved.relationships && typeof saved.relationships === 'object') {
    for (const npc of SHIBUYA_NPCS) {
      const sRel = saved.relationships[npc.id] as Partial<PlayerNpcRelationship> | undefined;
      if (!sRel || typeof sRel !== 'object') continue;
      const defRel = base.relationships[npc.id] ?? createDefaultRelationship(npc);
      defRel.trust = clampAttr(sRel.trust, defRel.trust, -100, 100);
      defRel.familiarity = clampAttr(sRel.familiarity, defRel.familiarity, 0, 100);
      defRel.respect = clampAttr(sRel.respect, defRel.respect, -100, 100);
      defRel.affinity = clampAttr(sRel.affinity, defRel.affinity, -100, 100);
      defRel.suspicion = clampAttr(sRel.suspicion, defRel.suspicion, 0, 100);
      defRel.hostility = clampAttr(sRel.hostility, defRel.hostility, 0, 100);
      defRel.talkCount =
        typeof sRel.talkCount === 'number' && Number.isFinite(sRel.talkCount)
          ? Math.max(0, Math.min(10000, Math.floor(sRel.talkCount)))
          : 0;
      defRel.lastTalkWorldDay =
        typeof sRel.lastTalkWorldDay === 'number' && Number.isFinite(sRel.lastTalkWorldDay)
          ? Math.max(0, Math.min(1000000, Math.floor(sRel.lastTalkWorldDay)))
          : 0;
      defRel.brokenPromises =
        typeof sRel.brokenPromises === 'number' && Number.isFinite(sRel.brokenPromises)
          ? Math.max(0, Math.min(1000, Math.floor(sRel.brokenPromises)))
          : 0;
      defRel.keptPromises =
        typeof sRel.keptPromises === 'number' && Number.isFinite(sRel.keptPromises)
          ? Math.max(0, Math.min(1000, Math.floor(sRel.keptPromises)))
          : 0;
      if (Array.isArray(sRel.memories)) {
        defRel.memories = sRel.memories
          .filter((m): m is string => typeof m === 'string' && /^[a-zA-Z0-9_\-:]{1,80}$/.test(m))
          .slice(0, 24);
      }
      base.relationships[npc.id] = defRel;
    }
  }

  if (saved.quests && typeof saved.quests === 'object') {
    for (const qDef of SHIBUYA_QUESTS) {
      const sq = saved.quests[qDef.id] as Partial<PlayerQuestProgress> | undefined;
      if (!sq || typeof sq !== 'object') continue;
      const status =
        sq.status === 'active' ||
        sq.status === 'completed' ||
        sq.status === 'failed' ||
        sq.status === 'locked'
          ? sq.status
          : 'active';
      const objectiveProgress: Record<string, number> = {};
      for (const obj of qDef.objectives) {
        const val = sq.objectiveProgress?.[obj.id];
        objectiveProgress[obj.id] =
          typeof val === 'number' && Number.isFinite(val)
            ? Math.max(0, Math.min(obj.requiredCount, Math.floor(val)))
            : 0;
      }
      const chosenDecisions: Record<string, string> = {};
      if (sq.chosenDecisions && typeof sq.chosenDecisions === 'object') {
        for (const [k, v] of Object.entries(sq.chosenDecisions).slice(0, 8)) {
          if (typeof v === 'string' && /^[a-zA-Z0-9_\-]{1,64}$/.test(v)) {
            chosenDecisions[k.slice(0, 64)] = v;
          }
        }
      }
      base.quests[qDef.id] = {
        questId: qDef.id,
        status,
        objectiveProgress,
        chosenDecisions,
        acceptedAtDay:
          typeof sq.acceptedAtDay === 'number' && Number.isFinite(sq.acceptedAtDay)
            ? Math.max(1, Math.floor(sq.acceptedAtDay))
            : 1,
        completedAtDay:
          typeof sq.completedAtDay === 'number' && Number.isFinite(sq.completedAtDay)
            ? Math.max(1, Math.floor(sq.completedAtDay))
            : undefined,
        lastRepeatableAtMs:
          typeof sq.lastRepeatableAtMs === 'number' && Number.isFinite(sq.lastRepeatableAtMs)
            ? sq.lastRepeatableAtMs
            : undefined,
        repeatCount:
          typeof sq.repeatCount === 'number' && Number.isFinite(sq.repeatCount)
            ? Math.max(0, Math.min(10000, Math.floor(sq.repeatCount)))
            : 0,
        failureReason: typeof sq.failureReason === 'string' ? sq.failureReason.slice(0, 120) : undefined,
        rewardClaimed: Boolean(sq.rewardClaimed),
      };
    }
  }

  const validClueIds = new Set(SHIBUYA_RUMORS_AND_CLUES.map((c) => c.id));
  if (Array.isArray(saved.discoveredClues)) {
    base.discoveredClues = Array.from(
      new Set(saved.discoveredClues.filter((id): id is string => typeof id === 'string' && validClueIds.has(id))),
    ).slice(0, 40);
  }
  if (Array.isArray(saved.verifiedClues)) {
    base.verifiedClues = Array.from(
      new Set(saved.verifiedClues.filter((id): id is string => typeof id === 'string' && validClueIds.has(id))),
    ).slice(0, 40);
  }
  if (Array.isArray(saved.inventoryItems)) {
    base.inventoryItems = Array.from(
      new Set(
        saved.inventoryItems.filter(
          (id): id is string => typeof id === 'string' && /^[a-zA-Z0-9_\-]{1,64}$/.test(id),
        ),
      ),
    ).slice(0, 32);
  }
  if (Array.isArray(saved.playerFlags)) {
    base.playerFlags = Array.from(
      new Set(
        saved.playerFlags.filter(
          (id): id is string => typeof id === 'string' && /^[a-zA-Z0-9_\-]{1,64}$/.test(id),
        ),
      ),
    ).slice(0, 40);
  }
  if (Array.isArray(saved.claimedRewardIds)) {
    base.claimedRewardIds = Array.from(
      new Set(
        saved.claimedRewardIds.filter(
          (id): id is string => typeof id === 'string' && /^[a-zA-Z0-9_\-#]{1,80}$/.test(id),
        ),
      ),
    ).slice(0, 64);
  }
  return base;
}

function sanitizeSavedSocietyMerge(
  base: PlayerSocietyState,
  saved?: Partial<PlayerSocietyState>,
): PlayerSocietyState {
  if (!saved || typeof saved !== 'object') return base;

  const out: PlayerSocietyState = {
    ...base,
    yen:
      typeof saved.yen === 'number' && Number.isFinite(saved.yen)
        ? Math.max(0, Math.min(10_000_000, Math.round(saved.yen)))
        : base.yen,
    ownedItems: [],
    memberships: {},
    affiliatedClanId:
      saved.affiliatedClanId && (VALID_CLAN_IDS as readonly string[]).includes(saved.affiliatedClanId)
        ? (saved.affiliatedClanId as ClanId)
        : base.affiliatedClanId,
    reputation: {
      ...base.reputation,
      organizationalStanding: { ...base.reputation.organizationalStanding },
      clanRecognition: { ...base.reputation.clanRecognition },
    },
    workCooldowns: {},
    claimedTransactionIds: [],
    knownSecretIds: [],
    updatedAtMs:
      typeof saved.updatedAtMs === 'number' && Number.isFinite(saved.updatedAtMs)
        ? saved.updatedAtMs
        : Date.now(),
  };

  const validItems = new Set<string>(VALID_MARKET_ITEM_IDS);
  if (Array.isArray(saved.ownedItems)) {
    for (const item of saved.ownedItems.slice(0, 24)) {
      if (!item || typeof item !== 'object') continue;
      if (typeof item.itemId !== 'string' || !validItems.has(item.itemId)) continue;
      const qty =
        typeof item.quantity === 'number' && Number.isFinite(item.quantity)
          ? Math.max(1, Math.min(99, Math.floor(item.quantity)))
          : 1;
      const dur =
        typeof item.durability === 'number' && Number.isFinite(item.durability)
          ? Math.max(1, Math.min(100, Math.round(item.durability)))
          : 100;
      const cleanItem: PlayerOwnedItemEntry = {
        itemId: item.itemId as PlayerOwnedItemEntry['itemId'],
        quantity: qty,
        durability: dur,
      };
      out.ownedItems.push(cleanItem);
    }
  }

  if (saved.reputation && typeof saved.reputation === 'object') {
    out.reputation.publicReputation = clampAttr(saved.reputation.publicReputation, base.reputation.publicReputation, -100, 100);
    out.reputation.sorcererReputation = clampAttr(saved.reputation.sorcererReputation, base.reputation.sorcererReputation, -100, 100);
    out.reputation.professionalCredibility = clampAttr(saved.reputation.professionalCredibility, base.reputation.professionalCredibility, -100, 100);
    out.reputation.fearNotoriety = clampAttr(saved.reputation.fearNotoriety, base.reputation.fearNotoriety, 0, 100);
    out.reputation.trustworthiness = clampAttr(saved.reputation.trustworthiness, base.reputation.trustworthiness, -100, 100);
    out.reputation.politicalInfluence = clampAttr(saved.reputation.politicalInfluence, base.reputation.politicalInfluence, 0, 100);
    if (saved.reputation.organizationalStanding && typeof saved.reputation.organizationalStanding === 'object') {
      for (const orgId of VALID_ORG_IDS) {
        const val = saved.reputation.organizationalStanding[orgId];
        out.reputation.organizationalStanding[orgId] = clampAttr(val, base.reputation.organizationalStanding[orgId] ?? 0, -100, 100);
      }
    }
    if (saved.reputation.clanRecognition && typeof saved.reputation.clanRecognition === 'object') {
      for (const clanId of VALID_CLAN_IDS) {
        const val = saved.reputation.clanRecognition[clanId];
        out.reputation.clanRecognition[clanId] = clampAttr(val, base.reputation.clanRecognition[clanId] ?? 0, -100, 100);
      }
    }
  }

  if (saved.memberships && typeof saved.memberships === 'object') {
    for (const orgId of VALID_ORG_IDS) {
      const m = saved.memberships[orgId] as Partial<PlayerOrgMembership> | undefined;
      const orgDef = getOrganizationDefinition(orgId);
      if (!m || !orgDef || !orgDef.joinable || orgDef.ranks.length === 0) continue;
      const rankIdx = clampAttr(m.rankIndex, 0, 0, orgDef.ranks.length - 1);
      const rankDef = orgDef.ranks[rankIdx] ?? orgDef.ranks[0];
      out.memberships[orgId] = {
        orgId,
        rankIndex: rankIdx,
        rankTitle: rankDef.title,
        standing: clampAttr(m.standing, out.reputation.organizationalStanding[orgId] ?? 0, -100, 100),
        joinedSimDay:
          typeof m.joinedSimDay === 'number' && Number.isFinite(m.joinedSimDay)
            ? Math.max(1, Math.min(1_000_000, Math.floor(m.joinedSimDay)))
            : 1,
        stipendLastClaimedDay:
          typeof m.stipendLastClaimedDay === 'number' && Number.isFinite(m.stipendLastClaimedDay)
            ? Math.max(0, Math.min(1_000_000, Math.floor(m.stipendLastClaimedDay)))
            : 0,
      };
    }
  }

  if (saved.workCooldowns && typeof saved.workCooldowns === 'object') {
    for (const [k, v] of Object.entries(saved.workCooldowns).slice(0, 24)) {
      if (/^[a-zA-Z0-9_\-]{1,48}$/.test(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        out.workCooldowns[k] = v;
      }
    }
  }
  if (Array.isArray(saved.claimedTransactionIds)) {
    out.claimedTransactionIds = Array.from(
      new Set(
        saved.claimedTransactionIds.filter(
          (id): id is string => typeof id === 'string' && /^[a-zA-Z0-9_\-:.]{4,64}$/.test(id),
        ),
      ),
    ).slice(0, 40);
  }
  if (Array.isArray(saved.knownSecretIds)) {
    out.knownSecretIds = Array.from(
      new Set(
        saved.knownSecretIds.filter(
          (id): id is string => typeof id === 'string' && /^[a-zA-Z0-9_\-]{1,64}$/.test(id),
        ),
      ),
    ).slice(0, 32);
  }

  return out;
}

export class OpenWorldServerEngine {
  private readonly targetCapacity: number;
  private readonly reconnectGraceMs: number;
  private readonly simSecondsPerDay: number;
  private readonly societyCycleRealSec: number;
  private readonly societyStatePath: string | null;
  private readonly rng: () => number;
  private readonly callbacks: OpenWorldEngineCallbacks;

  private instances = new Map<string, WorldInstance>();
  private playerToInstance = new Map<string, string>();
  private connectionAuth = new Map<string, VerifiedConnectionAuth>();
  private verifiedAccountCharacters = new Map<string, OpenWorldCharacterProfile>();
  private verifiedAccountJournals = new Map<string, PlayerJournalState>();
  private verifiedAccountSocieties = new Map<string, PlayerSocietyState>();
  private globalSociety: GlobalWorldSocietyState;
  private societyCycleAccum = 0;
  private lastKnownBusinessHour = Math.floor(INITIAL_WORLD_HOUR);
  private nextInstanceIndex = 1;

  constructor(callbacks: OpenWorldEngineCallbacks) {
    this.callbacks = callbacks;
    this.targetCapacity = Math.max(1, callbacks.targetCapacity ?? OPEN_WORLD_TARGET_CAPACITY);
    this.reconnectGraceMs = Math.max(500, callbacks.reconnectGraceMs ?? 15_000);
    this.simSecondsPerDay = Math.max(0.1, callbacks.simSecondsPerDay ?? DEFAULT_SIM_SECONDS_PER_DAY);
    this.societyCycleRealSec = Math.max(1, callbacks.societyCycleRealSec ?? 45);
    this.societyStatePath = callbacks.societyStatePath ?? null;
    this.rng = callbacks.rng ?? Math.random;

    this.globalSociety = this.loadOrCreateSocietyState(Date.now());
    const catchUp = catchUpSocietySimulation(this.globalSociety, Date.now(), {
      worldHour: INITIAL_WORLD_HOUR,
      rng: this.rng,
    });
    if (catchUp.cyclesApplied > 0) {
      this.saveSocietySnapshotToDisk();
    }

    // Warm up primary instance
    this.createInstance();
  }

  private loadOrCreateSocietyState(nowMs: number): GlobalWorldSocietyState {
    if (this.societyStatePath) {
      try {
        if (fs.existsSync(this.societyStatePath)) {
          const raw = fs.readFileSync(this.societyStatePath, 'utf8');
          const parsed = JSON.parse(raw) as GlobalWorldSocietyState;
          if (
            parsed &&
            parsed.version === 1 &&
            parsed.organizations &&
            parsed.businesses &&
            parsed.clans &&
            Array.isArray(parsed.relationships)
          ) {
            return parsed;
          }
        }
      } catch {
        // Ignore corrupt snapshot and rebuild cleanly
      }
    }
    return createInitialGlobalSocietyState(nowMs);
  }

  public saveSocietySnapshotToDisk(): void {
    if (!this.societyStatePath) return;
    try {
      const dir = path.dirname(this.societyStatePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const tmp = `${this.societyStatePath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.globalSociety), 'utf8');
      fs.renameSync(tmp, this.societyStatePath);
    } catch {
      // Non-fatal in case disk is read-only in restricted environments
    }
  }

  public getGlobalSocietyState(): GlobalWorldSocietyState {
    return this.globalSociety;
  }

  public getSocietySnapshotForPlayer(playerId: string): OpenWorldSocietySnapshot {
    const session = this.getPlayerSession(playerId);
    return serializeSocietySnapshot(this.globalSociety, session?.society);
  }

  public runSocietyOfflineCatchUp(nowMs: number, msPerCycle?: number): { cyclesApplied: number } {
    const inst = Array.from(this.instances.values())[0];
    const clock = inst ? getWorldClockInfo(inst.worldClockSec) : { worldHour: INITIAL_WORLD_HOUR };
    const res = catchUpSocietySimulation(this.globalSociety, nowMs, {
      msPerCycle,
      worldHour: clock.worldHour,
      rng: this.rng,
    });
    if (res.cyclesApplied > 0) {
      this.saveSocietySnapshotToDisk();
      this.broadcastSocietyState('Shibuya society updated after offline progression.');
    }
    return res;
  }

  private broadcastSocietyState(notice?: string): void {
    for (const inst of this.instances.values()) {
      for (const peer of inst.players.values()) {
        if (!peer.connected) continue;
        this.callbacks.sendToPlayer(peer.id, {
          type: 'world:society_update',
          society: serializeSocietySnapshot(this.globalSociety, peer.society),
          playerSociety: peer.society,
          notice,
          ok: true,
        });
      }
    }
  }

  private createInstance(): WorldInstance {
    const index = this.nextInstanceIndex++;
    const padded = String(index).padStart(2, '0');
    const id = `world-shibuya-${padded}`;
    const anomalies = new Map<string, OpenWorldAnomalyState>();
    for (const def of SHIBUYA_ANOMALIES) {
      anomalies.set(def.id, {
        id: def.id,
        name: def.name,
        districtId: def.districtId,
        x: def.x,
        y: def.y,
        z: def.z,
        integrity: def.maxIntegrity,
        maxIntegrity: def.maxIntegrity,
        active: true,
        respawnSec: 0,
        color: def.color,
      });
    }
    const inst: WorldInstance = {
      id,
      index,
      regionId: 'shibuya_tokyo',
      regionName: 'Shibuya & Tokyo Jujutsu District',
      capacity: this.targetCapacity,
      createdAt: Date.now(),
      players: new Map(),
      worldClockSec: 0,
      npcs: createInitialNpcRuntimeMap(),
      anomalies,
      worldEventFlags: new Set(),
      parties: new Map(),
      nextPartySeq: 1,
    };
    this.instances.set(id, inst);
    return inst;
  }

  private findOrCreateSuitableInstance(preferredInstanceId?: string): WorldInstance {
    if (preferredInstanceId) {
      const preferred = this.instances.get(preferredInstanceId);
      if (preferred && preferred.players.size < preferred.capacity) {
        return preferred;
      }
    }
    const sorted = Array.from(this.instances.values()).sort((a, b) => a.index - b.index);
    for (const inst of sorted) {
      if (inst.players.size < inst.capacity) {
        return inst;
      }
    }
    return this.createInstance();
  }

  private pruneIdleSecondaryInstances(): void {
    for (const [id, inst] of this.instances.entries()) {
      if (inst.index > 1 && inst.players.size === 0) {
        this.instances.delete(id);
      }
    }
  }

  public getTotalPlayerCount(): number {
    let total = 0;
    for (const inst of this.instances.values()) {
      total += inst.players.size;
    }
    return total;
  }

  public getPublicInstances(): NetWorldInstanceInfo[] {
    const totalWorldPlayers = this.getTotalPlayerCount();
    return Array.from(this.instances.values())
      .sort((a, b) => a.index - b.index)
      .map((inst) => ({
        instanceId: inst.id,
        regionId: inst.regionId,
        regionName: inst.regionName,
        playerCount: inst.players.size,
        capacity: inst.capacity,
        totalWorldPlayers,
      }));
  }

  public getInstanceForPlayer(playerId: string): WorldInstance | null {
    const instId = this.playerToInstance.get(playerId);
    if (!instId) return null;
    return this.instances.get(instId) ?? null;
  }

  public getPlayerSession(playerId: string): WorldPlayerSession | null {
    const inst = this.getInstanceForPlayer(playerId);
    return inst?.players.get(playerId) ?? null;
  }

  public getVerifiedAccountCharacter(uid: string): OpenWorldCharacterProfile | null {
    return this.verifiedAccountCharacters.get(uid) ?? null;
  }

  public setConnectionAuth(playerId: string, verified: VerifiedConnectionAuth | null): void {
    if (verified) {
      this.connectionAuth.set(playerId, verified);
    } else {
      this.connectionAuth.delete(playerId);
    }
  }

  public getConnectionAuth(playerId: string): VerifiedConnectionAuth | null {
    return this.connectionAuth.get(playerId) ?? null;
  }

  private buildWorldSimSnapshot(inst: WorldInstance): OpenWorldSimulationSnapshot {
    const clock = getWorldClockInfo(inst.worldClockSec);
    return {
      worldClockSec: Number(inst.worldClockSec.toFixed(1)),
      worldHour: clock.worldHour,
      timePhase: clock.timePhase,
      worldDay: clock.worldDay,
      npcs: serializeNpcSnapshots(inst.npcs),
      anomalies: Array.from(inst.anomalies.values()).map((a) => ({ ...a })),
      worldEventFlags: Array.from(inst.worldEventFlags.values()),
    };
  }

  private serializeParties(inst: WorldInstance): CoOpPartyState[] {
    return Array.from(inst.parties.values()).map((p) => ({
      ...p,
      members: p.members.map((m) => ({ ...m })),
    }));
  }

  private broadcastParties(inst: WorldInstance, notice?: string): void {
    const parties = this.serializeParties(inst);
    for (const peer of inst.players.values()) {
      if (!peer.connected) continue;
      this.callbacks.sendToPlayer(peer.id, {
        type: 'world:party_update',
        parties,
        notice,
      });
    }
  }

  public joinWorld(params: {
    playerId: string;
    playerName: string;
    baseFighterId?: PlayableId;
    creationInput?: OpenWorldCreationInput;
    savedProfile?: Partial<OpenWorldCharacterProfile>;
    savedJournal?: Partial<PlayerJournalState>;
    savedSociety?: Partial<PlayerSocietyState>;
    preferredInstanceId?: string;
  }): {
    instance: NetWorldInstanceInfo;
    profile: OpenWorldCharacterProfile;
    journal: PlayerJournalState;
    society: PlayerSocietyState;
    authenticated: boolean;
  } {
    const cleanName = (params.creationInput?.displayName ?? params.playerName).trim().slice(0, 20) || 'Sorcerer';
    const requestedRig: PlayableId | undefined =
      params.creationInput?.appearance?.baseFighterId ??
      (params.baseFighterId && PLAYABLE_FIGHTERS[params.baseFighterId] ? params.baseFighterId : undefined);
    const authInfo = this.connectionAuth.get(params.playerId) ?? null;
    const authenticated = Boolean(authInfo?.uid);

    // If rejoining from a disconnected/grace state in an active instance, replace cleanly
    const existingInstId = this.playerToInstance.get(params.playerId);
    if (existingInstId) {
      this.leaveWorld(params.playerId);
    }

    const inst = this.findOrCreateSuitableInstance(params.preferredInstanceId);

    const creationPayload: OpenWorldCreationInput = {
      displayName: cleanName,
      historicalEra: params.creationInput?.historicalEra ?? 'Modern Era (2018)',
      appearance: {
        ...params.creationInput?.appearance,
        baseFighterId: requestedRig,
      },
    };

    let profile: OpenWorldCharacterProfile;
    let journal: PlayerJournalState;
    let society: PlayerSocietyState;
    if (authenticated && authInfo) {
      const cached = this.verifiedAccountCharacters.get(authInfo.uid);
      if (cached) {
        profile = cached;
      } else {
        const generated = generateFirstLifeSorcerer(creationPayload, {
          accountUid: authInfo.uid,
          characterId: `owc_${authInfo.uid}`.slice(0, 128),
          rng: this.rng,
        });
        profile = params.savedProfile
          ? sanitizeSavedProfileMerge(generated, params.savedProfile)
          : generated;
        this.verifiedAccountCharacters.set(authInfo.uid, profile);
      }

      const cachedJournal = this.verifiedAccountJournals.get(authInfo.uid);
      if (cachedJournal) {
        journal = cachedJournal;
      } else {
        journal = sanitizeSavedJournalMerge(params.savedJournal);
        this.verifiedAccountJournals.set(authInfo.uid, journal);
      }

      const cachedSociety = this.verifiedAccountSocieties.get(authInfo.uid);
      if (cachedSociety) {
        society = cachedSociety;
      } else {
        society = sanitizeSavedSocietyMerge(createInitialPlayerSocietyState(profile), params.savedSociety);
        this.verifiedAccountSocieties.set(authInfo.uid, society);
      }
    } else {
      // Unauthenticated guests NEVER trust savedProfile, savedJournal, or savedSociety and remain ephemeral
      profile = generateFirstLifeSorcerer(creationPayload, {
        accountUid: null,
        characterId: `guest_${params.playerId}`,
        rng: this.rng,
      });
      journal = createEmptyPlayerJournal();
      society = createInitialPlayerSocietyState(profile);
    }

    // Slight radial spawn spread at Shibuya Scramble Plaza so players don't stack identically
    const spawnAngle = ((inst.players.size % 12) / 12) * Math.PI * 2;
    const spawnRadius = inst.players.size === 0 ? 0 : 2.6;
    const defaultSpawn = resolveOpenWorldCollisions(
      Math.cos(spawnAngle) * spawnRadius,
      0,
      8 + Math.sin(spawnAngle) * spawnRadius,
    );

    const hasSavedCoords = authenticated && Boolean(params.savedProfile?.lastPosition);
    const spawnX = hasSavedCoords || (authenticated && this.verifiedAccountCharacters.has(authInfo!.uid) && params.savedProfile === undefined && profile.discoveredLocations.length > 1)
      ? profile.lastPosition.x
      : defaultSpawn.x;
    const spawnY = hasSavedCoords ? profile.lastPosition.y : 0;
    const spawnZ = hasSavedCoords ? profile.lastPosition.z : defaultSpawn.z;
    const spawnYaw = hasSavedCoords ? profile.lastPosition.yaw : 0;

    profile.lastPosition = { x: spawnX, y: spawnY, z: spawnZ, yaw: spawnYaw };

    const session: WorldPlayerSession = {
      id: params.playerId,
      authenticated,
      verifiedUid: authInfo?.uid ?? null,
      connected: true,
      disconnectedAt: null,
      instanceId: inst.id,
      profile,
      journal,
      society,
      partyId: null,
      talkingNpcId: null,
      talkingNodeId: null,
      x: spawnX,
      y: spawnY,
      z: spawnZ,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: spawnYaw,
      pitch: 0,
      isMoving: false,
      isDashing: false,
      dashTimer: 0,
      dashCooldown: 0,
      interactableCooldownUntil: new Map(),
      trainingCooldownUntil: new Map(),
      advanceTimeCooldownUntil: 0,
      anomalyCooldownUntil: new Map(),
      simTimeAccum: 0,
      input: {
        seq: 0,
        forward: 0,
        right: 0,
        yaw: spawnYaw,
        pitch: 0,
        jump: false,
        dash: false,
      },
    };

    inst.players.set(params.playerId, session);
    this.playerToInstance.set(params.playerId, inst.id);

    const instanceInfo: NetWorldInstanceInfo = {
      instanceId: inst.id,
      regionId: inst.regionId,
      regionName: inst.regionName,
      playerCount: inst.players.size,
      capacity: inst.capacity,
      totalWorldPlayers: this.getTotalPlayerCount(),
    };

    const clock = getWorldClockInfo(inst.worldClockSec);
    recomputeEconomyPricesAndConditions(this.globalSociety, clock.worldHour);

    this.callbacks.sendToPlayer(params.playerId, {
      type: 'world:joined',
      instance: instanceInfo,
      profile,
      authenticated,
      journal,
      worldSim: this.buildWorldSimSnapshot(inst),
      parties: this.serializeParties(inst),
      society: serializeSocietySnapshot(this.globalSociety, society),
      playerSociety: society,
    });

    return { instance: instanceInfo, profile, journal, society, authenticated };
  }

  private removeSessionFromParty(inst: WorldInstance, session: WorldPlayerSession): void {
    if (!session.partyId) return;
    const party = inst.parties.get(session.partyId);
    session.partyId = null;
    if (!party) return;
    party.members = party.members.filter((m) => m.playerId !== session.id);
    if (party.members.length === 0) {
      inst.parties.delete(party.partyId);
    } else if (party.leaderId === session.id) {
      const nextLeader = party.members.find((m) => m.connected) ?? party.members[0];
      party.leaderId = nextLeader.playerId;
      nextLeader.role = 'leader';
    }
    this.broadcastParties(inst);
  }

  public leaveWorld(playerId: string, reason?: string): boolean {
    const instId = this.playerToInstance.get(playerId);
    if (!instId) return false;
    this.playerToInstance.delete(playerId);
    const inst = this.instances.get(instId);
    if (inst) {
      const session = inst.players.get(playerId);
      if (session) {
        if (session.talkingNpcId) {
          inst.npcs.get(session.talkingNpcId)?.talkingPlayerIds.delete(playerId);
        }
        this.removeSessionFromParty(inst, session);
      }
      inst.players.delete(playerId);
    }
    this.pruneIdleSecondaryInstances();
    if (reason !== undefined) {
      this.callbacks.sendToPlayer(playerId, { type: 'world:left', reason });
    }
    return true;
  }

  public handlePlayerDisconnect(playerId: string, nowMs = Date.now()): void {
    const session = this.getPlayerSession(playerId);
    const inst = this.getInstanceForPlayer(playerId);
    if (!session) return;
    session.connected = false;
    session.disconnectedAt = nowMs;
    session.input.forward = 0;
    session.input.right = 0;
    session.input.jump = false;
    session.input.dash = false;
    if (session.talkingNpcId && inst) {
      inst.npcs.get(session.talkingNpcId)?.talkingPlayerIds.delete(playerId);
      session.talkingNpcId = null;
      session.talkingNodeId = null;
    }
    if (session.partyId && inst) {
      const party = inst.parties.get(session.partyId);
      const member = party?.members.find((m) => m.playerId === playerId);
      if (member) {
        member.connected = false;
        this.broadcastParties(inst);
      }
    }
  }

  public handlePlayerReconnect(playerId: string, playerName?: string): NetWorldInstanceInfo | null {
    const session = this.getPlayerSession(playerId);
    if (!session) return null;
    const inst = this.instances.get(session.instanceId);
    if (!inst) return null;

    session.connected = true;
    session.disconnectedAt = null;
    if (playerName && playerName.trim().length > 0) {
      session.profile.displayName = playerName.trim().slice(0, 20);
    }
    if (session.partyId) {
      const party = inst.parties.get(session.partyId);
      const member = party?.members.find((m) => m.playerId === playerId);
      if (member) {
        member.connected = true;
        member.name = session.profile.displayName;
        this.broadcastParties(inst);
      }
    }

    const info: NetWorldInstanceInfo = {
      instanceId: inst.id,
      regionId: inst.regionId,
      regionName: inst.regionName,
      playerCount: inst.players.size,
      capacity: inst.capacity,
      totalWorldPlayers: this.getTotalPlayerCount(),
    };

    this.callbacks.sendToPlayer(playerId, {
      type: 'world:joined',
      instance: info,
      profile: session.profile,
      authenticated: session.authenticated,
      journal: session.journal,
      worldSim: this.buildWorldSimSnapshot(inst),
      parties: this.serializeParties(inst),
      society: serializeSocietySnapshot(this.globalSociety, session.society),
      playerSociety: session.society,
    });
    return info;
  }

  public handleWorldInput(
    playerId: string,
    msg: {
      seq: number;
      forward: number;
      right: number;
      yaw: number;
      pitch: number;
      jump: boolean;
      dash: boolean;
      reportedX?: number;
      reportedZ?: number;
    },
  ): void {
    const session = this.getPlayerSession(playerId);
    if (!session || !session.connected) return;
    if (!Number.isFinite(msg.yaw) || !Number.isFinite(msg.pitch)) {
      this.callbacks.sendToPlayer(playerId, {
        type: 'world:error',
        code: 'INVALID_INPUT',
        message: 'Non-finite look orientation rejected by server.',
      });
      return;
    }

    session.input = {
      seq: msg.seq,
      forward: Number.isFinite(msg.forward) ? Math.max(-1, Math.min(1, msg.forward)) : 0,
      right: Number.isFinite(msg.right) ? Math.max(-1, Math.min(1, msg.right)) : 0,
      yaw: msg.yaw,
      pitch: Math.max(-1.35, Math.min(1.35, msg.pitch)),
      jump: session.input.jump || Boolean(msg.jump),
      dash: session.input.dash || Boolean(msg.dash),
      reportedX: msg.reportedX,
      reportedZ: msg.reportedZ,
    };
  }

  public handleInteract(
    playerId: string,
    interactableId: string,
    nowMs = Date.now(),
  ): WorldInteractionResultMsg | { error: string; code: string } {
    const session = this.getPlayerSession(playerId);
    const inst = this.getInstanceForPlayer(playerId);
    if (!session || !inst) {
      const err = { code: 'NOT_IN_WORLD', error: 'Player is not inside an active Open World instance.' };
      this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
      return err;
    }

    const obj: OpenWorldInteractableDef | undefined = OPEN_WORLD_INTERACTABLES.find(
      (i) => i.id === interactableId,
    );
    if (!obj) {
      const err = { code: 'INVALID_INTERACTABLE', error: `Unknown interactable object: ${interactableId}` };
      this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
      return err;
    }

    const flatDist = Math.hypot(session.x - obj.x, session.z - obj.z);
    const vertDist = Math.abs(session.y - obj.y);
    if (flatDist > obj.interactRadius + 1.25 || vertDist > 3.5) {
      const err = {
        code: 'OUT_OF_RANGE',
        error: `Too far from ${obj.name} (${flatDist.toFixed(1)}m > ${obj.interactRadius}m).`,
      };
      this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
      return err;
    }

    const cooldownUntil = session.interactableCooldownUntil.get(obj.id) ?? 0;
    if (nowMs < cooldownUntil) {
      const remainSec = Math.ceil((cooldownUntil - nowMs) / 1000);
      const cooldownResult: WorldInteractionResultMsg = {
        type: 'world:interaction_result',
        interactableId: obj.id,
        interactableName: obj.name,
        kind: obj.kind,
        success: false,
        message: `${obj.name} recharging (${remainSec}s remaining).`,
        cooldownSec: remainSec,
        profile: session.profile,
      };
      this.callbacks.sendToPlayer(playerId, cooldownResult);
      return cooldownResult;
    }

    session.interactableCooldownUntil.set(obj.id, nowMs + obj.cooldownSec * 1000);
    if (!session.profile.completedInteractions.includes(obj.id)) {
      session.profile.completedInteractions.push(obj.id);
    }

    let message = obj.description;
    let rewardSummary: string | undefined;

    switch (obj.kind) {
      case 'shrine_altar': {
        session.profile.cursedEnergy.current = session.profile.cursedEnergy.max;
        session.profile.progression.fatigue = 0;
        session.profile.attributes.mentalFortitude = Math.min(
          100,
          session.profile.attributes.mentalFortitude + 2,
        );
        session.profile.purifiedWards += 1;
        session.profile.cursedRemnants += 1;
        message = 'Purification Rite Complete — Cursed Energy restored & fatigue cleansed.';
        rewardSummary = '+1 Remnant · +1 Ward · +2 Fortitude · Fatigue 0';
        break;
      }
      case 'training_pillar': {
        const activityId: TrainingActivityId =
          obj.id === 'training_post_alpha' ? 'physical_conditioning' : 'technique_practice';
        const outcome = applyTrainingActivity(session.profile, activityId, {
          districtId: obj.districtId,
        });
        if (!outcome.success) {
          message = outcome.message;
          rewardSummary = 'Recover or switch drill';
        } else {
          const qUpdated = recordQuestProgress(session.journal, 'complete_training', activityId, 1, { nowMs });
          if (qUpdated.length > 0) {
            this.callbacks.sendToPlayer(playerId, {
              type: 'world:journal_update',
              journal: session.journal,
              profile: session.profile,
              notice: 'Quest training objective updated.',
            });
          }
          message = outcome.unlockedApplication
            ? `${obj.name}: ${outcome.message}`
            : `${session.profile.innateTechnique.name} resonated against ${obj.name}!`;
          rewardSummary = outcome.summary;
        }
        break;
      }
      case 'cursed_cache': {
        session.profile.cursedRemnants += 2;
        session.profile.attributes.perception = Math.min(
          100,
          session.profile.attributes.perception + 1,
        );
        const existingRelic = session.profile.relics.find((r) => r.id === 'cursed_seal_shard');
        if (existingRelic) {
          existingRelic.quantity += 1;
        } else {
          session.profile.relics.push({
            id: 'cursed_seal_shard',
            name: 'Sealed Cursed Shard',
            grade: 'Grade 2',
            quantity: 1,
          });
        }
        message = 'Cursed Seal unsealed — recovered concentrated remnants & sharpened Perception.';
        rewardSummary = '+2 Cursed Remnants · +1 Shard · +1 Perception';
        break;
      }
      case 'ward_beacon': {
        session.profile.purifiedWards += 1;
        if (session.profile.innateTechnique.usesCursedEnergy) {
          session.profile.cursedEnergy.current = Math.min(
            session.profile.cursedEnergy.max,
            session.profile.cursedEnergy.current + 45,
          );
          session.profile.attributes.cursedControl = Math.min(
            100,
            session.profile.attributes.cursedControl + 1,
          );
          session.profile.cursedEnergy.controlRating = session.profile.attributes.cursedControl;
          rewardSummary = '+1 Ward · +1 CE Control · +45 CE';
        } else {
          session.profile.attributes.perception = Math.min(
            100,
            session.profile.attributes.perception + 2,
          );
          rewardSummary = '+1 Ward · +2 Perception';
        }
        const unlocked = checkAndUnlockTechniqueApplications(session.profile);
        message = unlocked
          ? `${obj.name} synchronized — Unlocked ${unlocked}!`
          : `${obj.name} synchronized with Shibuya Veil.`;
        break;
      }
      case 'plaque_terminal': {
        const firstRead = !session.profile.completedInteractions.includes(`${obj.id}_insight`);
        if (firstRead) {
          session.profile.completedInteractions.push(`${obj.id}_insight`);
          session.profile.attributes.perception = Math.min(
            100,
            session.profile.attributes.perception + 1,
          );
        }
        message = `Sector Status: ${inst.id} (${inst.players.size}/${inst.capacity} Sorcerers). Age ${session.profile.age} (${session.profile.lifetimeStage}) · ${session.profile.discoveredLocations.length}/${OPEN_WORLD_DISTRICTS.length} districts.`;
        rewardSummary = firstRead ? 'Veil Telemetry Updated · +1 Perception' : 'Veil Telemetry Updated';
        break;
      }
      case 'future_mission_board': {
        const outcome = applyTrainingActivity(session.profile, 'combat_simulation', {
          districtId: obj.districtId,
        });
        if (outcome.success) {
          const qUpdated = recordQuestProgress(session.journal, 'complete_training', 'combat_simulation', 1, { nowMs });
          if (qUpdated.length > 0) {
            this.callbacks.sendToPlayer(playerId, {
              type: 'world:journal_update',
              journal: session.journal,
              profile: session.profile,
              notice: 'Quest combat drill objective updated.',
            });
          }
        }
        const firstTime = !session.profile.completedInteractions.includes(`${obj.id}_briefed`);
        if (firstTime) {
          session.profile.completedInteractions.push(`${obj.id}_briefed`);
          session.profile.cursedRemnants += 1;
        }
        if (outcome.success) {
          session.society.yen = Math.min(10_000_000, session.society.yen + 180);
          applyReputationChange(session.society.reputation, {
            professionalCredibility: 1,
            orgStanding: { org_jujutsu_tech: 2 },
          });
        }
        message = outcome.success
          ? `Field Spar & Assignment Complete: ${outcome.message}`
          : outcome.message;
        rewardSummary = firstTime && outcome.success
          ? `${outcome.summary ?? ''} · +1 Remnant · +180¥`
          : outcome.success
            ? `${outcome.summary ?? ''} · +180¥`
            : outcome.summary;
        break;
      }
      case 'future_vendor_stall': {
        const simOut = advanceSimulationTime(session.profile, 15, {
          resetDailyFatigueRecovery: true,
        });
        session.profile.cursedEnergy.current = session.profile.cursedEnergy.max;
        applyReputationChange(session.society.reputation, {
          publicReputation: 1,
          orgStanding: { org_curse_espresso: 1 },
        });
        message = simOut.stageChanged
          ? `Night Café Respite (+15 days) — Entered ${simOut.newStage} at age ${simOut.newAge}!`
          : `Night Café Respite — Fatigue cleared & CE restored (+15 sim days, Age ${simOut.newAge}).`;
        rewardSummary = `Fatigue ${session.profile.progression.fatigue}/100 · Day ${session.profile.progression.simDaysElapsed}`;
        break;
      }
    }

    this.persistVerifiedSession(session);

    const result: WorldInteractionResultMsg = {
      type: 'world:interaction_result',
      interactableId: obj.id,
      interactableName: obj.name,
      kind: obj.kind,
      success: true,
      message,
      rewardSummary,
      cooldownSec: obj.cooldownSec,
      profile: session.profile,
    };

    this.callbacks.sendToPlayer(playerId, result);

    // Broadcast interaction VFX to all connected players in the same instance
    for (const peer of inst.players.values()) {
      if (!peer.connected) continue;
      this.callbacks.sendToPlayer(peer.id, {
        type: 'world:vfx',
        x: obj.x,
        y: obj.y + 1.2,
        z: obj.z,
        color: obj.color,
        actorId: playerId,
        label: obj.name,
      });
    }

    return result;
  }

  public handleTrain(
    playerId: string,
    activityId: TrainingActivityId,
    nowMs = Date.now(),
  ): WorldProgressionResultMsg | { error: string; code: string } {
    const session = this.getPlayerSession(playerId);
    const inst = this.getInstanceForPlayer(playerId);
    if (!session || !inst) {
      const err = { code: 'NOT_IN_WORLD', error: 'Player is not inside an active Open World instance.' };
      this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
      return err;
    }

    const act = TRAINING_ACTIVITIES[activityId];
    if (!act) {
      const err = { code: 'INVALID_ACTIVITY', error: `Unknown training activity: ${String(activityId)}` };
      this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
      return err;
    }

    const cdUntil = session.trainingCooldownUntil.get(activityId) ?? 0;
    if (nowMs < cdUntil) {
      const remainSec = Math.ceil((cdUntil - nowMs) / 1000);
      const res: WorldProgressionResultMsg = {
        type: 'world:progression_result',
        activityId,
        success: false,
        message: `${act.name} cooling down (${remainSec}s remaining).`,
        cooldownSec: remainSec,
        profile: session.profile,
      };
      this.callbacks.sendToPlayer(playerId, res);
      return res;
    }

    const district = getDistrictAtPosition(session.x, session.z);
    const outcome = applyTrainingActivity(session.profile, activityId, {
      districtId: district?.id ?? session.profile.lastDistrictId,
    });

    if (outcome.success) {
      session.trainingCooldownUntil.set(activityId, nowMs + outcome.cooldownSec * 1000);
      const qUpdated = recordQuestProgress(session.journal, 'complete_training', activityId, 1, { nowMs });
      this.persistVerifiedSession(session);
      if (qUpdated.length > 0) {
        this.callbacks.sendToPlayer(playerId, {
          type: 'world:journal_update',
          journal: session.journal,
          profile: session.profile,
          notice: `Training logged toward active quest.`,
        });
      }
      for (const peer of inst.players.values()) {
        if (!peer.connected) continue;
        this.callbacks.sendToPlayer(peer.id, {
          type: 'world:vfx',
          x: session.x,
          y: session.y + 1.2,
          z: session.z,
          color: session.profile.appearance.primaryColor,
          actorId: playerId,
          label: act.name,
        });
      }
    }

    const msg: WorldProgressionResultMsg = {
      type: 'world:progression_result',
      activityId,
      success: outcome.success,
      message: outcome.message,
      rewardSummary: outcome.summary,
      cooldownSec: outcome.success ? outcome.cooldownSec : 0,
      unlockedApplication: outcome.unlockedApplication,
      profile: session.profile,
    };
    this.callbacks.sendToPlayer(playerId, msg);
    return msg;
  }

  public handleAdvanceTime(
    playerId: string,
    days: number,
    nowMs = Date.now(),
  ): WorldProgressionResultMsg | { error: string; code: string } {
    const session = this.getPlayerSession(playerId);
    if (!session) {
      const err = { code: 'NOT_IN_WORLD', error: 'Player is not inside an active Open World instance.' };
      this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
      return err;
    }

    if (!Number.isFinite(days) || days < 1 || days > 90) {
      const err = { code: 'INVALID_TIME_STEP', error: 'Simulation rest cycle must be between 1 and 90 days.' };
      this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
      return err;
    }

    if (nowMs < session.advanceTimeCooldownUntil) {
      const remainSec = Math.ceil((session.advanceTimeCooldownUntil - nowMs) / 1000);
      const res: WorldProgressionResultMsg = {
        type: 'world:progression_result',
        activityId: 'advance_sim_time',
        success: false,
        message: `Rest & seasonal cycle cooling down (${remainSec}s remaining).`,
        cooldownSec: remainSec,
        profile: session.profile,
      };
      this.callbacks.sendToPlayer(playerId, res);
      return res;
    }

    session.advanceTimeCooldownUntil = nowMs + 4000;
    const out = advanceSimulationTime(session.profile, Math.floor(days), {
      resetDailyFatigueRecovery: true,
    });
    if (session.profile.innateTechnique.usesCursedEnergy) {
      session.profile.cursedEnergy.current = session.profile.cursedEnergy.max;
    }
    this.persistVerifiedSession(session);

    const res: WorldProgressionResultMsg = {
      type: 'world:progression_result',
      activityId: 'advance_sim_time',
      success: true,
      message: out.stageChanged
        ? `Advanced ${out.daysAdvanced} days — Entered ${out.newStage} (Age ${out.newAge})!`
        : `Rested ${out.daysAdvanced} simulation days (Day ${session.profile.progression.simDaysElapsed} · Age ${out.newAge}).`,
      rewardSummary: `Fatigue ${session.profile.progression.fatigue}/100 · Daily training limits reset`,
      cooldownSec: 4,
      stageChangedTo: out.stageChanged ? out.newStage : undefined,
      profile: session.profile,
    };
    this.callbacks.sendToPlayer(playerId, res);
    return res;
  }

  private persistVerifiedSession(session: WorldPlayerSession): void {
    if (!session.verifiedUid) return;
    this.verifiedAccountCharacters.set(session.verifiedUid, session.profile);
    this.verifiedAccountJournals.set(session.verifiedUid, session.journal);
    this.verifiedAccountSocieties.set(session.verifiedUid, session.society);
  }

  private getDialogueContext(
    inst: WorldInstance,
    session: WorldPlayerSession,
    npcId: string,
  ) {
    const clock = getWorldClockInfo(inst.worldClockSec);
    return {
      profile: session.profile,
      journal: session.journal,
      npcId,
      timePhase: clock.timePhase,
      worldEventFlags: Array.from(inst.worldEventFlags.values()),
      playerSociety: session.society,
      society: this.globalSociety,
    };
  }

  private canAdvanceObjectiveRespectingStage(
    journal: PlayerJournalState,
    questId: string,
    objectiveId: string,
  ): boolean {
    const def = getQuestDefinition(questId);
    const prog = journal.quests[questId];
    if (!def || !prog || prog.status !== 'active') return false;
    const obj = def.objectives.find((o) => o.id === objectiveId);
    if (!obj) return false;
    for (const prev of def.objectives) {
      if (!prev.optional && prev.stage < obj.stage && (prog.objectiveProgress[prev.id] ?? 0) < prev.requiredCount) {
        return false;
      }
    }
    return true;
  }

  public handleNpcTalk(
    playerId: string,
    npcId: string,
    nowMs = Date.now(),
  ): OpenWorldDialogueView | { error: string; code: string } {
    const session = this.getPlayerSession(playerId);
    const inst = this.getInstanceForPlayer(playerId);
    if (!session || !inst) {
      const err = { code: 'NOT_IN_WORLD', error: 'Player is not inside an active Open World instance.' };
      this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
      return err;
    }

    const npc = getNpcDefinition(npcId);
    const rec = inst.npcs.get(npcId);
    if (!npc || !rec) {
      const err = { code: 'INVALID_NPC', error: `Unknown NPC: ${npcId}` };
      this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
      return err;
    }

    const flatDist = Math.hypot(session.x - rec.x, session.z - rec.z);
    const vertDist = Math.abs(session.y - rec.y);
    if (flatDist > 5.5 || vertDist > 3.5) {
      const err = {
        code: 'OUT_OF_RANGE',
        error: `Move closer to ${npc.name} (${flatDist.toFixed(1)}m > 5.5m).`,
      };
      this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
      return err;
    }

    if (session.talkingNpcId && session.talkingNpcId !== npcId) {
      inst.npcs.get(session.talkingNpcId)?.talkingPlayerIds.delete(playerId);
    }

    rec.talkingPlayerIds.add(playerId);
    rec.isMoving = false;
    rec.yaw = Math.atan2(-(session.x - rec.x), -(session.z - rec.z));
    session.talkingNpcId = npcId;

    const clock = getWorldClockInfo(inst.worldClockSec);
    const rel = session.journal.relationships[npcId] ?? createDefaultRelationship(npc);
    session.journal.relationships[npcId] = rel;

    // Anti-spam: talking alone only increments familiarity (+1) once per Shibuya world day
    let journalChanged = false;
    if (rel.lastTalkWorldDay !== clock.worldDay) {
      rel.lastTalkWorldDay = clock.worldDay;
      rel.talkCount += 1;
      applyRelationshipDelta(rel, { familiarity: 1 });
      journalChanged = true;
    }

    // Advance stage-ready speak_npc objectives (stage 1 immediately, or final report if earlier stages done)
    for (const def of SHIBUYA_QUESTS) {
      const prog = session.journal.quests[def.id];
      if (!prog || prog.status !== 'active') continue;
      for (const obj of def.objectives) {
        if (obj.type === 'speak_npc' && obj.targetId === npcId && (prog.objectiveProgress[obj.id] ?? 0) < obj.requiredCount) {
          if (obj.stage === 1 || this.canAdvanceObjectiveRespectingStage(session.journal, def.id, obj.id)) {
            recordQuestProgress(session.journal, 'speak_npc', npcId, 1, {
              specificQuestId: def.id,
              specificObjectiveId: obj.id,
              nowMs,
            });
            journalChanged = true;
          }
        }
      }
    }

    if (journalChanged) {
      session.journal.updatedAtMs = nowMs;
      this.persistVerifiedSession(session);
      this.callbacks.sendToPlayer(playerId, {
        type: 'world:journal_update',
        journal: session.journal,
      });
    }

    const ctx = this.getDialogueContext(inst, session, npcId);
    const view = buildNpcDialogueView(npc, { activityLabel: rec.activityLabel, moodBias: rec.moodBias }, ctx);
    session.talkingNodeId = view.nodeId;

    this.callbacks.sendToPlayer(playerId, {
      type: 'world:npc_dialogue',
      dialogue: view,
    });
    return view;
  }

  public handleNpcChoice(
    playerId: string,
    npcId: string,
    nodeId: string,
    optionId: string,
    nowMs = Date.now(),
  ): OpenWorldDialogueView | null | { error: string; code: string } {
    const session = this.getPlayerSession(playerId);
    const inst = this.getInstanceForPlayer(playerId);
    if (!session || !inst) {
      const err = { code: 'NOT_IN_WORLD', error: 'Player is not inside an active Open World instance.' };
      this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
      return err;
    }

    const npc = getNpcDefinition(npcId);
    const rec = inst.npcs.get(npcId);
    if (!npc || !rec) {
      const err = { code: 'INVALID_NPC', error: `Unknown NPC: ${npcId}` };
      this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
      return err;
    }

    const flatDist = Math.hypot(session.x - rec.x, session.z - rec.z);
    if (flatDist > 6.5) {
      this.handleNpcClose(playerId, npcId, 'Moved out of conversation range.');
      return null;
    }

    const found = findDialogueOption(npc, nodeId, optionId);
    if (!found) {
      const err = { code: 'INVALID_DIALOGUE_OPTION', error: 'Selected dialogue choice is no longer valid.' };
      this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
      return err;
    }

    const ctx = this.getDialogueContext(inst, session, npcId);
    if (!evaluateDialogueCondition(found.option.condition, ctx)) {
      const err = { code: 'CONDITION_NOT_MET', error: 'Dialogue branch prerequisites are not satisfied.' };
      this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
      return err;
    }

    const clock = getWorldClockInfo(inst.worldClockSec);
    const cons = found.option.consequence;
    const rel = session.journal.relationships[npcId] ?? createDefaultRelationship(npc);
    session.journal.relationships[npcId] = rel;

    let notice: string | undefined;
    let rewardSummary: string | undefined;
    let unlockedApp: string | undefined;
    let profileUpdated = false;

    if (cons) {
      if (cons.consumeItems && cons.consumeItems.length > 0) {
        const missing = cons.consumeItems.find((item) => !session.journal.inventoryItems.includes(item));
        if (missing) {
          const err = { code: 'MISSING_ITEM', error: `Missing required item: ${missing}` };
          this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
          return err;
        }
        session.journal.inventoryItems = session.journal.inventoryItems.filter(
          (i) => !cons.consumeItems!.includes(i),
        );
      }

      if (cons.grantItems) {
        for (const item of cons.grantItems) {
          if (!session.journal.inventoryItems.includes(item) && session.journal.inventoryItems.length < 32) {
            session.journal.inventoryItems.push(item);
          }
        }
      }

      if (cons.relationshipDelta) {
        applyRelationshipDelta(rel, cons.relationshipDelta);
        propagateSocialReputation(session.journal, npcId, cons.relationshipDelta, clock.worldDay);
      }

      if (cons.keptPromise) rel.keptPromises += 1;
      if (cons.brokenPromise) rel.brokenPromises += 1;

      if (cons.addMemories) {
        for (const mem of cons.addMemories) {
          if (!rel.memories.includes(mem) && rel.memories.length < 24) {
            rel.memories.push(mem);
          }
        }
      }
      if (cons.removeMemories && cons.removeMemories.length > 0) {
        rel.memories = rel.memories.filter((m) => !cons.removeMemories!.includes(m));
      }

      if (cons.setPlayerFlags) {
        for (const fl of cons.setPlayerFlags) {
          if (!session.journal.playerFlags.includes(fl) && session.journal.playerFlags.length < 40) {
            session.journal.playerFlags.push(fl);
          }
        }
      }
      if (cons.clearPlayerFlags && cons.clearPlayerFlags.length > 0) {
        session.journal.playerFlags = session.journal.playerFlags.filter(
          (fl) => !cons.clearPlayerFlags!.includes(fl),
        );
      }

      if (cons.grantClues) {
        for (const cId of cons.grantClues) {
          if (!session.journal.discoveredClues.includes(cId) && getRumorClueDefinition(cId)) {
            session.journal.discoveredClues.push(cId);
            recordQuestProgress(session.journal, 'investigate_clue', cId, 1, { nowMs });
          }
        }
      }
      if (cons.verifyClues) {
        for (const cId of cons.verifyClues) {
          if (!session.journal.verifiedClues.includes(cId) && getRumorClueDefinition(cId)) {
            session.journal.verifiedClues.push(cId);
          }
        }
      }

      if (cons.setWorldEventFlag) {
        inst.worldEventFlags.add(cons.setWorldEventFlag);
      }

      if (cons.startQuestId) {
        const started = startQuestForPlayer(
          session.journal,
          cons.startQuestId,
          clock.worldDay,
          session.profile,
          nowMs,
        );
        if (started.ok) {
          const qDef = getQuestDefinition(cons.startQuestId);
          notice = `Quest Accepted: ${qDef?.title ?? cons.startQuestId}`;
        }
      }

      if (cons.advanceQuestAction) {
        const { questId, objectiveId } = cons.advanceQuestAction;
        const qDef = getQuestDefinition(questId);
        const objDef = qDef?.objectives.find((o) => o.id === objectiveId);
        if (qDef && objDef) {
          const allowAdvance =
            objDef.type !== 'speak_npc' ||
            objDef.stage === 1 ||
            this.canAdvanceObjectiveRespectingStage(session.journal, questId, objectiveId);
          if (!allowAdvance) {
            notice = `Complete earlier objectives in ${qDef.title} before turning in.`;
          } else {
            recordQuestProgress(session.journal, objDef.type, objDef.targetId, 1, {
              specificQuestId: questId,
              specificObjectiveId: objectiveId,
              nowMs,
            });
            const prog = session.journal.quests[questId];
            if (prog && prog.status === 'active' && areAllObjectivesComplete(qDef, prog)) {
              const claimRes = completeAndClaimQuestReward(
                session.journal,
                session.profile,
                questId,
                clock.worldDay,
                nowMs,
                session.society,
              );
              if (claimRes.ok) {
                profileUpdated = true;
                rewardSummary = claimRes.rewardSummary;
                unlockedApp = claimRes.unlockedApp;
                notice = `Quest Completed: ${qDef.title}`;
              }
            }
          }
        }
      }

      if (cons.completeDecision) {
        const { questId, objectiveId, decisionId, failQuestId } = cons.completeDecision;
        if (failQuestId) {
          failQuestForPlayer(
            session.journal,
            failQuestId,
            'Case closed under falsified Bureau findings — permanently locked.',
            nowMs,
          );
          notice = `Quest Failed: ${getQuestDefinition(failQuestId)?.title ?? failQuestId}`;
        } else {
          const qDef = getQuestDefinition(questId);
          recordQuestProgress(session.journal, 'make_decision', npcId, 1, {
            specificQuestId: questId,
            specificObjectiveId: objectiveId,
            decisionId,
            nowMs,
          });
          const prog = session.journal.quests[questId];
          if (qDef && prog && prog.status === 'active' && areAllObjectivesComplete(qDef, prog)) {
            const claimRes = completeAndClaimQuestReward(
              session.journal,
              session.profile,
              questId,
              clock.worldDay,
              nowMs,
              session.society,
            );
            if (claimRes.ok) {
              profileUpdated = true;
              rewardSummary = claimRes.rewardSummary;
              unlockedApp = claimRes.unlockedApp;
              notice = `Quest Completed: ${qDef.title}`;
            }
          }
        }
      }

      rel.lastMood = rec.moodBias;
      session.journal.updatedAtMs = nowMs;
      this.persistVerifiedSession(session);
      this.callbacks.sendToPlayer(playerId, {
        type: 'world:journal_update',
        journal: session.journal,
        profile: profileUpdated ? session.profile : undefined,
        notice,
        rewardSummary,
        unlockedApplication: unlockedApp,
      });
    }

    if (!found.option.nextNodeId) {
      rec.talkingPlayerIds.delete(playerId);
      session.talkingNpcId = null;
      session.talkingNodeId = null;
      this.callbacks.sendToPlayer(playerId, {
        type: 'world:npc_dialogue',
        dialogue: null,
        rewardSummary,
        unlockedApplication: unlockedApp,
      });
      return null;
    }

    const nextCtx = this.getDialogueContext(inst, session, npcId);
    const nextView = buildNpcDialogueView(
      npc,
      { activityLabel: rec.activityLabel, moodBias: rec.moodBias },
      nextCtx,
      found.option.nextNodeId,
    );
    session.talkingNodeId = nextView.nodeId;
    this.callbacks.sendToPlayer(playerId, {
      type: 'world:npc_dialogue',
      dialogue: nextView,
      rewardSummary,
      unlockedApplication: unlockedApp,
    });
    return nextView;
  }

  public handleNpcClose(playerId: string, npcId?: string, closedReason?: string): void {
    const session = this.getPlayerSession(playerId);
    const inst = this.getInstanceForPlayer(playerId);
    if (!session || !inst) return;
    const targetNpcId = npcId ?? session.talkingNpcId;
    if (targetNpcId) {
      inst.npcs.get(targetNpcId)?.talkingPlayerIds.delete(playerId);
    }
    session.talkingNpcId = null;
    session.talkingNodeId = null;
    this.callbacks.sendToPlayer(playerId, {
      type: 'world:npc_dialogue',
      dialogue: null,
      closedReason,
    });
  }

  public handleInvestigateClue(
    playerId: string,
    clueId: string,
    nowMs = Date.now(),
  ): { ok: boolean; notice: string } | { error: string; code: string } {
    const session = this.getPlayerSession(playerId);
    const inst = this.getInstanceForPlayer(playerId);
    if (!session || !inst) {
      const err = { code: 'NOT_IN_WORLD', error: 'Player is not inside an active Open World instance.' };
      this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
      return err;
    }

    const clue = getRumorClueDefinition(clueId);
    if (!clue || !clue.sceneNode) {
      const err = { code: 'INVALID_CLUE', error: `Unknown scene clue: ${clueId}` };
      this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
      return err;
    }

    const flatDist = Math.hypot(session.x - clue.sceneNode.x, session.z - clue.sceneNode.z);
    const vertDist = Math.abs(session.y - clue.sceneNode.y);
    if (flatDist > clue.sceneNode.radius + 1.8 || vertDist > 3.5) {
      const err = {
        code: 'OUT_OF_RANGE',
        error: `Too far from ${clue.title} (${flatDist.toFixed(1)}m).`,
      };
      this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
      return err;
    }

    const alreadyDiscovered = session.journal.discoveredClues.includes(clue.id);
    if (!alreadyDiscovered) {
      session.journal.discoveredClues.push(clue.id);
    }
    if (clue.id === 'clue_yuzu_satchel_collected') {
      if (!session.journal.inventoryItems.includes('item_yuzu_herb_satchel')) {
        session.journal.inventoryItems.push('item_yuzu_herb_satchel');
      }
      recordQuestProgress(session.journal, 'collect_item', 'item_yuzu_herb_satchel', 1, { nowMs });
    }
    recordQuestProgress(session.journal, 'investigate_clue', clue.id, 1, { nowMs });
    session.journal.updatedAtMs = nowMs;
    this.persistVerifiedSession(session);

    const notice = alreadyDiscovered
      ? `Reviewed Evidence: ${clue.title}`
      : `Clue Logged: ${clue.title}`;

    this.callbacks.sendToPlayer(playerId, {
      type: 'world:journal_update',
      journal: session.journal,
      notice,
    });

    // Co-op Party sync for shared investigation clues
    if (session.partyId) {
      const party = inst.parties.get(session.partyId);
      if (party) {
        for (const member of party.members) {
          if (member.playerId === playerId || !member.connected) continue;
          const mSession = inst.players.get(member.playerId);
          if (!mSession) continue;
          if (!mSession.journal.discoveredClues.includes(clue.id)) {
            mSession.journal.discoveredClues.push(clue.id);
          }
          const qUpdated = recordQuestProgress(mSession.journal, 'investigate_clue', clue.id, 1, { nowMs });
          if (qUpdated.length > 0) {
            mSession.journal.updatedAtMs = nowMs;
            this.persistVerifiedSession(mSession);
            this.callbacks.sendToPlayer(mSession.id, {
              type: 'world:journal_update',
              journal: mSession.journal,
              notice: `Co-op Sync: ${session.profile.displayName} logged ${clue.title}`,
            });
          }
        }
      }
    }

    for (const peer of inst.players.values()) {
      if (!peer.connected) continue;
      this.callbacks.sendToPlayer(peer.id, {
        type: 'world:vfx',
        x: clue.sceneNode.x,
        y: clue.sceneNode.y + 1.1,
        z: clue.sceneNode.z,
        color: clue.sceneNode.color,
        actorId: playerId,
        label: clue.title,
      });
    }

    return { ok: true, notice };
  }

  public handleEngageAnomaly(
    playerId: string,
    anomalyId: string,
    nowMs = Date.now(),
  ): { ok: boolean; suppressed: boolean; integrity: number; notice: string } | { error: string; code: string } {
    const session = this.getPlayerSession(playerId);
    const inst = this.getInstanceForPlayer(playerId);
    if (!session || !inst) {
      const err = { code: 'NOT_IN_WORLD', error: 'Player is not inside an active Open World instance.' };
      this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
      return err;
    }

    const def = SHIBUYA_ANOMALIES.find((a) => a.id === anomalyId);
    const anom = inst.anomalies.get(anomalyId);
    if (!def || !anom) {
      const err = { code: 'INVALID_ANOMALY', error: `Unknown anomaly: ${anomalyId}` };
      this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
      return err;
    }

    const flatDist = Math.hypot(session.x - anom.x, session.z - anom.z);
    if (flatDist > def.radius + 2.5) {
      const err = {
        code: 'OUT_OF_RANGE',
        error: `Move closer to ${anom.name} (${flatDist.toFixed(1)}m).`,
      };
      this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
      return err;
    }

    if (!anom.active) {
      const notice = `${anom.name} already suppressed (reforming in ${Math.ceil(anom.respawnSec)}s).`;
      this.callbacks.sendToPlayer(playerId, {
        type: 'world:journal_update',
        journal: session.journal,
        notice,
      });
      return { ok: true, suppressed: false, integrity: 0, notice };
    }

    const cdUntil = session.anomalyCooldownUntil.get(anomalyId) ?? 0;
    if (nowMs < cdUntil) {
      return {
        ok: false,
        suppressed: false,
        integrity: anom.integrity,
        notice: `Recovering strike stance (${Math.ceil((cdUntil - nowMs) / 1000)}s)...`,
      };
    }

    session.anomalyCooldownUntil.set(anomalyId, nowMs + 1400);
    let nearbyPartyAllies = 0;
    const party = session.partyId ? inst.parties.get(session.partyId) : undefined;
    if (party) {
      for (const m of party.members) {
        if (m.playerId === playerId || !m.connected) continue;
        const ms = inst.players.get(m.playerId);
        if (ms && Math.hypot(ms.x - anom.x, ms.z - anom.z) <= 22) {
          nearbyPartyAllies += 1;
        }
      }
    }

    let powerScale = 1.0;
    if (session.profile.innateTechnique.usesCursedEnergy) {
      if (session.profile.cursedEnergy.current >= 12) {
        session.profile.cursedEnergy.current -= 12;
      } else {
        powerScale = 0.72;
      }
    }

    const baseDamage =
      36 +
      Math.round(session.profile.techniqueMastery * 0.45) +
      Math.round(session.profile.attributes.strength * 0.25) +
      nearbyPartyAllies * 20;
    const damage = Math.max(22, Math.round(baseDamage * powerScale));
    anom.integrity = Math.max(0, anom.integrity - damage);

    for (const peer of inst.players.values()) {
      if (!peer.connected) continue;
      this.callbacks.sendToPlayer(peer.id, {
        type: 'world:vfx',
        x: anom.x,
        y: anom.y + 1.6,
        z: anom.z,
        color: anom.color,
        actorId: playerId,
        label: anom.integrity <= 0 ? `${anom.name} Dispersed!` : `${anom.name} -${damage}`,
      });
    }

    if (anom.integrity > 0) {
      const notice = `Struck ${anom.name} (-${damage} integrity · ${anom.integrity}/${anom.maxIntegrity} left)`;
      this.callbacks.sendToPlayer(playerId, {
        type: 'world:journal_update',
        journal: session.journal,
        profile: session.profile,
        notice,
      });
      return { ok: true, suppressed: false, integrity: anom.integrity, notice };
    }

    anom.active = false;
    anom.respawnSec = 35;

    const creditedSessions: WorldPlayerSession[] = [session];
    if (party) {
      for (const m of party.members) {
        if (m.playerId === playerId || !m.connected) continue;
        const ms = inst.players.get(m.playerId);
        if (ms) creditedSessions.push(ms);
      }
    }

    const distState = this.globalSociety.districts[anom.districtId];
    if (distState) {
      distState.damageLevel = Math.max(2, distState.damageLevel - 5);
    }

    for (const targetSession of creditedSessions) {
      targetSession.profile.cursedRemnants = Math.min(999, targetSession.profile.cursedRemnants + 1);
      targetSession.profile.progression.practicalCombatExp += 5;
      applyReputationChange(targetSession.society.reputation, {
        publicReputation: 2,
        sorcererReputation: 3,
        professionalCredibility: 2,
        orgStanding: { org_jujutsu_tech: 3, org_siib: 2 },
      });
      targetSession.society.yen = Math.min(10_000_000, targetSession.society.yen + 320);
      for (const [orgId, mem] of Object.entries(targetSession.society.memberships)) {
        mem.standing = targetSession.society.reputation.organizationalStanding[orgId] ?? mem.standing;
      }
      recordQuestProgress(targetSession.journal, 'defeat_anomaly', anom.id, 1, { nowMs });
      targetSession.journal.updatedAtMs = nowMs;
      targetSession.society.updatedAtMs = nowMs;
      this.persistVerifiedSession(targetSession);
      this.callbacks.sendToPlayer(targetSession.id, {
        type: 'world:journal_update',
        journal: targetSession.journal,
        profile: targetSession.profile,
        notice:
          creditedSessions.length > 1
            ? `Co-op Sync: ${anom.name} suppressed (+1 Remnant, +320¥, +5 Combat EXP)`
            : `${anom.name} suppressed! (+1 Remnant, +320¥, +5 Combat EXP)`,
      });
      this.callbacks.sendToPlayer(targetSession.id, {
        type: 'world:society_update',
        society: serializeSocietySnapshot(this.globalSociety, targetSession.society),
        playerSociety: targetSession.society,
        profile: targetSession.profile,
        ok: true,
      });
    }

    return {
      ok: true,
      suppressed: true,
      integrity: 0,
      notice: `${anom.name} suppressed!`,
    };
  }

  public handleQuestAction(
    playerId: string,
    action: 'accept' | 'claim' | 'abandon',
    questId: string,
    nowMs = Date.now(),
  ): { ok: boolean; notice: string } | { error: string; code: string } {
    const session = this.getPlayerSession(playerId);
    const inst = this.getInstanceForPlayer(playerId);
    if (!session || !inst) {
      const err = { code: 'NOT_IN_WORLD', error: 'Player is not inside an active Open World instance.' };
      this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
      return err;
    }

    const qDef = getQuestDefinition(questId);
    if (!qDef) {
      const err = { code: 'INVALID_QUEST', error: `Unknown quest: ${questId}` };
      this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
      return err;
    }

    const clock = getWorldClockInfo(inst.worldClockSec);

    if (action === 'accept') {
      const res = startQuestForPlayer(session.journal, questId, clock.worldDay, session.profile, nowMs);
      if (!res.ok) {
        const err = { code: 'QUEST_PREREQ_FAILED', error: res.reason ?? 'Cannot accept quest.' };
        this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
        return err;
      }
      this.persistVerifiedSession(session);
      const notice = `Accepted Quest: ${qDef.title}`;
      this.callbacks.sendToPlayer(playerId, {
        type: 'world:journal_update',
        journal: session.journal,
        notice,
      });
      return { ok: true, notice };
    }

    if (action === 'claim') {
      const claimRes = completeAndClaimQuestReward(
        session.journal,
        session.profile,
        questId,
        clock.worldDay,
        nowMs,
        session.society,
      );
      if (!claimRes.ok) {
        const err = { code: 'QUEST_CLAIM_FAILED', error: claimRes.reason ?? 'Cannot claim reward.' };
        this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
        return err;
      }
      this.persistVerifiedSession(session);
      const notice = `Quest Completed: ${qDef.title}`;
      this.callbacks.sendToPlayer(playerId, {
        type: 'world:journal_update',
        journal: session.journal,
        profile: session.profile,
        notice,
        rewardSummary: claimRes.rewardSummary,
        unlockedApplication: claimRes.unlockedApp,
      });
      this.callbacks.sendToPlayer(playerId, {
        type: 'world:society_update',
        society: serializeSocietySnapshot(this.globalSociety, session.society),
        playerSociety: session.society,
        profile: session.profile,
        ok: true,
      });
      return { ok: true, notice };
    }

    // abandon
    const existing = session.journal.quests[questId];
    if (!existing || existing.status !== 'active') {
      const err = { code: 'QUEST_NOT_ACTIVE', error: 'Only active quests can be abandoned.' };
      this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
      return err;
    }
    delete session.journal.quests[questId];
    session.journal.updatedAtMs = nowMs;
    this.persistVerifiedSession(session);
    const notice = `Abandoned Quest: ${qDef.title}`;
    this.callbacks.sendToPlayer(playerId, {
      type: 'world:journal_update',
      journal: session.journal,
      notice,
    });
    return { ok: true, notice };
  }

  public handlePartyAction(
    playerId: string,
    msg: {
      action: 'create' | 'join' | 'leave' | 'set_quest';
      partyId?: string;
      partyName?: string;
      questId?: string | null;
    },
    nowMs = Date.now(),
  ): CoOpPartyState | null | { error: string; code: string } {
    const session = this.getPlayerSession(playerId);
    const inst = this.getInstanceForPlayer(playerId);
    if (!session || !inst) {
      const err = { code: 'NOT_IN_WORLD', error: 'Player is not inside an active Open World instance.' };
      this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
      return err;
    }

    const clock = getWorldClockInfo(inst.worldClockSec);

    if (msg.action === 'leave') {
      this.removeSessionFromParty(inst, session);
      return null;
    }

    if (msg.action === 'create') {
      this.removeSessionFromParty(inst, session);
      const partyId = `party_${inst.nextPartySeq++}`;
      const cleanPartyName =
        (msg.partyName ?? `${session.profile.displayName}'s Squad`).trim().slice(0, 24) ||
        `Squad ${inst.nextPartySeq}`;
      const validQuestId =
        msg.questId && SHIBUYA_QUESTS.some((q) => q.id === msg.questId && q.cooperativeSupported)
          ? msg.questId
          : null;

      const party: CoOpPartyState = {
        partyId,
        partyName: cleanPartyName,
        leaderId: playerId,
        activeSharedQuestId: validQuestId,
        members: [
          {
            playerId,
            name: session.profile.displayName,
            districtId: session.profile.lastDistrictId,
            connected: true,
            role: 'leader',
          },
        ],
        createdAtMs: nowMs,
      };
      inst.parties.set(partyId, party);
      session.partyId = partyId;
      if (validQuestId) {
        const startRes = startQuestForPlayer(
          session.journal,
          validQuestId,
          clock.worldDay,
          session.profile,
          nowMs,
        );
        if (startRes.ok) {
          this.persistVerifiedSession(session);
          this.callbacks.sendToPlayer(playerId, {
            type: 'world:journal_update',
            journal: session.journal,
            notice: `Co-op Quest Accepted: ${getQuestDefinition(validQuestId)?.title ?? validQuestId}`,
          });
        }
      }
      this.broadcastParties(inst, `${cleanPartyName} formed.`);
      return party;
    }

    if (msg.action === 'join') {
      const party = msg.partyId ? inst.parties.get(msg.partyId) : undefined;
      if (!party) {
        const err = { code: 'PARTY_NOT_FOUND', error: 'Target Co-op Group no longer exists.' };
        this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
        return err;
      }
      if (party.partyId === session.partyId) return party;
      if (party.members.length >= 4) {
        const err = { code: 'PARTY_FULL', error: 'Co-op Group is already at max capacity (4).' };
        this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
        return err;
      }
      this.removeSessionFromParty(inst, session);
      party.members.push({
        playerId,
        name: session.profile.displayName,
        districtId: session.profile.lastDistrictId,
        connected: true,
        role: 'member',
      });
      session.partyId = party.partyId;
      if (party.activeSharedQuestId) {
        const startRes = startQuestForPlayer(
          session.journal,
          party.activeSharedQuestId,
          clock.worldDay,
          session.profile,
          nowMs,
        );
        if (startRes.ok) {
          this.persistVerifiedSession(session);
          this.callbacks.sendToPlayer(playerId, {
            type: 'world:journal_update',
            journal: session.journal,
            notice: `Synced Shared Quest: ${getQuestDefinition(party.activeSharedQuestId)?.title ?? party.activeSharedQuestId}`,
          });
        }
      }
      this.broadcastParties(inst, `${session.profile.displayName} joined ${party.partyName}.`);
      return party;
    }

    // set_quest
    const party = session.partyId ? inst.parties.get(session.partyId) : undefined;
    if (!party || party.leaderId !== playerId) {
      const err = { code: 'NOT_PARTY_LEADER', error: 'Only the Co-op Group leader can set the shared quest.' };
      this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: err.code, message: err.error });
      return err;
    }
    const nextQuestId =
      msg.questId && SHIBUYA_QUESTS.some((q) => q.id === msg.questId && q.cooperativeSupported)
        ? msg.questId
        : null;
    party.activeSharedQuestId = nextQuestId;
    if (nextQuestId) {
      const qTitle = getQuestDefinition(nextQuestId)?.title ?? nextQuestId;
      for (const m of party.members) {
        if (!m.connected) continue;
        const ms = inst.players.get(m.playerId);
        if (!ms) continue;
        const startRes = startQuestForPlayer(ms.journal, nextQuestId, clock.worldDay, ms.profile, nowMs);
        if (startRes.ok) {
          this.persistVerifiedSession(ms);
          this.callbacks.sendToPlayer(ms.id, {
            type: 'world:journal_update',
            journal: ms.journal,
            notice: `Shared Co-op Quest Selected: ${qTitle}`,
          });
        }
      }
      this.broadcastParties(inst, `${party.partyName} selected ${qTitle}.`);
    } else {
      this.broadcastParties(inst, `${party.partyName} cleared shared quest.`);
    }
    return party;
  }

  public handleSocietyAction(
    playerId: string,
    action: SocietyActionPayload,
    nowMs = Date.now(),
  ): { ok: boolean; notice: string; code?: string } {
    const session = this.getPlayerSession(playerId);
    const inst = this.getInstanceForPlayer(playerId);
    if (!session || !inst) {
      const notice = 'Player is not inside an active Open World instance.';
      this.callbacks.sendToPlayer(playerId, { type: 'world:error', code: 'NOT_IN_WORLD', message: notice });
      return { ok: false, code: 'NOT_IN_WORLD', notice };
    }

    const clock = getWorldClockInfo(inst.worldClockSec);
    recomputeEconomyPricesAndConditions(this.globalSociety, clock.worldHour);

    const sendFail = (code: string, notice: string) => {
      this.callbacks.sendToPlayer(playerId, {
        type: 'world:society_update',
        society: serializeSocietySnapshot(this.globalSociety, session.society),
        playerSociety: session.society,
        notice,
        ok: false,
      });
      return { ok: false, code, notice };
    };

    const sendSuccess = (notice: string, broadcastAll = false, includeProfile = false) => {
      this.persistVerifiedSession(session);
      if (broadcastAll) {
        this.saveSocietySnapshotToDisk();
        for (const worldInst of this.instances.values()) {
          for (const peer of worldInst.players.values()) {
            if (!peer.connected) continue;
            this.callbacks.sendToPlayer(peer.id, {
              type: 'world:society_update',
              society: serializeSocietySnapshot(this.globalSociety, peer.society),
              playerSociety: peer.society,
              profile: peer.id === playerId && includeProfile ? peer.profile : undefined,
              notice: peer.id === playerId ? notice : undefined,
              ok: true,
            });
          }
        }
      } else {
        this.callbacks.sendToPlayer(playerId, {
          type: 'world:society_update',
          society: serializeSocietySnapshot(this.globalSociety, session.society),
          playerSociety: session.society,
          profile: includeProfile ? session.profile : undefined,
          notice,
          ok: true,
        });
      }
      return { ok: true, notice };
    };

    switch (action.kind) {
      case 'join_org': {
        const orgDef = getOrganizationDefinition(action.orgId);
        if (!orgDef) return sendFail('INVALID_ORG', 'Unknown organization.');
        const elig = checkOrgJoinEligibility(orgDef, session.profile, session.society);
        if (!elig.ok) return sendFail('ORG_INELIGIBLE', elig.reason ?? 'Cannot join organization.');
        applyReputationChange(session.society.reputation, {
          politicalInfluence: 2,
          orgStanding: { [orgDef.id]: 6 },
          clanRecognition: orgDef.linkedClanId ? { [orgDef.linkedClanId]: 5 } : undefined,
        });
        const standing = session.society.reputation.organizationalStanding[orgDef.id] ?? 6;
        session.society.memberships[orgDef.id] = createMembershipEntry(
          orgDef,
          standing,
          this.globalSociety.worldDay,
        );
        if (orgDef.linkedClanId && !session.society.affiliatedClanId) {
          session.society.affiliatedClanId = orgDef.linkedClanId;
        }
        session.society.updatedAtMs = nowMs;
        return sendSuccess(`Joined ${orgDef.name} as ${orgDef.ranks[0]?.title ?? 'Associate'}.`);
      }

      case 'leave_org': {
        const orgDef = getOrganizationDefinition(action.orgId);
        if (!orgDef || !session.society.memberships[action.orgId]) {
          return sendFail('NOT_MEMBER', 'You do not hold active membership in that organization.');
        }
        delete session.society.memberships[action.orgId];
        applyReputationChange(session.society.reputation, {
          orgStanding: { [action.orgId]: -8 },
        });
        session.society.updatedAtMs = nowMs;
        return sendSuccess(`Resigned from ${orgDef.shortName}.`);
      }

      case 'request_promotion': {
        const orgDef = getOrganizationDefinition(action.orgId);
        const mem = session.society.memberships[action.orgId];
        if (!orgDef || !mem) {
          return sendFail('NOT_MEMBER', 'Join the organization before requesting rank advancement.');
        }
        const nextRank = orgDef.ranks[mem.rankIndex + 1];
        if (!nextRank) {
          return sendFail('MAX_RANK', `Already hold highest standing rank in ${orgDef.shortName}.`);
        }
        const currentStanding = session.society.reputation.organizationalStanding[action.orgId] ?? mem.standing;
        mem.standing = currentStanding;
        if (currentStanding < nextRank.minStanding) {
          return sendFail(
            'LOW_STANDING',
            `Requires ${nextRank.minStanding} ${orgDef.shortName} Standing (currently ${currentStanding}).`,
          );
        }
        if (session.society.reputation.professionalCredibility < nextRank.minCredibility) {
          return sendFail(
            'LOW_CREDIBILITY',
            `Requires ${nextRank.minCredibility} Credibility (currently ${session.society.reputation.professionalCredibility}).`,
          );
        }
        mem.rankIndex = nextRank.index;
        mem.rankTitle = nextRank.title;
        applyReputationChange(session.society.reputation, {
          sorcererReputation: 3,
          politicalInfluence: 3,
        });
        session.society.updatedAtMs = nowMs;
        return sendSuccess(`Promoted in ${orgDef.shortName} to ${nextRank.title}!`);
      }

      case 'claim_stipend': {
        const orgDef = getOrganizationDefinition(action.orgId);
        const mem = session.society.memberships[action.orgId];
        const orgRt = this.globalSociety.organizations[action.orgId];
        if (!orgDef || !mem || !orgRt) {
          return sendFail('NOT_MEMBER', 'Join the organization to draw a rank stipend.');
        }
        const currentDay = Math.max(this.globalSociety.worldDay, clock.worldDay);
        if (mem.stipendLastClaimedDay >= currentDay) {
          return sendFail('STIPEND_CLAIMED', `Day ${currentDay} stipend already drawn from ${orgDef.shortName}.`);
        }
        const rank = orgDef.ranks[mem.rankIndex] ?? orgDef.ranks[0];
        const amount = rank?.dailyStipendYen ?? 500;
        if (orgRt.treasuryYen < amount) {
          return sendFail('ORG_LOW_TREASURY', `${orgDef.shortName} treasury cannot disburse stipends right now.`);
        }
        if (!recordTransactionNonce(session.society, action.txNonce)) {
          return sendFail('DUPLICATE_TX', 'Duplicate stipend claim rejected.');
        }
        orgRt.treasuryYen -= amount;
        mem.stipendLastClaimedDay = currentDay;
        session.society.yen = Math.min(10_000_000, session.society.yen + amount);
        session.society.updatedAtMs = nowMs;
        return sendSuccess(`Drew Day ${currentDay} ${rank.title} stipend: +${amount}¥ from ${orgDef.shortName}.`, true);
      }

      case 'complete_org_contract': {
        const orgDef = getOrganizationDefinition(action.orgId);
        const mem = session.society.memberships[action.orgId];
        const orgRt = this.globalSociety.organizations[action.orgId];
        if (!orgDef || !mem || !orgRt) {
          return sendFail('NOT_MEMBER', 'Membership required to accept faction contracts.');
        }
        const contract = orgDef.contracts.find((c) => c.id === action.contractId);
        if (!contract) return sendFail('INVALID_CONTRACT', 'Unknown organization contract.');
        if (mem.rankIndex < contract.minRankIndex) {
          return sendFail('LOW_RANK', `Requires Rank ${contract.minRankIndex + 1} in ${orgDef.shortName}.`);
        }
        const cdKey = `ctr_${contract.id}`;
        const cdUntil = session.society.workCooldowns[cdKey] ?? 0;
        if (nowMs < cdUntil) {
          return sendFail('CONTRACT_COOLDOWN', `${contract.title} ready in ${Math.ceil((cdUntil - nowMs) / 1000)}s.`);
        }
        if (session.profile.progression.fatigue >= 90) {
          return sendFail('TOO_FATIGUED', 'Too fatigued for faction field work—rest or use a tonic.');
        }
        if (
          session.profile.innateTechnique.usesCursedEnergy &&
          contract.ceCost > 0 &&
          session.profile.cursedEnergy.current < contract.ceCost
        ) {
          return sendFail('LOW_CE', `Need ${contract.ceCost} Cursed Energy for ${contract.title}.`);
        }
        if (!recordTransactionNonce(session.society, action.txNonce)) {
          return sendFail('DUPLICATE_TX', 'Duplicate contract submission rejected.');
        }

        session.society.workCooldowns[cdKey] = nowMs + contract.cooldownSec * 1000;
        session.profile.progression.fatigue = Math.min(100, session.profile.progression.fatigue + contract.fatigueCost);
        if (session.profile.innateTechnique.usesCursedEnergy && contract.ceCost > 0) {
          session.profile.cursedEnergy.current = Math.max(0, session.profile.cursedEnergy.current - contract.ceCost);
        }

        const credMult = 1 + Math.max(0, session.society.reputation.professionalCredibility) * 0.004;
        const pay = Math.round(contract.basePayYen * credMult);
        session.society.yen = Math.min(10_000_000, session.society.yen + pay);
        orgRt.treasuryYen += 320;
        orgRt.influence = Math.min(99, orgRt.influence + 1);
        const dist = this.globalSociety.districts[contract.districtId];
        if (dist && contract.publicRepGain > 0) {
          dist.damageLevel = Math.max(2, dist.damageLevel - 2);
        }

        applyReputationChange(session.society.reputation, {
          publicReputation: contract.publicRepGain,
          sorcererReputation: contract.sorcererRepGain,
          professionalCredibility: contract.credibilityGain,
          trustworthiness: 2,
          politicalInfluence: 1,
          orgStanding: { [orgDef.id]: contract.standingGain },
        });
        mem.standing = session.society.reputation.organizationalStanding[orgDef.id] ?? mem.standing;
        session.society.updatedAtMs = nowMs;
        return sendSuccess(
          `Completed ${contract.title}: +${pay}¥ · +${contract.standingGain} ${orgDef.shortName} Standing`,
          true,
          true,
        );
      }

      case 'buy_item': {
        if (!isValidBusinessId(action.businessId) || !isValidMarketItemId(action.itemId)) {
          return sendFail('INVALID_TARGET', 'Invalid business or item selection.');
        }
        const tx = executeBuyItem({
          globalState: this.globalSociety,
          playerSociety: session.society,
          businessId: action.businessId,
          itemId: action.itemId,
          quantity: action.quantity,
          txNonce: action.txNonce,
          nowMs,
        });
        if (!tx.ok) return sendFail(tx.code ?? 'TX_FAILED', tx.message);
        recomputeEconomyPricesAndConditions(this.globalSociety, clock.worldHour);
        return sendSuccess(tx.message, true);
      }

      case 'sell_item': {
        if (!isValidBusinessId(action.businessId) || !isValidMarketItemId(action.itemId)) {
          return sendFail('INVALID_TARGET', 'Invalid business or item selection.');
        }
        const tx = executeSellItem({
          globalState: this.globalSociety,
          playerSociety: session.society,
          businessId: action.businessId,
          itemId: action.itemId,
          quantity: action.quantity,
          txNonce: action.txNonce,
          nowMs,
        });
        if (!tx.ok) return sendFail(tx.code ?? 'TX_FAILED', tx.message);
        recomputeEconomyPricesAndConditions(this.globalSociety, clock.worldHour);
        return sendSuccess(tx.message, true);
      }

      case 'exchange_remnant': {
        if (!isValidBusinessId(action.businessId)) {
          return sendFail('INVALID_TARGET', 'Invalid exchange counter.');
        }
        const tx = executeExchangeRemnant({
          globalState: this.globalSociety,
          playerProfile: session.profile,
          playerSociety: session.society,
          businessId: action.businessId,
          direction: action.direction,
          quantity: action.quantity,
          txNonce: action.txNonce,
          nowMs,
        });
        if (!tx.ok) return sendFail(tx.code ?? 'TX_FAILED', tx.message);
        recomputeEconomyPricesAndConditions(this.globalSociety, clock.worldHour);
        return sendSuccess(tx.message, true, true);
      }

      case 'use_item': {
        if (!isValidMarketItemId(action.itemId)) {
          return sendFail('INVALID_TARGET', 'Invalid market item.');
        }
        const tx = executeUseMarketItem({
          playerProfile: session.profile,
          playerSociety: session.society,
          itemId: action.itemId,
          nowMs,
        });
        if (!tx.ok) return sendFail(tx.code ?? 'TX_FAILED', tx.message);
        return sendSuccess(tx.message, false, true);
      }

      case 'work_shift': {
        if (!isValidBusinessId(action.businessId)) {
          return sendFail('INVALID_BUSINESS', 'Unknown workplace.');
        }
        const tx = executeWorkShift({
          globalState: this.globalSociety,
          playerProfile: session.profile,
          playerSociety: session.society,
          businessId: action.businessId,
          txNonce: action.txNonce,
          nowMs,
        });
        if (!tx.ok) return sendFail(tx.code ?? 'TX_FAILED', tx.message);
        recomputeEconomyPricesAndConditions(this.globalSociety, clock.worldHour);
        return sendSuccess(tx.message, true, true);
      }

      case 'political_action': {
        if (!(VALID_ORG_IDS as readonly string[]).includes(action.orgId)) {
          return sendFail('INVALID_ORG', 'Unknown organization.');
        }
        const pol = executePoliticalAction({
          globalState: this.globalSociety,
          playerProfile: session.profile,
          playerSociety: session.society,
          orgId: action.orgId as OrganizationId,
          stance: action.stance,
          txNonce: action.txNonce,
          nowMs,
        });
        if (!pol.ok) return sendFail(pol.code ?? 'POLITICAL_FAILED', pol.message);
        recomputeEconomyPricesAndConditions(this.globalSociety, clock.worldHour);
        return sendSuccess(pol.message, true);
      }

      case 'uncover_secret': {
        const evt =
          this.globalSociety.activeEvents.find((e) => e.id === action.eventId) ??
          this.globalSociety.recentEvents.find((e) => e.id === action.eventId);
        if (!evt) return sendFail('INVALID_EVENT', 'Event record not found.');
        if (session.society.knownSecretIds.includes(evt.id)) {
          return sendSuccess(`Secret intelligence already logged for ${evt.title}.`);
        }
        const eligible =
          session.society.reputation.professionalCredibility >= 12 ||
          session.society.reputation.politicalInfluence >= 10 ||
          Boolean(session.society.memberships.org_siib) ||
          Boolean(session.society.memberships.org_ash_market) ||
          session.journal.verifiedClues.length >= 1 ||
          session.journal.discoveredClues.length >= 2;
        if (!eligible) {
          return sendFail(
            'LOW_INVESTIGATION_ACCESS',
            'Need Credibility 12+, Influence 10+, 2+ Clues, or SIIB/Ash Alley ties to uncover secret accounts.',
          );
        }
        session.society.knownSecretIds.push(evt.id);
        if (session.society.knownSecretIds.length > 32) {
          session.society.knownSecretIds.splice(0, session.society.knownSecretIds.length - 32);
        }
        applyReputationChange(session.society.reputation, {
          professionalCredibility: 4,
          politicalInfluence: 2,
        });
        session.society.updatedAtMs = nowMs;
        return sendSuccess(`Uncovered suppressed account for "${evt.title}".`);
      }
    }
  }

  public step(dt: number, nowMs = Date.now()): void {
    const expiredPlayers: string[] = [];

    for (const inst of this.instances.values()) {
      inst.worldClockSec += dt;
      const clock = getWorldClockInfo(inst.worldClockSec);

      const activePlayerPositions: Array<{ x: number; z: number }> = [];
      let partyUpdatedThisTick = false;

      for (const session of inst.players.values()) {
        if (!session.connected && session.disconnectedAt !== null) {
          if (nowMs - session.disconnectedAt >= this.reconnectGraceMs) {
            expiredPlayers.push(session.id);
          }
          continue;
        }

        if (session.dashCooldown > 0) session.dashCooldown = Math.max(0, session.dashCooldown - dt);
        if (session.dashTimer > 0) {
          session.dashTimer = Math.max(0, session.dashTimer - dt);
          if (session.dashTimer <= 0) session.isDashing = false;
        }

        const wantDash = session.input.dash && session.dashCooldown <= 0;
        const moveRes = validateAndStepOpenWorldMovement({
          x: session.x,
          y: session.y,
          z: session.z,
          vx: session.vx,
          vy: session.vy,
          vz: session.vz,
          forward: session.input.forward,
          right: session.input.right,
          yaw: session.input.yaw,
          jump: session.input.jump,
          dash: wantDash,
          dashCooldownRemaining: session.dashCooldown,
          dt,
          reportedX: session.input.reportedX,
          reportedZ: session.input.reportedZ,
        });

        session.input.jump = false;
        session.input.dash = false;
        session.input.reportedX = undefined;
        session.input.reportedZ = undefined;

        if (!moveRes.accepted && moveRes.reason) {
          this.callbacks.sendToPlayer(session.id, {
            type: 'world:error',
            code: moveRes.reason,
            message: 'Movement correction applied by authoritative server.',
          });
        }

        session.x = moveRes.x;
        session.y = moveRes.y;
        session.z = moveRes.z;
        session.vx = moveRes.vx;
        session.vy = moveRes.vy;
        session.vz = moveRes.vz;
        session.yaw = session.input.yaw;
        session.pitch = session.input.pitch;
        session.isMoving = moveRes.isMoving;
        activePlayerPositions.push({ x: session.x, z: session.z });

        if (wantDash) {
          session.isDashing = true;
          session.dashTimer = 0.22;
          session.dashCooldown = 0.85;
        }

        if (
          session.profile.innateTechnique.usesCursedEnergy &&
          session.profile.cursedEnergy.current < session.profile.cursedEnergy.max
        ) {
          session.profile.cursedEnergy.current = Math.min(
            session.profile.cursedEnergy.max,
            session.profile.cursedEnergy.current + 8 * dt,
          );
        }

        session.simTimeAccum += dt;
        if (session.simTimeAccum >= this.simSecondsPerDay) {
          const daysToStep = Math.floor(session.simTimeAccum / this.simSecondsPerDay);
          session.simTimeAccum -= daysToStep * this.simSecondsPerDay;
          const timeOut = advanceSimulationTime(session.profile, daysToStep);
          if (timeOut.stageChanged) {
            this.callbacks.sendToPlayer(session.id, {
              type: 'world:progression_result',
              activityId: 'life_stage_transition',
              success: true,
              message: `Life Stage Reached: ${timeOut.newStage} (Age ${timeOut.newAge})`,
              cooldownSec: 0,
              stageChangedTo: timeOut.newStage,
              profile: session.profile,
            });
          }
        }

        session.profile.lastPosition = {
          x: session.x,
          y: session.y,
          z: session.z,
          yaw: session.yaw,
        };

        const district = getDistrictAtPosition(session.x, session.z);
        if (district) {
          if (session.profile.lastDistrictId !== district.id) {
            session.profile.lastDistrictId = district.id;
            if (session.partyId) {
              const pMember = inst.parties
                .get(session.partyId)
                ?.members.find((m) => m.playerId === session.id);
              if (pMember && pMember.districtId !== district.id) {
                pMember.districtId = district.id;
                partyUpdatedThisTick = true;
              }
            }
          }

          if (!session.profile.discoveredLocations.includes(district.id)) {
            session.profile.discoveredLocations.push(district.id);
            this.callbacks.sendToPlayer(session.id, {
              type: 'world:discovery',
              districtId: district.id,
              districtName: district.name,
              jpLabel: district.jpLabel,
              totalDiscovered: session.profile.discoveredLocations.length,
              totalDistricts: OPEN_WORLD_DISTRICTS.length,
            });
          }

          const visitUpdated = recordQuestProgress(session.journal, 'visit_location', district.id, 1, {
            nowMs,
          });
          if (visitUpdated.length > 0) {
            this.persistVerifiedSession(session);
            this.callbacks.sendToPlayer(session.id, {
              type: 'world:journal_update',
              journal: session.journal,
            });
          }
        }

        if (session.talkingNpcId) {
          const talkingRec = inst.npcs.get(session.talkingNpcId);
          if (talkingRec && Math.hypot(session.x - talkingRec.x, session.z - talkingRec.z) > 7.5) {
            this.handleNpcClose(session.id, session.talkingNpcId, 'Moved out of conversation range.');
          }
        }
      }

      // Advance living NPC schedules and smooth waypoint walking
      stepNpcRuntimeMap(inst.npcs, clock.worldHour, activePlayerPositions, dt);

      // Keep NPCs oriented toward active conversationalists
      for (const rec of inst.npcs.values()) {
        if (rec.talkingPlayerIds.size === 0) continue;
        for (const pid of rec.talkingPlayerIds) {
          const speaker = inst.players.get(pid);
          if (speaker && speaker.connected) {
            rec.yaw = Math.atan2(-(speaker.x - rec.x), -(speaker.z - rec.z));
            break;
          }
        }
      }

      // Tick anomaly respawn timers
      for (const anom of inst.anomalies.values()) {
        if (!anom.active) {
          anom.respawnSec = Math.max(0, anom.respawnSec - dt);
          if (anom.respawnSec <= 0) {
            anom.active = true;
            anom.respawnSec = 0;
            anom.integrity = anom.maxIntegrity;
          }
        }
      }

      if (partyUpdatedThisTick) {
        this.broadcastParties(inst);
      }
    }

    // Step global living Shibuya society across all shards on wall-clock schedule
    const primaryInst = Array.from(this.instances.values())[0];
    const currentWorldHour = primaryInst ? getWorldClockInfo(primaryInst.worldClockSec).worldHour : INITIAL_WORLD_HOUR;
    const flooredHour = Math.floor(currentWorldHour);
    if (flooredHour !== this.lastKnownBusinessHour) {
      this.lastKnownBusinessHour = flooredHour;
      recomputeEconomyPricesAndConditions(this.globalSociety, currentWorldHour);
    }

    this.societyCycleAccum += dt;
    if (this.societyCycleAccum >= this.societyCycleRealSec) {
      while (this.societyCycleAccum >= this.societyCycleRealSec) {
        this.societyCycleAccum -= this.societyCycleRealSec;
        stepSingleSocietyCycle(this.globalSociety, currentWorldHour, this.rng);
      }
      this.globalSociety.lastCatchUpRealMs = nowMs;
      this.saveSocietySnapshotToDisk();
      this.broadcastSocietyState();
    }

    for (const pid of expiredPlayers) {
      this.leaveWorld(pid);
    }

    const totalWorldPlayers = this.getTotalPlayerCount();
    for (const inst of this.instances.values()) {
      if (inst.players.size === 0) continue;

      const netPlayers: NetOpenWorldPlayer[] = Array.from(inst.players.values()).map((p) => ({
        id: p.id,
        characterId: p.profile.characterId,
        name: p.profile.displayName,
        baseFighterId: p.profile.appearance.baseFighterId,
        appearance: p.profile.appearance,
        authenticated: p.authenticated,
        connected: p.connected,
        potentialTier: p.profile.attributes.potentialTier,
        techniqueMastery: p.profile.techniqueMastery,
        x: p.x,
        y: p.y,
        z: p.z,
        vx: p.vx,
        vy: p.vy,
        vz: p.vz,
        yaw: p.yaw,
        pitch: p.pitch,
        isMoving: p.isMoving,
        isDashing: p.isDashing,
      }));

      const instanceInfo: NetWorldInstanceInfo = {
        instanceId: inst.id,
        regionId: inst.regionId,
        regionName: inst.regionName,
        playerCount: inst.players.size,
        capacity: inst.capacity,
        totalWorldPlayers,
      };

      const worldSim = this.buildWorldSimSnapshot(inst);
      const parties = this.serializeParties(inst);

      for (const p of inst.players.values()) {
        if (!p.connected) continue;
        const cooldowns: Record<string, number> = {};
        for (const [objId, untilMs] of p.interactableCooldownUntil.entries()) {
          if (untilMs > nowMs) {
            cooldowns[objId] = Number(((untilMs - nowMs) / 1000).toFixed(1));
          }
        }
        this.callbacks.sendToPlayer(p.id, {
          type: 'world:snapshot',
          serverTime: nowMs,
          instance: instanceInfo,
          players: netPlayers,
          localProfile: p.profile,
          interactableCooldowns: cooldowns,
          worldSim,
          localJournal: p.journal,
          parties,
          society: serializeSocietySnapshot(this.globalSociety, p.society),
          playerSociety: p.society,
        });
      }
    }
  }
}

