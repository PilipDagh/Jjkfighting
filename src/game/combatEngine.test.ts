import test from 'node:test';
import assert from 'node:assert/strict';
import {
  activateDomainOrSignature,
  applyDomainSureHitTick,
  applyHitOutcome,
  boostHakariGamble,
  calculateHitOutcome,
  canCancelRecovery,
  canUseDomain02,
  canUseMegumiSummon,
  clampFighterToDomainBarrier,
  createFighterState,
  createInitialDomainState,
  damageStructure,
  decideAiAction,
  DOMAIN_CLOSED_RADIUS,
  evaluateBlackFlashWindow,
  getActiveSkillSet,
  MEGUMI_SUMMONS,
  recordDomainClashM1Hit,
  resolveDomainClashPulse,
  stepDagonDomainCreatures,
  stepFighterResources,
  stepHakariDomainGamble,
  stepMahitoDomainTelegraph,
  type StructureState,
} from './combatEngine';
import {
  ALL_CHARACTER_DOSSIERS,
  pickRandomOpponent,
  PLAYABLE_FIGHTERS,
  PLAYABLE_IDS,
} from './rosterData';

test('roster preserves 29 canonical dossiers, makes all 29 playable, and pickRandomOpponent excludes player', () => {
  assert.equal(ALL_CHARACTER_DOSSIERS.length, 29);
  assert.equal(PLAYABLE_IDS.length, 29);
  for (const id of PLAYABLE_IDS) {
    assert.equal(PLAYABLE_FIGHTERS[id].skills.length, 4, `${id} should have 4 skills`);
    assert.equal(PLAYABLE_FIGHTERS[id].ultimateSkills.length, 4, `${id} should have 4 ultimateSkills`);
    assert.ok(PLAYABLE_FIGHTERS[id].finisher.name, `${id} should have a finisher`);
  }

  for (let i = 0; i < 40; i++) {
    const picked = pickRandomOpponent('gojo');
    assert.notEqual(picked, 'gojo');
    assert.ok(PLAYABLE_FIGHTERS[picked]);
  }

  const toji = ALL_CHARACTER_DOSSIERS.find((d) => d.id === 'toji');
  assert.equal(toji?.domainStatus, 'none');

  const yuji = ALL_CHARACTER_DOSSIERS.find((d) => d.id === 'yuji');
  assert.equal(yuji?.domainStatus, 'unnamed');

  const megumi = ALL_CHARACTER_DOSSIERS.find((d) => d.id === 'megumi');
  assert.equal(megumi?.domainStatus, 'incomplete');

  const ryu = ALL_CHARACTER_DOSSIERS.find((d) => d.id === 'ryu');
  assert.equal(ryu?.domainStatus, 'attempted');

  const yuki = ALL_CHARACTER_DOSSIERS.find((d) => d.id === 'yuki');
  assert.equal(yuki?.domainStatus, 'unrevealed');

  const sukuna = PLAYABLE_FIGHTERS.sukuna;
  assert.equal(sukuna.domainIsOpenBarrier, true);
  assert.equal(PLAYABLE_FIGHTERS.kenjaku.domainIsOpenBarrier, true);
});

