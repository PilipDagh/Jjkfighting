import {
  VALID_CLAN_IDS,
  VALID_ORG_IDS,
  type ClanId,
  type DistrictConditionState,
  type GlobalWorldSocietyState,
  type HistoricalRecordEntry,
  type NewsBulletinEntry,
  type OpenWorldSocietySnapshot,
  type OrganizationId,
  type PlayerSocietyState,
  type WorldEventCategory,
  type WorldEventInstance,
} from '../shared/openWorldSocietyTypes.ts';
import type { OpenWorldCharacterProfile } from '../shared/openWorldTypes.ts';
import {
  createInitialBusinesses,
  getBusinessDefinition,
  recomputeEconomyPricesAndConditions,
  recordTransactionNonce,
  SHIBUYA_BUSINESSES,
} from './openWorldEconomy.ts';
import {
  adjustOrgRelationshipScore,
  applyReputationChange,
  createInitialClanRuntimes,
  createInitialOrganizationRuntimes,
  createInitialOrgRelationships,
  findOrgRelationshipEdge,
  getOrganizationDefinition,
  SHIBUYA_ORGANIZATIONS,
} from './openWorldOrganizations.ts';

export const MS_PER_OFFLINE_SOCIETY_CYCLE = 10 * 60 * 1000; // 10 real minutes = 1 society evolution cycle
export const MAX_OFFLINE_CATCHUP_CYCLES = 72; // Cap 12 hours equivalent catch-up bursts deterministically

function createInitialDistrictConditions(): Record<string, DistrictConditionState> {
  return {
    shibuya_crossing: {
      districtId: 'shibuya_crossing',
      damageLevel: 8,
      patrolStrength: 74,
      commercialActivity: 78,
      controllingOrgId: 'org_jujutsu_tech',
    },
    shrine_precinct: {
      districtId: 'shrine_precinct',
      damageLevel: 4,
      patrolStrength: 82,
      commercialActivity: 52,
      controllingOrgId: 'org_kamo_clan',
    },
    training_courtyard: {
      districtId: 'training_courtyard',
      damageLevel: 10,
      patrolStrength: 88,
      commercialActivity: 65,
      controllingOrgId: 'org_takamine_forge',
    },
    neon_backstreets: {
      districtId: 'neon_backstreets',
      damageLevel: 16,
      patrolStrength: 44,
      commercialActivity: 84,
      controllingOrgId: 'org_curse_espresso',
    },
    cursed_containment: {
      districtId: 'cursed_containment',
      damageLevel: 26,
      patrolStrength: 72,
      commercialActivity: 40,
      controllingOrgId: 'org_siib',
    },
  };
}

export function createInitialGlobalSocietyState(nowMs = Date.now()): GlobalWorldSocietyState {
  const state: GlobalWorldSocietyState = {
    version: 1,
    simCycle: 1,
    worldDay: 1,
    lastCatchUpRealMs: nowMs,
    offlineCyclesAppliedLastBoot: 0,
    remnantExchangeRateYen: 780,
    organizations: createInitialOrganizationRuntimes(),
    clans: createInitialClanRuntimes(),
    relationships: createInitialOrgRelationships(),
    businesses: createInitialBusinesses(),
    districts: createInitialDistrictConditions(),
    activeEvents: [
      {
        id: 'evt_init_batch409',
        templateId: 'talisman_shortage',
        title: 'Batch #409 Containment Seal Shortage',
        category: 'supply_shortage',
        districtId: 'cursed_containment',
        involvedOrgIds: ['org_siib', 'org_ash_market', 'org_takamine_forge'],
        startCycle: 1,
        endCycle: 5,
        status: 'active',
        severity: 2,
        publicAccount:
          'SIIB cites inventory delays across Containment Annex depots, driving up Grade-2 seal prices.',
        secretAccount:
          'Three crates from Batch #409 were quietly diverted through Ash Alley brokers using forged Courtyard stamps.',
        consequencesApplied: false,
      },
    ],
    recentEvents: [],
    newsBulletins: [
      {
        id: 'news_init_1',
        cycle: 1,
        simDay: 1,
        outletName: 'Shibuya Veil Broadsheet',
        biasOrgId: 'org_siib',
        headline: 'Bureau Reaffirms Containment Depots Amid Minor Seal Delays',
        summary:
          'Quartermaster officials describe Batch #409 discrepancies as routine clerical lag while Kabukicho merchants report rising talisman quotes.',
        reliability: 'official_spin',
        linkedEventId: 'evt_init_batch409',
        secretTruth:
          'Private audits show stamped crates leaked out of the Annex before morning roll call.',
      },
    ],
    historicalRecords: [
      {
        id: 'hist_init_1',
        cycle: 1,
        simDay: 1,
        title: 'Shibuya Joint Oversight Accord (Active)',
        publicRecord:
          'Tokyo Jujutsu High, Kamo Heritage stewards, and SIIB maintain overlapping patrol charters in Shibuya.',
        suppressedTruth:
          'Zenin Remnant delegates quietly lobbied to strip Independent Guild access to Foundry iron contracts.',
        involvedOrgIds: ['org_jujutsu_tech', 'org_kamo_clan', 'org_zenin_remnant'],
      },
    ],
    nextEventSeq: 2,
  };

  recomputeEconomyPricesAndConditions(state, 10);
  return state;
}

