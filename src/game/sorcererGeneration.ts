import {
  getLifetimeStageForAge,
  HISTORICAL_ERAS,
  type DiscoveredApplicationEntry,
  type HistoricalEra,
  type OpenWorldCharacterProfile,
  type OpenWorldCreationInput,
  type PotentialTier,
  type SorcererBackgroundProfile,
  type TechniqueRarity,
} from '../shared/openWorldTypes.ts';
import {
  PLAYABLE_FIGHTERS,
  PLAYABLE_IDS,
  type AccessoryVisualType,
  type PlayableId,
  type WeaponVisualType,
} from './rosterData.ts';

export interface TechniqueApplicationTemplate {
  id: string;
  name: string;
  description: string;
  unlockMastery: number;
  minControl: number;
  minAptitude: number;
}

export interface InnateTechniqueDef {
  id: string;
  name: string;
  category: string;
  rarity: TechniqueRarity;
  originKind: 'canon_echo' | 'minor_original' | 'limited_vessel' | 'heavenly_restriction';
  complexity: number; // 1 (intuitive) to 5 (extreme)
  ceiling: number; // max natural mastery ceiling before extraordinary breakthroughs
  usesCursedEnergy: boolean;
  compatibleRigIds: PlayableId[];
  summary: string;
  physicalBias: number; // -4..+12
  ceReserveBias: number; // -10..+10
  controlDifficulty: number; // 0..15 (higher means harder early control)
  eraTags?: HistoricalEra[];
  applications: TechniqueApplicationTemplate[];
}

export interface SorcererBackgroundDef extends SorcererBackgroundProfile {
  eraTitles: Partial<Record<HistoricalEra, string>>;
  statDeltas: {
    strength: number;
    agility: number;
    vitality: number;
    cursedEnergyReserves: number;
    cursedControl: number;
    perception: number;
    mentalFortitude: number;
    techniqueAptitude: number;
  };
  startingMasteryBonus: number;
  startingRemnants: number;
  preferredCategories: string[];
  potentialWeightBoost: number; // subtle weight shift only, never guarantees high tier
}

const VALID_HEX_RE = /^#[0-9a-fA-F]{6}$/;

const SAFE_ACCESSORIES: readonly AccessoryVisualType[] = [
  'none',
  'blindfold',
  'hoodie',
  'marks',
  'fur_collar',
  'high_collar',
  'glasses',
  'sorcerer_robe',
  'halo_scarf',
];

const SAFE_WEAPONS: readonly WeaponVisualType[] = [
  'none',
  'katana',
  'isoh',
  'playful_cloud',
  'hammer',
  'cleaver',
  'axe',
];

export const POTENTIAL_IMPRESSIONS: Record<PotentialTier, readonly string[]> = {
  'Grade 4': ['Unproven Spark', 'Faint Flicker', 'Quiet Ember'],
  'Grade 3': ['Steady Vessel', 'Measured Flow', 'Grounded Frame'],
  'Grade 2': ['Sharp Resonance', 'Disciplined Current', 'Rising Conduit'],
  'Grade 1': ['Commanding Aura', 'Rare Prodigy', 'Volatile Brilliance'],
  'Special Grade': ['Unfathomable Horizon', 'Abyssal Resonance', 'Once-in-an-Era'],
};

