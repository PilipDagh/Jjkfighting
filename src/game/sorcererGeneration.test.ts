import assert from 'node:assert/strict';
import test from 'node:test';
import {
  generateFirstLifeSorcerer,
  INNATE_TECHNIQUE_REGISTRY,
  SORCERER_BACKGROUNDS,
} from './sorcererGeneration.ts';
import {
  advanceSimulationTime,
  applyTrainingActivity,
  checkAndUnlockTechniqueApplications,
  getDiminishingReturnMultiplier,
  getFatigueEfficiencyMultiplier,
  SIM_DAYS_PER_YEAR,
} from './sorcererProgression.ts';
import {
  getLifetimeStageForAge,
  HISTORICAL_ERAS,
  POTENTIAL_TIERS,
} from '../shared/openWorldTypes.ts';

function makeDeterministicRng(seed = 123456789): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

test('generateFirstLifeSorcerer generates coherent characters across all historical eras without stat/technique overrides', () => {
  const rng = makeDeterministicRng(42);
  for (const era of HISTORICAL_ERAS) {
    const profile = generateFirstLifeSorcerer(
      {
        displayName: 'Yuuji <script> Test',
        historicalEra: era,
        appearance: {
          baseFighterId: 'yuji',
          outfitColor: '#1e293b',
          primaryColor: '#38bdf8',
          hairColor: '#18181b',
          accessoryType: 'hoodie',
          weaponType: 'katana',
        },
      },
      { accountUid: 'uid-era-test', rng },
    );

    assert.equal(profile.historicalEra, era);
    assert.ok(profile.displayName.length >= 1 && profile.displayName.length <= 20);
    assert.ok(!profile.displayName.includes('<'));
    assert.ok(INNATE_TECHNIQUE_REGISTRY.some((t) => t.id === profile.innateTechnique.id));
    assert.ok(SORCERER_BACKGROUNDS.some((b) => b.id === profile.background.id));
    assert.ok(POTENTIAL_TIERS.includes(profile.attributes.potentialTier));
    assert.ok(profile.techniqueMastery >= 3 && profile.techniqueMastery <= 22);
    assert.equal(profile.innateTechnique.discoveredApplications.length, 1);
    assert.equal(profile.innateTechnique.latentApplicationsCount, 3);
    assert.equal(profile.lifetimeStage, getLifetimeStageForAge(profile.age));
    assert.equal(profile.appearance.baseFighterId, 'yuji');
    assert.equal(profile.appearance.accessoryType, 'hoodie');
    assert.equal(profile.appearance.weaponType, 'katana');
  }
});

test('rarity distribution preserves scarcity and separates high potential from starting mastery', () => {
  const rng = makeDeterministicRng(9001);
  let commonOrUncommon = 0;
  let exceptionallyRare = 0;
  let specialGrade = 0;
  let grade3Or4 = 0;
  let zeroCeCount = 0;

  for (let i = 0; i < 400; i++) {
    const p = generateFirstLifeSorcerer(
      { displayName: `Sorcerer_${i}`, historicalEra: HISTORICAL_ERAS[i % HISTORICAL_ERAS.length] },
      { accountUid: null, rng },
    );
    assert.ok(p.techniqueMastery <= 22, `Starting mastery should stay modest, got ${p.techniqueMastery}`);

    if (p.innateTechnique.rarity === 'Common' || p.innateTechnique.rarity === 'Uncommon') {
      commonOrUncommon++;
    }
    if (p.innateTechnique.rarity === 'Exceptionally Rare') {
      exceptionallyRare++;
    }
    if (p.attributes.potentialTier === 'Special Grade') {
      specialGrade++;
    }
    if (p.attributes.potentialTier === 'Grade 4' || p.attributes.potentialTier === 'Grade 3') {
      grade3Or4++;
    }
    if (!p.innateTechnique.usesCursedEnergy) {
      zeroCeCount++;
      assert.equal(p.cursedEnergy.max, 0);
      assert.equal(p.cursedEnergy.current, 0);
      assert.equal(p.attributes.cursedEnergyReserves, 0);
      assert.equal(p.attributes.cursedControl, 0);
      assert.ok(p.attributes.perception >= 20);
    } else {
      assert.ok(p.cursedEnergy.max >= 60);
    }
  }

  assert.ok(commonOrUncommon > 250, `Expected majority Common/Uncommon, got ${commonOrUncommon}`);
  assert.ok(exceptionallyRare < 40, `Expected Exceptionally Rare to remain scarce, got ${exceptionallyRare}`);
  assert.ok(grade3Or4 > 220, `Expected majority Grade 3/4 starting potential, got ${grade3Or4}`);
  assert.ok(specialGrade < 35, `Expected Special Grade potential to stay rare, got ${specialGrade}`);
  assert.ok(zeroCeCount >= 1, 'Expected Zero-CE Heavenly Restriction variant to appear in 400 rolls');
});

