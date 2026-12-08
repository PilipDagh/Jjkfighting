import { PLAYABLE_FIGHTERS, type PlayableFighterConfig, type PlayableId, type SkillDef, type SkillSpecialFlag } from './rosterData.ts';
import type { DomainCreatureSpecies, DomainCreatureState } from '../shared/protocol.ts';

export type ActionState =
  | 'idle'
  | 'move'
  | 'dash'
  | 'windup'
  | 'active'
  | 'recovery'
  | 'guard'
  | 'hitstun'
  | 'ko';

export type StunReason =
  | 'none'
  | 'stagger'
  | 'guard_break'
  | 'counter'
  | 'black_flash'
  | 'unlimited_void'
  | 'frame_freeze'
  | 'curse_speech'
  | 'soul_shock'
  | 'gravity_crush';

export type StructureStage = 'intact' | 'damaged' | 'severely_damaged' | 'collapsed';

export interface StructureState {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  hp: number;
  maxHp: number;
  stage: StructureStage;
}

export interface FighterState {
  slot: 'player' | 'opponent';
  config: PlayableFighterConfig;
  hp: number;
  maxHp: number;
  ce: number;
  maxCe: number;
  awakeningGauge: number; // 0-100
  domainGauge: number; // 0-100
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
  comboResetTimer: number;
  comboStep: number; // 0, 1, 2 light combo chain
  actionState: ActionState;
  actionTimer: number;
  stunReason: StunReason;
  guardMeter: number; // 0-100 guard posture
  confiscatedTimer: number; // Higuruma Confiscation seal
  executionerSwordTimer: number; // Higuruma lethal blade buff
  slowTimer: number; // Shadow / Frost slow
  throatStrain: number; // Inumaki recoil tracker
  currentMoveName: string | null;
  cooldowns: Record<string, number>;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facingAngle: number;
  invulnTimer: number;
  perfectGuardWindow: number;
  hitFlashTimer: number;
  delayedHitTimer: number;
  delayedHitDamage: number;
  blackFlashesLanded: number;
  totalDamageDealt: number;
  maxCombo: number;
  domain02Cooldown: number;
  megumiSummonCooldown: number;
}

export type GamblePhase = 'inactive' | 'spinning' | 'riichi' | 'jackpot';

export interface DomainMatchState {
  active: boolean;
  ownerSlot: 'player' | 'opponent' | null;
  ownerCharacterId: PlayableId | null;
  domainName: string;
  color: string;
  isOpenBarrier: boolean;
  centerX: number;
  centerZ: number;
  radius: number;
  remainingTimer: number;
  tickAccum: number;
  clashActive: boolean;
  clashBalance: number; // -100 (opponent wins) to +100 (player wins)
  clashTimer: number;
  clashDamagePlayer: number;
  clashDamageOpponent: number;
  playerDomainName: string;
  opponentDomainName: string;
  // Hakari Idle Death Gamble interactive pachinko state
  gamblePhase: GamblePhase;
  gambleReels: [number, number, number];
  gambleSpins: number;
  gambleSpinTimer: number;
  gambleStageLabel: string;
  gambleOddsText: string;
  // Dagon Death Swarm multi-target shikigami
  creatures: DomainCreatureState[];
  // Mahito telegraphed Idle Transfiguration execution
  mahitoTelegraphTimer: number;
  mahitoTelegraphTargetId: string | null;
  mahitoPulseCooldown: number;
}

export interface HitOutcome {
  rawDamage: number;
  finalDamage: number;
  wasBlocked: boolean;
  wasPerfectGuard: boolean;
  mitigatedByInfinity: boolean;
  wasBlackFlash: boolean;
  guardBroken: boolean;
  knockbackApplied: number;
  verticalKnockback: number;
  hitstop: number;
  stunApplied: StunReason;
  stunDuration: number;
  confiscatedApplied: boolean;
  slowApplied: boolean;
  lifeDrainAmount: number;
}

export interface BlackFlashWindowState {
  active: boolean;
  elapsed: number;
  windowStart: number;
  windowEnd: number;
  duration: number;
}

export const FPS_EYE_HEIGHT = 1.72;
export const JUMP_VELOCITY = 11.2;
export const GRAVITY_ACCEL = 28.0;
export const DOMAIN_CLOSED_RADIUS = 17.5;
export const DOMAIN_OPEN_RADIUS = 23.5;

/**
 * Unified FPS orientation convention:
 * At yaw = 0, camera faces -Z (0, 0, -1).
 * Positive yaw rotates counter-clockwise (looking left).
 */
export function getFpsForwardVector(yaw: number, pitch = 0): { x: number; y: number; z: number } {
  const cp = Math.cos(pitch);
  return {
    x: -Math.sin(yaw) * cp,
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * cp,
  };
}

export function getFpsMoveVector(
  yaw: number,
  forwardInput: number,
  rightInput: number,
): { x: number; z: number } {
  const fwdX = -Math.sin(yaw);
  const fwdZ = -Math.cos(yaw);
  const rightX = Math.cos(yaw);
  const rightZ = -Math.sin(yaw);
  const mx = fwdX * forwardInput + rightX * rightInput;
  const mz = fwdZ * forwardInput + rightZ * rightInput;
  const mag = Math.hypot(mx, mz);
  if (mag < 1e-5) return { x: 0, z: 0 };
  return { x: mx / mag, z: mz / mag };
}

/**
 * Character rigs face +Z in local model space.
 * Converts FPS camera yaw (facing -Z at yaw=0) into rig root rotation.y.
 */
export function yawToRigFacingAngle(yaw: number): number {
  return yaw + Math.PI;
}

export function integrateJumpPhysics(
  fighter: Pick<FighterState, 'y' | 'vy'>,
  jumpRequested: boolean,
  dt: number,
): boolean {
  let jumped = false;
  if (jumpRequested && fighter.y <= 0.02) {
    fighter.vy = JUMP_VELOCITY;
    jumped = true;
  }
  if (fighter.y > 0 || fighter.vy > 0) {
    fighter.vy -= GRAVITY_ACCEL * dt;
    fighter.y += fighter.vy * dt;
    if (fighter.y <= 0) {
      fighter.y = 0;
      fighter.vy = 0;
    }
  }
  return jumped;
}

export function createFighterState(
  slot: 'player' | 'opponent',
  fighterId: PlayableId,
  x: number,
  z: number,
  facingAngle: number,
  hpMultiplier = 1,
): FighterState {
  const config = PLAYABLE_FIGHTERS[fighterId];
  const maxHp = Math.round(config.maxHp * hpMultiplier);
  return {
    slot,
    config,
    hp: maxHp,
    maxHp,
    ce: config.maxCe,
    maxCe: config.maxCe,
    awakeningGauge: 0,
    domainGauge: 35,
    isAwakened: false,
    awakeningTimer: 0,
    isJackpot: false,
    jackpotTimer: 0,
    isBurnout: false,
    burnoutTimer: 0,
    simpleDomainTimer: 0,
    blackFlashZoneTimer: 0,
    predatorStateTimer: 0,
    comboCount: 0,
    comboResetTimer: 0,
    comboStep: 0,
    actionState: 'idle',
    actionTimer: 0,
    stunReason: 'none',
    guardMeter: 100,
    confiscatedTimer: 0,
    executionerSwordTimer: 0,
    slowTimer: 0,
    throatStrain: 0,
    currentMoveName: null,
    cooldowns: { '1': 0, '2': 0, '3': 0, '4': 0 },
    x,
    y: 0,
    z,
    vx: 0,
    vz: 0,
    vy: 0,
    facingAngle,
    invulnTimer: 0,
    perfectGuardWindow: 0,
    hitFlashTimer: 0,
    delayedHitTimer: 0,
    delayedHitDamage: 0,
    blackFlashesLanded: 0,
    totalDamageDealt: 0,
    maxCombo: 0,
    domain02Cooldown: 0,
    megumiSummonCooldown: 0,
  };
}

export function createInitialDomainState(): DomainMatchState {
  return {
    active: false,
    ownerSlot: null,
    ownerCharacterId: null,
    domainName: '',
    color: '#38bdf8',
    isOpenBarrier: false,
    centerX: 0,
    centerZ: 0,
    radius: DOMAIN_CLOSED_RADIUS,
    remainingTimer: 0,
    tickAccum: 0,
    clashActive: false,
    clashBalance: 0,
    clashTimer: 0,
    clashDamagePlayer: 0,
    clashDamageOpponent: 0,
    playerDomainName: '',
    opponentDomainName: '',
    gamblePhase: 'inactive',
    gambleReels: [7, 7, 7],
    gambleSpins: 0,
    gambleSpinTimer: 0,
    gambleStageLabel: '',
    gambleOddsText: '',
    creatures: [],
    mahitoTelegraphTimer: 0,
    mahitoTelegraphTargetId: null,
    mahitoPulseCooldown: 2.2,
  };
}

export interface MegumiSummonDef {
  index: number;
  id: 'divine_dog' | 'nue' | 'gama' | 'max_elephant' | 'rabbit_escape';
  name: string;
  subtitle: string;
  damage: number;
  radius: number;
  color: string;
  ceCost: number;
  guardBreak: boolean;
  stun: StunReason;
  stunDuration: number;
}

