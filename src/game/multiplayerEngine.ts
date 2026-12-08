import {
  applyDomainSureHitTick,
  applyHitOutcome,
  type BlackFlashWindowState,
  boostHakariGamble,
  calculateHitOutcome,
  canCancelRecovery,
  canUseDomain02,
  canUseMegumiSummon,
  canUseSkill,
  clampFighterToDomainBarrier,
  createFighterState,
  createInitialDomainState,
  damageStructure,
  DOMAIN_CLOSED_RADIUS,
  DOMAIN_OPEN_RADIUS,
  type DomainMatchState,
  evaluateBlackFlashWindow,
  type FighterState,
  getActiveSkillSet,
  getEffectiveCeCost,
  getFpsForwardVector,
  getFpsMoveVector,
  initializeHakariGamble,
  integrateJumpPhysics,
  stepDagonDomainCreatures,
  stepFighterResources,
  stepHakariDomainGamble,
  stepMahitoDomainTelegraph,
  type StructureState,
  triggerHakariInstantJackpot,
  yawToRigFacingAngle,
} from './combatEngine.ts';
import { PLAYABLE_FIGHTERS, type PlayableId, type SkillDef, type SkillSpecialFlag } from './rosterData.ts';
import {
  type CombatActionType,
  createShibuyaStructures,
  type LobbyMode,
  type LobbyPlayerInfo,
  type LobbyStatus,
  type LobbySummary,
  type MatchResultsMsg,
  type MatchSnapshotMsg,
  type MatchVfxPayload,
  type NetDomainState,
  type NetFighterState,
  type NetProjectileState,
  type PlayerStanding,
} from '../shared/protocol.ts';

const ARENA_BOUND = 25.5;
const RECONNECT_GRACE_MS = 25_000;
const LOADING_COUNTDOWN_SEC = 1.4;
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

interface ServerProjectile {
  id: string;
  ownerId: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  life: number;
  damage: number;
  knockback: number;
  hitstop: number;
  bypassesInfinity: boolean;
  guardBreak: boolean;
  destructionPower: number;
  color: string;
  isPull: boolean;
  special?: SkillSpecialFlag;
  hitIds: Set<string>;
}

interface ServerSwing {
  ownerId: string;
  damage: number;
  range: number;
  radius: number;
  knockback: number;
  hitstop: number;
  bypassesInfinity: boolean;
  guardBreak: boolean;
  destructionPower: number;
  color: string;
  isHeavy: boolean;
  isM1?: boolean;
  isDivergent: boolean;
  special?: SkillSpecialFlag;
  verticalKnockback: number;
  hitIds: Set<string>;
}

interface RoomPlayer {
  id: string;
  name: string;
  characterId: PlayableId;
  ready: boolean;
  connected: boolean;
  disconnectedAt: number | null;
  slotIndex: number;
  // Combat state (populated during match)
  fighter: FighterState;
  yaw: number;
  pitch: number;
  kills: number;
  deaths: number;
  alive: boolean;
  inputForward: number;
  inputRight: number;
  inputJump: boolean;
  inputGuard: boolean;
  lastProcessedSeq: number;
  bfWindow: BlackFlashWindowState;
  pendingBlackFlash: boolean;
  swing: ServerSwing | null;
  pendingFinisher: {
    targetId: string;
    timer: number;
    damage: number;
    color: string;
    name: string;
  } | null;
}

interface ServerLobby {
  code: string;
  name: string;
  isPublic: boolean;
  mode: LobbyMode;
  status: LobbyStatus;
  hostId: string;
  maxPlayers: number;
  winsRequired: number;
  currentRound: number;
  roundWins: Record<string, number>;
  roundIntermissionTimer: number;
  roundWinnerName: string | null;
  createdAt: number;
  players: Map<string, RoomPlayer>;
  // Match state
  loadingTimer: number;
  matchTime: number;
  structures: StructureState[];
  projectiles: ServerProjectile[];
  domain: NetDomainState;
  domainSim: DomainMatchState;
  domainTickAccum: number;
  nextProjId: number;
  nextCreatureId: number;
  matchEndedSent: boolean;
}

export interface RoomEmitHooks {
  sendToPlayer: (playerId: string, msg: unknown) => void;
  broadcastLobbyList: (lobbies: LobbySummary[]) => void;
}

const SPAWN_RING: Array<{ x: number; z: number; yaw: number }> = [
  { x: 0, z: 9.5, yaw: 0 }, // South facing North (-Z)
  { x: 0, z: -9.5, yaw: Math.PI }, // North facing South (+Z)
  { x: -9.5, z: 0, yaw: -Math.PI / 2 }, // West facing East (+X)
  { x: 9.5, z: 0, yaw: Math.PI / 2 }, // East facing West (-X)
];

function generateLobbyCode(existing: Map<string, ServerLobby>): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!existing.has(code)) return code;
  }
  return `JJK${Math.floor(100 + Math.random() * 899)}`;
}

export class MultiplayerServerEngine {
  private lobbies = new Map<string, ServerLobby>();
  private playerToLobby = new Map<string, string>();
  private hooks: RoomEmitHooks;

  constructor(hooks: RoomEmitHooks) {
    this.hooks = hooks;
  }

  public getPublicLobbies(): LobbySummary[] {
    const out: LobbySummary[] = [];
    for (const lobby of this.lobbies.values()) {
      if (lobby.isPublic) {
        out.push(this.serializeLobby(lobby));
      }
    }
    return out.sort((a, b) => b.createdAt - a.createdAt);
  }

  public getPlayerLobby(playerId: string): LobbySummary | null {
    const code = this.playerToLobby.get(playerId);
    if (!code) return null;
    const lobby = this.lobbies.get(code);
    return lobby ? this.serializeLobby(lobby) : null;
  }

  private serializeLobby(lobby: ServerLobby): LobbySummary {
    const players: LobbyPlayerInfo[] = [];
    for (const p of lobby.players.values()) {
      players.push({
        id: p.id,
        name: p.name,
        characterId: p.characterId,
        ready: p.ready,
        connected: p.connected,
        isHost: p.id === lobby.hostId,
      });
    }
    const host = lobby.players.get(lobby.hostId);
    return {
      code: lobby.code,
      name: lobby.name,
      isPublic: lobby.isPublic,
      mode: lobby.mode,
      status: lobby.status,
      hostId: lobby.hostId,
      hostName: host?.name ?? 'Host',
      maxPlayers: lobby.maxPlayers,
      winsRequired: lobby.winsRequired,
      currentRound: lobby.currentRound,
      roundWins: { ...lobby.roundWins },
      players,
      createdAt: lobby.createdAt,
    };
  }

  private broadcastLobbyState(lobby: ServerLobby): void {
    const summary = this.serializeLobby(lobby);
    for (const p of lobby.players.values()) {
      if (p.connected) {
        this.hooks.sendToPlayer(p.id, { type: 'lobby:state', lobby: summary });
      }
    }
  }

  private broadcastToLobby(lobby: ServerLobby, msg: unknown): void {
    for (const p of lobby.players.values()) {
      if (p.connected) {
        this.hooks.sendToPlayer(p.id, msg);
      }
    }
  }

  private emitVfx(lobby: ServerLobby, event: MatchVfxPayload): void {
    this.broadcastToLobby(lobby, { type: 'match:vfx', event });
  }

  public handlePlayerReconnect(playerId: string, playerName: string): LobbySummary | null {
    const code = this.playerToLobby.get(playerId);
    if (!code) return null;
    const lobby = this.lobbies.get(code);
    if (!lobby) {
      this.playerToLobby.delete(playerId);
      return null;
    }
    const rp = lobby.players.get(playerId);
    if (!rp) {
      this.playerToLobby.delete(playerId);
      return null;
    }
    rp.connected = true;
    rp.disconnectedAt = null;
    if (playerName.trim()) rp.name = playerName.trim().slice(0, 20);
    this.broadcastLobbyState(lobby);
    this.hooks.broadcastLobbyList(this.getPublicLobbies());
    return this.serializeLobby(lobby);
  }

  public handlePlayerDisconnect(playerId: string, now = Date.now()): void {
    const code = this.playerToLobby.get(playerId);
    if (!code) return;
    const lobby = this.lobbies.get(code);
    if (!lobby) return;
    const rp = lobby.players.get(playerId);
    if (!rp) return;
    rp.connected = false;
    rp.disconnectedAt = now;
    rp.inputForward = 0;
    rp.inputRight = 0;
    rp.inputGuard = false;
    this.broadcastLobbyState(lobby);
    this.hooks.broadcastLobbyList(this.getPublicLobbies());
  }

  public createLobby(params: {
    hostId: string;
    playerName: string;
    lobbyName: string;
    isPublic: boolean;
    maxPlayers: number;
    mode: LobbyMode;
    winsRequired?: number;
    characterId: PlayableId;
  }): LobbySummary | { error: string } {
    if (this.playerToLobby.has(params.hostId)) {
      this.leaveLobby(params.hostId);
    }
    const cleanName = params.lobbyName.trim().slice(0, 32) || `${params.playerName}'s Shibuya Room`;
    const cleanPlayer = params.playerName.trim().slice(0, 20) || 'Sorcerer';
    const maxP = params.mode === 'arena_duel' ? 2 : clamp(Math.round(params.maxPlayers), 2, 4);
    const winsReq = [1, 2, 3, 5].includes(Number(params.winsRequired)) ? Number(params.winsRequired) : 1;
    const code = generateLobbyCode(this.lobbies);
    const charId: PlayableId = PLAYABLE_FIGHTERS[params.characterId] ? params.characterId : 'gojo';

    const roomPlayer = this.makeRoomPlayer(params.hostId, cleanPlayer, charId, 0, true);
    const lobby: ServerLobby = {
      code,
      name: cleanName,
      isPublic: params.isPublic,
      mode: params.mode,
      status: 'waiting',
      hostId: params.hostId,
      maxPlayers: maxP,
      winsRequired: winsReq,
      currentRound: 1,
      roundWins: { [params.hostId]: 0 },
      roundIntermissionTimer: 0,
      roundWinnerName: null,
      createdAt: Date.now(),
      players: new Map([[params.hostId, roomPlayer]]),
      loadingTimer: 0,
      matchTime: 0,
      structures: createShibuyaStructures(),
      projectiles: [],
      domain: this.createDefaultDomain(),
      domainSim: createInitialDomainState(),
      domainTickAccum: 0,
      nextProjId: 1,
      nextCreatureId: 1,
      matchEndedSent: false,
    };

    this.lobbies.set(code, lobby);
    this.playerToLobby.set(params.hostId, code);
    const summary = this.serializeLobby(lobby);
    this.hooks.sendToPlayer(params.hostId, { type: 'lobby:state', lobby: summary });
    this.hooks.broadcastLobbyList(this.getPublicLobbies());
    return summary;
  }