export const INNATE_TECHNIQUE_REGISTRY: readonly InnateTechniqueDef[] = [
  // --- COMMON (Original / Minor / Foundational Jujutsu) ---
  {
    id: 'residual_reinforcement',
    name: 'Residual CE Reinforcement',
    category: 'Reinforcement / Strike',
    rarity: 'Common',
    originKind: 'minor_original',
    complexity: 1,
    ceiling: 76,
    usesCursedEnergy: true,
    compatibleRigIds: ['yuji', 'todo', 'nanami', 'kusakabe'],
    summary: 'Channels raw cursed energy into fists, footwork, and close-range kinetic bursts.',
    physicalBias: 4,
    ceReserveBias: 0,
    controlDifficulty: 0,
    applications: [
      { id: 'rr_knuckle', name: 'Reinforced Guard Strike', description: 'Coats limbs in dense CE to steady blocks and strikes.', unlockMastery: 0, minControl: 0, minAptitude: 0 },
      { id: 'rr_flash_step', name: 'CE Pulse Dash', description: 'Vents CE behind the heel for short explosive burst steps.', unlockMastery: 18, minControl: 24, minAptitude: 18 },
      { id: 'rr_lag_impact', name: 'Delayed Kinetic Shock', description: 'Holds an echo of CE on contact to rattle defending guards.', unlockMastery: 36, minControl: 34, minAptitude: 28 },
      { id: 'rr_aegis', name: 'Full-Body Iron Coating', description: 'Balances output across torso and joints for sustained skirmishes.', unlockMastery: 55, minControl: 48, minAptitude: 38 },
    ],
  },
  {
    id: 'talisman_binding',
    name: 'Talisman Binding Craft',
    category: 'Barrier / Seal',
    rarity: 'Common',
    originKind: 'minor_original',
    complexity: 2,
    ceiling: 74,
    usesCursedEnergy: true,
    compatibleRigIds: ['nobara', 'geto', 'uraume', 'kusakabe'],
    summary: 'Inscribes paper and cloth talismans with compact binding sigils and ward snares.',
    physicalBias: -1,
    ceReserveBias: 2,
    controlDifficulty: 1,
    eraTags: ['Golden Heian Era', 'Edo Period', 'Meiji Era'],
    applications: [
      { id: 'tb_anchor', name: 'Paper Snare Seal', description: 'Tags surfaces with light cursed friction to slow pursuers.', unlockMastery: 0, minControl: 0, minAptitude: 0 },
      { id: 'tb_ward_veil', name: 'Pocket Curtain Tag', description: 'Raises a brief localized screen against ambient curse pressure.', unlockMastery: 16, minControl: 26, minAptitude: 22 },
      { id: 'tb_chain', name: 'Tri-Seal Suppression', description: 'Links three active talismans to disrupt an enemy’s stance.', unlockMastery: 34, minControl: 38, minAptitude: 32 },
      { id: 'tb_sanctuary', name: 'Purifying Mandala Paper', description: 'Consecrates an immediate perimeter to stabilize erratic CE.', unlockMastery: 54, minControl: 52, minAptitude: 44 },
    ],
  },
  {
    id: 'acoustic_pulse',
    name: 'Acoustic Pulse Conduit',
    category: 'Vibration / Strike',
    rarity: 'Common',
    originKind: 'minor_original',
    complexity: 2,
    ceiling: 75,
    usesCursedEnergy: true,
    compatibleRigIds: ['inumaki', 'todo', 'yuji'],
    summary: 'Modulates sharp claps, breath, and footfalls into focused percussive cursed shockwaves.',
    physicalBias: 1,
    ceReserveBias: 1,
    controlDifficulty: 2,
    applications: [
      { id: 'ap_clap', name: 'Concussive Snap', description: 'Projects a brief narrow-cone sound tremor from the palm.', unlockMastery: 0, minControl: 0, minAptitude: 0 },
      { id: 'ap_echo', name: 'Rebound Cadence', description: 'Bounces secondary tremors off nearby stone or steel walls.', unlockMastery: 20, minControl: 28, minAptitude: 22 },
      { id: 'ap_disrupt', name: 'Dissonant Stagger', description: 'Interrupts enemy focus with an off-beat sub-bass pulse.', unlockMastery: 40, minControl: 40, minAptitude: 34 },
      { id: 'ap_chord', name: 'Resonant Shatter Wave', description: 'Condenses layered vibrations into a heavy guard-breaking ring.', unlockMastery: 60, minControl: 52, minAptitude: 46 },
    ],
  },
  {
    id: 'iron_thread',
    name: 'Iron Thread Weaving',
    category: 'Tool / Snare',
    rarity: 'Common',
    originKind: 'minor_original',
    complexity: 2,
    ceiling: 78,
    usesCursedEnergy: true,
    compatibleRigIds: ['meimei', 'nanami', 'choso'],
    summary: 'Spins thin filaments of hardened cursed energy from sleeves or tool hilts to tether and slice.',
    physicalBias: 1,
    ceReserveBias: 1,
    controlDifficulty: 3,
    eraTags: ['Edo Period', 'Meiji Era', 'Modern Era (2018)'],
    applications: [
      { id: 'it_lash', name: 'Spool Whip', description: 'Flings a taut CE filament for quick mid-range interference.', unlockMastery: 0, minControl: 0, minAptitude: 0 },
      { id: 'it_tripwire', name: 'Perimeter Seam', description: 'Anchors invisible tension threads across narrow alleyways.', unlockMastery: 20, minControl: 30, minAptitude: 24 },
      { id: 'it_bind', name: 'Cross-Stitch Bind', description: 'Cinched loops restrict sudden dashes and weapon draws.', unlockMastery: 38, minControl: 42, minAptitude: 34 },
      { id: 'it_razor', name: 'Monofilament Arc', description: 'Super-tensions condensed threads for clean armor-piercing cuts.', unlockMastery: 58, minControl: 54, minAptitude: 45 },
    ],
  },
  {
    id: 'minor_barrier',
    name: 'Minor Barrier Geometry',
    category: 'Barrier / Defensive',
    rarity: 'Common',
    originKind: 'minor_original',
    complexity: 2,
    ceiling: 77,
    usesCursedEnergy: true,
    compatibleRigIds: ['kusakabe', 'higuruma', 'yuta'],
    summary: 'Constructs compact geometric panes and spatial anchors to deflect blows and track intrusion.',
    physicalBias: 0,
    ceReserveBias: 2,
    controlDifficulty: 2,
    applications: [
      { id: 'mb_pane', name: 'Hexagonal Ward Pane', description: 'Projects a fleeting hand-sized shield to blunt direct impact.', unlockMastery: 0, minControl: 0, minAptitude: 0 },
      { id: 'mb_sonar', name: 'Perimeter Trip Lattice', description: 'Paints faint floor lines that ping when crossed by curses.', unlockMastery: 18, minControl: 28, minAptitude: 24 },
      { id: 'mb_step', name: 'Anchored Footing Tile', description: 'Freezes a solid air-step mid-stride for sudden angle shifts.', unlockMastery: 38, minControl: 42, minAptitude: 36 },
      { id: 'mb_prism', name: 'Refracting Cage', description: 'Encloses a small zone to redirect scattered CE projectiles.', unlockMastery: 58, minControl: 56, minAptitude: 48 },
    ],
  },

  // --- UNCOMMON ---
  {
    id: 'minor_shikigami',
    name: 'Minor Shikigami Conduit',
    category: 'Shikigami / Summon',
    rarity: 'Uncommon',
    originKind: 'minor_original',
    complexity: 3,
    ceiling: 82,
    usesCursedEnergy: true,
    compatibleRigIds: ['megumi', 'geto', 'meimei'],
    summary: 'Folds paper or shadow mediums into nimble crow and hound shikigami for scouting and flanks.',
    physicalBias: 0,
    ceReserveBias: 3,
    controlDifficulty: 4,
    eraTags: ['Golden Heian Era', 'Edo Period'],
    applications: [
      { id: 'ms_crow', name: 'Ink-Wing Scout', description: 'Manifests a swift bird shikigami that relays sightlines.', unlockMastery: 0, minControl: 0, minAptitude: 0 },
      { id: 'ms_hound', name: 'Lantern Hound', description: 'Summons a compact tracking construct to harry fleeing targets.', unlockMastery: 22, minControl: 30, minAptitude: 28 },
      { id: 'ms_flock', name: 'Distraction Flock', description: 'Splits output into three decoys to mask movement direction.', unlockMastery: 42, minControl: 44, minAptitude: 38 },
      { id: 'ms_tandem', name: 'Synchronized Pounce', description: 'Coordinates user and shikigami strikes from opposing angles.', unlockMastery: 62, minControl: 56, minAptitude: 50 },
    ],
  },
  {
    id: 'thermal_ember',
    name: 'Thermal Ember Edge',
    category: 'Elemental / Strike',
    rarity: 'Uncommon',
    originKind: 'minor_original',
    complexity: 3,
    ceiling: 84,
    usesCursedEnergy: true,
    compatibleRigIds: ['jogo', 'yuji', 'ryu'],
    summary: 'Converts agitated cursed energy into volatile flash-heat sparks along blades or palms.',
    physicalBias: 2,
    ceReserveBias: 3,
    controlDifficulty: 5,
    applications: [
      { id: 'te_spark', name: 'Cinder Touch', description: 'Scorches contact points on impact with brief ember flare.', unlockMastery: 0, minControl: 0, minAptitude: 0 },
      { id: 'te_wake', name: 'Heat Haze Feint', description: 'Leaves shimmering thermal ripples that obscure telegraphing.', unlockMastery: 22, minControl: 30, minAptitude: 26 },
      { id: 'te_lance', name: 'Ignition Arc', description: 'Whips a condensed streak of white-hot CE across short range.', unlockMastery: 44, minControl: 44, minAptitude: 38 },
      { id: 'te_crucible', name: 'Pressurized Flare Burst', description: 'Detonates pent-up heat in a tight radial blast.', unlockMastery: 65, minControl: 58, minAptitude: 50 },
    ],
  },
  {
    id: 'refractive_step',
    name: 'Refractive Mist Step',
    category: 'Illusion / Mobility',
    rarity: 'Uncommon',
    originKind: 'minor_original',
    complexity: 3,
    ceiling: 83,
    usesCursedEnergy: true,
    compatibleRigIds: ['uro', 'naoya', 'uraume'],
    summary: 'Bends ambient light and moisture around the user’s silhouette during sudden bursts of motion.',
    physicalBias: 2,
    ceReserveBias: 2,
    controlDifficulty: 4,
    applications: [
      { id: 'rs_shimmer', name: 'Mirage Sidestep', description: 'Blurs posture edges during dashes to misdirect ranged aim.', unlockMastery: 0, minControl: 0, minAptitude: 0 },
      { id: 'rs_veil', name: 'Vapor Pocket', description: 'Drops a localized mist patch that dampens CE signatures.', unlockMastery: 20, minControl: 30, minAptitude: 26 },
      { id: 'rs_echo', name: 'Double Exposure', description: 'Projects a split silhouette half a step behind your real path.', unlockMastery: 42, minControl: 46, minAptitude: 38 },
      { id: 'rs_blind', name: 'Prism Flash', description: 'Snaps refracted light outward to disorient tracking foes.', unlockMastery: 64, minControl: 58, minAptitude: 48 },
    ],
  },
  {
    id: 'kinetic_latch',
    name: 'Kinetic Latch',
    category: 'Momentum / Tactical',
    rarity: 'Uncommon',
    originKind: 'minor_original',
    complexity: 3,
    ceiling: 85,
    usesCursedEnergy: true,
    compatibleRigIds: ['nanami', 'todo', 'nobara'],
    summary: 'Stores brief kinetic momentum on touched objects or weapons and releases it on cue.',
    physicalBias: 3,
    ceReserveBias: 1,
    controlDifficulty: 4,
    applications: [
      { id: 'kl_store', name: 'Charged Guard Release', description: 'Absorbs a sliver of blocked force to empower the next counter.', unlockMastery: 0, minControl: 0, minAptitude: 0 },
      { id: 'kl_sling', name: 'Propulsion Pebble', description: 'Fires latched debris with sharp unexpected acceleration.', unlockMastery: 22, minControl: 32, minAptitude: 26 },
      { id: 'kl_vault', name: 'Recoil Vault', description: 'Releases stored downward force to launch clear of ambushes.', unlockMastery: 44, minControl: 46, minAptitude: 38 },
      { id: 'kl_overload', name: 'Compound Impact', description: 'Stacks three sequential strikes into a single delayed detonation.', unlockMastery: 66, minControl: 60, minAptitude: 52 },
    ],
  },
  {
    id: 'bone_chime',
    name: 'Bone-Chime Severance',
    category: 'Vibration / Slash',
    rarity: 'Uncommon',
    originKind: 'minor_original',
    complexity: 3,
    ceiling: 84,
    usesCursedEnergy: true,
    compatibleRigIds: ['kusakabe', 'choso', 'meimei'],
    summary: 'Sends brittle high-frequency shear pulses through blades or knuckles to crack reinforced guards.',
    physicalBias: 2,
    ceReserveBias: 2,
    controlDifficulty: 5,
    eraTags: ['Edo Period', 'Meiji Era'],
    applications: [
      { id: 'bc_edge', name: 'Tuning Strike', description: 'Vibrates weapon edges to bite slightly deeper into CE guards.', unlockMastery: 0, minControl: 0, minAptitude: 0 },
      { id: 'bc_seams', name: 'Fracture Probe', description: 'Reads weak points in barrier tension upon first contact.', unlockMastery: 22, minControl: 32, minAptitude: 28 },
      { id: 'bc_arc', name: 'Ringing Crescent', description: 'Flings a thin vibrating arc across short corridor sightlines.', unlockMastery: 45, minControl: 46, minAptitude: 40 },
      { id: 'bc_split', name: 'Harmonic Guard Break', description: 'Matches enemy CE cadence to shatter rigid defensive stances.', unlockMastery: 66, minControl: 60, minAptitude: 52 },
    ],
  },

  // --- UNIQUE / LIMITED VARIATIONS ---
  {
    id: 'dormant_technique_echo',
    name: 'Dormant Technique Echo',
    category: 'Unawakened / Latent',
    rarity: 'Unique Limitation',
    originKind: 'limited_vessel',
    complexity: 4,
    ceiling: 88,
    usesCursedEnergy: true,
    compatibleRigIds: ['yuji', 'yuta', 'megumi'],
    summary: 'An erratic, half-formed innate imprint whose true contour only emerges through grueling practical mastery.',
    physicalBias: 1,
    ceReserveBias: 4,
    controlDifficulty: 7,
    applications: [
      { id: 'de_flicker', name: 'Unstable Spark', description: 'Unpredictable bursts of raw cursed pressure during stress.', unlockMastery: 0, minControl: 0, minAptitude: 0 },
      { id: 'de_condense', name: 'Focused Imprint', description: 'Stabilizes erratic sparks into repeatable directional strikes.', unlockMastery: 24, minControl: 36, minAptitude: 32 },
      { id: 'de_surge', name: 'Resonance Overflow', description: 'Channels brief spikes of dormant output at high fatigue cost.', unlockMastery: 48, minControl: 50, minAptitude: 44 },
      { id: 'de_form', name: 'True Contour Emergence', description: 'Shapes the dormant technique into a signature combat form.', unlockMastery: 72, minControl: 66, minAptitude: 58 },
    ],
  },
  {
    id: 'partial_heavenly_restriction',
    name: 'Partial Heavenly Restriction',
    category: 'Binding / Physical',
    rarity: 'Unique Limitation',
    originKind: 'limited_vessel',
    complexity: 2,
    ceiling: 86,
    usesCursedEnergy: true,
    compatibleRigIds: ['maki', 'yuji', 'todo'],
    summary: 'Trade-off engraved at birth: diminished CE reserves exchanged for naturally tough muscles and reflexes.',
    physicalBias: 8,
    ceReserveBias: -14,
    controlDifficulty: 1,
    applications: [
      { id: 'phr_body', name: 'Tempered Frame', description: 'Natural muscle density absorbs impact without heavy CE reinforcement.', unlockMastery: 0, minControl: 0, minAptitude: 0 },
      { id: 'phr_tool', name: 'Cursed Tool Sync', description: 'Draws maximal output from external cursed tools with minimal CE drain.', unlockMastery: 22, minControl: 22, minAptitude: 24 },
      { id: 'phr_blitz', name: 'Explosive Footwork', description: 'Closes medium gaps faster than sorcerers expect from low CE.', unlockMastery: 45, minControl: 30, minAptitude: 34 },
      { id: 'phr_sense', name: 'Predatory Instinct', description: 'Reads air pressure shifts to anticipate ambushes before CE flares.', unlockMastery: 66, minControl: 38, minAptitude: 44 },
    ],
  },
  {
    id: 'zero_ce_heavenly_restriction',
    name: 'Zero-CE Heavenly Restriction',
    category: 'Heavenly Restriction (0 CE)',
    rarity: 'Unique Limitation',
    originKind: 'heavenly_restriction',
    complexity: 3,
    ceiling: 96,
    usesCursedEnergy: false,
    compatibleRigIds: ['toji', 'maki'],
    summary: 'Completely severed from Cursed Energy—gifted with superhuman strength, speed, and acute physical senses.',
    physicalBias: 18,
    ceReserveBias: -30,
    controlDifficulty: 0,
    applications: [
      { id: 'zce_void', name: 'Zero-Signature Presence', description: 'Invisible to standard cursed energy detection and barrier sweeps.', unlockMastery: 0, minControl: 0, minAptitude: 0 },
      { id: 'zce_air', name: 'Air-Step Acceleration', description: 'Kicks off compressed air pockets through sheer leg power.', unlockMastery: 25, minControl: 0, minAptitude: 26 },
      { id: 'zce_arsenal', name: 'Cursed Tool Mastery', description: 'Wields special-grade cursed tools with ruthless lethal precision.', unlockMastery: 48, minControl: 0, minAptitude: 40 },
      { id: 'zce_apex', name: 'Apex Physical Liberation', description: 'Breaks barrier assumptions and overwhelms sorcerers through raw speed.', unlockMastery: 74, minControl: 0, minAptitude: 56 },
    ],
  },

  // --- RARE (Canon-Rooted Techniques) ---
  {
    id: 'blood_manipulation',
    name: 'Blood Manipulation',
    category: 'Clan Technique / Fluid',
    rarity: 'Rare',
    originKind: 'canon_echo',
    complexity: 4,
    ceiling: 92,
    usesCursedEnergy: true,
    compatibleRigIds: ['choso'],
    summary: 'Controls blood temperature, pulse, and velocity to harden limbs or fire pressurized beams.',
    physicalBias: 2,
    ceReserveBias: 5,
    controlDifficulty: 6,
    eraTags: ['Meiji Era', 'Edo Period', 'Modern Era (2018)'],
    applications: [
      { id: 'bm_scale', name: 'Flowing Red Scale', description: 'Raises pulse and body temperature for sharper reflexes.', unlockMastery: 0, minControl: 0, minAptitude: 0 },
      { id: 'bm_slicing', name: 'Slicing Exorcism', description: 'Launches a spinning crimson disc across mid-range sightlines.', unlockMastery: 24, minControl: 36, minAptitude: 32 },
      { id: 'bm_convergence', name: 'Convergence Compression', description: 'Compresses orbited blood to extreme density before release.', unlockMastery: 46, minControl: 50, minAptitude: 44 },
      { id: 'bm_piercing', name: 'Piercing Blood', description: 'Fires a supersonic crimson beam from clasped palms.', unlockMastery: 68, minControl: 64, minAptitude: 56 },
    ],
  },
  {
    id: 'cursed_speech',
    name: 'Cursed Speech',
    category: 'Clan Technique / Command',
    rarity: 'Rare',
    originKind: 'canon_echo',
    complexity: 4,
    ceiling: 88,
    usesCursedEnergy: true,
    compatibleRigIds: ['inumaki'],
    summary: 'Imbues spoken commands with unavoidable cursed compulsion at the cost of heavy throat recoil.',
    physicalBias: -2,
    ceReserveBias: 6,
    controlDifficulty: 7,
    applications: [
      { id: 'cs_halt', name: 'Command: Stop', description: 'Freezes lesser foes briefly while testing vocal endurance.', unlockMastery: 0, minControl: 0, minAptitude: 0 },
      { id: 'cs_twist', name: 'Command: Plummet', description: 'Slams airborne threats downward with sudden gravity pressure.', unlockMastery: 24, minControl: 36, minAptitude: 34 },
      { id: 'cs_blast', name: 'Command: Blast Away', description: 'Unleashes a wide shockwave from a single reinforced word.', unlockMastery: 48, minControl: 52, minAptitude: 46 },
      { id: 'cs_temper', name: 'Throat-Seal Modulation', description: 'Tempers recoil damage when facing stronger cursed targets.', unlockMastery: 68, minControl: 66, minAptitude: 58 },
    ],
  },
  {
    id: 'ratio_technique',
    name: 'Ratio Technique (7:3)',
    category: 'Precision / Strike',
    rarity: 'Rare',
    originKind: 'canon_echo',
    complexity: 3,
    ceiling: 89,
    usesCursedEnergy: true,
    compatibleRigIds: ['nanami'],
    summary: 'Divides any target along a 7:3 line to carve an artificial weak point for critical strikes.',
    physicalBias: 3,
    ceReserveBias: 2,
    controlDifficulty: 4,
    applications: [
      { id: 'rt_mark', name: '7:3 Weak-Point Sight', description: 'Identifies structural fault lines on obstacles and curses.', unlockMastery: 0, minControl: 0, minAptitude: 0 },
      { id: 'rt_cleave', name: 'Precision Ratio Slash', description: 'Strikes cleanly along the 7:3 ratio to bypass thick armor.', unlockMastery: 22, minControl: 34, minAptitude: 30 },
      { id: 'rt_collapse', name: 'Collapse (Garakowa)', description: 'Shatters masonry and terrain to bury enemies in rubble.', unlockMastery: 46, minControl: 48, minAptitude: 42 },
      { id: 'rt_overtime', name: 'Binding Vow: Overtime Surge', description: 'Releases restrained output after sustained battle cadence.', unlockMastery: 66, minControl: 62, minAptitude: 54 },
    ],
  },
  {
    id: 'boogie_woogie',
    name: 'Boogie Woogie',
    category: 'Spatial / Trickster',
    rarity: 'Rare',
    originKind: 'canon_echo',
    complexity: 3,
    ceiling: 89,
    usesCursedEnergy: true,
    compatibleRigIds: ['todo'],
    summary: 'Swaps the positions of any two targets possessing cursed energy with a crisp clap.',
    physicalBias: 4,
    ceReserveBias: 2,
    controlDifficulty: 4,
    applications: [
      { id: 'bw_swap', name: 'Clap Transposition', description: 'Exchanges positions with a nearby infused pebble or ally.', unlockMastery: 0, minControl: 0, minAptitude: 0 },
      { id: 'bw_feint', name: 'Empty Clap Feint', description: 'Baits guards and counters by faking the swap timing.', unlockMastery: 22, minControl: 34, minAptitude: 30 },
      { id: 'bw_chain', name: 'Rapid Rhythm Exchange', description: 'Chains two consecutive swaps to disorient targets completely.', unlockMastery: 46, minControl: 50, minAptitude: 42 },
      { id: 'bw_vibraslap', name: 'Harmonic Resonance Re-Clap', description: 'Maintains high-tempo spatial swaps in multi-target skirmishes.', unlockMastery: 68, minControl: 64, minAptitude: 56 },
    ],
  },
  {
    id: 'straw_doll',
    name: 'Straw Doll Technique',
    category: 'Soul / Sympathetic',
    rarity: 'Rare',
    originKind: 'canon_echo',
    complexity: 3,
    ceiling: 87,
    usesCursedEnergy: true,
    compatibleRigIds: ['nobara'],
    summary: 'Drives cursed nails into objects or severed traces to detonate damage through Resonance.',
    physicalBias: 0,
    ceReserveBias: 4,
    controlDifficulty: 5,
    applications: [
      { id: 'sd_nail', name: 'CE Nail Volley', description: 'Launches pinned iron nails laced with focused CE.', unlockMastery: 0, minControl: 0, minAptitude: 0 },
      { id: 'sd_hairpin', name: 'Hairpin Detonation', description: 'Explodes embedded nails across walls and obstacles.', unlockMastery: 22, minControl: 34, minAptitude: 30 },
      { id: 'sd_resonance', name: 'Resonance Link', description: 'Strikes an effigy to transmit shockwaves directly to the source.', unlockMastery: 48, minControl: 52, minAptitude: 46 },
      { id: 'sd_soul', name: 'Deep Soul Spike', description: 'Pierces spiritual defenses by echoing impact through linked traces.', unlockMastery: 68, minControl: 64, minAptitude: 56 },
    ],
  },
  {
    id: 'projection_sorcery',
    name: 'Projection Sorcery',
    category: 'Speed / Frame-Lock',
    rarity: 'Rare',
    originKind: 'canon_echo',
    complexity: 4,
    ceiling: 91,
    usesCursedEnergy: true,
    compatibleRigIds: ['naoya'],
    summary: 'Traces 24 predetermined movements per second, stacking blistering acceleration.',
    physicalBias: 3,
    ceReserveBias: 2,
    controlDifficulty: 6,
    applications: [
      { id: 'ps_burst', name: '24-FPS Stride', description: 'Locks a short pre-planned dash along straight trajectories.', unlockMastery: 0, minControl: 0, minAptitude: 0 },
      { id: 'ps_freeze', name: 'Frame-Rule Freeze', description: 'Tags foes who fail the 24-frame rule inside flat glass panes.', unlockMastery: 26, minControl: 38, minAptitude: 34 },
      { id: 'ps_stack', name: 'Mach Velocity Stacking', description: 'Chains uninterrupted movement paths to breach sound barriers.', unlockMastery: 50, minControl: 54, minAptitude: 46 },
      { id: 'ps_blitz', name: 'Shattering Sonic Rush', description: 'Collapses stacked speed into a devastating close-range crash.', unlockMastery: 72, minControl: 68, minAptitude: 58 },
    ],
  },
  {
    id: 'ice_formation',
    name: 'Ice Formation',
    category: 'Elemental / Cryo',
    rarity: 'Rare',
    originKind: 'canon_echo',
    complexity: 4,
    ceiling: 90,
    usesCursedEnergy: true,
    compatibleRigIds: ['uraume'],
    summary: 'Supercools ambient moisture into jagged frost lances, freezing mists, and crystalline cages.',
    physicalBias: 0,
    ceReserveBias: 6,
    controlDifficulty: 6,
    eraTags: ['Golden Heian Era', 'Edo Period'],
    applications: [
      { id: 'if_shard', name: 'Rime Shard', description: 'Condenses brittle frost needles at close-to-mid range.', unlockMastery: 0, minControl: 0, minAptitude: 0 },
      { id: 'if_calm', name: 'Frost Calm Mist', description: 'Exhales a creeping chill wave that slows nearby movement.', unlockMastery: 24, minControl: 36, minAptitude: 32 },
      { id: 'if_fall', name: 'Icefall Pillars', description: 'Drops heavy suspended glacial spires over clustered foes.', unlockMastery: 48, minControl: 52, minAptitude: 46 },
      { id: 'if_star', name: 'Dead Calm Freeze', description: 'Encases an entire zone in crystalline stasis.', unlockMastery: 70, minControl: 66, minAptitude: 58 },
    ],
  },
  {
    id: 'new_shadow_swordsmanship',
    name: 'New Shadow Style',
    category: 'Swordsmanship / Barrier',
    rarity: 'Rare',
    originKind: 'canon_echo',
    complexity: 3,
    ceiling: 88,
    usesCursedEnergy: true,
    compatibleRigIds: ['kusakabe'],
    summary: 'Disciplined anti-domain swordsmanship pairing Simple Domain reaction circles with Batto draws.',
    physicalBias: 3,
    ceReserveBias: 2,
    controlDifficulty: 3,
    eraTags: ['Edo Period', 'Meiji Era', 'Modern Era (2018)'],
    applications: [
      { id: 'ns_batto', name: 'Batto Sword Drawing', description: 'Coats blade and sheath in CE for rapid draw slashes.', unlockMastery: 0, minControl: 0, minAptitude: 0 },
      { id: 'ns_simple', name: 'Simple Domain Circle', description: 'Deploys a defensive perimeter that dulls incoming techniques.', unlockMastery: 22, minControl: 34, minAptitude: 28 },
      { id: 'ns_evening', name: 'Evening Moon Sword Draw', description: 'Auto-intercepts attacks entering the Simple Domain radius.', unlockMastery: 46, minControl: 50, minAptitude: 42 },
      { id: 'ns_haze', name: 'Hazy Moon Blade', description: 'Reconstructs shattered blades directly out of shaped CE.', unlockMastery: 66, minControl: 62, minAptitude: 54 },
    ],
  },

  // --- EXCEPTIONALLY RARE (Pinnacle Inherited / Calamity Echoes) ---
  {
    id: 'ten_shadows',
    name: 'Ten Shadows Technique',
    category: 'Inherited / Shikigami',
    rarity: 'Exceptionally Rare',
    originKind: 'canon_echo',
    complexity: 5,
    ceiling: 98,
    usesCursedEnergy: true,
    compatibleRigIds: ['megumi'],
    summary: 'Uses personal shadows as a medium to tame and manifest ten mythic shikigami and shadow pockets.',
    physicalBias: 1,
    ceReserveBias: 8,
    controlDifficulty: 9,
    eraTags: ['Edo Period', 'Meiji Era', 'Modern Era (2018)'],
    applications: [
      { id: 'ts_dogs', name: 'Divine Dogs (White & Black)', description: 'Summons twin tracking wolves out of cast hand shadows.', unlockMastery: 0, minControl: 0, minAptitude: 0 },
      { id: 'ts_nue', name: 'Nue & Toad Tandem', description: 'Manifests winged lightning and shadow-tongue grapples.', unlockMastery: 28, minControl: 42, minAptitude: 38 },
      { id: 'ts_dive', name: 'Shadow Pocket Submersion', description: 'Slips items and limbs beneath solid ground shadows.', unlockMastery: 52, minControl: 58, minAptitude: 50 },
      { id: 'ts_elephant', name: 'Max Elephant & Totality', description: 'Brings crushing shikigami weight and inherited fusion power.', unlockMastery: 74, minControl: 72, minAptitude: 64 },
    ],
  },
  {
    id: 'limitless_echo',
    name: 'Limitless',
    category: 'Inherited / Spatial',
    rarity: 'Exceptionally Rare',
    originKind: 'canon_echo',
    complexity: 5,
    ceiling: 100,
    usesCursedEnergy: true,
    compatibleRigIds: ['gojo'],
    summary: 'Manipulates atomic-scale space through convergence and divergence; extraordinarily taxing to master.',
    physicalBias: 0,
    ceReserveBias: 8,
    controlDifficulty: 12,
    eraTags: ['Golden Heian Era', 'Edo Period', 'Modern Era (2018)'],
    applications: [
      { id: 'lim_neutral', name: 'Unstable Spatial Neutral', description: 'Slows light projectiles briefly at steep cursed energy strain.', unlockMastery: 0, minControl: 0, minAptitude: 0 },
      { id: 'lim_blue', name: 'Cursed Technique Lapse: Blue', description: 'Creates an attractive spatial vacuum pulling debris inward.', unlockMastery: 30, minControl: 46, minAptitude: 42 },
      { id: 'lim_red', name: 'Cursed Technique Reversal: Red', description: 'Channels positive energy to detonate explosive repulsion.', unlockMastery: 56, minControl: 64, minAptitude: 58 },
      { id: 'lim_purple', name: 'Hollow Technique: Purple', description: 'Collides Blue and Red into an erasing imaginary mass.', unlockMastery: 80, minControl: 80, minAptitude: 72 },
    ],
  },
  {
    id: 'shrine_echo',
    name: 'Shrine (Dismantle & Cleave)',
    category: 'Mythic / Slashing',
    rarity: 'Exceptionally Rare',
    originKind: 'canon_echo',
    complexity: 5,
    ceiling: 100,
    usesCursedEnergy: true,
    compatibleRigIds: ['sukuna', 'yuji'],
    summary: 'Projects invisible, razor-sharp cursed slashes and searing furnace flames.',
    physicalBias: 3,
    ceReserveBias: 9,
    controlDifficulty: 10,
    eraTags: ['Golden Heian Era', 'Modern Era (2018)'],
    applications: [
      { id: 'sh_cut', name: 'Trace Dismantle', description: 'Fires a single short-range invisible slash.', unlockMastery: 0, minControl: 0, minAptitude: 0 },
      { id: 'sh_cleave', name: 'Adaptive Cleave', description: 'Adjusts slash output to target toughness on contact.', unlockMastery: 28, minControl: 44, minAptitude: 40 },
      { id: 'sh_net', name: 'Spiderweb Net', description: 'Shatters terrain underfoot with branching dismantle seams.', unlockMastery: 54, minControl: 60, minAptitude: 54 },
      { id: 'sh_fuga', name: 'Divine Flame (Fuga)', description: 'Ignites condensed cursed combustion arrows.', unlockMastery: 78, minControl: 76, minAptitude: 68 },
    ],
  },
  {
    id: 'star_rage',
    name: 'Star Rage (Bom Ba Ye)',
    category: 'Special Grade / Mass',
    rarity: 'Exceptionally Rare',
    originKind: 'canon_echo',
    complexity: 5,
    ceiling: 98,
    usesCursedEnergy: true,
    compatibleRigIds: ['yuki'],
    summary: 'Imbues the user and shikigami tools with virtual mass without slowing movement speed.',
    physicalBias: 5,
    ceReserveBias: 8,
    controlDifficulty: 9,
    applications: [
      { id: 'sr_weight', name: 'Virtual Mass Strike', description: 'Adds heavy invisible momentum to unarmed blows.', unlockMastery: 0, minControl: 0, minAptitude: 0 },
      { id: 'sr_garuda', name: 'Garuda Whip Conduit', description: 'Channels mass through a cursed shikigami cord.', unlockMastery: 28, minControl: 42, minAptitude: 38 },
      { id: 'sr_break', name: 'Concept-Defying Smash', description: 'Overwhelms containment barriers with impossible mass density.', unlockMastery: 54, minControl: 58, minAptitude: 52 },
      { id: 'sr_singularity', name: 'Critical Mass Pulse', description: 'Pushes virtual density near gravitational collapse thresholds.', unlockMastery: 78, minControl: 74, minAptitude: 66 },
    ],
  },
];

