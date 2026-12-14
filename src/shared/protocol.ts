import type { ActionState, GamblePhase, StructureState, StunReason } from '../game/combatEngine.ts';
import type { PlayableId } from '../game/rosterData.ts';
import type {
  InteractableKind,
  LifetimeStage,
  OpenWorldCharacterProfile,
  OpenWorldCreationInput,
  TrainingActivityId,
} from './openWorldTypes.ts';
import type {
  CoOpPartyState,
  OpenWorldDialogueView,
  OpenWorldSimulationSnapshot,
  PlayerJournalState,
} from './openWorldNpcQuestTypes.ts';
import type {
  OpenWorldSocietySnapshot,
  PlayerSocietyState,
  SocietyActionPayload,
} from './openWorldSocietyTypes.ts';

export type LobbyMode = 'arena_ffa' | 'arena_duel';
export type LobbyStatus = 'waiting' | 'loading' | 'playing' | 'results';

export interface LobbyPlayerInfo {
  id: string;
  name: string;
  characterId: PlayableId;
  ready: boolean;
  connected: boolean;
  isHost: boolean;
}

export interface LobbySummary {
  code: string;
  name: string;
  isPublic: boolean;
  mode: LobbyMode;
  status: LobbyStatus;
  hostId: string;
  hostName: string;
  maxPlayers: number;
  winsRequired: number;
  currentRound: number;
  roundWins: Record<string, number>;
  players: LobbyPlayerInfo[];
  createdAt: number;
}

export interface NetFighterState {
  id: string;
  name: string;
  characterId: PlayableId;
  slotIndex: number;
  alive: boolean;
  connected: boolean;
  kills: number;
  deaths: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  hp: number;
  maxHp: number;
  ce: number;
  maxCe: number;
  awakeningGauge: number;
  domainGauge: number;
  isAwakened: boolean;
  awakeningTimer: number;
  isJackpot: boolean;
  jackpotTimer: number;
  isBurnout: boolean;
  burnoutTimer: number;
  simpleDomainTimer: number;
  blackFlashZoneTimer: number;
  predatorStateTimer: number;
  comboCount: number;
  actionState: ActionState;
  stunReason: StunReason;
  guardMeter: number;
  confiscatedTimer: number;
  executionerSwordTimer: number;
  slowTimer: number;
  currentMoveName: string | null;
  cooldowns: Record<string, number>;
  hitFlashTimer: number;
  invulnTimer: number;
  totalDamageDealt: number;
  maxCombo: number;
  blackFlashesLanded: number;
  domain02Cooldown: number;
  megumiSummonCooldown: number;
  lastProcessedSeq: number;
}

export interface NetProjectileState {
  id: string;
  ownerId: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  color: string;
  isPull: boolean;
}

export type DomainCreatureSpecies = 'piranha' | 'eel' | 'shark';

export interface DomainCreatureState {
  id: string;
  species: DomainCreatureSpecies;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  targetId: string;
  attackTimer: number;
  life: number;
}

export interface NetDomainState {
  active: boolean;
  ownerId: string | null;
  ownerCharacterId: PlayableId | null;
  ownerName: string;
  domainName: string;
  color: string;
  isOpenBarrier: boolean;
  centerX: number;
  centerZ: number;
  radius: number;
  remainingTimer: number;
  clashActive: boolean;
  clashBalance: number;
  clashTimer: number;
  clashDamageOwner: number;
  clashDamageContender: number;
  contenderId: string | null;
  playerDomainName: string;
  opponentDomainName: string;
  gamblePhase: GamblePhase;
  gambleReels: [number, number, number];
  gambleSpins: number;
  gambleStageLabel: string;
  gambleOddsText: string;
  creatures: DomainCreatureState[];
  mahitoTelegraphTimer: number;
  mahitoTelegraphTargetId: string | null;
}

export interface PlayerStanding {
  id: string;
  name: string;
  characterId: PlayableId;
  placement: number;
  kills: number;
  deaths: number;
  damageDealt: number;
  maxCombo: number;
  blackFlashes: number;
  hpRemaining: number;
}

export type CombatActionType =
  | 'light'
  | 'heavy'
  | 'skill1'
  | 'skill2'
  | 'skill3'
  | 'skill4'
  | 'dash'
  | 'awaken'
  | 'finisher'
  | 'domain'
  | 'domain_02s'
  | 'megumi_summon'
  | 'simple_domain'
  | 'clash_pulse'
  | 'black_flash_attempt';