  public joinLobby(params: {
    playerId: string;
    playerName: string;
    code: string;
    characterId: PlayableId;
  }): LobbySummary | { error: string } {
    const normCode = params.code.trim().toUpperCase();
    const lobby = this.lobbies.get(normCode);
    if (!lobby) {
      return { error: `Lobby "${normCode}" not found.` };
    }

    // Check if already in this lobby (reconnect / duplicate join prevention)
    if (lobby.players.has(params.playerId)) {
      const existing = lobby.players.get(params.playerId)!;
      existing.connected = true;
      existing.disconnectedAt = null;
      this.broadcastLobbyState(lobby);
      return this.serializeLobby(lobby);
    }

    if (this.playerToLobby.has(params.playerId)) {
      this.leaveLobby(params.playerId);
    }

    if (lobby.status !== 'waiting') {
      return { error: 'Match is already in progress.' };
    }
    if (lobby.players.size >= lobby.maxPlayers) {
      return { error: 'Lobby is full.' };
    }

    const usedSlots = new Set(Array.from(lobby.players.values()).map((p) => p.slotIndex));
    let slotIndex = 0;
    while (usedSlots.has(slotIndex)) slotIndex++;

    const cleanPlayer = params.playerName.trim().slice(0, 20) || `Sorcerer ${slotIndex + 1}`;
    const charId: PlayableId = PLAYABLE_FIGHTERS[params.characterId] ? params.characterId : 'yuji';
    const rp = this.makeRoomPlayer(params.playerId, cleanPlayer, charId, slotIndex, false);
    lobby.players.set(params.playerId, rp);
    lobby.roundWins[params.playerId] = lobby.roundWins[params.playerId] ?? 0;
    this.playerToLobby.set(params.playerId, normCode);

    this.broadcastLobbyState(lobby);
    this.hooks.broadcastLobbyList(this.getPublicLobbies());
    return this.serializeLobby(lobby);
  }

  public leaveLobby(playerId: string, reason?: string): void {
    const code = this.playerToLobby.get(playerId);
    if (!code) return;
    this.playerToLobby.delete(playerId);

    const lobby = this.lobbies.get(code);
    if (!lobby) return;

    lobby.players.delete(playerId);
    delete lobby.roundWins[playerId];
    this.hooks.sendToPlayer(playerId, { type: 'lobby:left', reason });

    if (lobby.players.size === 0) {
      this.lobbies.delete(code);
      this.hooks.broadcastLobbyList(this.getPublicLobbies());
      return;
    }

    if (lobby.hostId === playerId) {
      const nextHost =
        Array.from(lobby.players.values()).find((p) => p.connected) ??
        Array.from(lobby.players.values())[0];
      if (nextHost) {
        lobby.hostId = nextHost.id;
        nextHost.ready = true;
      }
    }

    this.broadcastLobbyState(lobby);
    this.hooks.broadcastLobbyList(this.getPublicLobbies());
  }

  public selectCharacter(playerId: string, characterId: PlayableId): void {
    const lobby = this.getLobbyFor(playerId);
    if (!lobby || lobby.status !== 'waiting') return;
    if (!PLAYABLE_FIGHTERS[characterId]) return;
    const rp = lobby.players.get(playerId);
    if (!rp) return;
    rp.characterId = characterId;
    this.broadcastLobbyState(lobby);
  }

  public toggleReady(playerId: string): void {
    const lobby = this.getLobbyFor(playerId);
    if (!lobby || lobby.status !== 'waiting') return;
    const rp = lobby.players.get(playerId);
    if (!rp) return;
    rp.ready = !rp.ready;
    this.broadcastLobbyState(lobby);
  }

  public startMatch(hostId: string): { ok: boolean; error?: string } {
    const lobby = this.getLobbyFor(hostId);
    if (!lobby) return { ok: false, error: 'You are not in a lobby.' };
    if (lobby.hostId !== hostId) return { ok: false, error: 'Only the lobby host can start the match.' };
    if (lobby.status !== 'waiting' && lobby.status !== 'results') {
      return { ok: false, error: 'Match already started.' };
    }
    const connectedPlayers = Array.from(lobby.players.values()).filter((p) => p.connected);
    if (connectedPlayers.length < 2) {
      return { ok: false, error: 'At least 2 connected players are required to start an online match.' };
    }

    this.initializeMatchState(lobby);
    lobby.status = 'loading';
    lobby.loadingTimer = LOADING_COUNTDOWN_SEC;

    this.broadcastLobbyState(lobby);
    this.broadcastToLobby(lobby, {
      type: 'match:loading',
      lobbyCode: lobby.code,
      countdown: LOADING_COUNTDOWN_SEC,
      fighters: Array.from(lobby.players.values()).map((p) => ({
        id: p.id,
        name: p.name,
        characterId: p.characterId,
      })),
    });
    this.hooks.broadcastLobbyList(this.getPublicLobbies());
    return { ok: true };
  }

  public returnToWaitingRoom(playerId: string): void {
    const lobby = this.getLobbyFor(playerId);
    if (!lobby) return;
    if (lobby.status === 'results') {
      lobby.status = 'waiting';
      for (const p of lobby.players.values()) {
        p.ready = p.id === lobby.hostId;
      }
      this.broadcastLobbyState(lobby);
      this.hooks.broadcastLobbyList(this.getPublicLobbies());
    }
  }

  public rematchMatch(playerId: string): { ok: boolean; error?: string } {
    const lobby = this.getLobbyFor(playerId);
    if (!lobby) return { ok: false, error: 'You are not in a lobby.' };
    if (lobby.status !== 'results') {
      return { ok: false, error: 'Match has not finished.' };
    }
    const connectedPlayers = Array.from(lobby.players.values()).filter((p) => p.connected);
    if (connectedPlayers.length < 2) {
      this.returnToWaitingRoom(playerId);
      return { ok: false, error: 'Need at least 2 connected players for rematch.' };
    }
    this.initializeMatchState(lobby);
    lobby.status = 'loading';
    lobby.loadingTimer = LOADING_COUNTDOWN_SEC;
    this.broadcastLobbyState(lobby);
    this.broadcastToLobby(lobby, {
      type: 'match:loading',
      lobbyCode: lobby.code,
      countdown: LOADING_COUNTDOWN_SEC,
      fighters: Array.from(lobby.players.values()).map((p) => ({
        id: p.id,
        name: p.name,
        characterId: p.characterId,
      })),
    });
    this.hooks.broadcastLobbyList(this.getPublicLobbies());
    return { ok: true };
  }

  public handleMatchInput(
    playerId: string,
    input: { seq: number; forward: number; right: number; yaw: number; pitch: number; jump: boolean; guard: boolean },
  ): void {
    const lobby = this.getLobbyFor(playerId);
    if (!lobby || lobby.status !== 'playing') return;
    const rp = lobby.players.get(playerId);
    if (!rp || !rp.alive) return;

    rp.lastProcessedSeq = Math.max(rp.lastProcessedSeq, input.seq);
    rp.inputForward = clamp(input.forward, -1, 1);
    rp.inputRight = clamp(input.right, -1, 1);
    rp.yaw = Number.isFinite(input.yaw) ? input.yaw : rp.yaw;
    rp.pitch = Number.isFinite(input.pitch) ? clamp(input.pitch, -1.35, 1.35) : rp.pitch;
    rp.inputJump = Boolean(input.jump);
    rp.inputGuard = Boolean(input.guard);
  }

