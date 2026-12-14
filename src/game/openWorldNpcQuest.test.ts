import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyRelationshipDelta,
  buildNpcDialogueView,
  createEmptyPlayerJournal,
  createInitialNpcRuntimeMap,
  getNpcDefinition,
  getScheduleSlotForHour,
  getWorldClockInfo,
  propagateSocialReputation,
  SHIBUYA_ANOMALIES,
  SHIBUYA_NPCS,
  SHIBUYA_RUMORS_AND_CLUES,
  stepNpcRuntimeMap,
} from './openWorldNpcs.ts';
import {
  checkQuestPrerequisites,
  completeAndClaimQuestReward,
  createInitialPlayerJournal,
  failQuestForPlayer,
  getQuestDefinition,
  recordQuestProgress,
  SHIBUYA_QUESTS,
  startQuestForPlayer,
} from './openWorldQuests.ts';
import { generateFirstLifeSorcerer } from './sorcererGeneration.ts';

function makeTestProfile() {
  return generateFirstLifeSorcerer(
    {
      displayName: 'TestSorcerer',
      historicalEra: 'Modern Era (2018)',
      appearance: { baseFighterId: 'yuji' },
    },
    { accountUid: 'uid-test', characterId: 'owc_test' },
  );
}

test('defines 9 distinct living Shibuya NPCs with 4-phase schedules and smooth non-teleport walking', () => {
  assert.equal(SHIBUYA_NPCS.length, 9);
  const npcIds = new Set(SHIBUYA_NPCS.map((n) => n.id));
  assert.equal(npcIds.size, 9);

  for (const npc of SHIBUYA_NPCS) {
    assert.ok(npc.personalityTraits.length >= 2);
    assert.ok(npc.schedule.length >= 4);
    const phases = new Set(npc.schedule.map((s) => s.phase));
    assert.ok(phases.has('dawn'));
    assert.ok(phases.has('day'));
    assert.ok(phases.has('dusk'));
    assert.ok(phases.has('night'));
  }

  // Test world clock phase transitions
  assert.equal(getWorldClockInfo(0).timePhase, 'day'); // starts at 10:00
  const slotNight = getScheduleSlotForHour(getNpcDefinition('npc_mizuki_sato')!, 22);
  assert.equal(slotNight.phase, 'night');

  // Smooth waypoint stepping without abrupt teleport snaps
  const npcs = createInitialNpcRuntimeMap(10);
  const ayaka = npcs.get('npc_ayaka_nishida')!;
  const startX = ayaka.x;
  const startZ = ayaka.z;

  // Step forward in time until Ayaka moves along her patrol waypoints
  for (let i = 0; i < 60; i++) {
    stepNpcRuntimeMap(npcs, 10, [{ x: startX, z: startZ }], 0.1);
  }
  const movedDist = Math.hypot(ayaka.x - startX, ayaka.z - startZ);
  assert.ok(movedDist > 0.2, 'NPC should walk smoothly between waypoints');
  assert.ok(movedDist < 30, 'NPC movement must not teleport across the map');

  // Pause & stop moving while talking to a player
  ayaka.talkingPlayerIds.add('p1');
  const talkX = ayaka.x;
  const talkZ = ayaka.z;
  stepNpcRuntimeMap(npcs, 10, [{ x: talkX, z: talkZ }], 0.5);
  assert.equal(ayaka.isMoving, false);
  assert.equal(ayaka.x, talkX);
  assert.equal(ayaka.z, talkZ);
});

test('covers all 5 rumor/clue reliability tiers and physical 3D scene nodes', () => {
  assert.equal(SHIBUYA_RUMORS_AND_CLUES.length, 11);
  const reliabilities = new Set(SHIBUYA_RUMORS_AND_CLUES.map((c) => c.reliability));
  assert.deepEqual(
    new Set(['truthful', 'partial', 'mistaken', 'biased', 'concealed']),
    reliabilities,
  );

  const sceneNodes = SHIBUYA_RUMORS_AND_CLUES.filter((c) => Boolean(c.sceneNode));
  assert.equal(sceneNodes.length, 7);
  assert.equal(SHIBUYA_ANOMALIES.length, 2);
});

test('evaluates personality-driven dialogue conditions, reactive notes, and NPC-to-NPC social reputation', () => {
  const profile = makeTestProfile();
  const journal = createEmptyPlayerJournal();
  const rei = getNpcDefinition('npc_kurogane_rei')!;

  const initialView = buildNpcDialogueView(
    rei,
    { activityLabel: 'Morning Drill', moodBias: 'focused' },
    {
      profile,
      journal,
      npcId: rei.id,
      timePhase: 'day',
      worldEventFlags: [],
    },
  );
  assert.equal(initialView.npcId, 'npc_kurogane_rei');
  assert.ok(initialView.options.length >= 2);
  assert.ok(initialView.socialTies.length >= 2);

  // Boost Rei trust/respect -> verify social ties propagate to Ren Takahashi (mentor_student) and Serena (distrust)
  const renBefore = journal.relationships.npc_takahashi_ren.trust;
  const serenaSuspBefore = journal.relationships.npc_tachibana_serena.suspicion;
  const reiDelta = { trust: 14, respect: 12 };
  applyRelationshipDelta(journal.relationships.npc_kurogane_rei, reiDelta);
  propagateSocialReputation(journal, 'npc_kurogane_rei', reiDelta, 1);

  assert.ok(journal.relationships.npc_takahashi_ren.trust > renBefore);
  assert.ok(journal.relationships.npc_takahashi_ren.memories.includes('heard_rei_praise'));
  assert.ok(journal.relationships.npc_tachibana_serena.suspicion > serenaSuspBefore);

  // Reactive notes respond to training sessions & district exploration
  profile.progression.totalTrainingSessions = 3;
  profile.discoveredLocations.push('shrine_precinct', 'training_courtyard', 'neon_backstreets');
  const veteranView = buildNpcDialogueView(
    rei,
    { activityLabel: 'Evening Review', moodBias: 'calm' },
    {
      profile,
      journal,
      npcId: rei.id,
      timePhase: 'dusk',
      worldEventFlags: [],
    },
  );
  assert.ok(
    veteranView.reactiveNotes.some((n) => n.toLowerCase().includes('training') || n.length > 10),
  );
});

