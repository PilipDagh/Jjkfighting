import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Compass,
  History,
  Palette,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import {
  PLAYABLE_FIGHTERS,
  type AccessoryVisualType,
  type PlayableId,
  type WeaponVisualType,
} from '../game/rosterData';
import {
  HISTORICAL_ERAS,
  type HistoricalEra,
  type OpenWorldCharacterProfile,
  type OpenWorldCreationInput,
} from '../shared/openWorldTypes';

interface OpenWorldCreationScreenProps {
  defaultName: string;
  isSignedIn: boolean;
  signedInEmail?: string | null;
  checkingExisting: boolean;
  existingCharacter: OpenWorldCharacterProfile | null;
  onResumeExisting: (profile: OpenWorldCharacterProfile) => void;
  onBeginNewLife: (creationInput: OpenWorldCreationInput) => void;
  onOpenProfile?: () => void;
  onBack: () => void;
}

const ERA_LORE: Record<HistoricalEra, { subtitle: string; summary: string }> = {
  'Modern Era (2018)': {
    subtitle: 'Tokyo & Shibuya · Contemporary Jujutsu Society',
    summary: 'Organized sorcerer academies, cursed-tool networks, and dense urban barriers.',
  },
  'Golden Heian Era': {
    subtitle: 'Height of Jujutsu · Ancient Aristocratic & Shrine Lineages',
    summary: 'Fierce clan sorcery, archaic ritual halls, and unbridled cursed techniques.',
  },
  'Edo Period': {
    subtitle: 'Feudal Era · Wandering Wardens & Clan Enforcers',
    summary: 'Disciplined martial bladework blended with secretive barrier lineages.',
  },
  'Meiji Era': {
    subtitle: 'Transition Era · Emerging Curse Guilds & Modernizing Wards',
    summary: 'Old shrine traditions colliding with restless industrializing cities.',
  },
};

const SILHOUETTE_PRESETS: readonly { id: PlayableId; label: string }[] = [
  { id: 'yuji', label: 'Balanced Striker' },
  { id: 'gojo', label: 'Tall Coat' },
  { id: 'megumi', label: 'High Collar' },
  { id: 'nobara', label: 'Compact Jacket' },
  { id: 'yuta', label: 'Blade Bearer' },
  { id: 'nanami', label: 'Tailored Coat' },
  { id: 'toji', label: 'Athletic Frame' },
  { id: 'geto', label: 'Traditional Robes' },
  { id: 'uraume', label: 'Monastic Garb' },
  { id: 'kashimo', label: 'Wandering Coat' },
];

const OUTFIT_SWATCHES = ['#1e293b', '#18181b', '#312e81', '#3f1d2b', '#14532d', '#451a03'] as const;
const HAIR_SWATCHES = ['#18181b', '#e2e8f0', '#b45309', '#991b1b', '#1d4ed8', '#6d28d9'] as const;
const AURA_SWATCHES = ['#38bdf8', '#a855f7', '#ef4444', '#10b981', '#f59e0b', '#ec4899'] as const;

const COSMETIC_ACCESSORIES: readonly { id: AccessoryVisualType; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'high_collar', label: 'High Collar' },
  { id: 'hoodie', label: 'Hoodie' },
  { id: 'blindfold', label: 'Blindfold' },
  { id: 'glasses', label: 'Glasses' },
  { id: 'sorcerer_robe', label: 'Robe Mantle' },
  { id: 'halo_scarf', label: 'Scarf' },
  { id: 'fur_collar', label: 'Fur Trim' },
];

const COSMETIC_WEAPONS: readonly { id: WeaponVisualType; label: string }[] = [
  { id: 'none', label: 'Unarmed' },
  { id: 'katana', label: 'Katana' },
  { id: 'isoh', label: 'Dagger' },
  { id: 'playful_cloud', label: 'Staff' },
  { id: 'hammer', label: 'Hammer' },
  { id: 'cleaver', label: 'Cleaver' },
  { id: 'axe', label: 'Axe' },
];