  public handleCombatAction(
    playerId: string,
    action: CombatActionType,
    yaw: number,
    pitch: number,
    summonIndex = 0,
  ): void {
    const lobby = this.getLobbyFor(playerId);
    if (!lobby || lobby.status !== 'playing' || lobby.roundIntermissionTimer > 0) return;
    const rp = lobby.players.get(playerId);
    if (!rp || !rp.alive || rp.fighter.actionState === 'ko') return;

    if (Number.isFinite(yaw)) rp.yaw = yaw;
    if (Number.isFinite(pitch)) rp.pitch = clamp(pitch, -1.35, 1.35);
    rp.fighter.facingAngle = yawToRigFacingAngle(rp.yaw);

    if (action === 'black_flash_attempt') {
      if (rp.bfWindow.active && evaluateBlackFlashWindow(rp.bfWindow, rp.fighter)) {
        rp.pendingBlackFlash = true;
      }
      return;
    }

    if (action === 'clash_pulse') {
      // Domain Clashes are decided strictly by landed M1 melee damage — button mashing disabled.
      return;
    }

    if (rp.fighter.actionState === 'hitstun') return;

    if (action === 'dash') {
      if (rp.fighter.actionState === 'windup' || rp.fighter.actionState === 'active') return;
      if (rp.fighter.actionState === 'recovery' && !canCancelRecovery(rp.fighter)) return;
      const mv = getFpsMoveVector(rp.yaw, rp.inputForward || 1, rp.inputRight);
      const fwd = getFpsForwardVector(rp.yaw, 0);
      const dx = mv.x !== 0 || mv.z !== 0 ? mv.x : fwd.x;
      const dz = mv.x !== 0 || mv.z !== 0 ? mv.z : fwd.z;
      rp.fighter.vx = dx * rp.fighter.config.dashSpeed;
      rp.fighter.vz = dz * rp.fighter.config.dashSpeed;
      rp.fighter.actionState = 'dash';
      rp.fighter.actionTimer = 0.2;
      rp.fighter.invulnTimer = 0.22;
      this.emitVfx(lobby, {
        kind: 'callout',
        x: rp.fighter.x,
        y: rp.fighter.y + 0.6,
        z: rp.fighter.z,
        color: rp.fighter.config.primaryColor,
      });
      return;
    }

    if (action === 'awaken') {
      if (rp.fighter.awakeningGauge >= 100 && !rp.fighter.isAwakened) {
        rp.fighter.awakeningGauge = 0;
        rp.fighter.isAwakened = true;
        rp.fighter.awakeningTimer = 22.0;
        rp.fighter.ce = rp.fighter.maxCe;
        rp.fighter.hp = Math.min(rp.fighter.maxHp, rp.fighter.hp + rp.fighter.maxHp * 0.12);
        rp.fighter.cooldowns = { '1': 0, '2': 0, '3': 0, '4': 0 };
        this.emitVfx(lobby, {
          kind: 'awakening',
          x: rp.fighter.x,
          y: rp.fighter.y + 1.5,
          z: rp.fighter.z,
          color: rp.fighter.config.accentColor,
          text: `${rp.fighter.config.name}: ${rp.fighter.config.awakeningName}`,
          attackerId: rp.id,
        });
      }
      return;
    }

    if (action === 'finisher') {
      if (rp.pendingFinisher) return;
      const target = this.findNearestEnemyInCrosshair(lobby, rp, 14.5);
      if (!target || target.fighter.hp > target.fighter.maxHp * 0.28) {
        this.hooks.sendToPlayer(rp.id, {
          type: 'match:vfx',
          event: {
            kind: 'callout',
            x: rp.fighter.x,
            y: rp.fighter.y + 1.4,
            z: rp.fighter.z,
            color: '#f59e0b',
            text: 'Finisher Ready at <= 28% Target HP',
          },
        });
        return;
      }
      const fin = rp.fighter.config.finisher;
      rp.fighter.invulnTimer = fin.duration;
      rp.fighter.actionState = 'windup';
      rp.fighter.actionTimer = fin.duration * 0.65;
      rp.fighter.currentMoveName = fin.name;
      target.fighter.actionState = 'hitstun';
      target.fighter.actionTimer = fin.duration;
      target.fighter.stunReason = 'soul_shock';
      const dx = target.fighter.x - rp.fighter.x;
      const dz = target.fighter.z - rp.fighter.z;
      const d = Math.hypot(dx, dz) || 1;
      rp.fighter.x = clamp(target.fighter.x - (dx / d) * 2.8, -ARENA_BOUND, ARENA_BOUND);
      rp.fighter.z = clamp(target.fighter.z - (dz / d) * 2.8, -ARENA_BOUND, ARENA_BOUND);
      rp.pendingFinisher = {
        targetId: target.id,
        timer: fin.duration * 0.78,
        damage: fin.damage,
        color: fin.color,
        name: fin.name,
      };
      this.emitVfx(lobby, {
        kind: 'finisher',
        x: target.fighter.x,
        y: target.fighter.y + 1.2,
        z: target.fighter.z,
        color: fin.color,
        text: `${fin.style}|${fin.name}|${fin.subtitle}|${fin.accentColor}`,
        attackerId: rp.id,
        targetId: target.id,
        scale: fin.duration,
      });
      return;
    }

    if (action === 'simple_domain') {
      if (rp.fighter.config.hasSimpleDomain && rp.fighter.ce >= 20) {
        rp.fighter.ce -= 20;
        rp.fighter.simpleDomainTimer = 6.5;
        this.emitVfx(lobby, {
          kind: 'guard',
          x: rp.fighter.x,
          y: rp.fighter.y + 1.1,
          z: rp.fighter.z,
          color: '#38bdf8',
          text: `${rp.name}: Simple Domain`,
        });
      }
      return;
    }

    if (action === 'domain') {
      this.triggerMultiplayerDomain(lobby, rp);
      return;
    }

    if (action === 'domain_02s') {
      const check = canUseDomain02(rp.fighter);
      if (!check.ok) {
        this.hooks.sendToPlayer(rp.id, {
          type: 'match:vfx',
          event: {
            kind: 'callout',
            x: rp.fighter.x,
            y: rp.fighter.y + 1.5,
            z: rp.fighter.z,
            color: rp.fighter.config.domainColor,
            text: check.reason ?? '0.2s Domain Unavailable',
          },
        });
        return;
      }
      rp.fighter.domainGauge = Math.max(0, rp.fighter.domainGauge - 55);
      rp.fighter.domain02Cooldown = 14.0;
      rp.fighter.invulnTimer = Math.max(rp.fighter.invulnTimer, 0.35);
      rp.fighter.actionState = 'windup';
      rp.fighter.actionTimer = 0.14;
      rp.fighter.currentMoveName =
        rp.fighter.config.id === 'gojo' ? '0.2s Unlimited Void' : '0.2s Self-Embodiment';

      const isGojo = rp.fighter.config.id === 'gojo';
      this.emitVfx(lobby, {
        kind: 'domain_02s',
        x: rp.fighter.x,
        y: rp.fighter.y + 1.4,
        z: rp.fighter.z,
        color: rp.fighter.config.domainColor,
        text: isGojo
          ? `${rp.name}: 0.2-SECOND UNLIMITED VOID!`
          : `${rp.name}: 0.2-SECOND IDLE TRANSFIGURATION!`,
        attackerId: rp.id,
      });

      for (const target of lobby.players.values()) {
        if (!target.alive || target.id === rp.id) continue;
        const dist = Math.hypot(target.fighter.x - rp.fighter.x, target.fighter.z - rp.fighter.z);
        if (dist > 15.5) continue;
        if (target.fighter.simpleDomainTimer > 0 || !target.fighter.config.usesCe) continue;
        const outcome = calculateHitOutcome({
          attacker: rp.fighter,
          defender: target.fighter,
          baseDamage: isGojo ? 48 : 66,
          knockback: isGojo ? 2 : 11,
          hitstop: 0.04,
          bypassesInfinity: true,
          guardBreak: !isGojo,
          isSureHit: true,
          stunReasonOverride: isGojo ? 'unlimited_void' : 'soul_shock',
          stunDurationOverride: isGojo ? 2.3 : 1.45,
        });
        if (!isGojo) {
          target.fighter.guardMeter = Math.max(0, target.fighter.guardMeter - 60);
        }
        applyHitOutcome(rp.fighter, target.fighter, outcome);
        if (target.fighter.hp <= 0) {
          this.markPlayerEliminated(lobby, target, rp);
        }
      }
      return;
    }

    if (action === 'megumi_summon') {
      const inDom = lobby.domain.active && lobby.domain.ownerId === rp.id;
      const check = canUseMegumiSummon(rp.fighter, summonIndex, inDom);
      if (!check.ok) {
        this.hooks.sendToPlayer(rp.id, {
          type: 'match:vfx',
          event: {
            kind: 'callout',
            x: rp.fighter.x,
            y: rp.fighter.y + 1.5,
            z: rp.fighter.z,
            color: check.summon.color,
            text: check.reason ?? 'Ten Shadows Cooldown',
          },
        });
        return;
      }
      const summon = check.summon;
      const cost = inDom ? Math.round(summon.ceCost * 0.55) : summon.ceCost;
      rp.fighter.ce = Math.max(0, rp.fighter.ce - cost);
      rp.fighter.megumiSummonCooldown = inDom ? 2.6 : 4.2;
      rp.fighter.actionState = 'windup';
      rp.fighter.actionTimer = 0.22;
      rp.fighter.currentMoveName = summon.name;
      if (summon.id === 'rabbit_escape') {
        rp.fighter.invulnTimer = Math.max(rp.fighter.invulnTimer, 0.75);
      }

      const targetEnemy = this.findNearestEnemyInCrosshair(lobby, rp, 16);
      const flatAim = getFpsForwardVector(rp.yaw, 0);
      const tx = targetEnemy ? targetEnemy.fighter.x : clamp(rp.fighter.x + flatAim.x * 8.5, -ARENA_BOUND, ARENA_BOUND);
      const tz = targetEnemy ? targetEnemy.fighter.z : clamp(rp.fighter.z + flatAim.z * 8.5, -ARENA_BOUND, ARENA_BOUND);

      this.emitVfx(lobby, {
        kind: 'summon',
        x: tx,
        y: 0,
        z: tz,
        color: summon.color,
        text: `${summon.id}|${rp.name}: ${summon.name}!`,
        attackerId: rp.id,
      });

      for (const foe of lobby.players.values()) {
        if (!foe.alive || foe.id === rp.id) continue;
        const d = Math.hypot(foe.fighter.x - tx, foe.fighter.z - tz);
        if (d <= summon.radius) {
          const outcome = calculateHitOutcome({
            attacker: rp.fighter,
            defender: foe.fighter,
            baseDamage: summon.damage,
            knockback: summon.id === 'max_elephant' ? 16 : 9,
            hitstop: 0.04,
            guardBreak: summon.guardBreak,
            stunReasonOverride: summon.stun,
            stunDurationOverride: summon.stunDuration,
          });
          applyHitOutcome(rp.fighter, foe.fighter, outcome);
          if (foe.fighter.hp <= 0) {
            this.markPlayerEliminated(lobby, foe, rp);
          }
        }
      }
      return;
    }

    if (rp.fighter.actionState === 'windup' || rp.fighter.actionState === 'active') return;

    if (action === 'light' || action === 'heavy') {
      const isHeavy = action === 'heavy';
      let dmg = isHeavy ? rp.fighter.config.heavyDamage : rp.fighter.config.lightDamage;
      const windup = isHeavy ? 0.2 : 0.085;
      let moveLabel = isHeavy ? 'Heavy Launcher' : 'Light Strike 1';
      let isFinisher = false;
      if (!isHeavy) {
        rp.fighter.comboStep = (rp.fighter.comboStep + 1) % 3;
        if (rp.fighter.comboStep === 2) {
          moveLabel = 'Light Combo II';
          dmg = Math.round(dmg * 1.15);
        } else if (rp.fighter.comboStep === 0) {
          moveLabel = 'Combo Finisher!';
          dmg = Math.round(dmg * 1.38);
          isFinisher = true;
        }
      } else {
        rp.fighter.comboStep = 0;
      }

      rp.fighter.actionState = 'windup';
      rp.fighter.actionTimer = windup;
      rp.fighter.currentMoveName = moveLabel;

      if (isHeavy && rp.fighter.config.usesCe && rp.fighter.config.blackFlashAffinity > 0) {
        rp.bfWindow = {
          active: true,
          elapsed: 0,
          windowStart: 0.16,
          windowEnd: 0.30,
          duration: 0.44,
        };
      }

      const fwd = getFpsForwardVector(rp.yaw, 0);
      rp.fighter.vx = fwd.x * (isHeavy ? 7.8 : 5.5);
      rp.fighter.vz = fwd.z * (isHeavy ? 7.8 : 5.5);
      rp.swing = {
        ownerId: rp.id,
        damage: dmg,
        range: 3.9,
        radius: 2.35,
        knockback: isHeavy ? 14 : isFinisher ? 11 : 4.5,
        hitstop: isHeavy ? 0.05 : isFinisher ? 0.035 : 0.02,
        bypassesInfinity: false,
        guardBreak: isHeavy,
        destructionPower: isHeavy ? 42 : isFinisher ? 20 : 12,
        color: rp.fighter.config.primaryColor,
        isHeavy,
        isM1: true,
        isDivergent: false,
        verticalKnockback: isHeavy ? 5.2 : 0,
        hitIds: new Set<string>(),
      };
      return;
    }

    // Skills 1-4 (dynamically switches to ultimateSkills while Awakened!)
    const skillIdx = parseInt(action.replace('skill', ''), 10) - 1;
    const skill: SkillDef | undefined = getActiveSkillSet(rp.fighter)[skillIdx];
    if (!skill) return;
    const check = canUseSkill(rp.fighter, skill);
    if (!check.ok) {
      if (check.reason) {
        this.hooks.sendToPlayer(rp.id, {
          type: 'match:vfx',
          event: {
            kind: 'callout',
            x: rp.fighter.x,
            y: rp.fighter.y + 1.5,
            z: rp.fighter.z,
            color: skill.color,
            text: check.reason,
          },
        });
      }
      return;
    }

    const cost = getEffectiveCeCost(rp.fighter, skill.ceCost);
    rp.fighter.ce = Math.max(0, rp.fighter.ce - cost);
    rp.fighter.cooldowns[skill.key] = skill.cooldown * (rp.fighter.isAwakened ? 0.85 : 1.0);
    rp.fighter.actionState = 'windup';
    rp.fighter.actionTimer = skill.windup;
    rp.fighter.currentMoveName = skill.name;

    if (skill.special === 'recoil' || skill.special === 'curse_speech') {
      rp.fighter.throatStrain += 18;
      if (rp.fighter.throatStrain >= 50) {
        rp.fighter.hp = Math.max(1, rp.fighter.hp - 24);
      }
    }

    if (
      lobby.domain.active &&
      lobby.domain.ownerId === rp.id &&
      rp.fighter.config.id === 'hakari'
    ) {
      const g = boostHakariGamble(lobby.domainSim, rp.fighter, 1);
      this.syncDomainFromSim(lobby);
      if (g.jackpotHit) {
        this.emitVfx(lobby, {
          kind: 'jackpot',
          x: rp.fighter.x,
          y: rp.fighter.y + 1.5,
          z: rp.fighter.z,
          color: '#10b981',
          text: `${rp.name}: 777 JACKPOT! Infinite CE & Auto-RCT!`,
        });
      }
    }

    this.emitVfx(lobby, {
      kind: 'technique',
      x: rp.fighter.x,
      y: rp.fighter.y + 1.4,
      z: rp.fighter.z,
      color: skill.color,
      text: `${rp.name}: ${skill.name}`,
      attackerId: rp.id,
    });

    if (skill.key === '4' && rp.fighter.config.usesCe && rp.fighter.config.blackFlashAffinity > 0) {
      rp.bfWindow = {
        active: true,
        elapsed: 0,
        windowStart: 0.2,
        windowEnd: 0.36,
        duration: 0.5,
      };
    }

    const aim = getFpsForwardVector(rp.yaw, rp.pitch);
    const flatAim = getFpsForwardVector(rp.yaw, 0);

    if (skill.kind === 'teleport') {
      const target = this.findNearestEnemyInCrosshair(lobby, rp, 18);
      this.emitVfx(lobby, {
        kind: 'teleport',
        x: rp.fighter.x,
        y: rp.fighter.y + 1.2,
        z: rp.fighter.z,
        color: skill.color,
      });
      if (target) {
        if (skill.special === 'swap') {
          const oldX = rp.fighter.x;
          const oldZ = rp.fighter.z;
          rp.fighter.x = target.fighter.x;
          rp.fighter.z = target.fighter.z;
          target.fighter.x = oldX;
          target.fighter.z = oldZ;
          target.fighter.actionState = 'hitstun';
          target.fighter.actionTimer = 0.42;
          target.fighter.stunReason = 'stagger';
        } else {
          const dx = target.fighter.x - rp.fighter.x;
          const dz = target.fighter.z - rp.fighter.z;
          const d = Math.hypot(dx, dz) || 1;
          rp.fighter.x = clamp(target.fighter.x - (dx / d) * 2.4, -ARENA_BOUND, ARENA_BOUND);
          rp.fighter.z = clamp(target.fighter.z - (dz / d) * 2.4, -ARENA_BOUND, ARENA_BOUND);
        }
      } else {
        rp.fighter.x = clamp(rp.fighter.x + flatAim.x * 8, -ARENA_BOUND, ARENA_BOUND);
        rp.fighter.z = clamp(rp.fighter.z + flatAim.z * 8, -ARENA_BOUND, ARENA_BOUND);
      }
      this.emitVfx(lobby, {
        kind: 'teleport',
        x: rp.fighter.x,
        y: rp.fighter.y + 1.2,
        z: rp.fighter.z,
        color: skill.color,
      });
    }

    if (skill.kind === 'projectile' || skill.kind === 'slash' || skill.kind === 'pull') {
      const speed = skill.kind === 'pull' ? 14 : 27;
      const sx = rp.fighter.x + aim.x * 1.4;
      const sy = Math.max(0.6, rp.fighter.y + 1.55 + aim.y * 1.4);
      const sz = rp.fighter.z + aim.z * 1.4;
      const proj: ServerProjectile = {
        id: `p_${lobby.nextProjId++}`,
        ownerId: rp.id,
        x: sx,
        y: sy,
        z: sz,
        vx: aim.x * speed,
        vy: aim.y * speed,
        vz: aim.z * speed,
        radius: skill.radius,
        life: skill.kind === 'pull' ? 1.5 : skill.range / speed,
        damage: skill.damage,
        knockback: skill.knockback,
        hitstop: skill.hitstop,
        bypassesInfinity: Boolean(skill.bypassesInfinity),
        guardBreak: Boolean(skill.guardBreak),
        destructionPower: skill.destructionPower,
        color: skill.color,
        isPull: skill.kind === 'pull',
        special: skill.special,
        hitIds: new Set<string>(),
      };
      lobby.projectiles.push(proj);
      this.emitVfx(lobby, {
        kind: 'orb',
        x: sx,
        y: sy,
        z: sz,
        vx: proj.vx,
        vy: proj.vy,
        vz: proj.vz,
        color: skill.color,
        maxLife: skill.kind === 'pull' ? 1.4 : 0.7,
        growRate: skill.id === 'gojo_purple' ? 4.5 : 1.8,
        scale: skill.id === 'gojo_purple' ? 1.35 : 0.75,
      });
      return;
    }

    rp.fighter.vx = flatAim.x * (skill.kind === 'melee' ? 14 : 6);
    rp.fighter.vz = flatAim.z * (skill.kind === 'melee' ? 14 : 6);
    rp.swing = {
      ownerId: rp.id,
      damage: skill.damage,
      range: skill.range + 0.5,
      radius: skill.radius,
      knockback: skill.knockback,
      hitstop: skill.hitstop,
      bypassesInfinity: Boolean(skill.bypassesInfinity),
      guardBreak: Boolean(skill.guardBreak),
      destructionPower: skill.destructionPower,
      color: skill.color,
      isHeavy: true,
      isDivergent: skill.special === 'divergent' || skill.id === 'yuji_divergent',
      special: skill.special,
      verticalKnockback: skill.guardBreak ? 4.5 : 0,
      hitIds: new Set<string>(),
    };
  }

