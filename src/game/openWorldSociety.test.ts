import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  executeBuyItem,
  executeExchangeRemnant,
  executeUseMarketItem,
  executeWorkShift,
  recomputeEconomyPricesAndConditions,
  SHIBUYA_BUSINESSES,
} from './openWorldEconomy.ts';
import { OpenWorldServerEngine } from './openWorldEngine.ts';
import {
  buildNpcDialogueView,
  createEmptyPlayerJournal,
  createInitialNpcRuntimeMap,
} from './openWorldNpcs.ts';
import {
  adjustOrgRelationshipScore,
  checkOrgJoinEligibility,
  createInitialPlayerSocietyState,
  SHIBUYA_CLANS,
  SHIBUYA_ORGANIZATIONS,
} from './openWorldOrganizations.ts';
import {
  catchUpSocietySimulation,
  createInitialGlobalSocietyState,
  executePoliticalAction,
  MS_PER_OFFLINE_SOCIETY_CYCLE,
  serializeSocietySnapshot,
  stepSingleSocietyCycle,
} from './openWorldSocietySim.ts';
import { generateFirstLifeSorcerer } from './sorcererGeneration.ts';
import { VALID_CLAN_IDS, VALID_ORG_IDS } from '../shared/openWorldSocietyTypes.ts';
import type { ServerToClientMessage } from '../shared/protocol.ts';

function makeDeterministicRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

test('Organizations and clans populate complete rosters and preserve clan-technique independence', () => {
  assert.equal(SHIBUYA_ORGANIZATIONS.length, VALID_ORG_IDS.length);
  assert.equal(SHIBUYA_ORGANIZATIONS.length, 9);
  assert.equal(SHIBUYA_CLANS.length, VALID_CLAN_IDS.length);
  assert.equal(SHIBUYA_CLANS.length, 4);

  // Rolling characters across different eras must still yield varied innate techniques regardless of clan lore
  const techIds = new Set<string>();
  for (let seed = 1; seed <= 40; seed++) {
    const rolled = generateFirstLifeSorcerer(
      {
        historicalEra: seed % 2 === 0 ? 'Modern Era (2018)' : 'Golden Heian Era',
        displayName: `Heir${seed}`,
      },
      {
        accountUid: null,
        rng: makeDeterministicRng(seed * 73),
      },
    );
    techIds.add(rolled.innateTechnique.id);
  }
  assert.ok(techIds.size >= 4, `Expected diverse rolled innate techniques regardless of clan lore, got ${techIds.size}`);

  // Zero-CE practitioner cannot join CE-exclusive Kamo or Pale Veil, but can join Jujutsu Tech / Zenin / Union
  const zeroCeProfile = generateFirstLifeSorcerer(
    { historicalEra: 'Modern Era (2018)', displayName: 'ZeroTest' },
    { accountUid: null, rng: makeDeterministicRng(12) },
  );
  zeroCeProfile.innateTechnique.usesCursedEnergy = false;
  zeroCeProfile.cursedEnergy.max = 0;
  zeroCeProfile.cursedEnergy.current = 0;

  const pSoc = createInitialPlayerSocietyState(zeroCeProfile);
  const kamoOrg = SHIBUYA_ORGANIZATIONS.find((o) => o.id === 'org_kamo_clan')!;
  const zeninOrg = SHIBUYA_ORGANIZATIONS.find((o) => o.id === 'org_zenin_remnant')!;
  assert.equal(checkOrgJoinEligibility(kamoOrg, zeroCeProfile, pSoc).ok, false);
  assert.equal(checkOrgJoinEligibility(zeninOrg, zeroCeProfile, pSoc).ok, true);
});

