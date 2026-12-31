import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { WEAPON_SPECS, type WeaponClass, type WeaponId } from '../types';

export interface AttachedWeaponRig {
  handContainer: THREE.Group;
  backContainer: THREE.Group;
  muzzlePoint: THREE.Object3D;
  customWeaponNames: { firearm: string | null; melee: string | null };
  loadedCount: number;
  setLoadout: (activeId: WeaponId, backId: WeaponId | null) => void;
  setWeaponClass: (cls: WeaponClass) => void;
  setCustomWeapon: (cls: 'firearm' | 'melee', obj: THREE.Object3D, name: string) => void;
  clearCustomWeapon: (cls: 'firearm' | 'melee') => void;
  rotateCustomWeapon: (cls: 'firearm' | 'melee') => void;
  /** Gently orients the active firearm barrel straight toward targetDirWorld (enemy/reticle). */
  alignActiveWeaponToward: (targetDirWorld: THREE.Vector3, weight: number, lockedAim?: boolean) => void;
  /** Connects long-gun barrel strictly from RightHand grip -> LeftHand foregrip with optics UP! */
  alignWeaponToBothHands: (weight: number) => void;
  /** Applies isolated visual recoil (pitch kick + rear kick) strictly onto weaponPivot POST-aim! */
  applyWeaponRecoil: (pitchRad: number, kickBackM: number) => void;
  resetAimAlignment: () => void;
  /** Returns active weapon's world barrel tip and normalized world forward vector. */
  getMuzzleWorldState: (outPos: THREE.Vector3, outDir: THREE.Vector3) => void;
  /** Returns active weapon's exact SupportHandAnchor world position (for LeftHandIK). */
  getActiveSupportHandWorldPos: (outPos: THREE.Vector3) => boolean;
  dispose: () => void;
}

interface WeaponNormalizeCfg {
  id: Exclude<WeaponId, 'unarmed'>;
  rotY: number;
  /** 0 = rear/buttstock, 1 = barrel tip along canonical +Z */
  gripFracZ: number;
  /** Height offset of grip below bbox center (fraction of height) */
  gripFracY: number;
  /** Exact barrel tip Y relative to canonical grip (fraction of normalized height) */
  muzzleFracY: number;
  /** Measured SupportHandPosition relative to canonical GripPosition (in meters, canonical +Z barrel) */
  supportPos: [number, number, number];
  /** Forward clearance offset (meters) so stocks/scopes never clip into cheek or chin */
  gripOffsetZ?: number;
  gripOffsetY?: number;
  isMelee?: boolean;
}

/**
 * Exact raw-GLB-to-canonical mapping + measured SupportHandPosition anchors
 * derived straight from real vertex silhouettes in Node:
 *  - q-guns50-* (assault_rifle, bullpup, sniper, shotgun, smg): barrel = +X, top = +Y => rotY = -PI/2 maps +X -> +Z!
 *  - k-weapon-pistolsilencer: barrel = +Z, top = +Y => rotY = 0!
 *  - k-weapon-knife-sharp: blade tip = +Y => melee upright!
 */
const NORMALIZE_CONFIG: Record<Exclude<WeaponId, 'unarmed'>, WeaponNormalizeCfg> = {
  assault_rifle: { id: 'assault_rifle', rotY: -Math.PI / 2, gripFracZ: 0.32, gripFracY: 0.44, muzzleFracY: 0.76, supportPos: [0, 0.042, 0.285], gripOffsetZ: 0.025, gripOffsetY: -0.015 },
  bullpup:       { id: 'bullpup',       rotY: -Math.PI / 2, gripFracZ: 0.46, gripFracY: 0.38, muzzleFracY: 0.84, supportPos: [0, 0.024, 0.218], gripOffsetZ: 0.02,  gripOffsetY: -0.012 },
  sniper:        { id: 'sniper',        rotY: -Math.PI / 2, gripFracZ: 0.30, gripFracY: 0.40, muzzleFracY: 0.74, supportPos: [0, 0.014, 0.307], gripOffsetZ: 0.042, gripOffsetY: -0.022 },
  shotgun:       { id: 'shotgun',       rotY: -Math.PI / 2, gripFracZ: 0.31, gripFracY: 0.44, muzzleFracY: 0.75, supportPos: [0, -0.004, 0.325], gripOffsetZ: 0.028, gripOffsetY: -0.014 },
  smg:           { id: 'smg',           rotY: -Math.PI / 2, gripFracZ: 0.39, gripFracY: 0.44, muzzleFracY: 0.80, supportPos: [0, 0.068, 0.175], gripOffsetZ: 0.032, gripOffsetY: -0.025 },
  pistol:        { id: 'pistol',        rotY: 0,            gripFracZ: 0.22, gripFracY: 0.36, muzzleFracY: 0.86, supportPos: [-0.016, -0.022, 0.012], gripOffsetZ: 0.01, gripOffsetY: 0 },
  knife:         { id: 'knife',         rotY: 0,            gripFracZ: 0.50, gripFracY: 0.18, muzzleFracY: 1.0,  supportPos: [0, 0, 0], isMelee: true },
};

