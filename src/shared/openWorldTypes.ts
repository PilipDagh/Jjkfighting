import {
  PLAYABLE_FIGHTERS,
  type AccessoryVisualType,
  type PlayableId,
  type WeaponVisualType,
} from '../game/rosterData.ts';

export const OPEN_WORLD_HALF_SIZE = 72;
export const OPEN_WORLD_TARGET_CAPACITY = 100;
export const OPEN_WORLD_WALK_SPEED = 9.4;
export const OPEN_WORLD_DASH_SPEED = 21.5;
export const OPEN_WORLD_JUMP_VELOCITY = 11.0;
export const OPEN_WORLD_GRAVITY = 28.0;
export const OPEN_WORLD_PLAYER_RADIUS = 0.65;

export type PotentialTier = 'Grade 4' | 'Grade 3' | 'Grade 2' | 'Grade 1' | 'Special Grade';
export type LifetimeStage =
  | 'Childhood'
  | 'Adolescence'
  | 'Young Adulthood'
  | 'Adulthood'
  | 'Later Life';
export type HistoricalEra = 'Modern Era (2018)' | 'Golden Heian Era' | 'Edo Period' | 'Meiji Era';
export type TechniqueRarity =
  | 'Common'
  | 'Uncommon'
  | 'Rare'
  | 'Exceptionally Rare'
  | 'Unique Limitation';

export type TrainingActivityId =
  | 'physical_conditioning'
  | 'ce_control_drill'
  | 'technique_practice'
  | 'combat_simulation'
  | 'perception_training'
  | 'mental_meditation'
  | 'exploration_study';

export const HISTORICAL_ERAS: readonly HistoricalEra[] = [
  'Modern Era (2018)',
  'Golden Heian Era',
  'Edo Period',
  'Meiji Era',
] as const;

export const LIFETIME_STAGES: readonly LifetimeStage[] = [
  'Childhood',
  'Adolescence',
  'Young Adulthood',
  'Adulthood',
  'Later Life',
] as const;

export const POTENTIAL_TIERS: readonly PotentialTier[] = [
  'Grade 4',
  'Grade 3',
  'Grade 2',
  'Grade 1',
  'Special Grade',
] as const;

export const TECHNIQUE_RARITIES: readonly TechniqueRarity[] = [
  'Common',
  'Uncommon',
  'Rare',
  'Exceptionally Rare',
  'Unique Limitation',
] as const;

export interface DiscoveredApplicationEntry {
  id: string;
  name: string;
  description: string;
  unlockMastery: number;
  unlockedAtDay: number;
}

export interface SorcererBackgroundProfile {
  id: string;
  name: string;
  socialStanding: string;
  summary: string;
  startingResourcesDesc: string;
  affinities: string[];
  quirks: string[];
}

export interface OpenWorldCreationAppearance {
  baseFighterId?: PlayableId;
  outfitColor?: string;
  primaryColor?: string;
  accentColor?: string;
  hairColor?: string;
  accessoryType?: AccessoryVisualType;
  weaponType?: WeaponVisualType;
}

export interface OpenWorldCreationInput {
  displayName: string;
  historicalEra: HistoricalEra;
  appearance?: OpenWorldCreationAppearance;
}

export interface OpenWorldIncarnationRecord {
  name: string;
  era: HistoricalEra;
  techniqueName: string;
  masteryAchieved: number;
}

export interface OpenWorldRelicEntry {
  id: string;
  name: string;
  grade: 'Special' | 'Grade 1' | 'Grade 2' | 'Grade 3';
  quantity: number;
}

export interface LifeStageModifiers {
  stage: LifetimeStage;
  ageRangeLabel: string;
  summary: string;
  physicalGainMult: number;
  controlGainMult: number;
  masteryGainMult: number;
  mentalGainMult: number;
  fatigueRecoveryMult: number;
}

export function getLifetimeStageForAge(age: number): LifetimeStage {
  if (age < 13) return 'Childhood';
  if (age < 19) return 'Adolescence';
  if (age < 28) return 'Young Adulthood';
  if (age < 55) return 'Adulthood';
  return 'Later Life';
}

