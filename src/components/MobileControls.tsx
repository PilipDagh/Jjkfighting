import React, { useRef, useState } from 'react';
import { CombatActionType } from '../shared/protocol';
import { PlayableId } from '../game/rosterData';

interface MobileControlsProps {
  openWorldMode?: boolean;
  interactLabel?: string | null;
  onInteract?: () => void;
  onOpenJournal?: () => void;
  onOpenSociety?: () => void;
  playerCharacterId: PlayableId;
  hasSimpleDomain: boolean;
  megumiSummonName: string;
  finisherReady: boolean;
  awakeningReady: boolean;
  domainReady: boolean;
  domain02Ready: boolean;
  cooldowns: Record<string, number>;
  domain02Cooldown: number;
  megumiSummonCooldown: number;
  onMoveVector: (forward: number, right: number) => void;
  onLookDelta: (dyaw: number, dpitch: number) => void;
  onGuardChange: (holding: boolean) => void;
  onAction: (action: CombatActionType | 'jump') => void;
  onCycleMegumiSummon: () => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  openWorldMode = false,
  interactLabel = null,
  onInteract,
  onOpenJournal,
  onOpenSociety,
  playerCharacterId,
  hasSimpleDomain,
  megumiSummonName,
  finisherReady,
  awakeningReady,
  domainReady,
  domain02Ready,
  cooldowns,
  domain02Cooldown,
  megumiSummonCooldown,
  onMoveVector,
  onLookDelta,
  onGuardChange,
  onAction,
  onCycleMegumiSummon,
}) => {
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [guardHeld, setGuardHeld] = useState(false);

  const stickPointerId = useRef<number | null>(null);
  const stickCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const lookPointerId = useRef<number | null>(null);
  const lookLast = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const maxRadius = 40;

  const updateStick = (clientX: number, clientY: number) => {
    const dx = clientX - stickCenter.current.x;
    const dy = clientY - stickCenter.current.y;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(maxRadius, dist);
    const nx = dist > 1 ? dx / dist : 0;
    const ny = dist > 1 ? dy / dist : 0;
    setKnobOffset({ x: nx * clampedDist, y: ny * clampedDist });
    const normMag = clampedDist / maxRadius;
    onMoveVector(-ny * normMag, nx * normMag);
  };

  const resetStick = () => {
    stickPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onMoveVector(0, 0);
  };

  const stopProp = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const showDomain02 = playerCharacterId === 'gojo' || playerCharacterId === 'mahito';
  const isMegumi = playerCharacterId === 'megumi';

  return (
    <div
      data-testid="mobile-controls-overlay"
      className="fixed inset-0 z-20 pointer-events-none select-none touch-none"
    >
      {/* Right-half camera look drag zone (behind buttons) */}
      <div
        aria-label="Touch Camera Look"
        className="absolute right-0 top-20 bottom-0 left-[38%] pointer-events-auto touch-none"
        onPointerDown={(e) => {
          e.stopPropagation();
          if (lookPointerId.current !== null) return;
          lookPointerId.current = e.pointerId;
          lookLast.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (lookPointerId.current !== e.pointerId) return;
          const dx = e.clientX - lookLast.current.x;
          const dy = e.clientY - lookLast.current.y;
          lookLast.current = { x: e.clientX, y: e.clientY };
          onLookDelta(-dx * 0.0045, -dy * 0.0045);
        }}
        onPointerUp={(e) => {
          if (lookPointerId.current === e.pointerId) {
            lookPointerId.current = null;
          }
        }}
        onPointerCancel={(e) => {
          if (lookPointerId.current === e.pointerId) {
            lookPointerId.current = null;
          }
        }}
      />

      {/* Left Virtual Movement Joystick */}
      <div
        aria-label="Movement Joystick"
        data-testid="mobile-joystick"
        className="absolute left-3 sm:left-4 bottom-6 sm:bottom-24 w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#0b1020]/75 border-2 border-slate-500/70 flex items-center justify-center pointer-events-auto touch-none"
        onMouseDown={stopProp}
        onPointerDown={(e) => {
          e.stopPropagation();
          if (stickPointerId.current !== null) return;
          stickPointerId.current = e.pointerId;
          const rect = e.currentTarget.getBoundingClientRect();
          stickCenter.current = {
            x: rect.left + rect.width * 0.5,
            y: rect.top + rect.height * 0.5,
          };
          e.currentTarget.setPointerCapture?.(e.pointerId);
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (stickPointerId.current !== e.pointerId) return;
          updateStick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (stickPointerId.current === e.pointerId) resetStick();
        }}
        onPointerCancel={(e) => {
          if (stickPointerId.current === e.pointerId) resetStick();
        }}
      >
        <div
          className="w-11 h-11 rounded-full bg-sky-400/85 border-2 border-white/80 pointer-events-none"
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
      </div>

      {/* Right Tactical Action Cluster */}
      <div
        className="absolute right-3 bottom-4 sm:bottom-24 flex flex-col items-end gap-1.5 pointer-events-auto touch-none"
        onMouseDown={stopProp}
      >
        {openWorldMode ? (
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-1.5">
              {onOpenSociety && (
                <button
                  type="button"
                  data-testid="mobile-btn-society"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onOpenSociety();
                  }}
                  className="min-h-[40px] px-3 py-2 rounded-md bg-[#0e1324]/95 text-emerald-200 font-display text-xs font-bold uppercase tracking-wider border border-emerald-500/70"
                >
                  Society
                </button>
              )}
              {onOpenJournal && (
                <button
                  type="button"
                  data-testid="mobile-btn-journal"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onOpenJournal();
                  }}
                  className="min-h-[40px] px-3.5 py-2 rounded-md bg-[#0e1324]/95 text-amber-200 font-display text-xs font-bold uppercase tracking-wider border border-amber-500/70"
                >
                  Journal
                </button>
              )}
            </div>
            {interactLabel && onInteract && (
              <button
                type="button"
                data-testid="mobile-btn-interact"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onInteract();
                }}
                className="min-h-[44px] px-4 py-2.5 rounded-md bg-sky-500 text-slate-950 font-display text-xs font-extrabold uppercase tracking-wider border-2 border-white/80 max-w-[210px] truncate"
              >
                {interactLabel}
              </button>
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="mobile-btn-dash"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onAction('dash');
                }}
                className="w-12 h-12 rounded-full bg-[#101627]/90 text-emerald-300 font-display text-xs font-bold uppercase border border-emerald-500/80"
              >
                Dash
              </button>
              <button
                type="button"
                data-testid="mobile-btn-jump"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onAction('jump');
                }}
                className="w-14 h-14 rounded-full bg-[#101627]/90 text-white font-display text-xs font-extrabold uppercase border-2 border-slate-400/80"
              >
                Jump
              </button>
            </div>
          </div>
        ) : (
          <>
        {/* Conditional Special Row: Awaken / Finisher / Domain / 0.2s / SD / Megumi */}
        <div className="flex flex-wrap justify-end gap-1.5 max-w-[230px]">
          {awakeningReady && (
            <button
              type="button"
              data-testid="mobile-btn-awaken"
              onPointerDown={(e) => {
                e.stopPropagation();
                onAction('awaken');
              }}
              className="px-2.5 py-1.5 rounded bg-amber-500 text-slate-950 font-display text-xs font-extrabold uppercase tracking-wider border border-amber-200"
            >
              Awaken
            </button>
          )}
          {finisherReady && (
            <button
              type="button"
              data-testid="mobile-btn-finisher"
              onPointerDown={(e) => {
                e.stopPropagation();
                onAction('finisher');
              }}
              className="px-2.5 py-1.5 rounded bg-red-600 text-white font-display text-xs font-extrabold uppercase tracking-wider border border-amber-300"
            >
              Finisher
            </button>
          )}
          <button
            type="button"
            data-testid="mobile-btn-domain"
            onPointerDown={(e) => {
              e.stopPropagation();
              onAction('domain');
            }}
            className={`px-2.5 py-1.5 rounded font-display text-xs font-bold uppercase border ${
              domainReady
                ? 'bg-purple-600 text-white border-purple-300'
                : 'bg-[#101526]/85 text-slate-300 border-slate-600'
            }`}
          >
            Domain
          </button>
          {showDomain02 && (
            <button
              type="button"
              data-testid="mobile-btn-domain02"
              onPointerDown={(e) => {
                e.stopPropagation();
                onAction('domain_02s');
              }}
              className={`px-2.5 py-1.5 rounded font-display text-xs font-bold uppercase border ${
                domain02Ready
                  ? 'bg-sky-500 text-slate-950 border-white'
                  : 'bg-[#101526]/85 text-slate-300 border-slate-600'
              }`}
            >
              {domain02Cooldown > 0.05 ? `${domain02Cooldown.toFixed(0)}s` : '0.2s'}
            </button>
          )}
          {hasSimpleDomain && (
            <button
              type="button"
              data-testid="mobile-btn-sd"
              onPointerDown={(e) => {
                e.stopPropagation();
                onAction('simple_domain');
              }}
              className="px-2 py-1.5 rounded bg-[#101526]/85 text-sky-300 font-display text-xs font-bold uppercase border border-sky-700/80"
            >
              SD
            </button>
          )}
          {isMegumi && (
            <>
              <button
                type="button"
                data-testid="mobile-btn-megumi-summon"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onAction('megumi_summon');
                }}
                className="px-2 py-1.5 rounded bg-[#101526]/90 text-sky-200 font-display text-xs font-bold uppercase border border-sky-500/80 max-w-28 truncate"
              >
                {megumiSummonCooldown > 0.05 ? `${megumiSummonCooldown.toFixed(1)}s` : megumiSummonName}
              </button>
              <button
                type="button"
                data-testid="mobile-btn-megumi-cycle"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onCycleMegumiSummon();
                }}
                className="px-2 py-1.5 rounded bg-[#19223a]/90 text-slate-200 font-display text-xs font-bold uppercase border border-slate-600"
              >
                Next
              </button>
            </>
          )}
        </div>

        {/* Skills 1-4 Row */}
        <div className="flex gap-1.5">
          {(['1', '2', '3', '4'] as const).map((k) => {
            const cd = cooldowns[k] ?? 0;
            const action = (`skill${k}`) as CombatActionType;
            return (
              <button
                key={k}
                type="button"
                data-testid={`mobile-btn-skill-${k}`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onAction(action);
                }}
                className={`w-11 h-10 rounded font-mono-num text-xs font-bold border ${
                  cd > 0.05
                    ? 'bg-[#0b0f1b]/85 text-slate-400 border-slate-700'
                    : 'bg-[#151d33]/92 text-white border-sky-500/70'
                }`}
              >
                {cd > 0.05 ? cd.toFixed(0) : `S${k}`}
              </button>
            );
          })}
        </div>

        {/* Primary Combat Row: Guard / Dash / Jump / Heavy / M1 */}
        <div className="flex items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            data-testid="mobile-btn-guard"
            onPointerDown={(e) => {
              e.stopPropagation();
              setGuardHeld(true);
              onGuardChange(true);
              e.currentTarget.setPointerCapture?.(e.pointerId);
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              setGuardHeld(false);
              onGuardChange(false);
            }}
            onPointerCancel={() => {
              setGuardHeld(false);
              onGuardChange(false);
            }}
            className={`w-11 sm:w-12 h-10 sm:h-11 rounded font-display text-[11px] sm:text-xs font-bold uppercase border ${
              guardHeld
                ? 'bg-sky-500 text-slate-950 border-white'
                : 'bg-[#101627]/90 text-slate-200 border-slate-600'
            }`}
          >
            Guard
          </button>
          <button
            type="button"
            data-testid="mobile-btn-dash"
            onPointerDown={(e) => {
              e.stopPropagation();
              onAction('dash');
            }}
            className="w-10 sm:w-11 h-10 sm:h-11 rounded bg-[#101627]/90 text-emerald-300 font-display text-[11px] sm:text-xs font-bold uppercase border border-emerald-700/80"
          >
            Dash
          </button>
          <button
            type="button"
            data-testid="mobile-btn-jump"
            onPointerDown={(e) => {
              e.stopPropagation();
              onAction('jump');
            }}
            className="w-10 sm:w-11 h-10 sm:h-11 rounded bg-[#101627]/90 text-slate-200 font-display text-[11px] sm:text-xs font-bold uppercase border border-slate-600"
          >
            Jump
          </button>
          <button
            type="button"
            data-testid="mobile-btn-heavy"
            onPointerDown={(e) => {
              e.stopPropagation();
              onAction('heavy');
            }}
            className="w-11 sm:w-12 h-11 sm:h-12 rounded-full bg-amber-600/90 text-white font-display text-xs font-extrabold uppercase border-2 border-amber-300"
          >
            Hvy
          </button>
          <button
            type="button"
            data-testid="mobile-btn-light"
            onPointerDown={(e) => {
              e.stopPropagation();
              onAction('light');
            }}
            className="w-13 sm:w-14 h-13 sm:h-14 rounded-full bg-red-600/95 text-white font-display text-sm font-black uppercase border-2 border-white/80"
          >
            M1
          </button>
        </div>
          </>
        )}
      </div>
    </div>
  );
};
