import {
  type DialogueCondition,
  type DialogueConsequence,
  type DialogueNodeDef,
  type NetNpcSnapshot,
  type NpcDefinition,
  type NpcMood,
  type NpcScheduleSlot,
  type OpenWorldAnomalyDef,
  type OpenWorldDialogueView,
  type PlayerJournalState,
  type PlayerNpcRelationship,
  type RelationshipDelta,
  type RumorClueDef,
  type TimeOfDayPhase,
} from '../shared/openWorldNpcQuestTypes.ts';
import type { GlobalWorldSocietyState, PlayerSocietyState } from '../shared/openWorldSocietyTypes.ts';
import type { OpenWorldCharacterProfile } from '../shared/openWorldTypes.ts';
import { getOpenWorldGroundHeight } from '../shared/openWorldTypes.ts';

export const WORLD_SECONDS_PER_DAY = 240; // 4 real minutes = 24h Shibuya cycle
export const INITIAL_WORLD_HOUR = 10.0; // Starts at 10:00 Day phase

export function getWorldClockInfo(worldClockSec: number): {
  worldHour: number;
  timePhase: TimeOfDayPhase;
  worldDay: number;
} {
  const startOffsetSec = (INITIAL_WORLD_HOUR / 24) * WORLD_SECONDS_PER_DAY;
  const totalSec = Math.max(0, worldClockSec) + startOffsetSec;
  const dayFloat = totalSec / WORLD_SECONDS_PER_DAY;
  const worldDay = Math.floor(dayFloat) + 1;
  const worldHour = (dayFloat - Math.floor(dayFloat)) * 24;

  let timePhase: TimeOfDayPhase = 'night';
  if (worldHour >= 5 && worldHour < 8) timePhase = 'dawn';
  else if (worldHour >= 8 && worldHour < 16.5) timePhase = 'day';
  else if (worldHour >= 16.5 && worldHour < 20) timePhase = 'dusk';
  else timePhase = 'night';

  return {
    worldHour: Number(worldHour.toFixed(2)),
    timePhase,
    worldDay,
  };
}

export const SHIBUYA_RUMORS_AND_CLUES: readonly RumorClueDef[] = [
  {
    id: 'clue_crossing_lamp_residue',
    title: 'Scorched Crosswalk Lamp Residue',
    summary:
      'Thin indigo residue clings to the northern Shibuya junction lamp—far finer than a street curse, resembling a sliced barrier thread.',
    districtId: 'shibuya_crossing',
    reliability: 'truthful',
    questId: 'q_main_shibuya_flicker',
    sceneNode: {
      x: -5.5,
      y: 0,
      z: -6.5,
      radius: 3.4,
      label: 'Examine Lamp Residue',
      color: '#38bdf8',
    },
  },
  {
    id: 'clue_station_mistaken_shadow',
    title: 'Rumored "Grade-1 Hound" at Station Steps',
    summary:
      'Ayaka swore a hulking shadow-curse stalked the west gate, though closer inspection suggests an off-register talisman projection rather than a live Special-Grade.',
    sourceNpcId: 'npc_ayaka_nishida',
    districtId: 'shibuya_crossing',
    reliability: 'mistaken',
    questId: 'q_main_shibuya_flicker',
  },
  {
    id: 'clue_warehouse_manifest',
    title: 'Altered Quartermaster Manifest',
    summary:
      'Three Class-2 sealing tags logged out of the Containment Annex carry Serena’s stamp, yet the ink dried hours before her shift began.',
    districtId: 'cursed_containment',
    reliability: 'truthful',
    questId: 'q_investigation_missing_talisman',
    sceneNode: {
      x: 31.5,
      y: 0,
      z: 36.5,
      radius: 3.4,
      label: 'Inspect Freight Manifest',
      color: '#10b981',
    },
  },
  {
    id: 'clue_alley_chalk_sigil',
    title: 'Backstreet Smuggler Chalk Sigil',
    summary:
      'A faded transfer glyph etched behind Kabukicho crates matches independent fixer drop-codes—incomplete without its buyer counter-sign.',
    districtId: 'neon_backstreets',
    reliability: 'partial',
    questId: 'q_investigation_missing_talisman',
    sceneNode: {
      x: -50.5,
      y: 0,
      z: 38.0,
      radius: 3.4,
      label: 'Trace Alley Chalk Sigil',
      color: '#a855f7',
    },
  },
  {
    id: 'clue_jin_biased_tip',
    title: 'Jin’s Tip About HQ Kickbacks',
    summary:
      'Jin claims Jujutsu Logistics sells excess ward seals on the quiet; partially self-serving, deflecting scrutiny away from local middlemen.',
    sourceNpcId: 'npc_kuroba_jin',
    districtId: 'neon_backstreets',
    reliability: 'biased',
    questId: 'q_investigation_missing_talisman',
  },
  {
    id: 'clue_hayakawa_archive_note',
    title: 'Bureau Seal Serial Mismatch',
    summary:
      'Inspector Hayakawa cross-checked serial batch #409: only someone with Courtyard clearance could swap wax stamps without tripping alarms.',
    sourceNpcId: 'npc_hayakawa_jun',
    districtId: 'shibuya_crossing',
    reliability: 'truthful',
    questId: 'q_investigation_missing_talisman',
  },
  {
    id: 'clue_shrine_ward_reading',
    title: 'Shrine Terrace Harmonic Drift',
    summary:
      'The Torii ridge resonates unevenly at dusk; an old boundary spirit sits near the backstreets, tugging loose ward threads.',
    districtId: 'shrine_precinct',
    reliability: 'truthful',
    questId: 'q_exploration_ward_survey',
    sceneNode: {
      x: 38.5,
      y: 1.0,
      z: -42.5,
      radius: 3.5,
      label: 'Record Shrine Ward Reading',
      color: '#ef4444',
    },
  },
  {
    id: 'clue_ancient_boundary_stone',
    title: 'Weathered Boundary Marker',
    summary:
      'Beneath modern Kabukicho asphalt lies a Heian-era boundary stone still humming with faint memorial vows.',
    districtId: 'neon_backstreets',
    reliability: 'truthful',
    questId: 'q_side_stray_echo',
    sceneNode: {
      x: -51.5,
      y: 0,
      z: 27.5,
      radius: 3.4,
      label: 'Read Boundary Marker',
      color: '#c084fc',
    },
  },
  {
    id: 'clue_mizuki_concealed_ledger',
    title: 'Mizuki’s Hidden Courier Note',
    summary:
      'Shared only with regulars Mizuki trusts: a masked courier with a Quartermaster lapel left three damp ward cases behind the café dumpster.',
    sourceNpcId: 'npc_mizuki_sato',
    districtId: 'neon_backstreets',
    reliability: 'concealed',
    questId: 'q_investigation_missing_talisman',
  },
  {
    id: 'clue_hangar_anomaly_core',
    title: 'Containment Anomaly Resonance Core',
    summary:
      'Pressurized cursed mist pooling inside the east hangar bay feeds on unsealed talisman fragments—requires coordinated suppression.',
    districtId: 'cursed_containment',
    reliability: 'truthful',
    questId: 'q_coop_containment_breach',
    sceneNode: {
      x: 37.5,
      y: 0,
      z: 33.5,
      radius: 3.6,
      label: 'Scan Anomaly Resonance',
      color: '#34d399',
    },
  },
  {
    id: 'clue_yuzu_satchel_collected',
    title: 'Roasted Yuzu-Herb Satchel',
    summary:
      'A warm cedar-scented herbal satchel Mizuki stashed near the Kabukicho alcove for Ayaka’s late shift.',
    districtId: 'neon_backstreets',
    reliability: 'truthful',
    questId: 'q_relationship_midnight_brew',
    sceneNode: {
      x: -48.5,
      y: 0,
      z: 51.5,
      radius: 3.4,
      label: 'Collect Yuzu-Herb Satchel',
      color: '#ec4899',
    },
  },
];

export const SHIBUYA_ANOMALIES: readonly OpenWorldAnomalyDef[] = [
  {
    id: 'anomaly_crossing_echo',
    name: 'Stray Veil Echo (Crossing South)',
    districtId: 'shibuya_crossing',
    x: 8.5,
    y: 0,
    z: 28.0,
    radius: 4.5,
    maxIntegrity: 100,
    color: '#ef4444',
    questId: 'q_repeatable_ward_sweep',
    objectiveId: 'obj_sweep_anomaly',
    recommendedGroupSize: 1,
  },
  {
    id: 'anomaly_hangar_surge',
    name: 'Grade-2 Containment Surge',
    districtId: 'cursed_containment',
    x: 46.5,
    y: 0,
    z: 34.5,
    radius: 5.0,
    maxIntegrity: 180,
    color: '#10b981',
    questId: 'q_coop_containment_breach',
    objectiveId: 'obj_coop_suppress',
    recommendedGroupSize: 2,
  },
];

