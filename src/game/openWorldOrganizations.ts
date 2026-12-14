import {
  VALID_CLAN_IDS,
  VALID_ORG_IDS,
  type ClanDefinition,
  type ClanId,
  type ClanRuntimeState,
  type OrganizationDefinition,
  type OrganizationId,
  type OrganizationRelationshipEdge,
  type OrganizationRuntimeState,
  type OrgRelationshipStance,
  type PlayerOrgMembership,
  type PlayerReputationProfile,
  type PlayerSocietyState,
} from '../shared/openWorldSocietyTypes.ts';
import type { OpenWorldCharacterProfile } from '../shared/openWorldTypes.ts';

export const SHIBUYA_ORGANIZATIONS: readonly OrganizationDefinition[] = [
  {
    id: 'org_jujutsu_tech',
    name: 'Tokyo Jujutsu High — Shibuya Detachment',
    shortName: 'Jujutsu Tech',
    archetype: 'jujutsu_school',
    foundingEra: 'Meiji Era',
    homeDistrictId: 'training_courtyard',
    history:
      'Established to train non-clan and clan youths alike under centralized sorcerer doctrine, maintaining Shibuya’s ward barriers and field patrols.',
    goals: [
      'Preserve civilian safety across Shibuya Crossing and train reliable field sorcerers',
      'Balance traditional clan demands with independent recruitment',
    ],
    defaultStance: 'institutional',
    isPublic: true,
    joinable: true,
    allowsZeroCe: true,
    initialLeader: {
      npcId: 'npc_kurogane_rei',
      name: 'Rei Kurogane',
      title: 'Detachment Commander',
    },
    candidateSuccessors: [
      { name: 'Kaede Morimoto', title: 'Senior Barrier Warden', stance: 'traditionalist' },
      { name: 'Haruto Saiki', title: 'Field Tactics Coordinator', stance: 'reformist' },
    ],
    ranks: [
      { index: 0, title: 'Auxiliary Apprentice', minStanding: 0, minCredibility: 0, dailyStipendYen: 650, privilegeSummary: 'Courtyard training stipends & sanctioned patrol board access.' },
      { index: 1, title: 'Grade-3 Field Sorcerer', minStanding: 25, minCredibility: 10, dailyStipendYen: 1300, privilegeSummary: 'Priority containment dispatches & Forge member rates.' },
      { index: 2, title: 'Grade-1 Squad Liaison', minStanding: 60, minCredibility: 30, dailyStipendYen: 2400, privilegeSummary: 'High-value Bureau coordination & institutional voting weight.' },
    ],
    contracts: [
      {
        id: 'ctr_jujutsu_ward_patrol',
        title: 'Perimeter Barrier Sweep',
        description: 'Walk Shibuya’s outer boundary markers and stabilize loose residual pockets.',
        districtId: 'training_courtyard',
        minRankIndex: 0,
        fatigueCost: 14,
        ceCost: 18,
        basePayYen: 1150,
        standingGain: 8,
        credibilityGain: 5,
        sorcererRepGain: 4,
        publicRepGain: 2,
        cooldownSec: 18,
      },
      {
        id: 'ctr_jujutsu_containment_escort',
        title: 'Containment Hangar Escort',
        description: 'Escort barrier engineers past pressurized Annex surge points.',
        districtId: 'cursed_containment',
        minRankIndex: 1,
        fatigueCost: 20,
        ceCost: 26,
        basePayYen: 2150,
        standingGain: 12,
        credibilityGain: 8,
        sorcererRepGain: 7,
        publicRepGain: 3,
        cooldownSec: 25,
      },
    ],
    keyMemberNpcIds: ['npc_kurogane_rei', 'npc_takahashi_ren', 'npc_kaede_morimoto'],
  },
  {
    id: 'org_siib',
    name: 'Special Incident Investigation Bureau',
    shortName: 'Investigation Bureau',
    archetype: 'investigation_bureau',
    foundingEra: 'Modern Era (2018)',
    homeDistrictId: 'cursed_containment',
    history:
      'A quasi-official auditing and quarantine body tracking missing cursed tools, smuggling lines, and unlogged veil incidents across Tokyo.',
    goals: [
      'Trace contraband talisman leaks before civilian exposure escalates',
      'Audit clan warehouses and independent fixers under strict custody protocols',
    ],
    defaultStance: 'institutional',
    isPublic: true,
    joinable: true,
    allowsZeroCe: true,
    initialLeader: {
      npcId: 'npc_hayakawa_jun',
      name: 'Jun Hayakawa',
      title: 'Chief Field Inspector',
    },
    candidateSuccessors: [
      { name: 'Serena Tachibana', title: 'Quartermaster Director', stance: 'institutional' },
      { name: 'Kenshin Morita', title: 'Internal Affairs Auditor', stance: 'reformist' },
    ],
    ranks: [
      { index: 0, title: 'Field Informant', minStanding: 0, minCredibility: 0, dailyStipendYen: 700, privilegeSummary: 'Access to Bureau Quartermaster stock & audit bounties.' },
      { index: 1, title: 'Accredited Investigator', minStanding: 30, minCredibility: 20, dailyStipendYen: 1500, privilegeSummary: 'Sealed archive clearance & corruption exposure authority.' },
      { index: 2, title: 'Senior Special Auditor', minStanding: 65, minCredibility: 45, dailyStipendYen: 2600, privilegeSummary: 'Command emergency quarantine decrees & high-tier stipends.' },
    ],
    contracts: [
      {
        id: 'ctr_siib_manifest_audit',
        title: 'Quartermaster Ledger Audit',
        description: 'Verify serial stamps on Grade-2 containment seals across Shibuya checkpoints.',
        districtId: 'cursed_containment',
        minRankIndex: 0,
        fatigueCost: 12,
        ceCost: 10,
        basePayYen: 1250,
        standingGain: 9,
        credibilityGain: 7,
        sorcererRepGain: 3,
        publicRepGain: 3,
        cooldownSec: 18,
      },
      {
        id: 'ctr_siib_contraband_trace',
        title: 'Contraband Seal Trace',
        description: 'Intercept black-market talisman couriers operating near Kabukicho junctions.',
        districtId: 'neon_backstreets',
        minRankIndex: 1,
        fatigueCost: 18,
        ceCost: 20,
        basePayYen: 2300,
        standingGain: 13,
        credibilityGain: 10,
        sorcererRepGain: 5,
        publicRepGain: 4,
        cooldownSec: 26,
      },
    ],
    keyMemberNpcIds: ['npc_hayakawa_jun', 'npc_tachibana_serena'],
  },
  {
    id: 'org_kamo_clan',
    name: 'Kamo Heritage Clan — Eastern Ward House',
    shortName: 'Kamo Clan',
    archetype: 'traditional_clan',
    foundingEra: 'Golden Heian Era',
    homeDistrictId: 'shrine_precinct',
    history:
      'One of the Three Great Jujutsu Clans, tracing ritual sealing and lineage archives back to the Heian court. Values bloodline continuity and conservative order.',
    goals: [
      'Guard shrine ward purity and maintain ancestral authority over Shibuya rituals',
      'Counter Zenin weapon-hoarding while preserving traditional clan precedence',
    ],
    defaultStance: 'traditionalist',
    isPublic: true,
    joinable: true,
    allowsZeroCe: false,
    linkedClanId: 'clan_kamo',
    initialLeader: {
      name: 'Elder Norimasa Kamo',
      title: 'House Steward',
    },
    candidateSuccessors: [
      { name: 'Shizuka Kamo', title: 'Ritual Archivist', stance: 'traditionalist' },
      { name: 'Daichi Kamo', title: 'Modernist Envoy', stance: 'reformist' },
    ],
    ranks: [
      { index: 0, title: 'Retainer Initiate', minStanding: 0, minCredibility: 0, dailyStipendYen: 850, privilegeSummary: 'Shrine Apothecary access & clan protocol standing.' },
      { index: 1, title: 'Sworn WardKeeper', minStanding: 30, minCredibility: 15, dailyStipendYen: 1700, privilegeSummary: 'Access to Kamo Crimson Ink stock & clan ritual counsel.' },
      { index: 2, title: 'Senior House Emissary', minStanding: 70, minCredibility: 35, dailyStipendYen: 2900, privilegeSummary: 'Shape clan decrees and succession deliberations.' },
    ],
    contracts: [
      {
        id: 'ctr_kamo_shrine_rite',
        title: 'Torii Seal Calibration',
        description: 'Inscribe fresh crimson purification lines along the Shrine Precinct stone terrace.',
        districtId: 'shrine_precinct',
        minRankIndex: 0,
        fatigueCost: 13,
        ceCost: 22,
        basePayYen: 1350,
        standingGain: 9,
        credibilityGain: 5,
        sorcererRepGain: 5,
        publicRepGain: 1,
        cooldownSec: 20,
      },
    ],
    keyMemberNpcIds: ['npc_kaede_morimoto'],
  },
  {
    id: 'org_zenin_remnant',
    name: 'Zenin Remnant Directorate',
    shortName: 'Zenin Remnant',
    archetype: 'traditional_clan',
    foundingEra: 'Edo Period',
    homeDistrictId: 'training_courtyard',
    history:
      'A proud, fractured traditionalist faction clinging to cursed-tool supremacy and rigid clan hierarchy even as modern institutions challenge old privileges.',
    goals: [
      'Monopolize high-grade cursed tools shipped through Tokyo armories',
      'Pressure Jujutsu Tech leadership toward martial traditionalism',
    ],
    defaultStance: 'traditionalist',
    isPublic: true,
    joinable: true,
    allowsZeroCe: true,
    linkedClanId: 'clan_zenin',
    initialLeader: {
      name: 'Kanemitsu Zenin',
      title: 'Armory Regent',
    },
    candidateSuccessors: [
      { name: 'Ryohei Zenin', title: 'Kukuru Captain', stance: 'traditionalist' },
      { name: 'Akane Zenin', title: 'Pragmatic Broker', stance: 'mercantile' },
    ],
    ranks: [
      { index: 0, title: 'Kukuru Auxiliary', minStanding: 0, minCredibility: 0, dailyStipendYen: 800, privilegeSummary: 'Combat drills & clan-grade weapon procurement access.' },
      { index: 1, title: 'Armory Enforcer', minStanding: 32, minCredibility: 15, dailyStipendYen: 1650, privilegeSummary: 'Higher bounty splits & faction backing.' },
      { index: 2, title: 'Directorate Warden', minStanding: 68, minCredibility: 40, dailyStipendYen: 2800, privilegeSummary: 'Direct vote in Zenin succession and embargo policies.' },
    ],
    contracts: [
      {
        id: 'ctr_zenin_armory_drill',
        title: 'Weapon Custody Inspection',
        description: 'Drill with cursed-tool couriers and deter backstreet raids on clan shipments.',
        districtId: 'training_courtyard',
        minRankIndex: 0,
        fatigueCost: 16,
        ceCost: 12,
        basePayYen: 1400,
        standingGain: 9,
        credibilityGain: 5,
        sorcererRepGain: 4,
        publicRepGain: -1,
        cooldownSec: 20,
      },
    ],
    keyMemberNpcIds: [],
  },
  {
    id: 'org_independent_union',
    name: 'Shibuya Independent Sorcerer Guild',
    shortName: 'Independent Guild',
    archetype: 'independent_guild',
    foundingEra: 'Modern Era (2018)',
    homeDistrictId: 'shibuya_crossing',
    history:
      'Formed by civilian-born and unaffiliated sorcerers tired of clan gatekeeping and bureaucratic exploitation, trading fair contract wages for mutual protection.',
    goals: [
      'Secure living wages and cursed-tool access for non-clan sorcerers',
      'Expose corrupt clan kickbacks and arbitrary Bureau confiscations',
    ],
    defaultStance: 'populist',
    isPublic: true,
    joinable: true,
    allowsZeroCe: true,
    initialLeader: {
      name: 'Sora Hasegawa',
      title: 'Guild Arbiter',
    },
    candidateSuccessors: [
      { name: 'Renji Oda', title: 'Street Liaison', stance: 'populist' },
      { name: 'Ayumi Kurosawa', title: 'Contract Mediator', stance: 'reformist' },
    ],
    ranks: [
      { index: 0, title: 'Registered Freelancer', minStanding: 0, minCredibility: 0, dailyStipendYen: 600, privilegeSummary: 'Fair-rate open contracts across all Shibuya districts.' },
      { index: 1, title: 'Vetted Contractor', minStanding: 25, minCredibility: 15, dailyStipendYen: 1250, privilegeSummary: 'Co-op hazard bonuses & public support leverage.' },
      { index: 2, title: 'Guild Representative', minStanding: 58, minCredibility: 30, dailyStipendYen: 2200, privilegeSummary: 'Call reform drives and check institutional abuse.' },
    ],
    contracts: [
      {
        id: 'ctr_guild_commuter_watch',
        title: 'Station Commuter Ward Watch',
        description: 'Protect late commuters at Shibuya Scramble without heavy-handed clan interference.',
        districtId: 'shibuya_crossing',
        minRankIndex: 0,
        fatigueCost: 14,
        ceCost: 15,
        basePayYen: 1180,
        standingGain: 8,
        credibilityGain: 6,
        sorcererRepGain: 4,
        publicRepGain: 6,
        cooldownSec: 18,
      },
    ],
    keyMemberNpcIds: [],
  },
  {
    id: 'org_takamine_forge',
    name: 'Takamine Cursed Foundry & Medical Guild',
    shortName: 'Takamine Foundry',
    archetype: 'cursed_tool_supplier',
    foundingEra: 'Edo Period',
    homeDistrictId: 'training_courtyard',
    history:
      'Independent master smiths and apothecary healers who forge regulated cursed weapons and tonics for anyone able to pay—balancing clan contracts with civilian clinics.',
    goals: [
      'Keep raw cursed-metal and medicinal herb supply lines flowing across Shibuya',
      'Resist total Zenin weapon monopoly while maintaining safety certification',
    ],
    defaultStance: 'mercantile',
    isPublic: true,
    joinable: true,
    allowsZeroCe: true,
    initialLeader: {
      name: 'Master Kenzo Takamine',
      title: 'Chief Artificer',
    },
    candidateSuccessors: [
      { name: 'Yoko Takamine', title: 'Apothecary Lead', stance: 'mercantile' },
      { name: 'Tetsurou Mori', title: 'Master Bladesmith', stance: 'reformist' },
    ],
    ranks: [
      { index: 0, title: 'Apprentice Courier', minStanding: 0, minCredibility: 0, dailyStipendYen: 650, privilegeSummary: 'Priority Foundry shifts & discounted repair rations.' },
      { index: 1, title: 'Certified Supplier', minStanding: 28, minCredibility: 15, dailyStipendYen: 1350, privilegeSummary: 'Better sellback margins on cursed tools.' },
      { index: 2, title: 'Guild Factor', minStanding: 62, minCredibility: 35, dailyStipendYen: 2350, privilegeSummary: 'Influence supply allocation during Shibuya shortages.' },
    ],
    contracts: [
      {
        id: 'ctr_foundry_ore_escort',
        title: 'Cursed Iron & Herb Delivery',
        description: 'Deliver tempered iron plates and yuzu poultices between the Foundry and Shrine.',
        districtId: 'training_courtyard',
        minRankIndex: 0,
        fatigueCost: 15,
        ceCost: 8,
        basePayYen: 1300,
        standingGain: 9,
        credibilityGain: 7,
        sorcererRepGain: 3,
        publicRepGain: 4,
        cooldownSec: 18,
      },
    ],
    keyMemberNpcIds: [],
  },
  {
    id: 'org_curse_espresso',
    name: 'Kabukicho Civilian & Night Café Co-op',
    shortName: 'Kabukicho Co-op',
    archetype: 'civilian_community',
    foundingEra: 'Modern Era (2018)',
    homeDistrictId: 'neon_backstreets',
    history:
      'Local shopkeepers, transit workers, and quiet witnesses who hold Kabukicho and Shibuya Station together—seeing far more than sorcerers give them credit for.',
    goals: [
      'Keep neighborhood businesses open and safe from barrier collateral damage',
      'Demand accountability when sorcerer factions spill fights into civilian streets',
    ],
    defaultStance: 'populist',
    isPublic: true,
    joinable: true,
    allowsZeroCe: true,
    initialLeader: {
      npcId: 'npc_mizuki_sato',
      name: 'Mizuki Sato',
      title: 'Co-op Steward',
    },
    candidateSuccessors: [
      { name: 'Ayaka Nishida', title: 'Transit Rep', stance: 'populist' },
      { name: 'Goro Tanaka', title: 'Market Treasurer', stance: 'mercantile' },
    ],
    ranks: [
      { index: 0, title: 'Neighborhood Regular', minStanding: 0, minCredibility: 0, dailyStipendYen: 500, privilegeSummary: 'Access to Night Café courier work & neighborhood tips.' },
      { index: 1, title: 'Street Steward', minStanding: 25, minCredibility: 10, dailyStipendYen: 1050, privilegeSummary: 'Higher civilian trust & early warning intelligence.' },
      { index: 2, title: 'District Advocate', minStanding: 55, minCredibility: 25, dailyStipendYen: 1850, privilegeSummary: 'Mobilize public pressure against abusive sorcerers.' },
    ],
    contracts: [
      {
        id: 'ctr_coop_night_delivery',
        title: 'Late-Shift Supply Run',
        description: 'Deliver warm herbal packs and emergency lanterns between Kabukicho and West Gate.',
        districtId: 'neon_backstreets',
        minRankIndex: 0,
        fatigueCost: 10,
        ceCost: 0,
        basePayYen: 980,
        standingGain: 8,
        credibilityGain: 6,
        sorcererRepGain: 1,
        publicRepGain: 9,
        cooldownSec: 16,
      },
    ],
    keyMemberNpcIds: ['npc_mizuki_sato', 'npc_ayaka_nishida'],
  },
  {
    id: 'org_ash_market',
    name: 'Ash Alley Black-Market Syndicate',
    shortName: 'Ash Alley Network',
    archetype: 'black_market',
    foundingEra: 'Modern Era (2018)',
    homeDistrictId: 'neon_backstreets',
    history:
      'A shadowy brokerage moving unlogged cursed remnants, forged ward stamps, and grey-market blades beneath Kabukicho neon.',
    goals: [
      'Profit from regulatory bottlenecks, talisman shortages, and quiet remnant trades',
      'Evade Investigation Bureau crackdowns while cultivating informants',
    ],
    defaultStance: 'clandestine',
    isPublic: false,
    joinable: true,
    allowsZeroCe: true,
    initialLeader: {
      npcId: 'npc_kuroba_jin',
      name: 'Jin Kuroba',
      title: 'Lead Broker',
    },
    candidateSuccessors: [
      { name: 'Viper-Zero', title: 'Ledger Fixer', stance: 'clandestine' },
      { name: 'Shunpei Kaga', title: 'Fence Captain', stance: 'mercantile' },
    ],
    ranks: [
      { index: 0, title: 'Alley Runner', minStanding: 0, minCredibility: 0, dailyStipendYen: 900, privilegeSummary: 'Access to Ash Alley Exchange & remnant buyouts.' },
      { index: 1, title: 'Shadow Fixer', minStanding: 30, minCredibility: 15, dailyStipendYen: 1800, privilegeSummary: 'Broker rare cursed materials & uncover suppressed rumors.' },
      { index: 2, title: 'Syndicate Underboss', minStanding: 65, minCredibility: 35, dailyStipendYen: 3100, privilegeSummary: 'Corner black-market pricing & bribe pressure.' },
    ],
    contracts: [
      {
        id: 'ctr_ash_dead_drop',
        title: 'Unstamped Parcel Transit',
        description: 'Move wrapped cursed shards across alley blindspots without tripping Bureau sweeps.',
        districtId: 'neon_backstreets',
        minRankIndex: 0,
        fatigueCost: 14,
        ceCost: 12,
        basePayYen: 1650,
        standingGain: 10,
        credibilityGain: 4,
        sorcererRepGain: -3,
        publicRepGain: -4,
        cooldownSec: 22,
      },
    ],
    keyMemberNpcIds: ['npc_kuroba_jin'],
  },
  {
    id: 'org_pale_veil_sect',
    name: 'Pale Boundary Ideological Sect',
    shortName: 'Pale Veil Sect',
    archetype: 'ideological_sect',
    foundingEra: 'Golden Heian Era',
    homeDistrictId: 'shrine_precinct',
    history:
      'An esoteric fringe order believing Shibuya’s ancient boundary stones should be awakened rather than suppressed—watched closely by Kage and Jujutsu High.',
    goals: [
      'Gather historical boundary inscriptions and destabilize orthodox containment doctrines',
      'Recruit disillusioned sorcerers during institutional crises',
    ],
    defaultStance: 'clandestine',
    isPublic: false,
    joinable: false,
    allowsZeroCe: false,
    initialLeader: {
      name: 'Preacher Makoto Ueno',
      title: 'Veil Witness',
    },
    candidateSuccessors: [
      { name: 'Nozomi Fushimi', title: 'Chanter of Seams', stance: 'clandestine' },
      { name: 'Kojiro Sato', title: 'Boundary Scholar', stance: 'reformist' },
    ],
    ranks: [],
    contracts: [],
    keyMemberNpcIds: ['npc_kage_echos'],
  },
];