export function getLifeStageModifiers(stage: LifetimeStage): LifeStageModifiers {
  switch (stage) {
    case 'Childhood':
      return {
        stage,
        ageRangeLabel: '10–12 yrs',
        summary: 'High CE plasticity and curiosity, though physical frame is still developing.',
        physicalGainMult: 0.78,
        controlGainMult: 1.25,
        masteryGainMult: 1.05,
        mentalGainMult: 0.95,
        fatigueRecoveryMult: 1.2,
      };
    case 'Adolescence':
      return {
        stage,
        ageRangeLabel: '13–18 yrs',
        summary: 'Rapid technique awakening and resilient recovery during early sorcerer years.',
        physicalGainMult: 1.08,
        controlGainMult: 1.1,
        masteryGainMult: 1.15,
        mentalGainMult: 1.0,
        fatigueRecoveryMult: 1.15,
      };
    case 'Young Adulthood':
      return {
        stage,
        ageRangeLabel: '19–27 yrs',
        summary: 'Peak athletic conditioning and combat adaptation under heavy field pressure.',
        physicalGainMult: 1.22,
        controlGainMult: 1.05,
        masteryGainMult: 1.15,
        mentalGainMult: 1.08,
        fatigueRecoveryMult: 1.05,
      };
    case 'Adulthood':
      return {
        stage,
        ageRangeLabel: '28–54 yrs',
        summary: 'Seasoned precision, refined technique insight, and steady composure.',
        physicalGainMult: 0.95,
        controlGainMult: 1.15,
        masteryGainMult: 1.1,
        mentalGainMult: 1.2,
        fatigueRecoveryMult: 0.95,
      };
    case 'Later Life':
      return {
        stage,
        ageRangeLabel: '55+ yrs',
        summary: 'Deep spiritual fortitude and efficiency, offset by slower physical recovery.',
        physicalGainMult: 0.75,
        controlGainMult: 1.25,
        masteryGainMult: 1.05,
        mentalGainMult: 1.32,
        fatigueRecoveryMult: 0.85,
      };
  }
}

export interface OpenWorldCharacterProfile {
  accountUid: string | null;
  characterId: string;
  displayName: string;
  appearance: {
    baseFighterId: PlayableId;
    outfitColor: string;
    primaryColor: string;
    accentColor: string;
    hairColor: string;
    skinColor: string;
    accessoryType: string;
    weaponType: string;
  };
  background: SorcererBackgroundProfile;
  innateTechnique: {
    id: string;
    name: string;
    category: string;
    rarity: TechniqueRarity;
    originKind: 'canon_echo' | 'minor_original' | 'limited_vessel' | 'heavenly_restriction';
    complexity: number;
    ceiling: number;
    masteryRank: number;
    usesCursedEnergy: boolean;
    summary: string;
    discoveredApplications: DiscoveredApplicationEntry[];
    latentApplicationsCount: number;
  };
  cursedEnergy: {
    current: number;
    max: number;
    controlRating: number;
    outputRating: number;
  };
  attributes: {
    strength: number;
    agility: number;
    vitality: number;
    cursedEnergyReserves: number;
    cursedControl: number;
    perception: number;
    mentalFortitude: number;
    techniqueAptitude: number;
    potentialTier: PotentialTier;
    potentialImpression: string;
  };
  progression: {
    fatigue: number;
    simDaysElapsed: number;
    dailyTrainingCount: number;
    trainingCountsByActivity: Record<string, number>;
    totalTrainingSessions: number;
    practicalCombatExp: number;
    lifeEvents: string[];
  };
  techniqueMastery: number;
  age: number;
  lifetimeStage: LifetimeStage;
  historicalEra: HistoricalEra;
  reincarnationLineage: {
    generation: number;
    lineageId: string;
    sealedEchoes: number;
  };
  previousIncarnations: OpenWorldIncarnationRecord[];
  relics: OpenWorldRelicEntry[];
  cursedRemnants: number;
  purifiedWards: number;
  discoveredLocations: string[];
  completedInteractions: string[];
  lastDistrictId: string;
  lastPosition: {
    x: number;
    y: number;
    z: number;
    yaw: number;
  };
}

export interface OpenWorldDistrictDef {
  id: string;
  name: string;
  jpLabel: string;
  description: string;
  centerX: number;
  centerZ: number;
  radius: number;
  accentColor: string;
}

export type InteractableKind =
  | 'shrine_altar'
  | 'training_pillar'
  | 'cursed_cache'
  | 'ward_beacon'
  | 'plaque_terminal'
  | 'future_mission_board'
  | 'future_vendor_stall';

export interface OpenWorldInteractableDef {
  id: string;
  kind: InteractableKind;
  name: string;
  promptLabel: string;
  districtId: string;
  x: number;
  y: number;
  z: number;
  interactRadius: number;
  cooldownSec: number;
  color: string;
  description: string;
}

