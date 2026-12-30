/**
 * Desert Warrior — Real Enemy Soldiers & Robots AI System
 *
 * Uses the 5 real GLB models saved under /public/models/enemies/:
 *   - swat-police-officer.glb   (جندي SWAT)
 *   - riot-police-officer.glb   (شرطة شغب)
 *   - space-marine-character.glb (مارينز فضائي)
 *   - female-sci-fi-soldier.glb (مجندة مستقبلية)
 *   - robot-soldier-1.glb       (روبوت قتالي)
 *
 * Audit verified: all 5 GLBs are ~19.5K-tri clean upright humanoid meshes (~1.90m tall,
 * 3 embedded PBR textures, 0 embedded skins/animations).
 * Therefore we reuse the project's existing `autoRigCharacterModel` to build a clean skeleton
 * matched 1:1 to each model's actual proportions, and drive clean rig-native animations
 * (Idle, Walk, Run, Strafe, Aim, Fire, Reload, Punch/Kick, Block, Dodge, Hit, Death)
 * without forcing root motion or distorting robot meshes with mismatched human bones.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { findEnemyCoverNode, type CoverNode } from './coverSystem';
import { autoRigCharacterModel } from './poseAutoRigger';

export type EnemyArchetypeId = 'swat' | 'riot' | 'space_marine' | 'female_scifi' | 'sniper' | 'robot';
export type EnemyCombatRole = 'armed' | 'melee';
export type EnemyAiState =
  | 'idle'
  | 'patrol'
  | 'chase'
  | 'aim'
  | 'fire'
  | 'reload'
  | 'melee_attack'
  | 'block'
  | 'dodge'
  | 'hit'
  | 'dead';

export interface EnemyArchetypeSpec {
  id: EnemyArchetypeId;
  ar: string;
  roleLabelAr: string;
  glbUrl: string;
  weaponUrl: string;
  isRobot: boolean;
  defaultRole: EnemyCombatRole;
  maxHealth: number;
  moveSpeed: number;
  detectRange: number;
  preferredRange: number;
  damage: number;
  magSize: number;
  fireInterval: number;
  spread: number;
  tintAccent: number;
}

export const ENEMY_ARCHETYPES: Record<EnemyArchetypeId, EnemyArchetypeSpec> = {
  swat: {
    id: 'swat',
    ar: 'جندي عسكري (SWAT)',
    roleLabelAr: 'متوازن',
    glbUrl: '/models/enemies/swat-police-officer.glb',
    weaponUrl: '/models/weapons/smg.glb',
    isRobot: false,
    defaultRole: 'armed',
    maxHealth: 100,
    moveSpeed: 3.3,
    detectRange: 21,
    preferredRange: 9.0,
    damage: 7,
    magSize: 12,
    fireInterval: 0.72,
    spread: 0.65,
    tintAccent: 0x38bdf8,
  },
  riot: {
    id: 'riot',
    ar: 'شرطة شغب',
    roleLabelAr: 'قتال يدوي',
    glbUrl: '/models/enemies/riot-police-officer.glb',
    weaponUrl: '/models/weapons/smg.glb',
    isRobot: false,
    defaultRole: 'melee',
    maxHealth: 125,
    moveSpeed: 3.7,
    detectRange: 17,
    preferredRange: 2.3,
    damage: 9,
    magSize: 0,
    fireInterval: 1.12,
    spread: 0.4,
    tintAccent: 0xf59e0b,
  },
  space_marine: {
    id: 'space_marine',
    ar: 'جندي ثقيل (مارينز)',
    roleLabelAr: 'ثقيل / مدرّع',
    glbUrl: '/models/enemies/space-marine-character.glb',
    weaponUrl: '/models/weapons/assault_rifle.glb',
    isRobot: false,
    defaultRole: 'armed',
    maxHealth: 165,
    moveSpeed: 2.65,
    detectRange: 22,
    preferredRange: 10.5,
    damage: 11,
    magSize: 16,
    fireInterval: 0.88,
    spread: 0.55,
    tintAccent: 0xf97316,
  },
  female_scifi: {
    id: 'female_scifi',
    ar: 'جندي سريع (مجندة)',
    roleLabelAr: 'سريع / مراوغ',
    glbUrl: '/models/enemies/female-sci-fi-soldier.glb',
    weaponUrl: '/models/weapons/smg.glb',
    isRobot: false,
    defaultRole: 'armed',
    maxHealth: 85,
    moveSpeed: 4.35,
    detectRange: 20,
    preferredRange: 8.2,
    damage: 6,
    magSize: 18,
    fireInterval: 0.52,
    spread: 0.72,
    tintAccent: 0xa78bfa,
  },
  sniper: {
    id: 'sniper',
    ar: 'قناص بعيد المدى',
    roleLabelAr: 'قناص',
    glbUrl: '/models/enemies/swat-police-officer.glb',
    weaponUrl: '/models/weapons/sniper.glb',
    isRobot: false,
    defaultRole: 'armed',
    maxHealth: 80,
    moveSpeed: 2.8,
    detectRange: 28,
    preferredRange: 14.5,
    damage: 18,
    magSize: 5,
    fireInterval: 1.65,
    spread: 0.28,
    tintAccent: 0xeab308,
  },
  robot: {
    id: 'robot',
    ar: 'روبوت قتالي (Robot)',
    roleLabelAr: 'آلي / ثقيل',
    glbUrl: '/models/enemies/robot-soldier-1.glb',
    weaponUrl: '/models/weapons/bullpup.glb',
    isRobot: true,
    defaultRole: 'armed',
    maxHealth: 185,
    moveSpeed: 2.7,
    detectRange: 23,
    preferredRange: 9.8,
    damage: 11,
    magSize: 18,
    fireInterval: 0.76,
    spread: 0.5,
    tintAccent: 0xef4444,
  },
};

export const ENEMY_ARCHETYPE_ORDER: EnemyArchetypeId[] = [
  'swat',
  'female_scifi',
  'space_marine',
  'sniper',
  'riot',
  'robot',
];

const _losRay = new THREE.Ray();
const _losDir = new THREE.Vector3();
const _losHit = new THREE.Vector3();
const _eyeFrom = new THREE.Vector3();
const _eyeTo = new THREE.Vector3();
const _spreadVec = new THREE.Vector3();
const _shotTo = new THREE.Vector3();

/** Returns true if straight line from A to B is unobstructed by any solid collider Box3 */
export function hasLineOfSight(from: THREE.Vector3, to: THREE.Vector3, colliders: THREE.Box3[]): boolean {
  if (!colliders.length) return true;
  _losDir.subVectors(to, from);
  const dist = _losDir.length();
  if (dist < 0.05) return true;
  _losDir.multiplyScalar(1 / dist);
  _losRay.set(from, _losDir);
  for (const box of colliders) {
    // Only block LOS if obstacle is tall enough to obscure chest/head shots
    if (box.max.y < 1.15) continue;
    const hit = _losRay.intersectBox(box, _losHit);
    if (hit && hit.distanceTo(from) < dist - 0.35) {
      return false;
    }
  }
  return true;
}

type EnemyClipKey =
  | 'idle'
  | 'walk'
  | 'run'
  | 'strafe'
  | 'aim'
  | 'fire'
  | 'reload'
  | 'punch'
  | 'kick'
  | 'block'
  | 'dodge'
  | 'hit'
  | 'death';

interface CachedTemplate {
  prototype: THREE.Group;
  clips: Record<EnemyClipKey, THREE.AnimationClip>;
}

export interface EnemyInstance {
  id: number;
  archetype: EnemyArchetypeId;
  role: EnemyCombatRole;
  spec: EnemyArchetypeSpec;
  group: THREE.Group;
  modelRoot: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Partial<Record<EnemyClipKey, THREE.AnimationAction>>;
  currentClip: EnemyClipKey;
  healthBarFill: THREE.Mesh;
  healthBarGroup: THREE.Group;
  health: number;
  maxHealth: number;
  ammo: number;
  state: EnemyAiState;
  stateTimer: number;
  attackCooldown: number;
  staggerTimer: number;
  hitFlashTimer: number;
  patrolAnchor: THREE.Vector3;
  patrolTarget: THREE.Vector3;
  velX: number;
  velZ: number;
  yaw: number;
  alive: boolean;
  meleeStep: number;
  comboUsed: number;
  materials: THREE.MeshStandardMaterial[];
  deathCleanupTimer: number;
  tactic?: 'cover' | 'flank' | 'suppress' | 'rush';
  isBoss?: boolean;
  bossNameAr?: string;
  alerted: boolean;
  assignedCover: CoverNode | null;
  inCover: boolean;
  coverRepickTimer: number;
}

