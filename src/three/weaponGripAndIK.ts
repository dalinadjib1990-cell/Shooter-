import * as THREE from 'three';

export interface ArmBonesForIK {
  leftShoulder?: THREE.Object3D | null;
  leftArm: THREE.Object3D;
  leftForeArm: THREE.Object3D;
  leftHand: THREE.Object3D;
  rightHand?: THREE.Object3D | null;
  // Finger bones (Mixamo Desert Warrior has Thumb1..4 & Index1..4 on both hands)
  rightThumb1?: THREE.Object3D | null;
  rightThumb2?: THREE.Object3D | null;
  rightThumb3?: THREE.Object3D | null;
  rightIndex1?: THREE.Object3D | null;
  rightIndex2?: THREE.Object3D | null;
  rightIndex3?: THREE.Object3D | null;
  leftThumb1?: THREE.Object3D | null;
  leftThumb2?: THREE.Object3D | null;
  leftThumb3?: THREE.Object3D | null;
  leftIndex1?: THREE.Object3D | null;
  leftIndex2?: THREE.Object3D | null;
  leftIndex3?: THREE.Object3D | null;
}

export function collectArmBonesForIK(model: THREE.Object3D): ArmBonesForIK | null {
  const leftArm = model.getObjectByName('mixamorigLeftArm');
  const leftForeArm = model.getObjectByName('mixamorigLeftForeArm');
  const leftHand = model.getObjectByName('mixamorigLeftHand');
  if (!leftArm || !leftForeArm || !leftHand) return null;

  return {
    leftShoulder: model.getObjectByName('mixamorigLeftShoulder') ?? null,
    leftArm,
    leftForeArm,
    leftHand,
    rightHand: model.getObjectByName('mixamorigRightHand') ?? null,
    rightThumb1: model.getObjectByName('mixamorigRightHandThumb1') ?? null,
    rightThumb2: model.getObjectByName('mixamorigRightHandThumb2') ?? null,
    rightThumb3: model.getObjectByName('mixamorigRightHandThumb3') ?? null,
    rightIndex1: model.getObjectByName('mixamorigRightHandIndex1') ?? null,
    rightIndex2: model.getObjectByName('mixamorigRightHandIndex2') ?? null,
    rightIndex3: model.getObjectByName('mixamorigRightHandIndex3') ?? null,
    leftThumb1: model.getObjectByName('mixamorigLeftHandThumb1') ?? null,
    leftThumb2: model.getObjectByName('mixamorigLeftHandThumb2') ?? null,
    leftThumb3: model.getObjectByName('mixamorigLeftHandThumb3') ?? null,
    leftIndex1: model.getObjectByName('mixamorigLeftHandIndex1') ?? null,
    leftIndex2: model.getObjectByName('mixamorigLeftHandIndex2') ?? null,
    leftIndex3: model.getObjectByName('mixamorigLeftHandIndex3') ?? null,
  };
}

// The model has only Thumb + Index chains, and the Index chain skins all four fingers,
// so it must curl far enough to close the whole hand. Angles are radians about local +X.
const curl = (angle: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), angle);
const thumb = (x: number, z: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, 0, z, 'ZXY'));

const RIGHT_GRIP_QUATS = {
  thumb1: thumb(0.65, -0.3), thumb2: curl(0.45), thumb3: curl(0.35),
  index1: curl(0.95), index2: curl(1.25), index3: curl(0.75),
};

const RIGHT_PISTOL_QUATS = {
  thumb1: thumb(0.6, -0.3), thumb2: curl(0.4), thumb3: curl(0.3),
  index1: curl(1.0), index2: curl(1.3), index3: curl(0.8),
};

const LEFT_SUPPORT_QUATS = {
  thumb1: thumb(0.45, 0.3), thumb2: curl(0.3), thumb3: curl(0.2),
  index1: curl(0.7), index2: curl(0.95), index3: curl(0.6),
};

/**
 * Smoothly blends ONLY finger bones into natural trigger-grip / forend-cradle poses.
 * Arms, wrists, and all non-armed combat animations stay completely unaffected when weights = 0.
 */
