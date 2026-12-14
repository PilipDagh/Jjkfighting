import type {
  PlayerJournalState,
  PlayerQuestProgress,
  QuestDefinition,
  QuestObjectiveType,
} from '../shared/openWorldNpcQuestTypes.ts';
import type { PlayerSocietyState } from '../shared/openWorldSocietyTypes.ts';
import type { OpenWorldCharacterProfile } from '../shared/openWorldTypes.ts';
import {
  applyRelationshipDelta,
  createEmptyPlayerJournal,
  getNpcDefinition,
  propagateSocialReputation,
} from './openWorldNpcs.ts';
import { applyReputationChange } from './openWorldOrganizations.ts';
import { checkAndUnlockTechniqueApplications } from './sorcererProgression.ts';

export function createInitialPlayerJournal(_uid?: string | null): PlayerJournalState {
  return createEmptyPlayerJournal();
}

export const SHIBUYA_QUESTS: readonly QuestDefinition[] = [
  {
    id: 'q_main_shibuya_flicker',
    title: 'Echoes Beneath the Crossing',
    category: 'main_story',
    giverNpcId: 'npc_ayaka_nishida',
    summary:
      'Station attendant Ayaka noticed cold indigo sparks along Shibuya Scramble. Inspect the northern lamp residue and consult Barrier Specialist Kaede to decide how Shibuya responds.',
    cooperativeSupported: false,
    objectives: [
      {
        id: 'obj_main_speak_ayaka',
        stage: 1,
        type: 'speak_npc',
        description: 'Hear out Ayaka Nishida near Shibuya West Gate',
        targetId: 'npc_ayaka_nishida',
        requiredCount: 1,
        hintDistrictId: 'shibuya_crossing',
      },
      {
        id: 'obj_main_inspect_lamp',
        stage: 2,
        type: 'investigate_clue',
        description: 'Examine Scorched Crosswalk Lamp Residue north of the plaza',
        targetId: 'clue_crossing_lamp_residue',
        requiredCount: 1,
        hintDistrictId: 'shibuya_crossing',
      },
      {
        id: 'obj_main_decision',
        stage: 3,
        type: 'make_decision',
        description: 'Consult Kaede Morimoto at the Shrine and decide Shibuya’s response',
        targetId: 'npc_kaede_morimoto',
        requiredCount: 1,
        hintDistrictId: 'shrine_precinct',
      },
    ],
    reward: {
      summary: '+5 Mastery · +1 Cursed Remnant · +40 CE · Shibuya Ward Alignment',
      masteryXp: 5,
      cursedRemnants: 1,
      ceRestore: 40,
      relationshipBonuses: [
        { npcId: 'npc_ayaka_nishida', delta: { trust: 6, affinity: 6 }, addMemory: 'saved_station_block' },
      ],
    },
  },
  {
    id: 'q_investigation_missing_talisman',
    title: 'The Fractured Seal Ledger',
    category: 'investigation',
    giverNpcId: 'npc_hayakawa_jun',
    summary:
      'Class-2 sealing tags from Batch #409 vanished between the Containment Annex and Kabukicho. Gather physical clues, cross-examine conflicting witnesses, and present your deduction to Inspector Hayakawa.',
    cooperativeSupported: false,
    failureConditionSummary:
      'Attempting to falsify or bury the investigation report permanently fails and locks the Bureau case.',
    objectives: [
      {
        id: 'obj_inv_manifest',
        stage: 1,
        type: 'investigate_clue',
        description: 'Inspect the Altered Quartermaster Manifest inside the Containment Annex',
        targetId: 'clue_warehouse_manifest',
        requiredCount: 1,
        hintDistrictId: 'cursed_containment',
      },
      {
        id: 'obj_inv_sigil',
        stage: 1,
        type: 'investigate_clue',
        description: 'Trace the Backstreet Smuggler Chalk Sigil in Kabukicho',
        targetId: 'clue_alley_chalk_sigil',
        requiredCount: 1,
        hintDistrictId: 'neon_backstreets',
      },
      {
        id: 'obj_inv_interrogate',
        stage: 2,
        type: 'discover_info',
        description: 'Question Jin Kuroba, Serena Tachibana, or trusted Café sources',
        targetId: 'obj_inv_interrogate',
        requiredCount: 1,
        hintDistrictId: 'neon_backstreets',
      },
      {
        id: 'obj_inv_decision',
        stage: 3,
        type: 'make_decision',
        description: 'Deliver your final verdict on Batch #409 to Inspector Hayakawa',
        targetId: 'npc_hayakawa_jun',
        requiredCount: 1,
        hintDistrictId: 'shibuya_crossing',
      },
    ],
    reward: {
      summary: '+6 Mastery · +2 Cursed Remnants · Bureau Clearance Record',
      masteryXp: 6,
      cursedRemnants: 2,
    },
  },
  {
    id: 'q_training_iron_form',
    title: 'Iron Form & Flow',
    category: 'training_assignment',
    giverNpcId: 'npc_kurogane_rei',
    summary:
      'Instructor Rei Kurogane requires disciplined conditioning and an evaluation spar with apprentice Ren Takahashi before granting tactical endorsement.',
    cooperativeSupported: false,
    objectives: [
      {
        id: 'obj_train_cond',
        stage: 1,
        type: 'complete_training',
        description: 'Complete Physical Conditioning in the Training Dossier',
        targetId: 'physical_conditioning',
        requiredCount: 1,
        hintDistrictId: 'training_courtyard',
      },
      {
        id: 'obj_train_ce',
        stage: 1,
        type: 'complete_training',
        description: 'Complete CE Control Stabilization or Combat Sparring Drill',
        targetId: 'ce_or_combat_drill',
        requiredCount: 1,
        hintDistrictId: 'training_courtyard',
      },
      {
        id: 'obj_train_spar_ren',
        stage: 2,
        type: 'assist_npc',
        description: 'Complete a structured timing exchange with Ren Takahashi',
        targetId: 'npc_takahashi_ren',
        requiredCount: 1,
        hintDistrictId: 'training_courtyard',
      },
      {
        id: 'obj_train_report_rei',
        stage: 3,
        type: 'speak_npc',
        description: 'Report completion to Instructor Rei Kurogane',
        targetId: 'npc_kurogane_rei',
        requiredCount: 1,
        hintDistrictId: 'training_courtyard',
      },
    ],
    reward: {
      summary: '+7 Mastery · -20 Fatigue · Kurogane Endorsement',
      masteryXp: 7,
      fatigueRelief: 20,
    },
  },
  {
    id: 'q_relationship_midnight_brew',
    title: 'After-Hours Regular',
    category: 'relationship',
    giverNpcId: 'npc_mizuki_sato',
    summary:
      'Mizuki trusts you enough for a quiet personal favor: collect her hidden roasted yuzu-herb satchel from Kabukicho and slip it to Ayaka without drawing street chatter.',
    cooperativeSupported: false,
    prerequisites: {
      minNpcTrust: { npcId: 'npc_mizuki_sato', value: 12 },
    },
    objectives: [
      {
        id: 'obj_brew_collect',
        stage: 1,
        type: 'collect_item',
        description: 'Recover Roasted Yuzu-Herb Satchel behind Kabukicho alcove',
        targetId: 'item_yuzu_herb_satchel',
        requiredCount: 1,
        hintDistrictId: 'neon_backstreets',
      },
      {
        id: 'obj_brew_deliver_ayaka',
        stage: 2,
        type: 'assist_npc',
        description: 'Deliver the herbal satchel quietly to Ayaka Nishida',
        targetId: 'npc_ayaka_nishida',
        requiredCount: 1,
        hintDistrictId: 'shibuya_crossing',
      },
      {
        id: 'obj_brew_report',
        stage: 3,
        type: 'speak_npc',
        description: 'Return to Mizuki Sato inside Curse & Espresso',
        targetId: 'npc_mizuki_sato',
        requiredCount: 1,
        hintDistrictId: 'neon_backstreets',
      },
    ],
    reward: {
      summary: '+4 Mastery · -25 Fatigue · Mizuki’s Concealed Courier Note',
      masteryXp: 4,
      fatigueRelief: 25,
      unlockClueId: 'clue_mizuki_concealed_ledger',
    },
  },
  {
    id: 'q_exploration_ward_survey',
    title: 'Shibuya Barrier Cartography',
    category: 'exploration',
    giverNpcId: 'npc_kaede_morimoto',
    summary:
      'Survey the outer Shibuya perimeter by reaching the Shrine Precinct, Kabukicho Backstreets, and Containment Annex while logging the Shrine Terrace harmonic drift.',
    cooperativeSupported: true,
    objectives: [
      {
        id: 'obj_exp_shrine',
        stage: 1,
        type: 'visit_location',
        description: 'Reach Tokyo Jujutsu Shrine Precinct',
        targetId: 'shrine_precinct',
        requiredCount: 1,
        hintDistrictId: 'shrine_precinct',
      },
      {
        id: 'obj_exp_backstreets',
        stage: 1,
        type: 'visit_location',
        description: 'Reach Kabukicho Backstreets & Night Café',
        targetId: 'neon_backstreets',
        requiredCount: 1,
        hintDistrictId: 'neon_backstreets',
      },
      {
        id: 'obj_exp_containment',
        stage: 1,
        type: 'visit_location',
        description: 'Reach Containment Warehouse & Annex',
        targetId: 'cursed_containment',
        requiredCount: 1,
        hintDistrictId: 'cursed_containment',
      },
      {
        id: 'obj_exp_reading',
        stage: 2,
        type: 'investigate_clue',
        description: 'Record the Shrine Terrace Harmonic Drift reading',
        targetId: 'clue_shrine_ward_reading',
        requiredCount: 1,
        hintDistrictId: 'shrine_precinct',
      },
      {
        id: 'obj_exp_report_kaede',
        stage: 3,
        type: 'speak_npc',
        description: 'Submit readings to Kaede Morimoto',
        targetId: 'npc_kaede_morimoto',
        requiredCount: 1,
        hintDistrictId: 'shrine_precinct',
      },
    ],
    reward: {
      summary: '+5 Mastery · +1 Cursed Remnant · +50 CE',
      masteryXp: 5,
      cursedRemnants: 1,
      ceRestore: 50,
    },
  },
  {
    id: 'q_side_stray_echo',
    title: 'Listening to Petal Drift',
    category: 'side',
    giverNpcId: 'npc_kage_echos',
    summary:
      'An ancient boundary spirit named Hanabira lingers beside a buried Heian marker in Kabukicho. Read the stone and choose whether to harmonize or forcibly banish the phenomenon.',
    cooperativeSupported: false,
    objectives: [
      {
        id: 'obj_echo_speak',
        stage: 1,
        type: 'speak_npc',
        description: 'Converse with Hanabira ("Petal Drift") in Kabukicho',
        targetId: 'npc_kage_echos',
        requiredCount: 1,
        hintDistrictId: 'neon_backstreets',
      },
      {
        id: 'obj_echo_stone',
        stage: 2,
        type: 'investigate_clue',
        description: 'Read the Weathered Boundary Marker along the north alley',
        targetId: 'clue_ancient_boundary_stone',
        requiredCount: 1,
        hintDistrictId: 'neon_backstreets',
      },
      {
        id: 'obj_echo_decision',
        stage: 3,
        type: 'make_decision',
        description: 'Choose whether to harmonize or banish Hanabira',
        targetId: 'npc_kage_echos',
        requiredCount: 1,
        hintDistrictId: 'neon_backstreets',
      },
    ],
    reward: {
      summary: '+5 Mastery · +2 Cursed Remnants · Permanent Boundary Alignment',
      masteryXp: 5,
      cursedRemnants: 2,
    },
  },
  {
    id: 'q_coop_containment_breach',
    title: 'Joint Operation: Hangar Anomaly',
    category: 'cooperative',
    giverNpcId: 'npc_tachibana_serena',
    summary:
      'A Grade-2 cursed surge is condensing inside the east Containment Hangar. Coordinate in a Co-op Group (or brave it carefully) to scan the core, suppress the anomaly together, and report back to Serena.',
    cooperativeSupported: true,
    objectives: [
      {
        id: 'obj_coop_visit_hangar',
        stage: 1,
        type: 'visit_location',
        description: 'Enter the Containment Warehouse & Annex',
        targetId: 'cursed_containment',
        requiredCount: 1,
        hintDistrictId: 'cursed_containment',
      },
      {
        id: 'obj_coop_scan_core',
        stage: 2,
        type: 'investigate_clue',
        description: 'Scan the Containment Anomaly Resonance Core',
        targetId: 'clue_hangar_anomaly_core',
        requiredCount: 1,
        hintDistrictId: 'cursed_containment',
      },
      {
        id: 'obj_coop_suppress',
        stage: 3,
        type: 'defeat_anomaly',
        description: 'Suppress the Grade-2 Containment Surge (Co-op Synced)',
        targetId: 'anomaly_hangar_surge',
        requiredCount: 1,
        hintDistrictId: 'cursed_containment',
      },
      {
        id: 'obj_coop_report_serena',
        stage: 4,
        type: 'speak_npc',
        description: 'Report containment stabilization to Serena Tachibana',
        targetId: 'npc_tachibana_serena',
        requiredCount: 1,
        hintDistrictId: 'cursed_containment',
      },
    ],
    reward: {
      summary: '+8 Mastery · +3 Cursed Remnants · +60 CE · Joint Citation',
      masteryXp: 8,
      cursedRemnants: 3,
      ceRestore: 60,
    },
  },
  {
    id: 'q_repeatable_ward_sweep',
    title: 'Nightly Ward Sweep',
    category: 'repeatable',
    giverNpcId: 'npc_hayakawa_jun',
    summary:
      'Repeatable patrol contract: disperse the Stray Veil Echo south of Shibuya Crossing and log your clearance with Inspector Hayakawa.',
    cooperativeSupported: true,
    repeatableCooldownSec: 25,
    objectives: [
      {
        id: 'obj_sweep_visit',
        stage: 1,
        type: 'visit_location',
        description: 'Patrol Shibuya Scramble Crossing',
        targetId: 'shibuya_crossing',
        requiredCount: 1,
        hintDistrictId: 'shibuya_crossing',
      },
      {
        id: 'obj_sweep_anomaly',
        stage: 2,
        type: 'defeat_anomaly',
        description: 'Disperse the Stray Veil Echo near South Plaza',
        targetId: 'anomaly_crossing_echo',
        requiredCount: 1,
        hintDistrictId: 'shibuya_crossing',
      },
      {
        id: 'obj_sweep_report',
        stage: 3,
        type: 'speak_npc',
        description: 'Confirm patrol clear with Inspector Hayakawa',
        targetId: 'npc_hayakawa_jun',
        requiredCount: 1,
        hintDistrictId: 'shibuya_crossing',
      },
    ],
    reward: {
      summary: '+3 Mastery · +1 Cursed Remnant · +25 CE',
      masteryXp: 3,
      cursedRemnants: 1,
      ceRestore: 25,
    },
  },
];