export const SHIBUYA_CLANS: readonly ClanDefinition[] = [
  {
    id: 'clan_kamo',
    name: 'Kamo Heritage House',
    foundingEra: 'Golden Heian Era',
    primaryOrgId: 'org_kamo_clan',
    statusTier: 'Three Great Clans',
    history:
      'Stewards of ritual calligraphy, ward ink, and meticulous etiquette. Clan birth grants archival access, never a guaranteed inherited technique.',
    knownTraditions: ['Crimson Ward Calligraphy', 'Elder Council Precedence', 'Shrine Covenant Oversight'],
    successionDoctrine: 'Council-ratified seniority weighted by ritual competence and political standing.',
    expectations: ['Uphold conservative hierarchy', 'Avoid public back-alley scandals'],
    rivalClanId: 'clan_zenin',
  },
  {
    id: 'clan_zenin',
    name: 'Zenin Remnant House',
    foundingEra: 'Edo Period',
    primaryOrgId: 'org_zenin_remnant',
    statusTier: 'Three Great Clans',
    history:
      'A martial household obsessed with cursed-tool arsenals and output metrics, yet repeatedly humbled by zero-CE practitioners and internal power struggles.',
    knownTraditions: ['Kukuru Martial Drills', 'Armory Custody', 'Merit-by-Strength Challenges'],
    successionDoctrine: 'Regency contested by armory influence and martial credibility.',
    expectations: ['Expand clan armory precedence', 'Respect clan seniority in disputes'],
    rivalClanId: 'clan_kamo',
  },
  {
    id: 'clan_gojo_branch',
    name: 'Gojo Cadet Branch',
    foundingEra: 'Golden Heian Era',
    primaryOrgId: 'org_jujutsu_tech',
    statusTier: 'Cadet House',
    history:
      'Distant administrative branch aligned with Tokyo Jujutsu High rather than insular clan politics, emphasizing individual talent over rigid pedigree.',
    knownTraditions: ['Academy Patronage', 'Spatial Archive Studies', 'Modernist Legal Shielding'],
    successionDoctrine: 'Meritocratic steward nominated through Jujutsu High consensus.',
    expectations: ['Protect high-potential youth regardless of civilian origin', 'Contain destabilizing scandals'],
  },
  {
    id: 'clan_inagawa_minor',
    name: 'Inagawa Shrine Lineage',
    foundingEra: 'Meiji Era',
    primaryOrgId: 'org_takamine_forge',
    statusTier: 'Minor Lineage',
    history:
      'A modest craftsman-sorcerer family tending talisman workshops and mountain torii shrines without Big-Three arrogance.',
    knownTraditions: ['Talisman Paper Pressing', 'Apothecary Ward Crafts', 'Civilian Mutual Aid'],
    successionDoctrine: 'Workshop mastership passed by craft apprenticeship.',
    expectations: ['Maintain supply reliability', 'Keep civilian ties intact'],
  },
];

