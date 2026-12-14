import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  Building2,
  Coins,
  Eye,
  Landmark,
  Newspaper,
  Scale,
  ShieldAlert,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  getMarketItemDefinition,
  SHIBUYA_BUSINESSES,
} from '../game/openWorldEconomy';
import {
  SHIBUYA_CLANS,
  SHIBUYA_ORGANIZATIONS,
} from '../game/openWorldOrganizations';
import type {
  OpenWorldSocietySnapshot,
  OrganizationId,
  PlayerSocietyState,
  SocietyActionPayload,
} from '../shared/openWorldSocietyTypes';
import {
  OPEN_WORLD_DISTRICTS,
  type OpenWorldCharacterProfile,
} from '../shared/openWorldTypes';

interface OpenWorldSocietyModalProps {
  profile: OpenWorldCharacterProfile;
  society: OpenWorldSocietySnapshot;
  playerSociety: PlayerSocietyState;
  onAction: (action: SocietyActionPayload) => void;
  onClose: () => void;
}

type SocietyTab = 'factions' | 'market' | 'politics' | 'bulletin';

function makeNonce(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function formatDistrictName(id: string): string {
  return OPEN_WORLD_DISTRICTS.find((d) => d.id === id)?.name ?? id.replace(/_/g, ' ');
}

function orgShortName(id: string): string {
  return SHIBUYA_ORGANIZATIONS.find((o) => o.id === id)?.shortName ?? id.replace('org_', '');
}

const STANCE_COLORS: Record<string, string> = {
  allied: 'text-emerald-300 border-emerald-500/40 bg-emerald-950/40',
  cooperative: 'text-sky-300 border-sky-500/40 bg-sky-950/40',
  neutral: 'text-slate-300 border-slate-700 bg-slate-900/60',
  competitive: 'text-amber-300 border-amber-500/40 bg-amber-950/40',
  distrustful: 'text-orange-300 border-orange-500/40 bg-orange-950/40',
  hostile: 'text-red-300 border-red-500/40 bg-red-950/40',
};

const CONDITION_COLORS: Record<string, string> = {
  thriving: 'text-emerald-300 border-emerald-500/40 bg-emerald-950/40',
  steady: 'text-sky-300 border-sky-500/40 bg-sky-950/40',
  strained: 'text-amber-300 border-amber-500/40 bg-amber-950/40',
  shortage: 'text-orange-300 border-orange-500/40 bg-orange-950/40',
  damaged: 'text-red-300 border-red-500/40 bg-red-950/40',
};

export const OpenWorldSocietyModal: React.FC<OpenWorldSocietyModalProps> = ({
  profile,
  society,
  playerSociety,
  onAction,
  onClose,
}) => {
  const [tab, setTab] = useState<SocietyTab>('factions');
  const [selectedMatrixOrg, setSelectedMatrixOrg] = useState<OrganizationId>('org_jujutsu_tech');

  const orgRuntimeById = useMemo(() => {
    const map: Record<string, (typeof society.organizations)[number]> = {};
    for (const o of society.organizations) map[o.id] = o;
    return map;
  }, [society.organizations]);

  const clanRuntimeById = useMemo(() => {
    const map: Record<string, (typeof society.clans)[number]> = {};
    for (const c of society.clans) map[c.id] = c;
    return map;
  }, [society.clans]);

  const businessRuntimeById = useMemo(() => {
    const map: Record<string, (typeof society.businesses)[number]> = {};
    for (const b of society.businesses) map[b.id] = b;
    return map;
  }, [society.businesses]);

  const filteredRelationships = useMemo(
    () =>
      society.relationships.filter(
        (r) => r.orgA === selectedMatrixOrg || r.orgB === selectedMatrixOrg,
      ),
    [society.relationships, selectedMatrixOrg],
  );

  const rep = playerSociety.reputation;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Living Shibuya Society, Factions & Economy"
      data-testid="open-world-society-modal"
      className="fixed inset-0 z-30 flex items-start sm:items-center justify-center bg-[#060912]/90 p-3 sm:p-6 pointer-events-auto overflow-y-auto"
    >
      <div className="w-full max-w-5xl bg-[#0e1324] border border-slate-700 rounded-md p-4 sm:p-6 space-y-4 my-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-[0.18em] uppercase text-amber-400 tabular-nums">
              Cycle {society.simCycle} · Day {society.worldDay} · Funds ¥{playerSociety.yen.toLocaleString()} · Remnants {profile.cursedRemnants}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white uppercase">
              Living Shibuya Society & Economy
            </h2>
          </div>
          <button
            type="button"
            data-testid="ow-society-close-btn"
            aria-label="Close society panel"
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
              { id: 'factions', label: 'Factions & Clans', icon: Landmark },
              { id: 'market', label: 'Market & Work', icon: Coins },
              { id: 'politics', label: `Politics & Events (${society.activeEvents.length})`, icon: Scale },
              { id: 'bulletin', label: 'Bulletin & Standing', icon: Newspaper },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`ow-society-tab-${id}`}
                onClick={() => setTab(id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wider border transition-colors ${
                  active
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : 'bg-[#0a0f1d] text-slate-300 border-slate-800 hover:border-slate-600'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: FACTIONS & CLANS */}
        {tab === 'factions' && (
          <div className="space-y-5 max-h-[64vh] overflow-y-auto pr-1 text-xs">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-sky-300">
                <span>Shibuya Organizations ({SHIBUYA_ORGANIZATIONS.length})</span>
                <span className="text-slate-400 font-normal">
                  Active Memberships: {Object.keys(playerSociety.memberships).length}
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {SHIBUYA_ORGANIZATIONS.map((orgDef) => {
                  const rt = orgRuntimeById[orgDef.id];
                  const mem = playerSociety.memberships[orgDef.id];
                  const standing = rep.organizationalStanding[orgDef.id] ?? 0;
                  const nextRank = mem ? orgDef.ranks[mem.rankIndex + 1] : undefined;
                  const currentDay = society.worldDay;
                  const stipendClaimed = mem ? mem.stipendLastClaimedDay >= currentDay : false;

                  return (
                    <div
                      key={orgDef.id}
                      data-testid={`ow-org-card-${orgDef.id}`}
                      className="p-3.5 rounded bg-[#0a0f1d] border border-slate-800 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[10px] font-bold uppercase tracking-wider text-sky-400">
                            {orgDef.archetype.replace(/_/g, ' ')} · {orgDef.foundingEra}
                          </div>
                          <h3 className="font-display text-base font-bold text-white uppercase">
                            {orgDef.shortName}
                          </h3>
                          <div className="text-[11px] text-slate-400">{orgDef.name}</div>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 font-mono-num text-[11px] text-amber-200 shrink-0">
                          Standing {standing}
                        </span>
                      </div>

                      {rt && (
                        <>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px] font-mono-num">
                            <div className="px-2 py-1 rounded bg-[#10172b] border border-slate-800">
                              <div className="text-slate-400">LEADER</div>
                              <div className="text-white truncate">{rt.leaderName}</div>
                            </div>
                            <div className="px-2 py-1 rounded bg-[#10172b] border border-slate-800">
                              <div className="text-slate-400">STABILITY</div>
                              <div className="text-sky-300">{rt.leadershipStability}/100</div>
                            </div>
                            <div className="px-2 py-1 rounded bg-[#10172b] border border-slate-800">
                              <div className="text-slate-400">CORRUPTION</div>
                              <div className={rt.corruptionLevel >= 50 ? 'text-orange-300' : 'text-slate-200'}>
                                {rt.corruptionLevel}/100
                              </div>
                            </div>
                            <div className="px-2 py-1 rounded bg-[#10172b] border border-slate-800">
                              <div className="text-slate-400">TREASURY</div>
                              <div className="text-emerald-300">¥{rt.treasuryYen.toLocaleString()}</div>
                            </div>
                          </div>

                          <div className="text-[11px] text-slate-300">
                            <span className="text-slate-400">Agenda ({rt.politicalStance}):</span> {rt.activeAgenda}
                          </div>
                          {rt.recentActions[0] && (
                            <div className="text-[10px] text-slate-400 border-l-2 border-slate-700 pl-2">
                              {rt.recentActions[0]}
                            </div>
                          )}
                        </>
                      )}

                      {mem ? (
                        <div className="space-y-2 pt-1.5 border-t border-slate-800">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="text-emerald-300 font-bold">
                              Rank {mem.rankIndex + 1}: {mem.rankTitle}
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                data-testid={`ow-org-stipend-${orgDef.id}`}
                                disabled={stipendClaimed}
                                onClick={() =>
                                  onAction({
                                    kind: 'claim_stipend',
                                    orgId: orgDef.id,
                                    txNonce: makeNonce('stipend'),
                                  })
                                }
                                className="px-2.5 py-1 rounded bg-emerald-950/70 hover:bg-emerald-900/80 disabled:opacity-45 border border-emerald-500/40 text-emerald-100 font-semibold text-[11px]"
                              >
                                {stipendClaimed
                                  ? `Day ${currentDay} Stipend Paid`
                                  : `Draw Stipend (¥${orgDef.ranks[mem.rankIndex]?.dailyStipendYen ?? 500})`}
                              </button>
                              {nextRank && (
                                <button
                                  type="button"
                                  data-testid={`ow-org-promote-${orgDef.id}`}
                                  onClick={() =>
                                    onAction({ kind: 'request_promotion', orgId: orgDef.id })
                                  }
                                  className="px-2.5 py-1 rounded bg-sky-950/70 hover:bg-sky-900/80 border border-sky-500/40 text-sky-100 font-semibold text-[11px]"
                                >
                                  Promote → {nextRank.title}
                                </button>
                              )}
                              <button
                                type="button"
                                data-testid={`ow-org-leave-${orgDef.id}`}
                                onClick={() => onAction({ kind: 'leave_org', orgId: orgDef.id })}
                                className="px-2 py-1 rounded bg-slate-900 hover:bg-red-950/60 border border-slate-700 text-slate-300 text-[11px]"
                              >
                                Resign
                              </button>
                            </div>
                          </div>

                          {orgDef.contracts.length > 0 && (
                            <div className="space-y-1.5">
                              {orgDef.contracts.map((ctr) => (
                                <div
                                  key={ctr.id}
                                  className="p-2 rounded bg-[#0d1426] border border-slate-800 flex items-center justify-between gap-2"
                                >
                                  <div className="min-w-0">
                                    <div className="font-semibold text-white truncate">{ctr.title}</div>
                                    <div className="text-[10px] text-slate-400">
                                      +¥{ctr.basePayYen} · +{ctr.standingGain} Standing · {ctr.fatigueCost} Fatigue
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    data-testid={`ow-org-contract-${ctr.id}`}
                                    disabled={mem.rankIndex < ctr.minRankIndex}
                                    onClick={() =>
                                      onAction({
                                        kind: 'complete_org_contract',
                                        orgId: orgDef.id,
                                        contractId: ctr.id,
                                        txNonce: makeNonce('ctr'),
                                      })
                                    }
                                    className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-slate-950 font-bold text-[11px] shrink-0"
                                  >
                                    {mem.rankIndex < ctr.minRankIndex ? `Rank ${ctr.minRankIndex + 1}` : 'Execute'}
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="pt-1.5 border-t border-slate-800 flex items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-400">
                            {orgDef.joinable
                              ? orgDef.allowsZeroCe
                                ? 'Open to all sorcerers & zero-CE practitioners'
                                : 'Requires active cursed energy circulation'
                              : 'Closed faction — monitored via intelligence only'}
                          </span>
                          {orgDef.joinable && (
                            <button
                              type="button"
                              data-testid={`ow-org-join-${orgDef.id}`}
                              onClick={() => onAction({ kind: 'join_org', orgId: orgDef.id })}
                              className="px-3 py-1 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-[11px] shrink-0"
                            >
                              Join Faction
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Jujutsu Clans */}
            <div className="space-y-2.5 pt-2 border-t border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                <span>Jujutsu Clans & Lineages ({SHIBUYA_CLANS.length})</span>
                <span className="text-slate-400 font-normal">
                  Lineages govern heritage & expectations — never innate technique guarantees
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {SHIBUYA_CLANS.map((clan) => {
                  const crt = clanRuntimeById[clan.id];
                  const recScore = rep.clanRecognition[clan.id] ?? 0;
                  return (
                    <div
                      key={clan.id}
                      data-testid={`ow-clan-card-${clan.id}`}
                      className="p-3.5 rounded bg-[#0a0f1d] border border-slate-800 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[10px] font-bold uppercase text-amber-400">
                            {clan.statusTier} · {clan.foundingEra}
                          </div>
                          <h4 className="font-display text-base font-bold text-white uppercase">
                            {clan.name}
                          </h4>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 font-mono-num text-[11px] text-sky-200">
                          Recognition {recScore}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-snug">{clan.history}</p>
                      {crt && (
                        <div className="text-[11px] text-slate-300 space-y-1 bg-[#10172b] p-2 rounded border border-slate-800">
                          <div className="flex justify-between font-mono-num text-[10px]">
                            <span>Head: {crt.headName}</span>
                            <span className="text-amber-300 uppercase">Succession: {crt.successionStatus}</span>
                          </div>
                          <div className="text-slate-400">Decree: {crt.recentDecree}</div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: MARKET & WORK */}
        {tab === 'market' && (
          <div className="space-y-4 max-h-[64vh] overflow-y-auto pr-1 text-xs">
            {/* Player Economic Ledger & Satchel */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-3.5 rounded bg-[#0a0f1d] border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold uppercase tracking-wider text-amber-300">
                    Personal Finances & Resources
                  </span>
                  <span className="font-mono-num text-sm font-bold text-emerald-300" data-testid="ow-society-yen">
                    ¥{playerSociety.yen.toLocaleString()}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[11px] font-mono-num">
                  <div className="p-2 rounded bg-[#10172b] border border-slate-800">
                    <div className="text-slate-400">REMNANTS</div>
                    <div className="text-white font-bold">{profile.cursedRemnants}</div>
                  </div>
                  <div className="p-2 rounded bg-[#10172b] border border-slate-800">
                    <div className="text-slate-400">EXCHANGE RATE</div>
                    <div className="text-amber-300 font-bold">¥{society.remnantExchangeRateYen}</div>
                  </div>
                  <div className="p-2 rounded bg-[#10172b] border border-slate-800">
                    <div className="text-slate-400">FATIGUE</div>
                    <div className="text-sky-300 font-bold">{profile.progression.fatigue}/100</div>
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded bg-[#0a0f1d] border border-slate-800 space-y-2">
                <div className="font-bold uppercase tracking-wider text-sky-300">
                  Satchel & Equipment ({playerSociety.ownedItems.length} types)
                </div>
                {playerSociety.ownedItems.length === 0 ? (
                  <p className="text-[11px] text-slate-400">
                    No market supplies purchased yet. Buy tonics, talismans, or tools below.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-28 overflow-y-auto">
                    {playerSociety.ownedItems.map((entry) => {
                      const def = getMarketItemDefinition(entry.itemId);
                      if (!def) return null;
                      const usable = Boolean(def.fatigueRelief || def.ceRestore || def.remnantBonus);
                      return (
                        <div
                          key={entry.itemId}
                          data-testid={`ow-owned-item-${entry.itemId}`}
                          className="flex items-center justify-between gap-2 p-2 rounded bg-[#10172b] border border-slate-800"
                        >
                          <div className="min-w-0">
                            <span className="font-bold text-white">{def.name}</span>{' '}
                            <span className="font-mono-num text-amber-300">x{entry.quantity}</span>
                            <div className="text-[10px] text-slate-400 truncate">{def.effectSummary}</div>
                          </div>
                          {usable && (
                            <button
                              type="button"
                              data-testid={`ow-use-item-${entry.itemId}`}
                              onClick={() => onAction({ kind: 'use_item', itemId: entry.itemId })}
                              className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] shrink-0"
                            >
                              Use
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Shibuya Businesses */}
            <div className="space-y-3">
              {SHIBUYA_BUSINESSES.map((bizDef) => {
                const rt = businessRuntimeById[bizDef.id];
                if (!rt) return null;
                const isMember = Boolean(playerSociety.memberships[bizDef.ownerOrgId]);

                return (
                  <div
                    key={bizDef.id}
                    data-testid={`ow-business-card-${bizDef.id}`}
                    className="p-3.5 rounded bg-[#0a0f1d] border border-slate-800 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider">
                          <span className="text-sky-400">{formatDistrictName(bizDef.districtId)}</span>
                          <span className="text-slate-500">·</span>
                          <span className="text-slate-300">
                            {bizDef.openHour === 0 && bizDef.closeHour === 24
                              ? '24 Hours'
                              : `${String(bizDef.openHour).padStart(2, '0')}:00–${String(bizDef.closeHour).padStart(2, '0')}:00`}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[10px] ${
                              rt.isOpen
                                ? 'text-emerald-300 border-emerald-500/40 bg-emerald-950/40'
                                : 'text-red-300 border-red-500/40 bg-red-950/40'
                            }`}
                          >
                            {rt.isOpen ? 'OPEN' : 'CLOSED'}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[10px] uppercase ${
                              CONDITION_COLORS[rt.condition] ?? CONDITION_COLORS.steady
                            }`}
                          >
                            {rt.condition}
                          </span>
                        </div>
                        <h3 className="font-display text-lg font-bold text-white uppercase mt-0.5">
                          {bizDef.name}
                        </h3>
                        <p className="text-[11px] text-slate-400">{bizDef.description}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          data-testid={`ow-work-shift-${bizDef.id}`}
                          disabled={!rt.isOpen}
                          onClick={() =>
                            onAction({
                              kind: 'work_shift',
                              businessId: bizDef.id,
                              txNonce: makeNonce('work'),
                            })
                          }
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-sky-500 hover:bg-sky-400 disabled:opacity-45 text-slate-950 font-bold text-[11px]"
                        >
                          <Briefcase className="w-3.5 h-3.5" />
                          <span>Work Shift (+¥{bizDef.shiftBaseWageYen}+)</span>
                        </button>
                        <button
                          type="button"
                          data-testid={`ow-sell-remnant-${bizDef.id}`}
                          disabled={!rt.isOpen || profile.cursedRemnants < 1}
                          onClick={() =>
                            onAction({
                              kind: 'exchange_remnant',
                              businessId: bizDef.id,
                              direction: 'sell_remnant',
                              quantity: 1,
                              txNonce: makeNonce('rem'),
                            })
                          }
                          className="px-2.5 py-1.5 rounded bg-amber-950/75 hover:bg-amber-900/80 disabled:opacity-40 border border-amber-500/40 text-amber-100 font-semibold text-[11px]"
                        >
                          Sell 1 Remnant (+¥{Math.round(society.remnantExchangeRateYen * 0.9)})
                        </button>
                      </div>
                    </div>

                    {rt.shortageWarning && (
                      <div className="px-2.5 py-1 rounded bg-orange-950/50 border border-orange-500/40 text-orange-200 text-[11px]">
                        Supply Notice: {rt.shortageWarning}
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                      {bizDef.stockedItemIds.map((itemId) => {
                        const slot = rt.inventory[itemId];
                        const itemDef = getMarketItemDefinition(itemId);
                        if (!slot || !itemDef) return null;
                        const effectivePrice = isMember
                          ? Math.round(slot.currentPriceYen * 0.9)
                          : slot.currentPriceYen;
                        const ownedQty =
                          playerSociety.ownedItems.find((i) => i.itemId === itemId)?.quantity ?? 0;

                        return (
                          <div
                            key={itemId}
                            className="p-2.5 rounded bg-[#10172b] border border-slate-800 space-y-1.5 flex flex-col justify-between"
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <span className="font-bold text-white">{itemDef.name}</span>
                                <span className="font-mono-num text-[11px] text-amber-300 shrink-0">
                                  ¥{effectivePrice}
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {itemDef.grade} · Stock {slot.stock}/{slot.maxStock} · Demand x{slot.demandFactor}
                              </div>
                              <div className="text-[10px] text-sky-300 mt-0.5">{itemDef.effectSummary}</div>
                            </div>
                            <div className="flex items-center justify-between gap-1.5 pt-1">
                              <button
                                type="button"
                                data-testid={`ow-buy-${bizDef.id}-${itemId}`}
                                disabled={!rt.isOpen || slot.stock < 1 || playerSociety.yen < effectivePrice}
                                onClick={() =>
                                  onAction({
                                    kind: 'buy_item',
                                    businessId: bizDef.id,
                                    itemId,
                                    quantity: 1,
                                    txNonce: makeNonce('buy'),
                                  })
                                }
                                className="flex-1 px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-[11px]"
                              >
                                Buy 1
                              </button>
                              {ownedQty > 0 && (
                                <button
                                  type="button"
                                  data-testid={`ow-sell-${bizDef.id}-${itemId}`}
                                  disabled={!rt.isOpen}
                                  onClick={() =>
                                    onAction({
                                      kind: 'sell_item',
                                      businessId: bizDef.id,
                                      itemId,
                                      quantity: 1,
                                      txNonce: makeNonce('sell'),
                                    })
                                  }
                                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-600 text-slate-200 font-semibold text-[11px]"
                                >
                                  Sell (+¥{Math.round(slot.currentPriceYen * 0.58)})
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: POLITICS & EVENTS */}
        {tab === 'politics' && (
          <div className="space-y-4 max-h-[64vh] overflow-y-auto pr-1 text-xs">
            {/* Active & Resolved World Events */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                Active Shibuya World Events ({society.activeEvents.length})
              </div>
              {society.activeEvents.map((ev) => {
                const secretLocked = ev.secretAccount.startsWith('[Encrypted');
                return (
                  <div
                    key={ev.id}
                    data-testid={`ow-event-card-${ev.id}`}
                    className="p-3.5 rounded bg-[#0a0f1d] border border-amber-500/40 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                          {ev.category.replace(/_/g, ' ')} · {formatDistrictName(ev.districtId)} · Severity {ev.severity}/3
                        </div>
                        <h3 className="font-display text-base font-bold text-white uppercase">
                          {ev.title}
                        </h3>
                      </div>
                      <span className="font-mono-num text-[10px] text-slate-400">
                        Cycles {ev.startCycle}–{ev.endCycle}
                      </span>
                    </div>
                    <p className="text-slate-200">
                      <span className="text-sky-300 font-semibold">Public Record:</span> {ev.publicAccount}
                    </p>
                    <div className="p-2.5 rounded bg-[#10172b] border border-slate-800 flex flex-wrap items-center justify-between gap-2">
                      <div className="text-[11px] text-slate-300 flex-1">
                        <span className="text-purple-300 font-semibold">Intelligence / Secret Account:</span>{' '}
                        {ev.secretAccount}
                      </div>
                      {secretLocked && (
                        <button
                          type="button"
                          data-testid={`ow-uncover-secret-${ev.id}`}
                          onClick={() => onAction({ kind: 'uncover_secret', eventId: ev.id })}
                          className="flex items-center gap-1 px-2.5 py-1 rounded bg-purple-600 hover:bg-purple-500 text-white font-bold text-[11px] shrink-0"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Uncover Secret</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Political Arena */}
            <div className="space-y-2 pt-2 border-t border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                  Political Maneuvers & Leadership Stability
                </span>
                <span className="font-mono-num text-[11px] text-slate-300">
                  Your Influence: {rep.politicalInfluence}/100 · Credibility: {rep.professionalCredibility}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {SHIBUYA_ORGANIZATIONS.filter((o) => o.joinable).map((orgDef) => {
                  const rt = orgRuntimeById[orgDef.id];
                  if (!rt) return null;
                  return (
                    <div
                      key={orgDef.id}
                      className="p-3 rounded bg-[#0a0f1d] border border-slate-800 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-white">{orgDef.shortName}</div>
                          <div className="text-[10px] text-slate-400">
                            {rt.leaderName} ({rt.leaderTitle}) · Heir: {rt.successorName}
                          </div>
                        </div>
                        <span className="font-mono-num text-[10px] text-amber-300">
                          Stab {rt.leadershipStability} · Tens {rt.internalTension} · Corr {rt.corruptionLevel}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          data-testid={`ow-pol-support-${orgDef.id}`}
                          onClick={() =>
                            onAction({
                              kind: 'political_action',
                              orgId: orgDef.id,
                              stance: 'support_leadership',
                              txNonce: makeNonce('pol'),
                            })
                          }
                          className="px-2.5 py-1 rounded bg-sky-950/75 hover:bg-sky-900/80 border border-sky-500/40 text-sky-100 text-[11px] font-semibold"
                        >
                          Support Leader
                        </button>
                        <button
                          type="button"
                          data-testid={`ow-pol-reform-${orgDef.id}`}
                          onClick={() =>
                            onAction({
                              kind: 'political_action',
                              orgId: orgDef.id,
                              stance: 'back_reformers',
                              txNonce: makeNonce('pol'),
                            })
                          }
                          className="px-2.5 py-1 rounded bg-amber-950/75 hover:bg-amber-900/80 border border-amber-500/40 text-amber-100 text-[11px] font-semibold"
                        >
                          Back Reformers
                        </button>
                        <button
                          type="button"
                          data-testid={`ow-pol-expose-${orgDef.id}`}
                          onClick={() =>
                            onAction({
                              kind: 'political_action',
                              orgId: orgDef.id,
                              stance: 'expose_corruption',
                              txNonce: makeNonce('pol'),
                            })
                          }
                          className="px-2.5 py-1 rounded bg-red-950/75 hover:bg-red-900/80 border border-red-500/40 text-red-100 text-[11px] font-semibold"
                        >
                          Expose Corruption
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Dynamic Organizational Relationship Matrix */}
            <div className="space-y-2 pt-2 border-t border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  Inter-Faction Relationship Matrix
                </span>
                <select
                  value={selectedMatrixOrg}
                  onChange={(e) => setSelectedMatrixOrg(e.target.value as OrganizationId)}
                  aria-label="Filter faction relationships"
                  className="px-2.5 py-1 rounded bg-[#0a0f1d] border border-slate-700 text-white text-[11px]"
                >
                  {SHIBUYA_ORGANIZATIONS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.shortName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {filteredRelationships.map((edge) => {
                  const otherId = edge.orgA === selectedMatrixOrg ? edge.orgB : edge.orgA;
                  return (
                    <div
                      key={`${edge.orgA}-${edge.orgB}`}
                      className="p-2.5 rounded bg-[#0a0f1d] border border-slate-800 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-white truncate">{orgShortName(otherId)}</div>
                        <div className="text-[10px] text-slate-400 truncate">{edge.reason}</div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded border font-mono-num text-[10px] uppercase shrink-0 ${
                          STANCE_COLORS[edge.stance] ?? STANCE_COLORS.neutral
                        }`}
                      >
                        {edge.stance} ({edge.score})
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: BULLETIN & STANDING */}
        {tab === 'bulletin' && (
          <div className="space-y-4 max-h-[64vh] overflow-y-auto pr-1 text-xs">
            {society.offlineCyclesAppliedLastBoot > 0 && (
              <div className="p-3 rounded bg-sky-950/50 border border-sky-500/40 text-sky-100 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-sky-300 shrink-0" />
                <span>
                  Offline World Progression: Shibuya evolved across{' '}
                  <strong>{society.offlineCyclesAppliedLastBoot}</strong> cycle(s) between server sessions.
                </span>
              </div>
            )}

            {/* Multi-dimensional Social Reputation */}
            <div className="p-3.5 rounded bg-[#0a0f1d] border border-slate-800 space-y-2.5">
              <div className="font-bold uppercase tracking-wider text-sky-300">
                Multi-Dimensional Social Standing
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono-num">
                {(
                  [
                    ['Public Reputation', rep.publicReputation],
                    ['Sorcerer Reputation', rep.sorcererReputation],
                    ['Professional Credibility', rep.professionalCredibility],
                    ['Trustworthiness', rep.trustworthiness],
                    ['Fear / Notoriety', rep.fearNotoriety],
                    ['Political Influence', rep.politicalInfluence],
                  ] as const
                ).map(([label, val]) => (
                  <div key={label} className="p-2 rounded bg-[#10172b] border border-slate-800">
                    <div className="text-[10px] text-slate-400 uppercase">{label}</div>
                    <div className="text-sm font-bold text-white">{val}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* District Conditions */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                Shibuya District Conditions
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {society.districts.map((d) => (
                  <div
                    key={d.districtId}
                    className="p-2.5 rounded bg-[#0a0f1d] border border-slate-800 space-y-1"
                  >
                    <div className="font-bold text-white flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-sky-400" />
                      <span>{formatDistrictName(d.districtId)}</span>
                    </div>
                    <div className="text-[10px] font-mono-num text-slate-400">
                      Control: {orgShortName(d.controllingOrgId)} · Damage {d.damageLevel}/100 · Patrol {d.patrolStrength}/100
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Shibuya Broadsheet News */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                Shibuya Broadsheet & Street Wire
              </div>
              {society.newsBulletins.slice(0, 8).map((n) => (
                <div
                  key={n.id}
                  className="p-3 rounded bg-[#0a0f1d] border border-slate-800 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-bold uppercase text-amber-300">
                      {n.outletName} · Day {n.simDay}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300 uppercase">
                      {n.reliability.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="font-bold text-white">{n.headline}</div>
                  <p className="text-slate-300 text-[11px]">{n.summary}</p>
                  {n.secretTruth && (
                    <div className="text-[11px] text-purple-300 border-l-2 border-purple-500/60 pl-2">
                      Verified Undercover Truth: {n.secretTruth}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Historical Records */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                <span>Historical Archive</span>
              </div>
              {society.historicalRecords.slice(0, 6).map((h) => (
                <div
                  key={h.id}
                  className="p-2.5 rounded bg-[#0a0f1d] border border-slate-800 space-y-1"
                >
                  <div className="font-bold text-white">
                    Day {h.simDay}: {h.title}
                  </div>
                  <div className="text-[11px] text-slate-300">{h.publicRecord}</div>
                  {h.suppressedTruth && (
                    <div className="text-[11px] text-purple-300">
                      Suppressed Chronicle: {h.suppressedTruth}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