export type ClientToServerMessage =
  | { type: 'auth:hello'; clientId?: string; playerName: string }
  | { type: 'lobby:list' }
  | {
      type: 'lobby:create';
      name: string;
      isPublic: boolean;
      maxPlayers: number;
      mode: LobbyMode;
      winsRequired?: number;
      characterId: PlayableId;
      playerName: string;
    }
  | { type: 'lobby:join'; code: string; characterId: PlayableId; playerName: string }
  | { type: 'lobby:leave' }
  | { type: 'lobby:select_character'; characterId: PlayableId }
  | { type: 'lobby:toggle_ready' }
  | { type: 'lobby:start_match' }
  | { type: 'lobby:return_waiting' }
  | {
      type: 'match:input';
      seq: number;
      forward: number;
      right: number;
      yaw: number;
      pitch: number;
      jump: boolean;
      guard: boolean;
    }
  | { type: 'match:action'; action: CombatActionType; yaw: number; pitch: number; summonIndex?: number }
  | { type: 'match:rematch' }
  | { type: 'auth:verify_token'; idToken: string }
  | {
      type: 'world:join';
      playerName: string;
      baseFighterId?: PlayableId;
      idToken?: string;
      creationInput?: OpenWorldCreationInput;
      savedProfile?: Partial<OpenWorldCharacterProfile>;
      savedJournal?: Partial<PlayerJournalState>;
      savedSociety?: Partial<PlayerSocietyState>;
      preferredInstanceId?: string;
    }
  | { type: 'world:leave' }
  | {
      type: 'world:input';
      seq: number;
      forward: number;
      right: number;
      yaw: number;
      pitch: number;
      jump: boolean;
      dash: boolean;
      reportedX?: number;
      reportedY?: number;
      reportedZ?: number;
    }
  | { type: 'world:interact'; interactableId: string }
  | { type: 'world:train'; activityId: TrainingActivityId }
  | { type: 'world:advance_time'; days: number }
  | { type: 'world:npc_talk'; npcId: string }
  | { type: 'world:npc_choice'; npcId: string; nodeId: string; optionId: string }
  | { type: 'world:npc_close'; npcId?: string }
  | { type: 'world:clue_investigate'; clueId: string }
  | { type: 'world:anomaly_engage'; anomalyId: string }
  | { type: 'world:quest_action'; action: 'accept' | 'claim' | 'abandon'; questId: string }
  | {
      type: 'world:party_action';
      action: 'create' | 'join' | 'leave' | 'set_quest';
      partyId?: string;
      partyName?: string;
      questId?: string | null;
    }
  | { type: 'world:society_action'; action: SocietyActionPayload }
  | { type: 'ping'; ts: number };

export interface MatchVfxPayload {
  kind:
    | 'hit'
    | 'heavy'
    | 'black_flash'
    | 'guard'
    | 'perfect_guard'
    | 'infinity_block'
    | 'technique'
    | 'awakening'
    | 'finisher'
    | 'domain'
    | 'domain_02s'
    | 'jackpot'
    | 'collapse'
    | 'ko'
    | 'callout'
    | 'orb'
    | 'teleport'
    | 'summon';
  x: number;
  y: number;
  z: number;
  vx?: number;
  vy?: number;
  vz?: number;
  color: string;
  text?: string;
  targetId?: string;
  attackerId?: string;
  scale?: number;
  growRate?: number;
  maxLife?: number;
}

export interface MatchSnapshotMsg {
  type: 'match:snapshot';
  serverTime: number;
  matchTime: number;
  roundNumber: number;
  winsRequired: number;
  roundWins: Record<string, number>;
  roundIntermission: boolean;
  roundWinnerName: string | null;
  structures: StructureState[];
  fighters: NetFighterState[];
  projectiles: NetProjectileState[];
  domain: NetDomainState;
  blackFlashWindowForIds: Record<string, { elapsed: number; windowStart: number; windowEnd: number; duration: number }>;
}

export interface MatchResultsMsg {
  type: 'match:results';
  lobbyCode: string;
  winnerId: string;
  winnerName: string;
  winnerCharacterId: PlayableId;
  winsRequired: number;
  roundWins: Record<string, number>;
  matchTime: number;
  structuresCollapsed: number;
  standings: PlayerStanding[];
}

export interface NetOpenWorldPlayer {
  id: string;
  characterId: string;
  name: string;
  baseFighterId: PlayableId;
  appearance?: OpenWorldCharacterProfile['appearance'];
  authenticated: boolean;
  connected: boolean;
  potentialTier: string;
  techniqueMastery: number;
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
}

export interface NetWorldInstanceInfo {
  instanceId: string;
  regionId: string;
  regionName: string;
  playerCount: number;
  capacity: number;
  totalWorldPlayers: number;
}

export interface WorldSnapshotMsg {
  type: 'world:snapshot';
  serverTime: number;
  instance: NetWorldInstanceInfo;
  players: NetOpenWorldPlayer[];
  localProfile: OpenWorldCharacterProfile;
  interactableCooldowns: Record<string, number>;
  worldSim?: OpenWorldSimulationSnapshot;
  localJournal?: PlayerJournalState;
  parties?: CoOpPartyState[];
  society?: OpenWorldSocietySnapshot;
  playerSociety?: PlayerSocietyState;
}

