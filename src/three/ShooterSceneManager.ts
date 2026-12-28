import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  AnimationSlot,
  AppMode,
  CameraPreset,
  CharacterInfo,
  ClipItem,
  PlayHudState,
  PoseReport,
  RetargetMode,
  SceneSnapshot,
} from '../types';
import { ShooterAudio } from './audio';
import {
  resetRigToRestPose,
  retargetAnimationClip,
  type RigSnapshot,
} from './boneRetargeter';
import { createDefaultTacticalCharacter } from './defaultCharacter';
import {
  disposeObject3D,
  loadCharacterFile,
  loadCharacterFromUrl,
  loadMotionFile,
  loadMotionFromUrl,
} from './modelLoader';
import {
  createPoseCompanionClips,
  retargetWalkCycleToPoseRig,
  type InternalPoseData,
} from './poseAutoRigger';
import { createFramePacer, detectSoftwareWebGL, type FramePacer } from './softwareGl';
import {
  createArenaFloorTexture,
  createContactShadowTexture,
  createTurntableTexture,
} from './textures';
import { ShooterVFXSystem } from './vfxSystem';

interface StoredClipRecord {
  item: ClipItem;
  rawSourceClip: THREE.AnimationClip;
  sourceRig: RigSnapshot | null;
  sourceObject?: THREE.Object3D | null;
  activeClip: THREE.AnimationClip;
}

interface TargetDrone {
  group: THREE.Group;
  ring: THREE.Mesh;
  core: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
  basePos: THREE.Vector3;
  health: number;
  maxHealth: number;
  alive: boolean;
  hitFlash: number;
  phase: number;
  radius: number;
}

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

function detectSlotFromName(name: string): AnimationSlot {
  const n = name.toLowerCase();
  if (/idle|stand|breath|wait|وقوف/.test(n)) return 'idle';
  if (/run|sprint|jog|dash|جري|ركض/.test(n)) return 'run';
  if (/walk|stride|march|مشي/.test(n)) return 'walk';
  if (/shoot|fire|aim|rifle|gun|attack_?ranged|shot|اطلاق|إطلاق|رمي/.test(n)) return 'shoot';
  if (/melee|punch|kick|slash|sword|strike|hit|combat|fight|قتال|ضرب/.test(n)) return 'melee';
  if (/jump|leap|hop|fall|air|قفز/.test(n)) return 'jump';
  return 'custom';
}

export class ShooterSceneManager {
  private readonly container: HTMLElement;
  private readonly onStateChange: (snapshot: SceneSnapshot) => void;
  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly pacer: FramePacer;
  private readonly audio = new ShooterAudio();
  private readonly vfx = new ShooterVFXSystem();
  private readonly maxAnisotropy: number;

  // Groups
  private readonly studioGroup = new THREE.Group();
  private readonly arenaGroup = new THREE.Group();
  private readonly turntableDisc: THREE.Mesh;
  private readonly contactShadow: THREE.Mesh;
  private readonly targets: TargetDrone[] = [];
  private readonly barricades: THREE.Box3[] = [];

  // Active character & animation state
  private charWrapper: THREE.Group | null = null;
  private charModel: THREE.Group | null = null;
  private charRig: RigSnapshot | null = null;
  private charInfo: CharacterInfo = {
    name: 'Hitem3d_sniper',
    source: 'uploaded',
    format: 'GLB',
    meshCount: 0,
    triangleCount: 0,
    boneCount: 0,
    hasSkeleton: false,
    heightMeters: 1.82,
    originalBounds: { x: 0, y: 0, z: 0 },
    scaleFactorApplied: 1,
    mappedBones: [],
    allBoneNames: [],
    embeddedClipCount: 0,
    warnings: [],
  };
  private poseReport: PoseReport | null = null;
  private poseData: InternalPoseData | null = null;
  private autoRigged = false;
  private muzzlePoint: THREE.Object3D | null = null;
  private skeletonHelper: THREE.SkeletonHelper | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private currentAction: THREE.AnimationAction | null = null;
  private clipRecords: StoredClipRecord[] = [];
  private activeClipId: string | null = null;
  private tempSourceObjects: THREE.Object3D[] = [];

  // Studio & Inspector options
  private mode: AppMode = 'studio';
  private isPlaying = true;
  private playbackSpeed = 1.0;
  private motionAmplitude = 0.78;
  private autoRotate = true;
  private showSkeleton = false;
  private showWireframe = false;
  private doubleSided = true;
  private groundSnap = true;
  private preserveProportions = true;
  private facingOffsetDeg = 0;
  private retargetMode: RetargetMode = 'safe';
  private studioVfxTimer = 0;
  private loadingLabel: string | null = null;
  private lastError: string | null = null;
  private lastNotice: string | null = null;

  // Smooth camera transitions
  private transitionActive = false;
  private readonly transitionPos = new THREE.Vector3();
  private readonly transitionTarget = new THREE.Vector3();

  // Play mode physics & combat
  private readonly keys = new Set<string>();
  private readonly playerPos = new THREE.Vector3(0, 0, 0);
  private readonly playerVel = new THREE.Vector3();
  private playerYaw = 0;
  private playerGrounded = true;
  private shootCooldown = 0;
  private meleeCooldown = 0;
  private reloadTimer = 0;
  private actionLockTimer = 0;
  private camShake = 0;
  private camOrbitYaw = Math.PI; // Behind player looking +Z
  private camOrbitPitch = 0.24;
  private pointerDown = false;
  private pointerMoved = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private raycaster = new THREE.Raycaster();
  private lastTime = performance.now();
  private hudSyncTimer = 0;
  private disposed = false;

  private playHud: PlayHudState = {
    health: 100,
    maxHealth: 100,
    ammo: 30,
    maxAmmo: 30,
    score: 0,
    targetsAlive: 8,
    targetsTotal: 8,
    reloading: false,
    activeAction: 'وقوف',
    hitFlash: false,
    speedRatio: 0,
    soundMuted: false,
  };

  constructor(container: HTMLElement, onStateChange: (snapshot: SceneSnapshot) => void) {
    this.container = container;
    this.onStateChange = onStateChange;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Scene & Atmosphere
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c0f14);
    this.scene.fog = new THREE.FogExp2(0x0c0f14, 0.032);