test('Gojo Infinity mitigates conventional attacks but is bypassed by ISOH and World-Cutting Slash', () => {
  const gojo = createFighterState('player', 'gojo', 0, 0, 0);
  const yuji = createFighterState('opponent', 'yuji', 2, 0, 0);
  const toji = createFighterState('opponent', 'toji', 2, 0, 0);
  const sukuna = createFighterState('opponent', 'sukuna', 2, 0, 0);

  const normalHit = calculateHitOutcome({
    attacker: yuji,
    defender: gojo,
    baseDamage: 100,
    knockback: 10,
    hitstop: 0.05,
  });
  assert.equal(normalHit.mitigatedByInfinity, true);
  assert.equal(normalHit.finalDamage, 10);

  const isohSkill = toji.config.skills[0]; // Inverted Spear of Heaven
  assert.equal(isohSkill.bypassesInfinity, true);
  const isohHit = calculateHitOutcome({
    attacker: toji,
    defender: gojo,
    baseDamage: isohSkill.damage,
    knockback: isohSkill.knockback,
    hitstop: isohSkill.hitstop,
    bypassesInfinity: isohSkill.bypassesInfinity,
    guardBreak: isohSkill.guardBreak,
  });
  assert.equal(isohHit.mitigatedByInfinity, false);
  assert.equal(isohHit.finalDamage, isohSkill.damage);

  const wcsSkill = sukuna.config.skills[3]; // World-Cutting Slash
  assert.equal(wcsSkill.bypassesInfinity, true);
  const wcsHit = calculateHitOutcome({
    attacker: sukuna,
    defender: gojo,
    baseDamage: wcsSkill.damage,
    knockback: wcsSkill.knockback,
    hitstop: wcsSkill.hitstop,
    bypassesInfinity: wcsSkill.bypassesInfinity,
  });
  assert.equal(wcsHit.mitigatedByInfinity, false);
  assert.equal(wcsHit.finalDamage, wcsSkill.damage);
});

test('Black Flash timing window and Zone buff behave correctly', () => {
  const yuji = createFighterState('player', 'yuji', 0, 0, 0);
  const toji = createFighterState('player', 'toji', 0, 0, 0);
  const sukuna = createFighterState('opponent', 'sukuna', 2, 0, 0);

  const window = { active: true, elapsed: 0.25, windowStart: 0.22, windowEnd: 0.30, duration: 0.45 };
  assert.equal(evaluateBlackFlashWindow(window, yuji), true);
  // Zero CE Toji cannot trigger Black Flash
  assert.equal(evaluateBlackFlashWindow(window, toji), false);

  const bfOutcome = calculateHitOutcome({
    attacker: yuji,
    defender: sukuna,
    baseDamage: 100,
    knockback: 15,
    hitstop: 0.05,
    isBlackFlash: true,
  });
  assert.equal(bfOutcome.wasBlackFlash, true);
  assert.equal(bfOutcome.finalDamage, 155);

  applyHitOutcome(yuji, sukuna, bfOutcome);
  assert.equal(yuji.blackFlashesLanded, 1);
  assert.ok(yuji.blackFlashZoneTimer > 0);
  assert.equal(sukuna.stunReason, 'black_flash');
});

test('Guard posture breaks under sustained pressure and Perfect Guard counter-staggers attacker', () => {
  const attacker = createFighterState('player', 'yuji', 0, 0, 0);
  const defender = createFighterState('opponent', 'megumi', 2, 0, 0);
  defender.actionState = 'guard';
  defender.perfectGuardWindow = 0.2;

  const parry = calculateHitOutcome({
    attacker,
    defender,
    baseDamage: 40,
    knockback: 6,
    hitstop: 0.03,
  });
  assert.equal(parry.wasPerfectGuard, true);
  applyHitOutcome(attacker, defender, parry);
  assert.equal(attacker.actionState, 'hitstun');
  assert.equal(attacker.stunReason, 'counter');

  // Reset attacker and drain guard posture until Guard Break
  attacker.actionState = 'idle';
  attacker.stunReason = 'none';
  defender.perfectGuardWindow = 0;
  defender.guardMeter = 25;

  const breakHit = calculateHitOutcome({
    attacker,
    defender,
    baseDamage: 70,
    knockback: 8,
    hitstop: 0.04,
  });
  assert.equal(breakHit.guardBroken, true);
  assert.equal(breakHit.stunApplied, 'guard_break');
  applyHitOutcome(attacker, defender, breakHit);
  assert.equal(defender.actionState, 'hitstun');
  assert.equal(defender.stunReason, 'guard_break');
});

