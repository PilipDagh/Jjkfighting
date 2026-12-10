import { getFpsForwardVector, getFpsMoveVector } from '../game/combatEngine.ts';
import { PLAYABLE_FIGHTERS, type PlayableId } from '../game/rosterData.ts';
import {
  createInitialOpenWorldProfile,
  getDistrictAtPosition,
  getOpenWorldGroundHeight,
  OPEN_WORLD_DISTRICTS,
  OPEN_WORLD_DASH_SPEED,
  OPEN_WORLD_GRAVITY,
  OPEN_WORLD_HALF_SIZE,
  OPEN_WORLD_INTERACTABLES,
  OPEN_WORLD_JUMP_VELOCITY,
  OPEN_WORLD_TARGET_CAPACITY,
  OPEN_WORLD_WALK_SPEED,
  resolveOpenWorldCollisions,
  type OpenWorldCharacterProfile,
  type OpenWorldInteractableDef,
} from '../shared/openWorldTypes.ts';
import type {
  NetOpenWorldPlayer,
  NetWorldInstanceInfo,
  ServerToClientMessage,
  WorldInteractionResultMsg,
} from '../shared/protocol.ts';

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
}

function sanitizeSavedProfileMerge(
  base: OpenWorldCharacterProfile,
  saved?: Partial<OpenWorldCharacterProfile>,
): OpenWorldCharacterProfile {
  if (!saved) return base;
  const merged: OpenWorldCharacterProfile = {
    ...base,
    techniqueMastery:
      typeof saved.techniqueMastery === 'number' && Number.isFinite(saved.techniqueMastery)
        ? Math.min(100, Math.max(0, Math.round(saved.techniqueMastery)))
        : base.techniqueMastery,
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

  if (saved.cursedEnergy && typeof saved.cursedEnergy.current === 'number') {
    merged.cursedEnergy = {
      ...base.cursedEnergy,
      current: Math.min(base.cursedEnergy.max, Math.max(0, Math.round(saved.cursedEnergy.current))),
    };
  }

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

export class OpenWorldServerEngine {
  private readonly targetCapacity: number;
  private readonly reconnectGraceMs: number;
  private readonly callbacks: OpenWorldEngineCallbacks;

  private instances = new Map<string, WorldInstance>();
  private playerToInstance = new Map<string, string>();
  private connectionAuth = new Map<string, VerifiedConnectionAuth>();
  private nextInstanceIndex = 1;

  constructor(callbacks: OpenWorldEngineCallbacks) {
    this.callbacks = callbacks;
    this.targetCapacity = Math.max(1, callbacks.targetCapacity ?? OPEN_WORLD_TARGET_CAPACITY);
    this.reconnectGraceMs = Math.max(500, callbacks.reconnectGraceMs ?? 15_000);
    // Warm up primary instance
    this.createInstance();
  }

  private createInstance(): WorldInstance {
    const index = this.nextInstanceIndex++;
    const padded = String(index).padStart(2, '0');
    const id = `world-shibuya-${padded}`;
    const inst: WorldInstance = {
      id,
      index,
      regionId: 'shibuya_tokyo',
      regionName: 'Shibuya & Tokyo Jujutsu District',
      capacity: this.targetCapacity,
      createdAt: Date.now(),
      players: new Map(),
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

  public joinWorld(params: {
    playerId: string;
    playerName: string;
    baseFighterId: PlayableId;
    savedProfile?: Partial<OpenWorldCharacterProfile>;
    preferredInstanceId?: string;
  }): { instance: NetWorldInstanceInfo; profile: OpenWorldCharacterProfile; authenticated: boolean } {
    const cleanName = params.playerName.trim().slice(0, 20) || 'Sorcerer';
    const fighterId: PlayableId = PLAYABLE_FIGHTERS[params.baseFighterId] ? params.baseFighterId : 'gojo';
    const authInfo = this.connectionAuth.get(params.playerId) ?? null;
    const authenticated = Boolean(authInfo?.uid);

    // If rejoining from a disconnected/grace state in an active instance, preserve or replace cleanly
    const existingInstId = this.playerToInstance.get(params.playerId);
    if (existingInstId) {
      this.leaveWorld(params.playerId);
    }

    const inst = this.findOrCreateSuitableInstance(params.preferredInstanceId);

    const baseProfile = createInitialOpenWorldProfile({
      accountUid: authInfo?.uid ?? null,
      characterId: authInfo?.uid ? `owc_${authInfo.uid}`.slice(0, 128) : `guest_${params.playerId}`,
      displayName: cleanName,
      baseFighterId: fighterId,
    });

    // Only apply saved profile progress if verified authenticated OR restoring local appearance
    const profile = authenticated
      ? sanitizeSavedProfileMerge(baseProfile, params.savedProfile)
      : baseProfile;

    // Slight radial spawn spread at Shibuya Scramble Plaza so players don't stack identically
    const spawnAngle = ((inst.players.size % 12) / 12) * Math.PI * 2;
    const spawnRadius = inst.players.size === 0 ? 0 : 2.6;
    const defaultSpawn = resolveOpenWorldCollisions(
      Math.cos(spawnAngle) * spawnRadius,
      0,
      8 + Math.sin(spawnAngle) * spawnRadius,
    );

    const spawnX = authenticated && params.savedProfile?.lastPosition ? profile.lastPosition.x : defaultSpawn.x;
    const spawnY = authenticated && params.savedProfile?.lastPosition ? profile.lastPosition.y : 0;
    const spawnZ = authenticated && params.savedProfile?.lastPosition ? profile.lastPosition.z : defaultSpawn.z;
    const spawnYaw = authenticated && params.savedProfile?.lastPosition ? profile.lastPosition.yaw : 0;

    profile.lastPosition = { x: spawnX, y: spawnY, z: spawnZ, yaw: spawnYaw };

    const session: WorldPlayerSession = {
      id: params.playerId,
      authenticated,
      verifiedUid: authInfo?.uid ?? null,
      connected: true,
      disconnectedAt: null,
      instanceId: inst.id,
      profile,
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

    this.callbacks.sendToPlayer(params.playerId, {
      type: 'world:joined',
      instance: instanceInfo,
      profile,
      authenticated,
    });

    return { instance: instanceInfo, profile, authenticated };
  }

  public leaveWorld(playerId: string, reason?: string): boolean {
    const instId = this.playerToInstance.get(playerId);
    if (!instId) return false;
    this.playerToInstance.delete(playerId);
    const inst = this.instances.get(instId);
    if (inst) {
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
    if (!session) return;
    session.connected = false;
    session.disconnectedAt = nowMs;
    session.input.forward = 0;
    session.input.right = 0;
    session.input.jump = false;
    session.input.dash = false;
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
        session.profile.purifiedWards += 1;
        session.profile.cursedRemnants += 1;
        message = 'Purification Rite Complete — Cursed Energy fully restored.';
        rewardSummary = '+1 Cursed Remnant · +1 Purified Ward · Full CE';
        break;
      }
      case 'training_pillar': {
        const gain = session.profile.techniqueMastery < 100 ? 2 : 0;
        session.profile.techniqueMastery = Math.min(100, session.profile.techniqueMastery + gain);
        session.profile.innateTechnique.masteryRank = Math.max(
          1,
          Math.floor(session.profile.techniqueMastery / 20) + 1,
        );
        session.profile.cursedEnergy.current = Math.max(0, session.profile.cursedEnergy.current - 10);
        message = `${session.profile.innateTechnique.name} resonated against ${obj.name}!`;
        rewardSummary = gain > 0 ? `+${gain} Technique Mastery (${session.profile.techniqueMastery}/100)` : 'Mastery Maxed (100/100)';
        break;
      }
      case 'cursed_cache': {
        session.profile.cursedRemnants += 2;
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
        message = 'Cursed Seal unsealed — recovered concentrated remnants.';
        rewardSummary = '+2 Cursed Remnants · +1 Sealed Cursed Shard';
        break;
      }
      case 'ward_beacon': {
        session.profile.purifiedWards += 1;
        session.profile.cursedEnergy.current = Math.min(
          session.profile.cursedEnergy.max,
          session.profile.cursedEnergy.current + 45,
        );
        message = `${obj.name} synchronized with Shibuya Veil.`;
        rewardSummary = '+1 Purified Ward · +45 CE Restored';
        break;
      }
      case 'plaque_terminal': {
        message = `Sector Status: ${inst.id} (${inst.players.size}/${inst.capacity} Sorcerers). Discovered ${session.profile.discoveredLocations.length}/${OPEN_WORLD_DISTRICTS.length} districts.`;
        rewardSummary = 'Veil Telemetry Updated';
        break;
      }
      case 'future_mission_board': {
        const firstTime = !session.profile.completedInteractions.includes(`${obj.id}_briefed`);
        if (firstTime) {
          session.profile.completedInteractions.push(`${obj.id}_briefed`);
          session.profile.cursedRemnants += 1;
          rewardSummary = 'Contract Registry Linked · +1 Cursed Remnant';
        } else {
          rewardSummary = 'Extensible Mission Slot Ready';
        }
        message = 'Field Assignment Board ready for upcoming Jujutsu contracts & cursed-spirit hunts.';
        break;
      }
      case 'future_vendor_stall': {
        message = 'Night Café Supply Counter online — talisman & cursed tool catalog slots initialized.';
        rewardSummary = `Holdings: ${session.profile.cursedRemnants} Cursed Remnants`;
        break;
      }
    }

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

  public step(dt: number, nowMs = Date.now()): void {
    const expiredPlayers: string[] = [];

    for (const inst of this.instances.values()) {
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

        if (wantDash) {
          session.isDashing = true;
          session.dashTimer = 0.22;
          session.dashCooldown = 0.85;
        }

        // Gentle CE recovery in exploration mode
        if (session.profile.cursedEnergy.current < session.profile.cursedEnergy.max) {
          session.profile.cursedEnergy.current = Math.min(
            session.profile.cursedEnergy.max,
            session.profile.cursedEnergy.current + 8 * dt,
          );
        }

        session.profile.lastPosition = {
          x: session.x,
          y: session.y,
          z: session.z,
          yaw: session.yaw,
        };

        const district = getDistrictAtPosition(session.x, session.z);
        if (district) {
          session.profile.lastDistrictId = district.id;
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
        }
      }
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
        });
      }
    }
  }
}