export function applyWeaponFingerGrip(
  bones: ArmBonesForIK,
  rightWeight: number,
  leftWeight: number,
  isPistol: boolean,
): void {
  const rw = THREE.MathUtils.clamp(rightWeight, 0, 1);
  const lw = THREE.MathUtils.clamp(leftWeight, 0, 1);

  if (rw > 0.005) {
    const rq = isPistol ? RIGHT_PISTOL_QUATS : RIGHT_GRIP_QUATS;
    if (bones.rightThumb1) bones.rightThumb1.quaternion.slerp(rq.thumb1, rw);
    if (bones.rightThumb2) bones.rightThumb2.quaternion.slerp(rq.thumb2, rw);
    if (bones.rightThumb3) bones.rightThumb3.quaternion.slerp(rq.thumb3, rw);
    if (bones.rightIndex1) bones.rightIndex1.quaternion.slerp(rq.index1, rw);
    if (bones.rightIndex2) bones.rightIndex2.quaternion.slerp(rq.index2, rw);
    if (bones.rightIndex3) bones.rightIndex3.quaternion.slerp(rq.index3, rw);
  }

  if (lw > 0.005) {
    if (bones.leftThumb1) bones.leftThumb1.quaternion.slerp(LEFT_SUPPORT_QUATS.thumb1, lw);
    if (bones.leftThumb2) bones.leftThumb2.quaternion.slerp(LEFT_SUPPORT_QUATS.thumb2, lw);
    if (bones.leftThumb3) bones.leftThumb3.quaternion.slerp(LEFT_SUPPORT_QUATS.thumb3, lw);
    if (bones.leftIndex1) bones.leftIndex1.quaternion.slerp(LEFT_SUPPORT_QUATS.index1, lw);
    if (bones.leftIndex2) bones.leftIndex2.quaternion.slerp(LEFT_SUPPORT_QUATS.index2, lw);
    if (bones.leftIndex3) bones.leftIndex3.quaternion.slerp(LEFT_SUPPORT_QUATS.index3, lw);
  }
}

// Reusable scratch math objects (zero allocations per frame)
const _pRoot = new THREE.Vector3();
const _pMid = new THREE.Vector3();
const _pEnd = new THREE.Vector3();
const _targetWrist = new THREE.Vector3();
const _toTarget = new THREE.Vector3();
const _dirToTarget = new THREE.Vector3();
const _poleDir = new THREE.Vector3();
const _bendAxis = new THREE.Vector3();
const _desiredMid = new THREE.Vector3();
const _upperDesired = new THREE.Vector3();
const _foreDesired = new THREE.Vector3();
const _upperCurrent = new THREE.Vector3();
const _foreCurrent = new THREE.Vector3();
const _deltaQ = new THREE.Quaternion();
const _parentWQ = new THREE.Quaternion();
const _curWQ = new THREE.Quaternion();
const _goalWQ = new THREE.Quaternion();
const _handBasis = new THREE.Matrix4();
const _handGoalQ = new THREE.Quaternion();
const _hx = new THREE.Vector3();
const _hy = new THREE.Vector3();
const _hz = new THREE.Vector3();
const _charLeft = new THREE.Vector3();
const _charBack = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);

/**
 * Analytical 2-Bone Law-of-Cosines IK Solver for Desert Warrior's Left Arm (LeftHandIK).
 * Locks the LEFT PALM CENTER strictly onto the active weapon's SupportHandAnchor world position
 * without changing bone lengths, skinning weights, or creating any new skeleton!
 */