export interface WorldBoxCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
}

export const OPEN_WORLD_DISTRICTS: readonly OpenWorldDistrictDef[] = [
  {
    id: 'shibuya_crossing',
    name: 'Shibuya Scramble Crossing',
    jpLabel: '渋谷スクランブル交差点',
    description: 'Central neon junction anchored by Shibuya Station West Plaza and crosswalk wards.',
    centerX: 0,
    centerZ: 0,
    radius: 24,
    accentColor: '#38bdf8',
  },
  {
    id: 'shrine_precinct',
    name: 'Tokyo Jujutsu Shrine Precinct',
    jpLabel: '東京呪術神社境内',
    description: 'Elevated stone terrace crowned by vermilion Torii gates and purification basins.',
    centerX: 43,
    centerZ: -43,
    radius: 23,
    accentColor: '#ef4444',
  },
  {
    id: 'training_courtyard',
    name: 'Jujutsu Tech Training Courtyard',
    jpLabel: '呪術高専訓練場',
    description: 'Timber-framed practice yard with resonance strike posts and assignment boards.',
    centerX: -41,
    centerZ: -41,
    radius: 22,
    accentColor: '#f59e0b',
  },
  {
    id: 'neon_backstreets',
    name: 'Kabukicho Backstreets & Night Café',
    jpLabel: '歌舞伎町裏路地・夜喫茶',
    description: 'Narrow neon alleys hiding sealed cursed caches and an enterable late-night café.',
    centerX: -40,
    centerZ: 40,
    radius: 24,
    accentColor: '#a855f7',
  },
  {
    id: 'cursed_containment',
    name: 'Containment Warehouse & Annex',
    jpLabel: '特級呪物格納庫',
    description: 'Enterable industrial storage hangar housing sealed vessels and barrier pylons.',
    centerX: 40,
    centerZ: 39,
    radius: 24,
    accentColor: '#10b981',
  },
];

export const OPEN_WORLD_INTERACTABLES: readonly OpenWorldInteractableDef[] = [
  {
    id: 'plaque_shibuya',
    kind: 'plaque_terminal',
    name: 'Shibuya Veil Archive Terminal',
    promptLabel: 'Inspect District Telemetry',
    districtId: 'shibuya_crossing',
    x: 0,
    y: 0,
    z: -13.5,
    interactRadius: 3.4,
    cooldownSec: 4,
    color: '#38bdf8',
    description: 'Displays Shibuya veil calibration and sector coordinates.',
  },
  {
    id: 'ward_crossing',
    kind: 'ward_beacon',
    name: 'Crossing Ward Beacon',
    promptLabel: 'Synchronize Ward Beacon',
    districtId: 'shibuya_crossing',
    x: 11.5,
    y: 0,
    z: 11.5,
    interactRadius: 3.4,
    cooldownSec: 12,
    color: '#38bdf8',
    description: 'Harmonizes residual Cursed Energy across Shibuya Scramble.',
  },
  {
    id: 'shrine_purification_altar',
    kind: 'shrine_altar',
    name: 'Sacred Torii Purification Altar',
    promptLabel: 'Channel Purification Rite',
    districtId: 'shrine_precinct',
    x: 44,
    y: 1.0,
    z: -50,
    interactRadius: 3.8,
    cooldownSec: 15,
    color: '#ef4444',
    description: 'Cleanses cursed residue, restores full Cursed Energy, and awards a Cursed Remnant.',
  },
  {
    id: 'ward_shrine_gate',
    kind: 'ward_beacon',
    name: 'Shrine Boundary Ward',
    promptLabel: 'Attune Boundary Talisman',
    districtId: 'shrine_precinct',
    x: 34,
    y: 0,
    z: -24,
    interactRadius: 3.4,
    cooldownSec: 12,
    color: '#f97316',
    description: 'Reinforces the Torii perimeter barrier.',
  },
  {
    id: 'training_post_alpha',
    kind: 'training_pillar',
    name: 'Cursed Strike Post Alpha',
    promptLabel: 'Strike Training Post',
    districtId: 'training_courtyard',
    x: -38,
    y: 0,
    z: -41,
    interactRadius: 3.4,
    cooldownSec: 3,
    color: '#f59e0b',
    description: 'Channel Cursed Energy into the hardwood post to refine Technique Mastery.',
  },
  {
    id: 'training_post_beta',
    kind: 'training_pillar',
    name: 'Reinforced Resonance Pillar',
    promptLabel: 'Test CE Impact Output',
    districtId: 'training_courtyard',
    x: -47,
    y: 0,
    z: -45,
    interactRadius: 3.4,
    cooldownSec: 3,
    color: '#fbbf24',
    description: 'Measures cursed output resonance and increases Technique Mastery.',
  },
  {
    id: 'mission_board_courtyard',
    kind: 'future_mission_board',
    name: 'Jujutsu Assignment Board',
    promptLabel: 'Inspect Field Assignments',
    districtId: 'training_courtyard',
    x: -27,
    y: 0,
    z: -29,
    interactRadius: 3.4,
    cooldownSec: 10,
    color: '#38bdf8',
    description: 'Extensible contract terminal prepared for future field dispatches and bounties.',
  },
  {
    id: 'cursed_cache_alley',
    kind: 'cursed_cache',
    name: 'Sealed Backstreet Relic Case',
    promptLabel: 'Unseal Cursed Relic Case',
    districtId: 'neon_backstreets',
    x: -54,
    y: 0,
    z: 53,
    interactRadius: 3.4,
    cooldownSec: 20,
    color: '#a855f7',
    description: 'Contains crystallized Cursed Remnants hidden in the Kabukicho alcove.',
  },
  {
    id: 'vendor_cafe_curio',
    kind: 'future_vendor_stall',
    name: 'Night Café Curio Counter',
    promptLabel: 'Browse Supply Catalog',
    districtId: 'neon_backstreets',
    x: -29,
    y: 0,
    z: 30,
    interactRadius: 3.4,
    cooldownSec: 8,
    color: '#ec4899',
    description: 'Extensible Tokyo supply counter inside the Night Café interior.',
  },
  {
    id: 'cursed_cache_warehouse',
    kind: 'cursed_cache',
    name: 'Containment Vault Cache',
    promptLabel: 'Recover Sealed Remnant',
    districtId: 'cursed_containment',
    x: 45.5,
    y: 0,
    z: 40,
    interactRadius: 3.6,
    cooldownSec: 20,
    color: '#10b981',
    description: 'Recover a high-density Cursed Remnant inside the Containment Hangar.',
  },
  {
    id: 'ward_warehouse_pylon',
    kind: 'ward_beacon',
    name: 'Annex Barrier Stabilizer',
    promptLabel: 'Stabilize Containment Field',
    districtId: 'cursed_containment',
    x: 34,
    y: 0,
    z: 31,
    interactRadius: 3.5,
    cooldownSec: 12,
    color: '#10b981',
    description: 'Balances ambient cursed pressure inside the hangar.',
  },
];