const _e = new THREE.Euler();
const _q = new THREE.Quaternion();

function pushEulerQ(arr: number[], rx: number, ry: number, rz: number): void {
  _e.set(rx, ry, rz, 'YXZ');
  _q.setFromEuler(_e);
  arr.push(_q.x, _q.y, _q.z, _q.w);
}

/**
 * Generates clean, anatomically safe in-place animations directly for each auto-rigged enemy,
 * accepting an optional `hipsRestY` (computed from each grounded enemy's actual Hips bone!) so
 * death clips drop smoothly to the ground instead of sinking underground!
 * Robot enemies use stiffer hydraulic timings; human soldiers also get real Mixamo animation
 * curves blended on top via `buildEnemyClipsFromMixamo` below.
 */
function buildEnemyRigClips(isRobot: boolean, hipsRestY = 0, groundLocalY = 0.92): Record<EnemyClipKey, THREE.AnimationClip> {
  const stiff = isRobot ? 0.72 : 1.0;

  const quatTrack = (bone: string, times: number[], eulers: Array<[number, number, number]>) => {
    const vals: number[] = [];
    eulers.forEach(([x, y, z]) => pushEulerQ(vals, x, y, z));
    return new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, vals);
  };

  // Idle
  const tI = [0, 1.1, 2.2];
  const idle = new THREE.AnimationClip('idle', 2.2, [
    quatTrack('Spine', tI, [[0, 0, 0], [0.03 * stiff, 0, 0], [0, 0, 0]]),
    quatTrack('Head', tI, [[0, 0.04, 0], [0, -0.04, 0], [0, 0.04, 0]]),
    quatTrack('LeftUpperArm', tI, [[0.08, 0, 0.14], [0.11, 0, 0.12], [0.08, 0, 0.14]]),
    quatTrack('RightUpperArm', tI, [[0.08, 0, -0.14], [0.11, 0, -0.12], [0.08, 0, -0.14]]),
  ]);

  // Walk (in-place crisp stride)
  const tW = [0, 0.28, 0.56, 0.84, 1.12];
  const walk = new THREE.AnimationClip('walk', 1.12, [
    quatTrack('Spine', tW, [[0.06, -0.05, 0], [0.08, 0, 0], [0.06, 0.05, 0], [0.08, 0, 0], [0.06, -0.05, 0]]),
    quatTrack('LeftUpperLeg', tW, [[-0.44 * stiff, 0, 0], [0, 0, 0], [0.42 * stiff, 0, 0], [0, 0, 0], [-0.44 * stiff, 0, 0]]),
    quatTrack('LeftLowerLeg', tW, [[0.18, 0, 0], [0.55 * stiff, 0, 0], [0.15, 0, 0], [0.22, 0, 0], [0.18, 0, 0]]),
    quatTrack('RightUpperLeg', tW, [[0.42 * stiff, 0, 0], [0, 0, 0], [-0.44 * stiff, 0, 0], [0, 0, 0], [0.42 * stiff, 0, 0]]),
    quatTrack('RightLowerLeg', tW, [[0.15, 0, 0], [0.22, 0, 0], [0.18, 0, 0], [0.55 * stiff, 0, 0], [0.15, 0, 0]]),
    quatTrack('LeftUpperArm', tW, [[0.34, 0, 0.14], [0.06, 0, 0.14], [-0.28, 0, 0.14], [0.06, 0, 0.14], [0.34, 0, 0.14]]),
    quatTrack('RightUpperArm', tW, [[-0.28, 0, -0.14], [0.06, 0, -0.14], [0.34, 0, -0.14], [0.06, 0, -0.14], [-0.28, 0, -0.14]]),
  ]);

  // Run
  const tR = [0, 0.18, 0.36, 0.54, 0.72];
  const run = new THREE.AnimationClip('run', 0.72, [
    quatTrack('Spine', tR, [[0.22, -0.09, 0], [0.24, 0, 0], [0.22, 0.09, 0], [0.24, 0, 0], [0.22, -0.09, 0]]),
    quatTrack('LeftUpperLeg', tR, [[-0.72 * stiff, 0, 0], [0.05, 0, 0], [0.68 * stiff, 0, 0], [0.05, 0, 0], [-0.72 * stiff, 0, 0]]),
    quatTrack('LeftLowerLeg', tR, [[0.34, 0, 0], [0.95 * stiff, 0, 0], [0.28, 0, 0], [0.42, 0, 0], [0.34, 0, 0]]),
    quatTrack('RightUpperLeg', tR, [[0.68 * stiff, 0, 0], [0.05, 0, 0], [-0.72 * stiff, 0, 0], [0.05, 0, 0], [0.68 * stiff, 0, 0]]),
    quatTrack('RightLowerLeg', tR, [[0.28, 0, 0], [0.42, 0, 0], [0.34, 0, 0], [0.95 * stiff, 0, 0], [0.28, 0, 0]]),
    quatTrack('LeftUpperArm', tR, [[0.62, 0, 0.18], [0, 0, 0.18], [-0.54, 0, 0.18], [0, 0, 0.18], [0.62, 0, 0.18]]),
    quatTrack('RightUpperArm', tR, [[-0.54, 0, -0.18], [0, 0, -0.18], [0.62, 0, -0.18], [0, 0, -0.18], [-0.54, 0, -0.18]]),
  ]);

  // Strafe
  const strafe = new THREE.AnimationClip('strafe', 0.9, [
    quatTrack('Spine', [0, 0.45, 0.9], [[0.08, 0, 0.08], [0.08, 0, -0.08], [0.08, 0, 0.08]]),
    quatTrack('LeftUpperLeg', [0, 0.45, 0.9], [[0, 0, 0.22], [0, 0, -0.08], [0, 0, 0.22]]),
    quatTrack('RightUpperLeg', [0, 0.45, 0.9], [[0, 0, -0.08], [0, 0, -0.22], [0, 0, -0.08]]),
    quatTrack('RightUpperArm', [0, 0.45, 0.9], [[-0.95, -0.15, -0.12], [-0.95, -0.15, -0.12], [-0.95, -0.15, -0.12]]),
    quatTrack('LeftUpperArm', [0, 0.45, 0.9], [[-0.78, 0.35, 0.18], [-0.78, 0.35, 0.18], [-0.78, 0.35, 0.18]]),
  ]);

  // Aim / Weapon Ready
  const tA = [0, 1.2];
  const aim = new THREE.AnimationClip('aim', 1.2, [
    quatTrack('Spine', tA, [[0.08, -0.12, 0], [0.1, -0.12, 0]]),
    quatTrack('RightUpperArm', tA, [[-1.12, -0.16, -0.12], [-1.1, -0.16, -0.12]]),
    quatTrack('RightLowerArm', tA, [[-0.45, 0, 0], [-0.45, 0, 0]]),
    quatTrack('LeftUpperArm', tA, [[-0.96, 0.42, 0.14], [-0.95, 0.42, 0.14]]),
    quatTrack('LeftLowerArm', tA, [[-0.55, 0, 0], [-0.55, 0, 0]]),
  ]);

  // Fire recoil
  const tF = [0, 0.08, 0.24, 0.4];
  const fire = new THREE.AnimationClip('fire', 0.4, [
    quatTrack('Spine', tF, [[0.08, -0.12, 0], [-0.06, -0.12, 0], [0.06, -0.12, 0], [0.08, -0.12, 0]]),
    quatTrack('RightUpperArm', tF, [[-1.12, -0.16, -0.12], [-1.34, -0.16, -0.12], [-1.08, -0.16, -0.12], [-1.12, -0.16, -0.12]]),
    quatTrack('LeftUpperArm', tF, [[-0.96, 0.42, 0.14], [-1.16, 0.42, 0.14], [-0.94, 0.42, 0.14], [-0.96, 0.42, 0.14]]),
  ]);

  // Reload
  const tRl = [0, 0.45, 0.95, 1.45];
  const reload = new THREE.AnimationClip('reload', 1.45, [
    quatTrack('Spine', tRl, [[0.08, 0, 0], [0.22, 0.18, 0], [0.16, 0.08, 0], [0.08, 0, 0]]),
    quatTrack('RightUpperArm', tRl, [[-0.9, -0.1, -0.1], [-0.65, -0.25, -0.1], [-0.82, -0.15, -0.1], [-0.9, -0.1, -0.1]]),
    quatTrack('LeftUpperArm', tRl, [[-0.78, 0.3, 0.15], [-0.35, 0.48, 0.2], [-0.88, 0.45, 0.12], [-0.78, 0.3, 0.15]]),
  ]);

  // Melee Punch
  const tP = [0, 0.18, 0.36, 0.62];
  const punch = new THREE.AnimationClip('punch', 0.62, [
    quatTrack('Spine', tP, [[0.05, 0.22, 0], [0.16, -0.45, 0], [0.12, -0.25, 0], [0, 0, 0]]),
    quatTrack('RightUpperArm', tP, [[-0.4, -0.2, -0.3], [-1.48, 0.12, -0.05], [-0.95, 0, -0.15], [0.08, 0, -0.14]]),
    quatTrack('LeftUpperArm', tP, [[-0.7, 0.2, 0.25], [-0.25, 0.25, 0.3], [-0.55, 0.15, 0.2], [0.08, 0, 0.14]]),
  ]);

  // Melee Kick
  const tK = [0, 0.2, 0.42, 0.72];
  const kick = new THREE.AnimationClip('kick', 0.72, [
    quatTrack('Spine', tK, [[-0.08, -0.2, 0], [-0.26, 0.28, -0.12], [-0.14, 0.1, 0], [0, 0, 0]]),
    quatTrack('RightUpperLeg', tK, [[0.25, 0, 0], [-1.35 * stiff, 0.18, -0.1], [-0.65, 0, 0], [0, 0, 0]]),
    quatTrack('RightLowerLeg', tK, [[0.85, 0, 0], [0.1, 0, 0], [0.45, 0, 0], [0, 0, 0]]),
    quatTrack('LeftUpperArm', tK, [[-0.5, 0.2, 0.35], [-0.85, 0.35, 0.55], [-0.35, 0.2, 0.25], [0.08, 0, 0.14]]),
  ]);

  // Block / Guard
  const block = new THREE.AnimationClip('block', 0.7, [
    quatTrack('Spine', [0, 0.7], [[0.18, 0, 0], [0.18, 0, 0]]),
    quatTrack('LeftUpperArm', [0, 0.7], [[-1.12, 0.48, 0.25], [-1.12, 0.48, 0.25]]),
    quatTrack('RightUpperArm', [0, 0.7], [[-1.12, -0.48, -0.25], [-1.12, -0.48, -0.25]]),
  ]);

  // Dodge
  const dodge = new THREE.AnimationClip('dodge', 0.55, [
    quatTrack('Hips', [0, 0.25, 0.55], [[0, 0, 0], [0.12, 0.55, -0.22], [0, 0, 0]]),
    quatTrack('LeftUpperLeg', [0, 0.25, 0.55], [[0, 0, 0], [-0.45, 0, 0.25], [0, 0, 0]]),
    quatTrack('RightUpperLeg', [0, 0.25, 0.55], [[0, 0, 0], [0.35, 0, -0.25], [0, 0, 0]]),
  ]);

  // Hit reaction
  const tH = [0, 0.1, 0.32, 0.48];
  const hit = new THREE.AnimationClip('hit', 0.48, [
    quatTrack('Spine', tH, [[0, 0, 0], [-0.36, 0.18, 0.1], [-0.14, 0.08, 0.04], [0, 0, 0]]),
    quatTrack('Head', tH, [[0, 0, 0], [-0.42, -0.24, 0], [-0.12, 0, 0], [0, 0, 0]]),
  ]);

  // Death fall back cleanly relative to REAL hipsRestY and grounded floor (clampWhenFinished = true)
  const tD = [0, 0.32, 0.68, 1.05];
  const h0 = hipsRestY;
  const floorInHipSpace = -groundLocalY;
  const dropTotal = Math.max(0.45, h0 - floorInHipSpace - 0.14);
  const death = new THREE.AnimationClip('death', 1.05, [
    quatTrack('Hips', tD, [[0, 0, 0], [-0.35, 0.12, 0], [-1.05, 0.2, 0.15], [-1.48, 0.22, 0.12]]),
    quatTrack('LeftUpperArm', tD, [[0.08, 0, 0.14], [-0.6, 0, 0.55], [-0.2, 0, 0.95], [0.1, 0, 1.15]]),
    quatTrack('RightUpperArm', tD, [[0.08, 0, -0.14], [-0.5, 0, -0.65], [-0.1, 0, -0.95], [0.1, 0, -1.1]]),
    new THREE.VectorKeyframeTrack('Hips.position', tD, [
      0, h0, 0,
      0, h0 - dropTotal * 0.15, -0.12,
      0, h0 - dropTotal * 0.62, -0.45,
      0, h0 - dropTotal * 0.96, -0.72,
    ]),
  ]);

  return { idle, walk, run, strafe, aim, fire, reload, punch, kick, block, dodge, hit, death };
}

