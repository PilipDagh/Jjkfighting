import type { PlayableId, AccessoryVisualType, WeaponVisualType } from '../game/rosterData';

export type NpcCategory =
  | 'civilian'
  | 'student'
  | 'experienced_sorcerer'
  | 'instructor'
  | 'independent_sorcerer'
  | 'shopkeeper'
  | 'investigator'
  | 'organization_rep'
  | 'supernatural';

export type TimeOfDayPhase = 'dawn' | 'day' | 'dusk' | 'night';

export type NpcMood =
  | 'calm'
  | 'guarded'
  | 'focused'
  | 'impatient'
  | 'warm'
  | 'suspicious'
  | 'uneasy'
  | 'amused'
  | 'hostile';

export interface NpcAppearanceConfig {
  baseFighterId: PlayableId;
  outfitColor: string;
  primaryColor: string;
  accentColor: string;
  hairColor: string;
  skinColor?: string;
  accessoryType: AccessoryVisualType;
  weaponType: WeaponVisualType;
}

export interface NpcWaypoint {
  x: number;
  y: number;
  z: number;
  facingYaw?: number;
}

export interface NpcScheduleSlot {
  id: string;
  phase: TimeOfDayPhase;
  startHour: number;
  endHour: number;
  districtId: string;
  activityLabel: string;
  moodBias: NpcMood;
  waypoints: NpcWaypoint[];
}

export type NpcSocialTieKind =
  | 'mentor_student'
  | 'colleague'
  | 'rival'
  | 'trusted_ally'
  | 'distrust'
  | 'informant';

export interface NpcSocialTie {
  targetNpcId: string;
  kind: NpcSocialTieKind;
  summary: string;
  /** Weight from -1 to +1 controlling word-of-mouth reputation propagation */
  reputationShare: number;
}

export type RelationshipDimension =
  | 'trust'
  | 'familiarity'
  | 'respect'
  | 'affinity'
  | 'suspicion'
  | 'hostility';

export interface PlayerNpcRelationship {
  npcId: string;
  trust: number; // -100..100
  familiarity: number; // 0..100
  respect: number; // -100..100
  affinity: number; // -100..100
  suspicion: number; // 0..100
  hostility: number; // 0..100
  lastMood: NpcMood;
  talkCount: number;
  lastTalkWorldDay: number;
  memories: string[];
  brokenPromises: number;
  keptPromises: number;
}

export type RumorReliability = 'truthful' | 'partial' | 'mistaken' | 'biased' | 'concealed';

export interface RumorClueDef {
  id: string;
  title: string;
  summary: string;
  sourceNpcId?: string;
  districtId: string;
  reliability: RumorReliability;
  /** Optional quest this clue contributes toward */
  questId?: string;
  /** Optional world coordinates for 3D scene investigation marker */
  sceneNode?: {
    x: number;
    y: number;
    z: number;
    radius: number;
    label: string;
    color: string;
  };
}

export interface DialogueCondition {
  minTrust?: number;
  maxTrust?: number;
  minFamiliarity?: number;
  minRespect?: number;
  maxSuspicion?: number;
  minSuspicion?: number;
  maxHostility?: number;
  requiredMemories?: string[];
  forbiddenMemories?: string[];
  requiredFlags?: string[];
  forbiddenFlags?: string[];
  requiredClues?: string[];
  requiredQuestsActive?: string[];
  requiredQuestsCompleted?: string[];
  requiredQuestsNotStarted?: string[];
  minTrainingSessions?: number;
  requiredDiscoveredDistricts?: number;
  allowedTimePhases?: TimeOfDayPhase[];
  minPublicReputation?: number;
  minSorcererReputation?: number;
  minOrgStanding?: { orgId: string; value: number };
  activeWorldEventTemplateIds?: string[];
}

export interface RelationshipDelta {
  trust?: number;
  familiarity?: number;
  respect?: number;
  affinity?: number;
  suspicion?: number;
  hostility?: number;
}

export interface DialogueConsequence {
  relationshipDelta?: RelationshipDelta;
  addMemories?: string[];
  removeMemories?: string[];
  setPlayerFlags?: string[];
  clearPlayerFlags?: string[];
  grantClues?: string[];
  verifyClues?: string[];
  grantItems?: string[];
  consumeItems?: string[];
  startQuestId?: string;
  advanceQuestAction?: {
    questId: string;
    objectiveId: string;
  };
  completeDecision?: {
    questId: string;
    objectiveId: string;
    decisionId: string;
    lockoutBranches?: string[];
    failQuestId?: string;
  };
  /** World-level shared event flag triggered for instance */
  setWorldEventFlag?: string;
  keptPromise?: boolean;
  brokenPromise?: boolean;
  cooldownKey?: string;
}

export interface DialogueOptionDef {
  id: string;
  label: string;
  toneTag?: string;
  nextNodeId: string | null; // null closes dialogue
  condition?: DialogueCondition;
  consequence?: DialogueConsequence;
}

export interface DialogueNodeDef {
  id: string;
  speakerMood?: NpcMood;
  text: string;
  /** Optional reactive addendum lines appended when matching conditions hold */
  reactiveNotes?: Array<{
    condition: DialogueCondition;
    text: string;
  }>;
  options: DialogueOptionDef[];
}

