import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  CALLSIGN_MAX_LEN,
  CALLSIGN_PATTERN,
  clampSettings,
  ID_MAX_LEN,
  ID_PATTERN,
  isValidHexColor,
  makeSafeMatchId,
  normalizeYawRadians,
  OPPONENT_NAME_MAX_LEN,
  sanitizeCallsign,
  sanitizeHexColor,
  sanitizeOpponentName,
  sanitizePlayerJournalState,
  sanitizePlayerSocietyState,
  sanitizeSlug,
  VALID_ERAS,
  VALID_LIFETIME_STAGES,
  VALID_NPC_IDS,
  VALID_POTENTIAL_TIERS,
  VALID_QUEST_IDS,
  VALID_TECHNIQUE_RARITIES,
} from './src/lib/firebaseValidation.ts';
import {
  VALID_CLAN_IDS,
  VALID_ORG_IDS,
} from './src/shared/openWorldSocietyTypes.ts';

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

  // Dirty Dozen & Phase 02/03 origin & journal immutability checks present in rules
  assert.ok(rules.includes('isValidId('));
  assert.ok(rules.includes('isValidHexColor('));
  assert.ok(rules.includes('isValidOpenWorldCharacter('));
  assert.ok(rules.includes('isValidOpenWorldJournal('));
  assert.ok(rules.includes('isValidBoundedStringList('));
  assert.ok(rules.includes('isImmutableOpenWorldOriginPreserved()'));
  assert.ok(rules.includes('incoming().innateTechniqueId == existing().innateTechniqueId'));
  assert.ok(rules.includes('incoming().potentialTier == existing().potentialTier'));
  assert.ok(rules.includes('incoming().historicalEra == existing().historicalEra'));
  assert.ok(rules.includes('incoming().backgroundId == existing().backgroundId'));
  assert.ok(rules.includes('request.auth.token.email_verified == true'));
  assert.ok(rules.includes('incoming().createdAt == request.time'));
  assert.ok(rules.includes('incoming().updatedAt == request.time'));
  assert.ok(rules.includes('incoming().createdAt == existing().createdAt'));
  assert.ok(rules.includes('incoming().characterId == existing().characterId'));
  assert.ok(rules.includes('affectedKeys().hasOnly('));
  assert.ok(rules.includes('allow list: if isSignedIn() && resource.data.ownerUid == request.auth.uid;'));
  assert.ok(rules.includes('allow update: if false;')); // immutable match records
  assert.ok(!rules.includes('allow list: if isSignedIn();')); // no client-delegated list

  // Verify Phase 02 & Phase 03 blueprint entities match rules & validators
  const owProps = blueprint.entities.OpenWorldCharacter.properties;
  assert.deepEqual(owProps.historicalEra.enum, [...VALID_ERAS]);
  assert.deepEqual(owProps.lifetimeStage.enum, [...VALID_LIFETIME_STAGES]);
  assert.deepEqual(owProps.potentialTier.enum, [...VALID_POTENTIAL_TIERS]);
  assert.deepEqual(owProps.techniqueRarity.enum, [...VALID_TECHNIQUE_RARITIES]);

  assert.ok(blueprint.entities.OpenWorldJournal);
  assert.ok(blueprint.firestore['/open_world_journals/{userId}']);
  for (const npcId of VALID_NPC_IDS) {
    assert.ok(rules.includes(`'${npcId}'`), `Missing NPC allowlist key ${npcId} in firestore.rules`);
  }
  for (const qId of VALID_QUEST_IDS) {
    assert.ok(rules.includes(`'${qId}'`), `Missing Quest allowlist key ${qId} in firestore.rules`);
  }

  // Verify Phase 04 society ledger entity, rules, and org/clan allowlists
  assert.ok(blueprint.entities.OpenWorldSocietyLedger);
  assert.ok(blueprint.firestore['/open_world_society_ledgers/{userId}']);
  assert.ok(rules.includes('isValidOpenWorldSocietyLedger('));
  assert.ok(rules.includes('isValidSocietyReputationMap('));
  for (const orgId of VALID_ORG_IDS) {
    assert.ok(rules.includes(`'${orgId}'`), `Missing Org allowlist key ${orgId} in firestore.rules`);
  }
  for (const clanId of VALID_CLAN_IDS) {
    assert.ok(rules.includes(`'${clanId}'`), `Missing Clan allowlist key ${clanId} in firestore.rules`);
  }
});

