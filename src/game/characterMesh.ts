import * as THREE from 'three';
import { FighterState } from './combatEngine';
import { AccessoryVisualType, PlayableFighterConfig, WeaponVisualType } from './rosterData';

export interface FighterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Mesh;
  headGroup: THREE.Group;
  blindfold: THREE.Mesh | null;
  eyesMesh: THREE.Mesh | null;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  extraArms: THREE.Group | null;
  weapon: THREE.Group | null;
  infinitySphere: THREE.Mesh | null;
  auraRing: THREE.Mesh;
  simpleDomainRing: THREE.Mesh;
  guardShield: THREE.Mesh;
  stunHalo: THREE.Mesh;
  executionerGlow: THREE.Mesh | null;
  flashMaterials: THREE.MeshStandardMaterial[];
  baseEmissives: THREE.Color[];
  gaitPhase: number;
  lastX: number;
  lastZ: number;
}

function createWeaponGroup(
  weaponType: WeaponVisualType,
  primaryColor: string,
  firstPerson: boolean,
): THREE.Group | null {
  if (weaponType === 'none') return null;

  const group = new THREE.Group();
  const s = firstPerson ? 0.65 : 1.0;

  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.9,
    roughness: 0.18,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.55,
    roughness: 0.45,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: primaryColor,
    emissive: new THREE.Color(primaryColor),
    emissiveIntensity: 0.45,
    roughness: 0.3,
    metalness: 0.25,
  });

  if (weaponType === 'isoh') {
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.035 * s, 0.035 * s, 0.36 * s, 8), darkMetalMat);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.22 * s, 0.05 * s, 0.06 * s), bladeMat);
    guard.position.y = 0.18 * s;
    const mainBlade = new THREE.Mesh(new THREE.ConeGeometry(0.065 * s, 0.52 * s, 4), bladeMat);
    mainBlade.position.y = 0.45 * s;
    const sideProng = new THREE.Mesh(new THREE.ConeGeometry(0.035 * s, 0.26 * s, 4), bladeMat);
    sideProng.position.set(0.08 * s, 0.34 * s, 0);
    sideProng.rotation.z = -0.35;
    group.add(hilt, guard, mainBlade, sideProng);
  } else if (weaponType === 'katana') {
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.028 * s, 0.028 * s, 0.28 * s, 8), darkMetalMat);
    const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.075 * s, 0.075 * s, 0.025 * s, 10), accentMat);
    tsuba.position.y = 0.14 * s;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.04 * s, 0.92 * s, 0.07 * s), bladeMat);
    blade.position.y = 0.61 * s;
    group.add(hilt, tsuba, blade);
  } else if (weaponType === 'playful_cloud') {
    const redMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.38, metalness: 0.35 });
    const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.045 * s, 0.045 * s, 0.42 * s, 8), redMat);
    const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.042 * s, 0.042 * s, 0.42 * s, 8), redMat);
    seg2.position.set(0.14 * s, 0.36 * s, 0);
    seg2.rotation.z = -0.55;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05 * s, 0.015 * s, 6, 12), bladeMat);
    ring.position.y = 0.21 * s;
    group.add(seg1, seg2, ring);
  } else if (weaponType === 'hammer') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.028 * s, 0.028 * s, 0.54 * s, 8), darkMetalMat);
    handle.position.y = 0.14 * s;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.3 * s, 0.16 * s, 0.16 * s), accentMat);
    head.position.y = 0.44 * s;
    group.add(handle, head);
  } else if (weaponType === 'cleaver') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * s, 0.03 * s, 0.28 * s, 8), darkMetalMat);
    const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.11 * s, 0.62 * s, 0.05 * s), accentMat);
    wrap.position.y = 0.42 * s;
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.03 * s, 0.6 * s, 0.055 * s), bladeMat);
    edge.position.set(0.06 * s, 0.42 * s, 0);
    group.add(handle, wrap, edge);
  } else if (weaponType === 'gavel') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032 * s, 0.032 * s, 0.68 * s, 8), darkMetalMat);
    shaft.position.y = 0.2 * s;
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.14 * s, 0.36 * s, 10), accentMat);
    head.rotation.z = Math.PI / 2;
    head.position.y = 0.54 * s;
    group.add(shaft, head);
  } else if (weaponType === 'axe') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * s, 0.03 * s, 0.85 * s, 8), darkMetalMat);
    shaft.position.y = 0.25 * s;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.28 * s, 0.34 * s, 0.045 * s), bladeMat);
    blade.position.set(0.12 * s, 0.56 * s, 0);
    group.add(shaft, blade);
  } else if (weaponType === 'garuda') {
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18 * s, 1), accentMat);
    orb.position.set(0.04 * s, 0.28 * s, 0);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22 * s, 0.03 * s, 6, 14), bladeMat);
    ring.position.copy(orb.position);
    ring.rotation.x = Math.PI / 3;
    group.add(orb, ring);
  }

  return group;
}