export function triggerLeadershipSuccession(
  state: GlobalWorldSocietyState,
  orgId: OrganizationId,
  reasonLabel: string,
): { changed: boolean; oldLeader: string; newLeader: string } {
  const def = getOrganizationDefinition(orgId);
  const org = state.organizations[orgId];
  if (!def || !org) return { changed: false, oldLeader: '', newLeader: '' };

  const oldLeader = org.leaderName;
  const candidate =
    def.candidateSuccessors.find((c) => c.name === org.successorName) ??
    def.candidateSuccessors[0];

  const nextName = candidate?.name ?? `${def.shortName} Interim Chair`;
  const nextTitle = candidate?.title ?? 'Acting Director';
  const nextStance = candidate?.stance ?? org.politicalStance;

  const alternate = def.candidateSuccessors.find((c) => c.name !== nextName);

  org.leaderName = nextName;
  org.leaderTitle = nextTitle;
  org.leaderNpcId = undefined;
  org.leaderTenureCycles = 0;
  org.successorName = alternate?.name ?? oldLeader;
  org.leadershipStability = 64;
  org.internalTension = Math.max(15, org.internalTension - 28);
  org.corruptionLevel = Math.max(8, Math.round(org.corruptionLevel * 0.55));
  org.politicalStance = nextStance;
  org.activeAgenda = `Post-succession consolidation under ${nextName} (${nextStance})`;
  org.recentActions.unshift(
    `Cycle ${state.simCycle}: ${nextName} replaced ${oldLeader} (${reasonLabel}).`,
  );
  org.recentActions = org.recentActions.slice(0, 8);
  org.memoryLog.unshift(`Succession Cycle ${state.simCycle}: ${oldLeader} -> ${nextName}`);
  org.memoryLog = org.memoryLog.slice(0, 12);

  if (def.linkedClanId && state.clans[def.linkedClanId]) {
    const clan = state.clans[def.linkedClanId];
    clan.headName = nextName;
    clan.heirName = org.successorName;
    clan.successionStatus = 'transitioning';
    clan.recentDecree = `${nextName} assumed clan stewardship (${reasonLabel}).`;
  }

  const evtId = `evt_${state.nextEventSeq++}`;
  const evt: WorldEventInstance = {
    id: evtId,
    templateId: 'leadership_change',
    title: `${def.shortName} Leadership Transition`,
    category: 'leadership_change',
    districtId: def.homeDistrictId,
    involvedOrgIds: [orgId],
    startCycle: state.simCycle,
    endCycle: state.simCycle + 3,
    status: 'active',
    severity: 2,
    publicAccount: `${nextName} assumed leadership of ${def.shortName} after ${oldLeader} stepped down.`,
    secretAccount: `Internal faction pressure (${reasonLabel}) forced ${oldLeader} out to stave off wider institutional collapse.`,
    consequencesApplied: false,
  };
  state.activeEvents.unshift(evt);
  state.activeEvents = state.activeEvents.slice(0, 8);

  state.newsBulletins.unshift({
    id: `news_${state.simCycle}_${evtId}`,
    cycle: state.simCycle,
    simDay: state.worldDay,
    outletName: 'Shibuya Veil Broadsheet',
    biasOrgId: orgId,
    headline: `${def.shortName} Appoints ${nextName} as ${nextTitle}`,
    summary: `Leadership passed smoothly from ${oldLeader} to ${nextName}, officials insist.`,
    reliability: 'official_spin',
    linkedEventId: evtId,
    secretTruth: evt.secretAccount,
  });
  state.newsBulletins = state.newsBulletins.slice(0, 20);

  state.historicalRecords.unshift({
    id: `hist_${state.simCycle}_${evtId}`,
    cycle: state.simCycle,
    simDay: state.worldDay,
    title: `${def.shortName} Succession (${oldLeader} → ${nextName})`,
    publicRecord: `${nextName} became ${nextTitle} of ${def.name}.`,
    suppressedTruth: evt.secretAccount,
    involvedOrgIds: [orgId],
  });
  state.historicalRecords = state.historicalRecords.slice(0, 24);

  return { changed: true, oldLeader, newLeader: nextName };
}

