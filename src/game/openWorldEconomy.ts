import {
  VALID_BUSINESS_IDS,
  VALID_MARKET_ITEM_IDS,
  type BusinessDefinition,
  type BusinessId,
  type BusinessItemStock,
  type BusinessRuntimeState,
  type GlobalWorldSocietyState,
  type MarketItemDef,
  type MarketItemId,
  type PlayerSocietyState,
} from '../shared/openWorldSocietyTypes.ts';
import type { OpenWorldCharacterProfile } from '../shared/openWorldTypes.ts';
import { applyReputationChange, findOrgRelationshipEdge } from './openWorldOrganizations.ts';

export const MARKET_ITEM_CATALOG: readonly MarketItemDef[] = [
  {
    id: 'item_yuzu_tonic',
    name: 'Roasted Yuzu Restorative Brew',
    category: 'medical',
    grade: 'Civilian',
    basePriceYen: 340,
    description: 'Steeped citrus-herb tonic prepared by Kabukicho’s night café co-op.',
    effectSummary: 'Relieves 24 Fatigue · +15 CE',
    illegalInPublic: false,
    fatigueRelief: 24,
    ceRestore: 15,
  },
  {
    id: 'item_respite_ration',
    name: 'Field Recovery Pack',
    category: 'medical',
    grade: 'Grade 3',
    basePriceYen: 520,
    description: 'Compact electrolyte & cursed-calm compress kit stocked for late patrols.',
    effectSummary: 'Relieves 35 Fatigue · +25 CE',
    illegalInPublic: false,
    fatigueRelief: 35,
    ceRestore: 25,
  },
  {
    id: 'item_ward_talisman',
    name: 'Shrine Boundary Talisman',
    category: 'talisman',
    grade: 'Grade 3',
    basePriceYen: 680,
    description: 'Hand-pressed ward paper steeped in Shrine Precinct ash.',
    effectSummary: '+55 CE Focus · +1 Ward Affinity Record',
    illegalInPublic: false,
    ceRestore: 55,
  },
  {
    id: 'item_containment_seal',
    name: 'Class-2 Containment Seal',
    category: 'talisman',
    grade: 'Grade 2',
    basePriceYen: 1180,
    description: 'Standardized Bureau pressure seal for suppressing surging anomalies.',
    effectSummary: '+95 CE Restoration · Relieves 10 Fatigue',
    illegalInPublic: false,
    ceRestore: 95,
    fatigueRelief: 10,
  },
  {
    id: 'item_kamo_blood_ink',
    name: 'Crimson Ritual Ink Vial',
    category: 'material',
    grade: 'Grade 2',
    basePriceYen: 1450,
    description: 'Clan-certified pigment stabilizing complex ward geometry.',
    effectSummary: '+110 CE Reserve Surge',
    illegalInPublic: false,
    ceRestore: 110,
  },
  {
    id: 'item_iron_cestus',
    name: 'Tempered Cursed Iron Wraps',
    category: 'cursed_tool',
    grade: 'Grade 2',
    basePriceYen: 1950,
    description: 'Balanced foundry knuckle-wraps usable even by zero-CE practitioners.',
    effectSummary: '+18 Fatigue Relief & Impact Conditioning Aid',
    illegalInPublic: false,
    fatigueRelief: 18,
  },
  {
    id: 'item_cursed_kodachi',
    name: 'Takamine Grade-2 Kodachi',
    category: 'cursed_tool',
    grade: 'Grade 1',
    basePriceYen: 3400,
    description: 'Folded alloy short-blade quenched with residual spirit filings.',
    effectSummary: 'High-value Grade-1 Cursed Tool Asset',
    illegalInPublic: false,
    ceRestore: 45,
  },
  {
    id: 'item_shadow_cloak_pin',
    name: 'Unstamped Fixer Cloak Pin',
    category: 'talisman',
    grade: 'Grade 2',
    basePriceYen: 1580,
    description: 'Grey-market veil dampener traded quietly in Ash Alley.',
    effectSummary: '+85 CE · Circumvents Public Registries',
    illegalInPublic: true,
    ceRestore: 85,
  },
  {
    id: 'item_stabilizer_core',
    name: 'Illicit Seam Stabilizer Core',
    category: 'material',
    grade: 'Grade 1',
    basePriceYen: 2950,
    description: 'Unlogged cursed core capacitor traded beneath Kabukicho.',
    effectSummary: '+140 CE Restoration · +1 Cursed Remnant Resonance',
    illegalInPublic: true,
    ceRestore: 140,
    remnantBonus: 1,
  },
];

