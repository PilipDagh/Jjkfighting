import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { CareerModal } from './components/CareerModal';
import { CodexModal } from './components/CodexModal';
import { CombatHud } from './components/CombatHud';
import {
  CharacterSelectScreen,
  GameModeScreen,
  LoadingScreen,
  MainMenuScreen,
} from './components/MenuScreens';
import { MobileControls } from './components/MobileControls';
import { OpenWorldCreationScreen } from './components/OpenWorldCreationScreen';
import { OpenWorldDialogueModal } from './components/OpenWorldDialogueModal';
import { OpenWorldHud } from './components/OpenWorldHud';
import { OpenWorldJournalModal } from './components/OpenWorldJournalModal';
import { OpenWorldSocietyModal } from './components/OpenWorldSocietyModal';
import {
  CreateLobbyScreen,
  JoinLobbyScreen,
  LobbyBrowserScreen,
  WaitingRoomScreen,
} from './components/MultiplayerScreens';
import { MatchResultsScreen, PauseModal, SettingsModal } from './components/StatusModals';
import { ArenaSceneController, SceneFighterEntry } from './game/arenaScene';
import { SoundEngine } from './game/audioSynth';
import { createInitialPlayerJournal } from './game/openWorldQuests';
import type {
  ProjectedAnomalyMarker,
  ProjectedClueMarker,
  ProjectedInteractableMarker,
  ProjectedNpcMarker,
  ProjectedOpenWorldPlayerMarker,
  UnifiedWorldTarget,
  WeatherPreset,
} from './game/openWorldRegion';
import { auth, testConnection } from './lib/firebase';
import {
  bootstrapSignedInUser,
  createOpenWorldCharacter,
  deleteMatchRecord,
  loadExistingOpenWorldCharacter,
  loadOpenWorldJournal,
  loadOpenWorldSocietyLedger,
  MatchRecordData,
  recordMatchOutcome,
  saveOpenWorldCharacter,
  saveOpenWorldJournal,
  saveOpenWorldSocietyLedger,
  saveSorcererPreferences,
  signInWithGoogle,
  signOutAccount,
  SorcererProfileData,
  subscribeSorcererProfile,
  subscribeUserMatchHistory,
} from './lib/firebaseService';
import {
  activateDomainOrSignature,
  applyDomainSureHitTick,
  applyHitOutcome,
  BlackFlashWindowState,
  boostHakariGamble,
  calculateHitOutcome,
  canCancelRecovery,
  canUseDomain02,
  canUseMegumiSummon,
  canUseSkill,
  clampFighterToDomainBarrier,
  createFighterState,
  createInitialDomainState,
  damageStructure,
  decideAiAction,
  DOMAIN_CLOSED_RADIUS,
  DomainMatchState,
  DummyPolicy,
  evaluateBlackFlashWindow,
  FighterState,
  getActiveSkillSet,
  getEffectiveCeCost,
  getFpsForwardVector,
  getFpsMoveVector,
  integrateJumpPhysics,
  MEGUMI_SUMMONS,
  recordDomainClashM1Hit,
  resolveDomainClashPulse,
  stepDagonDomainCreatures,
  stepFighterResources,
  stepHakariDomainGamble,
  stepMahitoDomainTelegraph,
  StructureState,
  yawToRigFacingAngle,
} from './game/combatEngine';
import {
  createShibuyaStructures,
  DEFAULT_SETTINGS,
  FighterHudInfo,
  GamePhase,
  GameSettings,
  HudSnapshot,
  MatchSummary,
  ScreenId,
} from './game/hudTypes';
import { ConnectionStatus, MultiplayerClient } from './game/multiplayerClient';
import {
  AccessoryVisualType,
  GameMode,
  getRivalInteraction,
  pickRandomOpponent,
  PLAYABLE_FIGHTERS,
  PlayableId,
  SkillDef,
  SkillSpecialFlag,
  WeaponVisualType,
} from './game/rosterData';
import type {
  CoOpPartyState,
  OpenWorldDialogueView,
  OpenWorldSimulationSnapshot,
  PlayerJournalState,
} from './shared/openWorldNpcQuestTypes';
import type {
  OpenWorldSocietySnapshot,
  PlayerSocietyState,
} from './shared/openWorldSocietyTypes';
import {
  createInitialOpenWorldProfile,
  getDistrictAtPosition,
  getOpenWorldGroundHeight,
  OPEN_WORLD_DISTRICTS,
  OPEN_WORLD_GRAVITY,
  OPEN_WORLD_HALF_SIZE,
  OPEN_WORLD_JUMP_VELOCITY,
  resolveOpenWorldCollisions,
  type OpenWorldCharacterProfile,
  type OpenWorldCreationInput,
  type OpenWorldDistrictDef,
  type TrainingActivityId,
} from './shared/openWorldTypes';
import {
  CombatActionType,
  LobbyMode,
  LobbySummary,
  MatchSnapshotMsg,
  MatchVfxPayload,
  NetWorldInstanceInfo,
  WorldSnapshotMsg,
} from './shared/protocol';

interface ActiveProjectile {
  owner: 'player' | 'opponent';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  life: number;
  damage: number;
  knockback: number;
  hitstop: number;
  bypassesInfinity: boolean;
  guardBreak: boolean;
  destructionPower: number;
  color: string;
  isPull: boolean;
  special?: SkillSpecialFlag;
  verticalKnockback?: number;
  hitTarget: boolean;
}

interface ActiveSwing {
  owner: 'player' | 'opponent';
  damage: number;
  range: number;
  radius: number;
  knockback: number;
  hitstop: number;
  bypassesInfinity: boolean;
  guardBreak: boolean;
  destructionPower: number;
  color: string;
  isHeavy: boolean;
  isM1?: boolean;
  isDivergent: boolean;
  special?: SkillSpecialFlag;
  verticalKnockback?: number;
  hasHit: boolean;
}

const ARENA_BOUND = 25.5;
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

function toFighterHudInfo(
  id: string,
  displayName: string,
  f: FighterState,
  alive: boolean,
  kills: number,
): FighterHudInfo {
  return {
    id,
    characterId: f.config.id,
    name: displayName,
    fighterName: f.config.name,
    hp: f.hp,
    maxHp: f.maxHp,
    ce: f.ce,
    maxCe: f.maxCe,
    usesCe: f.config.usesCe,
    awakeningGauge: f.awakeningGauge,
    domainGauge: f.domainGauge,
    isAwakened: f.isAwakened,
    awakeningTimer: f.awakeningTimer,
    isJackpot: f.isJackpot,
    jackpotTimer: f.jackpotTimer,
    isBurnout: f.isBurnout,
    burnoutTimer: f.burnoutTimer,
    simpleDomainTimer: f.simpleDomainTimer,
    blackFlashZoneTimer: f.blackFlashZoneTimer,
    predatorStateTimer: f.predatorStateTimer,
    comboCount: f.comboCount,
    actionState: f.actionState,
    stunReason: f.stunReason,
    guardMeter: f.guardMeter,
    confiscatedTimer: f.confiscatedTimer,
    executionerSwordTimer: f.executionerSwordTimer,
    slowTimer: f.slowTimer,
    cooldowns: { ...f.cooldowns },
    domain02Cooldown: f.domain02Cooldown,
    megumiSummonCooldown: f.megumiSummonCooldown,
    infinityActive: f.config.hasInfinity && !f.isBurnout && f.confiscatedTimer <= 0 && f.ce >= 18,
    alive,
    kills,
  };
}

function applyOpenWorldAppearanceToFighter(
  fs: FighterState,
  appearance?: OpenWorldCharacterProfile['appearance'],
): void {
  if (!appearance) return;
  fs.config = {
    ...fs.config,
    outfitColor: appearance.outfitColor || fs.config.outfitColor,
    primaryColor: appearance.primaryColor || fs.config.primaryColor,
    accentColor: appearance.accentColor || fs.config.accentColor,
    hairColor: appearance.hairColor || fs.config.hairColor,
    skinColor: appearance.skinColor || fs.config.skinColor,
    accessoryType: (appearance.accessoryType as AccessoryVisualType) || fs.config.accessoryType,
    weaponType: (appearance.weaponType as WeaponVisualType) || fs.config.weaponType,
  };
}