test('TypeScript defensive sanitizers match firebase-blueprint.json constraints verbatim', () => {
  // Callsign bounds & XSS rejection
  assert.equal(sanitizeCallsign(''), 'Sorcerer');
  assert.equal(sanitizeCallsign('<script>alert(1)</script>').length <= CALLSIGN_MAX_LEN, true);
  assert.equal(CALLSIGN_PATTERN.test(sanitizeCallsign('Gojo Satoru 🔥!')), true);
  assert.equal(sanitizeCallsign('A'.repeat(50)).length, CALLSIGN_MAX_LEN);

  // Hex color & slug validation
  assert.equal(isValidHexColor('#38bdf8'), true);
  assert.equal(isValidHexColor('red'), false);
  assert.equal(sanitizeHexColor('javascript:alert(1)', '#1e293b'), '#1e293b');
  assert.equal(sanitizeSlug('invalid/slug!@#', 'fallback_id'), 'invalidslug');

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

  // Journal sanitizer strips shadow NPC/Quest keys, clamps bounds, and caps list lengths
  const overflowClues = Array.from({ length: 80 }, (_, idx) => `clue_${idx}`);
  const sanitizedJournal = sanitizePlayerJournalState({
    relationships: {
      npc_kurogane_rei: {
        npcId: 'npc_kurogane_rei',
        trust: 9999,
        familiarity: -50,
        respect: -999,
        affinity: 25,
        suspicion: 200,
        hostility: -10,
        lastMood: 'bogus_mood' as unknown as 'calm',
        talkCount: 5,
        lastTalkWorldDay: 2,
        memories: ['valid_mem'],
        brokenPromises: 0,
        keptPromises: 1,
      },
      injected_npc: {} as unknown as never,
    },
    quests: {
      q_main_shibuya_flicker: {
        questId: 'q_main_shibuya_flicker',
        status: 'active',
        objectiveProgress: { obj_main_speak_ayaka: 1 },
        chosenDecisions: {},
        acceptedAtDay: 1,
        repeatCount: 0,
        rewardClaimed: false,
      },
      injected_quest: {} as unknown as never,
    },
    discoveredClues: overflowClues,
  });

  assert.equal(Object.keys(sanitizedJournal.relationships).includes('injected_npc'), false);
  assert.equal(Object.keys(sanitizedJournal.quests).includes('injected_quest'), false);
  assert.equal(sanitizedJournal.relationships.npc_kurogane_rei.trust, 100);
  assert.equal(sanitizedJournal.relationships.npc_kurogane_rei.familiarity, 0);
  assert.equal(sanitizedJournal.relationships.npc_kurogane_rei.respect, -100);
  assert.equal(sanitizedJournal.relationships.npc_kurogane_rei.suspicion, 100);
  assert.equal(sanitizedJournal.relationships.npc_kurogane_rei.hostility, 0);
  assert.equal(sanitizedJournal.relationships.npc_kurogane_rei.lastMood, 'calm');
  assert.equal(sanitizedJournal.discoveredClues.length, 40);
  assert.equal('completedAtDay' in sanitizedJournal.quests.q_main_shibuya_flicker, false);

  // Society ledger sanitizer enforces Yen clamps, strips injected org/clan/item keys, and caps lists
  const sanitizedSociety = sanitizePlayerSocietyState({
    yen: -500,
    affiliatedClanId: 'clan_bogus' as unknown as 'clan_kamo',
    ownedItems: [
      { itemId: 'item_yuzu_tonic', quantity: 9999, durability: 250 },
      { itemId: 'item_hacked_weapon' as unknown as 'item_yuzu_tonic', quantity: 5, durability: 100 },
    ],
    memberships: {
      org_jujutsu_tech: {
        orgId: 'org_jujutsu_tech',
        rankIndex: 99,
        rankTitle: 'Grandmaster',
        standing: 999,
        joinedSimDay: 2,
        stipendLastClaimedDay: 1,
      },
      org_bogus: {} as unknown as never,
    },
    reputation: {
      publicReputation: 999,
      sorcererReputation: -999,
      professionalCredibility: 50,
      fearNotoriety: 500,
      trustworthiness: -999,
      politicalInfluence: -5,
      organizationalStanding: { org_jujutsu_tech: 500, org_bogus: 99 },
      clanRecognition: { clan_kamo: -500, clan_bogus: 50 },
    },
    claimedTransactionIds: Array.from({ length: 80 }, (_, idx) => `tx_${idx}`),
    knownSecretIds: Array.from({ length: 80 }, (_, idx) => `sec_${idx}`),
  });

  assert.equal(sanitizedSociety.yen, 0);
  assert.equal(sanitizedSociety.affiliatedClanId, null);
  assert.equal(sanitizedSociety.ownedItems.length, 1);
  assert.equal(sanitizedSociety.ownedItems[0].quantity, 999);
  assert.equal(sanitizedSociety.ownedItems[0].durability, 100);
  assert.equal(Object.keys(sanitizedSociety.memberships).includes('org_bogus'), false);
  assert.equal(sanitizedSociety.memberships.org_jujutsu_tech.rankIndex, 5);
  assert.equal(sanitizedSociety.reputation.publicReputation, 100);
  assert.equal(sanitizedSociety.reputation.sorcererReputation, -100);
  assert.equal(sanitizedSociety.reputation.fearNotoriety, 100);
  assert.equal(sanitizedSociety.reputation.politicalInfluence, 0);
  assert.equal('org_bogus' in sanitizedSociety.reputation.organizationalStanding, false);
  assert.equal('clan_bogus' in sanitizedSociety.reputation.clanRecognition, false);
  assert.equal(sanitizedSociety.claimedTransactionIds.length, 48);
  assert.equal(sanitizedSociety.knownSecretIds.length, 48);
});