export const MEGUMI_SUMMONS: MegumiSummonDef[] = [
  {
    index: 0,
    id: 'divine_dog',
    name: 'Divine Dog: Totality',
    subtitle: 'Overhead Shadow Fang',
    damage: 112,
    radius: 4.5,
    color: '#e2e8f0',
    ceCost: 20,
    guardBreak: false,
    stun: 'stagger',
    stunDuration: 0.55,
  },
  {
    index: 1,
    id: 'nue',
    name: 'Nue',
    subtitle: 'Aerial Lightning Dive',
    damage: 98,
    radius: 5.8,
    color: '#a855f7',
    ceCost: 22,
    guardBreak: false,
    stun: 'soul_shock',
    stunDuration: 0.78,
  },
  {
    index: 2,
    id: 'gama',
    name: 'Toad (Gama)',
    subtitle: 'Shadow Snare Slam',
    damage: 86,
    radius: 5.5,
    color: '#22c55e',
    ceCost: 18,
    guardBreak: false,
    stun: 'gravity_crush',
    stunDuration: 0.65,
  },
  {
    index: 3,
    id: 'max_elephant',
    name: 'Max Elephant',
    subtitle: 'Crushing Drop & Deluge',
    damage: 138,
    radius: 7.2,
    color: '#38bdf8',
    ceCost: 30,
    guardBreak: true,
    stun: 'guard_break',
    stunDuration: 0.95,
  },
  {
    index: 4,
    id: 'rabbit_escape',
    name: 'Rabbit Escape',
    subtitle: 'Shadow Swarm Evasion',
    damage: 58,
    radius: 6.5,
    color: '#cbd5e1',
    ceCost: 16,
    guardBreak: false,
    stun: 'stagger',
    stunDuration: 0.45,
  },
];

export function canUseDomain02(fighter: FighterState): { ok: boolean; reason?: string } {
  if (fighter.config.id !== 'gojo' && fighter.config.id !== 'mahito') {
    return { ok: false, reason: '0.2s Domain exclusive to Gojo & Mahito' };
  }
  if (fighter.confiscatedTimer > 0) return { ok: false, reason: 'Techniques Confiscated!' };
  if (fighter.isBurnout) return { ok: false, reason: 'Technique Burnout' };
  if (fighter.domain02Cooldown > 0.05) return { ok: false, reason: `0.2s Domain Cooldown ${fighter.domain02Cooldown.toFixed(1)}s` };
  if (fighter.domainGauge < 55) return { ok: false, reason: 'Needs 55% Domain Gauge' };
  return { ok: true };
}

export function canUseMegumiSummon(fighter: FighterState, summonIndex: number, inDomain: boolean): { ok: boolean; reason?: string; summon: MegumiSummonDef } {
  const idx = ((summonIndex % MEGUMI_SUMMONS.length) + MEGUMI_SUMMONS.length) % MEGUMI_SUMMONS.length;
  const summon = MEGUMI_SUMMONS[idx];
  if (fighter.config.id !== 'megumi') return { ok: false, reason: 'Ten Shadows exclusive to Megumi', summon };
  if (fighter.confiscatedTimer > 0) return { ok: false, reason: 'Techniques Confiscated!', summon };
  if (fighter.isBurnout) return { ok: false, reason: 'Technique Burnout', summon };
  if (fighter.megumiSummonCooldown > 0.05) return { ok: false, reason: `Summon Cooldown ${fighter.megumiSummonCooldown.toFixed(1)}s`, summon };
  const cost = inDomain ? Math.round(summon.ceCost * 0.55) : summon.ceCost;
  if (fighter.ce < cost) return { ok: false, reason: `Needs ${cost} CE`, summon };
  return { ok: true, summon };
}

export function getEffectiveCeCost(fighter: FighterState, baseCost: number): number {
  if (fighter.isJackpot) return 0;
  return Math.max(1, Math.round(baseCost * fighter.config.ceEfficiency));
}

export function getActiveSkillSet(fighter: Pick<FighterState, 'isAwakened' | 'config'>): [SkillDef, SkillDef, SkillDef, SkillDef] {
  return fighter.isAwakened ? fighter.config.ultimateSkills : fighter.config.skills;
}

export function canCancelRecovery(fighter: Pick<FighterState, 'actionState' | 'actionTimer'>): boolean {
  return fighter.actionState === 'recovery' && fighter.actionTimer <= 0.18;
}

export function canUseSkill(fighter: FighterState, skill: SkillDef): { ok: boolean; reason?: string } {
  if (fighter.actionState === 'ko' || fighter.actionState === 'hitstun') {
    return { ok: false, reason: fighter.stunReason !== 'none' ? 'Stunned!' : 'Incapacitated' };
  }
  if (fighter.confiscatedTimer > 0 && fighter.config.usesCe) {
    return { ok: false, reason: 'Techniques Confiscated!' };
  }
  if (fighter.isBurnout && fighter.config.usesCe) {
    return { ok: false, reason: 'Technique Burnout' };
  }
  const cd = fighter.cooldowns[skill.key] ?? 0;
  if (cd > 0.05) {
    return { ok: false, reason: `Cooldown ${cd.toFixed(1)}s` };
  }
  const cost = getEffectiveCeCost(fighter, skill.ceCost);
  if (fighter.ce < cost) {
    return { ok: false, reason: fighter.config.usesCe ? 'Low Cursed Energy' : 'Low Stamina' };
  }
  return { ok: true };
}

export function evaluateBlackFlashWindow(
  windowState: BlackFlashWindowState,
  attacker: FighterState,
): boolean {
  if (!windowState.active) return false;
  if (!attacker.config.usesCe || attacker.config.blackFlashAffinity <= 0) return false;
  const momentumBonus = attacker.comboCount >= 3 ? 0.03 : 0;
  const start = Math.max(0.05, windowState.windowStart - attacker.config.blackFlashAffinity * 0.5 - momentumBonus);
  const end = Math.min(windowState.duration, windowState.windowEnd + attacker.config.blackFlashAffinity * 0.5 + momentumBonus);
  return windowState.elapsed >= start && windowState.elapsed <= end;
}

export function isInfinityActive(defender: FighterState): boolean {
  return (
    defender.config.hasInfinity &&
    !defender.isBurnout &&
    defender.confiscatedTimer <= 0 &&
    defender.ce >= 18 &&
    defender.actionState !== 'hitstun'
  );
}