export const SHIBUYA_BUSINESSES: readonly BusinessDefinition[] = [
  {
    id: 'biz_night_cafe',
    name: 'Curse & Espresso Night Café',
    districtId: 'neon_backstreets',
    ownerOrgId: 'org_curse_espresso',
    supplierOrgId: 'org_takamine_forge',
    category: 'cafe',
    description: 'Warm late-shift coffeehouse & neighborhood supply hub along Kabukicho.',
    openHour: 6,
    closeHour: 24,
    shiftTitle: 'Barista & Courier Shift',
    shiftBaseWageYen: 720,
    shiftFatigueCost: 11,
    stockedItemIds: ['item_yuzu_tonic', 'item_respite_ration'],
  },
  {
    id: 'biz_takamine_forge',
    name: 'Takamine Cursed Tool Foundry',
    districtId: 'training_courtyard',
    ownerOrgId: 'org_takamine_forge',
    supplierOrgId: 'org_jujutsu_tech',
    category: 'foundry',
    description: 'Certified smithy & field clinic supplying blades, wraps, and recovery packs.',
    openHour: 7,
    closeHour: 21,
    shiftTitle: 'Foundry Crucible & Quench Shift',
    shiftBaseWageYen: 980,
    shiftFatigueCost: 16,
    stockedItemIds: ['item_respite_ration', 'item_iron_cestus', 'item_cursed_kodachi'],
  },
  {
    id: 'biz_shrine_apothecary',
    name: 'Torii Purification Apothecary',
    districtId: 'shrine_precinct',
    ownerOrgId: 'org_kamo_clan',
    supplierOrgId: 'org_takamine_forge',
    category: 'apothecary',
    description: 'Traditional shrine counter dispensing ward papers, ritual inks, and tonics.',
    openHour: 5,
    closeHour: 20,
    shiftTitle: 'Talisman Pressing & Ward Scribe Shift',
    shiftBaseWageYen: 890,
    shiftFatigueCost: 13,
    stockedItemIds: ['item_yuzu_tonic', 'item_ward_talisman', 'item_kamo_blood_ink'],
  },
  {
    id: 'biz_bureau_quartermaster',
    name: 'SIIB Containment Quartermaster',
    districtId: 'cursed_containment',
    ownerOrgId: 'org_siib',
    supplierOrgId: 'org_takamine_forge',
    category: 'quartermaster',
    description: 'Regulated depot provisioning Class-2 containment seals and recovery packs.',
    openHour: 0,
    closeHour: 24,
    shiftTitle: 'Serial Inspection & Depot Shift',
    shiftBaseWageYen: 920,
    shiftFatigueCost: 14,
    stockedItemIds: ['item_respite_ration', 'item_ward_talisman', 'item_containment_seal'],
  },
  {
    id: 'biz_ash_brokerage',
    name: 'Ash Alley Shadow Exchange',
    districtId: 'neon_backstreets',
    ownerOrgId: 'org_ash_market',
    supplierOrgId: 'org_pale_veil_sect',
    category: 'black_market',
    description: 'Clandestine night brokerage moving unstamped talismans and remnant cores.',
    openHour: 17,
    closeHour: 5, // overnight schedule
    shiftTitle: 'Blindspot Look-Out & Ledger Run',
    shiftBaseWageYen: 1180,
    shiftFatigueCost: 15,
    stockedItemIds: ['item_ward_talisman', 'item_shadow_cloak_pin', 'item_stabilizer_core'],
  },
];

export function getMarketItemDefinition(id: string): MarketItemDef | undefined {
  return MARKET_ITEM_CATALOG.find((i) => i.id === id);
}

export function getBusinessDefinition(id: string): BusinessDefinition | undefined {
  return SHIBUYA_BUSINESSES.find((b) => b.id === id);
}

