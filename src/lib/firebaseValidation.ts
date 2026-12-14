import type { GameSettings } from '../game/hudTypes';
import type { GameMode, PlayableId } from '../game/rosterData';
import {
  HISTORICAL_ERAS,
  LIFETIME_STAGES,
  POTENTIAL_TIERS,
  TECHNIQUE_RARITIES,
  type HistoricalEra,
  type LifetimeStage,
  type PotentialTier,
  type TechniqueRarity,
} from '../shared/openWorldTypes';
import type {
  NpcMood,
  PlayerJournalState,
  PlayerNpcRelationship,
  PlayerQuestProgress,
  QuestStatus,
} from '../shared/openWorldNpcQuestTypes';
import {
  VALID_CLAN_IDS,
  VALID_MARKET_ITEM_IDS,
  VALID_ORG_IDS,
  type ClanId,
  type MarketItemId,
  type OrganizationId,
  type PlayerOrgMembership,
  type PlayerOwnedItemEntry,
  type PlayerSocietyState,
} from '../shared/openWorldSocietyTypes';

// Synchronized verbatim with firebase-blueprint.json & firestore.rules
export const ID_MAX_LEN = 128;
export const ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;

export const CALLSIGN_MIN_LEN = 1;
export const CALLSIGN_MAX_LEN = 20;
export const CALLSIGN_PATTERN = /^[a-zA-Z0-9_ '\-]+$/;

export const DISPLAY_NAME_MAX_LEN = 64;
export const EMAIL_MAX_LEN = 254;
export const OPPONENT_NAME_MAX_LEN = 40;

export const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
export const SLUG_PATTERN = /^[a-z0-9_]+$/;

export const VALID_ERAS: readonly HistoricalEra[] = HISTORICAL_ERAS;
export const VALID_LIFETIME_STAGES: readonly LifetimeStage[] = LIFETIME_STAGES;
export const VALID_POTENTIAL_TIERS: readonly PotentialTier[] = POTENTIAL_TIERS;
export const VALID_TECHNIQUE_RARITIES: readonly TechniqueRarity[] = TECHNIQUE_RARITIES;

export const VALID_CHARACTERS: readonly PlayableId[] = [
  'gojo',
  'yuji',
  'sukuna',
  'toji',
  'hakari',
  'megumi',
  'nobara',
  'maki',
  'inumaki',
  'panda',
  'yuta',
  'todo',
  'nanami',
  'geto',
  'mahito',
  'jogo',
  'naoya',
  'choso',
  'higuruma',
  'kashimo',
  'ryu',
  'yuki',
  'kenjaku',
  'hanami',
  'uro',
  'dagon',
  'meimei',
  'kusakabe',
  'uraume',
];

export const VALID_GAME_MODES: readonly GameMode[] = [
  'multiplayer',
  'versus',
  'boss_hunt',
  'training',
];

export function sanitizeCallsign(raw: string): string {
  const cleaned = raw
    .replace(/[^a-zA-Z0-9_ '\-]/g, '')
    .trim()
    .slice(0, CALLSIGN_MAX_LEN);
  if (cleaned.length < CALLSIGN_MIN_LEN || !CALLSIGN_PATTERN.test(cleaned)) {
    return 'Sorcerer';
  }
  return cleaned;
}

export function sanitizeDisplayName(raw: string | null | undefined): string {
  const cleaned = (raw ?? 'Sorcerer').trim().slice(0, DISPLAY_NAME_MAX_LEN);
  return cleaned.length >= 1 ? cleaned : 'Sorcerer';
}

export function sanitizeOpponentName(raw: string): string {
  const cleaned = raw.trim().slice(0, OPPONENT_NAME_MAX_LEN);
  return cleaned.length >= 1 ? cleaned : 'Opponent';
}

export function isValidHexColor(hex: string): boolean {
  return HEX_COLOR_PATTERN.test(hex);
}

export function sanitizeHexColor(hex: string | undefined, fallback = '#1e293b'): string {
  if (hex && HEX_COLOR_PATTERN.test(hex)) return hex.toLowerCase();
  return fallback;
}

export function sanitizeSlug(raw: string | undefined, fallback: string, maxLen = 40): string {
  const clean = (raw ?? '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, maxLen);
  return clean.length >= 1 && SLUG_PATTERN.test(clean) ? clean : fallback;
}

export function clampSettings(s: GameSettings): GameSettings {
  const sens = Number(Math.min(2.5, Math.max(0.3, s.mouseSensitivity)).toFixed(2));
  const fov = Math.round(Math.min(105, Math.max(65, s.fov)));
  return {
    mouseSensitivity: Number.isFinite(sens) ? sens : 1.0,
    fov: Number.isFinite(fov) ? fov : 78,
    invertY: Boolean(s.invertY),
    muted: Boolean(s.muted),
    mobileControls: Boolean(s.mobileControls),
  };
}

export function isValidCharacter(id: string): id is PlayableId {
  return (VALID_CHARACTERS as readonly string[]).includes(id);
}

export function isValidMode(mode: string): mode is GameMode {
  return (VALID_GAME_MODES as readonly string[]).includes(mode);
}

export function makeSafeMatchId(uid: string): string {
  const cleanUid = uid.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 24) || 'user';
  const rand = Math.random().toString(36).slice(2, 10);
  const id = `m_${cleanUid}_${Date.now().toString(36)}_${rand}`;
  return id.slice(0, ID_MAX_LEN);
}

export function normalizeYawRadians(yaw: number): number {
  if (!Number.isFinite(yaw)) return 0;
  let r = yaw % (Math.PI * 2);
  if (r > Math.PI) r -= Math.PI * 2;
  if (r < -Math.PI) r += Math.PI * 2;
  return Number(r.toFixed(4));
}

export const VALID_NPC_IDS = [
  'npc_kurogane_rei',
  'npc_takahashi_ren',
  'npc_mizuki_sato',
  'npc_hayakawa_jun',
  'npc_kaede_morimoto',
  'npc_kuroba_jin',
  'npc_tachibana_serena',
  'npc_ayaka_nishida',
  'npc_kage_echos',
] as const;

export const VALID_QUEST_IDS = [
  'q_main_shibuya_flicker',
  'q_investigation_missing_talisman',
  'q_training_iron_form',
  'q_relationship_midnight_brew',
  'q_exploration_ward_survey',
  'q_side_stray_echo',
  'q_coop_containment_breach',
  'q_repeatable_ward_sweep',
] as const;

export const VALID_NPC_MOODS: readonly NpcMood[] = [
  'calm',
  'guarded',
  'focused',
  'impatient',
  'warm',
  'suspicious',
  'uneasy',
  'amused',
  'hostile',
];

export const VALID_QUEST_STATUSES: readonly QuestStatus[] = [
  'active',
  'completed',
  'failed',
  'locked',
];

export const JOURNAL_LIST_MAX = 40;
export const JOURNAL_FLAGS_MAX = 64;
export const JOURNAL_MAP_MAX = 16;

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function sanitizeBoundedStringList(raw: unknown, maxItems: number, maxItemLen = 48): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (out.length >= maxItems) break;
    const clean = String(item ?? '').trim().slice(0, maxItemLen);
    if (clean.length > 0 && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

export function sanitizePlayerJournalState(
  raw: Partial<PlayerJournalState> | Record<string, unknown> | null | undefined,
): PlayerJournalState {
  const source = (raw ?? {}) as Record<string, unknown>;
  const relRaw =
    source.relationships && typeof source.relationships === 'object' && !Array.isArray(source.relationships)
      ? (source.relationships as Record<string, unknown>)
      : {};
  const relationships: Record<string, PlayerNpcRelationship> = {};

  for (const npcId of VALID_NPC_IDS) {
    const entry = relRaw[npcId];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const r = entry as Record<string, unknown>;
    const rawMood = String(r.lastMood ?? 'calm');
    const lastMood: NpcMood = (VALID_NPC_MOODS as readonly string[]).includes(rawMood)
      ? (rawMood as NpcMood)
      : 'calm';
    relationships[npcId] = {
      npcId,
      trust: clampInt(r.trust, -100, 100, 0),
      familiarity: clampInt(r.familiarity, 0, 100, 0),
      respect: clampInt(r.respect, -100, 100, 0),
      affinity: clampInt(r.affinity, -100, 100, 0),
      suspicion: clampInt(r.suspicion, 0, 100, 0),
      hostility: clampInt(r.hostility, 0, 100, 0),
      lastMood,
      talkCount: clampInt(r.talkCount, 0, 100000, 0),
      lastTalkWorldDay: clampInt(r.lastTalkWorldDay, 0, 100000, 0),
      memories: sanitizeBoundedStringList(r.memories, 24, 48),
      brokenPromises: clampInt(r.brokenPromises, 0, 1000, 0),
      keptPromises: clampInt(r.keptPromises, 0, 1000, 0),
    };
    if (Object.keys(relationships).length >= JOURNAL_MAP_MAX) break;
  }

  const questsRaw =
    source.quests && typeof source.quests === 'object' && !Array.isArray(source.quests)
      ? (source.quests as Record<string, unknown>)
      : {};
  const quests: Record<string, PlayerQuestProgress> = {};

  for (const questId of VALID_QUEST_IDS) {
    const entry = questsRaw[questId];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const q = entry as Record<string, unknown>;
    const rawStatus = String(q.status ?? 'active');
    const status: QuestStatus = (VALID_QUEST_STATUSES as readonly string[]).includes(rawStatus)
      ? (rawStatus as QuestStatus)
      : 'active';

    const objectiveProgress: Record<string, number> = {};
    if (q.objectiveProgress && typeof q.objectiveProgress === 'object' && !Array.isArray(q.objectiveProgress)) {
      for (const [k, v] of Object.entries(q.objectiveProgress as Record<string, unknown>)) {
        if (Object.keys(objectiveProgress).length >= 12) break;
        const cleanKey = k.trim().slice(0, 48);
        if (cleanKey) objectiveProgress[cleanKey] = clampInt(v, 0, 10000, 0);
      }
    }

    const chosenDecisions: Record<string, string> = {};
    if (q.chosenDecisions && typeof q.chosenDecisions === 'object' && !Array.isArray(q.chosenDecisions)) {
      for (const [k, v] of Object.entries(q.chosenDecisions as Record<string, unknown>)) {
        if (Object.keys(chosenDecisions).length >= 8) break;
        const cleanKey = k.trim().slice(0, 48);
        const cleanVal = String(v ?? '').trim().slice(0, 64);
        if (cleanKey && cleanVal) chosenDecisions[cleanKey] = cleanVal;
      }
    }

    const sanitizedQuest: PlayerQuestProgress = {
      questId,
      status,
      objectiveProgress,
      chosenDecisions,
      acceptedAtDay: clampInt(q.acceptedAtDay, 0, 100000, 1),
      repeatCount: clampInt(q.repeatCount, 0, 100000, 0),
      rewardClaimed: Boolean(q.rewardClaimed),
    };

    if (q.completedAtDay !== undefined && Number.isFinite(Number(q.completedAtDay))) {
      sanitizedQuest.completedAtDay = clampInt(q.completedAtDay, 0, 100000, 1);
    }
    if (q.lastRepeatableAtMs !== undefined && Number.isFinite(Number(q.lastRepeatableAtMs))) {
      sanitizedQuest.lastRepeatableAtMs = clampInt(q.lastRepeatableAtMs, 0, 9999999999999, 0);
    }
    if (typeof q.failureReason === 'string' && q.failureReason.trim().length > 0) {
      sanitizedQuest.failureReason = q.failureReason.trim().slice(0, 120);
    }

    quests[questId] = sanitizedQuest;
    if (Object.keys(quests).length >= JOURNAL_MAP_MAX) break;
  }

  return {
    relationships,
    quests,
    discoveredClues: sanitizeBoundedStringList(source.discoveredClues, JOURNAL_LIST_MAX, 48),
    verifiedClues: sanitizeBoundedStringList(source.verifiedClues, JOURNAL_LIST_MAX, 48),
    inventoryItems: sanitizeBoundedStringList(source.inventoryItems, JOURNAL_LIST_MAX, 48),
    playerFlags: sanitizeBoundedStringList(source.playerFlags, JOURNAL_FLAGS_MAX, 48),
    claimedRewardIds: sanitizeBoundedStringList(source.claimedRewardIds, JOURNAL_LIST_MAX, 48),
    updatedAtMs: clampInt(source.updatedAtMs, 0, 9999999999999, Date.now()),
  };
}

export const SOCIETY_ITEMS_MAX = 24;
export const SOCIETY_TX_LOG_MAX = 48;
export const SOCIETY_SECRETS_MAX = 48;
export const SOCIETY_COOLDOWNS_MAX = 24;

export function sanitizePlayerSocietyState(
  raw: Partial<PlayerSocietyState> | Record<string, unknown> | null | undefined,
): PlayerSocietyState {
  const source = (raw ?? {}) as Record<string, unknown>;

  const rawOwned = Array.isArray(source.ownedItems) ? source.ownedItems : [];
  const ownedMap = new Map<MarketItemId, PlayerOwnedItemEntry>();
  for (const entry of rawOwned) {
    if (ownedMap.size >= SOCIETY_ITEMS_MAX) break;
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const item = entry as Record<string, unknown>;
    const rawId = String(item.itemId ?? '');
    if (!(VALID_MARKET_ITEM_IDS as readonly string[]).includes(rawId)) continue;
    const itemId = rawId as MarketItemId;
    const quantity = clampInt(item.quantity, 0, 999, 0);
    if (quantity <= 0) continue;
    ownedMap.set(itemId, {
      itemId,
      quantity,
      durability: clampInt(item.durability, 0, 100, 100),
    });
  }

  const memRaw =
    source.memberships && typeof source.memberships === 'object' && !Array.isArray(source.memberships)
      ? (source.memberships as Record<string, unknown>)
      : {};
  const memberships: Record<string, PlayerOrgMembership> = {};
  for (const orgId of VALID_ORG_IDS) {
    const entry = memRaw[orgId];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const m = entry as Record<string, unknown>;
    memberships[orgId] = {
      orgId: orgId as OrganizationId,
      rankIndex: clampInt(m.rankIndex, 0, 5, 0),
      rankTitle: String(m.rankTitle ?? 'Initiate').trim().slice(0, 48) || 'Initiate',
      standing: clampInt(m.standing, -100, 100, 0),
      joinedSimDay: clampInt(m.joinedSimDay, 0, 1000000, 1),
      stipendLastClaimedDay: clampInt(m.stipendLastClaimedDay, 0, 1000000, 0),
    };
  }

  const rawClan = source.affiliatedClanId;
  const affiliatedClanId: ClanId | null =
    typeof rawClan === 'string' && (VALID_CLAN_IDS as readonly string[]).includes(rawClan)
      ? (rawClan as ClanId)
      : null;

  const repRaw =
    source.reputation && typeof source.reputation === 'object' && !Array.isArray(source.reputation)
      ? (source.reputation as Record<string, unknown>)
      : {};

  const orgStandingRaw =
    repRaw.organizationalStanding &&
    typeof repRaw.organizationalStanding === 'object' &&
    !Array.isArray(repRaw.organizationalStanding)
      ? (repRaw.organizationalStanding as Record<string, unknown>)
      : {};
  const organizationalStanding: Record<string, number> = {};
  for (const orgId of VALID_ORG_IDS) {
    if (orgStandingRaw[orgId] !== undefined) {
      organizationalStanding[orgId] = clampInt(orgStandingRaw[orgId], -100, 100, 0);
    }
  }

  const clanRecRaw =
    repRaw.clanRecognition &&
    typeof repRaw.clanRecognition === 'object' &&
    !Array.isArray(repRaw.clanRecognition)
      ? (repRaw.clanRecognition as Record<string, unknown>)
      : {};
  const clanRecognition: Record<string, number> = {};
  for (const clanId of VALID_CLAN_IDS) {
    if (clanRecRaw[clanId] !== undefined) {
      clanRecognition[clanId] = clampInt(clanRecRaw[clanId], -100, 100, 0);
    }
  }

  const workRaw =
    source.workCooldowns && typeof source.workCooldowns === 'object' && !Array.isArray(source.workCooldowns)
      ? (source.workCooldowns as Record<string, unknown>)
      : {};
  const workCooldowns: Record<string, number> = {};
  for (const [k, v] of Object.entries(workRaw)) {
    if (Object.keys(workCooldowns).length >= SOCIETY_COOLDOWNS_MAX) break;
    const cleanKey = k.trim().slice(0, 48).replace(/[^a-zA-Z0-9_:\-]/g, '');
    if (cleanKey.length > 0) {
      workCooldowns[cleanKey] = clampInt(v, 0, 9999999999999, 0);
    }
  }

  return {
    yen: clampInt(source.yen, 0, 10000000, 4200),
    ownedItems: Array.from(ownedMap.values()),
    memberships,
    affiliatedClanId,
    reputation: {
      publicReputation: clampInt(repRaw.publicReputation, -100, 100, 0),
      sorcererReputation: clampInt(repRaw.sorcererReputation, -100, 100, 0),
      professionalCredibility: clampInt(repRaw.professionalCredibility, -100, 100, 0),
      fearNotoriety: clampInt(repRaw.fearNotoriety, 0, 100, 0),
      trustworthiness: clampInt(repRaw.trustworthiness, -100, 100, 0),
      politicalInfluence: clampInt(repRaw.politicalInfluence, 0, 100, 0),
      organizationalStanding,
      clanRecognition,
    },
    workCooldowns,
    claimedTransactionIds: sanitizeBoundedStringList(source.claimedTransactionIds, SOCIETY_TX_LOG_MAX, 48),
    knownSecretIds: sanitizeBoundedStringList(source.knownSecretIds, SOCIETY_SECRETS_MAX, 48),
    updatedAtMs: clampInt(source.updatedAtMs, 0, 9999999999999, Date.now()),
  };
}

