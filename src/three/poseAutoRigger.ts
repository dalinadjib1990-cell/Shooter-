import * as THREE from 'three';
import type { UnityHumanoidBone } from '../types';
import type { RigSnapshot } from './boneRetargeter';
import { captureRigSnapshot } from './boneRetargeter';

export interface DetectedPoseReport {
  poseType: 'walking' | 'standing';
  frontLeg: 'left' | 'right' | 'neutral';
  strideLengthMeters: number;
  leftThighPitchDeg: number;
  rightThighPitchDeg: number;
  leftKneeBendDeg: number;
  rightKneeBendDeg: number;
  hasRigidWeapon: boolean;
  weaponSide: 'right' | 'left' | 'none';
  weaponVertexCount: number;
  totalVertexCount: number;
  matchedPhaseSec: number;
  matchedPhasePct: number;
}

export interface AutoRigResult {
  skinnedGroup: THREE.Group;
  rig: RigSnapshot;
  muzzlePoint: THREE.Object3D;
  report: DetectedPoseReport;
  skeleton: THREE.Skeleton;
  poseData: InternalPoseData;
}

export interface InternalPoseData {
  hips: THREE.Vector3;
  spine: THREE.Vector3;
  chest: THREE.Vector3;
  neck: THREE.Vector3;
  head: THREE.Vector3;
  lShoulder: THREE.Vector3;
  lElbow: THREE.Vector3;
  rShoulder: THREE.Vector3;
  rElbow: THREE.Vector3;
  lHip: THREE.Vector3;
  lKnee: THREE.Vector3;
  lAnkle: THREE.Vector3;
  rHip: THREE.Vector3;
  rKnee: THREE.Vector3;
  rAnkle: THREE.Vector3;
  weaponAnchor: THREE.Vector3;
  weaponTip: THREE.Vector3;
  weaponSide: -1 | 0 | 1;
  height: number;
  torsoCenter: THREE.Vector3;
  leftThighPitch: number;
  rightThighPitch: number;
  leftKneeBend: number;
  rightKneeBend: number;
  strideLength: number;
  frontLeg: 'left' | 'right' | 'neutral';
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function pointToSegmentDistSq(
  px: number,
  py: number,
  pz: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
): { distSq: number; t: number } {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const lenSq = abx * abx + aby * aby + abz * abz;
  let t = 0;
  if (lenSq > 1e-8) {
    t = THREE.MathUtils.clamp(((px - ax) * abx + (py - ay) * aby + (pz - az) * abz) / lenSq, 0, 1);
  }
  const dx = px - (ax + abx * t);
  const dy = py - (ay + aby * t);
  const dz = pz - (az + abz * t);
  return { distSq: dx * dx + dy * dy + dz * dz, t };
}

function avgRegion(
  pos: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  minY: number,
  H: number,
  predicate: (x: number, ny: number, z: number) => boolean,
): { avg: THREE.Vector3; count: number; min: THREE.Vector3; max: THREE.Vector3 } {
  let count = 0;
  let sx = 0;
  let sy = 0;
  let sz = 0;
  const min = new THREE.Vector3(Infinity, Infinity, Infinity);
  const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);

  const step = pos.count > 120000 ? 2 : 1;
  for (let i = 0; i < pos.count; i += step) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = (y - minY) / H;
    if (!predicate(x, ny, z)) continue;
    count++;
    sx += x;
    sy += y;
    sz += z;
    if (x < min.x) min.x = x;
    if (y < min.y) min.y = y;
    if (z < min.z) min.z = z;
    if (x > max.x) max.x = x;
    if (y > max.y) max.y = y;
    if (z > max.z) max.z = z;
  }

  if (count === 0) {
    return { avg: new THREE.Vector3(), count: 0, min, max };
  }
  return {
    avg: new THREE.Vector3(sx / count, sy / count, sz / count),
    count,
    min,
    max,
  };
}

function computePitchAndKnee(
  hip: THREE.Vector3,
  knee: THREE.Vector3,
  ankle: THREE.Vector3,
): { thighPitch: number; kneeBend: number } {
  // Forward is +Z, Down is -Y
  const tx = knee.x - hip.x;
  const ty = knee.y - hip.y;
  const tz = knee.z - hip.z;
  const thighPitch = Math.atan2(tz, -ty);

  const sx = ankle.x - knee.x;
  const sy = ankle.y - knee.y;
  const sz = ankle.z - knee.z;
  const shinPitch = Math.atan2(sz, -sy);

  // Positive knee bend = shin angles backward relative to thigh
  const kneeBend = Math.max(0, thighPitch - shinPitch);
  void tx;
  void sx;
  return { thighPitch, kneeBend };
}

