import assert from 'node:assert/strict';
import test from 'node:test';
import {
  OpenWorldServerEngine,
  validateAndStepOpenWorldMovement,
} from './openWorldEngine.ts';
import { verifyFirebaseIdToken } from '../server/firebaseAuthVerify.ts';
import {
  getDistrictAtPosition,
  getOpenWorldGroundHeight,
  OPEN_WORLD_INTERACTABLES,
  OPEN_WORLD_TARGET_CAPACITY,
  resolveOpenWorldCollisions,
} from '../shared/openWorldTypes.ts';
import type { ServerToClientMessage } from '../shared/protocol.ts';

function createHarness(opts?: { targetCapacity?: number; reconnectGraceMs?: number; simSecondsPerDay?: number }) {
  const sent: Array<{ playerId: string; msg: ServerToClientMessage }> = [];
  const engine = new OpenWorldServerEngine({
    targetCapacity: opts?.targetCapacity,
    reconnectGraceMs: opts?.reconnectGraceMs,
    simSecondsPerDay: opts?.simSecondsPerDay,
    sendToPlayer: (playerId, msg) => {
      sent.push({ playerId, msg });
    },
  });
  return { engine, sent };
}

test('creates primary world-shibuya-01 instance with 100-player capacity and assigns players', () => {
  const { engine, sent } = createHarness();
  const instances = engine.getPublicInstances();
  assert.equal(instances.length, 1);
  assert.equal(instances[0].instanceId, 'world-shibuya-01');
  assert.equal(instances[0].capacity, OPEN_WORLD_TARGET_CAPACITY);
  assert.equal(OPEN_WORLD_TARGET_CAPACITY, 100);

  const joined = engine.joinWorld({
    playerId: 'p1',
    playerName: 'Itadori',
    baseFighterId: 'yuji',
  });
  assert.equal(joined.instance.instanceId, 'world-shibuya-01');
  assert.equal(joined.instance.playerCount, 1);
  assert.equal(joined.authenticated, false);
  assert.ok(sent.some((e) => e.playerId === 'p1' && e.msg.type === 'world:joined'));
});

test('assigns spillover instance when capacity fills and prunes secondary instance on leave', () => {
  const { engine } = createHarness({ targetCapacity: 2 });

  const j1 = engine.joinWorld({ playerId: 'p1', playerName: 'Gojo', baseFighterId: 'gojo' });
  const j2 = engine.joinWorld({ playerId: 'p2', playerName: 'Geto', baseFighterId: 'geto' });
  const j3 = engine.joinWorld({ playerId: 'p3', playerName: 'Shoko', baseFighterId: 'yuta' });

  assert.equal(j1.instance.instanceId, 'world-shibuya-01');
  assert.equal(j2.instance.instanceId, 'world-shibuya-01');
  assert.equal(j3.instance.instanceId, 'world-shibuya-02');
  assert.equal(engine.getPublicInstances().length, 2);

  engine.leaveWorld('p3', 'left');
  assert.equal(engine.getPublicInstances().length, 1);
  assert.equal(engine.getTotalPlayerCount(), 2);
});

test('preserves disconnected player during grace window and restores on reconnect, then expires after grace', () => {
  const { engine } = createHarness({ reconnectGraceMs: 5000 });
  engine.setConnectionAuth('p1', { uid: 'uid-gojo', email: 'gojo@jjk.test', emailVerified: true });
  engine.joinWorld({
    playerId: 'p1',
    playerName: 'Satoru',
    baseFighterId: 'gojo',
    savedProfile: { cursedRemnants: 7, lastPosition: { x: 4, y: 0, z: 6, yaw: 0.4 } },
  });

  engine.handlePlayerDisconnect('p1', 1000);
  engine.step(0.04, 3000); // within 5000ms grace
  assert.ok(engine.getPlayerSession('p1'));

  const restored = engine.handlePlayerReconnect('p1', 'SatoruGojo');
  assert.ok(restored);
  assert.equal(restored.instanceId, 'world-shibuya-01');
  assert.equal(engine.getPlayerSession('p1')?.profile.cursedRemnants, 7);

  // Now disconnect and exceed grace window -> cleaned up
  engine.handlePlayerDisconnect('p1', 4000);
  engine.step(0.04, 9500);
  assert.equal(engine.getPlayerSession('p1'), null);
  assert.equal(engine.getTotalPlayerCount(), 0);
});

