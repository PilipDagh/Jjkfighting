import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getFpsForwardVector,
  getFpsMoveVector,
  integrateJumpPhysics,
  yawToRigFacingAngle,
} from './combatEngine.ts';
import { MultiplayerServerEngine } from './multiplayerEngine.ts';
import type { LobbySummary, MatchResultsMsg, MatchSnapshotMsg } from '../shared/protocol.ts';

test('FPS orientation and jump physics match camera coordinates', () => {
  // At yaw = 0, camera looks toward -Z
  const fwd = getFpsForwardVector(0, 0);
  assert.ok(Math.abs(fwd.x) < 1e-6);
  assert.ok(Math.abs(fwd.z + 1) < 1e-6);

  // Strafe right at yaw = 0 moves along +X
  const right = getFpsMoveVector(0, 0, 1);
  assert.ok(Math.abs(right.x - 1) < 1e-6);
  assert.ok(Math.abs(right.z) < 1e-6);

  // Rig faces +Z in local space -> yawToRigFacingAngle(0) = PI (rotates +Z to -Z)
  assert.ok(Math.abs(yawToRigFacingAngle(0) - Math.PI) < 1e-6);

  // Jump physics lifts off ground and lands cleanly at y = 0
  const jumper = { y: 0, vy: 0 };
  const didJump = integrateJumpPhysics(jumper, true, 0.016);
  assert.equal(didJump, true);
  assert.ok(jumper.y > 0);
  assert.ok(jumper.vy > 0);

  for (let i = 0; i < 120; i++) {
    integrateJumpPhysics(jumper, false, 0.016);
  }
  assert.equal(jumper.y, 0);
  assert.equal(jumper.vy, 0);
});

test('Multiplayer Lobby lifecycle: create, public/private filter, capacity, host start, disconnect & reconnect', () => {
  const sent = new Map<string, unknown[]>();
  let lastPublicList: LobbySummary[] = [];

  const engine = new MultiplayerServerEngine({
    sendToPlayer: (playerId, msg) => {
      const list = sent.get(playerId) ?? [];
      list.push(msg);
      sent.set(playerId, list);
    },
    broadcastLobbyList: (lobbies) => {
      lastPublicList = lobbies;
    },
  });

  // Create public 2-player lobby
  const pubRes = engine.createLobby({
    hostId: 'p1',
    playerName: 'GojoFan',
    lobbyName: 'Shibuya Ranked',
    isPublic: true,
    maxPlayers: 2,
    mode: 'arena_duel',
    characterId: 'gojo',
  });
  assert.ok(!('error' in pubRes));
  assert.equal(pubRes.code.length, 6);
  assert.equal(lastPublicList.length, 1);

  // Create private lobby (must NOT appear in public list)
  const privRes = engine.createLobby({
    hostId: 'p9',
    playerName: 'TojiMain',
    lobbyName: 'Secret Room',
    isPublic: false,
    maxPlayers: 4,
    mode: 'arena_ffa',
    characterId: 'toji',
  });
  assert.ok(!('error' in privRes));
  assert.equal(lastPublicList.length, 1);

  // Host alone cannot start match
  const soloStart = engine.startMatch('p1');
  assert.equal(soloStart.ok, false);

  // Player 2 joins by code
  const join2 = engine.joinLobby({
    playerId: 'p2',
    playerName: 'SukunaMain',
    code: pubRes.code,
    characterId: 'sukuna',
  });
  assert.ok(!('error' in join2));
  assert.equal(join2.players.length, 2);

  // Player 3 cannot join full 2-player lobby
  const join3 = engine.joinLobby({
    playerId: 'p3',
    playerName: 'YujiMain',
    code: pubRes.code,
    characterId: 'yuji',
  });
  assert.ok('error' in join3);

  // Non-host cannot start match
  const nonHostStart = engine.startMatch('p2');
  assert.equal(nonHostStart.ok, false);

  // Disconnect & Reconnect grace restores p2 seamlessly
  engine.handlePlayerDisconnect('p2', 1000);
  const restored = engine.handlePlayerReconnect('p2', 'SukunaMain');
  assert.ok(restored);
  assert.equal(restored.players.find((p) => p.id === 'p2')?.connected, true);

  // Host starts match -> transitions loading -> playing
  const hostStart = engine.startMatch('p1');
  assert.equal(hostStart.ok, true);
  for (let i = 0; i < 40; i++) engine.step(0.05, 2000 + i * 50);

  const p1Msgs = sent.get('p1') ?? [];
  const snapshots = p1Msgs.filter((m): m is MatchSnapshotMsg => (m as { type: string }).type === 'match:snapshot');
  assert.ok(snapshots.length > 0);
  assert.equal(snapshots[snapshots.length - 1].fighters.length, 2);
});