export const SHIBUYA_NPCS: readonly NpcDefinition[] = [
  {
    id: 'npc_kurogane_rei',
    name: 'Rei Kurogane',
    title: 'Field Conditioning & Barrier Instructor',
    category: 'instructor',
    age: 34,
    faction: 'Tokyo Jujutsu High — Field Detachment',
    homeDistrictId: 'training_courtyard',
    background:
      'Former frontline Grade 1 sorcerer who now drills apprentices in Shibuya’s timber courtyard after losing half a squad to sloppy barrier discipline.',
    personalityTraits: ['Disciplined', 'Blunt', 'Observant', 'Protective'],
    goals: [
      'Forge reliable sorcerers who survive real cursed encounters',
      'Monitor apprentice Ren Takahashi’s volatile output',
    ],
    appearance: {
      baseFighterId: 'nanami',
      outfitColor: '#1e293b',
      primaryColor: '#f59e0b',
      accentColor: '#fbbf24',
      hairColor: '#94a3b8',
      accessoryType: 'glasses',
      weaponType: 'katana',
    },
    initialRelationship: { trust: 5, familiarity: 0, respect: 0, affinity: 0, suspicion: 10, hostility: 0 },
    schedule: [
      {
        id: 'rei_dawn',
        phase: 'dawn',
        startHour: 5,
        endHour: 8,
        districtId: 'shrine_precinct',
        activityLabel: 'Dawn purification walk near Shrine',
        moodBias: 'calm',
        waypoints: [
          { x: 37.5, y: 0, z: -24.5, facingYaw: 0.4 },
          { x: 44.0, y: 1.0, z: -41.0, facingYaw: 3.14 },
        ],
      },
      {
        id: 'rei_day',
        phase: 'day',
        startHour: 8,
        endHour: 16.5,
        districtId: 'training_courtyard',
        activityLabel: 'Supervising Courtyard strike drills',
        moodBias: 'focused',
        waypoints: [
          { x: -34.5, y: 0, z: -38.0, facingYaw: 2.1 },
          { x: -42.5, y: 0, z: -42.5, facingYaw: 0.8 },
        ],
      },
      {
        id: 'rei_dusk',
        phase: 'dusk',
        startHour: 16.5,
        endHour: 20,
        districtId: 'training_courtyard',
        activityLabel: 'Reviewing assignment board telemetry',
        moodBias: 'focused',
        waypoints: [{ x: -30.5, y: 0, z: -31.5, facingYaw: -0.7 }],
      },
      {
        id: 'rei_night',
        phase: 'night',
        startHour: 20,
        endHour: 5,
        districtId: 'neon_backstreets',
        activityLabel: 'Evening tea inside Curse & Espresso',
        moodBias: 'calm',
        waypoints: [{ x: -26.5, y: 0, z: 26.5, facingYaw: -1.8 }],
      },
    ],
    socialTies: [
      {
        targetNpcId: 'npc_takahashi_ren',
        kind: 'mentor_student',
        summary: 'Trains Ren daily; impatient with Ren’s shortcuts but fiercely defensive of him.',
        reputationShare: 0.35,
      },
      {
        targetNpcId: 'npc_kaede_morimoto',
        kind: 'colleague',
        summary: 'Respects Kaede’s barrier instincts above Headquarters paperwork.',
        reputationShare: 0.25,
      },
      {
        targetNpcId: 'npc_tachibana_serena',
        kind: 'distrust',
        summary: 'Clashes with Quartermaster bureaucracy over delayed field seals.',
        reputationShare: -0.15,
      },
    ],
    knownRumorIds: ['clue_shrine_ward_reading'],
    entryNodes: [
      {
        nodeId: 'rei_quest_complete',
        priority: 30,
        condition: { requiredQuestsActive: ['q_training_iron_form'], requiredMemories: ['rei_drill_assigned'] },
      },
      {
        nodeId: 'rei_regular',
        priority: 15,
        condition: { minFamiliarity: 5 },
      },
      {
        nodeId: 'rei_intro',
        priority: 1,
      },
    ],
    nodes: {
      rei_intro: {
        id: 'rei_intro',
        speakerMood: 'focused',
        text: 'Keep your shoulders level and your cursed energy behind your ribs, not leaking off your sleeves. Another unverified vessel wandered into Shibuya—or are you here to actually put in work?',
        reactiveNotes: [
          {
            condition: { minTrainingSessions: 3 },
            text: 'Your footing says you have already put hours on the strike posts. Good. That saves us ten minutes of lecture.',
          },
          {
            condition: { requiredMemories: ['heard_kaede_praise'] },
            text: 'Kaede sent word from the Shrine ridge that you carry yourself without panic.',
          },
        ],
        options: [
          {
            id: 'rei_opt_ask_drill',
            label: 'Assign me a formal conditioning & sparring evaluation.',
            toneTag: 'Discipline',
            nextNodeId: 'rei_assign_drill',
            condition: { requiredQuestsNotStarted: ['q_training_iron_form'] },
            consequence: {
              relationshipDelta: { respect: 4, familiarity: 4 },
              addMemories: ['rei_drill_assigned'],
              startQuestId: 'q_training_iron_form',
            },
          },
          {
            id: 'rei_opt_ask_ren',
            label: 'Ask about Ren Takahashi’s mood in the courtyard.',
            toneTag: 'Curiosity',
            nextNodeId: 'rei_about_ren',
            consequence: {
              relationshipDelta: { familiarity: 2 },
            },
          },
          {
            id: 'rei_opt_leave',
            label: 'Back to the posts.',
            nextNodeId: null,
          },
        ],
      },
      rei_regular: {
        id: 'rei_regular',
        speakerMood: 'calm',
        text: 'Shibuya feels steady on the surface tonight, which usually means someone hid a leak under the pavement. What do you need from me?',
        reactiveNotes: [
          {
            condition: { minRespect: 20 },
            text: 'You’ve earned real standing here. When you speak, I listen.',
          },
        ],
        options: [
          {
            id: 'rei_opt_assign_late',
            label: 'Take on the Iron Form & Flow conditioning trial.',
            toneTag: 'Training',
            nextNodeId: 'rei_assign_drill',
            condition: { requiredQuestsNotStarted: ['q_training_iron_form'] },
            consequence: {
              relationshipDelta: { respect: 4, familiarity: 3 },
              addMemories: ['rei_drill_assigned'],
              startQuestId: 'q_training_iron_form',
            },
          },
          {
            id: 'rei_opt_ask_hangar',
            label: 'Ask what he knows about the Containment Annex.',
            toneTag: 'Intel',
            nextNodeId: 'rei_hangar_view',
            consequence: { relationshipDelta: { familiarity: 2 } },
          },
          {
            id: 'rei_opt_bye_reg',
            label: 'Stay sharp, Instructor.',
            nextNodeId: null,
          },
        ],
      },
      rei_quest_complete: {
        id: 'rei_quest_complete',
        speakerMood: 'focused',
        text: 'Let’s see if your body remembers what we talked about. Have you finished your drills and checked in with Ren yet?',
        options: [
          {
            id: 'rei_opt_turnin',
            label: 'Report completion of the Iron Form evaluation.',
            toneTag: 'Report',
            nextNodeId: 'rei_turnin_done',
            consequence: {
              advanceQuestAction: { questId: 'q_training_iron_form', objectiveId: 'obj_train_report_rei' },
              relationshipDelta: { trust: 8, respect: 12, familiarity: 6 },
              addMemories: ['rei_respects_work_ethic'],
            },
          },
          {
            id: 'rei_opt_still_working',
            label: 'Still finishing the drills.',
            nextNodeId: null,
          },
        ],
      },
      rei_assign_drill: {
        id: 'rei_assign_drill',
        speakerMood: 'focused',
        text: 'Run Physical Conditioning and CE Control Stabilization until your breath stays even, then test your form with Ren across the yard. Come back when your knuckles aren’t shaking.',
        options: [{ id: 'rei_ok', label: 'Understood.', nextNodeId: null }],
      },
      rei_about_ren: {
        id: 'rei_about_ren',
        speakerMood: 'guarded',
        text: 'Ren acts prickly because three seniors washed out of his intake class. Don’t baby him, and don’t condescend. Earn his respect in practice.',
        options: [{ id: 'rei_ren_ack', label: 'Fair advice.', nextNodeId: null }],
      },
      rei_hangar_view: {
        id: 'rei_hangar_view',
        speakerMood: 'suspicious',
        text: 'Quartermaster Tachibana swears the warehouse locks never fail. Funny how three Class-2 wards still vanished between inspections. Watch the east bay if you go there.',
        options: [{ id: 'rei_hangar_ack', label: 'I’ll keep an eye out.', nextNodeId: null }],
      },
      rei_turnin_done: {
        id: 'rei_turnin_done',
        speakerMood: 'warm',
        text: 'Clean posture. Fewer wasted movements. Keep that rhythm when a real grade-two curse comes through a veil, and you might actually outlive this district.',
        options: [{ id: 'rei_done_exit', label: 'Appreciate the lesson.', nextNodeId: null }],
      },
    },
  },
  {
    id: 'npc_takahashi_ren',
    name: 'Ren Takahashi',
    title: 'First-Year Jujutsu Apprentice',
    category: 'student',
    age: 16,
    faction: 'Tokyo Jujutsu High',
    homeDistrictId: 'training_courtyard',
    background:
      'Scholarship student from Saitama with sharp perception but frayed nerves after watching upperclassmen get pulled from Shibuya duty.',
    personalityTraits: ['Guarded', 'Impatient', 'Proud', 'Curious'],
    goals: ['Prove he belongs beside experienced sorcerers', 'Master steady CE output without burning out'],
    appearance: {
      baseFighterId: 'megumi',
      outfitColor: '#111827',
      primaryColor: '#38bdf8',
      accentColor: '#7dd3fc',
      hairColor: '#18181b',
      accessoryType: 'high_collar',
      weaponType: 'none',
    },
    initialRelationship: { trust: -5, familiarity: 0, respect: 0, affinity: -5, suspicion: 20, hostility: 5 },
    schedule: [
      {
        id: 'ren_dawn',
        phase: 'dawn',
        startHour: 5,
        endHour: 8,
        districtId: 'training_courtyard',
        activityLabel: 'Solo warm-ups at Training Post Alpha',
        moodBias: 'impatient',
        waypoints: [{ x: -40.5, y: 0, z: -39.0, facingYaw: 1.4 }],
      },
      {
        id: 'ren_day',
        phase: 'day',
        startHour: 8,
        endHour: 16.5,
        districtId: 'training_courtyard',
        activityLabel: 'Sparring drills near Courtyard Pavilion',
        moodBias: 'guarded',
        waypoints: [
          { x: -45.5, y: 0, z: -43.5, facingYaw: 0.2 },
          { x: -39.5, y: 0, z: -46.5, facingYaw: -1.1 },
        ],
      },
      {
        id: 'ren_dusk',
        phase: 'dusk',
        startHour: 16.5,
        endHour: 20,
        districtId: 'shibuya_crossing',
        activityLabel: 'Patrolling Shibuya Scramble Crossing',
        moodBias: 'uneasy',
        waypoints: [
          { x: -7.0, y: 0, z: 6.5, facingYaw: 2.3 },
          { x: 6.5, y: 0, z: -4.5, facingYaw: -0.9 },
        ],
      },
      {
        id: 'ren_night',
        phase: 'night',
        startHour: 20,
        endHour: 5,
        districtId: 'training_courtyard',
        activityLabel: 'Late-night shadow drills',
        moodBias: 'focused',
        waypoints: [{ x: -44.0, y: 0, z: -36.0, facingYaw: 0.7 }],
      },
    ],
    socialTies: [
      {
        targetNpcId: 'npc_kurogane_rei',
        kind: 'mentor_student',
        summary: 'Desperately wants Instructor Kurogane’s acknowledgment.',
        reputationShare: 0.3,
      },
      {
        targetNpcId: 'npc_ayaka_nishida',
        kind: 'trusted_ally',
        summary: 'Checks on station attendant Ayaka during dusk shifts.',
        reputationShare: 0.2,
      },
    ],
    knownRumorIds: [],
    entryNodes: [
      {
        nodeId: 'ren_spar_offer',
        priority: 25,
        condition: { requiredQuestsActive: ['q_training_iron_form'] },
      },
      {
        nodeId: 'ren_warm',
        priority: 15,
        condition: { minTrust: 12 },
      },
      {
        nodeId: 'ren_guarded',
        priority: 1,
      },
    ],
    nodes: {
      ren_guarded: {
        id: 'ren_guarded',
        speakerMood: 'impatient',
        text: 'Don’t block my sightline unless you’re taking a post. Half the newcomers in Shibuya talk big and fold the second a curtain drops.',
        reactiveNotes: [
          {
            condition: { requiredMemories: ['heard_rei_praise'] },
            text: 'Wait—Kurogane actually mentioned your name? Hmph. Fine. Maybe you aren’t dead weight.',
          },
        ],
        options: [
          {
            id: 'ren_opt_humble',
            label: 'No argument. Show me how you pace your CE recovery.',
            toneTag: 'Respectful',
            nextNodeId: 'ren_soften',
            consequence: {
              relationshipDelta: { trust: 5, respect: 6, familiarity: 4, suspicion: -6 },
              addMemories: ['ren_acknowledged_effort'],
            },
          },
          {
            id: 'ren_opt_brush',
            label: 'Relax, kid. Try not to swing wild.',
            toneTag: 'Abrasive',
            nextNodeId: 'ren_annoyed',
            consequence: {
              relationshipDelta: { affinity: -6, respect: -4, hostility: 8, familiarity: 2 },
              addMemories: ['ren_felt_condescended'],
            },
          },
          {
            id: 'ren_opt_leave',
            label: 'Leave him to his drills.',
            nextNodeId: null,
          },
        ],
      },
      ren_warm: {
        id: 'ren_warm',
        speakerMood: 'calm',
        text: 'Hey. Good timing—I was just stabilizing my output curve. Need someone to cover a sector sweep or test techniques?',
        options: [
          {
            id: 'ren_opt_check_ayaka',
            label: 'How are the station crowds looking this evening?',
            toneTag: 'Friendly',
            nextNodeId: 'ren_station_note',
            consequence: { relationshipDelta: { affinity: 3, familiarity: 2 } },
          },
          { id: 'ren_opt_bye_w', label: 'Catch you after drills.', nextNodeId: null },
        ],
      },
      ren_spar_offer: {
        id: 'ren_spar_offer',
        speakerMood: 'focused',
        text: 'Kurogane sent you over for the timing check? Alright—square up and match three clean exchanges without flaring excess CE.',
        options: [
          {
            id: 'ren_opt_spar_go',
            label: 'Execute structured sparring drill with Ren.',
            toneTag: 'Practice',
            nextNodeId: 'ren_spar_done',
            consequence: {
              advanceQuestAction: { questId: 'q_training_iron_form', objectiveId: 'obj_train_spar_ren' },
              relationshipDelta: { trust: 10, respect: 10, affinity: 6, suspicion: -10, familiarity: 6 },
              addMemories: ['sparring_partner_ren'],
            },
          },
          { id: 'ren_opt_spar_later', label: 'Give me a minute to warm up first.', nextNodeId: null },
        ],
      },
      ren_soften: {
        id: 'ren_soften',
        speakerMood: 'calm',
        text: '...Look, drop your shoulders between bursts instead of holding max output. Saves ten seconds of burnout if a clash drags out.',
        options: [{ id: 'ren_soften_end', label: 'Got it. Thanks, Ren.', nextNodeId: null }],
      },
      ren_annoyed: {
        id: 'ren_annoyed',
        speakerMood: 'hostile',
        text: '“Kid”? Worry about your own guard before lecturing me. Get out of my lane.',
        options: [{ id: 'ren_annoy_end', label: 'Move along.', nextNodeId: null }],
      },
      ren_spar_done: {
        id: 'ren_spar_done',
        speakerMood: 'warm',
        text: 'Tch—your guard read was cleaner than I expected. Tell Kurogane you actually held tempo. We’re good.',
        options: [{ id: 'ren_spar_exit', label: 'Good round.', nextNodeId: null }],
      },
      ren_station_note: {
        id: 'ren_station_note',
        speakerMood: 'uneasy',
        text: 'Ayaka’s spooked near the West Exit again. Someone’s leaving counterfeit talisman scraps near the lamps.',
        options: [{ id: 'ren_st_end', label: 'I’ll look into it.', nextNodeId: null }],
      },
    },
  },
  {
    id: 'npc_mizuki_sato',
    name: 'Mizuki Sato',
    title: 'Proprietor of Curse & Espresso',
    category: 'shopkeeper',
    age: 29,
    faction: 'Independent (Non-Combative Civilian Broker)',
    homeDistrictId: 'neon_backstreets',
    background:
      'Runs the late-night café tucked beside Kabukicho alleys. No innate combat technique, yet every fixer, student, and inspector passes her counter sooner or later.',
    personalityTraits: ['Shrewd', 'Observant', 'Warm to Regulars', 'Pragmatic'],
    goals: ['Keep Curse & Espresso neutral ground', 'Trade quiet favors for reliable Shibuya information'],
    appearance: {
      baseFighterId: 'nobara',
      outfitColor: '#3f1d2b',
      primaryColor: '#ec4899',
      accentColor: '#f472b6',
      hairColor: '#451a03',
      accessoryType: 'halo_scarf',
      weaponType: 'none',
    },
    initialRelationship: { trust: 8, familiarity: 0, respect: 5, affinity: 8, suspicion: 12, hostility: 0 },
    schedule: [
      {
        id: 'mizuki_dawn',
        phase: 'dawn',
        startHour: 5,
        endHour: 8,
        districtId: 'shibuya_crossing',
        activityLabel: 'Picking up roast supplies near Plaza',
        moodBias: 'calm',
        waypoints: [{ x: -13.0, y: 0, z: 16.0, facingYaw: 0.5 }],
      },
      {
        id: 'mizuki_day',
        phase: 'day',
        startHour: 8,
        endHour: 16.5,
        districtId: 'neon_backstreets',
        activityLabel: 'Managing Curse & Espresso daytime prep',
        moodBias: 'focused',
        waypoints: [
          { x: -29.0, y: 0, z: 27.5, facingYaw: 3.1 },
          { x: -25.0, y: 0, z: 25.0, facingYaw: 2.2 },
        ],
      },
      {
        id: 'mizuki_dusk',
        phase: 'dusk',
        startHour: 16.5,
        endHour: 20,
        districtId: 'neon_backstreets',
        activityLabel: 'Serving evening sorcerers at Café counter',
        moodBias: 'warm',
        waypoints: [{ x: -29.0, y: 0, z: 28.5, facingYaw: 3.14 }],
      },
      {
        id: 'mizuki_night',
        phase: 'night',
        startHour: 20,
        endHour: 5,
        districtId: 'neon_backstreets',
        activityLabel: 'Hosting late-night Curse & Espresso regulars',
        moodBias: 'amused',
        waypoints: [{ x: -29.0, y: 0, z: 28.5, facingYaw: 3.14 }],
      },
    ],
    socialTies: [
      {
        targetNpcId: 'npc_kuroba_jin',
        kind: 'informant',
        summary: 'Allows Jin at the back booth only while he keeps blades sheathed.',
        reputationShare: 0.15,
      },
      {
        targetNpcId: 'npc_ayaka_nishida',
        kind: 'trusted_ally',
        summary: 'Sends herbal tea for Ayaka’s stressful late-night station shifts.',
        reputationShare: 0.3,
      },
    ],
    knownRumorIds: ['clue_mizuki_concealed_ledger'],
    entryNodes: [
      {
        nodeId: 'mizuki_brew_finish',
        priority: 30,
        condition: { requiredQuestsActive: ['q_relationship_midnight_brew'], requiredFlags: ['delivered_yuzu_tea_ayaka'] },
      },
      {
        nodeId: 'mizuki_trusted',
        priority: 18,
        condition: { minTrust: 18 },
      },
      {
        nodeId: 'mizuki_default',
        priority: 1,
      },
    ],
    nodes: {
      mizuki_default: {
        id: 'mizuki_default',
        speakerMood: 'calm',
        text: 'Welcome to Curse & Espresso. Leave domain chatter at the door, pay for your cup, and don’t track cursed ash onto my floorboards.',
        reactiveNotes: [
          {
            condition: { requiredDiscoveredDistricts: 3 },
            text: 'You’ve walked quite a bit of Shibuya already. New faces who survive past dusk catch my notice.',
          },
        ],
        options: [
          {
            id: 'mizuki_opt_rumor',
            label: 'Ask who has been passing through the backstreets lately.',
            toneTag: 'Inquiry',
            nextNodeId: 'mizuki_rumor_guard',
            consequence: { relationshipDelta: { familiarity: 2 } },
          },
          {
            id: 'mizuki_opt_errand',
            label: 'Offer to run her backstreet supply errand.',
            toneTag: 'Favor',
            nextNodeId: 'mizuki_offer_errand',
            condition: { minTrust: 12, requiredQuestsNotStarted: ['q_relationship_midnight_brew'] },
            consequence: {
              startQuestId: 'q_relationship_midnight_brew',
              relationshipDelta: { familiarity: 3, affinity: 3 },
            },
          },
          {
            id: 'mizuki_opt_leave',
            label: 'Maybe later.',
            nextNodeId: null,
          },
        ],
      },
      mizuki_trusted: {
        id: 'mizuki_trusted',
        speakerMood: 'warm',
        text: 'Fresh yuzu-roast is simmering in the back. For a trusted regular, my ears stay open—especially when Headquarters boots start sneaking through alleys.',
        options: [
          {
            id: 'mizuki_opt_secret',
            label: 'Ask about the concealed courier note behind her café.',
            toneTag: 'Trust',
            nextNodeId: 'mizuki_secret_note',
            condition: { minTrust: 20 },
            consequence: {
              grantClues: ['clue_mizuki_concealed_ledger'],
              verifyClues: ['clue_mizuki_concealed_ledger'],
              advanceQuestAction: { questId: 'q_investigation_missing_talisman', objectiveId: 'obj_inv_interrogate' },
              relationshipDelta: { familiarity: 2 },
              addMemories: ['mizuki_shared_courier_secret'],
            },
          },
          {
            id: 'mizuki_opt_errand_t',
            label: 'Take the After-Hours Regular delivery.',
            toneTag: 'Favor',
            nextNodeId: 'mizuki_offer_errand',
            condition: { requiredQuestsNotStarted: ['q_relationship_midnight_brew'] },
            consequence: {
              startQuestId: 'q_relationship_midnight_brew',
              relationshipDelta: { familiarity: 3 },
            },
          },
          { id: 'mizuki_opt_bye_t', label: 'Keep the pot warm.', nextNodeId: null },
        ],
      },
      mizuki_brew_finish: {
        id: 'mizuki_brew_finish',
        speakerMood: 'warm',
        text: 'Ayaka texted that the herbal satchel calmed her whole shift down. Good work—and thank you for keeping it quiet.',
        options: [
          {
            id: 'mizuki_opt_complete_brew',
            label: 'Finish the After-Hours Regular favor.',
            toneTag: 'Complete',
            nextNodeId: 'mizuki_brew_done',
            consequence: {
              advanceQuestAction: { questId: 'q_relationship_midnight_brew', objectiveId: 'obj_brew_report' },
              relationshipDelta: { trust: 14, affinity: 12, respect: 8, familiarity: 6 },
              grantClues: ['clue_mizuki_concealed_ledger'],
              addMemories: ['mizuki_regular_ally'],
            },
          },
        ],
      },
      mizuki_rumor_guard: {
        id: 'mizuki_rumor_guard',
        speakerMood: 'guarded',
        text: 'Plenty of talk, very little worth repeating to strangers. Earn some reliability around Shibuya first—or help Jin sort out his bad manners—and I might remember more.',
        options: [{ id: 'mizuki_rg_ok', label: 'Fair enough.', nextNodeId: null }],
      },
      mizuki_offer_errand: {
        id: 'mizuki_offer_errand',
        speakerMood: 'warm',
        text: 'My roasted yuzu-herb satchel is stashed by the alley drop in Kabukicho. Grab it, pass it quietly to Ayaka at Shibuya Station, and stop by once she’s covered.',
        options: [{ id: 'mizuki_oe_ok', label: 'On it.', nextNodeId: null }],
      },
      mizuki_secret_note: {
        id: 'mizuki_secret_note',
        speakerMood: 'focused',
        text: 'Three nights ago someone wearing a Quartermaster Logistics pin slipped three damp ward cases behind my service bin. Whatever Serena says about inventory seals, one of her own couriers moved them.',
        options: [{ id: 'mizuki_sn_ok', label: 'That changes the whole ledger.', nextNodeId: null }],
      },
      mizuki_brew_done: {
        id: 'mizuki_brew_done',
        speakerMood: 'warm',
        text: 'You keep your word without making noise. From tonight on, my back booth is open to you—and check your notes, I slipped in what I saw by the alley bin.',
        options: [{ id: 'mizuki_bd_ok', label: 'Appreciate the trust, Mizuki.', nextNodeId: null }],
      },
    },
  },
  {
    id: 'npc_hayakawa_jun',
    name: 'Inspector Jun Hayakawa',
    title: 'Special Incident Investigation Liaison',
    category: 'investigator',
    age: 41,
    faction: 'Special Incident Investigation Bureau',
    homeDistrictId: 'shibuya_crossing',
    background:
      'Former metropolitan detective assigned to bridge non-sorcerer police forensics and Jujutsu Bureau incidents. Skeptical of vigilantes and loose stories.',
    personalityTraits: ['Suspicious', 'Methodical', 'Cynical', 'Fair If Proven'],
    goals: ['Recover the missing Class-2 sealing tags before a civilian curtain fails', 'Expose whoever forged the warehouse manifest'],
    appearance: {
      baseFighterId: 'higuruma',
      outfitColor: '#27272a',
      primaryColor: '#60a5fa',
      accentColor: '#93c5fd',
      hairColor: '#1e293b',
      accessoryType: 'glasses',
      weaponType: 'none',
    },
    initialRelationship: { trust: -10, familiarity: 0, respect: 0, affinity: -5, suspicion: 35, hostility: 5 },
    schedule: [
      {
        id: 'jun_dawn',
        phase: 'dawn',
        startHour: 5,
        endHour: 8,
        districtId: 'shibuya_crossing',
        activityLabel: 'Logging overnight veil telemetry at Terminal',
        moodBias: 'suspicious',
        waypoints: [{ x: 3.5, y: 0, z: -12.0, facingYaw: 2.9 }],
      },
      {
        id: 'jun_day',
        phase: 'day',
        startHour: 8,
        endHour: 16.5,
        districtId: 'shibuya_crossing',
        activityLabel: 'Inspecting Scramble Crossing perimeter',
        moodBias: 'focused',
        waypoints: [
          { x: -4.0, y: 0, z: 5.5, facingYaw: 0.4 },
          { x: 6.5, y: 0, z: -3.5, facingYaw: -1.4 },
        ],
      },
      {
        id: 'jun_dusk',
        phase: 'dusk',
        startHour: 16.5,
        endHour: 20,
        districtId: 'cursed_containment',
        activityLabel: 'Auditing Containment Warehouse exterior',
        moodBias: 'suspicious',
        waypoints: [{ x: 24.0, y: 0, z: 36.5, facingYaw: 1.57 }],
      },
      {
        id: 'jun_night',
        phase: 'night',
        startHour: 20,
        endHour: 5,
        districtId: 'shibuya_crossing',
        activityLabel: 'Overwatch near Shibuya Kiosk',
        moodBias: 'guarded',
        waypoints: [{ x: 3.0, y: 0, z: -12.5, facingYaw: 0.1 }],
      },
    ],
    socialTies: [
      {
        targetNpcId: 'npc_tachibana_serena',
        kind: 'colleague',
        summary: 'Officially coordinates with Serena, privately audits her manifests.',
        reputationShare: 0.15,
      },
      {
        targetNpcId: 'npc_kuroba_jin',
        kind: 'distrust',
        summary: 'Has tried twice to detain Jin for illegal talisman brokerage.',
        reputationShare: -0.25,
      },
    ],
    knownRumorIds: ['clue_hayakawa_archive_note'],
    entryNodes: [
      {
        nodeId: 'jun_accuse_stage',
        priority: 32,
        condition: {
          requiredQuestsActive: ['q_investigation_missing_talisman'],
          requiredClues: ['clue_warehouse_manifest', 'clue_alley_chalk_sigil'],
        },
      },
      {
        nodeId: 'jun_sweep_turnin',
        priority: 26,
        condition: {
          requiredQuestsActive: ['q_repeatable_ward_sweep'],
          requiredMemories: ['sweep_dispatched'],
        },
      },
      {
        nodeId: 'jun_intro',
        priority: 1,
      },
    ],
    nodes: {
      jun_intro: {
        id: 'jun_intro',
        speakerMood: 'suspicious',
        text: 'Hold it. Keep your hands visible and state your business near the junction. Unregistered sorcerers wandering Shibuya have a bad habit of turning evidence into rubble.',
        reactiveNotes: [
          {
            condition: { minSuspicion: 45 },
            text: 'Word gets around when someone cuts crooked deals in Kabukicho. Don’t push your luck in my jurisdiction.',
          },
          {
            condition: { minTrust: 10 },
            text: 'Your previous field notes checked out cleanly. Speak plainly.',
          },
        ],
        options: [
          {
            id: 'jun_opt_ledger_case',
            label: 'Offer to investigate the Fractured Seal Ledger.',
            toneTag: 'Investigation',
            nextNodeId: 'jun_start_case',
            condition: { requiredQuestsNotStarted: ['q_investigation_missing_talisman'] },
            consequence: {
              startQuestId: 'q_investigation_missing_talisman',
              grantClues: ['clue_hayakawa_archive_note'],
              relationshipDelta: { familiarity: 4, trust: 2 },
              addMemories: ['jun_case_opened'],
            },
          },
          {
            id: 'jun_opt_sweep',
            label: 'Take a Nightly Ward Sweep patrol near the Crossing.',
            toneTag: 'Patrol',
            nextNodeId: 'jun_start_sweep',
            condition: { requiredQuestsNotStarted: ['q_repeatable_ward_sweep'] },
            consequence: {
              startQuestId: 'q_repeatable_ward_sweep',
              addMemories: ['sweep_dispatched'],
              relationshipDelta: { familiarity: 2 },
            },
          },
          {
            id: 'jun_opt_leave',
            label: 'Just passing through.',
            nextNodeId: null,
          },
        ],
      },
      jun_start_case: {
        id: 'jun_start_case',
        speakerMood: 'focused',
        text: 'Batch #409 Class-2 sealing tags vanished between the Containment Warehouse and Kabukicho. Inspect the warehouse freight manifest, trace the alley chalk sigil, question Jin and Serena—and bring me proof, not guesses.',
        options: [{ id: 'jun_sc_ok', label: 'I’ll follow the evidence.', nextNodeId: null }],
      },
      jun_start_sweep: {
        id: 'jun_start_sweep',
        speakerMood: 'focused',
        text: 'A volatile veil echo keeps condensing south of the scramble crosswalk. Suppress it cleanly before commuters wander into its distortion radius, then report back.',
        options: [{ id: 'jun_sw_ok', label: 'Heading south now.', nextNodeId: null }],
      },
      jun_sweep_turnin: {
        id: 'jun_sweep_turnin',
        speakerMood: 'calm',
        text: 'Sensors along South Plaza just stabilized. Did you disperse the veil echo?',
        options: [
          {
            id: 'jun_opt_sweep_done',
            label: 'Report Nightly Ward Sweep complete.',
            toneTag: 'Report',
            nextNodeId: 'jun_sweep_ack',
            consequence: {
              advanceQuestAction: { questId: 'q_repeatable_ward_sweep', objectiveId: 'obj_sweep_report' },
              relationshipDelta: { trust: 5, respect: 6, suspicion: -5, familiarity: 3 },
            },
          },
          { id: 'jun_opt_sweep_later', label: 'Still clearing the plaza.', nextNodeId: null },
        ],
      },
      jun_sweep_ack: {
        id: 'jun_sweep_ack',
        speakerMood: 'warm',
        text: 'Solid cleanup. The Bureau might treat field operatives like expendable tools, but I log every real save.',
        options: [{ id: 'jun_swa_ok', label: 'Understood.', nextNodeId: null }],
      },
      jun_accuse_stage: {
        id: 'jun_accuse_stage',
        speakerMood: 'focused',
        text: 'You’ve pulled the warehouse manifest and Kabukicho sigil together. Who forged batch #409’s transfer stamp?',
        options: [
          {
            id: 'jun_opt_accuse_courier',
            label: 'Present evidence of an internal Quartermaster Logistics leak.',
            toneTag: 'Truthful Deduction',
            nextNodeId: 'jun_accuse_right',
            condition: { requiredClues: ['clue_mizuki_concealed_ledger'] },
            consequence: {
              completeDecision: {
                questId: 'q_investigation_missing_talisman',
                objectiveId: 'obj_inv_decision',
                decisionId: 'expose_quartermaster_leak',
              },
              verifyClues: ['clue_warehouse_manifest', 'clue_mizuki_concealed_ledger'],
              relationshipDelta: { trust: 16, respect: 18, suspicion: -20, affinity: 8 },
              addMemories: ['jun_solved_case_accurately'],
              setWorldEventFlag: 'world_quartermaster_audited',
            },
          },
          {
            id: 'jun_opt_accuse_jin',
            label: 'Blame Jin Kuroba exclusively as the lone thief.',
            toneTag: 'Hasty Accusation',
            nextNodeId: 'jun_accuse_jin_res',
            consequence: {
              completeDecision: {
                questId: 'q_investigation_missing_talisman',
                objectiveId: 'obj_inv_decision',
                decisionId: 'blame_jin_alone',
              },
              relationshipDelta: { trust: -4, respect: -6, suspicion: 8 },
              addMemories: ['jun_mistaken_jin_blame'],
            },
          },
          {
            id: 'jun_opt_bury_case',
            label: 'Claim the trail went cold and falsify closure.',
            toneTag: 'Deception',
            nextNodeId: 'jun_accuse_bury',
            consequence: {
              completeDecision: {
                questId: 'q_investigation_missing_talisman',
                objectiveId: 'obj_inv_decision',
                decisionId: 'bury_evidence',
                failQuestId: 'q_investigation_missing_talisman',
              },
              relationshipDelta: { trust: -22, respect: -18, suspicion: 30, hostility: 16 },
              addMemories: ['jun_caught_coverup'],
              brokenPromise: true,
            },
          },
        ],
      },
      jun_accuse_right: {
        id: 'jun_accuse_right',
        speakerMood: 'warm',
        text: 'Mizuki’s courier sighting seals the timeline with the forged ink stamp. That’s real detective work—I’ll freeze Quartermaster pin clearances tonight. You’ve earned my badge’s backing.',
        options: [{ id: 'jun_ar_ok', label: 'Glad the truth held up.', nextNodeId: null }],
      },
      jun_accuse_jin_res: {
        id: 'jun_accuse_jin_res',
        speakerMood: 'suspicious',
        text: 'Jin fenced scraps, sure—but the ink stamp predated Serena’s shift. Somebody inside Logistics slipped past us while we pinned it on a street broker. Sloppy close.',
        options: [{ id: 'jun_aj_ok', label: 'Noted.', nextNodeId: null }],
      },
      jun_accuse_bury: {
        id: 'jun_accuse_bury',
        speakerMood: 'hostile',
        text: 'Don’t insult my eyes with a scrubbed report. I checked the telemetry logs twenty minutes ago. Case closed—and don’t expect Bureau clearance again.',
        options: [{ id: 'jun_ab_ok', label: 'Walk away.', nextNodeId: null }],
      },
    },
  },
  {
    id: 'npc_kaede_morimoto',
    name: 'Kaede Morimoto',
    title: 'Grade 1 Barrier & Shrine Specialist',
    category: 'experienced_sorcerer',
    age: 37,
    faction: 'Kamo-Branch Auxiliary',
    homeDistrictId: 'shrine_precinct',
    background:
      'Maintains Shibuya’s sacred Torii lattice. Prefers quiet harmonic measurements over clan politics and respects only disciplined awareness.',
    personalityTraits: ['Serene', 'Cryptic', 'Duty-Bound', 'Selective'],
    goals: ['Trace the Shibuya ward flicker to its ancient root', 'Preserve balance between human wards and residual spirits'],
    appearance: {
      baseFighterId: 'uraume',
      outfitColor: '#1e1b2e',
      primaryColor: '#ef4444',
      accentColor: '#fca5a5',
      hairColor: '#e2e8f0',
      accessoryType: 'sorcerer_robe',
      weaponType: 'none',
    },
    initialRelationship: { trust: 5, familiarity: 0, respect: 5, affinity: 0, suspicion: 5, hostility: 0 },
    schedule: [
      {
        id: 'kaede_dawn',
        phase: 'dawn',
        startHour: 5,
        endHour: 8,
        districtId: 'shrine_precinct',
        activityLabel: 'Leading dawn chant at Torii Purification Altar',
        moodBias: 'calm',
        waypoints: [{ x: 44.0, y: 1.0, z: -47.5, facingYaw: 0 }],
      },
      {
        id: 'kaede_day',
        phase: 'day',
        startHour: 8,
        endHour: 16.5,
        districtId: 'shrine_precinct',
        activityLabel: 'Inspecting Shrine Terrace boundary stones',
        moodBias: 'focused',
        waypoints: [
          { x: 40.5, y: 1.0, z: -41.5, facingYaw: 2.8 },
          { x: 47.0, y: 1.0, z: -44.0, facingYaw: -2.5 },
        ],
      },
      {
        id: 'kaede_dusk',
        phase: 'dusk',
        startHour: 16.5,
        endHour: 20,
        districtId: 'shibuya_crossing',
        activityLabel: 'Reading evening crossing veil harmonics',
        moodBias: 'calm',
        waypoints: [{ x: 9.0, y: 0, z: 9.0, facingYaw: -2.4 }],
      },
      {
        id: 'kaede_night',
        phase: 'night',
        startHour: 20,
        endHour: 5,
        districtId: 'shrine_precinct',
        activityLabel: 'Vigil beside the Torii Gate',
        moodBias: 'calm',
        waypoints: [{ x: 43.5, y: 0, z: -26.5, facingYaw: 0.2 }],
      },
    ],
    socialTies: [
      {
        targetNpcId: 'npc_kurogane_rei',
        kind: 'colleague',
        summary: 'Trades ward diagnostics with Kurogane during early mornings.',
        reputationShare: 0.3,
      },
      {
        targetNpcId: 'npc_kage_echos',
        kind: 'informant',
        summary: 'Knows Hanabira lingers in Kabukicho; treats it with cautious respect.',
        reputationShare: 0.15,
      },
    ],
    knownRumorIds: ['clue_shrine_ward_reading'],
    entryNodes: [
      {
        nodeId: 'kaede_main_analyze',
        priority: 30,
        condition: {
          requiredQuestsActive: ['q_main_shibuya_flicker'],
          requiredClues: ['clue_crossing_lamp_residue'],
        },
      },
      {
        nodeId: 'kaede_survey_turnin',
        priority: 25,
        condition: {
          requiredQuestsActive: ['q_exploration_ward_survey'],
          requiredClues: ['clue_shrine_ward_reading'],
        },
      },
      {
        nodeId: 'kaede_intro',
        priority: 1,
      },
    ],
    nodes: {
      kaede_intro: {
        id: 'kaede_intro',
        speakerMood: 'calm',
        text: 'Step lightly on the upper terrace. When the cedar wind shifts toward Shibuya Station, even untrained sorcerers can hear the auxiliary wards sigh.',
        options: [
          {
            id: 'kaede_opt_survey',
            label: 'Offer to conduct the Shibuya Barrier Cartography survey.',
            toneTag: 'Exploration',
            nextNodeId: 'kaede_start_survey',
            condition: { requiredQuestsNotStarted: ['q_exploration_ward_survey'] },
            consequence: {
              startQuestId: 'q_exploration_ward_survey',
              relationshipDelta: { familiarity: 3, respect: 4 },
            },
          },
          {
            id: 'kaede_opt_hanabira',
            label: 'Ask about the lingering spirit near Kabukicho.',
            toneTag: 'Lore',
            nextNodeId: 'kaede_about_spirit',
            consequence: { relationshipDelta: { familiarity: 2 } },
          },
          { id: 'kaede_opt_bye', label: 'Bow and depart.', nextNodeId: null },
        ],
      },
      kaede_start_survey: {
        id: 'kaede_start_survey',
        speakerMood: 'focused',
        text: 'Walk the Shrine Precinct, the Kabukicho Backstreets, and the Containment Annex, and record the Shrine terrace reading so we can map where the veil dips.',
        options: [{ id: 'kaede_ss_ok', label: 'I will map all three sectors.', nextNodeId: null }],
      },
      kaede_about_spirit: {
        id: 'kaede_about_spirit',
        speakerMood: 'calm',
        text: 'Petal Drift is older than modern curtains—an echo of boundary vows rather than a slaughter curse. Treat it carelessly and it turns sharp; listen, and it remembers Shibuya’s first stones.',
        options: [{ id: 'kaede_as_ok', label: 'I’ll tread carefully.', nextNodeId: null }],
      },
      kaede_survey_turnin: {
        id: 'kaede_survey_turnin',
        speakerMood: 'warm',
        text: 'Your footsteps across all three districts settled the survey lattice. Ready to log your cartography readings?',
        options: [
          {
            id: 'kaede_opt_survey_done',
            label: 'Submit Shibuya Barrier Cartography readings.',
            toneTag: 'Report',
            nextNodeId: 'kaede_survey_ack',
            consequence: {
              advanceQuestAction: { questId: 'q_exploration_ward_survey', objectiveId: 'obj_exp_report_kaede' },
              relationshipDelta: { trust: 10, respect: 10, familiarity: 5 },
              addMemories: ['kaede_trusted_cartographer'],
            },
          },
          { id: 'kaede_opt_survey_hold', label: 'Still surveying the sectors.', nextNodeId: null },
        ],
      },
      kaede_survey_ack: {
        id: 'kaede_survey_ack',
        speakerMood: 'warm',
        text: 'Clean geometry. I have already sent word to Instructor Kurogane that you carry steady eyes.',
        options: [{ id: 'kaede_sa_ok', label: 'Thank you, Kaede.', nextNodeId: null }],
      },
      kaede_main_analyze: {
        id: 'kaede_main_analyze',
        speakerMood: 'focused',
        text: 'Indigo residue off the Crossing lamp... That isn’t a curse eruption. Someone severed an outer resonance thread to draw residual cursed energy south. Do we alert HQ Logistics immediately, or shield the shrine quietly first?',
        options: [
          {
            id: 'kaede_opt_decide_quiet',
            label: 'Stabilize the Shrine lattice quietly with Kaede first.',
            toneTag: 'Discreet',
            nextNodeId: 'kaede_main_quiet',
            consequence: {
              completeDecision: {
                questId: 'q_main_shibuya_flicker',
                objectiveId: 'obj_main_decision',
                decisionId: 'stabilize_quietly_kaede',
              },
              relationshipDelta: { trust: 15, respect: 12, affinity: 8 },
              addMemories: ['kaede_kept_shrine_counsel'],
              setWorldEventFlag: 'world_shrine_lattice_harmonized',
              verifyClues: ['clue_crossing_lamp_residue'],
            },
          },
          {
            id: 'kaede_opt_decide_hq',
            label: 'Transmit full telemetry straight to HQ Representative Serena.',
            toneTag: 'Official',
            nextNodeId: 'kaede_main_hq',
            consequence: {
              completeDecision: {
                questId: 'q_main_shibuya_flicker',
                objectiveId: 'obj_main_decision',
                decisionId: 'report_to_hq_serena',
              },
              relationshipDelta: { trust: 4, respect: 6, suspicion: 6 },
              addMemories: ['kaede_followed_hq_protocol'],
              setWorldEventFlag: 'world_hq_alert_raised',
            },
          },
        ],
      },
      kaede_main_quiet: {
        id: 'kaede_main_quiet',
        speakerMood: 'warm',
        text: 'Wise. Panic from Headquarters would only bury the real seam deeper. Take my blessing—the Shrine lattice now anchors your steps.',
        options: [{ id: 'kaede_mq_ok', label: 'Stand guard over the ridge.', nextNodeId: null }],
      },
      kaede_main_hq: {
        id: 'kaede_main_hq',
        speakerMood: 'guarded',
        text: 'By the book, then. Serena will double patrols at the warehouse—and whoever cut that lamp thread will scatter underground. Keep watch.',
        options: [{ id: 'kaede_mh_ok', label: 'Understood.', nextNodeId: null }],
      },
    },
  },
  {
    id: 'npc_kuroba_jin',
    name: 'Jin Kuroba',
    title: 'Unregistered Curse Broker & Bounty Fixer',
    category: 'independent_sorcerer',
    age: 31,
    faction: 'None (Free Agent)',
    homeDistrictId: 'neon_backstreets',
    background:
      'Operates outside Jujutsu Tech registries, trading ward intelligence and dirty fieldwork for cash and favors in Kabukicho.',
    personalityTraits: ['Abrasive', 'Mercenary', 'Streetwise', 'Respects Strength'],
    goals: ['Keep HQ inspectors off his back', 'Profit from Shibuya’s rising cursed instability without triggering a cull'],
    appearance: {
      baseFighterId: 'toji',
      outfitColor: '#18181b',
      primaryColor: '#a855f7',
      accentColor: '#c084fc',
      hairColor: '#18181b',
      accessoryType: 'worm',
      weaponType: 'isoh',
    },
    initialRelationship: { trust: -18, familiarity: 0, respect: -5, affinity: -10, suspicion: 30, hostility: 15 },
    schedule: [
      {
        id: 'jin_dawn',
        phase: 'dawn',
        startHour: 5,
        endHour: 8,
        districtId: 'neon_backstreets',
        activityLabel: 'Leaning by Kabukicho alley alcove',
        moodBias: 'impatient',
        waypoints: [{ x: -50.5, y: 0, z: 48.0, facingYaw: 0.7 }],
      },
      {
        id: 'jin_day',
        phase: 'day',
        startHour: 8,
        endHour: 16.5,
        districtId: 'neon_backstreets',
        activityLabel: 'Checking backstreet cache drops',
        moodBias: 'guarded',
        waypoints: [
          { x: -51.0, y: 0, z: 34.0, facingYaw: 1.5 },
          { x: -49.5, y: 0, z: 52.0, facingYaw: 0.2 },
        ],
      },
      {
        id: 'jin_dusk',
        phase: 'dusk',
        startHour: 16.5,
        endHour: 20,
        districtId: 'neon_backstreets',
        activityLabel: 'Occupying corner booth near Night Café',
        moodBias: 'amused',
        waypoints: [{ x: -33.0, y: 0, z: 25.5, facingYaw: -1.2 }],
      },
      {
        id: 'jin_night',
        phase: 'night',
        startHour: 20,
        endHour: 5,
        districtId: 'cursed_containment',
        activityLabel: 'Scouting outside Containment Warehouse gate',
        moodBias: 'suspicious',
        waypoints: [{ x: 22.5, y: 0, z: 38.0, facingYaw: 1.57 }],
      },
    ],
    socialTies: [
      {
        targetNpcId: 'npc_mizuki_sato',
        kind: 'informant',
        summary: 'Never double-crosses Mizuki; she’s his safest neutral drop.',
        reputationShare: 0.2,
      },
      {
        targetNpcId: 'npc_hayakawa_jun',
        kind: 'rival',
        summary: 'Despises Bureau badges sniffing around his territory.',
        reputationShare: -0.3,
      },
    ],
    knownRumorIds: ['clue_jin_biased_tip'],
    entryNodes: [
      {
        nodeId: 'jin_question_case',
        priority: 28,
        condition: { requiredQuestsActive: ['q_investigation_missing_talisman'] },
      },
      {
        nodeId: 'jin_respectful',
        priority: 15,
        condition: { minRespect: 15 },
      },
      {
        nodeId: 'jin_abrasive',
        priority: 1,
      },
    ],
    nodes: {
      jin_abrasive: {
        id: 'jin_abrasive',
        speakerMood: 'hostile',
        text: 'Wrong alley, rookie. Unless you’re carrying coin, an actual threat, or Mizuki’s backing, turn back before I test how fast your guard cracks.',
        reactiveNotes: [
          {
            condition: { requiredMemories: ['jun_solved_case_accurately'] },
            text: 'Heard you nailed the Quartermaster rat instead of pinning it on me. Huh. Maybe you aren’t completely blind.',
          },
          {
            condition: { requiredMemories: ['jun_mistaken_jin_blame'] },
            text: 'You’re the idiot who fed my name to Hayakawa on a half-baked hunch. Keep walking.',
          },
        ],
        options: [
          {
            id: 'jin_opt_stand_ground',
            label: 'Stand your ground and cite real field training.',
            toneTag: 'Firm',
            nextNodeId: 'jin_firm_reply',
            condition: { minTrainingSessions: 2 },
            consequence: {
              relationshipDelta: { respect: 10, hostility: -8, suspicion: -6, familiarity: 4 },
              addMemories: ['jin_noted_backbone'],
            },
          },
          {
            id: 'jin_opt_bribe_bluff',
            label: 'Threaten to turn him over to Hayakawa.',
            toneTag: 'Threaten',
            nextNodeId: 'jin_threat_reply',
            consequence: {
              relationshipDelta: { trust: -10, hostility: 16, suspicion: 15, affinity: -10 },
              addMemories: ['jin_hostile_threat'],
            },
          },
          { id: 'jin_opt_leave', label: 'Back out of the alley.', nextNodeId: null },
        ],
      },
      jin_respectful: {
        id: 'jin_respectful',
        speakerMood: 'amused',
        text: 'Well look who walked back into Kabukicho upright. Speak fast—I’ve got two clients waiting before midnight.',
        options: [
          {
            id: 'jin_opt_trade_info',
            label: 'Ask who’s moving cursed hardware near the Containment Annex.',
            toneTag: 'Street Intel',
            nextNodeId: 'jin_biased_info',
            consequence: {
              grantClues: ['clue_jin_biased_tip'],
              relationshipDelta: { familiarity: 3 },
            },
          },
          { id: 'jin_opt_bye_r', label: 'Catch you later.', nextNodeId: null },
        ],
      },
      jin_question_case: {
        id: 'jin_question_case',
        speakerMood: 'suspicious',
        text: 'Batch #409? Yeah, I saw those chalk drop-sigils—and no, I didn’t lift them from Serena’s precious hangar. Why would I steal tagged HQ seals with a tracer stamp?',
        options: [
          {
            id: 'jin_opt_press_truth',
            label: 'Press him for who actually had the logistics clearance.',
            toneTag: 'Interrogate',
            nextNodeId: 'jin_biased_info',
            consequence: {
              grantClues: ['clue_jin_biased_tip'],
              advanceQuestAction: { questId: 'q_investigation_missing_talisman', objectiveId: 'obj_inv_interrogate' },
              relationshipDelta: { familiarity: 4, suspicion: 4 },
            },
          },
          { id: 'jin_opt_q_leave', label: 'That’s all for now.', nextNodeId: null },
        ],
      },
      jin_firm_reply: {
        id: 'jin_firm_reply',
        speakerMood: 'amused',
        text: 'Heh. Not flinching when someone stares you down in Kabukicho is half the test. Stay useful and I won’t step on your heels.',
        options: [{ id: 'jin_fr_ok', label: 'See you around, Jin.', nextNodeId: null }],
      },
      jin_threat_reply: {
        id: 'jin_threat_reply',
        speakerMood: 'hostile',
        text: 'Try waving Hayakawa’s badge down here again and see who drags who out of an alley. Get lost.',
        options: [{ id: 'jin_tr_ok', label: 'Leave.', nextNodeId: null }],
      },
      jin_biased_info: {
        id: 'jin_biased_info',
        speakerMood: 'amused',
        text: 'Look toward the Quartermaster desk, genius. Half of HQ Logistics complains about budget cuts while sealed cases walk out behind their own backs. Believe what you want.',
        options: [{ id: 'jin_bi_ok', label: 'Logged.', nextNodeId: null }],
      },
    },
  },
  {
    id: 'npc_tachibana_serena',
    name: 'Serena Tachibana',
    title: 'Assistant Director, Quartermaster Corps',
    category: 'organization_rep',
    age: 28,
    faction: 'Jujutsu Headquarters — Logistics',
    homeDistrictId: 'cursed_containment',
    background:
      'Overworked Headquarters administrator stationed at the Containment Warehouse. Fiercely protective of institutional protocols—blind to rot inside her own roster.',
    personalityTraits: ['Formal', 'By the Book', 'Stressed', 'Politically Cautious'],
    goals: ['Contain the east hangar anomaly before HQ revokes local command', 'Protect Logistics’ reputation during Inspector Hayakawa’s audit'],
    appearance: {
      baseFighterId: 'meimei',
      outfitColor: '#312e81',
      primaryColor: '#10b981',
      accentColor: '#34d399',
      hairColor: '#cbd5e1',
      accessoryType: 'high_collar',
      weaponType: 'axe',
    },
    initialRelationship: { trust: 0, familiarity: 0, respect: 5, affinity: 0, suspicion: 15, hostility: 0 },
    schedule: [
      {
        id: 'serena_dawn',
        phase: 'dawn',
        startHour: 5,
        endHour: 8,
        districtId: 'cursed_containment',
        activityLabel: 'Reviewing morning manifest inside Hangar',
        moodBias: 'focused',
        waypoints: [{ x: 35.5, y: 0, z: 32.0, facingYaw: 0.4 }],
      },
      {
        id: 'serena_day',
        phase: 'day',
        startHour: 8,
        endHour: 16.5,
        districtId: 'cursed_containment',
        activityLabel: 'Managing Containment Hangar perimeter',
        moodBias: 'impatient',
        waypoints: [
          { x: 32.0, y: 0, z: 35.0, facingYaw: 1.5 },
          { x: 39.5, y: 0, z: 31.5, facingYaw: -0.4 },
        ],
      },
      {
        id: 'serena_dusk',
        phase: 'dusk',
        startHour: 16.5,
        endHour: 20,
        districtId: 'shibuya_crossing',
        activityLabel: 'Briefing Liaison at Shibuya Terminal',
        moodBias: 'guarded',
        waypoints: [{ x: -3.5, y: 0, z: -11.5, facingYaw: 2.8 }],
      },
      {
        id: 'serena_night',
        phase: 'night',
        startHour: 20,
        endHour: 5,
        districtId: 'cursed_containment',
        activityLabel: 'Monitoring containment stabilizers',
        moodBias: 'uneasy',
        waypoints: [{ x: 34.5, y: 0, z: 33.5, facingYaw: 0.9 }],
      },
    ],
    socialTies: [
      {
        targetNpcId: 'npc_hayakawa_jun',
        kind: 'colleague',
        summary: 'Maintains tense professional coordination with Inspector Hayakawa.',
        reputationShare: 0.2,
      },
      {
        targetNpcId: 'npc_kurogane_rei',
        kind: 'distrust',
        summary: 'Views Instructor Kurogane as reckless with Headquarters assets.',
        reputationShare: -0.15,
      },
    ],
    knownRumorIds: ['clue_warehouse_manifest'],
    entryNodes: [
      {
        nodeId: 'serena_coop_turnin',
        priority: 30,
        condition: { requiredQuestsActive: ['q_coop_containment_breach'] },
      },
      {
        nodeId: 'serena_intro',
        priority: 1,
      },
    ],
    nodes: {
      serena_intro: {
        id: 'serena_intro',
        speakerMood: 'impatient',
        text: 'State your authorization tier. This annex houses Class-1 and Special-Grade vessels under strict Headquarters oversight—not tourist sightseeing.',
        reactiveNotes: [
          {
            condition: { requiredFlags: ['world_quartermaster_audited'] },
            text: 'After Hayakawa’s audit uncovered a forged courier pin in my own unit, I’ve stripped external access twice over. Still, thank you for exposing the real culprit.',
          },
          {
            condition: { requiredFlags: ['world_hq_alert_raised'] },
            text: 'Your crossing telemetry relay alerted HQ in time for us to clamp the annex shutters.',
          },
        ],
        options: [
          {
            id: 'serena_opt_coop',
            label: 'Volunteer for the Joint Operation: Hangar Anomaly suppression.',
            toneTag: 'Co-op Mission',
            nextNodeId: 'serena_start_coop',
            condition: { requiredQuestsNotStarted: ['q_coop_containment_breach'] },
            consequence: {
              startQuestId: 'q_coop_containment_breach',
              relationshipDelta: { respect: 5, familiarity: 4 },
            },
          },
          {
            id: 'serena_opt_manifest',
            label: 'Question her about missing Class-2 seal batch #409.',
            toneTag: 'Audit',
            nextNodeId: 'serena_defensive_manifest',
            condition: { requiredQuestsActive: ['q_investigation_missing_talisman'] },
            consequence: {
              advanceQuestAction: { questId: 'q_investigation_missing_talisman', objectiveId: 'obj_inv_interrogate' },
              relationshipDelta: { suspicion: 8, familiarity: 3 },
            },
          },
          { id: 'serena_opt_bye', label: 'Step back from the annex desk.', nextNodeId: null },
        ],
      },
      serena_start_coop: {
        id: 'serena_start_coop',
        speakerMood: 'focused',
        text: 'A pressurized Grade-2 surge is pooling in the east hangar bay. Form a Co-op Group with allied sorcerers if possible—scan the Anomaly Core, then suppress the surge together and report back to me.',
        options: [{ id: 'serena_sc_ok', label: 'We’ll contain it.', nextNodeId: null }],
      },
      serena_defensive_manifest: {
        id: 'serena_defensive_manifest',
        speakerMood: 'guarded',
        text: 'My signature was logged properly on every dispatch sheet! If someone misused a pin prior to my shift clock-in, verify it on the physical manifest instead of insinuating Quartermaster negligence.',
        options: [{ id: 'serena_dm_ok', label: 'I will check the timestamp.', nextNodeId: null }],
      },
      serena_coop_turnin: {
        id: 'serena_coop_turnin',
        speakerMood: 'focused',
        text: 'Hangar pressure telemetry is live on my slate. Have you and your allies scanned and suppressed the Grade-2 Containment Surge?',
        options: [
          {
            id: 'serena_opt_coop_complete',
            label: 'Report Hangar Anomaly containment complete.',
            toneTag: 'Report',
            nextNodeId: 'serena_coop_ack',
            consequence: {
              advanceQuestAction: { questId: 'q_coop_containment_breach', objectiveId: 'obj_coop_report_serena' },
              relationshipDelta: { trust: 12, respect: 14, suspicion: -10, familiarity: 5 },
              addMemories: ['serena_saved_annex'],
            },
          },
          { id: 'serena_opt_coop_hold', label: 'Operation still underway.', nextNodeId: null },
        ],
      },
      serena_coop_ack: {
        id: 'serena_coop_ack',
        speakerMood: 'warm',
        text: 'Containment stabilization confirmed across every bay pylon. Headquarters will note your reliability—and honestly, I owe your unit gratitude.',
        options: [{ id: 'serena_ca_ok', label: 'Duty fulfilled.', nextNodeId: null }],
      },
    },
  },
  {
    id: 'npc_ayaka_nishida',
    name: 'Ayaka Nishida',
    title: 'Shibuya Station West Attendant',
    category: 'civilian',
    age: 23,
    faction: 'None (Civilian)',
    homeDistrictId: 'shibuya_crossing',
    background:
      'An ordinary station clerk with slightly sharper-than-average curse sensitivity—enough to feel cold air around veil glitches without understanding why.',
    personalityTraits: ['Anxious', 'Observant', 'Empathetic', 'Easily Startled'],
    goals: ['Finish her late shifts safely', 'Make sense of the cold indigo flickers near Hachiko Plaza'],
    appearance: {
      baseFighterId: 'nobara',
      outfitColor: '#334155',
      primaryColor: '#38bdf8',
      accentColor: '#bae6fd',
      hairColor: '#78350f',
      accessoryType: 'none',
      weaponType: 'none',
    },
    initialRelationship: { trust: 10, familiarity: 0, respect: 0, affinity: 10, suspicion: 5, hostility: 0 },
    schedule: [
      {
        id: 'ayaka_dawn',
        phase: 'dawn',
        startHour: 5,
        endHour: 8,
        districtId: 'shibuya_crossing',
        activityLabel: 'Opening Shibuya West Station kiosk',
        moodBias: 'calm',
        waypoints: [{ x: -5.5, y: 0, z: 54.0, facingYaw: 3.14 }],
      },
      {
        id: 'ayaka_day',
        phase: 'day',
        startHour: 8,
        endHour: 16.5,
        districtId: 'shibuya_crossing',
        activityLabel: 'Assisting commuters near Hachiko Statue',
        moodBias: 'uneasy',
        waypoints: [
          { x: -13.0, y: 0, z: 12.5, facingYaw: 2.4 },
          { x: -7.5, y: 0, z: 14.5, facingYaw: 1.9 },
        ],
      },
      {
        id: 'ayaka_dusk',
        phase: 'dusk',
        startHour: 16.5,
        endHour: 20,
        districtId: 'shibuya_crossing',
        activityLabel: 'Checking platform lights at West Gate',
        moodBias: 'uneasy',
        waypoints: [{ x: -2.5, y: 0, z: 56.5, facingYaw: 3.14 }],
      },
      {
        id: 'ayaka_night',
        phase: 'night',
        startHour: 20,
        endHour: 5,
        districtId: 'neon_backstreets',
        activityLabel: 'Resting at Curse & Espresso after shift',
        moodBias: 'warm',
        waypoints: [{ x: -24.5, y: 0, z: 27.5, facingYaw: -2.2 }],
      },
    ],
    socialTies: [
      {
        targetNpcId: 'npc_mizuki_sato',
        kind: 'trusted_ally',
        summary: 'Relies on Mizuki’s café as a sanctuary after nerve-wracking shifts.',
        reputationShare: 0.25,
      },
      {
        targetNpcId: 'npc_takahashi_ren',
        kind: 'trusted_ally',
        summary: 'Remembers Ren walking commuters out of flickering streetlamps.',
        reputationShare: 0.2,
      },
    ],
    knownRumorIds: ['clue_station_mistaken_shadow'],
    entryNodes: [
      {
        nodeId: 'ayaka_tea_delivery',
        priority: 30,
        condition: {
          requiredQuestsActive: ['q_relationship_midnight_brew'],
          requiredClues: ['clue_yuzu_satchel_collected'],
        },
      },
      {
        nodeId: 'ayaka_intro',
        priority: 1,
      },
    ],
    nodes: {
      ayaka_intro: {
        id: 'ayaka_intro',
        speakerMood: 'uneasy',
        text: 'Oh—sorry, you startled me! The streetlamps north of the crosswalk keep buzzing with cold blue sparks, and I swear I saw a giant hound silhouette near the gates earlier...',
        options: [
          {
            id: 'ayaka_opt_main_start',
            label: 'Reassure her and investigate the Crossing lamp flicker.',
            toneTag: 'Reassuring',
            nextNodeId: 'ayaka_start_main',
            condition: { requiredQuestsNotStarted: ['q_main_shibuya_flicker'] },
            consequence: {
              startQuestId: 'q_main_shibuya_flicker',
              grantClues: ['clue_station_mistaken_shadow'],
              advanceQuestAction: { questId: 'q_main_shibuya_flicker', objectiveId: 'obj_main_speak_ayaka' },
              relationshipDelta: { trust: 8, affinity: 8, familiarity: 4 },
              addMemories: ['ayaka_calmed_witness'],
            },
          },
          {
            id: 'ayaka_opt_dismiss',
            label: 'Tell her civilians shouldn’t meddle with veil rumors.',
            toneTag: 'Cold',
            nextNodeId: 'ayaka_hurt',
            consequence: {
              relationshipDelta: { affinity: -10, trust: -8, hostility: 8, familiarity: 2 },
              addMemories: ['ayaka_brushed_off'],
            },
          },
          { id: 'ayaka_opt_bye', label: 'Stay safe on your shift.', nextNodeId: null },
        ],
      },
      ayaka_start_main: {
        id: 'ayaka_start_main',
        speakerMood: 'calm',
        text: 'Thank you... Whatever flashed, it clung to the northern junction lamp near the kiosk. If you examine the lamp residue and bring what you find to Lady Kaede at the Shrine, maybe this whole block will stop humming.',
        options: [{ id: 'ayaka_sm_ok', label: 'I’ll inspect the northern lamp.', nextNodeId: null }],
      },
      ayaka_hurt: {
        id: 'ayaka_hurt',
        speakerMood: 'guarded',
        text: 'R-right... I’ll just lock the booth shutters and keep my head down.',
        options: [{ id: 'ayaka_h_ok', label: 'Move on.', nextNodeId: null }],
      },
      ayaka_tea_delivery: {
        id: 'ayaka_tea_delivery',
        speakerMood: 'warm',
        text: 'Wait—is that Mizuki’s roasted yuzu-herb satchel? She always remembers when the station wind turns freezing.',
        options: [
          {
            id: 'ayaka_opt_give_tea',
            label: 'Deliver Mizuki’s herbal satchel quietly.',
            toneTag: 'Assist',
            nextNodeId: 'ayaka_tea_done',
            consequence: {
              advanceQuestAction: { questId: 'q_relationship_midnight_brew', objectiveId: 'obj_brew_deliver_ayaka' },
              setPlayerFlags: ['delivered_yuzu_tea_ayaka'],
              relationshipDelta: { trust: 10, affinity: 12, familiarity: 5 },
              addMemories: ['ayaka_grateful_tea'],
            },
          },
        ],
      },
      ayaka_tea_done: {
        id: 'ayaka_tea_done',
        speakerMood: 'warm',
        text: 'It smells like warm cedar and honey. Please tell Mizuki thank you—it makes finishing this shift so much easier.',
        options: [{ id: 'ayaka_td_ok', label: 'Will do, Ayaka.', nextNodeId: null }],
      },
    },
  },
  {
    id: 'npc_kage_echos',
    name: 'Hanabira ("Petal Drift")',
    title: 'Semi-Awakened Residual Boundary Spirit',
    category: 'supernatural',
    age: 420,
    faction: 'Unaligned Phenomenon',
    homeDistrictId: 'neon_backstreets',
    background:
      'Not a birth-curse of hatred, but an ancient territorial memory clinging to buried Shibuya stone markers. Speaks in measured, archaic cadences.',
    personalityTraits: ['Enigmatic', 'Ancient Cadence', 'Curious About Humans', 'Fickle'],
    goals: ['Remember the boundary oath beneath Kabukicho asphalt', 'Test whether modern sorcerers listen before striking'],
    appearance: {
      baseFighterId: 'choso',
      outfitColor: '#312e81',
      primaryColor: '#c084fc',
      accentColor: '#e9d5ff',
      hairColor: '#cbd5e1',
      accessoryType: 'marks',
      weaponType: 'none',
    },
    initialRelationship: { trust: 0, familiarity: 0, respect: 0, affinity: 0, suspicion: 15, hostility: 5 },
    schedule: [
      {
        id: 'hana_dawn',
        phase: 'dawn',
        startHour: 5,
        endHour: 8,
        districtId: 'shrine_precinct',
        activityLabel: 'Drifting silently below Shrine edge',
        moodBias: 'calm',
        waypoints: [{ x: 32.0, y: 0, z: -26.0, facingYaw: 2.3 }],
      },
      {
        id: 'hana_day',
        phase: 'day',
        startHour: 8,
        endHour: 16.5,
        districtId: 'neon_backstreets',
        activityLabel: 'Hovering beside Weathered Boundary Marker',
        moodBias: 'calm',
        waypoints: [{ x: -50.5, y: 0, z: 26.5, facingYaw: 1.1 }],
      },
      {
        id: 'hana_dusk',
        phase: 'dusk',
        startHour: 16.5,
        endHour: 20,
        districtId: 'neon_backstreets',
        activityLabel: 'Tracing neon reflections in Kabukicho',
        moodBias: 'amused',
        waypoints: [{ x: -52.0, y: 0, z: 42.0, facingYaw: 0.4 }],
      },
      {
        id: 'hana_night',
        phase: 'night',
        startHour: 20,
        endHour: 5,
        districtId: 'neon_backstreets',
        activityLabel: 'Keeping vigil over ancient stone oath',
        moodBias: 'focused',
        waypoints: [{ x: -50.5, y: 0, z: 26.5, facingYaw: 0.9 }],
      },
    ],
    socialTies: [
      {
        targetNpcId: 'npc_kaede_morimoto',
        kind: 'informant',
        summary: 'Tolerates Kaede’s bell rites because she respects older vows.',
        reputationShare: 0.2,
      },
    ],
    knownRumorIds: ['clue_ancient_boundary_stone'],
    entryNodes: [
      {
        nodeId: 'hana_banished_hostile',
        priority: 40,
        condition: { requiredFlags: ['hanabira_banished'] },
      },
      {
        nodeId: 'hana_decision',
        priority: 30,
        condition: {
          requiredQuestsActive: ['q_side_stray_echo'],
          requiredClues: ['clue_ancient_boundary_stone'],
        },
      },
      {
        nodeId: 'hana_harmonized',
        priority: 20,
        condition: { requiredFlags: ['hanabira_harmonized'] },
      },
      {
        nodeId: 'hana_intro',
        priority: 1,
      },
    ],
    nodes: {
      hana_banished_hostile: {
        id: 'hana_banished_hostile',
        speakerMood: 'hostile',
        text: 'Steel and exorcism ink—just like the impatient clerks of every century. You severed our truce. Speak no further.',
        options: [{ id: 'hana_bh_end', label: 'Step away.', nextNodeId: null }],
      },
      hana_harmonized: {
        id: 'hana_harmonized',
        speakerMood: 'warm',
        text: 'The buried stone hums softly beneath neon footsteps tonight. You listened instead of striking, small vessel. Ask what you will of old Shibuya.',
        options: [{ id: 'hana_harm_end', label: 'Until the wind shifts again.', nextNodeId: null }],
      },
      hana_intro: {
        id: 'hana_intro',
        speakerMood: 'calm',
        text: 'Neon hums above iron rails, yet the stone beneath remembers cedar bells. Tell me, young sorcerer—do you carry steel for my shadow, or ears for an older vow?',
        options: [
          {
            id: 'hana_opt_listen',
            label: 'Listen to Petal Drift and examine its boundary stone.',
            toneTag: 'Harmonic',
            nextNodeId: 'hana_start_side',
            condition: { requiredQuestsNotStarted: ['q_side_stray_echo'] },
            consequence: {
              startQuestId: 'q_side_stray_echo',
              advanceQuestAction: { questId: 'q_side_stray_echo', objectiveId: 'obj_echo_speak' },
              relationshipDelta: { familiarity: 5, affinity: 6, trust: 4 },
            },
          },
          { id: 'hana_opt_leave', label: 'Leave the mist undisturbed.', nextNodeId: null },
        ],
      },
      hana_start_side: {
        id: 'hana_start_side',
        speakerMood: 'focused',
        text: 'Touch the weathered boundary marker set along the north alley wall, then choose whether to harmonize our vow or banish me into silence.',
        options: [{ id: 'hana_ss_ok', label: 'I will read the boundary stone.', nextNodeId: null }],
      },
      hana_decision: {
        id: 'hana_decision',
        speakerMood: 'focused',
        text: 'You have read the Heian chisel marks. Now decide: tune the shrine cadence to anchor me peacefully, or drive a sealing spike through this echo?',
        options: [
          {
            id: 'hana_opt_harmonize',
            label: 'Harmonize the Shrine cadence and preserve Petal Drift.',
            toneTag: 'Mercy / Lore',
            nextNodeId: 'hana_harmonize_end',
            consequence: {
              completeDecision: {
                questId: 'q_side_stray_echo',
                objectiveId: 'obj_echo_decision',
                decisionId: 'harmonize_echo',
              },
              setPlayerFlags: ['hanabira_harmonized'],
              setWorldEventFlag: 'world_boundary_echo_harmonized',
              relationshipDelta: { trust: 18, respect: 15, affinity: 18, hostility: -10 },
              addMemories: ['hana_honored_vow'],
            },
          },
          {
            id: 'hana_opt_banish',
            label: 'Drive a sealing spike to forcibly banish the residual echo.',
            toneTag: 'Exorcism (Irreversible)',
            nextNodeId: 'hana_banish_end',
            consequence: {
              completeDecision: {
                questId: 'q_side_stray_echo',
                objectiveId: 'obj_echo_decision',
                decisionId: 'banish_echo',
              },
              setPlayerFlags: ['hanabira_banished'],
              setWorldEventFlag: 'world_boundary_echo_banished',
              relationshipDelta: { trust: -30, affinity: -35, hostility: 65, suspicion: 25 },
              addMemories: ['hana_betrayed_by_spike'],
            },
          },
        ],
      },
      hana_harmonize_end: {
        id: 'hana_harmonize_end',
        speakerMood: 'warm',
        text: 'The ward tremor stills. When Shibuya’s deeper curses stir in later eras, remember the cedar cadence.',
        options: [{ id: 'hana_he_ok', label: 'Peace to the stone.', nextNodeId: null }],
      },
      hana_banish_end: {
        id: 'hana_banish_end',
        speakerMood: 'hostile',
        text: 'Cold iron bites deep... You bought Headquarters a quiet alley and lost an older witness forever.',
        options: [{ id: 'hana_be_ok', label: 'Close the seal.', nextNodeId: null }],
      },
    },
  },
];