export function isBusinessOpenAtHour(def: BusinessDefinition, worldHour: number): boolean {
  if (def.openHour === 0 && def.closeHour === 24) return true;
  if (def.openHour < def.closeHour) {
    return worldHour >= def.openHour && worldHour < def.closeHour;
  }
  // Overnight wrap (e.g., 17 -> 5)
  return worldHour >= def.openHour || worldHour < def.closeHour;
}

export function createInitialBusinesses(): Record<BusinessId, BusinessRuntimeState> {
  const out = {} as Record<BusinessId, BusinessRuntimeState>;
  const startingTreasury: Record<BusinessId, number> = {
    biz_night_cafe: 18500,
    biz_takamine_forge: 34000,
    biz_shrine_apothecary: 26000,
    biz_bureau_quartermaster: 42000,
    biz_ash_brokerage: 29000,
  };

  for (const def of SHIBUYA_BUSINESSES) {
    const inventory: Record<string, BusinessItemStock> = {};
    for (const itemId of def.stockedItemIds) {
      const item = getMarketItemDefinition(itemId);
      const maxStock = item?.grade === 'Grade 1' ? 5 : item?.grade === 'Grade 2' ? 9 : 14;
      const initialStock = Math.max(2, Math.floor(maxStock * 0.72));
      inventory[itemId] = {
        itemId,
        stock: initialStock,
        maxStock,
        demandFactor: 1.0,
        currentPriceYen: item?.basePriceYen ?? 500,
      };
    }

    out[def.id] = {
      id: def.id,
      treasuryYen: startingTreasury[def.id],
      condition: 'steady',
      isOpen: isBusinessOpenAtHour(def, 10),
      shortageWarning: null,
      inventory,
    };
  }
  return out;
}

export function recomputeEconomyPricesAndConditions(
  state: GlobalWorldSocietyState,
  worldHour: number,
): void {
  let activeShortageCount = 0;

  for (const def of SHIBUYA_BUSINESSES) {
    const biz = state.businesses[def.id];
    if (!biz) continue;

    biz.isOpen = isBusinessOpenAtHour(def, worldHour);
    const district = state.districts[def.districtId];
    const dmg = district?.damageLevel ?? 0;

    const supplyEdge = findOrgRelationshipEdge(state.relationships, def.ownerOrgId, def.supplierOrgId);
    const supplyStrain =
      supplyEdge && supplyEdge.score <= -45
        ? 1.32
        : supplyEdge && supplyEdge.score <= -15
          ? 1.14
          : supplyEdge && supplyEdge.score >= 50
            ? 0.94
            : 1.0;

    const eventBoost = state.activeEvents.reduce((mult, ev) => {
      if (ev.status !== 'active') return mult;
      if (ev.category === 'supply_shortage' && (ev.districtId === def.districtId || ev.involvedOrgIds.includes(def.ownerOrgId))) {
        return mult * 1.28;
      }
      if (ev.category === 'district_emergency' && ev.districtId === def.districtId) {
        return mult * 1.22;
      }
      if (ev.category === 'economic_boom') {
        return mult * 0.92;
      }
      return mult;
    }, 1.0);

    let depletedItems = 0;
    let totalItems = 0;
    let lowestItemName: string | null = null;

    for (const itemId of def.stockedItemIds) {
      const slot = biz.inventory[itemId];
      const itemDef = getMarketItemDefinition(itemId);
      if (!slot || !itemDef) continue;
      totalItems++;
      if (slot.stock <= 1) {
        depletedItems++;
        lowestItemName = itemDef.name;
      }

      const ratio = slot.stock / Math.max(1, slot.maxStock);
      const scarcityMult = ratio <= 0.2 ? 1.38 : ratio <= 0.45 ? 1.16 : ratio >= 0.85 ? 0.9 : 1.0;
      const damageMult = 1 + dmg * 0.004;
      const demand = Number((scarcityMult * supplyStrain * eventBoost * damageMult).toFixed(2));

      slot.demandFactor = Math.max(0.65, Math.min(2.2, demand));
      slot.currentPriceYen = Math.max(
        50,
        Math.round((itemDef.basePriceYen * slot.demandFactor) / 10) * 10,
      );
    }

    if (dmg >= 55) {
      biz.condition = 'damaged';
      biz.shortageWarning = `${def.districtId.replace(/_/g, ' ')} damage disrupting logistics.`;
    } else if (depletedItems >= Math.max(1, Math.ceil(totalItems * 0.5)) || supplyStrain >= 1.3) {
      biz.condition = 'shortage';
      biz.shortageWarning = lowestItemName
        ? `Shortage: ${lowestItemName} running low.`
        : 'Supplier tension restricting stock.';
      activeShortageCount++;
    } else if (eventBoost > 1.12 || biz.treasuryYen < 8000) {
      biz.condition = 'strained';
      biz.shortageWarning = 'Elevated demand tightening margins.';
    } else if (biz.treasuryYen >= 28000 && depletedItems === 0) {
      biz.condition = 'thriving';
      biz.shortageWarning = null;
    } else {
      biz.condition = 'steady';
      biz.shortageWarning = null;
    }
  }

  // Dynamic Cursed Remnant exchange rate responds to scarcity & alley demand
  const baseRemnantRate = 780 + activeShortageCount * 65;
  const alleyBonus = state.activeEvents.some((e) => e.status === 'active' && e.category === 'district_emergency')
    ? 95
    : 0;
  state.remnantExchangeRateYen = Math.max(500, Math.min(1800, baseRemnantRate + alleyBonus));
}

