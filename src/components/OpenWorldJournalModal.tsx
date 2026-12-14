import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Compass,
  FileSearch,
  Lock,
  Users,
  X,
} from 'lucide-react';
import {
  getNpcDefinition,
  SHIBUYA_NPCS,
  SHIBUYA_RUMORS_AND_CLUES,
} from '../game/openWorldNpcs';
import {
  areAllObjectivesComplete,
  checkQuestPrerequisites,
  SHIBUYA_QUESTS,
} from '../game/openWorldQuests';
import type {
  CoOpPartyState,
  OpenWorldSimulationSnapshot,
  PlayerJournalState,
} from '../shared/openWorldNpcQuestTypes';
import {
  OPEN_WORLD_DISTRICTS,
  type OpenWorldCharacterProfile,
} from '../shared/openWorldTypes';

interface OpenWorldJournalModalProps {
  profile: OpenWorldCharacterProfile;
  journal: PlayerJournalState;
  worldSim: OpenWorldSimulationSnapshot | null;
  parties: CoOpPartyState[];
  localPlayerId: string | null;
  onQuestAction: (action: 'accept' | 'claim' | 'abandon', questId: string) => void;
  onPartyAction: (params: {
    action: 'create' | 'join' | 'leave' | 'set_quest';
    partyId?: string;
    partyName?: string;
    questId?: string | null;
  }) => void;
  onClose: () => void;
}

type JournalTab = 'quests' | 'relationships' | 'clues' | 'coop';

function formatDistrictName(id: string): string {
  return OPEN_WORLD_DISTRICTS.find((d) => d.id === id)?.name ?? id.replace(/_/g, ' ');
}

