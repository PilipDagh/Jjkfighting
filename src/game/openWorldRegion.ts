import * as THREE from 'three';
import {
  OPEN_WORLD_DISTRICTS,
  OPEN_WORLD_INTERACTABLES,
  type InteractableKind,
  type OpenWorldInteractableDef,
} from '../shared/openWorldTypes';
import type {
  NetNpcSnapshot,
  OpenWorldAnomalyState,
  OpenWorldSimulationSnapshot,
  PlayerJournalState,
  TimeOfDayPhase,
} from '../shared/openWorldNpcQuestTypes';
import type { NetOpenWorldPlayer } from '../shared/protocol';
import { buildFighterRig, type FighterRig } from './characterMesh';
import { PLAYABLE_FIGHTERS, type PlayableFighterConfig } from './rosterData';
import { SHIBUYA_ANOMALIES, SHIBUYA_RUMORS_AND_CLUES } from './openWorldNpcs';
import { SHIBUYA_QUESTS } from './openWorldQuests';
import type { ProceduralTextureSet } from './textures';

export type WeatherPreset = 'clear_night' | 'tokyo_rain' | 'cursed_mist';

export interface ProjectedOpenWorldPlayerMarker {
  id: string;
  name: string;
  potentialTier: string;
  authenticated: boolean;
  xPct: number;
  yPct: number;
  distance: number;
}

export interface ProjectedInteractableMarker {
  id: string;
  name: string;
  kind: InteractableKind;
  xPct: number;
  yPct: number;
  distance: number;
  inRange: boolean;
  cooldownRemaining: number;
}

export interface ProjectedNpcMarker {
  id: string;
  name: string;
  title: string;
  category: string;
  activityLabel: string;
  mood: string;
  xPct: number;
  yPct: number;
  distance: number;
  inRange: boolean;
  isTalking: boolean;
  hasQuestObjective: boolean;
}

export interface ProjectedClueMarker {
  id: string;
  title: string;
  label: string;
  color: string;
  xPct: number;
  yPct: number;
  distance: number;
  inRange: boolean;
  discovered: boolean;
}

export interface ProjectedAnomalyMarker {
  id: string;
  name: string;
  color: string;
  integrity: number;
  maxIntegrity: number;
  active: boolean;
  respawnSec: number;
  xPct: number;
  yPct: number;
  distance: number;
  inRange: boolean;
}

export type UnifiedWorldTarget =
  | {
      targetType: 'npc';
      id: string;
      name: string;
      actionLabel: string;
      distance: number;
    }
  | {
      targetType: 'clue';
      id: string;
      name: string;
      actionLabel: string;
      distance: number;
    }
  | {
      targetType: 'anomaly';
      id: string;
      name: string;
      actionLabel: string;
      distance: number;
      integrity: number;
      maxIntegrity: number;
    }
  | {
      targetType: 'interactable';
      id: string;
      name: string;
      actionLabel: string;
      distance: number;
      def: OpenWorldInteractableDef;
    };

interface InteractableVisualNode {
  def: OpenWorldInteractableDef;
  group: THREE.Group;
  beaconMesh: THREE.Mesh;
  beaconMat: THREE.MeshBasicMaterial;
  ringMesh: THREE.Mesh;
}

interface NpcVisualNode {
  id: string;
  rig: FighterRig;
  indicatorMesh: THREE.Mesh;
  indicatorMat: THREE.MeshBasicMaterial;
  interpX: number;
  interpY: number;
  interpZ: number;
  interpYaw: number;
}

interface ClueVisualNode {
  clueId: string;
  title: string;
  label: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  color: string;
  group: THREE.Group;
  prismMesh: THREE.Mesh;
  prismMat: THREE.MeshBasicMaterial;
  ringMat: THREE.MeshBasicMaterial;
}

interface AnomalyVisualNode {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  color: string;
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  orbitMesh: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshBasicMaterial;
}

const _projTmp = new THREE.Vector3();