export function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<ArenaSceneController | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);
  const mpClientRef = useRef<MultiplayerClient | null>(null);

  const initialAutoStart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [screen, setScreen] = useState<ScreenId>(initialAutoStart ? 'playing' : 'main_menu');
  const [playerName, setPlayerName] = useState<string>(() => {
    try {
      return sessionStorage.getItem('jjk_callsign') || `Sorcerer_${Math.floor(100 + Math.random() * 899)}`;
    } catch {
      return 'Sorcerer';
    }
  });
  const [selectedMode, setSelectedMode] = useState<GameMode>('versus');
  const [selectedPlayer, setSelectedPlayer] = useState<PlayableId>('gojo');
  const [selectedOpponent, setSelectedOpponent] = useState<PlayableId>('sukuna');
  const [codexOpen, setCodexOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [settings, setSettings] = useState<GameSettings>(() => {
    try {
      return {
        ...DEFAULT_SETTINGS,
        mobileControls: localStorage.getItem('jjk_mobile_controls') === 'true',
      };
    } catch {
      return DEFAULT_SETTINGS;
    }
  });
  const [isPointerLocked, setIsPointerLocked] = useState(false);

  // Firebase Auth & Firestore state
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [firebaseProfile, setFirebaseProfile] = useState<SorcererProfileData | null>(null);
  const [matchHistory, setMatchHistory] = useState<MatchRecordData[]>([]);
  const [authError, setAuthError] = useState<string | null>(null);
  const lastSavedSummaryRef = useRef<MatchSummary | null>(null);

  // Multiplayer UI state
  const [mpStatus, setMpStatus] = useState<ConnectionStatus>('disconnected');
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [localPlayerId, setLocalPlayerId] = useState<string | null>(null);
  const [publicLobbies, setPublicLobbies] = useState<LobbySummary[]>([]);
  const [currentLobby, setCurrentLobby] = useState<LobbySummary | null>(null);
  const [lobbyError, setLobbyError] = useState<string | null>(null);
  const [loadingInfo, setLoadingInfo] = useState<{
    title: string;
    subtitle: string;
    fighters: Array<{ id: string; name: string; characterId: PlayableId }>;
  }>({
    title: 'Entering Shibuya',
    subtitle: 'Initializing Cursed Techniques...',
    fighters: [],
  });
  const [summary, setSummary] = useState<MatchSummary | null>(null);

  // Shibuya Open World State
  const firebaseUserRef = useRef<User | null>(null);
  const [worldProfile, setWorldProfile] = useState<OpenWorldCharacterProfile | null>(null);
  const [worldInstance, setWorldInstance] = useState<NetWorldInstanceInfo | null>(null);
  const [worldDistrict, setWorldDistrict] = useState<OpenWorldDistrictDef>(OPEN_WORLD_DISTRICTS[0]);
  const [worldNearby, setWorldNearby] = useState<UnifiedWorldTarget | null>(null);
  const [worldSim, setWorldSim] = useState<OpenWorldSimulationSnapshot | null>(null);
  const [worldJournal, setWorldJournal] = useState<PlayerJournalState | null>(null);
  const [worldParties, setWorldParties] = useState<CoOpPartyState[]>([]);
  const [worldSociety, setWorldSociety] = useState<OpenWorldSocietySnapshot | null>(null);
  const [worldPlayerSociety, setWorldPlayerSociety] = useState<PlayerSocietyState | null>(null);
  const [worldDialogue, setWorldDialogue] = useState<OpenWorldDialogueView | null>(null);
  const [worldCooldowns, setWorldCooldowns] = useState<Record<string, number>>({});
  const [worldTrainCooldowns, setWorldTrainCooldowns] = useState<Record<string, number>>({});
  const [worldAdvanceCooldown, setWorldAdvanceCooldown] = useState(0);
  const [worldPlayerMarkers, setWorldPlayerMarkers] = useState<ProjectedOpenWorldPlayerMarker[]>([]);
  const [worldIntMarkers, setWorldIntMarkers] = useState<ProjectedInteractableMarker[]>([]);
  const [worldNpcMarkers, setWorldNpcMarkers] = useState<ProjectedNpcMarker[]>([]);
  const [worldClueMarkers, setWorldClueMarkers] = useState<ProjectedClueMarker[]>([]);
  const [worldAnomalyMarkers, setWorldAnomalyMarkers] = useState<ProjectedAnomalyMarker[]>([]);
  const [worldDossierOpen, setWorldDossierOpen] = useState(false);
  const [worldJournalOpen, setWorldJournalOpen] = useState(false);
  const [worldSocietyOpen, setWorldSocietyOpen] = useState(false);
  const [worldWeather, setWorldWeather] = useState<WeatherPreset>('clear_night');
  const [worldAuthVerified, setWorldAuthVerified] = useState(false);
  const [worldNotice, setWorldNotice] = useState<string | null>(null);
  const [checkingExistingWorldChar, setCheckingExistingWorldChar] = useState(false);
  const [existingWorldChar, setExistingWorldChar] = useState<OpenWorldCharacterProfile | null>(null);

  const simRef = useRef({
    screen: (initialAutoStart ? 'playing' : 'main_menu') as ScreenId,
    phase: (initialAutoStart ? 'playing' : 'menu') as GamePhase,
    isMultiplayer: false,
    isOpenWorld: false,
    mode: 'versus' as GameMode,
    playerId: 'gojo' as PlayableId,
    opponentId: 'sukuna' as PlayableId,
    // Solo state
    player: createFighterState(
      'player',
      'gojo',
      initialAutoStart ? 0 : -5.5,
      initialAutoStart ? 8.5 : 0,
      initialAutoStart ? yawToRigFacingAngle(0) : Math.PI / 2,
    ),
    opponent: createFighterState(
      'opponent',
      'sukuna',
      initialAutoStart ? 0 : 5.5,
      initialAutoStart ? -8.5 : 0,
      initialAutoStart ? 0 : -Math.PI / 2,
    ),
    domain: createInitialDomainState(),
    structures: createShibuyaStructures(),
    projectiles: [] as ActiveProjectile[],
    swings: { player: null as ActiveSwing | null, opponent: null as ActiveSwing | null },
    bfWindow: { active: false, elapsed: 0, windowStart: 0.2, windowEnd: 0.34, duration: 0.48 } as BlackFlashWindowState,
    pendingBlackFlashTrigger: false,
    // FPS orientation state (unified for Solo, Multiplayer, and Open World)
    localYaw: 0, // 0 faces -Z (North toward opponent)
    localPitch: 0,
    inputSeq: 0,
    netInputAccum: 0,
    // Authoritative multiplayer snapshot state
    mpSnapshot: null as MatchSnapshotMsg | null,
    mpFighters: new Map<string, FighterState>(),
    mpDomainActiveLast: false,
    // Authoritative Open World state
    worldSnapshot: null as WorldSnapshotMsg | null,
    worldRemoteFighters: new Map<string, FighterState>(),
    worldProfile: null as OpenWorldCharacterProfile | null,
    worldSim: null as OpenWorldSimulationSnapshot | null,
    worldJournal: null as PlayerJournalState | null,
    worldParties: [] as CoOpPartyState[],
    worldSociety: null as OpenWorldSocietySnapshot | null,
    worldPlayerSociety: null as PlayerSocietyState | null,
    worldProfileDirty: false,
    worldJournalDirty: false,
    worldSocietyDirty: false,
    worldLocalX: 0,
    worldLocalY: 0,
    worldLocalZ: 6,
    worldLocalVy: 0,
    worldGrounded: true,
    worldIsMoving: false,
    worldDashTimer: 0,
    worldDashCooldown: 0,
    worldCooldowns: {} as Record<string, number>,
    worldTrainCooldowns: {} as Record<string, number>,
    worldAdvanceCooldown: 0,
    worldCooldownUiAccum: 0,
    worldNearbyId: null as string | null,
    worldNearbyTarget: null as UnifiedWorldTarget | null,
    worldNearbyKey: '' as string,
    worldDossierOpen: false,
    worldJournalOpen: false,
    worldSocietyOpen: false,
    worldDialogueOpen: false,
    worldAuthVerified: false,
    worldNeedsFirestoreCreate: false,
    worldNoticeTimer: 0,
    worldPersistAccum: 0,
    lastWorldSimUiKey: '',
    lastWorldPartyUiKey: '',
    lastWorldSocietyUiKey: '',
    worldPendingJoin: null as {
      baseFighterId?: PlayableId;
      creationInput?: OpenWorldCreationInput;
      savedProfile?: OpenWorldCharacterProfile;
      savedJournal?: PlayerJournalState;
      savedSociety?: PlayerSocietyState;
      idToken?: string;
    } | null,
    // Common match state
    matchTime: 0,
    elapsedTotal: 0,
    hitstopTimer: 0,
    koDelayTimer: 0,
    calloutText: null as string | null,
    calloutTimer: 0,
    finisherBanner: null as {
      name: string;
      subtitle: string;
      color: string;
      accentColor: string;
    } | null,
    finisherBannerTimer: 0,
    soloFinisher: null as {
      timer: number;
      damage: number;
      color: string;
      name: string;
    } | null,
    hitmarkerTimer: 0,
    dummyPolicy: 'passive' as DummyPolicy,
    showHitboxInfo: false,
    lastFrameInfo: 'Ready · Neutral (0f)',
    keys: new Set<string>(),
    justPressed: new Set<string>(),
    codexOpen: false,
    settingsOpen: false,
    settings: DEFAULT_SETTINGS,
    localPlayerId: null as string | null,
    playerName: 'Sorcerer',
    mobileMove: { forward: 0, right: 0, guard: false },
    mobileActions: [] as Array<CombatActionType | 'jump'>,
    megumiWheelOpen: false,
    megumiSummonIndex: 0,
    nextCreatureId: { next: 1 },
    throneWinnerId: undefined as string | undefined,
    victoryThroneActive: false,
  });

  const buildCurrentHud = useCallback((): HudSnapshot => {
    const s = simRef.current;
    if (s.isMultiplayer && s.mpSnapshot) {
      const snap = s.mpSnapshot;
      const myId = s.localPlayerId;
      const netMe = snap.fighters.find((f) => f.id === myId) ?? snap.fighters[0];
      const meState = s.mpFighters.get(netMe?.id ?? '') ?? s.player;
      const opps = snap.fighters
        .filter((f) => f.id !== netMe?.id)
        .map((nf) => {
          const fs = s.mpFighters.get(nf.id) ?? createFighterState('opponent', nf.characterId, nf.x, nf.z, 0);
          return toFighterHudInfo(nf.id, nf.name, fs, nf.alive, nf.kills);
        });

      const entries: SceneFighterEntry[] = snap.fighters.map((nf) => ({
        id: nf.id,
        name: nf.name,
        state: s.mpFighters.get(nf.id) ?? s.player,
        isLocal: nf.id === myId,
        alive: nf.alive,
      }));
      const markers =
        sceneRef.current && s.phase === 'playing'
          ? sceneRef.current.projectRemoteMarkers(entries, meState.x, meState.z)
          : [];

      const myBf = myId ? snap.blackFlashWindowForIds[myId] : undefined;
      let finisherTargetReady: HudSnapshot['finisherTargetReady'] = null;
      if (netMe?.alive) {
        let bestDist = 14.5;
        for (const nf of snap.fighters) {
          if (!nf.alive || nf.id === netMe.id) continue;
          if (nf.hp > nf.maxHp * 0.28) continue;
          const d = Math.hypot(nf.x - meState.x, nf.z - meState.z);
          if (d <= bestDist) {
            bestDist = d;
            finisherTargetReady = { targetId: nf.id, targetName: nf.name, distance: Math.round(d) };
          }
        }
      }
      return {
        phase: s.phase,
        mode: 'multiplayer',
        isMultiplayer: true,
        matchTime: snap.matchTime,
        player: toFighterHudInfo(netMe?.id ?? 'local', netMe?.name ?? s.playerName, meState, netMe?.alive ?? true, netMe?.kills ?? 0),
        opponents: opps,
        projectedMarkers: markers,
        domainActive: snap.domain.active,
        domainOwnerName: snap.domain.ownerName,
        domainOwnerCharacterId: snap.domain.ownerCharacterId,
        domainName: snap.domain.domainName,
        domainColor: snap.domain.color,
        domainIsOpenBarrier: snap.domain.isOpenBarrier,
        domainRemaining: snap.domain.remainingTimer,
        clashActive: snap.domain.clashActive,
        clashBalance: snap.domain.clashBalance,
        clashTimer: snap.domain.clashTimer,
        clashDamagePlayer: snap.domain.clashDamageContender,
        clashDamageOpponent: snap.domain.clashDamageOwner,
        playerDomainName: snap.domain.playerDomainName,
        opponentDomainName: snap.domain.opponentDomainName,
        gamblePhase: snap.domain.gamblePhase,
        gambleReels: snap.domain.gambleReels,
        gambleStageLabel: snap.domain.gambleStageLabel,
        gambleOddsText: snap.domain.gambleOddsText,
        megumiWheelOpen: s.megumiWheelOpen,
        megumiSummonIndex: s.megumiSummonIndex,
        mahitoTelegraphActive: Boolean(
          snap.domain.active &&
            !snap.domain.clashActive &&
            snap.domain.mahitoTelegraphTimer > 0 &&
            snap.domain.mahitoTelegraphTargetId === myId,
        ),
        roundNumber: snap.roundNumber,
        winsRequired: snap.winsRequired,
        roundWins: snap.roundWins,
        roundIntermission: snap.roundIntermission,
        roundWinnerName: snap.roundWinnerName,
        blackFlashPromptActive: Boolean(myBf),
        blackFlashProgress: myBf && myBf.duration > 0 ? Math.min(1, myBf.elapsed / myBf.duration) : 0,
        blackFlashSweetStart: myBf && myBf.duration > 0 ? myBf.windowStart / myBf.duration : 0.45,
        blackFlashSweetEnd: myBf && myBf.duration > 0 ? myBf.windowEnd / myBf.duration : 0.65,
        calloutText: s.calloutText,
        finisherBanner: s.finisherBanner,
        finisherTargetReady,
        hitmarkerActive: s.hitmarkerTimer > 0,
        structuresCollapsed: snap.structures.filter((st) => st.stage === 'collapsed').length,
        structuresTotal: snap.structures.length,
        dummyPolicy: s.dummyPolicy,
        showHitboxInfo: s.showHitboxInfo,
        lastFrameInfo: s.lastFrameInfo,
      };
    }

    const soloEntries: SceneFighterEntry[] = [
      { id: 'local', name: s.playerName, state: s.player, isLocal: true, alive: s.player.hp > 0 },
      { id: 'opponent', name: s.opponent.config.name, state: s.opponent, isLocal: false, alive: s.opponent.hp > 0 },
    ];
    const markers =
      sceneRef.current && s.phase === 'playing'
        ? sceneRef.current.projectRemoteMarkers(soloEntries, s.player.x, s.player.z)
        : [];

    const soloOppDist = Math.hypot(s.opponent.x - s.player.x, s.opponent.z - s.player.z);
    const soloFinisherReady =
      s.mode !== 'training' &&
      s.player.hp > 0 &&
      s.opponent.hp > 0 &&
      s.opponent.hp <= s.opponent.maxHp * 0.28 &&
      soloOppDist <= 14.5 &&
      !s.soloFinisher
        ? {
            targetId: 'opponent',
            targetName: s.opponent.config.name,
            distance: Math.round(soloOppDist),
          }
        : null;

    return {
      phase: s.phase,
      mode: s.mode,
      isMultiplayer: false,
      matchTime: s.matchTime,
      player: toFighterHudInfo('local', `${s.playerName} (${s.player.config.name.split(' ').pop()})`, s.player, s.player.hp > 0, 0),
      opponents: [toFighterHudInfo('opponent', s.opponent.config.name, s.opponent, s.opponent.hp > 0, 0)],
      projectedMarkers: markers,
      domainActive: s.domain.active,
      domainOwnerName: s.domain.ownerSlot === 'player' ? s.player.config.name : s.opponent.config.name,
      domainOwnerCharacterId: s.domain.ownerCharacterId,
      domainName: s.domain.domainName,
      domainColor: s.domain.color,
      domainIsOpenBarrier: s.domain.isOpenBarrier,
      domainRemaining: s.domain.remainingTimer,
      clashActive: s.domain.clashActive,
      clashBalance: s.domain.clashBalance,
      clashTimer: s.domain.clashTimer,
      clashDamagePlayer: s.domain.clashDamagePlayer,
      clashDamageOpponent: s.domain.clashDamageOpponent,
      playerDomainName: s.domain.playerDomainName,
      opponentDomainName: s.domain.opponentDomainName,
      gamblePhase: s.domain.gamblePhase,
      gambleReels: s.domain.gambleReels,
      gambleStageLabel: s.domain.gambleStageLabel,
      gambleOddsText: s.domain.gambleOddsText,
      megumiWheelOpen: s.megumiWheelOpen,
      megumiSummonIndex: s.megumiSummonIndex,
      mahitoTelegraphActive: Boolean(
        s.domain.active &&
          !s.domain.clashActive &&
          s.domain.mahitoTelegraphTimer > 0 &&
          s.domain.ownerSlot === 'opponent',
      ),
      roundNumber: 1,
      winsRequired: 1,
      roundWins: {},
      roundIntermission: false,
      roundWinnerName: null,
      blackFlashPromptActive: s.bfWindow.active && s.player.config.usesCe && s.player.config.blackFlashAffinity > 0,
      blackFlashProgress: s.bfWindow.duration > 0 ? Math.min(1, s.bfWindow.elapsed / s.bfWindow.duration) : 0,
      blackFlashSweetStart: s.bfWindow.duration > 0 ? s.bfWindow.windowStart / s.bfWindow.duration : 0.45,
      blackFlashSweetEnd: s.bfWindow.duration > 0 ? s.bfWindow.windowEnd / s.bfWindow.duration : 0.65,
      calloutText: s.calloutText,
      finisherBanner: s.finisherBanner,
      finisherTargetReady: soloFinisherReady,
      hitmarkerActive: s.hitmarkerTimer > 0,
      structuresCollapsed: s.structures.filter((st) => st.stage === 'collapsed').length,
      structuresTotal: s.structures.length,
      dummyPolicy: s.dummyPolicy,
      showHitboxInfo: s.showHitboxInfo,
      lastFrameInfo: s.lastFrameInfo,
    };
  }, []);

  const [hud, setHud] = useState<HudSnapshot>(() => buildCurrentHud());

  const syncHudNow = useCallback(() => {
    setHud(buildCurrentHud());
  }, [buildCurrentHud]);

  const requestCanvasPointerLock = useCallback(() => {
    const el = sceneRef.current?.getDomElement();
    if (!el || document.pointerLockElement === el) return;
    try {
      const res = el.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    } catch {
      // gracefully fallback in headless or restricted iframes
    }
  }, []);

  const exitCanvasPointerLock = useCallback(() => {
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore
      }
    }
  }, []);

  // Keep refs synced with React state
  useEffect(() => {
    simRef.current.screen = screen;
    const nextPhase: GamePhase =
      screen === 'playing'
        ? 'playing'
        : screen === 'paused'
          ? 'paused'
          : screen === 'results'
            ? 'gameover'
            : 'menu';
    simRef.current.phase = nextPhase;
    document.body.dataset.state =
      nextPhase === 'menu' ? 'title' : nextPhase;
    if (screen !== 'playing') {
      exitCanvasPointerLock();
    }
    syncHudNow();
  }, [screen, exitCanvasPointerLock, syncHudNow]);

  useEffect(() => {
    simRef.current.codexOpen = codexOpen;
  }, [codexOpen]);

  useEffect(() => {
    simRef.current.settingsOpen = settingsOpen;
  }, [settingsOpen]);

  useEffect(() => {
    simRef.current.settings = settings;
    soundRef.current?.setMuted(settings.muted);
    sceneRef.current?.setBaseFov(settings.fov);
    try {
      localStorage.setItem('jjk_mobile_controls', settings.mobileControls ? 'true' : 'false');
    } catch {
      // ignore
    }
  }, [settings]);

  useEffect(() => {
    simRef.current.playerName = playerName;
    try {
      sessionStorage.setItem('jjk_callsign', playerName);
    } catch {
      // ignore
    }
  }, [playerName]);

  useEffect(() => {
    document.body.style.cursor = isPointerLocked && screen === 'playing' ? 'none' : '';
    return () => {
      document.body.style.cursor = '';
    };
  }, [isPointerLocked, screen]);

  const handleToggleMute = useCallback(() => {
    setSettings((prev) => ({ ...prev, muted: !prev.muted }));
  }, []);

  useEffect(() => {
    simRef.current.worldDossierOpen = worldDossierOpen;
    if (worldDossierOpen) {
      exitCanvasPointerLock();
    }
  }, [worldDossierOpen, exitCanvasPointerLock]);

  useEffect(() => {
    simRef.current.worldJournalOpen = worldJournalOpen;
    if (worldJournalOpen) {
      exitCanvasPointerLock();
    }
  }, [worldJournalOpen, exitCanvasPointerLock]);

  useEffect(() => {
    simRef.current.worldSocietyOpen = worldSocietyOpen;
    if (worldSocietyOpen) {
      exitCanvasPointerLock();
    }
  }, [worldSocietyOpen, exitCanvasPointerLock]);

  useEffect(() => {
    const open = Boolean(worldDialogue);
    simRef.current.worldDialogueOpen = open;
    if (open) {
      exitCanvasPointerLock();
    }
  }, [worldDialogue, exitCanvasPointerLock]);

  useEffect(() => {
    firebaseUserRef.current = firebaseUser;
  }, [firebaseUser]);

  // Validate Firestore connectivity once at startup and track Auth state
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      firebaseUserRef.current = user;
      setAuthReady(true);
      if (!user) {
        setFirebaseProfile(null);
        setMatchHistory([]);
        simRef.current.worldAuthVerified = false;
        setWorldAuthVerified(false);
      }
    });
    return () => unsub();
  }, []);

  // Bootstrap and subscribe to Firestore data only once auth is ready & user is signed in
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    let active = true;
    let unsubProfile: (() => void) | undefined;
    let unsubMatches: (() => void) | undefined;

    void bootstrapSignedInUser(
      firebaseUser,
      simRef.current.playerName,
      simRef.current.playerId,
      simRef.current.settings,
    )
      .then((prof) => {
        if (!active) return;
        setFirebaseProfile(prof);
        setPlayerName(prof.callsign);
        setSelectedPlayer(prof.favoriteCharacter);
        setSettings((prev) => ({
          ...prev,
          mouseSensitivity: prof.mouseSensitivity,
          fov: prof.fov,
          invertY: prof.invertY,
          muted: prof.muted,
        }));
        unsubProfile = subscribeSorcererProfile(firebaseUser.uid, (nextProf) => {
          if (active && nextProf) setFirebaseProfile(nextProf);
        });
        unsubMatches = subscribeUserMatchHistory(firebaseUser.uid, (rows) => {
          if (active) setMatchHistory(rows);
        });
      })
      .catch((err) => {
        if (active) {
          setAuthError(err instanceof Error ? err.message : 'Failed to load sorcerer profile.');
        }
      });

    return () => {
      active = false;
      unsubProfile?.();
      unsubMatches?.();
    };
  }, [authReady, firebaseUser]);

  // Refresh existing Open World character check if user signs in/out while on creation screen
  useEffect(() => {
    if (screen !== 'open_world_create') return;
    if (!authReady || !firebaseUser) {
      setExistingWorldChar(null);
      setCheckingExistingWorldChar(false);
      return;
    }
    let active = true;
    setCheckingExistingWorldChar(true);
    void loadExistingOpenWorldCharacter(firebaseUser.uid)
      .then((prof) => {
        if (active) setExistingWorldChar(prof);
      })
      .catch(() => {
        if (active) setExistingWorldChar(null);
      })
      .finally(() => {
        if (active) setCheckingExistingWorldChar(false);
      });
    return () => {
      active = false;
    };
  }, [screen, authReady, firebaseUser]);

  // Persist completed match outcome to Firestore when signed in (never for Open World)
  useEffect(() => {
    if (!summary || !authReady || !firebaseUser) return;
    if (simRef.current.mode === 'open_world') return;
    if (lastSavedSummaryRef.current === summary) return;
    lastSavedSummaryRef.current = summary;

    const myStanding =
      summary.standings.find((st) => st.id === localPlayerId || st.id === 'local') ??
      summary.standings[0];
    if (!myStanding) return;

    const oppStanding = summary.standings.find((st) => st.id !== myStanding.id);
    const opponentName = oppStanding?.name ?? summary.winnerName;

    void recordMatchOutcome(firebaseUser.uid, firebaseProfile, {
      callsign: playerName,
      mode: simRef.current.mode,
      characterId: myStanding.characterId,
      opponentName,
      isVictory: summary.isVictory,
      kills: myStanding.kills,
      damageDealt: myStanding.damageDealt,
      blackFlashes: myStanding.blackFlashes,
      clearTimeSec: summary.clearTime,
      structuresCollapsed: summary.structuresCollapsed,
    });
  }, [summary, authReady, firebaseUser, firebaseProfile, localPlayerId, playerName]);

  const resetSoloMatchState = useCallback(
    (nextScreen: ScreenId, pId: PlayableId, oId: PlayableId, mode: GameMode) => {
      const s = simRef.current;
      s.isMultiplayer = false;
      s.isOpenWorld = false;
      s.mode = mode;
      sceneRef.current?.setOpenWorldActive(false);
      s.playerId = pId;
      s.opponentId = oId;
      const oppMult = mode === 'boss_hunt' ? 1.65 : 1.0;
      s.localYaw = 0; // Face North (-Z) toward opponent
      s.localPitch = 0;
      s.player = createFighterState('player', pId, 0, 8.5, yawToRigFacingAngle(0), 1.0);
      s.opponent = createFighterState('opponent', oId, 0, -8.5, 0, oppMult);
      s.domain = createInitialDomainState();
      s.structures = createShibuyaStructures();
      s.projectiles = [];
      s.swings.player = null;
      s.swings.opponent = null;
      s.bfWindow.active = false;
      s.pendingBlackFlashTrigger = false;
      s.matchTime = 0;
      s.hitstopTimer = 0;
      s.koDelayTimer = 0;
      s.soloFinisher = null;
      s.finisherBanner = null;
      s.finisherBannerTimer = 0;
      s.hitmarkerTimer = 0;
      s.megumiWheelOpen = false;
      s.throneWinnerId = undefined;
      s.victoryThroneActive = false;
      s.nextCreatureId.next = 1;
      s.mobileMove = { forward: 0, right: 0, guard: false };
      s.mobileActions = [];
      s.keys.clear();
      s.justPressed.clear();

      const rival = getRivalInteraction(pId, oId);
      s.calloutText = nextScreen === 'playing' && rival ? rival.title : null;
      s.calloutTimer = nextScreen === 'playing' && rival ? 2.4 : 0;

      if (sceneRef.current) {
        sceneRef.current.clearFinisherCinematic();
        sceneRef.current.syncDomainCreatures([]);
        sceneRef.current.setMahitoTelegraph(false, 0, 0, s.elapsedTotal);
        sceneRef.current.buildDestructibleStructures(s.structures);
        sceneRef.current.setDomainVisual(false, '#38bdf8', false, 0, 0, null, DOMAIN_CLOSED_RADIUS);
        sceneRef.current.updateAndRender({
          mode: nextScreen === 'playing' ? 'playing' : 'menu',
          entries: [
            { id: 'local', name: s.playerName, state: s.player, isLocal: true, alive: s.player.hp > 0 },
            { id: 'opponent', name: s.opponent.config.name, state: s.opponent, isLocal: false, alive: s.opponent.hp > 0 },
          ],
          localYaw: s.localYaw,
          localPitch: s.localPitch,
          interpolateRemote: false,
          elapsed: s.elapsedTotal,
          dt: 0.016,
        });
      }

      setSummary(null);
      setScreen(nextScreen);
    },
    [],
  );

  const startSoloMatch = useCallback(
    (modeOverride?: GameMode) => {
      soundRef.current?.unlock();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      const modeToUse = modeOverride ?? selectedMode;
      const oppId =
        modeToUse === 'boss_hunt'
          ? 'sukuna'
          : modeToUse === 'versus'
            ? pickRandomOpponent(selectedPlayer)
            : selectedOpponent;
      if (modeToUse === 'versus') {
        setSelectedOpponent(oppId);
      }
      setLoadingInfo({
        title: modeToUse === 'boss_hunt' ? 'Special Grade Encounter' : 'Shibuya Scramble Arena',
        subtitle: `${PLAYABLE_FIGHTERS[selectedPlayer].name} vs ${PLAYABLE_FIGHTERS[oppId].name}`,
        fighters: [
          { id: 'local', name: playerName, characterId: selectedPlayer },
          { id: 'opponent', name: 'AI Opponent', characterId: oppId },
        ],
      });
      setScreen('loading');
      window.setTimeout(() => {
        resetSoloMatchState('playing', selectedPlayer, oppId, modeToUse);
      }, 420);
    },
    [playerName, resetSoloMatchState, selectedMode, selectedOpponent, selectedPlayer],
  );

  const ensureMpConnected = useCallback(() => {
    if (!mpClientRef.current) return;
    mpClientRef.current.connect(playerName);
  }, [playerName]);

  const flushOpenWorldProfileSave = useCallback(() => {
    const s = simRef.current;
    const user = firebaseUserRef.current;
    if (!user || !s.worldAuthVerified || !s.worldProfile) return;
    const snapshotProfile: OpenWorldCharacterProfile = {
      ...s.worldProfile,
      lastDistrictId: (getDistrictAtPosition(s.worldLocalX, s.worldLocalZ) ?? OPEN_WORLD_DISTRICTS[0]).id,
      lastPosition: {
        x: Number(s.worldLocalX.toFixed(2)),
        y: Number(s.worldLocalY.toFixed(2)),
        z: Number(s.worldLocalZ.toFixed(2)),
        yaw: s.localYaw,
      },
    };
    s.worldProfile = snapshotProfile;
    s.worldProfileDirty = false;
    void saveOpenWorldCharacter(user.uid, snapshotProfile).catch(() => {});
  }, []);

  const flushOpenWorldJournalSave = useCallback(() => {
    const s = simRef.current;
    const user = firebaseUserRef.current;
    if (!user || !s.worldAuthVerified || !s.worldJournal) return;
    s.worldJournalDirty = false;
    void saveOpenWorldJournal(user.uid, s.worldJournal).catch(() => {});
  }, []);

  const flushOpenWorldSocietySave = useCallback(() => {
    const s = simRef.current;
    const user = firebaseUserRef.current;
    if (!user || !s.worldAuthVerified || !s.worldPlayerSociety) return;
    s.worldSocietyDirty = false;
    void saveOpenWorldSocietyLedger(user.uid, s.worldPlayerSociety).catch(() => {});
  }, []);

  const triggerOpenWorldInteract = useCallback((explicitTarget?: UnifiedWorldTarget) => {
    const s = simRef.current;
    if (
      !s.isOpenWorld ||
      s.screen !== 'playing' ||
      s.worldDossierOpen ||
      s.worldJournalOpen ||
      s.worldSocietyOpen ||
      s.worldDialogueOpen
    ) {
      return;
    }
    const target = explicitTarget ?? s.worldNearbyTarget;
    if (!target) {
      setWorldNotice('Move closer to an NPC, Clue, Anomaly, or Shrine to interact.');
      s.worldNoticeTimer = 2.0;
      return;
    }
    if (target.targetType === 'npc') {
      mpClientRef.current?.sendNpcTalk(target.id);
    } else if (target.targetType === 'clue') {
      mpClientRef.current?.sendInvestigateClue(target.id);
    } else if (target.targetType === 'anomaly') {
      mpClientRef.current?.sendEngageAnomaly(target.id);
    } else {
      mpClientRef.current?.sendOpenWorldInteract(target.id);
    }
  }, []);

  const cycleOpenWorldWeather = useCallback(() => {
    const order: WeatherPreset[] = ['clear_night', 'tokyo_rain', 'cursed_mist'];
    setWorldWeather((prev) => {
      const next = order[(order.indexOf(prev) + 1) % order.length];
      sceneRef.current?.setOpenWorldWeather(next);
      return next;
    });
  }, []);

  const enterOpenWorld = useCallback(
    async (params: {
      creationInput?: OpenWorldCreationInput;
      savedProfile?: OpenWorldCharacterProfile;
    }) => {
      soundRef.current?.unlock();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      const effectiveName = (
        params.savedProfile?.displayName ??
        params.creationInput?.displayName ??
        playerName
      )
        .trim()
        .slice(0, 20) || 'Sorcerer';
      const rigId: PlayableId =
        params.savedProfile?.appearance.baseFighterId ??
        params.creationInput?.appearance?.baseFighterId ??
        'yuji';

      setPlayerName(effectiveName);

      const s = simRef.current;
      s.playerName = effectiveName;
      s.isMultiplayer = false;
      s.isOpenWorld = true;
      s.mode = 'open_world';
      s.playerId = rigId;
      s.worldSnapshot = null;
      s.worldRemoteFighters.clear();
      s.worldSim = null;
      s.worldJournal = null;
      s.worldParties = [];
      s.worldSociety = null;
      s.worldPlayerSociety = null;
      s.worldCooldowns = {};
      s.worldTrainCooldowns = {};
      s.worldAdvanceCooldown = 0;
      s.worldDashTimer = 0;
      s.worldDashCooldown = 0;
      s.worldLocalVy = 0;
      s.worldGrounded = true;
      s.worldIsMoving = false;
      s.worldProfileDirty = false;
      s.worldJournalDirty = false;
      s.worldSocietyDirty = false;
      s.worldAuthVerified = false;
      s.worldNearbyId = null;
      s.worldNearbyTarget = null;
      s.worldNearbyKey = '';
      s.lastWorldSimUiKey = '';
      s.lastWorldPartyUiKey = '';
      s.lastWorldSocietyUiKey = '';
      s.keys.clear();
      s.justPressed.clear();
      s.mobileActions = [];
      setWorldDossierOpen(false);
      setWorldJournalOpen(false);
      setWorldSocietyOpen(false);
      setWorldDialogue(null);
      setWorldAuthVerified(false);
      setWorldNearby(null);
      setWorldSim(null);
      setWorldJournal(null);
      setWorldParties([]);
      setWorldSociety(null);
      setWorldPlayerSociety(null);
      setWorldPlayerMarkers([]);
      setWorldIntMarkers([]);
      setWorldNpcMarkers([]);
      setWorldClueMarkers([]);
      setWorldAnomalyMarkers([]);
      setWorldTrainCooldowns({});
      setWorldAdvanceCooldown(0);

      setLoadingInfo({
        title: 'Shibuya Open World',
        subtitle: params.savedProfile
          ? `Resuming ${effectiveName}'s life in Shibuya...`
          : `Awakening sorcerer fate in ${params.creationInput?.historicalEra ?? 'Modern Era (2018)'}...`,
        fighters: [{ id: 'local', name: effectiveName, characterId: rigId }],
      });
      setScreen('loading');

      sceneRef.current?.clearFinisherCinematic();
      sceneRef.current?.setOpenWorldActive(true);
      sceneRef.current?.setOpenWorldWeather(worldWeather);
      soundRef.current?.startOpenWorldAmbience();

      let idToken: string | undefined;
      let resolvedSaved: OpenWorldCharacterProfile | undefined = params.savedProfile;
      let resolvedJournal: PlayerJournalState | undefined;
      let resolvedSociety: PlayerSocietyState | undefined;
      const user = firebaseUserRef.current;
      if (user) {
        try {
          idToken = await user.getIdToken();
          if (!resolvedSaved) {
            resolvedSaved = (await loadExistingOpenWorldCharacter(user.uid)) ?? undefined;
          }
          resolvedJournal = (await loadOpenWorldJournal(user.uid)) ?? undefined;
          resolvedSociety = (await loadOpenWorldSocietyLedger(user.uid)) ?? undefined;
        } catch {
          // proceed cleanly
        }
      }

      if (!simRef.current.isOpenWorld) return;

      s.worldNeedsFirestoreCreate = Boolean(user && !resolvedSaved);

      const previewProfile =
        resolvedSaved ??
        createInitialOpenWorldProfile({
          accountUid: user?.uid ?? null,
          displayName: effectiveName,
          baseFighterId: rigId,
        });
      const previewJournal = resolvedJournal ?? createInitialPlayerJournal(user?.uid ?? null);

      s.worldProfile = previewProfile;
      s.worldJournal = previewJournal;
      s.worldPlayerSociety = resolvedSociety ?? null;
      s.worldLocalX = previewProfile.lastPosition.x;
      s.worldLocalY = previewProfile.lastPosition.y;
      s.worldLocalZ = previewProfile.lastPosition.z;
      s.localYaw = previewProfile.lastPosition.yaw;
      s.localPitch = 0;
      setWorldProfile(previewProfile);
      setWorldJournal(previewJournal);
      if (resolvedSociety) setWorldPlayerSociety(resolvedSociety);
      setWorldDistrict(
        getDistrictAtPosition(previewProfile.lastPosition.x, previewProfile.lastPosition.z) ??
          OPEN_WORLD_DISTRICTS[0],
      );

      const client = mpClientRef.current;
      if (!client) return;
      s.worldPendingJoin = {
        baseFighterId: rigId,
        creationInput: params.creationInput,
        savedProfile: resolvedSaved,
        savedJournal: resolvedJournal,
        savedSociety: resolvedSociety,
        idToken,
      };
      client.connect(effectiveName);
      if (client.getStatus() === 'connected') {
        if (idToken) client.verifyFirebaseToken(idToken);
        client.joinOpenWorld({
          playerName: effectiveName,
          baseFighterId: rigId,
          creationInput: params.creationInput,
          idToken,
          savedProfile: resolvedSaved,
          savedJournal: resolvedJournal,
          savedSociety: resolvedSociety,
        });
      }
    },
    [playerName, worldWeather],
  );

  const openOpenWorldCreation = useCallback(async () => {
    setSelectedMode('open_world');
    setExistingWorldChar(null);
    setScreen('open_world_create');
    const user = firebaseUserRef.current;
    if (user) {
      setCheckingExistingWorldChar(true);
      try {
        const existing = await loadExistingOpenWorldCharacter(user.uid);
        setExistingWorldChar(existing);
      } catch {
        setExistingWorldChar(null);
      } finally {
        setCheckingExistingWorldChar(false);
      }
    } else {
      setCheckingExistingWorldChar(false);
    }
  }, []);

  const handleOpenWorldTrain = useCallback((activityId: TrainingActivityId) => {
    mpClientRef.current?.sendOpenWorldTrain(activityId);
  }, []);

  const handleOpenWorldAdvanceTime = useCallback((days: number) => {
    mpClientRef.current?.sendOpenWorldAdvanceTime(days);
  }, []);

  const handlePauseToggle = useCallback(() => {
    const s = simRef.current;
    if (s.screen === 'playing') {
      s.keys.clear();
      setScreen('paused');
    } else if (s.screen === 'paused') {
      s.keys.clear();
      setSettingsOpen(false);
      setScreen('playing');
      requestCanvasPointerLock();
    }
  }, [requestCanvasPointerLock]);

  const handleReturnMainMenu = useCallback(() => {
    const s = simRef.current;
    if (s.isOpenWorld) {
      flushOpenWorldProfileSave();
      flushOpenWorldJournalSave();
      flushOpenWorldSocietySave();
      mpClientRef.current?.leaveOpenWorld();
      soundRef.current?.stopOpenWorldAmbience();
      sceneRef.current?.setOpenWorldActive(false);
      s.isOpenWorld = false;
      s.worldPendingJoin = null;
      s.worldSnapshot = null;
      s.worldSim = null;
      s.worldJournal = null;
      s.worldParties = [];
      s.worldSociety = null;
      s.worldPlayerSociety = null;
      s.worldNearbyTarget = null;
      s.worldRemoteFighters.clear();
      s.worldAuthVerified = false;
      setWorldDossierOpen(false);
      setWorldJournalOpen(false);
      setWorldSocietyOpen(false);
      setWorldDialogue(null);
      setWorldInstance(null);
      setWorldNearby(null);
      setWorldSim(null);
      setWorldJournal(null);
      setWorldParties([]);
      setWorldSociety(null);
      setWorldPlayerSociety(null);
      setWorldAuthVerified(false);
    }
    if (s.isMultiplayer) {
      mpClientRef.current?.leaveLobby();
      setCurrentLobby(null);
    }
    setSettingsOpen(false);
    resetSoloMatchState('main_menu', selectedPlayer, selectedOpponent, 'versus');
  }, [flushOpenWorldJournalSave, flushOpenWorldProfileSave, flushOpenWorldSocietySave, resetSoloMatchState, selectedOpponent, selectedPlayer]);

  // Initialize MultiplayerClient callbacks
  useEffect(() => {
    const client = new MultiplayerClient();
    mpClientRef.current = client;

    client.setCallbacks({
      onStatusChange: (status) => setMpStatus(status),
      onLatency: (rtt) => setLatencyMs(rtt),
      onWelcome: (id, _reconnected, lobby) => {
        setLocalPlayerId(id);
        simRef.current.localPlayerId = id;
        const pending = simRef.current.worldPendingJoin;
        if (simRef.current.isOpenWorld && pending) {
          if (pending.idToken) {
            client.verifyFirebaseToken(pending.idToken);
          }
          client.joinOpenWorld({
            playerName: simRef.current.playerName,
            baseFighterId: pending.baseFighterId,
            creationInput: pending.creationInput,
            idToken: pending.idToken,
            savedProfile: pending.savedProfile,
            savedJournal: pending.savedJournal,
            savedSociety: pending.savedSociety,
          });
        } else if (lobby) {
          setCurrentLobby(lobby);
          if (lobby.status === 'waiting') {
            setScreen('waiting_room');
          }
        }
      },
      onAuthVerified: (authenticated) => {
        simRef.current.worldAuthVerified = authenticated;
        setWorldAuthVerified(authenticated);
      },
      onWorldJoined: (instance, profile, authenticated, extras) => {
        const s = simRef.current;
        s.isOpenWorld = true;
        s.isMultiplayer = false;
        s.mode = 'open_world';
        s.playerId = profile.appearance.baseFighterId;
        s.worldPendingJoin = null;
        s.worldAuthVerified = authenticated;
        s.worldProfile = profile;
        if (extras?.journal) s.worldJournal = extras.journal;
        if (extras?.worldSim) s.worldSim = extras.worldSim;
        if (extras?.parties) s.worldParties = extras.parties;
        if (extras?.society) s.worldSociety = extras.society;
        if (extras?.playerSociety) s.worldPlayerSociety = extras.playerSociety;
        s.worldLocalX = profile.lastPosition.x;
        s.worldLocalY = profile.lastPosition.y;
        s.worldLocalZ = profile.lastPosition.z;
        s.localYaw = profile.lastPosition.yaw;
        s.localPitch = 0;
        s.worldCooldowns = {};
        s.worldNoticeTimer = 3.8;

        s.player = createFighterState(
          'player',
          profile.appearance.baseFighterId,
          profile.lastPosition.x,
          profile.lastPosition.z,
          yawToRigFacingAngle(profile.lastPosition.yaw),
        );
        applyOpenWorldAppearanceToFighter(s.player, profile.appearance);

        if (authenticated && s.worldNeedsFirestoreCreate && firebaseUserRef.current) {
          s.worldNeedsFirestoreCreate = false;
          void createOpenWorldCharacter(firebaseUserRef.current.uid, profile).catch(() => {});
          if (extras?.journal) {
            void saveOpenWorldJournal(firebaseUserRef.current.uid, extras.journal).catch(() => {});
          }
          if (extras?.playerSociety) {
            void saveOpenWorldSocietyLedger(firebaseUserRef.current.uid, extras.playerSociety).catch(() => {});
          }
        } else {
          s.worldNeedsFirestoreCreate = false;
          if (authenticated && firebaseUserRef.current && extras?.playerSociety) {
            void saveOpenWorldSocietyLedger(firebaseUserRef.current.uid, extras.playerSociety).catch(() => {});
          }
        }

        const dist = getDistrictAtPosition(profile.lastPosition.x, profile.lastPosition.z) ?? OPEN_WORLD_DISTRICTS[0];
        setWorldAuthVerified(authenticated);
        setWorldProfile(profile);
        if (extras?.journal) setWorldJournal(extras.journal);
        if (extras?.worldSim) setWorldSim(extras.worldSim);
        if (extras?.parties) setWorldParties(extras.parties);
        if (extras?.society) setWorldSociety(extras.society);
        if (extras?.playerSociety) setWorldPlayerSociety(extras.playerSociety);
        setWorldInstance(instance);
        setWorldCooldowns({});
        setWorldDistrict(dist);
        setWorldNotice(
          `${profile.innateTechnique.name} (${profile.attributes.potentialTier}) · ${dist.name}`,
        );
        sceneRef.current?.setOpenWorldActive(true);
        setScreen('playing');
      },
      onWorldSnapshot: (snap) => {
        const s = simRef.current;
        if (!s.isOpenWorld) return;
        s.worldSnapshot = snap;
        s.worldCooldowns = { ...snap.interactableCooldowns };
        setWorldInstance(snap.instance);

        if (snap.worldSim) {
          s.worldSim = snap.worldSim;
          const simKey = `${snap.worldSim.worldDay}:${Math.floor(snap.worldSim.worldHour)}:${snap.worldSim.timePhase}:${snap.worldSim.worldEventFlags.length}:${snap.worldSim.anomalies
            .map((a) => `${a.id}:${a.active ? a.integrity : 0}`)
            .join(',')}`;
          if (simKey !== s.lastWorldSimUiKey) {
            s.lastWorldSimUiKey = simKey;
            setWorldSim(snap.worldSim);
          }
        }
        if (snap.localJournal && snap.localJournal.updatedAtMs !== s.worldJournal?.updatedAtMs) {
          s.worldJournal = snap.localJournal;
          setWorldJournal(snap.localJournal);
        }
        if (snap.parties) {
          s.worldParties = snap.parties;
          const pKey = snap.parties
            .map((p) => `${p.partyId}:${p.activeSharedQuestId ?? ''}:${p.members.map((m) => `${m.playerId}:${m.connected}`).join(',')}`)
            .join('|');
          if (pKey !== s.lastWorldPartyUiKey) {
            s.lastWorldPartyUiKey = pKey;
            setWorldParties(snap.parties);
          }
        }
        if (snap.society) {
          s.worldSociety = snap.society;
          const socKey = `${snap.society.simCycle}:${snap.society.activeEvents.length}:${snap.society.newsBulletins.length}`;
          if (socKey !== s.lastWorldSocietyUiKey) {
            s.lastWorldSocietyUiKey = socKey;
            setWorldSociety(snap.society);
          }
        }
        if (snap.playerSociety && snap.playerSociety.updatedAtMs !== s.worldPlayerSociety?.updatedAtMs) {
          s.worldPlayerSociety = snap.playerSociety;
          s.worldSocietyDirty = true;
          setWorldPlayerSociety(snap.playerSociety);
        }

        if (s.worldProfile) {
          const prev = s.worldProfile;
          s.worldProfile.cursedEnergy.current = snap.localProfile.cursedEnergy.current;
          if (
            prev.age !== snap.localProfile.age ||
            prev.lifetimeStage !== snap.localProfile.lifetimeStage ||
            prev.progression.simDaysElapsed !== snap.localProfile.progression.simDaysElapsed ||
            prev.techniqueMastery !== snap.localProfile.techniqueMastery
          ) {
            s.worldProfile = snap.localProfile;
            setWorldProfile(snap.localProfile);
          }
        }

        const activeIds = new Set<string>();
        for (const np of snap.players) {
          activeIds.add(np.id);
          if (np.id === s.localPlayerId) {
            const drift = Math.hypot(np.x - s.worldLocalX, np.z - s.worldLocalZ);
            if (drift > 2.2) {
              s.worldLocalX = np.x;
              s.worldLocalY = np.y;
              s.worldLocalZ = np.z;
            }
            continue;
          }
          let fs = s.worldRemoteFighters.get(np.id);
          if (!fs || fs.config.id !== np.baseFighterId) {
            fs = createFighterState('opponent', np.baseFighterId, np.x, np.z, yawToRigFacingAngle(np.yaw));
            s.worldRemoteFighters.set(np.id, fs);
          }
          applyOpenWorldAppearanceToFighter(fs, np.appearance);
          fs.x = np.x;
          fs.y = np.y;
          fs.z = np.z;
          fs.facingAngle = yawToRigFacingAngle(np.yaw);
          fs.actionState = np.isDashing ? 'dash' : np.isMoving ? 'move' : 'idle';
        }
        for (const k of s.worldRemoteFighters.keys()) {
          if (!activeIds.has(k)) {
            s.worldRemoteFighters.delete(k);
          }
        }
      },
      onWorldInteractionResult: (res) => {
        const s = simRef.current;
        s.worldProfile = res.profile;
        if (res.cooldownSec > 0) {
          s.worldCooldowns[res.interactableId] = res.cooldownSec;
        }
        s.worldProfileDirty = true;
        s.worldNoticeTimer = 3.4;
        setWorldProfile(res.profile);
        setWorldCooldowns({ ...s.worldCooldowns });
        setWorldNotice(res.rewardSummary ? `${res.message} (${res.rewardSummary})` : res.message);
        const kind = res.interactableId.includes('shrine')
          ? 'shrine'
          : res.interactableId.includes('dojo')
            ? 'training'
            : 'default';
        soundRef.current?.playWorldInteract(kind);
        if (s.worldAuthVerified && firebaseUserRef.current) {
          void saveOpenWorldCharacter(firebaseUserRef.current.uid, res.profile).catch(() => {});
          s.worldProfileDirty = false;
        }
      },
      onWorldProgressionResult: (res) => {
        const s = simRef.current;
        s.worldProfile = res.profile;
        s.worldProfileDirty = true;
        s.worldNoticeTimer = 3.8;
        if (res.cooldownSec > 0) {
          if (res.activityId === 'advance_sim_time') {
            s.worldAdvanceCooldown = res.cooldownSec;
            setWorldAdvanceCooldown(res.cooldownSec);
          } else {
            s.worldTrainCooldowns[res.activityId] = res.cooldownSec;
            setWorldTrainCooldowns({ ...s.worldTrainCooldowns });
          }
        }
        setWorldProfile(res.profile);
        const suffixParts: string[] = [];
        if (res.rewardSummary) suffixParts.push(res.rewardSummary);
        if (res.unlockedApplication) suffixParts.push(`Unlocked: ${res.unlockedApplication}`);
        setWorldNotice(suffixParts.length > 0 ? `${res.message} · ${suffixParts.join(' · ')}` : res.message);
        soundRef.current?.playWorldInteract(res.unlockedApplication ? 'discovery' : 'training');
        if (s.worldAuthVerified && firebaseUserRef.current) {
          void saveOpenWorldCharacter(firebaseUserRef.current.uid, res.profile).catch(() => {});
          s.worldProfileDirty = false;
        }
      },
      onWorldNpcDialogue: (msg) => {
        const s = simRef.current;
        setWorldDialogue(msg.dialogue);
        if (msg.closedReason) {
          s.worldNoticeTimer = 3.0;
          setWorldNotice(msg.closedReason);
        } else if (msg.rewardSummary || msg.unlockedApplication) {
          const notes = [msg.rewardSummary, msg.unlockedApplication ? `Unlocked: ${msg.unlockedApplication}` : null].filter(Boolean);
          s.worldNoticeTimer = 3.5;
          setWorldNotice(notes.join(' · '));
          soundRef.current?.playWorldInteract(msg.unlockedApplication ? 'discovery' : 'shrine');
        }
      },
      onWorldJournalUpdate: (msg) => {
        const s = simRef.current;
        s.worldJournal = msg.journal;
        s.worldJournalDirty = true;
        setWorldJournal(msg.journal);
        if (msg.profile) {
          s.worldProfile = msg.profile;
          s.worldProfileDirty = true;
          setWorldProfile(msg.profile);
        }
        if (msg.notice || msg.rewardSummary || msg.unlockedApplication) {
          const textParts = [
            msg.notice,
            msg.rewardSummary,
            msg.unlockedApplication ? `Unlocked: ${msg.unlockedApplication}` : null,
          ].filter(Boolean);
          s.worldNoticeTimer = 3.6;
          setWorldNotice(textParts.join(' · '));
          soundRef.current?.playWorldInteract(
            msg.unlockedApplication ? 'discovery' : msg.rewardSummary ? 'shrine' : 'default',
          );
        }
        if (s.worldAuthVerified && firebaseUserRef.current) {
          void saveOpenWorldJournal(firebaseUserRef.current.uid, msg.journal).catch(() => {});
          s.worldJournalDirty = false;
          if (msg.profile) {
            void saveOpenWorldCharacter(firebaseUserRef.current.uid, msg.profile).catch(() => {});
            s.worldProfileDirty = false;
          }
        }
      },
      onWorldPartyUpdate: (msg) => {
        const s = simRef.current;
        s.worldParties = msg.parties;
        setWorldParties(msg.parties);
        if (msg.notice) {
          s.worldNoticeTimer = 3.0;
          setWorldNotice(msg.notice);
        }
      },
      onWorldSocietyUpdate: (msg) => {
        const s = simRef.current;
        s.worldSociety = msg.society;
        s.worldPlayerSociety = msg.playerSociety;
        s.worldSocietyDirty = true;
        setWorldSociety(msg.society);
        setWorldPlayerSociety(msg.playerSociety);
        if (msg.profile) {
          s.worldProfile = msg.profile;
          s.worldProfileDirty = true;
          setWorldProfile(msg.profile);
        }
        if (msg.notice) {
          s.worldNoticeTimer = 3.6;
          setWorldNotice(msg.notice);
          soundRef.current?.playWorldInteract(msg.ok === false ? 'default' : 'shrine');
        }
        if (s.worldAuthVerified && firebaseUserRef.current) {
          void saveOpenWorldSocietyLedger(firebaseUserRef.current.uid, msg.playerSociety).catch(() => {});
          s.worldSocietyDirty = false;
          if (msg.profile) {
            void saveOpenWorldCharacter(firebaseUserRef.current.uid, msg.profile).catch(() => {});
            s.worldProfileDirty = false;
          }
        }
      },
      onWorldVfx: (vfx) => {
        sceneRef.current?.spawnWorldInteractBurst(vfx.x, vfx.y, vfx.z, vfx.color);
      },
      onWorldDiscovery: (disc) => {
        const s = simRef.current;
        if (s.worldProfile && !s.worldProfile.discoveredLocations.includes(disc.districtId)) {
          const nextProf: OpenWorldCharacterProfile = {
            ...s.worldProfile,
            discoveredLocations: [...s.worldProfile.discoveredLocations, disc.districtId],
            lastDistrictId: disc.districtId,
          };
          s.worldProfile = nextProf;
          s.worldProfileDirty = true;
          setWorldProfile(nextProf);
          if (s.worldAuthVerified && firebaseUserRef.current) {
            void saveOpenWorldCharacter(firebaseUserRef.current.uid, nextProf).catch(() => {});
            s.worldProfileDirty = false;
          }
        }
        s.worldNoticeTimer = 3.6;
        setWorldNotice(`New District Discovered: ${disc.districtName} (${disc.totalDiscovered}/${disc.totalDistricts})`);
        soundRef.current?.playWorldInteract('discovery');
      },
      onWorldLeft: () => {
        setWorldInstance(null);
      },
      onWorldError: (_code, message) => {
        simRef.current.worldNoticeTimer = 3.0;
        setWorldNotice(message);
      },
      onLobbyList: (lobbies) => setPublicLobbies(lobbies),
      onLobbyState: (lobby) => {
        setLobbyError(null);
        setCurrentLobby(lobby);
        if (lobby.status === 'waiting' && simRef.current.screen !== 'waiting_room') {
          setScreen('waiting_room');
        }
      },
      onLobbyLeft: () => {
        setCurrentLobby(null);
      },
      onLobbyError: (message) => setLobbyError(message),
      onMatchLoading: (msg) => {
        const s = simRef.current;
        s.isMultiplayer = true;
        s.mode = 'multiplayer';
        s.mpSnapshot = null;
        s.mpFighters.clear();
        s.structures = createShibuyaStructures();
        s.domain = createInitialDomainState();
        s.calloutText = null;
        s.megumiWheelOpen = false;
        s.throneWinnerId = undefined;
        s.victoryThroneActive = false;
        s.mobileActions = [];
        sceneRef.current?.syncDomainCreatures([]);
        sceneRef.current?.setMahitoTelegraph(false, 0, 0, s.elapsedTotal);
        sceneRef.current?.buildDestructibleStructures(s.structures);
        sceneRef.current?.setDomainVisual(false, '#38bdf8', false, 0, 0, null, DOMAIN_CLOSED_RADIUS);
        setLoadingInfo({
          title: 'Online Shibuya Match',
          subtitle: `Lobby ${msg.lobbyCode} · Authoritative Server Sync`,
          fighters: msg.fighters,
        });
        setSummary(null);
        setScreen('loading');
      },
      onMatchSnapshot: (snap: MatchSnapshotMsg) => {
        const s = simRef.current;
        const firstSnapshot = s.mpSnapshot === null;
        s.mpSnapshot = snap;
        s.isMultiplayer = true;
        s.matchTime = snap.matchTime;
        s.structures = snap.structures;
        sceneRef.current?.syncStructures(snap.structures);

        for (const nf of snap.fighters) {
          let fs = s.mpFighters.get(nf.id);
          if (!fs || fs.config.id !== nf.characterId) {
            fs = createFighterState(
              nf.id === s.localPlayerId ? 'player' : 'opponent',
              nf.characterId,
              nf.x,
              nf.z,
              yawToRigFacingAngle(nf.yaw),
            );
            s.mpFighters.set(nf.id, fs);
          }
          fs.x = nf.x;
          fs.y = nf.y;
          fs.z = nf.z;
          fs.vx = nf.vx;
          fs.vy = nf.vy;
          fs.vz = nf.vz;
          fs.facingAngle = yawToRigFacingAngle(nf.yaw);
          fs.hp = nf.hp;
          fs.maxHp = nf.maxHp;
          fs.ce = nf.ce;
          fs.maxCe = nf.maxCe;
          fs.awakeningGauge = nf.awakeningGauge;
          fs.domainGauge = nf.domainGauge;
          fs.isAwakened = nf.isAwakened;
          fs.awakeningTimer = nf.awakeningTimer;
          fs.isJackpot = nf.isJackpot;
          fs.jackpotTimer = nf.jackpotTimer;
          fs.isBurnout = nf.isBurnout;
          fs.burnoutTimer = nf.burnoutTimer;
          fs.simpleDomainTimer = nf.simpleDomainTimer;
          fs.blackFlashZoneTimer = nf.blackFlashZoneTimer;
          fs.predatorStateTimer = nf.predatorStateTimer;
          fs.comboCount = nf.comboCount;
          fs.actionState = nf.actionState;
          fs.stunReason = nf.stunReason;
          fs.guardMeter = nf.guardMeter;
          fs.confiscatedTimer = nf.confiscatedTimer;
          fs.executionerSwordTimer = nf.executionerSwordTimer;
          fs.slowTimer = nf.slowTimer;
          fs.currentMoveName = nf.currentMoveName;
          fs.cooldowns = { ...nf.cooldowns };
          fs.domain02Cooldown = nf.domain02Cooldown;
          fs.megumiSummonCooldown = nf.megumiSummonCooldown;
          fs.hitFlashTimer = nf.hitFlashTimer;
          fs.invulnTimer = nf.invulnTimer;

          if (firstSnapshot && nf.id === s.localPlayerId) {
            s.localYaw = nf.yaw;
            s.localPitch = nf.pitch;
          }
        }

        // Sync Domain Skybox & Barrier visuals + Dagon 3D Creatures + Mahito Telegraph
        if (snap.domain.active && !snap.domain.clashActive) {
          sceneRef.current?.setDomainVisual(
            true,
            snap.domain.color,
            snap.domain.isOpenBarrier,
            snap.domain.centerX,
            snap.domain.centerZ,
            snap.domain.ownerCharacterId,
            snap.domain.radius,
          );
          sceneRef.current?.syncDomainCreatures(snap.domain.creatures ?? []);
          const teleTarget = snap.domain.mahitoTelegraphTargetId
            ? snap.fighters.find((f) => f.id === snap.domain.mahitoTelegraphTargetId)
            : undefined;
          sceneRef.current?.setMahitoTelegraph(
            Boolean(snap.domain.mahitoTelegraphTimer > 0 && teleTarget),
            teleTarget?.x ?? 0,
            teleTarget?.z ?? 0,
            s.elapsedTotal,
          );
          s.mpDomainActiveLast = true;
        } else if (s.mpDomainActiveLast) {
          sceneRef.current?.setDomainVisual(false, '#38bdf8', false, 0, 0, null, DOMAIN_CLOSED_RADIUS);
          sceneRef.current?.syncDomainCreatures([]);
          sceneRef.current?.setMahitoTelegraph(false, 0, 0, s.elapsedTotal);
          s.mpDomainActiveLast = false;
        }

        if (s.screen === 'loading') {
          if (sceneRef.current) {
            const entries: SceneFighterEntry[] = snap.fighters.map((nf) => ({
              id: nf.id,
              name: nf.name,
              state: s.mpFighters.get(nf.id) ?? s.player,
              isLocal: nf.id === s.localPlayerId,
              alive: nf.alive,
            }));
            sceneRef.current.updateAndRender({
              mode: 'playing',
              entries,
              localYaw: s.localYaw,
              localPitch: s.localPitch,
              interpolateRemote: false,
              elapsed: s.elapsedTotal,
              dt: 0.016,
            });
          }
          setScreen('playing');
        }
      },
      onMatchVfx: (ev: MatchVfxPayload) => {
        const s = simRef.current;
        const sound = soundRef.current;
        const sc = sceneRef.current;
        const colorNum = parseInt((ev.color || '#38bdf8').replace('#', ''), 16) || 0x38bdf8;
        if (ev.kind === 'finisher' && ev.text) {
          const [styleRaw, name, subtitle, accentColor] = ev.text.split('|');
          const style = (styleRaw || 'impact') as
            | 'slash'
            | 'beam'
            | 'impact'
            | 'void'
            | 'gamble'
            | 'soul'
            | 'shadow'
            | 'frost';
          const dur = ev.scale ?? 1.85;
          if (ev.attackerId === s.localPlayerId && ev.targetId) {
            s.finisherBanner = {
              name: name || 'Cursed Finisher',
              subtitle: subtitle || 'MAXIMUM TECHNIQUE',
              color: ev.color || '#38bdf8',
              accentColor: accentColor || '#f59e0b',
            };
            s.finisherBannerTimer = dur;
            sc?.triggerFinisherCinematic({
              attackerId: ev.attackerId,
              targetId: ev.targetId,
              style,
              color: ev.color || '#38bdf8',
              accentColor: accentColor || '#f59e0b',
              duration: dur,
            });
          } else {
            s.calloutText = `${name || 'Finisher'}!`;
            s.calloutTimer = 1.6;
          }
          sound?.playFinisher(style);
          sc?.spawnBurst(ev.x, ev.y, ev.z, colorNum, 18, 11);
          return;
        }
        if (ev.kind === 'summon') {
          const [summonId, label] = (ev.text || '').split('|');
          sc?.spawnOverheadShikigami(summonId || 'divine_dog', ev.x, ev.y, ev.z, ev.color || '#38bdf8');
          sound?.playTechnique(ev.color || '#38bdf8');
          if (label) {
            s.calloutText = label;
            s.calloutTimer = 1.6;
          }
          return;
        }
        if (ev.text) {
          s.calloutText = ev.text;
          s.calloutTimer = 1.8;
        }
        if (ev.attackerId && ev.attackerId === s.localPlayerId && (ev.kind === 'hit' || ev.kind === 'heavy' || ev.kind === 'black_flash')) {
          s.hitmarkerTimer = 0.22;
        }
        if (!sc || !sound) return;
        switch (ev.kind) {
          case 'hit':
            sound.playLightHit();
            sc.spawnBurst(ev.x, ev.y, ev.z, colorNum, 7, 6);
            break;
          case 'heavy':
            sound.playHeavyHit();
            sc.spawnBurst(ev.x, ev.y, ev.z, colorNum, 14, 9);
            if (ev.targetId === s.localPlayerId) sc.addTrauma(0.32, 3);
            break;
          case 'black_flash':
            sound.playBlackFlash();
            sc.spawnBlackFlashEffect(ev.x, ev.y - 1.0, ev.z);
            break;
          case 'guard':
          case 'infinity_block':
            sound.playGuard(false);
            sc.spawnBurst(ev.x, ev.y, ev.z, 0x38bdf8, 6, 4);
            break;
          case 'perfect_guard':
            sound.playGuard(true);
            sc.spawnBurst(ev.x, ev.y, ev.z, 0x38bdf8, 12, 8);
            break;
          case 'technique':
            sound.playTechnique(ev.color);
            break;
          case 'awakening':
            sound.playAwakening();
            sc.triggerAwakeningSequence(ev.x, ev.y - 1.5, ev.z, ev.color, ev.color);
            break;
          case 'domain':
          case 'domain_02s':
            sound.playDomainExpansion();
            sc.addTrauma(0.6, 6);
            break;
          case 'jackpot':
            sound.playJackpot();
            sc.addTrauma(0.55, 6);
            break;
          case 'collapse':
            sound.playCollapse();
            sc.spawnBurst(ev.x, ev.y, ev.z, 0x64748b, 14, 10, true);
            sc.addTrauma(0.45, 4);
            break;
          case 'orb':
            sc.spawnVfxOrb(
              ev.x,
              ev.y,
              ev.z,
              ev.vx ?? 0,
              ev.vy ?? 0,
              ev.vz ?? 0,
              colorNum,
              ev.maxLife ?? 0.7,
              ev.growRate ?? 1.8,
              ev.scale ?? 0.75,
            );
            break;
          case 'teleport':
            sc.spawnBurst(ev.x, ev.y, ev.z, colorNum, 10, 7);
            break;
          case 'ko':
            sound.playHeavyHit();
            sc.spawnBurst(ev.x, ev.y, ev.z, 0xef4444, 18, 11);
            break;
        }
      },
      onMatchResults: (res) => {
        const s = simRef.current;
        const isVic = res.winnerId === s.localPlayerId;
        s.throneWinnerId = res.winnerId;
        s.victoryThroneActive = isVic && Boolean(res.winnerCharacterId);
        s.megumiWheelOpen = false;
        setSummary({
          isMultiplayer: true,
          isVictory: isVic,
          winnerName: res.winnerName,
          winnerCharacterId: res.winnerCharacterId,
          winsRequired: res.winsRequired,
          roundWins: res.roundWins,
          clearTime: res.matchTime,
          structuresCollapsed: res.structuresCollapsed,
          standings: res.standings,
        });
        setScreen('results');
      },
    });

    return () => {
      client.disconnect();
    };
  }, []);

  // Main WebGL mount + 60 FPS Loop (runs once)
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const s = simRef.current;
    const sound = new SoundEngine();
    soundRef.current = sound;

    const sceneCtrl = new ArenaSceneController(
      mount,
      s.player.config,
      s.opponent.config,
      s.structures,
    );
    sceneRef.current = sceneCtrl;

    sceneCtrl.updateAndRender({
      mode: s.phase,
      entries: [
        { id: 'local', name: s.playerName, state: s.player, isLocal: true, alive: s.player.hp > 0 },
        { id: 'opponent', name: s.opponent.config.name, state: s.opponent, isLocal: false, alive: s.opponent.hp > 0 },
      ],
      localYaw: s.localYaw,
      localPitch: s.localPitch,
      interpolateRemote: false,
      elapsed: s.elapsedTotal,
      dt: 0.016,
    });
    syncHudNow();

    const pushCallout = (text: string, duration = 1.9) => {
      s.calloutText = text;
      s.calloutTimer = duration;
    };

    const damageNearbyStructures = (x: number, z: number, radius: number, power: number) => {
      if (power <= 0) return;
      let anyChanged = false;
      for (const st of s.structures) {
        if (st.stage === 'collapsed') continue;
        const dist = Math.hypot(st.x - x, st.z - z);
        if (dist <= radius + st.width * 0.55) {
          const res = damageStructure(st, power);
          if (res.stageChanged) {
            anyChanged = true;
            sceneCtrl.spawnBurst(st.x, 2.2, st.z, 0x64748b, 14, 10, true);
            if (res.newStage === 'collapsed') {
              sound.playCollapse();
              sceneCtrl.addTrauma(0.5, 4);
              pushCallout('Structure Collapsed!', 1.4);
            }
          }
        }
      }
      if (anyChanged) {
        sceneCtrl.syncStructures(s.structures);
      }
    };

    const resolveSoloSwingHit = (attacker: FighterState, defender: FighterState, swing: ActiveSwing) => {
      if (swing.hasHit) return;
      const dx = defender.x - attacker.x;
      const dy = (defender.y + 1.1) - (attacker.y + 1.1);
      const dz = defender.z - attacker.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > swing.range + 1.2) return;

      // For local FPS player, verify opponent is roughly in front of crosshair (generous cone)
      if (attacker.slot === 'player' && dist > 1.4) {
        const aim = getFpsForwardVector(s.localYaw, s.localPitch);
        const dot = (dx * aim.x + dy * aim.y + dz * aim.z) / dist;
        if (dot < 0.25) return;
      }

      swing.hasHit = true;

      let isBlackFlash = false;
      if (attacker.slot === 'player' && s.pendingBlackFlashTrigger) {
        isBlackFlash = true;
        s.pendingBlackFlashTrigger = false;
        s.bfWindow.active = false;
      }

      const outcome = calculateHitOutcome({
        attacker,
        defender,
        baseDamage: swing.damage,
        knockback: swing.knockback,
        hitstop: swing.hitstop,
        bypassesInfinity: swing.bypassesInfinity,
        guardBreak: swing.guardBreak,
        isBlackFlash,
        special: swing.special,
        verticalKnockback: swing.verticalKnockback,
      });

      applyHitOutcome(attacker, defender, outcome);

      if (swing.isM1 && s.domain.clashActive && outcome.finalDamage > 0) {
        recordDomainClashM1Hit(s.domain, attacker.slot, outcome.finalDamage);
      }

      if (swing.isDivergent && outcome.finalDamage > 0) {
        defender.delayedHitTimer = 0.45;
        defender.delayedHitDamage = Math.round(outcome.finalDamage * 0.55);
      }

      // Hakari lands a blow inside Idle Death Gamble -> speeds up pachinko spins!
      if (
        s.domain.active &&
        s.domain.ownerSlot === attacker.slot &&
        attacker.config.id === 'hakari' &&
        outcome.finalDamage > 0
      ) {
        const g = boostHakariGamble(s.domain, attacker, 1);
        if (g.jackpotHit) {
          sound.playJackpot();
          sceneCtrl.addTrauma(0.55, 6);
          pushCallout('777 JACKPOT! Infinite CE & Auto-RCT!', 2.4);
        }
      }

      const flatDist = Math.hypot(dx, dz) || 1;
      defender.vx = (dx / flatDist) * outcome.knockbackApplied;
      defender.vz = (dz / flatDist) * outcome.knockbackApplied;
      if (outcome.verticalKnockback > 0) {
        defender.vy = Math.max(defender.vy, outcome.verticalKnockback);
      }

      if (attacker.slot === 'player' && outcome.finalDamage > 0) {
        s.hitmarkerTimer = 0.22;
      }

      if (outcome.wasPerfectGuard) {
        sound.playGuard(true);
        sceneCtrl.spawnBurst(defender.x, defender.y + 1.4, defender.z, 0x38bdf8, 12, 8);
        pushCallout('Perfect Guard! Counter Stagger!', 1.2);
      } else if (outcome.mitigatedByInfinity) {
        sound.playGuard(false);
        sceneCtrl.spawnBurst(defender.x, defender.y + 1.4, defender.z, 0x38bdf8, 6, 4);
        pushCallout('Blocked by Infinity', 1.0);
      } else if (outcome.wasBlackFlash) {
        sound.playBlackFlash();
        sceneCtrl.spawnBlackFlashEffect(defender.x, defender.y, defender.z);
        s.hitstopTimer = Math.max(s.hitstopTimer, outcome.hitstop);
        pushCallout('BLACK FLASH!', 1.5);
      } else if (outcome.finalDamage > 0) {
        if (swing.isHeavy || swing.guardBreak) sound.playHeavyHit();
        else sound.playLightHit();
        sceneCtrl.spawnBurst(
          defender.x,
          defender.y + 1.3,
          defender.z,
          parseInt(swing.color.replace('#', ''), 16),
          swing.isHeavy ? 14 : 6,
          swing.isHeavy ? 9 : 6,
        );
        s.hitstopTimer = Math.max(s.hitstopTimer, outcome.hitstop);
        sceneCtrl.addTrauma(swing.isHeavy ? 0.35 : 0.14, swing.isHeavy ? 3 : 0);
        if (outcome.guardBroken) pushCallout('Guard Broken!', 1.3);
        else if (outcome.stunApplied === 'curse_speech') pushCallout('CURSED SPEECH: DON\'T MOVE!', 1.3);
        else if (outcome.stunApplied === 'frame_freeze') pushCallout('PROJECTION SORCERY: 24-FPS FREEZE!', 1.3);
        else if (outcome.confiscatedApplied) pushCallout('CONFISCATED! Techniques Sealed!', 1.4);
      }

      damageNearbyStructures(defender.x, defender.z, swing.radius, swing.destructionPower);
    };

    const executeSoloAttack = (
      actor: FighterState,
      target: FighterState,
      kind: 'light' | 'heavy' | 'skill1' | 'skill2' | 'skill3' | 'skill4',
    ) => {
      if (actor.actionState === 'ko' || actor.actionState === 'hitstun') return;
      if (actor.actionState === 'windup' || actor.actionState === 'active') return;

      const isPlayer = actor.slot === 'player';
      const aim3d = isPlayer
        ? getFpsForwardVector(s.localYaw, s.localPitch)
        : (() => {
            const dx = target.x - actor.x;
            const dz = target.z - actor.z;
            const d = Math.hypot(dx, dz) || 1;
            return { x: dx / d, y: 0, z: dz / d };
          })();
      const dirX = isPlayer ? -Math.sin(s.localYaw) : aim3d.x;
      const dirZ = isPlayer ? -Math.cos(s.localYaw) : aim3d.z;
      actor.facingAngle = isPlayer ? yawToRigFacingAngle(s.localYaw) : Math.atan2(dirX, dirZ);

      if (kind === 'light' || kind === 'heavy') {
        const isHeavy = kind === 'heavy';
        let dmg = isHeavy ? actor.config.heavyDamage : actor.config.lightDamage;
        const windup = isHeavy ? 0.2 : 0.085;
        const active = isHeavy ? 0.16 : 0.12;
        const recovery = isHeavy ? 0.22 : 0.12;
        let moveLabel = isHeavy ? 'Heavy Launcher' : 'Light Strike 1';
        let isFinisher = false;

        if (!isHeavy) {
          actor.comboStep = (actor.comboStep + 1) % 3;
          if (actor.comboStep === 2) {
            moveLabel = 'Light Combo II';
            dmg = Math.round(dmg * 1.15);
          } else if (actor.comboStep === 0) {
            moveLabel = 'Combo Finisher!';
            dmg = Math.round(dmg * 1.38);
            isFinisher = true;
          }
        } else {
          actor.comboStep = 0;
        }

        actor.actionState = 'windup';
        actor.actionTimer = windup;
        actor.currentMoveName = moveLabel;

        if (isPlayer) {
          s.lastFrameInfo = `${actor.currentMoveName} · Startup ${Math.round(windup * 60)}f · Active ${Math.round(active * 60)}f · Rec ${Math.round(recovery * 60)}f`;
          if (isHeavy && actor.config.usesCe && actor.config.blackFlashAffinity > 0) {
            s.bfWindow = {
              active: true,
              elapsed: 0,
              windowStart: 0.16,
              windowEnd: 0.30,
              duration: 0.44,
            };
          }
        }

        actor.vx = dirX * (isHeavy ? 7.8 : 5.5);
        actor.vz = dirZ * (isHeavy ? 7.8 : 5.5);

        const swing: ActiveSwing = {
          owner: actor.slot,
          damage: dmg,
          range: 3.9,
          radius: 2.35,
          knockback: isHeavy ? 14 : isFinisher ? 11 : 4.5,
          hitstop: isHeavy ? 0.05 : isFinisher ? 0.035 : 0.02,
          bypassesInfinity: false,
          guardBreak: isHeavy,
          destructionPower: isHeavy ? 42 : isFinisher ? 20 : 12,
          color: actor.config.primaryColor,
          isHeavy,
          isM1: true,
          isDivergent: false,
          verticalKnockback: isHeavy ? 5.2 : 0,
          hasHit: false,
        };
        if (isPlayer) s.swings.player = swing;
        else s.swings.opponent = swing;
        return;
      }

      const skillIdx = parseInt(kind.replace('skill', ''), 10) - 1;
      const skill: SkillDef = getActiveSkillSet(actor)[skillIdx];
      const check = canUseSkill(actor, skill);
      if (!check.ok) {
        if (isPlayer && check.reason) pushCallout(check.reason, 0.9);
        return;
      }

      const cost = getEffectiveCeCost(actor, skill.ceCost);
      actor.ce = Math.max(0, actor.ce - cost);
      actor.cooldowns[skill.key] = skill.cooldown * (actor.isAwakened ? 0.85 : 1.0);
      actor.actionState = 'windup';
      actor.actionTimer = skill.windup;
      actor.currentMoveName = skill.name;
      sound.playTechnique(skill.color);

      if (skill.special === 'recoil' || skill.special === 'curse_speech') {
        actor.throatStrain += 18;
        if (actor.throatStrain >= 50) {
          actor.hp = Math.max(1, actor.hp - 24);
          if (isPlayer) pushCallout('Cursed Speech Recoil!', 1.1);
        }
      }

      if (s.domain.active && s.domain.ownerSlot === actor.slot && actor.config.id === 'hakari') {
        const g = boostHakariGamble(s.domain, actor, 1);
        if (g.jackpotHit) {
          sound.playJackpot();
          sceneCtrl.addTrauma(0.55, 6);
          pushCallout('777 JACKPOT! Infinite CE & Auto-RCT!', 2.4);
        }
      }

      if (isPlayer) {
        s.lastFrameInfo = `${skill.name} · Startup ${Math.round(skill.windup * 60)}f · Active ${Math.round(skill.active * 60)}f · CE ${cost}`;
        pushCallout(skill.name, 1.1);
        if (skill.key === '4' && actor.config.usesCe && actor.config.blackFlashAffinity > 0) {
          s.bfWindow = {
            active: true,
            elapsed: 0,
            windowStart: 0.2,
            windowEnd: 0.36,
            duration: 0.5,
          };
        }
      }

      const colorNum = parseInt(skill.color.replace('#', ''), 16);

      if (skill.kind === 'teleport') {
        sceneCtrl.spawnBurst(actor.x, actor.y + 1.2, actor.z, colorNum, 10, 7);
        if (skill.special === 'swap') {
          const oldX = actor.x;
          const oldZ = actor.z;
          actor.x = target.x;
          actor.z = target.z;
          target.x = oldX;
          target.z = oldZ;
          target.actionState = 'hitstun';
          target.actionTimer = 0.42;
          target.stunReason = 'stagger';
          pushCallout('BOOGIE WOOGIE SWAP!', 1.0);
        } else {
          const destX = clamp(target.x - dirX * 2.4, -ARENA_BOUND, ARENA_BOUND);
          const destZ = clamp(target.z - dirZ * 2.4, -ARENA_BOUND, ARENA_BOUND);
          actor.x = destX;
          actor.z = destZ;
        }
        if (isPlayer) {
          s.localYaw = Math.atan2(-(target.x - actor.x), -(target.z - actor.z));
          actor.facingAngle = yawToRigFacingAngle(s.localYaw);
        } else {
          actor.facingAngle = Math.atan2(target.x - actor.x, target.z - actor.z);
        }
        sceneCtrl.spawnBurst(actor.x, actor.y + 1.2, actor.z, colorNum, 12, 8);
      }

      if (skill.kind === 'projectile' || skill.kind === 'slash' || skill.kind === 'pull') {
        const speed = skill.kind === 'pull' ? 14 : 26;
        const sx = actor.x + aim3d.x * 1.4;
        const sy = Math.max(0.6, actor.y + 1.5 + aim3d.y * 1.4);
        const sz = actor.z + aim3d.z * 1.4;
        s.projectiles.push({
          owner: actor.slot,
          x: sx,
          y: sy,
          z: sz,
          vx: aim3d.x * speed,
          vy: aim3d.y * speed,
          vz: aim3d.z * speed,
          radius: skill.radius,
          life: skill.kind === 'pull' ? 1.5 : skill.range / speed,
          damage: skill.damage,
          knockback: skill.knockback,
          hitstop: skill.hitstop,
          bypassesInfinity: Boolean(skill.bypassesInfinity),
          guardBreak: Boolean(skill.guardBreak),
          destructionPower: skill.destructionPower,
          color: skill.color,
          isPull: skill.kind === 'pull',
          special: skill.special,
          verticalKnockback: skill.knockback >= 18 ? 4.2 : 0,
          hitTarget: false,
        });
        sceneCtrl.spawnVfxOrb(
          sx,
          sy,
          sz,
          aim3d.x * speed,
          aim3d.y * speed,
          aim3d.z * speed,
          colorNum,
          skill.kind === 'pull' ? 1.4 : 0.7,
          skill.id === 'gojo_purple' ? 4.5 : 1.8,
          skill.id === 'gojo_purple' ? 1.35 : 0.75,
        );
        return;
      }

      actor.vx = dirX * (skill.kind === 'melee' ? 14 : 6);
      actor.vz = dirZ * (skill.kind === 'melee' ? 14 : 6);
      const swing: ActiveSwing = {
        owner: actor.slot,
        damage: skill.damage,
        range: skill.range + 0.5,
        radius: skill.radius,
        knockback: skill.knockback,
        hitstop: skill.hitstop,
        bypassesInfinity: Boolean(skill.bypassesInfinity),
        guardBreak: Boolean(skill.guardBreak),
        destructionPower: skill.destructionPower,
        color: skill.color,
        isHeavy: true,
        isDivergent: skill.special === 'divergent' || skill.id === 'yuji_divergent',
        special: skill.special,
        verticalKnockback: skill.knockback >= 18 ? 4.2 : 0,
        hasHit: false,
      };
      if (isPlayer) s.swings.player = swing;
      else s.swings.opponent = swing;
    };

    const triggerSoloAwakening = (actor: FighterState) => {
      if (actor.awakeningGauge < 100 || actor.isAwakened) return;
      actor.awakeningGauge = 0;
      actor.isAwakened = true;
      actor.awakeningTimer = 22.0;
      actor.ce = actor.maxCe;
      actor.hp = Math.min(actor.maxHp, actor.hp + actor.maxHp * 0.12);
      actor.cooldowns = { '1': 0, '2': 0, '3': 0, '4': 0 };
      sound.playAwakening();
      sceneCtrl.triggerAwakeningSequence(
        actor.x,
        actor.y,
        actor.z,
        actor.config.primaryColor,
        actor.config.accentColor,
      );
      pushCallout(`${actor.config.name}: ${actor.config.awakeningName} — ULTIMATE MOVESET!`, 2.4);
    };

    const triggerSoloFinisher = (actor: FighterState, target: FighterState) => {
      if (s.mode === 'training' || s.soloFinisher) return;
      const dist = Math.hypot(target.x - actor.x, target.z - actor.z);
      if (target.hp <= 0 || target.hp > target.maxHp * 0.28 || dist > 14.5) {
        pushCallout('Finisher Ready at <= 28% Target HP within 14m!', 1.2);
        return;
      }
      const fin = actor.config.finisher;
      actor.invulnTimer = fin.duration;
      actor.actionState = 'windup';
      actor.actionTimer = fin.duration * 0.65;
      actor.currentMoveName = fin.name;
      target.actionState = 'hitstun';
      target.actionTimer = fin.duration;
      target.stunReason = 'soul_shock';
      const dx = target.x - actor.x;
      const dz = target.z - actor.z;
      const d = Math.hypot(dx, dz) || 1;
      actor.x = clamp(target.x - (dx / d) * 2.8, -ARENA_BOUND, ARENA_BOUND);
      actor.z = clamp(target.z - (dz / d) * 2.8, -ARENA_BOUND, ARENA_BOUND);
      s.localYaw = Math.atan2(-(target.x - actor.x), -(target.z - actor.z));
      actor.facingAngle = yawToRigFacingAngle(s.localYaw);
      s.soloFinisher = {
        timer: fin.duration * 0.82,
        damage: fin.damage,
        color: fin.color,
        name: fin.name,
      };
      s.finisherBanner = {
        name: fin.name,
        subtitle: fin.subtitle,
        color: fin.color,
        accentColor: fin.accentColor,
      };
      s.finisherBannerTimer = fin.duration;
      sound.playFinisher(fin.style);
      sceneCtrl.triggerFinisherCinematic({
        attackerId: 'local',
        targetId: 'opponent',
        style: fin.style,
        color: fin.color,
        accentColor: fin.accentColor,
        duration: fin.duration,
      });
    };

    const triggerSoloDomain = (caster: FighterState, foe: FighterState) => {
      const res = activateDomainOrSignature(caster, foe, s.domain);
      if (res.activated === 'failed') {
        if (caster.slot === 'player') pushCallout(res.message, 1.0);
        return;
      }
      sound.playDomainExpansion();
      sceneCtrl.addTrauma(0.65, 7);
      pushCallout(res.message, 2.2);

      if (s.domain.active && !s.domain.clashActive) {
        sceneCtrl.setDomainVisual(
          true,
          s.domain.color,
          s.domain.isOpenBarrier,
          s.domain.centerX,
          s.domain.centerZ,
          s.domain.ownerCharacterId,
          s.domain.radius,
        );
      }
    };

    const triggerSoloDomain02 = (caster: FighterState, foe: FighterState) => {
      const check = canUseDomain02(caster);
      if (!check.ok) {
        pushCallout(check.reason ?? '0.2s Domain Unavailable', 1.0);
        return;
      }
      caster.domainGauge = Math.max(0, caster.domainGauge - 55);
      caster.domain02Cooldown = 14.0;
      caster.invulnTimer = Math.max(caster.invulnTimer, 0.4);
      sound.playDomainExpansion();
      sceneCtrl.addTrauma(0.6, 6);
      sceneCtrl.spawnVfxOrb(
        caster.x,
        caster.y + 1.3,
        caster.z,
        0,
        0,
        0,
        parseInt(caster.config.domainColor.replace('#', ''), 16) || 0x38bdf8,
        0.45,
        22,
        1.5,
      );

      const dist = Math.hypot(foe.x - caster.x, foe.z - caster.z);
      if (dist <= 15.5 && foe.hp > 0) {
        if (foe.simpleDomainTimer > 0 || !foe.config.usesCe) {
          pushCallout('0.2s Domain Blocked by Simple Domain!', 1.4);
        } else {
          const isGojo = caster.config.id === 'gojo';
          const outcome = calculateHitOutcome({
            attacker: caster,
            defender: foe,
            baseDamage: isGojo ? 78 : 92,
            knockback: isGojo ? 4 : 6,
            hitstop: 0.05,
            bypassesInfinity: true,
            guardBreak: !isGojo,
            isSureHit: true,
            stunReasonOverride: isGojo ? 'unlimited_void' : 'soul_shock',
            stunDurationOverride: isGojo ? 2.3 : 1.45,
          });
          applyHitOutcome(caster, foe, outcome);
          pushCallout(
            isGojo ? '0.2-SECOND UNLIMITED VOID!' : '0.2-SECOND SELF-EMBODIMENT OF PERFECTION!',
            2.2,
          );
        }
      } else {
        pushCallout('0.2-Second Domain Burst!', 1.3);
      }
    };

    const triggerSoloMegumiSummon = (caster: FighterState, foe: FighterState, summonIndex: number) => {
      const inDom = s.domain.active && s.domain.ownerSlot === caster.slot;
      const check = canUseMegumiSummon(caster, summonIndex, inDom);
      if (!check.ok) {
        pushCallout(check.reason ?? 'Ten Shadows Cooldown', 1.0);
        return;
      }
      const summon = check.summon;
      const cost = inDom ? Math.round(summon.ceCost * 0.55) : summon.ceCost;
      caster.ce = Math.max(0, caster.ce - cost);
      caster.megumiSummonCooldown = inDom ? 2.6 : 4.2;
      caster.actionState = 'windup';
      caster.actionTimer = 0.22;
      caster.currentMoveName = summon.name;
      if (summon.id === 'rabbit_escape') {
        caster.invulnTimer = Math.max(caster.invulnTimer, 0.75);
      }

      const foeDist = Math.hypot(foe.x - caster.x, foe.z - caster.z);
      const flatAim = getFpsForwardVector(s.localYaw, 0);
      const tx = foeDist <= 16 ? foe.x : clamp(caster.x + flatAim.x * 8.5, -ARENA_BOUND, ARENA_BOUND);
      const tz = foeDist <= 16 ? foe.z : clamp(caster.z + flatAim.z * 8.5, -ARENA_BOUND, ARENA_BOUND);

      sceneCtrl.spawnOverheadShikigami(summon.id, tx, 0, tz, summon.color);
      sound.playTechnique(summon.color);
      pushCallout(`${summon.name}!`, 1.5);

      if (Math.hypot(foe.x - tx, foe.z - tz) <= summon.radius && foe.hp > 0) {
        const outcome = calculateHitOutcome({
          attacker: caster,
          defender: foe,
          baseDamage: summon.damage,
          knockback: summon.id === 'max_elephant' ? 16 : 9,
          hitstop: 0.04,
          guardBreak: summon.guardBreak,
          stunReasonOverride: summon.stun,
          stunDurationOverride: summon.stunDuration,
        });
        applyHitOutcome(caster, foe, outcome);
        sceneCtrl.spawnBurst(
          foe.x,
          foe.y + 1.3,
          foe.z,
          parseInt(summon.color.replace('#', ''), 16) || 0x38bdf8,
          14,
          9,
        );
        sceneCtrl.addTrauma(0.32, 3);
      }
    };

    // Pointer Lock & FPS Mouse Look Listeners
    const onPointerLockChange = () => {
      const locked = document.pointerLockElement === sceneCtrl.getDomElement();
      setIsPointerLocked(locked);
    };

    const onMouseMove = (e: MouseEvent) => {
      const state = simRef.current;
      const worldModalOpen =
        state.worldDossierOpen ||
        state.worldJournalOpen ||
        state.worldSocietyOpen ||
        state.worldDialogueOpen;
      if (state.screen !== 'playing' || state.settingsOpen || state.codexOpen || worldModalOpen) return;
      const locked = document.pointerLockElement === sceneCtrl.getDomElement();
      // Support both Pointer Lock (primary) and fallback drag-look if pointer lock unavailable
      if (!locked && (e.buttons & 1) === 0 && (e.buttons & 2) === 0) return;

      const sens = 0.0022 * state.settings.mouseSensitivity;
      const ySign = state.settings.invertY ? -1 : 1;
      state.localYaw -= e.movementX * sens;
      state.localPitch = clamp(state.localPitch - e.movementY * sens * ySign, -1.35, 1.35);
    };

    const sendMpAction = (action: CombatActionType) => {
      mpClientRef.current?.send({
        type: 'match:action',
        action,
        summonIndex: simRef.current.megumiSummonIndex,
        yaw: simRef.current.localYaw,
        pitch: simRef.current.localPitch,
      });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      const state = simRef.current;

      // Never intercept typing inside text inputs
      const targetTag = (e.target as HTMLElement)?.tagName;
      if (targetTag === 'INPUT' || targetTag === 'TEXTAREA' || targetTag === 'SELECT') return;

      if (state.codexOpen) {
        if (code === 'Escape') setCodexOpen(false);
        return;
      }
      if (state.settingsOpen) {
        if (code === 'Escape') setSettingsOpen(false);
        return;
      }

      if (code === 'KeyM' && state.screen === 'playing') {
        handleToggleMute();
        return;
      }
      if (code === 'Tab' && state.isOpenWorld && state.screen === 'playing') {
        e.preventDefault();
        setWorldJournalOpen(false);
        setWorldSocietyOpen(false);
        setWorldDossierOpen((prev) => !prev);
        return;
      }
      if (code === 'KeyJ' && state.isOpenWorld && state.screen === 'playing' && !state.worldDialogueOpen) {
        e.preventDefault();
        setWorldDossierOpen(false);
        setWorldSocietyOpen(false);
        setWorldJournalOpen((prev) => !prev);
        return;
      }
      if (code === 'KeyO' && state.isOpenWorld && state.screen === 'playing' && !state.worldDialogueOpen) {
        e.preventDefault();
        setWorldDossierOpen(false);
        setWorldJournalOpen(false);
        setWorldSocietyOpen((prev) => !prev);
        return;
      }
      if (code === 'KeyP' || code === 'Escape') {
        if (state.worldDialogueOpen) {
          e.preventDefault();
          mpClientRef.current?.sendNpcClose();
          setWorldDialogue(null);
          return;
        }
        if (state.worldSocietyOpen) {
          e.preventDefault();
          setWorldSocietyOpen(false);
          return;
        }
        if (state.worldJournalOpen) {
          e.preventDefault();
          setWorldJournalOpen(false);
          return;
        }
        if (state.worldDossierOpen) {
          e.preventDefault();
          setWorldDossierOpen(false);
          return;
        }
        if (state.screen === 'playing' || state.screen === 'paused') {
          e.preventDefault();
          handlePauseToggle();
          return;
        }
      }
      if (code === 'KeyR' && state.screen === 'playing' && !state.isMultiplayer && !state.isOpenWorld) {
        const nextOpp = state.mode === 'versus' ? pickRandomOpponent(state.playerId) : state.opponentId;
        if (state.mode === 'versus') setSelectedOpponent(nextOpp);
        resetSoloMatchState('playing', state.playerId, nextOpp, state.mode);
        return;
      }

      const worldModalOpen =
        state.worldDossierOpen ||
        state.worldJournalOpen ||
        state.worldSocietyOpen ||
        state.worldDialogueOpen;
      if (state.screen !== 'playing' || worldModalOpen) return;

      if (code === 'Space') e.preventDefault();

      if (!state.keys.has(code)) {
        state.justPressed.add(code);
        if (state.isOpenWorld) {
          if (code === 'KeyE') {
            triggerOpenWorldInteract();
          }
          state.keys.add(code);
          return;
        }
        const activeCharId = state.isMultiplayer
          ? state.mpSnapshot?.fighters.find((f) => f.id === state.localPlayerId)?.characterId
          : state.player.config.id;
        if (code === 'KeyV' && activeCharId === 'megumi') {
          state.megumiWheelOpen = true;
          syncHudNow();
        }
        if (state.isMultiplayer) {
          if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyQ') sendMpAction('dash');
          else if (code === 'KeyF') sendMpAction('awaken');
          else if (code === 'KeyX') sendMpAction('finisher');
          else if (code === 'KeyG') sendMpAction('domain');
          else if (code === 'KeyT') sendMpAction('domain_02s');
          else if (code === 'KeyC') sendMpAction('simple_domain');
          else if (code === 'Digit1') sendMpAction('skill1');
          else if (code === 'Digit2') sendMpAction('skill2');
          else if (code === 'Digit3') sendMpAction('skill3');
          else if (code === 'Digit4') sendMpAction('skill4');
          else if (code === 'KeyJ') {
            sendMpAction('black_flash_attempt');
            sendMpAction('light');
          } else if (code === 'KeyK') {
            sendMpAction('black_flash_attempt');
            sendMpAction('heavy');
          }
        }
      }
      state.keys.add(code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const state = simRef.current;
      state.keys.delete(e.code);
      if (e.code === 'KeyV' && state.megumiWheelOpen) {
        state.megumiWheelOpen = false;
        if (state.screen === 'playing') {
          if (state.isMultiplayer) {
            sendMpAction('megumi_summon');
          } else {
            state.mobileActions.push('megumi_summon');
          }
        }
        syncHudNow();
      }
    };

    const onWheel = (e: WheelEvent) => {
      const state = simRef.current;
      if (state.screen !== 'playing' || !state.megumiWheelOpen) return;
      const dir = e.deltaY >= 0 ? 1 : -1;
      state.megumiSummonIndex =
        (state.megumiSummonIndex + dir + MEGUMI_SUMMONS.length) % MEGUMI_SUMMONS.length;
      syncHudNow();
    };

    const onMouseDown = (e: MouseEvent) => {
      const state = simRef.current;
      const worldModalOpen =
        state.worldDossierOpen ||
        state.worldJournalOpen ||
        state.worldSocietyOpen ||
        state.worldDialogueOpen;
      if (state.screen !== 'playing' || state.settingsOpen || state.codexOpen || worldModalOpen) return;
      if ((e.target as HTMLElement)?.closest('button')) return;
      sound.unlock();

      // Request Pointer Lock on arena click
      const canvasEl = sceneCtrl.getDomElement();
      if (document.pointerLockElement !== canvasEl) {
        requestCanvasPointerLock();
      }

      if (state.isOpenWorld) return;

      if (e.button === 0) {
        state.justPressed.add('MouseLeft');
        if (state.isMultiplayer) {
          sendMpAction('black_flash_attempt');
          sendMpAction('light');
        }
      }
      if (e.button === 2) {
        state.justPressed.add('MouseRight');
        if (state.isMultiplayer) {
          sendMpAction('black_flash_attempt');
          sendMpAction('heavy');
        }
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      if (simRef.current.screen === 'playing') e.preventDefault();
    };

    const clearInputs = () => {
      simRef.current.keys.clear();
      simRef.current.justPressed.clear();
      simRef.current.megumiWheelOpen = false;
      simRef.current.mobileMove = { forward: 0, right: 0, guard: false };
    };

    document.addEventListener('pointerlockchange', onPointerLockChange);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', clearInputs);

    let lastTime = performance.now();
    let hudAccum = 0;

    const stepSoloFighterPhysics = (f: FighterState, jumpReq: boolean, dt: number) => {
      if (f.actionTimer > 0) {
        f.actionTimer -= dt;
        if (f.actionTimer <= 0) {
          if (f.actionState === 'windup') {
            f.actionState = 'active';
            f.actionTimer = 0.16;
          } else if (f.actionState === 'active') {
            f.actionState = 'recovery';
            f.actionTimer = 0.16;
          } else if (f.actionState !== 'ko') {
            f.actionState = 'idle';
            f.actionTimer = 0;
            f.stunReason = 'none';
          }
        }
      }

      if (f.delayedHitTimer > 0) {
        f.delayedHitTimer -= dt;
        if (f.delayedHitTimer <= 0 && f.hp > 0) {
          f.hp = Math.max(0, f.hp - f.delayedHitDamage);
          f.hitFlashTimer = 0.08;
          sound.playHeavyHit();
          sceneCtrl.spawnBurst(f.x, f.y + 1.3, f.z, 0x38bdf8, 12, 8);
          pushCallout('Divergent Impact!', 0.9);
          if (f.hp <= 0) {
            f.actionState = 'ko';
            f.actionTimer = 0.6;
            f.stunReason = 'none';
          }
        }
      }

      integrateJumpPhysics(f, jumpReq, dt);
      f.x += f.vx * dt;
      f.z += f.vz * dt;
      const damp = Math.exp(-10 * dt);
      f.vx *= damp;
      f.vz *= damp;
      clampFighterToDomainBarrier(f, s.domain);
      f.x = clamp(f.x, -ARENA_BOUND, ARENA_BOUND);
      f.z = clamp(f.z, -ARENA_BOUND, ARENA_BOUND);
    };

    const tick = () => {
      const now = performance.now();
      const rawDt = Math.max(0.001, (now - lastTime) / 1000);
      lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      const st = simRef.current;
      st.elapsedTotal += dt;
      if (st.calloutTimer > 0) {
        st.calloutTimer -= dt;
        if (st.calloutTimer <= 0) st.calloutText = null;
      }
      if (st.finisherBannerTimer > 0) {
        st.finisherBannerTimer -= dt;
        if (st.finisherBannerTimer <= 0) st.finisherBanner = null;
      }
      if (st.hitmarkerTimer > 0) {
        st.hitmarkerTimer = Math.max(0, st.hitmarkerTimer - dt);
      }

      // Keyboard fallback look (Arrow keys) for non-pointer-lock environments
      const worldModalOpen =
        st.worldDossierOpen ||
        st.worldJournalOpen ||
        st.worldSocietyOpen ||
        st.worldDialogueOpen;
      if (st.screen === 'playing' && !st.settingsOpen && !st.codexOpen && !worldModalOpen) {
        const turnSpd = 2.4 * st.settings.mouseSensitivity;
        if (st.keys.has('ArrowLeft')) st.localYaw += turnSpd * dt;
        if (st.keys.has('ArrowRight')) st.localYaw -= turnSpd * dt;
        if (st.keys.has('ArrowUp')) st.localPitch = clamp(st.localPitch + turnSpd * 0.6 * dt, -1.35, 1.35);
        if (st.keys.has('ArrowDown')) st.localPitch = clamp(st.localPitch - turnSpd * 0.6 * dt, -1.35, 1.35);
      }

      if (st.worldNoticeTimer > 0) {
        st.worldNoticeTimer -= dt;
        if (st.worldNoticeTimer <= 0) {
          setWorldNotice(null);
        }
      }

      if (st.phase === 'menu') {
        st.player.facingAngle = Math.atan2(st.opponent.x - st.player.x, st.opponent.z - st.player.z);
        st.opponent.facingAngle = Math.atan2(st.player.x - st.opponent.x, st.player.z - st.opponent.z);
      } else if (st.phase === 'playing') {
        if (st.isOpenWorld) {
          // Decrement interactable cooldown timers smoothly
          for (const k of Object.keys(st.worldCooldowns)) {
            if (st.worldCooldowns[k] > 0) {
              st.worldCooldowns[k] = Math.max(0, st.worldCooldowns[k] - dt);
            }
          }
          if (st.worldDashTimer > 0) st.worldDashTimer = Math.max(0, st.worldDashTimer - dt);
          if (st.worldDashCooldown > 0) st.worldDashCooldown = Math.max(0, st.worldDashCooldown - dt);

          const queuedOw = st.mobileActions.splice(0);
          const mobileJump = queuedOw.includes('jump');
          const mobileDash = queuedOw.includes('dash');

          const allowMove = !worldModalOpen && !st.settingsOpen && !st.codexOpen;
          const keyFwd = allowMove ? (st.keys.has('KeyW') ? 1 : 0) - (st.keys.has('KeyS') ? 1 : 0) : 0;
          const keyRgt = allowMove ? (st.keys.has('KeyD') ? 1 : 0) - (st.keys.has('KeyA') ? 1 : 0) : 0;
          const fwdIn = allowMove && Math.abs(st.mobileMove.forward) > 0.05 ? st.mobileMove.forward : keyFwd;
          const rgtIn = allowMove && Math.abs(st.mobileMove.right) > 0.05 ? st.mobileMove.right : keyRgt;
          const mv = getFpsMoveVector(st.localYaw, fwdIn, rgtIn);

          const dashReq =
            allowMove &&
            (st.justPressed.has('ShiftLeft') ||
              st.justPressed.has('ShiftRight') ||
              st.justPressed.has('KeyQ') ||
              mobileDash);
          if (dashReq && st.worldDashCooldown <= 0.02) {
            st.worldDashTimer = 0.24;
            st.worldDashCooldown = 0.85;
          }

          const jumpReq =
            allowMove && (st.justPressed.has('Space') || st.keys.has('Space') || mobileJump);
          if (jumpReq && st.worldGrounded) {
            st.worldLocalVy = OPEN_WORLD_JUMP_VELOCITY;
            st.worldGrounded = false;
          }

          const baseSpd = 9.2 + ((st.worldProfile?.attributes.agility ?? 10) - 10) * 0.06;
          const speedMult = st.worldDashTimer > 0 ? 1.8 : 1.0;
          if (mv.x !== 0 || mv.z !== 0) {
            st.worldLocalX += mv.x * baseSpd * speedMult * dt;
            st.worldLocalZ += mv.z * baseSpd * speedMult * dt;
            st.worldIsMoving = true;
            st.worldProfileDirty = true;
          } else if (st.worldDashTimer > 0) {
            const aim = getFpsForwardVector(st.localYaw, 0);
            st.worldLocalX += aim.x * baseSpd * speedMult * dt;
            st.worldLocalZ += aim.z * baseSpd * speedMult * dt;
            st.worldIsMoving = true;
            st.worldProfileDirty = true;
          } else {
            st.worldIsMoving = false;
          }

          st.worldLocalX = clamp(st.worldLocalX, -OPEN_WORLD_HALF_SIZE, OPEN_WORLD_HALF_SIZE);
          st.worldLocalZ = clamp(st.worldLocalZ, -OPEN_WORLD_HALF_SIZE, OPEN_WORLD_HALF_SIZE);
          const resolved = resolveOpenWorldCollisions(
            st.worldLocalX,
            st.worldLocalY,
            st.worldLocalZ,
            0.55,
          );
          st.worldLocalX = resolved.x;
          st.worldLocalZ = resolved.z;

          const groundY = getOpenWorldGroundHeight(st.worldLocalX, st.worldLocalZ);
          st.worldLocalVy -= OPEN_WORLD_GRAVITY * dt;
          st.worldLocalY += st.worldLocalVy * dt;
          if (st.worldLocalY <= groundY) {
            st.worldLocalY = groundY;
            st.worldLocalVy = 0;
            st.worldGrounded = true;
          } else {
            st.worldGrounded = false;
          }

          st.player.x = st.worldLocalX;
          st.player.y = st.worldLocalY;
          st.player.z = st.worldLocalZ;
          st.player.facingAngle = yawToRigFacingAngle(st.localYaw);
          st.player.actionState =
            st.worldDashTimer > 0 ? 'dash' : st.worldIsMoving ? 'move' : 'idle';

          // Send Open World movement input to server at ~25Hz
          st.netInputAccum += dt;
          if (st.netInputAccum >= 0.04 || dashReq || mobileJump) {
            st.netInputAccum = 0;
            st.inputSeq += 1;
            mpClientRef.current?.sendOpenWorldInput({
              seq: st.inputSeq,
              forward: fwdIn,
              right: rgtIn,
              yaw: st.localYaw,
              pitch: st.localPitch,
              jump: jumpReq,
              dash: dashReq,
            });
          }

          const nearby = sceneCtrl.updateOpenWorldRegion({
            elapsed: st.elapsedTotal,
            dt,
            playerX: st.worldLocalX,
            playerZ: st.worldLocalZ,
            cooldowns: st.worldCooldowns,
            worldSim: st.worldSim,
            journal: st.worldJournal,
          });
          st.worldNearbyTarget = nearby;
          const nearbyKey = nearby
            ? `${nearby.targetType}:${nearby.id}:${nearby.actionLabel}:${nearby.targetType === 'anomaly' ? nearby.integrity : ''}`
            : '';
          if (nearbyKey !== st.worldNearbyKey) {
            st.worldNearbyKey = nearbyKey;
            st.worldNearbyId = nearby?.id ?? null;
            setWorldNearby(nearby);
          }

          // Decrement training / sim-time UI cooldowns smoothly
          let anyCd = st.worldAdvanceCooldown > 0;
          if (st.worldAdvanceCooldown > 0) {
            st.worldAdvanceCooldown = Math.max(0, st.worldAdvanceCooldown - dt);
          }
          for (const k of Object.keys(st.worldTrainCooldowns)) {
            if (st.worldTrainCooldowns[k] > 0) {
              anyCd = true;
              st.worldTrainCooldowns[k] = Math.max(0, st.worldTrainCooldowns[k] - dt);
            }
          }
          if (anyCd) {
            st.worldCooldownUiAccum += dt;
            if (st.worldCooldownUiAccum >= 0.45) {
              st.worldCooldownUiAccum = 0;
              setWorldAdvanceCooldown(st.worldAdvanceCooldown);
              setWorldTrainCooldowns({ ...st.worldTrainCooldowns });
            }
          }

          // Periodic Firestore save for authenticated open-world explorers
          st.worldPersistAccum += dt;
          if (st.worldPersistAccum >= 12.0) {
            st.worldPersistAccum = 0;
            if (st.worldAuthVerified) {
              if (st.worldProfileDirty) flushOpenWorldProfileSave();
              if (st.worldJournalDirty) flushOpenWorldJournalSave();
              if (st.worldSocietyDirty) flushOpenWorldSocietySave();
            }
          }
        } else if (st.isMultiplayer) {
          // Process queued mobile touch actions immediately on server
          let mobileJump = false;
          while (st.mobileActions.length > 0) {
            const act = st.mobileActions.shift()!;
            if (act === 'jump') {
              mobileJump = true;
            } else {
              if (act === 'light' || act === 'heavy') sendMpAction('black_flash_attempt');
              sendMpAction(act);
            }
          }
          // Send FPS movement + look inputs to authoritative server at ~25Hz
          st.netInputAccum += dt;
          if (st.netInputAccum >= 0.04 || mobileJump) {
            st.netInputAccum = 0;
            const keyFwd = (st.keys.has('KeyW') ? 1 : 0) - (st.keys.has('KeyS') ? 1 : 0);
            const keyRgt = (st.keys.has('KeyD') ? 1 : 0) - (st.keys.has('KeyA') ? 1 : 0);
            const fwd = Math.abs(st.mobileMove.forward) > 0.05 ? st.mobileMove.forward : keyFwd;
            const rgt = Math.abs(st.mobileMove.right) > 0.05 ? st.mobileMove.right : keyRgt;
            const jump = st.justPressed.has('Space') || st.keys.has('Space') || mobileJump;
            const guard = st.keys.has('KeyE') || st.keys.has('KeyL') || st.mobileMove.guard;
            st.inputSeq += 1;
            mpClientRef.current?.send({
              type: 'match:input',
              seq: st.inputSeq,
              forward: fwd,
              right: rgt,
              yaw: st.localYaw,
              pitch: st.localPitch,
              jump,
              guard,
            });
          }
        } else {
          // Solo / Training simulation loop (First-Person)
          if (st.hitstopTimer > 0) {
            st.hitstopTimer = Math.max(0, st.hitstopTimer - dt);
          } else {
            st.matchTime += dt;
            stepFighterResources(st.player, dt);
            stepFighterResources(st.opponent, dt);

            if (st.bfWindow.active) {
              st.bfWindow.elapsed += dt;
              if (
                st.justPressed.has('KeyJ') ||
                st.justPressed.has('KeyK') ||
                st.justPressed.has('MouseLeft') ||
                st.justPressed.has('MouseRight')
              ) {
                if (evaluateBlackFlashWindow(st.bfWindow, st.player)) {
                  st.pendingBlackFlashTrigger = true;
                }
              }
              if (st.bfWindow.elapsed >= st.bfWindow.duration) {
                st.bfWindow.active = false;
              }
            }

            if (st.domain.clashActive) {
              const clashOutcome = resolveDomainClashPulse(st.domain, st.player, st.opponent, 0, dt);
              if (clashOutcome === 'player_won') {
                if (st.player.config.id === 'hakari') {
                  sound.playJackpot();
                  sceneCtrl.addTrauma(0.6, 6);
                  pushCallout('CLASH VICTORY — INSTANT 777 JACKPOT!', 2.6);
                } else {
                  pushCallout(`${st.player.config.name} Wins Domain Clash!`, 2.0);
                }
                sceneCtrl.setDomainVisual(
                  true,
                  st.domain.color,
                  st.domain.isOpenBarrier,
                  st.domain.centerX,
                  st.domain.centerZ,
                  st.domain.ownerCharacterId,
                  st.domain.radius,
                );
              } else if (clashOutcome === 'opponent_won') {
                if (st.opponent.config.id === 'hakari') {
                  sound.playJackpot();
                  sceneCtrl.addTrauma(0.6, 6);
                  pushCallout(`${st.opponent.config.name}: INSTANT 777 JACKPOT!`, 2.6);
                } else {
                  pushCallout(`${st.opponent.config.name} Overwhelms Domain!`, 2.0);
                }
                sceneCtrl.setDomainVisual(
                  true,
                  st.domain.color,
                  st.domain.isOpenBarrier,
                  st.domain.centerX,
                  st.domain.centerZ,
                  st.domain.ownerCharacterId,
                  st.domain.radius,
                );
              } else if (clashOutcome === 'draw') {
                pushCallout('Both Domains Shattered — Burnout!', 2.0);
                sceneCtrl.setDomainVisual(false, '#38bdf8', false, 0, 0, null, DOMAIN_CLOSED_RADIUS);
              }
            } else if (st.domain.active) {
              st.domain.remainingTimer -= dt;
              const owner = st.domain.ownerSlot === 'player' ? st.player : st.opponent;
              const victim = st.domain.ownerSlot === 'player' ? st.opponent : st.player;
              const victimId = owner.slot === 'player' ? 'opponent' : 'local';

              if (st.domain.ownerCharacterId === 'hakari') {
                const gamble = stepHakariDomainGamble(st.domain, owner, dt);
                if (gamble.jackpotHit) {
                  sound.playJackpot();
                  sceneCtrl.addTrauma(0.55, 6);
                  pushCallout('777 JACKPOT! Infinite CE & Auto-RCT!', 2.4);
                } else if (gamble.stageChanged) {
                  pushCallout(st.domain.gambleStageLabel, 1.3);
                }
              }

              // Dagon 3D aquatic shikigami swarming inside Horizon of the Captivating Skandha
              stepDagonDomainCreatures(
                st.domain,
                owner,
                [{ id: victimId, fighter: victim }],
                dt,
                st.nextCreatureId,
              );
              sceneCtrl.syncDomainCreatures(st.domain.creatures);

              // Mahito telegraphed Idle Transfiguration lethal strike
              const tele = stepMahitoDomainTelegraph(
                st.domain,
                owner,
                [{ id: victimId, fighter: victim }],
                dt,
              );
              sceneCtrl.setMahitoTelegraph(
                st.domain.mahitoTelegraphTimer > 0,
                victim.x,
                victim.z,
                st.elapsedTotal,
              );
              if (tele.started) {
                pushCallout('SOUL TRANSFIGURATION INCOMING — GUARD OR DASH!', 1.2);
              } else if (tele.executed) {
                sound.playHeavyHit();
                sceneCtrl.spawnBurst(victim.x, victim.y + 1.4, victim.z, 0xc026d3, 24, 13);
                sceneCtrl.addTrauma(0.65, 8);
                pushCallout('IDLE TRANSFIGURATION: SOUL EXECUTED!', 2.0);
              } else if (tele.evaded) {
                pushCallout('Idle Transfiguration Evaded!', 1.1);
              } else if (tele.blocked) {
                sound.playGuard(false);
                pushCallout('Guarded Soul Crush!', 1.1);
              }

              st.domain.tickAccum += dt;
              if (st.domain.tickAccum >= 0.65) {
                st.domain.tickAccum = 0;
                const sureHit = applyDomainSureHitTick(owner, victim, st.domain);
                if (sureHit.hitApplied) {
                  sceneCtrl.spawnBurst(
                    victim.x,
                    victim.y + 1.5,
                    victim.z,
                    parseInt(st.domain.color.replace('#', ''), 16),
                    9,
                    7,
                  );
                }
                if (sureHit.structureDamage > 0) {
                  damageNearbyStructures(victim.x, victim.z, 13, sureHit.structureDamage);
                }
                if (sureHit.statusNote) {
                  pushCallout(sureHit.statusNote, 1.25);
                }
              }
              if (st.domain.remainingTimer <= 0) {
                owner.isBurnout = true;
                owner.burnoutTimer = 5.5;
                st.domain.active = false;
                st.domain.ownerSlot = null;
                st.domain.ownerCharacterId = null;
                st.domain.gamblePhase = 'inactive';
                st.domain.creatures = [];
                st.domain.mahitoTelegraphTimer = 0;
                st.domain.mahitoTelegraphTargetId = null;
                sceneCtrl.syncDomainCreatures([]);
                sceneCtrl.setMahitoTelegraph(false, 0, 0, st.elapsedTotal);
                sceneCtrl.setDomainVisual(false, '#38bdf8', false, 0, 0, null, DOMAIN_CLOSED_RADIUS);
                pushCallout('Domain Collapsed — Technique Burnout', 1.6);
              }
            } else {
              if (st.domain.creatures.length > 0) st.domain.creatures = [];
              sceneCtrl.syncDomainCreatures([]);
              sceneCtrl.setMahitoTelegraph(false, 0, 0, st.elapsedTotal);
            }

            // Solo Cinematic Finisher Climax
            if (st.soloFinisher) {
              st.soloFinisher.timer -= dt;
              if (st.soloFinisher.timer <= 0) {
                const fin = st.soloFinisher;
                st.soloFinisher = null;
                const outcome = calculateHitOutcome({
                  attacker: st.player,
                  defender: st.opponent,
                  baseDamage: fin.damage,
                  knockback: 26,
                  hitstop: 0,
                  bypassesInfinity: true,
                  guardBreak: true,
                  isSureHit: true,
                  stunReasonOverride: 'soul_shock',
                  stunDurationOverride: 0.75,
                  verticalKnockback: 7,
                });
                applyHitOutcome(st.player, st.opponent, outcome);
                const dx = st.opponent.x - st.player.x;
                const dz = st.opponent.z - st.player.z;
                const d = Math.hypot(dx, dz) || 1;
                st.opponent.vx = (dx / d) * 24;
                st.opponent.vz = (dz / d) * 24;
                st.opponent.vy = 6.5;
                sound.playHeavyHit();
                sceneCtrl.spawnBurst(
                  st.opponent.x,
                  st.opponent.y + 1.4,
                  st.opponent.z,
                  parseInt(fin.color.replace('#', ''), 16) || 0x38bdf8,
                  26,
                  14,
                );
                sceneCtrl.addTrauma(0.6, 8);
              }
            }

            // Local First-Person Player Input
            const p = st.player;
            let jumpReq = false;
            const queuedActions = st.mobileActions.splice(0);
            const hasMobileAct = (a: CombatActionType | 'jump') => queuedActions.includes(a);
            if (p.actionState !== 'ko' && p.actionState !== 'hitstun' && !st.soloFinisher) {
              const guarding = st.keys.has('KeyL') || st.keys.has('KeyE') || st.mobileMove.guard;
              if (
                guarding &&
                (p.actionState === 'idle' || p.actionState === 'move' || p.actionState === 'guard' || canCancelRecovery(p))
              ) {
                if (p.actionState !== 'guard') p.perfectGuardWindow = 0.22;
                p.actionState = 'guard';
              } else if (p.actionState === 'guard' && !guarding) {
                p.actionState = 'idle';
              }

              p.facingAngle = yawToRigFacingAngle(st.localYaw);
              jumpReq = st.justPressed.has('Space') || hasMobileAct('jump');

              if (p.actionState === 'idle' || p.actionState === 'move' || canCancelRecovery(p)) {
                const keyFwd = (st.keys.has('KeyW') ? 1 : 0) - (st.keys.has('KeyS') ? 1 : 0);
                const keyRgt = (st.keys.has('KeyD') ? 1 : 0) - (st.keys.has('KeyA') ? 1 : 0);
                const fwdIn = Math.abs(st.mobileMove.forward) > 0.05 ? st.mobileMove.forward : keyFwd;
                const rgtIn = Math.abs(st.mobileMove.right) > 0.05 ? st.mobileMove.right : keyRgt;
                const mv = getFpsMoveVector(st.localYaw, fwdIn, rgtIn);
                if (p.actionState !== 'recovery') {
                  if (mv.x !== 0 || mv.z !== 0) {
                    const spd =
                      p.config.moveSpeed *
                      (p.isAwakened ? 1.15 : 1.0) *
                      (p.blackFlashZoneTimer > 0 ? 1.12 : 1.0) *
                      (p.slowTimer > 0 ? 0.58 : 1.0);
                    p.x += mv.x * spd * dt;
                    p.z += mv.z * spd * dt;
                    p.actionState = 'move';
                  } else {
                    p.actionState = 'idle';
                  }
                }

                if (
                  st.justPressed.has('ShiftLeft') ||
                  st.justPressed.has('ShiftRight') ||
                  st.justPressed.has('KeyQ') ||
                  hasMobileAct('dash')
                ) {
                  const fwd = getFpsForwardVector(st.localYaw, 0);
                  const dx = mv.x !== 0 || mv.z !== 0 ? mv.x : fwd.x;
                  const dz = mv.x !== 0 || mv.z !== 0 ? mv.z : fwd.z;
                  p.vx = dx * p.config.dashSpeed;
                  p.vz = dz * p.config.dashSpeed;
                  p.actionState = 'dash';
                  p.actionTimer = 0.2;
                  p.invulnTimer = 0.22;
                  sceneCtrl.spawnBurst(p.x, p.y + 0.5, p.z, parseInt(p.config.primaryColor.replace('#', ''), 16), 6, 5);
                }
              }

              if (st.justPressed.has('KeyF') || hasMobileAct('awaken')) triggerSoloAwakening(p);
              else if (st.justPressed.has('KeyX') || hasMobileAct('finisher')) triggerSoloFinisher(p, st.opponent);
              else if (st.justPressed.has('KeyG') || hasMobileAct('domain')) triggerSoloDomain(p, st.opponent);
              else if (st.justPressed.has('KeyT') || hasMobileAct('domain_02s')) triggerSoloDomain02(p, st.opponent);
              else if (hasMobileAct('megumi_summon')) triggerSoloMegumiSummon(p, st.opponent, st.megumiSummonIndex);
              else if ((st.justPressed.has('KeyC') || hasMobileAct('simple_domain')) && p.config.hasSimpleDomain && p.ce >= 20) {
                p.ce -= 20;
                p.simpleDomainTimer = 6.5;
                sound.playGuard(true);
                pushCallout('New Shadow Style: Simple Domain', 1.4);
              } else if (st.justPressed.has('Digit1') || hasMobileAct('skill1')) executeSoloAttack(p, st.opponent, 'skill1');
              else if (st.justPressed.has('Digit2') || hasMobileAct('skill2')) executeSoloAttack(p, st.opponent, 'skill2');
              else if (st.justPressed.has('Digit3') || hasMobileAct('skill3')) executeSoloAttack(p, st.opponent, 'skill3');
              else if (st.justPressed.has('Digit4') || hasMobileAct('skill4')) executeSoloAttack(p, st.opponent, 'skill4');
              else if (st.justPressed.has('KeyJ') || st.justPressed.has('MouseLeft') || hasMobileAct('light')) executeSoloAttack(p, st.opponent, 'light');
              else if (st.justPressed.has('KeyK') || st.justPressed.has('MouseRight') || hasMobileAct('heavy')) executeSoloAttack(p, st.opponent, 'heavy');
            }

            // Compute nearest incoming player projectile for AI evasion/guard reads
            let nearestIncomingDist = Infinity;
            let nearestIncomingGb = false;
            for (const pr of st.projectiles) {
              if (pr.owner === 'player') {
                const pd = Math.hypot(pr.x - st.opponent.x, pr.z - st.opponent.z);
                if (pd < nearestIncomingDist) {
                  nearestIncomingDist = pd;
                  nearestIncomingGb = pr.guardBreak;
                }
              }
            }

            // AI Opponent (Tactical, Counter-capable, Domain-aware)
            const aiDec = decideAiAction({
              ai: st.opponent,
              target: st.player,
              dummyPolicy: st.dummyPolicy,
              isTraining: st.mode === 'training',
              time: st.matchTime,
              domainState: st.domain,
              incomingProjectileDist: nearestIncomingDist,
              incomingProjectileGuardBreak: nearestIncomingGb,
            });
            const ai = st.opponent;
            if (ai.actionState === 'idle' || ai.actionState === 'move') {
              if (aiDec.action === 'guard') {
                ai.actionState = 'guard';
                ai.actionTimer = 0.45;
                ai.perfectGuardWindow = 0.14;
              } else if (aiDec.action === 'dash') {
                ai.vx = aiDec.moveX * ai.config.dashSpeed * 0.9;
                ai.vz = aiDec.moveZ * ai.config.dashSpeed * 0.9;
                ai.actionState = 'dash';
                ai.actionTimer = 0.22;
                ai.invulnTimer = 0.22;
              } else if (aiDec.action === 'simple_domain') {
                ai.ce = Math.max(0, ai.ce - 20);
                ai.simpleDomainTimer = 6.5;
                sound.playGuard(true);
                pushCallout(`${ai.config.name}: Simple Domain!`, 1.3);
              } else if (aiDec.action === 'awaken') {
                triggerSoloAwakening(ai);
              } else if (aiDec.action === 'domain') {
                triggerSoloDomain(ai, st.player);
              } else if (aiDec.action !== 'none') {
                executeSoloAttack(ai, st.player, aiDec.action);
              } else {
                const mvMag = Math.hypot(aiDec.moveX, aiDec.moveZ);
                if (mvMag > 0.05) {
                  const spd = ai.config.moveSpeed * 0.92 * (ai.slowTimer > 0 ? 0.58 : 1.0);
                  ai.x += (aiDec.moveX / mvMag) * spd * dt;
                  ai.z += (aiDec.moveZ / mvMag) * spd * dt;
                  ai.facingAngle = Math.atan2(st.player.x - ai.x, st.player.z - ai.z);
                  ai.actionState = 'move';
                } else {
                  ai.facingAngle = Math.atan2(st.player.x - ai.x, st.player.z - ai.z);
                  ai.actionState = 'idle';
                }
              }
            }

            stepSoloFighterPhysics(st.player, jumpReq, dt);
            stepSoloFighterPhysics(st.opponent, false, dt);

            const sdx = st.opponent.x - st.player.x;
            const sdz = st.opponent.z - st.player.z;
            const sDist = Math.hypot(sdx, sdz) || 0.001;
            if (sDist < 1.35) {
              const push = (1.35 - sDist) * 0.5;
              st.player.x -= (sdx / sDist) * push;
              st.player.z -= (sdz / sDist) * push;
              st.opponent.x += (sdx / sDist) * push;
              st.opponent.z += (sdz / sDist) * push;
            }

            if (st.player.actionState === 'active' && st.swings.player) {
              resolveSoloSwingHit(st.player, st.opponent, st.swings.player);
            } else if (st.player.actionState !== 'windup' && st.player.actionState !== 'active') {
              st.swings.player = null;
            }

            if (st.opponent.actionState === 'active' && st.swings.opponent) {
              resolveSoloSwingHit(st.opponent, st.player, st.swings.opponent);
            } else if (st.opponent.actionState !== 'windup' && st.opponent.actionState !== 'active') {
              st.swings.opponent = null;
            }

            for (let i = st.projectiles.length - 1; i >= 0; i--) {
              const pr = st.projectiles[i];
              pr.life -= dt;
              pr.x += pr.vx * dt;
              pr.y += pr.vy * dt;
              pr.z += pr.vz * dt;

              if (pr.isPull) {
                sceneCtrl.pullDebrisToward(pr.x, pr.y, pr.z, 26, dt);
                const foe = pr.owner === 'player' ? st.opponent : st.player;
                const pdx = pr.x - foe.x;
                const pdz = pr.z - foe.z;
                const pDist = Math.hypot(pdx, pdz);
                if (pDist < pr.radius * 1.4 && pDist > 0.5) {
                  foe.vx += (pdx / pDist) * 32 * dt;
                  foe.vz += (pdz / pDist) * 32 * dt;
                }
              }

              damageNearbyStructures(pr.x, pr.z, pr.radius * 0.7, pr.destructionPower * dt * 2.5);

              const attacker = pr.owner === 'player' ? st.player : st.opponent;
              const defender = pr.owner === 'player' ? st.opponent : st.player;
              const dist3d = Math.hypot(defender.x - pr.x, (defender.y + 1.2) - pr.y, defender.z - pr.z);
              if (!pr.hitTarget && dist3d <= pr.radius + 1.0) {
                pr.hitTarget = true;
                const outcome = calculateHitOutcome({
                  attacker,
                  defender,
                  baseDamage: pr.damage,
                  knockback: pr.knockback,
                  hitstop: pr.hitstop,
                  bypassesInfinity: pr.bypassesInfinity,
                  guardBreak: pr.guardBreak,
                  special: pr.special,
                  verticalKnockback: pr.verticalKnockback,
                });
                applyHitOutcome(attacker, defender, outcome);
                if (attacker.slot === 'player' && outcome.finalDamage > 0) s.hitmarkerTimer = 0.22;

                if (
                  st.domain.active &&
                  st.domain.ownerSlot === attacker.slot &&
                  attacker.config.id === 'hakari' &&
                  outcome.finalDamage > 0
                ) {
                  const g = boostHakariGamble(st.domain, attacker, 1);
                  if (g.jackpotHit) {
                    sound.playJackpot();
                    sceneCtrl.addTrauma(0.55, 6);
                    pushCallout('777 JACKPOT! Infinite CE & Auto-RCT!', 2.4);
                  }
                }

                const dirX = Math.sin(attacker.facingAngle);
                const dirZ = Math.cos(attacker.facingAngle);
                defender.vx = dirX * outcome.knockbackApplied;
                defender.vz = dirZ * outcome.knockbackApplied;
                if (outcome.verticalKnockback > 0) {
                  defender.vy = Math.max(defender.vy, outcome.verticalKnockback);
                }

                if (outcome.wasPerfectGuard) {
                  sound.playGuard(true);
                  pushCallout('Perfect Guard! Counter Stagger!', 1.2);
                } else if (outcome.guardBroken) {
                  sound.playHeavyHit();
                  pushCallout('Guard Broken!', 1.2);
                } else {
                  sound.playHeavyHit();
                }
                sceneCtrl.spawnBurst(defender.x, defender.y + 1.3, defender.z, parseInt(pr.color.replace('#', ''), 16), 16, 10);
                sceneCtrl.addTrauma(0.4, 4);
                st.hitstopTimer = Math.max(st.hitstopTimer, outcome.hitstop);

                if (!pr.isPull && pr.destructionPower < 130) pr.life = 0;
              }

              if (pr.life <= 0 || Math.abs(pr.x) > ARENA_BOUND + 5 || Math.abs(pr.z) > ARENA_BOUND + 5 || pr.y < -1 || pr.y > 40) {
                st.projectiles.splice(i, 1);
              }
            }

            if (st.mode === 'training') {
              if (st.opponent.hp <= 1) {
                st.opponent.hp = st.opponent.maxHp;
                st.opponent.actionState = 'idle';
              }
              if (st.player.hp <= 1) {
                st.player.hp = st.player.maxHp;
                st.player.actionState = 'idle';
              }
            } else if (st.player.hp <= 0 || (st.opponent.hp <= 0 && !st.soloFinisher && st.finisherBannerTimer <= 0.1)) {
              const playerWon = st.opponent.hp <= 0 && st.player.hp > 0;
              if (!playerWon) {
                sceneCtrl.clearFinisherCinematic();
                st.finisherBanner = null;
                st.finisherBannerTimer = 0;
              }
              st.throneWinnerId = playerWon ? 'local' : undefined;
              st.victoryThroneActive = playerWon;
              st.megumiWheelOpen = false;
              setSummary({
                isMultiplayer: false,
                isVictory: playerWon,
                winnerName: playerWon ? st.playerName : st.opponent.config.name,
                winnerCharacterId: playerWon ? st.player.config.id : st.opponent.config.id,
                clearTime: st.matchTime,
                structuresCollapsed: st.structures.filter((b) => b.stage === 'collapsed').length,
                standings: [
                  {
                    id: 'local',
                    name: st.playerName,
                    characterId: st.player.config.id,
                    placement: playerWon ? 1 : 2,
                    kills: playerWon ? 1 : 0,
                    deaths: playerWon ? 0 : 1,
                    damageDealt: Math.round(st.player.totalDamageDealt),
                    maxCombo: st.player.maxCombo,
                    blackFlashes: st.player.blackFlashesLanded,
                    hpRemaining: Math.round(st.player.hp),
                  },
                  {
                    id: 'opponent',
                    name: `${st.opponent.config.name} (AI)`,
                    characterId: st.opponent.config.id,
                    placement: playerWon ? 2 : 1,
                    kills: playerWon ? 0 : 1,
                    deaths: playerWon ? 1 : 0,
                    damageDealt: Math.round(st.opponent.totalDamageDealt),
                    maxCombo: st.opponent.maxCombo,
                    blackFlashes: st.opponent.blackFlashesLanded,
                    hpRemaining: Math.round(st.opponent.hp),
                  },
                ],
              });
              setScreen('results');
            }
          }
        }
      }

      st.justPressed.clear();

      // Build entries for 3D scene rendering
      let entries: SceneFighterEntry[];
      if (st.isOpenWorld) {
        entries = [
          {
            id: st.localPlayerId ?? 'local',
            name: st.playerName,
            state: st.player,
            isLocal: true,
            alive: true,
          },
        ];
        if (st.worldSnapshot) {
          for (const np of st.worldSnapshot.players) {
            if (np.id === st.localPlayerId) continue;
            const remoteFs = st.worldRemoteFighters.get(np.id);
            if (!remoteFs) continue;
            entries.push({
              id: np.id,
              name: np.name,
              state: remoteFs,
              isLocal: false,
              alive: true,
            });
          }
        }
      } else if (st.isMultiplayer && st.mpSnapshot) {
        entries = st.mpSnapshot.fighters.map((nf) => ({
          id: nf.id,
          name: nf.name,
          state: st.mpFighters.get(nf.id) ?? st.player,
          isLocal: nf.id === st.localPlayerId,
          alive: nf.alive,
        }));
      } else {
        entries = [
          { id: 'local', name: st.playerName, state: st.player, isLocal: true, alive: st.player.hp > 0 },
          { id: 'opponent', name: st.opponent.config.name, state: st.opponent, isLocal: false, alive: st.opponent.hp > 0 },
        ];
      }

      sceneCtrl.updateAndRender({
        mode: st.phase === 'gameover' && st.victoryThroneActive ? 'victory_throne' : st.phase,
        entries,
        localYaw: st.localYaw,
        localPitch: st.localPitch,
        interpolateRemote: st.isMultiplayer || st.isOpenWorld,
        elapsed: st.elapsedTotal,
        dt,
        throneWinnerId: st.throneWinnerId,
        showViewModel: !st.isOpenWorld,
      });

      hudAccum += dt;
      if (hudAccum >= 0.04) {
        hudAccum = 0;
        if (st.isOpenWorld && st.phase === 'playing') {
          const district = getDistrictAtPosition(st.worldLocalX, st.worldLocalZ) ?? OPEN_WORLD_DISTRICTS[0];
          setWorldDistrict((prev) => (prev.id === district.id ? prev : district));
          const projected = sceneCtrl.projectOpenWorldMarkers({
            players: st.worldSnapshot?.players ?? [],
            localPlayerId: st.localPlayerId,
            localX: st.worldLocalX,
            localZ: st.worldLocalZ,
            cooldowns: st.worldCooldowns,
            worldSim: st.worldSim,
            journal: st.worldJournal,
          });
          setWorldPlayerMarkers(projected.playerMarkers);
          setWorldIntMarkers(projected.interactableMarkers);
          setWorldNpcMarkers(projected.npcMarkers);
          setWorldClueMarkers(projected.clueMarkers);
          setWorldAnomalyMarkers(projected.anomalyMarkers);
          setWorldCooldowns({ ...st.worldCooldowns });
        } else {
          syncHudNow();
        }
      }

      sceneCtrl.scheduleNextFrame(tick);
    };

    sceneCtrl.scheduleNextFrame(tick);

    return () => {
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('blur', clearInputs);
      document.removeEventListener('visibilitychange', clearInputs);
      sceneCtrl.dispose();
      sound.dispose();
    };
  }, [
    flushOpenWorldJournalSave,
    flushOpenWorldProfileSave,
    handlePauseToggle,
    handleToggleMute,
    requestCanvasPointerLock,
    resetSoloMatchState,
    syncHudNow,
    triggerOpenWorldInteract,
  ]);

  // Update showcase rigs in menu when fighter selection changes
  useEffect(() => {
    const s = simRef.current;
    if (s.phase === 'menu' && !s.isMultiplayer) {
      s.playerId = selectedPlayer;
      s.opponentId = selectedOpponent;
      s.player = createFighterState('player', selectedPlayer, -5.5, 0, Math.PI / 2);
      s.opponent = createFighterState('opponent', selectedOpponent, 5.5, 0, -Math.PI / 2);
    }
  }, [selectedPlayer, selectedOpponent]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#090b14]">
      {/* Isolated WebGL Mount */}
      <div
        ref={canvasMountRef}
        data-testid="arena-canvas"
        className="fixed inset-0 w-full h-full"
      />

      {screen === 'main_menu' && (
        <MainMenuScreen
          playerName={playerName}
          signedInEmail={firebaseUser?.email}
          onChangePlayerName={setPlayerName}
          onPlay={() => setScreen('mode_select')}
          onOpenWorld={() => void openOpenWorldCreation()}
          onQuickMultiplayer={() => {
            setSelectedMode('multiplayer');
            ensureMpConnected();
            setLobbyError(null);
            setScreen('lobby_browser');
          }}
          onOpenCodex={() => setCodexOpen(true)}
          onOpenProfile={() => {
            setAuthError(null);
            setProfileOpen(true);
          }}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {screen === 'mode_select' && (
        <GameModeScreen
          selectedMode={selectedMode}
          onSelectMode={(m) => {
            setSelectedMode(m);
            if (m === 'boss_hunt') setSelectedOpponent('sukuna');
          }}
          onContinue={(m) => {
            setSelectedMode(m);
            if (m === 'open_world') {
              void openOpenWorldCreation();
              return;
            }
            if (m === 'boss_hunt') setSelectedOpponent('sukuna');
            setScreen('char_select');
          }}
          onBack={() => setScreen('main_menu')}
        />
      )}

      {screen === 'open_world_create' && (
        <OpenWorldCreationScreen
          defaultName={playerName}
          isSignedIn={Boolean(firebaseUser)}
          signedInEmail={firebaseUser?.email}
          checkingExisting={checkingExistingWorldChar}
          existingCharacter={existingWorldChar}
          onResumeExisting={(prof) => void enterOpenWorld({ savedProfile: prof })}
          onBeginNewLife={(creationInput) => void enterOpenWorld({ creationInput })}
          onOpenProfile={() => {
            setAuthError(null);
            setProfileOpen(true);
          }}
          onBack={() => setScreen('main_menu')}
        />
      )}

      {screen === 'char_select' && (
        <CharacterSelectScreen
          mode={selectedMode}
          selectedPlayer={selectedPlayer}
          selectedOpponent={selectedOpponent}
          onSelectPlayer={setSelectedPlayer}
          onSelectOpponent={setSelectedOpponent}
          onProceed={() => {
            if (selectedMode === 'open_world') {
              void openOpenWorldCreation();
            } else if (selectedMode === 'multiplayer') {
              ensureMpConnected();
              setLobbyError(null);
              setScreen('lobby_browser');
            } else {
              startSoloMatch(selectedMode);
            }
          }}
          onBack={() => setScreen('mode_select')}
          onOpenCodex={() => setCodexOpen(true)}
        />
      )}

      {screen === 'lobby_browser' && (
        <LobbyBrowserScreen
          playerName={playerName}
          onChangePlayerName={setPlayerName}
          connectionStatus={mpStatus}
          latencyMs={latencyMs}
          lobbies={publicLobbies}
          errorMessage={lobbyError}
          onRefresh={() => {
            ensureMpConnected();
            mpClientRef.current?.requestLobbyList();
          }}
          onJoinLobby={(code) => {
            setLobbyError(null);
            mpClientRef.current?.joinLobby(code, selectedPlayer, playerName);
          }}
          onOpenCreate={() => {
            setLobbyError(null);
            setScreen('create_lobby');
          }}
          onOpenJoinByCode={() => {
            setLobbyError(null);
            setScreen('join_lobby');
          }}
          onBack={() => setScreen('char_select')}
        />
      )}

      {screen === 'create_lobby' && (
        <CreateLobbyScreen
          defaultName={playerName}
          errorMessage={lobbyError}
          onCreate={(params: {
            name: string;
            isPublic: boolean;
            maxPlayers: number;
            mode: LobbyMode;
            winsRequired: number;
          }) => {
            setLobbyError(null);
            ensureMpConnected();
            mpClientRef.current?.createLobby({
              ...params,
              characterId: selectedPlayer,
              playerName,
            });
          }}
          onBack={() => setScreen('lobby_browser')}
        />
      )}

      {screen === 'join_lobby' && (
        <JoinLobbyScreen
          errorMessage={lobbyError}
          onJoin={(code) => {
            setLobbyError(null);
            ensureMpConnected();
            mpClientRef.current?.joinLobby(code, selectedPlayer, playerName);
          }}
          onBack={() => setScreen('lobby_browser')}
        />
      )}

      {screen === 'waiting_room' && currentLobby && (
        <WaitingRoomScreen
          lobby={currentLobby}
          localPlayerId={localPlayerId}
          errorMessage={lobbyError}
          onSelectCharacter={(charId) => {
            setSelectedPlayer(charId);
            mpClientRef.current?.selectCharacter(charId);
          }}
          onToggleReady={() => mpClientRef.current?.toggleReady()}
          onStartMatch={() => {
            setLobbyError(null);
            mpClientRef.current?.startMatch();
          }}
          onLeaveLobby={() => {
            mpClientRef.current?.leaveLobby();
            setCurrentLobby(null);
            setScreen('lobby_browser');
          }}
        />
      )}

      {screen === 'loading' && (
        <LoadingScreen
          title={loadingInfo.title}
          subtitle={loadingInfo.subtitle}
          fighters={loadingInfo.fighters}
        />
      )}

      {(screen === 'playing' || screen === 'paused') &&
        (simRef.current.isOpenWorld ? (
          <>
            <OpenWorldHud
              profile={worldProfile}
              instanceInfo={worldInstance}
              currentDistrict={worldDistrict}
              nearbyTarget={worldNearby}
              worldSim={worldSim}
              journal={worldJournal}
              parties={worldParties}
              playerSociety={worldPlayerSociety}
              localPlayerId={localPlayerId}
              cooldowns={worldCooldowns}
              trainingCooldowns={worldTrainCooldowns}
              advanceCooldownSec={worldAdvanceCooldown}
              playerMarkers={worldPlayerMarkers}
              interactableMarkers={worldIntMarkers}
              npcMarkers={worldNpcMarkers}
              clueMarkers={worldClueMarkers}
              anomalyMarkers={worldAnomalyMarkers}
              isPointerLocked={isPointerLocked}
              latencyMs={latencyMs}
              muted={settings.muted}
              mobileControls={settings.mobileControls}
              authVerified={worldAuthVerified}
              dossierOpen={worldDossierOpen}
              journalOpen={worldJournalOpen}
              societyOpen={worldSocietyOpen}
              dialogueOpen={Boolean(worldDialogue)}
              weatherPreset={worldWeather}
              noticeText={worldNotice}
              onRequestLock={requestCanvasPointerLock}
              onInteract={triggerOpenWorldInteract}
              onTrainActivity={handleOpenWorldTrain}
              onAdvanceSimTime={handleOpenWorldAdvanceTime}
              onToggleDossier={() => {
                setWorldJournalOpen(false);
                setWorldSocietyOpen(false);
                setWorldDossierOpen((v) => !v);
              }}
              onToggleJournal={() => {
                setWorldDossierOpen(false);
                setWorldSocietyOpen(false);
                setWorldJournalOpen((v) => !v);
              }}
              onToggleSociety={() => {
                setWorldDossierOpen(false);
                setWorldJournalOpen(false);
                setWorldSocietyOpen((v) => !v);
              }}
              onCycleWeather={cycleOpenWorldWeather}
              onToggleMute={handleToggleMute}
              onPause={handlePauseToggle}
            />

            {screen === 'playing' && worldDialogue && (
              <OpenWorldDialogueModal
                dialogue={worldDialogue}
                onSelectOption={(npcId, nodeId, optionId) => {
                  mpClientRef.current?.sendNpcChoice(npcId, nodeId, optionId);
                }}
                onClose={(npcId) => {
                  mpClientRef.current?.sendNpcClose(npcId);
                  setWorldDialogue(null);
                }}
              />
            )}

            {screen === 'playing' && worldJournalOpen && worldProfile && worldJournal && (
              <OpenWorldJournalModal
                profile={worldProfile}
                journal={worldJournal}
                worldSim={worldSim}
                parties={worldParties}
                localPlayerId={localPlayerId}
                onQuestAction={(action, questId) => {
                  mpClientRef.current?.sendQuestAction(action, questId);
                }}
                onPartyAction={(params) => {
                  mpClientRef.current?.sendPartyAction(params);
                }}
                onClose={() => setWorldJournalOpen(false)}
              />
            )}

            {screen === 'playing' && worldSocietyOpen && worldProfile && worldSociety && worldPlayerSociety && (
              <OpenWorldSocietyModal
                profile={worldProfile}
                society={worldSociety}
                playerSociety={worldPlayerSociety}
                onAction={(action) => {
                  mpClientRef.current?.sendSocietyAction(action);
                }}
                onClose={() => setWorldSocietyOpen(false)}
              />
            )}
          </>
        ) : (
          <CombatHud
            hud={hud}
            isPointerLocked={isPointerLocked}
            latencyMs={latencyMs}
            muted={settings.muted}
            mobileControls={settings.mobileControls}
            onRequestLock={requestCanvasPointerLock}
            onToggleMute={handleToggleMute}
            onPause={handlePauseToggle}
            onReset={() => {
              const nextOpp =
                simRef.current.mode === 'versus'
                  ? pickRandomOpponent(simRef.current.playerId)
                  : simRef.current.opponentId;
              if (simRef.current.mode === 'versus') setSelectedOpponent(nextOpp);
              resetSoloMatchState(
                'playing',
                simRef.current.playerId,
                nextOpp,
                simRef.current.mode,
              );
            }}
            onSetDummyPolicy={(pol) => {
              simRef.current.dummyPolicy = pol;
              syncHudNow();
            }}
            onToggleHitboxInfo={() => {
              simRef.current.showHitboxInfo = !simRef.current.showHitboxInfo;
              syncHudNow();
            }}
          />
        ))}

      {screen === 'playing' &&
        settings.mobileControls &&
        !worldDossierOpen &&
        !worldJournalOpen &&
        !worldSocietyOpen &&
        !worldDialogue && (
        <MobileControls
          openWorldMode={simRef.current.isOpenWorld}
          interactLabel={worldNearby ? worldNearby.actionLabel : null}
          onInteract={() => triggerOpenWorldInteract()}
          onOpenJournal={() => {
            setWorldDossierOpen(false);
            setWorldSocietyOpen(false);
            setWorldJournalOpen(true);
          }}
          onOpenSociety={() => {
            setWorldDossierOpen(false);
            setWorldJournalOpen(false);
            setWorldSocietyOpen(true);
          }}
          playerCharacterId={hud.player.characterId}
          hasSimpleDomain={PLAYABLE_FIGHTERS[hud.player.characterId].hasSimpleDomain}
          megumiSummonName={MEGUMI_SUMMONS[hud.megumiSummonIndex]?.name ?? 'Summon'}
          finisherReady={Boolean(hud.finisherTargetReady)}
          awakeningReady={hud.player.awakeningGauge >= 100 && !hud.player.isAwakened}
          domainReady={
            hud.player.domainGauge >= 100 &&
            !hud.player.isBurnout &&
            hud.player.confiscatedTimer <= 0
          }
          domain02Ready={
            (hud.player.characterId === 'gojo' || hud.player.characterId === 'mahito') &&
            hud.player.domainGauge >= 55 &&
            hud.player.domain02Cooldown <= 0.05 &&
            !hud.player.isBurnout &&
            hud.player.confiscatedTimer <= 0
          }
          cooldowns={hud.player.cooldowns}
          domain02Cooldown={hud.player.domain02Cooldown}
          megumiSummonCooldown={hud.player.megumiSummonCooldown}
          onMoveVector={(forward, right) => {
            simRef.current.mobileMove.forward = forward;
            simRef.current.mobileMove.right = right;
          }}
          onLookDelta={(dyaw, dpitch) => {
            const s = simRef.current;
            s.localYaw += dyaw * s.settings.mouseSensitivity;
            const ySign = s.settings.invertY ? -1 : 1;
            s.localPitch = clamp(s.localPitch + dpitch * s.settings.mouseSensitivity * ySign, -1.35, 1.35);
          }}
          onGuardChange={(holding) => {
            simRef.current.mobileMove.guard = holding;
          }}
          onAction={(action) => {
            soundRef.current?.unlock();
            simRef.current.mobileActions.push(action);
          }}
          onCycleMegumiSummon={() => {
            simRef.current.megumiSummonIndex =
              (simRef.current.megumiSummonIndex + 1) % MEGUMI_SUMMONS.length;
            syncHudNow();
          }}
        />
      )}

      {screen === 'paused' && (
        <PauseModal
          isMultiplayer={simRef.current.isMultiplayer}
          isOpenWorld={simRef.current.isOpenWorld}
          onResume={handlePauseToggle}
          onOpenSettings={() => setSettingsOpen(true)}
          onRestart={() => {
            const nextOpp =
              simRef.current.mode === 'versus'
                ? pickRandomOpponent(simRef.current.playerId)
                : simRef.current.opponentId;
            if (simRef.current.mode === 'versus') setSelectedOpponent(nextOpp);
            resetSoloMatchState(
              'playing',
              simRef.current.playerId,
              nextOpp,
              simRef.current.mode,
            );
          }}
          onReturnMenu={handleReturnMainMenu}
        />
      )}

      {screen === 'results' && summary && (
        <MatchResultsScreen
          summary={summary}
          onRematch={() => {
            if (summary.isMultiplayer) {
              mpClientRef.current?.requestRematch();
            } else {
              const nextOpp =
                simRef.current.mode === 'versus'
                  ? pickRandomOpponent(simRef.current.playerId)
                  : simRef.current.opponentId;
              if (simRef.current.mode === 'versus') setSelectedOpponent(nextOpp);
              resetSoloMatchState(
                'playing',
                simRef.current.playerId,
                nextOpp,
                simRef.current.mode,
              );
            }
          }}
          onReturnLobby={
            summary.isMultiplayer
              ? () => {
                  mpClientRef.current?.returnToLobbyWaiting();
                  setScreen('waiting_room');
                }
              : undefined
          }
          onReturnMainMenu={handleReturnMainMenu}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={setSettings}
          onClose={() => {
            setSettingsOpen(false);
            if (firebaseUser) {
              void saveSorcererPreferences(firebaseUser.uid, {
                callsign: playerName,
                favoriteCharacter: selectedPlayer,
                settings,
              });
            }
          }}
        />
      )}

      <CareerModal
        open={profileOpen}
        user={firebaseUser}
        authReady={authReady}
        authError={authError}
        profile={firebaseProfile}
        matches={matchHistory}
        onSignIn={() => {
          setAuthError(null);
          void signInWithGoogle().catch((err) => {
            setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed.');
          });
        }}
        onSignOut={() => {
          void signOutAccount();
        }}
        onDeleteMatch={(matchId) => {
          void deleteMatchRecord(matchId);
        }}
        onClose={() => setProfileOpen(false)}
      />

      <CodexModal
        open={codexOpen}
        onClose={() => setCodexOpen(false)}
        onSelectPlayable={(id) => {
          setSelectedPlayer(id);
          setCodexOpen(false);
          if (firebaseUser) {
            void saveSorcererPreferences(firebaseUser.uid, {
              callsign: playerName,
              favoriteCharacter: id,
              settings,
            });
          }
        }}
      />
    </div>
  );
}

export default App;
