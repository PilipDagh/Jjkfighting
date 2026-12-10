import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Compass,
  Crosshair,
  Globe,
  Play,
  Search,
  Settings,
  Shield,
  Shuffle,
  Skull,
  Swords,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import {
  GameMode,
  getRivalInteraction,
  PLAYABLE_FIGHTERS,
  PLAYABLE_IDS,
  PlayableId,
} from '../game/rosterData';

interface MainMenuProps {
  playerName: string;
  signedInEmail?: string | null;
  onChangePlayerName: (name: string) => void;
  onPlay: () => void;
  onOpenWorld: () => void;
  onQuickMultiplayer: () => void;
  onOpenCodex: () => void;
  onOpenProfile: () => void;
  onOpenSettings: () => void;
}

export const MainMenuScreen: React.FC<MainMenuProps> = ({
  playerName,
  signedInEmail,
  onChangePlayerName,
  onPlay,
  onOpenWorld,
  onQuickMultiplayer,
  onOpenCodex,
  onOpenProfile,
  onOpenSettings,
}) => {
  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-8 md:p-12 overflow-y-auto overflow-x-hidden"
      style={{
        background:
          'linear-gradient(90deg, rgba(8, 10, 18, 0.96) 0%, rgba(8, 10, 18, 0.84) 48%, rgba(8, 10, 18, 0.22) 100%)',
      }}
    >
      <div className="max-w-xl my-auto space-y-6">
        {/* Brand Seal & Title */}
        <div className="flex items-center gap-4">
          <svg viewBox="0 0 64 64" className="w-12 h-12 shrink-0" aria-hidden="true">
            <circle cx="32" cy="32" r="28" fill="#0f172a" stroke="#dc2626" strokeWidth="2.5" />
            <polygon points="32,8 52,22 44,48 20,48 12,22" fill="none" stroke="#38bdf8" strokeWidth="2" />
            <circle cx="32" cy="32" r="9" fill="#dc2626" />
            <circle cx="32" cy="32" r="4" fill="#f8fafc" />
          </svg>
          <div>
            <p className="text-xs font-semibold tracking-[0.22em] text-sky-400 uppercase">
              First-Person Shibuya Arena Fighter
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white uppercase leading-none">
              Jujutsu Kaisen: Cursed Legacy
            </h1>
          </div>
        </div>

        <p className="text-sm text-slate-300 leading-relaxed max-w-lg">
          Step into Shibuya Scramble Crossing in full first-person combat. Master Limitless Infinity,
          Black Flash windows, Domain Clashes, and real-time online multiplayer arenas.
        </p>

        {/* Sorcerer Callsign */}
        <div className="max-w-sm space-y-1.5">
          <label
            htmlFor="main-callsign"
            className="block text-xs font-semibold tracking-wider text-slate-400 uppercase"
          >
            Sorcerer Callsign
          </label>
          <input
            id="main-callsign"
            type="text"
            maxLength={20}
            value={playerName}
            onChange={(e) => onChangePlayerName(e.target.value)}
            placeholder="Enter your name"
            className="w-full px-3.5 py-2.5 bg-[#101425] border border-slate-700 focus:border-sky-400 focus:outline-none rounded text-sm text-white placeholder:text-slate-500"
          />
        </div>

        {/* Main Actions */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 pt-1">
          <button
            type="button"
            data-start="true"
            onClick={onPlay}
            className="flex items-center justify-center gap-2.5 px-7 py-3.5 bg-red-600 hover:bg-red-500 text-white font-display text-lg font-bold tracking-wider uppercase rounded border border-red-400/50 transition-colors"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Play</span>
          </button>

          <button
            type="button"
            data-testid="menu-open-world-btn"
            onClick={onOpenWorld}
            className="flex items-center justify-center gap-2.5 px-6 py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white font-display text-lg font-bold tracking-wider uppercase rounded border border-emerald-400/50 transition-colors"
          >
            <Compass className="w-5 h-5" />
            <span>Open World</span>
          </button>

          <button
            type="button"
            onClick={onQuickMultiplayer}
            className="flex items-center justify-center gap-2.5 px-6 py-3.5 bg-sky-600 hover:bg-sky-500 text-white font-display text-lg font-bold tracking-wider uppercase rounded border border-sky-400/40 transition-colors"
          >
            <Globe className="w-5 h-5" />
            <span>Online Arena</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onOpenCodex}
            className="flex items-center gap-2 px-4 py-2.5 bg-[#12172a] hover:bg-[#1b223d] text-slate-200 text-sm font-semibold rounded border border-slate-700 transition-colors"
          >
            <BookOpen className="w-4 h-4 text-sky-400" />
            <span>29-Character Codex</span>
          </button>

          <button
            type="button"
            onClick={onOpenProfile}
            className="flex items-center gap-2 px-4 py-2.5 bg-[#12172a] hover:bg-[#1b223d] text-slate-200 text-sm font-semibold rounded border border-slate-700 transition-colors"
          >
            <Trophy className="w-4 h-4 text-amber-400" />
            <span>{signedInEmail ? 'Sorcerer Profile' : 'Sign In & Career'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-2 px-4 py-2.5 bg-[#12172a] hover:bg-[#1b223d] text-slate-200 text-sm font-semibold rounded border border-slate-700 transition-colors"
          >
            <Settings className="w-4 h-4 text-slate-300" />
            <span>Settings</span>
          </button>
        </div>
      </div>

      <div className="pt-4 text-xs text-slate-400 flex flex-wrap gap-x-4 gap-y-1">
        <span>FPS Mouse Look (Pointer Lock)</span>
        <span>·</span>
        <span>WASD Move · Space Jump · Shift Dash</span>
        <span>·</span>
        <span>Left/Right-Click Attacks · 1–4 Techniques · F Awaken · G Domain</span>
      </div>
    </div>
  );
};

interface GameModeScreenProps {
  selectedMode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  onContinue: (mode: GameMode) => void;
  onBack: () => void;
}

const MODE_CARDS: Array<{
  id: GameMode;
  title: string;
  subtitle: string;
  desc: string;
  badge: string;
  accent: string;
  icon: 'compass' | 'globe' | 'swords' | 'skull' | 'crosshair';
}> = [
  {
    id: 'open_world',
    title: 'Shibuya Open World',
    subtitle: 'Shared Multi-District RPG · Live Multiplayer',
    desc: 'Freely roam 5 Shibuya & Tokyo districts—including enterable interiors, shrine torii terrace, and 11 interactive sites—alongside real players.',
    badge: 'OPEN WORLD RPG',
    accent: 'border-emerald-400/80 hover:border-emerald-300',
    icon: 'compass',
  },
  {
    id: 'multiplayer',
    title: 'Online Multiplayer Arena',
    subtitle: '2–4 Players · Real-Time Server',
    desc: 'Create or join public & private Shibuya lobbies with live WebSocket combat, Domain Clashes, and authoritative scoring.',
    badge: 'LIVE ARENA',
    accent: 'border-sky-500/70 hover:border-sky-400',
    icon: 'globe',
  },
  {
    id: 'versus',
    title: 'Solo vs AI Duel',
    subtitle: '1v1 Offline Practice Match',
    desc: 'First-person duel against an adaptive AI opponent in Shibuya Crossing.',
    badge: 'SOLO',
    accent: 'border-red-500/70 hover:border-red-400',
    icon: 'swords',
  },
  {
    id: 'boss_hunt',
    title: 'Special Grade Hunt',
    subtitle: 'High-HP Boss Encounter',
    desc: 'Challenge an empowered Ryomen Sukuna with reinforced vitality and relentless Domain pressure.',
    badge: 'BOSS',
    accent: 'border-amber-500/70 hover:border-amber-400',
    icon: 'skull',
  },
  {
    id: 'training',
    title: 'Training Grounds',
    subtitle: 'Sandbox & Frame Data',
    desc: 'Test FPS movement, Black Flash timing, Infinity bypasses, and Domain Expansions with configurable dummy behavior.',
    badge: 'PRACTICE',
    accent: 'border-slate-500/70 hover:border-slate-400',
    icon: 'crosshair',
  },
];

export const GameModeScreen: React.FC<GameModeScreenProps> = ({
  selectedMode,
  onSelectMode,
  onContinue,
  onBack,
}) => {
  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center p-4 sm:p-8 overflow-y-auto overflow-x-hidden"
      style={{ background: 'rgba(8, 10, 18, 0.92)' }}
    >
      <div className="w-full max-w-5xl bg-[#0e1220] border border-slate-800 rounded-md p-6 sm:p-8 space-y-6 my-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-sky-400 uppercase">
              Step 1 · Select Mode
            </p>
            <h2 className="font-display text-3xl font-bold text-white uppercase">
              Choose Game Mode
            </h2>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2 bg-[#161c31] hover:bg-[#1f2742] text-slate-200 text-sm font-semibold rounded border border-slate-700"
          >
            Back to Main Menu
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {MODE_CARDS.map((card) => {
            const active = selectedMode === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => {
                  onSelectMode(card.id);
                  onContinue(card.id);
                }}
                className={`text-left p-5 rounded border transition-colors bg-[#121729] hover:bg-[#171e35] flex flex-col justify-between gap-3 ${
                  active ? `${card.accent} ring-1 ring-white/20` : 'border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold tracking-widest uppercase text-sky-300">
                      {card.badge}
                    </span>
                    {card.icon === 'compass' && <Compass className="w-5 h-5 text-emerald-400" />}
                    {card.icon === 'globe' && <Globe className="w-5 h-5 text-sky-400" />}
                    {card.icon === 'swords' && <Swords className="w-5 h-5 text-red-400" />}
                    {card.icon === 'skull' && <Skull className="w-5 h-5 text-amber-400" />}
                    {card.icon === 'crosshair' && <Crosshair className="w-5 h-5 text-slate-300" />}
                  </div>
                  <h3 className="font-display text-2xl font-bold text-white uppercase">
                    {card.title}
                  </h3>
                  <p className="text-xs font-medium text-slate-400">{card.subtitle}</p>
                  <p className="text-sm text-slate-300 leading-relaxed">{card.desc}</p>
                </div>
                <div className="text-xs font-bold uppercase tracking-wider text-white pt-1">
                  Select Mode →
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface CharacterSelectScreenProps {
  mode: GameMode;
  selectedPlayer: PlayableId;
  selectedOpponent: PlayableId;
  onSelectPlayer: (id: PlayableId) => void;
  onSelectOpponent: (id: PlayableId) => void;
  onProceed: () => void;
  onBack: () => void;
  onOpenCodex: () => void;
}

export const CharacterSelectScreen: React.FC<CharacterSelectScreenProps> = ({
  mode,
  selectedPlayer,
  selectedOpponent,
  onSelectPlayer,
  onSelectOpponent,
  onProceed,
  onBack,
  onOpenCodex,
}) => {
  const [search, setSearch] = useState('');
  const [domainOnly, setDomainOnly] = useState(false);

  const filteredIds = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PLAYABLE_IDS.filter((fid) => {
      const f = PLAYABLE_FIGHTERS[fid];
      if (domainOnly && f.domainClassification !== 'complete' && f.domainClassification !== 'incomplete' && f.domainClassification !== 'unnamed') {
        return false;
      }
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.archetype.toLowerCase().includes(q) ||
        f.domainName.toLowerCase().includes(q)
      );
    });
  }, [search, domainOnly]);

  const cfg = PLAYABLE_FIGHTERS[selectedPlayer];
  const oppCfg = PLAYABLE_FIGHTERS[selectedOpponent];
  const isTraining = mode === 'training';
  const rival = isTraining ? getRivalInteraction(selectedPlayer, selectedOpponent) : null;

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center p-4 sm:p-6 overflow-y-auto overflow-x-hidden"
      style={{ background: 'rgba(8, 10, 18, 0.94)' }}
    >
      <div className="w-full max-w-6xl bg-[#0e1220] border border-slate-800 rounded-md p-5 sm:p-7 space-y-5 my-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-sky-400 uppercase">
              {mode === 'open_world'
                ? 'Open World · Choose Vessel Preset'
                : mode === 'multiplayer'
                  ? 'Online Multiplayer · Choose Fighter'
                  : `${mode.replace('_', ' ')} · 29 Playable Sorcerers`}
            </p>
            <h2 className="font-display text-3xl font-bold text-white uppercase">
              Select Your Sorcerer
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onOpenCodex}
              className="px-3.5 py-2 bg-[#161c31] hover:bg-[#1f2742] text-slate-200 text-xs font-semibold rounded border border-slate-700"
            >
              29-Character Codex
            </button>
            <button
              type="button"
              onClick={onBack}
              className="px-4 py-2 bg-[#161c31] hover:bg-[#1f2742] text-slate-200 text-sm font-semibold rounded border border-slate-700"
            >
              Back
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1.35fr] gap-6">
          {/* Left: Searchable 29-Fighter Grid */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search 29 sorcerers, domains, roles..."
                  className="w-full pl-9 pr-3 py-2 bg-[#121729] border border-slate-700 focus:border-sky-400 focus:outline-none rounded text-xs text-white placeholder:text-slate-500"
                />
              </div>
              <button
                type="button"
                onClick={() => setDomainOnly((v) => !v)}
                className={`px-3 py-2 rounded border text-xs font-semibold whitespace-nowrap ${
                  domainOnly
                    ? 'bg-purple-600/30 border-purple-400 text-purple-200'
                    : 'bg-[#121729] border-slate-700 text-slate-300 hover:text-white'
                }`}
              >
                Domain Users
              </button>
            </div>

            <div className="max-h-[340px] overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
              {filteredIds.map((fid) => {
                const f = PLAYABLE_FIGHTERS[fid];
                const active = selectedPlayer === fid;
                const domainTag =
                  f.domainClassification === 'complete'
                    ? f.domainIsOpenBarrier
                      ? 'Open-Barrier'
                      : 'Domain'
                    : f.domainClassification === 'incomplete'
                      ? 'Incomplete'
                      : f.domainClassification === 'unnamed'
                        ? 'Unnamed'
                        : null;
                return (
                  <button
                    key={fid}
                    type="button"
                    onClick={() => onSelectPlayer(fid)}
                    className={`min-h-[48px] px-3 py-2 rounded border text-left transition-colors flex items-center justify-between gap-3 ${
                      active
                        ? 'bg-[#1a223b] border-sky-400 text-white'
                        : 'bg-[#121729] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-2 h-8 rounded-sm shrink-0"
                        style={{ backgroundColor: f.primaryColor }}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-display text-base font-bold leading-tight truncate">
                            {f.name}
                          </span>
                          {domainTag && (
                            <span className="px-1.5 py-0.5 rounded bg-purple-950/80 border border-purple-500/40 text-[10px] font-semibold text-purple-200 shrink-0">
                              {domainTag}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {f.title} · {f.archetype}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0 font-mono-num text-[11px]">
                      <div className="text-emerald-400 font-bold">{f.maxHp} HP</div>
                      <div className="text-slate-400">{f.usesCe ? `${f.maxCe} CE` : '0 CE'}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            {mode === 'open_world' && (
              <div className="p-3 rounded bg-[#121729] border border-emerald-500/40 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Compass className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                      Persistent Open-World Vessel
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Signed-in accounts save districts, attributes & relics to Firestore. Guests explore ephemerally.
                    </div>
                  </div>
                </div>
              </div>
            )}

            {mode === 'versus' && (
              <div
                data-testid="random-opponent-banner"
                className="p-3 rounded bg-[#121729] border border-red-500/40 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5">
                  <Shuffle className="w-4 h-4 text-red-400 shrink-0" />
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-red-300">
                      AI Opponent: Random Draw (29 Fighters)
                    </div>
                    <div className="text-[11px] text-slate-400">
                      A random sorcerer or curse is drawn automatically when the duel begins.
                    </div>
                  </div>
                </div>
              </div>
            )}

            {mode === 'boss_hunt' && (
              <div className="p-3 rounded bg-[#121729] border border-amber-500/40 flex items-center justify-between text-xs">
                <span className="font-bold uppercase tracking-wider text-amber-300">
                  Boss Encounter
                </span>
                <span className="text-white font-semibold">Ryomen Sukuna (Special Grade)</span>
              </div>
            )}

            {isTraining && (
              <div className="pt-2 border-t border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold uppercase tracking-wider text-slate-400">
                    Training Dummy Fighter
                  </span>
                  <span className="text-red-300 font-medium">{oppCfg.name}</span>
                </div>
                <div className="max-h-24 overflow-y-auto flex flex-wrap gap-1.5">
                  {PLAYABLE_IDS.map((fid) => {
                    const f = PLAYABLE_FIGHTERS[fid];
                    const active = selectedOpponent === fid;
                    return (
                      <button
                        key={fid}
                        type="button"
                        onClick={() => onSelectOpponent(fid)}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded border transition-colors ${
                          active
                            ? 'bg-[#2a1521] border-red-500 text-white'
                            : 'bg-[#121729] border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {f.name}
                      </button>
                    );
                  })}
                </div>
                {rival && (
                  <p className="text-xs text-amber-300">
                    {rival.title}: {rival.quoteA}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Right: Selected Fighter Dossier & Techniques */}
          <div className="bg-[#121729] border border-slate-800 rounded p-5 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-widest text-sky-400">
                    {cfg.difficulty} · {cfg.archetype}
                  </span>
                  <h3 className="font-display text-3xl font-bold text-white uppercase">
                    {cfg.name}
                  </h3>
                </div>
                <div className="flex gap-4 font-mono-num text-xs bg-[#0c101d] px-3 py-2 rounded border border-slate-800">
                  <div>
                    <div className="text-slate-400">HP</div>
                    <div className="text-emerald-400 font-bold">{cfg.maxHp}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">{cfg.usesCe ? 'CE' : 'STM'}</div>
                    <div className="text-sky-400 font-bold">{cfg.maxCe}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">SPD</div>
                    <div className="text-white font-bold">{cfg.moveSpeed.toFixed(1)}</div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded bg-[#0d111f] border border-slate-800 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-amber-300 uppercase">
                    <Shield className="w-3.5 h-3.5" />
                    <span>Passive: {cfg.passiveName}</span>
                  </div>
                  <p className="text-slate-300 leading-relaxed">{cfg.passiveDesc}</p>
                </div>
                <div className="p-3 rounded bg-[#0d111f] border border-slate-800 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-purple-300 uppercase">
                    <Zap className="w-3.5 h-3.5" />
                    <span>
                      {cfg.domainClassification === 'none' ? 'Signature' : 'Domain'}: {cfg.domainName}
                    </span>
                  </div>
                  <p className="text-slate-300 leading-relaxed">{cfg.awakeningDesc}</p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Cursed Techniques [Keys 1–4]
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {cfg.skills.map((sk) => (
                    <div
                      key={sk.id}
                      className="p-2.5 rounded bg-[#0d111f] border border-slate-800/90 flex flex-col gap-0.5"
                    >
                      <div className="flex items-center justify-between text-xs font-mono-num">
                        <span className="font-bold text-white">
                          [{sk.key}] {sk.name}
                        </span>
                        <span style={{ color: sk.color }}>
                          {sk.damage} DMG · {sk.cooldown}s
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400">{sk.role}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-end gap-3 border-t border-slate-800">
              <button
                type="button"
                data-start="true"
                onClick={onProceed}
                className="flex items-center gap-2 px-7 py-3 bg-red-600 hover:bg-red-500 text-white font-display text-lg font-bold uppercase tracking-wider rounded border border-red-400/50 transition-colors"
              >
                {mode === 'open_world' ? (
                  <>
                    <Compass className="w-5 h-5" />
                    <span>Enter Shibuya Open World</span>
                  </>
                ) : mode === 'multiplayer' ? (
                  <>
                    <Users className="w-5 h-5" />
                    <span>Proceed to Lobby Browser</span>
                  </>
                ) : (
                  <>
                    <Swords className="w-5 h-5" />
                    <span>Enter Shibuya Arena</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface LoadingScreenProps {
  title: string;
  subtitle: string;
  fighters: Array<{ id: string; name: string; characterId: PlayableId }>;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ title, subtitle, fighters }) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-6"
      style={{ background: '#080a13' }}
    >
      <div className="w-full max-w-2xl bg-[#0e1220] border border-slate-800 rounded-md p-7 space-y-6 text-center">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold tracking-[0.25em] text-sky-400 uppercase">
            Synchronizing Shibuya Scramble Crossing
          </p>
          <h2 className="font-display text-3xl font-bold text-white uppercase">{title}</h2>
          <p className="text-sm text-slate-400">{subtitle}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
          {fighters.map((f) => {
            const cfg = PLAYABLE_FIGHTERS[f.characterId];
            return (
              <div
                key={f.id}
                className="p-3 rounded bg-[#13182b] border border-slate-800 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-xs text-slate-400 font-semibold">{f.name}</div>
                  <div className="font-display text-lg font-bold text-white">{cfg.name}</div>
                </div>
                <span
                  className="px-2.5 py-1 rounded text-[11px] font-bold uppercase"
                  style={{ backgroundColor: `${cfg.primaryColor}22`, color: cfg.primaryColor }}
                >
                  {cfg.archetype}
                </span>
              </div>
            );
          })}
        </div>

        <div className="w-full h-2 bg-slate-900 rounded overflow-hidden border border-slate-800">
          <div className="h-full w-2/3 bg-sky-500 animate-pulse" />
        </div>
      </div>
    </div>
  );
};
