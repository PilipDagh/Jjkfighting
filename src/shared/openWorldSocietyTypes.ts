import type { HistoricalEra } from './openWorldTypes.ts';

export const VALID_ORG_IDS = [
  'org_jujutsu_tech',
  'org_siib',
  'org_kamo_clan',
  'org_zenin_remnant',
  'org_independent_union',
  'org_takamine_forge',
  'org_curse_espresso',
  'org_ash_market',
  'org_pale_veil_sect',
] as const;

export type OrganizationId = (typeof VALID_ORG_IDS)[number];

export const VALID_CLAN_IDS = [
  'clan_kamo',
  'clan_zenin',
  'clan_gojo_branch',
  'clan_inagawa_minor',
] as const;

export type ClanId = (typeof VALID_CLAN_IDS)[number];

export const VALID_BUSINESS_IDS = [
  'biz_night_cafe',
  'biz_takamine_forge',
  'biz_shrine_apothecary',
  'biz_bureau_quartermaster',
  'biz_ash_brokerage',
] as const;

export type BusinessId = (typeof VALID_BUSINESS_IDS)[number];

export const VALID_MARKET_ITEM_IDS = [
  'item_yuzu_tonic',
  'item_ward_talisman',
  'item_containment_seal',
  'item_iron_cestus',
  'item_cursed_kodachi',
  'item_kamo_blood_ink',
  'item_respite_ration',
  'item_shadow_cloak_pin',
  'item_stabilizer_core',
] as const;

export type MarketItemId = (typeof VALID_MARKET_ITEM_IDS)[number];

export type OrganizationArchetype =
  | 'traditional_clan'
  | 'jujutsu_school'
  | 'official_institution'
  | 'investigation_bureau'
  | 'independent_guild'
  | 'cursed_tool_supplier'
  | 'medical_support'
  | 'black_market'
  | 'civilian_community'
  | 'ideological_sect';

export type PoliticalStance =
  | 'traditionalist'
  | 'reformist'
  | 'institutional'
  | 'mercantile'
  | 'populist'
  | 'clandestine';

export type OrgRelationshipStance =
  | 'allied'
  | 'cooperative'
  | 'neutral'
  | 'competitive'
  | 'distrustful'
  | 'hostile';

export type BusinessCondition = 'thriving' | 'steady' | 'strained' | 'shortage' | 'damaged';

export interface OrganizationRankDef {
  index: number;
  title: string;
  minStanding: number;
  minCredibility: number;
  dailyStipendYen: number;
  privilegeSummary: string;
}

export interface OrganizationContractDef {
  id: string;
  title: string;
  description: string;
  districtId: string;
  minRankIndex: number;
  fatigueCost: number;
  ceCost: number;
  basePayYen: number;
  standingGain: number;
  credibilityGain: number;
  sorcererRepGain: number;
  publicRepGain: number;
  cooldownSec: number;
}

export interface OrganizationDefinition {
  id: OrganizationId;
  name: string;
  shortName: string;
  archetype: OrganizationArchetype;
  foundingEra: HistoricalEra;
  homeDistrictId: string;
  history: string;
  goals: string[];
  defaultStance: PoliticalStance;
  isPublic: boolean;
  joinable: boolean;
  allowsZeroCe: boolean;
  linkedClanId?: ClanId;
  initialLeader: {
    npcId?: string;
    name: string;
    title: string;
  };
  candidateSuccessors: Array<{
    name: string;
    title: string;
    stance: PoliticalStance;
  }>;
  ranks: OrganizationRankDef[];
  contracts: OrganizationContractDef[];
  keyMemberNpcIds: string[];
}

export interface OrganizationRuntimeState {
  id: OrganizationId;
  leaderNpcId?: string;
  leaderName: string;
  leaderTitle: string;
  leaderTenureCycles: number;
  successorName: string;
  leadershipStability: number; // 0..100
  treasuryYen: number;
  influence: number; // 0..100
  publicReputation: number; // -100..100
  corruptionLevel: number; // 0..100
  internalTension: number; // 0..100
  politicalStance: PoliticalStance;
  activeAgenda: string;
  recentActions: string[];
  memoryLog: string[];
}