export function getNpcDefinition(npcId: string): NpcDefinition | undefined {
  return SHIBUYA_NPCS.find((n) => n.id === npcId);
}

export function getRumorClueDefinition(clueId: string): RumorClueDef | undefined {
  return SHIBUYA_RUMORS_AND_CLUES.find((c) => c.id === clueId);
}

export function createDefaultRelationship(npc: NpcDefinition): PlayerNpcRelationship {
  return {
    npcId: npc.id,
    trust: npc.initialRelationship.trust ?? 0,
    familiarity: npc.initialRelationship.familiarity ?? 0,
    respect: npc.initialRelationship.respect ?? 0,
    affinity: npc.initialRelationship.affinity ?? 0,
    suspicion: npc.initialRelationship.suspicion ?? 10,
    hostility: npc.initialRelationship.hostility ?? 0,
    lastMood: npc.schedule[0]?.moodBias ?? 'calm',
    talkCount: 0,
    lastTalkWorldDay: 0,
    memories: [],
    brokenPromises: 0,
    keptPromises: 0,
  };
}

export function createEmptyPlayerJournal(nowMs = Date.now()): PlayerJournalState {
  const relationships: Record<string, PlayerNpcRelationship> = {};
  for (const npc of SHIBUYA_NPCS) {
    relationships[npc.id] = createDefaultRelationship(npc);
  }
  return {
    relationships,
    quests: {},
    discoveredClues: [],
    verifiedClues: [],
    inventoryItems: [],
    playerFlags: [],
    claimedRewardIds: [],
    updatedAtMs: nowMs,
  };
}