    // Mandatory studio environment map on every device
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Camera
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 140);
    this.camera.position.set(2.35, 1.85, 3.65);

    // OrbitControls for full 360° rotate + smooth zoom
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 0.96, 0);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.065;
    this.controls.enableRotate = true;
    this.controls.enableZoom = true;
    this.controls.enablePan = true;
    this.controls.minDistance = 0.85;
    this.controls.maxDistance = 14;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.autoRotate = !this.isSoftwareGl && this.autoRotate;
    this.controls.autoRotateSpeed = 1.6;
    this.controls.addEventListener('start', () => {
      this.transitionActive = false;
    });
    this.controls.update();

    // Balanced 3-Point Studio Lighting Rig (warm key / cool fill / crisp rim)
    const hemiLight = new THREE.HemisphereLight(0x9fb8d8, 0x26211c, 0.95);
    hemiLight.position.set(0, 20, 0);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.35);
    keyLight.position.set(4.5, 7.5, 5.2);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 30;
    const d = 8;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x6fb7ff, 1.25);
    rimLight.position.set(-4.2, 4.5, -5.0);
    this.scene.add(rimLight);

    const accentFill = new THREE.DirectionalLight(0xf59e0b, 0.35);
    accentFill.position.set(3.5, 1.5, -3.0);
    this.scene.add(accentFill);

    // Build Studio Turntable
    const turntableTex = createTurntableTexture(this.maxAnisotropy);
    const discGeo = new THREE.CylinderGeometry(2.15, 2.28, 0.12, 64);
    const discTopMat = new THREE.MeshStandardMaterial({
      map: turntableTex,
      roughness: 0.48,
      metalness: 0.32,
    });
    const discSideMat = new THREE.MeshStandardMaterial({
      color: 0x161b24,
      roughness: 0.36,
      metalness: 0.72,
    });
    this.turntableDisc = new THREE.Mesh(discGeo, [discSideMat, discTopMat, discSideMat]);
    this.turntableDisc.position.y = -0.06;
    this.turntableDisc.receiveShadow = true;
    this.studioGroup.add(this.turntableDisc);

    // Glowing bevel accent ring around turntable
    const bezelGeo = new THREE.TorusGeometry(2.18, 0.016, 12, 96);
    bezelGeo.rotateX(Math.PI / 2);
    const bezelMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.7,
    });
    const bezel = new THREE.Mesh(bezelGeo, bezelMat);
    bezel.position.y = -0.002;
    this.studioGroup.add(bezel);

    // Large studio backdrop horizon floor
    const studioGround = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 90),
      new THREE.MeshStandardMaterial({
        color: 0x0e1218,
        roughness: 0.88,
        metalness: 0.12,
      }),
    );
    studioGround.rotation.x = -Math.PI / 2;
    studioGround.position.y = -0.122;
    studioGround.receiveShadow = true;
    this.studioGroup.add(studioGround);
    this.scene.add(this.studioGroup);

    // Contact shadow plane directly beneath character
    const shadowTex = createContactShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.62,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 1.65), shadowMat);
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.y = 0.004;
    this.scene.add(this.contactShadow);

    // Build Shooter 3D Tactical Arena (visible in Play mode)
    this.buildArena();
    this.arenaGroup.visible = false;
    this.scene.add(this.arenaGroup);

    // Add VFX system
    this.scene.add(this.vfx.group);

    // Bind events
    this.bindEvents();

    // Pre-compile shaders on real GPUs
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Start frame-paced render loop
    this.pacer = createFramePacer(this.renderer.getContext(), this.isSoftwareGl);
    this.loadingLabel = 'جاري تحميل شخصيتك (Hitem3d القناص)...';
    this.emitState();
    this.pacer.schedule(this.tick);

    // Load user's fast optimized sniper character (1.1 MB, 40k tris) + Walk With Rifle.fbx directly!
    void this.loadUserUploadedSniperPack();
  }

  private buildArena(): void {
    const floorTex = createArenaFloorTexture(this.maxAnisotropy);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(76, 76),
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.78,
        metalness: 0.16,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.005;
    floor.receiveShadow = true;
    this.arenaGroup.add(floor);

    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0x262d38,
      roughness: 0.74,
      metalness: 0.18,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x1b212b,
      roughness: 0.36,
      metalness: 0.76,
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 0.45,
      roughness: 0.32,
      metalness: 0.4,
    });

    // Cover barricades inside arena
    const barrierPositions: Array<[number, number, number, number, number]> = [
      [-6, 0, 5.5, 3.2, 1.15],
      [6, 0, 5.5, 3.2, 1.15],
      [0, 0, 10.5, 4.2, 1.2],
      [-9.5, 0, -4.5, 2.8, 1.15],
      [9.5, 0, -4.5, 2.8, 1.15],
      [0, 0, -11.5, 4.6, 1.2],
    ];

    barrierPositions.forEach(([x, y, z, w, h]) => {
      const grp = new THREE.Group();
      grp.position.set(x, y, z);
      const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.7), concreteMat);
      base.position.y = h / 2;
      base.castShadow = true;
      base.receiveShadow = true;
      grp.add(base);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.14, 0.78), steelMat);
      cap.position.y = h + 0.05;
      cap.castShadow = true;
      grp.add(cap);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.08, 0.74), stripeMat);
      strip.position.y = h * 0.72;
      grp.add(strip);

      this.arenaGroup.add(grp);
      this.barricades.push(
        new THREE.Box3(
          new THREE.Vector3(x - w / 2 - 0.35, 0, z - 0.7),
          new THREE.Vector3(x + w / 2 + 0.35, h + 0.2, z + 0.7),
        ),
      );
    });

    // Natural perimeter ring of tactical radar pylons (no floating closed box!)
    const pylonCount = 12;
    const perimeterRadius = 21;
    for (let i = 0; i < pylonCount; i++) {
      const angle = (i / pylonCount) * Math.PI * 2;
      const px = Math.cos(angle) * perimeterRadius;
      const pz = Math.sin(angle) * perimeterRadius;
      const pylon = new THREE.Group();
      pylon.position.set(px, 0, pz);
      pylon.rotation.y = -angle;

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 4.6, 8), steelMat);
      post.position.y = 2.3;
      post.castShadow = true;
      pylon.add(post);

      const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.55, 0.32), stripeMat);
      beacon.position.y = 4.65;
      pylon.add(beacon);

      this.arenaGroup.add(pylon);
    }

    // Spawn tactical combat target drones
    const targetCoords: Array<[number, number]> = [
      [-4.2, 8.2],
      [4.2, 8.2],
      [0, 14.5],
      [-9.5, 11.2],
      [9.5, 11.2],
      [-11.5, 1.5],
      [11.5, 1.5],
      [0, -7.8],
    ];

    targetCoords.forEach(([x, z], idx) => {
      const grp = new THREE.Group();
      grp.position.set(x, 0, z);

      // Base stand
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.62, 0.22, 16), steelMat);
      stand.position.y = 0.11;
      stand.receiveShadow = true;
      grp.add(stand);

      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 1.05, 12), concreteMat);
      stalk.position.y = 0.72;
      stalk.castShadow = true;
      grp.add(stalk);

      // Glowing core body
      const coreMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 0.9,
        roughness: 0.22,
        metalness: 0.45,
      });
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 1), coreMat);
      core.position.y = 1.48;
      core.castShadow = true;
      grp.add(core);

      // Rotating tactical halo ring
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.04, 10, 28), steelMat);
      ring.position.y = 1.48;
      ring.castShadow = true;
      grp.add(ring);

      this.arenaGroup.add(grp);
      this.targets.push({
        group: grp,
        ring,
        core,
        coreMat,
        basePos: new THREE.Vector3(x, 0, z),
        health: 3,
        maxHealth: 3,
        alive: true,
        hitFlash: 0,
        phase: idx * 0.9,
        radius: 0.72,
      });
    });
  }

  private clearActiveCharacter(): void {
    if (this.skeletonHelper) {
      this.scene.remove(this.skeletonHelper);
      this.skeletonHelper.dispose();
      this.skeletonHelper = null;
    }
    if (this.mixer) {
      this.mixer.stopAllAction();
      if (this.charModel) {
        this.mixer.uncacheRoot(this.charModel);
      }
      this.mixer = null;
    }
    this.currentAction = null;
    if (this.charWrapper) {
      this.scene.remove(this.charWrapper);
      disposeObject3D(this.charWrapper);
      this.charWrapper = null;
      this.charModel = null;
      this.muzzlePoint = null;
      this.charRig = null;
    }
    this.clipRecords = [];
    this.activeClipId = null;
  }

  public async loadUserUploadedSniperPack(): Promise<void> {
    this.loadingLabel = 'جاري تحميل شخصيتك (القناص) وقراءة وضعية المشي...';
    this.lastError = null;
    this.lastNotice = null;
    this.emitState();

    try {
      const loaded = await loadCharacterFromUrl(
        '/models/Hitem3d_sniper.glb',
        'Hitem3d_sniper.glb',
        this.doubleSided,
        this.maxAnisotropy,
        1.82,
      );
      if (this.disposed) {
        disposeObject3D(loaded.wrapper);
        return;
      }

      this.loadingLabel = 'جاري مطابقة وتكييف حركة Walk With Rifle.fbx على جسمك...';
      this.emitState();

      this.clearActiveCharacter();
      this.charWrapper = loaded.wrapper;
      this.charModel = loaded.model;
      this.charRig = loaded.rig;
      this.charInfo = loaded.info;
      this.muzzlePoint = loaded.muzzlePoint;
      this.poseReport = loaded.poseReport;
      this.poseData = loaded.poseData;
      this.autoRigged = loaded.autoRigged;
      this.facingOffsetDeg = 0;

      this.scene.add(this.charWrapper);
      this.mixer = new THREE.AnimationMixer(this.charModel);

      // Load and phase-match the user's real Walk With Rifle.fbx!
      let adaptedWalk: THREE.AnimationClip | null = null;
      let rawWalkClip: THREE.AnimationClip | null = null;
      let walkSourceRig: RigSnapshot | null = null;
      let walkSourceObj: THREE.Object3D | null = null;
      let walkMatchedBones = 12;
      let walkHipRatio = 1;

      try {
        const motion = await loadMotionFromUrl('/models/Walk%20With%20Rifle.fbx', 'Walk With Rifle.fbx');
        if (motion.tempObject) {
          this.tempSourceObjects.push(motion.tempObject);
        }
        rawWalkClip = motion.clips[0];
        walkSourceRig = motion.sourceRig;
        walkSourceObj = motion.tempObject;

        if (this.poseData && this.charRig && rawWalkClip && walkSourceRig && walkSourceObj) {
          const ret = retargetWalkCycleToPoseRig(
            rawWalkClip,
            walkSourceObj,
            walkSourceRig,
            this.poseData,
            this.charRig,
            this.motionAmplitude,
            'Walk With Rifle (مُكيّف)',
          );
          adaptedWalk = ret.clip;
          walkMatchedBones = ret.matchedBones;
          walkHipRatio = ret.hipScaleRatio;
          if (this.poseReport) {
            this.poseReport.matchedPhaseSec = ret.matchedPhaseSec;
            this.poseReport.matchedPhasePct = ret.matchedPhasePct;
          }
        }
      } catch (motionErr) {
        this.lastError = motionErr instanceof Error ? motionErr.message : 'تعذّر تحميل Walk With Rifle.fbx';
      }

      if (this.poseData) {
        const companions = createPoseCompanionClips(this.poseData, adaptedWalk);
        this.clipRecords = companions.map((c) => {
          const isFbxWalk = c.id === 'pose_walk_fbx' || c.id === 'pose_run_fbx';
          return {
            item: {
              id: c.id,
              name: c.name,
              slot: c.slot,
              source: isFbxWalk ? 'uploaded' : 'builtin',
              duration: Number(c.clip.duration.toFixed(2)),
              fileName: isFbxWalk ? 'Walk With Rifle.fbx' : undefined,
              matchedBones: isFbxWalk ? walkMatchedBones : this.charRig?.allBoneNames.length ?? 0,
              totalTracks: c.clip.tracks.length,
              hipScaleRatio: isFbxWalk ? walkHipRatio : 1,
            },
            rawSourceClip: isFbxWalk && rawWalkClip ? rawWalkClip : c.clip,
            sourceRig: isFbxWalk ? walkSourceRig : this.charRig,
            sourceObject: isFbxWalk ? walkSourceObj : null,
            activeClip: c.clip,
          };
        });
      }

      this.rebuildSkeletonHelper();
      this.applyWireframe(this.showWireframe);
      this.applyFacingAndGround();

      const startClip = this.clipRecords.find((r) => r.item.id === 'pose_walk_fbx') ?? this.clipRecords[0];
      if (startClip) {
        this.selectClip(startClip.item.id, 0.12);
      }

      this.setCameraPreset('iso');
      this.loadingLabel = null;
      this.lastNotice = this.poseReport
        ? `تمت قراءة وضعية المشي (الرجل ${this.poseReport.frontLeg === 'left' ? 'اليسرى' : 'اليمنى'} للأمام) وتثبيت القناصة بصلابة تامة، ومطابقة Walk With Rifle عند ${this.poseReport.matchedPhasePct}% من الدورة.`
        : 'تم تحميل شخصيتك بنجاح بنسب أصلية 1:1:1.';
      this.emitState();
    } catch (err) {
      this.loadingLabel = null;
      this.lastError = err instanceof Error ? err.message : 'تعذّر تحميل ملف القناص.';
      // Fall back to default soldier only if the sniper GLB failed to load
      if (!this.charModel) {
        this.loadDefaultCharacter();
      }
      this.emitState();
    }
  }

  public loadDefaultCharacter(): void {
    this.clearActiveCharacter();
    this.lastError = null;
    this.poseReport = null;
    this.poseData = null;
    this.autoRigged = false;

    const builtin = createDefaultTacticalCharacter();
    this.charWrapper = builtin.wrapper;
    this.charModel = builtin.model;
    this.charRig = builtin.rig;
    this.charInfo = builtin.info;
    this.muzzlePoint = builtin.muzzlePoint;
    this.facingOffsetDeg = 0;

    this.scene.add(this.charWrapper);
    this.mixer = new THREE.AnimationMixer(this.charModel);

    this.clipRecords = builtin.clips.map((c) => ({
      item: {
        id: c.id,
        name: c.name,
        slot: c.slot,
        source: 'builtin',
        duration: Number(c.clip.duration.toFixed(2)),
        matchedBones: builtin.rig.allBoneNames.length,
        totalTracks: c.clip.tracks.length,
        hipScaleRatio: 1,
      },
      rawSourceClip: c.clip,
      sourceRig: builtin.rig,
      activeClip: c.clip,
    }));

    this.rebuildSkeletonHelper();
    this.applyWireframe(this.showWireframe);
    this.selectClip('builtin_walk', 0.15);
    this.applyFacingAndGround();
    this.lastNotice = 'تم تحميل الجندي الافتراضي الجاهز. يمكنك العودة لشخصيتك (القناص) في أي وقت.';
    this.emitState();
  }

  public async importCharacterFile(file: File): Promise<void> {
    this.lastError = null;
    this.loadingLabel = `جاري قراءة "${file.name}" وتحليل الوضعية...`;
    this.emitState();
    try {
      const loaded = await loadCharacterFile(file, this.doubleSided, this.maxAnisotropy, 1.82);

      // Remember any previously uploaded external motion clips so we can auto-retarget them to the new body!
      const previousUploadedMotions = this.clipRecords.filter((r) => r.item.source === 'uploaded');

      this.clearActiveCharacter();
      this.charWrapper = loaded.wrapper;
      this.charModel = loaded.model;
      this.charRig = loaded.rig;
      this.charInfo = loaded.info;
      this.poseReport = loaded.poseReport;
      this.poseData = loaded.poseData;
      this.autoRigged = loaded.autoRigged;
      this.muzzlePoint = loaded.muzzlePoint;
      this.scene.add(this.charWrapper);
      this.mixer = new THREE.AnimationMixer(this.charModel);

      // If not auto-rigged with a weapon tip, try attaching VFX muzzle anchor to RightHand
      if (!this.muzzlePoint) {
        const handBone = loaded.rig.canonicalToBone.get('RightHand')?.bone;
        if (handBone) {
          const anchor = new THREE.Object3D();
          anchor.name = 'AutoMuzzlePoint';
          anchor.position.set(0, 0.1, 0.35);
          handBone.add(anchor);
          this.muzzlePoint = anchor;
        }
      }

      // Register embedded clips directly (zero retarget needed on same skeleton)
      loaded.embeddedClips.forEach((clip, idx) => {
        const slot = detectSlotFromName(clip.name);
        this.clipRecords.push({
          item: {
            id: `embedded_${idx}_${Date.now()}`,
            name: clip.name || `حركة مدمجة ${idx + 1}`,
            slot,
            source: 'embedded',
            duration: Number(clip.duration.toFixed(2)),
            matchedBones: loaded.rig.allBoneNames.length,
            totalTracks: clip.tracks.length,
            hipScaleRatio: 1,
          },
          rawSourceClip: clip,
          sourceRig: null,
          activeClip: clip,
        });
      });

      // If auto-rigged from a static pose, generate safe companion clips too!
      if (this.poseData) {
        const companions = createPoseCompanionClips(this.poseData, null);
        companions.forEach((c) => {
          this.clipRecords.push({
            item: {
              id: c.id,
              name: c.name,
              slot: c.slot,
              source: 'builtin',
              duration: Number(c.clip.duration.toFixed(2)),
              matchedBones: loaded.rig.allBoneNames.length,
              totalTracks: c.clip.tracks.length,
              hipScaleRatio: 1,
            },
            rawSourceClip: c.clip,
            sourceRig: loaded.rig,
            activeClip: c.clip,
          });
        });
      }

      // Automatically retarget previously uploaded external animations to the newly loaded body!
      if (loaded.rig.allBoneNames.length > 0 && previousUploadedMotions.length > 0) {
        previousUploadedMotions.forEach((prev) => {
          if (this.poseData && prev.sourceObject && prev.sourceRig) {
            const ret = retargetWalkCycleToPoseRig(
              prev.rawSourceClip,
              prev.sourceObject,
              prev.sourceRig,
              this.poseData,
              loaded.rig,
              this.motionAmplitude,
              prev.item.name,
            );
            this.clipRecords.push({
              item: {
                ...prev.item,
                matchedBones: ret.matchedBones,
                hipScaleRatio: ret.hipScaleRatio,
              },
              rawSourceClip: prev.rawSourceClip,
              sourceRig: prev.sourceRig,
              sourceObject: prev.sourceObject,
              activeClip: ret.clip,
            });
          } else {
            const result = retargetAnimationClip(
              prev.rawSourceClip,
              loaded.rig,
              prev.sourceRig,
              this.retargetMode,
              prev.rawSourceClip.name,
            );
            if (result.matchedBones > 0) {
              this.clipRecords.push({
                item: {
                  ...prev.item,
                  matchedBones: result.matchedBones,
                  totalTracks: result.totalTracks,
                  hipScaleRatio: Number(result.hipScaleRatio.toFixed(2)),
                },
                rawSourceClip: prev.rawSourceClip,
                sourceRig: prev.sourceRig,
                activeClip: result.clip,
              });
            }
          }
        });
      }

      this.rebuildSkeletonHelper();
      this.applyWireframe(this.showWireframe);
      this.applyFacingAndGround();

      if (this.clipRecords.length > 0) {
        const walkOrFirst = this.clipRecords.find((r) => r.item.slot === 'walk') ?? this.clipRecords[0];
        this.selectClip(walkOrFirst.item.id, 0.15);
      } else {
        this.activeClipId = null;
      }

      this.setCameraPreset('iso');
      this.loadingLabel = null;
      this.lastNotice = this.autoRigged
        ? `تمت قراءة وضعية "${loaded.info.name}" وبناء هيكل عظام مطابق للوضعية دون تشوه!`
        : `تم إدخال "${loaded.info.name}" بنسب أصلية 1:1:1 دون أي تشوه (${loaded.info.boneCount} عظمة).`;
      this.emitState();
    } catch (err) {
      this.loadingLabel = null;
      this.lastError = err instanceof Error ? err.message : 'تعذّر قراءة ملف الشخصية ثلاثية الأبعاد.';
      this.emitState();
    }
  }

  public async importMotionFiles(files: FileList | File[], preferredSlot?: AnimationSlot): Promise<void> {
    this.lastError = null;
    if (!this.charRig) return;

    if (this.charRig.allBoneNames.length === 0) {
      this.lastError = 'الشخصية الحالية لا تحتوي على هيكل عظام (Rig)، لذا لا يمكن تكييف الحركات عليها.';
      this.emitState();
      return;
    }

    const list = Array.from(files);
    let addedCount = 0;

    for (const file of list) {
      try {
        const loaded = await loadMotionFile(file);
        if (loaded.tempObject) {
          this.tempSourceObjects.push(loaded.tempObject);
        }

        for (let i = 0; i < loaded.clips.length; i++) {
          const rawClip = loaded.clips[i];
          const inferredSlot =
            preferredSlot && preferredSlot !== 'custom'
              ? preferredSlot
              : detectSlotFromName(`${file.name} ${rawClip.name}`);

          const displayName =
            rawClip.name && !/^mixamo\.com$/i.test(rawClip.name)
              ? rawClip.name
              : file.name.replace(/\.[^/.]+$/, '');

          let activeClip: THREE.AnimationClip;
          let matchedBones = 0;
          let totalTracks = rawClip.tracks.length;
          let hipScaleRatio = 1;

          if (this.autoRigged && this.poseData && loaded.sourceRig && loaded.tempObject) {
            const ret = retargetWalkCycleToPoseRig(
              rawClip,
              loaded.tempObject,
              loaded.sourceRig,
              this.poseData,
              this.charRig,
              this.motionAmplitude,
              `retargeted_${displayName}_${Date.now()}`,
            );
            activeClip = ret.clip;
            matchedBones = ret.matchedBones;
            totalTracks = ret.clip.tracks.length;
            hipScaleRatio = ret.hipScaleRatio;
            if (this.poseReport) {
              this.poseReport.matchedPhaseSec = ret.matchedPhaseSec;
              this.poseReport.matchedPhasePct = ret.matchedPhasePct;
            }
          } else {
            const retargeted = retargetAnimationClip(
              rawClip,
              this.charRig,
              loaded.sourceRig,
              this.retargetMode,
              `retargeted_${displayName}_${Date.now()}`,
            );
            activeClip = retargeted.clip;
            matchedBones = retargeted.matchedBones;
            totalTracks = retargeted.totalTracks;
            hipScaleRatio = Number(retargeted.hipScaleRatio.toFixed(2));
          }

          const id = `uploaded_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          this.clipRecords.push({
            item: {
              id,
              name: displayName,
              slot: inferredSlot,
              source: 'uploaded',
              duration: Number(rawClip.duration.toFixed(2)),
              fileName: file.name,
              matchedBones,
              totalTracks,
              hipScaleRatio,
            },
            rawSourceClip: rawClip,
            sourceRig: loaded.sourceRig,
            sourceObject: loaded.tempObject,
            activeClip,
          });
          addedCount += 1;

          if (i === 0 && matchedBones > 0) {
            this.selectClip(id, 0.25);
          }
        }
      } catch (err) {
        this.lastError = err instanceof Error ? err.message : `خطأ أثناء استيراد ${file.name}`;
      }
    }

    if (addedCount > 0) {
      this.lastNotice = `تم تكييف ${addedCount} حركة مع الحفاظ على أطوال عظام شخصيتك دون تشوه.`;
    }
    this.emitState();
  }

  public removeClip(clipId: string): void {
    const idx = this.clipRecords.findIndex((r) => r.item.id === clipId);
    if (idx === -1) return;
    this.clipRecords.splice(idx, 1);

    if (this.activeClipId === clipId) {
      if (this.currentAction) {
        this.currentAction.stop();
        this.currentAction = null;
      }
      if (this.charRig) resetRigToRestPose(this.charRig);
      if (this.clipRecords.length > 0) {
        this.selectClip(this.clipRecords[0].item.id, 0.2);
      } else {
        this.activeClipId = null;
      }
    }
    this.emitState();
  }

  public setClipSlot(clipId: string, slot: AnimationSlot): void {
    const rec = this.clipRecords.find((r) => r.item.id === clipId);
    if (!rec) return;
    rec.item.slot = slot;
    this.emitState();
  }

  public selectClip(clipId: string, fadeDuration = 0.22): void {
    if (!this.mixer || !this.charRig) return;
    const rec = this.clipRecords.find((r) => r.item.id === clipId);
    if (!rec) return;

    const nextAction = this.mixer.clipAction(rec.activeClip);
    nextAction.reset();
    nextAction.setEffectiveTimeScale(this.playbackSpeed);
    nextAction.setEffectiveWeight(1);
    nextAction.loop = THREE.LoopRepeat;
    nextAction.clampWhenFinished = false;

    if (this.currentAction && this.currentAction !== nextAction) {
      this.currentAction.crossFadeTo(nextAction, fadeDuration, false);
    }
    nextAction.play();
    this.currentAction = nextAction;
    this.activeClipId = clipId;
    this.emitState();
  }

  private playSlotAction(slot: AnimationSlot, fade = 0.16, loopOnce = false): boolean {
    if (!this.mixer) return false;
    const rec = this.clipRecords.find((r) => r.item.slot === slot);
    if (!rec) return false;
    if (this.activeClipId === rec.item.id && !loopOnce) return true;

    const nextAction = this.mixer.clipAction(rec.activeClip);
    nextAction.reset();
    nextAction.setEffectiveTimeScale(this.mode === 'play' ? 1.0 : this.playbackSpeed);
    nextAction.setEffectiveWeight(1);
    nextAction.loop = loopOnce ? THREE.LoopOnce : THREE.LoopRepeat;
    nextAction.clampWhenFinished = loopOnce;

    if (this.currentAction && this.currentAction !== nextAction) {
      this.currentAction.crossFadeTo(nextAction, fade, false);
    }
    nextAction.play();
    this.currentAction = nextAction;
    this.activeClipId = rec.item.id;
    return true;
  }

  public setRetargetMode(mode: RetargetMode): void {
    if (this.retargetMode === mode) return;
    this.retargetMode = mode;

    if (this.charRig) {
      const currentId = this.activeClipId;
      this.clipRecords.forEach((rec) => {
        if (rec.item.source === 'uploaded') {
          const result = retargetAnimationClip(
            rec.rawSourceClip,
            this.charRig!,
            rec.sourceRig,
            mode,
            `${rec.rawSourceClip.name}_${mode}_${Date.now()}`,
          );
          rec.activeClip = result.clip;
          rec.item.matchedBones = result.matchedBones;
          rec.item.hipScaleRatio = Number(result.hipScaleRatio.toFixed(2));
        }
      });
      if (currentId) {
        this.selectClip(currentId, 0.12);
      }
    }
    this.emitState();
  }

  private rebuildSkeletonHelper(): void {
    if (this.skeletonHelper) {
      this.scene.remove(this.skeletonHelper);
      this.skeletonHelper.dispose();
      this.skeletonHelper = null;
    }
    if (this.charModel && this.charRig && this.charRig.allBoneNames.length > 0) {
      this.skeletonHelper = new THREE.SkeletonHelper(this.charModel);
      this.skeletonHelper.visible = this.showSkeleton;
      const mat = this.skeletonHelper.material as THREE.LineBasicMaterial;
      mat.depthTest = false;
      mat.transparent = true;
      mat.opacity = 0.85;
      this.scene.add(this.skeletonHelper);
    }
  }

  private applyWireframe(enabled: boolean): void {
    if (!this.charModel) return;
    this.charModel.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh && mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          if ('wireframe' in m) {
            (m as THREE.MeshStandardMaterial).wireframe = enabled;
          }
        });
      }
    });
  }

  private applyDoubleSided(enabled: boolean): void {
    if (!this.charModel) return;
    this.charModel.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh && mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          m.side = enabled ? THREE.DoubleSide : THREE.FrontSide;
          m.needsUpdate = true;
        });
      }
    });
  }

  private applyFacingAndGround(): void {
    if (!this.charWrapper || !this.charModel) return;
    this.charModel.rotation.y = THREE.MathUtils.degToRad(this.facingOffsetDeg);
    if (this.groundSnap) {
      this.charWrapper.position.y = this.mode === 'play' ? this.playerPos.y : 0;
    }
  }

  // --- Public UI Controls ---
  public setPlaying(playing: boolean): void {
    this.isPlaying = playing;
    if (this.currentAction) {
      this.currentAction.paused = !playing;
    }
    this.emitState();
  }

  public setPlaybackSpeed(speed: number): void {
    this.playbackSpeed = THREE.MathUtils.clamp(speed, 0.1, 2.5);
    if (this.currentAction && this.mode === 'studio') {
      this.currentAction.setEffectiveTimeScale(this.playbackSpeed);
    }
    this.emitState();
  }

  public setMotionAmplitude(value: number): void {
    this.motionAmplitude = THREE.MathUtils.clamp(value, 0, 1.15);
    if (this.autoRigged && this.poseData && this.charRig) {
      const currentId = this.activeClipId;
      this.clipRecords.forEach((rec) => {
        if (rec.sourceObject && rec.sourceRig) {
          const ret = retargetWalkCycleToPoseRig(
            rec.rawSourceClip,
            rec.sourceObject,
            rec.sourceRig,
            this.poseData!,
            this.charRig!,
            this.motionAmplitude,
            `${rec.item.name}_${Date.now()}`,
          );
          rec.activeClip = ret.clip;
        }
      });
      if (currentId) {
        this.selectClip(currentId, 0.08);
      }
    }
    this.emitState();
  }

  public setAutoRotate(enabled: boolean): void {
    this.autoRotate = enabled;
    if (this.mode === 'studio') {
      this.controls.autoRotate = !this.isSoftwareGl && enabled;
    }
    this.emitState();
  }

  public setShowSkeleton(enabled: boolean): void {
    this.showSkeleton = enabled;
    if (this.skeletonHelper) this.skeletonHelper.visible = enabled;
    this.emitState();
  }

  public setShowWireframe(enabled: boolean): void {
    this.showWireframe = enabled;
    this.applyWireframe(enabled);
    this.emitState();
  }

  public setDoubleSided(enabled: boolean): void {
    this.doubleSided = enabled;
    this.applyDoubleSided(enabled);
    this.emitState();
  }

  public setGroundSnap(enabled: boolean): void {
    this.groundSnap = enabled;
    this.applyFacingAndGround();
    this.emitState();
  }

  public setFacingOffset(deg: number): void {
    this.facingOffsetDeg = ((deg % 360) + 360) % 360;
    this.applyFacingAndGround();
    this.emitState();
  }

  public setVfxIntensity(value: number): void {
    this.vfx.intensity = THREE.MathUtils.clamp(value, 0.3, 2.0);
    this.emitState();
  }

  public toggleMute(): void {
    this.audio.muted = !this.audio.muted;
    this.playHud.soundMuted = this.audio.muted;
    this.emitState();
  }

  public clearMessages(): void {
    this.lastError = null;
    this.lastNotice = null;
    this.emitState();
  }

  public setMode(mode: AppMode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    this.transitionActive = false;

    if (mode === 'play') {
      this.studioGroup.visible = false;
      this.arenaGroup.visible = true;
      this.controls.enabled = false;
      this.controls.autoRotate = false;
      this.playerPos.set(0, 0, 0);
      this.playerVel.set(0, 0, 0);
      this.playerYaw = 0;
      this.playerGrounded = true;
      this.camOrbitYaw = Math.PI;
      this.camOrbitPitch = 0.24;
      this.resetTargets();
      this.playHud.ammo = this.playHud.maxAmmo;
      this.playHud.health = this.playHud.maxHealth;
      this.playHud.score = 0;
      this.playHud.reloading = false;
      this.scene.fog = new THREE.FogExp2(0x0c0f14, 0.018);
      if (this.charWrapper) {
        this.charWrapper.position.set(0, 0, 0);
        this.charWrapper.rotation.set(0, 0, 0);
      }
      this.playSlotAction('idle', 0.2);
    } else {
      this.studioGroup.visible = true;
      this.arenaGroup.visible = false;
      this.controls.enabled = true;
      this.controls.autoRotate = !this.isSoftwareGl && this.autoRotate;
      this.scene.fog = new THREE.FogExp2(0x0c0f14, 0.032);
      if (this.charWrapper) {
        this.charWrapper.position.set(0, 0, 0);
        this.charWrapper.rotation.set(0, 0, 0);
      }
      this.contactShadow.position.set(0, 0.004, 0);
      this.setCameraPreset('iso');
    }
    this.emitState();
  }

  public resetTargets(): void {
    this.targets.forEach((t) => {
      t.health = t.maxHealth;
      t.alive = true;
      t.hitFlash = 0;
      t.group.visible = true;
      t.group.position.copy(t.basePos);
      t.coreMat.emissive.setHex(0xdc2626);
      t.coreMat.emissiveIntensity = 0.9;
    });
    this.playHud.targetsAlive = this.targets.length;
    this.playHud.targetsTotal = this.targets.length;
    this.emitState();
  }

  public zoomBy(factor: number): void {
    if (this.mode !== 'studio') return;
    _vecA.copy(this.camera.position).sub(this.controls.target);
    const dist = THREE.MathUtils.clamp(_vecA.length() * factor, this.controls.minDistance, this.controls.maxDistance);
    _vecA.setLength(dist);
    this.transitionTarget.copy(this.controls.target);
    this.transitionPos.copy(this.controls.target).add(_vecA);
    this.transitionActive = true;
  }

  public setCameraPreset(preset: CameraPreset): void {
    if (this.mode !== 'studio') return;
    this.transitionTarget.set(0, 0.96, 0);
    switch (preset) {
      case 'front':
        this.transitionPos.set(0, 1.35, 3.8);
        break;
      case 'side':
        this.transitionPos.set(3.8, 1.35, 0);
        break;
      case 'back':
        this.transitionPos.set(0, 1.35, -3.8);
        break;
      case 'top':
        this.transitionPos.set(0, 4.9, 1.6);
        break;
      case 'closeup':
        this.transitionTarget.set(0, 1.32, 0);
        this.transitionPos.set(0.9, 1.48, 1.85);
        break;
      case 'iso':
      default:
        this.transitionPos.set(2.35, 1.85, 3.65);
        break;
    }
    this.transitionActive = true;
  }

  // --- Combat & VFX Actions ---
  public triggerShoot(): void {
    if (this.shootCooldown > 0 || this.reloadTimer > 0) return;

    if (this.mode === 'play') {
      if (this.playHud.ammo <= 0) {
        this.triggerReload();
        return;
      }
      this.playHud.ammo -= 1;
      this.shootCooldown = 0.14;
      this.actionLockTimer = 0.24;
      this.camShake = 0.12;
      this.playHud.activeAction = 'إطلاق نار';
      this.playSlotAction('shoot', 0.08, true);
    } else {
      this.shootCooldown = 0.25;
    }

    this.audio.playShoot();

    const origin = this.getMuzzleWorldPos();
    if (this.mode === 'play') {
      // Aim forward in camera look direction
      _forward.set(-Math.sin(this.camOrbitYaw), -Math.sin(this.camOrbitPitch) * 0.35, -Math.cos(this.camOrbitYaw)).normalize();
      this.playerYaw = Math.atan2(_forward.x, _forward.z);
    } else if (this.charWrapper) {
      this.charWrapper.getWorldDirection(_forward).normalize();
      if (this.facingOffsetDeg !== 0) {
        _forward.applyAxisAngle(_up, THREE.MathUtils.degToRad(this.facingOffsetDeg));
      }
    } else {
      _forward.set(0, 0, 1);
    }

    this.vfx.triggerMuzzleFlash(origin, _forward);

    if (this.mode === 'play') {
      // Raycast hit against living target drones
      this.raycaster.set(origin, _forward);
      this.raycaster.far = 42;
      let hitTarget: TargetDrone | null = null;
      let minDist = Infinity;

      for (const target of this.targets) {
        if (!target.alive) continue;
        _vecA.copy(target.group.position);
        _vecA.y += 1.45;
        const distToRay = this.raycaster.ray.distanceToPoint(_vecA);
        const along = _vecB.copy(_vecA).sub(origin).dot(_forward);
        if (along > 0 && distToRay < target.radius && along < minDist) {
          minDist = along;
          hitTarget = target;
        }
      }

      if (hitTarget) {
        this.damageTarget(hitTarget, 1, _vecC.copy(origin).addScaledVector(_forward, minDist));
      } else {
        // Impact spark on floor/distance
        const impact = _vecC.copy(origin).addScaledVector(_forward, 18);
        impact.y = Math.max(0.08, impact.y);
        this.vfx.spawnImpactSparks(impact, 0xfbbf24, 8);
      }
    }
    this.emitState();
  }

  public triggerMelee(): void {
    if (this.meleeCooldown > 0) return;
    this.meleeCooldown = 0.55;
    this.actionLockTimer = 0.45;
    this.audio.playMelee();

    if (this.charWrapper) {
      _vecA.copy(this.charWrapper.position);
      _forward.set(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw)).normalize();
      if (this.mode === 'studio') {
        _forward.set(0, 0, 1).applyAxisAngle(_up, THREE.MathUtils.degToRad(this.facingOffsetDeg));
      }
      this.vfx.triggerMeleeSlash(_vecA, _forward);
    }

    if (this.mode === 'play') {
      this.camShake = 0.16;
      this.playHud.activeAction = 'قتال قريب';
      this.playSlotAction('melee', 0.08, true);

      for (const target of this.targets) {
        if (!target.alive) continue;
        const dist = target.group.position.distanceTo(this.playerPos);
        if (dist < 3.4) {
          _vecB.copy(target.group.position);
          _vecB.y += 1.4;
          this.damageTarget(target, 2, _vecB);
        }
      }
      this.emitState();
    }
  }

  public triggerReload(): void {
    if (this.reloadTimer > 0 || this.playHud.ammo >= this.playHud.maxAmmo) return;
    this.reloadTimer = 1.05;
    this.playHud.reloading = true;
    this.playHud.activeAction = 'إعادة تعبئة';
    this.audio.playReload();
    this.emitState();
  }

  private damageTarget(target: TargetDrone, amount: number, hitPoint: THREE.Vector3): void {
    target.health -= amount;
    target.hitFlash = 0.16;
    this.playHud.hitFlash = true;
    window.setTimeout(() => {
      this.playHud.hitFlash = false;
    }, 110);

    this.vfx.spawnImpactSparks(hitPoint, 0xff9b38, 16);

    if (target.health <= 0) {
      target.alive = false;
      target.group.visible = false;
      this.playHud.score += 100;
      this.playHud.targetsAlive = this.targets.filter((t) => t.alive).length;
      this.audio.playTargetDown();
      this.vfx.spawnShockwave(target.group.position, 0xef4444, 4.4);
      this.vfx.spawnImpactSparks(hitPoint, 0xff5a1f, 26);

      if (this.playHud.targetsAlive === 0) {
        window.setTimeout(() => {
          if (!this.disposed && this.mode === 'play') {
            this.resetTargets();
          }
        }, 1400);
      }
    } else {
      this.playHud.score += 20;
      this.audio.playHit();
    }
  }

  private getMuzzleWorldPos(): THREE.Vector3 {
    const out = new THREE.Vector3();
    if (this.muzzlePoint) {
      this.muzzlePoint.getWorldPosition(out);
      return out;
    }
    if (this.charWrapper) {
      out.copy(this.charWrapper.position);
      out.y += 1.28;
      _vecB.set(0, 0, 0.72).applyAxisAngle(_up, this.mode === 'play' ? this.playerYaw : THREE.MathUtils.degToRad(this.facingOffsetDeg));
      out.add(_vecB);
      return out;
    }
    return out.set(0, 1.3, 0.6);
  }

  private updatePlayMode(dt: number): void {
    // Cooldowns
    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.playHud.ammo = this.playHud.maxAmmo;
        this.playHud.reloading = false;
        this.emitState();
      }
    }
    if (this.actionLockTimer > 0) {
      this.actionLockTimer -= dt;
    }

    // Camera-relative movement input
    let inputForward = 0;
    let inputRight = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inputForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inputForward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inputRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inputRight -= 1;

    const isRunning = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const maxSpeed = isRunning ? 8.2 : 4.6;

    _forward.set(-Math.sin(this.camOrbitYaw), 0, -Math.cos(this.camOrbitYaw)).normalize();
    _right.set(Math.cos(this.camOrbitYaw), 0, -Math.sin(this.camOrbitYaw)).normalize();
    _moveDir.set(0, 0, 0).addScaledVector(_forward, inputForward).addScaledVector(_right, inputRight);

    const hasInput = _moveDir.lengthSq() > 0.01;
    if (hasInput) {
      _moveDir.normalize();
      const targetVx = _moveDir.x * maxSpeed;
      const targetVz = _moveDir.z * maxSpeed;
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, targetVx, 11, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, targetVz, 11, dt);

      const targetYaw = Math.atan2(_moveDir.x, _moveDir.z);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, dt * 12);
    } else {
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, 0, 12, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, 0, 12, dt);
    }

    // Gravity & Jump
    if (!this.playerGrounded) {
      this.playerVel.y -= 20 * dt;
    }

    const nextX = this.playerPos.x + this.playerVel.x * dt;
    const nextZ = this.playerPos.z + this.playerVel.z * dt;
    const nextY = this.playerPos.y + this.playerVel.y * dt;

    // Simple barricade collision
    let blockedX = false;
    let blockedZ = false;
    const pr = 0.45;
    for (const box of this.barricades) {
      if (nextX > box.min.x - pr && nextX < box.max.x + pr && this.playerPos.z > box.min.z - pr && this.playerPos.z < box.max.z + pr) {
        blockedX = true;
      }
      if (this.playerPos.x > box.min.x - pr && this.playerPos.x < box.max.x + pr && nextZ > box.min.z - pr && nextZ < box.max.z + pr) {
        blockedZ = true;
      }
    }

    if (!blockedX) this.playerPos.x = nextX;
    if (!blockedZ) this.playerPos.z = nextZ;

    // Arena circular boundary
    const distSq = this.playerPos.x * this.playerPos.x + this.playerPos.z * this.playerPos.z;
    if (distSq > 19.2 * 19.2) {
      const len = Math.sqrt(distSq);
      this.playerPos.x = (this.playerPos.x / len) * 19.2;
      this.playerPos.z = (this.playerPos.z / len) * 19.2;
    }

    if (nextY <= 0) {
      this.playerPos.y = 0;
      this.playerVel.y = 0;
      this.playerGrounded = true;
    } else {
      this.playerPos.y = nextY;
    }

    if (this.charWrapper) {
      this.charWrapper.position.copy(this.playerPos);
      this.charWrapper.rotation.y = this.playerYaw;
    }
    this.contactShadow.position.set(this.playerPos.x, 0.008, this.playerPos.z);

    // Select locomotion clip when not locked by shoot/melee
    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    this.playHud.speedRatio = THREE.MathUtils.clamp(horizSpeed / 8.2, 0, 1);

    if (this.actionLockTimer <= 0) {
      if (!this.playerGrounded) {
        this.playSlotAction('jump', 0.12);
        this.playHud.activeAction = 'قفز';
      } else if (horizSpeed > 5.4) {
        this.playSlotAction('run', 0.18);
        if (this.currentAction && this.autoRigged) {
          this.currentAction.setEffectiveTimeScale(1.48);
        }
        this.playHud.activeAction = 'جري';
      } else if (horizSpeed > 0.45) {
        this.playSlotAction('walk', 0.18);
        if (this.currentAction && this.autoRigged) {
          this.currentAction.setEffectiveTimeScale(1.0);
        }
        this.playHud.activeAction = 'مشي';
      } else {
        this.playSlotAction('idle', 0.22);
        this.playHud.activeAction = 'وقوف';
      }
    }

    // Smooth over-the-shoulder third-person chase camera
    const camDist = 4.6;
    const camHeight = 2.0 + Math.sin(this.camOrbitPitch) * 2.2;
    _camGoalTarget.set(this.playerPos.x, this.playerPos.y + 1.38, this.playerPos.z);
    _camGoalPos.set(
      this.playerPos.x + Math.sin(this.camOrbitYaw) * camDist,
      Math.max(0.85, this.playerPos.y + camHeight),
      this.playerPos.z + Math.cos(this.camOrbitYaw) * camDist,
    );

    if (this.camShake > 0) {
      this.camShake = Math.max(0, this.camShake - dt * 1.4);
      _camGoalPos.x += (Math.random() - 0.5) * this.camShake;
      _camGoalPos.y += (Math.random() - 0.5) * this.camShake * 0.65;
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camGoalPos.x, 9, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camGoalPos.y, 9, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camGoalPos.z, 9, dt);
    this.camera.lookAt(_camGoalTarget);

    // Animate target drones
    const tNow = performance.now() * 0.002;
    this.targets.forEach((t) => {
      if (!t.alive) return;
      t.ring.rotation.y = tNow + t.phase;
      t.ring.rotation.x = Math.sin(tNow * 1.4 + t.phase) * 0.4;
      t.core.position.y = 1.48 + Math.sin(tNow * 2.1 + t.phase) * 0.09;
      if (t.hitFlash > 0) {
        t.hitFlash = Math.max(0, t.hitFlash - dt);
        t.coreMat.emissive.setHex(0xffffff);
        t.coreMat.emissiveIntensity = 2.6;
      } else {
        t.coreMat.emissive.setHex(0xdc2626);
        t.coreMat.emissiveIntensity = 0.9;
      }
    });

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer > 0.12) {
      this.hudSyncTimer = 0;
      this.emitState();
    }
  }

  private readonly tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (this.shootCooldown > 0) this.shootCooldown = Math.max(0, this.shootCooldown - dt);
    if (this.meleeCooldown > 0) this.meleeCooldown = Math.max(0, this.meleeCooldown - dt);

    // Animation Mixer update
    if (this.mixer && this.isPlaying) {
      this.mixer.update(dt);
    }

    // Studio mode auto-VFX preview when viewing Shoot or Melee clips
    if (this.mode === 'studio' && this.isPlaying && this.activeClipId) {
      const rec = this.clipRecords.find((r) => r.item.id === this.activeClipId);
      if (rec && (rec.item.slot === 'shoot' || rec.item.slot === 'melee')) {
        this.studioVfxTimer -= dt;
        if (this.studioVfxTimer <= 0) {
          if (rec.item.slot === 'shoot') {
            this.studioVfxTimer = Math.max(0.32, rec.item.duration);
            const origin = this.getMuzzleWorldPos();
            _forward.set(0, 0, 1).applyAxisAngle(_up, THREE.MathUtils.degToRad(this.facingOffsetDeg));
            this.vfx.triggerMuzzleFlash(origin, _forward);
          } else {
            this.studioVfxTimer = Math.max(0.7, rec.item.duration);
            if (this.charWrapper) {
              _forward.set(0, 0, 1).applyAxisAngle(_up, THREE.MathUtils.degToRad(this.facingOffsetDeg));
              this.vfx.triggerMeleeSlash(this.charWrapper.position, _forward);
            }
          }
        }
      }
    }

    // Turntable gentle ring tick sync
    if (this.mode === 'studio') {
      if (this.autoRotate && this.isSoftwareGl) {
        // Software GL stays smooth without autoRotate churn
      } else {
        this.turntableDisc.rotation.y = this.controls.autoRotate ? this.turntableDisc.rotation.y + dt * 0.28 : this.turntableDisc.rotation.y;
      }

      if (this.transitionActive) {
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.transitionPos.x, 7.5, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.transitionPos.y, 7.5, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.transitionPos.z, 7.5, dt);
        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.transitionTarget.x, 7.5, dt);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.transitionTarget.y, 7.5, dt);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.transitionTarget.z, 7.5, dt);
        if (
          this.camera.position.distanceTo(this.transitionPos) < 0.025 &&
          this.controls.target.distanceTo(this.transitionTarget) < 0.025
        ) {
          this.transitionActive = false;
        }
      }
      this.controls.update();
    } else {
      this.updatePlayMode(dt);
    }

    this.vfx.update(dt);
    this.renderer.render(this.scene, this.camera);
    this.pacer.schedule(this.tick);
  };

  private readonly onResize = (): void => {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
      return;
    }
    this.keys.add(e.code);

    if (this.mode === 'play') {
      if (e.code === 'Space' && this.playerGrounded) {
        e.preventDefault();
        this.playerVel.y = 8.4;
        this.playerGrounded = false;
        this.audio.playJump();
      } else if (e.code === 'KeyF') {
        this.triggerShoot();
      } else if (e.code === 'KeyE') {
        this.triggerMelee();
      } else if (e.code === 'KeyR') {
        this.triggerReload();
      }
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private readonly onPointerDown = (e: PointerEvent): void => {
    if (this.mode !== 'play') return;
    this.pointerDown = true;
    this.pointerMoved = false;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    if (this.mode !== 'play' || !this.pointerDown) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) this.pointerMoved = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.camOrbitYaw -= dx * 0.0055;
    this.camOrbitPitch = THREE.MathUtils.clamp(this.camOrbitPitch + dy * 0.004, -0.1, 0.72);
  };

  private readonly onPointerUp = (): void => {
    if (this.mode === 'play' && this.pointerDown && !this.pointerMoved) {
      this.triggerShoot();
    }
    this.pointerDown = false;
  };

  private readonly onContextLost = (e: Event): void => {
    e.preventDefault();
    this.pacer.cancel();
  };

  private readonly onContextRestored = (): void => {
    this.pacer.schedule(this.tick);
  };

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  public getSnapshot(): SceneSnapshot {
    return {
      character: this.charInfo,
      poseReport: this.poseReport ? { ...this.poseReport } : null,
      clips: this.clipRecords.map((r) => ({ ...r.item })),
      activeClipId: this.activeClipId,
      isPlaying: this.isPlaying,
      playbackSpeed: this.playbackSpeed,
      motionAmplitude: this.motionAmplitude,
      autoRotate: this.autoRotate,
      showSkeleton: this.showSkeleton,
      showWireframe: this.showWireframe,
      doubleSided: this.doubleSided,
      groundSnap: this.groundSnap,
      preserveProportions: this.preserveProportions,
      facingOffsetDeg: this.facingOffsetDeg,
      retargetMode: this.retargetMode,
      vfxIntensity: this.vfx.intensity,
      mode: this.mode,
      isSoftwareGl: this.isSoftwareGl,
      loadingLabel: this.loadingLabel,
      playHud: { ...this.playHud },
      lastError: this.lastError,
      lastNotice: this.lastNotice,
    };
  }

  private emitState(): void {
    this.onStateChange(this.getSnapshot());
  }

  public dispose(): void {
    this.disposed = true;
    this.pacer.cancel();
    const dom = this.renderer.domElement;
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.clearActiveCharacter();
    this.tempSourceObjects.forEach((o) => disposeObject3D(o));
    this.tempSourceObjects = [];
    this.vfx.dispose();
    this.audio.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