test('Political pressure triggers organic leadership succession, linked clan shift, and exposé scandal events', () => {
  const global = createInitialGlobalSocietyState(1_000_000);
  const profile = generateFirstLifeSorcerer(
    { historicalEra: 'Modern Era (2018)', displayName: 'Envoy' },
    { accountUid: null, rng: makeDeterministicRng(9) },
  );
  const pSoc = createInitialPlayerSocietyState(profile);
  pSoc.reputation.politicalInfluence = 16;

  const kamoBefore = global.organizations.org_kamo_clan.leaderName;
  global.organizations.org_kamo_clan.leadershipStability = 30;
  const reformRes = executePoliticalAction({
    globalState: global,
    playerProfile: profile,
    playerSociety: pSoc,
    orgId: 'org_kamo_clan',
    stance: 'back_reformers',
    txNonce: 'pol_test_1',
    nowMs: 1_000_500,
  });

  assert.equal(reformRes.ok, true);
  assert.notEqual(global.organizations.org_kamo_clan.leaderName, kamoBefore);
  assert.equal(global.clans.clan_kamo.headName, global.organizations.org_kamo_clan.leaderName);
  assert.equal(global.clans.clan_kamo.successionStatus, 'transitioning');
  assert.ok(global.historicalRecords.some((h) => h.involvedOrgIds.includes('org_kamo_clan')));

  // Corruption exposé against Ash Market reduces corruption & emits scandal event
  global.organizations.org_ash_market.corruptionLevel = 72;
  const exposeRes = executePoliticalAction({
    globalState: global,
    playerProfile: profile,
    playerSociety: pSoc,
    orgId: 'org_ash_market',
    stance: 'expose_corruption',
    txNonce: 'pol_test_2',
    nowMs: 1_020_000,
  });
  assert.equal(exposeRes.ok, true);
  assert.ok(global.organizations.org_ash_market.corruptionLevel < 72);
  assert.ok(global.activeEvents.some((e) => e.category === 'scandal' && e.involvedOrgIds.includes('org_ash_market')));
});

test('Market economy handles operating hours, dynamic pricing, shifts, remnant exchange, and nonce deduplication', () => {
  const global = createInitialGlobalSocietyState(2_000_000);
  const profile = generateFirstLifeSorcerer(
    { historicalEra: 'Modern Era (2018)', displayName: 'Merchant' },
    { accountUid: null, rng: makeDeterministicRng(19) },
  );
  profile.progression.fatigue = 30;
  profile.cursedRemnants = 2;
  const pSoc = createInitialPlayerSocietyState(profile);
  pSoc.yen = 2500;

  assert.equal(SHIBUYA_BUSINESSES.length, 5);

  // At 02:00 AM Night Cafe (6..24) is closed while Bureau (0..24) remains open
  recomputeEconomyPricesAndConditions(global, 2);
  assert.equal(global.businesses.biz_night_cafe.isOpen, false);
  assert.equal(global.businesses.biz_bureau_quartermaster.isOpen, true);

  const closedBuy = executeBuyItem({
    globalState: global,
    playerSociety: pSoc,
    businessId: 'biz_night_cafe',
    itemId: 'item_yuzu_tonic',
    quantity: 1,
    txNonce: 'buy_closed_1',
    nowMs: 2_000_100,
  });
  assert.equal(closedBuy.ok, false);
  assert.equal(closedBuy.code, 'BUSINESS_CLOSED');

  // Reopen at 14:00, test dynamic pricing reaction to supplier hostility & scarcity
  recomputeEconomyPricesAndConditions(global, 14);
  const baseQuote = global.businesses.biz_takamine_forge.inventory.item_iron_cestus.currentPriceYen;
  adjustOrgRelationshipScore(global.relationships, 'org_takamine_forge', 'org_jujutsu_tech', -90, 'Embargo test');
  global.businesses.biz_takamine_forge.inventory.item_iron_cestus.stock = 1;
  recomputeEconomyPricesAndConditions(global, 14);
  const stressedQuote = global.businesses.biz_takamine_forge.inventory.item_iron_cestus.currentPriceYen;
  assert.ok(stressedQuote > baseQuote, `Expected scarcity + hostile supplier to raise price (${stressedQuote} vs ${baseQuote})`);

  // Buy tonic, duplicate nonce rejected, use tonic reduces fatigue, sell remnant adds Yen, work shift pays & adds fatigue
  const startYen = pSoc.yen;
  const tonicPrice = global.businesses.biz_night_cafe.inventory.item_yuzu_tonic.currentPriceYen;
  const buyOk = executeBuyItem({
    globalState: global,
    playerSociety: pSoc,
    businessId: 'biz_night_cafe',
    itemId: 'item_yuzu_tonic',
    quantity: 1,
    txNonce: 'buy_tonic_1',
    nowMs: 2_000_200,
  });
  assert.equal(buyOk.ok, true);
  assert.equal(pSoc.yen, startYen - tonicPrice);

  const buyDup = executeBuyItem({
    globalState: global,
    playerSociety: pSoc,
    businessId: 'biz_night_cafe',
    itemId: 'item_yuzu_tonic',
    quantity: 1,
    txNonce: 'buy_tonic_1',
    nowMs: 2_000_300,
  });
  assert.equal(buyDup.ok, false);
  assert.equal(buyDup.code, 'DUPLICATE_TX');

  const prevFatigue = profile.progression.fatigue;
  const useOk = executeUseMarketItem({
    playerProfile: profile,
    playerSociety: pSoc,
    itemId: 'item_yuzu_tonic',
    nowMs: 2_000_400,
  });
  assert.equal(useOk.ok, true);
  assert.ok(profile.progression.fatigue < prevFatigue);
  assert.equal(pSoc.ownedItems.length, 0);

  const remRes = executeExchangeRemnant({
    globalState: global,
    playerProfile: profile,
    playerSociety: pSoc,
    businessId: 'biz_ash_brokerage',
    direction: 'sell_remnant',
    quantity: 1,
    txNonce: 'rem_sell_1',
    nowMs: 2_000_500,
  });
  assert.equal(remRes.ok, true);
  assert.equal(profile.cursedRemnants, 1);

  const shiftRes = executeWorkShift({
    globalState: global,
    playerProfile: profile,
    playerSociety: pSoc,
    businessId: 'biz_night_cafe',
    txNonce: 'work_shift_1',
    nowMs: 2_000_600,
  });
  assert.equal(shiftRes.ok, true);
  assert.ok(pSoc.reputation.professionalCredibility > 0);
  assert.ok(pSoc.reputation.organizationalStanding.org_curse_espresso > 0);
});

