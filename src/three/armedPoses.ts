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
