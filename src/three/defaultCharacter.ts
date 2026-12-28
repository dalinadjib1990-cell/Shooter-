import * as THREE from 'three';
import type { CharacterInfo } from '../types';
import { captureRigSnapshot, type RigSnapshot } from './boneRetargeter';

export interface BuiltinCharacterResult {
  wrapper: THREE.Group;
  model: THREE.Group;
  rig: RigSnapshot;
  muzzlePoint: THREE.Object3D;
  clips: Array<{ id: string; name: string; slot: 'idle' | 'walk' | 'run' | 'shoot' | 'melee' | 'jump'; clip: THREE.AnimationClip }>;
  info: CharacterInfo;
}

function makeRoundedBox(w: number, h: number, d: number, r = 0.025, s = 2): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  const cr = Math.min(r, w / 2 - 0.001, h / 2 - 0.001);
  shape.moveTo(x + cr, y);
  shape.lineTo(x + w - cr, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + cr);
  shape.lineTo(x + w, y + h - cr);
  shape.quadraticCurveTo(x + w, y + h, x + w - cr, y + h);
  shape.lineTo(x + cr, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - cr);
  shape.lineTo(x, y + cr);
  shape.quadraticCurveTo(x, y, x + cr, y);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, d - cr * 1.4),
    bevelEnabled: true,
    bevelThickness: cr * 0.7,
    bevelSize: cr * 0.55,
    bevelSegments: s,
  });
  geo.center();
  return geo;
}

function makeBone(name: string, x: number, y: number, z: number): THREE.Bone {
  const b = new THREE.Bone();
  b.name = name;
  b.position.set(x, y, z);
  return b;
}