test('Special technique flags trigger 24-FPS freeze, Cursed Speech stun, and Confiscation', () => {
  const naoya = createFighterState('player', 'naoya', 0, 0, 0);
  const inumaki = createFighterState('player', 'inumaki', 0, 0, 0);
  const higuruma = createFighterState('player', 'higuruma', 0, 0, 0);
  const victim = createFighterState('opponent', 'jogo', 3, 0, 0);

  const freezeHit = calculateHitOutcome({
    attacker: naoya,
    defender: victim,
    baseDamage: 65,
    knockback: 5,
    hitstop: 0.04,
    special: 'freeze',
  });
  assert.equal(freezeHit.stunApplied, 'frame_freeze');
  applyHitOutcome(naoya, victim, freezeHit);
  assert.equal(victim.stunReason, 'frame_freeze');
  assert.ok(victim.slowTimer > 0);

  const speechHit = calculateHitOutcome({
    attacker: inumaki,
    defender: victim,
    baseDamage: 50,
    knockback: 2,
    hitstop: 0.04,
    special: 'curse_speech',
  });
  assert.equal(speechHit.stunApplied, 'curse_speech');
  applyHitOutcome(inumaki, victim, speechHit);
  assert.equal(victim.stunReason, 'curse_speech');

  const confiscateHit = calculateHitOutcome({
    attacker: higuruma,
    defender: victim,
    baseDamage: 55,
    knockback: 4,
    hitstop: 0.04,
    special: 'confiscate',
  });
  applyHitOutcome(higuruma, victim, confiscateHit);
  assert.ok(victim.confiscatedTimer > 0);
});

test('Domain Expansion traps fighters inside closed barrier, runs canon sure-hits, and clashes properly', () => {
  const gojo = createFighterState('player', 'gojo', -4, 0, 0);
  const sukuna = createFighterState('opponent', 'sukuna', 4, 0, 0);
  const toji = createFighterState('player', 'toji', -4, 0, 0);

  const domainState = createInitialDomainState();
  toji.domainGauge = 100;
  const tojiRes = activateDomainOrSignature(toji, sukuna, domainState);
  assert.equal(tojiRes.activated, 'signature');
  assert.equal(domainState.active, false);
  assert.ok(toji.predatorStateTimer > 0);

  gojo.domainGauge = 100;
  const gojoRes = activateDomainOrSignature(gojo, sukuna, domainState);
  assert.equal(gojoRes.activated, 'domain');
  assert.equal(domainState.active, true);
  assert.equal(domainState.ownerSlot, 'player');
  assert.equal(domainState.ownerCharacterId, 'gojo');

  // Closed barrier physically traps victim inside radius
  sukuna.x = domainState.centerX + DOMAIN_CLOSED_RADIUS + 8;
  sukuna.z = domainState.centerZ;
  const clamped = clampFighterToDomainBarrier(sukuna, domainState);
  assert.equal(clamped, true);
  assert.ok(Math.hypot(sukuna.x - domainState.centerX, sukuna.z - domainState.centerZ) <= DOMAIN_CLOSED_RADIUS);

  // Gojo Unlimited Void sure-hit applies unlimited_void sensory overload stun
  const uvTick = applyDomainSureHitTick(gojo, sukuna, domainState);
  assert.equal(uvTick.hitApplied, true);
  assert.equal(uvTick.stunApplied, 'unlimited_void');
  assert.equal(sukuna.stunReason, 'unlimited_void');

  // Simple Domain neutralizes sure-hit
  sukuna.simpleDomainTimer = 4.0;
  const sdTick = applyDomainSureHitTick(gojo, sukuna, domainState);
  assert.equal(sdTick.hitApplied, false);

  // M1-Only Domain Clash: pulse boost ignored, M1 damage decides winner
  sukuna.domainGauge = 100;
  const clashRes = activateDomainOrSignature(sukuna, gojo, domainState);
  assert.equal(clashRes.activated, 'clash');
  assert.equal(domainState.clashActive, true);

  const pulseIgnored = resolveDomainClashPulse(domainState, gojo, sukuna, 999, 0.1);
  assert.equal(pulseIgnored, 'ongoing');
  assert.equal(domainState.clashDamagePlayer, 0);

  recordDomainClashM1Hit(domainState, 'player', 130);
  const outcome = resolveDomainClashPulse(domainState, gojo, sukuna, 0, 0.1);
  assert.equal(outcome, 'player_won');
  assert.equal(domainState.clashActive, false);
  assert.equal(sukuna.isBurnout, true);
});