export function getOrganizationDefinition(id: string): OrganizationDefinition | undefined {
  return SHIBUYA_ORGANIZATIONS.find((o) => o.id === id);
}

export function getClanDefinition(id: string): ClanDefinition | undefined {
  return SHIBUYA_CLANS.find((c) => c.id === id);
}

export function stanceFromScore(score: number): OrgRelationshipStance {
  if (score >= 60) return 'allied';
  if (score >= 22) return 'cooperative';
  if (score > -20) return 'neutral';
  if (score > -48) return 'competitive';
  if (score > -74) return 'distrustful';
  return 'hostile';
}

export function createInitialOrganizationRuntimes(): Record<OrganizationId, OrganizationRuntimeState> {
  const out = {} as Record<OrganizationId, OrganizationRuntimeState>;
  for (const def of SHIBUYA_ORGANIZATIONS) {
    const baseTreasury: Record<OrganizationId, number> = {
      org_jujutsu_tech: 95000,
      org_siib: 82000,
      org_kamo_clan: 140000,
      org_zenin_remnant: 132000,
      org_independent_union: 46000,
      org_takamine_forge: 64000,
      org_curse_espresso: 38000,
      org_ash_market: 72000,
      org_pale_veil_sect: 29000,
    };
    const baseInfluence: Record<OrganizationId, number> = {
      org_jujutsu_tech: 78,
      org_siib: 68,
      org_kamo_clan: 72,
      org_zenin_remnant: 66,
      org_independent_union: 48,
      org_takamine_forge: 58,
      org_curse_espresso: 44,
      org_ash_market: 42,
      org_pale_veil_sect: 24,
    };
    const baseCorruption: Record<OrganizationId, number> = {
      org_jujutsu_tech: 18,
      org_siib: 28,
      org_kamo_clan: 34,
      org_zenin_remnant: 46,
      org_independent_union: 14,
      org_takamine_forge: 12,
      org_curse_espresso: 8,
      org_ash_market: 68,
      org_pale_veil_sect: 52,
    };
    const agendas: Record<OrganizationId, string> = {
      org_jujutsu_tech: 'Stabilizing Shibuya perimeter squads & apprentice field evaluations',
      org_siib: 'Auditing Batch #409 talisman chain-of-custody across Tokyo',
      org_kamo_clan: 'Defending traditional shrine precedence against modernist reforms',
      org_zenin_remnant: 'Securing priority cursed-weapon allocations from Shibuya foundries',
      org_independent_union: 'Petitioning for fair contract pay for civilian-born sorcerers',
      org_takamine_forge: 'Maintaining steady iron & medicinal herb deliveries amid Annex alerts',
      org_curse_espresso: 'Keeping Kabukicho streets calm and late-shift merchants supplied',
      org_ash_market: 'Siphoning unlogged remnants while Bureau inspectors look elsewhere',
      org_pale_veil_sect: 'Probing ancient boundary stones for dormant seam resonance',
    };

    out[def.id] = {
      id: def.id,
      leaderNpcId: def.initialLeader.npcId,
      leaderName: def.initialLeader.name,
      leaderTitle: def.initialLeader.title,
      leaderTenureCycles: 12,
      successorName: def.candidateSuccessors[0]?.name ?? 'Acting Steward',
      leadershipStability: def.id === 'org_zenin_remnant' ? 54 : 74,
      treasuryYen: baseTreasury[def.id],
      influence: baseInfluence[def.id],
      publicReputation: def.id === 'org_ash_market' || def.id === 'org_pale_veil_sect' ? -35 : 28,
      corruptionLevel: baseCorruption[def.id],
      internalTension: def.id === 'org_zenin_remnant' ? 42 : 22,
      politicalStance: def.defaultStance,
      activeAgenda: agendas[def.id],
      recentActions: [`Cycle 0: ${def.shortName} maintains ${def.defaultStance} posture in Shibuya.`],
      memoryLog: [],
    };
  }
  return out;
}