export function getQuestDefinition(questId: string): QuestDefinition | undefined {
  return SHIBUYA_QUESTS.find((q) => q.id === questId);
}

export function checkQuestPrerequisites(
  quest: QuestDefinition,
  profile: OpenWorldCharacterProfile,
  journal: PlayerJournalState,
  nowMs = Date.now(),
): { ok: boolean; reason?: string } {
  const existing = journal.quests[quest.id];
  if (existing) {
    if (existing.status === 'active') {
      return { ok: false, reason: 'Quest is already active.' };
    }
    if (existing.status === 'locked' || existing.status === 'failed') {
      return { ok: false, reason: existing.failureReason ?? 'This path is currently locked.' };
    }
    if (existing.status === 'completed') {
      if (quest.category !== 'repeatable') {
        return { ok: false, reason: 'Quest already completed.' };
      }
      const cdMs = (quest.repeatableCooldownSec ?? 25) * 1000;
      const lastMs = existing.lastRepeatableAtMs ?? 0;
      if (nowMs - lastMs < cdMs) {
        const remSec = Math.ceil((cdMs - (nowMs - lastMs)) / 1000);
        return { ok: false, reason: `Repeatable contract cools down in ${remSec}s.` };
      }
    }
  }

  const pre = quest.prerequisites;
  if (!pre) return { ok: true };

  if (pre.minLevelMastery !== undefined && profile.techniqueMastery < pre.minLevelMastery) {
    return { ok: false, reason: `Requires Technique Mastery ${pre.minLevelMastery}.` };
  }
  if (pre.minTrainingSessions !== undefined && profile.progression.totalTrainingSessions < pre.minTrainingSessions) {
    return { ok: false, reason: `Requires ${pre.minTrainingSessions} training sessions.` };
  }
  for (const reqQ of pre.completedQuests ?? []) {
    if (journal.quests[reqQ]?.status !== 'completed') {
      return { ok: false, reason: `Requires completing ${getQuestDefinition(reqQ)?.title ?? reqQ}.` };
    }
  }
  if (pre.minNpcTrust) {
    const rel = journal.relationships[pre.minNpcTrust.npcId];
    if ((rel?.trust ?? 0) < pre.minNpcTrust.value) {
      const npcName = getNpcDefinition(pre.minNpcTrust.npcId)?.name ?? pre.minNpcTrust.npcId;
      return { ok: false, reason: `Requires Trust ${pre.minNpcTrust.value}+ with ${npcName}.` };
    }
  }
  if (pre.minNpcRespect) {
    const rel = journal.relationships[pre.minNpcRespect.npcId];
    if ((rel?.respect ?? 0) < pre.minNpcRespect.value) {
      const npcName = getNpcDefinition(pre.minNpcRespect.npcId)?.name ?? pre.minNpcRespect.npcId;
      return { ok: false, reason: `Requires Respect ${pre.minNpcRespect.value}+ with ${npcName}.` };
    }
  }
  for (const rm of pre.requiredMemories ?? []) {
    if (!journal.relationships[rm.npcId]?.memories.includes(rm.memory)) {
      return { ok: false, reason: 'Prerequisite interaction memory not yet earned.' };
    }
  }
  for (const f of pre.forbiddenFlags ?? []) {
    if (journal.playerFlags.includes(f)) {
      return { ok: false, reason: 'Blocked by prior decision.' };
    }
  }
  return { ok: true };
}

