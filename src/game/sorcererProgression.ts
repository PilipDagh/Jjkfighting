import {
  getLifeStageModifiers,
  getLifetimeStageForAge,
  type LifetimeStage,
  type OpenWorldCharacterProfile,
  type PotentialTier,
  type TrainingActivityId,
} from '../shared/openWorldTypes.ts';
import { getBackgroundDefinition, getTechniqueDefinition } from './sorcererGeneration.ts';

export interface TrainingActivityDef {
  id: TrainingActivityId;
  name: string;
  categoryLabel: string;
  description: string;
  ceCost: number;
  fatigueDelta: number; // positive adds fatigue, negative recovers fatigue
  cooldownSec: number;
  requiresCe: boolean;
  recommendedDistrict?: string;
}

export const TRAINING_ACTIVITIES: Record<TrainingActivityId, TrainingActivityDef> = {
  physical_conditioning: {
    id: 'physical_conditioning',
    name: 'Physical Conditioning',
    categoryLabel: 'Body & Reflexes',
    description: 'Sprint drills, core resilience, and impact strikes that build Strength, Agility, and Vitality.',
    ceCost: 0,
    fatigueDelta: 15,
    cooldownSec: 5,
    requiresCe: false,
    recommendedDistrict: 'training_courtyard',
  },
  ce_control_drill: {
    id: 'ce_control_drill',
    name: 'CE Control Stabilization',
    categoryLabel: 'Flow & Precision',
    description: 'Smooths leaking cursed energy output, raising CE Control and Technique Aptitude.',
    ceCost: 16,
    fatigueDelta: 12,
    cooldownSec: 5,
    requiresCe: true,
    recommendedDistrict: 'training_courtyard',
  },
  technique_practice: {
    id: 'technique_practice',
    name: 'Innate Technique Practice',
    categoryLabel: 'Mastery & Discovery',
    description: 'Refines innate technique resonance, advances Technique Mastery, and reveals new applications.',
    ceCost: 22,
    fatigueDelta: 16,
    cooldownSec: 6,
    requiresCe: false, // Zero-CE Heavenly Restriction trains martial form & tool mastery
    recommendedDistrict: 'training_courtyard',
  },
  combat_simulation: {
    id: 'combat_simulation',
    name: 'Combat Sparring Drill',
    categoryLabel: 'Practical Experience',
    description: 'High-pressure combat exchange yielding sharp Mastery, Aptitude, Strength, and Mental Fortitude.',
    ceCost: 26,
    fatigueDelta: 22,
    cooldownSec: 8,
    requiresCe: false,
    recommendedDistrict: 'training_courtyard',
  },
  perception_training: {
    id: 'perception_training',
    name: 'Cursed Residue Tracking',
    categoryLabel: 'Senses & Awareness',
    description: 'Sharpens ambient reading of cursed trails, raising Perception and Agility.',
    ceCost: 10,
    fatigueDelta: 10,
    cooldownSec: 5,
    requiresCe: false,
    recommendedDistrict: 'shibuya_crossing',
  },
  mental_meditation: {
    id: 'mental_meditation',
    name: 'Breath & Mind Purification',
    categoryLabel: 'Fortitude & Recovery',
    description: 'Calms turbulent cursed energy, strengthens Mental Fortitude, restores CE, and clears fatigue.',
    ceCost: 0,
    fatigueDelta: -24,
    cooldownSec: 6,
    requiresCe: false,
    recommendedDistrict: 'shrine_precinct',
  },
  exploration_study: {
    id: 'exploration_study',
    name: 'Field Phenomenon Analysis',
    categoryLabel: 'Insight',
    description: 'Documents local cursed anomalies to grow Perception and Technique Aptitude.',
    ceCost: 8,
    fatigueDelta: 8,
    cooldownSec: 6,
    requiresCe: false,
  },
};

export interface ProgressionOutcome {
  success: boolean;
  activityId: string;
  message: string;
  summary?: string;
  cooldownSec: number;
  unlockedApplication?: string;
  stageChangedTo?: LifetimeStage;
  diminishingFactor: number;
}

export interface SimTimeAdvanceOutcome {
  daysAdvanced: number;
  yearsGained: number;
  newAge: number;
  oldStage: LifetimeStage;
  newStage: LifetimeStage;
  stageChanged: boolean;
  fatigueRecovered: number;
}

const POTENTIAL_GROWTH_SOFT_CAP: Record<PotentialTier, number> = {
  'Grade 4': 58,
  'Grade 3': 72,
  'Grade 2': 84,
  'Grade 1': 94,
  'Special Grade': 100,
};

export const SIM_DAYS_PER_YEAR = 365;
export const DEFAULT_SIM_SECONDS_PER_DAY = 10;