export const SORCERER_BACKGROUNDS: readonly SorcererBackgroundDef[] = [
  {
    id: 'established_clan',
    name: 'Established Sorcerer Clan',
    socialStanding: 'Minor Branch Heir',
    summary: 'Raised inside strict Jujutsu clan walls with early tutors, ancestral scrolls, and relentless scrutiny.',
    startingResourcesDesc: 'Clan library familiarity, crisp CE discipline, and formal etiquette.',
    affinities: ['CE Control Growth', 'Technique Practice'],
    quirks: ['Bound by clan expectations', 'Formal combat habits'],
    eraTitles: {
      'Golden Heian Era': 'Noble Court Onmyoji Lineage',
      'Edo Period': 'Samurai-Era Jujutsu House',
      'Meiji Era': 'Old-Guard Jujutsu Family',
      'Modern Era (2018)': 'Established Sorcerer Clan',
    },
    statDeltas: {
      strength: 0,
      agility: 0,
      vitality: -1,
      cursedEnergyReserves: 4,
      cursedControl: 8,
      perception: 2,
      mentalFortitude: 2,
      techniqueAptitude: 7,
    },
    startingMasteryBonus: 5,
    startingRemnants: 1,
    preferredCategories: ['Inherited', 'Clan', 'Barrier', 'Swordsmanship'],
    potentialWeightBoost: 1.15,
  },
  {
    id: 'civilian_awakened',
    name: 'Ordinary Civilian Family',
    socialStanding: 'Unregistered Civilian',
    summary: 'Awoke to cursed spirits in daily life with no clan inheritance—adaptable, grounded, and unspoiled.',
    startingResourcesDesc: 'Broad practical grit and balanced physical resilience.',
    affinities: ['Balanced Growth', 'Vitality'],
    quirks: ['Zero formal clan backing', 'Improvised technique habits'],
    eraTitles: {
      'Golden Heian Era': 'Village Commoner Awakened',
      'Edo Period': 'Townsfolk Craft Apprentice',
      'Meiji Era': 'City Laborer Family',
      'Modern Era (2018)': 'Ordinary Civilian Family',
    },
    statDeltas: {
      strength: 3,
      agility: 3,
      vitality: 5,
      cursedEnergyReserves: -1,
      cursedControl: -2,
      perception: 3,
      mentalFortitude: 3,
      techniqueAptitude: 0,
    },
    startingMasteryBonus: 0,
    startingRemnants: 0,
    preferredCategories: ['Reinforcement', 'Tool', 'Vibration', 'Elemental'],
    potentialWeightBoost: 0.95,
  },
  {
    id: 'dormant_lineage',
    name: 'Dormant Cursed Lineage',
    socialStanding: 'Forgotten Bloodline',
    summary: 'A quiet, long-dormant jujutsu imprint resurfaced abruptly in your generation without an instructor.',
    startingResourcesDesc: 'Deep raw cursed capacity paired with erratic early output.',
    affinities: ['Technique Discovery', 'CE Reserves'],
    quirks: ['Volatile early CE control', 'Attracts strange curses'],
    eraTitles: {
      'Golden Heian Era': 'Scattered Shrine Bloodline',
      'Edo Period': 'Hidden Rural Lineage',
      'Meiji Era': 'Faded Sorcerer Descendant',
      'Modern Era (2018)': 'Dormant Cursed Lineage',
    },
    statDeltas: {
      strength: 0,
      agility: 1,
      vitality: 2,
      cursedEnergyReserves: 7,
      cursedControl: -4,
      perception: 2,
      mentalFortitude: 1,
      techniqueAptitude: 5,
    },
    startingMasteryBonus: 1,
    startingRemnants: 1,
    preferredCategories: ['Latent', 'Shikigami', 'Spatial', 'Soul'],
    potentialWeightBoost: 1.25,
  },
  {
    id: 'jujutsu_apprentice',
    name: 'Jujutsu Tech Apprentice',
    socialStanding: 'Registered Student',
    summary: 'Scouted young into structured sorcerer drills—balanced fundamentals, sparring partners, and steady guidance.',
    startingResourcesDesc: 'Standardized uniform, training yard access, and solid basics.',
    affinities: ['Combat Sparring', 'Physical Conditioning'],
    quirks: ['Follows academy doctrine', 'Assigned field watch'],
    eraTitles: {
      'Golden Heian Era': 'Monastic Exorcist Disciple',
      'Edo Period': 'Dojo Martial Apprentice',
      'Meiji Era': 'Academy Jujutsu Cadet',
      'Modern Era (2018)': 'Jujutsu Tech Apprentice',
    },
    statDeltas: {
      strength: 4,
      agility: 4,
      vitality: 3,
      cursedEnergyReserves: 1,
      cursedControl: 5,
      perception: 2,
      mentalFortitude: 2,
      techniqueAptitude: 3,
    },
    startingMasteryBonus: 4,
    startingRemnants: 0,
    preferredCategories: ['Reinforcement', 'Swordsmanship', 'Barrier', 'Momentum'],
    potentialWeightBoost: 1.0,
  },
  {
    id: 'backstreet_survivor',
    name: 'Backstreet Survivor',
    socialStanding: 'Street-Born Freelancer',
    summary: 'Survived cursed sightings in narrow alleys by instinct alone before ever learning Jujutsu terminology.',
    startingResourcesDesc: 'Razor-sharp situational awareness and ruthless evasion reflexes.',
    affinities: ['Perception', 'Agility & Evasion'],
    quirks: ['Distrusts jujutsu authorities', 'Scrappy close-range habits'],
    eraTitles: {
      'Golden Heian Era': 'Outskirts Wanderer',
      'Edo Period': 'Back-Alley Ronin Youth',
      'Meiji Era': 'Dockside Straggler',
      'Modern Era (2018)': 'Kabukicho Backstreet Survivor',
    },
    statDeltas: {
      strength: 4,
      agility: 7,
      vitality: 4,
      cursedEnergyReserves: -2,
      cursedControl: -1,
      perception: 8,
      mentalFortitude: 4,
      techniqueAptitude: 0,
    },
    startingMasteryBonus: 2,
    startingRemnants: 1,
    preferredCategories: ['Illusion', 'Tool', 'Physical', 'Momentum'],
    potentialWeightBoost: 1.0,
  },
  {
    id: 'shrine_attendant',
    name: 'Shrine Ward Attendant',
    socialStanding: 'Sacred Precinct Keeper',
    summary: 'Spent years sweeping stone steps, inscribing wards, and calming residual curses around sacred torii gates.',
    startingResourcesDesc: 'Calm breath control, ward literacy, and unshakeable mental clarity.',
    affinities: ['Mental Fortitude', 'Purification & Wards'],
    quirks: ['Measured pace', 'Averse to reckless output'],
    eraTitles: {
      'Golden Heian Era': 'Imperial Shrine Warden',
      'Edo Period': 'Mountain Torii Keeper',
      'Meiji Era': 'Precinct Talisman Attendant',
      'Modern Era (2018)': 'Shrine Ward Attendant',
    },
    statDeltas: {
      strength: -2,
      agility: 0,
      vitality: 1,
      cursedEnergyReserves: 3,
      cursedControl: 9,
      perception: 5,
      mentalFortitude: 9,
      techniqueAptitude: 4,
    },
    startingMasteryBonus: 3,
    startingRemnants: 2,
    preferredCategories: ['Barrier', 'Seal', 'Shikigami', 'Elemental'],
    potentialWeightBoost: 1.05,
  },
  {
    id: 'curse_touched_vagrant',
    name: 'Curse-Touched Witness',
    socialStanding: 'Quarantined Survivor',
    summary: 'Barely survived a severe curse manifestation in early childhood, leaving heavy scars and stubborn resolve.',
    startingResourcesDesc: 'Unusual spiritual resistance and raw reactive reserves.',
    affinities: ['Mental Fortitude', 'Combat Resilience'],
    quirks: ['Haunted by lingering pressure', 'Slow trust'],
    eraTitles: {
      'Golden Heian Era': 'Calamity Village Survivor',
      'Edo Period': 'Plague-Ward Witness',
      'Meiji Era': 'Incident Survivor',
      'Modern Era (2018)': 'Curse-Touched Witness',
    },
    statDeltas: {
      strength: 2,
      agility: 2,
      vitality: 6,
      cursedEnergyReserves: 5,
      cursedControl: -3,
      perception: 6,
      mentalFortitude: 8,
      techniqueAptitude: 2,
    },
    startingMasteryBonus: 1,
    startingRemnants: 2,
    preferredCategories: ['Latent', 'Soul', 'Vibration', 'Slashing'],
    potentialWeightBoost: 1.15,
  },
];