function attachAccessoryVisuals(
  accessoryType: AccessoryVisualType,
  bodyPivot: THREE.Group,
  headGroup: THREE.Group,
  outfitMat: THREE.Material,
  accentMat: THREE.Material,
  hairMat: THREE.Material,
): void {
  if (accessoryType === 'hoodie') {
    const hoodieCollar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.085, 8, 16), accentMat);
    hoodieCollar.rotation.x = Math.PI / 2;
    hoodieCollar.position.set(0, 1.84, -0.02);
    bodyPivot.add(hoodieCollar);
  } else if (accessoryType === 'high_collar') {
    const highCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.29, 0.22, 12, 1, true), outfitMat);
    highCollar.position.set(0, 1.88, 0);
    bodyPivot.add(highCollar);
  } else if (accessoryType === 'marks') {
    const obiSash = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.22, 0.47),
      new THREE.MeshStandardMaterial({ color: 0x181520, roughness: 0.7, metalness: 0.1 }),
    );
    obiSash.position.set(0, 1.05, 0);
    const mark = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 0.08, 0.46),
      new THREE.MeshStandardMaterial({ color: 0x111118, roughness: 0.6 }),
    );
    mark.position.set(0, 1.56, 0);
    bodyPivot.add(obiSash, mark);
  } else if (accessoryType === 'worm') {
    const wormMat = new THREE.MeshStandardMaterial({ color: 0x7e6d8c, roughness: 0.45, metalness: 0.1 });
    const wormBody = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.09, 8, 18, Math.PI * 1.25),
      wormMat,
    );
    wormBody.position.set(0, 1.44, 0);
    wormBody.rotation.set(0.3, 0.2, 0.7);
    bodyPivot.add(wormBody);
  } else if (accessoryType === 'fur_collar') {
    const furCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.31, 0.11, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xede9fe, roughness: 0.9, metalness: 0.0 }),
    );
    furCollar.rotation.x = Math.PI / 2;
    furCollar.position.set(0, 1.84, 0);
    bodyPivot.add(furCollar);
  } else if (accessoryType === 'glasses') {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.2 });
    const lensMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.3, roughness: 0.25 });
    const glasses = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.05), lensMat);
    glasses.position.set(0, 0.03, 0.22);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.06), frameMat);
    bridge.position.set(0, 0.05, 0.22);
    headGroup.add(glasses, bridge);
  } else if (accessoryType === 'stitches') {
    const stitchMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.04, 0.44), stitchMat);
    seam.position.set(0, 0.14, 0);
    headGroup.add(seam);
  } else if (accessoryType === 'volcano_head') {
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 });
    const lavaMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 1.5,
    });
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.25, 0.26, 8), rockMat);
    cone.position.set(0, 0.34, 0);
    const lavaCore = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), lavaMat);
    lavaCore.position.set(0, 0.45, 0);
    headGroup.add(cone, lavaCore);
  } else if (accessoryType === 'panda_ears') {
    const earL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), hairMat);
    earL.position.set(-0.2, 0.25, 0);
    const earR = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), hairMat);
    earR.position.set(0.2, 0.25, 0);
    headGroup.add(earL, earR);
  } else if (accessoryType === 'sorcerer_robe') {
    const sash = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.5, 0.49), accentMat);
    sash.position.set(0, 1.0, 0);
    bodyPivot.add(sash);
  } else if (accessoryType === 'halo_scarf') {
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.08, 8, 16), accentMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.set(0, 1.84, 0);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.06), accentMat);
    tail.position.set(0.2, 1.52, -0.26);
    tail.rotation.x = 0.22;
    bodyPivot.add(scarf, tail);
  }
}