export function calculateHitOutcome(params: {
  attacker: FighterState;
  defender: FighterState;
  baseDamage: number;
  knockback: number;
  hitstop: number;
  bypassesInfinity?: boolean;
  guardBreak?: boolean;
  isBlackFlash?: boolean;
  isSureHit?: boolean;
  special?: SkillSpecialFlag;
  stunReasonOverride?: StunReason;
  stunDurationOverride?: number;
  verticalKnockback?: number;
}): HitOutcome {
  const {
    attacker,
    defender,
    baseDamage,
    knockback,
    hitstop,
    bypassesInfinity = false,
    guardBreak = false,
    isBlackFlash = false,
    isSureHit = false,
    special,
    stunReasonOverride,
    stunDurationOverride,
    verticalKnockback = 0,
  } = params;

  if (defender.invulnTimer > 0 && !isSureHit) {
    return {
      rawDamage: baseDamage,
      finalDamage: 0,
      wasBlocked: false,
      wasPerfectGuard: false,
      mitigatedByInfinity: false,
      wasBlackFlash: false,
      guardBroken: false,
      knockbackApplied: 0,
      verticalKnockback: 0,
      hitstop: 0,
      stunApplied: 'none',
      stunDuration: 0,
      confiscatedApplied: false,
      slowApplied: false,
      lifeDrainAmount: 0,
    };
  }

  // Combo scaling: preserves meaningful combos without infinite 100-0
  const comboStep = Math.max(0, attacker.comboCount);
  const scaling = Math.max(0.55, 1 - comboStep * 0.045);

  const awakeningMult = attacker.isAwakened ? 1.14 : 1.0;
  const zoneMult = attacker.blackFlashZoneTimer > 0 ? 1.12 : 1.0;
  const predatorMult = attacker.predatorStateTimer > 0 ? 1.16 : 1.0;
  const blackFlashMult = isBlackFlash ? 1.55 : 1.0;
  const executionerMult = attacker.executionerSwordTimer > 0 && !isSureHit ? 1.38 : 1.0;
  const ratioCritMult = special === 'ratio_crit' ? 1.32 : 1.0;

  const rawDamage = Math.round(
    baseDamage * scaling * awakeningMult * zoneMult * predatorMult * blackFlashMult * executionerMult * ratioCritMult,
  );

  // Gojo's Infinity spatial defense
  const infinityActive = isInfinityActive(defender) && !bypassesInfinity && !isSureHit;

  if (infinityActive) {
    const chip = guardBreak ? Math.round(rawDamage * 0.28) : Math.round(rawDamage * 0.1);
    return {
      rawDamage,
      finalDamage: chip,
      wasBlocked: false,
      wasPerfectGuard: false,
      mitigatedByInfinity: true,
      wasBlackFlash: false,
      guardBroken: false,
      knockbackApplied: knockback * 0.15,
      verticalKnockback: 0,
      hitstop: 0.02,
      stunApplied: 'none',
      stunDuration: 0,
      confiscatedApplied: false,
      slowApplied: false,
      lifeDrainAmount: 0,
    };
  }

  // Resolve special status effects & stuns
  let stunApplied: StunReason = stunReasonOverride ?? (isBlackFlash ? 'black_flash' : 'stagger');
  let stunDuration = stunDurationOverride ?? (isBlackFlash ? 0.65 : 0.34);

  if (!stunReasonOverride && special === 'curse_speech') {
    stunApplied = 'curse_speech';
    stunDuration = 1.25;
  } else if (!stunReasonOverride && special === 'freeze') {
    stunApplied = 'frame_freeze';
    stunDuration = 1.1;
  } else if (!stunReasonOverride && special === 'soul_shock') {
    stunApplied = 'soul_shock';
    stunDuration = 0.62;
  } else if (!stunReasonOverride && special === 'ratio_crit') {
    stunApplied = 'stagger';
    stunDuration = 0.52;
  }

  const confiscatedApplied = special === 'confiscate';
  const slowApplied = special === 'slow' || special === 'freeze';
  const lifeDrainAmount = special === 'life_drain' ? Math.round(rawDamage * 0.38) : 0;

  // Guard & Perfect Guard check (Guard posture meter breaks under heavy pressure!)
  if (defender.actionState === 'guard' && !isSureHit) {
    if (defender.perfectGuardWindow > 0 && !guardBreak && special !== 'curse_speech') {
      return {
        rawDamage,
        finalDamage: 0,
        wasBlocked: true,
        wasPerfectGuard: true,
        mitigatedByInfinity: false,
        wasBlackFlash: false,
        guardBroken: false,
        knockbackApplied: 2,
        verticalKnockback: 0,
        hitstop: 0.065,
        stunApplied: 'none',
        stunDuration: 0,
        confiscatedApplied: false,
        slowApplied: false,
        lifeDrainAmount: 0,
      };
    }

    const postureCost = guardBreak ? 46 : Math.max(8, rawDamage * 0.36);
    const willDepleteGuard = defender.guardMeter - postureCost <= 0;

    if (guardBreak || isBlackFlash || willDepleteGuard) {
      return {
        rawDamage,
        finalDamage: Math.round(rawDamage * 0.78),
        wasBlocked: false,
        wasPerfectGuard: false,
        mitigatedByInfinity: false,
        wasBlackFlash: isBlackFlash,
        guardBroken: true,
        knockbackApplied: knockback * 1.1,
        verticalKnockback: Math.max(verticalKnockback, 2.5),
        hitstop: Math.max(hitstop, 0.075),
        stunApplied: 'guard_break',
        stunDuration: 1.25,
        confiscatedApplied,
        slowApplied,
        lifeDrainAmount,
      };
    }

    // Standard block drains guardMeter
    return {
      rawDamage,
      finalDamage: Math.round(rawDamage * 0.22),
      wasBlocked: true,
      wasPerfectGuard: false,
      mitigatedByInfinity: false,
      wasBlackFlash: false,
      guardBroken: false,
      knockbackApplied: knockback * 0.35,
      verticalKnockback: 0,
      hitstop: 0.025,
      stunApplied: 'none',
      stunDuration: 0,
      confiscatedApplied: false,
      slowApplied: false,
      lifeDrainAmount: 0,
    };
  }

  return {
    rawDamage,
    finalDamage: rawDamage,
    wasBlocked: false,
    wasPerfectGuard: false,
    mitigatedByInfinity: false,
    wasBlackFlash: isBlackFlash,
    guardBroken: false,
    knockbackApplied: knockback,
    verticalKnockback,
    hitstop: isBlackFlash ? 0.085 : hitstop,
    stunApplied,
    stunDuration,
    confiscatedApplied,
    slowApplied,
    lifeDrainAmount,
  };
}

export function applyHitOutcome(
  attacker: FighterState,
  defender: FighterState,
  outcome: HitOutcome,
): void {
  if (outcome.wasPerfectGuard) {
    defender.ce = Math.min(defender.maxCe, defender.ce + 22);
    defender.domainGauge = Math.min(100, defender.domainGauge + 12);
    defender.guardMeter = Math.min(100, defender.guardMeter + 15);
    // Perfect guard punishes attacker with a real counter-stagger window!
    attacker.actionState = 'hitstun';
    attacker.actionTimer = 0.65;
    attacker.stunReason = 'counter';
    attacker.currentMoveName = 'Parry Staggered';
    return;
  }

  if (outcome.wasBlocked) {
    const postureCost = Math.max(8, outcome.rawDamage * 0.36);
    defender.guardMeter = Math.max(0, defender.guardMeter - postureCost);
  }

  if (outcome.guardBroken) {
    defender.guardMeter = 100; // resets after breaking
  }

  defender.hp = Math.max(0, defender.hp - outcome.finalDamage);
  if (outcome.finalDamage > 0) {
    defender.hitFlashTimer = 0.085;
    attacker.totalDamageDealt += outcome.finalDamage;
    attacker.comboCount += 1;
    attacker.comboResetTimer = 2.4;
    if (attacker.comboCount > attacker.maxCombo) {
      attacker.maxCombo = attacker.comboCount;
    }

    // Meter gain on hit
    attacker.awakeningGauge = Math.min(100, attacker.awakeningGauge + outcome.finalDamage * 0.11);
    attacker.domainGauge = Math.min(100, attacker.domainGauge + outcome.finalDamage * 0.095);
    defender.awakeningGauge = Math.min(100, defender.awakeningGauge + outcome.finalDamage * 0.075);

    if (attacker.config.usesCe && !attacker.isJackpot) {
      attacker.ce = Math.min(attacker.maxCe, attacker.ce + 4.5);
    }

    if (outcome.lifeDrainAmount > 0 && attacker.hp > 0) {
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + outcome.lifeDrainAmount);
    }
    if (outcome.confiscatedApplied && defender.config.usesCe) {
      defender.confiscatedTimer = Math.max(defender.confiscatedTimer, 5.5);
    }
    if (outcome.slowApplied) {
      defender.slowTimer = Math.max(defender.slowTimer, 3.0);
    }
  }

  if (outcome.wasBlackFlash) {
    attacker.blackFlashesLanded += 1;
    attacker.blackFlashZoneTimer = 10.0;
    attacker.awakeningGauge = Math.min(100, attacker.awakeningGauge + 18);
    attacker.domainGauge = Math.min(100, attacker.domainGauge + 16);
  }

  if (defender.hp <= 0) {
    defender.actionState = 'ko';
    defender.actionTimer = 0.6;
    defender.stunReason = 'none';
  } else if (!outcome.wasBlocked && !outcome.mitigatedByInfinity && (outcome.finalDamage > 0 || outcome.stunDuration > 0)) {
    defender.actionState = 'hitstun';
    const nextDur = Math.max(0.24, outcome.stunDuration);
    // Preserve longer sensory overload / frame freeze stuns over short chip staggers
    if (nextDur >= defender.actionTimer || outcome.stunApplied === 'guard_break' || outcome.stunApplied === 'unlimited_void') {
      defender.actionTimer = nextDur;
      defender.stunReason = outcome.stunApplied;
    }
    if (outcome.verticalKnockback > 0) {
      defender.vy = Math.max(defender.vy, outcome.verticalKnockback);
    }
  }
}

export function triggerHakariInstantJackpot(domainState: DomainMatchState, hakari: FighterState): void {
  domainState.gamblePhase = 'jackpot';
  domainState.gambleReels = [7, 7, 7];
  domainState.gambleSpins = 3;
  domainState.gambleStageLabel = 'CLASH VICTORY — INSTANT 777 JACKPOT!';
  domainState.gambleOddsText = '4m11s FEVER · Infinite CE & Auto-RCT';
  hakari.isJackpot = true;
  hakari.jackpotTimer = 24.0;
  hakari.isAwakened = true;
  hakari.awakeningTimer = 24.0;
  hakari.ce = hakari.maxCe;
  hakari.cooldowns = { '1': 0, '2': 0, '3': 0, '4': 0 };
}

export function initializeHakariGamble(domainState: DomainMatchState, caster: FighterState): void {
  const highAwaken = caster.awakeningGauge >= 85;
  domainState.gamblePhase = highAwaken ? 'riichi' : 'spinning';
  domainState.gambleSpins = highAwaken ? 2 : 0;
  domainState.gambleSpinTimer = 0.9;
  domainState.gambleReels = highAwaken ? [7, 7, 3] : [3, 5, 1];
  domainState.gambleStageLabel = highAwaken
    ? 'RIICHI REACH — Train Gate Preview!'
    : 'IDLE DEATH GAMBLE — Spinning Reels...';
  domainState.gambleOddsText = highAwaken ? 'Hit Probability: 78%' : 'Probability: 1/239 · Land Hits to Boost!';
}

