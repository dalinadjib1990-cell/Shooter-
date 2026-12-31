import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  WEAPON_ORDER,
  WEAPON_SPECS,
  type AnimationSlot,
  type AppMode,
  type AudioSlot,
  type CameraPreset,
  type CharacterInfo,
  type CharacterPresetId,
  type ClipItem,
  type PlayHudState,
  type PoseReport,
  type RetargetMode,
  type SceneSnapshot,
  type WarriorAnimManifestEntry,
  type WeaponClass,
  type WeaponId,
} from '../types';
import {
  createDesertWarriorProceduralFallbacks,
  loadDesertWarriorAnimClip,
  loadDesertWarriorCharacter,
  loadDesertWarriorManifest,
} from './desertWarriorLoader';
import { attachDesertWarriorWeapons, type AttachedWeaponRig } from './desertWarriorWeapons';
import {
  applyWeaponFingerGrip,
  buildArmedCrouchClip,
  buildArmedRunClip,
  buildCombatGuardWalkClip,
  solveLeftHandIK,
  type ArmBonesForIK,
} from './weaponGripAndIK';
import { ShooterAudio, type MeleeSfxKind } from './audio';
import { EnemyManager, type EnemyArchetypeId, type EnemyCombatRole } from './enemySystem';
import { GamepadController, type GamepadAction, type GamepadBindings } from './gamepadController';
import { WORLD_CATALOG, WorldManager, type WorldId } from './worldManager';
import {
  buildCoverNodes,
  buildFuelBarrelMesh,
  buildMissionCoverMeshes,
  buildSectorGateMesh,
  findNearestCoverNode,
  findNextCoverNode,
  hasLineOfSight,
  isShotBlockedByCover,
  type CoverNode,
} from './coverSystem';
import { MISSION_CATALOG, type MissionCoverHint, type MissionId } from './missionSystem';
import { OPEN_WORLD_SECTORS, type SectorId } from './openWorldSystem';
import type { ElevatedSurface } from './battlefieldLevel';
import {
  TacticalAnimStateMachine,
  buildTacticalSupplementalClips,
} from './tacticalStateMachine';
import {
  resetRigToRestPose,
  retargetAnimationClip,
  type RigSnapshot,
} from './boneRetargeter';
import {
  disposeObject3D,
  loadCharacterFile,
  loadCharacterFromUrl,
  loadMotionFile,
  loadMotionFromUrl,
  loadWeaponFile,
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
import {
  COMBAT_MOVES,
  DesertWarriorCombatController,
  classifyStickDirection,
  type CombatMoveSpec,
  type CombatSyncEvent,
  type MoveDirection,
} from './combatSystem';

interface StoredClipRecord {
  item: ClipItem;
  rawSourceClip: THREE.AnimationClip | null;
  sourceRig: RigSnapshot | null;
  sourceObject?: THREE.Object3D | null;
  activeClip: THREE.AnimationClip | null;
  manifestEntry?: WarriorAnimManifestEntry;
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
  velX?: number;
  velZ?: number;
  staggerTimer?: number;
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
  private readonly isMobileDevice: boolean;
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
  private readonly customWorldGroup = new THREE.Group();
  private readonly missionCoverGroup = new THREE.Group();
  private readonly worldManager = new WorldManager();
  private activeWorldId: WorldId = 'training_arena';
  private worldColliders: THREE.Box3[] = [];
  private missionCoverColliders: THREE.Box3[] = [];
  private worldCoverHints: MissionCoverHint[] = [];
  private elevatedSurfaces: ElevatedSurface[] = [];
  private dustPoints: THREE.Points | null = null;
  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private coverNodes: CoverNode[] = [];
  private activeCover: CoverNode | null = null;
  private coverSlideOffset = 0;
  private coverDashTarget: CoverNode | null = null;
  private autoCoverCooldown = 0;
  private aimAssistEnabled = (() => {
    try {
      const saved = typeof window !== 'undefined' ? window.localStorage.getItem('sw_aim_assist_enabled') : null;
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  })();
  private lockedTargetId: string | null = null;
  private hasLockedTargetPos = false;
  private readonly _assistEye = new THREE.Vector3();
  private readonly _assistChest = new THREE.Vector3();
  private readonly _assistProj = new THREE.Vector3();
  private readonly _assistShotPos = new THREE.Vector3();
  private readonly _screenCenter = new THREE.Vector2(0, 0);
  private readonly _aimPointScratch = new THREE.Vector3();
  private readonly _aimDirScratch = new THREE.Vector3();
  private readonly _boneWorldScratch = new THREE.Vector3();
  private readonly _groundRayOrigin = new THREE.Vector3();
  private readonly _downDir = new THREE.Vector3(0, -1, 0);
  private readonly _groundRaycaster = new THREE.Raycaster();
  private readonly _wallPtScratch = new THREE.Vector3();
  private smoothFootGroundOffset = 0;
  private currentGroundY = 0;
  // Dynamic Crouch Hide (0) <-> Peek Over Cover (1) blend & camera pull-in state
  private coverPeekBlend = 0;
  private coverPeekLiftY = 0;
  private coverPeekHoldTimer = 0;
  private stablePeekSide: 'left' | 'right' | 'center' | 'none' = 'none';
  private peekSideCooldown = 0;
  private smoothCamDist = 5.2;
  // Isolated Recoil & Camera Shake offsets (applied STRICTLY onto weaponPivot / post-raycast camera -> ZERO feedback loop!)
  private weaponRecoilPitch = 0;
  private weaponRecoilBack = 0;
  private readonly _cleanCamPos = new THREE.Vector3();
  private readonly _cleanCamTarget = new THREE.Vector3();
  private readonly _camShakeOffset = new THREE.Vector3();
  private readonly _camRayDir = new THREE.Vector3();
  private readonly _camRayHit = new THREE.Vector3();
  private readonly _camPullRay = new THREE.Ray();
  private readonly coverMarkerMesh: THREE.Mesh;
  private activeMissionId: MissionId | null = null;
  private missionWaveIndex = 0;
  private missionVictory = false;
  private missionWaveSpawning = false;
  private readonly heroFsm = new TacticalAnimStateMachine();
  private footstepAccum = 0;
  private slideTimer = 0;
  private readonly sectorPropsGroup = new THREE.Group();
  private fuelBarrels: Array<{ group: THREE.Group; pos: THREE.Vector3; hp: number; exploded: boolean }> = [];
  private activeSectorId: SectorId | null = null;
  private sectorSurface: 'sand' | 'asphalt' | 'grass' | 'gravel' = 'sand';
  private nearbyGateSectorId: SectorId | null = null;
  private worldSpawnPoints: THREE.Vector3[] = [];
  private activeArenaRadius = 19.2;
  private readonly turntableDisc: THREE.Mesh;
  private readonly contactShadow: THREE.Mesh;
  private readonly targets: TargetDrone[] = [];
  private readonly barricades: THREE.Box3[] = [];

  // Active character & animation state
  private charWrapper: THREE.Group | null = null;
  private charModel: THREE.Group | null = null;
  private charRig: RigSnapshot | null = null;
  private activePreset: CharacterPresetId = 'sniper';
  private desertWarriorLoading = false;
  private weaponClass: WeaponClass = 'unarmed';
  private weaponId: WeaponId = 'unarmed';
  private backWeaponId: WeaponId | null = 'assault_rifle';
  private weaponSwapTimer = 0;
  private pendingSwapWeaponId: WeaponId | null = null;
  private weaponRig: AttachedWeaponRig | null = null;
  private armBonesIK: ArmBonesForIK | null = null;
  private smoothLeftIkWeight = 0;
  private smoothRightGripWeight = 0;
  private readonly _supportAnchorPos = new THREE.Vector3();
  private readonly _weaponFwdWorld = new THREE.Vector3();
  private readonly _charFwdWorld = new THREE.Vector3();
  private readonly _muzzleScratch = new THREE.Vector3();
  private reloadDurationTotal = 1.25;
  private magAmmoMap: Record<WeaponId, number> = this.createInitialMagAmmo();
  private reserveAmmoMap: Record<WeaponId, number> = this.createInitialReserveAmmo();
  private restHipsPosition = new THREE.Vector3(0, 12.8, 0);
  private animManifest: WarriorAnimManifestEntry[] = [];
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
  private previousAction: THREE.AnimationAction | null = null;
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
  private loadingProgress = 0;
  private bootReady = false;
  private renderPaused = true;
  private lastError: string | null = null;
  private lastNotice: string | null = null;
  private touchControlsEnabled = true;

  // Smooth camera transitions
  private transitionActive = false;
  private readonly transitionPos = new THREE.Vector3();
  private readonly transitionTarget = new THREE.Vector3();

  // Play mode physics, combat state machine & virtual touch inputs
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

  // Virtual touch controls state
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private virtualSprint = false;
  private virtualCrouch = false;
  private virtualCrawl = false;
  private virtualAim = false;
  private virtualBlock = false;
  private virtualFireHold = false;

  // Combat combo, triple-kick chain, vaulting & hitbox tracking
  private comboStep = 0;
  private punchStep = 0;
  private kickStep = 0;
  private elbowStep = 0;
  private breakdanceStep = 0;
  private deathStep = 0;
  private shootAltToggle = false;
  private sharpTurnCooldown = 0;
  private wasGrounded = true;
  private nearObstacle = false;
  private tripleKickQueue: Array<{
    clipId: string;
    labelAr: string;
    damage: number;
    duration: number;
    range: number;
    timeScale: number;
  }> = [];
  private tripleKickTimer = 0;
  private comboWindowTimer = 0;
  private counterWindowTimer = 0;
  private isDeadState = false;
  private readonly combat = new DesertWarriorCombatController();
  private powerChargeHeld = false;
  private lastDefenseTapAt = 0;
  private touchSensitivity = 1.0;
  private combatMode: 'unarmed' | 'armed' = 'unarmed';
  private lastArmedWeaponId: WeaponId = 'assault_rifle';
  private readonly enemyManager: EnemyManager;
  private readonly gamepad: GamepadController;
  private gamepadLookX = 0;
  private gamepadLookY = 0;
  private gamepadMoveX = 0;
  private gamepadMoveY = 0;
  private hitStopTimer = 0;
  private activeStrike: {
    id: string;
    sfxKind: MeleeSfxKind;
    damage: number;
    whooshFrac: number;
    whooshFired: boolean;
    impactSoundFired: boolean;
    hitStart: number;
    hitEnd: number;
    range: number;
    arcDot: number;
    knockback: number;
    staggerSec: number;
    hitIds: Set<number>;
    duration: number;
    elapsed: number;
    targetPos?: THREE.Vector3;
    closeDist?: number;
    closeSpeed?: number;
  } | null = null;

  private playHud: PlayHudState = {
    health: 100,
    maxHealth: 100,
    ammo: 30,
    maxAmmo: 30,
    reserveAmmo: 150,
    reloadProgress: 0,
    weaponId: 'unarmed',
    backWeaponId: 'assault_rifle',
    weaponSwitching: false,
    score: 0,
    targetsAlive: 8,
    targetsTotal: 8,
    reloading: false,
    activeAction: 'وقوف',
    hitFlash: false,
    speedRatio: 0,
    soundMuted: false,
    weaponClass: 'unarmed',
    comboStep: 0,
    isAiming: false,
    isBlocking: false,
    isCrouching: false,
    isCrawling: false,
    isSprinting: false,
    counterReady: false,
    lastDamageDealt: 0,
    stateName: 'idle',
    tripleKickActive: false,
    nearObstacle: false,
    combatState: 'idle',
    comboChainName: '',
    powerCharge: 0,
    powerCooldown: 0,
    dodgeIFrame: false,
    blockLevel: 'none',
    combatMode: 'unarmed',
    enemiesAlive: 0,
    enemiesTotal: 0,
    enemyLoading: false,
    gamepadConnected: false,
    gamepadName: '',
    activeWorldId: 'training_arena',
    worldLoading: false,
    lastHitHeadshot: false,
    aimAssistEnabled: true,
  };

  private createInitialMagAmmo(): Record<WeaponId, number> {
    const out = {} as Record<WeaponId, number>;
    WEAPON_ORDER.forEach((id) => {
      out[id] = WEAPON_SPECS[id].maxAmmo;
    });
    return out;
  }

  private createInitialReserveAmmo(): Record<WeaponId, number> {
    const out = {} as Record<WeaponId, number>;
    WEAPON_ORDER.forEach((id) => {
      out[id] = WEAPON_SPECS[id].reserveAmmo;
    });
    return out;
  }

  private syncAmmoHud(): void {
    const spec = WEAPON_SPECS[this.weaponId];
    this.playHud.weaponId = this.weaponId;
    this.playHud.weaponClass = spec.weaponClass;
    this.playHud.backWeaponId = this.backWeaponId;
    this.playHud.ammo = this.magAmmoMap[this.weaponId] ?? 0;
    this.playHud.maxAmmo = spec.maxAmmo;
    this.playHud.reserveAmmo = this.reserveAmmoMap[this.weaponId] ?? 0;
  }

  constructor(container: HTMLElement, onStateChange: (snapshot: SceneSnapshot) => void) {
    this.container = container;
    this.onStateChange = onStateChange;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.isMobileDevice =
      typeof window !== 'undefined' &&
      ((window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
        navigator.maxTouchPoints > 0 ||
        window.innerWidth <= 920);
    // Defer bulk audio fetching until hero GLB & core combat clips finish on mobile networks
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        if (!this.disposed) this.audio.preloadDefaultAssets();
      }, 1400);
    }

    this.gamepad = new GamepadController((connected, name) => {
      this.playHud.gamepadConnected = connected;
      this.playHud.gamepadName = name;
      if (!this.disposed) this.emitState();
    });

    this.scene = new THREE.Scene(); // pre-initialized below
    this.enemyManager = new EnemyManager(this.scene, {
      onEnemyShoot: (from, to, damage, isRobot) => {
        if (this.mode !== 'play') return;
        this.audio.playShoot(isRobot ? 'bullpup' : 'smg');
        const dir = to.clone().sub(from).normalize();
        this.vfx.triggerMuzzleFlash(from, dir);

        // Real cover protection: ducking behind sandbag/wall/vehicle intercepts incoming shots!
        const isPeeking = this.virtualAim || this.virtualFireHold;
        if (isShotBlockedByCover(from, this.activeCover, isPeeking) && this.activeCover) {
          const hitPt = this.activeCover.position
            .clone()
            .addScaledVector(this.activeCover.normal, -0.58)
            .add(new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.72 + Math.random() * 0.35, 0));
          this.vfx.spawnCoverDust(hitPt);
          this.camShake = Math.max(this.camShake, 0.03);
          return;
        }

        // Only register damage if shot actually lands near player body
        const distToPlayer = to.distanceTo(this.playerPos.clone().add(new THREE.Vector3(0, isPeeking ? 1.25 : 1.05, 0)));
        if (distToPlayer < 1.15) {
          this.applyIncomingPlayerDamage(damage);
        }
      },
      onEnemyMeleeHit: (damage, enemyPos) => {
        if (this.mode !== 'play') return;
        if (enemyPos.distanceTo(this.playerPos) <= 3.1) {
          this.applyIncomingPlayerDamage(damage);
        }
      },
      onEnemyDefeated: () => {
        this.playHud.score += 150;
        this.playHud.enemiesAlive = this.enemyManager.aliveCount;
        this.playHud.enemiesTotal = this.enemyManager.enemies.length;
        this.syncBossHud();
        this.checkMissionWaveAdvance();
        this.emitState();
      },
    });

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !this.isMobileDevice,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, this.isMobileDevice ? 1.35 : 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = this.isMobileDevice ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    this.maxAnisotropy = Math.min(this.renderer.capabilities.getMaxAnisotropy(), this.isMobileDevice ? 4 : 8);
    this.worldManager.setRenderer(this.renderer);
    this.worldManager.setMobile(this.isMobileDevice);

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Scene & Atmosphere (this.scene initialized above before EnemyManager)
    this.scene.background = new THREE.Color(0x0c0f14);
    this.scene.fog = new THREE.FogExp2(0x0c0f14, 0.032);

    // Mandatory studio environment map on every device
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Camera (far=240 accommodates distant mountain ridges & atmospheric horizon fog)
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 240);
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
    this.hemiLight = hemiLight;

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.35);
    keyLight.position.set(4.5, 7.5, 5.2);
    keyLight.castShadow = !this.isSoftwareGl;
    const shadowRes = this.isMobileDevice ? 1024 : 2048;
    keyLight.shadow.mapSize.set(shadowRes, shadowRes);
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
    this.keyLight = keyLight;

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
    this.customWorldGroup.visible = false;
    this.missionCoverGroup.visible = false;
    this.sectorPropsGroup.visible = false;
    this.scene.add(this.arenaGroup);
    this.scene.add(this.customWorldGroup);
    this.scene.add(this.missionCoverGroup);
    this.scene.add(this.sectorPropsGroup);

    // Lightweight world-space tactical cover ring beacon
    const covGeo = new THREE.RingGeometry(0.46, 0.58, 24);
    covGeo.rotateX(-Math.PI / 2);
    const covMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.coverMarkerMesh = new THREE.Mesh(covGeo, covMat);
    this.coverMarkerMesh.position.y = 0.035;
    this.coverMarkerMesh.visible = false;
    this.scene.add(this.coverMarkerMesh);

    // Add VFX system & sync spinning brass casing bounces with the uploaded shell-hitting-ground MP3
    this.vfx.onShellBounce = () => {
      if (!this.disposed) this.audio.playShellDrop(0.36);
    };
    this.scene.add(this.vfx.group);

    // Bind events
    this.bindEvents();

    // Pre-compile shaders on real GPUs
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Start frame-paced render loop (paused while opaque splash covers screen to save mobile CPU/GPU!)
    this.pacer = createFramePacer(this.renderer.getContext(), this.isSoftwareGl);
    this.loadingLabel = 'تجهيز محارب الصحراء...';
    this.loadingProgress = 12;
    this.bootReady = false;
    this.emitState();
    this.pacer.schedule(this.tick);

    // Boot directly with Desert Warrior so tapping "ابدأ اللعب" starts INSTANTLY (no double-load of Hitem3d_sniper.glb!).
    // Hitem3d_sniper.glb remains 100% available in Studio character switcher anytime.
    void this.loadDesertWarriorPack();
  }

  public setRenderPaused(paused: boolean): void {
    if (this.renderPaused === paused) return;
    this.renderPaused = paused;
    if (!paused && !this.disposed) {
      this.lastTime = performance.now();
      this.pacer.schedule(this.tick);
    }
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
    floor.userData.isGroundFloor = true;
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
    if (this.weaponRig) {
      this.weaponRig.dispose();
      this.weaponRig = null;
    }
    this.armBonesIK = null;
    this.smoothLeftIkWeight = 0;
    this.smoothRightGripWeight = 0;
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
    this.previousAction = null;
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
    this.combat.reset();
    this.powerChargeHeld = false;
    this.activeStrike = null;
    this.isDeadState = false;
  }

  public async loadDesertWarriorPack(): Promise<void> {
    if (this.desertWarriorLoading) return;
    this.desertWarriorLoading = true;
    this.loadingLabel = 'جاري تحميل محارب الصحراء والخامات...';
    this.loadingProgress = Math.max(this.loadingProgress, 18);
    this.lastError = null;
    this.lastNotice = null;
    this.emitState();

    try {
      const [loaded, manifest] = await Promise.all([
        loadDesertWarriorCharacter(this.doubleSided, this.maxAnisotropy, 1.82),
        loadDesertWarriorManifest(),
      ]);
      this.loadingProgress = 52;
      this.loadingLabel = 'تجهيز الهيكل العظمي والأسلحة...';
      this.emitState();

      if (this.disposed) {
        disposeObject3D(loaded.wrapper);
        this.desertWarriorLoading = false;
        return;
      }

      this.clearActiveCharacter();
      this.activePreset = 'desert_warrior';
      this.charWrapper = loaded.wrapper;
      this.charModel = loaded.model;
      this.charRig = loaded.rig;
      this.charInfo = loaded.info;
      this.restHipsPosition.copy(loaded.restHipsPosition);
      this.animManifest = manifest;
      this.poseReport = null;
      this.poseData = null;
      this.autoRigged = false;
      this.facingOffsetDeg = 0;

      // Attach full 7-weapon tactical arsenal (RightHand grip + LeftHandIK SupportHandAnchor + Spine2 back holster!)
      this.armBonesIK = loaded.armBonesIK;
      if (loaded.rightHandBone) {
        this.weaponRig = attachDesertWarriorWeapons(
          loaded.rightHandBone,
          loaded.spine2Bone,
          () => {
            if (!this.disposed) this.emitState();
          },
          loaded.leftHandBone,
        );
        this.weaponRig.setLoadout(this.weaponId, this.backWeaponId);
        this.muzzlePoint = this.weaponRig.muzzlePoint;
      }

      this.scene.add(this.charWrapper);
      this.mixer = new THREE.AnimationMixer(this.charModel);
      this.attachMixerFinishedListener(this.mixer);

      // Register procedural fallbacks for missing uploaded FBX clips (Idle, Sprint, Crawl, Reload)
      const fallbacks = createDesertWarriorProceduralFallbacks(loaded.rig, this.restHipsPosition);
      const fallbackRecords: StoredClipRecord[] = fallbacks.map((fb) => ({
        item: {
          id: fb.id,
          name: fb.name,
          slot: fb.slot,
          source: 'builtin',
          duration: Number(fb.clip.duration.toFixed(2)),
          category: 'movement',
          weaponClass: 'any',
          combatOk: true,
          loaded: true,
          note: fb.note,
          matchedBones: loaded.rig.allBoneNames.length,
          totalTracks: fb.clip.tracks.length,
        },
        rawSourceClip: fb.clip,
        sourceRig: loaded.rig,
        activeClip: fb.clip,
      }));

      // Register anatomically safe procedural clips (multiplied onto REAL Mixamo rest quaternions!)
      const restQuats = new Map<string, THREE.Quaternion>();
      loaded.rig.bones.forEach((data, name) => {
        restQuats.set(name, data.localQuat.clone());
      });
      const suppClips = buildTacticalSupplementalClips(
        loaded.rig.allBoneNames,
        this.restHipsPosition.y,
        restQuats,
      );
      const suppMeta: Array<[keyof typeof suppClips, string, AnimationSlot]> = [
        ['proc_vault', 'تخطي حاجز (تكتيكي)', 'jump'],
        ['proc_slide', 'انزلاق تكتيكي', 'movement' as AnimationSlot],
        ['proc_cover_peek_l', 'إطلال من يسار الغطاء', 'idle'],
        ['proc_cover_peek_r', 'إطلال من يمين الغطاء', 'idle'],
      ];
      const suppRecords: StoredClipRecord[] = suppMeta.map(([key, arName, slot]) => {
        const clip = suppClips[key];
        const safeSlot: AnimationSlot = slot === ('movement' as AnimationSlot) ? 'custom' : slot;
        return {
          item: {
            id: key,
            name: arName,
            slot: safeSlot,
            source: 'builtin',
            duration: Number(clip.duration.toFixed(2)),
            category: 'movement',
            weaponClass: 'any',
            combatOk: true,
            loaded: true,
            note: 'حركة إجرائية متوافقة مع هيكل Mixamo لملء الحركة الناقصة من الحزمة المستوردة',
            matchedBones: loaded.rig.allBoneNames.length,
            totalTracks: clip.tracks.length,
          },
          rawSourceClip: clip,
          sourceRig: loaded.rig,
          activeClip: clip,
        };
      });

      // Register all 33 real extracted Mixamo animations as lightweight lazy-loaded records!
      const libraryRecords: StoredClipRecord[] = manifest.map((entry) => ({
        item: {
          id: entry.id,
          name: entry.ar,
          slot: entry.slot,
          source: 'library',
          duration: entry.duration,
          fileName: entry.file,
          category: entry.category,
          weaponClass: entry.weaponClass,
          combatOk: entry.combatOk,
          comboRole: entry.comboRole,
          damage: entry.damage,
          hitStart: entry.hitStart,
          hitEnd: entry.hitEnd,
          lazyUrl: entry.url,
          loaded: false,
          jsonSizeKB: entry.jsonSizeKB,
          rawSizeKB: entry.rawSizeKB,
          note: entry.note,
          totalTracks: entry.trackCount,
          matchedBones: loaded.rig.allBoneNames.length,
        },
        rawSourceClip: null,
        sourceRig: loaded.rig,
        activeClip: null,
        manifestEntry: entry,
      }));

      this.clipRecords = [...fallbackRecords, ...suppRecords, ...libraryRecords];

      // Preload core animations so first combat, armed walking, firing, and drawing feel instantaneous
      const coreIds = ['jab_cross', 'capoeira_kick', 'walk_fwd_left', 'walk_rifle', 'rifle_fire', 'rifle_equip', 'jump'];
      this.loadingProgress = 64;
      this.loadingLabel = 'تحميل حركات القتال الأساسية...';
      this.emitState();
      let doneCore = 0;
      await Promise.all(
        coreIds.map(async (id) => {
          const rec = this.clipRecords.find((r) => r.item.id === id);
          if (rec && rec.manifestEntry) {
            await this.ensureClipLoaded(rec);
          }
          doneCore++;
          this.loadingProgress = 64 + Math.round((doneCore / coreIds.length) * 32);
          if (!this.disposed) this.emitState();
        }),
      );

      // Build seamless `armed_run` clip (proc_sprint legs + REAL Mixamo walk_rifle upper body!)
      const sprintRec = this.clipRecords.find((r) => r.item.id === 'proc_sprint');
      const walkRifleRec = this.clipRecords.find((r) => r.item.id === 'walk_rifle');
      if (sprintRec?.activeClip && walkRifleRec?.activeClip) {
        const armedRunClip = buildArmedRunClip(sprintRec.activeClip, walkRifleRec.activeClip);
        this.clipRecords.push({
          item: {
            id: 'armed_run',
            name: 'جري تكتيكي بالسلاح',
            slot: 'run',
            source: 'builtin',
            duration: Number(armedRunClip.duration.toFixed(2)),
            category: 'weapon',
            weaponClass: 'firearm',
            combatOk: true,
            loaded: true,
            note: 'يمزج حركة أرجل الجري مع الجزء العلوي الحقيقي لحركة walk_rifle',
            matchedBones: loaded.rig.allBoneNames.length,
            totalTracks: armedRunClip.tracks.length,
          },
          rawSourceClip: armedRunClip,
          sourceRig: loaded.rig,
          activeClip: armedRunClip,
        });
      }

      // Build combat-ready guard walk (`combat_walk`: walk_fwd_left legs + jab_cross boxing guard upper body/fists!)
      const walkRec = this.clipRecords.find((r) => r.item.id === 'walk_fwd_left');
      const jabRec = this.clipRecords.find((r) => r.item.id === 'jab_cross');
      if (walkRec?.activeClip && jabRec?.activeClip) {
        const combatWalkClip = buildCombatGuardWalkClip(walkRec.activeClip, jabRec.activeClip);
        this.clipRecords.push({
          item: {
            id: 'combat_walk',
            name: 'مشي بوضعية القتال (استعداد)',
            slot: 'walk',
            source: 'builtin',
            duration: Number(combatWalkClip.duration.toFixed(2)),
            category: 'movement',
            weaponClass: 'unarmed',
            combatOk: true,
            loaded: true,
            note: 'يمزج حركة أرجل walk_fwd_left مع وضعية الاستعداد القتالية من jab_cross',
            matchedBones: loaded.rig.allBoneNames.length,
            totalTracks: combatWalkClip.tracks.length,
          },
          rawSourceClip: combatWalkClip,
          sourceRig: loaded.rig,
          activeClip: combatWalkClip,
        });
      }

      // Build armed crouch/cover clips if source Mixamo clips are already ready
      this.ensureArmedCrouchClips();

      this.isPlaying = true;
      this.syncAllRealClipDurationsToCombat();
      this.rebuildSkeletonHelper();
      this.applyWireframe(this.showWireframe);
      this.applyFacingAndGround();

      if (this.mode === 'play' && this.charWrapper) {
        this.charWrapper.position.copy(this.playerPos);
        this.charWrapper.rotation.y = this.playerYaw;
        this.playClipById(this.weaponClass === 'firearm' ? 'proc_armed_idle' : 'proc_idle', 0.08, false, 1.0);
      } else {
        this.playClipById(this.weaponClass === 'firearm' ? 'proc_armed_idle' : 'proc_idle', 0.08, false, 1.0);
        this.setCameraPreset('iso');
      }

      this.loadingProgress = 100;
      this.bootReady = true;
      this.loadingLabel = null;
      this.desertWarriorLoading = false;
      this.lastNotice = `تم تجهيز محارب الصحراء (34 عظمة Mixamo، ${manifest.length} حركة حقيقية) — جاهز للعب.`;
      this.emitState();

      // Background-preload ALL remaining lightweight Mixamo JSON clips (gentle batched yield for mobile smoothness)
      const loadedSet = new Set(coreIds);
      const remaining = this.clipRecords.filter(
        (r) => r.manifestEntry && !r.activeClip && !loadedSet.has(r.item.id),
      );
      void this.preloadClipsInBackground(remaining);
    } catch (err) {
      this.loadingLabel = null;
      this.loadingProgress = 0;
      this.desertWarriorLoading = false;
      this.lastError = err instanceof Error ? err.message : 'تعذّر تحميل محارب الصحراء.';
      // Graceful fallback to sniper pack
      await this.loadUserUploadedSniperPack();
    }
  }

  private async preloadClipsInBackground(records: StoredClipRecord[]): Promise<void> {
    const batchSize = 4;
    for (let i = 0; i < records.length; i += batchSize) {
      if (this.disposed || this.activePreset !== 'desert_warrior') return;
      const batch = records.slice(i, i + batchSize);
      await Promise.all(batch.map((rec) => this.ensureClipLoaded(rec)));
      await new Promise<void>((resolve) => window.setTimeout(resolve, 65));
    }
    if (!this.disposed && this.activePreset === 'desert_warrior') {
      this.emitState();
    }
  }

  private async ensureClipLoaded(rec: StoredClipRecord): Promise<THREE.AnimationClip | null> {
    if (rec.activeClip) return rec.activeClip;
    if (!rec.manifestEntry || !this.charRig) return null;

    try {
      const preserveY =
        rec.manifestEntry.id === 'jump' ||
        rec.manifestEntry.id === 'jump_down' ||
        rec.manifestEntry.id === 'crouch_idle' ||
        rec.manifestEntry.id === 'walk_crouch_right' ||
        rec.manifestEntry.id === 'pistol_kneel' ||
        rec.manifestEntry.id === 'breakdance_finisher' ||
        rec.manifestEntry.id === 'breakdance_freeze' ||
        rec.manifestEntry.id === 'death_front' ||
        rec.manifestEntry.id === 'death_right' ||
        rec.manifestEntry.id === 'dying';

      const clip = await loadDesertWarriorAnimClip(
        rec.manifestEntry,
        this.charRig,
        this.restHipsPosition,
        preserveY,
      );
      rec.activeClip = clip;
      rec.rawSourceClip = clip;
      rec.item.loaded = true;
      rec.item.matchedBones = clip.tracks.length;
      rec.item.duration = Number(clip.duration.toFixed(2));
      this.combat.syncClipDurations({ [rec.item.id]: clip.duration });
      if (
        rec.manifestEntry.id === 'crouch_idle' ||
        rec.manifestEntry.id === 'walk_crouch_right' ||
        rec.manifestEntry.id === 'rifle_fire'
      ) {
        this.ensureArmedCrouchClips();
      }
      return clip;
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : 'تعذّر تحميل الحركة.';
      this.emitState();
      return null;
    }
  }

  public async loadUserUploadedSniperPack(): Promise<void> {
    this.loadingLabel = 'جاري تحميل مجسم القناص (Hitem3d) للعرض...';
    this.lastError = null;
    this.lastNotice = null;
    this.emitState();

    try {
      // Load Hitem3d PURELY as a static, undistorted rotating showcase model (NO auto-rig, NO walk animation!)
      const loaded = await loadCharacterFromUrl(
        '/models/Hitem3d_sniper.glb',
        'Hitem3d_sniper.glb',
        this.doubleSided,
        this.maxAnisotropy,
        1.82,
        false,
      );
      if (this.disposed) {
        disposeObject3D(loaded.wrapper);
        return;
      }

      this.clearActiveCharacter();
      this.activePreset = 'sniper';
      this.charWrapper = loaded.wrapper;
      this.charModel = loaded.model;
      this.charRig = loaded.rig;
      this.charInfo = {
        ...loaded.info,
        name: 'القناص (Hitem3d) — واجهة العرض',
        warnings: [],
      };
      this.muzzlePoint = null;
      this.poseReport = null;
      this.poseData = null;
      this.autoRigged = false;
      this.facingOffsetDeg = 0;
      this.clipRecords = [];
      this.activeClipId = null;
      this.isPlaying = false;
      this.autoRotate = true;
      if (this.mode === 'studio') {
        this.controls.autoRotate = !this.isSoftwareGl;
      }

      this.scene.add(this.charWrapper);
      this.rebuildSkeletonHelper();
      this.applyWireframe(this.showWireframe);
      this.applyFacingAndGround();
      this.setCameraPreset('iso');

      this.loadingLabel = null;
      this.lastNotice = 'واجهة العرض: مجسم القناص (Hitem3d) يدور ثابتاً بنسب أصلية 1:1:1 دون أي حركة أو تشوه. اضغط «اللعب» للقتال بمحارب الصحراء!';
      this.emitState();
    } catch (err) {
      this.loadingLabel = null;
      this.lastError = err instanceof Error ? err.message : 'تعذّر تحميل ملف القناص.';
      // Fall back directly to Desert Warrior if sniper GLB fails
      if (!this.charModel) {
        await this.loadDesertWarriorPack();
      }
      this.emitState();
    }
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
      this.attachMixerFinishedListener(this.mixer);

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
          if (!prev.rawSourceClip) return;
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

  public selectClip(clipId: string, fadeDuration = 0.08): void {
    if (!this.mixer || !this.charRig) return;
    const rec = this.clipRecords.find((r) => r.item.id === clipId);
    if (!rec) return;

    this.isPlaying = true;

    if (!rec.activeClip && rec.manifestEntry) {
      this.activeClipId = clipId;
      this.emitState();
      void this.ensureClipLoaded(rec).then((loadedClip) => {
        if (loadedClip && !this.disposed && this.activeClipId === clipId) {
          this.playLoadedRecord(rec, fadeDuration, false, this.playbackSpeed, true);
          this.emitState();
        }
      });
      return;
    }

    // Hard switch on manual Studio selection so switching between ANY moves is 0ms instant & never stuck!
    this.playLoadedRecord(rec, fadeDuration, false, this.playbackSpeed, true);
    this.emitState();
  }

  private playLoadedRecord(
    rec: StoredClipRecord,
    fadeDuration: number,
    loopOnce: boolean,
    timeScale: number,
    hardSwitch = false,
  ): boolean {
    if (!this.mixer || !rec.activeClip) return false;
    const nextAction = this.mixer.clipAction(rec.activeClip);

    if (hardSwitch) {
      // Stop & clear ALL stale actions immediately so transitions never hang or blend into the old move
      this.mixer.stopAllAction();
      this.previousAction = null;
      nextAction.reset();
      nextAction.enabled = true;
      nextAction.paused = false;
      nextAction.time = 0;
      nextAction.setEffectiveTimeScale(timeScale);
      nextAction.setEffectiveWeight(1);
      nextAction.loop = loopOnce ? THREE.LoopOnce : THREE.LoopRepeat;
      nextAction.clampWhenFinished = loopOnce;
      nextAction.play();
    } else {
      if (this.previousAction && this.previousAction !== this.currentAction && this.previousAction !== nextAction) {
        this.previousAction.stop();
      }
      nextAction.reset();
      nextAction.enabled = true;
      nextAction.paused = false;
      nextAction.time = 0;
      nextAction.setEffectiveTimeScale(timeScale);
      nextAction.setEffectiveWeight(1);
      nextAction.loop = loopOnce ? THREE.LoopOnce : THREE.LoopRepeat;
      nextAction.clampWhenFinished = loopOnce;

      if (this.currentAction && this.currentAction !== nextAction) {
        this.currentAction.enabled = true;
        this.currentAction.crossFadeTo(nextAction, Math.min(fadeDuration, 0.22), false);
        this.previousAction = this.currentAction;
      } else {
        this.previousAction = null;
      }
      nextAction.play();
    }

    this.currentAction = nextAction;
    this.activeClipId = rec.item.id;
    // Immediately evaluate one micro-step so the very next rendered frame shows the new move!
    this.mixer.update(0.001);
    return true;
  }

  /**
   * Ensures every non-looping one-shot combat/dodge/jump/vault clip finishes its final frame
   * cleanly and blends smoothly back into lowered-arm closed-hand idle (or armed rifle stance).
   */
  private attachMixerFinishedListener(mixer: THREE.AnimationMixer): void {
    mixer.addEventListener('finished', (e) => {
      if (this.disposed || this.mode !== 'play' || this.isDeadState) return;
      if (e.action !== this.currentAction) return;
      if (this.activeStrike || this.combat.activeMove || this.combat.hasSpecialQueue) return;
      if (this.virtualBlock || this.combat.isPowerCharging || this.reloadTimer > 0) return;
      if (!this.playerGrounded) return;

      const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
      if (horizSpeed > 0.45) return;

      this.actionLockTimer = 0;
      if (this.activePreset === 'desert_warrior') {
        if (this.weaponClass === 'firearm') {
          this.playClipById('proc_armed_idle', 0.16, false, 1.0);
          this.playHud.activeAction = 'حمل السلاح';
          this.playHud.stateName = 'armed_idle';
        } else {
          this.playClipById('proc_idle', 0.16, false, 1.0);
          this.playHud.activeAction = 'وقوف';
          this.playHud.stateName = 'idle';
        }
      }
    });
  }

  private syncAllRealClipDurationsToCombat(): void {
    const map: Record<string, number> = {};
    this.clipRecords.forEach((rec) => {
      if (rec.activeClip && rec.activeClip.duration > 0.15) {
        map[rec.item.id] = rec.activeClip.duration;
      } else if (rec.manifestEntry?.duration && rec.manifestEntry.duration > 0.15) {
        map[rec.item.id] = rec.manifestEntry.duration;
      }
    });
    this.combat.syncClipDurations(map);
  }

  private playClipById(clipId: string, fade = 0.08, loopOnce = true, timeScale = 1.0): boolean {
    const rec = this.clipRecords.find((r) => r.item.id === clipId);
    if (!rec) return false;
    if (!rec.activeClip && rec.manifestEntry) {
      void this.ensureClipLoaded(rec).then((loaded) => {
        if (loaded && !this.disposed && this.activeClipId === clipId) {
          this.playLoadedRecord(rec, fade, loopOnce, timeScale, false);
        }
      });
      this.activeClipId = clipId;
      return true;
    }
    if (this.activeClipId === clipId && !loopOnce && this.currentAction && this.currentAction.enabled && !this.currentAction.paused) {
      if (Math.abs(this.currentAction.getEffectiveTimeScale() - timeScale) > 0.01) {
        this.currentAction.setEffectiveTimeScale(timeScale);
      }
      return true;
    }
    return this.playLoadedRecord(rec, fade, loopOnce, timeScale, false);
  }

  private hasLoadedClip(clipId: string): boolean {
    return this.clipRecords.some((r) => r.item.id === clipId && Boolean(r.activeClip));
  }

  /**
   * Lazily constructs `armed_crouch_idle` & `armed_crouch_walk` once the real Mixamo
   * `rifle_fire` hold clip and crouch lower-body clips are loaded (zero duplicate rigs!).
   */
  private ensureArmedCrouchClips(): void {
    if (!this.charRig) return;
    const rifleRec = this.clipRecords.find((r) => r.item.id === 'rifle_fire');
    if (!rifleRec?.activeClip) return;

    const specs: Array<{ targetId: string; srcId: string; nameAr: string; slot: AnimationSlot; lean: number }> = [
      { targetId: 'armed_crouch_idle', srcId: 'crouch_idle', nameAr: 'انحناء واحتماء بالسلاح', slot: 'idle', lean: 0.08 },
      { targetId: 'armed_crouch_walk', srcId: 'walk_crouch_right', nameAr: 'تسلل منحنٍ بالسلاح', slot: 'walk', lean: 0.1 },
    ];
    for (const s of specs) {
      if (this.clipRecords.some((r) => r.item.id === s.targetId)) continue;
      const srcRec = this.clipRecords.find((r) => r.item.id === s.srcId);
      if (!srcRec?.activeClip) continue;
      const blended = buildArmedCrouchClip(s.targetId, srcRec.activeClip, rifleRec.activeClip, s.lean);
      this.clipRecords.push({
        item: {
          id: s.targetId,
          name: s.nameAr,
          slot: s.slot,
          source: 'builtin',
          duration: Number(blended.duration.toFixed(2)),
          category: 'weapon',
          weaponClass: 'firearm',
          combatOk: true,
          loaded: true,
          note: 'يمزج حركة الأرجل المنحنية الحقيقية مع وضعية إمساك البندقية بكلتا اليدين',
          matchedBones: this.charRig.allBoneNames.length,
          totalTracks: blended.tracks.length,
        },
        rawSourceClip: blended,
        sourceRig: this.charRig,
        activeClip: blended,
      });
    }
  }

  private playSlotAction(slot: AnimationSlot, fade = 0.16, loopOnce = false): boolean {
    if (!this.mixer) return false;
    // Prefer combat-safe clips matching the slot
    const rec =
      this.clipRecords.find((r) => r.item.slot === slot && r.activeClip && r.item.combatOk !== false) ??
      this.clipRecords.find((r) => r.item.slot === slot && r.activeClip);
    if (!rec || !rec.activeClip) return false;
    if (this.activeClipId === rec.item.id && !loopOnce) return true;

    return this.playLoadedRecord(
      rec,
      fade,
      loopOnce,
      this.mode === 'play' ? 1.0 : this.playbackSpeed,
    );
  }

  public setRetargetMode(mode: RetargetMode): void {
    if (this.retargetMode === mode) return;
    this.retargetMode = mode;

    if (this.charRig) {
      const currentId = this.activeClipId;
      this.clipRecords.forEach((rec) => {
        if (rec.item.source === 'uploaded' && rec.rawSourceClip) {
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
        if (rec.sourceObject && rec.sourceRig && rec.rawSourceClip) {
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
      this.arenaGroup.visible = this.activeWorldId === 'training_arena';
      this.customWorldGroup.visible = this.activeWorldId !== 'training_arena';
      this.missionCoverGroup.visible = Boolean(this.activeMissionId || this.activeSectorId);
      this.sectorPropsGroup.visible = Boolean(this.activeSectorId || this.fuelBarrels.length > 0);
      this.applyWorldLightingMood(this.activeWorldId);
      const wSpec = WORLD_CATALOG[this.activeWorldId];
      this.activeArenaRadius = wSpec.arenaRadius;
      this.controls.enabled = false;
      this.controls.autoRotate = false;
      this.playerPos.set(wSpec.playerSpawn.x, 0, wSpec.playerSpawn.z);
      this.playerVel.set(0, 0, 0);
      this.playerYaw = wSpec.playerSpawn.yaw;
      this.playerGrounded = true;
      this.isPlaying = true;
      this.isDeadState = false;
      this.virtualBlock = false;
      this.virtualCrawl = false;
      this.virtualCrouch = false;
      this.actionLockTimer = 0;
      this.activeStrike = null;
      this.combat.reset();
      this.camOrbitYaw = Math.PI;
      this.camOrbitPitch = 0.24;
      this.resetTargets();
      this.magAmmoMap = this.createInitialMagAmmo();
      this.reserveAmmoMap = this.createInitialReserveAmmo();
      this.syncAmmoHud();
      this.playHud.health = this.playHud.maxHealth;
      this.playHud.score = 0;
      this.playHud.reloading = false;
      this.playHud.reloadProgress = 0;
      this.scene.fog = new THREE.FogExp2(wSpec.fogColor, wSpec.fogDensity);
      this.scene.background = new THREE.Color(wSpec.skyColor);
      if (this.charWrapper) {
        this.charWrapper.position.set(wSpec.playerSpawn.x, 0, wSpec.playerSpawn.z);
        this.charWrapper.rotation.set(0, wSpec.playerSpawn.yaw, 0);
      }
      // Play Mode always uses Desert Warrior with his real Mixamo animations!
      if (this.activePreset !== 'desert_warrior') {
        void this.loadDesertWarriorPack();
      } else {
        this.syncAllRealClipDurationsToCombat();
        this.playClipById(this.weaponClass === 'firearm' ? 'proc_armed_idle' : 'proc_idle', 0.1, false, 1.0);
        // Eagerly preload core locomotion & combat Mixamo JSONs so walking/firing NEVER stutter!
        for (const preloadId of ['walk_rifle', 'walk_fwd_left', 'rifle_fire', 'crouch_idle', 'walk_crouch_right', 'jump', 'jump_down', 'change_dir', 'hit_head', 'death_front', 'jab_cross', 'center_block', 'dodging']) {
          const rec = this.clipRecords.find((r) => r.item.id === preloadId);
          if (rec && !rec.activeClip && rec.manifestEntry) {
            void this.ensureClipLoaded(rec);
          }
        }
      }
      // Subtle low-volume fight music in Play mode (user requested low volume)
      this.audio.startFightMusic();
      // Spawn default squad of real soldiers & robot if none exist yet
      if (this.enemyManager.enemies.length === 0 && !this.enemyManager.isLoading) {
        void this.spawnDefaultEnemySquad();
      }
      this.playHud.combatMode = this.combatMode;
      this.playHud.activeWorldId = this.activeWorldId;
      this.playHud.enemiesAlive = this.enemyManager.aliveCount;
      this.playHud.enemiesTotal = this.enemyManager.enemies.length;
      this.playHud.aimAssistEnabled = this.aimAssistEnabled;
    } else {
      this.studioGroup.visible = true;
      this.arenaGroup.visible = false;
      this.customWorldGroup.visible = false;
      this.missionCoverGroup.visible = false;
      this.sectorPropsGroup.visible = false;
      this.coverMarkerMesh.visible = false;
      this.scene.background = new THREE.Color(0x0c0f14);
      this.controls.enabled = true;
      this.controls.autoRotate = !this.isSoftwareGl && this.autoRotate;
      this.camera.fov = 58;
      this.camera.updateProjectionMatrix();
      this.weaponRig?.resetAimAlignment();
      this.scene.fog = new THREE.FogExp2(0x0c0f14, 0.032);
      this.smoothFootGroundOffset = 0;
      this.coverPeekBlend = 0;
      this.coverPeekLiftY = 0;
      this.stablePeekSide = 'none';
      this.peekSideCooldown = 0;
      this.weaponRecoilPitch = 0;
      this._camShakeOffset.set(0, 0, 0);
      this.smoothCamDist = 5.2;
      if (this.charModel) {
        this.charModel.position.y = 0;
      }
      if (this.charWrapper) {
        this.charWrapper.position.set(0, 0, 0);
        this.charWrapper.rotation.set(0, 0, 0);
      }
      this.contactShadow.position.set(0, 0.004, 0);
      this.applyWorldLightingMood('training_arena');
      this.audio.stopFightMusic();
      this.setCameraPreset('iso');
    }
    this.emitState();
  }

  // --- Dual Combat Mode Switch (Single Button: UNARMED ↔ ARMED) ---
  public setCombatMode(mode: 'unarmed' | 'armed'): void {
    if (this.combatMode === mode) return;
    this.combatMode = mode;
    this.playHud.combatMode = mode;
    this.virtualBlock = false;
    this.virtualAim = false;
    this.virtualFireHold = false;
    this.playHud.isBlocking = false;
    this.playHud.isAiming = false;
    this.combat.clearSpecialQueue();
    this.actionLockTimer = 0;

    if (mode === 'armed') {
      const targetWeapon = WEAPON_SPECS[this.lastArmedWeaponId].weaponClass === 'firearm' ? this.lastArmedWeaponId : 'assault_rifle';
      this.selectWeapon(targetWeapon);
      this.playHud.activeAction = `وضع الأسلحة: ${WEAPON_SPECS[targetWeapon].shortAr}`;
    } else {
      if (WEAPON_SPECS[this.weaponId].weaponClass === 'firearm') {
        this.lastArmedWeaponId = this.weaponId;
      }
      this.selectWeapon('unarmed');
      this.playHud.activeAction = 'وضع القتال اليدوي';
    }
    this.emitState();
  }

  public toggleCombatMode(): void {
    this.setCombatMode(this.combatMode === 'armed' ? 'unarmed' : 'armed');
  }

  // --- OTG Gamepad Settings Helpers ---
  public getGamepadBindings(): GamepadBindings {
    return { ...this.gamepad.bindings };
  }

  public setGamepadBinding(action: GamepadAction, buttonIndex: number): void {
    this.gamepad.setBinding(action, buttonIndex);
    this.emitState();
  }

  public setGamepadDeadZone(dz: number): void {
    this.gamepad.setDeadZone(dz);
  }

  public getGamepadDeadZone(): number {
    return this.gamepad.deadZone;
  }

  public resetGamepadBindings(): void {
    this.gamepad.resetBindings();
    this.emitState();
  }

  private getActiveColliders(): THREE.Box3[] {
    const base = this.activeWorldId === 'training_arena' ? this.barricades : this.worldColliders;
    return this.missionCoverColliders.length > 0 ? [...base, ...this.missionCoverColliders] : base;
  }

  private clearMissionCoverProps(): void {
    const kids = [...this.missionCoverGroup.children];
    for (const child of kids) {
      this.missionCoverGroup.remove(child);
    }
    this.missionCoverColliders = [];
  }

  private clearSectorProps(): void {
    const kids = [...this.sectorPropsGroup.children];
    for (const child of kids) {
      disposeObject3D(child);
      this.sectorPropsGroup.remove(child);
    }
    this.fuelBarrels = [];
    this.nearbyGateSectorId = null;
    this.playHud.nearbyGateLabelAr = undefined;
    this.playHud.nearbyGateSectorId = undefined;
  }

  private explodeFuelBarrel(index: number): void {
    const barrel = this.fuelBarrels[index];
    if (!barrel || barrel.exploded) return;
    barrel.exploded = true;
    barrel.group.visible = false;
    const radius = 5.2;
    this.vfx.spawnExplosion(barrel.pos, radius);
    this.audio.playBarrelExplosion();
    this.enemyManager.alertNearby(barrel.pos, 32);
    this.camShake = Math.max(this.camShake, 0.24);
    this.playHud.activeAction = 'انفجار برميل وقود!';
    for (const en of this.enemyManager.enemies) {
      if (!en.alive) continue;
      const dist = en.group.position.distanceTo(barrel.pos);
      if (dist <= radius) {
        const dmg = Math.round(95 * (1 - (dist / radius) * 0.55));
        _vecB.copy(en.group.position).sub(barrel.pos).setY(0.15).normalize();
        this.enemyManager.damageEnemy(en, dmg, _vecB, 6.2);
      }
    }
    const pDist = this.playerPos.distanceTo(barrel.pos);
    if (pDist <= radius * 0.68 && !this.isDeadState) {
      this.applyIncomingPlayerDamage(Math.round(28 * (1 - pDist / (radius * 0.72))));
    }
    this.playHud.enemiesAlive = this.enemyManager.aliveCount;
    this.emitState();
  }

  /**
   * Enters an interconnected Open-World tactical sector reusing existing GLB worlds & assets.
   * Places physical travel gates, destructible fuel barrels, and stealth-aware enemy squads.
   */
  public async enterSector(sectorId: SectorId): Promise<void> {
    const spec = OPEN_WORLD_SECTORS[sectorId];
    if (!spec) return;

    this.activeMissionId = null;
    this.missionVictory = false;
    this.activeSectorId = sectorId;
    this.sectorSurface = spec.surfaceKind;
    this.activeCover = null;
    this.coverDashTarget = null;
    this.coverSlideOffset = 0;
    this.slideTimer = 0;
    this.heroFsm.reset();

    if (this.mode !== 'play') {
      this.setMode('play');
    }

    this.playHud.worldLoading = true;
    this.loadingLabel = `جارٍ الدخول إلى قطاع: ${spec.nameAr}...`;
    this.loadingProgress = 18;
    this.emitState();

    try {
      const worldRes = await this.worldManager.loadWorld(spec.worldId, this.customWorldGroup, this.maxAnisotropy);
      this.loadingProgress = 68;
      this.emitState();
      this.activeWorldId = spec.worldId;
      this.worldColliders = worldRes.colliders;
      this.elevatedSurfaces = worldRes.elevatedSurfaces ?? [];
      this.worldCoverHints = worldRes.coverHints ?? [];
      this.worldSpawnPoints = worldRes.spawnPoints;
      this.activeArenaRadius = worldRes.spec.arenaRadius;
      this.playHud.activeWorldId = spec.worldId;
      this.applyWorldLightingMood(spec.worldId);
      this.refreshDustPoints();

      this.arenaGroup.visible = spec.worldId === 'training_arena';
      this.customWorldGroup.visible = spec.worldId !== 'training_arena';
      this.missionCoverGroup.visible = true;
      this.sectorPropsGroup.visible = true;
      this.scene.fog = new THREE.FogExp2(spec.fogColor, spec.fogDensity);
      this.scene.background = new THREE.Color(spec.skyColor);

      this.clearMissionCoverProps();
      this.clearSectorProps();
      this.vfx.clearBulletHoles();
      this.missionCoverColliders = buildMissionCoverMeshes(spec.coverHints, this.missionCoverGroup);
      this.rebuildCoverNodes(spec.coverHints);

      // Build destructible fuel barrels
      for (const b of spec.barrels) {
        const mesh = buildFuelBarrelMesh(b.x, b.z);
        this.sectorPropsGroup.add(mesh);
        this.fuelBarrels.push({
          group: mesh,
          pos: new THREE.Vector3(b.x, 0.48, b.z),
          hp: 32,
          exploded: false,
        });
      }

      // Build glowing open-world sector travel gates
      for (const g of spec.gates) {
        const gateMesh = buildSectorGateMesh(g.x, g.z, g.color);
        this.sectorPropsGroup.add(gateMesh);
      }

      this.isDeadState = false;
      this.isPlaying = true;
      this.hitStopTimer = 0;
      this.activeStrike = null;
      this.virtualBlock = false;
      this.virtualFireHold = false;
      this.virtualAim = false;
      this.virtualCrouch = false;
      this.virtualCrawl = false;
      this.virtualSprint = false;
      this.combat.reset();
      this.playerPos.set(spec.playerSpawn.x, 0, spec.playerSpawn.z);
      this.playerVel.set(0, 0, 0);
      this.playerYaw = spec.playerSpawn.yaw;
      this.playerGrounded = true;
      this.camOrbitYaw = Math.PI;
      this.camOrbitPitch = 0.22;
      if (this.charWrapper) {
        this.charWrapper.position.copy(this.playerPos);
        this.charWrapper.rotation.y = this.playerYaw;
      }

      if (this.combatMode !== 'armed') {
        this.setCombatMode('armed');
      }
      this.magAmmoMap = this.createInitialMagAmmo();
      this.reserveAmmoMap = this.createInitialReserveAmmo();
      this.syncAmmoHud();
      this.playHud.health = this.playHud.maxHealth;
      this.playHud.activeSectorId = spec.id;
      this.playHud.activeSectorNameAr = spec.nameAr;
      this.playHud.sectorPrimaryObjAr = spec.primaryObjAr;
      this.playHud.sectorSideObjAr = spec.sideObjAr;
      this.resetTargets();
      this.syncMissionHud();
      this.audio.startFightMusic();

      this.enemyManager.clearAll();
      await Promise.all(
        spec.enemies.map((e) =>
          this.enemyManager.spawnEnemy(e.archetype, new THREE.Vector3(e.x, 0, e.z), e.role, {
            tactic: e.tactic,
            isBoss: e.isBoss,
            bossNameAr: e.bossNameAr,
            bossHp: e.bossHp,
          }),
        ),
      );
      this.playHud.enemiesAlive = this.enemyManager.aliveCount;
      this.playHud.enemiesTotal = this.enemyManager.enemies.length;
      this.syncBossHud();
      this.lastNotice = `القطاع: ${spec.nameAr}`;
    } catch {
      this.lastError = `تعذّر تحميل القطاع: ${spec.nameAr}`;
    } finally {
      this.playHud.worldLoading = false;
      this.loadingLabel = null;
      this.loadingProgress = 100;
      this.emitState();
    }
  }

  public travelNearbyGate(): void {
    if (!this.nearbyGateSectorId || this.playHud.worldLoading) return;
    void this.enterSector(this.nearbyGateSectorId);
  }

  private rebuildCoverNodes(hints = this.activeMissionId ? MISSION_CATALOG[this.activeMissionId].missionCovers : this.worldCoverHints): void {
    const base = this.activeWorldId === 'training_arena' ? this.barricades : this.worldColliders;
    this.coverNodes = buildCoverNodes(base, hints);
  }

  private syncBossHud(): void {
    const boss = this.enemyManager.getActiveBoss();
    if (boss) {
      this.playHud.bossNameAr = boss.nameAr;
      this.playHud.bossHealth = boss.health;
      this.playHud.bossMaxHealth = boss.maxHealth;
    } else {
      this.playHud.bossNameAr = undefined;
      this.playHud.bossHealth = undefined;
      this.playHud.bossMaxHealth = undefined;
    }
  }

  private syncMissionHud(): void {
    if (!this.activeMissionId) {
      this.playHud.missionId = undefined;
      this.playHud.missionNameAr = undefined;
      this.playHud.missionWaveIndex = undefined;
      this.playHud.missionWaveTotal = undefined;
      this.playHud.missionObjectiveAr = undefined;
      this.playHud.missionVictory = false;
      return;
    }
    const spec = MISSION_CATALOG[this.activeMissionId];
    const wave = spec.waves[Math.min(this.missionWaveIndex, spec.waves.length - 1)];
    this.playHud.missionId = spec.id;
    this.playHud.missionNameAr = spec.nameAr;
    this.playHud.missionWaveIndex = this.missionWaveIndex + 1;
    this.playHud.missionWaveTotal = spec.waves.length;
    this.playHud.missionObjectiveAr = wave.objectiveAr;
    this.playHud.missionVictory = this.missionVictory;
  }

  private async spawnMissionWave(missionId: MissionId, waveIdx: number): Promise<void> {
    const spec = MISSION_CATALOG[missionId];
    const wave = spec.waves[waveIdx];
    if (!wave) return;
    this.missionWaveSpawning = true;
    this.playHud.enemyLoading = true;
    this.playHud.activeAction = wave.labelAr;
    this.emitState();

    this.enemyManager.clearAll();
    await Promise.all(
      wave.units.map((u) =>
        this.enemyManager.spawnEnemy(u.archetype, new THREE.Vector3(u.x, 0, u.z), u.role, {
          isBoss: u.isBoss,
          bossNameAr: u.bossNameAr,
          bossHp: u.bossHp,
          tactic: u.tactic,
        }),
      ),
    );
    this.missionWaveSpawning = false;
    this.playHud.enemyLoading = false;
    this.playHud.enemiesAlive = this.enemyManager.aliveCount;
    this.playHud.enemiesTotal = this.enemyManager.enemies.length;
    this.syncBossHud();
    this.syncMissionHud();
    this.emitState();
  }

  private checkMissionWaveAdvance(): void {
    if (!this.activeMissionId || this.missionWaveSpawning || this.missionVictory) return;
    if (this.enemyManager.aliveCount > 0) return;

    const spec = MISSION_CATALOG[this.activeMissionId];
    const nextWaveIdx = this.missionWaveIndex + 1;
    if (nextWaveIdx < spec.waves.length) {
      this.missionWaveIndex = nextWaveIdx;
      this.playHud.activeAction = `تقدّم نحو: ${spec.waves[nextWaveIdx].labelAr}`;
      this.syncMissionHud();
      this.missionWaveSpawning = true;
      window.setTimeout(() => {
        if (!this.disposed && this.activeMissionId === spec.id && !this.isDeadState) {
          void this.spawnMissionWave(spec.id, nextWaveIdx);
        }
      }, 1150);
    } else {
      this.missionVictory = true;
      this.playHud.score += 500;
      this.playHud.activeAction = 'انتصار! اكتملت المهمة';
      this.syncMissionHud();
      this.emitState();
    }
  }

  /**
   * Starts an independent Cover Fire-style linear/semi-linear mission reusing real 3D worlds & assets.
   */
  public async startMission(id: MissionId): Promise<void> {
    const spec = MISSION_CATALOG[id];
    this.activeMissionId = id;
    this.missionWaveIndex = 0;
    this.missionVictory = false;
    this.activeCover = null;
    this.coverDashTarget = null;
    this.coverSlideOffset = 0;

    if (this.mode !== 'play') {
      this.setMode('play');
    }

    this.playHud.worldLoading = true;
    this.loadingLabel = `جارٍ تجهيز المهمة: ${spec.nameAr}...`;
    this.loadingProgress = 18;
    this.emitState();

    try {
      const worldRes = await this.worldManager.loadWorld(spec.worldId, this.customWorldGroup, this.maxAnisotropy);
      this.loadingProgress = 70;
      this.emitState();
      this.activeWorldId = spec.worldId;
      this.worldColliders = worldRes.colliders;
      this.elevatedSurfaces = worldRes.elevatedSurfaces ?? [];
      this.worldCoverHints = worldRes.coverHints ?? [];
      this.worldSpawnPoints = worldRes.spawnPoints;
      this.activeArenaRadius = worldRes.spec.arenaRadius;
      this.playHud.activeWorldId = spec.worldId;
      this.applyWorldLightingMood(spec.worldId);
      this.refreshDustPoints();

      this.arenaGroup.visible = spec.worldId === 'training_arena';
      this.customWorldGroup.visible = spec.worldId !== 'training_arena';
      this.missionCoverGroup.visible = true;

      this.scene.fog = new THREE.FogExp2(spec.fogColor, spec.fogDensity);
      this.scene.background = new THREE.Color(spec.skyColor);

      this.clearMissionCoverProps();
      this.clearSectorProps();
      this.activeSectorId = null;
      this.playHud.activeSectorId = undefined;
      this.playHud.activeSectorNameAr = undefined;
      this.playHud.sectorPrimaryObjAr = undefined;
      this.playHud.sectorSideObjAr = undefined;
      this.vfx.clearBulletHoles();
      if (spec.worldId === 'abandoned_city' || spec.worldId === 'battlefield') {
        // Real GLB vehicles, barriers & crates are already placed — register cover nodes WITHOUT duplicate grey boxes!
        this.missionCoverColliders = [];
      } else {
        this.missionCoverColliders = buildMissionCoverMeshes(spec.missionCovers, this.missionCoverGroup);
      }
      this.rebuildCoverNodes(spec.missionCovers);

      if (worldRes.barrels && worldRes.barrels.length > 0) {
        this.sectorPropsGroup.visible = true;
        const barrelProto = worldRes.barrelPrototype ?? null;
        for (const b of worldRes.barrels) {
          let mesh: THREE.Group;
          if (barrelProto) {
            const inst = barrelProto.clone(true);
            inst.updateMatrixWorld(true);
            const rawBox = new THREE.Box3().setFromObject(inst);
            const ctr = new THREE.Vector3();
            rawBox.getCenter(ctr);
            const h = Math.max(0.01, rawBox.max.y - rawBox.min.y);
            const s = 1.02 / h;
            inst.scale.setScalar(s);
            inst.position.set(-ctr.x * s, -rawBox.min.y * s, -ctr.z * s);
            mesh = new THREE.Group();
            mesh.position.set(b.x, 0, b.z);
            mesh.add(inst);
          } else {
            mesh = buildFuelBarrelMesh(b.x, b.z);
          }
          this.sectorPropsGroup.add(mesh);
          this.fuelBarrels.push({
            group: mesh,
            pos: new THREE.Vector3(b.x, 0.48, b.z),
            hp: 32,
            exploded: false,
          });
        }
      } else {
        this.sectorPropsGroup.visible = false;
      }

      if (worldRes.loadReport && worldRes.loadReport.failed.length > 0) {
        this.lastError = `تحذير: فشل تحميل ${worldRes.loadReport.failed.length} أصل في المدينة المهجورة`;
        console.warn('[Mission1] Failed assets:', worldRes.loadReport.failed);
      } else {
        this.lastError = null;
      }

      // Place player cleanly at lane entry & auto-arm primary rifle for Cover Fire combat
      this.isDeadState = false;
      this.isPlaying = true;
      this.hitStopTimer = 0;
      this.activeStrike = null;
      this.virtualBlock = false;
      this.virtualFireHold = false;
      this.virtualAim = false;
      this.virtualCrouch = false;
      this.virtualCrawl = false;
      this.virtualSprint = false;
      this.combat.reset();
      this.playerPos.set(spec.playerStart.x, 0, spec.playerStart.z);
      this.playerVel.set(0, 0, 0);
      this.playerYaw = spec.playerStart.yaw;
      this.playerGrounded = true;
      this.camOrbitYaw = Math.PI;
      this.camOrbitPitch = 0.22;
      if (this.charWrapper) {
        this.charWrapper.position.copy(this.playerPos);
        this.charWrapper.rotation.y = this.playerYaw;
      }

      if (this.combatMode !== 'armed') {
        this.setCombatMode('armed');
      }
      this.magAmmoMap = this.createInitialMagAmmo();
      this.reserveAmmoMap = this.createInitialReserveAmmo();
      this.syncAmmoHud();
      this.playHud.health = this.playHud.maxHealth;
      this.playHud.score = 0;
      this.resetTargets();
      this.audio.startFightMusic();

      this.syncMissionHud();
      await this.spawnMissionWave(id, 0);
      this.lastNotice = `المهمة: ${spec.nameAr}`;
    } catch {
      this.lastError = `تعذّر تحميل المهمة: ${spec.nameAr}`;
    } finally {
      this.playHud.worldLoading = false;
      this.loadingLabel = null;
      this.loadingProgress = 100;
      this.emitState();
    }
  }

  public exitCover(): void {
    if (!this.activeCover && !this.coverDashTarget) return;
    this.activeCover = null;
    this.coverDashTarget = null;
    this.coverSlideOffset = 0;
    this.coverPeekHoldTimer = 0;
    this.stablePeekSide = 'none';
    this.peekSideCooldown = 0;
    this.autoCoverCooldown = 1.15;
    this.playHud.inCover = false;
    this.playHud.coverPeeking = false;
    this.playHud.isPeeking = false;
    this.heroFsm.request('cover_exit', true);
    this.playHud.activeAction = 'خروج من الغطاء';
    this.emitState();
  }

  /**
   * Smart contextual Cover Fire button:
   *  - Near cover (with clear LOS so player never snaps through walls) -> snaps cleanly INTO cover
   *  - In cover with next cover ahead -> tactical cover-to-cover dash!
   *  - In cover with no next cover -> cleanly exits cover (preserving aimEnabled!)
   */
  public triggerCoverAction(): void {
    if (this.mode !== 'play' || this.isDeadState || this.virtualCrawl) return;
    if (this.coverNodes.length === 0) {
      this.rebuildCoverNodes();
    }

    if (this.activeCover) {
      _forward.set(-Math.sin(this.camOrbitYaw), 0, -Math.cos(this.camOrbitYaw)).normalize();
      const next = findNextCoverNode(this.coverNodes, this.activeCover, _forward, 10.5);
      if (next) {
        this.coverDashTarget = next;
        this.activeCover = null;
        this.coverSlideOffset = 0;
        this.playHud.inCover = false;
        this.playHud.coverPeeking = false;
        this.playHud.isPeeking = false;
        this.playHud.activeAction = 'انتقال سريع للغطاء';
        this.playClipById(this.weaponClass === 'firearm' ? 'armed_run' : 'proc_sprint', 0.08, false, 1.35);
      } else {
        this.exitCover();
      }
      this.emitState();
      return;
    }

    const nearest = findNearestCoverNode(this.coverNodes, this.playerPos, 2.65);
    if (nearest) {
      this._assistEye.set(this.playerPos.x, this.playerPos.y + 1.0, this.playerPos.z);
      this._assistChest.set(nearest.position.x, this.playerPos.y + 1.0, nearest.position.z);
      if (hasLineOfSight(this._assistEye, this._assistChest, this.getActiveColliders(), 1.0, nearest.collider)) {
        this.activeCover = nearest;
        this.coverDashTarget = null;
        this.coverSlideOffset = 0;
        this.virtualCrouch = false;
        this.playHud.inCover = true;
        this.playHud.coverKind = nearest.kind;
        this.heroFsm.request('cover_enter', true);
        this.playHud.activeAction = 'احتماء بالغطاء';
        this.audio.playSwingWhoosh(0.45);
        this.emitState();
        return;
      }
    }
    // Fallback: crouch cleanly if no valid unobstructed barrier right beside player
    this.setVirtualCrouch(!this.virtualCrouch);
  }

  public getActiveWorldId(): WorldId {
    return this.activeWorldId;
  }

  private applyWorldLightingMood(id: WorldId): void {
    if (!this.hemiLight || !this.keyLight) return;
    if (id === 'abandoned_city') {
      // Crisp late-afternoon dusty sun — strong shadow contrast so concrete, rust & brick textures pop
      this.renderer.toneMappingExposure = 1.04;
      this.hemiLight.color.setHex(0xb4bfd0);
      this.hemiLight.groundColor.setHex(0x3a2e22);
      this.hemiLight.intensity = 0.86;
      this.keyLight.color.setHex(0xffd494);
      this.keyLight.intensity = 2.68;
      this.keyLight.position.set(11.5, 14.5, -8.5);
      const sd = this.isMobileDevice ? 14 : 24;
      this.keyLight.shadow.camera.left = -sd;
      this.keyLight.shadow.camera.right = sd;
      this.keyLight.shadow.camera.top = sd;
      this.keyLight.shadow.camera.bottom = -sd;
      this.keyLight.shadow.camera.far = 55;
      this.keyLight.shadow.camera.updateProjectionMatrix();
    } else if (id === 'battlefield') {
      // Warm Golden-Hour desert military sunlight
      this.renderer.toneMappingExposure = 1.1;
      this.hemiLight.color.setHex(0xf2d1a0);
      this.hemiLight.groundColor.setHex(0x4d3a27);
      this.hemiLight.intensity = 1.08;
      this.keyLight.color.setHex(0xffdfa8);
      this.keyLight.intensity = 2.65;
    } else {
      // Default studio & tactical worlds lighting
      this.renderer.toneMappingExposure = 1.12;
      this.hemiLight.color.setHex(0x9fb8d8);
      this.hemiLight.groundColor.setHex(0x26211c);
      this.hemiLight.intensity = 0.95;
      this.keyLight.color.setHex(0xfff1dc);
      this.keyLight.intensity = 2.35;
    }
  }

  private refreshDustPoints(): void {
    let found: THREE.Points | null = null;
    this.customWorldGroup.traverse((obj) => {
      if (!found && (obj as THREE.Points).isPoints && obj.userData?.isBattlefieldDust) {
        found = obj as THREE.Points;
      }
    });
    this.dustPoints = found;
  }

  private getGroundHeightAt(x: number, z: number): number {
    let bestY = 0;
    for (const s of this.elevatedSurfaces) {
      if (x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) continue;
      if (s.ramp) {
        const denom = s.ramp.toZ - s.ramp.fromZ;
        const t = Math.abs(denom) > 0.001
          ? THREE.MathUtils.clamp((z - s.ramp.fromZ) / denom, 0, 1)
          : 1;
        const h = THREE.MathUtils.lerp(s.ramp.fromY, s.ramp.toY, t);
        if (h > bestY) bestY = h;
      } else if (s.topY > bestY) {
        bestY = s.topY;
      }
    }
    return bestY;
  }

  /**
   * Real downward Ground Check / Raycast: checks elevated ramps/platforms plus a downward
   * raycast onto the active world/arena ground mesh so the player never floats over uneven terrain.
   */
  private getGroundHeightWithRaycast(x: number, z: number, refY: number): number {
    let bestY = this.getGroundHeightAt(x, z);
    const activeFloorGroup = this.activeWorldId === 'training_arena' ? this.arenaGroup : this.customWorldGroup;
    this._groundRayOrigin.set(x, refY + 1.8, z);
    this._groundRaycaster.set(this._groundRayOrigin, this._downDir);
    this._groundRaycaster.near = 0.05;
    this._groundRaycaster.far = 3.6;
    const hits = this._groundRaycaster.intersectObject(activeFloorGroup, true);
    for (let i = 0; i < hits.length; i++) {
      const h = hits[i];
      const obj = h.object as THREE.Mesh;
      if (!obj.isMesh || !obj.visible) continue;
      // Only raycast true walkable floor meshes — never rubble, vehicles, debris, curbs, or cover props
      // (sidewalks & ramps are already resolved accurately by getGroundHeightAt via elevatedSurfaces).
      const isMarkedFloor = obj.userData?.isGroundFloor === true;
      if (this.activeWorldId !== 'training_arena' && !isMarkedFloor) continue;
      if (!isMarkedFloor && h.face && h.face.normal.y < 0.85) continue;
      if (h.point.y <= refY + 0.35 && h.point.y >= refY - 1.2 && h.point.y > bestY) {
        bestY = h.point.y;
        break;
      }
    }
    return bestY;
  }

  /**
   * Live foot/knee bone-to-floor clamping (runs right after mixer.update):
   * Measures the lowest contact bone (toes/feet, and knees while kneeling/in cover)
   * and smoothly shifts charModel.position.y so the hero's feet NEVER float in mid-air
   * or sink below groundY regardless of which Mixamo clip is playing!
   */
  private snapHeroFeetToGround(groundY: number, dt: number): void {
    if (!this.charModel || !this.charRig) return;
    const isAirborne = !this.playerGrounded || this.activeClipId === 'jump';
    if (isAirborne || this.isDeadState) {
      this.smoothFootGroundOffset = THREE.MathUtils.damp(this.smoothFootGroundOffset, 0, 12, dt);
      this.charModel.position.y = Math.max(0, this.smoothFootGroundOffset);
      return;
    }

    // Never include knee bones during peek clips (proc_cover_peek_l/r) or active upward peek!
    const isEdgePeekClip =
      this.activeClipId === 'proc_cover_peek_l' || this.activeClipId === 'proc_cover_peek_r';
    const isPeekingUpOverCover = Boolean(this.activeCover && this.coverPeekBlend > 0.25);
    const isHidingLow =
      !isPeekingUpOverCover &&
      !isEdgePeekClip &&
      (this.activeClipId === 'pistol_kneel' ||
        this.activeClipId === 'crouch_idle' ||
        this.activeClipId === 'armed_crouch_idle' ||
        this.activeClipId === 'walk_crouch_right' ||
        this.activeClipId === 'armed_crouch_walk' ||
        this.virtualCrawl);

    const footKeys: Array<'LeftToes' | 'RightToes' | 'LeftFoot' | 'RightFoot'> = [
      'LeftToes',
      'RightToes',
      'LeftFoot',
      'RightFoot',
    ];

    this.charModel.updateMatrixWorld(true);
    let minContactY = Infinity;
    for (let i = 0; i < footKeys.length; i++) {
      const data = this.charRig.canonicalToBone.get(footKeys[i]);
      if (!data) continue;
      data.bone.getWorldPosition(this._boneWorldScratch);
      const solePad = footKeys[i].includes('Toes') ? 0.025 : 0.07;
      const contactY = this._boneWorldScratch.y - solePad;
      if (contactY < minContactY) minContactY = contactY;
    }

    if (!Number.isFinite(minContactY)) {
      this.smoothFootGroundOffset = THREE.MathUtils.damp(this.smoothFootGroundOffset, 0, 10, dt);
      this.charModel.position.y = Math.max(0, this.smoothFootGroundOffset) + this.coverPeekLiftY;
      return;
    }

    // Use the ACTUAL applied charModel.position.y from the previous frame so subtracting it
    // never drifts out of sync when emergency clamps or coverPeekLiftY change!
    const appliedPrevY = this.charModel.position.y;
    const rawMinY = minContactY - appliedPrevY;

    // HARD GROUND LOCK (stabilized with deadzone & clamped damping to prevent stride micro-bounce!):
    // - If pose dips below groundY (rawMinY < groundY): lift UP cleanly up to +0.55m
    // - If pose floats slightly above groundY: pull DOWN gently (at most -0.10m standing/peeking, -0.16m hiding low).
    const maxDownShift = isHidingLow ? -0.16 : -0.1;
    let rawOffsetNeeded = THREE.MathUtils.clamp(groundY - rawMinY, maxDownShift, 0.55);

    // Extra Hips Safety Floor: hips may NEVER sink below safe anatomical floor height above groundY!
    const hipsData = this.charRig.canonicalToBone.get('Hips');
    if (hipsData) {
      hipsData.bone.getWorldPosition(this._boneWorldScratch);
      const rawHipsY = this._boneWorldScratch.y - appliedPrevY;
      const minAllowedHipsY = groundY + (isHidingLow ? 0.44 : 0.62);
      if (rawHipsY + rawOffsetNeeded < minAllowedHipsY) {
        rawOffsetNeeded = Math.max(rawOffsetNeeded, minAllowedHipsY - rawHipsY);
      }
    }

    // Small deadzone suppresses 1–2 cm Mixamo toe-flex jitter during idle/walk/crouch
    const targetOffset =
      Math.abs(rawOffsetNeeded - this.smoothFootGroundOffset) < 0.018
        ? this.smoothFootGroundOffset
        : rawOffsetNeeded;
    const liftLambda = targetOffset > this.smoothFootGroundOffset ? 14 : 9;
    this.smoothFootGroundOffset = THREE.MathUtils.damp(
      this.smoothFootGroundOffset,
      targetOffset,
      liftLambda,
      dt,
    );

    // Smooth anti-sink clamp: only force instant lift if feet sink deeply (>6cm below groundY)
    // so normal animation flex never causes frame-to-frame upward snapping!
    const deepSinkLift = groundY - 0.06 - rawMinY;
    const safeGroundLift = deepSinkLift > this.smoothFootGroundOffset
      ? deepSinkLift
      : this.smoothFootGroundOffset;
    this.charModel.position.y = safeGroundLift + this.coverPeekLiftY;
  }

  public async loadWorld(id: WorldId): Promise<void> {
    const spec = WORLD_CATALOG[id];
    this.playHud.worldLoading = true;
    this.loadingLabel = `جارٍ تحميل عالم: ${spec.nameAr}...`;
    this.loadingProgress = 16;
    this.lastError = null;
    this.emitState();

    try {
      const result = await this.worldManager.loadWorld(id, this.customWorldGroup, this.maxAnisotropy);
      this.loadingProgress = 68;
      this.loadingLabel = `نشر العناصر والأعداء: ${spec.nameAr}...`;
      this.emitState();
      this.activeWorldId = id;
      this.worldColliders = result.colliders;
      this.elevatedSurfaces = result.elevatedSurfaces ?? [];
      this.worldCoverHints = result.coverHints ?? [];
      this.worldSpawnPoints = result.spawnPoints;
      this.activeArenaRadius = spec.arenaRadius;
      this.playHud.activeWorldId = id;
      this.refreshDustPoints();

      if (this.mode === 'play') {
        this.arenaGroup.visible = id === 'training_arena';
        this.customWorldGroup.visible = id !== 'training_arena';
        this.scene.fog = new THREE.FogExp2(spec.fogColor, spec.fogDensity);
        this.scene.background = new THREE.Color(spec.skyColor);
        this.applyWorldLightingMood(id);
      }

      // Safe ground spawn clear of colliders & rebuild cover nodes for free-roam world
      this.activeMissionId = null;
      this.activeSectorId = null;
      this.missionVictory = false;
      this.clearMissionCoverProps();
      this.clearSectorProps();
      this.vfx.clearBulletHoles();
      this.playHud.activeSectorId = undefined;
      this.playHud.activeSectorNameAr = undefined;
      this.playHud.sectorPrimaryObjAr = undefined;
      this.playHud.sectorSideObjAr = undefined;
      this.activeCover = null;
      this.coverDashTarget = null;
      // Battlefield already places real GLB barriers, so register cover nodes without duplicate box meshes
      this.rebuildCoverNodes(result.coverHints ?? []);

      // Spawn destructible fuel barrels (use real explosive-barrel GLB when provided!)
      if (result.barrels && result.barrels.length > 0) {
        this.sectorPropsGroup.visible = true;
        const barrelProto = result.barrelPrototype ?? null;
        for (const b of result.barrels) {
          let mesh: THREE.Group;
          if (barrelProto) {
            const inst = barrelProto.clone(true);
            inst.updateMatrixWorld(true);
            const rawBox = new THREE.Box3().setFromObject(inst);
            const ctr = new THREE.Vector3();
            rawBox.getCenter(ctr);
            const h = Math.max(0.01, rawBox.max.y - rawBox.min.y);
            const s = 1.02 / h;
            inst.scale.setScalar(s);
            inst.position.set(-ctr.x * s, -rawBox.min.y * s, -ctr.z * s);
            mesh = new THREE.Group();
            mesh.position.set(b.x, 0, b.z);
            mesh.add(inst);
          } else {
            mesh = buildFuelBarrelMesh(b.x, b.z);
          }
          this.sectorPropsGroup.add(mesh);
          this.fuelBarrels.push({
            group: mesh,
            pos: new THREE.Vector3(b.x, 0.48, b.z),
            hp: 32,
            exploded: false,
          });
        }
      } else {
        this.sectorPropsGroup.visible = false;
      }

      if (result.loadReport && result.loadReport.failed.length > 0) {
        this.lastError = `تحذير: فشل تحميل ${result.loadReport.failed.length} أصل في العالم`;
      }

      this.sectorSurface =
        id === 'urban_base' || id === 'abandoned_city'
          ? 'asphalt'
          : id === 'combat_forest'
            ? 'grass'
            : id === 'battlefield' || id === 'ruins_valley'
              ? 'gravel'
              : 'sand';

      this.syncMissionHud();
      const spawnGroundY = this.getGroundHeightAt(spec.playerSpawn.x, spec.playerSpawn.z);
      this.playerPos.set(spec.playerSpawn.x, spawnGroundY, spec.playerSpawn.z);
      this.playerVel.set(0, 0, 0);
      this.playerYaw = spec.playerSpawn.yaw;
      this.playerGrounded = true;
      this.actionLockTimer = 0;
      this.virtualBlock = false;
      this.playHud.isBlocking = false;
      if (this.charWrapper) {
        this.charWrapper.position.copy(this.playerPos);
        this.charWrapper.rotation.y = this.playerYaw;
      }

      // Respawn curated battlefield squad or default world wave
      if (this.mode === 'play') {
        if (result.enemies && result.enemies.length > 0) {
          this.enemyManager.clearAll();
          await Promise.all(
            result.enemies.map((e) =>
              this.enemyManager.spawnEnemy(e.archetype, new THREE.Vector3(e.x, 0, e.z), e.role, {
                tactic: e.tactic,
                isBoss: e.isBoss,
                bossNameAr: e.bossNameAr,
                bossHp: e.bossHp,
              }),
            ),
          );
          this.playHud.enemiesAlive = this.enemyManager.aliveCount;
          this.playHud.enemiesTotal = this.enemyManager.enemies.length;
          this.syncBossHud();
        } else {
          await this.spawnDefaultEnemySquad();
        }
      }
      this.lastNotice = `تم الدخول إلى: ${spec.nameAr}`;
    } catch {
      this.lastError = `تعذّر تحميل عالم ${spec.nameAr}، تم الإبقاء على العالم الحالي.`;
    } finally {
      this.playHud.worldLoading = false;
      this.loadingLabel = null;
      this.loadingProgress = 100;
      this.emitState();
    }
  }

  // --- Real Soldier & Robot Enemy Test Mode API ---
  public async spawnDefaultEnemySquad(): Promise<void> {
    this.playHud.enemyLoading = true;
    this.emitState();
    await this.enemyManager.spawnWaveDefault(
      this.worldSpawnPoints.length ? this.worldSpawnPoints : undefined,
    );
    this.playHud.enemyLoading = false;
    this.playHud.enemiesAlive = this.enemyManager.aliveCount;
    this.playHud.enemiesTotal = this.enemyManager.enemies.length;
    this.emitState();
  }

  public async spawnTestEnemy(archetype: EnemyArchetypeId, role: EnemyCombatRole, count = 1): Promise<void> {
    this.playHud.enemyLoading = true;
    this.emitState();
    const baseDist = 6.5;
    for (let i = 0; i < count; i++) {
      const spreadAngle = (i - (count - 1) / 2) * 0.45;
      const yaw = this.camOrbitYaw + Math.PI + spreadAngle;
      const px = this.playerPos.x + Math.sin(yaw) * (baseDist + (i % 2) * 2.2);
      const pz = this.playerPos.z + Math.cos(yaw) * (baseDist + (i % 2) * 2.2);
      const clampedX = Math.max(-16, Math.min(16, px));
      const clampedZ = Math.max(-16, Math.min(16, pz));
      await this.enemyManager.spawnEnemy(archetype, new THREE.Vector3(clampedX, 0, clampedZ), role);
    }
    this.playHud.enemyLoading = false;
    this.playHud.enemiesAlive = this.enemyManager.aliveCount;
    this.playHud.enemiesTotal = this.enemyManager.enemies.length;
    this.emitState();
  }

  public damageNearestEnemy(amount = 35): void {
    const target = this.findNearestAliveEnemy();
    if (!target) return;
    const kb = target.group.position.clone().sub(this.playerPos);
    kb.y = 0;
    if (kb.lengthSq() > 0.001) kb.normalize();
    this.enemyManager.damageEnemy(target, amount, kb, 3.0);
    this.playHud.lastDamageDealt = amount;
    this.audio.playMeleeImpact('heavy');
    this.playHud.enemiesAlive = this.enemyManager.aliveCount;
    this.emitState();
  }

  public killNearestEnemy(): void {
    const target = this.findNearestAliveEnemy();
    if (!target) return;
    this.enemyManager.damageEnemy(target, 9999, undefined, 0);
    this.playHud.enemiesAlive = this.enemyManager.aliveCount;
    this.emitState();
  }

  public clearEnemies(): void {
    this.enemyManager.clearAll();
    this.playHud.enemiesAlive = 0;
    this.playHud.enemiesTotal = 0;
    this.emitState();
  }

  private findNearestAliveEnemy() {
    let best = null;
    let bestDist = Infinity;
    for (const e of this.enemyManager.enemies) {
      if (!e.alive) continue;
      const d = e.group.position.distanceTo(this.playerPos);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  public setMusicVolume(volume: number): void {
    this.audio.setMusicVolume(volume);
  }

  public getMusicVolume(): number {
    return this.audio.getMusicVolume();
  }

  public startMusic(): void {
    this.audio.startFightMusic();
  }

  public stopMusic(): void {
    this.audio.stopFightMusic();
  }

  public resetTargets(): void {
    this.targets.forEach((t) => {
      t.health = t.maxHealth;
      t.alive = true;
      t.hitFlash = 0;
      t.velX = 0;
      t.velZ = 0;
      t.staggerTimer = 0;
      t.group.visible = true;
      t.group.position.copy(t.basePos);
      t.group.rotation.set(0, 0, 0);
      t.coreMat.emissive.setHex(0xdc2626);
      t.coreMat.emissiveIntensity = 0.9;
    });
    // Refill reserve ammo on each fresh target wave
    this.reserveAmmoMap = this.createInitialReserveAmmo();
    this.syncAmmoHud();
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

  // --- Full 8-Weapon Arsenal, Back-Holster Switching & Smart Touch Controls API ---
  private applyLoadoutImmediate(nextId: WeaponId): void {
    const prevId = this.weaponId;
    if (prevId !== nextId && WEAPON_SPECS[prevId].canHolsterOnBack) {
      // Automatically sling the previous long gun cleanly onto Desert Warrior's back!
      this.backWeaponId = prevId;
    } else if (nextId === this.backWeaponId && WEAPON_SPECS[nextId].canHolsterOnBack) {
      // Drawing the gun currently on the back leaves no duplicate on the spine
      this.backWeaponId = null;
    } else if (!this.backWeaponId && nextId !== 'assault_rifle' && !WEAPON_SPECS[nextId].canHolsterOnBack) {
      this.backWeaponId = 'assault_rifle';
    }

    this.weaponId = nextId;
    this.weaponClass = WEAPON_SPECS[nextId].weaponClass;
    if (this.weaponClass === 'firearm') {
      this.lastArmedWeaponId = nextId;
      this.combatMode = 'armed';
    } else if (nextId === 'unarmed') {
      this.combatMode = 'unarmed';
    }
    this.playHud.combatMode = this.combatMode;
    this.weaponRig?.setLoadout(this.weaponId, this.backWeaponId);
    this.syncAmmoHud();
  }

  public selectWeapon(id: WeaponId): void {
    if (this.isDeadState) return;
    if (id === this.weaponId && this.pendingSwapWeaponId === null) return;

    const spec = WEAPON_SPECS[id];
    // Cancel any active reload cleanly when switching weapons
    this.reloadTimer = 0;
    this.playHud.reloading = false;
    this.playHud.reloadProgress = 0;
    this.comboStep = 0;
    this.playHud.comboStep = 0;
    this.virtualAim = false;
    this.playHud.isAiming = false;
    this.virtualFireHold = false;

    const isHolstering = this.weaponId !== 'unarmed' && WEAPON_SPECS[this.weaponId].weaponClass === 'firearm';
    this.audio.playEquip(id);

    if (this.mode === 'play' && this.activePreset === 'desert_warrior') {
      // Smooth holster/draw swap: swap parent socket mid-animation as hand reaches pocket/back!
      const holsteringToUnarmed = isHolstering && id === 'unarmed';
      this.pendingSwapWeaponId = id;
      this.weaponSwapTimer = 0.2;
      this.playHud.weaponSwitching = true;
      this.actionLockTimer = 0.38;
      this.playHud.activeAction = id === 'unarmed' ? 'إعادة السلاح للظهر' : `سحب: ${spec.shortAr}`;
      this.playHud.stateName = id === 'unarmed' ? 'weapon_holster' : 'weapon_equip';
      this.playClipById(holsteringToUnarmed ? 'rifle_unequip' : 'rifle_equip', 0.08, true, holsteringToUnarmed ? 3.2 : 2.6);
      this.emitState();
      return;
    }

    // In Studio showcase mode swap immediately so user can inspect every gun in hand or on back
    this.pendingSwapWeaponId = null;
    this.weaponSwapTimer = 0;
    this.playHud.weaponSwitching = false;
    this.applyLoadoutImmediate(id);
    this.playHud.activeAction = spec.ar;
    this.playHud.stateName = spec.weaponClass === 'firearm' ? 'weapon_equip' : spec.weaponClass === 'melee' ? 'melee_ready' : 'unarmed_ready';

    if (this.activePreset === 'desert_warrior') {
      if (spec.weaponClass === 'firearm') {
        // Real Mixamo two-handed rifle hold immediately on selecting any firearm in Studio!
        this.playClipById('walk_rifle', 0.14, false, 0.06);
      } else if (spec.weaponClass === 'melee') {
        this.playClipById('sword_slash', 0.12, true, 1.0);
      } else {
        this.playClipById('proc_idle', 0.14, false, 1.0);
      }
    }
    this.emitState();
  }

  public setWeaponClass(cls: WeaponClass): void {
    if (cls === 'unarmed') {
      this.selectWeapon('unarmed');
    } else if (cls === 'melee') {
      this.selectWeapon('knife');
    } else {
      const target =
        this.weaponClass === 'firearm'
          ? this.weaponId
          : this.backWeaponId && WEAPON_SPECS[this.backWeaponId].weaponClass === 'firearm'
            ? this.backWeaponId
            : 'assault_rifle';
      this.selectWeapon(target);
    }
  }

  public cycleWeapon(dir: 1 | -1 = 1): void {
    const idx = WEAPON_ORDER.indexOf(this.weaponId);
    const nextIdx = (idx + dir + WEAPON_ORDER.length) % WEAPON_ORDER.length;
    this.selectWeapon(WEAPON_ORDER[nextIdx]);
  }

  public async importWeaponAudio(slot: AudioSlot, file: File, weaponId?: WeaponId): Promise<void> {
    try {
      const name = await this.audio.loadCustomSound(slot, file, weaponId);
      const targetLabel = weaponId ? WEAPON_SPECS[weaponId].shortAr : 'عام';
      this.lastNotice = `تم ربط صوت "${name}" (${targetLabel} · ${slot}).`;
      this.lastError = null;
      this.emitState();
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : 'تعذّر قراءة ملف الصوت (MP3/WAV/OGG).';
      this.emitState();
    }
  }

  public clearWeaponAudio(slot: AudioSlot, weaponId?: WeaponId): void {
    this.audio.clearCustomSound(slot, weaponId);
    this.lastNotice = 'تمت استعادة المؤثر الصوتي الافتراضي.';
    this.emitState();
  }

  public async importWeaponFile(file: File, slot: 'firearm' | 'melee'): Promise<void> {
    if (this.activePreset !== 'desert_warrior') {
      await this.loadDesertWarriorPack();
    }
    if (!this.weaponRig) {
      this.lastError = 'لا توجد يد يمنى مرتبطة لتثبيت السلاح.';
      this.emitState();
      return;
    }
    try {
      this.loadingLabel = `جاري تثبيت السلاح "${file.name}" على يد محارب الصحراء...`;
      this.emitState();
      const loaded = await loadWeaponFile(file, this.doubleSided, this.maxAnisotropy);
      this.weaponRig.setCustomWeapon(slot, loaded.object, loaded.name);
      this.setWeaponClass(slot);
      this.loadingLabel = null;
      this.lastNotice = `تم تثبيت السلاح "${loaded.name}" في اليد اليمنى لمحارب الصحراء (${slot === 'firearm' ? 'سلاح ناري' : 'سلاح أبيض'}).`;
      this.emitState();
    } catch (err) {
      this.loadingLabel = null;
      this.lastError = err instanceof Error ? err.message : 'تعذّر قراءة ملف السلاح ثلاثي الأبعاد.';
      this.emitState();
    }
  }

  public clearCustomWeapon(slot: 'firearm' | 'melee'): void {
    this.weaponRig?.clearCustomWeapon(slot);
    this.lastNotice = 'تمت استعادة السلاح التكتيكي الافتراضي.';
    this.emitState();
  }

  public rotateCustomWeapon(slot: 'firearm' | 'melee'): void {
    this.weaponRig?.rotateCustomWeapon(slot);
  }

  public switchWeaponClass(): void {
    this.cycleWeapon(1);
  }

  public setTouchControlsEnabled(enabled: boolean): void {
    this.touchControlsEnabled = enabled;
    this.emitState();
  }

  public setTouchSensitivity(sens: number): void {
    this.touchSensitivity = THREE.MathUtils.clamp(sens, 0.5, 1.8);
  }

  public setVirtualMove(x: number, y: number): void {
    const sx = x * this.touchSensitivity;
    const sy = y * this.touchSensitivity;
    this.virtualMoveX = THREE.MathUtils.clamp(sx, -1, 1);
    this.virtualMoveY = THREE.MathUtils.clamp(sy, -1, 1);
  }

  public setVirtualSprint(active: boolean): void {
    // Guard: cannot sprint while crawling or dead!
    if (this.isDeadState || this.virtualCrawl) {
      this.virtualSprint = false;
      this.playHud.isSprinting = false;
      this.emitState();
      return;
    }
    this.virtualSprint = active;
    this.playHud.isSprinting = active;
    this.emitState();
  }

  public setVirtualCrouch(active: boolean): void {
    if (this.isDeadState) return;
    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (
      active &&
      this.mode === 'play' &&
      this.playerGrounded &&
      !this.activeCover &&
      !this.virtualCrawl &&
      this.slideTimer <= 0 &&
      horizSpeed > 5.0
    ) {
      // Trigger Tactical Slide from sprint!
      this.slideTimer = 0.56;
      this.actionLockTimer = 0.44;
      this.playerVel.x += Math.sin(this.playerYaw) * 3.6;
      this.playerVel.z += Math.cos(this.playerYaw) * 3.6;
      this.heroFsm.request('slide', true);
      this.playHud.activeAction = 'انزلاق تكتيكي!';
      this.playHud.stateName = 'slide';
      this.audio.playSlide();
      this.vfx.spawnKickDust(new THREE.Vector3(this.playerPos.x, 0.32, this.playerPos.z), 1.45, 0xe8dcc8, 0.25);
      this.vfx.spawnShockwave(this.playerPos, 0xfbbf24, 1.35);
      if (this.activePreset === 'desert_warrior') {
        this.playClipById('proc_slide', 0.08, true, 1.0);
      }
      this.virtualSprint = false;
      this.playHud.isSprinting = false;
      this.emitState();
      return;
    }
    this.virtualCrouch = active;
    if (active) {
      this.virtualCrawl = false;
      this.virtualSprint = false;
      this.playHud.isCrawling = false;
      this.playHud.isSprinting = false;
      this.heroFsm.request('crouch');
    }
    this.playHud.isCrouching = active;
    this.emitState();
  }

  public setVirtualCrawl(active: boolean): void {
    if (this.isDeadState) return;
    this.virtualCrawl = active;
    if (active) {
      this.virtualCrouch = false;
      this.virtualSprint = false;
      this.playHud.isCrouching = false;
      this.playHud.isSprinting = false;
    }
    this.playHud.isCrawling = active;
    this.emitState();
  }

  public setVirtualAim(active: boolean): void {
    if (this.isDeadState || this.weaponClass !== 'firearm') return;
    this.virtualAim = active;
    this.playHud.isAiming = active;
    if (active) {
      this.heroFsm.request(this.activeCover ? 'cover_peek_left' : 'weapon_aim');
    }
    this.emitState();
  }

  /** Persistent mobile toggle for AIM button: tap ON -> stays ON while firing -> tap again OFF */
  public toggleAim(): void {
    this.setVirtualAim(!this.virtualAim);
  }

  public setAimAssistEnabled(enabled: boolean): void {
    this.aimAssistEnabled = enabled;
    this.playHud.aimAssistEnabled = enabled;
    try {
      window.localStorage.setItem('sw_aim_assist_enabled', enabled ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    if (!enabled) {
      this.lockedTargetId = null;
      this.hasLockedTargetPos = false;
      this.playHud.lockedTarget = null;
    }
    this.emitState();
  }

  public getAimAssistEnabled(): boolean {
    return this.aimAssistEnabled;
  }

  /**
   * Unified camera-center raycast: determines the TRUE single world target point under the
   * screen center crosshair (enemies -> barrels -> target drones -> solid walls -> 60m fallback).
   * Both weapon muzzle LookAt/IK and bullet firing rays aim strictly at this exact point!
   */
  private computeCameraAimPoint(out: THREE.Vector3): THREE.Vector3 {
    this.camera.updateMatrixWorld(true);
    this.raycaster.setFromCamera(this._screenCenter, this.camera);
    const camOrigin = this.raycaster.ray.origin;
    const camDir = this.raycaster.ray.direction;
    const maxDist = this.weaponId === 'sniper' ? 75 : 55;
    const colliders = this.getActiveColliders();

    let wallDist = maxDist;
    for (let i = 0; i < colliders.length; i++) {
      const box = colliders[i];
      if (box.max.y < 0.8) continue;
      // Ignore the player's own active low cover when aiming over it
      if (this.activeCover && box === this.activeCover.collider && this.activeCover.isLowCover) continue;
      const hit = this.raycaster.ray.intersectBox(box, this._wallPtScratch);
      if (hit) {
        const d = hit.distanceTo(camOrigin);
        if (d > 1.2 && d < wallDist) {
          wallDist = d;
        }
      }
    }

    let bestDist = wallDist;
    let foundHit = false;

    // 1) Nearest unobstructed enemy hitbox under camera crosshair
    for (let i = 0; i < this.enemyManager.enemies.length; i++) {
      const e = this.enemyManager.enemies[i];
      if (!e.alive) continue;
      // Head
      this._assistChest.set(e.group.position.x, e.group.position.y + 1.66, e.group.position.z);
      const hAlong = this._assistEye.copy(this._assistChest).sub(camOrigin).dot(camDir);
      if (hAlong > 1.5 && hAlong < bestDist && this.raycaster.ray.distanceToPoint(this._assistChest) < 0.36) {
        bestDist = hAlong;
        out.copy(this._assistChest);
        foundHit = true;
        continue;
      }
      // Chest/Torso
      this._assistChest.set(e.group.position.x, e.group.position.y + 1.18, e.group.position.z);
      const cAlong = this._assistEye.copy(this._assistChest).sub(camOrigin).dot(camDir);
      if (cAlong > 1.5 && cAlong < bestDist && this.raycaster.ray.distanceToPoint(this._assistChest) < 0.72) {
        bestDist = cAlong;
        out.copy(this._assistChest);
        foundHit = true;
      }
    }

    // 2) Fuel barrels
    for (let i = 0; i < this.fuelBarrels.length; i++) {
      const b = this.fuelBarrels[i];
      if (b.exploded) continue;
      const bAlong = this._assistEye.copy(b.pos).sub(camOrigin).dot(camDir);
      if (bAlong > 1.5 && bAlong < bestDist && this.raycaster.ray.distanceToPoint(b.pos) < 0.5) {
        bestDist = bAlong;
        out.copy(b.pos);
        foundHit = true;
      }
    }

    // 3) Target drones
    for (let i = 0; i < this.targets.length; i++) {
      const t = this.targets[i];
      if (!t.alive) continue;
      this._assistChest.set(t.group.position.x, t.group.position.y + 1.48, t.group.position.z);
      const tAlong = this._assistEye.copy(this._assistChest).sub(camOrigin).dot(camDir);
      if (tAlong > 1.5 && tAlong < bestDist && this.raycaster.ray.distanceToPoint(this._assistChest) < t.radius) {
        bestDist = tAlong;
        out.copy(this._assistChest);
        foundHit = true;
      }
    }

    // 4) Soft-lock assist magnet only when Aim Assist toggle is ON and target is unobstructed
    if (!foundHit && this.aimAssistEnabled && this.hasLockedTargetPos && this.lockedTargetId) {
      this._assistEye.set(this.playerPos.x, this.playerPos.y + 1.48, this.playerPos.z);
      if (hasLineOfSight(this._assistEye, this._assistShotPos, colliders, 0.9, this.activeCover?.collider)) {
        out.copy(this._assistShotPos);
        return out;
      }
    }

    if (!foundHit) {
      out.copy(camOrigin).addScaledVector(camDir, bestDist);
      out.y = Math.max(0.25, out.y);
    }
    return out;
  }

  /**
   * Smart Target Assist (Cover Fire inspired soft acquisition):
   * - Respects optional `aimAssistEnabled` toggle
   * - Configurable cone around screen center (never auto-fires!)
   * - Ray-vs-AABB wall-occlusion check hides red indicator immediately behind solid walls
   * - Prioritizes screen-center angle + distance with sticky hysteresis to avoid flicker
   */
  private updateTargetAssist(): void {
    this.playHud.aimAssistEnabled = this.aimAssistEnabled;
    if (!this.aimAssistEnabled || this.mode !== 'play' || this.isDeadState || this.weaponClass !== 'firearm') {
      if (this.lockedTargetId !== null || this.playHud.lockedTarget) {
        this.lockedTargetId = null;
        this.hasLockedTargetPos = false;
        this.playHud.lockedTarget = null;
        this.emitState();
      }
      return;
    }

    const colliders = this.getActiveColliders();
    const maxRange = this.weaponId === 'sniper' ? 62 : 40;
    const maxConeNdc = this.virtualAim ? 0.34 : 0.24;
    this._assistEye.set(
      this.playerPos.x,
      this.playerPos.y + (this.activeCover && !(this.virtualAim || this.virtualFireHold) ? 1.18 : 1.56),
      this.playerPos.z,
    );

    let bestId: string | null = null;
    let bestScore = Infinity;
    let bestScreenX = 50;
    let bestScreenY = 50;
    let bestDist = 0;
    let bestHpRatio = 1;
    let bestWorldX = 0;
    let bestWorldY = 0;
    let bestWorldZ = 0;

    for (let i = 0; i < this.enemyManager.enemies.length; i++) {
      const e = this.enemyManager.enemies[i];
      if (!e.alive) continue;
      this._assistChest.set(e.group.position.x, e.group.position.y + 1.32, e.group.position.z);
      const dist = this._assistEye.distanceTo(this._assistChest);
      if (dist < 1.2 || dist > maxRange) continue;

      this._assistProj.copy(this._assistChest).project(this.camera);
      if (this._assistProj.z < -1 || this._assistProj.z > 1) continue;

      const eid = String(e.id);
      const ndcDist = Math.hypot(
        this._assistProj.x - this._screenCenter.x,
        this._assistProj.y - this._screenCenter.y,
      );
      const isSticky = eid === this.lockedTargetId;
      if (ndcDist > (isSticky ? maxConeNdc + 0.08 : maxConeNdc)) continue;

      // Wall-occlusion check: skip enemies hidden behind solid walls/buildings/barriers!
      if (!hasLineOfSight(this._assistEye, this._assistChest, colliders, 0.9, this.activeCover?.collider)) {
        continue;
      }

      const angleScore = ndcDist * 3.8;
      const distScore = (dist / maxRange) * 0.8;
      const hysteresisBonus = isSticky ? -0.11 : 0;
      const score = angleScore + distScore + hysteresisBonus;

      if (score < bestScore) {
        bestScore = score;
        bestId = eid;
        bestScreenX = THREE.MathUtils.clamp((this._assistProj.x * 0.5 + 0.5) * 100, 6, 94);
        bestScreenY = THREE.MathUtils.clamp((-this._assistProj.y * 0.5 + 0.5) * 100, 8, 92);
        bestDist = dist;
        bestHpRatio = Math.max(0, Math.min(1, e.health / Math.max(1, e.maxHealth)));
        bestWorldX = this._assistChest.x;
        bestWorldY = this._assistChest.y;
        bestWorldZ = this._assistChest.z;
      }
    }

    const prev = this.playHud.lockedTarget;
    if (bestId) {
      this.lockedTargetId = bestId;
      this.hasLockedTargetPos = true;
      this._assistShotPos.set(bestWorldX, bestWorldY, bestWorldZ);
      const changed =
        !prev ||
        prev.id !== bestId ||
        Math.abs(prev.screenX - bestScreenX) > 0.6 ||
        Math.abs(prev.screenY - bestScreenY) > 0.6;
      if (changed) {
        this.playHud.lockedTarget = {
          id: bestId,
          screenX: bestScreenX,
          screenY: bestScreenY,
          dist: Math.round(bestDist),
          hpRatio: bestHpRatio,
        };
      }
    } else if (this.lockedTargetId !== null || prev) {
      this.lockedTargetId = null;
      this.hasLockedTargetPos = false;
      this.playHud.lockedTarget = null;
    }
  }

  private getNearestTargetDistance(): number {
    let best = 999;
    for (const e of this.enemyManager.enemies) {
      if (!e.alive) continue;
      const d = Math.hypot(e.group.position.x - this.playerPos.x, e.group.position.z - this.playerPos.z);
      if (d < best) best = d;
    }
    for (const t of this.targets) {
      if (!t.alive) continue;
      const d = t.group.position.distanceTo(this.playerPos);
      if (d < best) best = d;
    }
    return best;
  }

  /**
   * Soft melee target finder prioritizing alive soldiers/robots over drones.
   * Ensures strikes lock cleanly onto the nearest opponent within combat reach.
   */
  private findNearestCombatTarget(maxDist = 6.2): { pos: THREE.Vector3; dist: number; isEnemy: boolean } | null {
    let bestEnemy: { pos: THREE.Vector3; dist: number; isEnemy: boolean } | null = null;
    for (const e of this.enemyManager.enemies) {
      if (!e.alive) continue;
      const dx = e.group.position.x - this.playerPos.x;
      const dz = e.group.position.z - this.playerPos.z;
      const d = Math.hypot(dx, dz);
      if (d <= maxDist && (!bestEnemy || d < bestEnemy.dist)) {
        bestEnemy = { pos: e.group.position, dist: d, isEnemy: true };
      }
    }
    if (bestEnemy) return bestEnemy;

    let bestDrone: { pos: THREE.Vector3; dist: number; isEnemy: boolean } | null = null;
    for (const t of this.targets) {
      if (!t.alive) continue;
      const dx = t.group.position.x - this.playerPos.x;
      const dz = t.group.position.z - this.playerPos.z;
      const d = Math.hypot(dx, dz);
      if (d <= maxDist && (!bestDrone || d < bestDrone.dist)) {
        bestDrone = { pos: t.group.position, dist: d, isEnemy: false };
      }
    }
    return bestDrone;
  }

  private getCurrentStickDirection(): MoveDirection {
    let ix = this.virtualMoveX;
    let iy = this.virtualMoveY;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iy += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iy -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    return classifyStickDirection(ix, iy);
  }

  private syncCombatHud(): void {
    this.playHud.combatState = this.combat.state;
    this.playHud.comboChainName = this.combat.comboChainLabelAr;
    this.playHud.comboStep = this.combat.comboStep;
    this.playHud.powerCharge = this.combat.powerCharge;
    this.playHud.powerCooldown = this.combat.powerCooldown;
    this.playHud.dodgeIFrame = this.combat.isDodgeInvulnerable;
    this.playHud.blockLevel = this.combat.blockLevel;
    this.playHud.counterReady = this.counterWindowTimer > 0 || this.combat.counterWindowTimer > 0;
  }

  private executeCombatMove(move: CombatMoveSpec, dir: MoveDirection): void {
    this.combat.beginMove(move, dir);
    this.comboStep = this.combat.comboStep;
    this.comboWindowTimer = 1.35;

    if (move.yawTurnRad) {
      this.playerYaw += move.yawTurnRad;
    }
    if (move.lungeSpeed > 0) {
      this.playerVel.x += Math.sin(this.playerYaw) * move.lungeSpeed;
      this.playerVel.z += Math.cos(this.playerYaw) * move.lungeSpeed;
    }

    if (move.isPower || move.isCounter) {
      this.vfx.spawnShockwave(this.playerPos, move.vfxColor, move.isPower ? 4.0 : 2.8);
      this.camShake = Math.max(this.camShake, move.isPower ? 0.24 : 0.16);
    }

    this.startCombatStrike(
      move.clipId,
      move.labelAr,
      move.isAirAttack ? 'air_attack' : move.isPower ? 'power_attack' : move.isCounter ? 'counter_attack' : move.chainId,
      move.damage,
      move.hitStartFrac,
      move.hitEndFrac,
      move.durationSec,
      move.range,
      move.timeScale,
      move.arcDot,
      move.knockback,
      move.staggerSec,
      move.sfxKind,
      move.whooshFrac,
    );
  }

  /**
   * Unified Contextual Attack (Tekken / Eddy Gordo core):
   * - While airborne: launches dedicated Jump Attack (air_attack / flying_kick)!
   * - Tap 1/2/3/timed: punches -> elbows -> capoeira -> breakdance finisher
   * - Forward/Back/Side + Attack: directional martial arts flow
   * - After Dodge/Block: instant Counter Attack!
   */
  public triggerContextualAttack(): void {
    if (this.isDeadState || this.virtualCrawl) return;
    this.tripleKickQueue = [];
    this.playHud.tripleKickActive = false;

    const dir = this.getCurrentStickDirection();
    const wClass = this.weaponClass;

    // Airborne Jump Attack!
    if (!this.playerGrounded && wClass !== 'firearm') {
      if (this.combat.activeMove?.isAirAttack) return;
      this.executeCombatMove(COMBAT_MOVES.air_attack, dir);
      return;
    }

    // Buffer seamlessly if current move hasn't entered safe cancel window yet
    if (this.combat.activeMove && !this.combat.canCancelIntoNext) {
      this.combat.queueAttack(dir, wClass);
      return;
    }

    if (this.counterWindowTimer > 0) {
      this.counterWindowTimer = 0;
      this.combat.counterWindowTimer = 0.2;
    }

    const move = this.combat.resolveNextAttack(dir, wClass, this.getNearestTargetDistance());
    this.executeCombatMove(move, dir);
  }

  /**
   * Special button: cycles 3 diverse Breakdance + Capoeira multi-move sequences
   * so pressing Special delivers fluid varied choreography instead of repeating one clip.
   */
  public triggerSpecialSequence(): void {
    if (this.isDeadState || this.virtualCrawl) return;
    this.tripleKickQueue = [];
    this.playHud.tripleKickActive = false;
    const move = this.combat.startNextSpecialSequence();
    if (move) {
      this.vfx.spawnShockwave(this.playerPos, 0x38bdf8, 3.2);
      this.executeCombatMove(move, this.getCurrentStickDirection());
    }
  }

  /**
   * Smart Defense / Dodge single-button tap:
   * - Double-tap within 290ms OR holding a movement direction -> quick directional Dodge (+ i-frames & Counter window)
   * - Single neutral press/hold -> Block (high or low when crouching)
   */
  public triggerDefenseTap(): void {
    if (this.isDeadState || this.virtualCrawl) return;
    const now = performance.now();
    const dir = this.getCurrentStickDirection();
    const isDoubleTap = now - this.lastDefenseTapAt <= 290;
    this.lastDefenseTapAt = now;
    if (isDoubleTap || dir !== 'neutral') {
      this.setVirtualBlock(false);
      this.triggerDodge();
    } else {
      this.setVirtualBlock(true);
    }
  }

  public startPowerCharge(): void {
    if (this.isDeadState || this.virtualCrawl) return;
    if (!this.combat.startPowerCharge()) return;
    this.powerChargeHeld = true;
    this.tripleKickQueue = [];
    this.playHud.tripleKickActive = false;
    this.playHud.stateName = 'power_charge';
    this.playHud.activeAction = 'شحن الضربة القوية...';
    this.vfx.spawnShockwave(this.playerPos, 0xf59e0b, 1.8);
    if (this.activePreset === 'desert_warrior') {
      this.playClipById('mutant_punch', 0.1, true, 0.22);
    }
    this.syncCombatHud();
    this.emitState();
  }

  public releasePowerCharge(): void {
    if (!this.powerChargeHeld && !this.combat.isPowerCharging) return;
    this.powerChargeHeld = false;
    const comboActive = this.combat.comboStep >= 2 && this.combat.comboResetTimer > 0;
    const move = this.combat.releasePowerCharge(comboActive);
    if (move) {
      this.executeCombatMove(move, this.getCurrentStickDirection());
    }
  }

  public cancelPowerCharge(): void {
    this.powerChargeHeld = false;
    this.combat.isPowerCharging = false;
    this.combat.powerCharge = 0;
    if (this.combat.state === 'power_charge') this.combat.state = 'idle';
    this.syncCombatHud();
    this.emitState();
  }

  /**
   * Incoming damage resolver honoring timed dodge i-frames (0.06s..0.34s) & high/low block mitigation (70%).
   */
  public applyIncomingPlayerDamage(rawAmount: number): { mitigated: number; status: 'dodged' | 'blocked' | 'hit' } {
    if (this.isDeadState) return { mitigated: 0, status: 'dodged' };
    if (this.combat.isDodgeInvulnerable) {
      this.playHud.activeAction = 'تفادي مثالي! (هجوم مضاد)';
      return { mitigated: 0, status: 'dodged' };
    }
    if (this.combat.blockLevel !== 'none' || this.virtualBlock) {
      const reduced = Math.max(1, Math.round(rawAmount * 0.3));
      this.playHud.health = Math.max(0, this.playHud.health - reduced);
      this.combat.counterWindowTimer = 0.92;
      this.counterWindowTimer = 0.92;
      this.audio.playBlockImpact();
      this.playHud.activeAction = this.combat.blockLevel === 'low' ? 'صد منخفض!' : 'صد عالٍ!';
      this.syncCombatHud();
      this.emitState();
      return { mitigated: reduced, status: 'blocked' };
    }
    this.playHud.health = Math.max(0, this.playHud.health - rawAmount);
    if (this.playHud.health <= 0) {
      this.triggerDeathPreview();
    } else {
      this.triggerHitReaction();
    }
    return { mitigated: rawAmount, status: 'hit' };
  }

  /**
   * Serializable event sync hooks (ready for WebSocket/WebRTC multiplayer without streaming per-frame animations).
   */
  public getCombatSyncState(): {
    state: string;
    chainId: string;
    comboStep: number;
    weaponId: WeaponId;
    pos: [number, number, number];
    yaw: number;
    latestEvent: CombatSyncEvent | null;
  } {
    return {
      state: this.combat.state,
      chainId: this.combat.currentChainId,
      comboStep: this.combat.comboStep,
      weaponId: this.weaponId,
      pos: [this.playerPos.x, this.playerPos.y, this.playerPos.z],
      yaw: this.playerYaw,
      latestEvent: this.combat.getLatestSyncEvent(),
    };
  }

  public applyRemoteCombatEvent(event: CombatSyncEvent): void {
    if (event.type === 'dodge') {
      this.triggerDodge();
      return;
    }
    if (event.type === 'block') {
      this.setVirtualBlock(true);
      return;
    }
    if (event.moveId && COMBAT_MOVES[event.moveId]) {
      this.executeCombatMove(COMBAT_MOVES[event.moveId], event.dir);
    }
  }

  public setVirtualBlock(active: boolean): void {
    if (this.isDeadState || this.virtualCrawl) return;
    this.virtualBlock = active;
    this.playHud.isBlocking = active;
    this.combat.setBlock(active, this.virtualCrouch);
    if (active) {
      this.counterWindowTimer = 0.92;
      this.combat.counterWindowTimer = 0.92;
      this.playHud.counterReady = true;
      this.playHud.stateName = this.virtualCrouch ? 'low_block' : 'block';
      this.playHud.activeAction = this.virtualCrouch ? 'صد منخفض ودفاع' : 'صد عالٍ ودفاع';
      this.playClipById(this.virtualCrouch ? 'crouch_idle' : 'center_block', 0.1, false, 1.0);
    }
    this.syncCombatHud();
    this.emitState();
  }

  public setVirtualFireHold(active: boolean): void {
    this.virtualFireHold = active;
    if (active) this.triggerShoot();
  }

  public triggerJump(): void {
    if (this.isDeadState || !this.playerGrounded || this.virtualCrawl) return;
    this.tripleKickQueue = [];
    this.playHud.tripleKickActive = false;

    const vaultBoost = this.nearObstacle;
    this.playerVel.y = vaultBoost ? 9.6 : 8.4;
    if (vaultBoost) {
      // Forward parkour vault push right over the low barrier!
      this.playerVel.x += Math.sin(this.playerYaw) * 6.5;
      this.playerVel.z += Math.cos(this.playerYaw) * 6.5;
      this.heroFsm.request('vault', true);
      this.playHud.stateName = 'vault';
      this.playHud.activeAction = 'تخطي حاجز!';
      this.vfx.spawnShockwave(this.playerPos, 0x38bdf8, 2.2);
      this.vfx.spawnKickDust(new THREE.Vector3(this.playerPos.x, 0.28, this.playerPos.z), 1.3, 0xe8dcc8, 0.35);
    } else {
      this.heroFsm.request('jump', true);
      this.playHud.stateName = 'jump';
      this.playHud.activeAction = 'قفز';
    }
    this.playerGrounded = false;
    this.audio.playJump();
    if (this.activePreset === 'desert_warrior') {
      const hasVaultClip = vaultBoost && this.clipRecords.some((r) => r.item.id === 'proc_vault' && r.activeClip);
      this.playClipById(hasVaultClip ? 'proc_vault' : 'jump', 0.08, true, hasVaultClip ? 1.0 : vaultBoost ? 1.35 : 1.15);
    } else {
      this.playSlotAction('jump', 0.12, true);
    }
    this.emitState();
  }

  public triggerDodge(): void {
    if (this.isDeadState || this.combat.state === 'dodge' || this.virtualCrawl) return;
    const dir = this.getCurrentStickDirection();
    const dodgeClip = this.virtualCrouch
      ? 'walk_crouch_right'
      : dir === 'back'
        ? 'change_dir'
        : 'dodging';
    const rec = this.clipRecords.find((r) => r.item.id === dodgeClip);
    const realDur = rec?.activeClip?.duration ?? rec?.manifestEntry?.duration ?? 1.633;
    this.combat.beginDodge(dir, realDur);
    this.counterWindowTimer = 0.95;
    this.actionLockTimer = this.combat.dodgeDuration;
    this.playHud.stateName = 'dodge';
    this.playHud.activeAction =
      dir === 'left'
        ? 'تفادي يسار'
        : dir === 'right'
          ? 'تفادي يمين'
          : dir === 'back'
            ? 'انسحاب سريع'
            : this.virtualCrouch
              ? 'تفادي منخفض'
              : 'مراوغة دوّارة';
    this.audio.playDodgeWhoosh();

    // Directional evasion burst relative to camera orbit
    _forward.set(-Math.sin(this.camOrbitYaw), 0, -Math.cos(this.camOrbitYaw)).normalize();
    _right.set(Math.cos(this.camOrbitYaw), 0, -Math.sin(this.camOrbitYaw)).normalize();
    let dx = _right.x;
    let dz = _right.z;
    if (dir === 'left') {
      dx = -_right.x;
      dz = -_right.z;
    } else if (dir === 'back') {
      dx = -_forward.x;
      dz = -_forward.z;
    } else if (dir === 'forward') {
      dx = _forward.x;
      dz = _forward.z;
    }
    this.playerVel.x = dx * 9.0;
    this.playerVel.z = dz * 9.0;

    this.playClipById(dodgeClip, 0.08, true, 1.55);
    this.syncCombatHud();
    this.emitState();
  }

  private startCombatStrike(
    clipId: string,
    labelAr: string,
    stateName: string,
    damage: number,
    hitStart: number,
    hitEnd: number,
    duration: number,
    range: number,
    timeScale = 1.15,
    arcDot = -0.15,
    knockback = 2.8,
    staggerSec = 0.34,
    sfxKind: MeleeSfxKind = 'light',
    whooshFrac = 0.16,
  ): void {
    // CRITICAL: Do NOT play punch/hit impact audio on button press!
    // Whoosh fires at `whooshFrac` and REAL punch impact MP3 fires ONLY on actual target collision!
    const rec = this.clipRecords.find((r) => r.item.id === clipId);
    const realClipDur = rec?.activeClip?.duration ?? rec?.manifestEntry?.duration ?? duration;
    const effDur = Math.max(0.22, realClipDur / Math.max(0.25, timeScale));

    this.camShake = Math.max(this.camShake, 0.08 + damage * 0.0016);
    this.playHud.activeAction = labelAr;
    this.playHud.stateName = stateName;
    // Allow full animation completion (no premature mid-clip cut!)
    this.actionLockTimer = effDur;
    this.meleeCooldown = Math.max(0.16, effDur * 0.35);
    this.comboWindowTimer = Math.max(1.35, effDur + 0.55);

    // Auto-target lock-on & magnetic gap-closing step in Play Mode so melee hits make crisp contact!
    let targetPos: THREE.Vector3 | undefined;
    let closeDist: number | undefined;
    let closeSpeed: number | undefined;
    if (this.mode === 'play') {
      const lock = this.findNearestCombatTarget(6.2);
      if (lock) {
        const dx = lock.pos.x - this.playerPos.x;
        const dz = lock.pos.z - this.playerPos.z;
        if (dx * dx + dz * dz > 0.01) {
          this.playerYaw = Math.atan2(dx, dz);
        }
        targetPos = lock.pos;
        if (lock.dist > 1.24 && lock.dist <= 5.6) {
          closeDist = 1.12;
          closeSpeed = Math.min(11.5, Math.max(4.6, (lock.dist - closeDist) / Math.max(0.12, effDur * 0.34)));
        }
      }
    }

    if (this.charWrapper) {
      _vecA.copy(this.charWrapper.position);
      _forward.set(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw)).normalize();
      if (this.mode === 'studio') {
        _forward.set(0, 0, 1).applyAxisAngle(_up, THREE.MathUtils.degToRad(this.facingOffsetDeg));
      }
      if (sfxKind === 'kick' || clipId.includes('kick') || clipId.includes('chapa') || clipId.includes('breakdance')) {
        const isSpin = clipId.includes('chapa') || clipId.includes('breakdance') || sfxKind === 'finisher';
        this.vfx.spawnKickTrail(_vecA, _forward, isSpin ? 'spin' : 'hook');
      } else {
        this.vfx.triggerMeleeSlash(_vecA, _forward, sfxKind === 'blade');
      }
    }

    if (this.activePreset === 'desert_warrior') {
      this.playClipById(clipId, 0.08, true, timeScale);
    } else {
      this.playSlotAction('melee', 0.08, true);
    }

    // Active hitbox & separated audio event tracking synced strictly to real clip duration
    this.activeStrike = {
      id: `${clipId}_${Date.now()}`,
      sfxKind,
      damage,
      whooshFrac,
      whooshFired: false,
      impactSoundFired: false,
      hitStart,
      hitEnd,
      range,
      arcDot,
      knockback,
      staggerSec,
      hitIds: new Set<number>(),
      duration: effDur,
      elapsed: 0,
      targetPos,
      closeDist,
      closeSpeed,
    };
    this.syncCombatHud();
    this.emitState();
  }

  public triggerPunch(): void {
    if (this.isDeadState || this.virtualCrawl || this.meleeCooldown > 0) return;
    this.tripleKickQueue = [];
    this.playHud.tripleKickActive = false;

    if (this.counterWindowTimer > 0) {
      // Counter Attack bonus strike right after Block!
      this.counterWindowTimer = 0;
      this.playHud.counterReady = false;
      this.startCombatStrike('elbow_punch_alt', 'هجوم مضاد بالكوع!', 'counter_attack', 38, 0.22, 0.62, 1.35, 3.8, 1.5);
      return;
    }

    // Cycle ALL real punch clips: Jab Cross -> Fist Fight A -> Fist Fight B -> Heavy Mutant Punch!
    this.punchStep = (this.punchStep % 4) + 1;
    if (this.punchStep === 1) {
      this.startCombatStrike('jab_cross', 'لكمة جاب كروس', 'punch_1', 20, 0.2, 0.6, 1.3, 3.5, 1.45);
    } else if (this.punchStep === 2) {
      this.startCombatStrike('fist_fight_a', 'سلسلة لكمات أ', 'punch_2', 24, 0.18, 0.72, 1.9, 3.6, 1.75);
    } else if (this.punchStep === 3) {
      this.startCombatStrike('fist_fight_b', 'سلسلة لكمات ب', 'punch_3', 28, 0.18, 0.75, 1.9, 3.7, 1.75);
    } else {
      this.startCombatStrike('mutant_punch', 'لكمة ثقيلة مدمرة!', 'heavy_punch', 42, 0.32, 0.68, 1.05, 4.0, 1.25);
    }
  }

  public triggerElbow(): void {
    if (this.isDeadState || this.virtualCrawl || this.meleeCooldown > 0) return;
    this.tripleKickQueue = [];
    this.playHud.tripleKickActive = false;
    this.elbowStep = (this.elbowStep % 2) + 1;
    if (this.elbowStep === 1) {
      this.startCombatStrike('elbow_punch', 'ضربة كوع قريبة', 'elbow_1', 28, 0.24, 0.62, 1.4, 3.6, 1.45);
    } else {
      this.startCombatStrike('elbow_punch_alt', 'ضربة كوع سريعة!', 'elbow_2', 32, 0.24, 0.62, 1.3, 3.7, 1.55);
    }
  }

  public triggerKick(): void {
    if (this.isDeadState || this.virtualCrawl || this.meleeCooldown > 0) return;
    this.tripleKickQueue = [];
    this.playHud.tripleKickActive = false;
    // Tap cycles ALL real leg kicks: Capoeira 1 -> Capoeira 2 -> Flying Kick!
    this.kickStep = (this.kickStep % 3) + 1;
    if (this.kickStep === 1) {
      this.startCombatStrike('capoeira_kick', 'ركلة كابويرا دوّارة 1', 'capoeira_kick_1', 36, 0.26, 0.68, 1.75, 4.1, 1.45);
    } else if (this.kickStep === 2) {
      this.startCombatStrike('capoeira_kick_alt', 'ركلة كابويرا دوّارة 2', 'capoeira_kick_2', 40, 0.26, 0.68, 1.75, 4.2, 1.45);
    } else {
      this.playerVel.x += Math.sin(this.playerYaw) * 5.2;
      this.playerVel.z += Math.cos(this.playerYaw) * 5.2;
      this.startCombatStrike('flying_kick', 'ركلة طائرة!', 'flying_kick', 44, 0.28, 0.66, 1.25, 4.6, 1.3);
    }
  }

  public triggerTripleKick(): void {
    if (this.isDeadState || this.virtualCrawl) return;
    // HOLD Kick button >= 320ms launches automatic 3-hit leg finisher chain!
    this.tripleKickQueue = [
      { clipId: 'capoeira_kick_alt', labelAr: 'ركلة ثلاثية (2/3): كابويرا', damage: 42, duration: 1.05, range: 4.4, timeScale: 1.75 },
      { clipId: 'flying_kick', labelAr: 'ركلة ثلاثية (3/3): طائرة!', damage: 52, duration: 1.0, range: 4.9, timeScale: 1.4 },
    ];
    this.tripleKickTimer = 0.72;
    this.playHud.tripleKickActive = true;
    this.vfx.spawnShockwave(this.playerPos, 0xf59e0b, 3.2);
    this.startCombatStrike('capoeira_kick', 'ركلة ثلاثية (1/3): كابويرا!', 'triple_kick_1', 36, 0.24, 0.72, 1.0, 4.3, 1.85);
  }

  public triggerBreakdance(): void {
    if (this.isDeadState || this.virtualCrawl || this.meleeCooldown > 0) return;
    this.tripleKickQueue = [];
    this.playHud.tripleKickActive = false;
    this.breakdanceStep = (this.breakdanceStep % 2) + 1;
    this.vfx.spawnShockwave(this.playerPos, 0x38bdf8, 3.8);
    if (this.breakdanceStep === 1) {
      this.startCombatStrike('breakdance_finisher', 'بريك دانس قتالي قاضٍ!', 'breakdance_finisher', 56, 0.22, 0.74, 2.4, 5.0, 1.7);
    } else {
      this.startCombatStrike('breakdance_freeze', 'وضعية بريك دانس (Freeze)', 'breakdance_freeze', 34, 0.26, 0.62, 2.2, 4.4, 1.6);
    }
  }

  public triggerGunplay(): void {
    if (this.isDeadState || this.virtualCrawl) return;
    if (this.weaponClass !== 'firearm') {
      this.setWeaponClass('firearm');
    }
    this.actionLockTimer = 0.85;
    this.playHud.stateName = 'gunplay';
    this.playHud.activeAction = 'مناورة إطلاق نار';
    this.audio.playShoot();
    this.vfx.triggerMuzzleFlash(this.getMuzzleWorldPos(), _forward.set(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw)));
    if (this.activePreset === 'desert_warrior') {
      this.playClipById('gunplay', 0.06, true, 1.4);
    }
    this.emitState();
  }

  public triggerCombo(): void {
    if (this.isDeadState || this.virtualCrawl || this.meleeCooldown > 0) return;
    this.tripleKickQueue = [];
    this.playHud.tripleKickActive = false;
    if (this.comboWindowTimer <= 0) this.comboStep = 0;
    this.comboStep = (this.comboStep % 6) + 1;
    this.playHud.comboStep = this.comboStep;

    if (this.weaponClass === 'melee') {
      if (this.comboStep === 1) {
        this.startCombatStrike('sword_slash', 'ضربة سيف 1', 'melee_combo_1', 38, 0.25, 0.65, 1.45, 4.2, 1.3);
      } else if (this.comboStep === 2) {
        this.startCombatStrike('elbow_punch', 'ضربة كوع 2', 'melee_combo_2', 32, 0.25, 0.62, 1.35, 3.8, 1.45);
      } else if (this.comboStep === 3) {
        this.startCombatStrike('capoeira_kick_alt', 'كابويرا دوّارة 3', 'melee_combo_3', 42, 0.28, 0.68, 1.75, 4.2, 1.45);
      } else if (this.comboStep === 4) {
        this.startCombatStrike('mutant_punch', 'ضربة ثقيلة 4', 'melee_combo_4', 44, 0.3, 0.68, 1.1, 4.0, 1.25);
      } else if (this.comboStep === 5) {
        this.startCombatStrike('flying_kick', 'ركلة طائرة 5', 'melee_combo_5', 46, 0.28, 0.66, 1.25, 4.6, 1.3);
      } else {
        this.startCombatStrike('breakdance_finisher', 'القاضية: بريك دانس!', 'finisher', 58, 0.24, 0.72, 2.6, 4.9, 1.7);
      }
      return;
    }

    // Complete Unarmed Martial Arts Chain: Punches + Elbows + Heavy + Capoeira + Flying Kick + Breakdance!
    if (this.comboStep === 1) {
      this.startCombatStrike('jab_cross', 'كومبو 1: لكمة جاب كروس', 'combo_1', 18, 0.22, 0.58, 1.25, 3.5, 1.5);
    } else if (this.comboStep === 2) {
      this.startCombatStrike('elbow_punch', 'كومبو 2: ضربة كوع', 'combo_2', 26, 0.25, 0.62, 1.3, 3.6, 1.45);
    } else if (this.comboStep === 3) {
      this.startCombatStrike('fist_fight_b', 'كومبو 3: سلسلة لكمات', 'combo_3', 28, 0.18, 0.74, 1.6, 3.7, 1.85);
    } else if (this.comboStep === 4) {
      this.startCombatStrike('capoeira_kick', 'كومبو 4: كابويرا دوّارة', 'combo_4', 38, 0.28, 0.68, 1.7, 4.2, 1.5);
    } else if (this.comboStep === 5) {
      this.startCombatStrike('flying_kick', 'كومبو 5: ركلة طائرة!', 'combo_5', 44, 0.28, 0.66, 1.2, 4.6, 1.35);
    } else {
      this.startCombatStrike('breakdance_finisher', 'القاضية: بريك دانس قتالي!', 'finisher', 56, 0.24, 0.72, 2.5, 5.0, 1.75);
    }
  }

  public triggerHitReaction(): void {
    if (this.isDeadState) return;
    this.tripleKickQueue = [];
    this.playHud.tripleKickActive = false;
    this.actionLockTimer = 0.55;
    this.playHud.stateName = 'hit_reaction';
    this.playHud.activeAction = 'رد فعل إصابة';
    if (this.activePreset === 'desert_warrior') {
      this.playClipById('hit_head', 0.06, true, 1.0);
    }
    this.emitState();
  }

  public triggerDeathPreview(): void {
    this.isDeadState = true;
    this.activeStrike = null;
    this.virtualFireHold = false;
    this.virtualBlock = false;
    this.powerChargeHeld = false;
    this.playerVel.set(0, 0, 0);
    this.combat.state = 'dead';
    this.tripleKickQueue = [];
    this.playHud.tripleKickActive = false;
    this.deathStep = (this.deathStep % 3) + 1;
    const clipId = this.deathStep === 1 ? 'death_front' : this.deathStep === 2 ? 'death_right' : 'dying';
    this.playHud.stateName = clipId;
    this.playHud.activeAction = this.deathStep === 1 ? 'سقوط من الأمام' : this.deathStep === 2 ? 'سقوط من اليمين' : 'سقوط بطيء';
    if (this.activePreset === 'desert_warrior') {
      this.playClipById(clipId, 0.08, true, 1.0);
    }
    this.emitState();
  }

  public respawnWarrior(): void {
    this.isDeadState = false;
    this.hitStopTimer = 0;
    this.activeStrike = null;
    this.combat.reset();
    this.powerChargeHeld = false;
    this.playHud.health = this.playHud.maxHealth;
    this.playHud.stateName = 'idle';
    this.playHud.activeAction = 'وقوف';
    this.actionLockTimer = 0;
    this.syncCombatHud();
    if (this.activePreset === 'desert_warrior') {
      this.playClipById(this.weaponClass === 'firearm' ? 'proc_armed_idle' : 'proc_idle', 0.15, false, 1.0);
    }
    this.emitState();
  }

  public replayMatch(): void {
    if (this.activeMissionId) {
      void this.startMission(this.activeMissionId);
      return;
    }
    const wSpec = WORLD_CATALOG[this.activeWorldId];
    this.isDeadState = false;
    this.isPlaying = true;
    this.hitStopTimer = 0;
    this.activeStrike = null;
    this.activeCover = null;
    this.coverDashTarget = null;
    this.virtualBlock = false;
    this.virtualFireHold = false;
    this.virtualAim = false;
    this.virtualCrouch = false;
    this.virtualCrawl = false;
    this.virtualSprint = false;
    this.powerChargeHeld = false;
    this.tripleKickQueue = [];
    this.playHud.tripleKickActive = false;
    this.combat.reset();
    this.actionLockTimer = 0;
    this.meleeCooldown = 0;
    this.shootCooldown = 0;
    this.reloadTimer = 0;
    this.comboWindowTimer = 0;
    this.counterWindowTimer = 0;
    this.playerPos.set(wSpec.playerSpawn.x, 0, wSpec.playerSpawn.z);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = wSpec.playerSpawn.yaw;
    this.playerGrounded = true;
    this.camOrbitYaw = Math.PI;
    this.camOrbitPitch = 0.24;
    this.coverPeekHoldTimer = 0;
    this.weaponRecoilPitch = 0;
    this.weaponRecoilBack = 0;
    if (this.charWrapper) {
      this.charWrapper.position.set(wSpec.playerSpawn.x, 0, wSpec.playerSpawn.z);
      this.charWrapper.rotation.set(0, wSpec.playerSpawn.yaw, 0);
    }
    this.magAmmoMap = this.createInitialMagAmmo();
    this.reserveAmmoMap = this.createInitialReserveAmmo();
    this.syncAmmoHud();
    this.playHud.health = this.playHud.maxHealth;
    this.playHud.score = 0;
    this.playHud.reloading = false;
    this.playHud.reloadProgress = 0;
    this.playHud.hitFlash = false;
    this.playHud.lastHitHeadshot = false;
    this.playHud.activeAction = 'استعداد قتالي';
    this.playHud.stateName = this.weaponClass === 'firearm' ? 'armed_idle' : 'idle';
    this.resetTargets();
    this.syncCombatHud();
    if (this.activePreset === 'desert_warrior') {
      this.playClipById(this.weaponClass === 'firearm' ? 'proc_armed_idle' : 'proc_idle', 0.12, false, 1.0);
    }
    this.audio.startFightMusic();
    void this.spawnDefaultEnemySquad();
    this.emitState();
  }

  // --- Combat & VFX Actions ---
  public triggerShoot(): void {
    if (this.isDeadState || this.shootCooldown > 0 || this.reloadTimer > 0 || this.weaponSwapTimer > 0) return;

    // Auto-equip primary firearm if user clicks Shoot in Studio mode
    if (this.weaponClass !== 'firearm' && this.activePreset === 'desert_warrior') {
      const targetId =
        this.backWeaponId && WEAPON_SPECS[this.backWeaponId].weaponClass === 'firearm'
          ? this.backWeaponId
          : 'assault_rifle';
      this.applyLoadoutImmediate(targetId);
    }

    const spec = WEAPON_SPECS[this.weaponId];
    if (this.mode === 'play') {
      const curAmmo = this.magAmmoMap[this.weaponId] ?? 0;
      if (curAmmo <= 0) {
        if ((this.reserveAmmoMap[this.weaponId] ?? 0) > 0) {
          this.triggerReload();
        } else {
          this.audio.playEmpty(this.weaponId);
          this.shootCooldown = 0.25;
          this.playHud.activeAction = 'نفدت الذخيرة!';
          this.emitState();
        }
        return;
      }
      this.magAmmoMap[this.weaponId] = curAmmo - 1;
      this.syncAmmoHud();
      this.shootCooldown = this.virtualAim ? spec.fireRate * 0.92 : spec.fireRate;
      // Hold peek smoothly over barrier for 0.25s after each shot when behind cover (never drops mid-burst!)
      if (this.activeCover && this.reloadTimer <= 0) {
        this.coverPeekHoldTimer = 0.25;
      }
      // Keep actionLockTimer crisp so rapid fire never traps the hero between clips
      this.actionLockTimer = Math.max(0.06, Math.min(0.11, spec.fireRate * 0.55));
      // Isolated visual weaponPivot recoil & camera shake (NEVER injected into aim dir or raycast!)
      const aimDamp = this.virtualAim ? 0.55 : 0.85;
      this.weaponRecoilPitch = Math.min(0.095, this.weaponRecoilPitch + (0.024 + spec.shake * 0.16) * aimDamp);
      this.weaponRecoilBack = Math.min(0.042, this.weaponRecoilBack + (0.012 + spec.shake * 0.08) * aimDamp);
      this.camShake = Math.min(0.045, Math.max(this.camShake, spec.shake * 0.24 * aimDamp));
      this.playHud.activeAction = this.virtualAim ? `تصويب: ${spec.shortAr}` : `إطلاق: ${spec.shortAr}`;
      this.playHud.stateName = 'weapon_fire';
      const isEdgePeekNow = Boolean(this.activeCover && (this.stablePeekSide === 'left' || this.stablePeekSide === 'right'));
      if (this.activeCover) {
        if (this.stablePeekSide === 'left') this.heroFsm.request('cover_fire_left', true);
        else if (this.stablePeekSide === 'right') this.heroFsm.request('cover_fire_right', true);
        else this.heroFsm.request('hip_fire', true);
      } else {
        this.heroFsm.request('hip_fire', true);
      }
      if (this.activePreset === 'desert_warrior') {
        // Hold clean peek clip while firing from cover edge (NEVER rapidly snap back-and-forth into rifle_fire!)
        if (isEdgePeekNow) {
          this.playClipById(
            this.stablePeekSide === 'left' ? 'proc_cover_peek_l' : 'proc_cover_peek_r',
            0.1,
            false,
            1.0,
          );
        } else {
          // Always use standing shoot clip when peeking over cover barriers so muzzle clears coverTopY!
          const shootClip =
            this.weaponId === 'pistol' && this.virtualCrouch && !this.activeCover
              ? 'pistol_kneel'
              : 'rifle_fire';
          this.playClipById(shootClip, 0.08, true, this.weaponId === 'sniper' ? 0.9 : 1.15);
        }
      } else {
        this.playSlotAction('shoot', 0.08, true);
      }
    } else {
      this.shootCooldown = Math.max(0.22, spec.fireRate);
      if (this.activePreset === 'desert_warrior') {
        this.playClipById('rifle_fire', 0.08, true, 1.1);
      }
    }

    this.audio.playShoot(this.weaponId, this.weaponClass === 'firearm');

    // Unified Aiming: raycast from CAMERA CENTER FIRST to obtain the exact target point,
    // then orient BOTH the hero/muzzle LookAt AND the projectile ray straight toward that point!
    const origin = this.getMuzzleWorldPos();
    if (this.mode === 'play') {
      // Realistic cover peek muzzle clearance: step outward at edges or raise above low barriers (never shoots own cover!)
      if (this.activeCover) {
        const edgeRatio = this.coverSlideOffset / Math.max(0.5, this.activeCover.halfWidth);
        if (Math.abs(edgeRatio) > 0.58) {
          origin.addScaledVector(this.activeCover.tangent, Math.sign(edgeRatio) * 0.36);
        } else if (this.activeCover.isLowCover) {
          origin.y = Math.max(origin.y, this.activeCover.height + 0.16);
        } else {
          // Center behind tall solid wall: bias outward gently to nearest clear peek side
          origin.addScaledVector(this.activeCover.tangent, (edgeRatio >= 0 ? 1 : -1) * 0.32);
        }
      }
      this.computeCameraAimPoint(this._aimPointScratch);
      _forward.copy(this._aimPointScratch).sub(origin);
      if (_forward.lengthSq() < 0.01) {
        _forward.set(-Math.sin(this.camOrbitYaw), -Math.sin(this.camOrbitPitch) * 0.35, -Math.cos(this.camOrbitYaw));
      }
      _forward.normalize();
      const targetShotYaw = Math.atan2(_forward.x, _forward.z);
      let sDiff = targetShotYaw - this.playerYaw;
      while (sDiff > Math.PI) sDiff -= Math.PI * 2;
      while (sDiff < -Math.PI) sDiff += Math.PI * 2;
      // Smoothly turn body toward target without violent snap-jitter on rapid fire!
      this.playerYaw += THREE.MathUtils.clamp(sDiff, -0.42, 0.42);
      this.weaponRig?.alignActiveWeaponToward(_forward, 0.92);
      // Alert stealthy enemies when gunfire erupts (pistols have smaller audible radius!)
      this.enemyManager.alertNearby(this.playerPos, this.weaponId === 'pistol' ? 12 : 24);
    } else if (this.charWrapper) {
      this.charWrapper.getWorldDirection(_forward).normalize();
      if (this.facingOffsetDeg !== 0) {
        _forward.applyAxisAngle(_up, THREE.MathUtils.degToRad(this.facingOffsetDeg));
      }
    } else {
      _forward.set(0, 0, 1);
    }
    const muzzleTint = spec.muzzleColor ?? 0xffd27a;
    // Teal-cyan tracer (matching user's bullet-tracer-teal.gif & OpenVFX projectile.tracer) on sniper, warm brass on others
    const tracerTint = this.weaponId === 'sniper' ? 0x38e8ff : this.weaponId === 'bullpup' ? 0x7df2ff : muzzleTint;
    const muzzleScale = this.weaponId === 'shotgun' || this.weaponId === 'sniper' ? 1.3 : this.weaponId === 'pistol' ? 0.72 : 1.0;
    this.vfx.triggerMuzzleFlash(origin, _forward, muzzleTint, tracerTint, muzzleScale);
    if (this.weaponClass === 'firearm') {
      this.vfx.spawnShellCasing(origin, _forward);
    }

    if (this.mode === 'play') {
      const pelletCount = Math.max(1, spec.pellets);
      let anyHit = false;
      let totalDmg = 0;

      for (let p = 0; p < pelletCount; p++) {
        const rayDir = _vecC.copy(_forward);
        if (spec.spread > 0) {
          const spreadMul = this.virtualAim ? 0.45 : 1.0;
          rayDir.x += (Math.random() - 0.5) * spec.spread * spreadMul;
          rayDir.y += (Math.random() - 0.5) * spec.spread * spreadMul * 0.7;
          rayDir.z += (Math.random() - 0.5) * spec.spread * spreadMul;
          rayDir.normalize();
        }

        this.raycaster.set(origin, rayDir);
        this.raycaster.far = this.weaponId === 'sniper' ? 68 : 44;
        let hitTarget: TargetDrone | null = null;
        let minDist = Infinity;

        for (const target of this.targets) {
          if (!target.alive) continue;
          _vecA.copy(target.group.position);
          _vecA.y += 1.45;
          const distToRay = this.raycaster.ray.distanceToPoint(_vecA);
          const along = _vecB.copy(_vecA).sub(origin).dot(rayDir);
          if (along > 0 && distToRay < target.radius && along < minDist) {
            minDist = along;
            hitTarget = target;
          }
        }

        let hitEnemy = null as (typeof this.enemyManager.enemies)[number] | null;
        let hitEnemyDist = Infinity;
        let isHeadshot = false;
        const colliders = this.getActiveColliders();

        // Check nearest wall/building/tank obstruction first so bullets never pass through walls!
        let wallDist = Infinity;
        const _wallPt = new THREE.Vector3();
        const _wallNormal = new THREE.Vector3(0, 0, 1);
        for (const box of colliders) {
          if (box.max.y < 0.8) continue;
          const wh = this.raycaster.ray.intersectBox(box, _wallPt);
          if (wh) {
            const wd = wh.distanceTo(origin);
            if (wd > 0.25 && wd < wallDist) {
              wallDist = wd;
              const dMinX = Math.abs(wh.x - box.min.x);
              const dMaxX = Math.abs(wh.x - box.max.x);
              const dMinZ = Math.abs(wh.z - box.min.z);
              const dMaxZ = Math.abs(wh.z - box.max.z);
              const dMaxY = Math.abs(wh.y - box.max.y);
              const m = Math.min(dMinX, dMaxX, dMinZ, dMaxZ, dMaxY);
              if (m === dMinX) _wallNormal.set(-1, 0, 0);
              else if (m === dMaxX) _wallNormal.set(1, 0, 0);
              else if (m === dMinZ) _wallNormal.set(0, 0, -1);
              else if (m === dMaxZ) _wallNormal.set(0, 0, 1);
              else _wallNormal.set(0, 1, 0);
            }
          }
        }

        // Check destructible fuel barrels!
        let hitBarrelIdx = -1;
        let hitBarrelDist = Infinity;
        for (let bi = 0; bi < this.fuelBarrels.length; bi++) {
          const b = this.fuelBarrels[bi];
          if (b.exploded) continue;
          const bDistRay = this.raycaster.ray.distanceToPoint(b.pos);
          const bAlong = _vecB.copy(b.pos).sub(origin).dot(rayDir);
          if (bAlong > 0.3 && bDistRay < 0.44 && bAlong < hitBarrelDist && bAlong < wallDist) {
            hitBarrelDist = bAlong;
            hitBarrelIdx = bi;
          }
        }

        for (const enemy of this.enemyManager.enemies) {
          if (!enemy.alive) continue;
          // 1) Head hitbox (1.8x headshot bonus!)
          _vecA.copy(enemy.group.position);
          _vecA.y += 1.66;
          const headDistToRay = this.raycaster.ray.distanceToPoint(_vecA);
          const headAlong = _vecB.copy(_vecA).sub(origin).dot(rayDir);
          if (headAlong > 0 && headDistToRay < 0.3 && headAlong < hitEnemyDist && headAlong < wallDist) {
            hitEnemyDist = headAlong;
            hitEnemy = enemy;
            isHeadshot = true;
            continue;
          }
          // 2) Torso hitbox
          _vecA.copy(enemy.group.position);
          _vecA.y += 1.05;
          const distToRay = this.raycaster.ray.distanceToPoint(_vecA);
          const along = _vecB.copy(_vecA).sub(origin).dot(rayDir);
          if (along > 0 && distToRay < 0.68 && along < hitEnemyDist && along < wallDist) {
            hitEnemyDist = along;
            hitEnemy = enemy;
            isHeadshot = false;
          }
        }

        const hitBarrelFirst = hitBarrelIdx >= 0 && hitBarrelDist < hitEnemyDist && hitBarrelDist < minDist;
        const hitTargetBeforeWall = hitTarget && minDist < wallDist;
        const hitSomethingEnemyFirst = !hitBarrelFirst && hitEnemy && hitEnemyDist <= (hitTargetBeforeWall ? minDist : wallDist);
        const hitWallOnly = !hitBarrelFirst && !hitSomethingEnemyFirst && !hitTargetBeforeWall && wallDist < 42;
        const hitDistance = hitBarrelFirst
          ? hitBarrelDist
          : hitSomethingEnemyFirst
            ? hitEnemyDist
            : hitTargetBeforeWall
              ? minDist
              : hitWallOnly
                ? wallDist
                : 18;
        const impactPoint = origin.clone().addScaledVector(rayDir, hitDistance);
        if (!hitBarrelFirst && !hitSomethingEnemyFirst && !hitTargetBeforeWall && !hitWallOnly) {
          impactPoint.y = Math.max(0.08, impactPoint.y);
        }

        if (hitBarrelFirst && hitBarrelIdx >= 0) {
          anyHit = true;
          this.vfx.spawnImpactSparks(impactPoint, 0xfbbf24, 14);
          this.fuelBarrels[hitBarrelIdx].hp -= spec.damage;
          if (this.fuelBarrels[hitBarrelIdx].hp <= 0) {
            this.explodeFuelBarrel(hitBarrelIdx);
          }
        } else if (spec.splashRadius && p === 0) {
          this.vfx.spawnShockwave(impactPoint, 0xff5a1f, spec.splashRadius);
          this.vfx.spawnImpactSparks(impactPoint, 0xff8a3d, 24);
          this.targets.forEach((t) => {
            if (!t.alive) return;
            if (t.group.position.distanceTo(impactPoint) <= spec.splashRadius!) {
              anyHit = true;
              totalDmg += spec.damage;
              this.damageTarget(t, 3, t.group.position.clone().add(new THREE.Vector3(0, 1.4, 0)));
            }
          });
          this.enemyManager.enemies.forEach((en) => {
            if (!en.alive) return;
            if (en.group.position.distanceTo(impactPoint) <= spec.splashRadius!) {
              anyHit = true;
              totalDmg += spec.damage;
              this.enemyManager.damageEnemy(en, spec.damage, rayDir, 5.0);
            }
          });
        } else if (hitSomethingEnemyFirst && hitEnemy) {
          anyHit = true;
          const dmg = isHeadshot ? Math.round(spec.damage * 1.8) : spec.damage;
          totalDmg += dmg;
          this.playHud.lastHitHeadshot = isHeadshot;
          this.vfx.spawnBulletImpact(impactPoint, isHeadshot ? 0xfef08a : 0xff9b38, true);
          const killed = this.enemyManager.damageEnemy(hitEnemy, dmg, rayDir, isHeadshot ? 3.2 : 2.2);
          if (!killed) this.audio.playHit(this.weaponId);
          this.playHud.enemiesAlive = this.enemyManager.aliveCount;
        } else if (hitTargetBeforeWall && hitTarget) {
          anyHit = true;
          totalDmg += spec.damage;
          this.playHud.lastHitHeadshot = false;
          this.vfx.spawnBulletImpact(impactPoint, 0xffb347, false);
          const droneHits = Math.max(1, Math.round(spec.damage / 26));
          this.damageTarget(hitTarget, droneHits, impactPoint);
        } else if (p < 2) {
          if (hitWallOnly) {
            this.vfx.spawnBulletImpact(impactPoint, 0xe5e7eb, false);
            this.vfx.spawnBulletHole(impactPoint, _wallNormal);
          } else {
            this.vfx.spawnImpactSparks(impactPoint, spec.muzzleColor ?? 0xfbbf24, 6);
          }
        }
      }

      if (anyHit) {
        this.playHud.lastDamageDealt = totalDmg;
      }

      // Auto-reload right after firing the last round in the magazine
      if ((this.magAmmoMap[this.weaponId] ?? 0) === 0 && (this.reserveAmmoMap[this.weaponId] ?? 0) > 0) {
        this.triggerReload();
      }
    }
    this.emitState();
  }

  public triggerMelee(): void {
    this.triggerCombo();
  }

  public triggerReload(): void {
    // Transition guard: NEVER allow reload mid-jump, mid-death, or unarmed/melee!
    if (this.isDeadState || !this.playerGrounded || this.weaponClass !== 'firearm') return;
    const spec = WEAPON_SPECS[this.weaponId];
    const curMag = this.magAmmoMap[this.weaponId] ?? 0;
    const curRes = this.reserveAmmoMap[this.weaponId] ?? 0;
    if (this.reloadTimer > 0 || curMag >= spec.maxAmmo || curRes <= 0) return;

    this.reloadDurationTotal = Math.max(0.5, spec.reloadDuration);
    this.reloadTimer = this.reloadDurationTotal;
    // Immediately tuck back behind cover when reloading (cancel peek hold timer!)
    this.coverPeekHoldTimer = 0;
    this.playHud.reloading = true;
    this.playHud.reloadProgress = 0;
    this.playHud.stateName = 'weapon_reload';
    this.playHud.activeAction = `تلقيم: ${spec.shortAr}`;
    this.audio.playReload(this.weaponId, this.reloadDurationTotal);
    if (this.activePreset === 'desert_warrior') {
      this.playClipById('proc_reload', 0.1, true, 1.25 / this.reloadDurationTotal);
    }
    this.emitState();
  }

  private damageTarget(
    target: TargetDrone,
    amount: number,
    hitPoint: THREE.Vector3,
    knockback = 0,
    staggerSec = 0,
    skipGenericHitSfx = false,
  ): void {
    target.health -= amount;
    target.hitFlash = 0.16;
    if (knockback > 0) {
      const dx = target.group.position.x - this.playerPos.x;
      const dz = target.group.position.z - this.playerPos.z;
      const len = Math.max(0.01, Math.hypot(dx, dz));
      target.velX = (target.velX ?? 0) + (dx / len) * knockback * 1.4;
      target.velZ = (target.velZ ?? 0) + (dz / len) * knockback * 1.4;
    }
    if (staggerSec > 0) {
      target.staggerTimer = Math.max(target.staggerTimer ?? 0, staggerSec);
    }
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
      if (!skipGenericHitSfx) {
        this.audio.playHit();
      }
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
    // Timed back-holster ↔ hand weapon swap transition
    if (this.weaponSwapTimer > 0) {
      this.weaponSwapTimer -= dt;
      if (this.weaponSwapTimer <= 0) {
        this.weaponSwapTimer = 0;
        this.playHud.weaponSwitching = false;
        if (this.pendingSwapWeaponId !== null) {
          const nextId = this.pendingSwapWeaponId;
          this.pendingSwapWeaponId = null;
          this.applyLoadoutImmediate(nextId);
          // Immediately transition into real Mixamo rifle hold (or lowered closed-hand unarmed idle)
          if (this.activePreset === 'desert_warrior') {
            if (WEAPON_SPECS[nextId].weaponClass === 'firearm') {
              this.playClipById('proc_armed_idle', 0.12, false, 1.0);
            } else if (nextId === 'unarmed') {
              this.playClipById('proc_idle', 0.14, false, 1.0);
            }
          }
        }
        this.emitState();
      }
    }

    // Per-weapon reload progress & real reserve magazine refill
    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      this.playHud.reloadProgress = THREE.MathUtils.clamp(
        1 - this.reloadTimer / Math.max(0.01, this.reloadDurationTotal),
        0,
        1,
      );
      if (this.reloadTimer <= 0) {
        this.reloadTimer = 0;
        const spec = WEAPON_SPECS[this.weaponId];
        const needed = spec.maxAmmo - (this.magAmmoMap[this.weaponId] ?? 0);
        const take = Math.min(needed, this.reserveAmmoMap[this.weaponId] ?? 0);
        this.magAmmoMap[this.weaponId] = (this.magAmmoMap[this.weaponId] ?? 0) + take;
        this.reserveAmmoMap[this.weaponId] = Math.max(0, (this.reserveAmmoMap[this.weaponId] ?? 0) - take);
        this.playHud.reloading = false;
        this.playHud.reloadProgress = 0;
        this.syncAmmoHud();
        this.emitState();
      }
    }
    if (this.actionLockTimer > 0) {
      this.actionLockTimer -= dt;
    }
    if (this.comboWindowTimer > 0) {
      this.comboWindowTimer -= dt;
      if (this.comboWindowTimer <= 0) {
        this.comboStep = 0;
        this.playHud.comboStep = 0;
      }
    }
    if (this.counterWindowTimer > 0) {
      this.counterWindowTimer -= dt;
      if (this.counterWindowTimer <= 0) {
        this.playHud.counterReady = false;
      }
    }

    if (this.sharpTurnCooldown > 0) this.sharpTurnCooldown -= dt;

    // Unified combat controller update (Special chains, ComboQueue flush, dodge i-frames, power charge)
    const combatTick = this.combat.update(dt);
    if (combatTick.nextSpecialMove && !this.isDeadState && !this.virtualCrawl) {
      this.executeCombatMove(combatTick.nextSpecialMove, this.getCurrentStickDirection());
    } else if (combatTick.readyQueuedDir !== null && !this.isDeadState && !this.virtualCrawl) {
      const nextMove = this.combat.resolveNextAttack(
        combatTick.readyQueuedDir,
        combatTick.readyQueuedWeapon,
        this.getNearestTargetDistance(),
      );
      this.executeCombatMove(nextMove, combatTick.readyQueuedDir);
    }

    // Triple Kick automatic finisher queue!
    if (this.tripleKickQueue.length > 0) {
      this.tripleKickTimer -= dt;
      if (this.tripleKickTimer <= 0) {
        const nextKick = this.tripleKickQueue.shift()!;
        this.tripleKickTimer = nextKick.duration * 0.72;
        if (nextKick.clipId === 'flying_kick') {
          this.playerVel.x += Math.sin(this.playerYaw) * 5.8;
          this.playerVel.z += Math.cos(this.playerYaw) * 5.8;
          this.vfx.spawnShockwave(this.playerPos, 0xef4444, 4.0);
        }
        this.startCombatStrike(
          nextKick.clipId,
          nextKick.labelAr,
          'triple_kick',
          nextKick.damage,
          0.2,
          0.74,
          nextKick.duration,
          nextKick.range,
          nextKick.timeScale,
          -0.6,
          4.8,
          0.45,
        );
        if (this.tripleKickQueue.length === 0) {
          this.playHud.tripleKickActive = false;
        }
      }
    }

    // Continuous hold-to-fire for touch controls
    if (this.virtualFireHold && this.weaponClass === 'firearm') {
      this.triggerShoot();
    }

    // Active hitbox swing window check: strictly separates swing whoosh vs REAL collision impact SFX!
    if (this.activeStrike) {
      this.activeStrike.elapsed += dt;
      const norm = this.activeStrike.elapsed / Math.max(0.01, this.activeStrike.duration);

      // Magnetic soft lock-on & closing step so fist/foot lands directly on target with ZERO empty gap!
      if (this.activeStrike.targetPos && norm < this.activeStrike.hitEnd) {
        const tPos = this.activeStrike.targetPos;
        const tdx = tPos.x - this.playerPos.x;
        const tdz = tPos.z - this.playerPos.z;
        const tDist = Math.hypot(tdx, tdz);
        if (tDist > 0.08 && tDist < 6.8) {
          const desiredYaw = Math.atan2(tdx, tdz);
          let yDiff = desiredYaw - this.playerYaw;
          while (yDiff > Math.PI) yDiff -= Math.PI * 2;
          while (yDiff < -Math.PI) yDiff += Math.PI * 2;
          this.playerYaw += yDiff * Math.min(1, dt * 18);

          const cDist = this.activeStrike.closeDist ?? 1.12;
          if (this.activeStrike.closeSpeed && tDist > cDist && norm < Math.max(0.32, this.activeStrike.hitStart + 0.12)) {
            const step = Math.min(tDist - cDist, this.activeStrike.closeSpeed * dt);
            const candX = this.playerPos.x + (tdx / tDist) * step;
            const candZ = this.playerPos.z + (tdz / tDist) * step;
            let hitWall = false;
            const pr = 0.45;
            for (const box of this.getActiveColliders()) {
              if (candX > box.min.x - pr && candX < box.max.x + pr && candZ > box.min.z - pr && candZ < box.max.z + pr) {
                hitWall = true;
                break;
              }
            }
            if (!hitWall) {
              this.playerPos.x = candX;
              this.playerPos.z = candZ;
            }
          }
        }
      }

      // 1. Soft air whoosh fires ONCE at move's swing frame (never fakes a punch hit!)
      if (!this.activeStrike.whooshFired && norm >= this.activeStrike.whooshFrac) {
        this.activeStrike.whooshFired = true;
        this.audio.playSwingWhoosh(this.activeStrike.sfxKind === 'finisher' || this.activeStrike.sfxKind === 'heavy' ? 1.0 : 0.72);
      }

      // 2. Real collision hitbox check + deduped impact sound + exact contact point VFX + hit-stop!
      if (norm >= this.activeStrike.hitStart && norm <= this.activeStrike.hitEnd) {
        const fx = Math.sin(this.playerYaw);
        const fz = Math.cos(this.playerYaw);
        for (let i = 0; i < this.targets.length; i++) {
          const target = this.targets[i];
          if (!target.alive || this.activeStrike.hitIds.has(i)) continue;
          const dx = target.group.position.x - this.playerPos.x;
          const dz = target.group.position.z - this.playerPos.z;
          const dist = Math.hypot(dx, dz);
          if (dist <= this.activeStrike.range) {
            const dot = dist > 0.05 ? (dx * fx + dz * fz) / dist : 1.0;
            if (dot >= this.activeStrike.arcDot) {
              this.activeStrike.hitIds.add(i);
              if (!this.activeStrike.impactSoundFired) {
                this.activeStrike.impactSoundFired = true;
                this.audio.playMeleeImpact(this.activeStrike.sfxKind);
                this.camShake = Math.max(this.camShake, 0.14 + this.activeStrike.damage * 0.0022);
                this.hitStopTimer = this.activeStrike.sfxKind === 'finisher' || this.activeStrike.sfxKind === 'heavy' ? 0.052 : 0.036;
              }
              _vecB.copy(target.group.position);
              _vecB.y += 1.4;
              this.vfx.spawnMeleeHitFlash(_vecB, this.activeStrike.sfxKind === 'heavy' || this.activeStrike.sfxKind === 'finisher');
              const droneHits = Math.max(1, Math.round(this.activeStrike.damage / 18));
              this.playHud.lastDamageDealt = this.activeStrike.damage;
              this.damageTarget(
                target,
                droneHits,
                _vecB,
                this.activeStrike.knockback,
                this.activeStrike.staggerSec,
                true,
              );
            }
          }
        }
        // Also check real soldier & robot enemies in melee hitbox!
        for (let i = 0; i < this.enemyManager.enemies.length; i++) {
          const enemy = this.enemyManager.enemies[i];
          const dedupKey = 10000 + enemy.id;
          if (!enemy.alive || this.activeStrike.hitIds.has(dedupKey)) continue;
          const dx = enemy.group.position.x - this.playerPos.x;
          const dz = enemy.group.position.z - this.playerPos.z;
          const dist = Math.hypot(dx, dz);
          if (dist <= this.activeStrike.range) {
            const dot = dist > 0.05 ? (dx * fx + dz * fz) / dist : 1.0;
            if (dot >= this.activeStrike.arcDot) {
              this.activeStrike.hitIds.add(dedupKey);
              if (!this.activeStrike.impactSoundFired) {
                this.activeStrike.impactSoundFired = true;
                this.audio.playMeleeImpact(this.activeStrike.sfxKind);
                this.camShake = Math.max(this.camShake, 0.15 + this.activeStrike.damage * 0.0024);
                this.hitStopTimer = this.activeStrike.sfxKind === 'finisher' || this.activeStrike.sfxKind === 'heavy' ? 0.055 : 0.038;
              }
              const invD = 1 / Math.max(0.05, dist);
              const dirX = dx * invD;
              const dirZ = dz * invD;
              // Exact chest surface contact point between fist/foot and enemy body!
              const contactPoint = new THREE.Vector3(
                enemy.group.position.x - dirX * 0.42,
                1.25,
                enemy.group.position.z - dirZ * 0.42,
              );
              _vecB.set(dirX, 0, dirZ);
              this.vfx.spawnMeleeHitFlash(contactPoint, this.activeStrike.sfxKind === 'heavy' || this.activeStrike.sfxKind === 'finisher');
              if (this.activeStrike.sfxKind === 'kick' || this.activeStrike.sfxKind === 'finisher') {
                this.vfx.spawnKickDust(new THREE.Vector3(contactPoint.x, 0.25, contactPoint.z), 1.35, 0xe8dcc8, 0.35);
              }
              this.playHud.lastDamageDealt = this.activeStrike.damage;
              this.enemyManager.damageEnemy(enemy, this.activeStrike.damage, _vecB, this.activeStrike.knockback);
              this.playHud.enemiesAlive = this.enemyManager.aliveCount;
            }
          }
        }
      }
      if (norm >= 1.0) {
        this.activeStrike = null;
      }
    }
    this.syncCombatHud();

    this.heroFsm.tick(dt);
    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - dt);
    }

    // Update real soldier & robot enemy AI every frame (with cover nodes, stealth crouch, & LOS!)
    const playerStealthCrouch = Boolean(
      this.virtualCrouch ||
        this.virtualCrawl ||
        (this.activeCover && !(this.virtualAim || this.virtualFireHold)),
    );
    this.enemyManager.update(
      dt,
      this.playerPos,
      this.camera.position,
      this.getActiveColliders(),
      this.activeArenaRadius,
      this.coverNodes,
      playerStealthCrouch,
    );
    this.playHud.stealthState = this.enemyManager.getStealthState();

    // Poll Android/Desktop OTG Gamepad API (works alongside Touch Controls simultaneously!)
    const gp = this.gamepad.poll();
    this.gamepadMoveX = gp.connected ? gp.moveX : 0;
    this.gamepadMoveY = gp.connected ? gp.moveY : 0;
    this.gamepadLookX = gp.connected ? gp.lookX : 0;
    this.gamepadLookY = gp.connected ? gp.lookY : 0;
    if (gp.connected) {
      if (Math.abs(this.gamepadLookX) > 0.01 || Math.abs(this.gamepadLookY) > 0.01) {
        this.camOrbitYaw -= this.gamepadLookX * dt * 2.5;
        this.camOrbitPitch = THREE.MathUtils.clamp(this.camOrbitPitch + this.gamepadLookY * dt * 1.4, -0.1, 0.72);
      }
      if (gp.justPressed.sprint) this.setVirtualSprint(!this.virtualSprint);
      if (gp.justPressed.jump) this.triggerJump();
      if (gp.justPressed.switchWeapon) this.switchWeaponClass();
      if (gp.justPressed.toggleMode) this.toggleCombatMode();
      if (gp.justPressed.resetCam) this.camOrbitYaw = this.playerYaw + Math.PI;
      if (this.combatMode === 'armed') {
        if (gp.justPressed.reloadOrCrouch) this.triggerReload();
        if (gp.justPressed.secondary) this.triggerDodge();
        if (gp.justPressed.specialCombo) this.triggerGunplay();
        if (gp.held.aim !== undefined && gp.held.aim !== this.virtualAim) this.setVirtualAim(Boolean(gp.held.aim));
        if (gp.held.fire !== undefined && gp.held.fire !== this.virtualFireHold) this.setVirtualFireHold(Boolean(gp.held.fire));
      } else {
        if (gp.justPressed.reloadOrCrouch) this.setVirtualCrouch(!this.virtualCrouch);
        if (gp.justPressed.secondary) this.triggerDodge();
        if (gp.justPressed.specialCombo) this.triggerSpecialSequence();
        if (gp.justPressed.aim) this.triggerDefenseTap();
        if (gp.justReleased.aim) this.setVirtualBlock(false);
        if (gp.justPressed.fire) this.triggerContextualAttack();
      }
    }

    // Camera-relative movement input (Keyboard + Virtual Analog Joystick + OTG Gamepad)
    let inputForward = this.virtualMoveY * this.touchSensitivity + this.gamepadMoveY;
    let inputRight = this.virtualMoveX * this.touchSensitivity + this.gamepadMoveX;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inputForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inputForward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inputRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inputRight -= 1;

    const isRunning = !this.virtualCrawl && !this.virtualCrouch && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualSprint);
    const maxSpeed = this.virtualCrawl ? 1.85 : this.virtualCrouch ? 2.75 : isRunning ? 8.2 : 4.6;

    _forward.set(-Math.sin(this.camOrbitYaw), 0, -Math.cos(this.camOrbitYaw)).normalize();
    _right.set(Math.cos(this.camOrbitYaw), 0, -Math.sin(this.camOrbitYaw)).normalize();
    _moveDir.set(0, 0, 0).addScaledVector(_forward, inputForward).addScaledVector(_right, inputRight);

    const hasInput = !this.isDeadState && !this.virtualBlock && !this.combat.isPowerCharging && _moveDir.lengthSq() > 0.01;
    // BASE MOVEMENT FIX: never let a lingering combat or transition lock trap walking!
    // Pushing the stick firmly smoothly cancels combat/special animations after 0.24s so movement feels effortless!
    const hardStick = _moveDir.lengthSq() > 0.14;
    if (hasInput && this.actionLockTimer > 0) {
      const canMoveCancelCombat =
        this.combat.activeMove &&
        (this.combat.canCancelIntoNext || (hardStick && this.combat.moveElapsed >= 0.24));
      if (canMoveCancelCombat) {
        this.actionLockTimer = 0;
        this.combat.activeMove = null;
        this.combat.clearSpecialQueue();
        this.combat.state = 'moving';
        this.activeStrike = null;
      } else if (
        !this.combat.activeMove &&
        this.reloadTimer <= 0 &&
        this.weaponSwapTimer <= 0 &&
        (hardStick ||
          this.playHud.stateName === 'change_dir' ||
          this.playHud.stateName === 'jump_down' ||
          this.playHud.stateName === 'idle')
      ) {
        this.actionLockTimer = 0;
        this.activeStrike = null;
      }
    }
    // --- Intelligent Cover-to-Cover Dash & In-Cover Lateral Slide ---
    if (this.coverDashTarget && !this.isDeadState) {
      const target = this.coverDashTarget.position;
      const dx = target.x - this.playerPos.x;
      const dz = target.z - this.playerPos.z;
      const d = Math.hypot(dx, dz);
      if (d <= 0.38) {
        this.playerPos.x = target.x;
        this.playerPos.z = target.z;
        this.activeCover = this.coverDashTarget;
        this.coverDashTarget = null;
        this.coverSlideOffset = 0;
        this.playerVel.x = 0;
        this.playerVel.z = 0;
        this.playHud.inCover = true;
        this.playHud.coverKind = this.activeCover.kind;
        this.playHud.activeAction = 'محتمي بالغطاء';
      } else {
        const dashSpd = 10.6;
        this.playerVel.x = (dx / d) * dashSpd;
        this.playerVel.z = (dz / d) * dashSpd;
        this.playerYaw = Math.atan2(dx, dz);
      }
    } else if (this.activeCover && !this.isDeadState) {
      const isPeeking =
        this.reloadTimer <= 0 &&
        (this.virtualAim || this.virtualFireHold || this.coverPeekHoldTimer > 0);
      this.playHud.inCover = true;
      this.playHud.coverPeeking = isPeeking;
      // Lateral slide along cover tangent + pull-back to exit cover
      const sideInput = _moveDir.dot(this.activeCover.tangent);
      const pullInput = _moveDir.dot(this.activeCover.normal);
      if (hasInput && pullInput > 0.72) {
        this.exitCover();
      } else {
        this.coverSlideOffset = THREE.MathUtils.clamp(
          this.coverSlideOffset + sideInput * 4.2 * dt,
          -this.activeCover.halfWidth,
          this.activeCover.halfWidth,
        );
        const goalX = this.activeCover.position.x + this.activeCover.tangent.x * this.coverSlideOffset;
        const goalZ = this.activeCover.position.z + this.activeCover.tangent.z * this.coverSlideOffset;
        this.playerPos.x = THREE.MathUtils.damp(this.playerPos.x, goalX, 16, dt);
        this.playerPos.z = THREE.MathUtils.damp(this.playerPos.z, goalZ, 16, dt);
        this.playerVel.x = 0;
        this.playerVel.z = 0;
        // When peeking/aiming/firing behind cover, rotate hero cleanly toward camera/target yaw
        // with shortest-angle wrap (never spin 360° or stay locked staring straight into the barrier!)
        const desiredCoverYaw = isPeeking
          ? this.camOrbitYaw + Math.PI
          : Math.atan2(-this.activeCover.normal.x, -this.activeCover.normal.z);
        let cDiff = desiredCoverYaw - this.playerYaw;
        while (cDiff > Math.PI) cDiff -= Math.PI * 2;
        while (cDiff < -Math.PI) cDiff += Math.PI * 2;
        this.playerYaw += cDiff * (1 - Math.exp(-13 * dt));
      }
    } else if (hasInput) {
      const mag = Math.min(1, _moveDir.length());
      _moveDir.normalize();
      const targetVx = _moveDir.x * maxSpeed * mag;
      const targetVz = _moveDir.z * maxSpeed * mag;
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, targetVx, 18, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, targetVz, 18, dt);

      const aimingStrafe =
        this.weaponClass === 'firearm' &&
        (this.virtualAim || this.virtualFireHold || this.shootCooldown > 0.05);
      const targetYaw = aimingStrafe
        ? this.camOrbitYaw + Math.PI
        : Math.atan2(_moveDir.x, _moveDir.z);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;

      // Trigger real Mixamo "Change Direction" clip on sharp >115° turn while running!
      const speedNow = Math.hypot(this.playerVel.x, this.playerVel.z);
      if (
        this.activePreset === 'desert_warrior' &&
        this.playerGrounded &&
        !this.virtualCrawl &&
        !this.virtualCrouch &&
        !aimingStrafe &&
        this.actionLockTimer <= 0 &&
        this.sharpTurnCooldown <= 0 &&
        speedNow > 4.4 &&
        Math.abs(diff) > 2.0
      ) {
        this.sharpTurnCooldown = 1.0;
        this.actionLockTimer = 0.22;
        this.playClipById('change_dir', 0.08, true, 1.75);
        this.playHud.activeAction = 'تغيير اتجاه سريع';
        this.playHud.stateName = 'change_dir';
      }

      this.playerYaw += diff * (1 - Math.exp(-(aimingStrafe ? 16 : 12) * dt));
    } else {
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, 0, 17, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, 0, 17, dt);
      // When standing armed in the open, smoothly orient shoulders toward camera aim direction
      // so spinning the camera never stares into the hero's face or twists the rifle behind the chest!
      if (!this.isDeadState && this.weaponClass === 'firearm' && this.actionLockTimer <= 0) {
        const idleTargetYaw = this.camOrbitYaw + Math.PI;
        let iDiff = idleTargetYaw - this.playerYaw;
        while (iDiff > Math.PI) iDiff -= Math.PI * 2;
        while (iDiff < -Math.PI) iDiff += Math.PI * 2;
        this.playerYaw += iDiff * (1 - Math.exp(-9 * dt));
      }
    }

    // Gravity & Jump
    if (!this.playerGrounded) {
      this.playerVel.y -= 20 * dt;
    }

    const nextX = this.playerPos.x + this.playerVel.x * dt;
    const nextZ = this.playerPos.z + this.playerVel.z * dt;
    const nextY = this.playerPos.y + this.playerVel.y * dt;

    // Barricade collision + Parkour Vault proximity detection (jump cleanly OVER barriers when elevated!)
    let blockedX = false;
    let blockedZ = false;
    let closeToBarrier = false;
    const pr = 0.45;
    for (const box of this.getActiveColliders()) {
      const nearX = nextX > box.min.x - 1.5 && nextX < box.max.x + 1.5;
      const nearZ = nextZ > box.min.z - 1.5 && nextZ < box.max.z + 1.5;
      if (nearX && nearZ) {
        closeToBarrier = true;
      }
      // Allow vaulting/clearing smoothly right over top of low cover barricades when jumping!
      const canClearOver = box.max.y <= 1.8 && this.playerPos.y > box.max.y - 0.58;
      if (!canClearOver) {
        if (nextX > box.min.x - pr && nextX < box.max.x + pr && this.playerPos.z > box.min.z - pr && this.playerPos.z < box.max.z + pr) {
          blockedX = true;
        }
        if (this.playerPos.x > box.min.x - pr && this.playerPos.x < box.max.x + pr && nextZ > box.min.z - pr && nextZ < box.max.z + pr) {
          blockedZ = true;
        }
      }
    }
    this.nearObstacle = closeToBarrier;
    this.playHud.nearObstacle = closeToBarrier;

    if (!blockedX) this.playerPos.x = nextX;
    if (!blockedZ) this.playerPos.z = nextZ;

    // Smooth damped hero-vs-enemy body separation (skip while locked into cover to stop vibrating contact!)
    if (!this.isDeadState && !this.activeCover) {
      for (const e of this.enemyManager.enemies) {
        if (!e.alive) continue;
        const minSep = e.role === 'melee' ? 1.82 : 2.15;
        const ex = this.playerPos.x - e.group.position.x;
        const ez = this.playerPos.z - e.group.position.z;
        const ed = Math.hypot(ex, ez);
        const deficit = minSep - ed;
        if (ed > 0.001 && deficit > 0.04) {
          const push = Math.min(0.08, deficit * (1 - Math.exp(-10 * dt)));
          this.playerPos.x += (ex / ed) * push;
          this.playerPos.z += (ez / ed) * push;
        }
      }
    }

    // Semi-linear tactical corridor clamp during Missions, otherwise circular arena boundary
    if (this.activeMissionId) {
      const lb = MISSION_CATALOG[this.activeMissionId].laneBounds;
      this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, lb.minX, lb.maxX);
      this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, lb.minZ, lb.maxZ);
    } else {
      const maxPlayerR = this.activeArenaRadius - 0.5;
      const distSq = this.playerPos.x * this.playerPos.x + this.playerPos.z * this.playerPos.z;
      if (distSq > maxPlayerR * maxPlayerR) {
        const len = Math.sqrt(distSq);
        this.playerPos.x = (this.playerPos.x / len) * maxPlayerR;
        this.playerPos.z = (this.playerPos.z / len) * maxPlayerR;
      }
    }

    if (this.autoCoverCooldown > 0) this.autoCoverCooldown = Math.max(0, this.autoCoverCooldown - dt);

    // Update Cover Proximity Beacon Ring + Safe Automatic Cover Detection
    if (this.coverNodes.length === 0) {
      this.rebuildCoverNodes();
    }
    const nearCov = !this.activeCover ? findNearestCoverNode(this.coverNodes, this.playerPos, 2.65) : null;

    // Smart Automatic Cover Entry when player approaches closely behind a clear valid barrier
    if (
      !this.activeCover &&
      !this.coverDashTarget &&
      !this.isDeadState &&
      this.autoCoverCooldown <= 0 &&
      this.playerGrounded &&
      !this.virtualCrawl &&
      this.slideTimer <= 0 &&
      nearCov &&
      Math.hypot(this.playerPos.x - nearCov.position.x, this.playerPos.z - nearCov.position.z) <= 1.2 &&
      Math.hypot(this.playerVel.x, this.playerVel.z) < 5.6
    ) {
      this._assistEye.set(this.playerPos.x, this.playerPos.y + 1.0, this.playerPos.z);
      this._assistChest.set(nearCov.position.x, this.playerPos.y + 1.0, nearCov.position.z);
      const pushingIntoBarrier = !hasInput || _moveDir.dot(nearCov.normal) < -0.25;
      if (
        pushingIntoBarrier &&
        hasLineOfSight(this._assistEye, this._assistChest, this.getActiveColliders(), 1.0, nearCov.collider)
      ) {
        this.activeCover = nearCov;
        this.coverSlideOffset = 0;
        this.virtualCrouch = false;
        this.heroFsm.request('cover_enter', true);
        this.playHud.coverKind = nearCov.kind;
        this.playHud.activeAction = 'احتماء تلقائي بالغطاء';
      }
    }

    const separatedIsFiring = this.virtualFireHold || this.shootCooldown > 0.02;
    const separatedIsReloading = this.reloadTimer > 0;
    const edgeRatioNow = this.activeCover
      ? this.coverSlideOffset / Math.max(0.5, this.activeCover.halfWidth)
      : 0;
    const isEdgePeekNow = Boolean(this.activeCover && Math.abs(edgeRatioNow) > 0.62);
    const separatedIsPeeking = Boolean(
      this.activeCover &&
        !separatedIsReloading &&
        (this.virtualAim || separatedIsFiring || this.coverPeekHoldTimer > 0 || isEdgePeekNow),
    );

    this.playHud.coverNearby = Boolean(nearCov);
    this.playHud.inCover = Boolean(this.activeCover);
    this.playHud.isAiming = this.virtualAim;
    this.playHud.isFiring = separatedIsFiring;
    this.playHud.isReloading = separatedIsReloading;
    this.playHud.isPeeking = separatedIsPeeking;
    this.playHud.coverPeeking = Boolean(
      this.activeCover &&
        !separatedIsReloading &&
        (this.virtualAim || separatedIsFiring || this.coverPeekHoldTimer > 0),
    );
    const nextCov = this.activeCover
      ? findNextCoverNode(this.coverNodes, this.activeCover, _forward.set(-Math.sin(this.camOrbitYaw), 0, -Math.cos(this.camOrbitYaw)), 10.5)
      : null;
    this.playHud.nextCoverAvailable = Boolean(nextCov);
    const beaconNode = this.activeCover ? nextCov : nearCov;
    if (beaconNode && !this.isDeadState) {
      this.coverMarkerMesh.visible = true;
      this.coverMarkerMesh.position.set(beaconNode.position.x, 0.04, beaconNode.position.z);
      (this.coverMarkerMesh.material as THREE.MeshBasicMaterial).color.setHex(this.activeCover ? 0xf59e0b : 0x38bdf8);
    } else {
      this.coverMarkerMesh.visible = false;
    }
    const nearestEnemyDist = this.findNearestAliveEnemy()?.group.position.distanceTo(this.playerPos) ?? 999;
    this.playHud.cqcPrompt = nearestEnemyDist <= 3.6;

    // Detect nearby open-world sector travel gate
    if (this.activeSectorId && !this.isDeadState) {
      const sec = OPEN_WORLD_SECTORS[this.activeSectorId];
      let bestGate: (typeof sec.gates)[number] | null = null;
      let bestDist = 3.1;
      for (const g of sec.gates) {
        const d = Math.hypot(g.x - this.playerPos.x, g.z - this.playerPos.z);
        if (d < bestDist) {
          bestDist = d;
          bestGate = g;
        }
      }
      this.nearbyGateSectorId = bestGate ? bestGate.targetSectorId : null;
      this.playHud.nearbyGateSectorId = bestGate?.targetSectorId;
      this.playHud.nearbyGateLabelAr = bestGate?.labelAr;
    } else {
      this.nearbyGateSectorId = null;
      this.playHud.nearbyGateSectorId = undefined;
      this.playHud.nearbyGateLabelAr = undefined;
    }
    this.syncBossHud();

    const groundY = this.getGroundHeightWithRaycast(this.playerPos.x, this.playerPos.z, this.playerPos.y);
    this.currentGroundY = groundY;
    if (this.activeWorldId === 'battlefield' || this.activeWorldId === 'abandoned_city') {
      this.sectorSurface = Math.abs(this.playerPos.x) < 5.5 ? 'asphalt' : 'gravel';
    }
    const snapDownRamp =
      this.wasGrounded &&
      this.playerVel.y <= 0 &&
      nextY > groundY &&
      nextY - groundY <= 0.36;
    if (nextY <= groundY || snapDownRamp) {
      if (!this.wasGrounded && this.playerVel.y < -6.2 && this.activePreset === 'desert_warrior') {
        // Real Mixamo Jump Down landing animation + dust shockwave after vault/big jump!
        this.playClipById('jump_down', 0.08, true, 1.55);
        this.actionLockTimer = Math.max(this.actionLockTimer, 0.34);
        this.playHud.activeAction = 'هبوط تكتيكي';
        this.playHud.stateName = 'jump_down';
        this.vfx.spawnShockwave(this.playerPos, 0xf59e0b, 2.0);
        this.vfx.spawnKickDust(new THREE.Vector3(this.playerPos.x, groundY + 0.28, this.playerPos.z), 1.55, 0xe8dcc8, 0.32);
      }
      this.playerPos.y = groundY;
      this.playerVel.y = 0;
      this.playerGrounded = true;
    } else {
      this.playerPos.y = nextY;
      if (this.playerPos.y > groundY + 0.36) {
        this.playerGrounded = false;
      }
    }
    this.wasGrounded = this.playerGrounded;

    if (this.charWrapper) {
      this.charWrapper.position.copy(this.playerPos);
      this.charWrapper.rotation.y = this.playerYaw;
    }
    this.contactShadow.position.set(this.playerPos.x, groundY + 0.008, this.playerPos.z);

    if (this.dustPoints && this.customWorldGroup.visible) {
      this.dustPoints.rotation.y += dt * 0.012;
    }

    // State Machine locomotion selection when not locked by attack/reload/block/death
    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    this.playHud.speedRatio = THREE.MathUtils.clamp(horizSpeed / 8.2, 0, 1);

    // Synced surface-aware footsteps during grounded locomotion
    if (
      !this.isDeadState &&
      this.playerGrounded &&
      !this.virtualCrawl &&
      this.slideTimer <= 0 &&
      !this.activeCover &&
      horizSpeed > 0.75
    ) {
      const stepFreq = horizSpeed > 5.4 ? 3.2 : this.virtualCrouch ? 1.55 : 2.25;
      this.footstepAccum += dt * stepFreq;
      if (this.footstepAccum >= 1.0) {
        this.footstepAccum -= 1.0;
        this.audio.playFootstep(
          this.sectorSurface,
          horizSpeed > 5.4 ? 0.78 : this.virtualCrouch ? 0.32 : 0.56,
        );
        if (horizSpeed > 5.4) {
          this.vfx.spawnKickDust(
            new THREE.Vector3(this.playerPos.x, 0.2, this.playerPos.z),
            0.78,
            this.sectorSurface === 'asphalt' ? 0xcfd4dc : this.sectorSurface === 'grass' ? 0xc9d6be : 0xe6d6bc,
            0.22,
          );
        }
      }
    } else {
      this.footstepAccum = 0.65;
    }

    // Auto-Peek grace timer: hold raised stance for 0.25s after Aim/Fire stops, then auto-return to Crouch Hide!
    const rawWantsPeek = Boolean(
      this.activeCover &&
        !this.isDeadState &&
        this.reloadTimer <= 0 &&
        this.weaponClass === 'firearm' &&
        (this.virtualAim || this.virtualFireHold || this.shootCooldown > 0.02),
    );
    if (!this.activeCover || this.isDeadState || this.reloadTimer > 0) {
      this.coverPeekHoldTimer = 0;
    } else if (rawWantsPeek) {
      this.coverPeekHoldTimer = 0.25;
    } else if (this.coverPeekHoldTimer > 0) {
      this.coverPeekHoldTimer = Math.max(0, this.coverPeekHoldTimer - dt);
    }
    const wantsCoverPeek = Boolean(
      this.activeCover &&
        !this.isDeadState &&
        this.reloadTimer <= 0 &&
        this.weaponClass === 'firearm' &&
        (rawWantsPeek || this.coverPeekHoldTimer > 0),
    );

    // Debounced cover peek side with hysteresis (prevents left/center/right flickering while firing!)
    if (this.peekSideCooldown > 0) this.peekSideCooldown = Math.max(0, this.peekSideCooldown - dt);
    const isActivelyFiringNow = this.virtualFireHold || this.shootCooldown > 0.04;
    if (!this.activeCover) {
      this.stablePeekSide = 'none';
      this.peekSideCooldown = 0;
    } else if (!isActivelyFiringNow && this.peekSideCooldown <= 0) {
      const edgeRatio = this.coverSlideOffset / Math.max(0.5, this.activeCover.halfWidth);
      let nextSide: 'left' | 'right' | 'center' = this.stablePeekSide === 'none' ? 'center' : this.stablePeekSide;
      if (this.stablePeekSide === 'left') {
        if (edgeRatio > -0.52) nextSide = 'center';
      } else if (this.stablePeekSide === 'right') {
        if (edgeRatio < 0.52) nextSide = 'center';
      } else {
        if (edgeRatio <= -0.72) nextSide = 'left';
        else if (edgeRatio >= 0.72) nextSide = 'right';
      }
      if (nextSide !== this.stablePeekSide) {
        this.stablePeekSide = nextSide;
        this.peekSideCooldown = 0.28;
      }
    }
    const peekSide = this.stablePeekSide;
    this.playHud.coverPeekSide = peekSide;

    if (!this.isDeadState && !this.virtualBlock && !this.combat.isPowerCharging && this.actionLockTimer <= 0 && this.reloadTimer <= 0 && this.slideTimer <= 0) {
      if (!this.playerGrounded) {
        if (this.activePreset === 'desert_warrior') this.playClipById('jump', 0.12, true, 1.0);
        else this.playSlotAction('jump', 0.12);
        this.heroFsm.request('jump');
        this.playHud.activeAction = 'قفز';
        this.playHud.stateName = 'jump';
      } else if (this.virtualCrawl) {
        if (this.activePreset === 'desert_warrior') this.playClipById('proc_crawl', 0.2, false, horizSpeed > 0.25 ? 1.15 : 0.05);
        this.heroFsm.request('crouch_walk');
        this.playHud.activeAction = 'زحف';
        this.playHud.stateName = this.weaponClass === 'firearm' ? 'crawl_weapon' : 'crawl';
      } else if (this.activeCover) {
        // Explicit Auto-Peek: smoothly rise over barrier on Aim/Fire (+0.25s return delay), never while reloading!
        const slideInput = _moveDir.dot(this.activeCover.tangent);
        const movingInCover = Math.abs(slideInput) > 0.25 && !wantsCoverPeek;
        if (this.activePreset === 'desert_warrior') {
          if (wantsCoverPeek) {
            if (peekSide === 'left') {
              this.playClipById('proc_cover_peek_l', 0.12, false, 1.0);
              this.heroFsm.request('cover_peek_left');
            } else if (peekSide === 'right') {
              this.playClipById('proc_cover_peek_r', 0.12, false, 1.0);
              this.heroFsm.request('cover_peek_right');
            } else {
              // Always stand/rise into armed aiming stance so head & muzzle cleanly clear coverTopY!
              this.playClipById('proc_armed_idle', 0.12, false, 1.0);
              this.heroFsm.request('weapon_aim');
            }
          } else if (movingInCover) {
            const crouchMoveId =
              this.weaponClass === 'firearm' && this.hasLoadedClip('armed_crouch_walk')
                ? 'armed_crouch_walk'
                : 'walk_crouch_right';
            this.playClipById(crouchMoveId, 0.16, false, slideInput < 0 ? -1.0 : 1.0);
            this.heroFsm.request(slideInput < 0 ? 'cover_move_left' : 'cover_move_right');
          } else if (peekSide === 'left') {
            this.playClipById('proc_cover_peek_l', 0.14, false, 1.0);
            this.heroFsm.request('cover_peek_left');
          } else if (peekSide === 'right') {
            this.playClipById('proc_cover_peek_r', 0.14, false, 1.0);
            this.heroFsm.request('cover_peek_right');
          } else {
            // Armed Crouch Hide behind barrier — BOTH hands stay firmly on the rifle!
            const coverHideId =
              this.weaponId === 'pistol'
                ? 'pistol_kneel'
                : this.weaponClass === 'firearm' && this.hasLoadedClip('armed_crouch_idle')
                  ? 'armed_crouch_idle'
                  : 'crouch_idle';
            this.playClipById(coverHideId, 0.18, false, 1.0);
            this.heroFsm.request('cover_idle');
          }
        }
        this.playHud.activeAction = wantsCoverPeek
          ? peekSide === 'left'
            ? 'تصويب وإطلال يسار'
            : peekSide === 'right'
              ? 'تصويب وإطلال يمين'
              : 'طلّة وتصويب فوق الغطاء'
          : movingInCover
            ? slideInput < 0
              ? 'تحرك يسار الغطاء'
              : 'تحرك يمين الغطاء'
            : peekSide === 'left'
              ? 'إطلال يسار'
              : peekSide === 'right'
                ? 'إطلال يمين'
                : 'مختبئ خلف الغطاء';
        this.playHud.stateName = wantsCoverPeek ? 'cover_aim' : 'in_cover';
      } else if (this.virtualCrouch) {
        if (this.activePreset === 'desert_warrior') {
          const crouchClip =
            horizSpeed > 0.3
              ? this.weaponClass === 'firearm' && this.hasLoadedClip('armed_crouch_walk')
                ? 'armed_crouch_walk'
                : 'walk_crouch_right'
              : this.weaponClass === 'firearm' && this.hasLoadedClip('armed_crouch_idle')
                ? 'armed_crouch_idle'
                : 'crouch_idle';
          this.playClipById(crouchClip, 0.18, false, 1.0);
        } else {
          this.playSlotAction('idle', 0.18);
        }
        this.heroFsm.request(horizSpeed > 0.3 ? 'crouch_walk' : 'crouch');
        this.playHud.activeAction = horizSpeed > 0.3 ? 'تسلل منحنٍ' : 'انحناء';
        this.playHud.stateName = 'crouch';
      } else if (horizSpeed > 5.4) {
        if (this.activePreset === 'desert_warrior') {
          this.playClipById(this.weaponClass === 'firearm' ? 'armed_run' : 'proc_sprint', 0.16, false, 1.12);
        } else {
          this.playSlotAction('run', 0.18);
          if (this.currentAction && this.autoRigged) {
            this.currentAction.setEffectiveTimeScale(1.48);
          }
        }
        this.heroFsm.request('sprint');
        this.playHud.activeAction = 'جري';
        this.playHud.stateName = 'sprint';
      } else if (horizSpeed > 0.35) {
        if (this.activePreset === 'desert_warrior') {
          if (this.weaponClass === 'firearm') {
            const walkSpeedScale = THREE.MathUtils.clamp(horizSpeed / 2.4, 1.15, 2.0);
            this.playClipById('walk_rifle', 0.11, false, walkSpeedScale);
          } else {
            const walkSpeedScale = THREE.MathUtils.clamp(horizSpeed / 2.8, 1.05, 1.75);
            const hasCombatWalk = this.clipRecords.some((r) => r.item.id === 'combat_walk' && r.activeClip);
            this.playClipById(hasCombatWalk ? 'combat_walk' : 'walk_fwd_left', 0.11, false, walkSpeedScale);
          }
        } else {
          this.playSlotAction('walk', 0.18);
          if (this.currentAction && this.autoRigged) {
            this.currentAction.setEffectiveTimeScale(1.0);
          }
        }
        this.heroFsm.request(horizSpeed > 3.2 ? 'run' : 'walk');
        this.playHud.activeAction = 'مشي';
        this.playHud.stateName = 'walk';
      } else {
        if (this.activePreset === 'desert_warrior') {
          if (this.virtualAim && this.weaponClass === 'firearm') {
            // Keep hero standing cleanly while aiming out in open (only kneel if crouch toggled!)
            this.playClipById(this.weaponId === 'pistol' && this.virtualCrouch ? 'pistol_kneel' : 'proc_armed_idle', 0.14, false, 1.0);
          } else if (this.weaponClass === 'firearm') {
            // Crisp two-handed breathing stance so walk_rifle ALWAYS starts at full stride when moving!
            this.playClipById('proc_armed_idle', 0.16, false, 1.0);
          } else {
            this.playClipById('proc_idle', 0.18, false, 1.0);
          }
        } else {
          this.playSlotAction('idle', 0.22);
        }
        this.heroFsm.request(this.virtualAim ? 'weapon_aim' : 'idle');
        this.playHud.activeAction = this.virtualAim ? 'تصويب' : this.weaponClass === 'firearm' ? 'حمل السلاح' : 'وقوف';
        this.playHud.stateName = this.virtualAim ? 'weapon_aim' : this.weaponClass === 'firearm' ? 'armed_idle' : 'idle';
      }
    }
    this.playHud.heroFsmState = this.heroFsm.state;

    // Update Smart Target Assist (soft acquisition cone + wall-occlusion check, zero auto-fire)
    this.updateTargetAssist();

    // Smooth Soft Lock / Aim Assist Camera Yaw & Pitch Tracking toward the locked enemy
    // (only active when user enables Aim Assist, holds Aim/Fire, and is NOT manually dragging!)
    if (
      this.aimAssistEnabled &&
      this.hasLockedTargetPos &&
      this.lockedTargetId &&
      this.weaponClass === 'firearm' &&
      (this.virtualAim || this.virtualFireHold) &&
      !this.pointerDown
    ) {
      const toX = this._assistShotPos.x - this.playerPos.x;
      const toY = this._assistShotPos.y - (this.playerPos.y + 1.48);
      const toZ = this._assistShotPos.z - this.playerPos.z;
      const flatDist = Math.hypot(toX, toZ);
      if (flatDist > 1.2) {
        // Note: camera forward vector in world is (-sin(camOrbitYaw), 0, -cos(camOrbitYaw))
        const desiredYaw = Math.atan2(-toX, -toZ);
        let yawDiff = desiredYaw - this.camOrbitYaw;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        this.camOrbitYaw += yawDiff * (1 - Math.exp(-5.8 * dt));

        const desiredPitch = THREE.MathUtils.clamp(Math.atan2(-toY, flatDist) + 0.14, -0.06, 0.56);
        this.camOrbitPitch = THREE.MathUtils.damp(this.camOrbitPitch, desiredPitch, 5.2, dt);
      }
    }

    // =========================================================================
    // 1) Dynamic Crouch Hide <-> Smooth Auto Peek Over Cover (coverTopY calibrated)
    // =========================================================================
    const HERO_STAND_MUZZLE_Y = 1.44;   // weapon muzzle Y while standing upright
    const HERO_HEAD_CLEARANCE = 0.24;   // clearance above barrier top (coverTopY) for head & barrel
    const MAX_PEEK_EXTRA_LIFT = 0.42;   // cap vertical torso lift for medium barriers (tall walls use side peek!)
    const shouldPeekOverCover = wantsCoverPeek;
    const targetPeekBlend = shouldPeekOverCover ? 1.0 : 0.0;
    // Fast responsive peek-up (lambda=14), smooth auto tuck back down after 0.25s grace delay or reload (lambda=9)
    this.coverPeekBlend = THREE.MathUtils.damp(
      this.coverPeekBlend,
      targetPeekBlend,
      shouldPeekOverCover ? 14 : 9,
      dt,
    );
    if (this.activeCover && this.activeCover.height <= 1.85 && peekSide === 'center') {
      const coverTopY = this.activeCover.height;
      const requiredMuzzleY = coverTopY + HERO_HEAD_CLEARANCE;
      const extraLiftNeeded = THREE.MathUtils.clamp(requiredMuzzleY - HERO_STAND_MUZZLE_Y, 0, MAX_PEEK_EXTRA_LIFT);
      this.coverPeekLiftY = this.coverPeekBlend * extraLiftNeeded;
    } else {
      this.coverPeekLiftY = THREE.MathUtils.damp(this.coverPeekLiftY, 0, 12, dt);
    }

    // Dynamic Pitch-Synced Crosshair (matches computeCameraAimPoint raycast 1:1!)
    // Dragging UP lowers camOrbitPitch -> crosshair rises UP (+NDC Y, negative CSS vh).
    const clampedPitch = THREE.MathUtils.clamp(this.camOrbitPitch, -0.08, 0.56);
    const crosshairNdcY = THREE.MathUtils.clamp((0.22 - clampedPitch) * 0.62, -0.22, 0.22);
    this._screenCenter.set(0, crosshairNdcY);
    this.playHud.crosshairOffsetY = THREE.MathUtils.damp(
      this.playHud.crosshairOffsetY ?? 0,
      -crosshairNdcY * 46,
      16,
      dt,
    );

    // =========================================================================
    // 2) Third-Person Over-the-Shoulder Camera Zoom, Framing & Cover Clearance
    // =========================================================================
    const activeSpec = WEAPON_SPECS[this.weaponId];
    const inLowCover = Boolean(this.activeCover && this.coverPeekBlend < 0.5);
    const baseFov = inLowCover ? 54 : 56;
    const targetFov = this.virtualAim && this.weaponClass === 'firearm' ? activeSpec.zoomFov : baseFov;
    if (Math.abs(this.camera.fov - targetFov) > 0.15) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 10, dt);
      this.camera.updateProjectionMatrix();
    }

    // Comfortable over-the-shoulder distance showing full torso, weapon & cover edge clearly
    const desiredCamDist = this.virtualAim
      ? (this.weaponId === 'sniper' ? 3.25 : 3.85)
      : inLowCover
        ? 4.35
        : 4.95;
    const minCamDist = 1.95; // Hard floor so camera NEVER glues onto hero's head or face!

    const baseCamHeight = (this.virtualAim ? 1.8 : inLowCover ? 1.62 : 2.08) + Math.sin(clampedPitch) * 1.95;
    // Raise camera slightly above active barrier edge during peek/aim so cover never blocks sightlines
    const coverClearHeight =
      this.activeCover && (this.virtualAim || this.coverPeekBlend > 0.2)
        ? this.activeCover.height + 0.62
        : 0;
    const camHeight = Math.max(baseCamHeight, coverClearHeight);

    const shoulderSign = peekSide === 'left' ? -1 : 1;
    const shoulderOffset =
      this.activeCover || this.virtualAim
        ? 0.66 * shoulderSign
        : this.weaponClass === 'firearm'
          ? 0.42
          : 0.0;
    const rightX = Math.cos(this.camOrbitYaw) * shoulderOffset;
    const rightZ = -Math.sin(this.camOrbitYaw) * shoulderOffset;

    const targetLookY = this.virtualCrawl
      ? 0.78
      : this.slideTimer > 0
        ? 0.9
        : inLowCover || this.virtualCrouch
          ? 1.12
          : 1.44 + this.coverPeekLiftY * 0.65;
    _camGoalTarget.set(
      this.playerPos.x + rightX * 0.45,
      this.playerPos.y + targetLookY,
      this.playerPos.z + rightZ * 0.45,
    );

    const idealCamX = this.playerPos.x + Math.sin(this.camOrbitYaw) * desiredCamDist + rightX;
    const idealCamY = Math.max(this.currentGroundY + 1.05, this.playerPos.y + camHeight + this.coverPeekLiftY * 0.5);
    const idealCamZ = this.playerPos.z + Math.cos(this.camOrbitYaw) * desiredCamDist + rightZ;

    // Camera Collision Pull-In: raycast from look target -> desired camera pos against solid walls
    this._camRayDir.set(idealCamX - _camGoalTarget.x, idealCamY - _camGoalTarget.y, idealCamZ - _camGoalTarget.z);
    const fullRayLen = this._camRayDir.length();
    let allowedDist = desiredCamDist;
    if (fullRayLen > 0.05) {
      this._camRayDir.multiplyScalar(1 / fullRayLen);
      this._camPullRay.set(_camGoalTarget, this._camRayDir);
      const colliders = this.getActiveColliders();
      let closestHit = fullRayLen;
      for (let i = 0; i < colliders.length; i++) {
        const box = colliders[i];
        if (box.max.y < 0.7) continue;
        // Skip the player's own low cover while looking over it
        if (this.activeCover && box === this.activeCover.collider && this.activeCover.isLowCover) continue;
        const hit = this._camPullRay.intersectBox(box, this._camRayHit);
        if (hit) {
          const hd = hit.distanceTo(_camGoalTarget);
          if (hd > 0.2 && hd < closestHit) {
            closestHit = hd;
          }
        }
      }
      if (closestHit < fullRayLen) {
        const wallMargin = 0.28;
        allowedDist = THREE.MathUtils.clamp(closestHit - wallMargin, minCamDist, desiredCamDist);
      }
    }

    // Fast pull-in on wall contact (lambda=22), smooth ease back out when clear (lambda=10)
    const camDistLambda = allowedDist < this.smoothCamDist ? 22 : 10;
    this.smoothCamDist = THREE.MathUtils.damp(this.smoothCamDist, allowedDist, camDistLambda, dt);
    const scaleRatio = desiredCamDist > 0.01 ? this.smoothCamDist / desiredCamDist : 1;

    _camGoalPos.set(
      _camGoalTarget.x + (idealCamX - _camGoalTarget.x) * scaleRatio,
      Math.max(this.currentGroundY + 0.95, _camGoalTarget.y + (idealCamY - _camGoalTarget.y) * scaleRatio),
      _camGoalTarget.z + (idealCamZ - _camGoalTarget.z) * scaleRatio,
    );

    // Smooth clean base camera (NO shake mixed into goal state -> ZERO Aim/IK feedback loop!)
    if (this._cleanCamPos.lengthSq() < 0.001) {
      this._cleanCamPos.copy(_camGoalPos);
      this._cleanCamTarget.copy(_camGoalTarget);
    } else {
      this._cleanCamPos.x = THREE.MathUtils.damp(this._cleanCamPos.x, _camGoalPos.x, 14, dt);
      this._cleanCamPos.y = THREE.MathUtils.damp(this._cleanCamPos.y, _camGoalPos.y, 13, dt);
      this._cleanCamPos.z = THREE.MathUtils.damp(this._cleanCamPos.z, _camGoalPos.z, 13, dt);
      this._cleanCamTarget.x = THREE.MathUtils.damp(this._cleanCamTarget.x, _camGoalTarget.x, 18, dt);
      this._cleanCamTarget.y = THREE.MathUtils.damp(this._cleanCamTarget.y, _camGoalTarget.y, 18, dt);
      this._cleanCamTarget.z = THREE.MathUtils.damp(this._cleanCamTarget.z, _camGoalTarget.z, 18, dt);
    }

    // Isolated smooth damped Camera Shake offset (replaces white-noise Math.random flicker!)
    if (this.camShake > 0.0005) {
      this.camShake = Math.max(0, this.camShake - dt * 2.2);
      const tShake = performance.now();
      const amp = Math.min(this.camShake, 0.085);
      this._camShakeOffset.set(
        Math.sin(tShake * 0.052) * amp * 0.65,
        Math.cos(tShake * 0.041) * amp * 0.45,
        0,
      );
    } else {
      this.camShake = 0;
      this._camShakeOffset.set(0, 0, 0);
    }

    // Apply clean unshaken camera first; visual shake is applied AFTER computeCameraAimPoint in tick()
    this.camera.position.copy(this._cleanCamPos);
    this.camera.lookAt(this._cleanCamTarget);

    // Animate target drones (with real damped knockback & stagger feedback!)
    const tNow = performance.now() * 0.002;
    this.targets.forEach((t) => {
      if (!t.alive) return;
      if (t.velX || t.velZ) {
        t.group.position.x += (t.velX ?? 0) * dt;
        t.group.position.z += (t.velZ ?? 0) * dt;
        t.velX = THREE.MathUtils.damp(t.velX ?? 0, 0, 5.2, dt);
        t.velZ = THREE.MathUtils.damp(t.velZ ?? 0, 0, 5.2, dt);
        if (Math.abs(t.velX) < 0.02) t.velX = 0;
        if (Math.abs(t.velZ) < 0.02) t.velZ = 0;
        const dSq = t.group.position.x * t.group.position.x + t.group.position.z * t.group.position.z;
        if (dSq > 18.6 * 18.6) {
          const dLen = Math.sqrt(dSq);
          t.group.position.x = (t.group.position.x / dLen) * 18.6;
          t.group.position.z = (t.group.position.z / dLen) * 18.6;
          t.velX = -(t.velX ?? 0) * 0.3;
          t.velZ = -(t.velZ ?? 0) * 0.3;
        }
      }
      if ((t.staggerTimer ?? 0) > 0) {
        t.staggerTimer = Math.max(0, (t.staggerTimer ?? 0) - dt);
        t.group.rotation.z = Math.sin(tNow * 24) * 0.16;
      } else {
        t.group.rotation.z = THREE.MathUtils.damp(t.group.rotation.z, 0, 8, dt);
      }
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
    const syncRate =
      this.pointerDown || this.virtualAim || this.virtualFireHold
        ? 0.05
        : this.playHud.lockedTarget
          ? 0.09
          : 0.16;
    if (this.hudSyncTimer > syncRate) {
      this.hudSyncTimer = 0;
      this.emitState();
    }
  }

  private readonly tick = (): void => {
    if (this.disposed) return;
    if (this.renderPaused) return;

    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (this.shootCooldown > 0) this.shootCooldown = Math.max(0, this.shootCooldown - dt);
    if (this.meleeCooldown > 0) this.meleeCooldown = Math.max(0, this.meleeCooldown - dt);

    // Brief Tekken hit-stop micro-freeze on real melee impact for visceral contact weight!
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      this.vfx.update(dt, this.camera);
      this.renderer.render(this.scene, this.camera);
      this.pacer.schedule(this.tick);
      return;
    }

    // Update Play Mode physics/position/groundY/camera FIRST so mixer, foot-grounding,
    // weapon aim raycast, and LeftHandIK all operate on the SAME current frame (zero 1-frame lag/jitter!).
    if (this.mode === 'play') {
      this.updatePlayMode(dt);
    }

    // Animation Mixer update — ALWAYS tick in Play Mode so character never freezes if Studio started paused!
    if (this.mixer && (this.isPlaying || this.mode === 'play')) {
      this.mixer.update(dt);
    }

    // Real Ground Check bone-floor clamping: prevents floating or micro-bouncing in Cover/Crouch/Aim/Fire!
    if (this.mode === 'play' && this.activePreset === 'desert_warrior') {
      this.snapHeroFeetToGround(this.currentGroundY, dt);
    }

    // Exact live weapon-to-hand solver + LeftHandIK + natural finger grip (runs after mixer.update & grounding!)
    if (this.weaponRig && this.activePreset === 'desert_warrior') {
      const isArmed = this.weaponClass === 'firearm' && !this.isDeadState;
      const isPistol = this.weaponId === 'pistol';
      const inReload = this.reloadTimer > 0;
      const inSwap = this.weaponSwapTimer > 0;
      const reloadProg = this.playHud.reloadProgress;

      // Smooth IK/grip weights so transitions between idle, walk, run, aim, reload, and unarmed never pop!
      const targetRightGrip = isArmed && !inSwap ? 1.0 : 0.0;
      const reloadReleasesLeftHand = inReload && reloadProg > 0.1 && reloadProg < 0.82;
      const armedPoseActive =
        isArmed &&
        !inSwap &&
        !reloadReleasesLeftHand &&
        (this.activeClipId === 'walk_rifle' ||
          this.activeClipId === 'proc_armed_idle' ||
          this.activeClipId === 'armed_run' ||
          this.activeClipId === 'rifle_fire' ||
          this.activeClipId === 'gunplay' ||
          this.activeClipId === 'pistol_kneel' ||
          this.activeClipId === 'proc_reload' ||
          this.activeClipId === 'walk_crouch_right' ||
          this.activeClipId === 'crouch_idle' ||
          this.activeClipId === 'armed_crouch_idle' ||
          this.activeClipId === 'armed_crouch_walk' ||
          this.activeClipId === 'proc_cover_peek_l' ||
          this.activeClipId === 'proc_cover_peek_r' ||
          this.activeClipId === 'jump' ||
          this.activeClipId === 'jump_down' ||
          this.activeClipId === 'proc_vault' ||
          this.activeClipId === 'proc_slide' ||
          this.activeClipId === 'change_dir');
      const targetLeftIk = armedPoseActive ? 1.0 : 0.0;

      const blendRate = 1 - Math.exp(-14 * dt);
      this.smoothRightGripWeight = THREE.MathUtils.lerp(this.smoothRightGripWeight, targetRightGrip, blendRate);
      this.smoothLeftIkWeight = THREE.MathUtils.lerp(this.smoothLeftIkWeight, targetLeftIk, blendRate);

      // Step 0: Always clear previous frame's weaponPivot recoil BEFORE raycast & muzzle read!
      this.weaponRig.applyWeaponRecoil(0, 0);

      // Step 1: Unified Camera-Crosshair Raycast -> Clean Muzzle LookAt across ALL armed states!
      // Keeps shotgun/rifle pointing cleanly forward with ZERO recoil/shake feedback loop!
      if (isArmed && !inSwap) {
        const aimingOrFiring =
          this.mode === 'play' &&
          (this.virtualAim ||
            this.virtualFireHold ||
            this.shootCooldown > 0 ||
            this.coverPeekHoldTimer > 0 ||
            Boolean(this.activeCover) ||
            this.playHud.stateName === 'weapon_fire' ||
            this.playHud.stateName === 'gunplay');
        if (this.mode === 'play') {
          // Raycast against UNSHAKEN clean camera using pitch-synced _screenCenter (matches reticle 1:1!)
          this.computeCameraAimPoint(this._aimPointScratch);
          this.weaponRig.getMuzzleWorldState(this._muzzleScratch, this._weaponFwdWorld);
          this._aimDirScratch.copy(this._aimPointScratch).sub(this._muzzleScratch);
          if (this._aimDirScratch.lengthSq() < 0.04) {
            this._aimDirScratch.set(-Math.sin(this.camOrbitYaw), -Math.sin(this.camOrbitPitch) * 0.25, -Math.cos(this.camOrbitYaw));
          }
          this._aimDirScratch.normalize();

          if (inReload) {
            // Gently keep barrel pointed forward/downrange during reload instead of letting raw wrist clip flip it!
            this.weaponRig.alignActiveWeaponToward(this._aimDirScratch, 0.56);
          } else if (aimingOrFiring) {
            this.weaponRig.alignActiveWeaponToward(this._aimDirScratch, 0.96);
          } else if (isPistol) {
            this.weaponRig.alignActiveWeaponToward(this._aimDirScratch, 0.8);
          } else {
            this.weaponRig.alignActiveWeaponToward(this._aimDirScratch, 0.72);
          }

          // Step 2: Isolated weaponPivot recoil (pitch kick + rear kick) strictly POST-aim -> ZERO jitter!
          if (this.weaponRecoilPitch > 0.0004 || this.weaponRecoilBack > 0.0004) {
            this.weaponRecoilPitch = THREE.MathUtils.damp(this.weaponRecoilPitch, 0, 14, dt);
            this.weaponRecoilBack = THREE.MathUtils.damp(this.weaponRecoilBack, 0, 16, dt);
            this.weaponRig.applyWeaponRecoil(this.weaponRecoilPitch, this.weaponRecoilBack);
          } else {
            this.weaponRecoilPitch = 0;
            this.weaponRecoilBack = 0;
          }
        } else if (!isPistol && armedPoseActive && !inReload) {
          this.weaponRig.alignWeaponToBothHands(0.88);
        } else {
          this.weaponRig.alignWeaponToBothHands(0);
        }
      }

      // Now apply isolated Camera Shake visually AFTER raycast & weapon LookAt (for both firearm & melee!)
      if (this.mode === 'play' && this._camShakeOffset.lengthSq() > 0.000001) {
        this.camera.position.copy(this._cleanCamPos).add(this._camShakeOffset);
      }

      // Step 2: Analytical 2-bone LeftHandIK locking left PALM dead-center onto SupportHandAnchor!
      if (
        this.armBonesIK &&
        this.smoothLeftIkWeight > 0.01 &&
        this.weaponRig.getActiveSupportHandWorldPos(this._supportAnchorPos)
      ) {
        this.weaponRig.getMuzzleWorldState(this._muzzleScratch, this._weaponFwdWorld);
        if (this.charWrapper) {
          this.charWrapper.getWorldDirection(this._charFwdWorld).normalize();
        } else {
          this._charFwdWorld.set(0, 0, 1);
        }
        solveLeftHandIK(
          this.armBonesIK,
          this._supportAnchorPos,
          this._weaponFwdWorld,
          this._charFwdWorld,
          this.smoothLeftIkWeight,
          isPistol,
        );
      }

      // Step 3: Natural asymmetric finger grip curl (trigger finger poised forward, thumb wrapped, left C-clamp!)
      if (this.armBonesIK && (this.smoothRightGripWeight > 0.01 || this.smoothLeftIkWeight > 0.01)) {
        applyWeaponFingerGrip(
          this.armBonesIK,
          this.smoothRightGripWeight,
          this.smoothLeftIkWeight,
          isPistol,
        );
      }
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
    }

    this.vfx.update(dt, this.camera);
    this.renderer.render(this.scene, this.camera);
    this.pacer.schedule(this.tick);
  };

  private readonly onResize = (): void => {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, this.isMobileDevice ? 1.35 : 2),
    );
    this.renderer.setSize(width, height);
  };

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
      return;
    }
    this.keys.add(e.code);

    if (this.mode === 'play') {
      if (e.code === 'Space') {
        e.preventDefault();
        this.triggerJump();
      } else if (e.code === 'KeyF') {
        this.triggerShoot();
      } else if (e.code === 'KeyE') {
        this.triggerSpecialSequence();
      } else if (e.code === 'KeyH') {
        this.triggerContextualAttack();
      } else if (e.code === 'KeyP' && !e.repeat) {
        this.startPowerCharge();
      } else if (e.code === 'KeyJ') {
        this.triggerPunch();
      } else if (e.code === 'KeyL') {
        this.triggerElbow();
      } else if (e.code === 'KeyK') {
        if (e.shiftKey) this.triggerTripleKick();
        else this.triggerKick();
      } else if (e.code === 'KeyB') {
        this.triggerBreakdance();
      } else if (e.code === 'KeyG') {
        this.triggerGunplay();
      } else if (e.code === 'KeyQ') {
        this.switchWeaponClass();
      } else if (e.code === 'KeyC') {
        this.triggerCoverAction();
      } else if (e.code === 'KeyZ') {
        this.setVirtualCrawl(!this.virtualCrawl);
      } else if (e.code === 'KeyV') {
        this.triggerDodge();
      } else if (e.code === 'KeyX') {
        this.setVirtualBlock(true);
      } else if (e.code === 'KeyR') {
        this.triggerReload();
      } else if (e.code === 'Digit1') {
        this.selectWeapon('assault_rifle');
      } else if (e.code === 'Digit2') {
        this.selectWeapon('bullpup');
      } else if (e.code === 'Digit3') {
        this.selectWeapon('sniper');
      } else if (e.code === 'Digit4') {
        this.selectWeapon('shotgun');
      } else if (e.code === 'Digit5') {
        this.selectWeapon('smg');
      } else if (e.code === 'Digit6') {
        this.selectWeapon('pistol');
      } else if (e.code === 'Digit7') {
        this.selectWeapon('knife');
      } else if (e.code === 'Digit8') {
        this.selectWeapon('unarmed');
      }
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.code === 'KeyX') {
      this.setVirtualBlock(false);
    } else if (e.code === 'KeyP') {
      this.releasePowerCharge();
    }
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
    this.camOrbitYaw -= dx * 0.0052;
    this.camOrbitPitch = THREE.MathUtils.clamp(this.camOrbitPitch + dy * 0.0038, -0.08, 0.56);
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
    window.addEventListener('blur', this.onWindowBlur);
  }

  private readonly onWindowBlur = (): void => {
    this.virtualBlock = false;
    this.virtualFireHold = false;
    this.virtualAim = false;
    this.pointerDown = false;
    this.playHud.isBlocking = false;
    this.playHud.isAiming = false;
    this.keys.clear();
  };

  public getSnapshot(): SceneSnapshot {
    return {
      character: this.charInfo,
      activePreset: this.activePreset,
      weaponClass: this.weaponClass,
      weaponId: this.weaponId,
      backWeaponId: this.backWeaponId,
      weaponsLoadedCount: this.weaponRig ? this.weaponRig.loadedCount : 0,
      customWeaponNames: this.weaponRig
        ? { ...this.weaponRig.customWeaponNames }
        : { firearm: null, melee: null },
      loadedAudioSlots: this.audio.getLoadedSlotNames(),
      poseReport: this.poseReport ? { ...this.poseReport } : null,
      clips: this.clipRecords.map((r) => ({ ...r.item })),
      animManifest: this.animManifest,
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
      loadingProgress: this.loadingProgress,
      bootReady: this.bootReady,
      playHud: { ...this.playHud },
      lastError: this.lastError,
      lastNotice: this.lastNotice,
      touchControlsEnabled: this.touchControlsEnabled,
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
    window.removeEventListener('blur', this.onWindowBlur);

    this.clearSectorProps();
    this.enemyManager.dispose();
    this.worldManager.dispose();
    this.gamepad.dispose();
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