export function buildFighterRig(
  config: PlayableFighterConfig,
  shadowDiscMap: THREE.Texture,
): FighterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const flashMaterials: THREE.MeshStandardMaterial[] = [];
  const baseEmissives: THREE.Color[] = [];
  const trackMat = <T extends THREE.MeshStandardMaterial>(mat: T): T => {
    flashMaterials.push(mat);
    baseEmissives.push(mat.emissive.clone());
    return mat;
  };

  // Contact shadow grounded at y = 0.015
  const shadowGeo = new THREE.PlaneGeometry(2.1, 2.1);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowDiscMap,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.015;
  root.add(shadowMesh);

  const outfitMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: config.outfitColor,
      roughness: 0.82,
      metalness: 0.05,
    }),
  );
  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: config.primaryColor,
      roughness: 0.35,
      metalness: 0.25,
      emissive: new THREE.Color(config.primaryColor),
      emissiveIntensity: 0.22,
    }),
  );
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: config.skinColor,
      roughness: 0.65,
      metalness: 0.02,
    }),
  );
  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: config.hairColor,
      roughness: 0.58,
      metalness: 0.08,
    }),
  );
  const darkBootMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x10131b,
      roughness: 0.45,
      metalness: 0.18,
    }),
  );

  // 1. Torso
  const torsoGeo = new THREE.BoxGeometry(config.id === 'panda' ? 0.92 : 0.76, 0.92, 0.44);
  const torso = new THREE.Mesh(torsoGeo, outfitMat);
  torso.position.y = 1.38;
  torso.castShadow = true;
  bodyPivot.add(torso);

  // 2. Head Group + Hair Spikes + Accessories
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.08, 0);
  bodyPivot.add(headGroup);

  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.42), skinMat);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  if (config.accessoryType !== 'volcano_head') {
    const hairBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.46), hairMat);
    hairBase.position.y = 0.18;
    headGroup.add(hairBase);

    const spikeCount = config.id === 'gojo' || config.id === 'yuji' || config.id === 'megumi' ? 5 : 3;
    for (let i = 0; i < spikeCount; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 5), hairMat);
      const angle = (i / spikeCount) * Math.PI * 2;
      spike.position.set(Math.cos(angle) * 0.12, 0.34, Math.sin(angle) * 0.12);
      spike.rotation.set(Math.sin(angle) * 0.35, 0, -Math.cos(angle) * 0.35);
      headGroup.add(spike);
    }
  }

  attachAccessoryVisuals(config.accessoryType, bodyPivot, headGroup, outfitMat, accentMat, hairMat);

  if (config.id === 'gojo') {
    const goldButton = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.04, 8),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.9, roughness: 0.2 }),
    );
    goldButton.rotation.x = Math.PI / 2;
    goldButton.position.set(0.11, 1.68, 0.23);
    bodyPivot.add(goldButton);
  }

  let blindfold: THREE.Mesh | null = null;
  let eyesMesh: THREE.Mesh | null = null;
  if (config.accessoryType === 'blindfold') {
    blindfold = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.14, 0.45),
      new THREE.MeshStandardMaterial({ color: 0x090b10, roughness: 0.75 }),
    );
    blindfold.position.set(0, 0.04, 0.01);
    headGroup.add(blindfold);

    eyesMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.06, 0.04),
      new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.6,
        roughness: 0.15,
      }),
    );
    eyesMesh.position.set(0, 0.04, 0.21);
    eyesMesh.visible = false;
    headGroup.add(eyesMesh);
  } else {
    const isCurseEye = config.id === 'sukuna' || config.id === 'jogo' || config.id === 'dagon';
    const eyeColor = isCurseEye ? 0xef4444 : config.id === 'kashimo' ? 0x38bdf8 : 0x1e293b;
    eyesMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.055, 0.03),
      new THREE.MeshStandardMaterial({
        color: eyeColor,
        emissive: isCurseEye ? 0xb91c1c : config.id === 'kashimo' ? 0x0ea5e9 : 0x000000,
        emissiveIntensity: isCurseEye || config.id === 'kashimo' ? 0.9 : 0,
      }),
    );
    eyesMesh.position.set(0, 0.03, 0.21);
    headGroup.add(eyesMesh);
  }

  // 3. Articulated Arms & Legs
  const makeLimb = (
    w: number,
    h: number,
    d: number,
    upperMat: THREE.Material,
    lowerMat: THREE.Material,
  ) => {
    const pivot = new THREE.Group();
    const upper = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.55, d), upperMat);
    upper.position.y = -h * 0.275;
    upper.castShadow = true;
    pivot.add(upper);

    const lower = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, h * 0.45, d * 0.9), lowerMat);
    lower.position.y = -h * 0.775;
    lower.castShadow = true;
    pivot.add(lower);
    return pivot;
  };

  const armOffset = config.id === 'panda' ? 0.6 : 0.52;
  const leftArm = makeLimb(0.22, 0.82, 0.22, outfitMat, skinMat);
  leftArm.position.set(-armOffset, 1.76, 0);
  bodyPivot.add(leftArm);

  const rightArm = makeLimb(0.22, 0.82, 0.22, outfitMat, skinMat);
  rightArm.position.set(armOffset, 1.76, 0);
  bodyPivot.add(rightArm);

  const leftLeg = makeLimb(0.28, 0.92, 0.28, outfitMat, darkBootMat);
  leftLeg.position.set(-0.21, 0.92, 0);
  bodyPivot.add(leftLeg);

  const rightLeg = makeLimb(0.28, 0.92, 0.28, outfitMat, darkBootMat);
  rightLeg.position.set(0.21, 0.92, 0);
  bodyPivot.add(rightLeg);

  // 4. Sukuna Heian-Era Extra Arms (shown on Awakening)
  let extraArms: THREE.Group | null = null;
  if (config.id === 'sukuna') {
    extraArms = new THREE.Group();
    const extraL = makeLimb(0.2, 0.75, 0.2, skinMat, skinMat);
    extraL.position.set(-0.5, 1.42, -0.1);
    extraL.rotation.z = 0.45;
    const extraR = makeLimb(0.2, 0.75, 0.2, skinMat, skinMat);
    extraR.position.set(0.5, 1.42, -0.1);
    extraR.rotation.z = -0.45;
    extraArms.add(extraL, extraR);
    extraArms.visible = false;
    bodyPivot.add(extraArms);
  }

  // 5. Character Weapon (ISOH, Katana, Playful Cloud, Hammer, Cleaver, Gavel, Axe, Garuda)
  const weapon = createWeaponGroup(config.weaponType, config.primaryColor, false);
  if (weapon) {
    weapon.position.set(0, -0.78, 0.18);
    weapon.rotation.x = Math.PI / 2;
    rightArm.add(weapon);
  }

  // Higuruma Executioner's Sword glowing aura blade (shown when executionerSwordTimer > 0)
  let executionerGlow: THREE.Mesh | null = null;
  if (config.id === 'higuruma') {
    executionerGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 1.35, 0.12),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.9 }),
    );
    executionerGlow.position.set(0, -0.78, 0.55);
    executionerGlow.rotation.x = Math.PI / 2;
    executionerGlow.visible = false;
    rightArm.add(executionerGlow);
  }

  // 6. Gojo's Infinity Spatial Defense Bubble
  let infinitySphere: THREE.Mesh | null = null;
  if (config.hasInfinity) {
    infinitySphere = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.42, 1),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        wireframe: true,
        transparent: true,
        opacity: 0.16,
      }),
    );
    infinitySphere.position.y = 1.35;
    root.add(infinitySphere);
  }

  // 7. Cursed Energy Ground Aura Ring, Simple Domain, Guard Shield & Stun Halo
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.28, 28),
    new THREE.MeshBasicMaterial({
      color: config.primaryColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    }),
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.03;
  root.add(auraRing);

  const simpleDomainRing = new THREE.Mesh(
    new THREE.RingGeometry(2.6, 2.85, 32),
    new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  simpleDomainRing.rotation.x = -Math.PI / 2;
  simpleDomainRing.position.y = 0.05;
  simpleDomainRing.visible = false;
  root.add(simpleDomainRing);

  const guardShield = new THREE.Mesh(
    new THREE.SphereGeometry(1.25, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.65),
    new THREE.MeshBasicMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.28,
      wireframe: true,
      depthWrite: false,
    }),
  );
  guardShield.position.y = 1.25;
  guardShield.visible = false;
  root.add(guardShield);

  const stunHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.55, 0.05, 6, 18),
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.9,
    }),
  );
  stunHalo.rotation.x = Math.PI / 2;
  stunHalo.position.y = 2.62;
  stunHalo.visible = false;
  root.add(stunHalo);

  return {
    root,
    bodyPivot,
    torso,
    headGroup,
    blindfold,
    eyesMesh,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    extraArms,
    weapon,
    infinitySphere,
    auraRing,
    simpleDomainRing,
    guardShield,
    stunHalo,
    executionerGlow,
    flashMaterials,
    baseEmissives,
    gaitPhase: 0,
    lastX: 0,
    lastZ: 0,
  };
}