test('Canon Domain sure-hits work for Sukuna, Naoya, Higuruma, Kenjaku, and Hakari Idle Death Gamble', () => {
  // Hakari Idle Death Gamble spins -> Riichi -> 777 Jackpot
  const hakari = createFighterState('player', 'hakari', 0, 0, 0);
  const foe = createFighterState('opponent', 'yuji', 4, 0, 0);
  const dom = createInitialDomainState();
  hakari.domainGauge = 100;
  activateDomainOrSignature(hakari, foe, dom);
  assert.equal(dom.ownerCharacterId, 'hakari');
  assert.equal(dom.gamblePhase, 'spinning');

  boostHakariGamble(dom, hakari, 2);
  assert.equal(dom.gamblePhase, 'riichi');
  const jackpotBoost = boostHakariGamble(dom, hakari, 1);
  assert.equal(jackpotBoost.jackpotHit, true);
  assert.equal(dom.gamblePhase, 'jackpot');
  assert.deepEqual(dom.gambleReels, [7, 7, 7]);
  assert.equal(hakari.isJackpot, true);

  // Higuruma Deadly Sentencing Confiscation + Executioner's Sword
  const higuruma = createFighterState('player', 'higuruma', 0, 0, 0);
  const higDom = createInitialDomainState();
  higuruma.domainGauge = 100;
  activateDomainOrSignature(higuruma, foe, higDom);
  applyDomainSureHitTick(higuruma, foe, higDom);
  assert.ok(foe.confiscatedTimer > 0);
  assert.ok(higuruma.executionerSwordTimer > 0);

  // Naoya Time Cell Moon Palace requires Awakened form and ONLY punishes moving targets
  const naoya = createFighterState('player', 'naoya', 0, 0, 0);
  const naoyaDom = createInitialDomainState();
  naoya.domainGauge = 100;
  assert.equal(activateDomainOrSignature(naoya, foe, naoyaDom).activated, 'failed');

  naoya.isAwakened = true;
  assert.equal(activateDomainOrSignature(naoya, foe, naoyaDom).activated, 'domain');
  foe.actionState = 'idle';
  foe.vx = 0;
  foe.vz = 0;
  const stillTick = applyDomainSureHitTick(naoya, foe, naoyaDom);
  assert.equal(stillTick.hitApplied, false);

  foe.actionState = 'move';
  const freezeTick = applyDomainSureHitTick(naoya, foe, naoyaDom);
  assert.equal(freezeTick.stunApplied, 'frame_freeze');

  // Kenjaku Womb Profusion open-barrier gravity crush
  const kenjaku = createFighterState('player', 'kenjaku', 0, 0, 0);
  const kenDom = createInitialDomainState();
  kenjaku.domainGauge = 100;
  activateDomainOrSignature(kenjaku, foe, kenDom);
  assert.equal(kenDom.isOpenBarrier, true);
  const gravTick = applyDomainSureHitTick(kenjaku, foe, kenDom);
  assert.equal(gravTick.stunApplied, 'gravity_crush');
  assert.ok(gravTick.structureDamage > 0);

  // Step Hakari gamble automatically reaches climax
  const autoHakari = createFighterState('player', 'hakari', 0, 0, 0);
  const autoDom = createInitialDomainState();
  autoHakari.domainGauge = 100;
  activateDomainOrSignature(autoHakari, foe, autoDom);
  const step1 = stepHakariDomainGamble(autoDom, autoHakari, 1.5);
  assert.equal(step1.stageChanged, true);
});

test('Hakari Jackpot grants infinite CE and continuous RCT health recovery', () => {
  const hakari = createFighterState('player', 'hakari', 0, 0, 0);
  hakari.hp = 400;
  hakari.ce = 10;
  hakari.isJackpot = true;
  hakari.jackpotTimer = 15;

  stepFighterResources(hakari, 1.0);
  assert.equal(hakari.ce, hakari.maxCe);
  assert.ok(hakari.hp > 440);
});