export function recordTransactionNonce(society: PlayerSocietyState, nonce: string): boolean {
  const clean = nonce.trim().slice(0, 64);
  if (!clean || !/^[a-zA-Z0-9_\-:.]{4,64}$/.test(clean)) return false;
  if (society.claimedTransactionIds.includes(clean)) return false;
  society.claimedTransactionIds.push(clean);
  if (society.claimedTransactionIds.length > 40) {
    society.claimedTransactionIds.splice(0, society.claimedTransactionIds.length - 40);
  }
  return true;
}

export function isValidBusinessId(id: string): id is BusinessId {
  return (VALID_BUSINESS_IDS as readonly string[]).includes(id);
}

export function isValidMarketItemId(id: string): id is MarketItemId {
  return (VALID_MARKET_ITEM_IDS as readonly string[]).includes(id);
}

export interface EconomyTxResult {
  ok: boolean;
  code?: string;
  message: string;
}

export function executeBuyItem(params: {
  globalState: GlobalWorldSocietyState;
  playerSociety: PlayerSocietyState;
  businessId: BusinessId;
  itemId: MarketItemId;
  quantity: number;
  txNonce: string;
  nowMs: number;
}): EconomyTxResult {
  const { globalState, playerSociety, businessId, itemId, quantity, txNonce, nowMs } = params;
  const qty = Math.floor(quantity);
  if (!Number.isFinite(qty) || qty < 1 || qty > 10) {
    return { ok: false, code: 'INVALID_QTY', message: 'Purchase quantity must be between 1 and 10.' };
  }
  const bizDef = getBusinessDefinition(businessId);
  const biz = globalState.businesses[businessId];
  const itemDef = getMarketItemDefinition(itemId);
  if (!bizDef || !biz || !itemDef) {
    return { ok: false, code: 'INVALID_TARGET', message: 'Unknown business or item.' };
  }
  if (!biz.isOpen) {
    return { ok: false, code: 'BUSINESS_CLOSED', message: `${bizDef.name} is currently closed (${bizDef.openHour}:00–${bizDef.closeHour}:00).` };
  }
  const slot = biz.inventory[itemId];
  if (!slot || slot.stock < qty) {
    return { ok: false, code: 'OUT_OF_STOCK', message: `${itemDef.name} is out of stock (${slot?.stock ?? 0} available).` };
  }
  if ((playerSociety.reputation.organizationalStanding[bizDef.ownerOrgId] ?? 0) <= -60) {
    return { ok: false, code: 'REFUSED_SERVICE', message: `${bizDef.name} refuses service due to hostile standing.` };
  }

  const isOwnerMember = Boolean(playerSociety.memberships[bizDef.ownerOrgId]);
  const unitPrice = isOwnerMember ? Math.round(slot.currentPriceYen * 0.9) : slot.currentPriceYen;
  const totalCost = unitPrice * qty;

  if (playerSociety.yen < totalCost) {
    return { ok: false, code: 'INSUFFICIENT_YEN', message: `Requires ${totalCost}¥ (you have ${playerSociety.yen}¥).` };
  }
  if (!recordTransactionNonce(playerSociety, txNonce)) {
    return { ok: false, code: 'DUPLICATE_TX', message: 'Duplicate or invalid transaction nonce.' };
  }

  playerSociety.yen -= totalCost;
  slot.stock -= qty;
  biz.treasuryYen += totalCost;

  const ownerOrg = globalState.organizations[bizDef.ownerOrgId];
  if (ownerOrg) ownerOrg.treasuryYen += Math.round(totalCost * 0.2);

  const existingItem = playerSociety.ownedItems.find((i) => i.itemId === itemId);
  if (existingItem) {
    existingItem.quantity = Math.min(99, existingItem.quantity + qty);
  } else if (playerSociety.ownedItems.length < 24) {
    playerSociety.ownedItems.push({ itemId, quantity: qty, durability: 100 });
  } else {
    // Refund if inventory cap reached
    playerSociety.yen += totalCost;
    slot.stock += qty;
    biz.treasuryYen -= totalCost;
    return { ok: false, code: 'INVENTORY_FULL', message: 'Equipment satchel full (max 24 distinct types).' };
  }

  if (itemDef.illegalInPublic) {
    applyReputationChange(playerSociety.reputation, {
      fearNotoriety: 1,
      orgStanding: { org_ash_market: 2, org_siib: -1 },
    });
  } else {
    applyReputationChange(playerSociety.reputation, {
      orgStanding: { [bizDef.ownerOrgId]: 1 },
    });
  }

  playerSociety.updatedAtMs = nowMs;
  return {
    ok: true,
    message: `Purchased ${qty}x ${itemDef.name} for ${totalCost}¥${isOwnerMember ? ' (10% member rate)' : ''}.`,
  };
}