// --- Real Imported Mixamo JSON -> Auto-Rigged Enemy Bone Retargeter ---
interface RawMixamoAnim {
  duration: number;
  tracks: Array<{ name: string; type: 'pos' | 'quat' | 'scale'; times: number[]; values: number[] }>;
}

const _mixamoEnemyCache = new Map<string, RawMixamoAnim | null>();

async function fetchMixamoJson(id: string): Promise<RawMixamoAnim | null> {
  if (_mixamoEnemyCache.has(id)) return _mixamoEnemyCache.get(id)!;
  try {
    const res = await fetch(`/models/desert_warrior/anims/${id}.json`);
    if (!res.ok) {
      _mixamoEnemyCache.set(id, null);
      return null;
    }
    const data = (await res.json()) as RawMixamoAnim;
    _mixamoEnemyCache.set(id, data);
    return data;
  } catch {
    _mixamoEnemyCache.set(id, null);
    return null;
  }
}

const _mxQ = new THREE.Quaternion();
const _mxRefInv = new THREE.Quaternion();
const _mxEuler = new THREE.Euler(0, 0, 0, 'YXZ');

/**
 * Extracts a genuine Mixamo animation clip's motion curves (real stride rhythm, knee bend,
 * hip sway, torso recoil, punch snap, hit stagger, death drop) and maps them cleanly onto
 * the auto-rigged human enemy skeleton (identity Y-up Z-forward rest axes).
 * Never stretches limbs or drives root X/Z translation!
 */