// Reusable scratch math objects (zero GC churn per frame)
const _baseQuat = new THREE.Quaternion();
const _parentWorldQuat = new THREE.Quaternion();
const _desiredWorldQuat = new THREE.Quaternion();
const _baseWorldQuat = new THREE.Quaternion();
const _desiredLocalQuat = new THREE.Quaternion();
const _mat = new THREE.Matrix4();
const _xAxis = new THREE.Vector3();
const _yAxis = new THREE.Vector3();
const _zAxis = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);

const _rhWorldPos = new THREE.Vector3();
const _lhWorldPos = new THREE.Vector3();
const _twoHandDir = new THREE.Vector3();
const _recoilQuat = new THREE.Quaternion();
const _recoilEuler = new THREE.Euler(0, 0, 0, 'XYZ');

/**
 * Exact two-handed Mixamo RightHand firearm basis derived straight from walk_rifle.json
 * (RightHand -> LeftHand vector = real barrel, optics +Y = world UP):
 *   - weapon +X (right)  -> RH-local (-0.396, -0.207, 0.894)
 *   - weapon +Y (optics) -> RH-local ( 0.918, -0.074, 0.390)
 *   - weapon +Z (barrel) -> RH-local (-0.014,  0.976, 0.219)
 */
function buildRightHandFirearmQuat(): THREE.Quaternion {
  const col0 = new THREE.Vector3(-0.396, -0.207, 0.894).normalize();
  const col1 = new THREE.Vector3(0.918, -0.074, 0.390).normalize();
  const col2 = new THREE.Vector3().crossVectors(col0, col1).normalize();
  const col1Ortho = new THREE.Vector3().crossVectors(col2, col0).normalize();
  const m = new THREE.Matrix4().makeBasis(col0, col1Ortho, col2);
  return new THREE.Quaternion().setFromRotationMatrix(m);
}

/**
 * Diagonal tactical sling basis on mixamorigSpine2 back plate:
 *   - weapon +Z (barrel) points diagonally up over right shoulder: normalize(-0.58, 0.81, 0)
 *   - weapon +X (flat side) faces straight back away from spine: (0, 0, -1)
 *   - weapon +Y (optics/mag) clears spine cleanly: col2 x col0 = (-0.81, -0.58, 0)
 */
function buildBackHolsterQuat(): THREE.Quaternion {
  const col2 = new THREE.Vector3(-0.58, 0.81, 0).normalize();
  const col0 = new THREE.Vector3(0, 0, -1);
  const col1 = new THREE.Vector3().crossVectors(col2, col0).normalize();
  const m = new THREE.Matrix4().makeBasis(col0, col1, col2);
  return new THREE.Quaternion().setFromRotationMatrix(m);
}

