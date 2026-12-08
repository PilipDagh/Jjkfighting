import React, { useState } from 'react';
import { Check, Copy, Crown, Globe, KeyRound, Lock, Plus, RefreshCw, Users, Wifi, WifiOff } from 'lucide-react';
import { ConnectionStatus } from '../game/multiplayerClient';
import { PLAYABLE_FIGHTERS, PLAYABLE_IDS, PlayableId } from '../game/rosterData';
import { LobbyMode, LobbySummary } from '../shared/protocol';

interface LobbyBrowserProps {
  playerName: string;
  onChangePlayerName: (name: string) => void;
  connectionStatus: ConnectionStatus;
  latencyMs: number | null;
  lobbies: LobbySummary[];
  errorMessage: string | null;
  onRefresh: () => void;
  onJoinLobby: (code: string) => void;
  onOpenCreate: () => void;
  onOpenJoinByCode: () => void;
  onBack: () => void;
}

export const LobbyBrowserScreen: React.FC<LobbyBrowserProps> = ({
  playerName,
  onChangePlayerName,
  connectionStatus,
  latencyMs,
  lobbies,
  errorMessage,
  onRefresh,
  onJoinLobby,
  onOpenCreate,
  onOpenJoinByCode,
  onBack,
}) => {
  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center p-4 sm:p-6 overflow-y-auto overflow-x-hidden"
      style={{ background: 'rgba(8, 10, 18, 0.94)' }}
    >
      <div className="w-full max-w-5xl bg-[#0e1220] border border-slate-800 rounded-md p-5 sm:p-7 space-y-5 my-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-sky-400 uppercase">
              Real-Time WebSocket Matchmaking
            </p>
            <h2 className="font-display text-3xl font-bold text-white uppercase">
              Multiplayer Lobby Browser
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded bg-[#13182b] border border-slate-800 text-xs font-mono-num">
              {connectionStatus === 'connected' ? (
                <>
                  <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400">Online</span>
                  {latencyMs !== null && <span className="text-slate-400">· {latencyMs}ms</span>}
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-amber-400" />
                  <span className="text-amber-300 capitalize">{connectionStatus}</span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={onBack}
              className="px-4 py-2 bg-[#161c31] hover:bg-[#1f2742] text-slate-200 text-sm font-semibold rounded border border-slate-700"
            >
              Back
            </button>
          </div>
        </div>

        {/* Controls Row */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex-1 max-w-xs space-y-1">
            <label
              htmlFor="browser-callsign"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-400"
            >
              Your Callsign
            </label>
            <input
              id="browser-callsign"
              type="text"
              maxLength={20}
              value={playerName}
              onChange={(e) => onChangePlayerName(e.target.value)}
              className="w-full px-3 py-2 bg-[#121729] border border-slate-700 focus:border-sky-400 focus:outline-none rounded text-sm text-white"
            />
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={onRefresh}
              className="flex items-center gap-1.5 px-3.5 py-2.5 bg-[#161c31] hover:bg-[#1f2742] text-slate-200 text-sm font-semibold rounded border border-slate-700"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={onOpenJoinByCode}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-[#161c31] hover:bg-[#1f2742] text-white text-sm font-semibold rounded border border-sky-500/60"
            >
              <KeyRound className="w-4 h-4 text-sky-400" />
              <span>Join by Code</span>
            </button>
            <button
              type="button"
              onClick={onOpenCreate}
              className="flex items-center gap-1.5 px-5 py-2.5 bg-red-600 hover:bg-red-500 text-white font-display text-base font-bold uppercase tracking-wider rounded border border-red-400/50"
            >
              <Plus className="w-4 h-4" />
              <span>Create Lobby</span>
            </button>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="px-4 py-2.5 rounded bg-red-950/60 border border-red-500/60 text-sm text-red-200"
          >
            {errorMessage}
          </div>
        )}

        {/* Public Lobbies List */}
        <div className="border border-slate-800 rounded bg-[#0b0e19] overflow-hidden">
          <div className="px-4 py-2.5 bg-[#121729] border-b border-slate-800 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
            <span>Public Lobbies ({lobbies.length})</span>
            <span>Capacity & Status</span>
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-slate-800/80">
            {lobbies.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <p className="text-sm text-slate-300 font-medium">
                  No public lobbies are currently open.
                </p>
                <p className="text-xs text-slate-500">
                  Create a new lobby and share the 6-character code with another player, or open a second tab to test live multiplayer!
                </p>
              </div>
            ) : (
              lobbies.map((lobby) => {
                const isFull = lobby.players.length >= lobby.maxPlayers;
                const canJoin = lobby.status === 'waiting' && !isFull && connectionStatus === 'connected';
                return (
                  <div
                    key={lobby.code}
                    className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-[#121729]/70"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2.5">
                        <span className="font-display text-lg font-bold text-white truncate">
                          {lobby.name}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-sky-300 font-mono-num text-xs font-semibold">
                          {lobby.code}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2">
                        <span>Host: {lobby.hostName}</span>
                        <span>·</span>
                        <span>{lobby.mode === 'arena_duel' ? '1v1 Duel' : 'Free-For-All'}</span>
                        <span>·</span>
                        <span>First to {lobby.winsRequired ?? 1}</span>
                        <span>·</span>
                        <span className="capitalize">{lobby.status}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right font-mono-num text-sm">
                        <span className="text-white font-bold">{lobby.players.length}</span>
                        <span className="text-slate-500"> / {lobby.maxPlayers}</span>
                      </div>
                      <button
                        type="button"
                        disabled={!canJoin}
                        onClick={() => onJoinLobby(lobby.code)}
                        className={`px-4 py-2 rounded text-xs font-bold uppercase tracking-wider ${
                          canJoin
                            ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {isFull ? 'Full' : lobby.status !== 'waiting' ? 'In Match' : 'Join'}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface CreateLobbyProps {
  defaultName: string;
  errorMessage: string | null;
  onCreate: (params: {
    name: string;
    isPublic: boolean;
    maxPlayers: number;
    mode: LobbyMode;
    winsRequired: number;
  }) => void;
  onBack: () => void;
}

export const CreateLobbyScreen: React.FC<CreateLobbyProps> = ({
  defaultName,
  errorMessage,
  onCreate,
  onBack,
}) => {
  const [name, setName] = useState(`${defaultName}'s Arena`);
  const [isPublic, setIsPublic] = useState(true);
  const [mode, setMode] = useState<LobbyMode>('arena_ffa');
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [winsRequired, setWinsRequired] = useState(1);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreate({
      name: name.trim() || `${defaultName}'s Arena`,
      isPublic,
      maxPlayers: mode === 'arena_duel' ? 2 : maxPlayers,
      mode,
      winsRequired,
    });
  };

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      style={{ background: 'rgba(8, 10, 18, 0.94)' }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg bg-[#0e1220] border border-slate-800 rounded-md p-6 sm:p-7 space-y-5 my-auto"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-sky-400 uppercase">
              Host Online Match
            </p>
            <h2 className="font-display text-3xl font-bold text-white uppercase">Create Lobby</h2>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="px-3.5 py-2 bg-[#161c31] hover:bg-[#1f2742] text-slate-200 text-xs font-semibold rounded border border-slate-700"
          >
            Back
          </button>
        </div>

        {errorMessage && (
          <div role="alert" className="px-3.5 py-2 rounded bg-red-950/70 border border-red-500 text-xs text-red-200">
            {errorMessage}
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="create-lobby-name" className="block text-xs font-semibold uppercase text-slate-400">
            Lobby Name
          </label>
          <input
            id="create-lobby-name"
            type="text"
            maxLength={32}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#121729] border border-slate-700 focus:border-sky-400 focus:outline-none rounded text-sm text-white"
          />
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-semibold uppercase text-slate-400">Visibility</span>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setIsPublic(true)}
              className={`p-3 rounded border text-left flex items-center gap-2.5 ${
                isPublic
                  ? 'bg-[#17213b] border-sky-400 text-white'
                  : 'bg-[#121729] border-slate-800 text-slate-400'
              }`}
            >
              <Globe className="w-4 h-4 text-sky-400 shrink-0" />
              <div>
                <div className="text-sm font-bold">Public</div>
                <div className="text-[11px] text-slate-400">Listed in Browser</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setIsPublic(false)}
              className={`p-3 rounded border text-left flex items-center gap-2.5 ${
                !isPublic
                  ? 'bg-[#17213b] border-amber-400 text-white'
                  : 'bg-[#121729] border-slate-800 text-slate-400'
              }`}
            >
              <Lock className="w-4 h-4 text-amber-400 shrink-0" />
              <div>
                <div className="text-sm font-bold">Private</div>
                <div className="text-[11px] text-slate-400">Code Invite Only</div>
              </div>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold uppercase text-slate-400">Match Format</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMode('arena_ffa')}
                className={`flex-1 py-2 text-xs font-bold rounded border ${
                  mode === 'arena_ffa'
                    ? 'bg-red-600 border-red-500 text-white'
                    : 'bg-[#121729] border-slate-800 text-slate-400'
                }`}
              >
                Free-For-All
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('arena_duel');
                  setMaxPlayers(2);
                }}
                className={`flex-1 py-2 text-xs font-bold rounded border ${
                  mode === 'arena_duel'
                    ? 'bg-red-600 border-red-500 text-white'
                    : 'bg-[#121729] border-slate-800 text-slate-400'
                }`}
              >
                1v1 Duel
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold uppercase text-slate-400">Max Players</span>
            <div className="flex gap-2">
              {[2, 3, 4].map((cap) => (
                <button
                  key={cap}
                  type="button"
                  disabled={mode === 'arena_duel' && cap !== 2}
                  onClick={() => setMaxPlayers(cap)}
                  className={`flex-1 py-2 text-xs font-mono-num font-bold rounded border ${
                    maxPlayers === cap
                      ? 'bg-sky-500 border-sky-400 text-slate-950'
                      : 'bg-[#121729] border-slate-800 text-slate-300 disabled:opacity-40'
                  }`}
                >
                  {cap}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-semibold uppercase text-slate-400">
            Rounds to Win Match
          </span>
          <div className="grid grid-cols-4 gap-2">
            {[
              { val: 1, label: '1 Win' },
              { val: 2, label: 'First to 2' },
              { val: 3, label: 'First to 3' },
              { val: 5, label: 'First to 5' },
            ].map((opt) => (
              <button
                key={opt.val}
                type="button"
                data-testid={`wins-required-${opt.val}`}
                onClick={() => setWinsRequired(opt.val)}
                className={`py-2 text-xs font-bold rounded border ${
                  winsRequired === opt.val
                    ? 'bg-amber-500 border-amber-400 text-slate-950'
                    : 'bg-[#121729] border-slate-800 text-slate-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="submit"
          className="w-full py-3 bg-red-600 hover:bg-red-500 text-white font-display text-lg font-bold uppercase tracking-wider rounded border border-red-400/50"
        >
          Create & Open Waiting Room
        </button>
      </form>
    </div>
  );
};

interface JoinLobbyProps {
  errorMessage: string | null;
  onJoin: (code: string) => void;
  onBack: () => void;
}

export const JoinLobbyScreen: React.FC<JoinLobbyProps> = ({ errorMessage, onJoin, onBack }) => {
  const [code, setCode] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (cleaned.length < 4) {
      setLocalError('Enter a valid lobby code (e.g. SHIB7K).');
      return;
    }
    setLocalError(null);
    onJoin(cleaned);
  };

  const err = localError || errorMessage;

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center p-4 sm:p-6"
      style={{ background: 'rgba(8, 10, 18, 0.94)' }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-[#0e1220] border border-slate-800 rounded-md p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-sky-400 uppercase">
              Direct Code Entry
            </p>
            <h2 className="font-display text-3xl font-bold text-white uppercase">Join Lobby</h2>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="px-3.5 py-2 bg-[#161c31] hover:bg-[#1f2742] text-slate-200 text-xs font-semibold rounded border border-slate-700"
          >
            Back
          </button>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="join-lobby-code" className="block text-xs font-semibold uppercase text-slate-400">
            Lobby Code
          </label>
          <input
            id="join-lobby-code"
            type="text"
            maxLength={8}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="E.G. JJK492"
            className="w-full px-4 py-3 bg-[#121729] border border-slate-700 focus:border-sky-400 focus:outline-none rounded text-center font-mono-num text-2xl tracking-[0.28em] text-white uppercase"
          />
        </div>

        {err && (
          <div role="alert" className="px-3.5 py-2 rounded bg-red-950/70 border border-red-500 text-xs text-red-200">
            {err}
          </div>
        )}

        <button
          type="submit"
          className="w-full py-3 bg-sky-500 hover:bg-sky-400 text-slate-950 font-display text-lg font-bold uppercase tracking-wider rounded"
        >
          Join Lobby
        </button>
      </form>
    </div>
  );
};

interface WaitingRoomProps {
  lobby: LobbySummary;
  localPlayerId: string | null;
  errorMessage: string | null;
  onSelectCharacter: (charId: PlayableId) => void;
  onToggleReady: () => void;
  onStartMatch: () => void;
  onLeaveLobby: () => void;
}

export const WaitingRoomScreen: React.FC<WaitingRoomProps> = ({
  lobby,
  localPlayerId,
  errorMessage,
  onSelectCharacter,
  onToggleReady,
  onStartMatch,
  onLeaveLobby,
}) => {
  const [copied, setCopied] = useState(false);
  const localPlayer = lobby.players.find((p) => p.id === localPlayerId);
  const isHost = lobby.hostId === localPlayerId;
  const connectedCount = lobby.players.filter((p) => p.connected).length;
  const canStart = isHost && connectedCount >= 2;

  const copyCode = () => {
    navigator.clipboard?.writeText(lobby.code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center p-4 sm:p-6 overflow-y-auto overflow-x-hidden"
      style={{ background: 'rgba(8, 10, 18, 0.94)' }}
    >
      <div className="w-full max-w-5xl bg-[#0e1220] border border-slate-800 rounded-md p-5 sm:p-7 space-y-5 my-auto">
        {/* Header with Lobby Code */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-sky-400 font-semibold uppercase tracking-widest">
              <span>{lobby.isPublic ? 'Public Lobby' : 'Private Lobby'}</span>
              <span>·</span>
              <span>{lobby.mode === 'arena_duel' ? '1v1 Duel' : 'Free-For-All'}</span>
              <span>·</span>
              <span className="text-amber-300">First to {lobby.winsRequired ?? 1}</span>
            </div>
            <h2 className="font-display text-3xl font-bold text-white uppercase">{lobby.name}</h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 px-3.5 py-2 rounded bg-[#121729] border border-sky-500/50">
              <span className="text-xs text-slate-400 uppercase">Code:</span>
              <span
                data-testid="waiting-lobby-code"
                className="font-mono-num text-lg font-bold text-sky-300 tracking-widest"
              >
                {lobby.code}
              </span>
              <button
                type="button"
                onClick={copyCode}
                aria-label="Copy lobby code"
                className="p-1 text-slate-300 hover:text-white"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>

            <button
              type="button"
              onClick={onLeaveLobby}
              className="px-4 py-2 bg-[#1a1523] hover:bg-red-950/60 text-red-200 text-sm font-semibold rounded border border-red-800/70"
            >
              Leave Lobby
            </button>
          </div>
        </div>

        {errorMessage && (
          <div role="alert" className="px-4 py-2.5 rounded bg-red-950/70 border border-red-500 text-sm text-red-200">
            {errorMessage}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[1.3fr_1fr] gap-6">
          {/* Connected Players Roster */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
              <span className="flex items-center gap-1.5">
                <Users className="w-4 h-4 text-sky-400" />
                Connected Players ({lobby.players.length} / {lobby.maxPlayers})
              </span>
              <span>Host: {lobby.hostName}</span>
            </div>

            <div className="space-y-2">
              {lobby.players.map((p) => {
                const cfg = PLAYABLE_FIGHTERS[p.characterId];
                const isMe = p.id === localPlayerId;
                return (
                  <div
                    key={p.id}
                    className={`p-3.5 rounded border flex items-center justify-between gap-3 ${
                      isMe ? 'bg-[#172038] border-sky-400/70' : 'bg-[#121729] border-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-2 h-9 rounded-sm shrink-0"
                        style={{ backgroundColor: cfg.primaryColor }}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-white truncate">{p.name}</span>
                          {p.isHost && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold uppercase">
                              <Crown className="w-3 h-3" /> Host
                            </span>
                          )}
                          {isMe && (
                            <span className="text-[10px] font-bold uppercase text-sky-300">(You)</span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400">{cfg.name}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {!p.connected && (
                        <span className="text-[11px] text-amber-400 font-semibold">Reconnecting...</span>
                      )}
                      <span
                        className={`px-2.5 py-1 rounded text-[11px] font-bold uppercase ${
                          p.isHost || p.ready
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {p.isHost ? 'Host Ready' : p.ready ? 'Ready' : 'Waiting'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Character Switch & Start Controls */}
          <div className="bg-[#121729] border border-slate-800 rounded p-4 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Your Character Selection ({PLAYABLE_IDS.length} Fighters)
              </div>
              <div className="max-h-64 overflow-y-auto grid grid-cols-1 gap-1.5 pr-1">
                {PLAYABLE_IDS.map((fid) => {
                  const f = PLAYABLE_FIGHTERS[fid];
                  const active = localPlayer?.characterId === fid;
                  return (
                    <button
                      key={fid}
                      type="button"
                      onClick={() => onSelectCharacter(fid)}
                      className={`px-3 py-2 rounded border text-left flex items-center justify-between text-xs ${
                        active
                          ? 'bg-[#1c2644] border-sky-400 text-white font-bold'
                          : 'bg-[#0c101d] border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <span>{f.name}</span>
                      <span style={{ color: f.primaryColor }}>{f.archetype}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-slate-800">
              {!isHost && (
                <button
                  type="button"
                  onClick={onToggleReady}
                  className={`w-full py-3 font-display text-base font-bold uppercase tracking-wider rounded ${
                    localPlayer?.ready
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                  }`}
                >
                  {localPlayer?.ready ? 'Ready — Click to Unready' : 'Mark Ready'}
                </button>
              )}

              {isHost && (
                <>
                  <button
                    type="button"
                    disabled={!canStart}
                    onClick={onStartMatch}
                    className={`w-full py-3 font-display text-lg font-bold uppercase tracking-wider rounded border ${
                      canStart
                        ? 'bg-red-600 hover:bg-red-500 text-white border-red-400/50'
                        : 'bg-slate-800 text-slate-500 border-slate-700 cursor-not-allowed'
                    }`}
                  >
                    Start Online Match
                  </button>
                  {!canStart && (
                    <p className="text-xs text-slate-400 text-center">
                      Waiting for at least 1 more player to join code{' '}
                      <strong className="text-sky-300 font-mono-num">{lobby.code}</strong>...
                    </p>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
