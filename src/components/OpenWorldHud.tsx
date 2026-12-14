import React, { useState } from 'react';
import {
  Activity,
  BookOpen,
  Clock,
  CloudRain,
  Coins,
  Compass,
  Dumbbell,
  Flame,
  Landmark,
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
  ProjectedAnomalyMarker,
  ProjectedClueMarker,
  ProjectedInteractableMarker,
  ProjectedNpcMarker,
  ProjectedOpenWorldPlayerMarker,
  UnifiedWorldTarget,
  WeatherPreset,
} from '../game/openWorldRegion';
import {
  areAllObjectivesComplete,
  SHIBUYA_QUESTS,
} from '../game/openWorldQuests';
import {
  getFatigueEfficiencyMultiplier,
  TRAINING_ACTIVITIES,
} from '../game/sorcererProgression';
import type {
  CoOpPartyState,
  OpenWorldSimulationSnapshot,
  PlayerJournalState,
} from '../shared/openWorldNpcQuestTypes';
import type { PlayerSocietyState } from '../shared/openWorldSocietyTypes';
import {
  getLifeStageModifiers,
  OPEN_WORLD_DISTRICTS,
  OPEN_WORLD_INTERACTABLES,
  type OpenWorldCharacterProfile,
  type OpenWorldDistrictDef,
  type TrainingActivityId,
} from '../shared/openWorldTypes';
import type { NetWorldInstanceInfo } from '../shared/protocol';

interface OpenWorldHudProps {
  profile: OpenWorldCharacterProfile | null;
  instanceInfo: NetWorldInstanceInfo | null;
  currentDistrict: OpenWorldDistrictDef;
  nearbyTarget: UnifiedWorldTarget | null;
  worldSim: OpenWorldSimulationSnapshot | null;
  journal: PlayerJournalState | null;
  playerSociety: PlayerSocietyState | null;
  parties: CoOpPartyState[];
  localPlayerId: string | null;
  cooldowns: Record<string, number>;
  trainingCooldowns?: Record<string, number>;
  advanceCooldownSec?: number;
  playerMarkers: ProjectedOpenWorldPlayerMarker[];
  interactableMarkers: ProjectedInteractableMarker[];
  npcMarkers: ProjectedNpcMarker[];
  clueMarkers: ProjectedClueMarker[];
  anomalyMarkers: ProjectedAnomalyMarker[];
  isPointerLocked: boolean;
  latencyMs: number | null;
  muted: boolean;
  mobileControls: boolean;
  authVerified: boolean;
  dossierOpen: boolean;
  journalOpen: boolean;
  societyOpen: boolean;
  dialogueOpen: boolean;
  weatherPreset: WeatherPreset;
  noticeText: string | null;
  onRequestLock: () => void;
  onInteract: (explicitTarget?: UnifiedWorldTarget) => void;
  onTrainActivity: (activityId: TrainingActivityId) => void;
  onAdvanceSimTime: (days: number) => void;
  onToggleDossier: () => void;
  onToggleJournal: () => void;
  onToggleSociety: () => void;
  onCycleWeather: () => void;
  onToggleMute: () => void;
  onPause: () => void;
}

type DossierTabId = 'identity' | 'technique' | 'training';

const WEATHER_LABELS: Record<WeatherPreset, string> = {
  clear_night: 'Clear Night',
  tokyo_rain: 'Tokyo Rain',
  cursed_mist: 'Cursed Mist',
};