export function boostHakariGamble(
  domainState: DomainMatchState,
  hakari: FighterState,
  amount = 1,
): { jackpotHit: boolean } {
  if (!domainState.active || domainState.ownerCharacterId !== 'hakari' || domainState.gamblePhase === 'jackpot') {
    return { jackpotHit: false };
  }
  domainState.gambleSpins += amount;
  domainState.gambleSpinTimer = Math.min(domainState.gambleSpinTimer, 0.18);

  if (domainState.gambleSpins >= 3) {
    domainState.gamblePhase = 'jackpot';
    domainState.gambleReels = [7, 7, 7];
    domainState.gambleStageLabel = '777 TRIPLE MATCH — JACKPOT!';
    domainState.gambleOddsText = '4m11s FEVER · Infinite CE & Auto-RCT';
    hakari.isJackpot = true;
    hakari.jackpotTimer = 22.0;
    hakari.isAwakened = true;
    hakari.awakeningTimer = 22.0;
    hakari.ce = hakari.maxCe;
    return { jackpotHit: true };
  }
  if (domainState.gambleSpins === 2) {
    domainState.gamblePhase = 'riichi';
    domainState.gambleReels = [7, 7, ((domainState.gambleReels[2] + 2) % 7) + 1];
    domainState.gambleStageLabel = 'RIICHI REACH — Final Spin Incoming!';
    domainState.gambleOddsText = '1 more spin or hit for 777 JACKPOT!';
  }
  return { jackpotHit: false };
}

export function stepHakariDomainGamble(
  domainState: DomainMatchState,
  hakari: FighterState,
  dt: number,
): { jackpotHit: boolean; stageChanged: boolean } {
  if (!domainState.active || domainState.ownerCharacterId !== 'hakari' || domainState.clashActive) {
    return { jackpotHit: false, stageChanged: false };
  }
  if (domainState.gamblePhase === 'jackpot') {
    return { jackpotHit: false, stageChanged: false };
  }
  if (domainState.gamblePhase === 'inactive') {
    initializeHakariGamble(domainState, hakari);
  }

  domainState.gambleSpinTimer -= dt;
  if (domainState.gambleSpinTimer > 0) {
    return { jackpotHit: false, stageChanged: false };
  }

  domainState.gambleSpinTimer = 1.45;
  domainState.gambleSpins += 1;

  if (domainState.gambleSpins === 1) {
    domainState.gambleReels = [7, ((domainState.gambleReels[1] + 2) % 7) + 1, ((domainState.gambleReels[2] + 4) % 7) + 1];
    domainState.gambleStageLabel = 'INDICATOR GREEN — Train Station Doors!';
    domainState.gambleOddsText = 'Spin 2/3 · Press Skills [1-4] to Speed Up!';
    return { jackpotHit: false, stageChanged: true };
  }

  if (domainState.gambleSpins === 2) {
    domainState.gamblePhase = 'riichi';
    domainState.gambleReels = [7, 7, 5];
    domainState.gambleStageLabel = 'RIICHI FEVER! [7 | 7 | ?]';
    domainState.gambleOddsText = 'Climax Preview · High Jackpot Chance!';
    return { jackpotHit: false, stageChanged: true };
  }

  // Spin >= 3: Roll for Jackpot (guaranteed by spin 4 or if Awakening >= 60, ~78% on spin 3)
  const success = domainState.gambleSpins >= 4 || hakari.awakeningGauge >= 60 || Math.random() < 0.78;
  if (success) {
    domainState.gamblePhase = 'jackpot';
    domainState.gambleReels = [7, 7, 7];
    domainState.gambleStageLabel = '777 TRIPLE MATCH — JACKPOT!';
    domainState.gambleOddsText = 'Infinite CE & Continuous RCT Active!';
    hakari.isJackpot = true;
    hakari.jackpotTimer = 22.0;
    hakari.isAwakened = true;
    hakari.awakeningTimer = 22.0;
    hakari.ce = hakari.maxCe;
    return { jackpotHit: true, stageChanged: true };
  }

  // Missed spin 3 -> quick rerun riichi spin 4
  domainState.gambleReels = [7, 7, 2];
  domainState.gambleStageLabel = 'CONTINUED PROBABILITY — Rerun Spin!';
  domainState.gambleOddsText = 'Next Spin Guaranteed Riichi Climax!';
  domainState.gambleSpinTimer = 0.95;
  return { jackpotHit: false, stageChanged: true };
}

export function clampFighterToDomainBarrier(
  fighter: Pick<FighterState, 'x' | 'z' | 'vx' | 'vz' | 'config'>,
  domainState: Pick<DomainMatchState, 'active' | 'clashActive' | 'isOpenBarrier' | 'centerX' | 'centerZ' | 'radius'>,
): boolean {
  if (!domainState.active || domainState.clashActive || domainState.isOpenBarrier) {
    return false;
  }
  const dx = fighter.x - domainState.centerX;
  const dz = fighter.z - domainState.centerZ;
  const dist = Math.hypot(dx, dz);
  const maxR = Math.max(4, domainState.radius - 0.85);
  if (dist > maxR && dist > 1e-4) {
    const nx = dx / dist;
    const nz = dz / dist;
    fighter.x = domainState.centerX + nx * maxR;
    fighter.z = domainState.centerZ + nz * maxR;
    // Cancel outward velocity against the Domain barrier wall
    const radialVel = fighter.vx * nx + fighter.vz * nz;
    if (radialVel > 0) {
      fighter.vx -= radialVel * nx;
      fighter.vz -= radialVel * nz;
    }
    return true;
  }
  return false;
}

export interface DomainSureHitResult {
  hitApplied: boolean;
  damage: number;
  stunApplied: StunReason;
  statusNote: string | null;
  structureDamage: number;
}

/**
 * Canon-accurate Sure-Hit Domain Expansion resolution per sorcerer/curse!
 */
export function applyDomainSureHitTick(
  owner: FighterState,
  victim: FighterState,
  domainState: DomainMatchState,
): DomainSureHitResult {
  if (!domainState.active || domainState.clashActive || victim.hp <= 0 || owner.hp <= 0) {
    return { hitApplied: false, damage: 0, stunApplied: 'none', statusNote: null, structureDamage: 0 };
  }

  // Distance check for Open-Barrier Domains (fighters can physically escape outside 23.5m!)
  const distToCenter = Math.hypot(victim.x - domainState.centerX, victim.z - domainState.centerZ);
  if (domainState.isOpenBarrier && distToCenter > domainState.radius + 0.5) {
    return { hitApplied: false, damage: 0, stunApplied: 'none', statusNote: null, structureDamage: 0 };
  }

  // Canon Open-Barrier (Sukuna/Kenjaku) targets everything including 0-CE inanimate/Heavenly Restriction;
  // Closed-barrier Domains only track Cursed Energy unless Simple Domain is active.
  if (!domainState.isOpenBarrier && !victim.config.usesCe) {
    return { hitApplied: false, damage: 0, stunApplied: 'none', statusNote: '0-CE Barrier Immunity', structureDamage: 0 };
  }
  if (victim.simpleDomainTimer > 0) {
    return { hitApplied: false, damage: 0, stunApplied: 'none', statusNote: 'Simple Domain Neutralized Sure-Hit', structureDamage: 0 };
  }

  const oid = owner.config.id;

  // Hakari: Non-lethal rules domain; sure-hit merely delivers rule info while Pachinko spins decide Jackpot!
  if (oid === 'hakari') {
    return { hitApplied: false, damage: 0, stunApplied: 'none', statusNote: null, structureDamage: 0 };
  }

  // Higuruma: Deadly Sentencing — non-lethal trial rules confiscating techniques & granting Executioner Sword
  if (oid === 'higuruma') {
    let note: string | null = null;
    if (victim.confiscatedTimer <= 0.5) {
      victim.confiscatedTimer = 6.5;
      note = 'JUDGEMAN: CONFISCATION! Techniques Sealed!';
    }
    if (owner.executionerSwordTimer <= 0.5) {
      owner.executionerSwordTimer = 10.0;
      note = note ? `${note} + EXECUTIONER'S SWORD` : "EXECUTIONER'S SWORD GRANTED!";
    }
    return { hitApplied: false, damage: 0, stunApplied: 'none', statusNote: note, structureDamage: 0 };
  }

  let baseDamage = 28;
  let knockback = 2.0;
  let verticalKnockback = 0;
  let stunReasonOverride: StunReason = 'stagger';
  let stunDurationOverride = 0.28;
  let structureDamage = 0;
  let statusNote: string | null = null;

  if (oid === 'gojo') {
    // Unlimited Void: sensory overload paralysis + mental crush
    baseDamage = 26;
    knockback = 0.4;
    stunReasonOverride = 'unlimited_void';
    stunDurationOverride = 0.72;
    statusNote = 'UNLIMITED VOID: Sensory Overload!';
  } else if (oid === 'sukuna') {
    // Malevolent Shrine: relentless Cleave & Dismantle barrage + massive Shibuya destruction
    baseDamage = 40;
    knockback = 3.5;
    stunReasonOverride = 'stagger';
    stunDurationOverride = 0.22;
    structureDamage = 28;
    statusNote = 'MALEVOLENT SHRINE: Cleave Barrage';
  } else if (oid === 'mahito') {
    // Self-Embodiment of Perfection: Idle Transfiguration soul crush
    baseDamage = 34;
    knockback = 3.0;
    stunReasonOverride = 'soul_shock';
    stunDurationOverride = 0.52;
    victim.guardMeter = Math.max(0, victim.guardMeter - 22);
    statusNote = 'IDLE TRANSFIGURATION: Soul Reshaped';
  } else if (oid === 'jogo') {
    // Coffin of the Iron Mountain: searing magma eruption bursts
    baseDamage = 35;
    knockback = 6.0;
    verticalKnockback = 3.5;
    stunReasonOverride = 'stagger';
    stunDurationOverride = 0.34;
    structureDamage = 18;
    statusNote = 'COFFIN OF THE IRON MOUNTAIN: Magma Eruption';
  } else if (oid === 'naoya') {
    // Time Cell Moon Palace: ONLY punishes movement — standing still avoids Domain damage & freeze!
    const victimSpeed = Math.hypot(victim.vx, victim.vz);
    const moving =
      victim.actionState === 'move' ||
      victim.actionState === 'dash' ||
      victim.vy > 0.5 ||
      victimSpeed > 1.8;
    if (!moving) {
      return { hitApplied: false, damage: 0, stunApplied: 'none', statusNote: null, structureDamage: 0 };
    }
    baseDamage = 48;
    knockback = 1.6;
    stunReasonOverride = 'frame_freeze';
    stunDurationOverride = 1.05;
    statusNote = 'TIME CELL MOON PALACE: 24-FPS FREEZE!';
  } else if (oid === 'kenjaku') {
    // Womb Profusion: crushing Antigravity System gravity slams
    baseDamage = 36;
    knockback = 2.0;
    verticalKnockback = -6.0;
    victim.vy = -12;
    stunReasonOverride = 'gravity_crush';
    stunDurationOverride = 0.58;
    structureDamage = 24;
    statusNote = 'WOMB PROFUSION: Antigravity Crush!';
  } else if (oid === 'dagon') {
    // Horizon of the Captivating Skandha: Death Swarm piranha multi-hits (plus 3D creatures!)
    baseDamage = 26;
    knockback = 3.8;
    stunReasonOverride = 'stagger';
    stunDurationOverride = 0.28;
    victim.guardMeter = Math.max(0, victim.guardMeter - 14);
    statusNote = 'DEATH SWARM: Shikigami Swarm!';
  } else if (oid === 'yuta') {
    // Authentic Mutual Love: copied technique slashes + refreshes a random skill cooldown!
    baseDamage = 32;
    knockback = 3.0;
    stunReasonOverride = 'stagger';
    stunDurationOverride = 0.26;
    const keys: Array<'1' | '2' | '3' | '4'> = ['1', '2', '3', '4'];
    for (const k of keys) {
      if (owner.cooldowns[k] > 0) {
        owner.cooldowns[k] = Math.max(0, owner.cooldowns[k] - 1.2);
      }
    }
    statusNote = 'AUTHENTIC MUTUAL LOVE: Katana Sure-Hit';
  } else if (oid === 'yuji') {
    // Yuji's unnamed Hometown Station Domain: Soul-severing Dismantle + widens Black Flash Zone
    baseDamage = 31;
    knockback = 3.5;
    stunReasonOverride = 'soul_shock';
    stunDurationOverride = 0.38;
    owner.blackFlashZoneTimer = Math.max(owner.blackFlashZoneTimer, 3.0);
    statusNote = 'SOUL DISMANTLE SURE-HIT';
  } else if (oid === 'megumi') {
    // Chimera Shadow Garden (Incomplete): floods floor in shadows, slows opponent & accelerates Megumi summons
    baseDamage = 22;
    knockback = 1.5;
    stunReasonOverride = 'stagger';
    stunDurationOverride = 0.2;
    victim.slowTimer = Math.max(victim.slowTimer, 1.5);
    for (const k of ['1', '2', '3', '4']) {
      owner.cooldowns[k] = Math.max(0, (owner.cooldowns[k] ?? 0) - 0.8);
    }
    owner.megumiSummonCooldown = Math.max(0, owner.megumiSummonCooldown - 0.9);
    statusNote = 'CHIMERA SHADOW GARDEN: Shadow Flood';
  }

  const outcome = calculateHitOutcome({
    attacker: owner,
    defender: victim,
    baseDamage,
    knockback,
    hitstop: 0,
    isSureHit: true,
    stunReasonOverride,
    stunDurationOverride,
    verticalKnockback,
  });

  applyHitOutcome(owner, victim, outcome);

  return {
    hitApplied: outcome.finalDamage > 0,
    damage: outcome.finalDamage,
    stunApplied: outcome.stunApplied,
    statusNote,
    structureDamage,
  };
}