// Shared deterministic AABB colliders (matching 3D scene walls, buildings, and doorway openings)
export const OPEN_WORLD_COLLIDERS: readonly WorldBoxCollider[] = [
  // Shibuya Crossing landmarks
  { id: 'shibuya_station_facade', minX: -12, maxX: 12, minZ: 63, maxZ: 70, maxY: 16 },
  { id: 'shibuya_hachiko_plinth', minX: -11.0, maxX: -8.2, minZ: 8.2, maxZ: 11.0, maxY: 3.5 },
  { id: 'shibuya_kiosk_north', minX: -2.2, maxX: 2.2, minZ: -16.2, maxZ: -13.8, maxY: 4.5 },
  { id: 'shibuya_tower_nw', minX: -20.5, maxX: -13.5, minZ: -20.5, maxZ: -13.5, maxY: 22 },
  { id: 'shibuya_tower_ne', minX: 13.5, maxX: 20.5, minZ: -20.5, maxZ: -13.5, maxY: 24 },
  { id: 'shibuya_tower_se', minX: 13.5, maxX: 20.5, minZ: 13.5, maxZ: 20.5, maxY: 20 },

  // Shrine Precinct Torii pillars + sanctuary pavilion
  { id: 'torii_pillar_left', minX: 39.6, maxX: 41.2, minZ: -31.2, maxZ: -29.6, maxY: 8 },
  { id: 'torii_pillar_right', minX: 46.8, maxX: 48.4, minZ: -31.2, maxZ: -29.6, maxY: 8 },
  { id: 'shrine_sanctuary_hall', minX: 38.5, maxX: 49.5, minZ: -61.5, maxZ: -54.0, maxY: 9 },
  { id: 'shrine_pine_west', minX: 26, maxX: 31, minZ: -55, maxZ: -49, maxY: 9 },
  { id: 'shrine_pine_east', minX: 57, maxX: 62, minZ: -53, maxZ: -46, maxY: 9 },

  // Training Courtyard perimeter walls (open south & east gates)
  { id: 'dojo_wall_north', minX: -60, maxX: -24, minZ: -59, maxZ: -57, maxY: 5 },
  { id: 'dojo_wall_west', minX: -60, maxX: -58, minZ: -57, maxZ: -26, maxY: 5 },
  { id: 'dojo_pavilion_west', minX: -57, maxX: -51, minZ: -48, maxZ: -36, maxY: 7 },

  // Backstreets buildings + Night Café interior walls (doorway open at z=22, x=-31..-27)
  { id: 'backstreet_block_w', minX: -64, maxX: -55, minZ: 22, maxZ: 45, maxY: 18 },
  { id: 'backstreet_block_sw', minX: -64, maxX: -48, minZ: 56, maxZ: 64, maxY: 16 },
  { id: 'backstreet_block_mid', minX: -48, maxX: -37, minZ: 36, maxZ: 50, maxY: 15 },
  { id: 'cafe_wall_north_l', minX: -36, maxX: -31.2, minZ: 21.5, maxZ: 22.3, maxY: 5 },
  { id: 'cafe_wall_north_r', minX: -26.8, maxX: -22, minZ: 21.5, maxZ: 22.3, maxY: 5 },
  { id: 'cafe_wall_west', minX: -36.4, maxX: -35.6, minZ: 21.5, maxZ: 34.5, maxY: 5 },
  { id: 'cafe_wall_east', minX: -22.4, maxX: -21.6, minZ: 21.5, maxZ: 34.5, maxY: 5 },
  { id: 'cafe_wall_south', minX: -36.4, maxX: -21.6, minZ: 33.7, maxZ: 34.5, maxY: 5 },
  { id: 'cafe_counter', minX: -32.2, maxX: -25.8, minZ: 30.8, maxZ: 32.4, maxY: 1.5 },

  // Containment Warehouse interior walls (west door open x=26, z=34..40; north door open z=26, x=37..41)
  { id: 'wh_wall_west_n', minX: 25.6, maxX: 26.4, minZ: 26, maxZ: 34, maxY: 8 },
  { id: 'wh_wall_west_s', minX: 25.6, maxX: 26.4, minZ: 40, maxZ: 48, maxY: 8 },
  { id: 'wh_wall_north_w', minX: 26, maxX: 37, minZ: 25.6, maxZ: 26.4, maxY: 8 },
  { id: 'wh_wall_north_e', minX: 41, maxX: 52, minZ: 25.6, maxZ: 26.4, maxY: 8 },
  { id: 'wh_wall_east', minX: 51.6, maxX: 52.4, minZ: 26, maxZ: 48, maxY: 8 },
  { id: 'wh_wall_south', minX: 26, maxX: 52, minZ: 47.6, maxZ: 48.4, maxY: 8 },
  { id: 'wh_crate_rack', minX: 40, maxX: 44, minZ: 42.5, maxZ: 45.5, maxY: 3 },
];

