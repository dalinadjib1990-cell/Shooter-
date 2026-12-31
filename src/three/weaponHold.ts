import * as THREE from 'three';

/**
 * Places the gun against the body first, then brings BOTH hands to it with 2-bone IK.
 * Hand orientations come from the gun's own frame, so the fists wrap the grip and forend
 * whatever pose the arms had, and wrist twist is shared with the forearm so the skin never pinches.
 */

export interface HoldWeapon {
  /** Puts the gun's grip exactly at `grip` with its barrel along `dir` */
  placeGun: (grip: THREE.Vector3, dir: THREE.Vector3, weight: number, roll?: number) => void;
  getSupportPos: (out: THREE.Vector3) => boolean;
}

export interface HoldState {
  /** Barrel direction in world space */
  dir: THREE.Vector3;
  /** Character yaw (radians), 0 = facing +Z */
  yaw: number;
  /** 0 = low ready, 1 = shouldered aim */
  aim: number;
  isPistol: boolean;
  weaponId: string;
  /** Lying on the belly: the gun stays level just above the floor */
  prone: boolean;
  /** 0..1 reload progress, 0 when not reloading */
  reload: number;
  weight: number;
}

interface Arm {
  shoulder: THREE.Object3D;
  upper: THREE.Object3D;
  fore: THREE.Object3D;
  hand: THREE.Object3D;
  /** Hand-local directions: wrist -> knuckles, and out of the palm */
  finger: THREE.Vector3;
  palm: THREE.Vector3;
}

/** Where each gun is loaded, measured from its pistol grip: [up, forward] in metres */
const LOAD_PORT: Record<string, [number, number]> = {
  assault_rifle: [-0.04, 0.17],
  bullpup: [-0.02, -0.14],
  sniper: [0.0, 0.08],
  shotgun: [0.0, 0.14],
  smg: [-0.07, 0.19],
  pistol: [-0.075, -0.005],
};

const smooth = (t: number) => THREE.MathUtils.smoothstep(t, 0, 1);

/** Position along timed waypoints, eased between each pair */
function along(keys: Array<[number, THREE.Vector3]>, t: number): THREE.Vector3 {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [t0, a] = keys[i];
  const [t1, b] = keys[i + 1];
  return a.clone().lerp(b, smooth((t - t0) / (t1 - t0)));
}

/** The spare magazine / shell carried by the left hand while reloading */
function createRound(): { magazine: THREE.Mesh; shell: THREE.Mesh } {
  const magazine = new THREE.Mesh(
    new THREE.BoxGeometry(0.028, 0.11, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x1b1d20, metalness: 0.6, roughness: 0.45 }),
  );
  const shell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.011, 0.011, 0.065, 10),
    new THREE.MeshStandardMaterial({ color: 0xb3261e, metalness: 0.3, roughness: 0.5 }),
  );
  magazine.visible = shell.visible = false;
  return { magazine, shell };
}

const X = new THREE.Vector3(1, 0, 0);
const UP = new THREE.Vector3(0, 1, 0);

function readArm(model: THREE.Object3D, side: 'Left' | 'Right'): Arm | null {
  const get = (n: string) => model.getObjectByName(`mixamorig${side}${n}`);
  const shoulder = get('Shoulder');
  const upper = get('Arm');
  const fore = get('ForeArm');
  const hand = get('Hand');
  const index1 = get('HandIndex1');
  const index2 = get('HandIndex2');
  if (!shoulder || !upper || !fore || !hand || !index1 || !index2) return null;
  const finger = index1.position.clone().normalize();
  // Curling the index chain shows which side of the hand is the palm
  const open = index2.position.clone();
  const palm = open.clone().applyAxisAngle(X, 0.9).sub(open);
  palm.addScaledVector(finger, -palm.dot(finger)).normalize();
  return { shoulder, upper, fore, hand, finger, palm };
}

function frame(a: THREE.Vector3, b: THREE.Vector3): THREE.Matrix4 {
  const x = a.clone().normalize();
  const y = b.clone().addScaledVector(x, -b.dot(x)).normalize();
  return new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y));
}

/** World rotation that points the hand's fingers along `f` with the palm facing `n` */
function handRotation(arm: Arm, f: THREE.Vector3, n: THREE.Vector3): THREE.Quaternion {
  return new THREE.Quaternion().setFromRotationMatrix(frame(f, n).multiply(frame(arm.finger, arm.palm).transpose()));
}

const worldPos = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());

function setWorldRotation(bone: THREE.Object3D, q: THREE.Quaternion, weight: number): void {
  const local = bone.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q);
  bone.quaternion.slerp(local, weight);
  bone.updateWorldMatrix(false, true);
}

/** Swings `bone` so that the direction to `tip` turns towards `goal` */
function swing(bone: THREE.Object3D, tip: THREE.Object3D, goal: THREE.Vector3, weight: number): void {
  const from = worldPos(bone);
  const a = worldPos(tip).sub(from).normalize();
  const b = goal.clone().sub(from).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(a, b).multiply(bone.getWorldQuaternion(new THREE.Quaternion()));
  setWorldRotation(bone, q, weight);
}

