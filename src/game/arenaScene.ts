import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  buildFighterRig,
  buildFirstPersonViewModel,
  FighterRig,
  FirstPersonViewModel,
  updateFighterRigPose,
  updateFirstPersonViewModel,
} from './characterMesh';
import {
  DOMAIN_CLOSED_RADIUS,
  FighterState,
  FPS_EYE_HEIGHT,
  StructureState,
  StunReason,
} from './combatEngine';
import { PlayableFighterConfig, PlayableId } from './rosterData';
import type { FinisherStyle } from './ultimateMovesets';
import type { DomainCreatureState, NetOpenWorldPlayer } from '../shared/protocol';
import type { OpenWorldSimulationSnapshot, PlayerJournalState } from '../shared/openWorldNpcQuestTypes';
import {
  OpenWorldRegionController,
  type ProjectedAnomalyMarker,
  type ProjectedClueMarker,
  type ProjectedInteractableMarker,
  type ProjectedNpcMarker,
  type ProjectedOpenWorldPlayerMarker,
  type UnifiedWorldTarget,
  type WeatherPreset,
} from './openWorldRegion';
import { createProceduralTextures, ProceduralTextureSet } from './textures';

const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _dummyMat = new THREE.Matrix4();
const _dummyPos = new THREE.Vector3();
const _dummyQuat = new THREE.Quaternion();
const _dummyScale = new THREE.Vector3();
const _dummyEuler = new THREE.Euler();
const _dummyColor = new THREE.Color();
const _projVec = new THREE.Vector3();

interface ParticleItem {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: number;
  isDebris: boolean;
  rotX: number;
  rotY: number;
}

interface VfxOrb {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
  growRate: number;
  spinRate: number;
}

interface BuildingVisual {
  group: THREE.Group;
  mainBox: THREE.Mesh;
  rooftop: THREE.Mesh;
  cracks: THREE.Mesh;
  baseHeight: number;
}

export interface SceneFighterEntry {
  id: string;
  name: string;
  state: FighterState;
  isLocal: boolean;
  alive: boolean;
}

export interface ProjectedFighterMarker {
  id: string;
  name: string;
  characterName: string;
  hp: number;
  maxHp: number;
  xPct: number;
  yPct: number;
  distance: number;
  stunReason: StunReason;
}

interface ManagedRig {
  characterId: PlayableId;
  appearanceSignature: string;
  rig: FighterRig;
  interpX: number;
  interpY: number;
  interpZ: number;
  interpYaw: number;
}

const PARTICLE_POOL_SIZE = 180;

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function getDomainShaderVariant(ownerId: PlayableId | null): number {
  switch (ownerId) {
    case 'gojo':
      return 0;
    case 'hakari':
      return 1;
    case 'jogo':
      return 2;
    case 'megumi':
      return 3;
    case 'dagon':
      return 4;
    case 'higuruma':
      return 5;
    case 'naoya':
      return 6;
    case 'yuta':
      return 7;
    case 'mahito':
      return 8;
    default:
      return 9;
  }
}

export class ArenaSceneController {
  public readonly isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;

  private managedRigs = new Map<string, ManagedRig>();
  private viewModel: FirstPersonViewModel;
  private viewModelCharId: PlayableId;

  private buildings = new Map<string, BuildingVisual>();
  private debrisInstanced: THREE.InstancedMesh;
  private particles: ParticleItem[] = [];
  private particleCursor = 0;

  private vfxOrbs: VfxOrb[] = [];

  // Anime-accurate Domain Expansion 3D system
  private domainContainer: THREE.Group;
  private domainOuterShell: THREE.Mesh;
  private domainInnerShaderDome: THREE.Mesh;
  private domainShaderMat: THREE.ShaderMaterial;
  private domainBoundaryRing: THREE.Mesh;
  private domainLandmarks: Map<string, THREE.Group> = new Map();
  private shrineSlashRing!: THREE.Mesh;
  private shrineSlashArcs: Array<{ mesh: THREE.Mesh; phase: number; speed: number; radius: number; yOff: number }> = [];
  private voidRingsGroup!: THREE.Group;
  private moonPalaceGroup!: THREE.Group;
  private dagonCreatureMeshes: Map<string, THREE.Group> = new Map();
  private mahitoTelegraphRing!: THREE.Mesh;
  private overheadShikigami: Array<{
    group: THREE.Group;
    startY: number;
    targetY: number;
    life: number;
    maxLife: number;
  }> = [];

  // Sukuna's Bone/Skull Throne Victory Stage
  private throneGroup!: THREE.Group;

  // Arena vs Open World Region Switch
  private arenaEnvGroup = new THREE.Group();
  private openWorldRegion!: OpenWorldRegionController;
  private isOpenWorldActive = false;

  private skyMat: THREE.MeshBasicMaterial;
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;

  private finisherCin: {
    active: boolean;
    timer: number;
    duration: number;
    attackerId: string;
    targetId: string;
    style: FinisherStyle;
    color: number;
    accentColor: number;
    vfxTick: number;
  } = {
    active: false,
    timer: 0,
    duration: 1.85,
    attackerId: '',
    targetId: '',
    style: 'impact',
    color: 0x38bdf8,
    accentColor: 0xf59e0b,
    vfxTick: 0,
  };

  private trauma = 0;
  private fovKick = 0;
  private baseFov = 78;
  private camPos = new THREE.Vector3(5.5, 4.4, 15.0);
  private camLook = new THREE.Vector3(-3.2, 1.5, 0);
  private walkBobPhase = 0;
  private resizeObserver: ResizeObserver;
  private container: HTMLElement;
  private disposed = false;
  private frameId = 0;

  constructor(
    container: HTMLElement,
    localCfg: PlayableFighterConfig,
    opponentCfg: PlayableFighterConfig,
    structures: StructureState[],
  ) {
    this.container = container;
    this.viewModelCharId = localCfg.id;

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0e1a);
    this.scene.fog = new THREE.FogExp2(0x0b0e1a, 0.0115);

    this.camera = new THREE.PerspectiveCamera(54, w / h, 0.12, 260);
    this.camera.rotation.order = 'YXZ';
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.camera.updateMatrixWorld();
    this.scene.add(this.camera);

    // Attach FPS viewmodel directly to camera so it follows eye viewpoint seamlessly
    this.viewModel = buildFirstPersonViewModel(localCfg);
    this.viewModel.root.visible = false;
    this.camera.add(this.viewModel.root);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.textures = createProceduralTextures(
      this.isSoftwareGl ? 1 : this.renderer.capabilities.getMaxAnisotropy(),
    );