function resolveWorldEvent(state: GlobalWorldSocietyState, evt: WorldEventInstance): void {
  if (evt.consequencesApplied) {
    evt.status = 'resolved';
    return;
  }
  evt.consequencesApplied = true;
  evt.status = 'resolved';

  if (evt.category === 'supply_shortage') {
    for (const def of SHIBUYA_BUSINESSES) {
      if (evt.districtId === def.districtId || evt.involvedOrgIds.includes(def.ownerOrgId)) {
        const biz = state.businesses[def.id];
        if (biz) {
          for (const slot of Object.values(biz.inventory)) {
            slot.stock = Math.min(slot.maxStock, slot.stock + 2);
          }
        }
      }
    }
    evt.resolutionSummary = 'Emergency supply shipments stabilized local stock levels.';
  } else if (evt.category === 'scandal') {
    for (const orgId of evt.involvedOrgIds) {
      const org = state.organizations[orgId];
      if (org) {
        org.publicReputation = Math.max(-100, org.publicReputation - 8);
        org.leadershipStability = Math.max(15, org.leadershipStability - 12);
      }
    }
    evt.resolutionSummary = 'Public inquiry subsided with bruised institutional credibility.';
  } else if (evt.category === 'district_emergency') {
    const dist = state.districts[evt.districtId];
    if (dist) {
      dist.damageLevel = Math.max(4, dist.damageLevel - 14);
    }
    evt.resolutionSummary = 'Containment barriers restored and civilian routes cleared.';
  } else if (evt.category === 'organizational_dispute') {
    if (evt.involvedOrgIds.length >= 2) {
      adjustOrgRelationshipScore(
        state.relationships,
        evt.involvedOrgIds[0],
        evt.involvedOrgIds[1],
        4,
        'Interim truce moderated dispute fallout',
      );
    }
    evt.resolutionSummary = 'Competing envoys signed a temporary cooling-off protocol.';
  } else {
    evt.resolutionSummary = 'Cycle concluded without further escalation.';
  }

  state.recentEvents.unshift({ ...evt });
  state.recentEvents = state.recentEvents.slice(0, 12);
}

interface EmergingEventBlueprint {
  templateId: string;
  category: WorldEventCategory;
  title: string;
  districtId: string;
  involvedOrgIds: OrganizationId[];
  severity: 1 | 2 | 3;
  publicAccount: string;
  secretAccount: string;
  outlet: string;
  reliability: NewsBulletinEntry['reliability'];
  onTrigger?: (state: GlobalWorldSocietyState) => void;
}