export function updateFighterRigPose(
  rig: FighterRig,
  state: FighterState,
  elapsedTime: number,
  dt: number,
): void {
  rig.root.position.set(state.x, state.y, state.z);
  rig.root.rotation.y = state.facingAngle;

  // Distance-synced walk/run gait cycle (zero foot skating)
  const dx = state.x - rig.lastX;
  const dz = state.z - rig.lastZ;
  const distMoved = Math.hypot(dx, dz);
  rig.lastX = state.x;
  rig.lastZ = state.z;
  rig.gaitPhase += distMoved * 2.4;

  // Hit-flash / Stun / Status emissive pulse
  const flashing = state.hitFlashTimer > 0;
  for (let i = 0; i < rig.flashMaterials.length; i++) {
    const mat = rig.flashMaterials[i];
    if (flashing) {
      mat.emissive.setHex(0xfca5a5);
      mat.emissiveIntensity = 0.45;
    } else if (state.stunReason === 'unlimited_void') {
      mat.emissive.setHex(0x7dd3fc);
      mat.emissiveIntensity = 0.35;
    } else if (state.stunReason === 'frame_freeze') {
      mat.emissive.setHex(0xc4b5fd);
      mat.emissiveIntensity = 0.32;
    } else if (state.slowTimer > 0) {
      mat.emissive.setHex(0x38bdf8);
      mat.emissiveIntensity = 0.25;
    } else {
      mat.emissive.copy(rig.baseEmissives[i]);
      mat.emissiveIntensity = state.isAwakened ? 0.45 : 0.16;
    }
  }

  // Awakening toggles
  if (rig.blindfold && rig.eyesMesh) {
    rig.blindfold.visible = !state.isAwakened;
    rig.eyesMesh.visible = state.isAwakened;
  }
  if (rig.extraArms) {
    rig.extraArms.visible = state.isAwakened;
  }
  if (rig.executionerGlow) {
    rig.executionerGlow.visible = state.executionerSwordTimer > 0;
  }

  // Infinity shimmer visibility
  if (rig.infinitySphere) {
    rig.infinitySphere.visible =
      state.config.hasInfinity &&
      !state.isBurnout &&
      state.confiscatedTimer <= 0 &&
      state.ce >= 18 &&
      state.actionState !== 'hitstun';
    rig.infinitySphere.rotation.y += dt * 0.9;
    rig.infinitySphere.rotation.x += dt * 0.45;
  }

  // Simple Domain, Guard Shield & Stun Halo
  rig.simpleDomainRing.visible = state.simpleDomainTimer > 0;
  if (rig.simpleDomainRing.visible) {
    rig.simpleDomainRing.rotation.z += dt * 1.8;
  }
  rig.guardShield.visible = state.actionState === 'guard';
  const guardMat = rig.guardShield.material as THREE.MeshBasicMaterial;
  guardMat.color.setHex(state.guardMeter < 35 ? 0xf87171 : 0x93c5fd);

  const isStunned = state.actionState === 'hitstun' && state.stunReason !== 'none';
  rig.stunHalo.visible = isStunned;
  if (isStunned) {
    const stunMat = rig.stunHalo.material as THREE.MeshBasicMaterial;
    if (state.stunReason === 'guard_break') stunMat.color.setHex(0xef4444);
    else if (state.stunReason === 'unlimited_void') stunMat.color.setHex(0x38bdf8);
    else if (state.stunReason === 'frame_freeze') stunMat.color.setHex(0xc084fc);
    else if (state.stunReason === 'curse_speech') stunMat.color.setHex(0xa855f7);
    else if (state.stunReason === 'counter') stunMat.color.setHex(0x34d399);
    else stunMat.color.setHex(0xfef08a);
    rig.stunHalo.rotation.z += dt * 4.5;
  }

  // Ground Aura Ring color & intensity
  const auraMat = rig.auraRing.material as THREE.MeshBasicMaterial;
  if (state.isJackpot) {
    auraMat.color.setHex(0x10b981);
    auraMat.opacity = 0.85;
    rig.auraRing.scale.setScalar(1.35 + Math.sin(elapsedTime * 10) * 0.1);
  } else if (state.blackFlashZoneTimer > 0) {
    auraMat.color.setHex(0xef4444);
    auraMat.opacity = 0.78;
    rig.auraRing.scale.setScalar(1.25 + Math.sin(elapsedTime * 12) * 0.08);
  } else if (state.confiscatedTimer > 0) {
    auraMat.color.setHex(0xf59e0b);
    auraMat.opacity = 0.55;
    rig.auraRing.scale.setScalar(0.95);
  } else if (state.isAwakened) {
    auraMat.color.set(state.config.accentColor);
    auraMat.opacity = 0.7;
    rig.auraRing.scale.setScalar(1.2);
  } else if (state.isBurnout) {
    auraMat.color.setHex(0x475569);
    auraMat.opacity = 0.25;
    rig.auraRing.scale.setScalar(0.9);
  } else {
    auraMat.color.set(state.config.primaryColor);
    auraMat.opacity = 0.4;
    rig.auraRing.scale.setScalar(1.0);
  }

  // Procedural combat pose
  let sx = 1;
  let sy = 1;
  let sz = 1;
  const breath = Math.sin(elapsedTime * 3.2) * 0.03;

  if (state.actionState === 'ko') {
    rig.bodyPivot.rotation.x = THREE.MathUtils.damp(rig.bodyPivot.rotation.x, -Math.PI / 2.2, 8, dt);
    rig.bodyPivot.position.y = 0.28;
    rig.leftArm.rotation.x = 0.6;
    rig.rightArm.rotation.x = -0.4;
  } else if (state.actionState === 'hitstun') {
    if (state.stunReason === 'frame_freeze') {
      // Frozen mid-frame posture
      rig.bodyPivot.rotation.x = 0.08;
      rig.bodyPivot.position.y = 0;
    } else if (state.stunReason === 'gravity_crush') {
      rig.bodyPivot.rotation.x = 0.42;
      rig.bodyPivot.position.y = -0.22;
      sx = 1.18;
      sy = 0.78;
    } else {
      rig.bodyPivot.rotation.x = state.stunReason === 'guard_break' ? -0.48 : -0.35;
      rig.bodyPivot.position.y = 0;
      rig.leftArm.rotation.set(-0.6, 0, -0.6);
      rig.rightArm.rotation.set(-0.6, 0, 0.6);
      sx = 1.12;
      sy = 0.88;
    }
  } else if (state.actionState === 'guard') {
    rig.bodyPivot.rotation.x = 0.14;
    rig.bodyPivot.position.y = -0.08;
    rig.leftArm.rotation.set(-1.1, 0.5, 0.3);
    rig.rightArm.rotation.set(-1.1, -0.5, -0.3);
  } else if (state.actionState === 'windup') {
    rig.bodyPivot.rotation.x = -0.22;
    rig.bodyPivot.rotation.y = -0.45;
    rig.rightArm.rotation.set(-2.2, 0, -0.3);
    rig.leftArm.rotation.set(-0.5, 0, 0.3);
    sx = 1.08;
    sy = 0.92;
  } else if (state.actionState === 'active') {
    rig.bodyPivot.rotation.x = 0.28;
    rig.bodyPivot.rotation.y = 0.42;
    rig.rightArm.rotation.set(-1.6, 0, 0.2);
    rig.leftArm.rotation.set(0.4, 0, 0.2);
    sx = 0.92;
    sy = 1.08;
  } else if (state.actionState === 'dash') {
    rig.bodyPivot.rotation.x = 0.36;
    rig.bodyPivot.rotation.y = 0;
    rig.leftArm.rotation.set(0.8, 0, 0.25);
    rig.rightArm.rotation.set(0.8, 0, -0.25);
    sx = 0.9;
    sz = 1.12;
  } else {
    rig.bodyPivot.rotation.x = THREE.MathUtils.damp(rig.bodyPivot.rotation.x, distMoved > 0.01 ? 0.14 : 0, 12, dt);
    rig.bodyPivot.rotation.y = THREE.MathUtils.damp(rig.bodyPivot.rotation.y, 0, 12, dt);
    rig.bodyPivot.position.y = breath;

    const swing = distMoved > 0.005 ? Math.sin(rig.gaitPhase) * 0.72 : Math.sin(elapsedTime * 2.5) * 0.08;
    rig.leftArm.rotation.set(swing, 0, 0.12);
    rig.rightArm.rotation.set(-swing, 0, -0.12);
    rig.leftLeg.rotation.set(-swing * 0.95, 0, 0);
    rig.rightLeg.rotation.set(swing * 0.95, 0, 0);
  }

  rig.bodyPivot.scale.set(
    THREE.MathUtils.damp(rig.bodyPivot.scale.x, sx, 14, dt),
    THREE.MathUtils.damp(rig.bodyPivot.scale.y, sy, 14, dt),
    THREE.MathUtils.damp(rig.bodyPivot.scale.z, sz, 14, dt),
  );
}