export function getTechniqueDefinition(id: string): InnateTechniqueDef {
  return (
    INNATE_TECHNIQUE_REGISTRY.find((t) => t.id === id) ??
    INNATE_TECHNIQUE_REGISTRY[0]
  );
}

export function getBackgroundDefinition(id: string): SorcererBackgroundDef {
  return (
    SORCERER_BACKGROUNDS.find((b) => b.id === id) ??
    SORCERER_BACKGROUNDS[1]
  );
}

function clampStat(val: number, min = 5, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function pickWeighted<T>(
  items: readonly T[],
  weights: number[],
  rng: () => number,
): T {
  const total = weights.reduce((acc, w) => acc + Math.max(0, w), 0);
  if (total <= 0) return items[0];
  let roll = rng() * total;
  for (let i = 0; i < items.length; i++) {
    roll -= Math.max(0, weights[i]);
    if (roll <= 0) return items[i];
  }
  return items[items.length - 1];
}

function sanitizeHexColor(raw: unknown, fallback: string): string {
  if (typeof raw === 'string' && VALID_HEX_RE.test(raw.trim())) {
    return raw.trim();
  }
  return fallback;
}

function sanitizeRigId(raw: unknown, fallback: PlayableId): PlayableId {
  if (typeof raw === 'string' && (PLAYABLE_IDS as readonly string[]).includes(raw)) {
    return raw as PlayableId;
  }
  return fallback;
}

function sanitizeAccessory(raw: unknown, fallback: string): string {
  if (typeof raw === 'string' && (SAFE_ACCESSORIES as readonly string[]).includes(raw)) {
    return raw;
  }
  return fallback;
}

function sanitizeWeapon(raw: unknown, fallback: string): string {
  if (typeof raw === 'string' && (SAFE_WEAPONS as readonly string[]).includes(raw)) {
    return raw;
  }
  return fallback;
}

function sanitizeEra(raw: unknown): HistoricalEra {
  if (typeof raw === 'string' && (HISTORICAL_ERAS as readonly string[]).includes(raw)) {
    return raw as HistoricalEra;
  }
  return 'Modern Era (2018)';
}

function sanitizeCallsignText(raw: string | undefined): string {
  const cleaned = (raw ?? 'Sorcerer')
    .replace(/[^a-zA-Z0-9_ '\-]/g, '')
    .trim()
    .slice(0, 20);
  return cleaned.length >= 1 ? cleaned : 'Sorcerer';
}

export function generateFirstLifeSorcerer(
  input: OpenWorldCreationInput,
  opts: {
    accountUid: string | null;
    characterId?: string;
    rng?: () => number;
    nowDay?: number;
  },
): OpenWorldCharacterProfile {
  const rng = opts.rng ?? Math.random;
  const era = sanitizeEra(input.historicalEra);
  const displayName = sanitizeCallsignText(input.displayName);

  // 1. Roll Background coherently (era-balanced)
  const bgWeights = SORCERER_BACKGROUNDS.map((bg) => {
    if (era === 'Golden Heian Era' && (bg.id === 'shrine_attendant' || bg.id === 'established_clan')) {
      return 1.35;
    }
    if (era === 'Modern Era (2018)' && (bg.id === 'jujutsu_apprentice' || bg.id === 'civilian_awakened' || bg.id === 'backstreet_survivor')) {
      return 1.25;
    }
    return 1.0;
  });
  const backgroundDef = pickWeighted(SORCERER_BACKGROUNDS, bgWeights, rng);

  // 2. Roll Natural Potential Tier (extraordinary potential is genuinely rare)
  // Base distribution: Grade 4 (~32%), Grade 3 (~38%), Grade 2 (~19%), Grade 1 (~8.5%), Special Grade (~2.5%)
  const potBoost = backgroundDef.potentialWeightBoost;
  const potentialTiers: PotentialTier[] = [
    'Grade 4',
    'Grade 3',
    'Grade 2',
    'Grade 1',
    'Special Grade',
  ];
  const potentialWeights = [
    32,
    38,
    19 * (potBoost > 1 ? 1.05 : 1),
    8.5 * potBoost,
    2.5 * potBoost,
  ];
  const potentialTier = pickWeighted(potentialTiers, potentialWeights, rng);

  const impPool = POTENTIAL_IMPRESSIONS[potentialTier];
  const potentialImpression = impPool[Math.floor(rng() * impPool.length) % impPool.length];

  // 3. Roll Innate Cursed Technique from Registry (coherent with rarity, era, background, and potential)
  const rarityBaseWeight: Record<TechniqueRarity, number> = {
    Common: 52,
    Uncommon: 29,
    Rare: 11.5,
    'Unique Limitation': 5,
    'Exceptionally Rare': 2.5,
  };

  const techWeights = INNATE_TECHNIQUE_REGISTRY.map((t) => {
    let w = rarityBaseWeight[t.rarity];
    // Divide by number of techniques in same rarity bucket so category odds remain balanced
    const bucketSize = INNATE_TECHNIQUE_REGISTRY.filter((x) => x.rarity === t.rarity).length || 1;
    w /= bucketSize;

    if (t.eraTags?.includes(era)) w *= 1.3;
    if (backgroundDef.preferredCategories.some((cat) => t.category.includes(cat))) {
      w *= 1.45;
    }
    if (t.rarity === 'Exceptionally Rare') {
      if (potentialTier === 'Grade 4') w *= 0.2;
      else if (potentialTier === 'Grade 3') w *= 0.45;
      else if (potentialTier === 'Grade 1') w *= 1.35;
      else if (potentialTier === 'Special Grade') w *= 2.4;
    }
    if (t.id === 'zero_ce_heavenly_restriction' && backgroundDef.id === 'established_clan') {
      w *= 0.65;
    }
    return w;
  });

  const techDef = pickWeighted(INNATE_TECHNIQUE_REGISTRY, techWeights, rng);

  // 4. Starting Age & Life Stage (First life starts mostly Adolescence 13-18, with occasional 11-12 Childhood or 19-21 Young Adulthood)
  const ageRoll = rng();
  const startingAge =
    ageRoll < 0.14
      ? 11 + Math.floor(rng() * 2) // 11-12 Childhood
      : ageRoll < 0.84
        ? 14 + Math.floor(rng() * 5) // 14-18 Adolescence
        : 19 + Math.floor(rng() * 3); // 19-21 Young Adulthood
  const lifetimeStage = getLifetimeStageForAge(startingAge);

  // 5. Coherent Attribute Derivation (Separating Potential from Current Mastery/Ability!)
  const potBaselineBonus: Record<PotentialTier, number> = {
    'Grade 4': -2,
    'Grade 3': 0,
    'Grade 2': 3,
    'Grade 1': 6,
    'Special Grade': 9,
  };
  const stagePhysicalOffset =
    lifetimeStage === 'Childhood' ? -5 : lifetimeStage === 'Young Adulthood' ? 4 : 0;

  const jitter = () => Math.floor(rng() * 7) - 3; // -3..+3 coherent variance
  const pBonus = potBaselineBonus[potentialTier];

  const strength = clampStat(
    22 + backgroundDef.statDeltas.strength + techDef.physicalBias + stagePhysicalOffset + Math.round(pBonus * 0.4) + jitter(),
    8,
    72,
  );
  const agility = clampStat(
    23 + backgroundDef.statDeltas.agility + Math.round(techDef.physicalBias * 0.85) + stagePhysicalOffset + Math.round(pBonus * 0.4) + jitter(),
    8,
    74,
  );
  const vitality = clampStat(
    24 + backgroundDef.statDeltas.vitality + Math.round(techDef.physicalBias * 0.7) + stagePhysicalOffset + Math.round(pBonus * 0.45) + jitter(),
    10,
    75,
  );

  let cursedEnergyReserves = 0;
  let cursedControl = 0;
  let maxCe = 0;

  if (techDef.usesCursedEnergy) {
    cursedEnergyReserves = clampStat(
      22 + backgroundDef.statDeltas.cursedEnergyReserves + techDef.ceReserveBias + Math.round(pBonus * 0.7) + jitter(),
      8,
      65,
    );
    // Notice: high-complexity / high-potential techniques often start with ROUGHER initial control!
    cursedControl = clampStat(
      24 + backgroundDef.statDeltas.cursedControl - Math.round(techDef.controlDifficulty * 0.8) + jitter(),
      8,
      58,
    );
    maxCe = Math.max(60, Math.round(65 + cursedEnergyReserves * 3.2));
  } else {
    // Zero-CE Heavenly Restriction: 0 CE pool, strong physical senses
    cursedEnergyReserves = 0;
    cursedControl = 0;
    maxCe = 0;
  }

  const perception = clampStat(
    23 + backgroundDef.statDeltas.perception + (techDef.usesCursedEnergy ? 0 : 12) + Math.round(pBonus * 0.45) + jitter(),
    10,
    72,
  );
  const mentalFortitude = clampStat(
    23 + backgroundDef.statDeltas.mentalFortitude + (lifetimeStage === 'Childhood' ? -3 : 1) + Math.round(pBonus * 0.4) + jitter(),
    10,
    70,
  );
  const techniqueAptitude = clampStat(
    20 + backgroundDef.statDeltas.techniqueAptitude + Math.round(pBonus * 0.8) - Math.round(techDef.complexity * 1.1) + jitter(),
    8,
    68,
  );

  // Starting Current Mastery stays modest/unpolished even for gifted sorcerers!
  const startingMastery = clampStat(
    6 + backgroundDef.startingMasteryBonus + Math.max(0, 4 - techDef.complexity) + Math.floor(rng() * 5),
    3,
    22,
  );

  // 6. Appearance Assembly (user cosmetic overrides applied cleanly onto compatible rig silhouette)
  const fallbackRigId =
    techDef.compatibleRigIds[Math.floor(rng() * techDef.compatibleRigIds.length)] ?? 'yuji';
  const rigId = sanitizeRigId(input.appearance?.baseFighterId, fallbackRigId);
  const rigCfg = PLAYABLE_FIGHTERS[rigId] ?? PLAYABLE_FIGHTERS.yuji;

  const starterApp = techDef.applications[0];
  const discoveredApplications: DiscoveredApplicationEntry[] = starterApp
    ? [
        {
          id: starterApp.id,
          name: starterApp.name,
          description: starterApp.description,
          unlockMastery: starterApp.unlockMastery,
          unlockedAtDay: opts.nowDay ?? 0,
        },
      ]
    : [];

  const eraBgTitle = backgroundDef.eraTitles[era] ?? backgroundDef.name;
  const charId =
    opts.characterId ??
    (opts.accountUid
      ? `owc_${opts.accountUid}`.slice(0, 128)
      : `guest_${Math.random().toString(36).slice(2, 10)}`);

  return {
    accountUid: opts.accountUid,
    characterId: charId,
    displayName,
    appearance: {
      baseFighterId: rigId,
      outfitColor: sanitizeHexColor(input.appearance?.outfitColor, rigCfg.outfitColor),
      primaryColor: sanitizeHexColor(input.appearance?.primaryColor, rigCfg.primaryColor),
      accentColor: sanitizeHexColor(input.appearance?.accentColor, rigCfg.accentColor),
      hairColor: sanitizeHexColor(input.appearance?.hairColor, rigCfg.hairColor),
      skinColor: rigCfg.skinColor,
      accessoryType: sanitizeAccessory(input.appearance?.accessoryType, rigCfg.accessoryType),
      weaponType: sanitizeWeapon(input.appearance?.weaponType, rigCfg.weaponType),
    },
    background: {
      id: backgroundDef.id,
      name: eraBgTitle,
      socialStanding: backgroundDef.socialStanding,
      summary: backgroundDef.summary,
      startingResourcesDesc: backgroundDef.startingResourcesDesc,
      affinities: [...backgroundDef.affinities],
      quirks: [...backgroundDef.quirks],
    },
    innateTechnique: {
      id: techDef.id,
      name: techDef.name,
      category: techDef.category,
      rarity: techDef.rarity,
      originKind: techDef.originKind,
      complexity: techDef.complexity,
      ceiling: techDef.ceiling,
      masteryRank: Math.max(1, Math.floor(startingMastery / 20) + 1),
      usesCursedEnergy: techDef.usesCursedEnergy,
      summary: techDef.summary,
      discoveredApplications,
      latentApplicationsCount: Math.max(0, techDef.applications.length - discoveredApplications.length),
    },
    cursedEnergy: {
      current: maxCe,
      max: maxCe,
      controlRating: cursedControl,
      outputRating: Math.round((strength + cursedEnergyReserves + startingMastery) / 3),
    },
    attributes: {
      strength,
      agility,
      vitality,
      cursedEnergyReserves,
      cursedControl,
      perception,
      mentalFortitude,
      techniqueAptitude,
      potentialTier,
      potentialImpression,
    },
    progression: {
      fatigue: 0,
      simDaysElapsed: 0,
      dailyTrainingCount: 0,
      trainingCountsByActivity: {},
      totalTrainingSessions: 0,
      practicalCombatExp: 0,
      lifeEvents: [
        `Born into the ${era} (${eraBgTitle}).`,
        `Awakened ${techDef.name} at age ${startingAge} (${lifetimeStage}).`,
      ],
    },
    techniqueMastery: startingMastery,
    age: startingAge,
    lifetimeStage,
    historicalEra: era,
    reincarnationLineage: {
      generation: 1,
      lineageId: `lin_${era.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6)}_${charId.slice(-6)}`,
      sealedEchoes: 0,
    },
    previousIncarnations: [],
    relics: [],
    cursedRemnants: backgroundDef.startingRemnants,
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