test('Authoritative server resolves multiplayer combat, jumping, and match victory', () => {
  const sent = new Map<string, unknown[]>();
  const engine = new MultiplayerServerEngine({
    sendToPlayer: (playerId, msg) => {
      const list = sent.get(playerId) ?? [];
      list.push(msg);
      sent.set(playerId, list);
    },
    broadcastLobbyList: () => {},
  });

  const lobby = engine.createLobby({
    hostId: 'p1',
    playerName: 'Yuji',
    lobbyName: 'Duel',
    isPublic: true,
    maxPlayers: 2,
    mode: 'arena_duel',
    characterId: 'yuji',
  });
  assert.ok(!('error' in lobby));

  engine.joinLobby({ playerId: 'p2', playerName: 'Hakari', code: lobby.code, characterId: 'hakari' });
  engine.startMatch('p1');

  // Step past 1.4s loading screen
  for (let i = 0; i < 32; i++) engine.step(0.05, 1000 + i * 50);

  // Move p1 and p2 close together facing each other, then p1 presses forward and attacks p2 until KO
  for (let i = 0; i < 25; i++) {
    engine.handleMatchInput('p1', { seq: i + 1, forward: 1, right: 0, yaw: 0, pitch: 0, jump: i === 5, guard: false });
    engine.handleMatchInput('p2', { seq: i + 1, forward: 1, right: 0, yaw: Math.PI, pitch: 0, jump: false, guard: false });
    engine.step(0.04, 3000 + i * 40);
  }

  for (let step = 0; step < 750; step++) {
    const msgs = sent.get('p1') ?? [];
    const snaps = msgs.filter((m): m is MatchSnapshotMsg => (m as { type: string }).type === 'match:snapshot');
    const latest = snaps[snaps.length - 1];
    const f1 = latest?.fighters.find((f) => f.id === 'p1');
    const f2 = latest?.fighters.find((f) => f.id === 'p2');
    const yawToTarget = f1 && f2 ? Math.atan2(-(f2.x - f1.x), -(f2.z - f1.z)) : 0;
    const dist = f1 && f2 ? Math.hypot(f2.x - f1.x, f2.z - f1.z) : 5;

    engine.handleMatchInput('p1', {
      seq: 100 + step,
      forward: dist > 2.4 ? 1 : 0,
      right: 0,
      yaw: yawToTarget,
      pitch: 0,
      jump: false,
      guard: false,
    });
    engine.handleMatchInput('p2', { seq: 100 + step, forward: 0, right: 0, yaw: Math.PI, pitch: 0, jump: false, guard: false });
    if (step % 18 === 0) {
      engine.handleCombatAction('p1', 'heavy', yawToTarget, 0);
    } else if (step % 7 === 0) {
      engine.handleCombatAction('p1', 'light', yawToTarget, 0);
    }
    engine.step(0.05, 8000 + step * 50);
  }

  const p1Msgs = sent.get('p1') ?? [];
  const results = p1Msgs.find((m): m is MatchResultsMsg => (m as { type: string }).type === 'match:results');
  const snaps = p1Msgs.filter((m): m is MatchSnapshotMsg => (m as { type: string }).type === 'match:snapshot');
  const lastSnap = snaps[snaps.length - 1];
  assert.ok(results, `Expected match:results; p2 hp=${lastSnap?.fighters.find((f) => f.id === 'p2')?.hp}, p1 pos=${lastSnap?.fighters.find((f) => f.id === 'p1')?.z}, p2 pos=${lastSnap?.fighters.find((f) => f.id === 'p2')?.z}`);
  assert.equal(results.winnerId, 'p1');
  assert.equal(results.standings[0].kills, 1);
});