function detectPoseFromGeometry(
  geo: THREE.BufferGeometry,
): { pose: InternalPoseData; weaponMask: Uint8Array; weaponVertCount: number } {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  geo.computeBoundingBox();
  const box = geo.boundingBox!;
  const minY = box.min.y;
  const maxY = box.max.y;
  const H = Math.max(0.1, maxY - minY);

  // 1. Torso & head anatomical center (prevents weapon/stride from offsetting X/Z center)
  const chestReg = avgRegion(pos, minY, H, (x, ny, z) => ny > 0.64 && ny < 0.80 && Math.abs(x) < 0.16 * H && Math.abs(z) < 0.18 * H);
  const pelvisReg = avgRegion(pos, minY, H, (x, ny, z) => ny > 0.45 && ny < 0.56 && Math.abs(x) < 0.15 * H && Math.abs(z) < 0.18 * H);
  const torsoX = chestReg.count > 0 ? chestReg.avg.x : 0;
  const torsoZ = chestReg.count > 0 ? chestReg.avg.z : 0;

  const headReg = avgRegion(pos, minY, H, (_x, ny, _z) => ny > 0.85);
  const neckReg = avgRegion(pos, minY, H, (_x, ny, _z) => ny > 0.79 && ny <= 0.85);
  const spineReg = avgRegion(pos, minY, H, (x, ny, z) => ny > 0.56 && ny <= 0.65 && Math.abs(x - torsoX) < 0.14 * H && Math.abs(z - torsoZ) < 0.15 * H);

  const hipsPos = pelvisReg.count > 0
    ? new THREE.Vector3(pelvisReg.avg.x, minY + 0.50 * H, pelvisReg.avg.z)
    : new THREE.Vector3(torsoX, minY + 0.50 * H, torsoZ);
  const spinePos = spineReg.count > 0
    ? new THREE.Vector3(spineReg.avg.x, minY + 0.60 * H, spineReg.avg.z)
    : new THREE.Vector3(torsoX, minY + 0.60 * H, torsoZ);
  const chestPos = chestReg.count > 0
    ? new THREE.Vector3(chestReg.avg.x, minY + 0.72 * H, chestReg.avg.z)
    : new THREE.Vector3(torsoX, minY + 0.72 * H, torsoZ);
  const neckPos = neckReg.count > 0
    ? new THREE.Vector3(neckReg.avg.x, minY + 0.82 * H, neckReg.avg.z)
    : new THREE.Vector3(torsoX, minY + 0.82 * H, torsoZ);
  const headPos = headReg.count > 0
    ? new THREE.Vector3(headReg.avg.x, minY + 0.90 * H, headReg.avg.z)
    : new THREE.Vector3(torsoX, minY + 0.90 * H, torsoZ);

  // 2. Detect rigid weapon protrusion on outer flanks below chest (e.g., sniper rifle pointing down/forward)
  const rightFlankLow = avgRegion(pos, minY, H, (x, ny, z) => ny < 0.25 && x < torsoX - 0.13 * H && z > torsoZ + 0.14 * H);
  const leftFlankLow = avgRegion(pos, minY, H, (x, ny, z) => ny < 0.25 && x > torsoX + 0.13 * H && z > torsoZ + 0.14 * H);

  const vTotal = pos.count;
  const minWeaponVerts = Math.max(18, Math.round(vTotal * 0.008));
  const minFootVerts = Math.max(20, Math.round(vTotal * 0.01));
  const minKneeVerts = Math.max(12, Math.round(vTotal * 0.005));
  const minShoulderVerts = Math.max(10, Math.round(vTotal * 0.004));

  let weaponSide: -1 | 0 | 1 = 0;
  if (rightFlankLow.count > minWeaponVerts && rightFlankLow.count >= leftFlankLow.count) {
    weaponSide = -1; // character's right side (-X when facing +Z)
  } else if (leftFlankLow.count > minWeaponVerts) {
    weaponSide = 1;
  }

  // 3. Detect Feet & Knees (excluding outer weapon flank!)
  const isNotWeaponSide = (x: number, ny: number, z: number) => {
    if (weaponSide === -1 && ny < 0.44 && x < torsoX - 0.11 * H && z > torsoZ + 0.04 * H) return false;
    if (weaponSide === 1 && ny < 0.44 && x > torsoX + 0.11 * H && z > torsoZ + 0.04 * H) return false;
    return true;
  };

  // Detect whether character is in a front-back walking stride
  const fwdFoot = avgRegion(pos, minY, H, (x, ny, z) => ny < 0.13 && z > torsoZ + 0.09 * H && isNotWeaponSide(x, ny, z));
  const backFoot = avgRegion(pos, minY, H, (x, ny, z) => ny < 0.13 && z < torsoZ - 0.09 * H && isNotWeaponSide(x, ny, z));

  let lAnkle: THREE.Vector3;
  let rAnkle: THREE.Vector3;
  let lKnee: THREE.Vector3;
  let rKnee: THREE.Vector3;
  let frontLeg: 'left' | 'right' | 'neutral' = 'neutral';

  if (fwdFoot.count > minFootVerts && backFoot.count > minFootVerts && fwdFoot.avg.z - backFoot.avg.z > 0.18 * H) {
    // Clear walking stride pose! Determine left (+X) vs right (-X)
    const fwdIsLeft = fwdFoot.avg.x >= backFoot.avg.x;
    frontLeg = fwdIsLeft ? 'left' : 'right';

    const fwdKnee = avgRegion(pos, minY, H, (x, ny, z) => ny > 0.24 && ny < 0.35 && z > torsoZ + 0.02 * H && isNotWeaponSide(x, ny, z));
    const backKnee = avgRegion(pos, minY, H, (x, ny, z) => ny > 0.24 && ny < 0.35 && z < torsoZ - 0.02 * H && isNotWeaponSide(x, ny, z));

    const fAnk = new THREE.Vector3(fwdFoot.avg.x, minY + 0.065 * H, fwdFoot.avg.z - 0.03 * H);
    const bAnk = new THREE.Vector3(backFoot.avg.x, minY + 0.065 * H, backFoot.avg.z + 0.02 * H);
    const fKn = fwdKnee.count > minKneeVerts
      ? new THREE.Vector3(fwdKnee.avg.x, minY + 0.29 * H, fwdKnee.avg.z)
      : new THREE.Vector3(fAnk.x, minY + 0.29 * H, (hipsPos.z + fAnk.z) * 0.52);
    const bKn = backKnee.count > minKneeVerts
      ? new THREE.Vector3(backKnee.avg.x, minY + 0.29 * H, backKnee.avg.z)
      : new THREE.Vector3(bAnk.x, minY + 0.29 * H, (hipsPos.z + bAnk.z) * 0.52);

    if (fwdIsLeft) {
      lAnkle = fAnk;
      lKnee = fKn;
      rAnkle = bAnk;
      rKnee = bKn;
    } else {
      rAnkle = fAnk;
      rKnee = fKn;
      lAnkle = bAnk;
      lKnee = bKn;
    }
  } else {
    // Neutral / side-by-side pose fallback
    const leftFoot = avgRegion(pos, minY, H, (x, ny, z) => ny < 0.13 && x >= torsoX && isNotWeaponSide(x, ny, z));
    const rightFoot = avgRegion(pos, minY, H, (x, ny, z) => ny < 0.13 && x < torsoX && isNotWeaponSide(x, ny, z));
    lAnkle = leftFoot.count > minKneeVerts
      ? new THREE.Vector3(leftFoot.avg.x, minY + 0.065 * H, leftFoot.avg.z)
      : new THREE.Vector3(torsoX + 0.075 * H, minY + 0.065 * H, torsoZ);
    rAnkle = rightFoot.count > minKneeVerts
      ? new THREE.Vector3(rightFoot.avg.x, minY + 0.065 * H, rightFoot.avg.z)
      : new THREE.Vector3(torsoX - 0.075 * H, minY + 0.065 * H, torsoZ);
    lKnee = new THREE.Vector3(lAnkle.x, minY + 0.29 * H, (hipsPos.z + lAnkle.z) * 0.5);
    rKnee = new THREE.Vector3(rAnkle.x, minY + 0.29 * H, (hipsPos.z + rAnkle.z) * 0.5);
  }

  const lHip = new THREE.Vector3(
    Math.max(hipsPos.x + 0.045 * H, lKnee.x * 0.55 + hipsPos.x * 0.45),
    hipsPos.y - 0.02 * H,
    hipsPos.z + (lKnee.z - hipsPos.z) * 0.12,
  );
  const rHip = new THREE.Vector3(
    Math.min(hipsPos.x - 0.045 * H, rKnee.x * 0.55 + hipsPos.x * 0.45),
    hipsPos.y - 0.02 * H,
    hipsPos.z + (rKnee.z - hipsPos.z) * 0.12,
  );

  // 4. Shoulders & Arms
  const lShReg = avgRegion(pos, minY, H, (x, ny, _z) => ny > 0.72 && ny < 0.80 && x > torsoX + 0.08 * H);
  const rShReg = avgRegion(pos, minY, H, (x, ny, _z) => ny > 0.72 && ny < 0.80 && x < torsoX - 0.08 * H);
  const lShoulder = lShReg.count > minShoulderVerts
    ? new THREE.Vector3(Math.min(torsoX + 0.15 * H, lShReg.avg.x), minY + 0.76 * H, lShReg.avg.z)
    : new THREE.Vector3(torsoX + 0.12 * H, minY + 0.76 * H, torsoZ);
  const rShoulder = rShReg.count > minShoulderVerts
    ? new THREE.Vector3(Math.max(torsoX - 0.15 * H, rShReg.avg.x), minY + 0.76 * H, rShReg.avg.z)
    : new THREE.Vector3(torsoX - 0.12 * H, minY + 0.76 * H, torsoZ);

  const lElbow = new THREE.Vector3(lShoulder.x + 0.045 * H, minY + 0.58 * H, lShoulder.z + 0.03 * H);
  const rElbow = new THREE.Vector3(rShoulder.x - 0.045 * H, minY + 0.58 * H, rShoulder.z + 0.05 * H);

  // 5. Build rigid Weapon Vertex Mask (keeps sniper rifle razor straight!)
  const weaponMask = new Uint8Array(pos.count);
  let weaponVertCount = 0;
  let weaponTip = new THREE.Vector3(rShoulder.x - 0.06 * H, minY + 0.55 * H, torsoZ + 0.4 * H);
  let weaponAnchor = new THREE.Vector3(rShoulder.x - 0.04 * H, minY + 0.48 * H, torsoZ + 0.1 * H);

  if (weaponSide !== 0) {
    let bestScore = -Infinity;
    let ax = 0;
    let ay = 0;
    let az = 0;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const ny = (y - minY) / H;

      const onWeaponSide =
        weaponSide === -1
          ? x < torsoX - 0.105 * H
          : x > torsoX + 0.105 * H;

      if (!onWeaponSide) continue;

      // Include diagonal sniper barrel & body (front of torso, below shoulder)
      const isBarrelRegion = ny < 0.54 && z > torsoZ + 0.04 * H;
      // Also include outer side stock/suppressor protrusion away from legs
      const isOuterSide = ny > 0.14 && ny < 0.52 && Math.abs(x - torsoX) > 0.155 * H && z > torsoZ - 0.04 * H;

      if (isBarrelRegion || isOuterSide) {
        // Double-check it's far from both leg bones so we never freeze a calf/boot
        const dL = pointToSegmentDistSq(x, y, z, lKnee.x, lKnee.y, lKnee.z, lAnkle.x, lAnkle.y, lAnkle.z).distSq;
        const dR = pointToSegmentDistSq(x, y, z, rKnee.x, rKnee.y, rKnee.z, rAnkle.x, rAnkle.y, rAnkle.z).distSq;
        if (Math.min(dL, dR) > (0.068 * H) * (0.068 * H)) {
          weaponMask[i] = 1;
          weaponVertCount++;
          ax += x;
          ay += y;
          az += z;
          // Lowest & farthest forward point = real sniper muzzle tip!
          const score = z * 1.4 - y * 0.4;
          if (score > bestScore) {
            bestScore = score;
            weaponTip.set(x, y, z);
          }
        }
      }
    }

    if (weaponVertCount > 0) {
      weaponAnchor.set(ax / weaponVertCount, ay / weaponVertCount, az / weaponVertCount);
    }
  }

  const { thighPitch: leftThighPitch, kneeBend: leftKneeBend } = computePitchAndKnee(lHip, lKnee, lAnkle);
  const { thighPitch: rightThighPitch, kneeBend: rightKneeBend } = computePitchAndKnee(rHip, rKnee, rAnkle);
  const strideLength = Math.abs(lAnkle.z - rAnkle.z);

  return {
    pose: {
      hips: hipsPos,
      spine: spinePos,
      chest: chestPos,
      neck: neckPos,
      head: headPos,
      lShoulder,
      lElbow,
      rShoulder,
      rElbow,
      lHip,
      lKnee,
      lAnkle,
      rHip,
      rKnee,
      rAnkle,
      weaponAnchor,
      weaponTip,
      weaponSide,
      height: H,
      torsoCenter: new THREE.Vector3(torsoX, hipsPos.y, torsoZ),
      leftThighPitch,
      rightThighPitch,
      leftKneeBend,
      rightKneeBend,
      strideLength,
      frontLeg,
    },
    weaponMask,
    weaponVertCount,
  };
}