export function activateDomainOrSignature(
  caster: FighterState,
  opponent: FighterState,
  domainState: DomainMatchState,
): { activated: 'domain' | 'clash' | 'signature' | 'failed'; message: string } {
  if (caster.domainGauge < 100 || caster.isBurnout || caster.confiscatedTimer > 0) {
    return {
      activated: 'failed',
      message:
        caster.confiscatedTimer > 0
          ? 'Techniques Confiscated!'
          : caster.isBurnout
            ? 'In Burnout'
            : 'Domain Gauge Not Ready',
    };
  }

  if (caster.config.id === 'naoya' && !caster.isAwakened) {
    return {
      activated: 'failed',
      message: 'Time Cell Moon Palace requires Awakened Form [F]!',
    };
  }

  // Non-Domain / Unrevealed / Attempted characters activate their Canon Signature Overdrive
  if (
    caster.config.domainClassification === 'none' ||
    caster.config.domainClassification === 'unrevealed' ||
    caster.config.domainClassification === 'attempted'
  ) {
    caster.domainGauge = 0;
    caster.predatorStateTimer = 12.0;
    caster.invulnTimer = 0.45;
    return {
      activated: 'signature',
      message: `${caster.config.name}: ${caster.config.domainName}`,
    };
  }

  // If a Domain is already active by the opponent -> Trigger M1-Only Domain Clash!
  if (domainState.active && domainState.ownerSlot && domainState.ownerSlot !== caster.slot) {
    caster.domainGauge = 0;
    domainState.clashActive = true;
    domainState.clashTimer = 5.5;
    domainState.clashDamagePlayer = 0;
    domainState.clashDamageOpponent = 0;
    domainState.clashBalance = 0;
    domainState.creatures = [];
    domainState.mahitoTelegraphTimer = 0;
    domainState.mahitoTelegraphTargetId = null;
    const playerFighter = caster.slot === 'player' ? caster : opponent;
    const opponentFighter = caster.slot === 'opponent' ? caster : opponent;
    domainState.playerDomainName = playerFighter.config.domainName;
    domainState.opponentDomainName = opponentFighter.config.domainName;
    return {
      activated: 'clash',
      message: `DOMAIN CLASH (M1 ONLY): ${domainState.playerDomainName} vs ${domainState.opponentDomainName}`,
    };
  }

  // Fresh Domain Expansion centered near caster (clamped inside Shibuya arena)
  caster.domainGauge = 0;
  caster.invulnTimer = 0.7;
  domainState.active = true;
  domainState.ownerSlot = caster.slot;
  domainState.ownerCharacterId = caster.config.id;
  domainState.domainName = caster.config.domainName;
  domainState.color = caster.config.domainColor;
  domainState.isOpenBarrier = caster.config.domainIsOpenBarrier;
  domainState.centerX = Math.max(-7, Math.min(7, caster.x * 0.5));
  domainState.centerZ = Math.max(-7, Math.min(7, caster.z * 0.5));
  domainState.radius = caster.config.domainIsOpenBarrier ? DOMAIN_OPEN_RADIUS : DOMAIN_CLOSED_RADIUS;
  domainState.remainingTimer = caster.config.id === 'hakari' ? 12.5 : 11.5;
  domainState.tickAccum = 0;
  domainState.clashActive = false;
  domainState.clashDamagePlayer = 0;
  domainState.clashDamageOpponent = 0;
  domainState.clashBalance = 0;
  domainState.creatures = [];
  domainState.mahitoTelegraphTimer = 0;
  domainState.mahitoTelegraphTargetId = null;
  domainState.mahitoPulseCooldown = 2.0;

  if (caster.config.id === 'hakari') {
    initializeHakariGamble(domainState, caster);
  } else {
    domainState.gamblePhase = 'inactive';
  }

  return {
    activated: 'domain',
    message: `DOMAIN EXPANSION: ${caster.config.domainName}`,
  };
}

export function recordDomainClashM1Hit(
  domainState: DomainMatchState,
  attackerSlot: 'player' | 'opponent',
  damage: number,
): void {
  if (!domainState.clashActive || damage <= 0) return;
  if (attackerSlot === 'player') {
    domainState.clashDamagePlayer += damage;
  } else {
    domainState.clashDamageOpponent += damage;
  }
  const diff = domainState.clashDamagePlayer - domainState.clashDamageOpponent;
  domainState.clashBalance = Math.max(-100, Math.min(100, diff * 0.65));
}