function quatTrack(boneName: string, times: number[], eulerXYZTriplets: Array<[number, number, number]>): THREE.QuaternionKeyframeTrack {
  const values: number[] = [];
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  for (const [rx, ry, rz] of eulerXYZTriplets) {
    e.set(rx, ry, rz, 'XYZ');
    q.setFromEuler(e);
    values.push(q.x, q.y, q.z, q.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, values);
}

function posTrack(boneName: string, times: number[], positions: Array<[number, number, number]>): THREE.VectorKeyframeTrack {
  const values: number[] = [];
  for (const [x, y, z] of positions) {
    values.push(x, y, z);
  }
  return new THREE.VectorKeyframeTrack(`${boneName}.position`, times, values);
}

function createProceduralClips(): BuiltinCharacterResult['clips'] {
  // 1. IDLE (breathing tactical stance)
  const idleTimes = [0, 0.9, 1.8, 2.7, 3.6];
  const idle = new THREE.AnimationClip('Idle', 3.6, [
    posTrack('Hips', idleTimes, [
      [0, 0.96, 0],
      [0, 0.952, 0],
      [0, 0.96, 0],
      [0, 0.954, 0],
      [0, 0.96, 0],
    ]),
    quatTrack('Hips', idleTimes, [
      [0, -0.18, 0],
      [0.015, -0.16, 0],
      [0, -0.18, 0],
      [0.01, -0.2, 0],
      [0, -0.18, 0],
    ]),
    quatTrack('Spine', idleTimes, [
      [0.04, 0.08, 0],
      [0.065, 0.07, 0],
      [0.04, 0.08, 0],
      [0.06, 0.09, 0],
      [0.04, 0.08, 0],
    ]),
    quatTrack('Chest', idleTimes, [
      [0.03, 0.08, 0],
      [0.055, 0.07, 0],
      [0.03, 0.08, 0],
      [0.05, 0.085, 0],
      [0.03, 0.08, 0],
    ]),
    quatTrack('Head', idleTimes, [
      [-0.03, 0.04, 0],
      [-0.05, 0.1, 0],
      [-0.03, 0.04, 0],
      [-0.04, -0.06, 0],
      [-0.03, 0.04, 0],
    ]),
    // Tactical weapon hold
    quatTrack('RightUpperArm', idleTimes, [
      [-0.85, -0.18, -0.14],
      [-0.88, -0.17, -0.13],
      [-0.85, -0.18, -0.14],
      [-0.87, -0.18, -0.15],
      [-0.85, -0.18, -0.14],
    ]),
    quatTrack('RightLowerArm', idleTimes, [
      [-0.78, 0.12, 0.16],
      [-0.82, 0.12, 0.16],
      [-0.78, 0.12, 0.16],
      [-0.8, 0.12, 0.16],
      [-0.78, 0.12, 0.16],
    ]),
    quatTrack('LeftUpperArm', idleTimes, [
      [-1.02, 0.44, 0.2],
      [-1.05, 0.42, 0.2],
      [-1.02, 0.44, 0.2],
      [-1.04, 0.45, 0.19],
      [-1.02, 0.44, 0.2],
    ]),
    quatTrack('LeftLowerArm', idleTimes, [
      [-0.65, -0.15, -0.1],
      [-0.68, -0.15, -0.1],
      [-0.65, -0.15, -0.1],
      [-0.67, -0.15, -0.1],
      [-0.65, -0.15, -0.1],
    ]),
    quatTrack('LeftUpperLeg', idleTimes, [
      [-0.14, 0.08, 0.04],
      [-0.16, 0.08, 0.04],
      [-0.14, 0.08, 0.04],
      [-0.15, 0.08, 0.04],
      [-0.14, 0.08, 0.04],
    ]),
    quatTrack('LeftLowerLeg', idleTimes, [
      [0.18, 0, 0],
      [0.2, 0, 0],
      [0.18, 0, 0],
      [0.19, 0, 0],
      [0.18, 0, 0],
    ]),
    quatTrack('RightUpperLeg', idleTimes, [
      [0.1, -0.06, -0.05],
      [0.12, -0.06, -0.05],
      [0.1, -0.06, -0.05],
      [0.11, -0.06, -0.05],
      [0.1, -0.06, -0.05],
    ]),
    quatTrack('RightLowerLeg', idleTimes, [
      [0.14, 0, 0],
      [0.16, 0, 0],
      [0.14, 0, 0],
      [0.15, 0, 0],
      [0.14, 0, 0],
    ]),
  ]);

  // 2. WALK (smooth combat walk cycle)
  const wT = [0, 0.25, 0.5, 0.75, 1.0];
  const walk = new THREE.AnimationClip('Walk', 1.0, [
    posTrack('Hips', wT, [
      [0, 0.94, 0],
      [0, 0.985, 0],
      [0, 0.94, 0],
      [0, 0.985, 0],
      [0, 0.94, 0],
    ]),
    quatTrack('Hips', wT, [
      [0.05, 0.08, 0.03],
      [0.03, 0.0, 0.0],
      [0.05, -0.08, -0.03],
      [0.03, 0.0, 0.0],
      [0.05, 0.08, 0.03],
    ]),
    quatTrack('Spine', wT, [
      [0.07, -0.06, -0.02],
      [0.05, 0, 0],
      [0.07, 0.06, 0.02],
      [0.05, 0, 0],
      [0.07, -0.06, -0.02],
    ]),
    quatTrack('Chest', wT, [
      [0.04, -0.04, 0],
      [0.04, 0, 0],
      [0.04, 0.04, 0],
      [0.04, 0, 0],
      [0.04, -0.04, 0],
    ]),
    quatTrack('Head', wT, [
      [-0.08, 0.02, 0],
      [-0.06, 0, 0],
      [-0.08, -0.02, 0],
      [-0.06, 0, 0],
      [-0.08, 0.02, 0],
    ]),
    quatTrack('LeftUpperLeg', wT, [
      [-0.48, 0, 0.02],
      [0.02, 0, 0.02],
      [0.42, 0, 0.02],
      [-0.22, 0, 0.02],
      [-0.48, 0, 0.02],
    ]),
    quatTrack('LeftLowerLeg', wT, [
      [0.14, 0, 0],
      [0.18, 0, 0],
      [0.45, 0, 0],
      [0.72, 0, 0],
      [0.14, 0, 0],
    ]),
    quatTrack('LeftFoot', wT, [
      [-0.1, 0, 0],
      [0.02, 0, 0],
      [0.24, 0, 0],
      [-0.05, 0, 0],
      [-0.1, 0, 0],
    ]),
    quatTrack('RightUpperLeg', wT, [
      [0.42, 0, -0.02],
      [-0.22, 0, -0.02],
      [-0.48, 0, -0.02],
      [0.02, 0, -0.02],
      [0.42, 0, -0.02],
    ]),
    quatTrack('RightLowerLeg', wT, [
      [0.45, 0, 0],
      [0.72, 0, 0],
      [0.14, 0, 0],
      [0.18, 0, 0],
      [0.45, 0, 0],
    ]),
    quatTrack('RightFoot', wT, [
      [0.24, 0, 0],
      [-0.05, 0, 0],
      [-0.1, 0, 0],
      [0.02, 0, 0],
      [0.24, 0, 0],
    ]),
    quatTrack('RightUpperArm', wT, [
      [-0.82, -0.18, -0.14],
      [-0.87, -0.18, -0.14],
      [-0.78, -0.16, -0.14],
      [-0.87, -0.18, -0.14],
      [-0.82, -0.18, -0.14],
    ]),
    quatTrack('RightLowerArm', wT, [
      [-0.74, 0.12, 0.16],
      [-0.8, 0.12, 0.16],
      [-0.72, 0.12, 0.16],
      [-0.8, 0.12, 0.16],
      [-0.74, 0.12, 0.16],
    ]),
    quatTrack('LeftUpperArm', wT, [
      [-0.98, 0.44, 0.2],
      [-1.04, 0.44, 0.2],
      [-0.95, 0.44, 0.2],
      [-1.04, 0.44, 0.2],
      [-0.98, 0.44, 0.2],
    ]),
    quatTrack('LeftLowerArm', wT, [
      [-0.64, -0.15, -0.1],
      [-0.68, -0.15, -0.1],
      [-0.62, -0.15, -0.1],
      [-0.68, -0.15, -0.1],
      [-0.64, -0.15, -0.1],
    ]),
  ]);

  // 3. RUN (fast forward sprint leaning into momentum)
  const rT = [0, 0.16, 0.32, 0.48, 0.64];
  const run = new THREE.AnimationClip('Run', 0.64, [
    posTrack('Hips', rT, [
      [0, 0.89, 0],
      [0, 1.02, 0],
      [0, 0.89, 0],
      [0, 1.02, 0],
      [0, 0.89, 0],
    ]),
    quatTrack('Hips', rT, [
      [0.18, 0.14, 0.04],
      [0.14, 0, 0],
      [0.18, -0.14, -0.04],
      [0.14, 0, 0],
      [0.18, 0.14, 0.04],
    ]),
    quatTrack('Spine', rT, [
      [0.16, -0.12, -0.03],
      [0.14, 0, 0],
      [0.16, 0.12, 0.03],
      [0.14, 0, 0],
      [0.16, -0.12, -0.03],
    ]),
    quatTrack('Head', rT, [
      [-0.24, 0.04, 0],
      [-0.2, 0, 0],
      [-0.24, -0.04, 0],
      [-0.2, 0, 0],
      [-0.24, 0.04, 0],
    ]),
    quatTrack('LeftUpperLeg', rT, [
      [-0.92, 0, 0.02],
      [0.05, 0, 0.02],
      [0.72, 0, 0.02],
      [-0.45, 0, 0.02],
      [-0.92, 0, 0.02],
    ]),
    quatTrack('LeftLowerLeg', rT, [
      [0.42, 0, 0],
      [0.24, 0, 0],
      [1.08, 0, 0],
      [1.22, 0, 0],
      [0.42, 0, 0],
    ]),
    quatTrack('RightUpperLeg', rT, [
      [0.72, 0, -0.02],
      [-0.45, 0, -0.02],
      [-0.92, 0, -0.02],
      [0.05, 0, -0.02],
      [0.72, 0, -0.02],
    ]),
    quatTrack('RightLowerLeg', rT, [
      [1.08, 0, 0],
      [1.22, 0, 0],
      [0.42, 0, 0],
      [0.24, 0, 0],
      [1.08, 0, 0],
    ]),
    quatTrack('RightUpperArm', rT, [
      [-0.78, -0.35, -0.22],
      [-0.92, -0.25, -0.18],
      [-0.65, -0.3, -0.2],
      [-0.92, -0.25, -0.18],
      [-0.78, -0.35, -0.22],
    ]),
    quatTrack('RightLowerArm', rT, [
      [-1.08, 0.16, 0.18],
      [-1.0, 0.16, 0.18],
      [-1.12, 0.16, 0.18],
      [-1.0, 0.16, 0.18],
      [-1.08, 0.16, 0.18],
    ]),
    quatTrack('LeftUpperArm', rT, [
      [-0.95, 0.55, 0.2],
      [-0.78, 0.45, 0.2],
      [-1.05, 0.5, 0.22],
      [-0.78, 0.45, 0.2],
      [-0.95, 0.55, 0.2],
    ]),
    quatTrack('LeftLowerArm', rT, [
      [-0.85, -0.12, -0.1],
      [-0.92, -0.12, -0.1],
      [-0.82, -0.12, -0.1],
      [-0.92, -0.12, -0.1],
      [-0.85, -0.12, -0.1],
    ]),
  ]);

  // 4. SHOOT (aim down sights + crisp recoil kick)
  const sT = [0, 0.06, 0.16, 0.28, 0.36];
  const shoot = new THREE.AnimationClip('Shoot', 0.36, [
    posTrack('Hips', sT, [
      [0, 0.94, 0],
      [0, 0.93, -0.04],
      [0, 0.94, -0.015],
      [0, 0.94, 0],
      [0, 0.94, 0],
    ]),
    quatTrack('Spine', sT, [
      [0.06, 0.08, 0],
      [-0.08, 0.08, 0],
      [0.02, 0.08, 0],
      [0.06, 0.08, 0],
      [0.06, 0.08, 0],
    ]),
    quatTrack('Chest', sT, [
      [0.04, 0.06, 0],
      [-0.12, 0.06, 0],
      [0.0, 0.06, 0],
      [0.04, 0.06, 0],
      [0.04, 0.06, 0],
    ]),
    quatTrack('RightUpperArm', sT, [
      [-1.38, -0.14, -0.08],
      [-1.56, -0.14, -0.06],
      [-1.42, -0.14, -0.08],
      [-1.38, -0.14, -0.08],
      [-1.38, -0.14, -0.08],
    ]),
    quatTrack('RightLowerArm', sT, [
      [-0.36, 0.08, 0.12],
      [-0.46, 0.08, 0.12],
      [-0.38, 0.08, 0.12],
      [-0.36, 0.08, 0.12],
      [-0.36, 0.08, 0.12],
    ]),
    quatTrack('LeftUpperArm', sT, [
      [-1.42, 0.36, 0.14],
      [-1.58, 0.36, 0.14],
      [-1.45, 0.36, 0.14],
      [-1.42, 0.36, 0.14],
      [-1.42, 0.36, 0.14],
    ]),
    quatTrack('LeftLowerArm', sT, [
      [-0.42, -0.1, -0.08],
      [-0.48, -0.1, -0.08],
      [-0.44, -0.1, -0.08],
      [-0.42, -0.1, -0.08],
      [-0.42, -0.1, -0.08],
    ]),
    quatTrack('LeftUpperLeg', sT, [
      [-0.22, 0.08, 0.05],
      [-0.22, 0.08, 0.05],
      [-0.22, 0.08, 0.05],
      [-0.22, 0.08, 0.05],
      [-0.22, 0.08, 0.05],
    ]),
    quatTrack('LeftLowerLeg', sT, [
      [0.24, 0, 0],
      [0.24, 0, 0],
      [0.24, 0, 0],
      [0.24, 0, 0],
      [0.24, 0, 0],
    ]),
    quatTrack('RightUpperLeg', sT, [
      [0.16, -0.08, -0.05],
      [0.18, -0.08, -0.05],
      [0.16, -0.08, -0.05],
      [0.16, -0.08, -0.05],
      [0.16, -0.08, -0.05],
    ]),
  ]);

  // 5. MELEE / COMBAT STRIKE (dynamic shoulder + rifle butt slash)
  const mT = [0, 0.14, 0.28, 0.48, 0.7];
  const melee = new THREE.AnimationClip('Melee', 0.7, [
    posTrack('Hips', mT, [
      [0, 0.94, 0],
      [0, 0.88, -0.08],
      [0, 0.92, 0.12],
      [0, 0.93, 0.04],
      [0, 0.94, 0],
    ]),
    quatTrack('Hips', mT, [
      [0, -0.18, 0],
      [0.08, -0.58, 0],
      [0.12, 0.62, 0],
      [0.05, 0.24, 0],
      [0, -0.18, 0],
    ]),
    quatTrack('Spine', mT, [
      [0.04, 0.08, 0],
      [0.1, -0.45, 0],
      [0.2, 0.58, -0.06],
      [0.08, 0.18, 0],
      [0.04, 0.08, 0],
    ]),
    quatTrack('Chest', mT, [
      [0.03, 0.06, 0],
      [0.06, -0.35, 0],
      [0.18, 0.42, -0.06],
      [0.06, 0.12, 0],
      [0.03, 0.06, 0],
    ]),
    quatTrack('RightUpperArm', mT, [
      [-0.85, -0.18, -0.14],
      [-1.18, -0.82, -0.4],
      [-1.32, 0.68, 0.22],
      [-1.02, 0.12, -0.06],
      [-0.85, -0.18, -0.14],
    ]),
    quatTrack('RightLowerArm', mT, [
      [-0.78, 0.12, 0.16],
      [-1.25, 0.2, 0.1],
      [-0.38, -0.1, 0.1],
      [-0.68, 0.06, 0.14],
      [-0.78, 0.12, 0.16],
    ]),
    quatTrack('LeftUpperArm', mT, [
      [-1.02, 0.44, 0.2],
      [-1.05, -0.25, 0.35],
      [-1.25, 0.72, -0.1],
      [-1.05, 0.5, 0.15],
      [-1.02, 0.44, 0.2],
    ]),
    quatTrack('LeftUpperLeg', mT, [
      [-0.14, 0.08, 0.04],
      [-0.25, 0.1, 0.05],
      [-0.55, 0.1, 0.05],
      [-0.28, 0.08, 0.04],
      [-0.14, 0.08, 0.04],
    ]),
    quatTrack('LeftLowerLeg', mT, [
      [0.18, 0, 0],
      [0.42, 0, 0],
      [0.48, 0, 0],
      [0.24, 0, 0],
      [0.18, 0, 0],
    ]),
    quatTrack('RightUpperLeg', mT, [
      [0.1, -0.06, -0.05],
      [0.26, -0.1, -0.05],
      [0.42, -0.06, -0.05],
      [0.18, -0.06, -0.05],
      [0.1, -0.06, -0.05],
    ]),
  ]);

  // 6. JUMP (anticipation crouch -> air tuck -> landing absorb)
  const jT = [0, 0.16, 0.38, 0.62, 0.85, 1.0];
  const jump = new THREE.AnimationClip('Jump', 1.0, [
    posTrack('Hips', jT, [
      [0, 0.96, 0],
      [0, 0.76, 0],
      [0, 1.38, 0],
      [0, 1.24, 0],
      [0, 0.82, 0],
      [0, 0.96, 0],
    ]),
    quatTrack('Spine', jT, [
      [0.04, 0.06, 0],
      [0.32, 0.06, 0],
      [-0.08, 0.04, 0],
      [0.12, 0.04, 0],
      [0.24, 0.06, 0],
      [0.04, 0.06, 0],
    ]),
    quatTrack('LeftUpperLeg', jT, [
      [-0.14, 0.06, 0.04],
      [-0.68, 0.08, 0.06],
      [-0.85, 0.06, 0.05],
      [-0.38, 0.06, 0.05],
      [-0.58, 0.06, 0.05],
      [-0.14, 0.06, 0.04],
    ]),
    quatTrack('LeftLowerLeg', jT, [
      [0.18, 0, 0],
      [1.05, 0, 0],
      [1.15, 0, 0],
      [0.52, 0, 0],
      [0.92, 0, 0],
      [0.18, 0, 0],
    ]),
    quatTrack('RightUpperLeg', jT, [
      [0.1, -0.06, -0.04],
      [-0.62, -0.08, -0.06],
      [-0.42, -0.06, -0.05],
      [-0.18, -0.06, -0.05],
      [-0.52, -0.06, -0.05],
      [0.1, -0.06, -0.04],
    ]),
    quatTrack('RightLowerLeg', jT, [
      [0.14, 0, 0],
      [1.02, 0, 0],
      [0.72, 0, 0],
      [0.35, 0, 0],
      [0.88, 0, 0],
      [0.14, 0, 0],
    ]),
    quatTrack('RightUpperArm', jT, [
      [-0.85, -0.18, -0.14],
      [-0.62, -0.18, -0.22],
      [-1.18, -0.15, -0.2],
      [-0.95, -0.16, -0.16],
      [-0.72, -0.18, -0.16],
      [-0.85, -0.18, -0.14],
    ]),
    quatTrack('LeftUpperArm', jT, [
      [-1.02, 0.44, 0.2],
      [-0.75, 0.44, 0.25],
      [-1.25, 0.4, 0.25],
      [-1.08, 0.42, 0.22],
      [-0.88, 0.44, 0.22],
      [-1.02, 0.44, 0.2],
    ]),
  ]);

  return [
    { id: 'builtin_idle', name: 'وقوف تكتيكي', slot: 'idle', clip: idle },
    { id: 'builtin_walk', name: 'مشي قتالي', slot: 'walk', clip: walk },
    { id: 'builtin_run', name: 'جري سريع', slot: 'run', clip: run },
    { id: 'builtin_shoot', name: 'إطلاق نار وارتداد', slot: 'shoot', clip: shoot },
    { id: 'builtin_melee', name: 'ضربة قتال قريب', slot: 'melee', clip: melee },
    { id: 'builtin_jump', name: 'قفز تكتيكي', slot: 'jump', clip: jump },
  ];
}

export function createDefaultTacticalCharacter(): BuiltinCharacterResult {
  const model = new THREE.Group();
  model.name = 'Shooter3D_TacticalOperator';

  // Calibrated PBR Materials (varied roughness & metalness)
  const fabricMat = new THREE.MeshStandardMaterial({
    color: 0x2a313c,
    roughness: 0.86,
    metalness: 0.08,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x3f4857,
    roughness: 0.42,
    metalness: 0.58,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x1a1f27,
    roughness: 0.62,
    metalness: 0.36,
  });
  const gunMetalMat = new THREE.MeshStandardMaterial({
    color: 0x222730,
    roughness: 0.28,
    metalness: 0.86,
  });
  const amberAccentMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.65,
    roughness: 0.25,
    metalness: 0.5,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0xf59e0b,
    emissive: 0xb45309,
    emissiveIntensity: 0.85,
    roughness: 0.12,
    metalness: 0.9,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  // --- Humanoid Bone Hierarchy (Mixamo / Unity Humanoid naming) ---
  const hips = makeBone('Hips', 0, 0.96, 0);
  const spine = makeBone('Spine', 0, 0.14, 0);
  const chest = makeBone('Chest', 0, 0.18, 0);
  const neck = makeBone('Neck', 0, 0.22, 0);
  const head = makeBone('Head', 0, 0.11, 0);

  const lShoulder = makeBone('LeftShoulder', 0.09, 0.16, 0);
  const lUpperArm = makeBone('LeftUpperArm', 0.14, 0.0, 0);
  const lLowerArm = makeBone('LeftLowerArm', 0.04, -0.27, 0);
  const lHand = makeBone('LeftHand', 0.0, -0.25, 0);

  const rShoulder = makeBone('RightShoulder', -0.09, 0.16, 0);
  const rUpperArm = makeBone('RightUpperArm', -0.14, 0.0, 0);
  const rLowerArm = makeBone('RightLowerArm', -0.04, -0.27, 0);
  const rHand = makeBone('RightHand', 0.0, -0.25, 0);

  const lUpperLeg = makeBone('LeftUpperLeg', 0.115, -0.06, 0);
  const lLowerLeg = makeBone('LeftLowerLeg', 0.0, -0.43, 0);
  const lFoot = makeBone('LeftFoot', 0.0, -0.41, 0.02);

  const rUpperLeg = makeBone('RightUpperLeg', -0.115, -0.06, 0);
  const rLowerLeg = makeBone('RightLowerLeg', 0.0, -0.43, 0);
  const rFoot = makeBone('RightFoot', 0.0, -0.41, 0.02);

  model.add(hips);
  hips.add(spine, lUpperLeg, rUpperLeg);
  spine.add(chest);
  chest.add(neck, lShoulder, rShoulder);
  neck.add(head);
  lShoulder.add(lUpperArm);
  lUpperArm.add(lLowerArm);
  lLowerArm.add(lHand);
  rShoulder.add(rUpperArm);
  rUpperArm.add(rLowerArm);
  rLowerArm.add(rHand);
  lUpperLeg.add(lLowerLeg);
  lLowerLeg.add(lFoot);
  rUpperLeg.add(rLowerLeg);
  rLowerLeg.add(rFoot);

  const attach = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px, py, pz);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // --- Pelvis & Utility Belt ---
  attach(hips, makeRoundedBox(0.32, 0.14, 0.21, 0.025), fabricMat, 0, 0.01, 0);
  attach(hips, makeRoundedBox(0.34, 0.055, 0.23, 0.01), trimMat, 0, 0.04, 0);
  attach(hips, makeRoundedBox(0.08, 0.065, 0.035, 0.008), armorMat, 0, 0.04, 0.12);
  // Side tactical pouches
  attach(hips, makeRoundedBox(0.065, 0.1, 0.12, 0.012), trimMat, 0.175, 0.01, 0.01);
  attach(hips, makeRoundedBox(0.065, 0.1, 0.12, 0.012), trimMat, -0.175, 0.01, 0.01);

  // --- Spine / Abdomen ---
  attach(spine, makeRoundedBox(0.29, 0.17, 0.19, 0.02), fabricMat, 0, 0.07, 0);
  attach(spine, makeRoundedBox(0.24, 0.11, 0.215, 0.015), armorMat, 0, 0.08, 0.015);

  // --- Chest Armor & Tactical Rig ---
  attach(chest, makeRoundedBox(0.36, 0.27, 0.22, 0.03), fabricMat, 0, 0.08, 0);
  // Front plate carrier
  attach(chest, makeRoundedBox(0.28, 0.22, 0.06, 0.018), armorMat, 0, 0.09, 0.105);
  // Angled chest accent bars
  attach(chest, makeRoundedBox(0.18, 0.022, 0.02, 0.004), amberAccentMat, 0, 0.16, 0.135);
  // Magazine pouches on front rig
  attach(chest, makeRoundedBox(0.06, 0.09, 0.04, 0.008), trimMat, -0.075, 0.02, 0.14);
  attach(chest, makeRoundedBox(0.06, 0.09, 0.04, 0.008), trimMat, 0.0, 0.02, 0.14);
  attach(chest, makeRoundedBox(0.06, 0.09, 0.04, 0.008), trimMat, 0.075, 0.02, 0.14);
  // Rear tactical pack
  attach(chest, makeRoundedBox(0.24, 0.28, 0.11, 0.022), armorMat, 0, 0.09, -0.145);
  attach(chest, makeRoundedBox(0.14, 0.03, 0.02, 0.005), amberAccentMat, 0, 0.18, -0.205);
  // Collar guard
  attach(chest, new THREE.CylinderGeometry(0.1, 0.125, 0.07, 16), armorMat, 0, 0.225, 0);

  // --- Neck & Tactical Helmet ---
  attach(neck, new THREE.CylinderGeometry(0.056, 0.068, 0.1, 14), trimMat, 0, 0.04, 0);
  // Head skull + helmet dome
  attach(head, new THREE.SphereGeometry(0.118, 22, 18), trimMat, 0, 0.1, 0);
  attach(head, new THREE.SphereGeometry(0.132, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), armorMat, 0, 0.115, -0.008);
  // Helmet brim / visor housing
  attach(head, makeRoundedBox(0.21, 0.078, 0.11, 0.02), visorMat, 0, 0.11, 0.088);
  attach(head, makeRoundedBox(0.23, 0.028, 0.06, 0.008), trimMat, 0, 0.155, 0.11);
  // Chin guard & comms earpiece
  attach(head, makeRoundedBox(0.14, 0.065, 0.09, 0.015), armorMat, 0, 0.04, 0.075);
  attach(head, new THREE.CylinderGeometry(0.036, 0.036, 0.04, 12), gunMetalMat, 0.126, 0.105, -0.01, 0, 0, Math.PI / 2);
  attach(head, new THREE.CylinderGeometry(0.036, 0.036, 0.04, 12), gunMetalMat, -0.126, 0.105, -0.01, 0, 0, Math.PI / 2);

  // --- Arms (Symmetric helper) ---
  const buildArm = (upper: THREE.Bone, lower: THREE.Bone, hand: THREE.Bone, side: 1 | -1) => {
    // Pauldron armor
    attach(upper, makeRoundedBox(0.135, 0.125, 0.145, 0.025), armorMat, side * 0.025, 0.01, 0, 0, 0, side * -0.18);
    attach(upper, makeRoundedBox(0.09, 0.02, 0.025, 0.004), amberAccentMat, side * 0.085, 0.01, 0.03);
    // Upper arm sleeve
    attach(upper, new THREE.CapsuleGeometry(0.056, 0.18, 6, 14), fabricMat, side * 0.025, -0.13, 0, 0, 0, side * -0.06);
    // Forearm & elbow pad
    attach(lower, makeRoundedBox(0.085, 0.075, 0.085, 0.015), trimMat, 0, -0.01, -0.025);
    attach(lower, new THREE.CapsuleGeometry(0.048, 0.16, 6, 14), armorMat, 0, -0.125, 0);
    // Tactical glove
    attach(hand, makeRoundedBox(0.072, 0.095, 0.076, 0.016), trimMat, 0, -0.035, 0.01);
  };
  buildArm(lUpperArm, lLowerArm, lHand, 1);
  buildArm(rUpperArm, rLowerArm, rHand, -1);

  // --- Tactical Assault Rifle attached to RightHand ---
  const rifle = new THREE.Group();
  rifle.name = 'TacticalRifle';
  rifle.position.set(0.0, -0.045, 0.12);
  rifle.rotation.set(0.06, 0.0, 0.0);

  // Upper receiver
  attach(rifle, makeRoundedBox(0.052, 0.072, 0.44, 0.008), gunMetalMat, 0, 0.03, 0.18);
  // Handguard rail
  attach(rifle, makeRoundedBox(0.044, 0.056, 0.24, 0.006), trimMat, 0, 0.028, 0.43);
  // Barrel & muzzle brake
  attach(rifle, new THREE.CylinderGeometry(0.012, 0.014, 0.22, 12), gunMetalMat, 0, 0.036, 0.59, Math.PI / 2, 0, 0);
  attach(rifle, new THREE.CylinderGeometry(0.018, 0.018, 0.055, 8), trimMat, 0, 0.036, 0.69, Math.PI / 2, 0, 0);
  // Amber power rail accent
  attach(rifle, makeRoundedBox(0.048, 0.012, 0.18, 0.002), amberAccentMat, 0, 0.062, 0.34);
  // Stock
  attach(rifle, makeRoundedBox(0.046, 0.09, 0.18, 0.01), trimMat, 0, 0.015, -0.08);
  // Grip & Magazine
  attach(rifle, makeRoundedBox(0.034, 0.11, 0.046, 0.006), trimMat, 0, -0.04, 0.05, 0.22, 0, 0);
  attach(rifle, makeRoundedBox(0.034, 0.16, 0.058, 0.006), armorMat, 0, -0.075, 0.24, -0.18, 0, 0);
  // Holographic sight
  attach(rifle, makeRoundedBox(0.042, 0.048, 0.085, 0.006), trimMat, 0, 0.086, 0.16);
  attach(rifle, makeRoundedBox(0.026, 0.028, 0.01, 0.002), visorMat, 0, 0.088, 0.2);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.name = 'MuzzlePoint';
  muzzlePoint.position.set(0, 0.036, 0.74);
  rifle.add(muzzlePoint);
  rHand.add(rifle);

  // --- Legs (Symmetric helper) ---
  const buildLeg = (upper: THREE.Bone, lower: THREE.Bone, foot: THREE.Bone, side: 1 | -1) => {
    // Thigh + armor plate
    attach(upper, new THREE.CapsuleGeometry(0.076, 0.28, 6, 14), fabricMat, 0, -0.21, 0);
    attach(upper, makeRoundedBox(0.07, 0.19, 0.11, 0.018), armorMat, side * 0.05, -0.18, 0.015);
    // Knee guard
    attach(lower, makeRoundedBox(0.11, 0.115, 0.095, 0.02), armorMat, 0, -0.01, 0.055);
    // Shin + greave
    attach(lower, new THREE.CapsuleGeometry(0.062, 0.28, 6, 14), fabricMat, 0, -0.21, 0);
    attach(lower, makeRoundedBox(0.105, 0.22, 0.07, 0.016), trimMat, 0, -0.22, 0.045);
    // Heavy combat boot
    attach(foot, makeRoundedBox(0.115, 0.09, 0.23, 0.02), trimMat, 0, -0.035, 0.055);
    attach(foot, makeRoundedBox(0.118, 0.032, 0.245, 0.008), gunMetalMat, 0, -0.075, 0.055);
  };
  buildLeg(lUpperLeg, lLowerLeg, lFoot, 1);
  buildLeg(rUpperLeg, rLowerLeg, rFoot, -1);

  // Ensure grounded bottom-center pivot
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  model.position.y -= box.min.y;
  model.updateMatrixWorld(true);

  const wrapper = new THREE.Group();
  wrapper.name = 'CharacterWrapper';
  wrapper.add(model);

  const rig = captureRigSnapshot(model);
  const clips = createProceduralClips();

  let meshCount = 0;
  let triangleCount = 0;
  model.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.isMesh && m.geometry) {
      meshCount += 1;
      triangleCount += m.geometry.index ? m.geometry.index.count / 3 : m.geometry.attributes.position.count / 3;
    }
  });

  const size = new THREE.Vector3();
  box.getSize(size);

  const info: CharacterInfo = {
    name: 'جندي Shooter 3D الافتراضي',
    source: 'default',
    format: 'PROC',
    meshCount,
    triangleCount: Math.round(triangleCount),
    boneCount: rig.allBoneNames.length,
    hasSkeleton: true,
    heightMeters: Number(size.y.toFixed(2)),
    originalBounds: {
      x: Number(size.x.toFixed(2)),
      y: Number(size.y.toFixed(2)),
      z: Number(size.z.toFixed(2)),
    },
    scaleFactorApplied: 1,
    mappedBones: rig.mappedEntries,
    allBoneNames: rig.allBoneNames,
    embeddedClipCount: clips.length,
    warnings: [],
  };

  return {
    wrapper,
    model,
    rig,
    muzzlePoint,
    clips,
    info,
  };
}