test('Secret intelligence redaction, event lifecycle resolution, and NPC society-aware dialogue work cleanly', () => {
  const global = createInitialGlobalSocietyState(3_000_000);
  const profile = generateFirstLifeSorcerer(
    { historicalEra: 'Modern Era (2018)', displayName: 'Witness' },
    { accountUid: null, rng: makeDeterministicRng(22) },
  );
  const pSoc = createInitialPlayerSocietyState(profile);
  pSoc.reputation.professionalCredibility = 5;

  // Before uncovering secret, private truth is redacted
  const redactedSnap = serializeSocietySnapshot(global, pSoc);
  assert.ok(redactedSnap.activeEvents[0].secretAccount.includes('Encrypted'));
  assert.equal(redactedSnap.newsBulletins[0].secretTruth, undefined);

  // After uncovering event secret, secretAccount & news secretTruth become readable
  pSoc.knownSecretIds.push(global.activeEvents[0].id);
  const revealedSnap = serializeSocietySnapshot(global, pSoc);
  assert.equal(revealedSnap.activeEvents[0].secretAccount, global.activeEvents[0].secretAccount);
  assert.ok(Boolean(revealedSnap.newsBulletins[0].secretTruth));

  // Stepping simulation past initial event endCycle resolves it idempotently into recentEvents
  const initEvtId = global.activeEvents[0].id;
  for (let i = 0; i < 6; i++) {
    stepSingleSocietyCycle(global, 15, () => 0.35);
  }
  assert.ok(global.recentEvents.some((e) => e.id === initEvtId && e.consequencesApplied));

  // NPC dialogue reflects player reputation + Shibuya shortages & society state
  const npcs = createInitialNpcRuntimeMap();
  const journal = createEmptyPlayerJournal();
  pSoc.reputation.publicReputation = 30;
  pSoc.reputation.organizationalStanding.org_jujutsu_tech = 25;
  const view = buildNpcDialogueView({
    npcId: 'npc_kurogane_rei',
    runtime: npcs.get('npc_kurogane_rei')!,
    profile,
    journal,
    clock: {
      worldDay: 2,
      worldHour: 14,
      timePhase: 'afternoon',
      dayProgress01: 0.5,
      clockLabel: 'Day 2 · 14:00',
    },
    worldEventFlags: [],
    anomalies: [],
    globalSociety: global,
    playerSociety: pSoc,
  });
  assert.ok(view);
  assert.ok(
    view.relationshipSummary.toLowerCase().includes('public rep') ||
      view.relationshipSummary.toLowerCase().includes('shibuya'),
  );
});