test('Multi-round MP lobby (winsRequired: 2) runs intermission, resets round 2, and sets winnerCharacterId', () => {
  const sent = new Map<string, unknown[]>();
  const engine = new MultiplayerServerEngine({
    sendToPlayer: (playerId, msg) => {
      const list = sent.get(playerId) ?? [];
      list.push(msg);
      sent.set(playerId, list);
    },
    broadcastLobbyList: () => {},
  });

  const lobby = engine.createLobby({
    hostId: 'p1',
    playerName: 'Yuji',
    lobbyName: 'FT2 Ranked',
    isPublic: true,
    maxPlayers: 2,
    mode: 'arena_duel',
    winsRequired: 2,
    characterId: 'yuji',
  });
  assert.ok(!('error' in lobby));
  assert.equal(lobby.winsRequired, 2);

  engine.joinLobby({ playerId: 'p2', playerName: 'Megumi', code: lobby.code, characterId: 'megumi' });
  engine.startMatch('p1');

  for (let i = 0; i < 32; i++) engine.step(0.05, 1000 + i * 50);

  const fightRound = (baseTime: number) => {
    for (let step = 0; step < 700; step++) {
      const msgs = sent.get('p1') ?? [];
      const snaps = msgs.filter((m): m is MatchSnapshotMsg => (m as { type: string }).type === 'match:snapshot');
      const latest = snaps[snaps.length - 1];
      if (latest?.roundIntermission || msgs.some((m) => (m as { type: string }).type === 'match:results')) {
        break;
      }
      const f1 = latest?.fighters.find((f) => f.id === 'p1');
      const f2 = latest?.fighters.find((f) => f.id === 'p2');
      const yawToTarget = f1 && f2 ? Math.atan2(-(f2.x - f1.x), -(f2.z - f1.z)) : 0;
      const dist = f1 && f2 ? Math.hypot(f2.x - f1.x, f2.z - f1.z) : 5;
      engine.handleMatchInput('p1', {
        seq: 100 + step,
        forward: dist > 2.4 ? 1 : 0,
        right: 0,
        yaw: yawToTarget,
        pitch: 0,
        jump: false,
        guard: false,
      });
      if (dist <= 3.6) {
        if (step % 15 === 0) engine.handleCombatAction('p1', 'heavy', yawToTarget, 0);
        else if (step % 6 === 0) engine.handleCombatAction('p1', 'light', yawToTarget, 0);
      }
      engine.step(0.05, baseTime + step * 50);
    }
  };

  // Round 1
  fightRound(4000);
  const afterR1 = sent.get('p1') ?? [];
  assert.equal(
    afterR1.some((m) => (m as { type: string }).type === 'match:results'),
    false,
    'Round 1 win in FT2 must NOT end the match',
  );
  const r1Snaps = afterR1.filter((m): m is MatchSnapshotMsg => (m as { type: string }).type === 'match:snapshot');
  const interSnap = r1Snaps[r1Snaps.length - 1];
  assert.equal(interSnap.roundIntermission, true);
  assert.equal(interSnap.roundWins.p1, 1);

  // Advance past 2.6s intermission into Round 2
  for (let i = 0; i < 60; i++) engine.step(0.05, 50000 + i * 50);
  const r2StartSnaps = (sent.get('p1') ?? []).filter(
    (m): m is MatchSnapshotMsg => (m as { type: string }).type === 'match:snapshot',
  );
  const r2Start = r2StartSnaps[r2StartSnaps.length - 1];
  assert.equal(r2Start.roundNumber, 2);
  assert.equal(r2Start.roundIntermission, false);

  // Round 2 -> triggers final match:results
  fightRound(60000);
  const finalMsgs = sent.get('p1') ?? [];
  const results = finalMsgs.find((m): m is MatchResultsMsg => (m as { type: string }).type === 'match:results');
  assert.ok(results, 'Round 2 win in FT2 should emit final match:results');
  assert.equal(results.winnerId, 'p1');
  assert.equal(results.winnerCharacterId, 'yuji');
  assert.equal(results.winsRequired, 2);
  assert.equal(results.roundWins?.p1, 2);
});