function buildClipFromMixamoJson(
  clipName: string,
  raw: RawMixamoAnim,
  hipsRestY: number,
  options: {
    legDrive?: boolean;
    armHoldRifle?: boolean;
    speedScale?: number;
    useHitPitch?: boolean;
    isDeath?: boolean;
  } = {},
): THREE.AnimationClip | null {
  const trMap = new Map<string, { times: number[]; values: number[]; type: string }>();
  for (const t of raw.tracks) {
    trMap.set(t.name, t);
  }
  const speed = options.speedScale ?? 1.0;
  const dur = Math.max(0.25, raw.duration / speed);
  const outTracks: THREE.KeyframeTrack[] = [];

  const mapEulerCurve = (
    mixamoBone: string,
    enemyBone: string,
    scaleX: number,
    scaleY: number,
    scaleZ: number,
    biasX = 0,
    biasY = 0,
    biasZ = 0,
    useDeltaFromFrame0 = true,
  ) => {
    const tr = trMap.get(`${mixamoBone}.quaternion`);
    if (!tr || tr.values.length < 4) return;
    const times = tr.times.map((tm) => tm / speed);
    const v = tr.values;
    _mxRefInv.set(v[0], v[1], v[2], v[3]).invert();
    const out = new Float32Array(times.length * 4);
    for (let i = 0; i < times.length; i++) {
      _mxQ.set(v[i * 4], v[i * 4 + 1], v[i * 4 + 2], v[i * 4 + 3]);
      if (useDeltaFromFrame0) _mxQ.premultiply(_mxRefInv);
      _mxEuler.setFromQuaternion(_mxQ, 'YXZ');
      const rx = THREE.MathUtils.clamp(_mxEuler.x * scaleX + biasX, -1.55, 1.55);
      const ry = THREE.MathUtils.clamp(_mxEuler.y * scaleY + biasY, -1.25, 1.25);
      const rz = THREE.MathUtils.clamp(_mxEuler.z * scaleZ + biasZ, -1.1, 1.1);
      _e.set(rx, ry, rz, 'YXZ');
      _q.setFromEuler(_e);
      out[i * 4] = _q.x;
      out[i * 4 + 1] = _q.y;
      out[i * 4 + 2] = _q.z;
      out[i * 4 + 3] = _q.w;
    }
    outTracks.push(new THREE.QuaternionKeyframeTrack(`${enemyBone}.quaternion`, times, Array.from(out)));
  };

  // Real vertical hip bob synced cleanly to enemy's actual hipsRestY (never sinks underground!)
  const hipPosTr = trMap.get('mixamorigHips.position');
  if (hipPosTr && hipPosTr.values.length >= 3) {
    const times = hipPosTr.times.map((tm) => tm / speed);
    const v = hipPosTr.values;
    const f0y = v[1];
    const out = new Float32Array(times.length * 3);
    const hipHeightM = Math.max(0.85, Math.abs(options.isDeath ? 0.92 : 0.92));
    for (let i = 0; i < times.length; i++) {
      // Mixamo is in cm (~98cm hip height) -> scale delta gently into meters (~0.92m hip height)
      const dyM = THREE.MathUtils.clamp(((v[i * 3 + 1] - f0y) / 98) * hipHeightM, options.isDeath ? -0.78 : -0.16, 0.16);
      out[i * 3] = 0;
      out[i * 3 + 1] = hipsRestY + dyM;
      out[i * 3 + 2] = 0;
    }
    outTracks.push(new THREE.VectorKeyframeTrack('Hips.position', times, Array.from(out)));
  }

  // Upper body / spine / head from real Mixamo motion!
  mapEulerCurve('mixamorigSpine', 'Spine', 0.85, 0.85, 0.7, options.armHoldRifle ? 0.08 : 0);
  mapEulerCurve('mixamorigSpine1', 'Chest', 0.75, 0.75, 0.65);
  mapEulerCurve('mixamorigHead', 'Head', 0.8, 0.8, 0.65);

  if (options.isDeath) {
    mapEulerCurve('mixamorigHips', 'Hips', 1.0, 0.7, 0.7, -0.35);
    mapEulerCurve('mixamorigLeftArm', 'LeftUpperArm', 0.8, 0.5, 0.6, -0.4, 0, 0.5);
    mapEulerCurve('mixamorigRightArm', 'RightUpperArm', 0.8, 0.5, 0.6, -0.4, 0, -0.5);
  } else if (options.legDrive) {
    // True Mixamo thigh & knee stride phase extracted around absolute pitch angle!
    const buildLegStride = (mixamoBone: string, enemyBone: string, isKnee: boolean, flipSign: number) => {
      const tr = trMap.get(`${mixamoBone}.quaternion`);
      if (!tr || tr.values.length < 4) return;
      const times = tr.times.map((tm) => tm / speed);
      const v = tr.values;
      const e0 = new THREE.Euler();
      const q0 = new THREE.Quaternion();
      const angles: number[] = [];
      for (let i = 0; i < times.length; i++) {
        q0.set(v[i * 4], v[i * 4 + 1], v[i * 4 + 2], v[i * 4 + 3]);
        e0.setFromQuaternion(q0, 'XYZ');
        angles.push(e0.x);
      }
      const mean = angles.reduce((a, b) => a + b, 0) / Math.max(1, angles.length);
      const out = new Float32Array(times.length * 4);
      for (let i = 0; i < times.length; i++) {
        let rx = isKnee
          ? Math.max(0.05, Math.min(1.15, Math.abs(angles[i]) * 0.78))
          : THREE.MathUtils.clamp((angles[i] - mean) * 1.45 * flipSign, -0.82, 0.82);
        _e.set(rx, 0, 0, 'YXZ');
        _q.setFromEuler(_e);
        out[i * 4] = _q.x;
        out[i * 4 + 1] = _q.y;
        out[i * 4 + 2] = _q.z;
        out[i * 4 + 3] = _q.w;
      }
      outTracks.push(new THREE.QuaternionKeyframeTrack(`${enemyBone}.quaternion`, times, Array.from(out)));
    };
    buildLegStride('mixamorigLeftUpLeg', 'LeftUpperLeg', false, -1);
    buildLegStride('mixamorigRightUpLeg', 'RightUpperLeg', false, -1);
    buildLegStride('mixamorigLeftLeg', 'LeftLowerLeg', true, 1);
    buildLegStride('mixamorigRightLeg', 'RightLowerLeg', true, 1);

    if (options.armHoldRifle) {
      // Clean two-handed rifle hold aligned with Chest-attached horizontal weapon!
      mapEulerCurve('mixamorigRightArm', 'RightUpperArm', 0.25, 0.2, 0.2, -1.08, -0.18, -0.12);
      mapEulerCurve('mixamorigRightForeArm', 'RightLowerArm', 0.2, 0.1, 0.1, -0.52, 0.15, 0);
      mapEulerCurve('mixamorigLeftArm', 'LeftUpperArm', 0.25, 0.2, 0.2, -0.96, 0.48, 0.14);
      mapEulerCurve('mixamorigLeftForeArm', 'LeftLowerArm', 0.2, 0.1, 0.1, -0.56, -0.2, 0);
    } else {
      mapEulerCurve('mixamorigLeftArm', 'LeftUpperArm', 0.65, 0.25, 0.25, 0, 0, 0.14);
      mapEulerCurve('mixamorigRightArm', 'RightUpperArm', 0.65, 0.25, 0.25, 0, 0, -0.14);
    }
  } else if (options.useHitPitch) {
    mapEulerCurve('mixamorigSpine', 'Spine', 1.25, 0.9, 0.8, -0.24);
    mapEulerCurve('mixamorigHead', 'Head', 1.35, 1.0, 0.9, -0.28);
  } else if (options.armHoldRifle) {
    // Recoil / Firing using real rifle_fire.json spine & arm motion!
    mapEulerCurve('mixamorigRightArm', 'RightUpperArm', 0.6, 0.3, 0.2, -1.12, -0.18, -0.12);
    mapEulerCurve('mixamorigRightForeArm', 'RightLowerArm', 0.4, 0.2, 0.1, -0.48, 0.15, 0);
    mapEulerCurve('mixamorigLeftArm', 'LeftUpperArm', 0.6, 0.3, 0.2, -0.98, 0.48, 0.14);
    mapEulerCurve('mixamorigLeftForeArm', 'LeftLowerArm', 0.4, 0.2, 0.1, -0.54, -0.2, 0);
  } else {
    mapEulerCurve('mixamorigRightArm', 'RightUpperArm', 0.9, 0.65, 0.65);
    mapEulerCurve('mixamorigLeftArm', 'LeftUpperArm', 0.9, 0.65, 0.65);
  }

  if (outTracks.length === 0) return null;
  return new THREE.AnimationClip(clipName, dur, outTracks);
}

async function buildEnemyClipsFromMixamo(
  isRobot: boolean,
  hipsRestY: number,
  groundLocalY: number,
): Promise<Record<EnemyClipKey, THREE.AnimationClip>> {
  const base = buildEnemyRigClips(isRobot, hipsRestY, groundLocalY);
  if (isRobot) return base;

  const [walkRifle, walkUnarmed, fire, jabCross, capKick, block, dodge, hitHead, deathFront] =
    await Promise.all([
      fetchMixamoJson('walk_rifle'),
      fetchMixamoJson('walk_fwd_left'),
      fetchMixamoJson('rifle_fire'),
      fetchMixamoJson('jab_cross'),
      fetchMixamoJson('capoeira_kick'),
      fetchMixamoJson('center_block'),
      fetchMixamoJson('dodging'),
      fetchMixamoJson('hit_head'),
      fetchMixamoJson('death_front'),
    ]);

  if (walkRifle) {
    base.walk = buildClipFromMixamoJson('walk', walkRifle, hipsRestY, {
      legDrive: true,
      armHoldRifle: true,
      speedScale: 1.55,
    }) ?? base.walk;
  } else if (walkUnarmed) {
    base.walk = buildClipFromMixamoJson('walk', walkUnarmed, hipsRestY, {
      legDrive: true,
      armHoldRifle: true,
      speedScale: 1.05,
    }) ?? base.walk;
  }
  if (walkUnarmed) {
    base.run = buildClipFromMixamoJson('run', walkUnarmed, hipsRestY, {
      legDrive: true,
      armHoldRifle: true,
      speedScale: 1.55,
    }) ?? base.run;
  }
  if (fire) {
    base.fire = buildClipFromMixamoJson('fire', fire, hipsRestY, {
      armHoldRifle: true,
      speedScale: 1.45,
    }) ?? base.fire;
  }
  if (jabCross) {
    base.punch = buildClipFromMixamoJson('punch', jabCross, hipsRestY, {
      speedScale: 1.6,
    }) ?? base.punch;
  }
  if (capKick) {
    base.kick = buildClipFromMixamoJson('kick', capKick, hipsRestY, {
      legDrive: true,
      speedScale: 1.9,
    }) ?? base.kick;
  }
  if (block) {
    base.block = buildClipFromMixamoJson('block', block, hipsRestY, {
      speedScale: 1.2,
    }) ?? base.block;
  }
  if (dodge) {
    base.dodge = buildClipFromMixamoJson('dodge', dodge, hipsRestY, {
      legDrive: true,
      speedScale: 1.6,
    }) ?? base.dodge;
  }
  if (hitHead) {
    base.hit = buildClipFromMixamoJson('hit', hitHead, hipsRestY, {
      useHitPitch: true,
      speedScale: 1.25,
    }) ?? base.hit;
  }
  if (deathFront) {
    // Blend real Mixamo spine/head snap with reliable grounded fall!
    const mxDeath = buildClipFromMixamoJson('death', deathFront, hipsRestY, {
      isDeath: true,
      speedScale: 1.5,
    });
    if (mxDeath) base.death = mxDeath;
  }

  return base;
}