export const OpenWorldCreationScreen: React.FC<OpenWorldCreationScreenProps> = ({
  defaultName,
  isSignedIn,
  signedInEmail,
  checkingExisting,
  existingCharacter,
  onResumeExisting,
  onBeginNewLife,
  onOpenProfile,
  onBack,
}) => {
  const [displayName, setDisplayName] = useState(() => defaultName.trim().slice(0, 20) || 'Sorcerer');
  const [era, setEra] = useState<HistoricalEra>('Modern Era (2018)');
  const [baseFighterId, setBaseFighterId] = useState<PlayableId>('yuji');
  const [outfitColor, setOutfitColor] = useState<string>(PLAYABLE_FIGHTERS.yuji.outfitColor);
  const [hairColor, setHairColor] = useState<string>(PLAYABLE_FIGHTERS.yuji.hairColor);
  const [primaryColor, setPrimaryColor] = useState<string>(PLAYABLE_FIGHTERS.yuji.primaryColor);
  const [accessoryType, setAccessoryType] = useState<AccessoryVisualType>('high_collar');
  const [weaponType, setWeaponType] = useState<WeaponVisualType>('none');

  const cleanName = useMemo(() => {
    const trimmed = displayName.replace(/[^a-zA-Z0-9_ '\-]/g, '').trim().slice(0, 20);
    return trimmed || 'Sorcerer';
  }, [displayName]);

  const handleSilhouetteChange = (id: PlayableId) => {
    setBaseFighterId(id);
    const cfg = PLAYABLE_FIGHTERS[id];
    if (cfg) {
      setOutfitColor(cfg.outfitColor);
      setHairColor(cfg.hairColor);
      setPrimaryColor(cfg.primaryColor);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onBeginNewLife({
      displayName: cleanName,
      historicalEra: era,
      appearance: {
        baseFighterId,
        outfitColor,
        primaryColor,
        accentColor: primaryColor,
        hairColor,
        accessoryType,
        weaponType,
      },
    });
  };

  return (
    <div
      data-testid="open-world-creation-screen"
      className="fixed inset-0 z-20 flex flex-col items-center justify-start sm:justify-center bg-[#090b14]/96 overflow-y-auto p-4 sm:p-6"
    >
      <div className="w-full max-w-5xl bg-[#0e1324] border border-slate-700/80 rounded-md p-5 sm:p-7 space-y-6 my-auto">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <p className="text-xs font-bold tracking-[0.22em] uppercase text-sky-400">
              Shibuya Open World · First-Life Awakening
            </p>
            <h1 className="font-display text-2xl sm:text-4xl font-bold text-white uppercase tracking-tight">
              {existingCharacter ? 'Resume Sorcerer Life' : 'Sorcerer Origin & Era'}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            {onOpenProfile && (
              <button
                type="button"
                onClick={onOpenProfile}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#141a30] hover:bg-[#1d2542] border border-slate-700 text-xs font-semibold text-slate-200"
              >
                <ShieldCheck className={`w-3.5 h-3.5 ${isSignedIn ? 'text-emerald-400' : 'text-slate-400'}`} />
                <span>{isSignedIn ? (signedInEmail ?? 'Account Synced') : 'Guest (Sign In)'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onBack}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#171e35] hover:bg-[#212b4a] text-slate-200 text-xs font-semibold border border-slate-700"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          </div>
        </div>

        {/* Checking Saved Record */}
        {checkingExisting && (
          <div className="py-12 text-center space-y-2">
            <div className="inline-block w-7 h-7 rounded-full border-2 border-sky-400 border-t-transparent animate-spin" />
            <p className="text-sm text-slate-300 font-semibold">
              Checking your saved Shibuya Sorcerer record...
            </p>
          </div>
        )}

        {/* Existing Character Resume View (Prevents Unconstrained Account Rerolls) */}
        {!checkingExisting && existingCharacter && (
          <div data-testid="ow-resume-card" className="space-y-5">
            <div className="p-5 rounded bg-[#0a0f1d] border border-emerald-500/40 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-400">
                    Active Character Record Found
                  </span>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-white uppercase">
                    {existingCharacter.displayName}
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {existingCharacter.historicalEra} · {existingCharacter.background.name}
                  </p>
                </div>
                <div className="text-right font-mono-num text-xs">
                  <div className="px-2.5 py-1 rounded bg-sky-950/70 border border-sky-500/40 text-sky-200 font-bold">
                    {existingCharacter.attributes.potentialTier} · {existingCharacter.attributes.potentialImpression}
                  </div>
                  <div className="text-slate-400 mt-1">
                    Age {existingCharacter.age} · {existingCharacter.lifetimeStage}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded bg-[#10172b] border border-slate-800">
                  <div className="text-slate-400 uppercase text-[10px]">Innate Technique</div>
                  <div className="text-white font-bold mt-0.5">{existingCharacter.innateTechnique.name}</div>
                  <div className="text-amber-300 font-mono-num mt-0.5">
                    Mastery {existingCharacter.techniqueMastery}/100 ({existingCharacter.innateTechnique.rarity})
                  </div>
                </div>
                <div className="p-3 rounded bg-[#10172b] border border-slate-800">
                  <div className="text-slate-400 uppercase text-[10px]">Cursed Energy</div>
                  <div className="text-sky-300 font-bold font-mono-num mt-0.5">
                    {existingCharacter.innateTechnique.usesCursedEnergy
                      ? `${Math.round(existingCharacter.cursedEnergy.current)} / ${existingCharacter.cursedEnergy.max} CE`
                      : '0 CE · Heavenly Restriction'}
                  </div>
                  <div className="text-slate-400 mt-0.5">
                    Control {existingCharacter.attributes.cursedControl} · Fatigue {existingCharacter.progression.fatigue}/100
                  </div>
                </div>
                <div className="p-3 rounded bg-[#10172b] border border-slate-800">
                  <div className="text-slate-400 uppercase text-[10px]">Shibuya Exploration</div>
                  <div className="text-emerald-300 font-bold font-mono-num mt-0.5">
                    {existingCharacter.discoveredLocations.length} Districts Explored
                  </div>
                  <div className="text-slate-400 mt-0.5">
                    {existingCharacter.purifiedWards} Wards · {existingCharacter.cursedRemnants} Remnants
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
              <p className="text-xs text-slate-400 max-w-xl">
                Signed-in accounts preserve their active sorcerer identity across sessions without unconstrained rerolling.
              </p>
              <button
                type="button"
                data-start="true"
                data-testid="ow-resume-btn"
                onClick={() => onResumeExisting(existingCharacter)}
                className="flex items-center gap-2 px-7 py-3 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 font-display text-lg font-bold uppercase tracking-wider transition-colors"
              >
                <Compass className="w-5 h-5" />
                <span>Resume Shibuya Open World</span>
              </button>
            </div>
          </div>
        )}

        {/* First-Life Creation Flow */}
        {!checkingExisting && !existingCharacter && (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: Identity, Historical Era, Cosmetic Appearance */}
            <div className="lg:col-span-7 space-y-5">
              {/* Name */}
              <div className="space-y-1.5">
                <label
                  htmlFor="ow-create-name"
                  className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5"
                >
                  <User className="w-3.5 h-3.5 text-sky-400" />
                  <span>Sorcerer Name</span>
                </label>
                <input
                  id="ow-create-name"
                  data-testid="ow-create-name-input"
                  type="text"
                  maxLength={20}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Enter your sorcerer name"
                  className="w-full px-3.5 py-2.5 rounded bg-[#0a0f1d] border border-slate-700 focus:border-sky-400 outline-none text-white text-sm font-semibold"
                />
              </div>

              {/* Historical Era Selection */}
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-amber-400" />
                  <span>Starting Historical Era</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {HISTORICAL_ERAS.map((item) => {
                    const active = era === item;
                    const lore = ERA_LORE[item];
                    return (
                      <button
                        key={item}
                        type="button"
                        data-testid={`ow-era-btn-${item}`}
                        onClick={() => setEra(item)}
                        className={`p-3 rounded border text-left transition-colors ${
                          active
                            ? 'bg-sky-950/55 border-sky-400 text-white'
                            : 'bg-[#0a0f1d] border-slate-800 hover:border-slate-600 text-slate-300'
                        }`}
                      >
                        <div className="font-display text-base font-bold uppercase">{item}</div>
                        <div className="text-[11px] text-sky-300 font-semibold mt-0.5">{lore.subtitle}</div>
                        <div className="text-[11px] text-slate-400 mt-1 leading-snug">{lore.summary}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional Cosmetic Appearance */}
              <div className="p-4 rounded bg-[#0a0f1d] border border-slate-800 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5 text-purple-400" />
                    <span>Optional Appearance (Cosmetic Only)</span>
                  </span>
                  <span className="text-[10px] text-slate-400">
                    Does not affect stats or technique
                  </span>
                </div>

                {/* Silhouette Rig */}
                <div className="space-y-1.5">
                  <div className="text-[11px] text-slate-400 font-semibold">3D Body Silhouette</div>
                  <div className="flex flex-wrap gap-1.5">
                    {SILHOUETTE_PRESETS.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => handleSilhouetteChange(s.id)}
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold border transition-colors ${
                          baseFighterId === s.id
                            ? 'bg-purple-950/70 border-purple-400 text-white'
                            : 'bg-[#10172b] border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Color Swatches */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px]">
                  <div className="space-y-1.5">
                    <div className="text-slate-400 font-semibold">Uniform Color</div>
                    <div className="flex flex-wrap gap-1.5">
                      {OUTFIT_SWATCHES.map((hex) => (
                        <button
                          key={`outfit-${hex}`}
                          type="button"
                          aria-label={`Uniform color ${hex}`}
                          onClick={() => setOutfitColor(hex)}
                          style={{ backgroundColor: hex }}
                          className={`w-6 h-6 rounded border-2 ${
                            outfitColor === hex ? 'border-white scale-110' : 'border-slate-700'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-slate-400 font-semibold">Hair Color</div>
                    <div className="flex flex-wrap gap-1.5">
                      {HAIR_SWATCHES.map((hex) => (
                        <button
                          key={`hair-${hex}`}
                          type="button"
                          aria-label={`Hair color ${hex}`}
                          onClick={() => setHairColor(hex)}
                          style={{ backgroundColor: hex }}
                          className={`w-6 h-6 rounded border-2 ${
                            hairColor === hex ? 'border-white scale-110' : 'border-slate-700'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-slate-400 font-semibold">Aura Tint</div>
                    <div className="flex flex-wrap gap-1.5">
                      {AURA_SWATCHES.map((hex) => (
                        <button
                          key={`aura-${hex}`}
                          type="button"
                          aria-label={`Aura color ${hex}`}
                          onClick={() => setPrimaryColor(hex)}
                          style={{ backgroundColor: hex }}
                          className={`w-6 h-6 rounded border-2 ${
                            primaryColor === hex ? 'border-white scale-110' : 'border-slate-700'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Accessory & Weapon Aesthetic */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="text-[11px] text-slate-400 font-semibold block">Accessory</span>
                    <select
                      value={accessoryType}
                      onChange={(e) => setAccessoryType(e.target.value as AccessoryVisualType)}
                      className="w-full px-2.5 py-1.5 rounded bg-[#10172b] border border-slate-700 text-slate-200 text-xs"
                    >
                      {COSMETIC_ACCESSORIES.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-slate-400 font-semibold block">Weapon Aesthetic</span>
                    <select
                      value={weaponType}
                      onChange={(e) => setWeaponType(e.target.value as WeaponVisualType)}
                      className="w-full px-2.5 py-1.5 rounded bg-[#10172b] border border-slate-700 text-slate-200 text-xs"
                    >
                      {COSMETIC_WEAPONS.map((wp) => (
                        <option key={wp.id} value={wp.id}>
                          {wp.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
            </div>

            {/* Right: Fate Covenant & Summary */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-4 p-4 sm:p-5 rounded bg-[#0a0f1d] border border-slate-800">
              <div className="space-y-4">
                <div className="p-3.5 rounded bg-purple-950/30 border border-purple-500/35 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-purple-300">
                    <Sparkles className="w-4 h-4 text-purple-300" />
                    <span>Unpredictable Sorcerer Generation</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    In the Jujutsu world, no sorcerer chooses their birthright. Upon entering Shibuya, fate will awaken your:
                  </p>
                  <ul className="text-xs text-slate-300 space-y-1 pl-3 list-disc">
                    <li>Innate Cursed Technique or Physical Restriction</li>
                    <li>Background, Social Standing, and Personal Quirks</li>
                    <li>Starting Physical, Cursed Energy, and Mental Attributes</li>
                    <li>Latent Potential Tier and Mastery Ceiling</li>
                  </ul>
                </div>

                {/* Live Cosmetic Preview Card */}
                <div className="p-3.5 rounded bg-[#10172b] border border-slate-800 space-y-2 text-xs">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Vessel Manifest Preview
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-display text-lg font-bold text-white uppercase">{cleanName}</span>
                    <span
                      className="w-4 h-4 rounded-full border border-white/40"
                      style={{ backgroundColor: primaryColor }}
                      title="Cursed Aura Tint"
                    />
                  </div>
                  <div className="text-sky-300 font-semibold">{era}</div>
                  <div className="text-slate-400 font-mono-num text-[11px]">
                    Frame: {SILHOUETTE_PRESETS.find((s) => s.id === baseFighterId)?.label ?? baseFighterId} ·{' '}
                    {COSMETIC_ACCESSORIES.find((a) => a.id === accessoryType)?.label ?? 'None'} ·{' '}
                    {COSMETIC_WEAPONS.find((w) => w.id === weaponType)?.label ?? 'Unarmed'}
                  </div>
                </div>

                <div className="p-3 rounded bg-[#0f1628] border border-slate-800 text-xs text-slate-300">
                  {isSignedIn ? (
                    <span className="text-emerald-300 font-semibold">
                      Account verified: your awakened sorcerer will be permanently bound and saved to Firestore.
                    </span>
                  ) : (
                    <span className="text-amber-200">
                      Guest mode: awakens an ephemeral session sorcerer. Sign in via Profile to save across sessions.
                    </span>
                  )}
                </div>
              </div>

              <button
                type="submit"
                data-start="true"
                data-testid="ow-create-start-btn"
                className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded bg-red-600 hover:bg-red-500 text-white font-display text-lg font-bold uppercase tracking-wider border border-red-400/50 transition-colors"
              >
                <Compass className="w-5 h-5" />
                <span>Awaken & Enter Shibuya</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