const EMERGENT_EVENT_POOL: readonly EmergingEventBlueprint[] = [
  {
    templateId: 'cursed_tool_embargo',
    category: 'organizational_dispute',
    title: 'Zenin–Foundry Armory Allocation Dispute',
    districtId: 'training_courtyard',
    involvedOrgIds: ['org_zenin_remnant', 'org_takamine_forge'],
    severity: 2,
    publicAccount:
      'Zenin Remnant delegates demanded priority inspection of Takamine Forge blades, slowing public orders.',
    secretAccount:
      'Zenin enforcers threatened to choke iron shipments unless Takamine raised prices for Independent Guild freelancers.',
    outlet: 'Shibuya Veil Broadsheet',
    reliability: 'official_spin',
    onTrigger: (st) => {
      adjustOrgRelationshipScore(st.relationships, 'org_zenin_remnant', 'org_takamine_forge', -14, 'Armory exclusivity dispute');
    },
  },
  {
    templateId: 'containment_surge_emergency',
    category: 'district_emergency',
    title: 'Containment Annex Barrier Pressure Spike',
    districtId: 'cursed_containment',
    involvedOrgIds: ['org_siib', 'org_jujutsu_tech'],
    severity: 3,
    publicAccount:
      'Venting wards sealed off East Hangar routes while joint Jujutsu High and Bureau patrols reinforced perimeters.',
    secretAccount:
      'Improperly stored unregistered cores overloaded two eastern pylons during an unscheduled midnight transfer.',
    outlet: 'Tokyo Anomaly Alert Wire',
    reliability: 'verified',
    onTrigger: (st) => {
      const d = st.districts.cursed_containment;
      if (d) d.damageLevel = Math.min(80, d.damageLevel + 18);
    },
  },
  {
    templateId: 'kabukicho_blackout',
    category: 'supply_shortage',
    title: 'Kabukicho Herb & Talisman Freight Bottleneck',
    districtId: 'neon_backstreets',
    involvedOrgIds: ['org_curse_espresso', 'org_ash_market'],
    severity: 2,
    publicAccount:
      'Night deliveries through Kabukicho slowed sharply after alley checkpoints tangled merchant vans.',
    secretAccount:
      'Ash Alley runners deliberately bribed checkpoint clerks to inflate street prices on ward dampening talismans.',
    outlet: 'Kabukicho Merchant Flyer',
    reliability: 'rumor',
    onTrigger: (st) => {
      const cafe = st.businesses.biz_night_cafe;
      if (cafe) {
        for (const s of Object.values(cafe.inventory)) s.stock = Math.max(0, s.stock - 3);
      }
    },
  },
  {
    templateId: 'shibuya_guild_pact',
    category: 'alliance_shift',
    title: 'Independent Guild & Co-op Mutual Aid Charter',
    districtId: 'shibuya_crossing',
    involvedOrgIds: ['org_independent_union', 'org_curse_espresso'],
    severity: 1,
    publicAccount:
      'Independent freelancers and Kabukicho storefronts announced shared late-night commuter escorts.',
    secretAccount:
      'The charter also establishes an off-books ledger tracking heavy-handed clan intimidation of civilian workers.',
    outlet: 'Shibuya Street Bulletin',
    reliability: 'verified',
    onTrigger: (st) => {
      adjustOrgRelationshipScore(st.relationships, 'org_independent_union', 'org_curse_espresso', 10, 'Signed Mutual Aid Charter');
    },
  },
  {
    templateId: 'shrine_reform_edict',
    category: 'public_gathering',
    title: 'Kamo Shrine Open Purification Assembly',
    districtId: 'shrine_precinct',
    involvedOrgIds: ['org_kamo_clan', 'org_jujutsu_tech'],
    severity: 1,
    publicAccount:
      'Torii keepers hosted a public ward blessing, drawing apprentice observers and shrine merchants.',
    secretAccount:
      'Kamo elders privately questioned Pale Veil cult sightings near the old boundary markers.',
    outlet: 'Shrine Terrace Circular',
    reliability: 'official_spin',
    onTrigger: (st) => {
      const shrineOrg = st.organizations.org_kamo_clan;
      if (shrineOrg) shrineOrg.publicReputation = Math.min(100, shrineOrg.publicReputation + 6);
    },
  },
  {
    templateId: 'economic_boom_market',
    category: 'economic_boom',
    title: 'Shibuya Ward Supply Surplus & Market Rally',
    districtId: 'shibuya_crossing',
    involvedOrgIds: ['org_takamine_forge', 'org_curse_espresso'],
    severity: 1,
    publicAccount:
      'Clear perimeter patrols allowed Foundry and Café convoys to flood Shibuya markets with fresh tonics.',
    secretAccount:
      'Surplus production undercut Ash Alley markup margins, sparking quiet resentment among syndicate fences.',
    outlet: 'Shibuya Veil Broadsheet',
    reliability: 'verified',
    onTrigger: (st) => {
      for (const b of Object.values(st.businesses)) {
        for (const s of Object.values(b.inventory)) {
          s.stock = Math.min(s.maxStock, s.stock + 2);
        }
      }
    },
  },
];