    this.hemiLight = new THREE.HemisphereLight(0x6366f1, 0x1e1b2e, 0.85);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffe8cc, 1.85);
    this.keyLight.position.set(18, 32, 16);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 85;
    const d = 32;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
    rimLight.position.set(-18, 14, -22);
    this.scene.add(rimLight);

    this.skyMat = new THREE.MeshBasicMaterial({
      color: 0x0b0e1a,
      side: THREE.BackSide,
      fog: false,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(160, 20, 14), this.skyMat);
    this.scene.add(skyDome);

    this.scene.add(this.arenaEnvGroup);
    this.buildShibuyaEnvironment();
    this.buildDestructibleStructures(structures);

    this.openWorldRegion = new OpenWorldRegionController(this.textures);
    this.scene.add(this.openWorldRegion.root);

    // Build Canon Domain Expansion System
    this.domainContainer = new THREE.Group();
    this.domainContainer.visible = false;
    this.scene.add(this.domainContainer);

    const unitSphereGeo = new THREE.SphereGeometry(1, 24, 16);
    this.domainOuterShell = new THREE.Mesh(
      unitSphereGeo,
      new THREE.MeshBasicMaterial({
        color: 0x04050a,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.domainOuterShell.scale.setScalar(DOMAIN_CLOSED_RADIUS);
    this.domainContainer.add(this.domainOuterShell);

    this.domainShaderMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(0x38bdf8) },
        uVariant: { value: 0 },
      },
      vertexShader: `
        varying vec3 vPos;
        void main() {
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        uniform int uVariant;
        varying vec3 vPos;

        void main() {
          vec3 dir = normalize(vPos);
          float y = dir.y;
          float angle = atan(dir.z, dir.x);
          vec3 col = uColor * 0.16;
          float alpha = 0.86;

          if (uVariant == 0) {
            // Unlimited Void: cosmic stream streaks & bright singularity rings
            float streaks = pow(0.5 + 0.5 * sin(angle * 18.0 + uTime * 2.2), 4.0);
            float rings = smoothstep(0.92, 0.99, sin(y * 28.0 - uTime * 3.0));
            float horizon = exp(-abs(y) * 5.0);
            col = mix(vec3(0.02, 0.03, 0.08), uColor * 1.4, streaks * 0.45 + rings * 0.7 + horizon * 0.55);
          } else if (uVariant == 1) {
            // Idle Death Gamble: bright neon arcade stripes & train marquee bands
            float stripes = step(0.45, fract(angle * 4.5 + uTime * 0.8));
            float scan = 0.5 + 0.5 * sin(y * 24.0 + uTime * 5.0);
            col = mix(vec3(0.03, 0.14, 0.1), uColor * 1.15, stripes * 0.45 + scan * 0.25);
          } else if (uVariant == 2) {
            // Coffin of the Iron Mountain: rising magma fissures
            float magma = pow(0.5 + 0.5 * sin(angle * 10.0 + sin(y * 8.0 - uTime * 2.5)), 3.0);
            float glow = smoothstep(-0.2, 0.5, -y);
            col = mix(vec3(0.1, 0.03, 0.02), vec3(1.0, 0.35, 0.06), magma * 0.65 + glow * 0.35);
          } else if (uVariant == 3) {
            // Chimera Shadow Garden: dark swirling ink ripples
            float swirl = 0.5 + 0.5 * sin(angle * 7.0 + y * 9.0 - uTime * 2.0);
            col = mix(vec3(0.01, 0.01, 0.03), uColor * 0.75, swirl * 0.5);
          } else if (uVariant == 4) {
            // Horizon of the Captivating Skandha: sunlit ocean caustic horizon
            float skyMix = smoothstep(-0.15, 0.6, y);
            float caustic = pow(0.5 + 0.5 * sin(angle * 14.0 + uTime * 2.4) * cos(y * 12.0), 2.0);
            col = mix(vec3(0.04, 0.32, 0.48), vec3(0.35, 0.72, 0.95), skyMix * 0.65) + uColor * caustic * 0.25;
          } else if (uVariant == 5) {
            // Deadly Sentencing: vertical courtroom gold/crimson pillars & bars
            float bars = pow(abs(sin(angle * 12.0)), 8.0);
            col = mix(vec3(0.06, 0.05, 0.08), vec3(0.96, 0.75, 0.18), bars * 0.75);
          } else if (uVariant == 6) {
            // Time Cell Moon Palace: 24-fps cellular iris bands
            float cells = step(0.82, abs(sin(angle * 12.0 + uTime * 1.4))) + step(0.85, abs(sin(y * 16.0)));
            col = mix(vec3(0.05, 0.02, 0.1), uColor * 1.25, clamp(cells, 0.0, 1.0) * 0.65);
          } else if (uVariant == 7) {
            // Authentic Mutual Love: crossed starlight lattice
            float grid = pow(abs(sin(angle * 10.0 + y * 6.0)), 6.0);
            col = mix(vec3(0.08, 0.03, 0.1), uColor * 1.1, grid * 0.6);
          } else if (uVariant == 8) {
            // Self-Embodiment of Perfection: organic soul pulse waves
            float pulse = 0.5 + 0.5 * sin(length(dir.xz) * 14.0 - uTime * 3.5 + angle * 4.0);
            col = mix(vec3(0.07, 0.03, 0.12), uColor, pulse * 0.55);
          } else {
            // Warm sunset / default domain resonance
            float bands = 0.5 + 0.5 * sin(y * 12.0 + angle * 4.0 - uTime * 1.6);
            col = mix(vec3(0.08, 0.05, 0.07), uColor * 0.9, bands * 0.45);
          }

          gl_FragColor = vec4(col, alpha);
        }
      `,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
    });

    this.domainInnerShaderDome = new THREE.Mesh(unitSphereGeo, this.domainShaderMat);
    this.domainInnerShaderDome.scale.setScalar(DOMAIN_CLOSED_RADIUS - 0.18);
    this.domainContainer.add(this.domainInnerShaderDome);

    this.domainBoundaryRing = new THREE.Mesh(
      new THREE.RingGeometry(0.96, 1.01, 48),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
    );
    this.domainBoundaryRing.rotation.x = -Math.PI / 2;
    this.domainBoundaryRing.position.y = 0.06;
    this.domainBoundaryRing.scale.setScalar(DOMAIN_CLOSED_RADIUS);
    this.domainContainer.add(this.domainBoundaryRing);

    this.buildDomainLandmarks();

    const partGeo = new THREE.BoxGeometry(0.42, 0.42, 0.42);
    const partMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.55,
      metalness: 0.2,
    });
    this.debrisInstanced = new THREE.InstancedMesh(partGeo, partMat, PARTICLE_POOL_SIZE);
    this.debrisInstanced.frustumCulled = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 0,
        color: 0xffffff,
        isDebris: false,
        rotX: 0,
        rotY: 0,
      });
      _dummyMat.makeScale(0, 0, 0);
      this.debrisInstanced.setMatrixAt(i, _dummyMat);
      this.debrisInstanced.setColorAt(i, _dummyColor.setHex(0xffffff));
    }
    this.scene.add(this.debrisInstanced);

    // Seed initial showcase rigs
    this.ensureRig('local', localCfg, -5.5, 0, Math.PI / 2);
    this.ensureRig('opponent', opponentCfg, 5.5, 0, -Math.PI / 2);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.renderer.render(this.scene, this.camera);
  }

  private buildDomainLandmarks(): void {
    // 1. Sukuna: Malevolent Shrine + Slash Aura Ring
    const shrine = new THREE.Group();
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.72, metalness: 0.08 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x450a0a, roughness: 0.45, metalness: 0.25 });
    const glowRedMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x991b1b,
      emissiveIntensity: 1.3,
    });
    const sBase = new THREE.Mesh(new THREE.BoxGeometry(6.5, 1.4, 5.5), boneMat);
    sBase.position.set(0, 0.7, -4.5);
    const sBody = new THREE.Mesh(new THREE.BoxGeometry(4.6, 4.4, 3.8), glowRedMat);
    sBody.position.set(0, 3.6, -4.5);
    const sRoof1 = new THREE.Mesh(new THREE.ConeGeometry(5.2, 2.4, 4), roofMat);
    sRoof1.rotation.y = Math.PI / 4;
    sRoof1.position.set(0, 6.9, -4.5);
    const sRoof2 = new THREE.Mesh(new THREE.ConeGeometry(3.8, 2.0, 4), roofMat);
    sRoof2.rotation.y = Math.PI / 4;
    sRoof2.position.set(0, 8.4, -4.5);
    this.shrineSlashRing = new THREE.Mesh(
      new THREE.TorusGeometry(11.5, 0.14, 6, 28),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.65 }),
    );
    this.shrineSlashRing.rotation.x = Math.PI / 2;
    this.shrineSlashRing.position.y = 2.6;
    shrine.add(sBase, sBody, sRoof1, sRoof2, this.shrineSlashRing);

    // Continuous 3D crescent air-slash waves orbiting & cutting through Malevolent Shrine
    const slashArcGeo = new THREE.RingGeometry(0.95, 1.4, 12, 1, 0, Math.PI * 0.85);
    const slashArcMat = new THREE.MeshBasicMaterial({
      color: 0xf87171,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    for (let i = 0; i < 12; i++) {
      const arc = new THREE.Mesh(slashArcGeo, slashArcMat);
      arc.rotation.set((i % 3) * 0.55 - 0.55, (i / 12) * Math.PI * 2, (i % 4) * 0.4);
      shrine.add(arc);
      this.shrineSlashArcs.push({
        mesh: arc,
        phase: (i / 12) * Math.PI * 2,
        speed: 4.2 + (i % 3) * 1.4,
        radius: 4.5 + (i % 4) * 3.1,
        yOff: 1.0 + (i % 4) * 1.15,
      });
    }

    shrine.visible = false;
    this.domainContainer.add(shrine);
    this.domainLandmarks.set('sukuna', shrine);

    // 2. Gojo: Unlimited Void Cosmic Singularity Rings
    const voidGrp = new THREE.Group();
    const voidRingMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.62 });
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(6 + i * 3.2, 0.12, 8, 32), voidRingMat);
      r.position.y = 5.5 + i * 1.4;
      r.rotation.set(0.45 * i, 0.3 * i, 0.2);
      voidGrp.add(r);
    }
    this.voidRingsGroup = voidGrp;
    voidGrp.visible = false;
    this.domainContainer.add(voidGrp);
    this.domainLandmarks.set('gojo', voidGrp);

    // 3. Hakari: Idle Death Gamble Neon Train Doors & Marquee Arch
    const hakariGrp = new THREE.Group();
    const neonGreen = new THREE.MeshBasicMaterial({ color: 0x10b981 });
    const goldFrame = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.8 });
    const doorL = new THREE.Mesh(new THREE.BoxGeometry(1.6, 5.2, 0.35), neonGreen);
    doorL.position.set(-1.3, 2.6, -7.0);
    const doorR = new THREE.Mesh(new THREE.BoxGeometry(1.6, 5.2, 0.35), neonGreen);
    doorR.position.set(1.3, 2.6, -7.0);
    const marquee = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.1, 0.6), goldFrame);
    marquee.position.set(0, 5.8, -7.0);
    hakariGrp.add(doorL, doorR, marquee);
    hakariGrp.visible = false;
    this.domainContainer.add(hakariGrp);
    this.domainLandmarks.set('hakari', hakariGrp);

    // 4. Higuruma: Deadly Sentencing Courtroom Pillars & Scales
    const courtGrp = new THREE.Group();
    const marbleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 });
    const scaleGold = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.25 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 8.5, 8), marbleMat);
      col.position.set(Math.cos(a) * 12, 4.25, Math.sin(a) * 12);
      courtGrp.add(col);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.24, 0.24), scaleGold);
    beam.position.set(0, 8.2, -5);
    courtGrp.add(beam);
    courtGrp.visible = false;
    this.domainContainer.add(courtGrp);
    this.domainLandmarks.set('higuruma', courtGrp);

    // 5. Yuta: Authentic Mutual Love Planted Katana Field
    const yutaGrp = new THREE.Group();
    const katanaMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.9, roughness: 0.15 });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const r = 7 + (i % 3) * 3.5;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 0.06), katanaMat);
      blade.position.set(Math.cos(a) * r, 1.1, Math.sin(a) * r);
      blade.rotation.set((i % 2 ? 0.25 : -0.2), a, 0.15);
      yutaGrp.add(blade);
    }
    yutaGrp.visible = false;
    this.domainContainer.add(yutaGrp);
    this.domainLandmarks.set('yuta', yutaGrp);

    // 6. Mahito: Self-Embodiment of Perfection Hand Spires
    const mahitoGrp = new THREE.Group();
    const handMat = new THREE.MeshStandardMaterial({ color: 0x6d28d9, roughness: 0.55 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.65, 5.5, 5), handMat);
      spire.position.set(Math.cos(a) * 11.5, 2.7, Math.sin(a) * 11.5);
      spire.rotation.z = Math.cos(a) * -0.25;
      mahitoGrp.add(spire);
    }
    mahitoGrp.visible = false;
    this.domainContainer.add(mahitoGrp);
    this.domainLandmarks.set('mahito', mahitoGrp);

    // 7. Jogo: Coffin of the Iron Mountain Volcanic Formations
    const jogoGrp = new THREE.Group();
    const basaltMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9 });
    const lavaFloor = new THREE.Mesh(
      new THREE.CircleGeometry(15.5, 24),
      new THREE.MeshBasicMaterial({ color: 0xea580c, transparent: true, opacity: 0.22, depthWrite: false }),
    );
    lavaFloor.rotation.x = -Math.PI / 2;
    lavaFloor.position.y = 0.03;
    jogoGrp.add(lavaFloor);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(1.1, 4.8, 6), basaltMat);
      spike.position.set(Math.cos(a) * 12, 2.4, Math.sin(a) * 12);
      jogoGrp.add(spike);
    }
    jogoGrp.visible = false;
    this.domainContainer.add(jogoGrp);
    this.domainLandmarks.set('jogo', jogoGrp);

    // 8. Dagon: Horizon of the Captivating Skandha Water Plane
    const dagonGrp = new THREE.Group();
    const waterPlane = new THREE.Mesh(
      new THREE.CircleGeometry(16.8, 28),
      new THREE.MeshBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.24, depthWrite: false }),
    );
    waterPlane.rotation.x = -Math.PI / 2;
    waterPlane.position.y = 0.04;
    dagonGrp.add(waterPlane);
    dagonGrp.visible = false;
    this.domainContainer.add(dagonGrp);
    this.domainLandmarks.set('dagon', dagonGrp);

    // 9. Megumi: Chimera Shadow Garden Abyss Pool
    const megumiGrp = new THREE.Group();
    const shadowFloor = new THREE.Mesh(
      new THREE.CircleGeometry(16.5, 28),
      new THREE.MeshBasicMaterial({ color: 0x09061a, transparent: true, opacity: 0.65, depthWrite: false }),
    );
    shadowFloor.rotation.x = -Math.PI / 2;
    shadowFloor.position.y = 0.035;
    megumiGrp.add(shadowFloor);
    megumiGrp.visible = false;
    this.domainContainer.add(megumiGrp);
    this.domainLandmarks.set('megumi', megumiGrp);

    // 10. Kenjaku: Womb Profusion Open-Barrier Totem
    const kenjakuGrp = new THREE.Group();
    const totem = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 2.2, 10.5, 10),
      new THREE.MeshStandardMaterial({ color: 0x4c1d95, emissive: 0x581c87, emissiveIntensity: 0.7 }),
    );
    totem.position.set(0, 5.2, -5.5);
    kenjakuGrp.add(totem);
    kenjakuGrp.visible = false;
    this.domainContainer.add(kenjakuGrp);
    this.domainLandmarks.set('kenjaku', kenjakuGrp);

    // 11. Naoya: Time Cell Moon Palace Overhead Iris
    const naoyaGrp = new THREE.Group();
    const moonMat = new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.62 });
    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(6.5 + i * 3.5, 0.22, 6, 28), moonMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 9.0 + i * 1.6;
      naoyaGrp.add(ring);
    }
    this.moonPalaceGroup = naoyaGrp;
    naoyaGrp.visible = false;
    this.domainContainer.add(naoyaGrp);
    this.domainLandmarks.set('naoya', naoyaGrp);

    // 12. Yuji: Hometown Station Domain Posts
    const yujiGrp = new THREE.Group();
    const postMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55 });
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 5.4, 8), postMat);
    postL.position.set(-4.2, 2.7, -8.5);
    const postR = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 5.4, 8), postMat);
    postR.position.set(4.2, 2.7, -8.5);
    yujiGrp.add(postL, postR);
    yujiGrp.visible = false;
    this.domainContainer.add(yujiGrp);
    this.domainLandmarks.set('yuji', yujiGrp);

    // Mahito Idle Transfiguration execution warning ring
    this.mahitoTelegraphRing = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.55, 24),
      new THREE.MeshBasicMaterial({
        color: 0xe879f9,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      }),
    );
    this.mahitoTelegraphRing.rotation.x = -Math.PI / 2;
    this.mahitoTelegraphRing.position.y = 0.08;
    this.mahitoTelegraphRing.visible = false;
    this.scene.add(this.mahitoTelegraphRing);

    this.buildVictoryThrone();
  }

  private buildVictoryThrone(): void {
    const grp = new THREE.Group();
    grp.position.set(0, 0, -4.0);
    const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x11131d, roughness: 0.78, metalness: 0.22 });
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xded6c6, roughness: 0.68, metalness: 0.08 });
    const darkBoneMat = new THREE.MeshStandardMaterial({ color: 0x9f9585, roughness: 0.75 });
    const crimsonGlow = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x991b1b,
      emissiveIntensity: 1.5,
    });

    // Stepped dais
    const step1 = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.45, 7.2), obsidianMat);
    step1.position.set(0, 0.22, 0.6);
    const step2 = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.45, 5.2), obsidianMat);
    step2.position.set(0, 0.67, 0.3);
    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.75, 1.8), darkBoneMat);
    seatBase.position.set(0, 1.25, 0);
    grp.add(step1, step2, seatBase);

    // Towering rib/spine backrest & skull crown
    const backSlab = new THREE.Mesh(new THREE.BoxGeometry(2.3, 4.2, 0.55), obsidianMat);
    backSlab.position.set(0, 3.0, -0.82);
    grp.add(backSlab);

    for (let i = 0; i < 6; i++) {
      const ribL = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.22, 0.28), boneMat);
      ribL.position.set(-0.95, 1.8 + i * 0.52, -0.65);
      ribL.rotation.z = 0.22;
      const ribR = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.22, 0.28), boneMat);
      ribR.position.set(0.95, 1.8 + i * 0.52, -0.65);
      ribR.rotation.z = -0.22;
      grp.add(ribL, ribR);
    }

    // Armrests with front skull ornaments
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.95, 1.75), darkBoneMat);
      arm.position.set(side * 1.15, 1.65, 0);
      const skull = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), boneMat);
      skull.position.set(side * 1.15, 2.22, 0.78);
      grp.add(arm, skull);
    }

    // Crown giant horned skull atop backrest
    const crownSkull = new THREE.Mesh(new THREE.IcosahedronGeometry(0.72, 1), boneMat);
    crownSkull.position.set(0, 5.35, -0.65);
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.5, 6), boneMat);
    hornL.position.set(-0.85, 5.95, -0.65);
    hornL.rotation.z = 0.65;
    const hornR = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.5, 6), boneMat);
    hornR.position.set(0.85, 5.95, -0.65);
    hornR.rotation.z = -0.65;
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), crimsonGlow);
    eyeL.position.set(-0.24, 5.38, -0.02);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), crimsonGlow);
    eyeR.position.set(0.24, 5.38, -0.02);
    grp.add(crownSkull, hornL, hornR, eyeL, eyeR);

    // Crimson flame braziers flanking the throne
    for (const side of [-1, 1]) {
      const brazier = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.3, 1.4, 8), obsidianMat);
      brazier.position.set(side * 3.1, 0.7, 1.5);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.05, 6), crimsonGlow);
      flame.position.set(side * 3.1, 1.85, 1.5);
      grp.add(brazier, flame);
    }

    const throneLight = new THREE.PointLight(0xef4444, 4.2, 18);
    throneLight.position.set(0, 4.2, 2.6);
    grp.add(throneLight);

    grp.visible = false;
    this.throneGroup = grp;
    this.scene.add(grp);
  }

  public getDomElement(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  public setBaseFov(fov: number): void {
    this.baseFov = Math.max(60, Math.min(110, fov));
  }

  public setOpenWorldActive(active: boolean): void {
    if (this.isOpenWorldActive === active) return;
    this.isOpenWorldActive = active;
    this.arenaEnvGroup.visible = !active;
    this.openWorldRegion.root.visible = active;
    if (active) {
      this.domainContainer.visible = false;
      this.mahitoTelegraphRing.visible = false;
      this.throneGroup.visible = false;
      this.setOpenWorldWeather(this.openWorldRegion.getWeatherPreset());
    } else {
      this.scene.background = new THREE.Color(0x0b0e1a);
      this.skyMat.color.setHex(0x0b0e1a);
      this.scene.fog = new THREE.FogExp2(0x0b0e1a, 0.0115);
      this.hemiLight.intensity = 0.85;
      this.keyLight.intensity = 1.85;
    }
  }

  public setOpenWorldWeather(preset: WeatherPreset): void {
    this.openWorldRegion.setWeatherPreset(preset);
    if (!this.isOpenWorldActive) return;
    const fog = this.scene.fog as THREE.FogExp2;
    if (preset === 'tokyo_rain') {
      this.scene.background = new THREE.Color(0x080c17);
      this.skyMat.color.setHex(0x080c17);
      fog.color.setHex(0x080c17);
      fog.density = 0.011;
      this.hemiLight.intensity = 0.72;
      this.keyLight.intensity = 1.45;
    } else if (preset === 'cursed_mist') {
      this.scene.background = new THREE.Color(0x110b1d);
      this.skyMat.color.setHex(0x110b1d);
      fog.color.setHex(0x160f28);
      fog.density = 0.0165;
      this.hemiLight.intensity = 0.78;
      this.keyLight.intensity = 1.35;
    } else {
      this.scene.background = new THREE.Color(0x0a0e1d);
      this.skyMat.color.setHex(0x0a0e1d);
      fog.color.setHex(0x0a0e1d);
      fog.density = 0.008;
      this.hemiLight.intensity = 0.92;
      this.keyLight.intensity = 1.85;
    }
  }

  public updateOpenWorldRegion(params: {
    elapsed: number;
    dt: number;
    playerX: number;
    playerZ: number;
    cooldowns: Record<string, number>;
    worldSim?: OpenWorldSimulationSnapshot | null;
    journal?: PlayerJournalState | null;
  }): UnifiedWorldTarget | null {
    return this.openWorldRegion.update(params);
  }

  public projectOpenWorldMarkers(params: {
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
    this.camera.updateMatrixWorld();
    return this.openWorldRegion.projectWorldMarkers({
      camera: this.camera,
      ...params,
    });
  }

  public spawnWorldInteractBurst(x: number, y: number, z: number, colorHex: string): void {
    const clr = parseInt(colorHex.replace('#', ''), 16) || 0x38bdf8;
    this.spawnBurst(x, y + 1.1, z, clr, 18, 9, false);
    this.spawnVfxOrb(x, y + 1.1, z, 0, 1.4, 0, clr, 0.55, 6, 0.85);
  }

  private getAppearanceSignature(config: PlayableFighterConfig): string {
    return `${config.id}|${config.outfitColor}|${config.primaryColor}|${config.accentColor}|${config.hairColor}|${config.accessoryType}|${config.weaponType}`;
  }

  private viewModelAppearanceSig = '';

  public setLocalViewModelCharacter(config: PlayableFighterConfig): void {
    const sig = this.getAppearanceSignature(config);
    if (this.viewModelCharId === config.id && this.viewModelAppearanceSig === sig) return;
    this.viewModelCharId = config.id;
    this.viewModelAppearanceSig = sig;
    const wasVisible = this.viewModel.root.visible;
    this.camera.remove(this.viewModel.root);
    this.viewModel = buildFirstPersonViewModel(config);
    this.viewModel.root.visible = wasVisible;
    this.camera.add(this.viewModel.root);
  }

  private ensureRig(
    id: string,
    config: PlayableFighterConfig,
    x: number,
    z: number,
    facingAngle: number,
  ): ManagedRig {
    const sig = this.getAppearanceSignature(config);
    const existing = this.managedRigs.get(id);
    if (existing && existing.characterId === config.id && existing.appearanceSignature === sig) {
      return existing;
    }
    if (existing) {
      this.scene.remove(existing.rig.root);
    }
    const rig = buildFighterRig(config, this.textures.shadowDiscMap);
    rig.root.position.set(x, 0, z);
    rig.root.rotation.y = facingAngle;
    this.scene.add(rig.root);
    const entry: ManagedRig = {
      characterId: config.id,
      appearanceSignature: sig,
      rig,
      interpX: x,
      interpY: 0,
      interpZ: z,
      interpYaw: facingAngle,
    };
    this.managedRigs.set(id, entry);
    return entry;
  }

  public syncFighterEntries(entries: SceneFighterEntry[]): void {
    const activeIds = new Set<string>();
    for (const e of entries) {
      activeIds.add(e.id);
      this.ensureRig(e.id, e.state.config, e.state.x, e.state.z, e.state.facingAngle);
      if (e.isLocal) {
        this.setLocalViewModelCharacter(e.state.config);
      }
    }
    for (const [id, managed] of this.managedRigs.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(managed.rig.root);
        this.managedRigs.delete(id);
      }
    }
  }

  private buildShibuyaEnvironment(): void {
    const outerGround = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 240),
      new THREE.MeshStandardMaterial({
        color: 0x10131e,
        roughness: 0.92,
        metalness: 0.04,
      }),
    );
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.y = -0.02;
    outerGround.receiveShadow = true;
    this.arenaEnvGroup.add(outerGround);

    const arenaFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(58, 58),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.textures.asphaltMap,
        bumpMap: this.textures.asphaltBump,
        bumpScale: 0.03,
        roughness: 0.78,
        metalness: 0.06,
      }),
    );
    arenaFloor.rotation.x = -Math.PI / 2;
    arenaFloor.receiveShadow = true;
    this.arenaEnvGroup.add(arenaFloor);

    const skylineGeo = new THREE.BoxGeometry(1, 1, 1);
    const skylineMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.facadeMap,
      roughness: 0.65,
      metalness: 0.15,
    });
    const skylineCount = 36;
    const skylineInst = new THREE.InstancedMesh(skylineGeo, skylineMat, skylineCount);
    for (let i = 0; i < skylineCount; i++) {
      const angle = (i / skylineCount) * Math.PI * 2;
      const dist = 42 + (i % 3) * 14;
      const bw = 7 + (i % 4) * 3;
      const bh = 22 + ((i * 7) % 26);
      const bd = 7 + ((i * 3) % 4) * 2.5;
      _dummyPos.set(Math.cos(angle) * dist, bh * 0.5, Math.sin(angle) * dist);
      _dummyQuat.setFromEuler(_dummyEuler.set(0, -angle, 0));
      _dummyScale.set(bw, bh, bd);
      _dummyMat.compose(_dummyPos, _dummyQuat, _dummyScale);
      skylineInst.setMatrixAt(i, _dummyMat);
      _dummyColor.setHSL(0.62, 0.14, 0.6 + (i % 3) * 0.15);
      skylineInst.setColorAt(i, _dummyColor);
    }
    skylineInst.computeBoundingSphere();
    this.arenaEnvGroup.add(skylineInst);

    const archGroup = new THREE.Group();
    const archMat = new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      roughness: 0.42,
      metalness: 0.2,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.35,
      metalness: 0.75,
    });
    const pLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 11, 12), archMat);
    pLeft.position.set(-5.2, 5.5, 0);
    const pRight = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 11, 12), archMat);
    pRight.position.set(5.2, 5.5, 0);
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.95, 1.3), archMat);
    topBeam.position.set(0, 10.6, 0);
    const midBeam = new THREE.Mesh(new THREE.BoxGeometry(12.0, 0.65, 0.85), trimMat);
    midBeam.position.set(0, 8.6, 0);
    archGroup.add(pLeft, pRight, topBeam, midBeam);
    archGroup.position.set(0, 0, -25);
    this.arenaEnvGroup.add(archGroup);

    const lampCoords: [number, number][] = [
      [-16, -16],
      [16, -16],
      [-16, 16],
      [16, 16],
    ];
    for (const [lx, lz] of lampCoords) {
      const lamp = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 6.2, 8), trimMat);
      pole.position.y = 3.1;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.14, 0.14), trimMat);
      arm.position.set(lx < 0 ? 0.6 : -0.6, 6.0, 0);
      const bulb = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.16, 0.32),
        new THREE.MeshStandardMaterial({
          color: 0xfef3c7,
          emissive: 0xfbbf24,
          emissiveIntensity: 1.4,
        }),
      );
      bulb.position.set(lx < 0 ? 1.1 : -1.1, 5.88, 0);
      lamp.add(pole, arm, bulb);
      lamp.position.set(lx, 0, lz);
      this.arenaEnvGroup.add(lamp);
    }
  }

  public buildDestructibleStructures(structures: StructureState[]): void {
    for (const vis of this.buildings.values()) {
      this.arenaEnvGroup.remove(vis.group);
    }
    this.buildings.clear();

    const facadeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.facadeMap,
      bumpMap: this.textures.concreteBump,
      bumpScale: 0.05,
      roughness: 0.75,
      metalness: 0.12,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0x262d40,
      roughness: 0.85,
      metalness: 0.1,
    });
    const crackMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      wireframe: true,
      transparent: true,
      opacity: 0.0,
    });

    for (const s of structures) {
      const group = new THREE.Group();
      group.position.set(s.x, 0, s.z);

      const mainBox = new THREE.Mesh(
        new THREE.BoxGeometry(s.width, s.height, s.depth),
        facadeMat.clone(),
      );
      mainBox.position.y = s.height * 0.5;
      mainBox.castShadow = true;
      mainBox.receiveShadow = true;

      const rooftop = new THREE.Mesh(
        new THREE.BoxGeometry(s.width + 0.35, 0.55, s.depth + 0.35),
        roofMat,
      );
      rooftop.position.y = s.height + 0.25;

      const cracks = new THREE.Mesh(
        new THREE.BoxGeometry(s.width + 0.15, s.height + 0.1, s.depth + 0.15),
        crackMat.clone(),
      );
      cracks.position.y = s.height * 0.5;

      group.add(mainBox, rooftop, cracks);
      this.arenaEnvGroup.add(group);
      this.buildings.set(s.id, { group, mainBox, rooftop, cracks, baseHeight: s.height });
    }
  }

  public syncStructures(structures: StructureState[]): void {
    for (const s of structures) {
      const vis = this.buildings.get(s.id);
      if (!vis) continue;
      const crackMat = vis.cracks.material as THREE.MeshBasicMaterial;
      if (s.stage === 'intact') {
        vis.group.scale.y = 1;
        vis.group.rotation.z = 0;
        crackMat.opacity = 0;
      } else if (s.stage === 'damaged') {
        vis.group.scale.y = 0.88;
        vis.group.rotation.z = 0.03;
        crackMat.opacity = 0.16;
      } else if (s.stage === 'severely_damaged') {
        vis.group.scale.y = 0.62;
        vis.group.rotation.z = -0.07;
        crackMat.opacity = 0.35;
      } else {
        vis.group.scale.y = 0.18;
        vis.group.rotation.z = 0.14;
        crackMat.opacity = 0.5;
      }
    }
  }

  public addTrauma(amount: number, fovBoost = 0): void {
    this.trauma = Math.min(1, this.trauma + amount);
    this.fovKick = Math.max(this.fovKick, fovBoost);
  }

  public spawnBurst(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count: number,
    speed: number,
    isDebris = false,
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.8;
      p.y = y + Math.random() * 0.8;
      p.z = z + (Math.random() - 0.5) * 0.8;
      const theta = Math.random() * Math.PI * 2;
      const spd = speed * (0.45 + Math.random() * 0.75);
      p.vx = Math.cos(theta) * spd;
      p.vy = (0.35 + Math.random() * 0.85) * speed;
      p.vz = Math.sin(theta) * spd;
      p.maxLife = isDebris ? 1.15 : 0.48;
      p.life = p.maxLife;
      p.size = isDebris ? 0.55 + Math.random() * 0.6 : 0.25 + Math.random() * 0.3;
      p.color = colorHex;
      p.isDebris = isDebris;
      p.rotX = Math.random() * 3;
      p.rotY = Math.random() * 3;
    }
  }

  public spawnBlackFlashEffect(x: number, y: number, z: number): void {
    this.spawnBurst(x, y + 1.1, z, 0x09090b, 16, 12, false);
    this.spawnBurst(x, y + 1.1, z, 0xef4444, 18, 14, false);
    this.spawnVfxOrb(x, y + 1.1, z, 0, 0, 0, 0xef4444, 0.35, 14, 1.6);
    this.addTrauma(0.65, 8);
  }

  public triggerAwakeningSequence(
    x: number,
    y: number,
    z: number,
    colorHex: string,
    accentHex: string,
  ): void {
    const c1 = parseInt(colorHex.replace('#', ''), 16) || 0x38bdf8;
    const c2 = parseInt(accentHex.replace('#', ''), 16) || 0xf59e0b;
    this.spawnBurst(x, y + 1.2, z, c1, 24, 12, false);
    this.spawnBurst(x, y + 1.5, z, c2, 20, 10, false);
    this.spawnVfxOrb(x, y + 1.2, z, 0, 1.5, 0, c1, 0.55, 11, 1.0);
    this.spawnVfxOrb(x, y + 1.2, z, 0, 0, 0, c2, 0.45, 15, 0.8);
    this.addTrauma(0.55, 9);
  }

  public triggerFinisherCinematic(params: {
    attackerId: string;
    targetId: string;
    style: FinisherStyle;
    color: string;
    accentColor: string;
    duration: number;
  }): void {
    this.finisherCin = {
      active: true,
      timer: params.duration,
      duration: params.duration,
      attackerId: params.attackerId,
      targetId: params.targetId,
      style: params.style,
      color: parseInt(params.color.replace('#', ''), 16) || 0x38bdf8,
      accentColor: parseInt(params.accentColor.replace('#', ''), 16) || 0xf59e0b,
      vfxTick: 0,
    };
    this.addTrauma(0.7, 10);
  }

  public clearFinisherCinematic(): void {
    this.finisherCin.active = false;
    this.finisherCin.timer = 0;
  }

  public spawnVfxOrb(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    maxLife: number,
    growRate: number,
    initialScale = 0.6,
  ): void {
    const geo = new THREE.IcosahedronGeometry(0.65, 1);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.85,
      wireframe: growRate > 8,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(initialScale);
    this.scene.add(mesh);
    this.vfxOrbs.push({
      mesh,
      life: maxLife,
      maxLife,
      vx,
      vy,
      vz,
      growRate,
      spinRate: 4.5,
    });
  }

  public pullDebrisToward(tx: number, ty: number, tz: number, strength: number, dt: number): void {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active || !p.isDebris) continue;
      const dx = tx - p.x;
      const dy = ty - p.y;
      const dz = tz - p.z;
      const dist = Math.hypot(dx, dy, dz) || 1;
      if (dist < 16) {
        p.vx += (dx / dist) * strength * dt;
        p.vy += (dy / dist) * strength * dt;
        p.vz += (dz / dist) * strength * dt;
      }
    }
  }

  public setDomainVisual(
    active: boolean,
    colorHex: string,
    isOpenBarrier: boolean,
    centerX: number,
    centerZ: number,
    ownerCharacterId: PlayableId | null,
    radius = DOMAIN_CLOSED_RADIUS,
  ): void {
    if (!active) {
      this.domainContainer.visible = false;
      this.skyMat.color.setHex(0x0b0e1a);
      (this.scene.fog as THREE.FogExp2).color.setHex(0x0b0e1a);
      return;
    }

    this.domainContainer.visible = true;
    this.domainContainer.position.set(centerX, 0, centerZ);

    this.skyMat.color.set(colorHex).multiplyScalar(0.28);
    (this.scene.fog as THREE.FogExp2).color.copy(this.skyMat.color);

    // Closed-Barrier Domains show physical obsidian outer shell + custom interior shader dome
    this.domainOuterShell.visible = !isOpenBarrier;
    this.domainInnerShaderDome.visible = !isOpenBarrier;
    this.domainOuterShell.scale.setScalar(radius);
    this.domainInnerShaderDome.scale.setScalar(Math.max(4, radius - 0.18));

    this.domainShaderMat.uniforms.uColor.value.set(colorHex);
    this.domainShaderMat.uniforms.uVariant.value = getDomainShaderVariant(ownerCharacterId);

    // Ground boundary ring highlights both closed wall & open-barrier danger edge
    this.domainBoundaryRing.scale.setScalar(radius);
    (this.domainBoundaryRing.material as THREE.MeshBasicMaterial).color.set(colorHex);

    for (const [id, grp] of this.domainLandmarks.entries()) {
      grp.visible = id === ownerCharacterId;
    }
  }

  public syncDomainCreatures(creatures: DomainCreatureState[]): void {
    const activeIds = new Set(creatures.map((c) => c.id));
    for (const [id, mesh] of this.dagonCreatureMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(mesh);
        this.dagonCreatureMeshes.delete(id);
      }
    }

    for (const cr of creatures) {
      let grp = this.dagonCreatureMeshes.get(cr.id);
      if (!grp) {
        grp = new THREE.Group();
        const isShark = cr.species === 'shark';
        const isEel = cr.species === 'eel';
        const clr = isShark ? 0x0284c7 : isEel ? 0x22d3ee : 0xef4444;
        const bodyMat = new THREE.MeshStandardMaterial({
          color: clr,
          emissive: clr,
          emissiveIntensity: 0.38,
          roughness: 0.35,
        });
        const bodyGeo = isShark
          ? new THREE.ConeGeometry(0.42, 1.85, 6)
          : isEel
            ? new THREE.CylinderGeometry(0.16, 0.12, 1.9, 6)
            : new THREE.SphereGeometry(0.32, 8, 6);
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.rotation.x = Math.PI / 2;
        grp.add(body);
        if (isShark) {
          const fin = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.55, 4), bodyMat);
          fin.position.set(0, 0.38, -0.1);
          grp.add(fin);
        }
        this.scene.add(grp);
        this.dagonCreatureMeshes.set(cr.id, grp);
      }
      grp.position.set(cr.x, cr.y, cr.z);
      if (Math.abs(cr.vx) + Math.abs(cr.vz) > 0.05) {
        grp.rotation.y = Math.atan2(cr.vx, cr.vz);
      }
    }
  }

  public setMahitoTelegraph(active: boolean, x: number, z: number, elapsed: number): void {
    if (!active) {
      this.mahitoTelegraphRing.visible = false;
      return;
    }
    this.mahitoTelegraphRing.visible = true;
    this.mahitoTelegraphRing.position.set(x, 0.08, z);
    const pulse = 1.0 + Math.sin(elapsed * 22) * 0.22;
    this.mahitoTelegraphRing.scale.setScalar(pulse);
  }

  public spawnOverheadShikigami(
    summonId: string,
    x: number,
    y: number,
    z: number,
    colorHex: string,
  ): void {
    const clr = parseInt(colorHex.replace('#', ''), 16) || 0x38bdf8;
    const grp = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: clr,
      emissiveIntensity: 0.75,
      roughness: 0.4,
    });
    if (summonId === 'max_elephant') {
      const torso = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.0, 2.8), mat);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.18, 1.8, 8), mat);
      trunk.position.set(0, -0.4, 1.5);
      grp.add(torso, trunk);
    } else if (summonId === 'nue') {
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.8, 5), mat);
      body.rotation.x = Math.PI / 2;
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.9), mat);
      wingL.position.set(-1.1, 0.2, 0);
      wingL.rotation.z = 0.25;
      const wingR = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.9), mat);
      wingR.position.set(1.1, 0.2, 0);
      wingR.rotation.z = -0.25;
      grp.add(body, wingL, wingR);
    } else if (summonId === 'gama') {
      const body = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 8), mat);
      body.scale.set(1.2, 0.85, 1.25);
      grp.add(body);
    } else if (summonId === 'rabbit_escape') {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const r = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 6), mat);
        r.position.set(Math.cos(a) * 1.4, (i % 2) * 0.45, Math.sin(a) * 1.4);
        grp.add(r);
      }
    } else {
      // Divine Dog: Totality
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 2.1), mat);
      const earL = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.65, 4), mat);
      earL.position.set(-0.32, 0.85, 0.75);
      const earR = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.65, 4), mat);
      earR.position.set(0.32, 0.85, 0.75);
      grp.add(body, earL, earR);
    }
    grp.position.set(x, y + 6.2, z);
    this.scene.add(grp);
    this.overheadShikigami.push({
      group: grp,
      startY: y + 6.2,
      targetY: y + 0.95,
      life: 0.75,
      maxLife: 0.75,
    });
  }

  public projectRemoteMarkers(entries: SceneFighterEntry[], localX: number, localZ: number): ProjectedFighterMarker[] {
    this.camera.updateMatrixWorld();
    const out: ProjectedFighterMarker[] = [];
    for (const e of entries) {
      if (e.isLocal || !e.alive) continue;
      const managed = this.managedRigs.get(e.id);
      const wx = managed ? managed.interpX : e.state.x;
      const wy = (managed ? managed.interpY : e.state.y) + 2.65;
      const wz = managed ? managed.interpZ : e.state.z;

      _projVec.set(wx, wy, wz).project(this.camera);
      if (_projVec.z > 1 || _projVec.z < -1) continue;
      const xPct = (_projVec.x * 0.5 + 0.5) * 100;
      const yPct = (-_projVec.y * 0.5 + 0.5) * 100;
      if (xPct < -5 || xPct > 105 || yPct < -5 || yPct > 105) continue;

      out.push({
        id: e.id,
        name: e.name,
        characterName: e.state.config.name,
        hp: e.state.hp,
        maxHp: e.state.maxHp,
        xPct,
        yPct,
        distance: Math.round(Math.hypot(wx - localX, wz - localZ)),
        stunReason: e.state.actionState === 'hitstun' ? e.state.stunReason : 'none',
      });
    }
    return out;
  }

  public updateAndRender(params: {
    mode: 'menu' | 'playing' | 'paused' | 'gameover' | 'victory_throne';
    entries: SceneFighterEntry[];
    localYaw: number;
    localPitch: number;
    interpolateRemote: boolean;
    elapsed: number;
    dt: number;
    throneWinnerId?: string;
    showViewModel?: boolean;
  }): void {
    if (this.disposed) return;
    const {
      mode,
      entries,
      localYaw,
      localPitch,
      interpolateRemote,
      elapsed,
      dt,
      throneWinnerId,
      showViewModel = true,
    } = params;

    this.syncFighterEntries(entries);

    if (mode === 'victory_throne') {
      this.viewModel.root.visible = false;
      this.domainContainer.visible = false;
      this.mahitoTelegraphRing.visible = false;
      this.throneGroup.visible = true;
      this.skyMat.color.setHex(0x16070c);
      (this.scene.fog as THREE.FogExp2).color.setHex(0x16070c);

      const winnerEntry =
        entries.find((e) => e.id === throneWinnerId) ??
        entries.find((e) => e.alive) ??
        entries[0];

      for (const [id, managed] of this.managedRigs.entries()) {
        if (winnerEntry && id === winnerEntry.id) {
          managed.rig.root.visible = true;
          managed.rig.root.position.set(0, 1.38, -3.72);
          managed.rig.root.rotation.set(0, 0, 0);
          managed.rig.bodyPivot.position.set(0, 0, 0);
          managed.rig.bodyPivot.rotation.set(-0.08, 0, 0);
          managed.rig.leftLeg.rotation.set(-Math.PI * 0.44, 0, 0.08);
          managed.rig.rightLeg.rotation.set(-Math.PI * 0.44, 0, -0.08);
          managed.rig.leftArm.rotation.set(-0.72, 0, 0.25);
          managed.rig.rightArm.rotation.set(-0.72, 0, -0.25);
          managed.rig.headGroup.rotation.set(0.08, Math.sin(elapsed * 0.45) * 0.12, 0);
          managed.rig.auraRing.visible = true;
          managed.rig.auraRing.scale.setScalar(1.25 + Math.sin(elapsed * 4) * 0.08);
        } else {
          managed.rig.root.visible = false;
        }
      }

      const orbit = Math.sin(elapsed * 0.35) * 2.4;
      _camDesired.set(orbit, 3.15, 2.35);
      _camTarget.set(0, 2.45, -3.85);
      this.camera.position.lerp(_camDesired, 1 - Math.exp(-3.5 * dt));
      this.camera.fov = 48;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(_camTarget);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    this.throneGroup.visible = false;

    let localEntry: SceneFighterEntry | undefined;
    for (const e of entries) {
      const managed = this.managedRigs.get(e.id);
      if (!managed) continue;

      if (e.isLocal) {
        localEntry = e;
        managed.rig.root.visible = mode === 'menu' || this.finisherCin.active;
        managed.interpX = e.state.x;
        managed.interpY = e.state.y;
        managed.interpZ = e.state.z;
        managed.interpYaw = e.state.facingAngle;
        updateFighterRigPose(managed.rig, e.state, elapsed, dt);
      } else {
        managed.rig.root.visible = true;
        if (interpolateRemote) {
          const alpha = 1 - Math.exp(-16 * dt);
          managed.interpX = THREE.MathUtils.lerp(managed.interpX, e.state.x, alpha);
          managed.interpY = THREE.MathUtils.lerp(managed.interpY, e.state.y, alpha);
          managed.interpZ = THREE.MathUtils.lerp(managed.interpZ, e.state.z, alpha);
          managed.interpYaw = lerpAngle(managed.interpYaw, e.state.facingAngle, alpha);
        } else {
          managed.interpX = e.state.x;
          managed.interpY = e.state.y;
          managed.interpZ = e.state.z;
          managed.interpYaw = e.state.facingAngle;
        }
        const smoothedState: FighterState = {
          ...e.state,
          x: managed.interpX,
          y: managed.interpY,
          z: managed.interpZ,
          facingAngle: managed.interpYaw,
        };
        updateFighterRigPose(managed.rig, smoothedState, elapsed, dt);
      }
    }

    // Update particle ring buffer
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _dummyMat.makeScale(0, 0, 0);
        this.debrisInstanced.setMatrixAt(i, _dummyMat);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.isDebris) {
        p.vy -= 22 * dt;
        if (p.y < 0.2) {
          p.y = 0.2;
          p.vy *= -0.35;
          p.vx *= 0.72;
          p.vz *= 0.72;
        }
        p.rotX += dt * 4;
        p.rotY += dt * 3;
      }
      const scale = p.size * (p.isDebris ? Math.min(1, p.life * 2) : p.life / p.maxLife);
      _dummyPos.set(p.x, p.y, p.z);
      _dummyQuat.setFromEuler(_dummyEuler.set(p.rotX, p.rotY, 0));
      _dummyScale.setScalar(scale);
      _dummyMat.compose(_dummyPos, _dummyQuat, _dummyScale);
      this.debrisInstanced.setMatrixAt(i, _dummyMat);
      this.debrisInstanced.setColorAt(i, _dummyColor.setHex(p.color));
    }
    this.debrisInstanced.instanceMatrix.needsUpdate = true;
    if (this.debrisInstanced.instanceColor) {
      this.debrisInstanced.instanceColor.needsUpdate = true;
    }

    // Update transient VFX orbs
    for (let i = this.vfxOrbs.length - 1; i >= 0; i--) {
      const v = this.vfxOrbs[i];
      v.life -= dt;
      if (v.life <= 0) {
        this.scene.remove(v.mesh);
        v.mesh.geometry.dispose();
        (v.mesh.material as THREE.Material).dispose();
        this.vfxOrbs.splice(i, 1);
        continue;
      }
      v.mesh.position.x += v.vx * dt;
      v.mesh.position.y += v.vy * dt;
      v.mesh.position.z += v.vz * dt;
      v.mesh.scale.addScalar(v.growRate * dt);
      v.mesh.rotation.y += v.spinRate * dt;
      (v.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(
        0,
        (v.life / v.maxLife) * 0.85,
      );
    }

    // Update Megumi overhead 3D shikigami drops
    for (let i = this.overheadShikigami.length - 1; i >= 0; i--) {
      const sh = this.overheadShikigami[i];
      sh.life -= dt;
      if (sh.life <= 0) {
        this.scene.remove(sh.group);
        this.overheadShikigami.splice(i, 1);
        continue;
      }
      const prog = Math.min(1, (1 - sh.life / sh.maxLife) * 2.2);
      sh.group.position.y = THREE.MathUtils.lerp(sh.startY, sh.targetY, prog);
      sh.group.rotation.y += dt * 4.5;
    }

    // Animate active Domain Expansion Shader & Landmarks
    if (this.domainContainer.visible) {
      this.domainShaderMat.uniforms.uTime.value = elapsed;
      this.domainInnerShaderDome.rotation.y += dt * 0.1;
      if (this.domainLandmarks.get('sukuna')?.visible) {
        this.shrineSlashRing.rotation.z += dt * 3.5;
        for (const arc of this.shrineSlashArcs) {
          arc.phase += dt * arc.speed;
          arc.mesh.position.set(
            Math.cos(arc.phase) * arc.radius,
            arc.yOff + Math.sin(arc.phase * 2) * 0.65,
            Math.sin(arc.phase) * arc.radius,
          );
          arc.mesh.rotation.z += dt * 11;
          arc.mesh.rotation.y = -arc.phase;
        }
      }
      if (this.voidRingsGroup.visible) {
        this.voidRingsGroup.rotation.y += dt * 0.7;
      }
      if (this.moonPalaceGroup.visible) {
        this.moonPalaceGroup.rotation.y -= dt * 1.4;
      }
    }

    // Camera choreography: Scenic orbit in Menus, Dramatic Finisher Sweep, vs TRUE FIRST-PERSON in Match!
    if (this.finisherCin.active) {
      this.finisherCin.timer -= dt;
      this.finisherCin.vfxTick += dt;
      const atkRig = this.managedRigs.get(this.finisherCin.attackerId);
      const tgtRig = this.managedRigs.get(this.finisherCin.targetId);
      if (this.finisherCin.timer <= 0 || !atkRig || !tgtRig) {
        this.finisherCin.active = false;
      } else {
        this.viewModel.root.visible = false;
        const progress = 1 - this.finisherCin.timer / Math.max(0.1, this.finisherCin.duration);
        const mx = (atkRig.interpX + tgtRig.interpX) * 0.5;
        const mz = (atkRig.interpZ + tgtRig.interpZ) * 0.5;
        const orbitAngle = Math.atan2(tgtRig.interpZ - atkRig.interpZ, tgtRig.interpX - atkRig.interpX) + 1.05 + progress * 1.15;
        const camDist = 6.8 - progress * 1.6;
        _camDesired.set(
          mx + Math.cos(orbitAngle) * camDist,
          2.6 + Math.sin(progress * Math.PI) * 1.4,
          mz + Math.sin(orbitAngle) * camDist,
        );
        _camTarget.set(tgtRig.interpX, tgtRig.interpY + 1.35, tgtRig.interpZ);
        this.camera.position.lerp(_camDesired, 1 - Math.exp(-10 * dt));
        this.camera.lookAt(_camTarget);
        this.camera.fov = 58 + (progress > 0.72 ? 12 : 0);
        this.camera.updateProjectionMatrix();

        if (this.finisherCin.vfxTick >= 0.14) {
          this.finisherCin.vfxTick = 0;
          const style = this.finisherCin.style;
          const clr = progress > 0.65 ? this.finisherCin.accentColor : this.finisherCin.color;
          this.spawnBurst(tgtRig.interpX, tgtRig.interpY + 1.3, tgtRig.interpZ, clr, 10, 11, false);
          if (style === 'void' || style === 'beam' || style === 'soul') {
            this.spawnVfxOrb(tgtRig.interpX, tgtRig.interpY + 1.4, tgtRig.interpZ, 0, 0, 0, clr, 0.38, 12, 0.8);
          } else if (style === 'frost' || style === 'shadow') {
            this.spawnVfxOrb(tgtRig.interpX, tgtRig.interpY + 2.4, tgtRig.interpZ, 0, -5, 0, clr, 0.4, 9, 1.1);
          } else {
            this.spawnVfxOrb(tgtRig.interpX, tgtRig.interpY + 1.2, tgtRig.interpZ, 0, 0, 0, clr, 0.3, 14, 0.7);
          }
        }
        this.renderer.render(this.scene, this.camera);
        return;
      }
    }

    if (mode === 'menu') {
      this.viewModel.root.visible = false;
      const angle = elapsed * 0.22;
      _camDesired.set(Math.sin(angle) * 11 + 5.5, 4.4, Math.cos(angle) * 11 + 4.0);
      _camTarget.set(-3.2, 1.5, 0);
      this.camPos.lerp(_camDesired, 1 - Math.exp(-3.5 * dt));
      this.camLook.lerp(_camTarget, 1 - Math.exp(-4 * dt));
      this.camera.position.copy(this.camPos);
      this.camera.fov = 54;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(this.camLook);
    } else if (localEntry) {
      const st = localEntry.state;
      const isMoving = st.actionState === 'move';
      if (isMoving && st.y <= 0.05) {
        this.walkBobPhase += dt * (st.slowTimer > 0 ? 6.5 : 11);
      }
      const walkBobY = isMoving && st.y <= 0.05 ? Math.sin(this.walkBobPhase) * 0.045 : 0;

      // First-person camera placed squarely at player's eye height
      this.camera.position.set(st.x, st.y + FPS_EYE_HEIGHT + walkBobY, st.z);

      let shakeYaw = 0;
      let shakePitch = 0;
      if (this.trauma > 0) {
        const shake = this.trauma * this.trauma * 0.055;
        shakeYaw = (Math.random() - 0.5) * shake;
        shakePitch = (Math.random() - 0.5) * shake;
        this.trauma = Math.max(0, this.trauma - dt * 1.8);
      }

      let stunTilt = 0;
      let stunFovOffset = 0;
      if (st.actionState === 'hitstun') {
        if (st.stunReason === 'unlimited_void') {
          stunTilt = Math.sin(elapsed * 7) * 0.07;
          stunFovOffset = Math.sin(elapsed * 10) * 4.5 + 5;
        } else if (st.stunReason === 'guard_break' || st.stunReason === 'counter') {
          stunTilt = 0.09;
          stunFovOffset = -4;
        } else if (st.stunReason !== 'none') {
          stunTilt = 0.045;
        }
      }

      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = localYaw + shakeYaw;
      this.camera.rotation.x = localPitch + shakePitch;
      this.camera.rotation.z = stunTilt;

      this.fovKick = THREE.MathUtils.damp(this.fovKick, 0, 8, dt);
      this.camera.fov = this.baseFov + this.fovKick + stunFovOffset;
      this.camera.updateProjectionMatrix();

      this.viewModel.root.visible = showViewModel && (mode === 'playing' || mode === 'paused');
      if (this.viewModel.root.visible) {
        updateFirstPersonViewModel(this.viewModel, st, isMoving, elapsed, dt);
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  public scheduleNextFrame(tick: () => void): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(tick, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.render(this.scene, this.camera);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