export interface WorldInteractionResultMsg {
  type: 'world:interaction_result';
  interactableId: string;
  interactableName: string;
  kind: InteractableKind;
  success: boolean;
  message: string;
  rewardSummary?: string;
  cooldownSec: number;
  profile: OpenWorldCharacterProfile;
}

export interface WorldVfxMsg {
  type: 'world:vfx';
  x: number;
  y: number;
  z: number;
  color: string;
  actorId: string;
  label?: string;
}

export interface WorldDiscoveryMsg {
  type: 'world:discovery';
  districtId: string;
  districtName: string;
  jpLabel: string;
  totalDiscovered: number;
  totalDistricts: number;
}

export interface WorldProgressionResultMsg {
  type: 'world:progression_result';
  activityId: string;
  success: boolean;
  message: string;
  rewardSummary?: string;
  cooldownSec: number;
  unlockedApplication?: string;
  stageChangedTo?: LifetimeStage;
  profile: OpenWorldCharacterProfile;
}

export type ServerToClientMessage =
  | { type: 'auth:welcome'; playerId: string; reconnected: boolean; lobby: LobbySummary | null }
  | { type: 'auth:verified'; authenticated: boolean; uid: string | null; email: string | null; reason?: string }
  | { type: 'lobby:list_update'; lobbies: LobbySummary[] }
  | { type: 'lobby:state'; lobby: LobbySummary }
  | { type: 'lobby:left'; reason?: string }
  | { type: 'lobby:error'; message: string }
  | { type: 'match:loading'; lobbyCode: string; countdown: number; fighters: { id: string; name: string; characterId: PlayableId }[] }
  | MatchSnapshotMsg
  | { type: 'match:vfx'; event: MatchVfxPayload }
  | MatchResultsMsg
  | {
      type: 'world:joined';
      instance: NetWorldInstanceInfo;
      profile: OpenWorldCharacterProfile;
      authenticated: boolean;
      journal?: PlayerJournalState;
      worldSim?: OpenWorldSimulationSnapshot;
      parties?: CoOpPartyState[];
      society?: OpenWorldSocietySnapshot;
      playerSociety?: PlayerSocietyState;
    }
  | { type: 'world:left'; reason?: string }
  | { type: 'world:error'; code: string; message: string }
  | WorldSnapshotMsg
  | WorldInteractionResultMsg
  | WorldProgressionResultMsg
  | {
      type: 'world:npc_dialogue';
      dialogue: OpenWorldDialogueView | null;
      closedReason?: string;
      rewardSummary?: string;
      unlockedApplication?: string;
    }
  | {
      type: 'world:journal_update';
      journal: PlayerJournalState;
      profile?: OpenWorldCharacterProfile;
      notice?: string;
      rewardSummary?: string;
      unlockedApplication?: string;
    }
  | {
      type: 'world:party_update';
      parties: CoOpPartyState[];
      notice?: string;
    }
  | {
      type: 'world:society_update';
      society: OpenWorldSocietySnapshot;
      playerSociety: PlayerSocietyState;
      profile?: OpenWorldCharacterProfile;
      notice?: string;
      ok?: boolean;
    }
  | WorldVfxMsg
  | WorldDiscoveryMsg
  | { type: 'pong'; ts: number; serverTime: number };

export function createShibuyaStructures(): StructureState[] {
  return [
    { id: 'bldg_nw', x: -21, z: -18, width: 6.5, depth: 6.5, height: 14, hp: 220, maxHp: 220, stage: 'intact' },
    { id: 'bldg_ne', x: 21, z: -18, width: 6.5, depth: 6.5, height: 16, hp: 240, maxHp: 240, stage: 'intact' },
    { id: 'bldg_sw', x: -21, z: 18, width: 6.0, depth: 6.0, height: 12, hp: 200, maxHp: 200, stage: 'intact' },
    { id: 'bldg_se', x: 21, z: 18, width: 6.0, depth: 6.0, height: 13, hp: 200, maxHp: 200, stage: 'intact' },
    { id: 'pillar_w', x: -14, z: -8, width: 2.2, depth: 2.2, height: 5.5, hp: 120, maxHp: 120, stage: 'intact' },
    { id: 'pillar_e', x: 14, z: 8, width: 2.2, depth: 2.2, height: 5.5, hp: 120, maxHp: 120, stage: 'intact' },
    { id: 'kiosk_n', x: -7, z: -20, width: 4.0, depth: 3.5, height: 5.0, hp: 140, maxHp: 140, stage: 'intact' },
    { id: 'kiosk_s', x: 7, z: 20, width: 4.0, depth: 3.5, height: 5.0, hp: 140, maxHp: 140, stage: 'intact' },
  ];
}