function shortestAngleDiff(from: number, to: number): number {
  let diff = (to - from + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

function createPropMesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  return m;
}

export class OpenWorldRegionController {
  public readonly root = new THREE.Group();
  private interactableNodes: InteractableVisualNode[] = [];
  private npcNodes = new Map<string, NpcVisualNode>();
  private clueNodes: ClueVisualNode[] = [];
  private anomalyNodes = new Map<string, AnomalyVisualNode>();
  private ambientLights: THREE.PointLight[] = [];
  private weatherPreset: WeatherPreset = 'clear_night';
  private rainPoints: THREE.Points | null = null;
  private rainPositions: Float32Array | null = null;
  private textures: ProceduralTextureSet;

  constructor(textures: ProceduralTextureSet) {
    this.textures = textures;
    this.root.visible = false;
    this.buildRegion();
  }

  private buildRegion(): void {
    // 1. Ground Asphalt + District Paving
    const groundAsphaltMat = new THREE.MeshStandardMaterial({
      map: this.textures.asphaltMap,
      bumpMap: this.textures.asphaltBump,
      bumpScale: 0.04,
      roughness: 0.86,
      metalness: 0.08,
    });
    const roadTex = this.textures.asphaltMap.clone();
    roadTex.repeat.set(12, 12);
    roadTex.needsUpdate = true;
    groundAsphaltMat.map = roadTex;

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(152, 152), groundAsphaltMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.root.add(ground);

    // Central Scramble Crosswalk Pad
    const scramblePadMat = new THREE.MeshStandardMaterial({
      map: this.textures.asphaltMap,
      bumpMap: this.textures.asphaltBump,
      bumpScale: 0.03,
      roughness: 0.8,
    });
    const scramblePad = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), scramblePadMat);
    scramblePad.rotation.x = -Math.PI / 2;
    scramblePad.position.y = 0.012;
    scramblePad.receiveShadow = true;
    this.root.add(scramblePad);

    // Road center yellow dashed lines along North/South & East/West avenues
    const laneMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    for (let d = -64; d <= 64; d += 6) {
      if (Math.abs(d) < 13) continue;
      const ns = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 3.2), laneMat);
      ns.rotation.x = -Math.PI / 2;
      ns.position.set(0, 0.02, d);
      const ew = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.22), laneMat);
      ew.rotation.x = -Math.PI / 2;
      ew.position.set(d, 0.02, 0);
      this.root.add(ns, ew);
    }

    // Perimeter Barrier Boundary Posts
    const borderMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.4 });
    const veilStripMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35 });
    const borderSides: Array<[number, number, number, number]> = [
      [0, -72.8, 146, 0.8],
      [0, 72.8, 146, 0.8],
      [-72.8, 0, 0.8, 146],
      [72.8, 0, 0.8, 146],
    ];
    for (const [bx, bz, bw, bd] of borderSides) {
      this.root.add(createPropMesh(new THREE.BoxGeometry(bw, 1.4, bd), borderMat, bx, 0.7, bz, false, true));
      this.root.add(createPropMesh(new THREE.BoxGeometry(bw, 0.16, bd), veilStripMat, bx, 1.55, bz, false, false));
    }

    // Shared Materials
    const buildingMat = new THREE.MeshStandardMaterial({
      map: this.textures.facadeMap,
      bumpMap: this.textures.concreteBump,
      bumpScale: 0.05,
      roughness: 0.65,
      metalness: 0.2,
    });
    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0x262d3d,
      bumpMap: this.textures.concreteBump,
      bumpScale: 0.04,
      roughness: 0.88,
      metalness: 0.08,
    });
    const darkRoofMat = new THREE.MeshStandardMaterial({ color: 0x141925, roughness: 0.9 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.84, metalness: 0.04 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x565e6d, roughness: 0.9, metalness: 0.05 });
    const vermilionMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.48, metalness: 0.12 });
    const metalSteelMat = new THREE.MeshStandardMaterial({ color: 0x3f4a5c, roughness: 0.42, metalness: 0.65 });

    // 2. Shibuya Scramble Landmarks
    const shibuyaTowers: Array<{
      x: number;
      z: number;
      w: number;
      d: number;
      h: number;
      neonColor: number;
      neonSideZ: number;
    }> = [
      { x: -17, z: -17, w: 7, d: 7, h: 22, neonColor: 0x38bdf8, neonSideZ: 3.6 },
      { x: 17, z: -17, w: 7, d: 7, h: 24, neonColor: 0xec4899, neonSideZ: 3.6 },
      { x: 17, z: 17, w: 7, d: 7, h: 20, neonColor: 0xf59e0b, neonSideZ: -3.6 },
    ];
    for (const t of shibuyaTowers) {
      this.root.add(createPropMesh(new THREE.BoxGeometry(t.w, t.h, t.d), buildingMat, t.x, t.h / 2, t.z));
      this.root.add(createPropMesh(new THREE.BoxGeometry(t.w + 0.3, 0.5, t.d + 0.3), darkRoofMat, t.x, t.h + 0.25, t.z));
      const billboard = new THREE.Mesh(
        new THREE.BoxGeometry(t.w * 0.72, 2.8, 0.2),
        new THREE.MeshBasicMaterial({ color: t.neonColor }),
      );
      billboard.position.set(t.x, 6.2, t.z + t.neonSideZ);
      this.root.add(billboard);
    }

    // Shibuya Station South Facade
    this.root.add(createPropMesh(new THREE.BoxGeometry(24, 15, 7), buildingMat, 0, 7.5, 66.5));
    this.root.add(createPropMesh(new THREE.BoxGeometry(22, 0.4, 3.2), metalSteelMat, 0, 4.2, 61.8));
    this.root.add(
      createPropMesh(
        new THREE.BoxGeometry(10, 1.3, 0.25),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
        0,
        5.5,
        62.9,
        false,
        false,
      ),
    );

    // Hachiko Memorial Statue & Plinth (-9.6, 9.6)
    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x8a6d3b, roughness: 0.38, metalness: 0.72 });
    this.root.add(createPropMesh(new THREE.BoxGeometry(2.8, 0.9, 2.8), stoneMat, -9.6, 0.45, 9.6));
    this.root.add(createPropMesh(new THREE.BoxGeometry(0.65, 0.8, 1.1), bronzeMat, -9.6, 1.3, 9.6));
    this.root.add(createPropMesh(new THREE.BoxGeometry(0.42, 0.5, 0.48), bronzeMat, -9.6, 1.85, 9.2));

    // North Veil Archive Kiosk Base
    this.root.add(createPropMesh(new THREE.BoxGeometry(4.4, 3.2, 2.4), concreteMat, 0, 1.6, -15));

    // Instanced Streetlamps along Shibuya Avenues
    const lampCoords: Array<[number, number]> = [
      [-11, -30], [11, -30], [-11, -52], [11, -52],
      [-11, 28], [11, 28], [-11, 50], [11, 50],
      [-28, -11], [-48, -11], [28, -11], [48, -11],
      [-28, 11], [-48, 11], [28, 11], [48, 11],
    ];
    const poleGeo = new THREE.CylinderGeometry(0.1, 0.13, 5.2, 8);
    const poleInst = new THREE.InstancedMesh(poleGeo, metalSteelMat, lampCoords.length);
    const bulbGeo = new THREE.BoxGeometry(0.55, 0.22, 0.55);
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const bulbInst = new THREE.InstancedMesh(bulbGeo, bulbMat, lampCoords.length);
    const mat4 = new THREE.Matrix4();
    lampCoords.forEach(([lx, lz], i) => {
      mat4.makeTranslation(lx, 2.6, lz);
      poleInst.setMatrixAt(i, mat4);
      mat4.makeTranslation(lx, 5.25, lz);
      bulbInst.setMatrixAt(i, mat4);
    });
    poleInst.instanceMatrix.needsUpdate = true;
    bulbInst.instanceMatrix.needsUpdate = true;
    this.root.add(poleInst, bulbInst);

    // 3. District 2 — Tokyo Jujutsu Shrine Precinct (North-East)
    this.root.add(createPropMesh(new THREE.BoxGeometry(20, 1.0, 19), stoneMat, 44, 0.5, -45.5));
    const rampGeo = new THREE.BoxGeometry(8, 0.3, 5.15);
    const ramp = createPropMesh(rampGeo, stoneMat, 44, 0.36, -33.5);
    ramp.rotation.x = Math.atan2(1.0, 5.0);
    this.root.add(ramp);

    // Vermilion Torii Gate at (44, -30.4)
    this.root.add(createPropMesh(new THREE.CylinderGeometry(0.45, 0.52, 7.2, 12), vermilionMat, 40.4, 3.6, -30.4));
    this.root.add(createPropMesh(new THREE.CylinderGeometry(0.45, 0.52, 7.2, 12), vermilionMat, 47.6, 3.6, -30.4));
    this.root.add(createPropMesh(new THREE.BoxGeometry(9.6, 0.52, 0.9), vermilionMat, 44, 6.9, -30.4));
    this.root.add(createPropMesh(new THREE.BoxGeometry(10.6, 0.36, 1.15), darkRoofMat, 44, 7.35, -30.4));
    this.root.add(createPropMesh(new THREE.BoxGeometry(8.2, 0.36, 0.55), vermilionMat, 44, 5.5, -30.4));

    // Shrine Sanctuary Pavilion (x: 38.5..49.5, z: -61.5..-54)
    this.root.add(createPropMesh(new THREE.BoxGeometry(11, 5.4, 7.5), woodMat, 44, 3.7, -57.75));
    this.root.add(createPropMesh(new THREE.BoxGeometry(13.2, 0.7, 9.5), darkRoofMat, 44, 6.75, -57.75));
    this.root.add(createPropMesh(new THREE.ConeGeometry(7.2, 2.8, 4), darkRoofMat, 44, 8.5, -57.75));

    // Sacred Pine Trees
    const pineBarkMat = new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.9 });
    const pineLeafMat = new THREE.MeshStandardMaterial({ color: 0x164e34, roughness: 0.85 });
    for (const [tx, tz] of [
      [28.5, -52],
      [59.5, -49.5],
      [28, -36],
      [58, -36],
    ]) {
      this.root.add(createPropMesh(new THREE.CylinderGeometry(0.55, 0.75, 4.5, 8), pineBarkMat, tx, 2.25, tz));
      this.root.add(createPropMesh(new THREE.ConeGeometry(2.8, 4.4, 7), pineLeafMat, tx, 5.4, tz));
      this.root.add(createPropMesh(new THREE.ConeGeometry(2.1, 3.2, 7), pineLeafMat, tx, 7.2, tz));
    }

    const shrineLight = new THREE.PointLight(0xf97316, 2.2, 26, 1.5);
    shrineLight.position.set(44, 4.8, -50);
    this.root.add(shrineLight);
    this.ambientLights.push(shrineLight);

    // 4. District 3 — Jujutsu Tech Training Courtyard (North-West)
    this.root.add(createPropMesh(new THREE.BoxGeometry(20, 0.14, 18), woodMat, -43, 0.07, -43));
    this.root.add(createPropMesh(new THREE.BoxGeometry(36, 4.2, 1.4), concreteMat, -42, 2.1, -58));
    this.root.add(createPropMesh(new THREE.BoxGeometry(1.4, 4.2, 31), concreteMat, -59, 2.1, -41.5));
    this.root.add(createPropMesh(new THREE.BoxGeometry(6, 5.2, 12), woodMat, -54, 2.6, -42));
    this.root.add(createPropMesh(new THREE.BoxGeometry(7.6, 1.1, 13.6), darkRoofMat, -54, 5.75, -42));

    const dojoLight = new THREE.PointLight(0xfbbf24, 1.8, 25, 1.5);
    dojoLight.position.set(-42, 5.0, -42);
    this.root.add(dojoLight);
    this.ambientLights.push(dojoLight);

    // 5. District 4 — Kabukicho Neon Backstreets & Enterable Night Café (South-West)
    this.root.add(createPropMesh(new THREE.BoxGeometry(9, 17, 23), buildingMat, -59.5, 8.5, 33.5));
    this.root.add(createPropMesh(new THREE.BoxGeometry(16, 15, 8), buildingMat, -56, 7.5, 60));
    this.root.add(createPropMesh(new THREE.BoxGeometry(11, 14, 14), buildingMat, -42.5, 7, 43));

    const neonSigns: Array<[number, number, number, number]> = [
      [-54.8, 4.5, 29, 0xa855f7],
      [-54.8, 7.2, 37, 0xec4899],
      [-36.8, 5.2, 42, 0x38bdf8],
      [-48.2, 4.0, 49.5, 0xf59e0b],
    ];
    for (const [nx, ny, nz, nclr] of neonSigns) {
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(0.25, 3.2, 1.4),
        new THREE.MeshBasicMaterial({ color: nclr }),
      );
      sign.position.set(nx, ny, nz);
      this.root.add(sign);
    }

    // Enterable Night Café ("Curse & Espresso") at x:-36..-22, z:22..34
    const cafeWallMat = new THREE.MeshStandardMaterial({ color: 0x2d2438, roughness: 0.72 });
    this.root.add(createPropMesh(new THREE.PlaneGeometry(14, 12), woodMat, -29, 0.02, 28, false, true));
    const cafeFloor = this.root.children[this.root.children.length - 1] as THREE.Mesh;
    cafeFloor.rotation.x = -Math.PI / 2;

    this.root.add(createPropMesh(new THREE.BoxGeometry(4.8, 4.4, 0.6), cafeWallMat, -33.6, 2.2, 21.9));
    this.root.add(createPropMesh(new THREE.BoxGeometry(4.8, 4.4, 0.6), cafeWallMat, -24.4, 2.2, 21.9));
    this.root.add(createPropMesh(new THREE.BoxGeometry(4.4, 1.1, 0.6), cafeWallMat, -29, 3.85, 21.9));
    this.root.add(createPropMesh(new THREE.BoxGeometry(0.6, 4.4, 12.6), cafeWallMat, -36, 2.2, 28));
    this.root.add(createPropMesh(new THREE.BoxGeometry(0.6, 4.4, 12.6), cafeWallMat, -22, 2.2, 28));
    this.root.add(createPropMesh(new THREE.BoxGeometry(14.6, 4.4, 0.6), cafeWallMat, -29, 2.2, 34.1));
    this.root.add(createPropMesh(new THREE.BoxGeometry(15.0, 0.5, 13.4), darkRoofMat, -29, 4.65, 28));
    this.root.add(
      createPropMesh(
        new THREE.BoxGeometry(4.2, 0.75, 0.2),
        new THREE.MeshBasicMaterial({ color: 0xf472b6 }),
        -29,
        4.1,
        21.5,
        false,
        false,
      ),
    );
    this.root.add(createPropMesh(new THREE.BoxGeometry(6.4, 1.15, 1.5), woodMat, -29, 0.58, 31.6));

    const cafeLight = new THREE.PointLight(0xfbbf24, 2.1, 18, 1.5);
    cafeLight.position.set(-29, 3.6, 28);
    this.root.add(cafeLight);
    this.ambientLights.push(cafeLight);

    // 6. District 5 — Enterable Jujutsu Containment Hangar (South-East)
    const whConcrete = new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.78, metalness: 0.25 });
    const whFloor = new THREE.Mesh(new THREE.PlaneGeometry(26, 22), whConcrete);
    whFloor.rotation.x = -Math.PI / 2;
    whFloor.position.set(39, 0.02, 37);
    whFloor.receiveShadow = true;
    this.root.add(whFloor);

    this.root.add(createPropMesh(new THREE.BoxGeometry(0.7, 7.2, 8.0), metalSteelMat, 26, 3.6, 30));
    this.root.add(createPropMesh(new THREE.BoxGeometry(0.7, 7.2, 8.0), metalSteelMat, 26, 3.6, 44));
    this.root.add(createPropMesh(new THREE.BoxGeometry(0.7, 2.2, 6.2), metalSteelMat, 26, 6.1, 37));
    this.root.add(createPropMesh(new THREE.BoxGeometry(11.0, 7.2, 0.7), metalSteelMat, 31.5, 3.6, 26));
    this.root.add(createPropMesh(new THREE.BoxGeometry(11.0, 7.2, 0.7), metalSteelMat, 46.5, 3.6, 26));
    this.root.add(createPropMesh(new THREE.BoxGeometry(4.2, 2.2, 0.7), metalSteelMat, 39, 6.1, 26));
    this.root.add(createPropMesh(new THREE.BoxGeometry(0.7, 7.2, 22.4), metalSteelMat, 52, 3.6, 37));
    this.root.add(createPropMesh(new THREE.BoxGeometry(26.4, 7.2, 0.7), metalSteelMat, 39, 3.6, 48));
    this.root.add(createPropMesh(new THREE.BoxGeometry(27.0, 0.5, 23.0), darkRoofMat, 39, 7.45, 37));
    this.root.add(createPropMesh(new THREE.BoxGeometry(4.0, 2.4, 3.0), woodMat, 42, 1.2, 44));

    const whLight = new THREE.PointLight(0x10b981, 2.2, 24, 1.5);
    whLight.position.set(39, 5.8, 37);
    this.root.add(whLight);
    this.ambientLights.push(whLight);

    // 7. Build Interactable Objects & Glowing World Markers
    for (const def of OPEN_WORLD_INTERACTABLES) {
      const node = this.buildInteractableNode(def);
      this.interactableNodes.push(node);
      this.root.add(node.group);
    }

    // 8. Build Physical Investigation Clue / Pickup Nodes
    for (const clue of SHIBUYA_RUMORS_AND_CLUES) {
      if (!clue.sceneNode) continue;
      const sn = clue.sceneNode;
      const colorNum = parseInt(sn.color.replace('#', ''), 16) || 0x38bdf8;
      const grp = new THREE.Group();
      grp.position.set(sn.x, sn.y, sn.z);

      const prismMat = new THREE.MeshBasicMaterial({
        color: colorNum,
        transparent: true,
        opacity: 0.9,
      });
      const prismMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), prismMat);
      prismMesh.position.y = 1.15;
      grp.add(prismMesh);

      const ringMat = new THREE.MeshBasicMaterial({
        color: colorNum,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.48,
      });
      const ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.74, 20), ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.y = 0.05;
      grp.add(ringMesh);

      this.root.add(grp);
      this.clueNodes.push({
        clueId: clue.id,
        title: clue.title,
        label: sn.label,
        x: sn.x,
        y: sn.y,
        z: sn.z,
        radius: sn.radius,
        color: sn.color,
        group: grp,
        prismMesh,
        prismMat,
        ringMat,
      });
    }

    // 9. Build Cursed Anomaly Rifts
    for (const anom of SHIBUYA_ANOMALIES) {
      const colorNum = parseInt(anom.color.replace('#', ''), 16) || 0xef4444;
      const grp = new THREE.Group();
      grp.position.set(anom.x, anom.y, anom.z);

      const coreMat = new THREE.MeshStandardMaterial({
        color: 0x090d18,
        emissive: colorNum,
        emissiveIntensity: 1.35,
        roughness: 0.25,
        metalness: 0.4,
      });
      const coreMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 1), coreMat);
      coreMesh.position.y = 1.65;
      grp.add(coreMesh);

      const orbitMesh = new THREE.Mesh(
        new THREE.TorusGeometry(1.45, 0.08, 8, 28),
        new THREE.MeshBasicMaterial({ color: colorNum, transparent: true, opacity: 0.72 }),
      );
      orbitMesh.position.y = 1.65;
      orbitMesh.rotation.x = Math.PI / 3;
      grp.add(orbitMesh);

      const ringMat = new THREE.MeshBasicMaterial({
        color: colorNum,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.42,
      });
      const ringMesh = new THREE.Mesh(new THREE.RingGeometry(anom.radius * 0.45, anom.radius * 0.54, 28), ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.y = 0.05;
      grp.add(ringMesh);

      this.root.add(grp);
      this.anomalyNodes.set(anom.id, {
        id: anom.id,
        name: anom.name,
        x: anom.x,
        y: anom.y,
        z: anom.z,
        radius: anom.radius,
        color: anom.color,
        group: grp,
        coreMesh,
        ringMesh,
        orbitMesh,
        coreMat,
        ringMat,
      });
    }

    // 10. Optional Rain Particles
    const rainCount = 320;
    const positions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 110;
      positions[i * 3 + 1] = Math.random() * 24;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 110;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const rainMat = new THREE.PointsMaterial({ color: 0x93c5fd, size: 0.14, transparent: true, opacity: 0.55 });
    const rainPts = new THREE.Points(rainGeo, rainMat);
    rainPts.visible = false;
    this.rainPositions = positions;
    this.rainPoints = rainPts;
    this.root.add(rainPts);
  }

  private buildInteractableNode(def: OpenWorldInteractableDef): InteractableVisualNode {
    const group = new THREE.Group();
    group.position.set(def.x, def.y, def.z);

    const colorNum = parseInt(def.color.replace('#', ''), 16) || 0x38bdf8;
    const baseStone = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.25 });
    const accentMat = new THREE.MeshStandardMaterial({
      color: colorNum,
      emissive: colorNum,
      emissiveIntensity: 0.6,
      roughness: 0.3,
      metalness: 0.4,
    });

    if (def.kind === 'shrine_altar') {
      const basin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.05, 1.4), baseStone);
      basin.position.y = 0.525;
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.42, 0.32, 10), accentMat);
      bowl.position.y = 1.2;
      group.add(basin, bowl);
    } else if (def.kind === 'training_pillar') {
      const wood = new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.8 });
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 2.2, 10), wood);
      post.position.y = 1.1;
      const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.55, 10), accentMat);
      wrap.position.y = 1.35;
      group.add(post, wrap);
    } else if (def.kind === 'cursed_cache') {
      const chest = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.8, 0.95), baseStone);
      chest.position.y = 0.4;
      const sealBand = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.16, 1.02), accentMat);
      sealBand.position.y = 0.62;
      group.add(chest, sealBand);
    } else {
      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 1.25, 8), baseStone);
      pedestal.position.y = 0.625;
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.65, 0.16), accentMat);
      panel.position.y = 1.5;
      group.add(pedestal, panel);
    }

    const beaconMat = new THREE.MeshBasicMaterial({ color: colorNum, wireframe: false });
    const beaconMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), beaconMat);
    beaconMesh.position.y = 2.45;
    group.add(beaconMesh);

    const ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(def.interactRadius * 0.42, def.interactRadius * 0.48, 24),
      new THREE.MeshBasicMaterial({ color: colorNum, side: THREE.DoubleSide, transparent: true, opacity: 0.38 }),
    );
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.04;
    group.add(ringMesh);

    return { def, group, beaconMesh, beaconMat, ringMesh };
  }

  private ensureNpcVisual(npc: NetNpcSnapshot): NpcVisualNode {
    const existing = this.npcNodes.get(npc.id);
    if (existing) return existing;

    const base = PLAYABLE_FIGHTERS[npc.appearance.baseFighterId] ?? PLAYABLE_FIGHTERS.yuji;
    const config: PlayableFighterConfig = {
      ...base,
      outfitColor: npc.appearance.outfitColor,
      primaryColor: npc.appearance.primaryColor,
      accentColor: npc.appearance.accentColor,
      hairColor: npc.appearance.hairColor,
      skinColor: npc.appearance.skinColor ?? base.skinColor,
      accessoryType: npc.appearance.accessoryType,
      weaponType: npc.appearance.weaponType,
    };

    const rig = buildFighterRig(config, this.textures.shadowDiscMap);
    rig.root.position.set(npc.x, npc.y, npc.z);
    rig.root.rotation.y = npc.yaw;

    const indicatorMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const indicatorMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), indicatorMat);
    indicatorMesh.position.set(0, 2.55, 0);
    rig.root.add(indicatorMesh);

    this.root.add(rig.root);
    const node: NpcVisualNode = {
      id: npc.id,
      rig,
      indicatorMesh,
      indicatorMat,
      interpX: npc.x,
      interpY: npc.y,
      interpZ: npc.z,
      interpYaw: npc.yaw,
    };
    this.npcNodes.set(npc.id, node);
    return node;
  }

  private npcHasRelevantQuestForPlayer(npcId: string, journal: PlayerJournalState | null | undefined): boolean {
    if (!journal) return false;
    for (const q of SHIBUYA_QUESTS) {
      const prog = journal.quests[q.id];
      if (!prog) {
        if (q.giverNpcId === npcId) return true;
        continue;
      }
      if (prog.status === 'active') {
        for (const obj of q.objectives) {
          if (
            (obj.type === 'speak_npc' || obj.type === 'assist_npc' || obj.type === 'make_decision') &&
            obj.targetId === npcId &&
            (prog.objectiveProgress[obj.id] ?? 0) < obj.requiredCount
          ) {
            return true;
          }
        }
      }
    }
    return false;
  }

  public setWeatherPreset(preset: WeatherPreset): void {
    this.weatherPreset = preset;
    if (this.rainPoints) {
      this.rainPoints.visible = preset === 'tokyo_rain';
    }
  }

  public getWeatherPreset(): WeatherPreset {
    return this.weatherPreset;
  }

  public update(params: {
    elapsed: number;
    dt: number;
    playerX: number;
    playerZ: number;
    cooldowns: Record<string, number>;
    worldSim?: OpenWorldSimulationSnapshot | null;
    journal?: PlayerJournalState | null;
  }): UnifiedWorldTarget | null {
    const { elapsed, dt, playerX, playerZ, cooldowns, worldSim, journal } = params;

    let bestTarget: UnifiedWorldTarget | null = null;
    let bestScore = Infinity;

    // 1. Living NPCs
    if (worldSim) {
      const activeIds = new Set(worldSim.npcs.map((n) => n.id));
      for (const [id, node] of this.npcNodes.entries()) {
        if (!activeIds.has(id)) {
          this.root.remove(node.rig.root);
          this.npcNodes.delete(id);
        }
      }

      for (const npc of worldSim.npcs) {
        const node = this.ensureNpcVisual(npc);
        node.interpX = THREE.MathUtils.damp(node.interpX, npc.x, 12, dt);
        node.interpY = THREE.MathUtils.damp(node.interpY, npc.y, 12, dt);
        node.interpZ = THREE.MathUtils.damp(node.interpZ, npc.z, 12, dt);
        node.interpYaw += shortestAngleDiff(node.interpYaw, npc.yaw) * Math.min(1, dt * 10);

        node.rig.root.position.set(node.interpX, node.interpY, node.interpZ);
        node.rig.root.rotation.y = node.interpYaw;

        const dx = node.interpX - node.rig.lastX;
        const dz = node.interpZ - node.rig.lastZ;
        const moved = Math.hypot(dx, dz);
        node.rig.lastX = node.interpX;
        node.rig.lastZ = node.interpZ;

        if (npc.isMoving || moved > 0.005) {
          node.rig.gaitPhase += Math.max(moved * 4.2, dt * 6.0);
          const swing = Math.sin(node.rig.gaitPhase) * 0.65;
          node.rig.leftArm.rotation.set(swing, 0, 0.12);
          node.rig.rightArm.rotation.set(-swing, 0, -0.12);
          node.rig.leftLeg.rotation.set(-swing * 0.9, 0, 0);
          node.rig.rightLeg.rotation.set(swing * 0.9, 0, 0);
          node.rig.bodyPivot.rotation.x = THREE.MathUtils.damp(node.rig.bodyPivot.rotation.x, 0.12, 10, dt);
        } else {
          node.rig.bodyPivot.rotation.x = THREE.MathUtils.damp(node.rig.bodyPivot.rotation.x, 0, 10, dt);
          node.rig.bodyPivot.position.y = Math.sin(elapsed * 2.6 + npc.x) * 0.025;
          const talkWave = npc.isTalking ? Math.sin(elapsed * 5.2) * 0.25 : 0;
          node.rig.leftArm.rotation.set(talkWave * 0.5, 0, 0.12);
          node.rig.rightArm.rotation.set(-talkWave, 0, -0.12);
          node.rig.leftLeg.rotation.set(0, 0, 0);
          node.rig.rightLeg.rotation.set(0, 0, 0);
        }

        const auraMat = node.rig.auraRing.material as THREE.MeshBasicMaterial;
        if (npc.mood === 'hostile') auraMat.color.setHex(0xef4444);
        else if (npc.mood === 'suspicious' || npc.mood === 'guarded') auraMat.color.setHex(0xf59e0b);
        else if (npc.mood === 'warm') auraMat.color.setHex(0x34d399);
        else auraMat.color.set(npc.appearance.primaryColor);
        auraMat.opacity = npc.isTalking ? 0.72 : 0.36;

        const hasQ = this.npcHasRelevantQuestForPlayer(npc.id, journal);
        node.indicatorMesh.visible = hasQ || npc.isTalking;
        node.indicatorMesh.position.y = 2.55 + Math.sin(elapsed * 3.4 + npc.z) * 0.08;
        node.indicatorMesh.rotation.y = elapsed * 2.2;
        node.indicatorMat.color.setHex(npc.isTalking ? 0x38bdf8 : 0xf59e0b);

        const dist = Math.hypot(playerX - node.interpX, playerZ - node.interpZ);
        if (dist <= 4.3) {
          const score = dist - 0.35; // Slight interaction priority for living NPCs
          if (score < bestScore) {
            bestScore = score;
            bestTarget = {
              targetType: 'npc',
              id: npc.id,
              name: npc.name,
              actionLabel: `Speak to ${npc.name}`,
              distance: dist,
            };
          }
        }
      }

      // World ambient accent tweak from phase & worldEventFlags
      const harmonized = worldSim.worldEventFlags.includes('world_boundary_echo_harmonized');
      if (this.ambientLights[0]) {
        this.ambientLights[0].color.setHex(harmonized ? 0x38bdf8 : 0xf97316);
      }
      const phaseBoost =
        worldSim.timePhase === 'night' ? 1.25 : worldSim.timePhase === 'dusk' ? 1.15 : 0.9;
      for (const l of this.ambientLights) {
        l.intensity = 1.9 * phaseBoost;
      }
    }

    // 2. Physical Clues & Pickup Nodes
    for (const cNode of this.clueNodes) {
      const discovered = Boolean(journal?.discoveredClues.includes(cNode.clueId));
      cNode.prismMesh.rotation.y = elapsed * 2.4;
      cNode.prismMesh.position.y = (discovered ? 0.85 : 1.15) + Math.sin(elapsed * 3.2 + cNode.x) * 0.12;
      cNode.prismMesh.scale.setScalar(discovered ? 0.65 : 1.0);
      cNode.prismMat.opacity = discovered ? 0.28 : 0.92;
      cNode.ringMat.opacity = discovered ? 0.18 : 0.5;

      const dist = Math.hypot(playerX - cNode.x, playerZ - cNode.z);
      if (dist <= cNode.radius && (!discovered || dist <= 2.4)) {
        const score = discovered ? dist + 1.4 : dist - 0.25;
        if (score < bestScore) {
          bestScore = score;
          bestTarget = {
            targetType: 'clue',
            id: cNode.clueId,
            name: cNode.title,
            actionLabel: discovered ? `Review ${cNode.title}` : cNode.label,
            distance: dist,
          };
        }
      }
    }

    // 3. Cursed Anomalies
    if (worldSim) {
      for (const anom of worldSim.anomalies) {
        const vNode = this.anomalyNodes.get(anom.id);
        if (!vNode) continue;
        if (anom.active) {
          vNode.coreMesh.visible = true;
          vNode.orbitMesh.visible = true;
          const integrityPct = Math.max(0.35, anom.integrity / Math.max(1, anom.maxIntegrity));
          vNode.coreMesh.rotation.y = elapsed * 1.8;
          vNode.coreMesh.rotation.x = elapsed * 0.9;
          vNode.orbitMesh.rotation.z = elapsed * 2.5;
          vNode.coreMesh.scale.setScalar(integrityPct + Math.sin(elapsed * 5.0) * 0.08);
          vNode.coreMat.emissiveIntensity = 1.0 + Math.sin(elapsed * 6.0) * 0.35;
          vNode.ringMat.opacity = 0.45;
          const dist = Math.hypot(playerX - anom.x, playerZ - anom.z);
          if (dist <= vNode.radius + 0.8) {
            const score = dist - 0.15;
            if (score < bestScore) {
              bestScore = score;
              bestTarget = {
                targetType: 'anomaly',
                id: anom.id,
                name: anom.name,
                actionLabel: `Engage ${anom.name}`,
                distance: dist,
                integrity: anom.integrity,
                maxIntegrity: anom.maxIntegrity,
              };
            }
          }
        } else {
          vNode.coreMesh.visible = false;
          vNode.orbitMesh.visible = false;
          vNode.ringMat.opacity = 0.12;
        }
      }
    }

    // 4. Static Shibuya District Interactables
    for (const node of this.interactableNodes) {
      const cd = cooldowns[node.def.id] ?? 0;
      const dist = Math.hypot(playerX - node.def.x, playerZ - node.def.z);
      const inRange = dist <= node.def.interactRadius;

      if (inRange && dist < bestScore) {
        bestScore = dist;
        bestTarget = {
          targetType: 'interactable',
          id: node.def.id,
          name: node.def.name,
          actionLabel: node.def.promptLabel,
          distance: dist,
          def: node.def,
        };
      }

      node.beaconMesh.rotation.y = elapsed * 2.1;
      node.beaconMesh.position.y = 2.42 + Math.sin(elapsed * 3.0 + node.def.x) * 0.14;
      node.ringMesh.rotation.z = elapsed * 0.6;
      node.beaconMesh.scale.setScalar(inRange ? 1.32 : 1.0);
      if (cd > 0.1) {
        node.beaconMat.color.setHex(0x475569);
      } else {
        node.beaconMat.color.set(node.def.color);
      }
    }

    if (this.rainPoints && this.rainPoints.visible && this.rainPositions) {
      const posAttr = this.rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < this.rainPositions.length; i += 3) {
        this.rainPositions[i + 1] -= 18 * dt;
        if (this.rainPositions[i + 1] < 0) {
          this.rainPositions[i + 1] = 24;
        }
      }
      posAttr.needsUpdate = true;
    }

    return bestTarget;
  }

  public projectWorldMarkers(params: {
    camera: THREE.Camera;
    players: NetOpenWorldPlayer[];
    localPlayerId: string | null;
    localX: number;
    localZ: number;
    cooldowns: Record<string, number>;
    worldSim?: OpenWorldSimulationSnapshot | null;
    journal?: PlayerJournalState | null;
  }): {
    playerMarkers: ProjectedOpenWorldPlayerMarker[];
    interactableMarkers: ProjectedInteractableMarker[];
    npcMarkers: ProjectedNpcMarker[];
    clueMarkers: ProjectedClueMarker[];
    anomalyMarkers: ProjectedAnomalyMarker[];
  } {
    const { camera, players, localPlayerId, localX, localZ, cooldowns, worldSim, journal } = params;
    const playerMarkers: ProjectedOpenWorldPlayerMarker[] = [];
    const interactableMarkers: ProjectedInteractableMarker[] = [];
    const npcMarkers: ProjectedNpcMarker[] = [];
    const clueMarkers: ProjectedClueMarker[] = [];
    const anomalyMarkers: ProjectedAnomalyMarker[] = [];

    for (const p of players) {
      if (p.id === localPlayerId) continue;
      const dist = Math.hypot(p.x - localX, p.z - localZ);
      if (dist > 45) continue;
      _projTmp.set(p.x, p.y + 2.55, p.z).project(camera);
      if (_projTmp.z > 1 || _projTmp.z < -1) continue;
      const xPct = (_projTmp.x * 0.5 + 0.5) * 100;
      const yPct = (-_projTmp.y * 0.5 + 0.5) * 100;
      if (xPct < 3 || xPct > 97 || yPct < 5 || yPct > 92) continue;
      playerMarkers.push({
        id: p.id,
        name: p.name,
        potentialTier: p.potentialTier,
        authenticated: p.authenticated,
        xPct,
        yPct,
        distance: Math.round(dist),
      });
    }

    for (const def of OPEN_WORLD_INTERACTABLES) {
      const dist = Math.hypot(def.x - localX, def.z - localZ);
      if (dist > 28) continue;
      _projTmp.set(def.x, def.y + 2.8, def.z).project(camera);
      if (_projTmp.z > 1 || _projTmp.z < -1) continue;
      const xPct = (_projTmp.x * 0.5 + 0.5) * 100;
      const yPct = (-_projTmp.y * 0.5 + 0.5) * 100;
      if (xPct < 4 || xPct > 96 || yPct < 15 || yPct > 85) continue;
      interactableMarkers.push({
        id: def.id,
        name: def.name,
        kind: def.kind,
        xPct,
        yPct,
        distance: Math.round(dist),
        inRange: dist <= def.interactRadius,
        cooldownRemaining: cooldowns[def.id] ?? 0,
      });
    }

    if (worldSim) {
      for (const npc of worldSim.npcs) {
        const vis = this.npcNodes.get(npc.id);
        const nx = vis ? vis.interpX : npc.x;
        const ny = vis ? vis.interpY : npc.y;
        const nz = vis ? vis.interpZ : npc.z;
        const dist = Math.hypot(nx - localX, nz - localZ);
        if (dist > 36) continue;
        _projTmp.set(nx, ny + 2.75, nz).project(camera);
        if (_projTmp.z > 1 || _projTmp.z < -1) continue;
        const xPct = (_projTmp.x * 0.5 + 0.5) * 100;
        const yPct = (-_projTmp.y * 0.5 + 0.5) * 100;
        if (xPct < 3 || xPct > 97 || yPct < 15 || yPct > 85) continue;
        npcMarkers.push({
          id: npc.id,
          name: npc.name,
          title: npc.title,
          category: npc.category,
          activityLabel: npc.activityLabel,
          mood: npc.mood,
          xPct,
          yPct,
          distance: Math.round(dist),
          inRange: dist <= 4.3,
          isTalking: npc.isTalking,
          hasQuestObjective: this.npcHasRelevantQuestForPlayer(npc.id, journal),
        });
      }

      for (const anom of worldSim.anomalies) {
        const dist = Math.hypot(anom.x - localX, anom.z - localZ);
        if (dist > 44) continue;
        _projTmp.set(anom.x, anom.y + 2.85, anom.z).project(camera);
        if (_projTmp.z > 1 || _projTmp.z < -1) continue;
        const xPct = (_projTmp.x * 0.5 + 0.5) * 100;
        const yPct = (-_projTmp.y * 0.5 + 0.5) * 100;
        if (xPct < 4 || xPct > 96 || yPct < 15 || yPct > 85) continue;
        anomalyMarkers.push({
          id: anom.id,
          name: anom.name,
          color: anom.color,
          integrity: anom.integrity,
          maxIntegrity: anom.maxIntegrity,
          active: anom.active,
          respawnSec: Math.ceil(anom.respawnSec),
          xPct,
          yPct,
          distance: Math.round(dist),
          inRange: anom.active && dist <= 5.6,
        });
      }
    }

    for (const cNode of this.clueNodes) {
      const discovered = Boolean(journal?.discoveredClues.includes(cNode.clueId));
      const dist = Math.hypot(cNode.x - localX, cNode.z - localZ);
      if (dist > (discovered ? 16 : 32)) continue;
      _projTmp.set(cNode.x, cNode.y + 1.85, cNode.z).project(camera);
      if (_projTmp.z > 1 || _projTmp.z < -1) continue;
      const xPct = (_projTmp.x * 0.5 + 0.5) * 100;
      const yPct = (-_projTmp.y * 0.5 + 0.5) * 100;
      if (xPct < 4 || xPct > 96 || yPct < 15 || yPct > 85) continue;
      clueMarkers.push({
        id: cNode.clueId,
        title: cNode.title,
        label: cNode.label,
        color: cNode.color,
        xPct,
        yPct,
        distance: Math.round(dist),
        inRange: dist <= cNode.radius,
        discovered,
      });
    }

    return {
      playerMarkers,
      interactableMarkers,
      npcMarkers,
      clueMarkers,
      anomalyMarkers,
    };
  }

  public getDistrictCount(): number {
    return OPEN_WORLD_DISTRICTS.length;
  }

  public getTimeOfDayColorTint(phase: TimeOfDayPhase): number {
    if (phase === 'dawn') return 0x1e1b2e;
    if (phase === 'dusk') return 0x1c1226;
    if (phase === 'night') return 0x080c17;
    return 0x0d1526;
  }
}