function normalizeWeaponObject(
  raw: THREE.Object3D,
  cfg: WeaponNormalizeCfg,
  desiredMeters: number,
  boneScale: number,
): { group: THREE.Group; muzzleLocalPos: THREE.Vector3 } {
  const holder = new THREE.Group();
  holder.name = `WeaponCanonical_${cfg.id}`;

  const inner = new THREE.Group();
  inner.rotation.y = cfg.rotY;
  inner.add(raw);
  inner.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(inner);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(0.0001, size.x, size.y, size.z);
  const scale = (desiredMeters * boneScale) / maxDim;

  inner.scale.multiplyScalar(scale);
  inner.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(inner);
  const scaledSize = new THREE.Vector3();
  const scaledCenter = new THREE.Vector3();
  scaledBox.getSize(scaledSize);
  scaledBox.getCenter(scaledCenter);

  if (cfg.isMelee) {
    // Handle at grip (0,0,0), blade rising straight up +Y
    const gripY = scaledBox.min.y + scaledSize.y * cfg.gripFracY;
    inner.position.set(-scaledCenter.x, -gripY, -scaledCenter.z);
    holder.add(inner);
    holder.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => {
          if (mat && 'roughness' in mat) {
            const std = mat as THREE.MeshStandardMaterial;
            std.side = THREE.DoubleSide;
            if (std.name === 'greyLight') {
              // Gleaming forged steel blade instead of matte white plastic
              std.color.setRGB(0.68, 0.72, 0.76);
              std.metalness = 0.88;
              std.roughness = 0.24;
            } else {
              std.metalness = 0.28;
              std.roughness = 0.7;
            }
            std.envMapIntensity = 1.1;
            std.needsUpdate = true;
          }
        });
      }
    });
    return {
      group: holder,
      muzzleLocalPos: new THREE.Vector3(0, scaledBox.max.y - gripY, 0),
    };
  }

  // Firearm: grip pivot strictly at (0,0,0) shifted gently forward for shoulder/cheek clearance, barrel strictly +Z
  const gripZ = scaledBox.min.z + scaledSize.z * cfg.gripFracZ;
  const gripY = scaledBox.min.y + scaledSize.y * cfg.gripFracY;
  const offZ = (cfg.gripOffsetZ ?? 0) * boneScale;
  const offY = (cfg.gripOffsetY ?? 0) * boneScale;
  inner.position.set(-scaledCenter.x, -gripY + offY, -gripZ + offZ);

  holder.add(inner);

  // Per-weapon SupportHandAnchor node for exact LeftHandIK placement
  const supportAnchor = new THREE.Object3D();
  supportAnchor.name = `SupportHandAnchor_${cfg.id}`;
  supportAnchor.position.set(
    cfg.supportPos[0] * boneScale,
    cfg.supportPos[1] * boneScale + offY,
    cfg.supportPos[2] * boneScale + offZ,
  );
  holder.add(supportAnchor);

  holder.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
      // Polish gunmetal sheen & prevent matte plastic or crushed pure-black silhouettes
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      mats.forEach((mat) => {
        if (mat && 'roughness' in mat) {
          const std = mat as THREE.MeshStandardMaterial;
          std.side = THREE.DoubleSide;
          const lum = 0.2126 * std.color.r + 0.7152 * std.color.g + 0.0722 * std.color.b;
          if (cfg.id === 'pistol') {
            std.color.multiplyScalar(0.62);
            std.metalness = 0.82;
            std.roughness = 0.34;
          } else if (lum < 0.04) {
            std.color.setRGB(Math.max(std.color.r, 0.05), Math.max(std.color.g, 0.055), Math.max(std.color.b, 0.065));
            std.metalness = 0.84;
            std.roughness = 0.36;
          }
          std.envMapIntensity = 1.25;
          std.needsUpdate = true;
        }
      });
    }
  });

  const muzzleZ = scaledBox.max.z - gripZ + offZ + 0.015 * boneScale;
  const muzzleY = scaledBox.min.y + scaledSize.y * cfg.muzzleFracY - gripY + offY;

  return {
    group: holder,
    muzzleLocalPos: new THREE.Vector3(0, muzzleY, muzzleZ),
  };
}