test('Zero-CE Heavenly Restriction rejects CE drills while allowing physical and martial mastery training', () => {
  const rng = makeDeterministicRng(777);
  let hrProfile = null;
  for (let i = 0; i < 500; i++) {
    const candidate = generateFirstLifeSorcerer(
      { displayName: 'TojiEcho', historicalEra: 'Modern Era (2018)' },
      { accountUid: 'uid-hr', rng },
    );
    if (!candidate.innateTechnique.usesCursedEnergy) {
      hrProfile = candidate;
      break;
    }
  }
  assert.ok(hrProfile, 'Failed to roll a Zero-CE Heavenly Restriction sorcerer within 500 tries');

  const ceDrill = applyTrainingActivity(hrProfile, 'ce_control_drill');
  assert.equal(ceDrill.success, false);

  const prevStr = hrProfile.attributes.strength;
  const phys = applyTrainingActivity(hrProfile, 'physical_conditioning');
  assert.equal(phys.success, true);
  assert.ok(hrProfile.attributes.strength > prevStr);
  assert.equal(hrProfile.cursedEnergy.max, 0);
});

test('training progression enforces diminishing returns, fatigue limits, application discovery, and aging stages', () => {
  const rng = makeDeterministicRng(2026);
  const profile = generateFirstLifeSorcerer(
    { displayName: 'Student', historicalEra: 'Modern Era (2018)' },
    { accountUid: 'uid-prog', rng },
  );
  // Ensure CE-capable sorcerer for full training test
  profile.innateTechnique.id = 'residual_reinforcement';
  profile.innateTechnique.usesCursedEnergy = true;
  profile.cursedEnergy.max = 200;
  profile.cursedEnergy.current = 200;
  profile.age = 12;
  profile.lifetimeStage = getLifetimeStageForAge(12);
  assert.equal(profile.lifetimeStage, 'Childhood');

  assert.equal(getDiminishingReturnMultiplier(0), 1.0);
  assert.equal(getDiminishingReturnMultiplier(4), 0.65);
  assert.equal(getDiminishingReturnMultiplier(7), 0.35);
  assert.equal(getDiminishingReturnMultiplier(9), 0.0);
  assert.equal(getFatigueEfficiencyMultiplier(95), 0.0);

  // Repeat physical conditioning 7 times -> hits fatigue >= 92 block before 8th rep
  for (let i = 0; i < 6; i++) {
    const r = applyTrainingActivity(profile, 'physical_conditioning');
    assert.equal(r.success, true);
  }
  const fatiguedBlock = applyTrainingActivity(profile, 'physical_conditioning');
  assert.equal(fatiguedBlock.success, true); // 6*15=90 < 92, 7th pushes to 100
  const fatiguedReject = applyTrainingActivity(profile, 'physical_conditioning');
  assert.equal(fatiguedReject.success, false);

  // Meditate twice to clear fatigue while preserving daily physical rep counter (7)
  assert.equal(applyTrainingActivity(profile, 'mental_meditation').success, true);
  assert.equal(applyTrainingActivity(profile, 'mental_meditation').success, true);
  assert.ok(profile.progression.fatigue < 60);

  // Finish reps 8 & 9, then 10th rep hits daily repetition cap
  for (let i = 0; i < 2; i++) {
    const r = applyTrainingActivity(profile, 'physical_conditioning');
    assert.equal(r.success, true);
  }
  const capped = applyTrainingActivity(profile, 'physical_conditioning');
  assert.equal(capped.success, false);

  // Advance simulation time by 1 day -> resets daily training limits & recovers fatigue
  const dayRes = advanceSimulationTime(profile, 1, { resetDailyFatigueRecovery: true });
  assert.equal(dayRes.daysAdvanced, 1);
  assert.equal(profile.progression.dailyTrainingCount, 0);

  // Unlock technique application once mastery/control/aptitude meet threshold
  profile.techniqueMastery = 40;
  profile.attributes.cursedControl = 40;
  profile.attributes.techniqueAptitude = 35;
  const unlocked = checkAndUnlockTechniqueApplications(profile);
  assert.ok(unlocked);
  assert.ok(profile.innateTechnique.discoveredApplications.length >= 2);

  // Advance simulation years -> transitions Childhood -> Adolescence -> Young Adulthood -> Adulthood -> Later Life
  advanceSimulationTime(profile, SIM_DAYS_PER_YEAR * 2); // age 14
  assert.equal(profile.lifetimeStage, 'Adolescence');
  advanceSimulationTime(profile, SIM_DAYS_PER_YEAR * 6); // age 20
  assert.equal(profile.lifetimeStage, 'Young Adulthood');
  advanceSimulationTime(profile, SIM_DAYS_PER_YEAR * 10); // age 30
  assert.equal(profile.lifetimeStage, 'Adulthood');
  advanceSimulationTime(profile, SIM_DAYS_PER_YEAR * 9); // age 39
  advanceSimulationTime(profile, SIM_DAYS_PER_YEAR * 9); // age 48
  advanceSimulationTime(profile, SIM_DAYS_PER_YEAR * 9); // age 57
  assert.equal(profile.lifetimeStage, 'Later Life');
});