export function executeSellItem(params: {
  globalState: GlobalWorldSocietyState;
  playerSociety: PlayerSocietyState;
  businessId: BusinessId;
  itemId: MarketItemId;
  quantity: number;
  txNonce: string;
  nowMs: number;
}): EconomyTxResult {
  const { globalState, playerSociety, businessId, itemId, quantity, txNonce, nowMs } = params;
  const qty = Math.floor(quantity);
  if (!Number.isFinite(qty) || qty < 1 || qty > 10) {
    return { ok: false, code: 'INVALID_QTY', message: 'Sale quantity must be between 1 and 10.' };
  }
  const bizDef = getBusinessDefinition(businessId);
  const biz = globalState.businesses[businessId];
  const itemDef = getMarketItemDefinition(itemId);
  if (!bizDef || !biz || !itemDef) {
    return { ok: false, code: 'INVALID_TARGET', message: 'Unknown business or item.' };
  }
  if (!biz.isOpen) {
    return { ok: false, code: 'BUSINESS_CLOSED', message: `${bizDef.name} is closed.` };
  }

  const owned = playerSociety.ownedItems.find((i) => i.itemId === itemId);
  if (!owned || owned.quantity < qty) {
    return { ok: false, code: 'ITEM_NOT_OWNED', message: `You do not carry ${qty}x ${itemDef.name}.` };
  }

  const slot = biz.inventory[itemId];
  const marketVal = slot ? slot.currentPriceYen : itemDef.basePriceYen;
  const payout = Math.max(40, Math.round(marketVal * 0.58) * qty);
  if (biz.treasuryYen < payout) {
    return { ok: false, code: 'MERCHANT_LOW_FUNDS', message: `${bizDef.name} lacks liquid Yen (${biz.treasuryYen}¥).` };
  }
  if (!recordTransactionNonce(playerSociety, txNonce)) {
    return { ok: false, code: 'DUPLICATE_TX', message: 'Duplicate transaction rejected.' };
  }

  owned.quantity -= qty;
  if (owned.quantity <= 0) {
    playerSociety.ownedItems = playerSociety.ownedItems.filter((i) => i.itemId !== itemId);
  }
  playerSociety.yen = Math.min(10_000_000, playerSociety.yen + payout);
  biz.treasuryYen -= payout;
  if (slot) {
    slot.stock = Math.min(slot.maxStock, slot.stock + qty);
  }
  playerSociety.updatedAtMs = nowMs;

  return {
    ok: true,
    message: `Sold ${qty}x ${itemDef.name} to ${bizDef.name} for +${payout}¥.`,
  };
}