test('validates open-world movement, blocks speed/teleport cheats, and enforces ramp elevation & wall colliders', () => {
  const stepOk = validateAndStepOpenWorldMovement({
    x: 0,
    y: 0,
    z: 8,
    vx: 0,
    vy: 0,
    vz: 0,
    forward: 1,
    right: 0,
    yaw: 0,
    jump: false,
    dash: false,
    dashCooldownRemaining: 0,
    dt: 0.04,
  });
  assert.equal(stepOk.accepted, true);
  assert.ok(stepOk.z < 8);

  const teleportCheat = validateAndStepOpenWorldMovement({
    x: 0,
    y: 0,
    z: 8,
    vx: 0,
    vy: 0,
    vz: 0,
    forward: 1,
    right: 0,
    yaw: 0,
    jump: false,
    dash: false,
    dashCooldownRemaining: 0,
    dt: 0.04,
    reportedX: 58,
    reportedZ: -58,
  });
  assert.equal(teleportCheat.accepted, false);
  assert.equal(teleportCheat.reason, 'TELEPORT_OR_SPEED_VIOLATION');

  // Verify Shrine terrace elevation + ramp transition
  assert.equal(getOpenWorldGroundHeight(44, -44), 1.0);
  assert.ok(getOpenWorldGroundHeight(44, -33.5) > 0.2 && getOpenWorldGroundHeight(44, -33.5) < 0.8);

  // Verify AABB collider prevents walking into solid Shibuya tower NW (-20.5..-13.5)
  const pushed = resolveOpenWorldCollisions(-17, 0, -17);
  assert.ok(pushed.x <= -20.5 || pushed.x >= -13.5 || pushed.z <= -20.5 || pushed.z >= -13.5);

  // Verify district detection
  assert.equal(getDistrictAtPosition(43, -43)?.id, 'shrine_precinct');
  assert.equal(getDistrictAtPosition(0, 0)?.id, 'shibuya_crossing');
});

test('enforces authoritative interaction range, invalid id rejection, cooldowns, and rewards', () => {
  const { engine } = createHarness();
  engine.setConnectionAuth('p1', { uid: 'uid-megumi', email: 'megumi@jjk.test', emailVerified: true });
  const joinRes = engine.joinWorld({ playerId: 'p1', playerName: 'Megumi', baseFighterId: 'megumi' });
  const initialRemnants = joinRes.profile.cursedRemnants;

  const invalidRes = engine.handleInteract('p1', 'nonexistent_object', 1000);
  assert.ok('code' in invalidRes && invalidRes.code === 'INVALID_INTERACTABLE');

  const shrine = OPEN_WORLD_INTERACTABLES.find((o) => o.id === 'shrine_purification_altar')!;
  // Player starts at Shibuya Crossing, out of range of Shrine Altar
  const tooFar = engine.handleInteract('p1', shrine.id, 1000);
  assert.ok('code' in tooFar && tooFar.code === 'OUT_OF_RANGE');

  // Move session into Shrine Altar interaction radius authoritatively
  const session = engine.getPlayerSession('p1')!;
  session.x = shrine.x;
  session.y = shrine.y;
  session.z = shrine.z + 1.5;

  const okRes = engine.handleInteract('p1', shrine.id, 2000);
  assert.ok(!('error' in okRes));
  assert.equal(okRes.success, true);
  assert.equal(okRes.profile.purifiedWards, 1);
  assert.equal(okRes.profile.cursedRemnants, initialRemnants + 1);

  // Immediate repeat must be blocked by server cooldown
  const cooldownRes = engine.handleInteract('p1', shrine.id, 2500);
  assert.ok(!('error' in cooldownRes));
  assert.equal(cooldownRes.success, false);
});

test('rejects invalid Firebase ID tokens and prevents unauthenticated guests from spoofing saved progress', async () => {
  const bad1 = await verifyFirebaseIdToken('');
  assert.equal(bad1.ok, false);

  const bad2 = await verifyFirebaseIdToken('not.a.valid.firebase.jwt.token.string');
  assert.equal(bad2.ok, false);

  const { engine } = createHarness();
  // Guest attempts to inject spoofed savedProfile values without verified auth token
  const guestJoin = engine.joinWorld({
    playerId: 'guest-1',
    playerName: 'Spoofer',
    baseFighterId: 'sukuna',
    savedProfile: {
      cursedRemnants: 9999,
      techniqueMastery: 100,
      purifiedWards: 500,
    },
  });
  assert.equal(guestJoin.authenticated, false);
  assert.ok(guestJoin.profile.cursedRemnants <= 3);
  assert.ok(guestJoin.profile.techniqueMastery >= 3 && guestJoin.profile.techniqueMastery <= 22);
  assert.equal(guestJoin.profile.purifiedWards, 0);
});