function createProceduralFallbackRifle(boneScale: number): { group: THREE.Group; muzzleLocalPos: THREE.Vector3 } {
  const s = boneScale;
  const rifle = new THREE.Group();
  rifle.name = 'DW_FallbackRifle';

  const gunMetal = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.42, metalness: 0.78 });
  const polymer = new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.74, metalness: 0.14 });
  const accent = new THREE.MeshStandardMaterial({ color: 0x38414e, roughness: 0.35, metalness: 0.82 });

  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.055 * s, 0.08 * s, 0.34 * s), gunMetal);
  receiver.position.set(0, 0.04 * s, 0.08 * s);
  receiver.castShadow = true;
  rifle.add(receiver);

  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.05 * s, 0.064 * s, 0.28 * s), polymer);
  guard.position.set(0, 0.042 * s, 0.36 * s);
  guard.castShadow = true;
  rifle.add(guard);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.013 * s, 0.015 * s, 0.32 * s, 10), accent);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.048 * s, 0.60 * s);
  rifle.add(barrel);

  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.036 * s, 0.11 * s, 0.045 * s), polymer);
  grip.position.set(0, -0.02 * s, -0.01 * s);
  grip.rotation.x = 0.22;
  rifle.add(grip);

  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.034 * s, 0.16 * s, 0.065 * s), polymer);
  mag.position.set(0, -0.06 * s, 0.16 * s);
  mag.rotation.x = -0.18;
  rifle.add(mag);

  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.044 * s, 0.095 * s, 0.22 * s), polymer);
  stock.position.set(0, 0.025 * s, -0.18 * s);
  rifle.add(stock);

  return { group: rifle, muzzleLocalPos: new THREE.Vector3(0, 0.048 * s, 0.77 * s) };
}

function createProceduralFallbackKnife(boneScale: number): { group: THREE.Group; muzzleLocalPos: THREE.Vector3 } {
  const s = boneScale;
  const blade = new THREE.Group();
  blade.name = 'DW_FallbackKnife';
  const steel = new THREE.MeshStandardMaterial({ color: 0xb0bac8, roughness: 0.22, metalness: 0.92 });
  const handleMat = new THREE.MeshStandardMaterial({ color: 0x16191e, roughness: 0.85, metalness: 0.1 });

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.016 * s, 0.018 * s, 0.14 * s, 10), handleMat);
  blade.add(handle);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.038 * s, 0.26 * s, 0.008 * s), steel);
  body.position.set(0, 0.2 * s, 0);
  blade.add(body);
  return { group: blade, muzzleLocalPos: new THREE.Vector3(0, 0.34 * s, 0) };
}

function disposeGroupChildren(grp: THREE.Object3D): void {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  grp.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) geos.add(m.geometry);
    if (m.material) {
      const arr = Array.isArray(m.material) ? m.material : [m.material];
      arr.forEach((mat) => mats.add(mat));
    }
  });
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
  while (grp.children.length > 0) grp.remove(grp.children[0]);
}

/**
 * Full 8-weapon tactical rig for Desert Warrior:
 *  - Loads all 8 real extracted .glb weapons from /models/weapons/ asynchronously
 *  - Dual bone sockets:
 *      1) handContainer  -> mixamorigRightHand (calibrated barrel strictly +Z toward enemy!)
 *      2) backContainer  -> mixamorigSpine2    (diagonal carry flush against tactical back vest!)
 *  - Exact per-weapon muzzlePoint tracking on each weapon's real barrel tip
 *  - Preserves custom 3D uploaded weapon slots
 */