export function executeExchangeRemnant(params: {
  globalState: GlobalWorldSocietyState;
  playerProfile: OpenWorldCharacterProfile;
  playerSociety: PlayerSocietyState;
  businessId: BusinessId;
  direction: 'sell_remnant' | 'buy_remnant';
  quantity: number;
  txNonce: string;
  nowMs: number;
}): EconomyTxResult {
  const { globalState, playerProfile, playerSociety, businessId, direction, quantity, txNonce, nowMs } = params;
  const qty = Math.floor(quantity);
  if (!Number.isFinite(qty) || qty < 1 || qty > 5) {
    return { ok: false, code: 'INVALID_QTY', message: 'Exchange quantity must be 1–5.' };
  }
  const bizDef = getBusinessDefinition(businessId);
  const biz = globalState.businesses[businessId];
  if (!bizDef || !biz || !biz.isOpen) {
    return { ok: false, code: 'BUSINESS_UNAVAILABLE', message: 'Exchange counter is closed or unavailable.' };
  }

  const unitRate = globalState.remnantExchangeRateYen;
  if (direction === 'sell_remnant') {
    if (playerProfile.cursedRemnants < qty) {
      return { ok: false, code: 'NO_REMNANTS', message: `Need ${qty} Cursed Remnant(s).` };
    }
    const payout = Math.round(unitRate * 0.9) * qty;
    if (biz.treasuryYen < payout) {
      return { ok: false, code: 'MERCHANT_LOW_FUNDS', message: `${bizDef.name} lacks liquid Yen.` };
    }
    if (!recordTransactionNonce(playerSociety, txNonce)) {
      return { ok: false, code: 'DUPLICATE_TX', message: 'Duplicate transaction rejected.' };
    }
    playerProfile.cursedRemnants -= qty;
    playerSociety.yen = Math.min(10_000_000, playerSociety.yen + payout);
    biz.treasuryYen -= payout;
    playerSociety.updatedAtMs = nowMs;
    return { ok: true, message: `Exchanged ${qty} Cursed Remnant(s) for +${payout}¥.` };
  } else {
    const cost = Math.round(unitRate * 1.15) * qty;
    if (playerSociety.yen < cost) {
      return { ok: false, code: 'INSUFFICIENT_YEN', message: `Requires ${cost}¥.` };
    }
    if (!recordTransactionNonce(playerSociety, txNonce)) {
      return { ok: false, code: 'DUPLICATE_TX', message: 'Duplicate transaction rejected.' };
    }
    playerSociety.yen -= cost;
    playerProfile.cursedRemnants = Math.min(999, playerProfile.cursedRemnants + qty);
    biz.treasuryYen += cost;
    playerSociety.updatedAtMs = nowMs;
    return { ok: true, message: `Acquired ${qty} Cursed Remnant(s) for ${cost}¥.` };
  }
}