export function solveLeftHandIK(
  bones: ArmBonesForIK,
  supportAnchorWorld: THREE.Vector3,
  weaponForwardWorld: THREE.Vector3,
  charForwardWorld: THREE.Vector3,
  weight: number,
  isPistol = false,
): void {
  const w = THREE.MathUtils.clamp(weight, 0, 1);
  if (w <= 0.005) return;

  const { leftArm, leftForeArm, leftHand } = bones;
  leftArm.updateWorldMatrix(true, true);

  leftArm.getWorldPosition(_pRoot);
  leftForeArm.getWorldPosition(_pMid);
  leftHand.getWorldPosition(_pEnd);

  const lenUpper = _pRoot.distanceTo(_pMid);
  const lenFore = _pMid.distanceTo(_pEnd);
  if (lenUpper < 0.01 || lenFore < 0.01) return;

  _charLeft.crossVectors(_worldUp, charForwardWorld).normalize();
  // Desired hand orientation: +Y = fingers (across the handguard), +Z = palm facing up
  _hy
    .copy(weaponForwardWorld)
    .normalize()
    .multiplyScalar(isPistol ? 0.55 : 0.25)
    .addScaledVector(_worldUp, isPistol ? 0.35 : 0.62)
    .addScaledVector(_charLeft, -0.74)
    .normalize();
  _hz.copy(_worldUp).addScaledVector(_charLeft, -0.35).normalize();
  _hx.crossVectors(_hy, _hz).normalize();
  _hz.crossVectors(_hx, _hy).normalize();
  _handBasis.makeBasis(_hx, _hy, _hz);
  _handGoalQ.setFromRotationMatrix(_handBasis);

  // Wrist sits one palm-length behind the anchor and slightly under it, so the PALM touches the forend
  const palmDist = Math.min(lenFore * 0.36, lenUpper * 0.44);
  _targetWrist
    .copy(supportAnchorWorld)
    .addScaledVector(_hy, -palmDist * 0.72)
    .addScaledVector(_hz, -palmDist * 0.3);

  // Pull slightly closer if weapon sits very far downrange so arm never hyper-extends/pops
  _toTarget.copy(_targetWrist).sub(_pRoot);
  const rawDist = _toTarget.length();
  const minDist = Math.abs(lenUpper - lenFore) + 0.025;
  const maxDist = (lenUpper + lenFore) * 0.985;
  const dist = THREE.MathUtils.clamp(rawDist, minDist, maxDist);
  if (rawDist < 0.0001) return;
  _dirToTarget.copy(_toTarget).divideScalar(rawDist);

  // Exact Law-of-Cosines elbow position along natural downward-outward pole vector!
  _charBack.copy(charForwardWorld).negate().normalize();
  _poleDir
    .set(0, -1.0, 0)
    .addScaledVector(_charLeft, isPistol ? 0.35 : 0.72)
    .addScaledVector(_charBack, 0.25)
    .normalize();

  // Make bend axis perpendicular to shoulder->target line using pole hint
  _bendAxis.copy(_poleDir).addScaledVector(_dirToTarget, -_poleDir.dot(_dirToTarget));
  if (_bendAxis.lengthSq() < 0.0001) {
    _bendAxis.set(0, -1, 0);
  } else {
    _bendAxis.normalize();
  }

  const cosAngle = THREE.MathUtils.clamp(
    (lenUpper * lenUpper + dist * dist - lenFore * lenFore) / (2 * lenUpper * dist),
    -1,
    1,
  );
  const along = lenUpper * cosAngle;
  const perp = Math.sqrt(Math.max(0, lenUpper * lenUpper - along * along));

  _desiredMid
    .copy(_pRoot)
    .addScaledVector(_dirToTarget, along)
    .addScaledVector(_bendAxis, perp);

  // 1) Rotate LeftArm in world space so UpperArm points strictly toward _desiredMid
  _upperCurrent.copy(_pMid).sub(_pRoot).normalize();
  _upperDesired.copy(_desiredMid).sub(_pRoot).normalize();
  _deltaQ.setFromUnitVectors(_upperCurrent, _upperDesired);
  leftArm.getWorldQuaternion(_curWQ);
  _goalWQ.copy(_deltaQ).multiply(_curWQ);
  if (w < 0.999) _goalWQ.copy(_curWQ).slerp(_goalWQ, w);
  if (leftArm.parent) {
    leftArm.parent.getWorldQuaternion(_parentWQ);
    leftArm.quaternion.copy(_parentWQ).invert().multiply(_goalWQ);
  }
  leftArm.updateWorldMatrix(true, true);

  // 2) Rotate LeftForeArm in world space so ForeArm points strictly toward _targetWrist
  leftForeArm.getWorldPosition(_pMid);
  leftHand.getWorldPosition(_pEnd);
  _foreCurrent.copy(_pEnd).sub(_pMid).normalize();
  _foreDesired.copy(_targetWrist).sub(_pMid).normalize();
  _deltaQ.setFromUnitVectors(_foreCurrent, _foreDesired);
  leftForeArm.getWorldQuaternion(_curWQ);
  _goalWQ.copy(_deltaQ).multiply(_curWQ);
  if (w < 0.999) _goalWQ.copy(_curWQ).slerp(_goalWQ, w);
  if (leftForeArm.parent) {
    leftForeArm.parent.getWorldQuaternion(_parentWQ);
    leftForeArm.quaternion.copy(_parentWQ).invert().multiply(_goalWQ);
  }
  leftForeArm.updateWorldMatrix(true, true);

  // 3) Turn the wrist to the same orientation that was used to place it
  if (leftHand.parent) {
    leftHand.getWorldQuaternion(_curWQ);
    _goalWQ.copy(_curWQ).slerp(_handGoalQ, w);
    leftHand.parent.getWorldQuaternion(_parentWQ);
    leftHand.quaternion.copy(_parentWQ).invert().multiply(_goalWQ);
  }
}