function reachArm(arm: Arm, wrist: THREE.Vector3, rotation: THREE.Quaternion, pole: THREE.Vector3, weight: number): void {
  const root = worldPos(arm.upper);
  const upperLen = root.distanceTo(worldPos(arm.fore));
  const foreLen = worldPos(arm.fore).distanceTo(worldPos(arm.hand));
  const toWrist = wrist.clone().sub(root);
  const dist = THREE.MathUtils.clamp(toWrist.length(), Math.abs(upperLen - foreLen) + 0.02, (upperLen + foreLen) * 0.995);
  const dir = toWrist.normalize();
  const bend = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  const cos = THREE.MathUtils.clamp((upperLen ** 2 + dist ** 2 - foreLen ** 2) / (2 * upperLen * dist), -1, 1);
  const elbow = root
    .clone()
    .addScaledVector(dir, upperLen * cos)
    .addScaledVector(bend, upperLen * Math.sqrt(1 - cos * cos));

  swing(arm.upper, arm.fore, elbow, weight);
  swing(arm.fore, arm.hand, root.clone().addScaledVector(dir, dist), weight);
  setWorldRotation(arm.hand, rotation, weight);

  // Move most of the wrist twist into the forearm (the rig has no twist bones)
  const axis = arm.hand.position.clone().normalize();
  const q = arm.hand.quaternion;
  let twist = 2 * Math.atan2(axis.dot(new THREE.Vector3(q.x, q.y, q.z)), q.w);
  twist = Math.atan2(Math.sin(twist), Math.cos(twist));
  const share = new THREE.Quaternion().setFromAxisAngle(axis, twist * 0.65);
  arm.fore.quaternion.multiply(share);
  arm.hand.quaternion.premultiply(share.invert());
  arm.fore.updateWorldMatrix(false, true);
}