export function stepSingleSocietyCycle(
  state: GlobalWorldSocietyState,
  worldHour: number,
  rng: () => number = Math.random,
): void {
  state.simCycle += 1;
  state.worldDay = Math.max(1, Math.floor((state.simCycle - 1) / 3) + 1);

  // 1. Resolve expired active events idempotently
  const remainingActive: WorldEventInstance[] = [];
  for (const evt of state.activeEvents) {
    if (evt.status === 'active' && state.simCycle >= evt.endCycle) {
      resolveWorldEvent(state, evt);
    } else if (evt.status === 'active') {
      remainingActive.push(evt);
    }
  }
  state.activeEvents = remainingActive;

  // 2. Step organization budgets, politics, corruption, and succession
  for (const orgId of VALID_ORG_IDS) {
    const org = state.organizations[orgId];
    const def = getOrganizationDefinition(orgId);
    if (!org || !def) continue;

    org.leaderTenureCycles += 1;

    // Treasury operating income/expense
    const income = Math.round((org.influence * 18 + (org.publicReputation > 0 ? 420 : 180)) * (0.85 + rng() * 0.3));
    const upkeep = Math.round(520 + org.internalTension * 8);
    org.treasuryYen = Math.max(2000, Math.min(5_000_000, org.treasuryYen + income - upkeep));

    // Political tension & stability drift
    const tensionDrift = org.corruptionLevel >= 55 ? 3 : org.publicReputation < -20 ? 2 : -1;
    org.internalTension = Math.max(5, Math.min(95, org.internalTension + tensionDrift));

    if (org.internalTension >= 62 || org.corruptionLevel >= 65) {
      org.leadershipStability = Math.max(10, org.leadershipStability - 5);
    } else {
      org.leadershipStability = Math.min(95, org.leadershipStability + 1);
    }

    // Autonomous faction actions when organizations pursue their own goals
    if (orgId === 'org_ash_market' && rng() < 0.35) {
      org.corruptionLevel = Math.min(92, org.corruptionLevel + 2);
      org.treasuryYen += 650;
      org.recentActions.unshift(`Cycle ${state.simCycle}: Ash Alley brokers moved unlogged talismans.`);
    } else if (orgId === 'org_siib' && rng() < 0.35) {
      const ash = state.organizations.org_ash_market;
      if (ash) ash.treasuryYen = Math.max(4000, ash.treasuryYen - 400);
      org.recentActions.unshift(`Cycle ${state.simCycle}: SIIB audited Shibuya transit seal ledgers.`);
    } else if (orgId === 'org_jujutsu_tech' && rng() < 0.3) {
      const d = state.districts.shibuya_crossing;
      if (d && d.damageLevel > 5) d.damageLevel = Math.max(4, d.damageLevel - 4);
      org.recentActions.unshift(`Cycle ${state.simCycle}: Jujutsu Tech squads stabilized Shibuya perimeter wards.`);
    }
    org.recentActions = org.recentActions.slice(0, 6);

    // Check organic leadership replacement / succession
    if (org.leadershipStability <= 22 || (org.corruptionLevel >= 82 && org.internalTension >= 55)) {
      triggerLeadershipSuccession(state, orgId, 'internal factional vote');
    }
  }

  // 3. Step Clan authority & succession pressures
  for (const clanId of VALID_CLAN_IDS) {
    const clan = state.clans[clanId];
    const orgId =
      clanId === 'clan_kamo'
        ? 'org_kamo_clan'
        : clanId === 'clan_zenin'
          ? 'org_zenin_remnant'
          : clanId === 'clan_gojo_branch'
            ? 'org_jujutsu_tech'
            : 'org_takamine_forge';
    const linkedOrg = state.organizations[orgId];
    if (clan && linkedOrg) {
      clan.authority = Math.max(15, Math.min(98, Math.round((clan.authority * 2 + linkedOrg.influence) / 3)));
      clan.successionStatus =
        linkedOrg.leadershipStability < 35
          ? 'transitioning'
          : linkedOrg.internalTension >= 50
            ? 'contested'
            : 'stable';
    }
  }

  // 4. Step Business restocking (supply chain depends on owner/supplier relationship!)
  for (const bizDef of SHIBUYA_BUSINESSES) {
    const biz = state.businesses[bizDef.id];
    if (!biz) continue;
    const edge = findOrgRelationshipEdge(state.relationships, bizDef.ownerOrgId, bizDef.supplierOrgId);
    const hostileSupply = Boolean(edge && edge.score <= -45);
    const restockChance = hostileSupply ? 0.35 : 0.85;

    if (rng() < restockChance) {
      for (const itemId of bizDef.stockedItemIds) {
        const slot = biz.inventory[itemId];
        if (!slot) continue;
        const replenish = hostileSupply ? 1 : 2;
        slot.stock = Math.min(slot.maxStock, slot.stock + replenish);
      }
    }
    // Slight baseline commercial turnover
    biz.treasuryYen = Math.max(4000, Math.min(500_000, biz.treasuryYen + Math.round(280 + rng() * 240)));
  }

  // 5. Gradually cool minor district damage unless active emergency
  for (const dist of Object.values(state.districts)) {
    const hasEmergency = state.activeEvents.some(
      (e) => e.status === 'active' && e.districtId === dist.districtId && e.category === 'district_emergency',
    );
    if (!hasEmergency && dist.damageLevel > 4) {
      dist.damageLevel = Math.max(4, dist.damageLevel - 2);
    }
  }

  // 6. Relationship drift between rival clans & organizations
  const kamoZenin = findOrgRelationshipEdge(state.relationships, 'org_kamo_clan', 'org_zenin_remnant');
  if (kamoZenin && rng() < 0.25) {
    adjustOrgRelationshipScore(state.relationships, 'org_kamo_clan', 'org_zenin_remnant', rng() < 0.55 ? -2 : 2);
  }

  // 7. Trigger emergent world event occasionally (keep 1..3 active events alive)
  if (state.activeEvents.length < 3 && (state.activeEvents.length === 0 || rng() < 0.42)) {
    const activeTemplates = new Set(state.activeEvents.map((e) => e.templateId));
    const candidates = EMERGENT_EVENT_POOL.filter((bp) => !activeTemplates.has(bp.templateId));
    if (candidates.length > 0) {
      const picked = candidates[Math.floor(rng() * candidates.length) % candidates.length];
      const evtId = `evt_${state.nextEventSeq++}`;
      const evt: WorldEventInstance = {
        id: evtId,
        templateId: picked.templateId,
        title: picked.title,
        category: picked.category,
        districtId: picked.districtId,
        involvedOrgIds: [...picked.involvedOrgIds],
        startCycle: state.simCycle,
        endCycle: state.simCycle + 3 + (picked.severity === 3 ? 2 : 1),
        status: 'active',
        severity: picked.severity,
        publicAccount: picked.publicAccount,
        secretAccount: picked.secretAccount,
        consequencesApplied: false,
      };
      picked.onTrigger?.(state);
      state.activeEvents.unshift(evt);
      state.newsBulletins.unshift({
        id: `news_${state.simCycle}_${evtId}`,
        cycle: state.simCycle,
        simDay: state.worldDay,
        outletName: picked.outlet,
        biasOrgId: picked.involvedOrgIds[0],
        headline: picked.title,
        summary: picked.publicAccount,
        reliability: picked.reliability,
        linkedEventId: evtId,
        secretTruth: picked.secretAccount,
      });
      state.newsBulletins = state.newsBulletins.slice(0, 20);
    }
  }

  recomputeEconomyPricesAndConditions(state, worldHour);
}