export function executeUseMarketItem(params: {
  playerProfile: OpenWorldCharacterProfile;
  playerSociety: PlayerSocietyState;
  itemId: MarketItemId;
  nowMs: number;
}): EconomyTxResult {
  const { playerProfile, playerSociety, itemId, nowMs } = params;
  const owned = playerSociety.ownedItems.find((i) => i.itemId === itemId);
  const def = getMarketItemDefinition(itemId);
  if (!owned || owned.quantity <= 0 || !def) {
    return { ok: false, code: 'ITEM_NOT_OWNED', message: 'You do not carry that item.' };
  }
  if (!def.fatigueRelief && !def.ceRestore && !def.remnantBonus) {
    return { ok: false, code: 'NOT_CONSUMABLE', message: `${def.name} is an equipment asset rather than a consumable.` };
  }

  owned.quantity -= 1;
  if (owned.quantity <= 0) {
    playerSociety.ownedItems = playerSociety.ownedItems.filter((i) => i.itemId !== itemId);
  }

  const effects: string[] = [];
  if (def.fatigueRelief) {
    playerProfile.progression.fatigue = Math.max(0, playerProfile.progression.fatigue - def.fatigueRelief);
    effects.push(`-${def.fatigueRelief} Fatigue`);
  }
  if (def.ceRestore && playerProfile.innateTechnique.usesCursedEnergy) {
    playerProfile.cursedEnergy.current = Math.min(
      playerProfile.cursedEnergy.max,
      playerProfile.cursedEnergy.current + def.ceRestore,
    );
    effects.push(`+${def.ceRestore} CE`);
  }
  if (def.remnantBonus) {
    playerProfile.cursedRemnants = Math.min(999, playerProfile.cursedRemnants + def.remnantBonus);
    effects.push(`+${def.remnantBonus} Remnant`);
  }

  playerSociety.updatedAtMs = nowMs;
  return { ok: true, message: `Used ${def.name} (${effects.join(' · ')}).` };
}

export function executeWorkShift(params: {
  globalState: GlobalWorldSocietyState;
  playerProfile: OpenWorldCharacterProfile;
  playerSociety: PlayerSocietyState;
  businessId: BusinessId;
  txNonce: string;
  nowMs: number;
}): EconomyTxResult {
  const { globalState, playerProfile, playerSociety, businessId, txNonce, nowMs } = params;
  const def = getBusinessDefinition(businessId);
  const biz = globalState.businesses[businessId];
  if (!def || !biz) {
    return { ok: false, code: 'INVALID_BUSINESS', message: 'Unknown workplace.' };
  }
  if (!biz.isOpen) {
    return { ok: false, code: 'BUSINESS_CLOSED', message: `${def.name} is currently closed.` };
  }
  const cdKey = `work_${businessId}`;
  const cdUntil = playerSociety.workCooldowns[cdKey] ?? 0;
  if (nowMs < cdUntil) {
    return {
      ok: false,
      code: 'SHIFT_COOLDOWN',
      message: `${def.shiftTitle} available again in ${Math.ceil((cdUntil - nowMs) / 1000)}s.`,
    };
  }
  if (playerProfile.progression.fatigue >= 90) {
    return {
      ok: false,
      code: 'TOO_FATIGUED',
      message: 'Too fatigued for work shifts. Rest or consume a restorative tonic first.',
    };
  }
  const credBonus = Math.max(0, Math.round(playerSociety.reputation.professionalCredibility * 4));
  const wage = Math.max(350, def.shiftBaseWageYen + credBonus);
  if (biz.treasuryYen < wage) {
    return { ok: false, code: 'EMPLOYER_LOW_FUNDS', message: `${def.name} cannot cover shift payroll right now.` };
  }
  if (!recordTransactionNonce(playerSociety, txNonce)) {
    return { ok: false, code: 'DUPLICATE_TX', message: 'Duplicate shift claim rejected.' };
  }

  playerSociety.workCooldowns[cdKey] = nowMs + 15_000;
  playerProfile.progression.fatigue = Math.min(100, playerProfile.progression.fatigue + def.shiftFatigueCost);
  playerSociety.yen = Math.min(10_000_000, playerSociety.yen + wage);
  biz.treasuryYen -= wage;

  // Working a shift genuinely replenishes a unit of shop stock and helps public reputation
  for (const itemId of def.stockedItemIds.slice(0, 1)) {
    const slot = biz.inventory[itemId];
    if (slot && slot.stock < slot.maxStock) {
      slot.stock += 1;
    }
  }

  applyReputationChange(playerSociety.reputation, {
    professionalCredibility: 3,
    publicReputation: def.ownerOrgId === 'org_ash_market' ? -1 : 2,
    trustworthiness: 1,
    orgStanding: { [def.ownerOrgId]: 4 },
  });

  playerSociety.updatedAtMs = nowMs;
  return {
    ok: true,
    message: `Completed ${def.shiftTitle} at ${def.name}: +${wage}¥ · +3 Credibility · +4 ${def.ownerOrgId.replace('org_', '')} standing.`,
  };
}
