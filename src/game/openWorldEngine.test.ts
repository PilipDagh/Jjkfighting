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

function createHarness(opts?: { targetCapacity?: number; reconnectGraceMs?: number }) {
  const sent: Array<{ playerId: string; msg: ServerToClientMessage }> = [];
  const engine = new OpenWorldServerEngine({
    targetCapacity: opts?.targetCapacity,
    reconnectGraceMs: opts?.reconnectGraceMs,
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
  engine.joinWorld({ playerId: 'p1', playerName: 'Megumi', baseFighterId: 'megumi' });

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
  assert.equal(okRes.profile.cursedRemnants, 1);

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
  assert.equal(guestJoin.profile.cursedRemnants, 0);
  assert.equal(guestJoin.profile.techniqueMastery, 12);
  assert.equal(guestJoin.profile.purifiedWards, 0);
});