test('server-authoritative training, simulation time advancement, and verified UID anti-reroll binding', () => {
  const { engine, sent } = createHarness({ simSecondsPerDay: 2 });
  engine.setConnectionAuth('p1', { uid: 'uid-locked-1', email: 'sorcerer@jjk.test', emailVerified: true });

  const firstJoin = engine.joinWorld({
    playerId: 'p1',
    playerName: 'Kento',
    creationInput: {
      displayName: 'Kento',
      historicalEra: 'Modern Era (2018)',
      appearance: { baseFighterId: 'nanami' },
    },
  });
  const lockedTechniqueId = firstJoin.profile.innateTechnique.id;
  const lockedBackgroundId = firstJoin.profile.background.id;
  const lockedPotential = firstJoin.profile.attributes.potentialTier;
  const startingStr = firstJoin.profile.attributes.strength;

  // Attempting to rejoin with the same verified UID cannot reroll innate origin
  engine.leaveWorld('p1');
  const secondJoin = engine.joinWorld({
    playerId: 'p1',
    playerName: 'KentoRerollAttempt',
    creationInput: {
      displayName: 'RerollAttempt',
      historicalEra: 'Golden Heian Era',
      appearance: { baseFighterId: 'sukuna' },
    },
  });
  assert.equal(secondJoin.profile.innateTechnique.id, lockedTechniqueId);
  assert.equal(secondJoin.profile.background.id, lockedBackgroundId);
  assert.equal(secondJoin.profile.attributes.potentialTier, lockedPotential);

  // Authoritative training advances physical attributes and logs world:progression_result
  const trainRes = engine.handleTrain('p1', 'physical_conditioning', 10_000);
  assert.ok(!('error' in trainRes) && trainRes.success);
  assert.ok(trainRes.profile.attributes.strength > startingStr);
  assert.ok(sent.some((e) => e.playerId === 'p1' && e.msg.type === 'world:progression_result'));

  // Immediate repeat blocked by server cooldown
  const cdTrain = engine.handleTrain('p1', 'physical_conditioning', 11_000);
  assert.ok(!('error' in cdTrain) && cdTrain.success === false);

  // Invalid time step rejected
  const badTime = engine.handleAdvanceTime('p1', 9999, 12_000);
  assert.ok('code' in badTime && badTime.code === 'INVALID_TIME_STEP');

  // Valid simulation time advancement advances simDaysElapsed & resets fatigue
  const timeRes = engine.handleAdvanceTime('p1', 30, 12_000);
  assert.ok(!('error' in timeRes) && timeRes.success);
  assert.ok(timeRes.profile.progression.simDaysElapsed >= 30);
});

test('enforces NPC/clue/anomaly proximity, talk familiarity anti-spam, and stage-safe quest turn-ins', () => {
  const { engine } = createHarness({ reconnectGraceMs: 5000 });
  engine.setConnectionAuth('p1', { uid: 'uid-p1', email: 'p1@jjk.test', emailVerified: true });
  engine.joinWorld({ playerId: 'p1', playerName: 'Yuji', baseFighterId: 'yuji' });

  const inst = engine.getInstanceForPlayer('p1')!;
  const session = engine.getPlayerSession('p1')!;
  const reiRec = inst.npcs.get('npc_kurogane_rei')!;

  // Move far away from Rei -> OUT_OF_RANGE
  session.x = 0;
  session.z = 8;
  if (Math.hypot(session.x - reiRec.x, session.z - reiRec.z) <= 5.5) {
    session.x = -35;
    session.z = 35;
  }
  const tooFarNpc = engine.handleNpcTalk('p1', 'npc_kurogane_rei', 1000);
  assert.ok('code' in tooFarNpc && tooFarNpc.code === 'OUT_OF_RANGE');

  const tooFarClue = engine.handleInvestigateClue('p1', 'clue_crossing_lamp_residue', 1000);
  assert.ok('code' in tooFarClue && tooFarClue.code === 'OUT_OF_RANGE');

  // Move beside Rei and talk twice in the same Shibuya world day -> max +1 familiarity
  session.x = reiRec.x + 1.5;
  session.y = reiRec.y;
  session.z = reiRec.z;
  const famBefore = session.journal.relationships.npc_kurogane_rei.familiarity;

  const talk1 = engine.handleNpcTalk('p1', 'npc_kurogane_rei', 2000);
  assert.ok(!('error' in talk1));
  assert.equal(session.journal.relationships.npc_kurogane_rei.familiarity, famBefore + 1);

  // Accept training quest whose final stage (stage 3) is speak_npc -> npc_kurogane_rei
  const acceptRes = engine.handleQuestAction('p1', 'accept', 'q_training_iron_form', 2100);
  assert.ok('ok' in acceptRes && acceptRes.ok);

  engine.handleNpcClose('p1', 'npc_kurogane_rei');
  const talk2SameDay = engine.handleNpcTalk('p1', 'npc_kurogane_rei', 2500);
  assert.ok(!('error' in talk2SameDay));
  assert.equal(
    session.journal.relationships.npc_kurogane_rei.familiarity,
    famBefore + 1,
    'Talking again on same world day must not farm familiarity',
  );
  // Stage 3 report-back must NOT auto-complete before stage 1/2 objectives are done
  assert.equal(session.journal.quests.q_training_iron_form.objectiveProgress.obj_train_report_rei, 0);

  // Advance clock into next Shibuya world day -> talking grants +1 familiarity again
  inst.worldClockSec += 245;
  engine.handleNpcClose('p1', 'npc_kurogane_rei');
  engine.handleNpcTalk('p1', 'npc_kurogane_rei', 3000);
  assert.equal(session.journal.relationships.npc_kurogane_rei.familiarity, famBefore + 2);
});