  public step(dt: number, now = Date.now()): void {
    // 1. Reap timed-out disconnected players
    for (const lobby of Array.from(this.lobbies.values())) {
      for (const p of Array.from(lobby.players.values())) {
        if (!p.connected && p.disconnectedAt !== null && now - p.disconnectedAt > RECONNECT_GRACE_MS) {
          this.leaveLobby(p.id, 'Disconnected timeout');
        }
      }
    }

    // 2. Step each active lobby match
    for (const lobby of this.lobbies.values()) {
      if (lobby.status === 'loading') {
        lobby.loadingTimer -= dt;
        if (lobby.loadingTimer <= 0) {
          lobby.status = 'playing';
          this.broadcastLobbyState(lobby);
          this.broadcastSnapshot(lobby, now);
        }
        continue;
      }

      if (lobby.status !== 'playing') continue;

      lobby.matchTime += dt;
      this.stepLobbyMatch(lobby, dt, now);
    }
  }

  private stepLobbyMatch(lobby: ServerLobby, dt: number, now: number): void {
    const players = Array.from(lobby.players.values());

    if (lobby.roundIntermissionTimer > 0) {
      lobby.roundIntermissionTimer -= dt;
      if (lobby.roundIntermissionTimer <= 0) {
        lobby.roundIntermissionTimer = 0;
        lobby.roundWinnerName = null;
        lobby.currentRound += 1;
        this.resetRoundState(lobby);
        this.broadcastLobbyState(lobby);
        this.emitVfx(lobby, {
          kind: 'callout',
          x: 0,
          y: 2,
          z: 0,
          color: '#38bdf8',
          text: `ROUND ${lobby.currentRound} — FIGHT!`,
        });
      }
      this.broadcastSnapshot(lobby, now);
      return;
    }

    // 1. Update each player's resources, movement, jump, and action timers
    for (const rp of players) {
      const f = rp.fighter;
      if (!rp.alive) continue;

      stepFighterResources(f, dt);

      if (rp.bfWindow.active) {
        rp.bfWindow.elapsed += dt;
        if (rp.bfWindow.elapsed >= rp.bfWindow.duration) {
          rp.bfWindow.active = false;
        }
      }

      if (f.actionState !== 'ko' && f.actionState !== 'hitstun') {
        if (
          rp.inputGuard &&
          (f.actionState === 'idle' || f.actionState === 'move' || f.actionState === 'guard' || canCancelRecovery(f))
        ) {
          if (f.actionState !== 'guard') {
            f.perfectGuardWindow = 0.22;
          }
          f.actionState = 'guard';
        } else if (f.actionState === 'guard' && !rp.inputGuard) {
          f.actionState = 'idle';
        }

        if (f.actionState === 'idle' || f.actionState === 'move') {
          const mv = getFpsMoveVector(rp.yaw, rp.inputForward, rp.inputRight);
          if (mv.x !== 0 || mv.z !== 0) {
            const slowMult = f.slowTimer > 0 ? 0.58 : 1.0;
            const spd =
              f.config.moveSpeed *
              slowMult *
              (f.isAwakened ? 1.15 : 1.0) *
              (f.blackFlashZoneTimer > 0 ? 1.12 : 1.0);
            f.x += mv.x * spd * dt;
            f.z += mv.z * spd * dt;
            f.actionState = 'move';
          } else {
            f.actionState = 'idle';
          }
        }

        integrateJumpPhysics(f, rp.inputJump, dt);
        rp.inputJump = false;
        f.facingAngle = yawToRigFacingAngle(rp.yaw);
      } else {
        integrateJumpPhysics(f, false, dt);
      }

      // Action state timer progression
      if (f.actionTimer > 0) {
        f.actionTimer -= dt;
        if (f.actionTimer <= 0) {
          if (f.actionState === 'windup') {
            f.actionState = 'active';
            f.actionTimer = 0.16;
          } else if (f.actionState === 'active') {
            f.actionState = 'recovery';
            f.actionTimer = 0.16;
          } else if (f.actionState !== 'ko') {
            f.actionState = 'idle';
            f.actionTimer = 0;
            f.stunReason = 'none';
          }
        }
      }

      // Pending Cinematic Finisher climax
      if (rp.pendingFinisher) {
        rp.pendingFinisher.timer -= dt;
        if (rp.pendingFinisher.timer <= 0) {
          const fin = rp.pendingFinisher;
          rp.pendingFinisher = null;
          const victim = lobby.players.get(fin.targetId);
          if (victim && victim.alive) {
            const outcome = calculateHitOutcome({
              attacker: f,
              defender: victim.fighter,
              baseDamage: fin.damage,
              knockback: 26,
              hitstop: 0,
              bypassesInfinity: true,
              guardBreak: true,
              isSureHit: true,
              stunReasonOverride: 'soul_shock',
              stunDurationOverride: 0.75,
              verticalKnockback: 7,
            });
            applyHitOutcome(f, victim.fighter, outcome);
            const dx = victim.fighter.x - f.x;
            const dz = victim.fighter.z - f.z;
            const d = Math.hypot(dx, dz) || 1;
            victim.fighter.vx = (dx / d) * 24;
            victim.fighter.vz = (dz / d) * 24;
            victim.fighter.vy = 6.5;
            this.emitVfx(lobby, {
              kind: 'heavy',
              x: victim.fighter.x,
              y: victim.fighter.y + 1.4,
              z: victim.fighter.z,
              color: fin.color,
              text: `${fin.name}!`,
              attackerId: rp.id,
              targetId: victim.id,
            });
            if (victim.fighter.hp <= 0) {
              this.markPlayerEliminated(lobby, victim, rp);
            }
          }
        }
      }

      // Delayed Divergent Fist impact
      if (f.delayedHitTimer > 0) {
        f.delayedHitTimer -= dt;
        if (f.delayedHitTimer <= 0 && f.hp > 0) {
          f.hp = Math.max(0, f.hp - f.delayedHitDamage);
          f.hitFlashTimer = 0.08;
          this.emitVfx(lobby, {
            kind: 'heavy',
            x: f.x,
            y: f.y + 1.3,
            z: f.z,
            color: '#38bdf8',
            text: 'Divergent Impact!',
            targetId: rp.id,
          });
          if (f.hp <= 0) {
            this.markPlayerEliminated(lobby, rp, null);
          }
        }
      }

      // Velocity integration & bounds (+ closed Domain barrier trapping!)
      f.x += f.vx * dt;
      f.z += f.vz * dt;
      const damp = Math.exp(-10 * dt);
      f.vx *= damp;
      f.vz *= damp;
      f.x = clamp(f.x, -ARENA_BOUND, ARENA_BOUND);
      f.z = clamp(f.z, -ARENA_BOUND, ARENA_BOUND);
      clampFighterToDomainBarrier(f, lobby.domainSim);
    }

    // 2. Soft separation between alive players
    for (let i = 0; i < players.length; i++) {
      const a = players[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < players.length; j++) {
        const b = players[j];
        if (!b.alive) continue;
        const dx = b.fighter.x - a.fighter.x;
        const dz = b.fighter.z - a.fighter.z;
        const dist = Math.hypot(dx, dz) || 0.001;
        if (dist < 1.35) {
          const push = (1.35 - dist) * 0.5;
          a.fighter.x -= (dx / dist) * push;
          a.fighter.z -= (dz / dist) * push;
          b.fighter.x += (dx / dist) * push;
          b.fighter.z += (dz / dist) * push;
        }
      }
    }

    // 3. Active melee swings
    for (const rp of players) {
      if (rp.fighter.actionState === 'active' && rp.swing) {
        this.resolveSwingHits(lobby, rp, rp.swing);
      } else if (rp.fighter.actionState !== 'windup' && rp.fighter.actionState !== 'active') {
        rp.swing = null;
      }
    }

    // 4. Projectiles
    for (let i = lobby.projectiles.length - 1; i >= 0; i--) {
      const pr = lobby.projectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.z += pr.vz * dt;

      const owner = lobby.players.get(pr.ownerId);
      if (pr.isPull && owner) {
        for (const target of players) {
          if (!target.alive || target.id === owner.id) continue;
          const pdx = pr.x - target.fighter.x;
          const pdz = pr.z - target.fighter.z;
          const pDist = Math.hypot(pdx, pdz);
          if (pDist < pr.radius * 1.5 && pDist > 0.5) {
            target.fighter.vx += (pdx / pDist) * 30 * dt;
            target.fighter.vz += (pdz / pDist) * 30 * dt;
          }
        }
      }

      this.damageNearbyStructures(lobby, pr.x, pr.z, pr.radius * 0.7, pr.destructionPower * dt * 2.5);

      if (owner) {
        for (const target of players) {
          if (!target.alive || target.id === owner.id || pr.hitIds.has(target.id)) continue;
          const dist3d = Math.hypot(
            target.fighter.x - pr.x,
            (target.fighter.y + 1.2) - pr.y,
            target.fighter.z - pr.z,
          );
          if (dist3d <= pr.radius + 1.0) {
            pr.hitIds.add(target.id);
            const outcome = calculateHitOutcome({
              attacker: owner.fighter,
              defender: target.fighter,
              baseDamage: pr.damage,
              knockback: pr.knockback,
              hitstop: pr.hitstop,
              bypassesInfinity: pr.bypassesInfinity,
              guardBreak: pr.guardBreak,
              special: pr.special,
            });
            applyHitOutcome(owner.fighter, target.fighter, outcome);
            const fwd = getFpsForwardVector(owner.yaw, 0);
            target.fighter.vx = fwd.x * outcome.knockbackApplied;
            target.fighter.vz = fwd.z * outcome.knockbackApplied;

            if (lobby.domain.active && lobby.domain.ownerId === owner.id && owner.fighter.config.id === 'hakari') {
              const g = boostHakariGamble(lobby.domainSim, owner.fighter, 1);
              this.syncDomainFromSim(lobby);
              if (g.jackpotHit) {
                this.emitVfx(lobby, {
                  kind: 'jackpot',
                  x: owner.fighter.x,
                  y: owner.fighter.y + 1.5,
                  z: owner.fighter.z,
                  color: '#10b981',
                  text: `${owner.name}: 777 JACKPOT!`,
                });
              }
            }

            this.emitVfx(lobby, {
              kind: outcome.wasBlackFlash ? 'black_flash' : 'heavy',
              x: target.fighter.x,
              y: target.fighter.y + 1.3,
              z: target.fighter.z,
              color: pr.color,
              text: outcome.guardBroken ? 'Guard Broken!' : undefined,
              targetId: target.id,
              attackerId: owner.id,
            });

            if (target.fighter.hp <= 0) {
              this.markPlayerEliminated(lobby, target, owner);
            }

            if (!pr.isPull && pr.destructionPower < 130) {
              pr.life = 0;
              break;
            }
          }
        }
      }

      if (
        pr.life <= 0 ||
        Math.abs(pr.x) > ARENA_BOUND + 6 ||
        Math.abs(pr.z) > ARENA_BOUND + 6 ||
        pr.y < -1 ||
        pr.y > 40
      ) {
        lobby.projectiles.splice(i, 1);
      }
    }

    // 5. Domain / Clash Progression
    this.stepLobbyDomain(lobby, players, dt);

    // 6. Check Round Win / Final Match End Condition
    const alivePlayers = players.filter((p) => p.alive);
    if (!lobby.matchEndedSent && alivePlayers.length <= 1 && players.length >= 2) {
      const roundWinner = alivePlayers[0] ?? players[0];
      lobby.roundWins[roundWinner.id] = (lobby.roundWins[roundWinner.id] ?? 0) + 1;
      const winnerRounds = lobby.roundWins[roundWinner.id];

      if (winnerRounds >= lobby.winsRequired) {
        lobby.matchEndedSent = true;
        lobby.status = 'results';
        const results = this.buildResultsMsg(lobby, roundWinner);
        this.broadcastToLobby(lobby, results);
        this.broadcastLobbyState(lobby);
        this.hooks.broadcastLobbyList(this.getPublicLobbies());
        return;
      } else {
        lobby.roundIntermissionTimer = 2.6;
        lobby.roundWinnerName = roundWinner.name;
        this.broadcastLobbyState(lobby);
        this.emitVfx(lobby, {
          kind: 'callout',
          x: roundWinner.fighter.x,
          y: 2.2,
          z: roundWinner.fighter.z,
          color: '#10b981',
          text: `${roundWinner.name} Wins Round ${lobby.currentRound}! (${winnerRounds}/${lobby.winsRequired})`,
        });
      }
    }

    this.broadcastSnapshot(lobby, now);
  }