export interface NpcDefinition {
  id: string;
  name: string;
  title: string;
  category: NpcCategory;
  age: number;
  faction: string;
  homeDistrictId: string;
  background: string;
  personalityTraits: string[];
  goals: string[];
  appearance: NpcAppearanceConfig;
  initialRelationship: Partial<Record<RelationshipDimension, number>>;
  schedule: NpcScheduleSlot[];
  socialTies: NpcSocialTie[];
  knownRumorIds: string[];
  entryNodes: Array<{
    nodeId: string;
    priority: number;
    condition?: DialogueCondition;
  }>;
  nodes: Record<string, DialogueNodeDef>;
}

export type QuestCategory =
  | 'main_story'
  | 'side'
  | 'investigation'
  | 'training_assignment'
  | 'relationship'
  | 'exploration'
  | 'cooperative'
  | 'repeatable';

export type QuestObjectiveType =
  | 'speak_npc'
  | 'visit_location'
  | 'investigate_clue'
  | 'collect_item'
  | 'complete_training'
  | 'defeat_anomaly'
  | 'assist_npc'
  | 'discover_info'
  | 'make_decision';

export interface QuestObjectiveDef {
  id: string;
  stage: number;
  type: QuestObjectiveType;
  description: string;
  targetId: string; // npcId, districtId, clueId, itemId, trainingId, anomalyId, or decision group
  requiredCount: number;
  optional?: boolean;
  hintDistrictId?: string;
}

export interface QuestPrerequisites {
  minLevelMastery?: number;
  minTrainingSessions?: number;
  completedQuests?: string[];
  minNpcTrust?: { npcId: string; value: number };
  minNpcRespect?: { npcId: string; value: number };
  requiredMemories?: Array<{ npcId: string; memory: string }>;
  forbiddenFlags?: string[];
  requiresParty?: boolean;
}

export interface QuestRewardDef {
  summary: string;
  masteryXp?: number;
  cursedRemnants?: number;
  ceRestore?: number;
  fatigueRelief?: number;
  relationshipBonuses?: Array<{ npcId: string; delta: RelationshipDelta; addMemory?: string }>;
  unlockWorldFlag?: string;
  unlockClueId?: string;
}

export interface QuestDefinition {
  id: string;
  title: string;
  category: QuestCategory;
  giverNpcId: string;
  summary: string;
  cooperativeSupported: boolean;
  repeatableCooldownSec?: number;
  prerequisites?: QuestPrerequisites;
  objectives: QuestObjectiveDef[];
  reward: QuestRewardDef;
  failureConditionSummary?: string;
}

export type QuestStatus = 'active' | 'completed' | 'failed' | 'locked';

export interface PlayerQuestProgress {
  questId: string;
  status: QuestStatus;
  objectiveProgress: Record<string, number>;
  chosenDecisions: Record<string, string>;
  acceptedAtDay: number;
  completedAtDay?: number;
  lastRepeatableAtMs?: number;
  repeatCount: number;
  failureReason?: string;
  rewardClaimed: boolean;
}

export interface OpenWorldAnomalyDef {
  id: string;
  name: string;
  districtId: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  maxIntegrity: number;
  color: string;
  questId?: string;
  objectiveId?: string;
  recommendedGroupSize: number;
}

export interface OpenWorldAnomalyState {
  id: string;
  name: string;
  districtId: string;
  x: number;
  y: number;
  z: number;
  integrity: number;
  maxIntegrity: number;
  active: boolean;
  respawnSec: number;
  color: string;
}

export interface NetNpcSnapshot {
  id: string;
  name: string;
  title: string;
  category: NpcCategory;
  districtId: string;
  activityLabel: string;
  mood: NpcMood;
  x: number;
  y: number;
  z: number;
  yaw: number;
  isMoving: boolean;
  isTalking: boolean;
  appearance: NpcAppearanceConfig;
}

export interface CoOpPartyMember {
  playerId: string;
  name: string;
  districtId: string;
  connected: boolean;
  role: 'leader' | 'member';
}

export interface CoOpPartyState {
  partyId: string;
  partyName: string;
  leaderId: string;
  activeSharedQuestId: string | null;
  members: CoOpPartyMember[];
  createdAtMs: number;
}

export interface PlayerJournalState {
  relationships: Record<string, PlayerNpcRelationship>;
  quests: Record<string, PlayerQuestProgress>;
  discoveredClues: string[];
  verifiedClues: string[];
  inventoryItems: string[];
  playerFlags: string[];
  claimedRewardIds: string[];
  updatedAtMs: number;
}

export interface OpenWorldDialogueView {
  npcId: string;
  npcName: string;
  npcTitle: string;
  category: NpcCategory;
  faction: string;
  personalityTraits: string[];
  activityLabel: string;
  mood: NpcMood;
  nodeId: string;
  text: string;
  reactiveNotes: string[];
  options: Array<{
    id: string;
    label: string;
    toneTag?: string;
    closesDialogue: boolean;
  }>;
  relationship: PlayerNpcRelationship;
  socialTies: Array<{
    targetNpcId: string;
    targetName: string;
    kind: NpcSocialTieKind;
    summary: string;
  }>;
}

export interface OpenWorldSimulationSnapshot {
  worldClockSec: number;
  worldHour: number;
  timePhase: TimeOfDayPhase;
  worldDay: number;
  npcs: NetNpcSnapshot[];
  anomalies: OpenWorldAnomalyState[];
  worldEventFlags: string[];
}