export function resolveDomainClashPulse(
  domainState: DomainMatchState,
  player: FighterState,
  opponent: FighterState,
  _ignoredPulseBoost: number,
  dt: number,
): 'ongoing' | 'player_won' | 'opponent_won' | 'draw' {
  if (!domainState.clashActive) return 'ongoing';
  domainState.clashTimer -= dt;

  const diff = domainState.clashDamagePlayer - domainState.clashDamageOpponent;
  domainState.clashBalance = Math.max(-100, Math.min(100, diff * 0.65));

  const playerOverwhelmed = diff >= 120 || (domainState.clashTimer <= 0 && diff > 0);
  const opponentOverwhelmed = diff <= -120 || (domainState.clashTimer <= 0 && diff < 0);

  if (playerOverwhelmed) {
    domainState.clashActive = false;
    domainState.ownerSlot = 'player';
    domainState.ownerCharacterId = player.config.id;
    domainState.domainName = player.config.domainName;
    domainState.color = player.config.domainColor;
    domainState.isOpenBarrier = player.config.domainIsOpenBarrier;
    domainState.radius = player.config.domainIsOpenBarrier ? DOMAIN_OPEN_RADIUS : DOMAIN_CLOSED_RADIUS;
    domainState.remainingTimer = 9.0;
    domainState.creatures = [];
    domainState.mahitoTelegraphTimer = 0;
    domainState.mahitoTelegraphTargetId = null;
    domainState.mahitoPulseCooldown = 2.0;
    if (player.config.id === 'hakari') {
      triggerHakariInstantJackpot(domainState, player);
    } else {
      domainState.gamblePhase = 'inactive';
    }
    opponent.isBurnout = true;
    opponent.burnoutTimer = 6.5;
    return 'player_won';
  }

  if (opponentOverwhelmed) {
    domainState.clashActive = false;
    domainState.ownerSlot = 'opponent';
    domainState.ownerCharacterId = opponent.config.id;
    domainState.domainName = opponent.config.domainName;
    domainState.color = opponent.config.domainColor;
    domainState.isOpenBarrier = opponent.config.domainIsOpenBarrier;
    domainState.radius = opponent.config.domainIsOpenBarrier ? DOMAIN_OPEN_RADIUS : DOMAIN_CLOSED_RADIUS;
    domainState.remainingTimer = 9.0;
    domainState.creatures = [];
    domainState.mahitoTelegraphTimer = 0;
    domainState.mahitoTelegraphTargetId = null;
    domainState.mahitoPulseCooldown = 2.0;
    if (opponent.config.id === 'hakari') {
      triggerHakariInstantJackpot(domainState, opponent);
    } else {
      domainState.gamblePhase = 'inactive';
    }
    player.isBurnout = true;
    player.burnoutTimer = 6.5;
    return 'opponent_won';
  }

  if (domainState.clashTimer <= 0) {
    domainState.clashActive = false;
    domainState.active = false;
    domainState.ownerSlot = null;
    domainState.ownerCharacterId = null;
    domainState.gamblePhase = 'inactive';
    domainState.creatures = [];
    domainState.mahitoTelegraphTimer = 0;
    domainState.mahitoTelegraphTargetId = null;
    player.isBurnout = true;
    player.burnoutTimer = 5.0;
    opponent.isBurnout = true;
    opponent.burnoutTimer = 5.0;
    return 'draw';
  }

  return 'ongoing';
}

const DAGON_SPECIES: DomainCreatureSpecies[] = ['piranha', 'eel', 'shark'];

export function stepDagonDomainCreatures(
  domainState: DomainMatchState,
  dagon: FighterState,
  targets: Array<{ id: string; fighter: FighterState }>,
  dt: number,
  nextIdRef: { next: number },
): Array<{ targetId: string; damage: number }> {
  const hits: Array<{ targetId: string; damage: number }> = [];
  if (!domainState.active || domainState.clashActive || domainState.ownerCharacterId !== 'dagon') {
    domainState.creatures = [];
    return hits;
  }

  const validTargets = targets.filter((t) => t.fighter.hp > 0);
  if (validTargets.length === 0) {
    domainState.creatures = [];
    return hits;
  }

  const desiredCount = Math.min(4, Math.max(2, validTargets.length * 2));
  while (domainState.creatures.length < desiredCount) {
    const tgt = validTargets[domainState.creatures.length % validTargets.length];
    const angle = (domainState.creatures.length * 1.7 + domainState.remainingTimer) % (Math.PI * 2);
    const spawnR = Math.min(domainState.radius - 2, 7.5);
    const species = DAGON_SPECIES[nextIdRef.next % DAGON_SPECIES.length];
    domainState.creatures.push({
      id: `dagon_fish_${nextIdRef.next++}`,
      species,
      x: domainState.centerX + Math.cos(angle) * spawnR,
      y: species === 'shark' ? 1.4 : 0.85,
      z: domainState.centerZ + Math.sin(angle) * spawnR,
      vx: 0,
      vz: 0,
      targetId: tgt.id,
      attackTimer: 0.45 + (domainState.creatures.length % 3) * 0.2,
      life: 4.5,
    });
  }

  for (let i = domainState.creatures.length - 1; i >= 0; i--) {
    const cr = domainState.creatures[i];
    cr.life -= dt;
    let tgt = validTargets.find((t) => t.id === cr.targetId);
    if (!tgt) {
      tgt = validTargets[i % validTargets.length];
      cr.targetId = tgt.id;
    }

    const dx = tgt.fighter.x - cr.x;
    const dz = tgt.fighter.z - cr.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const speed = cr.species === 'eel' ? 11.2 : cr.species === 'shark' ? 8.6 : 10.2;
    cr.vx = (dx / dist) * speed;
    cr.vz = (dz / dist) * speed;
    cr.x += cr.vx * dt;
    cr.z += cr.vz * dt;
    cr.y = (cr.species === 'shark' ? 1.35 : 0.95) + Math.sin(cr.life * 7.5) * 0.25;
    cr.attackTimer -= dt;

    if (dist < 1.85 && cr.attackTimer <= 0) {
      cr.attackTimer = 0.95;
      if (tgt.fighter.simpleDomainTimer <= 0 && tgt.fighter.config.usesCe) {
        const dmgBase = cr.species === 'shark' ? 32 : cr.species === 'eel' ? 24 : 20;
        const outcome = calculateHitOutcome({
          attacker: dagon,
          defender: tgt.fighter,
          baseDamage: dmgBase,
          knockback: 4.5,
          hitstop: 0,
          isSureHit: true,
          stunReasonOverride: 'stagger',
          stunDurationOverride: 0.22,
        });
        applyHitOutcome(dagon, tgt.fighter, outcome);
        hits.push({ targetId: tgt.id, damage: outcome.finalDamage });
      }
    }

    if (cr.life <= 0) {
      domainState.creatures.splice(i, 1);
    }
  }

  return hits;
}

export function stepMahitoDomainTelegraph(
  domainState: DomainMatchState,
  mahito: FighterState,
  targets: Array<{ id: string; fighter: FighterState }>,
  dt: number,
): { started: boolean; targetId: string | null; executed: boolean; evaded: boolean; blocked: boolean; damage: number } {
  if (!domainState.active || domainState.clashActive || domainState.ownerCharacterId !== 'mahito') {
    domainState.mahitoTelegraphTimer = 0;
    domainState.mahitoTelegraphTargetId = null;
    return { started: false, targetId: null, executed: false, evaded: false, blocked: false, damage: 0 };
  }

  const aliveTargets = targets.filter((t) => t.fighter.hp > 0);
  if (aliveTargets.length === 0) {
    domainState.mahitoTelegraphTimer = 0;
    domainState.mahitoTelegraphTargetId = null;
    return { started: false, targetId: null, executed: false, evaded: false, blocked: false, damage: 0 };
  }

  if (domainState.mahitoTelegraphTimer > 0 && domainState.mahitoTelegraphTargetId) {
    domainState.mahitoTelegraphTimer -= dt;
    if (domainState.mahitoTelegraphTimer <= 0) {
      const targetEntry = aliveTargets.find((t) => t.id === domainState.mahitoTelegraphTargetId) ?? aliveTargets[0];
      const tgt = targetEntry.fighter;
      domainState.mahitoTelegraphTimer = 0;
      domainState.mahitoTelegraphTargetId = null;
      domainState.mahitoPulseCooldown = 3.6;

      if (tgt.simpleDomainTimer > 0 || !tgt.config.usesCe || tgt.invulnTimer > 0 || tgt.actionState === 'dash') {
        return { started: false, targetId: targetEntry.id, executed: false, evaded: true, blocked: false, damage: 0 };
      }

      if (tgt.actionState === 'guard') {
        tgt.guardMeter = Math.max(0, tgt.guardMeter - 55);
        const chip = Math.round(tgt.maxHp * 0.14);
        tgt.hp = Math.max(1, tgt.hp - chip);
        tgt.actionState = 'hitstun';
        tgt.actionTimer = 0.55;
        tgt.stunReason = 'soul_shock';
        return { started: false, targetId: targetEntry.id, executed: false, evaded: false, blocked: true, damage: chip };
      }

      // Direct unguarded hit inside Self-Embodiment of Perfection -> lethal Idle Transfiguration execution!
      const lethalDmg = Math.max(tgt.maxHp + 500, 9999);
      const outcome = calculateHitOutcome({
        attacker: mahito,
        defender: tgt,
        baseDamage: lethalDmg,
        knockback: 18,
        hitstop: 0.08,
        bypassesInfinity: true,
        guardBreak: true,
        isSureHit: true,
        stunReasonOverride: 'soul_shock',
        stunDurationOverride: 0.9,
      });
      applyHitOutcome(mahito, tgt, outcome);
      return { started: false, targetId: targetEntry.id, executed: true, evaded: false, blocked: false, damage: outcome.finalDamage };
    }
    return { started: false, targetId: domainState.mahitoTelegraphTargetId, executed: false, evaded: false, blocked: false, damage: 0 };
  }

  domainState.mahitoPulseCooldown -= dt;
  if (domainState.mahitoPulseCooldown <= 0) {
    // Pick nearest alive target inside domain
    let chosen = aliveTargets[0];
    let bestD = Infinity;
    for (const t of aliveTargets) {
      const d = Math.hypot(t.fighter.x - mahito.x, t.fighter.z - mahito.z);
      if (d < bestD) {
        bestD = d;
        chosen = t;
      }
    }
    domainState.mahitoTelegraphTimer = 0.68;
    domainState.mahitoTelegraphTargetId = chosen.id;
    return { started: true, targetId: chosen.id, executed: false, evaded: false, blocked: false, damage: 0 };
  }

  return { started: false, targetId: null, executed: false, evaded: false, blocked: false, damage: 0 };
}