export function createInitialClanRuntimes(): Record<ClanId, ClanRuntimeState> {
  return {
    clan_kamo: {
      id: 'clan_kamo',
      headName: 'Elder Norimasa Kamo',
      heirName: 'Shizuka Kamo',
      authority: 74,
      lineageCohesion: 70,
      doctrineStrictness: 78,
      successionStatus: 'stable',
      recentDecree: 'All Shibuya shrine ward ink batches require Heritage Seal verification.',
    },
    clan_zenin: {
      id: 'clan_zenin',
      headName: 'Kanemitsu Zenin',
      heirName: 'Ryohei Zenin',
      authority: 64,
      lineageCohesion: 48,
      doctrineStrictness: 82,
      successionStatus: 'contested',
      recentDecree: 'Remnant cadres ordered to prioritize Foundry armory allocations.',
    },
    clan_gojo_branch: {
      id: 'clan_gojo_branch',
      headName: 'Steward Haruki Gojo',
      heirName: 'Fumiko Gojo',
      authority: 68,
      lineageCohesion: 76,
      doctrineStrictness: 42,
      successionStatus: 'stable',
      recentDecree: 'Academy scholarships open to civilian-awakened prodigies.',
    },
    clan_inagawa_minor: {
      id: 'clan_inagawa_minor',
      headName: 'Kenzo Inagawa-Takamine',
      heirName: 'Yoko Takamine',
      authority: 52,
      lineageCohesion: 84,
      doctrineStrictness: 46,
      successionStatus: 'stable',
      recentDecree: 'Extended credit lines for Shibuya night clinics and ward keepers.',
    },
  };
}

