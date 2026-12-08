import React from 'react';
import { Award, LogIn, LogOut, Trash2, Trophy, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { PLAYABLE_FIGHTERS } from '../game/rosterData';
import type { MatchRecordData, SorcererProfileData } from '../lib/firebaseService';

interface CareerModalProps {
  open: boolean;
  user: User | null;
  authReady: boolean;
  authError: string | null;
  profile: SorcererProfileData | null;
  matches: MatchRecordData[];
  onSignIn: () => void;
  onSignOut: () => void;
  onDeleteMatch: (matchId: string) => void;
  onClose: () => void;
}

export const CareerModal: React.FC<CareerModalProps> = ({
  open,
  user,
  authReady,
  authError,
  profile,
  matches,
  onSignIn,
  onSignOut,
  onDeleteMatch,
  onClose,
}) => {
  if (!open) return null;

  const winRate =
    profile && profile.matchesPlayed > 0
      ? Math.round((profile.wins / profile.matchesPlayed) * 100)
      : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto"
      style={{ background: 'rgba(6, 8, 15, 0.86)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Sorcerer Career & Match History"
    >
      <div className="w-full max-w-3xl bg-[#0e1220] border border-slate-700 rounded-md p-6 space-y-5 my-auto max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-400">
              Cloud-Synced Sorcerer Record
            </p>
            <h2 className="font-display text-3xl font-bold text-white uppercase">
              Sorcerer Profile &amp; Match History
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 bg-[#161c31] hover:bg-[#1f2742] text-slate-300 rounded border border-slate-700"
            aria-label="Close Profile"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {authError && (
          <div className="p-3 rounded bg-red-950/60 border border-red-600/60 text-xs text-red-200">
            {authError}
          </div>
        )}

        {!authReady ? (
          <div className="py-10 text-center text-sm text-slate-400">
            Verifying sorcerer session...
          </div>
        ) : !user ? (
          <div className="py-10 px-4 text-center space-y-4 bg-[#121729] border border-slate-800 rounded">
            <Trophy className="w-10 h-10 text-amber-400 mx-auto" />
            <div className="space-y-1 max-w-md mx-auto">
              <h3 className="font-display text-2xl font-bold text-white uppercase">
                Sign In With Google
              </h3>
              <p className="text-sm text-slate-300">
                Persist your Sorcerer callsign, FPS sensitivity &amp; FOV settings, lifetime Black
                Flashes, and match logs across devices.
              </p>
            </div>
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-2 px-6 py-3 bg-sky-600 hover:bg-sky-500 text-white font-display text-lg font-bold uppercase tracking-wider rounded border border-sky-400/50 transition-colors"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In With Google</span>
            </button>
          </div>
        ) : (
          <div className="space-y-5 overflow-y-auto pr-1">
            {/* Account Summary Banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded bg-[#121729] border border-slate-800">
              <div className="space-y-0.5">
                <div className="text-xs text-sky-400 font-semibold uppercase tracking-wider">
                  Signed In Sorcerer
                </div>
                <div className="font-display text-2xl font-bold text-white">
                  {profile?.callsign ?? user.displayName ?? 'Sorcerer'}
                </div>
                <div className="text-xs text-slate-400">{user.email}</div>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-[#161c31] hover:bg-[#1f2742] text-slate-200 text-xs font-semibold rounded border border-slate-700"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>

            {/* Career Stat Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 font-mono-num">
              <div className="p-3 rounded bg-[#121729] border border-slate-800">
                <div className="text-[11px] text-slate-400 uppercase">Matches</div>
                <div className="text-xl font-bold text-white">{profile?.matchesPlayed ?? 0}</div>
              </div>
              <div className="p-3 rounded bg-[#121729] border border-slate-800">
                <div className="text-[11px] text-slate-400 uppercase">Win Rate</div>
                <div className="text-xl font-bold text-emerald-400">{winRate}%</div>
              </div>
              <div className="p-3 rounded bg-[#121729] border border-slate-800">
                <div className="text-[11px] text-slate-400 uppercase">Eliminations</div>
                <div className="text-xl font-bold text-sky-400">{profile?.kills ?? 0}</div>
              </div>
              <div className="p-3 rounded bg-[#121729] border border-slate-800">
                <div className="text-[11px] text-slate-400 uppercase">Black Flashes</div>
                <div className="text-xl font-bold text-red-400">{profile?.blackFlashes ?? 0}</div>
              </div>
              <div className="p-3 rounded bg-[#121729] border border-slate-800 col-span-2 sm:col-span-1">
                <div className="text-[11px] text-slate-400 uppercase">Total DMG</div>
                <div className="text-xl font-bold text-amber-300">
                  {profile?.totalDamageDealt ?? 0}
                </div>
              </div>
            </div>

            {/* Match History Table */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-amber-400" />
                  Recent Matches ({matches.length})
                </span>
              </div>
              {matches.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-400 bg-[#121729] border border-slate-800 rounded">
                  Complete any Solo or Online Multiplayer match while signed in to record your
                  combat history.
                </div>
              ) : (
                <div className="space-y-2">
                  {matches.map((m) => {
                    const cfg = PLAYABLE_FIGHTERS[m.characterId];
                    return (
                      <div
                        key={m.id}
                        className="p-3 rounded bg-[#121729] border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`px-2 py-0.5 rounded font-bold uppercase ${
                              m.isVictory
                                ? 'bg-emerald-950 text-emerald-300 border border-emerald-700/50'
                                : 'bg-red-950 text-red-300 border border-red-700/50'
                            }`}
                          >
                            {m.isVictory ? 'WIN' : 'LOSS'}
                          </span>
                          <div className="min-w-0">
                            <div className="font-semibold text-white truncate">
                              {cfg.name} · vs {m.opponentName}
                            </div>
                            <div className="text-[11px] text-slate-400 uppercase">
                              {m.mode.replace('_', ' ')} · {m.clearTimeSec.toFixed(1)}s
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-4 font-mono-num text-slate-300">
                          <span>{m.kills} KO</span>
                          <span>{m.damageDealt} DMG</span>
                          <span>{m.blackFlashes} BF</span>
                          <button
                            type="button"
                            onClick={() => onDeleteMatch(m.id)}
                            className="p-1.5 text-slate-400 hover:text-red-400 rounded"
                            aria-label="Delete match entry"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
