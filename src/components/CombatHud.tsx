import React, { useEffect, useRef } from 'react';
import { MousePointer, Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { DummyPolicy, MEGUMI_SUMMONS, StunReason } from '../game/combatEngine';
import { HudSnapshot } from '../game/hudTypes';
import { PLAYABLE_FIGHTERS } from '../game/rosterData';

interface CombatHudProps {
  hud: HudSnapshot;
  isPointerLocked: boolean;
  latencyMs: number | null;
  muted: boolean;
  onRequestLock: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onReset: () => void;
  onSetDummyPolicy: (policy: DummyPolicy) => void;
  onToggleHitboxInfo: () => void;
  mobileControls?: boolean;
}

const UV_STREAMS = [
  '∞ 0101 無量空処 INFORMATION OVERLOAD 9876543210 ABCDEFG ∞ 01100110',
  '無量空処 INFINITE VOID SENSORY FLOOD 3.1415926535 XYZ 0xFFFF ∞ 42',
  '00110101 11001010 OVERFLOW ∞ ALL ACTIONS BECOME MEANINGLESS ∞ 999',
  'LIMITLESS EXPANSION 8472910472 ABCDEFGHIJKLMNOPQRSTUVWXYZ ∞ 無量',
  '10101010 UNLIMITED VOID 01010101 PERCEPTION LOCKED ∞ 0xDEAD 777777',
  'SENSORY OVERLOAD ∞ ΔΣΠΩαβγ 0123456789 INFINITE PROCESSING ∞ 99',
  '∞ 無量空処 ZERO LATENCY FLOOD 299792458 m/s ∞ QED ABCDEF 010101',
  'ALL KNOWLEDGE FORCED AT ONCE ∞ 602214076 1618033988 ∞ 無量空処',
];

function getStunBannerText(reason: StunReason): { title: string; color: string } | null {
  switch (reason) {
    case 'unlimited_void':
      return { title: 'UNLIMITED VOID — SENSORY OVERLOAD!', color: '#38bdf8' };
    case 'frame_freeze':
      return { title: '24-FPS FRAME FREEZE!', color: '#c084fc' };
    case 'curse_speech':
      return { title: "CURSED SPEECH — DON'T MOVE!", color: '#a855f7' };
    case 'guard_break':
      return { title: 'GUARD BROKEN!', color: '#ef4444' };
    case 'counter':
      return { title: 'PARRY STAGGERED!', color: '#34d399' };
    case 'gravity_crush':
      return { title: 'ANTIGRAVITY CRUSH!', color: '#a855f7' };
    case 'soul_shock':
      return { title: 'SOUL TRANSFIGURATION SHOCK!', color: '#f472b6' };
    case 'black_flash':
      return { title: 'BLACK FLASH IMPACT!', color: '#ef4444' };
    case 'stagger':
      return { title: 'STAGGERED!', color: '#fbbf24' };
    default:
      return null;
  }
}

export const CombatHud: React.FC<CombatHudProps> = ({
  hud,
  isPointerLocked,
  latencyMs,
  muted,
  onRequestLock,
  onToggleMute,
  onPause,
  onReset,
  onSetDummyPolicy,
  onToggleHitboxInfo,
  mobileControls = false,
}) => {
  const playerCfg = PLAYABLE_FIGHTERS[hud.player.characterId];
  const activeSkills = hud.player.isAwakened ? playerCfg.ultimateSkills : playerCfg.skills;
  const pGhostRef = useRef<number>(hud.player.hp);
  const leadOpp = hud.opponents[0] ?? null;

  useEffect(() => {
    const t = setTimeout(() => {
      pGhostRef.current = hud.player.hp;
    }, 320);
    return () => clearTimeout(t);
  }, [hud.player.hp]);

  const pHpPct = Math.max(0, Math.min(100, (hud.player.hp / hud.player.maxHp) * 100));
  const pGhostPct = Math.max(pHpPct, Math.min(100, (pGhostRef.current / hud.player.maxHp) * 100));
  const pCePct = Math.max(0, Math.min(100, (hud.player.ce / hud.player.maxCe) * 100));
  const pGuardPct = Math.max(0, Math.min(100, hud.player.guardMeter));

  const playerStatusList: string[] = [];
  if (hud.player.isJackpot) playerStatusList.push(`JACKPOT ${hud.player.jackpotTimer.toFixed(1)}s`);
  else if (hud.player.isAwakened) playerStatusList.push(`AWAKENED ${hud.player.awakeningTimer.toFixed(1)}s`);
  if (hud.player.executionerSwordTimer > 0) {
    playerStatusList.push(`EXECUTIONER SWORD ${hud.player.executionerSwordTimer.toFixed(1)}s`);
  }
  if (hud.player.confiscatedTimer > 0) {
    playerStatusList.push(`CONFISCATED ${hud.player.confiscatedTimer.toFixed(1)}s`);
  }
  if (hud.player.slowTimer > 0) playerStatusList.push(`SLOWED ${hud.player.slowTimer.toFixed(1)}s`);
  if (hud.player.blackFlashZoneTimer > 0) playerStatusList.push(`ZONE ${hud.player.blackFlashZoneTimer.toFixed(1)}s`);
  if (hud.player.predatorStateTimer > 0) playerStatusList.push(`PREDATOR ${hud.player.predatorStateTimer.toFixed(1)}s`);
  if (hud.player.infinityActive) playerStatusList.push('INFINITY');
  if (hud.player.isBurnout) playerStatusList.push(`BURNOUT ${hud.player.burnoutTimer.toFixed(1)}s`);
  if (hud.player.simpleDomainTimer > 0) playerStatusList.push('SIMPLE DOMAIN');

  const stunBanner =
    hud.player.actionState === 'hitstun' ? getStunBannerText(hud.player.stunReason) : null;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-5 overflow-hidden">
      {/* Low-HP Subtle Vignette */}
      {pHpPct <= 25 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{ boxShadow: 'inset 0 0 90px rgba(220, 38, 38, 0.45)' }}
        />
      )}

      {/* Unlimited Void Layered Information Overload Screen Overlay */}
      {hud.player.actionState === 'hitstun' && hud.player.stunReason === 'unlimited_void' && (
        <div
          data-testid="unlimited-void-overlay"
          aria-hidden="true"
          className="fixed inset-0 z-20 pointer-events-none overflow-hidden bg-[#020817]/75"
        >
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 w-full h-[160%] -mt-12 px-2">
            {UV_STREAMS.map((line, i) => (
              <div
                key={i}
                className={`font-mono-num text-[11px] sm:text-xs font-extrabold tracking-widest uppercase leading-relaxed break-all select-none ${
                  i % 2 === 0 ? 'uv-stream-fall text-sky-300/85' : 'uv-stream-rise text-white/80'
                }`}
              >
                {`${line} ${line} ${line}`}
              </div>
            ))}
          </div>
          <div className="fixed inset-0 flex items-center justify-center">
            <div className="px-6 py-2 bg-[#020817]/90 border-2 border-sky-400 text-sky-300 font-display text-2xl sm:text-4xl font-black tracking-[0.25em] uppercase">
              無量空処 · UNLIMITED VOID
            </div>
          </div>
        </div>
      )}

      {/* Projected 3D Remote Fighter Overhead Nameplates & HP Bars */}
      {hud.projectedMarkers.map((m) => {
        const hpRatio = Math.max(0, Math.min(100, (m.hp / m.maxHp) * 100));
        return (
          <div
            key={m.id}
            className="fixed -translate-x-1/2 -translate-y-full pointer-events-none select-none text-center"
            style={{ left: `${m.xPct}%`, top: `${m.yPct}%` }}
          >
            <div className="px-2 py-0.5 bg-[#090c17]/90 border border-slate-700/90 rounded-sm whitespace-nowrap">
              <div className="text-[11px] font-bold text-white leading-tight flex items-center justify-center gap-1.5">
                <span>{m.name}</span>
                <span className="text-slate-400 font-normal">· {m.distance}m</span>
                {m.stunReason !== 'none' && (
                  <span className="px-1 bg-amber-500 text-slate-950 text-[9px] font-extrabold uppercase rounded-xs">
                    STUNNED
                  </span>
                )}
              </div>
              <div className="w-24 h-1.5 bg-slate-900 mt-0.5 overflow-hidden mx-auto">
                <div
                  className="h-full bg-red-500"
                  style={{ width: `${hpRatio}%` }}
                />
              </div>
            </div>
          </div>
        );
      })}

      {/* Center First-Person Reticle & Hitmarker */}
      <div
        aria-hidden="true"
        className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex items-center justify-center"
      >
        <div className="relative w-7 h-7 flex items-center justify-center">
          <span className="absolute top-0 w-0.5 h-2 bg-white/85" />
          <span className="absolute bottom-0 w-0.5 h-2 bg-white/85" />
          <span className="absolute left-0 h-0.5 w-2 bg-white/85" />
          <span className="absolute right-0 h-0.5 w-2 bg-white/85" />
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{ backgroundColor: playerCfg.primaryColor }}
          />
          {hud.hitmarkerActive && (
            <svg viewBox="0 0 24 24" className="absolute inset-0 w-7 h-7 stroke-red-400" strokeWidth="2.5">
              <path d="M4 4l5 5M20 4l-5 5M4 20l5-5M20 20l-5-5" />
            </svg>
          )}
        </div>
      </div>

      {/* TOP BAR */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-3 sm:gap-4">
        {/* Local Player Vitals */}
        <div className="max-w-sm space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2 min-w-0">
              <span className="font-display text-lg sm:text-xl font-bold tracking-wide text-white uppercase hud-stroke truncate">
                {hud.player.name}
              </span>
              {playerStatusList.length > 0 && (
                <span className="hidden sm:inline text-[11px] font-semibold text-sky-300 tracking-wider truncate">
                  {playerStatusList.join(' · ')}
                </span>
              )}
            </div>
            <span className="font-mono-num text-xs sm:text-sm font-bold text-white hud-stroke shrink-0">
              {Math.round(hud.player.hp)} / {hud.player.maxHp}
            </span>
          </div>

          <div className="relative h-3.5 bg-[#0d101c] border border-slate-700/80 overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 bg-amber-300/70 transition-all duration-300"
              style={{ width: `${pGhostPct}%` }}
            />
            <div
              className="absolute inset-y-0 left-0 transition-all duration-75"
              style={{
                width: `${pHpPct}%`,
                backgroundColor: pHpPct <= 25 ? '#ef4444' : '#10b981',
              }}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-2 gap-y-1 sm:gap-2">
            <div>
              <div className="flex justify-between text-[10px] sm:text-[11px] text-slate-300 font-mono-num">
                <span>{hud.player.usesCe ? 'CE' : 'STM'}</span>
                <span>{Math.round(hud.player.ce)}</span>
              </div>
              <div className="h-2 bg-[#0d101c] border border-slate-800">
                <div
                  className="h-full transition-all duration-75"
                  style={{
                    width: `${pCePct}%`,
                    backgroundColor: hud.player.usesCe ? '#38bdf8' : '#cbd5e1',
                  }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[10px] sm:text-[11px] text-blue-300 font-mono-num">
                <span>
                  <span className="sm:hidden">GRD</span>
                  <span className="hidden sm:inline">GUARD</span>
                </span>
                <span>{Math.round(pGuardPct)}%</span>
              </div>
              <div className="h-2 bg-[#0d101c] border border-slate-800">
                <div
                  className="h-full transition-all duration-75"
                  style={{
                    width: `${pGuardPct}%`,
                    backgroundColor: pGuardPct < 35 ? '#ef4444' : '#60a5fa',
                  }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[10px] sm:text-[11px] text-amber-300 font-mono-num">
                <span>
                  <span className="sm:hidden">AWK</span>
                  <span className="hidden sm:inline">AWK [F]</span>
                </span>
                <span>{Math.round(hud.player.awakeningGauge)}%</span>
              </div>
              <div className="h-2 bg-[#0d101c] border border-slate-800">
                <div
                  className="h-full bg-amber-400 transition-all duration-75"
                  style={{ width: `${hud.player.awakeningGauge}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[10px] sm:text-[11px] text-purple-300 font-mono-num">
                <span>
                  <span className="sm:hidden">DOM</span>
                  <span className="hidden sm:inline">DOM [G]</span>
                </span>
                <span>{Math.round(hud.player.domainGauge)}%</span>
              </div>
              <div className="h-2 bg-[#0d101c] border border-slate-800">
                <div
                  className="h-full bg-purple-500 transition-all duration-75"
                  style={{ width: `${hud.player.domainGauge}%` }}
                />
              </div>
            </div>
          </div>

          {hud.player.comboCount > 1 && (
            <div className="pt-0.5">
              <span className="font-display text-2xl sm:text-3xl font-bold text-amber-400 hud-stroke font-mono-num">
                {hud.player.comboCount} HIT
              </span>
            </div>
          )}
        </div>

        {/* Center Match Clock & Utility Controls */}
        <div className="flex flex-col items-center gap-1.5 pointer-events-auto">
          <div className="px-3.5 py-1 bg-[#0e1220]/95 border border-slate-700/80 text-center">
            <div className="text-[10px] uppercase tracking-widest text-slate-400 whitespace-nowrap">
              {hud.isMultiplayer
                ? `${hud.winsRequired > 1 ? `Round ${hud.roundNumber} · FT${hud.winsRequired}` : 'Online Arena'}${latencyMs !== null ? ` · ${latencyMs}ms` : ''}`
                : hud.mode === 'training'
                  ? 'Training'
                  : hud.mode === 'boss_hunt'
                    ? 'Special Grade Hunt'
                    : 'Solo FPS Duel'}
            </div>
            <div className="font-display text-xl sm:text-2xl font-bold text-white font-mono-num leading-tight">
              {Math.floor(hud.matchTime)}s
            </div>
            {hud.isMultiplayer && hud.winsRequired > 1 && (
              <div className="text-[10px] font-mono-num text-amber-300 font-semibold">
                Rounds Won: {hud.roundWins[hud.player.id] ?? 0} / {hud.winsRequired}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-8 h-8 flex items-center justify-center bg-[#101423] border border-slate-700 hover:border-slate-500 text-slate-200 rounded"
              title="Mute [M]"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause match"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="w-8 h-8 flex items-center justify-center bg-[#101423] border border-slate-700 hover:border-slate-500 text-slate-200 rounded"
              title="Pause [P / Esc]"
            >
              <Pause className="w-4 h-4" />
            </button>
            {!hud.isMultiplayer && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Reset match"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onReset();
                }}
                className="w-8 h-8 flex items-center justify-center bg-[#101423] border border-slate-700 hover:border-slate-500 text-slate-200 rounded"
                title="Reset [R]"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Right Side: Multiplayer Roster OR Single Opponent Vitals */}
        <div className="max-w-sm ml-auto w-full space-y-1.5 text-right">
          {hud.isMultiplayer ? (
            <div className="space-y-1.5">
              {hud.opponents.map((opp) => {
                const hpPct = Math.max(0, Math.min(100, (opp.hp / opp.maxHp) * 100));
                return (
                  <div key={opp.id} className="bg-[#0e1220]/90 border border-slate-800 px-2.5 py-1.5 rounded-sm">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono-num text-slate-300">
                        {opp.alive ? `${Math.round(opp.hp)} HP` : 'KO'}
                      </span>
                      <span className="font-semibold text-white truncate">
                        {opp.name} ({opp.fighterName.split(' ').pop()})
                      </span>
                    </div>
                    <div className="h-1.5 bg-slate-900 mt-1 overflow-hidden">
                      <div
                        className="h-full bg-red-500 transition-all duration-75"
                        style={{ width: `${hpPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            leadOpp && (
              <>
                <div className="flex items-baseline justify-end sm:justify-between gap-1.5 flex-wrap-reverse sm:flex-nowrap">
                  <span className="font-mono-num text-[11px] sm:text-sm font-bold text-white hud-stroke whitespace-nowrap shrink-0">
                    {Math.round(leadOpp.hp)} / {leadOpp.maxHp}
                  </span>
                  <span className="font-display text-base sm:text-xl font-bold tracking-wide text-white uppercase hud-stroke truncate">
                    {leadOpp.name}
                  </span>
                </div>
                <div className="relative h-3.5 bg-[#0d101c] border border-slate-700/80 overflow-hidden">
                  <div
                    className="absolute inset-y-0 right-0 bg-red-500 transition-all duration-75"
                    style={{ width: `${Math.max(0, Math.min(100, (leadOpp.hp / leadOpp.maxHp) * 100))}%` }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-end gap-x-2 gap-y-0.5 text-[10px] sm:text-[11px] text-slate-300 font-mono-num">
                  <span className="whitespace-nowrap">
                    {leadOpp.usesCe ? 'CE' : 'STM'} {Math.round(leadOpp.ce)}
                  </span>
                  <span className="hidden sm:inline">·</span>
                  <span className="whitespace-nowrap">Guard {Math.round(leadOpp.guardMeter)}%</span>
                  <span className="hidden sm:inline">·</span>
                  <span className="whitespace-nowrap">
                    Destruction {hud.structuresCollapsed}/{hud.structuresTotal}
                  </span>
                </div>
              </>
            )
          )}
        </div>
      </div>

      {/* UPPER-CENTER CALLOUT, POINTER LOCK HINT, STUN BANNER & DOMAIN STATUS */}
      <div className="fixed top-36 sm:top-32 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-1.5 pointer-events-none">
        {!isPointerLocked && !mobileControls && (
          <button
            type="button"
            tabIndex={-1}
            onClick={onRequestLock}
            className="pointer-events-auto flex items-center gap-2 px-3.5 py-1 bg-[#0e1324]/95 border border-sky-400/70 rounded text-xs font-semibold text-sky-200 hover:bg-[#161f3a]"
          >
            <MousePointer className="w-3.5 h-3.5 text-sky-400" />
            <span>Click Arena to Lock Mouse · Esc Unlock · P Pause</span>
          </button>
        )}

        {stunBanner && (
          <div
            data-testid="stun-banner"
            className="px-5 py-1 bg-[#090b14]/95 border-2 font-display text-base sm:text-lg font-bold tracking-widest uppercase whitespace-nowrap"
            style={{ borderColor: stunBanner.color, color: stunBanner.color }}
          >
            {stunBanner.title}
          </div>
        )}

        {hud.calloutText && (
          <div className="px-5 py-1 bg-[#0b0e1a]/95 border border-slate-600/80 font-display text-base sm:text-lg font-bold tracking-wider text-white uppercase whitespace-nowrap">
            {hud.calloutText}
          </div>
        )}

        {hud.finisherBanner && (
          <div
            data-testid="finisher-banner"
            className="px-6 py-2.5 bg-[#090b15]/95 border-2 text-center shadow-lg"
            style={{ borderColor: hud.finisherBanner.color }}
          >
            <div
              className="text-[11px] font-bold tracking-[0.28em] uppercase"
              style={{ color: hud.finisherBanner.accentColor }}
            >
              {hud.finisherBanner.subtitle}
            </div>
            <div className="font-display text-xl sm:text-2xl font-black tracking-widest uppercase text-white">
              {hud.finisherBanner.name}
            </div>
          </div>
        )}

        {hud.roundIntermission && (
          <div
            data-testid="round-intermission-banner"
            className="px-6 py-2 bg-[#071310]/95 border-2 border-emerald-400 text-center"
          >
            <div className="font-display text-xl font-black text-emerald-300 uppercase tracking-widest">
              {hud.roundWinnerName ? `${hud.roundWinnerName} Wins Round ${hud.roundNumber}!` : `Round ${hud.roundNumber} Complete`}
            </div>
            <div className="text-xs text-slate-300 uppercase tracking-wider">
              Next Round Initializing...
            </div>
          </div>
        )}

        {hud.mahitoTelegraphActive && (
          <div
            data-testid="mahito-telegraph-alert"
            className="px-5 py-1.5 bg-[#1b0917]/95 border-2 border-pink-400 font-display text-sm sm:text-base font-black tracking-widest text-pink-200 uppercase animate-pulse"
          >
            IDLE TRANSFIGURATION INCOMING — GUARD / DASH / SIMPLE DOMAIN!
          </div>
        )}

        {hud.domainActive && !hud.clashActive && hud.domainOwnerCharacterId === 'naoya' && (
          <div
            data-testid="naoya-rule-banner"
            className="px-4 py-1 bg-[#140d1d]/95 border border-purple-400 text-purple-200 text-xs font-bold tracking-wider uppercase"
          >
            TIME CELL MOON PALACE: STAND STILL TO AVOID 24-FPS FREEZE!
          </div>
        )}

        {hud.player.isJackpot && (
          <div
            data-testid="hakari-jackpot-banner"
            className="px-5 py-1 bg-[#051b14]/95 border border-emerald-400 text-emerald-300 text-xs font-black tracking-widest uppercase"
          >
            4m11s FEVER ACTIVE · INFINITE CE & CONTINUOUS AUTO-RCT ({hud.player.jackpotTimer.toFixed(1)}s)
          </div>
        )}

        {hud.domainActive && !hud.clashActive && (
          <div
            className="px-4 py-1 bg-[#0b0e1a]/95 border text-xs font-semibold tracking-widest uppercase font-mono-num whitespace-nowrap"
            style={{ borderColor: hud.domainColor, color: '#f8fafc' }}
          >
            {hud.domainIsOpenBarrier ? 'Open-Barrier ' : ''}
            Domain ({hud.domainOwnerName}): {hud.domainName} · {hud.domainRemaining.toFixed(1)}s
          </div>
        )}

        {/* Hakari Idle Death Gamble Live Pachinko Widget */}
        {hud.domainActive && !hud.clashActive && hud.domainOwnerCharacterId === 'hakari' && (
          <div
            data-testid="hakari-gamble-hud"
            className="px-4 py-2 bg-[#071310]/95 border border-emerald-400 rounded text-center space-y-1 min-w-64"
          >
            <div className="flex items-center justify-center gap-2 font-mono-num text-xl font-black text-emerald-300">
              {hud.gambleReels.map((num, idx) => (
                <span
                  key={idx}
                  className={`w-8 h-8 flex items-center justify-center rounded border ${
                    num === 7
                      ? 'bg-emerald-500/25 border-emerald-400 text-amber-300'
                      : 'bg-slate-900 border-slate-700 text-white'
                  }`}
                >
                  {hud.gamblePhase === 'riichi' && idx === 2 ? '?' : num}
                </span>
              ))}
            </div>
            <div className="font-display text-xs font-bold tracking-wider text-amber-300 uppercase">
              {hud.gambleStageLabel}
            </div>
            <div className="text-[11px] text-slate-300">{hud.gambleOddsText}</div>
          </div>
        )}
      </div>

      {/* Megumi Ten Shadows Hold-[V] + Mouse Wheel Selector */}
      {hud.megumiWheelOpen && hud.player.characterId === 'megumi' && (
        <div
          data-testid="megumi-summon-wheel"
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none bg-[#090d19]/95 border-2 border-sky-400 rounded-md p-4 w-80 space-y-2 text-center"
        >
          <div className="text-[11px] font-bold tracking-[0.2em] text-sky-400 uppercase">
            Ten Shadows Summon Wheel
          </div>
          <div className="space-y-1">
            {MEGUMI_SUMMONS.map((sum) => {
              const selected = hud.megumiSummonIndex === sum.index;
              const inDom = hud.domainActive && hud.domainOwnerCharacterId === 'megumi';
              const ceReq = inDom ? Math.round(sum.ceCost * 0.55) : sum.ceCost;
              return (
                <div
                  key={sum.id}
                  className={`px-3 py-1.5 rounded border flex items-center justify-between text-xs ${
                    selected
                      ? 'bg-[#172544] border-sky-400 text-white font-bold'
                      : 'bg-[#0d1222] border-slate-800 text-slate-400'
                  }`}
                >
                  <span className="truncate">{sum.name}</span>
                  <span className="font-mono-num shrink-0" style={{ color: sum.color }}>
                    {ceReq} CE
                  </span>
                </div>
              );
            })}
          </div>
          <div className="text-[11px] text-slate-300">
            Scroll Mouse Wheel to Cycle · Release [V] to Summon
          </div>
        </div>
      )}

      {/* LOWER-CENTER CLASH & BLACK FLASH TIMING */}
      <div className="fixed bottom-28 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-2 pointer-events-none">
        {hud.clashActive && (
          <div
            data-testid="domain-clash-hud"
            className="w-80 sm:w-96 p-3 bg-[#090b14]/95 border border-red-500 space-y-2 text-center"
          >
            <div className="font-display text-lg font-bold text-white uppercase tracking-wider">
              M1 Domain Clash · {hud.clashTimer.toFixed(1)}s
            </div>
            <div className="flex justify-between text-xs text-slate-300 font-mono-num">
              <span>{hud.playerDomainName}: {Math.round(hud.clashDamagePlayer)} DMG</span>
              <span>{hud.opponentDomainName}: {Math.round(hud.clashDamageOpponent)} DMG</span>
            </div>
            <div className="relative h-3 bg-red-950 border border-slate-700 overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 bg-sky-400 transition-all duration-75"
                style={{ width: `${50 + hud.clashBalance * 0.5}%` }}
              />
            </div>
            <div className="text-[11px] font-bold text-amber-300 uppercase tracking-widest">
              LAND M1 STRIKES [LEFT-CLICK / J / K] TO WIN CLASH!
            </div>
          </div>
        )}

        {hud.blackFlashPromptActive && (
          <div className="px-4 py-2 bg-[#090b14]/95 border border-red-500/80 text-center space-y-1">
            <div className="font-display text-sm font-bold text-red-400 tracking-widest uppercase">
              Black Flash Timing — Click / Press J Now!
            </div>
            <div className="relative w-52 h-2.5 bg-slate-900 border border-slate-700 mx-auto">
              <div
                className="absolute inset-y-0 bg-red-500/45 border-x border-red-400"
                style={{
                  left: `${hud.blackFlashSweetStart * 100}%`,
                  width: `${(hud.blackFlashSweetEnd - hud.blackFlashSweetStart) * 100}%`,
                }}
              />
              <div
                className="absolute top-0 bottom-0 w-1 bg-white"
                style={{ left: `${hud.blackFlashProgress * 100}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM BAR */}
      <div className="flex flex-col items-center gap-2">
        {hud.mode === 'training' && !hud.isMultiplayer && (
          <div
            className={`flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 sm:py-1.5 bg-[#0e1220]/95 border border-slate-700/80 pointer-events-auto text-[11px] sm:text-xs ${
              mobileControls ? 'mb-44 sm:mb-0' : ''
            }`}
          >
            <span className="text-slate-400 font-semibold uppercase">Dummy:</span>
            {(['passive', 'guard', 'aggressive'] as DummyPolicy[]).map((pol) => (
              <button
                key={pol}
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSetDummyPolicy(pol);
                }}
                className={`px-2 py-0.5 rounded capitalize ${
                  hud.dummyPolicy === pol
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                {pol}
              </button>
            ))}
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleHitboxInfo();
              }}
              className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 hover:bg-slate-700"
            >
              {hud.showHitboxInfo ? 'Hide Frame Data' : 'Frame Data'}
            </button>
            {hud.showHitboxInfo && (
              <span className="font-mono-num text-amber-300">{hud.lastFrameInfo}</span>
            )}
          </div>
        )}

        {hud.finisherTargetReady && !hud.finisherBanner && (
          <div
            data-testid="finisher-ready-prompt"
            className="px-4 py-1 bg-[#140a10]/95 border border-amber-400 text-amber-200 text-xs font-bold uppercase tracking-widest"
          >
            [X] Finisher Ready · {hud.finisherTargetReady.targetName} ({hud.finisherTargetReady.distance.toFixed(1)}m)
          </div>
        )}

        <div
          className={`${
            mobileControls ? 'hidden sm:flex' : 'flex'
          } flex-wrap items-end justify-center gap-1.5 sm:gap-2 max-w-full`}
        >
          {activeSkills.map((sk) => {
            const cd = hud.player.cooldowns[sk.key] ?? 0;
            const confiscated = hud.player.confiscatedTimer > 0 && hud.player.usesCe;
            const ceNeeded = sk.ceCost * (hud.player.isJackpot ? 0 : playerCfg.ceEfficiency);
            const ready =
              cd <= 0.05 &&
              hud.player.ce >= ceNeeded &&
              !hud.player.isBurnout &&
              !confiscated;
            return (
              <div
                key={sk.id}
                data-testid={`skill-card-${sk.key}`}
                className={`w-24 sm:w-32 px-2 py-1.5 bg-[#0d111f]/95 border ${
                  hud.player.isAwakened
                    ? ready
                      ? 'border-amber-400/90'
                      : 'border-amber-900/70 opacity-65'
                    : ready
                      ? 'border-slate-600'
                      : 'border-slate-800 opacity-60'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-mono-num">
                  <span className="font-bold text-white flex items-center gap-1">
                    <span>[{sk.key}]</span>
                    {hud.player.isAwakened && (
                      <span className="text-[9px] text-amber-300 font-extrabold uppercase">ULT</span>
                    )}
                  </span>
                  <span style={{ color: confiscated ? '#f59e0b' : sk.color }}>
                    {confiscated
                      ? 'SEALED'
                      : cd > 0.05
                        ? `${cd.toFixed(1)}s`
                        : `${Math.round(ceNeeded)} ${playerCfg.usesCe ? 'CE' : 'ST'}`}
                  </span>
                </div>
                <div className="font-display text-xs sm:text-sm font-semibold text-white truncate">
                  {sk.name}
                </div>
                <div className="hidden sm:block text-[10px] text-slate-400 truncate">{sk.role}</div>
              </div>
            );
          })}

          <div
            className={`w-24 sm:w-28 px-2 py-1.5 bg-[#0d111f]/95 border ${
              hud.player.awakeningGauge >= 100 ? 'border-amber-400' : 'border-slate-800 opacity-75'
            }`}
          >
            <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-mono-num">
              <span className="font-bold text-amber-300">[F]</span>
              <span className="text-amber-300">{Math.round(hud.player.awakeningGauge)}%</span>
            </div>
            <div className="font-display text-xs sm:text-sm font-semibold text-white truncate">Awaken</div>
            <div className="hidden sm:block text-[10px] text-slate-400 truncate">
              {playerCfg.awakeningName}
            </div>
          </div>

          <div
            className={`w-24 sm:w-32 px-2 py-1.5 bg-[#0d111f]/95 border ${
              hud.player.domainGauge >= 100 && !hud.player.isBurnout && hud.player.confiscatedTimer <= 0
                ? 'border-purple-400'
                : 'border-slate-800 opacity-75'
            }`}
          >
            <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-mono-num">
              <span className="font-bold text-purple-300">[G]</span>
              <span className="text-purple-300">{Math.round(hud.player.domainGauge)}%</span>
            </div>
            <div className="font-display text-xs sm:text-sm font-semibold text-white truncate">
              {playerCfg.domainClassification === 'none' ||
              playerCfg.domainClassification === 'attempted' ||
              playerCfg.domainClassification === 'unrevealed'
                ? 'Overdrive'
                : 'Domain'}
            </div>
            <div className="hidden sm:block text-[10px] text-slate-400 truncate">
              {playerCfg.domainName}
            </div>
          </div>

          {(hud.player.characterId === 'gojo' || hud.player.characterId === 'mahito') && (
            <div
              data-testid="domain-02s-card"
              className={`w-22 sm:w-28 px-2 py-1.5 bg-[#0d111f]/95 border ${
                hud.player.domainGauge >= 55 &&
                hud.player.domain02Cooldown <= 0.05 &&
                !hud.player.isBurnout &&
                hud.player.confiscatedTimer <= 0
                  ? 'border-sky-400'
                  : 'border-slate-800 opacity-75'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-mono-num">
                <span className="font-bold text-sky-300">[T]</span>
                <span className="text-sky-300">
                  {hud.player.domain02Cooldown > 0.05
                    ? `${hud.player.domain02Cooldown.toFixed(1)}s`
                    : '55% DOM'}
                </span>
              </div>
              <div className="font-display text-xs sm:text-sm font-semibold text-white truncate">
                0.2s Domain
              </div>
              <div className="hidden sm:block text-[10px] text-slate-400 truncate">Instant Burst</div>
            </div>
          )}

          {hud.player.characterId === 'megumi' && (
            <div
              data-testid="megumi-summon-card"
              className={`w-24 sm:w-32 px-2 py-1.5 bg-[#0d111f]/95 border ${
                hud.player.megumiSummonCooldown <= 0.05 && !hud.player.isBurnout
                  ? 'border-sky-400'
                  : 'border-slate-800 opacity-75'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-mono-num">
                <span className="font-bold text-sky-300">Hold [V]</span>
                <span className="text-sky-300">
                  {hud.player.megumiSummonCooldown > 0.05
                    ? `${hud.player.megumiSummonCooldown.toFixed(1)}s`
                    : `${MEGUMI_SUMMONS[hud.megumiSummonIndex]?.ceCost ?? 20} CE`}
                </span>
              </div>
              <div className="font-display text-xs sm:text-sm font-semibold text-white truncate">
                {MEGUMI_SUMMONS[hud.megumiSummonIndex]?.name ?? 'Ten Shadows'}
              </div>
              <div className="hidden sm:block text-[10px] text-slate-400 truncate">Wheel · Scroll</div>
            </div>
          )}

          {playerCfg.hasSimpleDomain && (
            <div className="w-20 sm:w-24 px-2 py-1.5 bg-[#0d111f]/95 border border-slate-700">
              <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-mono-num">
                <span className="font-bold text-sky-300">[C]</span>
                <span className="text-sky-300">20 CE</span>
              </div>
              <div className="font-display text-xs sm:text-sm font-semibold text-white truncate">
                Simple Dom
              </div>
              <div className="hidden sm:block text-[10px] text-slate-400 truncate">Anti-Domain</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