export function getDiminishingReturnMultiplier(repsToday: number): number {
  if (repsToday < 3) return 1.0;
  if (repsToday < 6) return 0.65;
  if (repsToday < 9) return 0.35;
  return 0.0;
}

export function getFatigueEfficiencyMultiplier(fatigue: number): number {
  if (fatigue >= 92) return 0.0;
  if (fatigue >= 75) return 0.45;
  if (fatigue >= 50) return 0.75;
  return 1.0;
}

function clampAttr(v: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

function appendLifeEvent(profile: OpenWorldCharacterProfile, eventText: string): void {
  const trimmed = eventText.trim().slice(0, 120);
  if (!trimmed) return;
  if (profile.progression.lifeEvents[profile.progression.lifeEvents.length - 1] === trimmed) {
    return;
  }
  profile.progression.lifeEvents.push(trimmed);
  if (profile.progression.lifeEvents.length > 24) {
    profile.progression.lifeEvents.splice(0, profile.progression.lifeEvents.length - 24);
  }
}

export function checkAndUnlockTechniqueApplications(
  profile: OpenWorldCharacterProfile,
): string | undefined {
  const techDef = getTechniqueDefinition(profile.innateTechnique.id);
  const discoveredIds = new Set(profile.innateTechnique.discoveredApplications.map((a) => a.id));
  let newlyUnlocked: string | undefined;

  for (const app of techDef.applications) {
    if (discoveredIds.has(app.id)) continue;
    const meetsMastery = profile.techniqueMastery >= app.unlockMastery;
    const meetsControl =
      !techDef.usesCursedEnergy || profile.attributes.cursedControl >= app.minControl;
    const meetsAptitude = profile.attributes.techniqueAptitude >= app.minAptitude;

    if (meetsMastery && meetsControl && meetsAptitude) {
      profile.innateTechnique.discoveredApplications.push({
        id: app.id,
        name: app.name,
        description: app.description,
        unlockMastery: app.unlockMastery,
        unlockedAtDay: profile.progression.simDaysElapsed,
      });
      discoveredIds.add(app.id);
      if (!newlyUnlocked) newlyUnlocked = app.name;
      appendLifeEvent(
        profile,
        `Discovered new ${profile.innateTechnique.name} application: ${app.name}.`,
      );
    }
  }

  profile.innateTechnique.latentApplicationsCount = Math.max(
    0,
    techDef.applications.length - profile.innateTechnique.discoveredApplications.length,
  );

  return newlyUnlocked;
}

export function advanceSimulationTime(
  profile: OpenWorldCharacterProfile,
  daysToAdd: number,
  options?: { resetDailyFatigueRecovery?: boolean },
): SimTimeAdvanceOutcome {
  const safeDays = Math.max(0, Math.min(3650, Math.floor(daysToAdd)));
  const prevTotalDays = profile.progression.simDaysElapsed;
  const prevYears = Math.floor(prevTotalDays / SIM_DAYS_PER_YEAR);
  const nextTotalDays = prevTotalDays + safeDays;
  const nextYears = Math.floor(nextTotalDays / SIM_DAYS_PER_YEAR);
  const yearsGained = Math.max(0, nextYears - prevYears);

  const oldStage = profile.lifetimeStage;
  profile.progression.simDaysElapsed = nextTotalDays;

  if (safeDays >= 1) {
    // Daily rollover resets daily training diminishing-return counters & recovers fatigue
    profile.progression.dailyTrainingCount = 0;
    profile.progression.trainingCountsByActivity = {};
  }

  const stageMods = getLifeStageModifiers(oldStage);
  const recoveryAmount = options?.resetDailyFatigueRecovery
    ? Math.round(Math.min(profile.progression.fatigue, safeDays * 18 * stageMods.fatigueRecoveryMult))
    : Math.round(Math.min(profile.progression.fatigue, safeDays * 8 * stageMods.fatigueRecoveryMult));

  profile.progression.fatigue = Math.max(0, profile.progression.fatigue - recoveryAmount);

  if (yearsGained > 0) {
    profile.age = Math.min(1200, profile.age + yearsGained);
  }
  const newStage = getLifetimeStageForAge(profile.age);
  const stageChanged = newStage !== oldStage;
  profile.lifetimeStage = newStage;

  if (stageChanged) {
    appendLifeEvent(
      profile,
      `Entered ${newStage} at age ${profile.age} (${stageMods.summary.split(',')[0]}).`,
    );
  }

  return {
    daysAdvanced: safeDays,
    yearsGained,
    newAge: profile.age,
    oldStage,
    newStage,
    stageChanged,
    fatigueRecovered: recoveryAmount,
  };
}

export function applyTrainingActivity(
  profile: OpenWorldCharacterProfile,
  activityId: TrainingActivityId,
  options?: { districtId?: string },
): ProgressionOutcome {
  const act = TRAINING_ACTIVITIES[activityId];
  if (!act) {
    return {
      success: false,
      activityId,
      message: 'Unknown training activity.',
      cooldownSec: 0,
      diminishingFactor: 0,
    };
  }

  const techDef = getTechniqueDefinition(profile.innateTechnique.id);
  const bgDef = getBackgroundDefinition(profile.background.id);
  const stageMods = getLifeStageModifiers(profile.lifetimeStage);

  if (act.requiresCe && !techDef.usesCursedEnergy) {
    return {
      success: false,
      activityId,
      message: 'Zero-CE Heavenly Restriction cannot perform Cursed Energy manipulation drills.',
      cooldownSec: 2,
      diminishingFactor: 0,
    };
  }

  const effectiveCeCost = techDef.usesCursedEnergy ? act.ceCost : 0;
  if (effectiveCeCost > 0 && profile.cursedEnergy.current < effectiveCeCost) {
    return {
      success: false,
      activityId,
      message: `Insufficient Cursed Energy (${Math.round(profile.cursedEnergy.current)}/${effectiveCeCost} CE required).`,
      cooldownSec: 2,
      diminishingFactor: 0,
    };
  }

  const repsToday = profile.progression.trainingCountsByActivity[activityId] ?? 0;
  const drMult = act.fatigueDelta < 0 ? 1.0 : getDiminishingReturnMultiplier(repsToday);
  const fatigueMult = act.fatigueDelta < 0 ? 1.0 : getFatigueEfficiencyMultiplier(profile.progression.fatigue);

  if (act.fatigueDelta > 0 && fatigueMult <= 0) {
    return {
      success: false,
      activityId,
      message: 'Too fatigued to train effectively. Meditate, visit the Shrine Altar, or rest to recover.',
      cooldownSec: 2,
      diminishingFactor: 0,
    };
  }

  if (act.fatigueDelta > 0 && drMult <= 0) {
    return {
      success: false,
      activityId,
      message: `Daily limit reached for ${act.name}. Switch training focus or rest to advance to a new day.`,
      cooldownSec: 2,
      diminishingFactor: 0,
    };
  }

  const locationBonus =
    act.recommendedDistrict && options?.districtId === act.recommendedDistrict ? 1.25 : 1.0;

  // Potential affects how far mastery & CE ceiling can push without hitting severe resistance
  const softCap = POTENTIAL_GROWTH_SOFT_CAP[profile.attributes.potentialTier];
  const masteryCeiling = Math.min(techDef.ceiling, softCap);
  const ceilingMult = profile.techniqueMastery >= masteryCeiling ? 0.25 : 1.0;

  const eff = drMult * fatigueMult * locationBonus;

  // Consume CE & update fatigue
  if (effectiveCeCost > 0) {
    profile.cursedEnergy.current = Math.max(0, profile.cursedEnergy.current - effectiveCeCost);
  }
  profile.progression.fatigue = Math.max(
    0,
    Math.min(100, Math.round(profile.progression.fatigue + act.fatigueDelta)),
  );
  profile.progression.dailyTrainingCount += 1;
  profile.progression.trainingCountsByActivity[activityId] = repsToday + 1;
  profile.progression.totalTrainingSessions += 1;

  const gains: string[] = [];

  const addAttr = (
    key:
      | 'strength'
      | 'agility'
      | 'vitality'
      | 'cursedEnergyReserves'
      | 'cursedControl'
      | 'perception'
      | 'mentalFortitude'
      | 'techniqueAptitude',
    label: string,
    rawDelta: number,
  ) => {
    const cur = profile.attributes[key];
    const scaled = Math.max(1, Math.round(rawDelta));
    const next = clampAttr(cur + scaled, 0, 100);
    if (next > cur) {
      profile.attributes[key] = next;
      gains.push(`+${next - cur} ${label}`);
    }
  };

  const addMastery = (rawDelta: number) => {
    const delta = Math.max(1, Math.round(rawDelta * ceilingMult));
    const next = Math.min(100, profile.techniqueMastery + delta);
    if (next > profile.techniqueMastery) {
      gains.push(`+${next - profile.techniqueMastery} Mastery`);
      profile.techniqueMastery = next;
      profile.innateTechnique.masteryRank = Math.max(1, Math.floor(next / 20) + 1);
    }
  };

  switch (activityId) {
    case 'physical_conditioning': {
      const bgBonus = bgDef.id === 'jujutsu_apprentice' || bgDef.id === 'backstreet_survivor' ? 1.2 : 1.0;
      const mult = eff * stageMods.physicalGainMult * bgBonus;
      addAttr('strength', 'STR', Math.max(1, Math.round(2 * mult)));
      addAttr('agility', 'AGI', Math.max(1, Math.round(1.5 * mult)));
      addAttr('vitality', 'VIT', Math.max(1, Math.round(2 * mult)));
      break;
    }
    case 'ce_control_drill': {
      const bgBonus = bgDef.id === 'established_clan' || bgDef.id === 'shrine_attendant' ? 1.25 : 1.0;
      const mult = eff * stageMods.controlGainMult * bgBonus;
      addAttr('cursedControl', 'CE Control', Math.max(1, Math.round(2.4 * mult)));
      addAttr('techniqueAptitude', 'Aptitude', Math.max(1, Math.round(1.3 * mult)));
      profile.cursedEnergy.controlRating = profile.attributes.cursedControl;
      break;
    }
    case 'technique_practice': {
      const bgBonus = bgDef.id === 'established_clan' || bgDef.id === 'dormant_lineage' ? 1.2 : 1.0;
      const mult = eff * stageMods.masteryGainMult * bgBonus;
      addMastery(Math.max(1, Math.round(2.6 * mult)));
      addAttr('techniqueAptitude', 'Aptitude', Math.max(1, Math.round(1.6 * mult)));
      if (techDef.usesCursedEnergy) {
        addAttr('cursedControl', 'CE Control', Math.max(1, Math.round(1.0 * mult)));
        profile.cursedEnergy.controlRating = profile.attributes.cursedControl;
      }
      break;
    }
    case 'combat_simulation': {
      const mult = eff * stageMods.masteryGainMult;
      profile.progression.practicalCombatExp += Math.round(12 * eff);
      addMastery(Math.max(2, Math.round(3.2 * mult)));
      addAttr('strength', 'STR', Math.max(1, Math.round(1.4 * stageMods.physicalGainMult * eff)));
      addAttr('agility', 'AGI', Math.max(1, Math.round(1.4 * stageMods.physicalGainMult * eff)));
      addAttr('mentalFortitude', 'Fortitude', Math.max(1, Math.round(1.5 * stageMods.mentalGainMult * eff)));
      if (techDef.usesCursedEnergy) {
        addAttr('cursedEnergyReserves', 'CE Reserves', Math.max(1, Math.round(1.2 * eff)));
        profile.cursedEnergy.max = Math.max(
          profile.cursedEnergy.max,
          Math.round(65 + profile.attributes.cursedEnergyReserves * 3.2),
        );
      }
      break;
    }
    case 'perception_training': {
      const bgBonus = bgDef.id === 'backstreet_survivor' || bgDef.id === 'curse_touched_vagrant' ? 1.25 : 1.0;
      const mult = eff * bgBonus;
      addAttr('perception', 'Perception', Math.max(1, Math.round(2.4 * mult)));
      addAttr('agility', 'AGI', Math.max(1, Math.round(1.0 * mult)));
      break;
    }
    case 'mental_meditation': {
      const bgBonus = bgDef.id === 'shrine_attendant' ? 1.3 : 1.0;
      const mult = stageMods.mentalGainMult * bgBonus * locationBonus;
      addAttr('mentalFortitude', 'Fortitude', Math.max(1, Math.round(2.2 * mult)));
      if (techDef.usesCursedEnergy) {
        addAttr('cursedControl', 'CE Control', Math.max(1, Math.round(1.5 * mult)));
        profile.cursedEnergy.controlRating = profile.attributes.cursedControl;
        profile.cursedEnergy.current = Math.min(
          profile.cursedEnergy.max,
          profile.cursedEnergy.current + 28,
        );
      }
      gains.push('Fatigue Relieved');
      break;
    }
    case 'exploration_study': {
      addAttr('perception', 'Perception', Math.max(1, Math.round(1.6 * eff)));
      addAttr('techniqueAptitude', 'Aptitude', Math.max(1, Math.round(1.4 * eff)));
      break;
    }
  }

  profile.cursedEnergy.outputRating = Math.round(
    (profile.attributes.strength +
      profile.attributes.cursedEnergyReserves +
      profile.techniqueMastery) /
      3,
  );

  const unlockedApplication = checkAndUnlockTechniqueApplications(profile);
  const drNote =
    drMult < 1.0 ? ' (Diminishing Returns active)' : locationBonus > 1.0 ? ' (District Bonus)' : '';

  return {
    success: true,
    activityId,
    message: unlockedApplication
      ? `${act.name}: Breakthrough! Unlocked ${unlockedApplication}!`
      : `${act.name} complete${drNote}.`,
    summary: gains.length > 0 ? gains.join(' · ') : 'Condition maintained',
    cooldownSec: act.cooldownSec,
    unlockedApplication,
    diminishingFactor: Number(drMult.toFixed(2)),
  };
}