export interface OrganizationRelationshipEdge {
  orgA: OrganizationId;
  orgB: OrganizationId;
  stance: OrgRelationshipStance;
  score: number; // -100..100
  reason: string;
}

export interface ClanDefinition {
  id: ClanId;
  name: string;
  foundingEra: HistoricalEra;
  primaryOrgId: OrganizationId;
  statusTier: 'Three Great Clans' | 'Cadet House' | 'Minor Lineage';
  history: string;
  knownTraditions: string[];
  successionDoctrine: string;
  expectations: string[];
  rivalClanId?: ClanId;
}

export interface ClanRuntimeState {
  id: ClanId;
  headName: string;
  heirName: string;
  authority: number; // 0..100
  lineageCohesion: number; // 0..100
  doctrineStrictness: number; // 0..100
  successionStatus: 'stable' | 'contested' | 'transitioning';
  recentDecree: string;
}

export interface MarketItemDef {
  id: MarketItemId;
  name: string;
  category: 'medical' | 'talisman' | 'cursed_tool' | 'material';
  grade: 'Civilian' | 'Grade 3' | 'Grade 2' | 'Grade 1';
  basePriceYen: number;
  description: string;
  effectSummary: string;
  illegalInPublic: boolean;
  ceRestore?: number;
  fatigueRelief?: number;
  remnantBonus?: number;
}

export interface BusinessDefinition {
  id: BusinessId;
  name: string;
  districtId: string;
  ownerOrgId: OrganizationId;
  supplierOrgId: OrganizationId;
  category: 'cafe' | 'foundry' | 'apothecary' | 'quartermaster' | 'black_market';
  description: string;
  openHour: number;
  closeHour: number;
  shiftTitle: string;
  shiftBaseWageYen: number;
  shiftFatigueCost: number;
  stockedItemIds: MarketItemId[];
}

export interface BusinessItemStock {
  itemId: MarketItemId;
  stock: number;
  maxStock: number;
  demandFactor: number; // 0.6..2.2
  currentPriceYen: number;
}

export interface BusinessRuntimeState {
  id: BusinessId;
  treasuryYen: number;
  condition: BusinessCondition;
  isOpen: boolean;
  shortageWarning: string | null;
  inventory: Record<string, BusinessItemStock>;
}

export type WorldEventCategory =
  | 'organizational_dispute'
  | 'leadership_change'
  | 'supply_shortage'
  | 'scandal'
  | 'alliance_shift'
  | 'investigation_surge'
  | 'district_emergency'
  | 'economic_boom'
  | 'public_gathering';

export interface WorldEventInstance {
  id: string;
  templateId: string;
  title: string;
  category: WorldEventCategory;
  districtId: string;
  involvedOrgIds: OrganizationId[];
  startCycle: number;
  endCycle: number;
  status: 'active' | 'resolved';
  severity: 1 | 2 | 3;
  publicAccount: string;
  secretAccount: string;
  consequencesApplied: boolean;
  resolutionSummary?: string;
}

export interface NewsBulletinEntry {
  id: string;
  cycle: number;
  simDay: number;
  outletName: string;
  biasOrgId?: OrganizationId;
  headline: string;
  summary: string;
  reliability: 'verified' | 'official_spin' | 'rumor' | 'redacted';
  linkedEventId?: string;
  secretTruth?: string;
}

export interface HistoricalRecordEntry {
  id: string;
  cycle: number;
  simDay: number;
  title: string;
  publicRecord: string;
  suppressedTruth?: string;
  involvedOrgIds: OrganizationId[];
}

export interface DistrictConditionState {
  districtId: string;
  damageLevel: number; // 0..100
  patrolStrength: number; // 0..100
  commercialActivity: number; // 0..100
  controllingOrgId: OrganizationId;
}