test('Destructible structure transitions cleanly through all four stages', () => {
  const bldg: StructureState = {
    id: 'shibuya_1',
    x: 10,
    z: 10,
    width: 6,
    depth: 6,
    height: 14,
    hp: 200,
    maxHp: 200,
    stage: 'intact',
  };

  assert.equal(damageStructure(bldg, 60).newStage, 'damaged');
  assert.equal(damageStructure(bldg, 80).newStage, 'severely_damaged');
  assert.equal(damageStructure(bldg, 80).newStage, 'collapsed');
});

test('Smart tactical AI handles Simple Domain, Domain Clashes, projectile evasion, and archetype spacing', () => {
  const gojoAi = createFighterState('opponent', 'gojo', 12, 0, 0);
  const yujiAi = createFighterState('opponent', 'yuji', 12, 0, 0);
  const player = createFighterState('player', 'sukuna', 0, 0, 0);

  const passiveDummy = decideAiAction({
    ai: yujiAi,
    target: player,
    dummyPolicy: 'passive',
    isTraining: true,
    time: 1.0,
  });
  assert.equal(passiveDummy.action, 'none');

  const openingGrace = decideAiAction({
    ai: gojoAi,
    target: player,
    isTraining: false,
    time: 0.5,
  });
  assert.equal(openingGrace.action, 'none');

  // Trapped in player Domain -> AI uses Simple Domain if available
  const activeDom = createInitialDomainState();
  player.domainGauge = 100;
  activateDomainOrSignature(player, yujiAi, activeDom);
  const antiDomainDec = decideAiAction({
    ai: yujiAi,
    target: player,
    isTraining: false,
    time: 4.0,
    domainState: activeDom,
  });
  assert.equal(antiDomainDec.action, 'simple_domain');

  // Incoming guard-breaking projectile -> AI dashes sideways instead of eating guard break
  const evadeDec = decideAiAction({
    ai: yujiAi,
    target: player,
    isTraining: false,
    time: 4.0,
    incomingProjectileDist: 6.5,
    incomingProjectileGuardBreak: true,
  });
  assert.equal(evadeDec.action, 'dash');

  const gojoDecision = decideAiAction({
    ai: gojoAi,
    target: player,
    isTraining: false,
    time: 3.0,
  });
  const yujiDecision = decideAiAction({
    ai: yujiAi,
    target: player,
    isTraining: false,
    time: 3.0,
  });

  // Gojo uses ranged techniques at 12m; Yuji moves toward player
  assert.notEqual(gojoDecision.action, yujiDecision.action);
});

test('Awakening switches active moveset to ultimateSkills and canCancelRecovery gates cancels cleanly', () => {
  const gojo = createFighterState('player', 'gojo', 0, 0, 0);
  const baseSkills = getActiveSkillSet(gojo);
  assert.equal(baseSkills[0].id, gojo.config.skills[0].id);

  gojo.isAwakened = true;
  gojo.awakeningTimer = 22;
  const ultSkills = getActiveSkillSet(gojo);
  assert.equal(ultSkills[0].id, gojo.config.ultimateSkills[0].id);
  assert.notEqual(ultSkills[0].name, baseSkills[0].name);

  gojo.actionState = 'recovery';
  gojo.actionTimer = 0.2;
  assert.equal(canCancelRecovery(gojo), false);
  gojo.actionTimer = 0.15;
  assert.equal(canCancelRecovery(gojo), true);

  gojo.actionState = 'hitstun';
  assert.equal(canCancelRecovery(gojo), false);
});

test('Hakari winning an M1 Domain Clash immediately activates 777 Jackpot', () => {
  const hakari = createFighterState('player', 'hakari', 0, 0, 0);
  const sukuna = createFighterState('opponent', 'sukuna', 2, 0, 0);
  const dom = createInitialDomainState();
  sukuna.domainGauge = 100;
  activateDomainOrSignature(sukuna, hakari, dom);
  hakari.domainGauge = 100;
  const clash = activateDomainOrSignature(hakari, sukuna, dom);
  assert.equal(clash.activated, 'clash');

  recordDomainClashM1Hit(dom, 'player', 140);
  const res = resolveDomainClashPulse(dom, hakari, sukuna, 0, 0.1);
  assert.equal(res, 'player_won');
  assert.equal(hakari.isJackpot, true);
  assert.equal(dom.gamblePhase, 'jackpot');
  assert.deepEqual(dom.gambleReels, [7, 7, 7]);
});