test('Offline simulation catch-up advances multi-cycle history and persists across OpenWorldServerEngine restarts & shards', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shibuya-soc-'));
  const snapshotFile = path.join(tmpDir, 'society.json');

  try {
    const msgsA: Array<{ to: string; msg: ServerToClientMessage }> = [];
    const engine1 = new OpenWorldServerEngine({
      targetCapacity: 1, // force 2 shards when 2 players join
      societyStatePath: snapshotFile,
      societyCycleRealSec: 120,
      rng: makeDeterministicRng(101),
      sendToPlayer: (playerId, msg) => {
        msgsA.push({ to: playerId, msg });
      },
    });

    const j1 = engine1.joinWorld({
      playerId: 'p_shard1',
      playerName: 'ShardOne',
      creationInput: { historicalEra: 'Modern Era (2018)', displayName: 'ShardOne' },
    });
    const j2 = engine1.joinWorld({
      playerId: 'p_shard2',
      playerName: 'ShardTwo',
      creationInput: { historicalEra: 'Golden Heian Era', displayName: 'ShardTwo' },
    });

    // Two shards created due to targetCapacity=1, yet both share one living Shibuya society
    assert.notEqual(j1.instance.instanceId, j2.instance.instanceId);

    const buyRes = engine1.handleSocietyAction('p_shard1', {
      kind: 'buy_item',
      businessId: 'biz_takamine_forge',
      itemId: 'item_iron_cestus',
      quantity: 1,
      txNonce: 'shard_tx_1',
    });
    assert.equal(buyRes.ok, true);

    // Shard 2 immediately sees the exact same post-transaction business treasury/stock in global society state
    assert.equal(
      engine1.getSocietySnapshotForPlayer('p_shard2')!.businesses.find((b) => b.id === 'biz_takamine_forge')!.inventory.item_iron_cestus.stock,
      engine1.getSocietySnapshotForPlayer('p_shard1')!.businesses.find((b) => b.id === 'biz_takamine_forge')!.inventory.item_iron_cestus.stock,
    );

    // Advance offline timestamp 50 minutes into the past on disk and reboot a brand-new server engine
    engine1.saveSocietySnapshotToDisk();
    const diskJson = JSON.parse(fs.readFileSync(snapshotFile, 'utf8')) as {
      simCycle: number;
      lastCatchUpRealMs: number;
    };
    const cycleBeforeReboot = diskJson.simCycle;
    diskJson.lastCatchUpRealMs = Date.now() - MS_PER_OFFLINE_SOCIETY_CYCLE * 5;
    fs.writeFileSync(snapshotFile, JSON.stringify(diskJson, null, 2), 'utf8');

    const engine2 = new OpenWorldServerEngine({
      societyStatePath: snapshotFile,
      rng: makeDeterministicRng(202),
      sendToPlayer: () => {},
    });
    const rebootedSociety = engine2.getGlobalSocietyState();
    assert.equal(rebootedSociety.offlineCyclesAppliedLastBoot, 5);
    assert.equal(rebootedSociety.simCycle, cycleBeforeReboot + 5);

    // Also test explicit catchUpSocietySimulation deterministically
    const extra = catchUpSocietySimulation(
      rebootedSociety,
      rebootedSociety.lastCatchUpRealMs + MS_PER_OFFLINE_SOCIETY_CYCLE * 3,
      { worldHour: 11, rng: makeDeterministicRng(303) },
    );
    assert.equal(extra.cyclesApplied, 3);
    assert.equal(rebootedSociety.simCycle, cycleBeforeReboot + 8);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