function clampDim(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function applyRelationshipDelta(
  rel: PlayerNpcRelationship,
  delta: RelationshipDelta,
): PlayerNpcRelationship {
  if (delta.trust) rel.trust = clampDim(rel.trust + delta.trust, -100, 100);
  if (delta.familiarity) rel.familiarity = clampDim(rel.familiarity + delta.familiarity, 0, 100);
  if (delta.respect) rel.respect = clampDim(rel.respect + delta.respect, -100, 100);
  if (delta.affinity) rel.affinity = clampDim(rel.affinity + delta.affinity, -100, 100);
  if (delta.suspicion) rel.suspicion = clampDim(rel.suspicion + delta.suspicion, 0, 100);
  if (delta.hostility) rel.hostility = clampDim(rel.hostility + delta.hostility, 0, 100);
  return rel;
}

export function propagateSocialReputation(
  journal: PlayerJournalState,
  sourceNpcId: string,
  delta: RelationshipDelta,
  worldDay: number,
): void {
  const sourceNpc = getNpcDefinition(sourceNpcId);
  if (!sourceNpc) return;
  const sigMagnitude =
    Math.abs(delta.trust ?? 0) + Math.abs(delta.respect ?? 0) + Math.abs(delta.hostility ?? 0);
  if (sigMagnitude < 6) return;

  for (const tie of sourceNpc.socialTies) {
    const targetNpc = getNpcDefinition(tie.targetNpcId);
    if (!targetNpc) continue;
    const targetRel = journal.relationships[tie.targetNpcId] ?? createDefaultRelationship(targetNpc);
    journal.relationships[tie.targetNpcId] = targetRel;

    const w = tie.reputationShare;
    applyRelationshipDelta(targetRel, {
      trust: delta.trust ? Math.round(delta.trust * w * 0.5) : 0,
      respect: delta.respect ? Math.round(delta.respect * w * 0.5) : 0,
      suspicion:
        w < 0 && (delta.trust ?? 0) > 6
          ? Math.round((delta.trust ?? 0) * Math.abs(w) * 0.4)
          : delta.suspicion
            ? Math.round(delta.suspicion * Math.max(0, w) * 0.4)
            : 0,
    });

    if ((delta.trust ?? 0) >= 10 || (delta.respect ?? 0) >= 10) {
      const memTag =
        sourceNpcId === 'npc_kurogane_rei'
          ? 'heard_rei_praise'
          : sourceNpcId === 'npc_kaede_morimoto'
            ? 'heard_kaede_praise'
            : `heard_${sourceNpcId}_favorable_${worldDay}`;
      if (w > 0 && !targetRel.memories.includes(memTag) && targetRel.memories.length < 24) {
        targetRel.memories.push(memTag);
      }
    }
  }
}

export interface DialogueEvalContext {
  profile: OpenWorldCharacterProfile;
  journal: PlayerJournalState;
  npcId: string;
  timePhase: TimeOfDayPhase;
  worldEventFlags: string[];
  playerSociety?: PlayerSocietyState;
  society?: GlobalWorldSocietyState;
}

export function evaluateDialogueCondition(
  cond: DialogueCondition | undefined,
  ctx: DialogueEvalContext,
): boolean {
  if (!cond) return true;
  const rel = ctx.journal.relationships[ctx.npcId];
  const trust = rel?.trust ?? 0;
  const fam = rel?.familiarity ?? 0;
  const resp = rel?.respect ?? 0;
  const susp = rel?.suspicion ?? 0;
  const host = rel?.hostility ?? 0;
  const memories = rel?.memories ?? [];

  if (cond.minTrust !== undefined && trust < cond.minTrust) return false;
  if (cond.maxTrust !== undefined && trust > cond.maxTrust) return false;
  if (cond.minFamiliarity !== undefined && fam < cond.minFamiliarity) return false;
  if (cond.minRespect !== undefined && resp < cond.minRespect) return false;
  if (cond.minSuspicion !== undefined && susp < cond.minSuspicion) return false;
  if (cond.maxSuspicion !== undefined && susp > cond.maxSuspicion) return false;
  if (cond.maxHostility !== undefined && host > cond.maxHostility) return false;

  if (cond.allowedTimePhases && !cond.allowedTimePhases.includes(ctx.timePhase)) return false;
  if (
    cond.minTrainingSessions !== undefined &&
    ctx.profile.progression.totalTrainingSessions < cond.minTrainingSessions
  ) {
    return false;
  }
  if (
    cond.requiredDiscoveredDistricts !== undefined &&
    ctx.profile.discoveredLocations.length < cond.requiredDiscoveredDistricts
  ) {
    return false;
  }

  if (cond.minPublicReputation !== undefined) {
    if ((ctx.playerSociety?.reputation.publicReputation ?? 0) < cond.minPublicReputation) return false;
  }
  if (cond.minSorcererReputation !== undefined) {
    if ((ctx.playerSociety?.reputation.sorcererReputation ?? 0) < cond.minSorcererReputation) return false;
  }
  if (cond.minOrgStanding) {
    const val = ctx.playerSociety?.reputation.organizationalStanding[cond.minOrgStanding.orgId] ?? 0;
    if (val < cond.minOrgStanding.value) return false;
  }
  if (cond.activeWorldEventTemplateIds && cond.activeWorldEventTemplateIds.length > 0) {
    const activeSet = new Set((ctx.society?.activeEvents ?? []).map((e) => e.templateId));
    if (!cond.activeWorldEventTemplateIds.some((tid) => activeSet.has(tid))) return false;
  }

  for (const m of cond.requiredMemories ?? []) {
    if (!memories.includes(m)) return false;
  }
  for (const m of cond.forbiddenMemories ?? []) {
    if (memories.includes(m)) return false;
  }
  const allFlags = new Set([...ctx.journal.playerFlags, ...ctx.worldEventFlags]);
  for (const f of cond.requiredFlags ?? []) {
    if (!allFlags.has(f)) return false;
  }
  for (const f of cond.forbiddenFlags ?? []) {
    if (allFlags.has(f)) return false;
  }
  for (const c of cond.requiredClues ?? []) {
    if (!ctx.journal.discoveredClues.includes(c)) return false;
  }
  for (const q of cond.requiredQuestsActive ?? []) {
    if (ctx.journal.quests[q]?.status !== 'active') return false;
  }
  for (const q of cond.requiredQuestsCompleted ?? []) {
    if (ctx.journal.quests[q]?.status !== 'completed') return false;
  }
  for (const q of cond.requiredQuestsNotStarted ?? []) {
    if (ctx.journal.quests[q] !== undefined) return false;
  }
  return true;
}

export function computeNpcMood(
  npc: NpcDefinition,
  slotMood: NpcMood,
  rel: PlayerNpcRelationship,
  nodeMood?: NpcMood,
): NpcMood {
  if (rel.hostility >= 50) return 'hostile';
  if (nodeMood) return nodeMood;
  if (rel.suspicion >= 40) return 'suspicious';
  if (rel.trust >= 25 && rel.affinity >= 15) return 'warm';
  return slotMood;
}

export function selectEntryNodeForNpc(npc: NpcDefinition, ctx: DialogueEvalContext): DialogueNodeDef {
  const sorted = [...npc.entryNodes].sort((a, b) => b.priority - a.priority);
  for (const entry of sorted) {
    if (evaluateDialogueCondition(entry.condition, ctx)) {
      const node = npc.nodes[entry.nodeId];
      if (node) return node;
    }
  }
  return Object.values(npc.nodes)[0];
}

export function buildNpcDialogueView(
  npc: NpcDefinition,
  runtime: { activityLabel: string; moodBias: NpcMood },
  ctx: DialogueEvalContext,
  nodeId?: string,
): OpenWorldDialogueView {
  const rel = ctx.journal.relationships[npc.id] ?? createDefaultRelationship(npc);
  const node = (nodeId && npc.nodes[nodeId]) || selectEntryNodeForNpc(npc, ctx);
  const reactiveNotes = (node.reactiveNotes ?? [])
    .filter((rn) => evaluateDialogueCondition(rn.condition, ctx))
    .map((rn) => rn.text);

  if (ctx.society && ctx.playerSociety) {
    const rep = ctx.playerSociety.reputation;
    if (npc.id === 'npc_hayakawa_jun') {
      const siibOrg = ctx.society.organizations.org_siib;
      if (siibOrg && siibOrg.corruptionLevel >= 40) {
        reactiveNotes.push('Hayakawa lowers his voice: Bureau internal leaks are tightening every audit this week.');
      }
      if ((rep.organizationalStanding.org_ash_market ?? 0) >= 20) {
        reactiveNotes.push('Hayakawa narrows his eyes: Your name keeps turning up near Kabukicho grey-market manifests.');
      } else if (rep.professionalCredibility >= 20) {
        reactiveNotes.push('Hayakawa nods curtly: Your field reports carry weight with the Bureau desk.');
      }
    } else if (npc.id === 'npc_mizuki_sato') {
      const cafe = ctx.society.businesses.biz_night_cafe;
      if (cafe?.shortageWarning) {
        reactiveNotes.push(`Mizuki glances at the counter shelf: "${cafe.shortageWarning}"`);
      }
      if (rep.publicReputation >= 20) {
        reactiveNotes.push('Mizuki smiles warmly: Neighborhood regulars speak well of how you look after Shibuya streets.');
      }
    } else if (npc.id === 'npc_kurogane_rei') {
      const jTech = ctx.society.organizations.org_jujutsu_tech;
      if (jTech && jTech.leaderName !== 'Rei Kurogane') {
        reactiveNotes.push(`Rei folds his arms: Since ${jTech.leaderName} took the Detachment helm, discipline expectations shifted.`);
      }
      if (rep.sorcererReputation >= 25) {
        reactiveNotes.push('Rei acknowledges your track record: Field instructors across Tokyo know your name now.');
      }
    } else if (npc.id === 'npc_kuroba_jin') {
      const ash = ctx.society.businesses.biz_ash_brokerage;
      if (ash && !ash.isOpen) {
        reactiveNotes.push('Jin checks his watch: Ash Alley Exchange only opens past dusk (17:00–05:00).');
      }
      if (rep.fearNotoriety >= 20) {
        reactiveNotes.push('Jin smirks thinly: Backstreet runners give you plenty of berth lately.');
      }
    } else if (npc.id === 'npc_kaede_morimoto') {
      const kamo = ctx.society.clans.clan_kamo;
      if (kamo && kamo.successionStatus !== 'stable') {
        reactiveNotes.push(`Kaede sighs softly: Kamo House elders are restless—succession posture is ${kamo.successionStatus}.`);
      }
    }
    const emergency = ctx.society.activeEvents.find((e) => e.category === 'district_emergency');
    if (emergency && !reactiveNotes.some((n) => n.includes(emergency.title))) {
      reactiveNotes.push(`Current Shibuya bulletin: ${emergency.title} (${emergency.districtId.replace(/_/g, ' ')}).`);
    }
  }

  const visibleOptions = node.options
    .filter((opt) => evaluateDialogueCondition(opt.condition, ctx))
    .map((opt) => ({
      id: opt.id,
      label: opt.label,
      toneTag: opt.toneTag,
      closesDialogue: opt.nextNodeId === null,
    }));

  const mood = computeNpcMood(npc, runtime.moodBias, rel, node.speakerMood);

  return {
    npcId: npc.id,
    npcName: npc.name,
    npcTitle: npc.title,
    category: npc.category,
    faction: npc.faction,
    personalityTraits: npc.personalityTraits,
    activityLabel: runtime.activityLabel,
    mood,
    nodeId: node.id,
    text: node.text,
    reactiveNotes,
    options: visibleOptions,
    relationship: { ...rel, memories: [...rel.memories] },
    socialTies: npc.socialTies.map((t) => ({
      targetNpcId: t.targetNpcId,
      targetName: getNpcDefinition(t.targetNpcId)?.name ?? t.targetNpcId,
      kind: t.kind,
      summary: t.summary,
    })),
  };
}

export interface NpcRuntimeRecord {
  def: NpcDefinition;
  x: number;
  y: number;
  z: number;
  yaw: number;
  isMoving: boolean;
  slotId: string;
  districtId: string;
  activityLabel: string;
  moodBias: NpcMood;
  waypointIndex: number;
  waitTimerSec: number;
  talkingPlayerIds: Set<string>;
}

export function getScheduleSlotForHour(npc: NpcDefinition, hour: number): NpcScheduleSlot {
  const h = ((hour % 24) + 24) % 24;
  for (const slot of npc.schedule) {
    if (slot.startHour <= slot.endHour) {
      if (h >= slot.startHour && h < slot.endHour) return slot;
    } else {
      // Wraps midnight (e.g., 20..5)
      if (h >= slot.startHour || h < slot.endHour) return slot;
    }
  }
  return npc.schedule[0];
}

export function createInitialNpcRuntimeMap(worldHour = INITIAL_WORLD_HOUR): Map<string, NpcRuntimeRecord> {
  const map = new Map<string, NpcRuntimeRecord>();
  for (const npc of SHIBUYA_NPCS) {
    const slot = getScheduleSlotForHour(npc, worldHour);
    const wp = slot.waypoints[0] ?? { x: 0, y: 0, z: 0, facingYaw: 0 };
    map.set(npc.id, {
      def: npc,
      x: wp.x,
      y: getOpenWorldGroundHeight(wp.x, wp.z),
      z: wp.z,
      yaw: wp.facingYaw ?? 0,
      isMoving: false,
      slotId: slot.id,
      districtId: slot.districtId,
      activityLabel: slot.activityLabel,
      moodBias: slot.moodBias,
      waypointIndex: 0,
      waitTimerSec: 2.0,
      talkingPlayerIds: new Set(),
    });
  }
  return map;
}

export function stepNpcRuntimeMap(
  npcs: Map<string, NpcRuntimeRecord>,
  worldHour: number,
  activePlayerPositions: Array<{ x: number; z: number }>,
  dt: number,
): void {
  const walkSpeed = 3.1; // Smooth walking speed (no abrupt teleport snaps)

  for (const rec of npcs.values()) {
    const slot = getScheduleSlotForHour(rec.def, worldHour);
    if (slot.id !== rec.slotId) {
      rec.slotId = slot.id;
      rec.districtId = slot.districtId;
      rec.activityLabel = slot.activityLabel;
      rec.moodBias = slot.moodBias;
      rec.waypointIndex = 0;
      rec.waitTimerSec = 0.5;
    }

    // Pause while engaged in active dialogue and face the nearest conversationalist
    if (rec.talkingPlayerIds.size > 0) {
      rec.isMoving = false;
      continue;
    }

    const waypoints = slot.waypoints;
    if (waypoints.length === 0) continue;
    const target = waypoints[rec.waypointIndex % waypoints.length];

    // Check if any active player is within 34m to run full smooth per-frame animation vs lightweight background advance
    const isNearAnyPlayer = activePlayerPositions.some(
      (p) => Math.hypot(p.x - rec.x, p.z - rec.z) <= 34,
    );

    const dx = target.x - rec.x;
    const dz = target.z - rec.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 0.35) {
      const stepDist = Math.min(dist, walkSpeed * dt * (isNearAnyPlayer ? 1.0 : 1.15));
      rec.x += (dx / dist) * stepDist;
      rec.z += (dz / dist) * stepDist;
      rec.y = getOpenWorldGroundHeight(rec.x, rec.z);
      rec.yaw = Math.atan2(-dx, -dz);
      rec.isMoving = true;
    } else {
      rec.x = target.x;
      rec.z = target.z;
      rec.y = getOpenWorldGroundHeight(rec.x, rec.z);
      if (target.facingYaw !== undefined) {
        rec.yaw = target.facingYaw;
      }
      rec.isMoving = false;
      if (waypoints.length > 1) {
        rec.waitTimerSec -= dt;
        if (rec.waitTimerSec <= 0) {
          rec.waypointIndex = (rec.waypointIndex + 1) % waypoints.length;
          rec.waitTimerSec = 4.5;
        }
      }
    }
  }
}

export function serializeNpcSnapshots(npcs: Map<string, NpcRuntimeRecord>): NetNpcSnapshot[] {
  const out: NetNpcSnapshot[] = [];
  for (const rec of npcs.values()) {
    out.push({
      id: rec.def.id,
      name: rec.def.name,
      title: rec.def.title,
      category: rec.def.category,
      districtId: rec.districtId,
      activityLabel: rec.activityLabel,
      mood: rec.moodBias,
      x: Number(rec.x.toFixed(2)),
      y: Number(rec.y.toFixed(2)),
      z: Number(rec.z.toFixed(2)),
      yaw: Number(rec.yaw.toFixed(3)),
      isMoving: rec.isMoving,
      isTalking: rec.talkingPlayerIds.size > 0,
      appearance: rec.def.appearance,
    });
  }
  return out;
}

export function findDialogueOption(
  npc: NpcDefinition,
  nodeId: string,
  optionId: string,
): { node: DialogueNodeDef; option: NonNullable<DialogueNodeDef['options'][number]> } | null {
  const node = npc.nodes[nodeId];
  if (!node) return null;
  const opt = node.options.find((o) => o.id === optionId);
  if (!opt) return null;
  return { node, option: opt };
}