export const OpenWorldJournalModal: React.FC<OpenWorldJournalModalProps> = ({
  profile,
  journal,
  worldSim,
  parties,
  localPlayerId,
  onQuestAction,
  onPartyAction,
  onClose,
}) => {
  const [tab, setTab] = useState<JournalTab>('quests');
  const [newPartyName, setNewPartyName] = useState(`${profile.displayName}'s Squad`);
  const [initialPartyQuest, setInitialPartyQuest] = useState<string>('q_coop_containment_breach');

  const activeQuests = SHIBUYA_QUESTS.filter((q) => journal.quests[q.id]?.status === 'active');
  const completedOrFailedQuests = SHIBUYA_QUESTS.filter((q) => {
    const st = journal.quests[q.id]?.status;
    return st === 'completed' || st === 'failed' || st === 'locked';
  });
  const availableQuests = SHIBUYA_QUESTS.filter((q) => {
    const st = journal.quests[q.id]?.status;
    return !st || (st === 'completed' && q.category === 'repeatable');
  });

  const currentParty = parties.find((p) =>
    p.members.some((m) => m.playerId === localPlayerId),
  ) ?? null;

  const coopQuests = SHIBUYA_QUESTS.filter((q) => q.cooperativeSupported);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shibuya Field Journal & Co-op"
      data-testid="open-world-journal-modal"
      className="fixed inset-0 z-30 flex items-start sm:items-center justify-center bg-[#060912]/88 p-3 sm:p-6 pointer-events-auto overflow-y-auto"
    >
      <div className="w-full max-w-4xl bg-[#0e1324] border border-slate-700 rounded-md p-4 sm:p-6 space-y-4 my-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-[0.18em] uppercase text-sky-400 tabular-nums">
              {worldSim
                ? `Shibuya Day ${worldSim.worldDay} · ${String(Math.floor(worldSim.worldHour)).padStart(2, '0')}:00 (${worldSim.timePhase})`
                : 'Shibuya Field Journal'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white uppercase">
              Operations Journal & Social Web
            </h2>
          </div>
          <button
            type="button"
            data-testid="ow-journal-close-btn"
            aria-label="Close journal"
            onClick={onClose}
            className="p-2 rounded bg-[#171f38] hover:bg-[#222d4f] text-slate-200 border border-slate-700 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
          {(
            [
              { id: 'quests', label: `Quests (${activeQuests.length})`, icon: BookOpen },
              { id: 'relationships', label: `NPCs (${SHIBUYA_NPCS.length})`, icon: Compass },
              { id: 'clues', label: `Clue Board (${journal.discoveredClues.length})`, icon: FileSearch },
              { id: 'coop', label: `Co-op Group (${parties.length})`, icon: Users },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const isActive = tab === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`ow-journal-tab-${id}`}
                onClick={() => setTab(id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wider border transition-colors ${
                  isActive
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

        {/* TAB 1: QUESTS */}
        {tab === 'quests' && (
          <div className="space-y-4 text-xs max-h-[60vh] overflow-y-auto pr-1">
            {activeQuests.length > 0 && (
              <div className="space-y-2.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                  Active Assignments
                </div>
                {activeQuests.map((q) => {
                  const prog = journal.quests[q.id]!;
                  const allDone = areAllObjectivesComplete(q, prog);
                  const giver = getNpcDefinition(q.giverNpcId);
                  return (
                    <div
                      key={q.id}
                      data-testid={`ow-quest-card-${q.id}`}
                      className="p-3.5 rounded bg-[#0a0f1d] border border-sky-500/45 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-400">
                            {q.category.replace(/_/g, ' ')}
                            {q.cooperativeSupported ? ' · Co-op Synced' : ''}
                            {giver ? ` · ${giver.name}` : ''}
                          </div>
                          <h3 className="font-display text-lg font-bold text-white uppercase">
                            {q.title}
                          </h3>
                        </div>
                        <div className="flex items-center gap-2">
                          {allDone && !prog.rewardClaimed && (
                            <button
                              type="button"
                              data-testid={`ow-quest-claim-${q.id}`}
                              onClick={() => onQuestAction('claim', q.id)}
                              className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold uppercase text-[11px]"
                            >
                              Claim Reward
                            </button>
                          )}
                          <button
                            type="button"
                            data-testid={`ow-quest-abandon-${q.id}`}
                            onClick={() => onQuestAction('abandon', q.id)}
                            className="px-2.5 py-1 rounded bg-[#151d33] hover:bg-red-950/70 border border-slate-700 hover:border-red-500/60 text-slate-300 hover:text-red-200 font-semibold text-[11px]"
                          >
                            Abandon
                          </button>
                        </div>
                      </div>
                      <p className="text-slate-300 leading-snug">{q.summary}</p>
                      <div className="space-y-1 pt-1">
                        {q.objectives.map((obj) => {
                          const cur = prog.objectiveProgress[obj.id] ?? 0;
                          const done = cur >= obj.requiredCount;
                          return (
                            <div
                              key={obj.id}
                              className={`flex items-center justify-between gap-2 px-2.5 py-1 rounded border ${
                                done
                                  ? 'bg-emerald-950/35 border-emerald-500/35 text-emerald-200'
                                  : 'bg-[#0f162b] border-slate-800 text-slate-200'
                              }`}
                            >
                              <span className="flex items-center gap-1.5">
                                <CheckCircle2
                                  className={`w-3.5 h-3.5 shrink-0 ${
                                    done ? 'text-emerald-400' : 'text-slate-600'
                                  }`}
                                />
                                <span>
                                  Stage {obj.stage}: {obj.description}
                                </span>
                              </span>
                              <span className="font-mono-num tabular-nums text-[11px] shrink-0">
                                {cur}/{obj.requiredCount}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                      <div className="text-[11px] text-amber-300/90">
                        Reward: {q.reward.summary}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {availableQuests.length > 0 && (
              <div className="space-y-2.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  Available & Prerequisite-Gated Leads
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {availableQuests.map((q) => {
                    const pre = checkQuestPrerequisites(q, profile, journal);
                    const giver = getNpcDefinition(q.giverNpcId);
                    return (
                      <div
                        key={q.id}
                        data-testid={`ow-quest-avail-${q.id}`}
                        className="p-3 rounded bg-[#0a0f1d] border border-slate-800 flex flex-col justify-between gap-2.5"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider">
                            <span className="text-sky-400">
                              {q.category.replace(/_/g, ' ')}
                              {q.cooperativeSupported ? ' · Co-op' : ''}
                            </span>
                            {giver && <span className="text-slate-400">{giver.name}</span>}
                          </div>
                          <div className="font-display text-base font-bold text-white uppercase">
                            {q.title}
                          </div>
                          <p className="text-slate-400 leading-snug">{q.summary}</p>
                        </div>

                        <div className="flex items-end justify-between gap-3 pt-2 border-t border-slate-800/80">
                          <span className="text-[11px] text-amber-200/85 leading-snug">
                            {pre.ok ? q.reward.summary : pre.reason}
                          </span>
                          <button
                            type="button"
                            data-testid={`ow-quest-accept-${q.id}`}
                            disabled={!pre.ok}
                            onClick={() => onQuestAction('accept', q.id)}
                            className="px-2.5 py-1 rounded bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold uppercase text-[11px] shrink-0 flex items-center gap-1"
                          >
                            {!pre.ok && <Lock className="w-3 h-3" />}
                            <span>{pre.ok ? 'Accept' : 'Locked'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {completedOrFailedQuests.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Archive & Outcomes
                </div>
                <div className="space-y-1.5">
                  {completedOrFailedQuests.map((q) => {
                    const prog = journal.quests[q.id]!;
                    const failed = prog.status === 'failed' || prog.status === 'locked';
                    return (
                      <div
                        key={q.id}
                        className={`p-2.5 rounded border flex items-center justify-between gap-3 ${
                          failed
                            ? 'bg-red-950/25 border-red-500/35 text-red-200'
                            : 'bg-emerald-950/20 border-emerald-500/30 text-emerald-100'
                        }`}
                      >
                        <div>
                          <span className="font-bold uppercase">{q.title}</span>
                          {prog.failureReason && (
                            <span className="ml-2 text-red-300/90">· {prog.failureReason}</span>
                          )}
                        </div>
                        <span className="font-mono-num text-[10px] uppercase shrink-0">
                          {failed ? prog.status : `Completed (x${prog.repeatCount})`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: RELATIONSHIPS & SCHEDULES */}
        {tab === 'relationships' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs max-h-[60vh] overflow-y-auto pr-1">
            {SHIBUYA_NPCS.map((npc) => {
              const rel = journal.relationships[npc.id];
              const live = worldSim?.npcs.find((n) => n.id === npc.id);
              return (
                <div
                  key={npc.id}
                  data-testid={`ow-rel-card-${npc.id}`}
                  className="p-3.5 rounded bg-[#0a0f1d] border border-slate-800 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-400">
                        {npc.category.replace(/_/g, ' ')} · {npc.faction}
                      </div>
                      <h3 className="font-display text-base font-bold text-white uppercase">
                        {npc.name}
                      </h3>
                      <div className="text-[11px] text-slate-400">{npc.title}</div>
                    </div>
                    <div className="text-right text-[10px] text-slate-300">
                      <div className="font-semibold text-amber-300">
                        {formatDistrictName(live?.districtId ?? npc.homeDistrictId)}
                      </div>
                      <div className="text-slate-400">{live?.activityLabel ?? 'On routine'}</div>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-400 leading-snug">{npc.background}</p>

                  {rel && (
                    <div className="grid grid-cols-3 gap-1.5 font-mono-num text-[10px] tabular-nums pt-1">
                      <div className="px-2 py-1 rounded bg-[#0f162a] border border-slate-800">
                        <span className="text-slate-400">Trust </span>
                        <span className="text-sky-300 font-bold">{rel.trust}</span>
                      </div>
                      <div className="px-2 py-1 rounded bg-[#0f162a] border border-slate-800">
                        <span className="text-slate-400">Fam </span>
                        <span className="text-indigo-300 font-bold">{rel.familiarity}</span>
                      </div>
                      <div className="px-2 py-1 rounded bg-[#0f162a] border border-slate-800">
                        <span className="text-slate-400">Resp </span>
                        <span className="text-emerald-300 font-bold">{rel.respect}</span>
                      </div>
                      <div className="px-2 py-1 rounded bg-[#0f162a] border border-slate-800">
                        <span className="text-slate-400">Aff </span>
                        <span className="text-teal-300 font-bold">{rel.affinity}</span>
                      </div>
                      <div className="px-2 py-1 rounded bg-[#0f162a] border border-slate-800">
                        <span className="text-slate-400">Susp </span>
                        <span className="text-amber-300 font-bold">{rel.suspicion}</span>
                      </div>
                      <div className="px-2 py-1 rounded bg-[#0f162a] border border-slate-800">
                        <span className="text-slate-400">Host </span>
                        <span className="text-red-400 font-bold">{rel.hostility}</span>
                      </div>
                    </div>
                  )}

                  {rel && rel.memories.length > 0 && (
                    <div className="text-[10px] text-amber-200/85">
                      Memories: {rel.memories.map((m) => m.replace(/_/g, ' ')).join(' · ')}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 3: CLUE & RUMOR BOARD */}
        {tab === 'clues' && (
          <div className="space-y-3 text-xs max-h-[60vh] overflow-y-auto pr-1">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>
                Logged Evidence & Street Intelligence ({journal.discoveredClues.length}/
                {SHIBUYA_RUMORS_AND_CLUES.length})
              </span>
              <span className="font-mono-num tabular-nums text-emerald-300">
                Verified: {journal.verifiedClues.length}
              </span>
            </div>

            {journal.discoveredClues.length === 0 ? (
              <div className="p-6 rounded bg-[#0a0f1d] border border-slate-800 text-center text-slate-400">
                No clues or rumors logged yet. Explore Shibuya markers with [E] or question locals to build your board.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {journal.discoveredClues.map((clueId) => {
                  const clue = SHIBUYA_RUMORS_AND_CLUES.find((c) => c.id === clueId);
                  if (!clue) return null;
                  const verified = journal.verifiedClues.includes(clue.id);
                  const srcNpc = clue.sourceNpcId ? getNpcDefinition(clue.sourceNpcId) : null;
                  return (
                    <div
                      key={clue.id}
                      data-testid={`ow-clue-card-${clue.id}`}
                      className={`p-3.5 rounded border space-y-1.5 ${
                        verified
                          ? 'bg-emerald-950/20 border-emerald-500/40'
                          : 'bg-[#0a0f1d] border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider">
                        <span className="text-sky-400">{formatDistrictName(clue.districtId)}</span>
                        <span className={verified ? 'text-emerald-300' : 'text-amber-300'}>
                          {verified
                            ? `Verified · ${clue.reliability}`
                            : srcNpc
                              ? `Unverified Rumor · ${srcNpc.name}`
                              : 'Field Evidence · Uncorroborated'}
                        </span>
                      </div>
                      <h3 className="font-display text-base font-bold text-white uppercase">
                        {clue.title}
                      </h3>
                      <p className="text-slate-300 leading-snug">{clue.summary}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: CO-OP PARTY SYSTEM */}
        {tab === 'coop' && (
          <div className="space-y-4 text-xs max-h-[60vh] overflow-y-auto pr-1">
            {currentParty ? (
              <div
                data-testid="ow-active-party-panel"
                className="p-4 rounded bg-[#0a0f1d] border border-emerald-500/45 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                      Active Co-op Group · {currentParty.members.length}/4 Sorcerers
                    </div>
                    <h3 className="font-display text-xl font-bold text-white uppercase">
                      {currentParty.partyName}
                    </h3>
                  </div>
                  <button
                    type="button"
                    data-testid="ow-party-leave-btn"
                    onClick={() => onPartyAction({ action: 'leave' })}
                    className="px-3 py-1.5 rounded bg-red-950/70 hover:bg-red-900 border border-red-500/50 text-red-100 font-bold uppercase text-[11px]"
                  >
                    Leave Group
                  </button>
                </div>

                {/* Shared Co-op Quest Selection */}
                <div className="p-3 rounded bg-[#10172b] border border-slate-800 space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                    Shared Co-op Operation
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Shared Co-op Quest"
                      disabled={currentParty.leaderId !== localPlayerId}
                      value={currentParty.activeSharedQuestId ?? ''}
                      onChange={(e) =>
                        onPartyAction({
                          action: 'set_quest',
                          questId: e.target.value || null,
                        })
                      }
                      className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded bg-[#090d18] border border-slate-700 text-slate-100 text-xs"
                    >
                      <option value="">No shared quest selected</option>
                      {coopQuests.map((cq) => (
                        <option key={cq.id} value={cq.id}>
                          {cq.title}
                        </option>
                      ))}
                    </select>
                    {currentParty.leaderId !== localPlayerId && (
                      <span className="text-[11px] text-slate-400">
                        Only the Group Leader can change the shared operation.
                      </span>
                    )}
                  </div>
                </div>

                {/* Members */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {currentParty.members.map((m) => (
                    <div
                      key={m.playerId}
                      className="px-3 py-2 rounded bg-[#0f162b] border border-slate-800 flex items-center justify-between"
                    >
                      <div>
                        <div className="font-bold text-white">
                          {m.name}
                          <span className="ml-1.5 text-[10px] uppercase text-sky-400">
                            {m.role}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {formatDistrictName(m.districtId)}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-semibold uppercase ${
                          m.connected ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      >
                        {m.connected ? 'Synced' : 'Reconnecting'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="p-4 rounded bg-[#0a0f1d] border border-slate-800 space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                  Form a Co-op Group
                </div>
                <p className="text-slate-400 leading-snug">
                  Squad members share anomaly suppressions, joint investigation scans, and co-op quest acceptance inside this Shibuya instance.
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    maxLength={24}
                    aria-label="Co-op Group Name"
                    data-testid="ow-party-name-input"
                    value={newPartyName}
                    onChange={(e) => setNewPartyName(e.target.value)}
                    placeholder="Squad Name"
                    className="flex-1 px-3 py-2 rounded bg-[#090d18] border border-slate-700 text-white text-xs"
                  />
                  <select
                    aria-label="Initial Shared Quest"
                    value={initialPartyQuest}
                    onChange={(e) => setInitialPartyQuest(e.target.value)}
                    className="px-3 py-2 rounded bg-[#090d18] border border-slate-700 text-slate-200 text-xs"
                  >
                    <option value="">Free Patrol (No Quest)</option>
                    {coopQuests.map((cq) => (
                      <option key={cq.id} value={cq.id}>
                        {cq.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    data-testid="ow-party-create-btn"
                    onClick={() =>
                      onPartyAction({
                        action: 'create',
                        partyName: newPartyName,
                        questId: initialPartyQuest || null,
                      })
                    }
                    className="px-4 py-2 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold uppercase text-xs shrink-0"
                  >
                    Create Group
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Active Squads in This Instance ({parties.length})
              </div>
              {parties.length === 0 ? (
                <div className="p-4 rounded bg-[#0a0f1d] border border-slate-800 text-slate-400 text-center">
                  No Co-op Groups active yet in this Shibuya shard.
                </div>
              ) : (
                <div className="space-y-2">
                  {parties.map((p) => {
                    const isMember = p.members.some((m) => m.playerId === localPlayerId);
                    const qTitle = p.activeSharedQuestId
                      ? SHIBUYA_QUESTS.find((q) => q.id === p.activeSharedQuestId)?.title
                      : 'Free Patrol';
                    return (
                      <div
                        key={p.partyId}
                        className="p-3 rounded bg-[#0a0f1d] border border-slate-800 flex items-center justify-between gap-3"
                      >
                        <div>
                          <div className="font-bold text-white">{p.partyName}</div>
                          <div className="text-[11px] text-slate-400">
                            {p.members.length}/4 Members · {qTitle}
                          </div>
                        </div>
                        {!isMember && p.members.length < 4 && (
                          <button
                            type="button"
                            data-testid={`ow-party-join-${p.partyId}`}
                            onClick={() => onPartyAction({ action: 'join', partyId: p.partyId })}
                            className="px-3 py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold uppercase text-[11px]"
                          >
                            Join
                          </button>
                        )}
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