export function createInitialOrgRelationships(): OrganizationRelationshipEdge[] {
  const pairs: Array<[OrganizationId, OrganizationId, number, string]> = [
    ['org_jujutsu_tech', 'org_siib', 48, 'Joint Shibuya containment charter'],
    ['org_jujutsu_tech', 'org_kamo_clan', 24, 'Shared barrier maintenance despite doctrinal friction'],
    ['org_jujutsu_tech', 'org_zenin_remnant', -28, 'Dispute over academy autonomy vs clan armories'],
    ['org_jujutsu_tech', 'org_independent_union', 32, 'Apprenticeship & freelance patrol recognition'],
    ['org_jujutsu_tech', 'org_takamine_forge', 56, 'Long-standing equipment & medical supply contract'],
    ['org_jujutsu_tech', 'org_curse_espresso', 36, 'Civilian early-warning coordination'],
    ['org_jujutsu_tech', 'org_ash_market', -66, 'Active smuggling & contraband enforcement'],
    ['org_jujutsu_tech', 'org_pale_veil_sect', -82, 'Unauthorized boundary tampering'],

    ['org_siib', 'org_kamo_clan', -12, 'Resistance to Bureau seal-ledger audits'],
    ['org_siib', 'org_zenin_remnant', -38, 'Clashes over unregistered armory shipments'],
    ['org_siib', 'org_independent_union', 15, 'Cautious reliance on street informants'],
    ['org_siib', 'org_takamine_forge', 42, 'Certified tool serialization treaty'],
    ['org_siib', 'org_curse_espresso', 28, 'Civilian transit incident reporting'],
    ['org_siib', 'org_ash_market', -78, 'Primary target of Batch #409 investigation'],
    ['org_siib', 'org_pale_veil_sect', -72, 'Suspected anomalous trafficking'],

    ['org_kamo_clan', 'org_zenin_remnant', -32, 'Traditional Three-Clan precedence rivalry'],
    ['org_kamo_clan', 'org_independent_union', -34, 'Skepticism toward unpedigreed guilds'],
    ['org_kamo_clan', 'org_takamine_forge', 38, 'Shrine apothecary & ritual ink patronage'],
    ['org_kamo_clan', 'org_curse_espresso', -5, 'Aloof separation from Kabukicho merchants'],
    ['org_kamo_clan', 'org_ash_market', -58, 'Zero tolerance for stolen clan talismans'],
    ['org_kamo_clan', 'org_pale_veil_sect', -84, 'Heresy against orthodox shrine rites'],

    ['org_zenin_remnant', 'org_independent_union', -54, 'Hostility toward non-clan labor guilds'],
    ['org_zenin_remnant', 'org_takamine_forge', -16, 'Hard bargaining over blade exclusivity'],
    ['org_zenin_remnant', 'org_curse_espresso', -22, 'Dismissive posture toward civilian complaints'],
    ['org_zenin_remnant', 'org_ash_market', -26, 'Quietly suspects black-market leaks while tolerating fixers'],
    ['org_zenin_remnant', 'org_pale_veil_sect', -42, 'Distrusts chaotic sect interference'],

    ['org_independent_union', 'org_takamine_forge', 48, 'Fair-price repair & tool access pact'],
    ['org_independent_union', 'org_curse_espresso', 64, 'Strong grassroots mutual-aid solidarity'],
    ['org_independent_union', 'org_ash_market', -24, 'Split opinion on using grey-market survival gear'],
    ['org_independent_union', 'org_pale_veil_sect', -52, 'Opposes reckless boundary rituals'],

    ['org_takamine_forge', 'org_curse_espresso', 52, 'Daily medicinal herb & tonic supply exchange'],
    ['org_takamine_forge', 'org_ash_market', -48, 'Counterfeit blade stamps hurt Foundry trade'],
    ['org_takamine_forge', 'org_pale_veil_sect', -60, 'Refuses orders linked to sect rituals'],

    ['org_curse_espresso', 'org_ash_market', -36, 'Alley smuggling endangers Kabukicho storefronts'],
    ['org_curse_espresso', 'org_pale_veil_sect', -55, 'Fears district destabilization'],

    ['org_ash_market', 'org_pale_veil_sect', 18, 'Opportunistic covert exchanges on boundary relics'],
  ];

  return pairs.map(([orgA, orgB, score, reason]) => ({
    orgA,
    orgB,
    score,
    stance: stanceFromScore(score),
    reason,
  }));
}