export function startQuestForPlayer(
  journal: PlayerJournalState,
  questId: string,
  worldDay: number,
  profile: OpenWorldCharacterProfile,
  nowMs = Date.now(),
): { ok: boolean; reason?: string; progress?: PlayerQuestProgress } {
  const def = getQuestDefinition(questId);
  if (!def) return { ok: false, reason: 'Unknown quest.' };

  const pre = checkQuestPrerequisites(def, profile, journal, nowMs);
  if (!pre.ok) return { ok: false, reason: pre.reason };

  const prevCount = journal.quests[questId]?.repeatCount ?? 0;
  const objectiveProgress: Record<string, number> = {};
  for (const obj of def.objectives) {
    objectiveProgress[obj.id] = 0;
  }

  // Auto-satisfy already-discovered district visits or existing clues on acceptance so exploration feels responsive
  for (const obj of def.objectives) {
    if (obj.type === 'visit_location' && profile.discoveredLocations.includes(obj.targetId)) {
      objectiveProgress[obj.id] = obj.requiredCount;
    } else if (obj.type === 'investigate_clue' && journal.discoveredClues.includes(obj.targetId)) {
      objectiveProgress[obj.id] = obj.requiredCount;
    }
  }

  const progress: PlayerQuestProgress = {
    questId,
    status: 'active',
    objectiveProgress,
    chosenDecisions: {},
    acceptedAtDay: worldDay,
    repeatCount: prevCount,
    rewardClaimed: false,
  };
  journal.quests[questId] = progress;
  journal.updatedAtMs = nowMs;
  return { ok: true, progress };
}