export function createWeaponHold(model: THREE.Object3D) {
  const right = readArm(model, 'Right');
  const left = readArm(model, 'Left');

  const { magazine, shell } = createRound();
  // World-space props live beside the character so the skeleton's 0.01 scale does not shrink them
  const stage = model.parent?.parent ?? model;

  const hideRound = () => {
    magazine.visible = shell.visible = false;
  };

  const update = (weapon: HoldWeapon, s: HoldState): void => {
    hideRound();
    if (!right || !left || s.weight <= 0.01) return;
    model.updateMatrixWorld(true);

    const fwd = new THREE.Vector3(Math.sin(s.yaw), 0, Math.cos(s.yaw));
    const toLeft = new THREE.Vector3().crossVectors(UP, fwd);
    // While reloading the gun comes up and rolls towards the support hand
    const busy = s.reload > 0 ? smooth(s.reload / 0.12) * smooth((1 - s.reload) / 0.12) : 0;
    const roll = -0.55 * busy;
    const z = s.dir.clone().normalize();
    z.y += 0.3 * busy;
    z.normalize();
    const x = new THREE.Vector3().crossVectors(UP, z).normalize();
    const y = new THREE.Vector3().crossVectors(z, x);
    x.applyAxisAngle(z, roll);
    y.applyAxisAngle(z, roll);
    const mix = (low: number, high: number) => THREE.MathUtils.lerp(low, high, s.aim);

    const rightShoulder = worldPos(right.upper);
    const leftShoulder = worldPos(left.upper);
    // Which way the chest faces, so the gun and fists stay outside the vest
    const chest = leftShoulder.clone().sub(rightShoulder).cross(UP).setY(0).normalize();
    const grip = s.isPistol
      ? rightShoulder
          .clone()
          .lerp(leftShoulder, 0.5)
          .addScaledVector(chest, 0.08)
          .addScaledVector(fwd, mix(0.25, 0.32))
          .addScaledVector(UP, mix(-0.2, -0.03))
      : rightShoulder
          .clone()
          .addScaledVector(chest, 0.11)
          .addScaledVector(fwd, mix(0.2, 0.21))
          .addScaledVector(UP, mix(-0.21, -0.07));
    grip.addScaledVector(UP, 0.07 * busy);
    if (s.prone) {
      grip.copy(rightShoulder).addScaledVector(toLeft, 0.1).addScaledVector(fwd, 0.22).addScaledVector(UP, -0.13);
      grip.y = Math.max(grip.y, (model.parent ?? model).getWorldPosition(new THREE.Vector3()).y + 0.17);
    }

    // Right hand on the pistol grip: palm against its side, fingers wrapping forward
    const rf = z.clone().addScaledVector(y, -0.2).addScaledVector(x, 0.15).normalize();
    const rn = x.clone().addScaledVector(y, 0.1).normalize();
    const rightWrist = grip.clone().addScaledVector(rf, -0.062).addScaledVector(rn, -0.027).addScaledVector(y, -0.012);
    const rightPole = UP.clone().multiplyScalar(-1).addScaledVector(toLeft, -0.75).addScaledVector(fwd, -0.3);
    reachArm(right, rightWrist, handRotation(right, rf, rn), rightPole, s.weight);
    weapon.placeGun(grip, z, s.weight, roll);

    // Left hand: cradles the forend from below (a pistol is cupped from the side)
    const anchor = new THREE.Vector3();
    if (s.isPistol) anchor.copy(grip).addScaledVector(y, -0.012);
    else if (!weapon.getSupportPos(anchor)) return;
    const lf = s.isPistol
      ? z.clone().addScaledVector(x, -0.55).addScaledVector(y, -0.15).normalize()
      : x.clone().multiplyScalar(-0.75).addScaledVector(z, 0.62).addScaledVector(y, 0.15).normalize();
    const ln = s.isPistol ? x.clone().negate() : y.clone().addScaledVector(x, -0.25).normalize();
    const wristFor = () => anchor.clone().addScaledVector(lf, -0.055).addScaledVector(ln, s.isPistol ? -0.048 : -0.035);

    // Reach forward with the clavicle, then slide back along the forend if the arm is still short
    const elbow = worldPos(left.fore);
    const length = leftShoulder.distanceTo(elbow) + elbow.distanceTo(worldPos(left.hand));
    swing(left.shoulder, left.upper, worldPos(left.upper).addScaledVector(fwd, 0.07), s.weight);
    const root = worldPos(left.upper);
    for (let i = 0; i < 12 && !s.isPistol && root.distanceTo(wristFor()) > length * 0.97; i++) {
      if (anchor.clone().sub(grip).dot(z) < 0.12) break;
      anchor.addScaledVector(z, -0.015);
    }

    let leftWrist = wristFor();
    if (s.reload > 0) {
      const t = s.reload;
      const [up, forward] = LOAD_PORT[s.weaponId] ?? [-0.05, 0.1];
      const port = grip.clone().addScaledVector(y, up).addScaledVector(z, forward);
      const under = (drop: number) => port.clone().addScaledVector(y, -drop).addScaledVector(x, 0.02);
      const pouch = model.getObjectByName('mixamorigHips')!.getWorldPosition(new THREE.Vector3())
        .addScaledVector(toLeft, 0.17)
        .addScaledVector(fwd, 0.14)
        .addScaledVector(UP, 0.08);
      // Palm sits below and behind whatever it is holding
      const palm = (p: THREE.Vector3) => p.addScaledVector(lf, -0.055).addScaledVector(ln, -0.035);
      const rest = leftWrist;
      let carrying = false;

      if (s.weaponId === 'shotgun') {
        // Three shells pushed in one after another
        const keys: Array<[number, THREE.Vector3]> = [[0, rest]];
        for (let i = 0; i < 3; i++) {
          const at = 0.08 + i * 0.27;
          keys.push([at + 0.09, palm(pouch.clone())], [at + 0.2, palm(under(0.06))], [at + 0.25, palm(under(0.01))]);
          if (t > at + 0.07 && t < at + 0.24) carrying = true;
        }
        keys.push([1, rest]);
        leftWrist = along(keys, t);
        shell.visible = carrying;
      } else {
        const keys: Array<[number, THREE.Vector3]> = [
          [0, rest],
          [0.16, palm(under(0.05))],
          [0.3, palm(under(0.17))],
          [0.46, palm(pouch)],
          [0.62, palm(under(0.14))],
          [0.7, palm(under(0.03))],
          [0.75, palm(under(0.07))],
          [0.79, palm(under(0.02))],
        ];
        if (s.weaponId === 'sniper' || s.isPistol) {
          keys.push([1, rest]);
        } else {
          // Rack the charging handle, then return to the forend
          const handle = grip.clone().addScaledVector(y, 0.09).addScaledVector(z, 0.07).addScaledVector(x, 0.03);
          keys.push([0.86, palm(handle.clone())], [0.92, palm(handle.clone().addScaledVector(z, -0.07))], [1, rest]);
        }
        leftWrist = along(keys, t);
        magazine.visible = t > 0.17 && t < 0.7;
      }
    }

    const leftPole = UP.clone().multiplyScalar(-1).addScaledVector(toLeft, 0.45);
    reachArm(left, leftWrist, handRotation(left, lf, ln), leftPole, s.weight);

    for (const round of [magazine, shell]) {
      if (!round.visible) continue;
      if (round.parent !== stage) stage.add(round);
      // Held between palm and fingers
      const at = worldPos(left.hand).addScaledVector(lf, 0.065).addScaledVector(ln, 0.035);
      round.position.copy(stage.worldToLocal(at));
      round.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
      if (round === shell) round.rotateX(Math.PI / 2);
    }
  };

  return { update, hideRound };
}