export function catchUpSocietySimulation(
  state: GlobalWorldSocietyState,
  nowMs: number,
  opts?: {
    msPerCycle?: number;
    worldHour?: number;
    rng?: () => number;
  },
): { cyclesApplied: number } {
  const msPerCycle = Math.max(1000, opts?.msPerCycle ?? MS_PER_OFFLINE_SOCIETY_CYCLE);
  const elapsedMs = Math.max(0, nowMs - state.lastCatchUpRealMs);
  const rawCycles = Math.floor(elapsedMs / msPerCycle);
  const cyclesApplied = Math.min(MAX_OFFLINE_CATCHUP_CYCLES, rawCycles);
  const worldHour = opts?.worldHour ?? 10;

  if (cyclesApplied > 0) {
    for (let i = 0; i < cyclesApplied; i++) {
      stepSingleSocietyCycle(state, worldHour, opts?.rng);
    }
    state.lastCatchUpRealMs = nowMs;
    state.offlineCyclesAppliedLastBoot = cyclesApplied;
  } else {
    recomputeEconomyPricesAndConditions(state, worldHour);
  }
  return { cyclesApplied };
}

export function executePoliticalAction(params: {
  globalState: GlobalWorldSocietyState;
  playerProfile: OpenWorldCharacterProfile;
  playerSociety: PlayerSocietyState;
  orgId: OrganizationId;
  stance: 'support_leadership' | 'back_reformers' | 'expose_corruption';
  txNonce: string;
  nowMs: number;
}): { ok: boolean; code?: string; message: string } {
  const { globalState, playerSociety, orgId, stance, txNonce, nowMs } = params;
  const def = getOrganizationDefinition(orgId);
  const org = globalState.organizations[orgId];
  if (!def || !org) {
    return { ok: false, code: 'INVALID_ORG', message: 'Unknown organization.' };
  }
  const cdKey = `pol_${orgId}`;
  const cdUntil = playerSociety.workCooldowns[cdKey] ?? 0;
  if (nowMs < cdUntil) {
    return {
      ok: false,
      code: 'POLITICAL_COOLDOWN',
      message: `Political maneuver cooling down (${Math.ceil((cdUntil - nowMs) / 1000)}s).`,
    };
  }

  const membership = playerSociety.memberships[orgId];
  const minInf = stance === 'expose_corruption' ? 8 : 4;
  if (playerSociety.reputation.politicalInfluence < minInf && !membership && playerSociety.reputation.professionalCredibility < 18) {
    return {
      ok: false,
      code: 'LOW_INFLUENCE',
      message: `Need ${minInf} Political Influence, 18 Credibility, or ${def.shortName} membership to sway faction policy.`,
    };
  }
  if (!recordTransactionNonce(playerSociety, txNonce)) {
    return { ok: false, code: 'DUPLICATE_TX', message: 'Duplicate political action rejected.' };
  }

  playerSociety.workCooldowns[cdKey] = nowMs + 15_000;

  if (stance === 'support_leadership') {
    org.leadershipStability = Math.min(98, org.leadershipStability + 12);
    org.influence = Math.min(98, org.influence + 3);
    org.recentActions.unshift(`Cycle ${globalState.simCycle}: Supported ${org.leaderName}'s current mandate.`);
    applyReputationChange(playerSociety.reputation, {
      politicalInfluence: 3,
      sorcererReputation: 2,
      orgStanding: { [orgId]: 8 },
    });
    if (membership) membership.standing = playerSociety.reputation.organizationalStanding[orgId] ?? membership.standing;
    playerSociety.updatedAtMs = nowMs;
    return {
      ok: true,
      message: `Backed ${org.leaderName} in ${def.shortName} (Stability ${org.leadershipStability}/100 · +8 Standing · +3 Political Influence).`,
    };
  }

  if (stance === 'back_reformers') {
    org.internalTension = Math.min(96, org.internalTension + 14);
    org.leadershipStability = Math.max(10, org.leadershipStability - 16);
    org.recentActions.unshift(`Cycle ${globalState.simCycle}: Reformist bloc challenged ${org.leaderName}.`);
    applyReputationChange(playerSociety.reputation, {
      politicalInfluence: 4,
      publicReputation: 3,
      orgStanding: { [orgId]: -3, org_independent_union: 4 },
    });

    let extra = '';
    if (org.leadershipStability <= 22) {
      const suc = triggerLeadershipSuccession(globalState, orgId, 'reformist coalition vote');
      if (suc.changed) {
        extra = ` Succession triggered: ${suc.newLeader} replaced ${suc.oldLeader}!`;
      }
    }
    playerSociety.updatedAtMs = nowMs;
    return {
      ok: true,
      message: `Backed reformist pressure in ${def.shortName} (Tension ${org.internalTension} · Stability ${org.leadershipStability}).${extra}`,
    };
  }

  // expose_corruption
  if (org.corruptionLevel < 20) {
    return {
      ok: false,
      code: 'INSUFFICIENT_CORRUPTION',
      message: `${def.shortName} shows too little actionable corruption (${org.corruptionLevel}/100) to sustain an exposé.`,
    };
  }
  const previousCorruption = org.corruptionLevel;
  org.corruptionLevel = Math.max(8, org.corruptionLevel - 18);
  org.publicReputation = Math.max(-100, org.publicReputation - 10);
  org.leadershipStability = Math.max(8, org.leadershipStability - 24);
  org.internalTension = Math.min(98, org.internalTension + 18);

  const evtId = `evt_${globalState.nextEventSeq++}`;
  const scandalEvt: WorldEventInstance = {
    id: evtId,
    templateId: 'scandal_exposure',
    title: `${def.shortName} Corruption Exposé`,
    category: 'scandal',
    districtId: def.homeDistrictId,
    involvedOrgIds: [orgId],
    startCycle: globalState.simCycle,
    endCycle: globalState.simCycle + 3,
    status: 'active',
    severity: 2,
    publicAccount: `Public audit exposed irregular disbursements inside ${def.shortName} (corruption dropped from ${previousCorruption} to ${org.corruptionLevel}).`,
    secretAccount: 'Whistleblowers traced kickbacks directly toward faction leadership aides.',
    consequencesApplied: false,
  };
  globalState.activeEvents.unshift(scandalEvt);
  globalState.newsBulletins.unshift({
    id: `news_${globalState.simCycle}_${evtId}`,
    cycle: globalState.simCycle,
    simDay: globalState.worldDay,
    outletName: 'Shibuya Independent Wire',
    biasOrgId: orgId,
    headline: `Audit Scandal Rocks ${def.shortName}`,
    summary: scandalEvt.publicAccount,
    reliability: 'verified',
    linkedEventId: evtId,
    secretTruth: scandalEvt.secretAccount,
  });
  globalState.newsBulletins = globalState.newsBulletins.slice(0, 20);

  applyReputationChange(playerSociety.reputation, {
    publicReputation: 7,
    professionalCredibility: 6,
    politicalInfluence: 5,
    trustworthiness: 4,
    orgStanding: { [orgId]: -10, org_siib: 6, org_independent_union: 5 },
  });

  let sucNote = '';
  if (org.leadershipStability <= 22) {
    const suc = triggerLeadershipSuccession(globalState, orgId, 'corruption scandal fallout');
    if (suc.changed) {
      sucNote = ` ${suc.oldLeader} was ousted by ${suc.newLeader}!`;
    }
  }
  playerSociety.updatedAtMs = nowMs;
  return {
    ok: true,
    message: `Exposed corruption inside ${def.shortName}! (+7 Public Rep · +6 Credibility · +5 Influence).${sucNote}`,
  };
}