test('synchronizes Co-op Party quests, shared clues, shared anomaly suppression, and reconnect state', () => {
  const { engine, sent } = createHarness({ reconnectGraceMs: 8000 });
  engine.setConnectionAuth('p1', { uid: 'uid-coop-1', email: 'c1@jjk.test', emailVerified: true });
  engine.setConnectionAuth('p2', { uid: 'uid-coop-2', email: 'c2@jjk.test', emailVerified: true });

  engine.joinWorld({ playerId: 'p1', playerName: 'Megumi', baseFighterId: 'megumi' });
  engine.joinWorld({ playerId: 'p2', playerName: 'Nobara', baseFighterId: 'nobara' });

  const partyRes = engine.handlePartyAction(
    'p1',
    { action: 'create', partyName: 'First-Year Unit', questId: 'q_coop_containment_breach' },
    1000,
  );
  assert.ok(partyRes && !('error' in partyRes));
  assert.equal(partyRes.activeSharedQuestId, 'q_coop_containment_breach');

  const joinRes = engine.handlePartyAction('p2', { action: 'join', partyId: partyRes.partyId }, 1200);
  assert.ok(joinRes && !('error' in joinRes));
  assert.equal(joinRes.members.length, 2);

  const s1 = engine.getPlayerSession('p1')!;
  const s2 = engine.getPlayerSession('p2')!;
  assert.equal(s1.journal.quests.q_coop_containment_breach?.status, 'active');
  assert.equal(s2.journal.quests.q_coop_containment_breach?.status, 'active');

  // p1 investigates hangar core clue -> syncs to p2
  s1.x = 37.5;
  s1.y = 0;
  s1.z = 33.5;
  const clueRes = engine.handleInvestigateClue('p1', 'clue_hangar_anomaly_core', 2000);
  assert.ok('ok' in clueRes && clueRes.ok);
  assert.ok(s2.journal.discoveredClues.includes('clue_hangar_anomaly_core'));
  assert.equal(s2.journal.quests.q_coop_containment_breach.objectiveProgress.obj_coop_scan_core, 1);

  // p1 suppresses Hangar Surge anomaly -> both party members receive defeat_anomaly progress
  const inst = engine.getInstanceForPlayer('p1')!;
  const anom = inst.anomalies.get('anomaly_hangar_surge')!;
  s1.x = anom.x;
  s1.y = anom.y;
  s1.z = anom.z;
  let now = 3000;
  let suppressed = false;
  for (let i = 0; i < 12 && !suppressed; i++) {
    const res = engine.handleEngageAnomaly('p1', 'anomaly_hangar_surge', now);
    if ('suppressed' in res && res.suppressed) suppressed = true;
    now += 1500;
  }
  assert.equal(suppressed, true);
  assert.equal(s1.journal.quests.q_coop_containment_breach.objectiveProgress.obj_coop_suppress, 1);
  assert.equal(s2.journal.quests.q_coop_containment_breach.objectiveProgress.obj_coop_suppress, 1);

  // Verify disconnect / reconnect preserves party membership and journal progress
  engine.handlePlayerDisconnect('p2', now);
  engine.step(0.04, now + 1000);
  const reconnected = engine.handlePlayerReconnect('p2');
  assert.ok(reconnected);
  assert.equal(engine.getPlayerSession('p2')?.partyId, partyRes.partyId);
  assert.ok(sent.some((m) => m.playerId === 'p2' && m.msg.type === 'world:party_update'));

  // Private journal isolation: p1 completing personal clue does not leak private flags to unrelated player p3
  engine.joinWorld({ playerId: 'p3', playerName: 'GuestSorcerer', baseFighterId: 'yuji' });
  const s3 = engine.getPlayerSession('p3')!;
  assert.equal(s3.journal.discoveredClues.includes('clue_hangar_anomaly_core'), false);
});