export function getOpenWorldGroundHeight(x: number, z: number): number {
  // Elevated Shrine Precinct Terrace (y = 1.0) + smooth South approach ramp
  if (x >= 34 && x <= 54 && z >= -55 && z <= -36) {
    return 1.0;
  }
  if (x >= 40 && x <= 48 && z > -36 && z <= -31) {
    const t = (-31 - z) / 5.0; // 0 at z=-31, 1 at z=-36
    return Math.max(0, Math.min(1.0, t));
  }
  return 0;
}

export function resolveOpenWorldCollisions(
  x: number,
  y: number,
  z: number,
  radius = OPEN_WORLD_PLAYER_RADIUS,
): { x: number; z: number } {
  let rx = Math.max(-OPEN_WORLD_HALF_SIZE + radius, Math.min(OPEN_WORLD_HALF_SIZE - radius, x));
  let rz = Math.max(-OPEN_WORLD_HALF_SIZE + radius, Math.min(OPEN_WORLD_HALF_SIZE - radius, z));

  for (const box of OPEN_WORLD_COLLIDERS) {
    if (y >= box.maxY) continue;
    const minX = box.minX - radius;
    const maxX = box.maxX + radius;
    const minZ = box.minZ - radius;
    const maxZ = box.maxZ + radius;
    if (rx > minX && rx < maxX && rz > minZ && rz < maxZ) {
      const penLeft = rx - minX;
      const penRight = maxX - rx;
      const penTop = rz - minZ;
      const penBottom = maxZ - rz;
      const minPen = Math.min(penLeft, penRight, penTop, penBottom);
      if (minPen === penLeft) rx = minX;
      else if (minPen === penRight) rx = maxX;
      else if (minPen === penTop) rz = minZ;
      else rz = maxZ;
    }
  }

  return { x: rx, z: rz };
}