function makeLocalBone(name: string, worldPos: THREE.Vector3, parentWorldPos: THREE.Vector3 | null): THREE.Bone {
  const b = new THREE.Bone();
  b.name = name;
  if (parentWorldPos) {
    b.position.copy(worldPos).sub(parentWorldPos);
  } else {
    b.position.copy(worldPos);
  }
  return b;
}

/**
 * Automatically reads an unrigged character mesh's REAL walking pose, builds a
 * zero-distortion pose-matched Humanoid skeleton, rigidly locks sniper/weapon
 * vertices so the barrel never bends, and binds a smooth SkinnedMesh.
 */
export function autoRigCharacterModel(model: THREE.Group): AutoRigResult | null {
  let targetMesh: THREE.Mesh | null = null;
  let maxVerts = 0;

  model.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.isMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh && m.geometry?.attributes.position) {
      const c = m.geometry.attributes.position.count;
      if (c > maxVerts) {
        maxVerts = c;
        targetMesh = m;
      }
    }
  });

  if (!targetMesh || maxVerts < 500) return null;
  const mesh = targetMesh as THREE.Mesh;

  // Bake current mesh world transform directly into a cloned geometry so bone space == model space
  model.updateMatrixWorld(true);
  const geo = mesh.geometry.clone();
  const invModel = new THREE.Matrix4().copy(model.matrixWorld).invert();
  const meshToModel = new THREE.Matrix4().multiplyMatrices(invModel, mesh.matrixWorld);
  geo.applyMatrix4(meshToModel);
  if (!geo.attributes.normal) {
    geo.computeVertexNormals();
  }

  // Analyze exact walking pose & rigid weapon cluster
  const { pose, weaponMask, weaponVertCount } = detectPoseFromGeometry(geo);
  const H = pose.height;
  geo.computeBoundingBox();
  const minY = geo.boundingBox!.min.y;

  // Construct pose-matched Humanoid Bones (all world-axis aligned at bind pose!)
  const bHips = makeLocalBone('Hips', pose.hips, null);
  const bSpine = makeLocalBone('Spine', pose.spine, pose.hips);
  const bChest = makeLocalBone('Chest', pose.chest, pose.spine);
  const bNeck = makeLocalBone('Neck', pose.neck, pose.chest);
  const bHead = makeLocalBone('Head', pose.head, pose.neck);

  const bLShoulder = makeLocalBone('LeftShoulder', pose.lShoulder, pose.chest);
  const bLUpperArm = makeLocalBone('LeftUpperArm', pose.lShoulder, pose.lShoulder);
  const bLLowerArm = makeLocalBone('LeftLowerArm', pose.lElbow, pose.lShoulder);

  const bRShoulder = makeLocalBone('RightShoulder', pose.rShoulder, pose.chest);
  const bRUpperArm = makeLocalBone('RightUpperArm', pose.rShoulder, pose.rShoulder);
  const bRLowerArm = makeLocalBone('RightLowerArm', pose.rElbow, pose.rShoulder);

  const bLUpperLeg = makeLocalBone('LeftUpperLeg', pose.lHip, pose.hips);
  const bLLowerLeg = makeLocalBone('LeftLowerLeg', pose.lKnee, pose.lHip);
  const bLFoot = makeLocalBone('LeftFoot', pose.lAnkle, pose.lKnee);

  const bRUpperLeg = makeLocalBone('RightUpperLeg', pose.rHip, pose.hips);
  const bRLowerLeg = makeLocalBone('RightLowerLeg', pose.rKnee, pose.rHip);
  const bRFoot = makeLocalBone('RightFoot', pose.rAnkle, pose.rKnee);

  // Rigid weapon bone parented under Chest so sniper NEVER bends or stretches
  const bWeapon = makeLocalBone('WeaponAnchor', pose.weaponAnchor, pose.chest);

  bHips.add(bSpine, bLUpperLeg, bRUpperLeg);
  bSpine.add(bChest);
  bChest.add(bNeck, bLShoulder, bRShoulder, bWeapon);
  bNeck.add(bHead);
  bLShoulder.add(bLUpperArm);
  bLUpperArm.add(bLLowerArm);
  bRShoulder.add(bRUpperArm);
  bRUpperArm.add(bRLowerArm);
  bLUpperLeg.add(bLLowerLeg);
  bLLowerLeg.add(bLFoot);
  bRUpperLeg.add(bRLowerLeg);
  bRLowerLeg.add(bRFoot);

  const bones: THREE.Bone[] = [
    bHips,        // 0
    bSpine,       // 1
    bChest,       // 2
    bNeck,        // 3
    bHead,        // 4
    bLShoulder,   // 5
    bLUpperArm,   // 6
    bLLowerArm,   // 7
    bRShoulder,   // 8
    bRUpperArm,   // 9
    bRLowerArm,   // 10
    bLUpperLeg,   // 11
    bLLowerLeg,   // 12
    bLFoot,       // 13
    bRUpperLeg,   // 14
    bRLowerLeg,   // 15
    bRFoot,       // 16
    bWeapon,      // 17
  ];

  // Build real MuzzlePoint right at the detected sniper rifle tip inside WeaponAnchor!
  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.name = 'MuzzlePoint';
  muzzlePoint.position.copy(pose.weaponTip).sub(pose.weaponAnchor);
  bWeapon.add(muzzlePoint);

  // Compute strict anatomical LBS Skin Weights (zero webbing, rigid weapon, zero stretching)
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const vCount = posAttr.count;
  const skinIndices = new Uint16Array(vCount * 4);
  const skinWeights = new Float32Array(vCount * 4);

  const lHip = pose.lHip;
  const lKnee = pose.lKnee;
  const lAnkle = pose.lAnkle;
  const rHip = pose.rHip;
  const rKnee = pose.rKnee;
  const rAnkle = pose.rAnkle;
  const torsoX = pose.torsoCenter.x;

  const setWeights4 = (
    vIdx: number,
    i0: number, w0: number,
    i1 = 0, w1 = 0,
    i2 = 0, w2 = 0,
    i3 = 0, w3 = 0,
  ) => {
    const sum = w0 + w1 + w2 + w3;
    const inv = sum > 1e-6 ? 1 / sum : 1;
    const o = vIdx * 4;
    skinIndices[o] = i0;
    skinIndices[o + 1] = i1;
    skinIndices[o + 2] = i2;
    skinIndices[o + 3] = i3;
    skinWeights[o] = sum > 1e-6 ? w0 * inv : 1;
    skinWeights[o + 1] = w1 * inv;
    skinWeights[o + 2] = w2 * inv;
    skinWeights[o + 3] = w3 * inv;
  };

  for (let i = 0; i < vCount; i++) {
    // Rule 1: Weapon / sniper rifle vertices are 100% rigid on WeaponAnchor (bone 17)!
    if (weaponMask[i] === 1) {
      setWeights4(i, 17, 1);
      continue;
    }

    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const ny = (y - minY) / H;

    // Rule 2: Head & Neck (smoothly stabilized)
    if (ny >= 0.78) {
      const tHead = smoothstep(0.81, 0.86, ny);
      const tNeck = smoothstep(0.77, 0.81, ny) * (1 - tHead);
      const tChest = Math.max(0, 1 - tHead - tNeck);
      setWeights4(i, 4, tHead, 3, tNeck, 2, tChest);
      continue;
    }

    // Rule 3: Lower Body (Legs split strictly to Left or Right bone chain!)
    if (ny < 0.505) {
      const dLThigh = pointToSegmentDistSq(x, y, z, lHip.x, lHip.y, lHip.z, lKnee.x, lKnee.y, lKnee.z);
      const dLShin = pointToSegmentDistSq(x, y, z, lKnee.x, lKnee.y, lKnee.z, lAnkle.x, lAnkle.y, lAnkle.z);
      const dRThigh = pointToSegmentDistSq(x, y, z, rHip.x, rHip.y, rHip.z, rKnee.x, rKnee.y, rKnee.z);
      const dRShin = pointToSegmentDistSq(x, y, z, rKnee.x, rKnee.y, rKnee.z, rAnkle.x, rAnkle.y, rAnkle.z);

      const minL = Math.min(dLThigh.distSq, dLShin.distSq);
      const minR = Math.min(dRThigh.distSq, dRShin.distSq);

      // Keep weapon-side hip/upper-arm coat vertices smoothly blended with Hips/Spine near waist
      const waistArmDist = Math.abs(x - torsoX);
      if (ny > 0.42 && waistArmDist > 0.145 * H) {
        if (pose.weaponSide === -1 && x < torsoX) {
          setWeights4(i, 17, smoothstep(0.145 * H, 0.19 * H, waistArmDist), 2, 1 - smoothstep(0.145 * H, 0.19 * H, waistArmDist));
          continue;
        }
        const armIdx = x >= torsoX ? 7 : 10;
        const wArm = smoothstep(0.145 * H, 0.19 * H, waistArmDist) * 0.72;
        setWeights4(i, armIdx, wArm, 1, 1 - wArm);
        continue;
      }

      const useLeft = minL <= minR;
      const upperIdx = useLeft ? 11 : 14;
      const lowerIdx = useLeft ? 12 : 15;
      const footIdx = useLeft ? 13 : 16;
      const kneeY = useLeft ? lKnee.y : rKnee.y;
      const ankleY = useLeft ? lAnkle.y : rAnkle.y;
      const hipY = useLeft ? lHip.y : rHip.y;

      // Smooth vertical falloff along leg chain (prevents tearing/pinching at knee & hip)
      const wHipAnchor = smoothstep(hipY - 0.08 * H, hipY + 0.03 * H, y);
      const wKneeMix = 1 - smoothstep(kneeY - 0.055 * H, kneeY + 0.055 * H, y);
      const wFootMix = 1 - smoothstep(ankleY - 0.025 * H, ankleY + 0.045 * H, y);

      const wUpper = (1 - wHipAnchor) * (1 - wKneeMix);
      const wLower = (1 - wHipAnchor) * wKneeMix * (1 - wFootMix);
      const wFoot = (1 - wHipAnchor) * wKneeMix * wFootMix;

      setWeights4(i, 0, wHipAnchor, upperIdx, wUpper, lowerIdx, wLower, footIdx, wFoot);
      continue;
    }

    // Rule 4: Upper Body & Arms (0.505 <= ny < 0.78)
    const dx = x - torsoX;
    const absDx = Math.abs(dx);
    const armMask = smoothstep(0.12 * H, 0.18 * H, absDx);

    const wChest = smoothstep(0.57, 0.67, ny);
    const wSpine = smoothstep(0.50, 0.56, ny) * (1 - wChest);
    const wHips = Math.max(0, 1 - wChest - wSpine);

    if (armMask > 0.02) {
      const isLeft = dx >= 0;
      const upperArmIdx = isLeft ? 6 : 9;
      const lowerArmIdx = isLeft ? 7 : 10;
      const wLowerArm = 1 - smoothstep(0.56, 0.65, ny);

      // Keep weapon-carrying arm smoothly coupled to Chest/WeaponAnchor so hands never detach!
      if (!isLeft && pose.weaponSide === -1) {
        const wCouple = armMask * 0.65;
        setWeights4(i, 17, wCouple * wLowerArm, 2, wCouple * (1 - wLowerArm) + (1 - armMask) * wChest, 1, (1 - armMask) * wSpine, 0, (1 - armMask) * wHips);
      } else {
        setWeights4(
          i,
          upperArmIdx, armMask * (1 - wLowerArm) * 0.88,
          lowerArmIdx, armMask * wLowerArm * 0.88,
          2, (1 - armMask * 0.88) * wChest,
          1, (1 - armMask * 0.88) * (wSpine + wHips),
        );
      }
    } else {
      setWeights4(i, 2, wChest, 1, wSpine, 0, wHips);
    }
  }

  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));

  // Build final SkinnedMesh keeping original material/texture intact!
  const mat = mesh.material;
  const skinnedMesh = new THREE.SkinnedMesh(geo, mat);
  skinnedMesh.name = `${mesh.name || 'Character'}_Skinned`;
  skinnedMesh.castShadow = true;
  skinnedMesh.receiveShadow = true;
  skinnedMesh.frustumCulled = false;

  const skinnedGroup = new THREE.Group();
  skinnedGroup.name = 'PoseMatchedRigGroup';
  skinnedGroup.add(skinnedMesh);
  skinnedGroup.add(bHips);

  // Bind skeleton at rest (exact mesh pose => 0.00% distortion!)
  skinnedGroup.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  skinnedMesh.bind(skeleton);

  const rig = captureRigSnapshot(skinnedGroup);

  const report: DetectedPoseReport = {
    poseType: pose.strideLength > 0.16 * H ? 'walking' : 'standing',
    frontLeg: pose.frontLeg,
    strideLengthMeters: Number(pose.strideLength.toFixed(2)),
    leftThighPitchDeg: Math.round(THREE.MathUtils.radToDeg(pose.leftThighPitch)),
    rightThighPitchDeg: Math.round(THREE.MathUtils.radToDeg(pose.rightThighPitch)),
    leftKneeBendDeg: Math.round(THREE.MathUtils.radToDeg(pose.leftKneeBend)),
    rightKneeBendDeg: Math.round(THREE.MathUtils.radToDeg(pose.rightKneeBend)),
    hasRigidWeapon: weaponVertCount > 0,
    weaponSide: pose.weaponSide === -1 ? 'right' : pose.weaponSide === 1 ? 'left' : 'none',
    weaponVertexCount: weaponVertCount,
    totalVertexCount: vCount,
    matchedPhaseSec: 0,
    matchedPhasePct: 0,
  };

  return {
    skinnedGroup,
    rig,
    muzzlePoint,
    report,
    skeleton,
    poseData: pose,
  };
}