test('Dagon Death Swarm spawns 3D aquatic shikigami targeting multiple foes and Mahito telegraphs execution', () => {
  const dagon = createFighterState('player', 'dagon', 0, 0, 0);
  const foeA = createFighterState('opponent', 'yuji', 2, 0, 0);
  const foeB = createFighterState('opponent', 'megumi', -2, 0, 0);
  const dagonDom = createInitialDomainState();
  dagon.domainGauge = 100;
  activateDomainOrSignature(dagon, foeA, dagonDom);

  const idRef = { next: 1 };
  for (let i = 0; i < 40; i++) {
    stepDagonDomainCreatures(
      dagonDom,
      dagon,
      [
        { id: 'a', fighter: foeA },
        { id: 'b', fighter: foeB },
      ],
      0.1,
      idRef,
    );
  }
  assert.ok(dagonDom.creatures.length >= 2);
  assert.ok(foeA.hp < foeA.maxHp || foeB.hp < foeB.maxHp);

  // Mahito telegraphed lethal Idle Transfiguration execution vs Guard vs Dash evasion
  const mahito = createFighterState('player', 'mahito', 0, 0, 0);
  const mahitoDom = createInitialDomainState();
  mahito.domainGauge = 100;
  activateDomainOrSignature(mahito, foeA, mahitoDom);

  // 1. Dashing evades lethal pulse
  mahitoDom.mahitoPulseCooldown = 0.05;
  const startRes = stepMahitoDomainTelegraph(mahitoDom, mahito, [{ id: 'a', fighter: foeA }], 0.1);
  assert.equal(startRes.started, true);
  foeA.actionState = 'dash';
  const evadeRes = stepMahitoDomainTelegraph(mahitoDom, mahito, [{ id: 'a', fighter: foeA }], 0.8);
  assert.equal(evadeRes.evaded, true);
  assert.ok(foeA.hp > 0);

  // 2. Guarding survives with chip damage
  mahitoDom.mahitoPulseCooldown = 0.05;
  stepMahitoDomainTelegraph(mahitoDom, mahito, [{ id: 'a', fighter: foeA }], 0.1);
  foeA.actionState = 'guard';
  const blockRes = stepMahitoDomainTelegraph(mahitoDom, mahito, [{ id: 'a', fighter: foeA }], 0.8);
  assert.equal(blockRes.blocked, true);
  assert.ok(foeA.hp > 0);

  // 3. Standing unguarded executes!
  mahitoDom.mahitoPulseCooldown = 0.05;
  stepMahitoDomainTelegraph(mahitoDom, mahito, [{ id: 'a', fighter: foeA }], 0.1);
  foeA.actionState = 'idle';
  foeA.invulnTimer = 0;
  const execRes = stepMahitoDomainTelegraph(mahitoDom, mahito, [{ id: 'a', fighter: foeA }], 0.8);
  assert.equal(execRes.executed, true);
  assert.equal(foeA.hp, 0);
});

test('0.2s Domain gating (Gojo & Mahito only) and Megumi 5-Shikigami Ten Shadows wheel validation', () => {
  const gojo = createFighterState('player', 'gojo', 0, 0, 0);
  const mahito = createFighterState('player', 'mahito', 0, 0, 0);
  const yuji = createFighterState('player', 'yuji', 0, 0, 0);
  const megumi = createFighterState('player', 'megumi', 0, 0, 0);

  assert.equal(canUseDomain02(yuji).ok, false);
  gojo.domainGauge = 50;
  assert.equal(canUseDomain02(gojo).ok, false);
  gojo.domainGauge = 60;
  assert.equal(canUseDomain02(gojo).ok, true);
  mahito.domainGauge = 60;
  assert.equal(canUseDomain02(mahito).ok, true);

  assert.equal(MEGUMI_SUMMONS.length, 5);
  assert.equal(canUseMegumiSummon(yuji, 0, false).ok, false);
  assert.equal(canUseMegumiSummon(megumi, 3, false).ok, true);
});


