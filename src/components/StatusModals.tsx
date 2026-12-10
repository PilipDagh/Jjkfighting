import React from 'react';
import { DEFAULT_SETTINGS, GameSettings, MatchSummary } from '../game/hudTypes';
import { PLAYABLE_FIGHTERS } from '../game/rosterData';

interface PauseModalProps {
  isMultiplayer: boolean;
  isOpenWorld?: boolean;
  onResume: () => void;
  onOpenSettings: () => void;
  onRestart: () => void;
  onReturnMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  isMultiplayer,
  isOpenWorld = false,
  onResume,
  onOpenSettings,
  onRestart,
  onReturnMenu,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isOpenWorld ? 'Exploration Paused' : 'Match Paused'}
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#070912]/85 p-4 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-md p-6 bg-[#101424] border border-slate-700 rounded-md space-y-5 my-auto">
        <div>
          <p className="text-xs tracking-widest uppercase text-sky-400 font-semibold">
            {isOpenWorld
              ? 'Shibuya Open World (Shared Instance Active)'
              : isMultiplayer
                ? 'Online Match Active (Live Server)'
                : 'Battle Suspended'}
          </p>
          <h2 className="font-display text-3xl font-bold text-white uppercase">
            {isOpenWorld ? 'Exploration Paused' : 'Match Paused'}
          </h2>
        </div>

        <div className="text-xs text-slate-300 space-y-1 border-y border-slate-800 py-3">
          {isOpenWorld ? (
            <>
              <p>Mouse Look (Click Street to Lock) · WASD Move · Space Jump · Shift Dash</p>
              <p>E Interact with Shrines / Terminals / Caches · Tab Character Dossier · M Mute</p>
            </>
          ) : (
            <>
              <p>Mouse Look (Click Arena to Lock) · WASD Move · Space Jump</p>
              <p>Left-Click / J Light · Right-Click / K Heavy · Shift / Q Dash · E / L Guard</p>
              <p>1–4 Cursed Techniques · F Awaken · X Finisher · G Domain · T 0.2s Domain · C Simple Domain</p>
            </>
          )}
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-display text-base font-bold uppercase tracking-wider rounded"
          >
            {isOpenWorld ? 'Resume Exploration' : 'Resume Combat'}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full py-2.5 bg-[#191f35] hover:bg-[#222a47] text-white text-sm font-semibold rounded border border-slate-700"
          >
            Settings
          </button>
          {!isMultiplayer && !isOpenWorld && (
            <button
              type="button"
              onClick={onRestart}
              className="w-full py-2.5 bg-[#191f35] hover:bg-[#222a47] text-white text-sm font-semibold rounded border border-slate-700"
            >
              Restart Match
            </button>
          )}
          <button
            type="button"
            onClick={onReturnMenu}
            className="w-full py-2.5 bg-transparent hover:bg-red-950/50 text-red-200 text-sm font-semibold rounded border border-red-900/60"
          >
            {isOpenWorld
              ? 'Leave Open World & Return to Main Menu'
              : isMultiplayer
                ? 'Leave Match & Return to Main Menu'
                : 'Return to Main Menu'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ settings, onChange, onClose }) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#070912]/88 p-4 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-lg p-6 bg-[#101424] border border-slate-700 rounded-md space-y-5 my-auto">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <p className="text-xs tracking-widest uppercase text-sky-400 font-semibold">
              FPS & Audio Preferences
            </p>
            <h2 className="font-display text-3xl font-bold text-white uppercase">Settings</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 bg-[#191f35] hover:bg-[#222a47] text-slate-200 text-xs font-semibold rounded border border-slate-700"
          >
            Close
          </button>
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-semibold">
              <label htmlFor="setting-sens" className="text-slate-300 uppercase">
                Mouse Sensitivity
              </label>
              <span className="font-mono-num text-sky-300">{settings.mouseSensitivity.toFixed(2)}x</span>
            </div>
            <input
              id="setting-sens"
              type="range"
              min="0.3"
              max="2.5"
              step="0.05"
              value={settings.mouseSensitivity}
              onChange={(e) =>
                onChange({ ...settings, mouseSensitivity: parseFloat(e.target.value) })
              }
              className="w-full accent-sky-400"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-semibold">
              <label htmlFor="setting-fov" className="text-slate-300 uppercase">
                First-Person Field of View (FOV)
              </label>
              <span className="font-mono-num text-sky-300">{settings.fov}°</span>
            </div>
            <input
              id="setting-fov"
              type="range"
              min="65"
              max="105"
              step="1"
              value={settings.fov}
              onChange={(e) => onChange({ ...settings, fov: parseInt(e.target.value, 10) })}
              className="w-full accent-sky-400"
            />
          </div>

          <div className="flex items-center justify-between p-3 rounded bg-[#0c101d] border border-slate-800">
            <label htmlFor="setting-invert-y" className="text-sm text-slate-200 font-medium">
              Invert Mouse Y-Axis
            </label>
            <input
              id="setting-invert-y"
              type="checkbox"
              checked={settings.invertY}
              onChange={(e) => onChange({ ...settings, invertY: e.target.checked })}
              className="w-4 h-4 accent-sky-400"
            />
          </div>

          <div className="flex items-center justify-between p-3 rounded bg-[#0c101d] border border-slate-800">
            <label htmlFor="setting-mute" className="text-sm text-slate-200 font-medium">
              Mute Sound Effects
            </label>
            <input
              id="setting-mute"
              type="checkbox"
              checked={settings.muted}
              onChange={(e) => onChange({ ...settings, muted: e.target.checked })}
              className="w-4 h-4 accent-sky-400"
            />
          </div>

          <div className="flex items-center justify-between p-3 rounded bg-[#0c101d] border border-slate-800">
            <div>
              <label htmlFor="setting-mobile-controls" className="text-sm text-slate-200 font-medium block">
                Mobile Controls
              </label>
              <span className="text-[11px] text-slate-400">
                On-screen touch joystick, camera drag & combat buttons
              </span>
            </div>
            <input
              id="setting-mobile-controls"
              data-testid="setting-mobile-controls"
              type="checkbox"
              checked={settings.mobileControls}
              onChange={(e) => onChange({ ...settings, mobileControls: e.target.checked })}
              className="w-4 h-4 accent-sky-400"
            />
          </div>
        </div>

        <div className="flex justify-between gap-3 pt-2 border-t border-slate-800">
          <button
            type="button"
            onClick={() => onChange(DEFAULT_SETTINGS)}
            className="px-4 py-2 bg-[#161c31] hover:bg-[#1f2742] text-slate-300 text-xs font-semibold rounded border border-slate-700"
          >
            Reset Defaults
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 bg-sky-500 hover:bg-sky-400 text-slate-950 font-display text-base font-bold uppercase tracking-wider rounded"
          >
            Save & Close
          </button>
        </div>
      </div>
    </div>
  );
};