export function getDistrictAtPosition(x: number, z: number): OpenWorldDistrictDef | null {
  let best: OpenWorldDistrictDef | null = null;
  let bestDist = Infinity;
  for (const d of OPEN_WORLD_DISTRICTS) {
    const dist = Math.hypot(x - d.centerX, z - d.centerZ);
    if (dist <= d.radius && dist < bestDist) {
      best = d;
      bestDist = dist;
    }
  }
  return best;
}

export function createInitialOpenWorldProfile(params: {
  accountUid: string | null;
  characterId?: string;
  displayName: string;
  baseFighterId: PlayableId;
  historicalEra?: HistoricalEra;
}): OpenWorldCharacterProfile {
  const cfg = PLAYABLE_FIGHTERS[params.baseFighterId] ?? PLAYABLE_FIGHTERS.yuji;
  const maxCe = 110;
  const age = 16;
  const era = params.historicalEra ?? 'Modern Era (2018)';

  return {
    accountUid: params.accountUid,
    characterId:
      params.characterId ??
      (params.accountUid ? `owc_${params.accountUid}` : `guest_${Math.random().toString(36).slice(2, 10)}`),
    displayName: params.displayName.trim().slice(0, 20) || 'Sorcerer',
    appearance: {
      baseFighterId: cfg.id,
      outfitColor: cfg.outfitColor,
      primaryColor: cfg.primaryColor,
      accentColor: cfg.accentColor,
      hairColor: cfg.hairColor,
      skinColor: cfg.skinColor,
      accessoryType: cfg.accessoryType,
      weaponType: cfg.weaponType,
    },
    background: {
      id: 'civilian_awakened',
      name: 'Ordinary Civilian Family',
      socialStanding: 'Independent Novice',
      summary: 'Awakened cursed awareness without formal clan heritage or political backing.',
      startingResourcesDesc: 'Basic Jujutsu survival kit and modest ambient resilience.',
      affinities: ['Adaptability', 'Vitality Growth'],
      quirks: ['Self-taught foundations'],
    },
    innateTechnique: {
      id: 'residual_reinforcement',
      name: 'Residual CE Reinforcement',
      category: 'Reinforcement / Strike',
      rarity: 'Common',
      originKind: 'minor_original',
      complexity: 1,
      ceiling: 74,
      masteryRank: 1,
      usesCursedEnergy: true,
      summary: 'Channels raw cursed energy into fists, footwork, and brief impact shockwaves.',
      discoveredApplications: [
        {
          id: 'app_ce_knuckle',
          name: 'Reinforced Guard Strike',
          description: 'Coats forearms and knuckles in raw cursed energy for reliable close-quarters blows.',
          unlockMastery: 0,
          unlockedAtDay: 0,
        },
      ],
      latentApplicationsCount: 3,
    },
    cursedEnergy: {
      current: maxCe,
      max: maxCe,
      controlRating: 22,
      outputRating: 24,
    },
    attributes: {
      strength: 24,
      agility: 25,
      vitality: 26,
      cursedEnergyReserves: 24,
      cursedControl: 22,
      perception: 24,
      mentalFortitude: 24,
      techniqueAptitude: 22,
      potentialTier: 'Grade 3',
      potentialImpression: 'Steady Vessel',
    },
    progression: {
      fatigue: 0,
      simDaysElapsed: 0,
      dailyTrainingCount: 0,
      trainingCountsByActivity: {},
      totalTrainingSessions: 0,
      practicalCombatExp: 0,
      lifeEvents: [`Awakened in the ${era} as an ordinary sorcerer.`],
    },
    techniqueMastery: 8,
    age,
    lifetimeStage: getLifetimeStageForAge(age),
    historicalEra: era,
    reincarnationLineage: {
      generation: 1,
      lineageId: `lin_first_${era.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8)}`,
      sealedEchoes: 0,
    },
    previousIncarnations: [],
    relics: [],
    cursedRemnants: 0,
    purifiedWards: 0,
    discoveredLocations: ['shibuya_crossing'],
    completedInteractions: [],
    lastDistrictId: 'shibuya_crossing',
    lastPosition: {
      x: 0,
      y: 0,
      z: 8,
      yaw: 0,
    },
  };
}
