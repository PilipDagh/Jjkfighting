import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  CALLSIGN_MAX_LEN,
  CALLSIGN_PATTERN,
  clampSettings,
  ID_MAX_LEN,
  ID_PATTERN,
  makeSafeMatchId,
  normalizeYawRadians,
  OPPONENT_NAME_MAX_LEN,
  sanitizeCallsign,
  sanitizeOpponentName,
} from './src/lib/firebaseValidation.ts';

test('firestore.rules & firebase-blueprint.json enforce Eight Pillars & Dirty Dozen security invariants', () => {
  const rules = fs.readFileSync('firestore.rules', 'utf8');
  const blueprint = JSON.parse(fs.readFileSync('firebase-blueprint.json', 'utf8'));

  // Pillar 1 / 4.1: Global default-deny first rule
  assert.ok(rules.includes("rules_version = '2';"));
  assert.ok(rules.includes('match /{document=**} {\n      allow read, write: if false;'));

  // Every blueprint collection has a matching security block
  for (const collectionPath of Object.keys(blueprint.firestore)) {
    const rootSegment = collectionPath.split('/')[1];
    assert.ok(
      rules.includes(`match /${rootSegment}/`),
      `Missing match block for ${collectionPath}`,
    );
  }

  // Dirty Dozen checks present in rules
  assert.ok(rules.includes('isValidId('));
  assert.ok(rules.includes('isValidOpenWorldCharacter('));
  assert.ok(rules.includes('request.auth.token.email_verified == true'));
  assert.ok(rules.includes('incoming().createdAt == request.time'));
  assert.ok(rules.includes('incoming().updatedAt == request.time'));
  assert.ok(rules.includes('incoming().createdAt == existing().createdAt'));
  assert.ok(rules.includes('incoming().characterId == existing().characterId'));
  assert.ok(rules.includes('affectedKeys().hasOnly('));
  assert.ok(rules.includes('allow list: if isSignedIn() && resource.data.ownerUid == request.auth.uid;'));
  assert.ok(rules.includes('allow update: if false;')); // immutable match records
  assert.ok(!rules.includes('allow list: if isSignedIn();')); // no client-delegated list
});

test('TypeScript defensive sanitizers match firebase-blueprint.json constraints verbatim', () => {
  // Callsign bounds & XSS rejection
  assert.equal(sanitizeCallsign(''), 'Sorcerer');
  assert.equal(sanitizeCallsign('<script>alert(1)</script>').length <= CALLSIGN_MAX_LEN, true);
  assert.equal(CALLSIGN_PATTERN.test(sanitizeCallsign('Gojo Satoru 🔥!')), true);
  assert.equal(sanitizeCallsign('A'.repeat(50)).length, CALLSIGN_MAX_LEN);

  // Opponent truncation
  assert.equal(sanitizeOpponentName('B'.repeat(100)).length, OPPONENT_NAME_MAX_LEN);

  // Generated match ID matches isValidId()
  const mid = makeSafeMatchId('user:123/../../poison');
  assert.ok(mid.length <= ID_MAX_LEN);
  assert.ok(ID_PATTERN.test(mid));

  // Settings clamped to firestore.rules bounds
  const clamped = clampSettings({
    mouseSensitivity: 99,
    fov: 500,
    invertY: true,
    muted: false,
    mobileControls: false,
  });
  assert.equal(clamped.mouseSensitivity, 2.5);
  assert.equal(clamped.fov, 105);

  // Yaw normalized inside [-PI, PI] for Firestore bounds
  const ny = normalizeYawRadians(Math.PI * 25 + 0.5);
  assert.ok(ny >= -Math.PI && ny <= Math.PI);
});