export function findOrgRelationshipEdge(
  edges: OrganizationRelationshipEdge[],
  a: OrganizationId,
  b: OrganizationId,
): OrganizationRelationshipEdge | undefined {
  return edges.find(
    (e) => (e.orgA === a && e.orgB === b) || (e.orgA === b && e.orgB === a),
  );
}

export function adjustOrgRelationshipScore(
  edges: OrganizationRelationshipEdge[],
  a: OrganizationId,
  b: OrganizationId,
  delta: number,
  reason?: string,
): void {
  if (a === b) return;
  let edge = findOrgRelationshipEdge(edges, a, b);
  if (!edge) {
    edge = {
      orgA: a,
      orgB: b,
      score: 0,
      stance: 'neutral',
      reason: reason ?? 'Shibuya geopolitical contact',
    };
    edges.push(edge);
  }
  edge.score = Math.max(-100, Math.min(100, Math.round(edge.score + delta)));
  edge.stance = stanceFromScore(edge.score);
  if (reason) edge.reason = reason;
}

export function createInitialPlayerReputation(
  profile?: OpenWorldCharacterProfile,
): PlayerReputationProfile {
  const bgId = profile?.background.id ?? 'civilian_awakened';
  const orgStanding: Record<string, number> = {};
  for (const id of VALID_ORG_IDS) {
    orgStanding[id] = 0;
  }
  const clanRec: Record<string, number> = {};
  for (const id of VALID_CLAN_IDS) {
    clanRec[id] = 0;
  }

  let publicRep = 4;
  let sorcererRep = 4;
  let credibility = 6;
  let notoriety = 0;
  let trust = 8;
  let polInf = 2;

  if (bgId === 'established_clan') {
    clanRec.clan_kamo = 12;
    orgStanding.org_kamo_clan = 12;
    orgStanding.org_independent_union = -6;
    sorcererRep = 12;
    publicRep = 2;
    polInf = 8;
  } else if (bgId === 'jujutsu_apprentice') {
    orgStanding.org_jujutsu_tech = 14;
    sorcererRep = 10;
    credibility = 10;
    polInf = 4;
  } else if (bgId === 'civilian_awakened') {
    orgStanding.org_curse_espresso = 10;
    orgStanding.org_independent_union = 8;
    publicRep = 12;
  } else if (bgId === 'backstreet_survivor') {
    orgStanding.org_ash_market = 8;
    orgStanding.org_curse_espresso = 6;
    notoriety = 10;
    credibility = 4;
  } else if (bgId === 'shrine_attendant') {
    orgStanding.org_kamo_clan = 8;
    orgStanding.org_takamine_forge = 8;
    clanRec.clan_inagawa_minor = 10;
    trust = 14;
  }

  return {
    publicReputation: publicRep,
    sorcererReputation: sorcererRep,
    professionalCredibility: credibility,
    fearNotoriety: notoriety,
    trustworthiness: trust,
    politicalInfluence: polInf,
    organizationalStanding: orgStanding,
    clanRecognition: clanRec,
  };
}