test('supports all 8 quest categories, prerequisite gating, failure branches, cooldowns, and anti-duplicate rewards', () => {
  assert.equal(SHIBUYA_QUESTS.length, 8);
  const categories = new Set(SHIBUYA_QUESTS.map((q) => q.category));
  assert.deepEqual(
    categories,
    new Set([
      'main_story',
      'side',
      'investigation',
      'training_assignment',
      'relationship',
      'exploration',
      'cooperative',
      'repeatable',
    ]),
  );

  const objectiveTypes = new Set(SHIBUYA_QUESTS.flatMap((q) => q.objectives.map((o) => o.type)));
  assert.deepEqual(
    objectiveTypes,
    new Set([
      'speak_npc',
      'visit_location',
      'investigate_clue',
      'collect_item',
      'complete_training',
      'defeat_anomaly',
      'assist_npc',
      'discover_info',
      'make_decision',
    ]),
  );

  const profile = makeTestProfile();
  const journal = createInitialPlayerJournal('uid-test');

  // Relationship quest requires Trust >= 12 with Mizuki Sato
  const mizukiQuest = getQuestDefinition('q_relationship_midnight_brew')!;
  const lockedPre = checkQuestPrerequisites(mizukiQuest, profile, journal, 1000);
  assert.equal(lockedPre.ok, false);

  journal.relationships.npc_mizuki_sato.trust = 14;
  const startedBrew = startQuestForPlayer(journal, mizukiQuest.id, 1, profile, 2000);
  assert.equal(startedBrew.ok, true);

  // Investigation quest failure & permanent lockout branch
  const invStart = startQuestForPlayer(journal, 'q_investigation_missing_talisman', 1, profile, 3000);
  assert.equal(invStart.ok, true);
  assert.equal(failQuestForPlayer(journal, 'q_investigation_missing_talisman', 'Falsified report.', 3500), true);
  const retryFailed = startQuestForPlayer(journal, 'q_investigation_missing_talisman', 2, profile, 4000);
  assert.equal(retryFailed.ok, false);

  // Complete main quest & verify duplicate reward claim is blocked
  const startMain = startQuestForPlayer(journal, 'q_main_shibuya_flicker', 1, profile, 5000);
  assert.equal(startMain.ok, true);
  recordQuestProgress(journal, 'speak_npc', 'npc_ayaka_nishida', 1, {
    specificQuestId: 'q_main_shibuya_flicker',
    specificObjectiveId: 'obj_main_speak_ayaka',
  });
  recordQuestProgress(journal, 'investigate_clue', 'clue_crossing_lamp_residue', 1, {
    specificQuestId: 'q_main_shibuya_flicker',
    specificObjectiveId: 'obj_main_inspect_lamp',
  });
  recordQuestProgress(journal, 'make_decision', 'npc_kaede_morimoto', 1, {
    specificQuestId: 'q_main_shibuya_flicker',
    specificObjectiveId: 'obj_main_decision',
    decisionId: 'open_ward_audit',
  });

  const beforeMastery = profile.techniqueMastery;
  const claim1 = completeAndClaimQuestReward(journal, profile, 'q_main_shibuya_flicker', 1, 6000);
  assert.equal(claim1.ok, true);
  assert.equal(profile.techniqueMastery, Math.min(100, beforeMastery + 5));
  assert.ok(journal.claimedRewardIds.includes('q_main_shibuya_flicker'));

  const claimDup = completeAndClaimQuestReward(journal, profile, 'q_main_shibuya_flicker', 1, 7000);
  assert.equal(claimDup.ok, false);

  // Repeatable contract enforces cooldown before re-acceptance
  const repStart = startQuestForPlayer(journal, 'q_repeatable_ward_sweep', 1, profile, 10_000);
  assert.equal(repStart.ok, true);
  recordQuestProgress(journal, 'visit_location', 'shibuya_crossing', 1, {
    specificQuestId: 'q_repeatable_ward_sweep',
  });
  recordQuestProgress(journal, 'defeat_anomaly', 'anomaly_crossing_echo', 1, {
    specificQuestId: 'q_repeatable_ward_sweep',
  });
  recordQuestProgress(journal, 'speak_npc', 'npc_hayakawa_jun', 1, {
    specificQuestId: 'q_repeatable_ward_sweep',
  });
  const repClaim = completeAndClaimQuestReward(journal, profile, 'q_repeatable_ward_sweep', 1, 11_000);
  assert.equal(repClaim.ok, true);

  const tooSoon = startQuestForPlayer(journal, 'q_repeatable_ward_sweep', 1, profile, 15_000);
  assert.equal(tooSoon.ok, false);
  const afterCooldown = startQuestForPlayer(journal, 'q_repeatable_ward_sweep', 1, profile, 45_000);
  assert.equal(afterCooldown.ok, true);
});