export class EnemyManager {
  public readonly enemies: EnemyInstance[] = [];
  private readonly scene: THREE.Scene;
  private readonly loader = new GLTFLoader();
  private readonly cache = new Map<EnemyArchetypeId, CachedTemplate>();
  private readonly weaponCache = new Map<string, THREE.Group>();
  private nextId = 1;
  private loadingCount = 0;

  // Callbacks to talk safely to ShooterSceneManager
  private readonly onEnemyShoot?: (from: THREE.Vector3, to: THREE.Vector3, damage: number, isRobot: boolean) => void;
  private readonly onEnemyMeleeHit?: (damage: number, enemyPos: THREE.Vector3) => void;
  private readonly onEnemyDefeated?: (enemy: EnemyInstance) => void;

  constructor(
    scene: THREE.Scene,
    callbacks: {
      onEnemyShoot?: (from: THREE.Vector3, to: THREE.Vector3, damage: number, isRobot: boolean) => void;
      onEnemyMeleeHit?: (damage: number, enemyPos: THREE.Vector3) => void;
      onEnemyDefeated?: (enemy: EnemyInstance) => void;
    } = {},
  ) {
    this.scene = scene;
    this.onEnemyShoot = callbacks.onEnemyShoot;
    this.onEnemyMeleeHit = callbacks.onEnemyMeleeHit;
    this.onEnemyDefeated = callbacks.onEnemyDefeated;
  }

  public get isLoading(): boolean {
    return this.loadingCount > 0;
  }

  public get aliveCount(): number {
    return this.enemies.filter((e) => e.alive).length;
  }

