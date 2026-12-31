import * as THREE from 'three';
import { UPPER_BODY_BONE_RE } from './weaponGripAndIK';

const boneOf = (track: THREE.KeyframeTrack) => track.name.split('.')[0];

/**
 * Builds a weapon-holding clip: legs from `lower`, arms and torso from the forward-facing
 * `rifle_fire` clip. The Mixamo source stands turned far off the body's forward axis, so the
 * spine is turned to a natural rifle stance (weaponHold then brings both hands to the gun).
 * `armDrop` (radians) lowers both arms from the shouldered aim into a low-ready carry.
 */
export function buildForwardArmedClip(
  model: THREE.Object3D,
  id: string,
  lower: THREE.AnimationClip,
  upper: THREE.AnimationClip,
  armDrop: number,
): THREE.AnimationClip {
  const tracks = lower.tracks.filter((t) => !UPPER_BODY_BONE_RE.test(boneOf(t))).map((t) => t.clone());

  for (const t of upper.tracks) {
    if (!(t instanceof THREE.QuaternionKeyframeTrack) || !UPPER_BODY_BONE_RE.test(boneOf(t))) continue;
    // Same source for legs and torso keeps its motion; otherwise hold the first frame steady
    if (lower === upper) tracks.push(t.clone());
    else {
      const q = Array.from(t.values.slice(0, 4));
      tracks.push(new THREE.QuaternionKeyframeTrack(t.name, [0, lower.duration], [...q, ...q]));
    }
  }

  const clip = new THREE.AnimationClip(id, lower.duration, tracks);

  // Turns one bone by a rotation expressed in model space, on every key of its track
  const turn = (boneName: string, rotation: (model: THREE.Object3D) => THREE.Quaternion) => {
    const mixer = new THREE.AnimationMixer(model);
    mixer.clipAction(clip).play();
    mixer.update(0);
    model.updateMatrixWorld(true);

    const bone = model.getObjectByName(boneName);
    const track = clip.tracks.find((t) => t.name === `${boneName}.quaternion`);
    if (bone?.parent && track) {
      const modelInv = model.getWorldQuaternion(new THREE.Quaternion()).invert();
      const parent = bone.parent.getWorldQuaternion(new THREE.Quaternion()).premultiply(modelInv);
      const delta = parent.clone().invert().multiply(rotation(model)).multiply(parent);
      const q = new THREE.Quaternion();
      for (let i = 0; i < track.values.length; i += 4) {
        q.fromArray(track.values, i).premultiply(delta).toArray(track.values, i);
      }
    }
    mixer.stopAllAction();
    mixer.uncacheRoot(model);
  };

  // Angle the torso like a rifle stance (support shoulder ~30° ahead) and keep the eyes where they were
  const STANCE = 0.52;
  let extra = 0;
  turn('mixamorigSpine', (root) => {
    const at = (name: string) =>
      root.worldToLocal(root.getObjectByName(name)?.getWorldPosition(new THREE.Vector3()) ?? new THREE.Vector3());
    const hands = at('mixamorigLeftHand').sub(at('mixamorigRightHand'));
    const shoulders = at('mixamorigLeftArm').sub(at('mixamorigRightArm'));
    const stance = Math.atan2(shoulders.z, shoulders.x) - STANCE;
    extra = stance + Math.atan2(hands.x, hands.z);
    return new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), stance);
  });
  turn('mixamorigNeck', () => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -extra));

  if (armDrop) {
    const lowered = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), armDrop);
    turn('mixamorigRightArm', () => lowered);
    turn('mixamorigLeftArm', () => lowered);
  }
  return clip;
}

/**
 * A real belly-down crawl (the pack has no FBX for it): the body lies along +Z on the floor,
 * chest and head lifted, knees working out to the sides. `moving` false gives the still prone pose.
 * The model must be in its bind pose when this is called.
 */