export interface FirstPersonViewModel {
  root: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  guardAura: THREE.Mesh;
  ceSparkLeft: THREE.Mesh;
  ceSparkRight: THREE.Mesh;
  executionerBlade: THREE.Mesh | null;
  swingProgress: number;
  bobPhase: number;
}

export function buildFirstPersonViewModel(config: PlayableFighterConfig): FirstPersonViewModel {
  const root = new THREE.Group();

  const sleeveMat = new THREE.MeshStandardMaterial({
    color: config.outfitColor,
    roughness: 0.78,
    metalness: 0.08,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: config.skinColor,
    roughness: 0.62,
    metalness: 0.02,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: config.primaryColor,
    emissive: new THREE.Color(config.primaryColor),
    emissiveIntensity: 0.55,
    roughness: 0.3,
    metalness: 0.25,
  });

  const makeArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.34, -0.32, -0.42);

    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.42), sleeveMat);
    sleeve.position.set(0, 0, -0.02);
    pivot.add(sleeve);

    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.06), accentMat);
    cuff.position.set(0, 0, -0.22);
    pivot.add(cuff);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.115, 0.16), skinMat);
    hand.position.set(0, 0.01, -0.31);
    pivot.add(hand);

    if (config.accessoryType === 'marks') {
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(0.125, 0.125, 0.045),
        new THREE.MeshStandardMaterial({ color: 0x111118, roughness: 0.6 }),
      );
      band.position.set(0, 0.01, -0.29);
      pivot.add(band);
    }

    return pivot;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Character-specific cursed tool / weapon in FPS right hand
  const fpWeapon = createWeaponGroup(config.weaponType, config.primaryColor, true);
  if (fpWeapon) {
    fpWeapon.position.set(-0.02, 0.05, -0.38);
    fpWeapon.rotation.set(-Math.PI / 2.6, 0.1, 0.25);
    rightArm.add(fpWeapon);
  }

  let executionerBlade: THREE.Mesh | null = null;
  if (config.id === 'higuruma') {
    executionerBlade = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.72, 0.07),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.92 }),
    );
    executionerBlade.position.set(-0.02, 0.18, -0.52);
    executionerBlade.rotation.set(-Math.PI / 2.6, 0.1, 0.25);
    executionerBlade.visible = false;
    rightArm.add(executionerBlade);
  }

  const sparkGeo = new THREE.OctahedronGeometry(0.055, 0);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: config.primaryColor,
    transparent: true,
    opacity: 0.65,
    wireframe: true,
  });
  const ceSparkLeft = new THREE.Mesh(sparkGeo, sparkMat);
  ceSparkLeft.position.set(0, 0.05, -0.38);
  leftArm.add(ceSparkLeft);

  const ceSparkRight = new THREE.Mesh(sparkGeo, sparkMat.clone());
  ceSparkRight.position.set(0, 0.05, -0.38);
  rightArm.add(ceSparkRight);

  const guardAura = new THREE.Mesh(
    new THREE.RingGeometry(0.22, 0.28, 24),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  guardAura.position.set(0, -0.05, -0.58);
  guardAura.visible = false;

  root.add(leftArm, rightArm, guardAura);

  return {
    root,
    leftArm,
    rightArm,
    guardAura,
    ceSparkLeft,
    ceSparkRight,
    executionerBlade,
    swingProgress: 0,
    bobPhase: 0,
  };
}