interface MatchResultsProps {
  summary: MatchSummary;
  onRematch: () => void;
  onReturnLobby?: () => void;
  onReturnMainMenu: () => void;
}

export const MatchResultsScreen: React.FC<MatchResultsProps> = ({
  summary,
  onRematch,
  onReturnLobby,
  onReturnMainMenu,
}) => {
  const showThroneVictory = summary.isVictory && Boolean(summary.winnerCharacterId);

  if (showThroneVictory) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Victory Throne"
        data-testid="victory-throne-overlay"
        className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between p-4 sm:p-6 overflow-y-auto"
      >
        {/* Top Victory Banner — Center stays open so Sukuna's Bone/Skull Throne + seated 3D winner rig shine through */}
        <div className="mx-auto text-center space-y-1 px-6 py-3 rounded-md bg-[#09080f]/85 border border-red-500/60 pointer-events-auto">
          <p className="text-xs font-bold tracking-[0.26em] text-amber-300 uppercase">
            {summary.isMultiplayer
              ? `Online Arena Champion${(summary.winsRequired ?? 1) > 1 ? ` · First to ${summary.winsRequired}` : ''}`
              : 'Shibuya Arena Victor'}
          </p>
          <h2
            data-testid="victory-winner-headline"
            className="font-display text-3xl sm:text-5xl font-black text-white uppercase tracking-wider"
          >
            {summary.winnerName.toUpperCase()} WON!!
          </h2>
          <p className="text-xs text-slate-300 font-mono-num">
            {PLAYABLE_FIGHTERS[summary.winnerCharacterId!]?.name} · {summary.clearTime.toFixed(1)}s ·{' '}
            {summary.structuresCollapsed} Collapsed
          </p>
        </div>

        {/* Bottom Compact Standings + Action Buttons */}
        <div className="w-full max-w-3xl mx-auto p-4 sm:p-5 bg-[#0e0f1a]/92 border border-slate-700/90 rounded-md space-y-4 pointer-events-auto">
          <div className="overflow-x-auto border border-slate-800 rounded bg-[#090b14]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#13182b] text-[10px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">Player</th>
                  <th className="px-3 py-2">Fighter</th>
                  <th className="px-3 py-2 text-right">KOs</th>
                  <th className="px-3 py-2 text-right">Damage</th>
                  <th className="px-3 py-2 text-right">Black Flash</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 font-mono-num">
                {summary.standings.map((row) => {
                  const cfg = PLAYABLE_FIGHTERS[row.characterId];
                  const rw = summary.roundWins?.[row.id];
                  return (
                    <tr key={row.id}>
                      <td className="px-3 py-2 font-bold text-amber-300">{row.placement}</td>
                      <td className="px-3 py-2 font-sans font-semibold text-white">
                        {row.name}
                        {rw !== undefined && (summary.winsRequired ?? 1) > 1 && (
                          <span className="ml-2 text-[10px] font-mono-num text-emerald-300">
                            ({rw}W)
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 font-sans text-slate-300">{cfg?.name ?? row.characterId}</td>
                      <td className="px-3 py-2 text-right text-white">{row.kills}</td>
                      <td className="px-3 py-2 text-right text-emerald-300">{row.damageDealt}</td>
                      <td className="px-3 py-2 text-right text-red-400">{row.blackFlashes}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              data-start="true"
              onClick={onRematch}
              className="flex-1 min-w-36 py-2.5 bg-red-600 hover:bg-red-500 text-white font-display text-base font-bold uppercase tracking-wider rounded"
            >
              Rematch
            </button>
            {summary.isMultiplayer && onReturnLobby && (
              <button
                type="button"
                onClick={onReturnLobby}
                className="flex-1 min-w-36 py-2.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-display text-base font-bold uppercase tracking-wider rounded"
              >
                Return to Lobby
              </button>
            )}
            <button
              type="button"
              onClick={onReturnMainMenu}
              className="flex-1 min-w-36 py-2.5 bg-[#191f35] hover:bg-[#222a47] text-slate-200 text-sm font-semibold rounded border border-slate-700"
            >
              Return to Main Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={summary.isVictory ? 'Victory' : 'Defeat'}
      data-testid="defeat-results-modal"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#070912]/90 p-4 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-3xl p-6 sm:p-7 bg-[#101424] border border-slate-700 rounded-md space-y-6 my-auto">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <p
              className={`text-xs tracking-[0.2em] uppercase font-semibold ${
                summary.isVictory ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {summary.isMultiplayer ? 'Online Shibuya Match Complete' : 'Shibuya Encounter Complete'}
            </p>
            <h2 className="font-display text-4xl font-bold text-white uppercase mt-1">
              {summary.isVictory ? `${summary.winnerName} WON!!` : 'Defeat'}
            </h2>
            <p className="text-sm text-slate-300 mt-1">
              Winner: <strong className="text-white">{summary.winnerName}</strong>
            </p>
          </div>
          <div className="text-right font-mono-num text-xs text-slate-400 space-y-0.5">
            <div>Match Duration: {summary.clearTime.toFixed(1)}s</div>
            <div>Structures Collapsed: {summary.structuresCollapsed}</div>
          </div>
        </div>

        {/* Standings Table */}
        <div className="overflow-x-auto border border-slate-800 rounded bg-[#0b0e19]">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-[#13182b] text-[11px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-3 py-2.5">#</th>
                <th className="px-3 py-2.5">Player</th>
                <th className="px-3 py-2.5">Fighter</th>
                <th className="px-3 py-2.5 text-right">KOs</th>
                <th className="px-3 py-2.5 text-right">Damage</th>
                <th className="px-3 py-2.5 text-right">Max Combo</th>
                <th className="px-3 py-2.5 text-right">Black Flash</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 font-mono-num">
              {summary.standings.map((row) => {
                const cfg = PLAYABLE_FIGHTERS[row.characterId];
                return (
                  <tr key={row.id} className="hover:bg-[#121729]/60">
                    <td className="px-3 py-2.5 font-bold text-amber-300">{row.placement}</td>
                    <td className="px-3 py-2.5 font-sans font-semibold text-white">{row.name}</td>
                    <td className="px-3 py-2.5 font-sans text-slate-300">{cfg?.name ?? row.characterId}</td>
                    <td className="px-3 py-2.5 text-right text-white">{row.kills}</td>
                    <td className="px-3 py-2.5 text-right text-emerald-300">{row.damageDealt}</td>
                    <td className="px-3 py-2.5 text-right text-sky-300">{row.maxCombo}</td>
                    <td className="px-3 py-2.5 text-right text-red-400">{row.blackFlashes}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onRematch}
            className="flex-1 min-w-36 py-3 bg-red-600 hover:bg-red-500 text-white font-display text-base font-bold uppercase tracking-wider rounded"
          >
            Rematch
          </button>
          {summary.isMultiplayer && onReturnLobby && (
            <button
              type="button"
              onClick={onReturnLobby}
              className="flex-1 min-w-36 py-3 bg-sky-500 hover:bg-sky-400 text-slate-950 font-display text-base font-bold uppercase tracking-wider rounded"
            >
              Return to Lobby
            </button>
          )}
          <button
            type="button"
            onClick={onReturnMainMenu}
            className="flex-1 min-w-36 py-3 bg-[#191f35] hover:bg-[#222a47] text-slate-200 text-sm font-semibold rounded border border-slate-700"
          >
            Return to Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};