export function createInitialPlayerSocietyState(
  profile?: OpenWorldCharacterProfile,
): PlayerSocietyState {
  const bgId = profile?.background.id ?? 'civilian_awakened';
  const startingYen =
    bgId === 'established_clan'
      ? 3600
      : bgId === 'jujutsu_apprentice'
        ? 2600
        : bgId === 'backstreet_survivor'
          ? 1900
          : 2200;

  return {
    yen: startingYen,
    ownedItems: [],
    memberships: {},
    affiliatedClanId: bgId === 'established_clan' ? 'clan_kamo' : null,
    reputation: createInitialPlayerReputation(profile),
    workCooldowns: {},
    claimedTransactionIds: [],
    knownSecretIds: [],
    updatedAtMs: Date.now(),
  };
}

export function checkOrgJoinEligibility(
  org: OrganizationDefinition,
  profile: OpenWorldCharacterProfile,
  society: PlayerSocietyState,
): { ok: boolean; reason?: string } {
  if (!org.joinable) {
    return { ok: false, reason: `${org.shortName} is closed to external induction.` };
  }
  if (society.memberships[org.id]) {
    return { ok: false, reason: `Already an active member of ${org.shortName}.` };
  }
  if (!org.allowsZeroCe && !profile.innateTechnique.usesCursedEnergy) {
    return {
      ok: false,
      reason: `${org.shortName} requires active cursed energy circulation (Zero-CE practitioners may align with Jujutsu Tech, Zenin Remnant, Bureau, Independent Guild, or Kabukicho Co-op).`,
    };
  }
  const standing = society.reputation.organizationalStanding[org.id] ?? 0;
  if (standing <= -45) {
    return {
      ok: false,
      reason: `Your standing with ${org.shortName} (${standing}) is too hostile for membership.`,
    };
  }
  // Rivalry check: joining an organization actively hostile to one you hold senior rank in is blocked
  if (org.id === 'org_ash_market' && (society.memberships.org_siib?.rankIndex ?? -1) >= 1) {
    return {
      ok: false,
      reason: 'Accredited Investigation Bureau officers cannot join the Ash Alley Syndicate.',
    };
  }
  if (org.id === 'org_siib' && (society.memberships.org_ash_market?.rankIndex ?? -1) >= 1) {
    return {
      ok: false,
      reason: 'Known Ash Alley fixers fail Investigation Bureau vetting.',
    };
  }
  return { ok: true };
}

