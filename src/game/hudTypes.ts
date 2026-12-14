import { ActionState, DummyPolicy, GamblePhase, StructureState, StunReason } from './combatEngine';
import { ProjectedFighterMarker } from './arenaScene';
import { GameMode, PlayableId } from './rosterData';
import { PlayerStanding } from '../shared/protocol';

export type ScreenId =
  | 'main_menu'
  | 'mode_select'
  | 'char_select'
  | 'open_world_create'
  | 'lobby_browser'
  | 'create_lobby'
  | 'join_lobby'
  | 'waiting_room'
  | 'loading'
  | 'playing'
  | 'paused'
  | 'results';

export type GamePhase = 'menu' | 'playing' | 'paused' | 'gameover';

export interface GameSettings {
  mouseSensitivity: number; // 0.3 to 2.5
  fov: number; // 65 to 105
  invertY: boolean;
  muted: boolean;
  mobileControls: boolean;
}

export const DEFAULT_SETTINGS: GameSettings = {
  mouseSensitivity: 1.0,
  fov: 78,
  invertY: false,
  muted: false,
  mobileControls: false,
};

export interface FighterHudInfo {
  id: string;
  characterId: PlayableId;
  name: string;
  fighterName: string;
  hp: number;
  maxHp: number;
  ce: number;
  maxCe: number;
  usesCe: boolean;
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
  cooldowns: Record<string, number>;
  domain02Cooldown: number;
  megumiSummonCooldown: number;
  infinityActive: boolean;
  alive: boolean;
  kills: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  isMultiplayer: boolean;
  matchTime: number;
  player: FighterHudInfo;
  opponents: FighterHudInfo[];
  projectedMarkers: ProjectedFighterMarker[];
  domainActive: boolean;
  domainOwnerName: string;
  domainOwnerCharacterId: PlayableId | null;
  domainName: string;
  domainColor: string;
  domainIsOpenBarrier: boolean;
  domainRemaining: number;
  clashActive: boolean;
  clashBalance: number;
  clashTimer: number;
  clashDamagePlayer: number;
  clashDamageOpponent: number;
  playerDomainName: string;
  opponentDomainName: string;
  gamblePhase: GamblePhase;
  gambleReels: [number, number, number];
  gambleStageLabel: string;
  gambleOddsText: string;
  megumiWheelOpen: boolean;
  megumiSummonIndex: number;
  mahitoTelegraphActive: boolean;
  roundNumber: number;
  winsRequired: number;
  roundWins: Record<string, number>;
  roundIntermission: boolean;
  roundWinnerName: string | null;
  blackFlashPromptActive: boolean;
  blackFlashProgress: number;
  blackFlashSweetStart: number;
  blackFlashSweetEnd: number;
  calloutText: string | null;
  finisherBanner: {
    name: string;
    subtitle: string;
    color: string;
    accentColor: string;
  } | null;
  finisherTargetReady: {
    targetId: string;
    targetName: string;
    distance: number;
  } | null;
  hitmarkerActive: boolean;
  structuresCollapsed: number;
  structuresTotal: number;
  dummyPolicy: DummyPolicy;
  showHitboxInfo: boolean;
  lastFrameInfo: string;
}

export interface MatchSummary {
  isMultiplayer: boolean;
  isVictory: boolean;
  winnerName: string;
  winnerCharacterId?: PlayableId;
  winsRequired?: number;
  roundWins?: Record<string, number>;
  clearTime: number;
  structuresCollapsed: number;
  standings: PlayerStanding[];
}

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