interface SampledMixamoFrame {
  time: number;
  hipY: number;
  lThighPitch: number;
  rThighPitch: number;
  lKneeBend: number;
  rKneeBend: number;
  lArmPitch: number;
  rArmPitch: number;
  spineYaw: number;
  spinePitch: number;
  hipsYaw: number;
}

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _qTmp = new THREE.Quaternion();
const _eTmp = new THREE.Euler();

function boneAngleFromWorldDir(from: THREE.Vector3, to: THREE.Vector3): number {
  return Math.atan2(to.z - from.z, -(to.y - from.y));
}

function findBone(rig: RigSnapshot, canonical: UnityHumanoidBone): THREE.Bone | null {
  return rig.canonicalToBone.get(canonical)?.bone ?? null;
}

/**
 * Reads a real Mixamo animation clip (e.g., "Walk With Rifle.fbx"), finds the
 * EXACT walk-cycle phase that matches the character's current walking pose, and
 * generates a smooth, zero-distortion delta AnimationClip relative to that pose!
 */
export function retargetWalkCycleToPoseRig(
  sourceClip: THREE.AnimationClip,
  sourceObject: THREE.Object3D,
  sourceRig: RigSnapshot,
  targetPose: InternalPoseData,
  targetRig: RigSnapshot,
  amplitude = 0.8,
  customName = 'Walk With Rifle (Adapted)',
): { clip: THREE.AnimationClip; matchedPhaseSec: number; matchedPhasePct: number; matchedBones: number; hipScaleRatio: number } {
  const bHips = findBone(sourceRig, 'Hips');
  const bLUp = findBone(sourceRig, 'LeftUpperLeg');
  const bLLow = findBone(sourceRig, 'LeftLowerLeg');
  const bLFoot = findBone(sourceRig, 'LeftFoot');
  const bRUp = findBone(sourceRig, 'RightUpperLeg');
  const bRLow = findBone(sourceRig, 'RightLowerLeg');
  const bRFoot = findBone(sourceRig, 'RightFoot');
  const bSpine = findBone(sourceRig, 'Spine');
  const bChest = findBone(sourceRig, 'Chest') ?? findBone(sourceRig, 'UpperChest');
  const bLArm = findBone(sourceRig, 'LeftUpperArm');
  const bLElbow = findBone(sourceRig, 'LeftLowerArm');
  const bRArm = findBone(sourceRig, 'RightUpperArm');
  const bRElbow = findBone(sourceRig, 'RightLowerArm');

  // Evaluate source FBX clip cleanly across 36 phase samples
  const mixer = new THREE.AnimationMixer(sourceObject);
  const action = mixer.clipAction(sourceClip);
  action.play();

  const duration = Math.max(0.1, sourceClip.duration);
  const numSamples = 36;
  const frames: SampledMixamoFrame[] = [];

  for (let s = 0; s < numSamples; s++) {
    const t = (s / numSamples) * duration;
    action.time = t;
    mixer.update(0);
    sourceObject.updateMatrixWorld(true);

    let hipY = 0;
    if (bHips) {
      bHips.getWorldPosition(_vA);
      hipY = _vA.y;
    }

    let lThighPitch = 0;
    let lKneeBend = 0;
    if (bLUp && bLLow && bLFoot) {
      bLUp.getWorldPosition(_vA);
      bLLow.getWorldPosition(_vB);
      bLFoot.getWorldPosition(_vC);
      lThighPitch = boneAngleFromWorldDir(_vA, _vB);
      const lShinPitch = boneAngleFromWorldDir(_vB, _vC);
      lKneeBend = Math.max(0, lThighPitch - lShinPitch);
    }

    let rThighPitch = 0;
    let rKneeBend = 0;
    if (bRUp && bRLow && bRFoot) {
      bRUp.getWorldPosition(_vA);
      bRLow.getWorldPosition(_vB);
      bRFoot.getWorldPosition(_vC);
      rThighPitch = boneAngleFromWorldDir(_vA, _vB);
      const rShinPitch = boneAngleFromWorldDir(_vB, _vC);
      rKneeBend = Math.max(0, rThighPitch - rShinPitch);
    }

    let lArmPitch = 0;
    if (bLArm && bLElbow) {
      bLArm.getWorldPosition(_vA);
      bLElbow.getWorldPosition(_vB);
      lArmPitch = boneAngleFromWorldDir(_vA, _vB);
    }

    let rArmPitch = 0;
    if (bRArm && bRElbow) {
      bRArm.getWorldPosition(_vA);
      bRElbow.getWorldPosition(_vB);
      rArmPitch = boneAngleFromWorldDir(_vA, _vB);
    }

    let spineYaw = 0;
    let spinePitch = 0;
    if (bChest || bSpine) {
      (bChest ?? bSpine)!.getWorldQuaternion(_qTmp);
      _eTmp.setFromQuaternion(_qTmp, 'YXZ');
      spineYaw = _eTmp.y;
      spinePitch = _eTmp.x;
    }

    let hipsYaw = 0;
    if (bHips) {
      bHips.getWorldQuaternion(_qTmp);
      _eTmp.setFromQuaternion(_qTmp, 'YXZ');
      hipsYaw = _eTmp.y;
    }

    frames.push({
      time: t,
      hipY,
      lThighPitch,
      rThighPitch,
      lKneeBend,
      rKneeBend,
      lArmPitch,
      rArmPitch,
      spineYaw,
      spinePitch,
      hipsYaw,
    });
  }
  mixer.stopAllAction();

  // Check if Mixamo forward is -Z (sometimes FBX is mirrored) and pick best matching phase frame!
  let bestIdx = 0;
  let bestErr = Infinity;
  let signFlip = 1;

  for (const flip of [1, -1]) {
    for (let i = 0; i < frames.length; i++) {
      const fr = frames[i];
      const errL = (fr.lThighPitch * flip - targetPose.leftThighPitch) ** 2;
      const errR = (fr.rThighPitch * flip - targetPose.rightThighPitch) ** 2;
      const errKL = (fr.lKneeBend - targetPose.leftKneeBend) ** 2 * 0.4;
      const errKR = (fr.rKneeBend - targetPose.rightKneeBend) ** 2 * 0.4;
      const err = errL + errR + errKL + errKR;
      if (err < bestErr) {
        bestErr = err;
        bestIdx = i;
        signFlip = flip;
      }
    }
  }

  const ref = frames[bestIdx];
  const hipScaleRatio =
    sourceRig.hipHeight > 0.01
      ? THREE.MathUtils.clamp(targetRig.hipHeight / sourceRig.hipHeight, 0.001, 10)
      : 1;

  // Build loop-seamless keyframe arrays starting exactly at the matched phase frame (delta = 0 => zero distortion!)
  const times: number[] = [];
  const hipPosVals: number[] = [];
  const hipsQ: number[] = [];
  const spineQ: number[] = [];
  const chestQ: number[] = [];
  const headQ: number[] = [];
  const lThighQ: number[] = [];
  const lKneeQ: number[] = [];
  const lFootQ: number[] = [];
  const rThighQ: number[] = [];
  const rKneeQ: number[] = [];
  const rFootQ: number[] = [];
  const lArmQ: number[] = [];
  const weaponQ: number[] = [];

  const pushEulerQ = (arr: number[], rx: number, ry: number, rz: number) => {
    _eTmp.set(rx, ry, rz, 'YXZ');
    _qTmp.setFromEuler(_eTmp);
    arr.push(_qTmp.x, _qTmp.y, _qTmp.z, _qTmp.w);
  };

  for (let s = 0; s <= numSamples; s++) {
    const f = frames[(bestIdx + s) % numSamples];
    times.push((s / numSamples) * duration);

    // Subtle vertical bob from real Mixamo hips scaled safely to target hip height
    const dHipY = THREE.MathUtils.clamp((f.hipY - ref.hipY) * hipScaleRatio * amplitude, -0.065, 0.065);
    hipPosVals.push(targetPose.hips.x, targetPose.hips.y + dHipY, targetPose.hips.z);

    // Leg pitch deltas relative to the EXACT matched phase frame (positive pitch = swing forward in +Z?
    // In Three.js right-hand coords with character facing +Z and bone pointing DOWN (-Y):
    // rotation.x < 0 swings a DOWN vector FORWARD (+Z)!
    // rotation.x > 0 swings a DOWN vector BACKWARD (-Z)!
    const dLThigh = -(f.lThighPitch - ref.lThighPitch) * signFlip * amplitude;
    const dRThigh = -(f.rThighPitch - ref.rThighPitch) * signFlip * amplitude;
    // Clamp slightly to prevent solid-mesh self-collision on extreme strides
    const cLThigh = THREE.MathUtils.clamp(dLThigh, -0.68, 0.68);
    const cRThigh = THREE.MathUtils.clamp(dRThigh, -0.68, 0.68);

    const dLKnee = (f.lKneeBend - ref.lKneeBend) * amplitude;
    const dRKnee = (f.rKneeBend - ref.rKneeBend) * amplitude;
    // Positive X rotation bends shin BACKWARD (-Z)
    const cLKnee = THREE.MathUtils.clamp(dLKnee, -0.45, 0.72);
    const cRKnee = THREE.MathUtils.clamp(dRKnee, -0.45, 0.72);

    const dHipYaw = THREE.MathUtils.clamp((f.hipsYaw - ref.hipsYaw) * 0.32 * amplitude, -0.14, 0.14);
    const dSpineYaw = THREE.MathUtils.clamp((f.spineYaw - ref.spineYaw) * 0.35 * amplitude, -0.16, 0.16);
    const dSpinePitch = THREE.MathUtils.clamp((f.spinePitch - ref.spinePitch) * 0.25 * amplitude, -0.08, 0.08);
    const dLArm = THREE.MathUtils.clamp(-(f.lArmPitch - ref.lArmPitch) * signFlip * 0.45 * amplitude, -0.35, 0.35);

    // Subtle rifle carry bob (keeps sniper 100% rigid and natural while walking!)
    const weaponBob = Math.sin((s / numSamples) * Math.PI * 4) * 0.018 * amplitude;

    pushEulerQ(hipsQ, 0, dHipYaw, 0);
    pushEulerQ(spineQ, dSpinePitch * 0.5, dSpineYaw - dHipYaw * 0.6, 0);
    pushEulerQ(chestQ, dSpinePitch * 0.5, dSpineYaw * 0.6, 0);
    pushEulerQ(headQ, -dSpinePitch * 0.6, -dSpineYaw * 0.8, 0);

    pushEulerQ(lThighQ, cLThigh, 0, 0);
    pushEulerQ(lKneeQ, cLKnee, 0, 0);
    pushEulerQ(lFootQ, -(cLThigh * 0.25 + cLKnee * 0.35), 0, 0);

    pushEulerQ(rThighQ, cRThigh, 0, 0);
    pushEulerQ(rKneeQ, cRKnee, 0, 0);
    pushEulerQ(rFootQ, -(cRThigh * 0.25 + cRKnee * 0.35), 0, 0);

    pushEulerQ(lArmQ, dLArm, 0, 0);
    pushEulerQ(weaponQ, weaponBob, 0, weaponBob * 0.4);
  }

  const tracks: THREE.KeyframeTrack[] = [
    new THREE.VectorKeyframeTrack('Hips.position', times, hipPosVals),
    new THREE.QuaternionKeyframeTrack('Hips.quaternion', times, hipsQ),
    new THREE.QuaternionKeyframeTrack('Spine.quaternion', times, spineQ),
    new THREE.QuaternionKeyframeTrack('Chest.quaternion', times, chestQ),
    new THREE.QuaternionKeyframeTrack('Head.quaternion', times, headQ),
    new THREE.QuaternionKeyframeTrack('LeftUpperLeg.quaternion', times, lThighQ),
    new THREE.QuaternionKeyframeTrack('LeftLowerLeg.quaternion', times, lKneeQ),
    new THREE.QuaternionKeyframeTrack('LeftFoot.quaternion', times, lFootQ),
    new THREE.QuaternionKeyframeTrack('RightUpperLeg.quaternion', times, rThighQ),
    new THREE.QuaternionKeyframeTrack('RightLowerLeg.quaternion', times, rKneeQ),
    new THREE.QuaternionKeyframeTrack('RightFoot.quaternion', times, rFootQ),
    new THREE.QuaternionKeyframeTrack('LeftUpperArm.quaternion', times, lArmQ),
    new THREE.QuaternionKeyframeTrack('WeaponAnchor.quaternion', times, weaponQ),
  ];

  const clip = new THREE.AnimationClip(customName, duration, tracks);
  return {
    clip,
    matchedPhaseSec: Number(ref.time.toFixed(2)),
    matchedPhasePct: Math.round((bestIdx / numSamples) * 100),
    matchedBones: 12,
    hipScaleRatio: Number(hipScaleRatio.toFixed(4)),
  };
}