export interface GlobalWorldSocietyState {
  version: number;
  simCycle: number;
  worldDay: number;
  lastCatchUpRealMs: number;
  offlineCyclesAppliedLastBoot: number;
  remnantExchangeRateYen: number;
  organizations: Record<OrganizationId, OrganizationRuntimeState>;
  clans: Record<ClanId, ClanRuntimeState>;
  relationships: OrganizationRelationshipEdge[];
  businesses: Record<BusinessId, BusinessRuntimeState>;
  districts: Record<string, DistrictConditionState>;
  activeEvents: WorldEventInstance[];
  recentEvents: WorldEventInstance[];
  newsBulletins: NewsBulletinEntry[];
  historicalRecords: HistoricalRecordEntry[];
  nextEventSeq: number;
}

export interface PlayerReputationProfile {
  publicReputation: number; // -100..100
  sorcererReputation: number; // -100..100
  professionalCredibility: number; // -100..100
  fearNotoriety: number; // 0..100
  trustworthiness: number; // -100..100
  politicalInfluence: number; // 0..100
  organizationalStanding: Record<string, number>; // orgId -> -100..100
  clanRecognition: Record<string, number>; // clanId -> -100..100
}

export interface PlayerOrgMembership {
  orgId: OrganizationId;
  rankIndex: number;
  rankTitle: string;
  standing: number;
  joinedSimDay: number;
  stipendLastClaimedDay: number;
}

export interface PlayerOwnedItemEntry {
  itemId: MarketItemId;
  quantity: number;
  durability: number;
}

export interface PlayerSocietyState {
  yen: number;
  ownedItems: PlayerOwnedItemEntry[];
  memberships: Record<string, PlayerOrgMembership>;
  affiliatedClanId: ClanId | null;
  reputation: PlayerReputationProfile;
  workCooldowns: Record<string, number>; // actionKey -> epochMs
  claimedTransactionIds: string[];
  knownSecretIds: string[];
  updatedAtMs: number;
}

export interface OpenWorldSocietySnapshot {
  simCycle: number;
  worldDay: number;
  offlineCyclesAppliedLastBoot: number;
  remnantExchangeRateYen: number;
  organizations: OrganizationRuntimeState[];
  clans: ClanRuntimeState[];
  relationships: OrganizationRelationshipEdge[];
  businesses: BusinessRuntimeState[];
  districts: DistrictConditionState[];
  activeEvents: WorldEventInstance[];
  recentEvents: WorldEventInstance[];
  newsBulletins: NewsBulletinEntry[];
  historicalRecords: HistoricalRecordEntry[];
}

export type SocietyActionPayload =
  | { kind: 'join_org'; orgId: OrganizationId }
  | { kind: 'leave_org'; orgId: OrganizationId }
  | { kind: 'request_promotion'; orgId: OrganizationId }
  | { kind: 'claim_stipend'; orgId: OrganizationId; txNonce: string }
  | { kind: 'complete_org_contract'; orgId: OrganizationId; contractId: string; txNonce: string }
  | { kind: 'buy_item'; businessId: BusinessId; itemId: MarketItemId; quantity: number; txNonce: string }
  | { kind: 'sell_item'; businessId: BusinessId; itemId: MarketItemId; quantity: number; txNonce: string }
  | {
      kind: 'exchange_remnant';
      businessId: BusinessId;
      direction: 'sell_remnant' | 'buy_remnant';
      quantity: number;
      txNonce: string;
    }
  | { kind: 'use_item'; itemId: MarketItemId }
  | { kind: 'work_shift'; businessId: BusinessId; txNonce: string }
  | {
      kind: 'political_action';
      orgId: OrganizationId;
      stance: 'support_leadership' | 'back_reformers' | 'expose_corruption';
      txNonce: string;
    }
  | { kind: 'uncover_secret'; eventId: string };