export function triggerHakariJackpotRoll(fighter: FighterState): { jackpotHit: boolean; feverGain: number } {
  const hit = fighter.awakeningGauge >= 80 || Math.random() < 0.72;
  if (hit) {
    fighter.isJackpot = true;
    fighter.jackpotTimer = 22.0;
    fighter.isAwakened = true;
    fighter.awakeningTimer = 22.0;
    fighter.ce = fighter.maxCe;
    return { jackpotHit: true, feverGain: 100 };
  }
  fighter.awakeningGauge = Math.min(100, fighter.awakeningGauge + 42);
  return { jackpotHit: false, feverGain: 42 };
}

export function stepFighterResources(fighter: FighterState, dt: number): void {
  for (const k of ['1', '2', '3', '4']) {
    if (fighter.cooldowns[k] > 0) {
      fighter.cooldowns[k] = Math.max(0, fighter.cooldowns[k] - dt);
    }
  }

  if (fighter.invulnTimer > 0) fighter.invulnTimer = Math.max(0, fighter.invulnTimer - dt);
  if (fighter.perfectGuardWindow > 0) fighter.perfectGuardWindow = Math.max(0, fighter.perfectGuardWindow - dt);
  if (fighter.hitFlashTimer > 0) fighter.hitFlashTimer = Math.max(0, fighter.hitFlashTimer - dt);
  if (fighter.simpleDomainTimer > 0) fighter.simpleDomainTimer = Math.max(0, fighter.simpleDomainTimer - dt);
  if (fighter.blackFlashZoneTimer > 0) fighter.blackFlashZoneTimer = Math.max(0, fighter.blackFlashZoneTimer - dt);
  if (fighter.predatorStateTimer > 0) fighter.predatorStateTimer = Math.max(0, fighter.predatorStateTimer - dt);
  if (fighter.confiscatedTimer > 0) fighter.confiscatedTimer = Math.max(0, fighter.confiscatedTimer - dt);
  if (fighter.executionerSwordTimer > 0) fighter.executionerSwordTimer = Math.max(0, fighter.executionerSwordTimer - dt);
  if (fighter.slowTimer > 0) fighter.slowTimer = Math.max(0, fighter.slowTimer - dt);
  if (fighter.throatStrain > 0) fighter.throatStrain = Math.max(0, fighter.throatStrain - 8 * dt);
  if (fighter.domain02Cooldown > 0) fighter.domain02Cooldown = Math.max(0, fighter.domain02Cooldown - dt);
  if (fighter.megumiSummonCooldown > 0) fighter.megumiSummonCooldown = Math.max(0, fighter.megumiSummonCooldown - dt);

  if (fighter.actionState !== 'guard' && fighter.guardMeter < 100) {
    fighter.guardMeter = Math.min(100, fighter.guardMeter + 14 * dt);
  }

  if (fighter.comboResetTimer > 0) {
    fighter.comboResetTimer = Math.max(0, fighter.comboResetTimer - dt);
    if (fighter.comboResetTimer === 0) {
      fighter.comboCount = 0;
      fighter.comboStep = 0;
    }
  }

  if (fighter.isBurnout) {
    fighter.burnoutTimer -= dt;
    if (fighter.burnoutTimer <= 0) {
      fighter.isBurnout = false;
      fighter.burnoutTimer = 0;
    }
  }

  if (fighter.isAwakened) {
    fighter.awakeningTimer -= dt;
    if (fighter.awakeningTimer <= 0) {
      fighter.isAwakened = false;
      fighter.awakeningTimer = 0;
    }
  }

  if (fighter.isJackpot) {
    fighter.jackpotTimer -= dt;
    fighter.ce = fighter.maxCe;
    if (fighter.hp > 0 && fighter.hp < fighter.maxHp) {
      fighter.hp = Math.min(fighter.maxHp, fighter.hp + 55 * dt);
    }
    if (fighter.jackpotTimer <= 0) {
      fighter.isJackpot = false;
      fighter.jackpotTimer = 0;
    }
  } else {
    const regenBoost = fighter.blackFlashZoneTimer > 0 ? 1.45 : 1.0;
    fighter.ce = Math.min(fighter.maxCe, fighter.ce + fighter.config.ceRegenRate * regenBoost * dt);
  }
}

export function damageStructure(structure: StructureState, damage: number): { stageChanged: boolean; newStage: StructureStage } {
  if (structure.stage === 'collapsed') {
    return { stageChanged: false, newStage: 'collapsed' };
  }
  const prev = structure.stage;
  structure.hp = Math.max(0, structure.hp - damage);
  const ratio = structure.hp / structure.maxHp;
  if (ratio <= 0) {
    structure.stage = 'collapsed';
  } else if (ratio <= 0.35) {
    structure.stage = 'severely_damaged';
  } else if (ratio <= 0.72) {
    structure.stage = 'damaged';
  } else {
    structure.stage = 'intact';
  }
  return { stageChanged: prev !== structure.stage, newStage: structure.stage };
}

export type DummyPolicy = 'passive' | 'guard' | 'aggressive';

export interface AiDecision {
  moveX: number;
  moveZ: number;
  action:
    | 'none'
    | 'light'
    | 'heavy'
    | 'guard'
    | 'dash'
    | 'skill1'
    | 'skill2'
    | 'skill3'
    | 'skill4'
    | 'awaken'
    | 'domain'
    | 'simple_domain';
}

function pickBestAvailableSkill(
  ai: FighterState,
  target: FighterState,
  dist: number,
  preferGuardBreak: boolean,
  preferInfinityBypass: boolean,
): 'skill1' | 'skill2' | 'skill3' | 'skill4' | null {
  const keys: Array<'skill1' | 'skill2' | 'skill3' | 'skill4'> = ['skill4', 'skill3', 'skill2', 'skill1'];
  let bestKey: 'skill1' | 'skill2' | 'skill3' | 'skill4' | null = null;
  let bestScore = -1;

  const activeSkills = getActiveSkillSet(ai);
  for (let i = 0; i < 4; i++) {
    const sk = activeSkills[i];
    if (!canUseSkill(ai, sk).ok) continue;
    const actionKey = (`skill${i + 1}`) as 'skill1' | 'skill2' | 'skill3' | 'skill4';

    // Check effective distance compatibility
    const effectiveReach = sk.kind === 'melee' || sk.kind === 'aoe' || sk.kind === 'counter'
      ? sk.range + 1.8
      : sk.range;
    if (dist > effectiveReach && sk.kind !== 'teleport') continue;
    if (sk.kind === 'counter' && target.actionState !== 'windup' && target.actionState !== 'active') {
      continue;
    }

    let score = sk.damage * 0.55;
    if (preferInfinityBypass && sk.bypassesInfinity) score += 140;
    if (preferGuardBreak && sk.guardBreak) score += 110;
    if (sk.special === 'curse_speech' || sk.special === 'freeze' || sk.special === 'confiscate') score += 75;
    if (sk.kind === 'teleport' && dist > 8) score += 85;
    if (sk.kind === 'pull' && dist > 7) score += 65;
    if (sk.kind === 'projectile' && dist > 6) score += 45;
    if (sk.kind === 'melee' && dist <= sk.range + 1.0) score += 50;
    if (sk.kind === 'counter' && (target.actionState === 'windup' || target.actionState === 'active') && dist < 5.8) {
      score += 130;
    }

    if (score > bestScore) {
      bestScore = score;
      bestKey = actionKey;
    }
  }
  // Suppress unused variable lint if keys array wasn't iterated by index
  void keys;
  return bestKey;
}