export function updateFirstPersonViewModel(
  vm: FirstPersonViewModel,
  state: Pick<
    FighterState,
    'actionState' | 'isAwakened' | 'isJackpot' | 'blackFlashZoneTimer' | 'y' | 'stunReason' | 'executionerSwordTimer'
  >,
  isMoving: boolean,
  elapsed: number,
  dt: number,
): void {
  if (isMoving && state.y <= 0.05) {
    vm.bobPhase += dt * 11;
  } else {
    vm.bobPhase += dt * 2.2;
  }

  const bobAmp = isMoving && state.y <= 0.05 ? 0.024 : 0.006;
  const bobX = Math.cos(vm.bobPhase * 0.5) * bobAmp;
  const bobY = Math.abs(Math.sin(vm.bobPhase)) * bobAmp + (state.y > 0.05 ? -0.035 : 0);

  const showCursedSparks = state.isAwakened || state.isJackpot || state.blackFlashZoneTimer > 0;
  vm.ceSparkLeft.visible = showCursedSparks;
  vm.ceSparkRight.visible = showCursedSparks;
  if (showCursedSparks) {
    vm.ceSparkLeft.rotation.y += dt * 5;
    vm.ceSparkRight.rotation.y -= dt * 5;
  }

  if (vm.executionerBlade) {
    vm.executionerBlade.visible = state.executionerSwordTimer > 0;
  }

  vm.guardAura.visible = state.actionState === 'guard';
  if (vm.guardAura.visible) {
    vm.guardAura.rotation.z += dt * 2.2;
  }

  let lPos: [number, number, number] = [-0.34 + bobX, -0.31 - bobY, -0.42];
  let rPos: [number, number, number] = [0.34 - bobX, -0.31 - bobY, -0.42];
  let lRot: [number, number, number] = [0.16, 0.14, -0.1];
  let rRot: [number, number, number] = [0.16, -0.14, 0.1];

  if (state.actionState === 'guard') {
    lPos = [-0.15, -0.14, -0.34];
    rPos = [0.15, -0.12, -0.32];
    lRot = [0.45, 0.55, -0.65];
    rRot = [0.45, -0.55, 0.65];
  } else if (state.actionState === 'windup') {
    rPos = [0.42, -0.24, -0.24];
    rRot = [-0.35, -0.35, 0.25];
    lPos = [-0.28, -0.26, -0.48];
  } else if (state.actionState === 'active') {
    rPos = [0.12, -0.16, -0.68];
    rRot = [0.65, 0.35, -0.2];
    lPos = [-0.38, -0.35, -0.36];
  } else if (state.actionState === 'dash') {
    lPos = [-0.42, -0.36, -0.34];
    rPos = [0.42, -0.36, -0.34];
    lRot = [-0.35, 0.2, -0.3];
    rRot = [-0.35, -0.2, 0.3];
  } else if (state.actionState === 'hitstun') {
    if (state.stunReason === 'guard_break' || state.stunReason === 'counter') {
      lPos = [-0.52, -0.44, -0.3];
      rPos = [0.52, -0.44, -0.3];
      lRot = [-0.7, 0.15, -0.65];
      rRot = [-0.7, -0.15, 0.65];
    } else {
      lPos = [-0.46, -0.4, -0.35];
      rPos = [0.46, -0.4, -0.35];
      lRot = [-0.5, 0, -0.45];
      rRot = [-0.5, 0, 0.45];
    }
  }

  const dampRate = 18;
  vm.leftArm.position.set(
    THREE.MathUtils.damp(vm.leftArm.position.x, lPos[0], dampRate, dt),
    THREE.MathUtils.damp(vm.leftArm.position.y, lPos[1], dampRate, dt),
    THREE.MathUtils.damp(vm.leftArm.position.z, lPos[2], dampRate, dt),
  );
  vm.rightArm.position.set(
    THREE.MathUtils.damp(vm.rightArm.position.x, rPos[0], dampRate, dt),
    THREE.MathUtils.damp(vm.rightArm.position.y, rPos[1], dampRate, dt),
    THREE.MathUtils.damp(vm.rightArm.position.z, rPos[2], dampRate, dt),
  );
  vm.leftArm.rotation.set(
    THREE.MathUtils.damp(vm.leftArm.rotation.x, lRot[0], dampRate, dt),
    THREE.MathUtils.damp(vm.leftArm.rotation.y, lRot[1], dampRate, dt),
    THREE.MathUtils.damp(vm.leftArm.rotation.z, lRot[2], dampRate, dt),
  );
  vm.rightArm.rotation.set(
    THREE.MathUtils.damp(vm.rightArm.rotation.x, rRot[0], dampRate, dt),
    THREE.MathUtils.damp(vm.rightArm.rotation.y, rRot[1], dampRate, dt),
    THREE.MathUtils.damp(vm.rightArm.rotation.z, rRot[2], dampRate, dt),
  );

  vm.root.position.y = Math.sin(elapsed * 2.6) * 0.004;
}