export function applyReputationChange(
  rep: PlayerReputationProfile,
  deltas: {
    publicReputation?: number;
    sorcererReputation?: number;
    professionalCredibility?: number;
    fearNotoriety?: number;
    trustworthiness?: number;
    politicalInfluence?: number;
    orgStanding?: Partial<Record<OrganizationId, number>>;
    clanRecognition?: Partial<Record<ClanId, number>>;
  },
): void {
  const clampSigned = (v: number) => Math.max(-100, Math.min(100, Math.round(v)));
  const clampUnsigned = (v: number) => Math.max(0, Math.min(100, Math.round(v)));

  if (deltas.publicReputation) rep.publicReputation = clampSigned(rep.publicReputation + deltas.publicReputation);
  if (deltas.sorcererReputation) rep.sorcererReputation = clampSigned(rep.sorcererReputation + deltas.sorcererReputation);
  if (deltas.professionalCredibility) {
    rep.professionalCredibility = clampSigned(rep.professionalCredibility + deltas.professionalCredibility);
  }
  if (deltas.fearNotoriety) rep.fearNotoriety = clampUnsigned(rep.fearNotoriety + deltas.fearNotoriety);
  if (deltas.trustworthiness) rep.trustworthiness = clampSigned(rep.trustworthiness + deltas.trustworthiness);
  if (deltas.politicalInfluence) rep.politicalInfluence = clampUnsigned(rep.politicalInfluence + deltas.politicalInfluence);

  if (deltas.orgStanding) {
    for (const [orgId, d] of Object.entries(deltas.orgStanding)) {
      if (typeof d !== 'number' || !Number.isFinite(d)) continue;
      rep.organizationalStanding[orgId] = clampSigned((rep.organizationalStanding[orgId] ?? 0) + d);
    }
  }
  if (deltas.clanRecognition) {
    for (const [clanId, d] of Object.entries(deltas.clanRecognition)) {
      if (typeof d !== 'number' || !Number.isFinite(d)) continue;
      rep.clanRecognition[clanId] = clampSigned((rep.clanRecognition[clanId] ?? 0) + d);
    }
  }
}

export function createMembershipEntry(
  org: OrganizationDefinition,
  standing: number,
  worldDay: number,
): PlayerOrgMembership {
  const rank0 = org.ranks[0];
  return {
    orgId: org.id,
    rankIndex: 0,
    rankTitle: rank0?.title ?? 'Associate',
    standing,
    joinedSimDay: worldDay,
    stipendLastClaimedDay: 0,
  };
}
