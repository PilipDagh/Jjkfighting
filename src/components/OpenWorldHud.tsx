import React from 'react';
import {
  CloudRain,
  Compass,
  Lock,
  MapPin,
  Pause,
  ShieldCheck,
  Sparkles,
  User,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { PLAYABLE_FIGHTERS } from '../game/rosterData';
import type {
  ProjectedInteractableMarker,
  ProjectedOpenWorldPlayerMarker,
  WeatherPreset,
} from '../game/openWorldRegion';
import {
  OPEN_WORLD_DISTRICTS,
  OPEN_WORLD_INTERACTABLES,
  type OpenWorldCharacterProfile,
  type OpenWorldDistrictDef,
  type OpenWorldInteractableDef,
} from '../shared/openWorldTypes';
import type { NetWorldInstanceInfo } from '../shared/protocol';

interface OpenWorldHudProps {
  profile: OpenWorldCharacterProfile | null;
  instanceInfo: NetWorldInstanceInfo | null;
  currentDistrict: OpenWorldDistrictDef;
  nearbyInteractable: OpenWorldInteractableDef | null;
  cooldowns: Record<string, number>;
  playerMarkers: ProjectedOpenWorldPlayerMarker[];
  interactableMarkers: ProjectedInteractableMarker[];
  isPointerLocked: boolean;
  latencyMs: number | null;
  muted: boolean;
  mobileControls: boolean;
  authVerified: boolean;
  dossierOpen: boolean;
  weatherPreset: WeatherPreset;
  noticeText: string | null;
  onRequestLock: () => void;
  onInteract: (interactableId?: string) => void;
  onToggleDossier: () => void;
  onCycleWeather: () => void;
  onToggleMute: () => void;
  onPause: () => void;
}

const WEATHER_LABELS: Record<WeatherPreset, string> = {
  clear_night: 'Clear Night',
  tokyo_rain: 'Tokyo Rain',
  cursed_mist: 'Cursed Mist',
};

export const OpenWorldHud: React.FC<OpenWorldHudProps> = ({
  profile,
  instanceInfo,
  currentDistrict,
  nearbyInteractable,
  cooldowns,
  playerMarkers,
  interactableMarkers,
  isPointerLocked,
  latencyMs,
  muted,
  mobileControls,
  authVerified,
  dossierOpen,
  weatherPreset,
  noticeText,
  onRequestLock,
  onInteract,
  onToggleDossier,
  onCycleWeather,
  onToggleMute,
  onPause,
}) => {
  const discoveredCount = profile?.discoveredLocations.length ?? 0;
  const totalDistricts = OPEN_WORLD_DISTRICTS.length;
  const nearbyCd = nearbyInteractable ? cooldowns[nearbyInteractable.id] ?? 0 : 0;

  const cePct = profile
    ? Math.max(0, Math.min(100, (profile.cursedEnergy.current / Math.max(1, profile.cursedEnergy.max)) * 100))
    : 100;

  return (
    <div
      data-testid="open-world-hud"
      className="fixed inset-0 z-10 pointer-events-none select-none overflow-hidden"
    >
      {/* Projected World Markers (Interactables + Remote Players) */}
      {interactableMarkers.map((m) => (
        <div
          key={`ow-int-${m.id}`}
          style={{
            left: `${m.xPct}%`,
            top: `${m.yPct}%`,
            transform: 'translate(-50%, -100%)',
          }}
          className="absolute flex flex-col items-center gap-0.5 transition-opacity"
        >
          <div
            className={`px-2 py-0.5 rounded border text-[10px] font-semibold tracking-wide whitespace-nowrap ${
              m.inRange
                ? 'bg-sky-950/95 border-sky-400 text-sky-100'
                : 'bg-[#090d18]/85 border-slate-700/80 text-slate-300'
            }`}
          >
            <span>{m.name}</span>
            <span className="ml-1.5 font-mono-num text-slate-400">{m.distance}m</span>
          </div>
        </div>
      ))}

      {playerMarkers.map((pm) => (
        <div
          key={`ow-ply-${pm.id}`}
          style={{
            left: `${pm.xPct}%`,
            top: `${pm.yPct}%`,
            transform: 'translate(-50%, -100%)',
          }}
          className="absolute flex flex-col items-center gap-0.5"
        >
          <div className="px-2 py-0.5 rounded bg-[#0a0f1e]/90 border border-emerald-500/50 text-[11px] font-semibold text-white whitespace-nowrap flex items-center gap-1.5">
            {pm.authenticated && <ShieldCheck className="w-3 h-3 text-emerald-400 shrink-0" />}
            <span>{pm.name}</span>
            <span className="text-[10px] font-mono-num text-emerald-300">
              {pm.potentialTier}
            </span>
            <span className="text-[10px] font-mono-num text-slate-400">{pm.distance}m</span>
          </div>
        </div>
      ))}

      {/* Subtle First-Person Reticle */}
      {!dossierOpen && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center">
          <div
            className={`w-2 h-2 rounded-full border transition-colors ${
              nearbyInteractable
                ? 'border-sky-300 bg-sky-400/70 scale-125'
                : 'border-white/70 bg-white/25'
            }`}
          />
        </div>
      )}

      {/* Top Bar: District Banner + Instance Network + Utility Controls */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-3 p-2.5 sm:p-4">
        <div className="flex flex-col gap-1.5 sm:gap-2 w-full sm:max-w-sm order-2 sm:order-1">
          {/* Active District Plate */}
          <div
            data-testid="open-world-district-plate"
            className="px-3 py-2 sm:px-3.5 sm:py-2.5 rounded bg-[#0a0e1a]/90 border border-slate-700/80 space-y-0.5 sm:space-y-1"
          >
            <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.16em] sm:tracking-[0.2em] uppercase text-sky-400">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Shibuya Open World · {currentDistrict.jpLabel}</span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-base sm:text-xl font-bold text-white uppercase leading-tight">
                {currentDistrict.name}
              </h2>
              <span
                data-testid="open-world-discovery-count"
                className="text-[11px] font-mono-num font-bold text-amber-300 whitespace-nowrap shrink-0"
              >
                {discoveredCount}/{totalDistricts} Districts
              </span>
            </div>
            <p className="hidden sm:block text-[11px] text-slate-400 leading-snug line-clamp-2">
              {currentDistrict.description}
            </p>
          </div>

          {/* Instance & Persistence Badge */}
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] sm:text-[11px] font-mono-num">
            <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded bg-[#0a0e1a]/88 border border-slate-800 text-slate-200 flex items-center gap-1.5">
              <Users className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-sky-400" />
              <span data-testid="open-world-instance-label">
                {instanceInfo
                  ? `${instanceInfo.instanceId} · ${instanceInfo.playerCount}/${instanceInfo.capacity}`
                  : 'Connecting instance...'}
              </span>
            </span>
            {latencyMs !== null && (
              <span className="px-2 py-0.5 sm:py-1 rounded bg-[#0a0e1a]/88 border border-slate-800 text-emerald-300">
                {latencyMs}ms
              </span>
            )}
            <span
              data-testid="open-world-auth-badge"
              className={`px-2 py-0.5 sm:px-2.5 sm:py-1 rounded border flex items-center gap-1 ${
                authVerified
                  ? 'bg-emerald-950/85 border-emerald-500/40 text-emerald-200'
                  : 'bg-[#0a0e1a]/88 border-slate-700 text-amber-200'
              }`}
            >
              {authVerified ? (
                <>
                  <ShieldCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-400" />
                  <span>Saved Account</span>
                </>
              ) : (
                <span>Guest Session (Unsaved)</span>
              )}
            </span>
          </div>
        </div>

        {/* Top-Right Controls */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2 pointer-events-auto shrink-0 order-1 sm:order-2">
          <button
            type="button"
            data-testid="ow-weather-btn"
            onClick={onCycleWeather}
            aria-label={`Weather: ${WEATHER_LABELS[weatherPreset]}`}
            className="flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 rounded bg-[#0a0e1a]/90 hover:bg-[#131a30] border border-slate-700 text-xs font-semibold text-slate-200"
            title="Cycle atmospheric weather preset"
          >
            <CloudRain className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden sm:inline">{WEATHER_LABELS[weatherPreset]}</span>
          </button>

          <button
            type="button"
            data-testid="ow-dossier-btn"
            onClick={onToggleDossier}
            className="flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 rounded bg-[#0a0e1a]/90 hover:bg-[#131a30] border border-sky-500/50 text-xs font-semibold text-sky-100"
          >
            <User className="w-3.5 h-3.5 text-sky-400" />
            <span>
              Dossier<span className="hidden sm:inline"> [Tab]</span>
            </span>
          </button>

          <button
            type="button"
            data-testid="ow-mute-btn"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="p-1.5 sm:p-2 rounded bg-[#0a0e1a]/90 hover:bg-[#131a30] border border-slate-700 text-slate-200"
          >
            {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-sky-400" />}
          </button>

          <button
            type="button"
            data-testid="ow-pause-btn"
            onClick={onPause}
            className="flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 rounded bg-[#0a0e1a]/90 hover:bg-[#131a30] border border-slate-700 text-xs font-semibold text-slate-200"
          >
            <Pause className="w-3.5 h-3.5" />
            <span>Menu</span>
          </button>
        </div>
      </div>

      {/* Discovery / Interaction Callout Toast (Non-overlapping centered flow) */}
      {noticeText && (
        <div className="flex justify-center px-3 pt-1 pointer-events-none">
          <div
            data-testid="open-world-notice"
            className="px-3.5 py-1.5 sm:px-4 sm:py-2 rounded bg-[#0c1324]/95 border border-amber-400/60 text-xs sm:text-sm font-semibold text-amber-100 flex items-center gap-2 max-w-md text-center"
          >
            <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
            <span>{noticeText}</span>
          </div>
        </div>
      )}

      {/* Pointer Lock Prompt when unlocked on desktop */}
      {!mobileControls && !isPointerLocked && !dossierOpen && (
        <div className="absolute top-16 right-4 pointer-events-auto">
          <button
            type="button"
            onClick={onRequestLock}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-sky-500/90 hover:bg-sky-400 text-slate-950 text-xs font-bold uppercase tracking-wider"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Click Street to Look</span>
          </button>
        </div>
      )}

      {/* Center-Bottom [E] Interaction Prompt */}
      {nearbyInteractable && !dossierOpen && (
        <div className="absolute bottom-24 sm:bottom-16 left-1/2 -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            data-testid="open-world-interact-btn"
            onClick={() => onInteract(nearbyInteractable.id)}
            className="px-4 py-2.5 rounded bg-[#0b1020]/95 hover:bg-[#141d38] border border-sky-400/80 text-left flex items-center gap-3 max-w-sm"
          >
            <span className="px-2 py-1 rounded bg-sky-500 text-slate-950 font-mono-num text-xs font-extrabold uppercase shrink-0">
              {nearbyCd > 0.1 ? `${nearbyCd.toFixed(0)}s` : 'E'}
            </span>
            <div className="min-w-0">
              <div className="text-xs font-bold text-white uppercase tracking-wide truncate">
                {nearbyInteractable.name}
              </div>
              <div className="text-[11px] text-sky-300 truncate">
                {nearbyCd > 0.1 ? 'Cooling down...' : nearbyInteractable.promptLabel}
              </div>
            </div>
          </button>
        </div>
      )}

      {/* Bottom-Left Sorcerer Progression & Exploration Meter */}
      <div className="absolute left-3 sm:left-4 bottom-3 sm:bottom-4 max-w-xs w-full sm:w-80 pointer-events-none hidden sm:block">
        <div className="p-3 rounded bg-[#0a0e1a]/90 border border-slate-700/80 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <div className="font-display font-bold text-white uppercase truncate">
              {profile?.displayName ?? 'Sorcerer'}
              <span className="ml-2 text-[11px] font-sans font-semibold text-sky-400">
                {profile?.attributes.potentialTier ?? 'Grade 4'}
              </span>
            </div>
            <span className="font-mono-num text-[11px] text-amber-300">
              Mastery {profile?.techniqueMastery ?? 0}/100
            </span>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[10px] font-mono-num text-slate-400">
              <span>CURSED ENERGY</span>
              <span className="text-sky-300">
                {Math.round(profile?.cursedEnergy.current ?? 100)} / {profile?.cursedEnergy.max ?? 100}
              </span>
            </div>
            <div className="h-1.5 w-full rounded bg-slate-900 overflow-hidden border border-slate-800">
              <div
                className="h-full bg-sky-400 transition-all"
                style={{ width: `${cePct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono-num text-slate-300 pt-0.5">
            <div className="px-2 py-1 rounded bg-[#0f162a] border border-slate-800">
              <div className="text-slate-400">REMNANTS</div>
              <div className="text-white font-bold">{profile?.cursedRemnants ?? 0}</div>
            </div>
            <div className="px-2 py-1 rounded bg-[#0f162a] border border-slate-800">
              <div className="text-slate-400">WARDS</div>
              <div className="text-emerald-300 font-bold">{profile?.purifiedWards ?? 0}</div>
            </div>
            <div className="px-2 py-1 rounded bg-[#0f162a] border border-slate-800">
              <div className="text-slate-400">RELICS</div>
              <div className="text-amber-300 font-bold">{profile?.relics.length ?? 0}</div>
            </div>
          </div>

          <div className="text-[10px] text-slate-400">
            WASD Move · Space Jump · Shift Dash · E Interact · Tab Dossier
          </div>
        </div>
      </div>

      {/* Character Identity & Exploration Dossier Modal */}
      {dossierOpen && profile && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Character Identity Dossier"
          data-testid="open-world-dossier-modal"
          className="fixed inset-0 z-30 flex items-center justify-center bg-[#060912]/85 p-4 sm:p-6 pointer-events-auto overflow-y-auto"
        >
          <div className="w-full max-w-3xl bg-[#0e1324] border border-slate-700 rounded-md p-5 sm:p-6 space-y-5 my-auto">
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <p className="text-xs font-bold tracking-[0.2em] uppercase text-sky-400">
                  Persistent Character Identity · {authVerified ? 'Firestore Synced' : 'Ephemeral Guest'}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white uppercase">
                  {profile.displayName}
                </h2>
                <p className="text-xs text-slate-400 font-mono-num mt-0.5">
                  Vessel Preset: {PLAYABLE_FIGHTERS[profile.appearance.baseFighterId]?.name ?? profile.appearance.baseFighterId} · ID {profile.characterId}
                </p>
              </div>
              <button
                type="button"
                data-testid="ow-dossier-close-btn"
                aria-label="Close character dossier"
                title="Close character dossier"
                onClick={onToggleDossier}
                className="p-2 rounded bg-[#171f38] hover:bg-[#222d4f] text-slate-200 border border-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {/* Innate Technique & Attributes */}
              <div className="p-4 rounded bg-[#0a0f1d] border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold uppercase tracking-wider text-amber-300">
                    Innate Technique
                  </span>
                  <span className="px-2 py-0.5 rounded bg-purple-950/80 border border-purple-500/40 text-purple-200 font-semibold">
                    Rank {profile.innateTechnique.masteryRank} · {profile.attributes.potentialTier}
                  </span>
                </div>
                <div>
                  <div className="font-display text-lg font-bold text-white">
                    {profile.innateTechnique.name}
                  </div>
                  <div className="text-slate-400 font-mono-num mt-0.5">
                    Technique Mastery: {profile.techniqueMastery}/100 · Pool:{' '}
                    {Math.round(profile.cursedEnergy.current)}/{profile.cursedEnergy.max} CE
                  </div>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Attributes
                  </div>
                  {(
                    [
                      ['Strength', profile.attributes.strength],
                      ['Agility', profile.attributes.agility],
                      ['Vitality', profile.attributes.vitality],
                      ['Cursed Control', profile.attributes.cursedControl],
                      ['Perception', profile.attributes.perception],
                    ] as const
                  ).map(([label, val]) => (
                    <div key={label} className="flex items-center gap-2 font-mono-num">
                      <span className="w-28 text-slate-300">{label}</span>
                      <div className="flex-1 h-1.5 bg-slate-900 rounded overflow-hidden">
                        <div
                          className="h-full bg-sky-400"
                          style={{ width: `${Math.min(100, val)}%` }}
                        />
                      </div>
                      <span className="w-7 text-right text-white font-bold">{val}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Lifecycle, Lineage & Exploration */}
              <div className="p-4 rounded bg-[#0a0f1d] border border-slate-800 space-y-3">
                <div className="font-bold uppercase tracking-wider text-sky-300">
                  Lifecycle & Reincarnation Lineage
                </div>
                <div className="grid grid-cols-2 gap-2 font-mono-num text-[11px]">
                  <div className="p-2 rounded bg-[#10172b] border border-slate-800">
                    <div className="text-slate-400">LIFETIME STAGE</div>
                    <div className="text-white font-bold uppercase">{profile.lifetimeStage}</div>
                  </div>
                  <div className="p-2 rounded bg-[#10172b] border border-slate-800">
                    <div className="text-slate-400">AGE / ERA</div>
                    <div className="text-white font-bold">
                      {profile.age} · {profile.historicalEra}
                    </div>
                  </div>
                  <div className="p-2 rounded bg-[#10172b] border border-slate-800">
                    <div className="text-slate-400">GENERATION</div>
                    <div className="text-amber-300 font-bold">
                      Gen #{profile.reincarnationLineage.generation}
                    </div>
                  </div>
                  <div className="p-2 rounded bg-[#10172b] border border-slate-800">
                    <div className="text-slate-400">PREVIOUS INCARNATIONS</div>
                    <div className="text-slate-300">
                      {profile.previousIncarnations.length > 0
                        ? `${profile.previousIncarnations.length} recorded`
                        : '0 (Expansion Slot)'}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <Compass className="w-3.5 h-3.5 text-amber-400" />
                      <span>Shibuya Districts ({discoveredCount}/{totalDistricts})</span>
                    </span>
                    <span className="font-mono-num text-slate-300">
                      {profile.completedInteractions.length}/{OPEN_WORLD_INTERACTABLES.length} Sites
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-1">
                    {OPEN_WORLD_DISTRICTS.map((d) => {
                      const found = profile.discoveredLocations.includes(d.id);
                      return (
                        <div
                          key={d.id}
                          className={`px-2.5 py-1.5 rounded border flex items-center justify-between ${
                            found
                              ? 'bg-emerald-950/35 border-emerald-500/40 text-emerald-100'
                              : 'bg-[#0d1222] border-slate-800 text-slate-500'
                          }`}
                        >
                          <span className="font-semibold">{d.name}</span>
                          <span className="font-mono-num text-[10px] uppercase">
                            {found ? 'Discovered' : 'Unexplored'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {profile.relics.length > 0 && (
              <div className="p-3 rounded bg-[#0a0f1d] border border-slate-800 text-xs flex flex-wrap items-center gap-2">
                <span className="text-slate-400 font-bold uppercase tracking-wider">Relics:</span>
                {profile.relics.map((rel) => (
                  <span
                    key={rel.id}
                    className="px-2 py-0.5 rounded bg-amber-950/60 border border-amber-500/40 text-amber-200 font-mono-num"
                  >
                    {rel.name} x{rel.quantity} · {rel.grade}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