export function decideAiAction(params: {
  ai: FighterState;
  target: FighterState;
  dummyPolicy?: DummyPolicy;
  isTraining: boolean;
  time: number;
  domainState?: DomainMatchState;
  incomingProjectileDist?: number;
  incomingProjectileGuardBreak?: boolean;
}): AiDecision {
  const {
    ai,
    target,
    dummyPolicy = 'passive',
    isTraining,
    time,
    domainState,
    incomingProjectileDist = Infinity,
    incomingProjectileGuardBreak = false,
  } = params;

  if (ai.actionState !== 'idle' && ai.actionState !== 'move') {
    return { moveX: 0, moveZ: 0, action: 'none' };
  }

  if (isTraining && dummyPolicy === 'passive') {
    return { moveX: 0, moveZ: 0, action: 'none' };
  }
  if (isTraining && dummyPolicy === 'guard') {
    return { moveX: 0, moveZ: 0, action: 'guard' };
  }

  const dx = target.x - ai.x;
  const dz = target.z - ai.z;
  const dist = Math.hypot(dx, dz) || 0.001;
  const nx = dx / dist;
  const nz = dz / dist;

  // Brief opening spacing window so players survive first ~1.5s without input
  if (!isTraining && time < 1.5) {
    return { moveX: nx * 0.4, moveZ: nz * 0.4, action: 'none' };
  }

  const strafeSign = Math.sin(time * 1.7 + ai.hp * 0.03) >= 0 ? 1 : -1;
  const perpX = -nz * strafeSign;
  const perpZ = nx * strafeSign;

  // 1. Tactical Domain & Anti-Domain Play!
  if (domainState?.clashActive) {
    // M1-Only Domain Clash: rush in and win with light/heavy M1 pressure!
    if (dist <= 4.3) {
      return { moveX: nx, moveZ: nz, action: ai.comboStep === 2 ? 'heavy' : 'light' };
    }
    return { moveX: nx, moveZ: nz, action: dist > 9 ? 'dash' : 'none' };
  }

  if (domainState?.active && !domainState.clashActive && domainState.ownerSlot !== ai.slot) {
    // Initiate Domain Clash if gauge ready & can expand domain!
    const canNaoyaDom = ai.config.id !== 'naoya' || ai.isAwakened;
    if (
      canNaoyaDom &&
      ai.domainGauge >= 100 &&
      !ai.isBurnout &&
      ai.confiscatedTimer <= 0 &&
      ai.config.domainClassification !== 'none' &&
      ai.config.domainClassification !== 'attempted' &&
      ai.config.domainClassification !== 'unrevealed'
    ) {
      return { moveX: 0, moveZ: 0, action: 'domain' };
    }
    // Pop Simple Domain if trapped in enemy sure-hit!
    if (
      ai.config.hasSimpleDomain &&
      ai.simpleDomainTimer <= 0.15 &&
      ai.ce >= 20 &&
      ai.config.usesCe
    ) {
      return { moveX: 0, moveZ: 0, action: 'simple_domain' };
    }
    // Respect Naoya's Time Cell Moon Palace stillness rule if without Simple Domain!
    if (domainState.ownerCharacterId === 'naoya' && ai.simpleDomainTimer <= 0) {
      return { moveX: 0, moveZ: 0, action: dist < 4.5 ? 'guard' : 'none' };
    }
    // If enemy popped Open-Barrier Shrine/Womb Profusion and AI can't Simple Domain, sprint/dash outward!
    if (domainState.isOpenBarrier && ai.simpleDomainTimer <= 0) {
      const ex = ai.x - domainState.centerX;
      const ez = ai.z - domainState.centerZ;
      const ed = Math.hypot(ex, ez) || 1;
      if (ed < domainState.radius + 1.5) {
        return { moveX: ex / ed, moveZ: ez / ed, action: dist > 4 ? 'dash' : 'none' };
      }
    }
  }

  // 2. Awakening & Domain Expansion timing
  if (ai.awakeningGauge >= 100 && !ai.isAwakened) {
    return { moveX: 0, moveZ: 0, action: 'awaken' };
  }
  const aiNaoyaReady = ai.config.id !== 'naoya' || ai.isAwakened;
  if (aiNaoyaReady && ai.domainGauge >= 100 && !ai.isBurnout && ai.confiscatedTimer <= 0 && dist < 17) {
    if (!domainState?.active || domainState.ownerSlot !== ai.slot) {
      return { moveX: 0, moveZ: 0, action: 'domain' };
    }
  }

  // 3. Incoming Projectile Reaction (dodge guard-breakers sideways, parry normal projectiles)
  if (incomingProjectileDist < 9.5) {
    if (incomingProjectileGuardBreak || ai.guardMeter < 35) {
      return { moveX: perpX, moveZ: perpZ, action: 'dash' };
    }
    return { moveX: 0, moveZ: 0, action: 'guard' };
  }

  // 4. Counter / Defensive Read on close enemy windups
  if ((target.actionState === 'windup' || target.actionState === 'active') && dist < 6.0) {
    const activeSkills = getActiveSkillSet(ai);
    const counterIdx = activeSkills.findIndex((s) => s.kind === 'counter');
    if (counterIdx >= 0 && canUseSkill(ai, activeSkills[counterIdx]).ok) {
      return { moveX: 0, moveZ: 0, action: (`skill${counterIdx + 1}`) as 'skill1' | 'skill2' | 'skill3' | 'skill4' };
    }
    const reactScore = Math.sin(time * 11.3 + target.ce) * 0.5 + 0.5;
    if (ai.guardMeter > 35 && reactScore > 0.45) {
      return { moveX: 0, moveZ: 0, action: 'guard' };
    }
    if (reactScore <= 0.45) {
      return { moveX: perpX * 0.75 - nx * 0.65, moveZ: perpZ * 0.75 - nz * 0.65, action: 'dash' };
    }
  }

  // 5. Punish Window! Target is in hitstun, burnout, recovery, or guard-broken -> chain aggressively!
  const targetInfinityOn = isInfinityActive(target);
  const targetGuarding = target.actionState === 'guard';
  const targetVulnerable =
    target.actionState === 'hitstun' ||
    target.actionState === 'recovery' ||
    target.isBurnout ||
    target.confiscatedTimer > 0;

  // Inside Hakari's Idle Death Gamble, prioritize landing skills to trigger Riichi -> Jackpot fast!
  const hakariNeedsSpins =
    ai.config.id === 'hakari' &&
    domainState?.active &&
    domainState.ownerCharacterId === 'hakari' &&
    domainState.gamblePhase !== 'jackpot';

  if (targetVulnerable || targetGuarding || hakariNeedsSpins) {
    const chosen = pickBestAvailableSkill(ai, target, dist, targetGuarding, targetInfinityOn);
    if (chosen) {
      return { moveX: nx, moveZ: nz, action: chosen };
    }
    if (dist <= 4.6) {
      if (targetGuarding) return { moveX: nx, moveZ: nz, action: 'heavy' };
      return { moveX: nx, moveZ: nz, action: ai.comboStep === 2 ? 'heavy' : 'light' };
    }
  }

  // 6. Archetype-tailored neutral spacing & mixups
  const policy = ai.config.aiPolicy;
  const smartSkill = pickBestAvailableSkill(ai, target, dist, targetGuarding, targetInfinityOn);

  if (policy === 'zoner') {
    if (dist < 5.0) {
      if (smartSkill) return { moveX: -nx * 0.7 + perpX * 0.6, moveZ: -nz * 0.7 + perpZ * 0.6, action: smartSkill };
      return { moveX: -nx * 0.8 + perpX * 0.5, moveZ: -nz * 0.8 + perpZ * 0.5, action: 'light' };
    }
    if (dist > 14.5) {
      if (smartSkill) return { moveX: nx, moveZ: nz, action: smartSkill };
      return { moveX: nx * 0.9 + perpX * 0.3, moveZ: nz * 0.9 + perpZ * 0.3, action: 'none' };
    }
    if (smartSkill) return { moveX: perpX * 0.65, moveZ: perpZ * 0.65, action: smartSkill };
    return { moveX: perpX * 0.85, moveZ: perpZ * 0.85, action: 'none' };
  }

  if (policy === 'assassin') {
    if (dist > 10.5) {
      if (smartSkill) return { moveX: nx, moveZ: nz, action: smartSkill };
      return { moveX: nx * 0.8 + perpX * 0.55, moveZ: nz * 0.8 + perpZ * 0.55, action: 'dash' };
    }
    if (dist <= 5.0) {
      if (smartSkill) return { moveX: nx, moveZ: nz, action: smartSkill };
      return { moveX: nx, moveZ: nz, action: targetGuarding || ai.comboStep >= 2 ? 'heavy' : 'light' };
    }
    return { moveX: nx * 0.85 + perpX * 0.5, moveZ: nz * 0.85 + perpZ * 0.5, action: 'none' };
  }

  if (policy === 'predator') {
    if (dist > 12.5) {
      if (smartSkill) return { moveX: nx, moveZ: nz, action: smartSkill };
      return { moveX: nx, moveZ: nz, action: dist > 16 ? 'dash' : 'none' };
    }
    if (dist <= 5.2) {
      if (smartSkill) return { moveX: nx, moveZ: nz, action: smartSkill };
      return { moveX: nx, moveZ: nz, action: Math.cos(time * 8) > 0.2 ? 'heavy' : 'light' };
    }
    if (smartSkill) return { moveX: nx * 0.7 + perpX * 0.4, moveZ: nz * 0.7 + perpZ * 0.4, action: smartSkill };
    return { moveX: nx * 0.85 + perpX * 0.35, moveZ: nz * 0.85 + perpZ * 0.35, action: 'none' };
  }

  // Rushdown / Gambler
  if (dist > 9.0) {
    if (smartSkill) return { moveX: nx, moveZ: nz, action: smartSkill };
    return { moveX: nx * 0.85 + perpX * 0.35, moveZ: nz * 0.85 + perpZ * 0.35, action: dist > 13.5 ? 'dash' : 'none' };
  }
  if (dist <= 4.8) {
    if (smartSkill) return { moveX: nx, moveZ: nz, action: smartSkill };
    return { moveX: nx, moveZ: nz, action: targetGuarding || ai.comboStep >= 2 ? 'heavy' : 'light' };
  }

  return { moveX: nx * 0.9 + perpX * 0.35, moveZ: nz * 0.9 + perpZ * 0.35, action: 'none' };
}