  private async loadWeaponPrototype(url: string): Promise<THREE.Group | null> {
    if (this.weaponCache.has(url)) return this.weaponCache.get(url)!;
    try {
      const gltf = await this.loader.loadAsync(url);
      const grp = gltf.scene;
      const isMobile =
        typeof window !== 'undefined' &&
        ((window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
          navigator.maxTouchPoints > 0 ||
          window.innerWidth <= 920);
      grp.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.castShadow = !isMobile;
          m.receiveShadow = !isMobile;
        }
      });
      // Normalize weapon length to ~0.78m for enemy rifle prop
      grp.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(grp);
      const sz = new THREE.Vector3();
      box.getSize(sz);
      const maxDim = Math.max(0.01, sz.x, sz.y, sz.z);
      grp.scale.setScalar(0.78 / maxDim);
      this.weaponCache.set(url, grp);
      return grp;
    } catch {
      return null;
    }
  }

  private async loadTemplate(id: EnemyArchetypeId): Promise<CachedTemplate | null> {
    if (this.cache.has(id)) return this.cache.get(id)!;
    const spec = ENEMY_ARCHETYPES[id];
    this.loadingCount += 1;
    try {
      const gltf = await this.loader.loadAsync(spec.glbUrl);
      const raw = gltf.scene;
      raw.updateMatrixWorld(true);

      // Uniformly scale every soldier/robot to realistic ~1.84m combat height, feet on y = 0
      const box = new THREE.Box3().setFromObject(raw);
      const sz = new THREE.Vector3();
      box.getSize(sz);
      const targetH = spec.isRobot ? 1.92 : id === 'space_marine' ? 1.94 : 1.82;
      const scale = targetH / Math.max(0.01, sz.y);
      raw.scale.setScalar(scale);
      raw.updateMatrixWorld(true);

      const sBox = new THREE.Box3().setFromObject(raw);
      const center = new THREE.Vector3();
      sBox.getCenter(center);
      raw.position.x -= center.x;
      raw.position.z -= center.z;
      raw.position.y -= sBox.min.y;
      raw.updateMatrixWorld(true);

      raw.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.castShadow = true;
          m.receiveShadow = true;
          m.frustumCulled = false;
        }
      });

      // Reuse the project's existing auto-rigger to safely skin the static GLB mesh!
      const rigged = autoRigCharacterModel(raw);
      const innerModel = rigged ? rigged.skinnedGroup : raw;

      // GROUND FIX: autoRigCharacterModel rebuilds the SkinnedMesh in raw local space
      // where all 5 enemy GLBs have min.y ≈ -0.95m (waist at origin!). Wrap and lift so
      // boot soles sit DEAD FLUSH on y = 0.000m (zero waist-deep sinking!!).
      const prototype = new THREE.Group();
      prototype.name = `EnemyGrounded_${id}`;
      innerModel.updateMatrixWorld(true);
      const gBox = new THREE.Box3().setFromObject(innerModel);
      const gCtr = new THREE.Vector3();
      gBox.getCenter(gCtr);
      innerModel.position.set(-gCtr.x, -gBox.min.y, -gCtr.z);
      prototype.add(innerModel);
      prototype.updateMatrixWorld(true);

      // Read ACTUAL Hips rest height and ground elevation in innerModel space
      const hipsBone = innerModel.getObjectByName('Hips');
      const hipsRestY = hipsBone ? hipsBone.position.y : 0.0;
      const groundLocalY = -gBox.min.y;

      // Retarget USER'S REAL IMPORTED Mixamo JSON animations onto human enemy soldiers!
      const clips = await buildEnemyClipsFromMixamo(spec.isRobot, hipsRestY, groundLocalY);
      const tpl: CachedTemplate = { prototype, clips };
      this.cache.set(id, tpl);
      return tpl;
    } catch {
      return null;
    } finally {
      this.loadingCount -= 1;
    }
  }

  public async spawnEnemy(
    archetype: EnemyArchetypeId,
    pos: THREE.Vector3,
    role?: EnemyCombatRole,
    opts?: {
      isBoss?: boolean;
      bossNameAr?: string;
      bossHp?: number;
      tactic?: 'cover' | 'flank' | 'suppress' | 'rush';
    },
  ): Promise<EnemyInstance | null> {
    const spec = ENEMY_ARCHETYPES[archetype];
    const tpl = await this.loadTemplate(archetype);
    if (!tpl) return null;

    const finalRole: EnemyCombatRole = role ?? spec.defaultRole;
    const isBoss = Boolean(opts?.isBoss);
    const group = new THREE.Group();
    group.position.set(pos.x, 0, pos.z);
    if (isBoss) {
      group.scale.setScalar(1.28);
    }

    // Clone rigged hierarchy safely via SkeletonUtils (shared geometry, independent skeleton!)
    const modelRoot = SkeletonUtils.clone(tpl.prototype);
    const materials: THREE.MeshStandardMaterial[] = [];
    const isMobile =
      typeof window !== 'undefined' &&
      ((window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
        navigator.maxTouchPoints > 0 ||
        window.innerWidth <= 920);
    modelRoot.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.material) {
        const clonedMat = (m.material as THREE.MeshStandardMaterial).clone();
        m.material = clonedMat;
        m.castShadow = !isMobile;
        m.receiveShadow = !isMobile;
        m.frustumCulled = false;
        materials.push(clonedMat);
      }
    });
    group.add(modelRoot);

    // Lightweight ground contact shadow disc (instant visual grounding at near-zero GPU cost!)
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.46, 12),
      new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      }),
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.012;
    group.add(shadowDisc);

    // Attach real metallic weapon prop onto Chest pointing horizontally straight forward (+Z)!
    // (smg.glb, assault_rifle.glb, sniper.glb, bullpup.glb all have barrel along +X -> ry = -PI/2 maps +X to +Z!)
    if (finalRole === 'armed') {
      const wProto = await this.loadWeaponPrototype(spec.weaponUrl);
      if (wProto) {
        const prop = wProto.clone(true);
        const chest = modelRoot.getObjectByName('Chest') ?? modelRoot;
        const wPivot = new THREE.Group();
        wPivot.name = 'EnemyWeaponSocket';
        wPivot.position.set(-0.18, 0.04, 0.28);
        prop.rotation.set(0, -Math.PI / 2, 0);
        wPivot.add(prop);
        chest.add(wPivot);
      }
    }

    // Floating crisp health bar above enemy head
    const hbGroup = new THREE.Group();
    hbGroup.position.set(0, spec.isRobot ? 2.28 : 2.16, 0);
    const bgGeo = new THREE.PlaneGeometry(0.92, 0.11);
    const bgMat = new THREE.MeshBasicMaterial({ color: 0x0b0f17, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    const bgMesh = new THREE.Mesh(bgGeo, bgMat);
    hbGroup.add(bgMesh);

    const fillGeo = new THREE.PlaneGeometry(0.86, 0.068);
    fillGeo.translate(0.43, 0, 0); // scale X from left edge
    const fillMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide });
    const fillMesh = new THREE.Mesh(fillGeo, fillMat);
    fillMesh.position.set(-0.43, 0, 0.005);
    hbGroup.add(fillMesh);
    group.add(hbGroup);

    const mixer = new THREE.AnimationMixer(modelRoot);
    const actions: Partial<Record<EnemyClipKey, THREE.AnimationAction>> = {};
    (Object.keys(tpl.clips) as EnemyClipKey[]).forEach((k) => {
      const a = mixer.clipAction(tpl.clips[k]);
      const oneShot = k === 'fire' || k === 'reload' || k === 'punch' || k === 'kick' || k === 'dodge' || k === 'hit' || k === 'death';
      a.loop = oneShot ? THREE.LoopOnce : THREE.LoopRepeat;
      a.clampWhenFinished = oneShot;
      actions[k] = a;
    });

    actions.idle?.play();

    this.scene.add(group);

    // Hide tiny overhead bar for bosses (they get a dedicated cinematic Boss Health Bar!)
    if (isBoss) {
      hbGroup.visible = false;
      materials.forEach((m) => {
        m.emissive.setHex(0x881337);
        m.emissiveIntensity = 0.22;
      });
    }

    const maxHp = opts?.bossHp ?? spec.maxHealth;

    const enemy: EnemyInstance = {
      id: this.nextId++,
      archetype,
      role: finalRole,
      spec,
      group,
      modelRoot,
      mixer,
      actions,
      currentClip: 'idle',
      healthBarFill: fillMesh,
      healthBarGroup: hbGroup,
      health: maxHp,
      maxHealth: maxHp,
      ammo: isBoss ? Math.max(spec.magSize, 26) : spec.magSize,
      state: 'idle',
      stateTimer: 1.0 + Math.random() * 1.2,
      attackCooldown: 0.55 + Math.random() * 0.75,
      staggerTimer: 0,
      hitFlashTimer: 0,
      patrolAnchor: pos.clone(),
      patrolTarget: pos.clone(),
      velX: 0,
      velZ: 0,
      yaw: 0,
      alive: true,
      meleeStep: 0,
      comboUsed: 0,
      materials,
      deathCleanupTimer: 0,
      tactic: opts?.tactic ?? (finalRole === 'melee' ? 'rush' : 'cover'),
      isBoss,
      bossNameAr: opts?.bossNameAr,
      alerted: isBoss,
      assignedCover: null,
      inCover: false,
      coverRepickTimer: Math.random() * 1.2,
    };

    this.enemies.push(enemy);
    return enemy;
  }

  public getActiveBoss(): { nameAr: string; health: number; maxHealth: number } | null {
    const boss = this.enemies.find((e) => e.alive && e.isBoss);
    if (!boss) return null;
    return {
      nameAr: boss.bossNameAr ?? boss.spec.ar,
      health: boss.health,
      maxHealth: boss.maxHealth,
    };
  }

  /** Alerts enemies inside hearing radius when player fires or triggers an explosion */
  public alertNearby(origin: THREE.Vector3, radius = 18): void {
    for (const e of this.enemies) {
      if (!e.alive || e.alerted) continue;
      if (e.group.position.distanceTo(origin) <= radius) {
        e.alerted = true;
      }
    }
  }

  public getStealthState(): 'hidden' | 'alert' | 'combat' {
    const alive = this.enemies.filter((e) => e.alive);
    if (alive.length === 0) return 'hidden';
    if (alive.some((e) => e.alerted)) return 'combat';
    if (alive.some((e) => e.state === 'patrol')) return 'alert';
    return 'hidden';
  }

  public async spawnWaveDefault(spawnPoints?: THREE.Vector3[]): Promise<void> {
    this.clearAll();
    const fallback: Array<[EnemyArchetypeId, number, number, EnemyCombatRole]> = [
      ['swat', -6.5, 9.5, 'armed'],
      ['riot', 2.5, 6.2, 'melee'],
      ['robot', 7.2, 10.2, 'armed'],
      ['sniper', -1.8, 12.2, 'armed'],
    ];
    const roles: Array<[EnemyArchetypeId, EnemyCombatRole]> = [
      ['swat', 'armed'],
      ['riot', 'melee'],
      ['robot', 'armed'],
      ['sniper', 'armed'],
    ];
    await Promise.all(
      fallback.map(([id, fx, fz, role], idx) => {
        const sp = spawnPoints && spawnPoints[idx] ? spawnPoints[idx] : new THREE.Vector3(fx, 0, fz);
        const [rId, rMode] = roles[idx] ?? [id, role];
        return this.spawnEnemy(rId, new THREE.Vector3(sp.x, 0, sp.z), rMode);
      }),
    );
  }

  public clearAll(): void {
    this.enemies.forEach((e) => {
      e.mixer.stopAllAction();
      e.materials.forEach((m) => m.dispose());
      this.scene.remove(e.group);
    });
    this.enemies.length = 0;
  }

  private playClip(e: EnemyInstance, key: EnemyClipKey, fade = 0.14): void {
    if (e.currentClip === key) return;
    const prev = e.actions[e.currentClip];
    const next = e.actions[key];
    if (!next) return;
    next.reset().fadeIn(fade).play();
    prev?.fadeOut(fade);
    e.currentClip = key;
  }

  public damageEnemy(enemy: EnemyInstance, amount: number, knockbackDir?: THREE.Vector3, knockback = 2.5): boolean {
    if (!enemy.alive) return false;
    enemy.health = Math.max(0, enemy.health - amount);
    enemy.hitFlashTimer = 0.14;
    if (knockbackDir) {
      enemy.velX += knockbackDir.x * knockback;
      enemy.velZ += knockbackDir.z * knockback;
    }

    const ratio = enemy.health / Math.max(1, enemy.maxHealth);
    enemy.healthBarFill.scale.x = Math.max(0.001, ratio);
    const mat = enemy.healthBarFill.material as THREE.MeshBasicMaterial;
    mat.color.setHex(ratio > 0.5 ? 0x22c55e : ratio > 0.25 ? 0xf59e0b : 0xef4444);

    if (enemy.health <= 0) {
      enemy.alive = false;
      enemy.state = 'dead';
      enemy.healthBarGroup.visible = false;
      enemy.deathCleanupTimer = 5.5;
      this.playClip(enemy, 'death', 0.1);
      this.onEnemyDefeated?.(enemy);
      return true;
    }

    // Brief hit reaction stagger & immediately alert enemy on taking damage!
    enemy.alerted = true;
    enemy.state = 'hit';
    enemy.staggerTimer = 0.36;
    this.playClip(enemy, 'hit', 0.06);
    return false;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    cameraPos: THREE.Vector3,
    colliders: THREE.Box3[] = [],
    arenaRadius = 18.2,
    coverNodes: CoverNode[] = [],
    playerCrouching = false,
  ): void {
    // Limit simultaneous active attackers so enemies NEVER dogpile at the exact same instant
    const MAX_ATTACKERS = 2;
    let activeAttackers = this.enemies.filter(
      (e) => e.alive && (e.state === 'fire' || e.state === 'aim' || e.state === 'melee_attack'),
    ).length;

    const pushOutOfColliders = (pos: THREE.Vector3, pad = 0.48) => {
      for (const box of colliders) {
        if (
          pos.x > box.min.x - pad &&
          pos.x < box.max.x + pad &&
          pos.z > box.min.z - pad &&
          pos.z < box.max.z + pad
        ) {
          const dMinX = Math.abs(pos.x - (box.min.x - pad));
          const dMaxX = Math.abs(box.max.x + pad - pos.x);
          const dMinZ = Math.abs(pos.z - (box.min.z - pad));
          const dMaxZ = Math.abs(box.max.z + pad - pos.z);
          const m = Math.min(dMinX, dMaxX, dMinZ, dMaxZ);
          if (m === dMinX) pos.x = box.min.x - pad;
          else if (m === dMaxX) pos.x = box.max.x + pad;
          else if (m === dMinZ) pos.z = box.min.z - pad;
          else pos.z = box.max.z + pad;
        }
      }
    };

    const enforceSeparation = (e: EnemyInstance) => {
      // 1) Hard enemy-vs-player minimum stopping radius (prevents Riot Shield & soldiers clipping into hero!)
      const minPlayerSep = e.role === 'melee' ? 2.15 : 2.55;
      const px = e.group.position.x - playerPos.x;
      const pz = e.group.position.z - playerPos.z;
      const pDist = Math.hypot(px, pz);
      if (pDist < minPlayerSep) {
        const pushX = pDist > 0.001 ? px / pDist : Math.sin(e.id * 1.7);
        const pushZ = pDist > 0.001 ? pz / pDist : Math.cos(e.id * 1.7);
        e.group.position.x = playerPos.x + pushX * minPlayerSep;
        e.group.position.z = playerPos.z + pushZ * minPlayerSep;
      }

      // 1b) Keep armored enemies out of the immediate camera-lens-to-player foreground silhouette
      const cpx = cameraPos.x - playerPos.x;
      const cpz = cameraPos.z - playerPos.z;
      const cpLen = Math.hypot(cpx, cpz);
      if (cpLen > 0.5) {
        const cnx = cpx / cpLen;
        const cnz = cpz / cpLen;
        const epX = e.group.position.x - playerPos.x;
        const epZ = e.group.position.z - playerPos.z;
        const alongCam = epX * cnx + epZ * cnz;
        const sideCam = -epX * cnz + epZ * cnx;
        if (alongCam > 0.6 && alongCam < cpLen + 0.5 && Math.abs(sideCam) < 1.1) {
          const pushSide = sideCam >= 0 ? 1 : -1;
          e.group.position.x += -cnz * pushSide * 0.14;
          e.group.position.z += cnx * pushSide * 0.14;
        }
      }

      // 2) Enemy-vs-enemy radial separation so squads never stack into one mesh
      const minEnemySep = 1.25;
      for (const other of this.enemies) {
        if (!other.alive || other.id === e.id) continue;
        const ox = e.group.position.x - other.group.position.x;
        const oz = e.group.position.z - other.group.position.z;
        const oDist = Math.hypot(ox, oz);
        if (oDist > 0.001 && oDist < minEnemySep) {
          const half = (minEnemySep - oDist) * 0.5;
          const sx = ox / oDist;
          const sz = oz / oDist;
          e.group.position.x += sx * half;
          e.group.position.z += sz * half;
          other.group.position.x -= sx * half;
          other.group.position.z -= sz * half;
        }
      }

      pushOutOfColliders(e.group.position);
      const maxR = Math.max(8, arenaRadius - 1.2);
      const rSq = e.group.position.x * e.group.position.x + e.group.position.z * e.group.position.z;
      if (rSq > maxR * maxR) {
        const len = Math.sqrt(rSq);
        e.group.position.x = (e.group.position.x / len) * maxR;
        e.group.position.z = (e.group.position.z / len) * maxR;
      }
    };

    for (const e of this.enemies) {
      e.mixer.update(dt);

      if (!e.alive) {
        e.deathCleanupTimer -= dt;
        // Gently keep dead enemy flat on floor
        e.group.position.x += e.velX * dt;
        e.group.position.z += e.velZ * dt;
        e.velX = THREE.MathUtils.damp(e.velX, 0, 8, dt);
        e.velZ = THREE.MathUtils.damp(e.velZ, 0, 8, dt);
        continue;
      }

      // Face floating health bar toward camera and pulse gently right after taking damage
      e.healthBarGroup.lookAt(cameraPos);
      const hbScale = e.hitFlashTimer > 0 ? 1.12 : 1.0;
      e.healthBarGroup.scale.set(
        THREE.MathUtils.damp(e.healthBarGroup.scale.x, hbScale, 16, dt),
        THREE.MathUtils.damp(e.healthBarGroup.scale.y, hbScale, 16, dt),
        1,
      );

      // Flash feedback on damage (restores boss crimson rim when flash fades)
      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer -= dt;
        const em = e.hitFlashTimer > 0 ? 0xff4422 : e.isBoss ? 0x881337 : 0x000000;
        const ei = e.hitFlashTimer > 0 ? 0.55 : e.isBoss ? 0.22 : 0;
        e.materials.forEach((m) => {
          m.emissive.setHex(em);
          m.emissiveIntensity = ei;
        });
      }

      if (e.attackCooldown > 0) e.attackCooldown -= dt;

      // Apply knockback decay
      e.group.position.x += e.velX * dt;
      e.group.position.z += e.velZ * dt;
      e.velX = THREE.MathUtils.damp(e.velX, 0, 9, dt);
      e.velZ = THREE.MathUtils.damp(e.velZ, 0, 9, dt);

      // Always keep clear of walls AND player/other enemies (even while staggered!)
      enforceSeparation(e);

      if (e.state === 'hit') {
        e.staggerTimer -= dt;
        if (e.staggerTimer <= 0) {
          e.state = 'chase';
        }
        continue;
      }

      const dx = playerPos.x - e.group.position.x;
      const dz = playerPos.z - e.group.position.z;
      const dist = Math.hypot(dx, dz);
      const targetYaw = Math.atan2(dx, dz);

      const rotateToward = (yawTarget: number, speed = 7) => {
        let diff = yawTarget - e.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        e.yaw += diff * Math.min(1, dt * speed);
        e.group.rotation.y = e.yaw;
      };

      const moveAlong = (nx: number, nz: number, speed: number) => {
        e.group.position.x += nx * speed * dt;
        e.group.position.z += nz * speed * dt;
      };

      // --- Stealth / Vision Cone Detection (crouching reduces detection range cleanly!) ---
      const effectiveDetect = e.alerted
        ? e.spec.detectRange * 1.4
        : playerCrouching
          ? e.spec.detectRange * 0.52
          : e.spec.detectRange;
      if (!e.alerted && dist <= effectiveDetect) {
        const fwdX = Math.sin(e.yaw);
        const fwdZ = Math.cos(e.yaw);
        const dirToPlayerDot = (dx / Math.max(0.01, dist)) * fwdX + (dz / Math.max(0.01, dist)) * fwdZ;
        if (dist < (playerCrouching ? 4.5 : 8.5) || dirToPlayerDot > 0.25) {
          _eyeFrom.set(e.group.position.x, 1.4, e.group.position.z);
          _eyeTo.set(playerPos.x, playerCrouching ? 0.95 : 1.25, playerPos.z);
          if (hasLineOfSight(_eyeFrom, _eyeTo, colliders)) {
            e.alerted = true;
          }
        }
      }

      if (!e.alerted || dist > effectiveDetect) {
        e.stateTimer -= dt;
        e.inCover = false;
        if (e.state === 'idle' || e.stateTimer <= 0) {
          if (Math.random() < 0.5) {
            e.state = 'idle';
            e.stateTimer = 1.6 + Math.random() * 1.6;
            this.playClip(e, 'idle');
          } else {
            e.state = 'patrol';
            e.stateTimer = 2.0 + Math.random() * 2.0;
            const ang = Math.random() * Math.PI * 2;
            const rad = 1.8 + Math.random() * 2.4;
            e.patrolTarget.set(
              e.patrolAnchor.x + Math.cos(ang) * rad,
              0,
              e.patrolAnchor.z + Math.sin(ang) * rad,
            );
          }
        }
        if (e.state === 'patrol') {
          const px = e.patrolTarget.x - e.group.position.x;
          const pz = e.patrolTarget.z - e.group.position.z;
          const pDist = Math.hypot(px, pz);
          if (pDist > 0.35) {
            rotateToward(Math.atan2(px, pz), 5);
            moveAlong(px / pDist, pz / pDist, e.spec.moveSpeed * 0.45);
            this.playClip(e, 'walk');
          } else {
            e.state = 'idle';
            this.playClip(e, 'idle');
          }
        }
        enforceSeparation(e);
        continue;
      }

      // --- Combat AI ---
      const nx = dist > 0.01 ? dx / dist : 0;
      const nz = dist > 0.01 ? dz / dist : 1;
      rotateToward(targetYaw, 8.5);
      e.coverRepickTimer -= dt;

      if (e.role === 'armed') {
        // Dynamic Close-Combat Switch: armed soldier throws punch/kick when player rushes in!
        if (dist < 2.65 && e.attackCooldown <= 0 && activeAttackers < MAX_ATTACKERS) {
          activeAttackers += 1;
          e.state = 'melee_attack';
          e.inCover = false;
          e.meleeStep = (e.meleeStep + 1) % 2;
          this.playClip(e, e.meleeStep === 0 ? 'punch' : 'kick', 0.07);
          e.attackCooldown = 1.05;
          this.onEnemyMeleeHit?.(Math.max(8, e.spec.damage), e.group.position.clone());
          enforceSeparation(e);
          continue;
        }

        if (e.state === 'reload') {
          e.stateTimer -= dt;
          // Duck lower visually behind cover while reloading
          e.modelRoot.position.y = THREE.MathUtils.damp(e.modelRoot.position.y, e.inCover ? -0.28 : 0, 10, dt);
          if (e.stateTimer <= 0) {
            e.ammo = e.spec.magSize;
            e.state = 'aim';
            e.stateTimer = 0.5;
          }
          enforceSeparation(e);
          continue;
        }
        e.modelRoot.position.y = THREE.MathUtils.damp(e.modelRoot.position.y, 0, 10, dt);

        if (e.ammo <= 0) {
          e.state = 'reload';
          e.stateTimer = 1.45;
          this.playClip(e, 'reload', 0.12);
          enforceSeparation(e);
          continue;
        }

        // Intelligent Cover-Seeking for 'cover' & low-HP armed soldiers
        const wantsCover =
          !e.isBoss &&
          coverNodes.length > 0 &&
          (e.tactic === 'cover' || e.health < e.maxHealth * 0.45);
        if (wantsCover && (!e.assignedCover || e.coverRepickTimer <= 0)) {
          e.assignedCover = findEnemyCoverNode(coverNodes, e.group.position, playerPos, 11.5);
          e.coverRepickTimer = 4.2 + Math.random() * 2.5;
        }

        _eyeFrom.set(e.group.position.x, 1.4, e.group.position.z);
        _eyeTo.set(playerPos.x, playerCrouching ? 0.95 : 1.25, playerPos.z);
        const canSeePlayer = hasLineOfSight(_eyeFrom, _eyeTo, colliders);

        if (wantsCover && e.assignedCover) {
          const cx = e.assignedCover.position.x - e.group.position.x;
          const cz = e.assignedCover.position.z - e.group.position.z;
          const cDist = Math.hypot(cx, cz);
          if (cDist > 0.72) {
            e.inCover = false;
            moveAlong(cx / cDist, cz / cDist, e.spec.moveSpeed * 1.15);
            this.playClip(e, 'run');
            enforceSeparation(e);
            continue;
          }
          e.inCover = true;
        } else {
          e.inCover = false;
        }

        const safeStopDist = e.archetype === 'sniper' ? 7.5 : 5.2;
        if (!canSeePlayer && !e.inCover) {
          // Strafe sideways around obstacle until line-of-sight clears!
          const sideSign = e.id % 2 === 0 ? 1 : -1;
          const advanceBias = dist > safeStopDist ? 0.3 : -0.25;
          moveAlong(-nz * sideSign * 0.8 + nx * advanceBias, nx * sideSign * 0.8 + nz * advanceBias, e.spec.moveSpeed * 0.88);
          this.playClip(e, 'strafe');
        } else if (e.tactic === 'flank' && dist > safeStopDist && dist < 16.5 && activeAttackers >= 1) {
          // Active flanking maneuver curving diagonally around player's cover!
          const sideSign = e.id % 2 === 0 ? 1 : -1;
          moveAlong(-nz * sideSign * 0.72 + nx * 0.45, nx * sideSign * 0.72 + nz * 0.45, e.spec.moveSpeed * 1.05);
          this.playClip(e, 'run');
          if (e.attackCooldown <= 0 && activeAttackers < MAX_ATTACKERS + 1) {
            activeAttackers += 1;
            e.attackCooldown = e.spec.fireInterval * 1.15;
            _spreadVec.set((Math.random() - 0.5) * 0.8, 0, (Math.random() - 0.5) * 0.8);
            _shotTo.copy(_eyeTo).add(_spreadVec);
            this.onEnemyShoot?.(_eyeFrom.clone(), _shotTo.clone(), e.spec.damage, e.spec.isRobot);
          }
        } else if (!e.inCover && dist > e.spec.preferredRange + 2.0) {
          // Advance toward shooting range
          e.state = 'chase';
          const spd = dist > e.spec.preferredRange + 6 ? e.spec.moveSpeed * 1.3 : e.spec.moveSpeed;
          moveAlong(nx, nz, spd);
          this.playClip(e, dist > e.spec.preferredRange + 6 ? 'run' : 'walk');
        } else if (!e.inCover && dist < safeStopDist) {
          // Backpedal firmly to maintain safe firing distance
          moveAlong(-nx, -nz, e.spec.moveSpeed * 0.82);
          this.playClip(e, 'strafe');
        } else {
          // Hold firing stance (or peek out from cover!) while obeying attack token limiter
          const isSuppress = e.tactic === 'suppress' || e.isBoss;
          const cap = isSuppress ? MAX_ATTACKERS + 1 : MAX_ATTACKERS;
          if (e.attackCooldown <= 0 && activeAttackers < cap) {
            activeAttackers += 1;
            e.state = 'fire';
            e.ammo -= 1;
            e.attackCooldown =
              e.spec.fireInterval *
              (isSuppress ? 0.68 : 0.9) *
              (0.9 + Math.random() * 0.3);
            this.playClip(e, 'fire', 0.06);
            const spreadAmt = isSuppress ? e.spec.spread * 1.25 : e.spec.spread;
            _spreadVec.set(
              (Math.random() - 0.5) * spreadAmt,
              (Math.random() - 0.5) * (spreadAmt * 0.5),
              (Math.random() - 0.5) * spreadAmt,
            );
            _shotTo.copy(_eyeTo).add(_spreadVec);
            this.onEnemyShoot?.(_eyeFrom.clone(), _shotTo.clone(), e.spec.damage, e.spec.isRobot);
          } else {
            e.state = 'aim';
            // Subtle cover crouch / peek sway
            if (e.inCover) {
              e.modelRoot.position.y = THREE.MathUtils.damp(e.modelRoot.position.y, -0.22, 10, dt);
            } else if (e.tactic === 'cover') {
              const sway = Math.sin(performance.now() * 0.0018 + e.id) > 0 ? 1 : -1;
              moveAlong(-nz * sway * 0.28, nx * sway * 0.28, e.spec.moveSpeed * 0.32);
            }
            this.playClip(e, 'aim');
          }
        }
      } else {
        // --- Melee Enemy AI (Riot Shield: strict Stopping Distance >= 2.15m!) ---
        if (e.state === 'block' || e.state === 'dodge') {
          e.stateTimer -= dt;
          if (e.state === 'dodge') {
            moveAlong(-nz, nx, e.spec.moveSpeed * 1.35);
          }
          if (e.stateTimer <= 0) {
            e.state = 'chase';
          }
          enforceSeparation(e);
          continue;
        }

        const meleeStopDist = Math.max(2.3, e.spec.preferredRange);
        const meleeTooCloseDist = 2.08;
        if (dist > meleeStopDist + 0.35) {
          e.state = 'chase';
          const spd = dist > 6.5 ? e.spec.moveSpeed * 1.28 : e.spec.moveSpeed;
          moveAlong(nx, nz, spd);
          this.playClip(e, dist > 6.5 ? 'run' : 'walk');
        } else if (dist < meleeTooCloseDist) {
          // Step back smoothly out of player's personal space instead of sticking/clipping!
          moveAlong(-nx, -nz, e.spec.moveSpeed * 0.72);
          this.playClip(e, 'strafe');
        } else if (e.attackCooldown <= 0 && activeAttackers < MAX_ATTACKERS) {
          // Occasional tactical block or dodge instead of robotic spam
          if (e.comboUsed >= 2 && Math.random() < 0.45) {
            e.comboUsed = 0;
            e.state = Math.random() < 0.55 ? 'block' : 'dodge';
            e.stateTimer = 0.55;
            this.playClip(e, e.state === 'block' ? 'block' : 'dodge', 0.08);
            enforceSeparation(e);
            continue;
          }
          activeAttackers += 1;
          e.state = 'melee_attack';
          e.comboUsed += 1;
          e.meleeStep = (e.meleeStep + 1 + Math.floor(Math.random() * 2)) % 2;
          const strikeClip: EnemyClipKey = e.meleeStep === 0 ? 'punch' : 'kick';
          this.playClip(e, strikeClip, 0.08);
          e.attackCooldown = e.spec.fireInterval * (0.95 + Math.random() * 0.45);
          this.onEnemyMeleeHit?.(e.spec.damage, e.group.position.clone());
        } else {
          // Gentle circling strafe while waiting for attack token
          const sideSign = e.id % 2 === 0 ? 1 : -1;
          moveAlong(-nz * sideSign * 0.35, nx * sideSign * 0.35, e.spec.moveSpeed * 0.38);
          this.playClip(e, 'idle');
        }
      }

      // Final unconditional separation guard after every AI movement step
      enforceSeparation(e);
    }
  }

  public dispose(): void {
    this.clearAll();
    this.cache.clear();
    this.weaponCache.clear();
  }
}