export const UPPER_BODY_BONE_RE = /Spine|Neck|Head|Shoulder|Arm|ForeArm|Hand|Thumb|Index/i;

/**
 * Generates a real `armed_run` clip by blending:
 *   - Lower body + energetic vertical bounce from `sprintClip` (`proc_sprint`)
 *   - Upper body + shoulders + arms + hands + curled fingers from `walkRifleClip` (real Mixamo `walk_rifle`!)
 * Preserves the exact skeleton, skinning weights, and combat animations with zero distortion.
 */
export function buildArmedRunClip(
  sprintClip: THREE.AnimationClip,
  walkRifleClip: THREE.AnimationClip,
): THREE.AnimationClip {
  const tracks: THREE.KeyframeTrack[] = [];
  const dur = sprintClip.duration;

  // Lower body & root hip bounce strictly from sprintClip
  for (const tr of sprintClip.tracks) {
    const bone = tr.name.split('.')[0];
    if (!UPPER_BODY_BONE_RE.test(bone)) {
      tracks.push(tr.clone());
    }
  }

  // Real Mixamo rifle-holding upper body sampled smoothly over sprintClip duration
  const sampleTimes = [0, dur * 0.25, dur * 0.5, dur * 0.75, dur];
  const leanFwd = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.14, 0, 0));
  const tmpQ = new THREE.Quaternion();

  for (const tr of walkRifleClip.tracks) {
    if (!(tr instanceof THREE.QuaternionKeyframeTrack)) continue;
    const bone = tr.name.split('.')[0];
    if (!UPPER_BODY_BONE_RE.test(bone)) continue;
    if (!tr.values || tr.values.length < 4) continue;

    // Sample frame 0 (clean Mixamo two-handed rifle hold) with subtle forward combat run lean on Spine
    const vals: number[] = [];
    for (let i = 0; i < sampleTimes.length; i++) {
      tmpQ.set(tr.values[0], tr.values[1], tr.values[2], tr.values[3]);
      if (bone === 'mixamorigSpine') {
        const sway = Math.sin((i / (sampleTimes.length - 1)) * Math.PI * 2) * 0.04;
        const bobQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, sway, 0));
        tmpQ.multiply(leanFwd).multiply(bobQ);
      } else if (bone === 'mixamorigHead') {
        tmpQ.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.1, 0, 0)));
      }
      vals.push(tmpQ.x, tmpQ.y, tmpQ.z, tmpQ.w);
    }
    tracks.push(new THREE.QuaternionKeyframeTrack(tr.name, sampleTimes, vals));
  }

  return new THREE.AnimationClip('armed_run', dur, tracks);
}