export function areAllObjectivesComplete(def: QuestDefinition, progress: PlayerQuestProgress): boolean {
  for (const obj of def.objectives) {
    if (obj.optional) continue;
    if ((progress.objectiveProgress[obj.id] ?? 0) < obj.requiredCount) {
      return false;
    }
  }
  return true;
}

export function recordQuestProgress(
  journal: PlayerJournalState,
  type: QuestObjectiveType,
  targetId: string,
  amount = 1,
  options?: { specificQuestId?: string; specificObjectiveId?: string; decisionId?: string; nowMs?: number },
): string[] {
  const updatedQuestIds: string[] = [];
  const nowMs = options?.nowMs ?? Date.now();

  for (const def of SHIBUYA_QUESTS) {
    if (options?.specificQuestId && def.id !== options.specificQuestId) continue;
    const prog = journal.quests[def.id];
    if (!prog || prog.status !== 'active') continue;

    let changed = false;
    for (const obj of def.objectives) {
      if (options?.specificObjectiveId && obj.id !== options.specificObjectiveId) continue;
      if (obj.type !== type) continue;

      const matchesTarget =
        obj.targetId === targetId ||
        (obj.targetId === 'ce_or_combat_drill' &&
          (targetId === 'ce_control_drill' || targetId === 'combat_simulation'));

      if (!matchesTarget) continue;
      const cur = prog.objectiveProgress[obj.id] ?? 0;
      if (cur < obj.requiredCount) {
        prog.objectiveProgress[obj.id] = Math.min(obj.requiredCount, cur + amount);
        changed = true;
      }
      if (options?.decisionId) {
        prog.chosenDecisions[obj.id] = options.decisionId;
      }
    }

    if (changed) {
      updatedQuestIds.push(def.id);
      journal.updatedAtMs = nowMs;
    }
  }

  return updatedQuestIds;
}