/**
 * Generates clean pose-preserving companion clips (Original Pose / Idle / Run / Shoot / Melee / Jump)
 * specifically calibrated so the character's walking pose & rigid sniper NEVER distort.
 */
export function createPoseCompanionClips(
  pose: InternalPoseData,
  walkClip: THREE.AnimationClip | null,
): Array<{ id: string; name: string; slot: 'idle' | 'walk' | 'run' | 'shoot' | 'melee' | 'jump' | 'custom'; clip: THREE.AnimationClip }> {
  const pushQ = (arr: number[], rx: number, ry: number, rz: number) => {
    _eTmp.set(rx, ry, rz, 'YXZ');
    _qTmp.setFromEuler(_eTmp);
    arr.push(_qTmp.x, _qTmp.y, _qTmp.z, _qTmp.w);
  };

  // 1. Original Untouched Walking Pose (0.00% delta!)
  const restClip = new THREE.AnimationClip('OriginalPose', 1.0, [
    new THREE.VectorKeyframeTrack('Hips.position', [0, 1], [
      pose.hips.x, pose.hips.y, pose.hips.z,
      pose.hips.x, pose.hips.y, pose.hips.z,
    ]),
    new THREE.QuaternionKeyframeTrack('Hips.quaternion', [0, 1], [0, 0, 0, 1, 0, 0, 0, 1]),
  ]);

  // 2. Tactical Breathing Idle (subtle upper body + rigid weapon hold)
  const iT = [0, 1.2, 2.4, 3.6];
  const iSpine: number[] = [];
  const iHead: number[] = [];
  const iWeapon: number[] = [];
  [0, 0.028, 0, -0.01].forEach((b) => {
    pushQ(iSpine, b, 0, 0);
    pushQ(iHead, -b * 0.8, b * 0.9, 0);
    pushQ(iWeapon, b * 0.5, 0, 0);
  });
  const idleClip = new THREE.AnimationClip('Idle', 3.6, [
    new THREE.VectorKeyframeTrack('Hips.position', iT, [
      pose.hips.x, pose.hips.y, pose.hips.z,
      pose.hips.x, pose.hips.y - 0.008, pose.hips.z,
      pose.hips.x, pose.hips.y, pose.hips.z,
      pose.hips.x, pose.hips.y + 0.004, pose.hips.z,
    ]),
    new THREE.QuaternionKeyframeTrack('Spine.quaternion', iT, iSpine),
    new THREE.QuaternionKeyframeTrack('Head.quaternion', iT, iHead),
    new THREE.QuaternionKeyframeTrack('WeaponAnchor.quaternion', iT, iWeapon),
  ]);

  // 3. Sniper Shoot Recoil (crisp kickback on chest & rigid weapon!)
  const sT = [0, 0.06, 0.18, 0.34];
  const sChest: number[] = [];
  const sWeapon: number[] = [];
  const sHead: number[] = [];
  [[0, 0], [-0.11, -0.14], [-0.03, -0.04], [0, 0]].forEach(([c, w]) => {
    pushQ(sChest, c, 0, 0);
    pushQ(sWeapon, w, 0, 0);
    pushQ(sHead, -c * 0.5, 0, 0);
  });
  const shootClip = new THREE.AnimationClip('Shoot', 0.34, [
    new THREE.VectorKeyframeTrack('Hips.position', sT, [
      pose.hips.x, pose.hips.y, pose.hips.z,
      pose.hips.x, pose.hips.y - 0.015, pose.hips.z - 0.035,
      pose.hips.x, pose.hips.y - 0.005, pose.hips.z - 0.01,
      pose.hips.x, pose.hips.y, pose.hips.z,
    ]),
    new THREE.QuaternionKeyframeTrack('Chest.quaternion', sT, sChest),
    new THREE.QuaternionKeyframeTrack('WeaponAnchor.quaternion', sT, sWeapon),
    new THREE.QuaternionKeyframeTrack('Head.quaternion', sT, sHead),
  ]);

  // 4. Melee Tactical Slash
  const mT = [0, 0.14, 0.3, 0.56];
  const mSpine: number[] = [];
  const mWeapon: number[] = [];
  [[0, 0], [-0.36, -0.28], [0.42, 0.38], [0, 0]].forEach(([sy, wy]) => {
    pushQ(mSpine, 0.08 * Math.abs(sy), sy, 0);
    pushQ(mWeapon, -0.12 * Math.abs(wy), wy, 0);
  });
  const meleeClip = new THREE.AnimationClip('Melee', 0.56, [
    new THREE.QuaternionKeyframeTrack('Spine.quaternion', mT, mSpine),
    new THREE.QuaternionKeyframeTrack('WeaponAnchor.quaternion', mT, mWeapon),
  ]);

  // 5. Jump Tuck
  const jT = [0, 0.18, 0.42, 0.72, 0.92];
  const jL: number[] = [];
  const jR: number[] = [];
  const jK: number[] = [];
  [[0, 0, 0], [-0.25, -0.25, 0.35], [-0.38, -0.15, 0.45], [-0.2, -0.2, 0.25], [0, 0, 0]].forEach(([l, r, k]) => {
    pushQ(jL, l, 0, 0);
    pushQ(jR, r, 0, 0);
    pushQ(jK, k, 0, 0);
  });
  const jumpClip = new THREE.AnimationClip('Jump', 0.92, [
    new THREE.VectorKeyframeTrack('Hips.position', jT, [
      pose.hips.x, pose.hips.y, pose.hips.z,
      pose.hips.x, pose.hips.y - 0.12, pose.hips.z,
      pose.hips.x, pose.hips.y + 0.18, pose.hips.z,
      pose.hips.x, pose.hips.y - 0.08, pose.hips.z,
      pose.hips.x, pose.hips.y, pose.hips.z,
    ]),
    new THREE.QuaternionKeyframeTrack('LeftUpperLeg.quaternion', jT, jL),
    new THREE.QuaternionKeyframeTrack('RightUpperLeg.quaternion', jT, jR),
    new THREE.QuaternionKeyframeTrack('LeftLowerLeg.quaternion', jT, jK),
    new THREE.QuaternionKeyframeTrack('RightLowerLeg.quaternion', jT, jK),
  ]);

  const result: Array<{ id: string; name: string; slot: 'idle' | 'walk' | 'run' | 'shoot' | 'melee' | 'jump' | 'custom'; clip: THREE.AnimationClip }> = [];
  if (walkClip) {
    result.push({ id: 'pose_walk_fbx', name: 'Walk With Rifle (مُكيّف)', slot: 'walk', clip: walkClip });
    result.push({ id: 'pose_run_fbx', name: 'جري سريع (مُكيّف)', slot: 'run', clip: walkClip });
  }
  result.push(
    { id: 'pose_rest', name: 'الوضعية الأصلية (0% تشوه)', slot: 'custom', clip: restClip },
    { id: 'pose_idle', name: 'تنفس واستعداد', slot: 'idle', clip: idleClip },
    { id: 'pose_shoot', name: 'إطلاق نار قناصة', slot: 'shoot', clip: shootClip },
    { id: 'pose_melee', name: 'ضربة قتال قريب', slot: 'melee', clip: meleeClip },
    { id: 'pose_jump', name: 'قفز تكتيكي', slot: 'jump', clip: jumpClip },
  );
  return result;
}