  private resolveSwingHits(lobby: ServerLobby, attacker: RoomPlayer, swing: ServerSwing): void {
    const fwd = getFpsForwardVector(attacker.yaw, attacker.pitch);
    for (const target of lobby.players.values()) {
      if (!target.alive || target.id === attacker.id || swing.hitIds.has(target.id)) continue;
      const dx = target.fighter.x - attacker.fighter.x;
      const dy = (target.fighter.y + 1.1) - (attacker.fighter.y + 1.1);
      const dz = target.fighter.z - attacker.fighter.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > swing.range + 1.1) continue;

      // Check aim cone (generous 75-degree half-angle or very close point-blank)
      if (dist > 1.35) {
        const dot = (dx * fwd.x + dy * fwd.y + dz * fwd.z) / dist;
        if (dot < 0.25) continue;
      }

      swing.hitIds.add(target.id);
      let isBlackFlash = false;
      if (attacker.pendingBlackFlash) {
        isBlackFlash = true;
        attacker.pendingBlackFlash = false;
        attacker.bfWindow.active = false;
      }

      const outcome = calculateHitOutcome({
        attacker: attacker.fighter,
        defender: target.fighter,
        baseDamage: swing.damage,
        knockback: swing.knockback,
        hitstop: swing.hitstop,
        bypassesInfinity: swing.bypassesInfinity,
        guardBreak: swing.guardBreak,
        isBlackFlash,
        special: swing.special,
        verticalKnockback: swing.verticalKnockback,
      });

      applyHitOutcome(attacker.fighter, target.fighter, outcome);

      if (lobby.domain.clashActive && swing.isM1 && outcome.finalDamage > 0) {
        if (attacker.id === lobby.domain.ownerId) {
          lobby.domain.clashDamageOwner += outcome.finalDamage;
          lobby.domainSim.clashDamagePlayer = lobby.domain.clashDamageOwner;
        } else if (attacker.id === lobby.domain.contenderId) {
          lobby.domain.clashDamageContender += outcome.finalDamage;
          lobby.domainSim.clashDamageOpponent = lobby.domain.clashDamageContender;
        }
        const diff = lobby.domain.clashDamageContender - lobby.domain.clashDamageOwner;
        lobby.domain.clashBalance = clamp(diff * 0.65, -100, 100);
        lobby.domainSim.clashBalance = lobby.domain.clashBalance;
      }

      if (swing.isDivergent && outcome.finalDamage > 0) {
        target.fighter.delayedHitTimer = 0.45;
        target.fighter.delayedHitDamage = Math.round(outcome.finalDamage * 0.55);
      }

      if (lobby.domain.active && lobby.domain.ownerId === attacker.id && attacker.fighter.config.id === 'hakari') {
        const g = boostHakariGamble(lobby.domainSim, attacker.fighter, 1);
        this.syncDomainFromSim(lobby);
        if (g.jackpotHit) {
          this.emitVfx(lobby, {
            kind: 'jackpot',
            x: attacker.fighter.x,
            y: attacker.fighter.y + 1.5,
            z: attacker.fighter.z,
            color: '#10b981',
            text: `${attacker.name}: 777 JACKPOT!`,
          });
        }
      }

      const flatDist = Math.hypot(dx, dz) || 1;
      target.fighter.vx = (dx / flatDist) * outcome.knockbackApplied;
      target.fighter.vz = (dz / flatDist) * outcome.knockbackApplied;

      if (outcome.wasPerfectGuard) {
        this.emitVfx(lobby, {
          kind: 'perfect_guard',
          x: target.fighter.x,
          y: target.fighter.y + 1.4,
          z: target.fighter.z,
          color: '#38bdf8',
          text: `${target.name}: Perfect Guard!`,
          targetId: target.id,
          attackerId: attacker.id,
        });
      } else if (outcome.mitigatedByInfinity) {
        this.emitVfx(lobby, {
          kind: 'infinity_block',
          x: target.fighter.x,
          y: target.fighter.y + 1.4,
          z: target.fighter.z,
          color: '#38bdf8',
          text: 'Blocked by Infinity',
          targetId: target.id,
          attackerId: attacker.id,
        });
      } else if (outcome.wasBlackFlash) {
        this.emitVfx(lobby, {
          kind: 'black_flash',
          x: target.fighter.x,
          y: target.fighter.y + 1.1,
          z: target.fighter.z,
          color: '#ef4444',
          text: 'BLACK FLASH!',
          targetId: target.id,
          attackerId: attacker.id,
        });
      } else if (outcome.finalDamage > 0) {
        this.emitVfx(lobby, {
          kind: swing.isHeavy || swing.guardBreak ? 'heavy' : 'hit',
          x: target.fighter.x,
          y: target.fighter.y + 1.3,
          z: target.fighter.z,
          color: swing.color,
          text: outcome.guardBroken ? 'Guard Broken!' : undefined,
          targetId: target.id,
          attackerId: attacker.id,
        });
      }

      this.damageNearbyStructures(lobby, target.fighter.x, target.fighter.z, swing.radius, swing.destructionPower);

      if (target.fighter.hp <= 0) {
        this.markPlayerEliminated(lobby, target, attacker);
      }
    }
  }

  private syncDomainFromSim(lobby: ServerLobby): void {
    const ds = lobby.domainSim;
    const dom = lobby.domain;
    dom.active = ds.active;
    dom.ownerCharacterId = ds.ownerCharacterId;
    dom.domainName = ds.domainName;
    dom.color = ds.color;
    dom.isOpenBarrier = ds.isOpenBarrier;
    dom.centerX = ds.centerX;
    dom.centerZ = ds.centerZ;
    dom.radius = ds.radius;
    dom.remainingTimer = ds.remainingTimer;
    dom.clashActive = ds.clashActive;
    dom.clashBalance = ds.clashBalance;
    dom.clashTimer = ds.clashTimer;
    dom.playerDomainName = ds.playerDomainName;
    dom.opponentDomainName = ds.opponentDomainName;
    dom.gamblePhase = ds.gamblePhase;
    dom.gambleReels = [...ds.gambleReels];
    dom.gambleSpins = ds.gambleSpins;
    dom.gambleStageLabel = ds.gambleStageLabel;
    dom.gambleOddsText = ds.gambleOddsText;
    dom.creatures = ds.creatures.map((c) => ({ ...c }));
    dom.mahitoTelegraphTimer = ds.mahitoTelegraphTimer;
    dom.mahitoTelegraphTargetId = ds.mahitoTelegraphTargetId;
  }

  private triggerMultiplayerDomain(lobby: ServerLobby, caster: RoomPlayer): void {
    const f = caster.fighter;
    if (f.domainGauge < 100 || f.isBurnout || f.confiscatedTimer > 0) {
      this.hooks.sendToPlayer(caster.id, {
        type: 'match:vfx',
        event: {
          kind: 'callout',
          x: f.x,
          y: f.y + 1.5,
          z: f.z,
          color: f.config.domainColor,
          text: f.confiscatedTimer > 0 ? 'Techniques Confiscated!' : f.isBurnout ? 'Technique Burnout' : 'Domain Gauge Not Ready',
        },
      });
      return;
    }

    if (f.config.id === 'naoya' && !f.isAwakened) {
      this.hooks.sendToPlayer(caster.id, {
        type: 'match:vfx',
        event: {
          kind: 'callout',
          x: f.x,
          y: f.y + 1.5,
          z: f.z,
          color: f.config.domainColor,
          text: 'Time Cell Moon Palace requires Awakened Form [F]!',
        },
      });
      return;
    }

    if (
      f.config.domainClassification === 'none' ||
      f.config.domainClassification === 'unrevealed' ||
      f.config.domainClassification === 'attempted'
    ) {
      f.domainGauge = 0;
      f.predatorStateTimer = 12.0;
      f.invulnTimer = 0.45;
      this.emitVfx(lobby, {
        kind: 'domain',
        x: f.x,
        y: f.y + 1.5,
        z: f.z,
        color: f.config.domainColor,
        text: `${caster.name}: ${f.config.domainName}`,
      });
      return;
    }

    if (lobby.domain.active && lobby.domain.ownerId && lobby.domain.ownerId !== caster.id && !lobby.domain.clashActive) {
      f.domainGauge = 0;
      lobby.domain.clashActive = true;
      lobby.domain.clashTimer = 5.5;
      lobby.domain.contenderId = caster.id;
      lobby.domain.clashBalance = 0;
      lobby.domain.clashDamageOwner = 0;
      lobby.domain.clashDamageContender = 0;
      lobby.domain.playerDomainName = f.config.domainName;
      lobby.domain.opponentDomainName = lobby.domain.domainName;
      lobby.domain.creatures = [];
      lobby.domain.mahitoTelegraphTimer = 0;
      lobby.domain.mahitoTelegraphTargetId = null;

      lobby.domainSim.clashActive = true;
      lobby.domainSim.clashTimer = 5.5;
      lobby.domainSim.clashBalance = 0;
      lobby.domainSim.clashDamagePlayer = 0;
      lobby.domainSim.clashDamageOpponent = 0;
      lobby.domainSim.creatures = [];
      lobby.domainSim.mahitoTelegraphTimer = 0;
      lobby.domainSim.mahitoTelegraphTargetId = null;
      this.emitVfx(lobby, {
        kind: 'domain',
        x: f.x,
        y: f.y + 1.5,
        z: f.z,
        color: f.config.domainColor,
        text: `DOMAIN CLASH (M1 ONLY): ${f.config.domainName} vs ${lobby.domain.domainName}`,
      });
      return;
    }

    f.domainGauge = 0;
    f.invulnTimer = 0.7;
    lobby.domain.ownerId = caster.id;
    lobby.domain.ownerName = caster.name;
    lobby.domain.clashDamageOwner = 0;
    lobby.domain.clashDamageContender = 0;
    lobby.domainSim.active = true;
    lobby.domainSim.ownerSlot = 'player';
    lobby.domainSim.ownerCharacterId = f.config.id;
    lobby.domainSim.domainName = f.config.domainName;
    lobby.domainSim.color = f.config.domainColor;
    lobby.domainSim.isOpenBarrier = f.config.domainIsOpenBarrier;
    lobby.domainSim.centerX = clamp(f.x * 0.5, -7, 7);
    lobby.domainSim.centerZ = clamp(f.z * 0.5, -7, 7);
    lobby.domainSim.radius = f.config.domainIsOpenBarrier ? DOMAIN_OPEN_RADIUS : DOMAIN_CLOSED_RADIUS;
    lobby.domainSim.remainingTimer = f.config.id === 'hakari' ? 12.5 : 11.5;
    lobby.domainSim.clashActive = false;
    lobby.domainSim.clashDamagePlayer = 0;
    lobby.domainSim.clashDamageOpponent = 0;
    lobby.domainSim.creatures = [];
    lobby.domainSim.mahitoTelegraphTimer = 0;
    lobby.domainSim.mahitoTelegraphTargetId = null;
    lobby.domainSim.mahitoPulseCooldown = 2.0;
    lobby.domainTickAccum = 0;

    if (f.config.id === 'hakari') {
      initializeHakariGamble(lobby.domainSim, f);
    } else {
      lobby.domainSim.gamblePhase = 'inactive';
    }
    this.syncDomainFromSim(lobby);

    this.emitVfx(lobby, {
      kind: 'domain',
      x: f.x,
      y: f.y + 1.5,
      z: f.z,
      color: f.config.domainColor,
      text: `DOMAIN EXPANSION: ${f.config.domainName}`,
    });
  }

  private stepLobbyDomain(lobby: ServerLobby, players: RoomPlayer[], dt: number): void {
    const dom = lobby.domain;
    const ds = lobby.domainSim;
    if (!dom.active) return;

    if (dom.clashActive) {
      dom.clashTimer -= dt;
      const contender = dom.contenderId ? lobby.players.get(dom.contenderId) : undefined;
      const owner = dom.ownerId ? lobby.players.get(dom.ownerId) : undefined;

      const diff = dom.clashDamageContender - dom.clashDamageOwner;
      dom.clashBalance = clamp(diff * 0.65, -100, 100);
      ds.clashBalance = dom.clashBalance;
      ds.clashTimer = dom.clashTimer;

      const contenderDisconnectedOrKo = !contender || !contender.alive || !contender.connected;
      const ownerDisconnectedOrKo = !owner || !owner.alive || !owner.connected;

      const contenderWon = ownerDisconnectedOrKo || diff >= 120 || (dom.clashTimer <= 0 && diff > 0);
      const ownerWon = !contenderWon && (contenderDisconnectedOrKo || diff <= -120 || (dom.clashTimer <= 0 && diff < 0));

      if (contenderWon && contender) {
        dom.clashActive = false;
        dom.ownerId = contender.id;
        dom.ownerName = contender.name;
        ds.clashActive = false;
        ds.ownerCharacterId = contender.fighter.config.id;
        ds.domainName = contender.fighter.config.domainName;
        ds.color = contender.fighter.config.domainColor;
        ds.isOpenBarrier = contender.fighter.config.domainIsOpenBarrier;
        ds.radius = contender.fighter.config.domainIsOpenBarrier ? DOMAIN_OPEN_RADIUS : DOMAIN_CLOSED_RADIUS;
        ds.remainingTimer = 9.0;
        ds.creatures = [];
        ds.mahitoTelegraphTimer = 0;
        ds.mahitoTelegraphTargetId = null;
        if (contender.fighter.config.id === 'hakari') {
          triggerHakariInstantJackpot(ds, contender.fighter);
          this.emitVfx(lobby, {
            kind: 'jackpot',
            x: contender.fighter.x,
            y: contender.fighter.y + 1.5,
            z: contender.fighter.z,
            color: '#10b981',
            text: `${contender.name}: CLASH VICTORY — INSTANT 777 JACKPOT!`,
          });
        } else {
          ds.gamblePhase = 'inactive';
        }
        this.syncDomainFromSim(lobby);
        if (owner) {
          owner.fighter.isBurnout = true;
          owner.fighter.burnoutTimer = 6.5;
        }
        this.emitVfx(lobby, {
          kind: 'domain',
          x: contender.fighter.x,
          y: contender.fighter.y + 1.5,
          z: contender.fighter.z,
          color: dom.color,
          text: `${contender.name} Wins M1 Domain Clash!`,
        });
      } else if (ownerWon && owner) {
        dom.clashActive = false;
        ds.clashActive = false;
        ds.remainingTimer = 9.0;
        ds.creatures = [];
        ds.mahitoTelegraphTimer = 0;
        ds.mahitoTelegraphTargetId = null;
        if (owner.fighter.config.id === 'hakari') {
          triggerHakariInstantJackpot(ds, owner.fighter);
          this.emitVfx(lobby, {
            kind: 'jackpot',
            x: owner.fighter.x,
            y: owner.fighter.y + 1.5,
            z: owner.fighter.z,
            color: '#10b981',
            text: `${owner.name}: CLASH VICTORY — INSTANT 777 JACKPOT!`,
          });
        } else {
          ds.gamblePhase = 'inactive';
        }
        this.syncDomainFromSim(lobby);
        if (contender) {
          contender.fighter.isBurnout = true;
          contender.fighter.burnoutTimer = 6.5;
        }
        this.emitVfx(lobby, {
          kind: 'domain',
          x: owner.fighter.x,
          y: owner.fighter.y + 1.5,
          z: owner.fighter.z,
          color: dom.color,
          text: `${owner.name} Holds Domain!`,
        });
      } else if (dom.clashTimer <= 0) {
        dom.clashActive = false;
        dom.active = false;
        dom.ownerId = null;
        ds.clashActive = false;
        ds.active = false;
        ds.ownerCharacterId = null;
        ds.gamblePhase = 'inactive';
        ds.creatures = [];
        ds.mahitoTelegraphTimer = 0;
        ds.mahitoTelegraphTargetId = null;
        this.syncDomainFromSim(lobby);
        if (owner) {
          owner.fighter.isBurnout = true;
          owner.fighter.burnoutTimer = 5.0;
        }
        if (contender) {
          contender.fighter.isBurnout = true;
          contender.fighter.burnoutTimer = 5.0;
        }
        this.emitVfx(lobby, {
          kind: 'callout',
          x: 0,
          y: 2,
          z: 0,
          color: '#94a3b8',
          text: 'Both Domains Shattered — Burnout!',
        });
      }
      return;
    }

    ds.remainingTimer -= dt;
    const owner = dom.ownerId ? lobby.players.get(dom.ownerId) : undefined;
    const enemyEntries = owner
      ? players.filter((p) => p.alive && p.id !== owner.id).map((p) => ({ id: p.id, fighter: p.fighter }))
      : [];

    if (owner && owner.alive && owner.fighter.config.id === 'hakari') {
      const gambleStep = stepHakariDomainGamble(ds, owner.fighter, dt);
      if (gambleStep.jackpotHit) {
        this.emitVfx(lobby, {
          kind: 'jackpot',
          x: owner.fighter.x,
          y: owner.fighter.y + 1.5,
          z: owner.fighter.z,
          color: '#10b981',
          text: `${owner.name}: 777 JACKPOT! Infinite CE & Auto-RCT!`,
        });
      }
    }

    if (owner && owner.alive && owner.fighter.config.id === 'dagon') {
      const idRef = { next: lobby.nextCreatureId };
      const fishHits = stepDagonDomainCreatures(ds, owner.fighter, enemyEntries, dt, idRef);
      lobby.nextCreatureId = idRef.next;
      for (const fh of fishHits) {
        const victim = lobby.players.get(fh.targetId);
        if (victim) {
          this.emitVfx(lobby, {
            kind: 'hit',
            x: victim.fighter.x,
            y: victim.fighter.y + 1.2,
            z: victim.fighter.z,
            color: '#06b6d4',
            targetId: victim.id,
            attackerId: owner.id,
          });
          if (victim.fighter.hp <= 0) {
            this.markPlayerEliminated(lobby, victim, owner);
          }
        }
      }
    } else {
      ds.creatures = [];
    }

    if (owner && owner.alive && owner.fighter.config.id === 'mahito') {
      const mRes = stepMahitoDomainTelegraph(ds, owner.fighter, enemyEntries, dt);
      if (mRes.started && mRes.targetId) {
        const tgt = lobby.players.get(mRes.targetId);
        if (tgt) {
          this.emitVfx(lobby, {
            kind: 'callout',
            x: tgt.fighter.x,
            y: tgt.fighter.y + 1.6,
            z: tgt.fighter.z,
            color: '#f472b6',
            text: 'IDLE TRANSFIGURATION INCOMING — GUARD / DASH / SIMPLE DOMAIN!',
          });
        }
      } else if (mRes.evaded) {
        this.emitVfx(lobby, {
          kind: 'callout',
          x: owner.fighter.x,
          y: owner.fighter.y + 1.6,
          z: owner.fighter.z,
          color: '#38bdf8',
          text: 'Idle Transfiguration Evaded!',
        });
      } else if (mRes.blocked && mRes.targetId) {
        const tgt = lobby.players.get(mRes.targetId);
        if (tgt) {
          this.emitVfx(lobby, {
            kind: 'guard',
            x: tgt.fighter.x,
            y: tgt.fighter.y + 1.4,
            z: tgt.fighter.z,
            color: '#f472b6',
            text: 'Guarded Soul Touch!',
          });
        }
      } else if (mRes.executed && mRes.targetId) {
        const tgt = lobby.players.get(mRes.targetId);
        if (tgt) {
          this.emitVfx(lobby, {
            kind: 'heavy',
            x: tgt.fighter.x,
            y: tgt.fighter.y + 1.4,
            z: tgt.fighter.z,
            color: '#f472b6',
            text: 'IDLE TRANSFIGURATION: SOUL SHATTERED!',
            targetId: tgt.id,
            attackerId: owner.id,
          });
          if (tgt.fighter.hp <= 0) {
            this.markPlayerEliminated(lobby, tgt, owner);
          }
        }
      }
    } else {
      ds.mahitoTelegraphTimer = 0;
      ds.mahitoTelegraphTargetId = null;
    }

    lobby.domainTickAccum += dt;
    if (lobby.domainTickAccum >= 0.65 && owner && owner.alive) {
      lobby.domainTickAccum = 0;
      for (const victim of players) {
        if (!victim.alive || victim.id === owner.id) continue;
        const sureHit = applyDomainSureHitTick(owner.fighter, victim.fighter, ds);
        if (sureHit.hitApplied) {
          this.emitVfx(lobby, {
            kind: 'hit',
            x: victim.fighter.x,
            y: victim.fighter.y + 1.5,
            z: victim.fighter.z,
            color: dom.color,
            text: sureHit.statusNote ?? undefined,
            targetId: victim.id,
            attackerId: owner.id,
          });
        } else if (sureHit.statusNote) {
          this.emitVfx(lobby, {
            kind: 'callout',
            x: victim.fighter.x,
            y: victim.fighter.y + 1.6,
            z: victim.fighter.z,
            color: dom.color,
            text: sureHit.statusNote,
          });
        }
        if (sureHit.structureDamage > 0) {
          this.damageNearbyStructures(lobby, victim.fighter.x, victim.fighter.z, 13, sureHit.structureDamage);
        }
        if (victim.fighter.hp <= 0) {
          this.markPlayerEliminated(lobby, victim, owner);
        }
      }
    }

    if (ds.remainingTimer <= 0) {
      if (owner) {
        owner.fighter.isBurnout = true;
        owner.fighter.burnoutTimer = 5.5;
      }
      ds.active = false;
      ds.ownerSlot = null;
      ds.ownerCharacterId = null;
      ds.gamblePhase = 'inactive';
      ds.creatures = [];
      ds.mahitoTelegraphTimer = 0;
      ds.mahitoTelegraphTargetId = null;
      dom.ownerId = null;
      this.emitVfx(lobby, {
        kind: 'callout',
        x: 0,
        y: 2,
        z: 0,
        color: '#94a3b8',
        text: 'Domain Collapsed — Technique Burnout',
      });
    }
    this.syncDomainFromSim(lobby);
  }

  private damageNearbyStructures(
    lobby: ServerLobby,
    x: number,
    z: number,
    radius: number,
    power: number,
  ): void {
    if (power <= 0) return;
    for (const st of lobby.structures) {
      if (st.stage === 'collapsed') continue;
      const dist = Math.hypot(st.x - x, st.z - z);
      if (dist <= radius + st.width * 0.55) {
        const res = damageStructure(st, power);
        if (res.stageChanged && res.newStage === 'collapsed') {
          this.emitVfx(lobby, {
            kind: 'collapse',
            x: st.x,
            y: 2.2,
            z: st.z,
            color: '#64748b',
            text: 'Structure Collapsed!',
          });
        }
      }
    }
  }

  private markPlayerEliminated(lobby: ServerLobby, victim: RoomPlayer, killer: RoomPlayer | null): void {
    if (!victim.alive) return;
    victim.alive = false;
    victim.deaths += 1;
    victim.fighter.hp = 0;
    victim.fighter.actionState = 'ko';
    if (killer && killer.id !== victim.id) {
      killer.kills += 1;
    }
    this.emitVfx(lobby, {
      kind: 'ko',
      x: victim.fighter.x,
      y: victim.fighter.y + 1.2,
      z: victim.fighter.z,
      color: '#ef4444',
      text: killer ? `${killer.name} defeated ${victim.name}!` : `${victim.name} defeated!`,
      targetId: victim.id,
      attackerId: killer?.id,
    });
  }

  private findNearestEnemyInCrosshair(
    lobby: ServerLobby,
    actor: RoomPlayer,
    maxDist: number,
  ): RoomPlayer | null {
    const fwd = getFpsForwardVector(actor.yaw, 0);
    let best: RoomPlayer | null = null;
    let bestScore = Infinity;
    for (const other of lobby.players.values()) {
      if (!other.alive || other.id === actor.id) continue;
      const dx = other.fighter.x - actor.fighter.x;
      const dz = other.fighter.z - actor.fighter.z;
      const dist = Math.hypot(dx, dz);
      if (dist > maxDist) continue;
      const dot = dist > 0.01 ? (dx * fwd.x + dz * fwd.z) / dist : 1;
      if (dot < 0.2) continue;
      const score = dist * (1.4 - dot * 0.4);
      if (score < bestScore) {
        bestScore = score;
        best = other;
      }
    }
    return best;
  }

  private broadcastSnapshot(lobby: ServerLobby, now: number): void {
    const fighters: NetFighterState[] = [];
    const blackFlashWindowForIds: Record<
      string,
      { elapsed: number; windowStart: number; windowEnd: number; duration: number }
    > = {};

    for (const rp of lobby.players.values()) {
      const f = rp.fighter;
      fighters.push({
        id: rp.id,
        name: rp.name,
        characterId: rp.characterId,
        slotIndex: rp.slotIndex,
        alive: rp.alive,
        connected: rp.connected,
        kills: rp.kills,
        deaths: rp.deaths,
        x: f.x,
        y: f.y,
        z: f.z,
        vx: f.vx,
        vy: f.vy,
        vz: f.vz,
        yaw: rp.yaw,
        pitch: rp.pitch,
        hp: f.hp,
        maxHp: f.maxHp,
        ce: f.ce,
        maxCe: f.maxCe,
        awakeningGauge: f.awakeningGauge,
        domainGauge: f.domainGauge,
        isAwakened: f.isAwakened,
        awakeningTimer: f.awakeningTimer,
        isJackpot: f.isJackpot,
        jackpotTimer: f.jackpotTimer,
        isBurnout: f.isBurnout,
        burnoutTimer: f.burnoutTimer,
        simpleDomainTimer: f.simpleDomainTimer,
        blackFlashZoneTimer: f.blackFlashZoneTimer,
        predatorStateTimer: f.predatorStateTimer,
        comboCount: f.comboCount,
        actionState: f.actionState,
        stunReason: f.stunReason,
        guardMeter: f.guardMeter,
        confiscatedTimer: f.confiscatedTimer,
        executionerSwordTimer: f.executionerSwordTimer,
        slowTimer: f.slowTimer,
        currentMoveName: f.currentMoveName,
        cooldowns: { ...f.cooldowns },
        hitFlashTimer: f.hitFlashTimer,
        invulnTimer: f.invulnTimer,
        totalDamageDealt: f.totalDamageDealt,
        maxCombo: f.maxCombo,
        blackFlashesLanded: f.blackFlashesLanded,
        domain02Cooldown: f.domain02Cooldown,
        megumiSummonCooldown: f.megumiSummonCooldown,
        lastProcessedSeq: rp.lastProcessedSeq,
      });
      if (rp.bfWindow.active && f.config.usesCe && f.config.blackFlashAffinity > 0) {
        blackFlashWindowForIds[rp.id] = {
          elapsed: rp.bfWindow.elapsed,
          windowStart: rp.bfWindow.windowStart,
          windowEnd: rp.bfWindow.windowEnd,
          duration: rp.bfWindow.duration,
        };
      }
    }

    const projectiles: NetProjectileState[] = lobby.projectiles.map((p) => ({
      id: p.id,
      ownerId: p.ownerId,
      x: p.x,
      y: p.y,
      z: p.z,
      vx: p.vx,
      vy: p.vy,
      vz: p.vz,
      radius: p.radius,
      color: p.color,
      isPull: p.isPull,
    }));

    const snapshot: MatchSnapshotMsg = {
      type: 'match:snapshot',
      serverTime: now,
      matchTime: lobby.matchTime,
      roundNumber: lobby.currentRound,
      winsRequired: lobby.winsRequired,
      roundWins: { ...lobby.roundWins },
      roundIntermission: lobby.roundIntermissionTimer > 0,
      roundWinnerName: lobby.roundWinnerName,
      structures: lobby.structures,
      fighters,
      projectiles,
      domain: { ...lobby.domain },
      blackFlashWindowForIds,
    };

    this.broadcastToLobby(lobby, snapshot);
  }

  private buildResultsMsg(lobby: ServerLobby, survivor: RoomPlayer): MatchResultsMsg {
    const sorted = Array.from(lobby.players.values()).sort((a, b) => {
      const aRounds = lobby.roundWins[a.id] ?? 0;
      const bRounds = lobby.roundWins[b.id] ?? 0;
      if (bRounds !== aRounds) return bRounds - aRounds;
      if (a.alive !== b.alive) return a.alive ? -1 : 1;
      if (b.kills !== a.kills) return b.kills - a.kills;
      if (b.fighter.hp !== a.fighter.hp) return b.fighter.hp - a.fighter.hp;
      return b.fighter.totalDamageDealt - a.fighter.totalDamageDealt;
    });

    const standings: PlayerStanding[] = sorted.map((rp, idx) => ({
      id: rp.id,
      name: rp.name,
      characterId: rp.characterId,
      placement: idx + 1,
      kills: rp.kills,
      deaths: rp.deaths,
      damageDealt: Math.round(rp.fighter.totalDamageDealt),
      maxCombo: rp.fighter.maxCombo,
      blackFlashes: rp.fighter.blackFlashesLanded,
      hpRemaining: Math.round(rp.fighter.hp),
    }));

    const winner = sorted[0] ?? survivor;
    return {
      type: 'match:results',
      lobbyCode: lobby.code,
      winnerId: winner.id,
      winnerName: winner.name,
      winnerCharacterId: winner.characterId,
      winsRequired: lobby.winsRequired,
      roundWins: { ...lobby.roundWins },
      matchTime: lobby.matchTime,
      structuresCollapsed: lobby.structures.filter((s) => s.stage === 'collapsed').length,
      standings,
    };
  }

  private initializeMatchState(lobby: ServerLobby): void {
    lobby.matchTime = 0;
    lobby.currentRound = 1;
    lobby.roundIntermissionTimer = 0;
    lobby.roundWinnerName = null;
    lobby.matchEndedSent = false;
    lobby.roundWins = {};
    for (const rp of lobby.players.values()) {
      rp.kills = 0;
      rp.deaths = 0;
      lobby.roundWins[rp.id] = 0;
    }
    this.resetRoundState(lobby);
  }

  private resetRoundState(lobby: ServerLobby): void {
    lobby.structures = createShibuyaStructures();
    lobby.projectiles = [];
    lobby.domain = this.createDefaultDomain();
    lobby.domainSim = createInitialDomainState();
    lobby.domainTickAccum = 0;

    let idx = 0;
    for (const rp of lobby.players.values()) {
      const sp = SPAWN_RING[idx % SPAWN_RING.length];
      rp.slotIndex = idx;
      rp.yaw = sp.yaw;
      rp.pitch = 0;
      rp.alive = true;
      rp.inputForward = 0;
      rp.inputRight = 0;
      rp.inputJump = false;
      rp.inputGuard = false;
      rp.swing = null;
      rp.pendingFinisher = null;
      rp.pendingBlackFlash = false;
      rp.bfWindow.active = false;
      rp.fighter = createFighterState(
        idx === 0 ? 'player' : 'opponent',
        rp.characterId,
        sp.x,
        sp.z,
        yawToRigFacingAngle(sp.yaw),
      );
      idx++;
    }
  }

  private getLobbyFor(playerId: string): ServerLobby | null {
    const code = this.playerToLobby.get(playerId);
    return code ? this.lobbies.get(code) ?? null : null;
  }

  private createDefaultDomain(): NetDomainState {
    return {
      active: false,
      ownerId: null,
      ownerCharacterId: null,
      ownerName: '',
      domainName: '',
      color: '#38bdf8',
      isOpenBarrier: false,
      centerX: 0,
      centerZ: 0,
      radius: DOMAIN_CLOSED_RADIUS,
      remainingTimer: 0,
      clashActive: false,
      clashBalance: 0,
      clashTimer: 0,
      clashDamageOwner: 0,
      clashDamageContender: 0,
      contenderId: null,
      playerDomainName: '',
      opponentDomainName: '',
      gamblePhase: 'inactive',
      gambleReels: [7, 7, 7],
      gambleSpins: 0,
      gambleStageLabel: '',
      gambleOddsText: '',
      creatures: [],
      mahitoTelegraphTimer: 0,
      mahitoTelegraphTargetId: null,
    };
  }

  private makeRoomPlayer(
    id: string,
    name: string,
    characterId: PlayableId,
    slotIndex: number,
    ready: boolean,
  ): RoomPlayer {
    const sp = SPAWN_RING[slotIndex % SPAWN_RING.length];
    return {
      id,
      name,
      characterId,
      ready,
      connected: true,
      disconnectedAt: null,
      slotIndex,
      fighter: createFighterState('player', characterId, sp.x, sp.z, yawToRigFacingAngle(sp.yaw)),
      yaw: sp.yaw,
      pitch: 0,
      kills: 0,
      deaths: 0,
      alive: true,
      inputForward: 0,
      inputRight: 0,
      inputJump: false,
      inputGuard: false,
      lastProcessedSeq: 0,
      bfWindow: { active: false, elapsed: 0, windowStart: 0.2, windowEnd: 0.34, duration: 0.48 },
      pendingBlackFlash: false,
      swing: null,
      pendingFinisher: null,
    };
  }
}