export const OpenWorldHud: React.FC<OpenWorldHudProps> = ({
  profile,
  instanceInfo,
  currentDistrict,
  nearbyTarget,
  worldSim,
  journal,
  playerSociety,
  parties,
  localPlayerId,
  cooldowns,
  trainingCooldowns = {},
  advanceCooldownSec = 0,
  playerMarkers,
  interactableMarkers,
  npcMarkers,
  clueMarkers,
  anomalyMarkers,
  isPointerLocked,
  latencyMs,
  muted,
  mobileControls,
  authVerified,
  dossierOpen,
  journalOpen,
  societyOpen,
  dialogueOpen,
  weatherPreset,
  noticeText,
  onRequestLock,
  onInteract,
  onTrainActivity,
  onAdvanceSimTime,
  onToggleDossier,
  onToggleJournal,
  onToggleSociety,
  onCycleWeather,
  onToggleMute,
  onPause,
}) => {
  const [dossierTab, setDossierTab] = useState<DossierTabId>('identity');

  const modalOpen = dossierOpen || journalOpen || societyOpen || dialogueOpen;
  const discoveredCount = profile?.discoveredLocations.length ?? 0;
  const totalDistricts = OPEN_WORLD_DISTRICTS.length;
  const nearbyCd =
    nearbyTarget?.targetType === 'interactable'
      ? cooldowns[nearbyTarget.id] ?? 0
      : 0;

  const usesCe = profile?.innateTechnique.usesCursedEnergy ?? true;
  const cePct = profile && usesCe
    ? Math.max(0, Math.min(100, (profile.cursedEnergy.current / Math.max(1, profile.cursedEnergy.max)) * 100))
    : 0;
  const fatigueVal = profile?.progression.fatigue ?? 0;
  const stageMods = profile ? getLifeStageModifiers(profile.lifetimeStage) : null;
  const fatigueEff = getFatigueEfficiencyMultiplier(fatigueVal);

  const activeQuests = journal
    ? SHIBUYA_QUESTS.filter((q) => journal.quests[q.id]?.status === 'active')
    : [];
  const activeParty = localPlayerId
    ? parties.find((p) => p.members.some((m) => m.playerId === localPlayerId)) ?? null
    : null;

  const formattedClock = worldSim
    ? `Day ${worldSim.worldDay} · ${String(Math.floor(worldSim.worldHour)).padStart(2, '0')}:00 (${worldSim.timePhase})`
    : 'Shibuya Open World';

  return (
    <div
      data-testid="open-world-hud"
      className="fixed inset-0 z-10 pointer-events-none select-none overflow-hidden"
    >
      {/* Projected World Markers (NPCs, Clues, Anomalies, Interactables, Remote Players) */}
      {!modalOpen &&
        npcMarkers.map((nm) => (
          <div
            key={`ow-npc-${nm.id}`}
            style={{
              left: `${nm.xPct}%`,
              top: `${nm.yPct}%`,
              transform: 'translate(-50%, -100%)',
            }}
            className="absolute flex flex-col items-center gap-0.5"
          >
            <div
              className={`px-2 py-0.5 rounded border text-[10px] font-semibold tracking-wide whitespace-nowrap flex items-center gap-1.5 ${
                nm.inRange
                  ? 'bg-emerald-950/95 border-emerald-400 text-emerald-100'
                  : 'bg-[#090d18]/88 border-slate-700/80 text-slate-200'
              }`}
            >
              {nm.hasQuestObjective && (
                <span className="text-amber-300 font-extrabold">!</span>
              )}
              <span>{nm.name}</span>
              <span className="text-slate-400 font-normal hidden sm:inline">· {nm.activityLabel}</span>
              <span className="font-mono-num text-slate-400">{nm.distance}m</span>
            </div>
          </div>
        ))}

      {!modalOpen &&
        clueMarkers.map((cm) => (
          <div
            key={`ow-clue-${cm.id}`}
            style={{
              left: `${cm.xPct}%`,
              top: `${cm.yPct}%`,
              transform: 'translate(-50%, -100%)',
            }}
            className="absolute flex flex-col items-center gap-0.5"
          >
            <div
              className={`px-2 py-0.5 rounded border text-[10px] font-semibold tracking-wide whitespace-nowrap ${
                cm.inRange
                  ? 'bg-amber-950/95 border-amber-400 text-amber-100'
                  : cm.discovered
                    ? 'bg-[#090d18]/75 border-slate-800 text-slate-400'
                    : 'bg-[#101426]/90 border-amber-500/50 text-amber-200'
              }`}
            >
              <span>{cm.title}</span>
              <span className="ml-1.5 font-mono-num text-slate-400">
                {cm.discovered ? 'Logged' : `${cm.distance}m`}
              </span>
            </div>
          </div>
        ))}

      {!modalOpen &&
        anomalyMarkers.map((am) => (
          <div
            key={`ow-anom-${am.id}`}
            style={{
              left: `${am.xPct}%`,
              top: `${am.yPct}%`,
              transform: 'translate(-50%, -100%)',
            }}
            className="absolute flex flex-col items-center gap-0.5"
          >
            <div
              className={`px-2 py-0.5 rounded border text-[10px] font-semibold tracking-wide whitespace-nowrap ${
                !am.active
                  ? 'bg-[#090d18]/80 border-slate-800 text-slate-400'
                  : am.inRange
                    ? 'bg-red-950/95 border-red-400 text-red-100'
                    : 'bg-[#1a0c16]/90 border-red-500/60 text-red-200'
              }`}
            >
              <span>{am.name}</span>
              <span className="ml-1.5 font-mono-num">
                {am.active ? `${am.integrity}/${am.maxIntegrity} · ${am.distance}m` : `Reforming ${am.respawnSec}s`}
              </span>
            </div>
          </div>
        ))}

      {!modalOpen &&
        interactableMarkers.map((m) => (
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

      {!modalOpen &&
        playerMarkers.map((pm) => (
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
      {!modalOpen && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center">
          <div
            className={`w-2 h-2 rounded-full border transition-colors ${
              nearbyTarget
                ? 'border-sky-300 bg-sky-400/75 scale-125'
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
            <div className="flex items-center justify-between gap-2 text-[10px] font-bold tracking-[0.14em] uppercase text-sky-400">
              <span className="flex items-center gap-1.5 truncate">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{currentDistrict.jpLabel} · {formattedClock}</span>
              </span>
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

          {/* Compact Active Quest & Co-op Squad Tracker */}
          {!modalOpen && (activeQuests.length > 0 || activeParty) && (
            <div
              data-testid="ow-active-quest-tracker"
              className="hidden sm:block px-3 py-2 rounded bg-[#0a0e1a]/88 border border-slate-800 space-y-1.5 text-[11px]"
            >
              {activeQuests.slice(0, 2).map((q) => {
                const prog = journal!.quests[q.id]!;
                const nextObj = q.objectives.find(
                  (o) => (prog.objectiveProgress[o.id] ?? 0) < o.requiredCount,
                );
                const ready = areAllObjectivesComplete(q, prog);
                return (
                  <div key={q.id} className="space-y-0.5">
                    <div className="flex items-center justify-between gap-2 font-semibold text-amber-200">
                      <span className="truncate">{q.title}</span>
                      <span className="font-mono-num text-[10px] text-sky-300 shrink-0">
                        {ready
                          ? 'Ready'
                          : nextObj
                            ? `${prog.objectiveProgress[nextObj.id] ?? 0}/${nextObj.requiredCount}`
                            : ''}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {ready
                        ? 'Open Journal [J] or speak to giver to complete'
                        : nextObj?.description}
                    </div>
                  </div>
                );
              })}
              {activeParty && (
                <div className="pt-1 border-t border-slate-800 text-[10px] text-emerald-300 flex items-center justify-between">
                  <span className="truncate font-semibold">Squad: {activeParty.partyName}</span>
                  <span className="font-mono-num shrink-0">{activeParty.members.length}/4</span>
                </div>
              )}
            </div>
          )}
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
            data-testid="ow-journal-btn"
            onClick={onToggleJournal}
            className="flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 rounded bg-[#0a0e1a]/90 hover:bg-[#131a30] border border-amber-500/50 text-xs font-semibold text-amber-100"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-400" />
            <span>
              Journal<span className="hidden sm:inline"> [J]</span>
            </span>
            {activeQuests.length > 0 && (
              <span className="font-mono-num text-[10px] text-amber-300">
                ({activeQuests.length})
              </span>
            )}
          </button>

          <button
            type="button"
            data-testid="ow-society-btn"
            onClick={onToggleSociety}
            className="flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 rounded bg-[#0a0e1a]/90 hover:bg-[#131a30] border border-emerald-500/50 text-xs font-semibold text-emerald-100"
          >
            <Landmark className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              Society<span className="hidden sm:inline"> [O]</span>
            </span>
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

      {/* Discovery / Interaction Callout Toast */}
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
      {!mobileControls && !isPointerLocked && !modalOpen && (
        <div className="hidden sm:block absolute top-16 right-4 pointer-events-auto">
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

      {/* Center-Bottom Unified [E] Interaction Prompt */}
      {nearbyTarget && !modalOpen && (
        <div className="absolute bottom-24 sm:bottom-16 left-1/2 -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            data-testid="open-world-interact-btn"
            onClick={() => onInteract(nearbyTarget)}
            className="px-4 py-2.5 rounded bg-[#0b1020]/95 hover:bg-[#141d38] border border-sky-400/80 text-left flex items-center gap-3 max-w-sm"
          >
            <span className="px-2 py-1 rounded bg-sky-500 text-slate-950 font-mono-num text-xs font-extrabold uppercase shrink-0">
              {nearbyCd > 0.1 ? `${nearbyCd.toFixed(0)}s` : 'E'}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-white uppercase tracking-wide truncate">
                {nearbyTarget.name}
              </div>
              <div className="text-[11px] text-sky-300 truncate">
                {nearbyCd > 0.1 ? 'Cooling down...' : nearbyTarget.actionLabel}
              </div>
              {nearbyTarget.targetType === 'anomaly' && (
                <div className="mt-1 h-1 w-full rounded bg-slate-900 overflow-hidden">
                  <div
                    className="h-full bg-red-500"
                    style={{
                      width: `${Math.max(0, Math.min(100, (nearbyTarget.integrity / Math.max(1, nearbyTarget.maxIntegrity)) * 100))}%`,
                    }}
                  />
                </div>
              )}
            </div>
          </button>
        </div>
      )}

      {/* Bottom-Left Sorcerer Progression & Exploration Meter */}
      <div className="absolute left-3 sm:left-4 bottom-3 sm:bottom-4 max-w-xs w-full sm:w-80 pointer-events-none hidden sm:block">
        <div
          data-testid="ow-bottom-status-card"
          className="p-3 rounded bg-[#0a0e1a]/92 border border-slate-700/80 space-y-2"
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="font-display font-bold text-white uppercase truncate">
              {profile?.displayName ?? 'Sorcerer'}
              <span className="ml-2 text-[11px] font-sans font-semibold text-sky-400">
                {profile?.attributes.potentialTier ?? 'Grade 4'}
              </span>
            </div>
            <span
              data-testid="ow-hud-mastery"
              className="font-mono-num text-[11px] text-amber-300 shrink-0"
            >
              Mastery {profile?.techniqueMastery ?? 0}/100
            </span>
          </div>

          <div className="flex items-center justify-between text-[10px] text-slate-300">
            <span className="truncate font-semibold text-purple-300">
              {profile?.innateTechnique.name ?? 'Awakening...'}
            </span>
            <span className="font-mono-num text-slate-400 shrink-0">
              Age {profile?.age ?? 15} · {profile?.lifetimeStage ?? 'Adolescence'}
            </span>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[10px] font-mono-num text-slate-400">
              <span>{usesCe ? 'CURSED ENERGY' : 'HEAVENLY RESTRICTION'}</span>
              <span className={usesCe ? 'text-sky-300' : 'text-amber-300'}>
                {usesCe
                  ? `${Math.round(profile?.cursedEnergy.current ?? 0)} / ${profile?.cursedEnergy.max ?? 100}`
                  : '0 CE · Pure Physical'}
              </span>
            </div>
            <div className="h-1.5 w-full rounded bg-slate-900 overflow-hidden border border-slate-800">
              <div
                className={`h-full transition-all ${usesCe ? 'bg-sky-400' : 'bg-amber-400/70'}`}
                style={{ width: `${usesCe ? cePct : 100}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5 text-[10px] font-mono-num text-slate-300 pt-0.5">
            <div className="px-2 py-1 rounded bg-[#0f162a] border border-slate-800">
              <div className="text-slate-400">FATIGUE</div>
              <div className="text-white font-bold" data-testid="ow-hud-fatigue">{fatigueVal}/100</div>
            </div>
            <div className="px-2 py-1 rounded bg-[#0f162a] border border-slate-800">
              <div className="text-slate-400">WARDS</div>
              <div className="text-emerald-300 font-bold">{profile?.purifiedWards ?? 0}</div>
            </div>
            <div className="px-2 py-1 rounded bg-[#0f162a] border border-slate-800">
              <div className="text-slate-400">REMNANTS</div>
              <div className="text-amber-300 font-bold">{profile?.cursedRemnants ?? 0}</div>
            </div>
            <div className="px-2 py-1 rounded bg-[#0f162a] border border-slate-800">
              <div className="text-slate-400 flex items-center gap-0.5">
                <Coins className="w-2.5 h-2.5 text-emerald-400" />
                <span>YEN</span>
              </div>
              <div className="text-emerald-300 font-bold" data-testid="ow-hud-yen">
                ¥{(playerSociety?.yen ?? 0).toLocaleString()}
              </div>
            </div>
          </div>

          <div className="text-[10px] text-slate-400">
            WASD Move · Space Jump · Shift Dash · E Interact · J Journal · O Society · Tab Dossier
          </div>
        </div>
      </div>

      {/* Expanded Character Identity, Technique & Living Progression Dossier Modal */}
      {dossierOpen && profile && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Character Identity Dossier"
          data-testid="open-world-dossier-modal"
          className="fixed inset-0 z-30 flex items-start sm:items-center justify-center bg-[#060912]/88 p-3 sm:p-6 pointer-events-auto overflow-y-auto"
        >
          <div className="w-full max-w-4xl bg-[#0e1324] border border-slate-700 rounded-md p-4 sm:p-6 space-y-4 my-auto">
            {/* Dossier Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold tracking-[0.18em] uppercase text-sky-400">
                  {profile.historicalEra} · {authVerified ? 'Firestore Synced' : 'Guest Session'}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white uppercase truncate">
                  {profile.displayName}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {profile.background.name} ({profile.background.socialStanding}) · Age {profile.age} ·{' '}
                  <span className="text-sky-300 font-semibold">{profile.lifetimeStage}</span>
                </p>
              </div>
              <button
                type="button"
                data-testid="ow-dossier-close-btn"
                aria-label="Close character dossier"
                title="Close character dossier"
                onClick={onToggleDossier}
                className="p-2 rounded bg-[#171f38] hover:bg-[#222d4f] text-slate-200 border border-slate-700 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Dossier Section Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
              {(
                [
                  { id: 'identity', label: 'Identity & Attributes', icon: User },
                  { id: 'technique', label: 'Innate Technique', icon: Flame },
                  { id: 'training', label: 'Training & Life Cycle', icon: Dumbbell },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const active = dossierTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`ow-dossier-tab-${id}`}
                    onClick={() => setDossierTab(id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wider border transition-colors ${
                      active
                        ? 'bg-sky-500 text-slate-950 border-sky-300'
                        : 'bg-[#0a0f1d] text-slate-300 border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {/* TAB 1: IDENTITY, BACKGROUND & ATTRIBUTES */}
            {dossierTab === 'identity' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded bg-[#0a0f1d] border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold uppercase tracking-wider text-amber-300">
                      Background & Circumstances
                    </span>
                    <span className="px-2 py-0.5 rounded bg-amber-950/60 border border-amber-500/40 text-amber-200 font-semibold">
                      {profile.background.socialStanding}
                    </span>
                  </div>
                  <div className="font-display text-lg font-bold text-white uppercase">
                    {profile.background.name}
                  </div>
                  <p className="text-slate-300 leading-relaxed">{profile.background.summary}</p>
                  <div className="p-2.5 rounded bg-[#10172b] border border-slate-800 space-y-1">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Starting Circumstances</div>
                    <div className="text-slate-200">{profile.background.startingResourcesDesc}</div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {profile.background.affinities.map((aff) => (
                      <span
                        key={aff}
                        className="px-2 py-0.5 rounded bg-sky-950/60 border border-sky-500/40 text-sky-200 text-[10px] font-semibold"
                      >
                        {aff}
                      </span>
                    ))}
                    {profile.background.quirks.map((q) => (
                      <span
                        key={q}
                        className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300 text-[10px]"
                      >
                        {q}
                      </span>
                    ))}
                  </div>
                  <div className="pt-2 border-t border-slate-800/80 text-[11px] text-slate-400">
                    <div>
                      <span className="text-slate-300 font-semibold">Potential Grade:</span>{' '}
                      <span className="text-sky-300 font-bold">{profile.attributes.potentialTier}</span>{' '}
                      ({profile.attributes.potentialImpression})
                    </div>
                    <div className="mt-1">
                      <span className="text-slate-300 font-semibold">Vessel Frame:</span>{' '}
                      {PLAYABLE_FIGHTERS[profile.appearance.baseFighterId]?.name ?? profile.appearance.baseFighterId}
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded bg-[#0a0f1d] border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold uppercase tracking-wider text-sky-300">
                      Sorcerer Attributes
                    </span>
                    <span className="font-mono-num text-[11px] text-slate-400">
                      {usesCe ? `${Math.round(profile.cursedEnergy.current)}/${profile.cursedEnergy.max} CE` : 'Zero-CE Restriction'}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {(
                      [
                        ['Strength', profile.attributes.strength],
                        ['Agility', profile.attributes.agility],
                        ['Vitality', profile.attributes.vitality],
                        ['CE Reserves', profile.attributes.cursedEnergyReserves],
                        ['Cursed Control', profile.attributes.cursedControl],
                        ['Perception', profile.attributes.perception],
                        ['Mental Fortitude', profile.attributes.mentalFortitude],
                        ['Tech Aptitude', profile.attributes.techniqueAptitude],
                      ] as const
                    ).map(([label, val]) => (
                      <div key={label} className="flex items-center gap-2 font-mono-num">
                        <span className="w-28 text-slate-300 shrink-0">{label}</span>
                        <div className="flex-1 h-1.5 bg-slate-900 rounded overflow-hidden">
                          <div className="h-full bg-sky-400" style={{ width: `${Math.min(100, val)}%` }} />
                        </div>
                        <span className="w-7 text-right text-white font-bold">{val}</span>
                      </div>
                    ))}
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
                            className={`px-2.5 py-1 rounded border flex items-center justify-between ${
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
            )}

            {/* TAB 2: INNATE TECHNIQUE & APPLICATIONS */}
            {dossierTab === 'technique' && (
              <div className="space-y-4 text-xs">
                <div className="p-4 rounded bg-[#0a0f1d] border border-slate-800 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-purple-300">
                        {profile.innateTechnique.category} · {profile.innateTechnique.rarity}
                      </span>
                      <h3 className="font-display text-xl sm:text-2xl font-bold text-white uppercase">
                        {profile.innateTechnique.name}
                      </h3>
                    </div>
                    <div className="text-right font-mono-num">
                      <div className="px-2.5 py-1 rounded bg-purple-950/75 border border-purple-500/40 text-purple-200 font-bold">
                        Rank {profile.innateTechnique.masteryRank} · Mastery {profile.techniqueMastery}/{profile.innateTechnique.ceiling}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1">
                        Complexity {profile.innateTechnique.complexity}/5 · Potential {profile.attributes.potentialTier}
                      </div>
                    </div>
                  </div>
                  <p className="text-slate-300 leading-relaxed">{profile.innateTechnique.summary}</p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <span>Discovered Applications ({profile.innateTechnique.discoveredApplications.length})</span>
                    <span className="text-amber-300">
                      {profile.innateTechnique.latentApplicationsCount} Latent Applications Remaining
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {profile.innateTechnique.discoveredApplications.map((app) => (
                      <div
                        key={app.id}
                        className="p-3 rounded bg-[#0a0f1d] border border-sky-500/35 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-white">{app.name}</span>
                          <span className="text-[10px] font-mono-num text-sky-300">
                            Unlock Mastery {app.unlockMastery}
                          </span>
                        </div>
                        <p className="text-slate-400 leading-snug">{app.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: TRAINING, SIMULATION TIME & LIFE CYCLE */}
            {dossierTab === 'training' && (
              <div className="space-y-4 text-xs">
                {/* Life Stage & Fatigue Bar */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="p-3 rounded bg-[#0a0f1d] border border-slate-800 space-y-1">
                    <div className="text-[10px] font-bold uppercase text-sky-300 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Life Stage & Age</span>
                    </div>
                    <div className="font-display text-lg font-bold text-white uppercase">
                      {profile.lifetimeStage} (Age {profile.age})
                    </div>
                    <div className="text-[11px] text-slate-400 leading-snug">
                      {stageMods?.summary}
                    </div>
                  </div>

                  <div className="p-3 rounded bg-[#0a0f1d] border border-slate-800 space-y-1">
                    <div className="text-[10px] font-bold uppercase text-amber-300 flex items-center gap-1">
                      <Activity className="w-3.5 h-3.5" />
                      <span>Fatigue & Diminishing Returns</span>
                    </div>
                    <div className="font-mono-num text-base font-bold text-white">
                      Fatigue {fatigueVal}/100 · Efficiency {Math.round(fatigueEff * 100)}%
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Sim Day {profile.progression.simDaysElapsed} · Daily Drills: {profile.progression.dailyTrainingCount} · Total: {profile.progression.totalTrainingSessions}
                    </div>
                  </div>

                  <div className="p-3 rounded bg-[#0a0f1d] border border-slate-800 space-y-2">
                    <div className="text-[10px] font-bold uppercase text-emerald-300">
                      Rest & Time Progression
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { days: 1, label: '+1 Day (Rest)' },
                        { days: 30, label: '+30 Days' },
                        { days: 90, label: '+90 Days' },
                      ].map((opt) => (
                        <button
                          key={opt.days}
                          type="button"
                          data-testid={`ow-advance-time-${opt.days}`}
                          disabled={advanceCooldownSec > 0.1}
                          onClick={() => onAdvanceSimTime(opt.days)}
                          className="px-2.5 py-1.5 rounded bg-emerald-950/70 hover:bg-emerald-900/80 disabled:opacity-50 border border-emerald-500/40 text-emerald-100 font-semibold text-[11px]"
                        >
                          {advanceCooldownSec > 0.1 ? `${advanceCooldownSec.toFixed(0)}s` : opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 7 Server-Validated Training Activities */}
                <div className="space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Sorcerer Training Drills (Server-Validated)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {Object.values(TRAINING_ACTIVITIES).map((act) => {
                      const cd = trainingCooldowns[act.id] ?? 0;
                      const blockedByZeroCe = !usesCe && act.requiresCe;
                      const notEnoughCe =
                        usesCe && act.ceCost > 0 && profile.cursedEnergy.current < act.ceCost;
                      const disabled = cd > 0.1 || blockedByZeroCe || notEnoughCe;
                      return (
                        <button
                          key={act.id}
                          type="button"
                          data-testid={`ow-train-btn-${act.id}`}
                          disabled={disabled}
                          onClick={() => onTrainActivity(act.id)}
                          className="p-3 rounded bg-[#0a0f1d] hover:bg-[#131b33] disabled:opacity-50 border border-slate-800 hover:border-sky-500/60 text-left space-y-1.5 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-white">{act.name}</span>
                            <span className="text-[10px] font-mono-num text-sky-300 shrink-0">
                              {cd > 0.1
                                ? `${cd.toFixed(0)}s`
                                : blockedByZeroCe
                                  ? 'Requires CE'
                                  : act.ceCost > 0 && usesCe
                                    ? `${act.ceCost} CE`
                                    : 'No CE'}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 leading-snug">{act.description}</p>
                          <div className="text-[10px] font-mono-num text-amber-300">
                            {act.fatigueDelta > 0
                              ? `+${act.fatigueDelta} Fatigue`
                              : `${act.fatigueDelta} Fatigue Recovery`}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Life Chronicle */}
                <div className="p-3 rounded bg-[#0a0f1d] border border-slate-800 space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Life Chronicle
                  </div>
                  <div className="max-h-28 overflow-y-auto space-y-1 text-[11px] text-slate-300">
                    {[...profile.progression.lifeEvents].reverse().map((ev, i) => (
                      <div key={`ev-${i}`} className="border-l-2 border-sky-500/40 pl-2">
                        {ev}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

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