export function serializeSocietySnapshot(
  state: GlobalWorldSocietyState,
  playerSociety?: PlayerSocietyState,
): OpenWorldSocietySnapshot {
  const knownSecrets = new Set(playerSociety?.knownSecretIds ?? []);
  const highCred = (playerSociety?.reputation.professionalCredibility ?? 0) >= 40;

  return {
    simCycle: state.simCycle,
    worldDay: state.worldDay,
    offlineCyclesAppliedLastBoot: state.offlineCyclesAppliedLastBoot,
    remnantExchangeRateYen: state.remnantExchangeRateYen,
    organizations: VALID_ORG_IDS.map((id) => ({
      ...state.organizations[id],
      recentActions: [...state.organizations[id].recentActions],
      memoryLog: [...state.organizations[id].memoryLog],
    })),
    clans: VALID_CLAN_IDS.map((id) => ({ ...state.clans[id] })),
    relationships: state.relationships.map((r) => ({ ...r })),
    businesses: SHIBUYA_BUSINESSES.map((b) => {
      const rt = state.businesses[b.id];
      const inv: Record<string, typeof rt.inventory[string]> = {};
      for (const [k, v] of Object.entries(rt.inventory)) {
        inv[k] = { ...v };
      }
      return { ...rt, inventory: inv };
    }),
    districts: Object.values(state.districts).map((d) => ({ ...d })),
    activeEvents: state.activeEvents.map((e) => ({
      ...e,
      secretAccount:
        knownSecrets.has(e.id) || highCred
          ? e.secretAccount
          : '[Encrypted / Unverified — Increase Credibility or Investigate to uncover private account]',
    })),
    recentEvents: state.recentEvents.map((e) => ({
      ...e,
      secretAccount:
        knownSecrets.has(e.id) || highCred
          ? e.secretAccount
          : '[Archived — Incomplete Public Record]',
    })),
    newsBulletins: state.newsBulletins.map((n) => ({
      ...n,
      secretTruth:
        (n.linkedEventId && knownSecrets.has(n.linkedEventId)) || highCred
          ? n.secretTruth
          : undefined,
    })),
    historicalRecords: state.historicalRecords.map((h) => ({
      ...h,
      suppressedTruth:
        (playerSociety?.reputation.politicalInfluence ?? 0) >= 25 || highCred
          ? h.suppressedTruth
          : undefined,
    })),
  };
}