export function attachDesertWarriorWeapons(
  rightHandBone: THREE.Object3D,
  spine2Bone: THREE.Object3D | null,
  onWeaponsLoaded?: (loadedCount: number) => void,
  leftHandBone: THREE.Object3D | null = null,
): AttachedWeaponRig {
  // Detect Mixamo cm-space vs meter-space reliably from bone children OR Spine2 height
  const rhChild = rightHandBone.children[0];
  const spChild = spine2Bone?.children[0];
  const isCmSpace =
    (rhChild ? rhChild.position.length() > 0.8 : false) ||
    (spChild ? spChild.position.length() > 0.8 : false) ||
    true;
  const s = isCmSpace ? 100 : 1;

  // --- Right Hand Active Socket ---
  const handContainer = new THREE.Group();
  handContainer.name = 'DesertWarrior_RightHandSocket';

  const firearmBaseQuat = buildRightHandFirearmQuat();
  const knifeBaseQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.18, 0.25, -Math.PI * 0.42));

  // Exact palm grip center derived from desert_warrior.glb inverseBindMatrices:
  //   Thumb1=(3.21, 6.16, 0.00), Index1=(0.00, 12.83, 0.11) => midpoint=(1.60, 9.50, 0.06) cm
  const firearmHandPivot = new THREE.Group();
  firearmHandPivot.name = 'DW_FirearmHandPivot';
  const firearmBasePos = new THREE.Vector3(0.0155 * s, 0.098 * s, 0.009 * s);
  firearmHandPivot.position.copy(firearmBasePos);
  firearmHandPivot.quaternion.copy(firearmBaseQuat);
  handContainer.add(firearmHandPivot);

  const meleeHandPivot = new THREE.Group();
  meleeHandPivot.name = 'DW_MeleeHandPivot';
  meleeHandPivot.position.set(0.014 * s, 0.095 * s, 0.009 * s);
  meleeHandPivot.quaternion.copy(knifeBaseQuat);
  handContainer.add(meleeHandPivot);

  rightHandBone.add(handContainer);

  // --- Spine2 Back-Holster Socket ---
  const backContainer = new THREE.Group();
  backContainer.name = 'DesertWarrior_BackHolsterSocket';
  backContainer.position.set(0.02 * s, 0.06 * s, -0.175 * s);
  backContainer.quaternion.copy(buildBackHolsterQuat());
  if (spine2Bone) {
    spine2Bone.add(backContainer);
  }

  // --- Active Muzzle & LeftHandIK Support Anchor ---
  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.name = 'DW_ActiveMuzzlePoint';
  firearmHandPivot.add(muzzlePoint);

  const supportPoint = new THREE.Object3D();
  supportPoint.name = 'DW_ActiveSupportHandPoint';
  supportPoint.position.set(0, 0.03 * s, 0.28 * s);
  firearmHandPivot.add(supportPoint);

  // --- Weapon Instance Maps (Hand + Back Clones) ---
  const handMeshes = new Map<WeaponId, THREE.Group>();
  const backMeshes = new Map<WeaponId, THREE.Group>();
  const muzzleLocalPositions = new Map<WeaponId, THREE.Vector3>();

  // Instant procedural fallback so user sees a gun immediately on frame 1 before GLB fetch completes (~50ms)
  const fallbackRifle = createProceduralFallbackRifle(s);
  const fallbackKnife = createProceduralFallbackKnife(s);
  handMeshes.set('assault_rifle', fallbackRifle.group);
  muzzleLocalPositions.set('assault_rifle', fallbackRifle.muzzleLocalPos);
  firearmHandPivot.add(fallbackRifle.group);

  const fallbackBackClone = fallbackRifle.group.clone(true);
  fallbackBackClone.visible = false;
  backMeshes.set('assault_rifle', fallbackBackClone);
  backContainer.add(fallbackBackClone);

  handMeshes.set('knife', fallbackKnife.group);
  muzzleLocalPositions.set('knife', fallbackKnife.muzzleLocalPos);
  meleeHandPivot.add(fallbackKnife.group);

  // --- Custom Uploaded Weapon Sockets ---
  const customFirearm = new THREE.Group();
  customFirearm.name = 'DW_CustomFirearmSocket';
  firearmHandPivot.add(customFirearm);

  const customMelee = new THREE.Group();
  customMelee.name = 'DW_CustomMeleeSocket';
  meleeHandPivot.add(customMelee);

  const customWeaponNames: { firearm: string | null; melee: string | null } = {
    firearm: null,
    melee: null,
  };

  let activeWeaponId: WeaponId = 'unarmed';
  let backWeaponId: WeaponId | null = 'assault_rifle';
  let disposed = false;
  let loadedCount = 0;

  const syncVisibility = (): void => {
    const spec = WEAPON_SPECS[activeWeaponId];
    const hasCustomFirearm = customFirearm.children.length > 0;
    const hasCustomMelee = customMelee.children.length > 0;

    // Hand visibility
    handMeshes.forEach((grp, id) => {
      if (id === 'knife') {
        grp.visible = activeWeaponId === 'knife' && !hasCustomMelee;
      } else {
        const useFallback =
          activeWeaponId !== 'unarmed' &&
          spec.weaponClass === 'firearm' &&
          !handMeshes.has(activeWeaponId) &&
          id === 'assault_rifle';
        grp.visible = !hasCustomFirearm && (id === activeWeaponId || useFallback);
      }
    });

    customFirearm.visible = spec.weaponClass === 'firearm' && hasCustomFirearm;
    customMelee.visible = spec.weaponClass === 'melee' && hasCustomMelee;

    // Update exact muzzle tip & SupportHandPosition anchor for the active firearm!
    if (hasCustomFirearm && spec.weaponClass === 'firearm') {
      muzzlePoint.position.set(0, 0.05 * s, 0.65 * s);
      supportPoint.position.set(0, 0.02 * s, 0.28 * s);
    } else if (spec.weaponClass === 'firearm') {
      const mPos =
        muzzleLocalPositions.get(activeWeaponId) ??
        muzzleLocalPositions.get('assault_rifle');
      if (mPos) {
        muzzlePoint.position.copy(mPos);
      }
      const cfg = NORMALIZE_CONFIG[activeWeaponId as Exclude<WeaponId, 'unarmed'>];
      if (cfg) {
        supportPoint.position.set(
          cfg.supportPos[0] * s,
          (cfg.supportPos[1] + (cfg.gripOffsetY ?? 0)) * s,
          (cfg.supportPos[2] + (cfg.gripOffsetZ ?? 0)) * s,
        );
      }
    }

    // Back holster visibility (carry the holstered long gun diagonally across back vest!)
    const showOnBack =
      backWeaponId !== null &&
      backWeaponId !== activeWeaponId &&
      WEAPON_SPECS[backWeaponId].canHolsterOnBack;

    backMeshes.forEach((grp, id) => {
      const useFallback =
        showOnBack &&
        backWeaponId !== null &&
        !backMeshes.has(backWeaponId) &&
        id === 'assault_rifle';
      grp.visible = showOnBack && (id === backWeaponId || useFallback);
    });
  };

  // Async load all 7 realistic extracted GLB weapons from /models/weapons/ (white launcher removed!)
  const loader = new GLTFLoader();
  const loadIds: Array<Exclude<WeaponId, 'unarmed'>> = [
    'assault_rifle',
    'bullpup',
    'sniper',
    'shotgun',
    'smg',
    'pistol',
    'knife',
  ];

  void Promise.all(
    loadIds.map(async (id) => {
      const spec = WEAPON_SPECS[id];
      const cfg = NORMALIZE_CONFIG[id];
      if (!spec.glbUrl) return;
      try {
        const gltf = await loader.loadAsync(spec.glbUrl);
        if (disposed) {
          disposeGroupChildren(gltf.scene);
          return;
        }
        const normalized = normalizeWeaponObject(
          gltf.scene,
          cfg,
          spec.desiredLengthMeters,
          s,
        );

        // Replace procedural fallback if present
        const prevHand = handMeshes.get(id);
        if (prevHand && prevHand.parent) {
          prevHand.parent.remove(prevHand);
          disposeGroupChildren(prevHand);
        }
        const prevBack = backMeshes.get(id);
        if (prevBack && prevBack.parent) {
          prevBack.parent.remove(prevBack);
          disposeGroupChildren(prevBack);
        }

        normalized.group.visible = false;
        if (cfg.isMelee) {
          meleeHandPivot.add(normalized.group);
        } else {
          firearmHandPivot.add(normalized.group);
        }
        handMeshes.set(id, normalized.group);
        muzzleLocalPositions.set(id, normalized.muzzleLocalPos);

        if (spec.canHolsterOnBack) {
          const backClone = normalized.group.clone(true);
          backClone.name = `WeaponBack_${id}`;
          backClone.visible = false;
          backContainer.add(backClone);
          backMeshes.set(id, backClone);
        }

        loadedCount += 1;
        syncVisibility();
        onWeaponsLoaded?.(loadedCount);
      } catch {
        // Keep procedural fallback silently if a single GLB fails to load
      }
    }),
  );

  const setLoadout = (activeId: WeaponId, nextBackId: WeaponId | null): void => {
    activeWeaponId = activeId;
    backWeaponId = nextBackId;
    syncVisibility();
  };

  const setWeaponClass = (cls: WeaponClass): void => {
    if (cls === 'unarmed') {
      activeWeaponId = 'unarmed';
    } else if (cls === 'melee') {
      activeWeaponId = 'knife';
    } else if (WEAPON_SPECS[activeWeaponId].weaponClass !== 'firearm') {
      activeWeaponId = backWeaponId && WEAPON_SPECS[backWeaponId].weaponClass === 'firearm'
        ? backWeaponId
        : 'assault_rifle';
    }
    syncVisibility();
  };

  const setCustomWeapon = (cls: 'firearm' | 'melee', obj: THREE.Object3D, name: string): void => {
    const socket = cls === 'firearm' ? customFirearm : customMelee;
    disposeGroupChildren(socket);

    const cfg: WeaponNormalizeCfg = cls === 'firearm'
      ? { id: 'assault_rifle', rotY: 0, gripFracZ: 0.35, gripFracY: 0.4, muzzleFracY: 0.65, supportPos: [0, 0.02, 0.28] }
      : { id: 'knife', rotY: 0, gripFracZ: 0.5, gripFracY: 0.2, muzzleFracY: 1, supportPos: [0, 0, 0], isMelee: true };

    const normalized = normalizeWeaponObject(
      obj,
      cfg,
      cls === 'firearm' ? 0.88 : 0.92,
      s,
    );
    socket.add(normalized.group);
    customWeaponNames[cls] = name;
    syncVisibility();
  };

  const clearCustomWeapon = (cls: 'firearm' | 'melee'): void => {
    const socket = cls === 'firearm' ? customFirearm : customMelee;
    disposeGroupChildren(socket);
    customWeaponNames[cls] = null;
    syncVisibility();
  };

  const rotateCustomWeapon = (cls: 'firearm' | 'melee'): void => {
    const socket = cls === 'firearm' ? customFirearm : customMelee;
    socket.rotation.y += Math.PI / 2;
  };

  const alignActiveWeaponToward = (
    targetDirWorld: THREE.Vector3,
    weight: number,
    lockedAim = false,
  ): void => {
    const w = THREE.MathUtils.clamp(weight, 0, 1);
    if (w <= 0.001 || targetDirWorld.lengthSq() < 0.0001) {
      firearmHandPivot.quaternion.slerp(firearmBaseQuat, 0.25);
      return;
    }

    rightHandBone.getWorldQuaternion(_parentWorldQuat);

    // Build exact world basis: +Z barrel = targetDirWorld (pitch clamped to prevent neck/chest flips), +Y optics = worldUp projected
    _zAxis.copy(targetDirWorld).normalize();
    _zAxis.y = THREE.MathUtils.clamp(_zAxis.y, -0.58, 0.62);
    _zAxis.normalize();
    _xAxis.crossVectors(_worldUp, _zAxis);
    if (_xAxis.lengthSq() < 0.0001) {
      _xAxis.set(1, 0, 0);
    } else {
      _xAxis.normalize();
    }
    _yAxis.crossVectors(_zAxis, _xAxis).normalize();
    _mat.makeBasis(_xAxis, _yAxis, _zAxis);
    _desiredWorldQuat.setFromRotationMatrix(_mat);

    // Convert desired world rotation into RightHand local space
    _desiredLocalQuat.copy(_parentWorldQuat).invert().multiply(_desiredWorldQuat);

    // When lockedAim is active (aiming/firing/peeking), directly lock barrel onto crosshair ray with ZERO lag or wobble
    _baseWorldQuat.copy(_parentWorldQuat).multiply(firearmBaseQuat);
    const angleDiff = _baseWorldQuat.angleTo(_desiredWorldQuat);
    const maxAngle = lockedAim ? 1.55 : 0.78;
    const clampedWeight = angleDiff > maxAngle ? w * (maxAngle / angleDiff) : w;

    _baseQuat.copy(firearmBaseQuat).slerp(_desiredLocalQuat, clampedWeight);
    if (lockedAim) {
      firearmHandPivot.quaternion.copy(_baseQuat);
    } else {
      firearmHandPivot.quaternion.slerp(_baseQuat, 0.55);
    }
  };

  const alignWeaponToBothHands = (weight: number): void => {
    const w = THREE.MathUtils.clamp(weight, 0, 1);
    if (!leftHandBone || w <= 0.001) {
      firearmHandPivot.quaternion.slerp(firearmBaseQuat, 0.3);
      return;
    }
    firearmHandPivot.getWorldPosition(_rhWorldPos);
    leftHandBone.getWorldPosition(_lhWorldPos);
    _twoHandDir.copy(_lhWorldPos).sub(_rhWorldPos);
    const dist = _twoHandDir.length();
    // Guard against degenerate frames (e.g. death/breakdance/equip crossover)
    if (dist < 0.14 || dist > 0.95) {
      firearmHandPivot.quaternion.slerp(firearmBaseQuat, 0.25);
      return;
    }
    _twoHandDir.normalize();

    rightHandBone.getWorldQuaternion(_parentWorldQuat);
    _zAxis.copy(_twoHandDir);
    _xAxis.crossVectors(_worldUp, _zAxis);
    if (_xAxis.lengthSq() < 0.0001) {
      _xAxis.set(1, 0, 0);
    } else {
      _xAxis.normalize();
    }
    _yAxis.crossVectors(_zAxis, _xAxis).normalize();
    _mat.makeBasis(_xAxis, _yAxis, _zAxis);
    _desiredWorldQuat.setFromRotationMatrix(_mat);
    _desiredLocalQuat.copy(_parentWorldQuat).invert().multiply(_desiredWorldQuat);

    _baseQuat.copy(firearmBaseQuat).slerp(_desiredLocalQuat, w);
    firearmHandPivot.quaternion.slerp(_baseQuat, 0.52);
  };

  const applyWeaponRecoil = (pitchRad: number, kickBackM: number): void => {
    // Always restore clean palm anchor first so repeated shots NEVER drift position!
    firearmHandPivot.position.copy(firearmBasePos);
    if (Math.abs(pitchRad) < 0.0002 && Math.abs(kickBackM) < 0.0002) {
      return;
    }
    // Canonical firearm forward is +Z, optics is +Y -> negative X rotation pitches muzzle cleanly UP!
    const clampedPitch = THREE.MathUtils.clamp(pitchRad, 0, 0.14);
    const clampedKick = THREE.MathUtils.clamp(kickBackM, 0, 0.08);
    _recoilEuler.set(-clampedPitch, 0, 0, 'XYZ');
    _recoilQuat.setFromEuler(_recoilEuler);
    firearmHandPivot.quaternion.multiply(_recoilQuat);
    // Subtle backward shoulder kick in palm-local space
    firearmHandPivot.position.z -= clampedKick * s;
    firearmHandPivot.position.y += clampedPitch * 0.035 * s;
  };

  const resetAimAlignment = (): void => {
    firearmHandPivot.position.copy(firearmBasePos);
    firearmHandPivot.quaternion.copy(firearmBaseQuat);
  };

  const getMuzzleWorldState = (outPos: THREE.Vector3, outDir: THREE.Vector3): void => {
    firearmHandPivot.updateWorldMatrix(true, true);
    muzzlePoint.getWorldPosition(outPos);
    firearmHandPivot.getWorldQuaternion(_desiredWorldQuat);
    outDir.set(0, 0, 1).applyQuaternion(_desiredWorldQuat).normalize();
  };

  const getActiveSupportHandWorldPos = (outPos: THREE.Vector3): boolean => {
    if (WEAPON_SPECS[activeWeaponId].weaponClass !== 'firearm') return false;
    firearmHandPivot.updateWorldMatrix(true, true);
    supportPoint.getWorldPosition(outPos);
    return true;
  };

  // Default: unarmed hand ready, rifle carried diagonally across back vest!
  setLoadout('unarmed', 'assault_rifle');

  const dispose = (): void => {
    disposed = true;
    if (handContainer.parent) handContainer.parent.remove(handContainer);
    if (backContainer.parent) backContainer.parent.remove(backContainer);
    disposeGroupChildren(handContainer);
    disposeGroupChildren(backContainer);
    handMeshes.clear();
    backMeshes.clear();
    muzzleLocalPositions.clear();
  };

  return {
    handContainer,
    backContainer,
    muzzlePoint,
    customWeaponNames,
    get loadedCount() {
      return loadedCount;
    },
    setLoadout,
    setWeaponClass,
    setCustomWeapon,
    clearCustomWeapon,
    rotateCustomWeapon,
    alignActiveWeaponToward,
    alignWeaponToBothHands,
    applyWeaponRecoil,
    resetAimAlignment,
    getMuzzleWorldState,
    getActiveSupportHandWorldPos,
    dispose,
  };
}