export function buildProneClip(model: THREE.Object3D, id: string, moving: boolean): THREE.AnimationClip {
  const bones: THREE.Object3D[] = [];
  model.traverse((o) => {
    if (o.name.startsWith('mixamorig')) bones.push(o);
  });
  const saved = bones.map((b) => ({ q: b.quaternion.clone(), p: b.position.clone() }));
  const bone = (n: string) => model.getObjectByName(`mixamorig${n}`);
  const modelRotation = () => model.getWorldQuaternion(new THREE.Quaternion());

  // Rotates a bone by a rotation given in model space
  const turn = (name: string, x: number, y: number, z: number) => {
    const b = bone(name);
    if (!b?.parent) return;
    const parent = b.parent.getWorldQuaternion(new THREE.Quaternion()).premultiply(modelRotation().invert());
    const delta = new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
    b.quaternion.premultiply(parent.clone().invert().multiply(delta).multiply(parent));
    model.updateMatrixWorld(true);
  };
  // Points the segment `name` -> `child` along a model-space direction
  const point = (name: string, child: string, x: number, y: number, z: number) => {
    const b = bone(name);
    const c = bone(child);
    if (!b?.parent || !c) return;
    const from = c.getWorldPosition(new THREE.Vector3()).sub(b.getWorldPosition(new THREE.Vector3())).normalize();
    const to = new THREE.Vector3(x, y, z).normalize().applyQuaternion(modelRotation());
    const world = new THREE.Quaternion().setFromUnitVectors(from, to).multiply(b.getWorldQuaternion(new THREE.Quaternion()));
    b.quaternion.copy(b.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
    model.updateMatrixWorld(true);
  };

  // The model's origin is at hip height, so take the floor from the soles in the bind pose
  model.updateMatrixWorld(true);
  const floorY =
    Math.min(...['LeftToeBase', 'RightToeBase', 'LeftFoot', 'RightFoot'].map((n) => bone(n)?.getWorldPosition(new THREE.Vector3()).y ?? Infinity)) - 0.02;

  const duration = 1.4;
  const frames = moving ? 14 : 1;
  const times: number[] = [];
  const rotations = bones.map(() => [] as number[]);
  const hipsPositions: number[] = [];
  const hips = bone('Hips')!;

  for (let f = 0; f <= frames; f++) {
    bones.forEach((b, i) => {
      b.quaternion.copy(saved[i].q);
      b.position.copy(saved[i].p);
    });
    model.updateMatrixWorld(true);
    const phase = moving ? (f / frames) * Math.PI * 2 : 0;
    const right = moving ? Math.max(0, Math.sin(phase)) : 0.25;
    const left = moving ? Math.max(0, -Math.sin(phase)) : 0;

    // Hips just off the floor
    const at = hips.getWorldPosition(new THREE.Vector3());
    at.y = floorY + 0.17 + (moving ? 0.025 * Math.abs(Math.cos(phase)) : 0);
    hips.position.copy(hips.parent!.worldToLocal(at));
    model.updateMatrixWorld(true);
    turn('Hips', 1.5, moving ? 0.12 * Math.sin(phase) : 0, 0);
    turn('Spine', -0.12, 0, 0);
    turn('Spine1', -0.14, 0, 0);
    turn('Spine2', -0.14, 0, 0);
    turn('Neck', -0.45, 0, 0);
    turn('Head', -0.45, 0, 0);

    for (const [side, sign, k] of [['Right', -1, right], ['Left', 1, left]] as const) {
      point(`${side}UpLeg`, `${side}Leg`, sign * (0.12 + 0.85 * k), -0.06, -1 + 0.6 * k);
      point(`${side}Leg`, `${side}Foot`, sign * (0.1 - 0.35 * k), -0.02, -1);
      // Elbows planted ahead of the shoulders (the weapon hold replaces this when armed)
      const reach = moving ? (side === 'Right' ? left : right) : 0.3;
      point(`${side}Arm`, `${side}ForeArm`, sign * 0.5, -0.7, 0.25 + 0.5 * reach);
      point(`${side}ForeArm`, `${side}Hand`, -sign * 0.35, -0.1, 1);
    }

    times.push((f / frames) * duration);
    bones.forEach((b, i) => rotations[i].push(...b.quaternion.toArray()));
    hipsPositions.push(...hips.position.toArray());
  }

  bones.forEach((b, i) => {
    b.quaternion.copy(saved[i].q);
    b.position.copy(saved[i].p);
  });
  model.updateMatrixWorld(true);

  return new THREE.AnimationClip(id, duration, [
    ...bones.map((b, i) => new THREE.QuaternionKeyframeTrack(`${b.name}.quaternion`, times, rotations[i])),
    new THREE.VectorKeyframeTrack(`${hips.name}.position`, times, hipsPositions),
  ]);
}