export function failQuestForPlayer(
  journal: PlayerJournalState,
  questId: string,
  reason: string,
  nowMs = Date.now(),
): boolean {
  const prog = journal.quests[questId];
  if (!prog || prog.status !== 'active') return false;
  prog.status = 'failed';
  prog.failureReason = reason;
  prog.rewardClaimed = false;
  journal.updatedAtMs = nowMs;
  return true;
}

export function completeAndClaimQuestReward(
  journal: PlayerJournalState,
  profile: OpenWorldCharacterProfile,
  questId: string,
  worldDay: number,
  nowMs = Date.now(),
  playerSociety?: PlayerSocietyState,
): { ok: boolean; reason?: string; rewardSummary?: string; unlockedApp?: string } {
  const def = getQuestDefinition(questId);
  if (!def) return { ok: false, reason: 'Unknown quest.' };

  const prog = journal.quests[questId];
  if (!prog) return { ok: false, reason: 'Quest has not been accepted.' };
  if (prog.status === 'failed' || prog.status === 'locked') {
    return { ok: false, reason: prog.failureReason ?? 'Quest failed or locked.' };
  }
  if (prog.status === 'completed' && prog.rewardClaimed) {
    return { ok: false, reason: 'Reward already claimed for this completion.' };
  }

  const claimKey = def.category === 'repeatable' ? `${questId}#${prog.repeatCount + 1}` : questId;
  if (journal.claimedRewardIds.includes(claimKey)) {
    return { ok: false, reason: 'Duplicate reward claim blocked.' };
  }

  if (!areAllObjectivesComplete(def, prog)) {
    return { ok: false, reason: 'Not all required objectives are complete.' };
  }

  prog.status = 'completed';
  prog.completedAtDay = worldDay;
  prog.rewardClaimed = true;
  prog.repeatCount += 1;
  if (def.category === 'repeatable') {
    prog.lastRepeatableAtMs = nowMs;
  }
  journal.claimedRewardIds.push(claimKey);
  if (journal.claimedRewardIds.length > 64) {
    journal.claimedRewardIds.splice(0, journal.claimedRewardIds.length - 64);
  }
  journal.updatedAtMs = nowMs;

  // Apply authoritative profile rewards
  const r = def.reward;
  if (r.masteryXp) {
    profile.techniqueMastery = Math.min(100, profile.techniqueMastery + r.masteryXp);
    profile.innateTechnique.masteryRank = Math.max(1, Math.floor(profile.techniqueMastery / 20) + 1);
  }
  if (r.cursedRemnants) {
    profile.cursedRemnants = Math.min(999, profile.cursedRemnants + r.cursedRemnants);
  }
  if (r.ceRestore && profile.innateTechnique.usesCursedEnergy) {
    profile.cursedEnergy.current = Math.min(
      profile.cursedEnergy.max,
      profile.cursedEnergy.current + r.ceRestore,
    );
  }
  if (r.fatigueRelief) {
    profile.progression.fatigue = Math.max(0, profile.progression.fatigue - r.fatigueRelief);
  }
  if (r.unlockClueId && !journal.discoveredClues.includes(r.unlockClueId)) {
    journal.discoveredClues.push(r.unlockClueId);
  }
  for (const rb of r.relationshipBonuses ?? []) {
    const npcDef = getNpcDefinition(rb.npcId);
    if (!npcDef) continue;
    const rel = journal.relationships[rb.npcId];
    if (rel) {
      applyRelationshipDelta(rel, rb.delta);
      if (rb.addMemory && !rel.memories.includes(rb.addMemory) && rel.memories.length < 24) {
        rel.memories.push(rb.addMemory);
      }
      propagateSocialReputation(journal, rb.npcId, rb.delta, worldDay);
    }
  }

  if (playerSociety) {
    const questRepMap: Record<string, Parameters<typeof applyReputationChange>[1]> = {
      q_main_shibuya_flicker: {
        publicReputation: 8,
        sorcererReputation: 6,
        professionalCredibility: 5,
        trustworthiness: 4,
        orgStanding: { org_jujutsu_tech: 8, org_curse_espresso: 6 },
      },
      q_investigation_missing_talisman: {
        publicReputation: 4,
        professionalCredibility: 10,
        politicalInfluence: 4,
        trustworthiness: 6,
        orgStanding: { org_siib: 12, org_ash_market: -8 },
      },
      q_training_iron_form: {
        sorcererReputation: 8,
        professionalCredibility: 6,
        orgStanding: { org_jujutsu_tech: 10 },
      },
      q_relationship_midnight_brew: {
        publicReputation: 6,
        trustworthiness: 8,
        orgStanding: { org_curse_espresso: 10 },
      },
      q_exploration_ward_survey: {
        sorcererReputation: 6,
        professionalCredibility: 5,
        orgStanding: { org_kamo_clan: 8, org_jujutsu_tech: 6 },
        clanRecognition: { clan_kamo: 6 },
      },
      q_side_stray_echo: {
        sorcererReputation: 6,
        politicalInfluence: 3,
        orgStanding: { org_pale_veil_sect: 4, org_kamo_clan: 4 },
      },
      q_coop_containment_breach: {
        publicReputation: 7,
        sorcererReputation: 10,
        professionalCredibility: 8,
        orgStanding: { org_siib: 10, org_jujutsu_tech: 8 },
      },
      q_repeatable_ward_sweep: {
        publicReputation: 3,
        sorcererReputation: 3,
        professionalCredibility: 2,
        orgStanding: { org_siib: 4, org_independent_union: 3 },
      },
    };
    const delta = questRepMap[questId] ?? { sorcererReputation: 3, professionalCredibility: 2 };
    applyReputationChange(playerSociety.reputation, delta);
    playerSociety.yen = Math.min(10_000_000, playerSociety.yen + (def.category === 'repeatable' ? 450 : 900));
    for (const [orgId, mem] of Object.entries(playerSociety.memberships)) {
      mem.standing = playerSociety.reputation.organizationalStanding[orgId] ?? mem.standing;
    }
    playerSociety.updatedAtMs = nowMs;
  }

  const unlockedApp = checkAndUnlockTechniqueApplications(profile);
  const lifeLine = `Completed quest: ${def.title}`;
  if (profile.progression.lifeEvents[profile.progression.lifeEvents.length - 1] !== lifeLine) {
    profile.progression.lifeEvents.push(lifeLine);
    if (profile.progression.lifeEvents.length > 24) {
      profile.progression.lifeEvents.splice(0, profile.progression.lifeEvents.length - 24);
    }
  }

  return {
    ok: true,
    rewardSummary: r.summary,
    unlockedApp,
  };
}
