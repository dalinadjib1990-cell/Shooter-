import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { CharacterInfo, WarriorAnimManifestEntry } from '../types';
import { captureRigSnapshot, type RigSnapshot } from './boneRetargeter';
import { collectArmBonesForIK, type ArmBonesForIK } from './weaponGripAndIK';

export interface DesertWarriorCharacterResult {
  wrapper: THREE.Group;
  model: THREE.Group;
  rig: RigSnapshot;
  info: CharacterInfo;
  restHipsPosition: THREE.Vector3;
  rightHandBone: THREE.Object3D | null;
  leftHandBone: THREE.Object3D | null;
  spine2Bone: THREE.Object3D | null;
  armBonesIK: ArmBonesForIK | null;
}

interface RawAnimJson {
  id: string;
  name: string;
  duration: number;
  boneCount: number;
  tracks: Array<{
    name: string;
    type: 'pos' | 'quat' | 'scale';
    times: number[];
    values: number[];
  }>;
}

const _animJsonCache = new Map<string, RawAnimJson>();
let _manifestCache: WarriorAnimManifestEntry[] | null = null;

export async function loadDesertWarriorManifest(): Promise<WarriorAnimManifestEntry[]> {
  if (_manifestCache) return _manifestCache;
  const res = await fetch('/models/desert_warrior/anims/manifest.json');
  if (!res.ok) {
    throw new Error(`تعذّر تحميل فهرس الحركات (${res.status})`);
  }
  const data = (await res.json()) as WarriorAnimManifestEntry[];
  _manifestCache = data;
  return data;
}

function loadTextureAsync(
  loader: THREE.TextureLoader,
  url: string,
  colorSpace: THREE.ColorSpace,
  anisotropy: number,
): Promise<THREE.Texture> {
  return new Promise((resolve, reject) => {
    loader.load(
      url,
      (tex) => {
        tex.colorSpace = colorSpace;
        tex.flipY = true; // Matches FBX UV convention preserved in desert_warrior.glb
        tex.anisotropy = Math.min(anisotropy, 8);
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.needsUpdate = true;
        resolve(tex);
      },
      undefined,
      (err) => reject(err),
    );
  });
}

/**
 * Loads the textured, 34-bone Mixamo-rigged Desert Warrior (Black Sentinel) character
 * built from the user's exact 97,872-tri PBR mesh with 100.00% UV transfer.
 */
export async function loadDesertWarriorCharacter(
  doubleSided: boolean,
  maxAnisotropy: number,
  targetHeight = 1.82,
): Promise<DesertWarriorCharacterResult> {
  const gltfLoader = new GLTFLoader();
  const texLoader = new THREE.TextureLoader();

  const [gltf, albedo, normalMap, roughnessMap, metallicMap] = await Promise.all([
    gltfLoader.loadAsync('/models/desert_warrior/desert_warrior.glb'),
    loadTextureAsync(texLoader, '/models/desert_warrior/albedo.jpg', THREE.SRGBColorSpace, maxAnisotropy),
    loadTextureAsync(texLoader, '/models/desert_warrior/normal.jpg', THREE.NoColorSpace, maxAnisotropy),
    loadTextureAsync(texLoader, '/models/desert_warrior/roughness.jpg', THREE.NoColorSpace, maxAnisotropy),
    loadTextureAsync(texLoader, '/models/desert_warrior/metallic.png', THREE.NoColorSpace, maxAnisotropy),
  ]);

  const model = gltf.scene;
  model.name = 'DesertWarrior_Model';

  const pbrMaterial = new THREE.MeshStandardMaterial({
    name: 'DesertWarrior_PBR',
    map: albedo,
    normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap,
    roughness: 0.92,
    metalnessMap: metallicMap,
    metalness: 0.55,
    envMapIntensity: 0.9,
    side: doubleSided ? THREE.DoubleSide : THREE.FrontSide,
  });

  let meshCount = 0;
  let triangleCount = 0;

  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshCount += 1;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
      mesh.frustumCulled = false;
    }
    mesh.material = pbrMaterial;
    const geo = mesh.geometry;
    if (geo) {
      triangleCount += geo.index
        ? geo.index.count / 3
        : geo.attributes.position
          ? geo.attributes.position.count / 3
          : 0;
    }
  });

  // Strictly uniform scaling 1:1:1 to preserve body proportions & limb lengths
  model.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(model);
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);
  const uniformScale = targetHeight / Math.max(0.001, rawSize.y);
  model.scale.setScalar(uniformScale);

  model.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(model);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);
  model.position.x -= scaledCenter.x;
  model.position.z -= scaledCenter.z;
  model.position.y -= scaledBox.min.y;
  model.updateMatrixWorld(true);

  const wrapper = new THREE.Group();
  wrapper.name = 'CharacterWrapper';
  wrapper.add(model);

  const rig = captureRigSnapshot(model);
  const hipsBone =
    model.getObjectByName('mixamorigHips') ??
    rig.canonicalToBone.get('Hips')?.bone ??
    null;
  const restHipsPosition = hipsBone ? hipsBone.position.clone() : new THREE.Vector3(0, 12.8, 0);
  const rightHandBone =
    model.getObjectByName('mixamorigRightHand') ??
    rig.canonicalToBone.get('RightHand')?.bone ??
    null;
  const leftHandBone =
    model.getObjectByName('mixamorigLeftHand') ??
    rig.canonicalToBone.get('LeftHand')?.bone ??
    null;
  const spine2Bone =
    model.getObjectByName('mixamorigSpine2') ??
    rig.canonicalToBone.get('UpperChest')?.bone ??
    rig.canonicalToBone.get('Chest')?.bone ??
    null;
  const armBonesIK = collectArmBonesForIK(model);

  const info: CharacterInfo = {
    name: 'محارب الصحراء (Black Sentinel)',
    source: 'uploaded',
    format: 'GLB',
    meshCount,
    triangleCount: Math.round(triangleCount),
    boneCount: rig.allBoneNames.length,
    hasSkeleton: rig.allBoneNames.length > 0,
    heightMeters: Number(targetHeight.toFixed(2)),
    originalBounds: {
      x: Number(rawSize.x.toFixed(2)),
      y: Number(rawSize.y.toFixed(2)),
      z: Number(rawSize.z.toFixed(2)),
    },
    scaleFactorApplied: Number(uniformScale.toFixed(4)),
    mappedBones: rig.mappedEntries,
    allBoneNames: rig.allBoneNames,
    embeddedClipCount: 0,
    warnings: [],
  };

  return {
    wrapper,
    model,
    rig,
    info,
    restHipsPosition,
    rightHandBone,
    leftHandBone,
    spine2Bone,
    armBonesIK,
  };
}

/**
 * Lazy-loads a lightweight Mixamo animation JSON (30–160 KB instead of 4 MB FBX!)
 * and binds it cleanly to the Desert Warrior's 34-bone skeleton with ZERO distortion:
 *  - Drops all scale tracks
 *  - Keeps X/Z root anchored so studio/arena movement stays synced
 *  - Applies vertical hip delta relative to restHipsPosition (jump/crouch/fall/death stay realistic)
 */
export async function loadDesertWarriorAnimClip(
  entry: WarriorAnimManifestEntry,
  targetRig: RigSnapshot,
  restHipsPosition: THREE.Vector3,
  preserveVerticalHip = true,
): Promise<THREE.AnimationClip> {
  let raw = _animJsonCache.get(entry.id);
  if (!raw) {
    const res = await fetch(entry.url);
    if (!res.ok) throw new Error(`تعذّر تحميل الحركة ${entry.ar} (${res.status})`);
    raw = (await res.json()) as RawAnimJson;
    _animJsonCache.set(entry.id, raw);
  }

  const targetBoneSet = new Set(targetRig.allBoneNames);
  const keyframeTracks: THREE.KeyframeTrack[] = [];

  for (const tr of raw.tracks) {
    if (tr.type === 'scale') continue;
    const dotIdx = tr.name.indexOf('.');
    if (dotIdx === -1) continue;
    const boneName = tr.name.slice(0, dotIdx);
    const prop = tr.name.slice(dotIdx + 1);
    if (!targetBoneSet.has(boneName)) continue;

    if (tr.type === 'quat' && prop === 'quaternion') {
      keyframeTracks.push(new THREE.QuaternionKeyframeTrack(tr.name, tr.times, tr.values));
    } else if (tr.type === 'pos' && prop === 'position') {
      // Only allow Hips position track to prevent ANY limb stretching!
      if (!/hips$/i.test(boneName)) continue;
      if (tr.values.length < 3) continue;

      const f0y = tr.values[1];
      const isDeathClip = /death|dying/i.test(entry.id);
      const isAbsoluteCrouchClip =
        entry.id === 'pistol_kneel' ||
        entry.id === 'crouch_idle' ||
        entry.id === 'walk_crouch_right' ||
        entry.id === 'gunplay';
      const maxDropY = -restHipsPosition.y * (isDeathClip ? 0.92 : 0.56);
      const unitScale = restHipsPosition.y / 100.0;
      const out = new Float32Array(tr.values.length);
      for (let i = 0; i < tr.values.length; i += 3) {
        out[i] = restHipsPosition.x;
        const deltaY = isAbsoluteCrouchClip
          ? (tr.values[i + 1] - 100.0) * unitScale
          : (tr.values[i + 1] - f0y) * unitScale;
        const clampedDelta = Math.max(maxDropY, Math.min(restHipsPosition.y * 0.65, deltaY));
        out[i + 1] = preserveVerticalHip
          ? restHipsPosition.y + clampedDelta
          : restHipsPosition.y;
        out[i + 2] = restHipsPosition.z;
      }
      keyframeTracks.push(new THREE.VectorKeyframeTrack(tr.name, tr.times, Array.from(out)));
    }
  }

  return new THREE.AnimationClip(entry.id, raw.duration, keyframeTracks);
}

/**
 * Generates clean procedural fallback clips on the Desert Warrior's Mixamo skeleton
 * ONLY for states where no dedicated FBX file was uploaded yet (Idle, Sprint, Crawl, Reload).
 * ALWAYS multiplies delta rotations onto each bone's ACTUAL rest quaternion so bones with
 * 180° rest orientations (like Mixamo LeftUpLeg/RightUpLeg) NEVER flip upside-down!
 */
export function createDesertWarriorProceduralFallbacks(
  targetRig: RigSnapshot,
  restHipsPosition: THREE.Vector3,
): Array<{ id: string; name: string; slot: 'idle' | 'run' | 'walk' | 'custom'; clip: THREE.AnimationClip; note: string }> {
  const restMap = new Map<string, THREE.Quaternion>();
  for (const [name, data] of targetRig.bones.entries()) {
    restMap.set(name, data.localQuat.clone());
  }

  const _delta = new THREE.Quaternion();
  const _euler = new THREE.Euler(0, 0, 0, 'XYZ');
  const _out = new THREE.Quaternion();

  // Compute bone local quaternion = restQuat * deltaEuler (zero inversion!)
  const relQ = (bone: string, rx: number, ry: number, rz: number): [number, number, number, number] => {
    const rest = restMap.get(bone);
    _euler.set(rx, ry, rz, 'XYZ');
    _delta.setFromEuler(_euler);
    if (rest) {
      _out.copy(rest).multiply(_delta);
    } else {
      _out.copy(_delta);
    }
    return [_out.x, _out.y, _out.z, _out.w];
  };

  const trackQ = (bone: string, times: number[], eulers: Array<[number, number, number]>) => {
    if (!restMap.has(bone)) return null;
    const values: number[] = [];
    eulers.forEach(([x, y, z]) => values.push(...relQ(bone, x, y, z)));
    return new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, values);
  };

  const trackHipY = (times: number[], offsets: number[]) => {
    if (!restMap.has('mixamorigHips')) return null;
    const vals: number[] = [];
    offsets.forEach((dy) => vals.push(restHipsPosition.x, restHipsPosition.y + dy, restHipsPosition.z));
    return new THREE.VectorKeyframeTrack('mixamorigHips.position', times, vals);
  };

  const results: Array<{ id: string; name: string; slot: 'idle' | 'run' | 'walk' | 'custom'; clip: THREE.AnimationClip; note: string }> = [];

  // 1) Normal Relaxed Closed-Hand Standing Idle (arms lowered close beside thighs, fingers gently closed!)
  const ti = [0, 1.3, 2.6];
  const closedQ = (bone: string, q: [number, number, number, number]) => {
    if (!restMap.has(bone)) return null;
    const vals: number[] = [];
    for (let i = 0; i < ti.length; i++) vals.push(q[0], q[1], q[2], q[3]);
    return new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, ti, vals);
  };
  const idleTracks = [
    trackHipY(ti, [0, -0.7, 0]),
    trackQ('mixamorigSpine', ti, [[0.02, 0, 0], [0.04, 0, 0], [0.02, 0, 0]]),
    trackQ('mixamorigSpine1', ti, [[0.015, 0, 0], [0.032, 0, 0], [0.015, 0, 0]]),
    trackQ('mixamorigHead', ti, [[-0.02, 0.03, 0], [-0.035, -0.03, 0], [-0.02, 0.03, 0]]),
    // Lower arms flush close beside thighs (1.44 rad lowers cleanly past the flared screenshot angle)
    trackQ('mixamorigLeftArm', ti, [[1.44, 0, 0.04], [1.43, 0, 0.055], [1.44, 0, 0.04]]),
    trackQ('mixamorigLeftForeArm', ti, [[0, 0, 0.16], [0, 0, 0.2], [0, 0, 0.16]]),
    trackQ('mixamorigRightArm', ti, [[1.44, 0, -0.04], [1.43, 0, -0.055], [1.44, 0, -0.04]]),
    trackQ('mixamorigRightForeArm', ti, [[0, 0, -0.16], [0, 0, -0.2], [0, 0, -0.16]]),
    // Natural slight inward wrist relax + CLOSED hands (verified from walk_rifle.json curl signs!)
    trackQ('mixamorigLeftHand', ti, [[0, 0, -0.06], [0, 0, -0.06], [0, 0, -0.06]]),
    trackQ('mixamorigRightHand', ti, [[0, 0, 0.06], [0, 0, 0.06], [0, 0, 0.06]]),
    closedQ('mixamorigRightHandThumb1', [0.34, -0.04, -0.08, 0.936]),
    closedQ('mixamorigRightHandThumb2', [-0.18, -0.18, 0.14, 0.956]),
    closedQ('mixamorigRightHandIndex1', [0.22, 0, 0.02, 0.975]),
    closedQ('mixamorigRightHandIndex2', [0.46, 0.02, 0, 0.888]),
    closedQ('mixamorigLeftHandThumb1', [0.28, -0.06, 0.14, 0.948]),
    closedQ('mixamorigLeftHandIndex1', [0.35, 0.03, -0.03, 0.936]),
    closedQ('mixamorigLeftHandIndex2', [0.58, -0.04, 0.08, 0.81]),
    // Grounded relaxed knees
    trackQ('mixamorigLeftUpLeg', ti, [[0.04, 0.03, 0], [0.055, 0.03, 0], [0.04, 0.03, 0]]),
    trackQ('mixamorigLeftLeg', ti, [[-0.06, 0, 0], [-0.085, 0, 0], [-0.06, 0, 0]]),
    trackQ('mixamorigRightUpLeg', ti, [[0.02, -0.03, 0], [0.035, -0.03, 0], [0.02, -0.03, 0]]),
    trackQ('mixamorigRightLeg', ti, [[-0.05, 0, 0], [-0.075, 0, 0], [-0.05, 0, 0]]),
  ].filter(Boolean) as THREE.KeyframeTrack[];
  results.push({
    id: 'proc_idle',
    name: 'وقوف طبيعي بيدين مغلقتين',
    slot: 'idle',
    clip: new THREE.AnimationClip('proc_idle', 2.6, idleTracks),
    note: 'وقوف عادي هادئ: ذراعان منخفضتان بجانب الجسم وأصابع مغلقة',
  });

  // 2) Sprint (energetic forward lean run cycle around actual rest bones)
  const ts = [0, 0.16, 0.32, 0.48, 0.64];
  const sprintTracks = [
    trackHipY(ts, [-1.5, 3.0, -1.5, 3.0, -1.5]),
    trackQ('mixamorigSpine', ts, [[0.22, -0.08, 0], [0.25, 0, 0], [0.22, 0.08, 0], [0.25, 0, 0], [0.22, -0.08, 0]]),
    trackQ('mixamorigNeck', ts, [[-0.14, 0, 0], [-0.14, 0, 0], [-0.14, 0, 0], [-0.14, 0, 0], [-0.14, 0, 0]]),
    trackQ('mixamorigLeftUpLeg', ts, [[0.62, 0, 0], [0.08, 0, 0], [-0.52, 0, 0], [0.12, 0, 0], [0.62, 0, 0]]),
    trackQ('mixamorigLeftLeg', ts, [[-0.28, 0, 0], [-0.88, 0, 0], [-0.36, 0, 0], [-1.05, 0, 0], [-0.28, 0, 0]]),
    trackQ('mixamorigRightUpLeg', ts, [[-0.52, 0, 0], [0.12, 0, 0], [0.62, 0, 0], [0.08, 0, 0], [-0.52, 0, 0]]),
    trackQ('mixamorigRightLeg', ts, [[-0.36, 0, 0], [-1.05, 0, 0], [-0.28, 0, 0], [-0.88, 0, 0], [-0.36, 0, 0]]),
    // Arms down (+X), swinging forward/back (+Z/-Z), elbows bent forward (L:+Z, R:-Z)
    trackQ('mixamorigLeftArm', ts, [[1.16, 0, -0.42], [1.18, 0, 0.08], [1.16, 0, 0.56], [1.18, 0, 0.08], [1.16, 0, -0.42]]),
    trackQ('mixamorigLeftForeArm', ts, [[0, 0, 1.05], [0, 0, 1.15], [0, 0, 1.1], [0, 0, 1.15], [0, 0, 1.05]]),
    trackQ('mixamorigRightArm', ts, [[1.16, 0, -0.56], [1.18, 0, -0.08], [1.16, 0, 0.42], [1.18, 0, -0.08], [1.16, 0, -0.56]]),
    trackQ('mixamorigRightForeArm', ts, [[0, 0, -1.1], [0, 0, -1.15], [0, 0, -1.05], [0, 0, -1.15], [0, 0, -1.1]]),
  ].filter(Boolean) as THREE.KeyframeTrack[];
  results.push({
    id: 'proc_sprint',
    name: 'جري سريع (تلقائي)',
    slot: 'run',
    clip: new THREE.AnimationClip('proc_sprint', 0.64, sprintTracks),
    note: 'حركة إجرائية بديلة (لا يوجد ملف FBX مستقل للجري)',
  });

  // 3) Low Tactical Crouch-Crawl (stays anatomically upright relative to Mixamo rest)
  const tc = [0, 0.5, 1.0];
  const crawlTracks = [
    trackHipY(tc, [-16, -14, -16]),
    trackQ('mixamorigSpine', tc, [[0.58, -0.06, 0], [0.58, 0.06, 0], [0.58, -0.06, 0]]),
    trackQ('mixamorigNeck', tc, [[-0.42, 0, 0], [-0.42, 0, 0], [-0.42, 0, 0]]),
    trackQ('mixamorigLeftArm', tc, [[0.92, 0, 0.48], [0.92, 0, 0.14], [0.92, 0, 0.48]]),
    trackQ('mixamorigLeftForeArm', tc, [[0, 0, 0.85], [0, 0, 0.68], [0, 0, 0.85]]),
    trackQ('mixamorigRightArm', tc, [[0.92, 0, -0.14], [0.92, 0, -0.48], [0.92, 0, -0.14]]),
    trackQ('mixamorigRightForeArm', tc, [[0, 0, -0.68], [0, 0, -0.85], [0, 0, -0.68]]),
    trackQ('mixamorigLeftUpLeg', tc, [[0.82, 0, 0], [0.46, 0, 0], [0.82, 0, 0]]),
    trackQ('mixamorigLeftLeg', tc, [[-1.12, 0, 0], [-0.74, 0, 0], [-1.12, 0, 0]]),
    trackQ('mixamorigRightUpLeg', tc, [[0.46, 0, 0], [0.82, 0, 0], [0.46, 0, 0]]),
    trackQ('mixamorigRightLeg', tc, [[-0.74, 0, 0], [-1.12, 0, 0], [-0.74, 0, 0]]),
  ].filter(Boolean) as THREE.KeyframeTrack[];
  results.push({
    id: 'proc_crawl',
    name: 'زحف منخفض (تلقائي)',
    slot: 'walk',
    clip: new THREE.AnimationClip('proc_crawl', 1.0, crawlTracks),
    note: 'حركة إجرائية بديلة (لا يوجد ملف FBX للزحف)',
  });

  // 4) Tactical Weapon Reload
  const tr = [0, 0.35, 0.7, 1.05];
  const reloadTracks = [
    trackHipY(tr, [0, -1.8, -1, 0]),
    trackQ('mixamorigSpine1', tr, [[0.06, 0.08, 0], [0.14, 0.14, 0], [0.1, 0.1, 0], [0.06, 0.08, 0]]),
    trackQ('mixamorigRightArm', tr, [[1.05, 0, -0.45], [0.95, 0, -0.58], [1.0, 0, -0.52], [1.05, 0, -0.45]]),
    trackQ('mixamorigRightForeArm', tr, [[0, 0, -0.95], [0, 0, -1.08], [0, 0, -1.02], [0, 0, -0.95]]),
    trackQ('mixamorigLeftArm', tr, [[1.05, 0, 0.52], [0.86, 0, 0.74], [0.96, 0, 0.62], [1.05, 0, 0.52]]),
    trackQ('mixamorigLeftForeArm', tr, [[0, 0, 0.88], [0, 0, 1.25], [0, 0, 1.05], [0, 0, 0.88]]),
  ].filter(Boolean) as THREE.KeyframeTrack[];
  results.push({
    id: 'proc_reload',
    name: 'إعادة تعبئة السلاح (تلقائي)',
    slot: 'custom',
    clip: new THREE.AnimationClip('proc_reload', 1.05, reloadTracks),
    note: 'حركة إجرائية بديلة (لا يوجد ملف FBX لإعادة التعبئة)',
  });

  // 5) Tactical Armed Ready Stance (derived from verified Mixamo rifle_fire.json frame 0!)
  // Keeps BOTH hands closed on the rifle (right palm on pistol grip, left hand forward supporting handguard)
  const absQ = (bone: string, times: number[], q: [number, number, number, number]) => {
    if (!restMap.has(bone)) return null;
    const vals: number[] = [];
    for (let i = 0; i < times.length; i++) vals.push(q[0], q[1], q[2], q[3]);
    return new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, vals);
  };
  const absQDelta = (
    bone: string,
    times: number[],
    baseQ: [number, number, number, number],
    eulers: Array<[number, number, number]>,
  ) => {
    if (!restMap.has(bone)) return null;
    const base = new THREE.Quaternion(baseQ[0], baseQ[1], baseQ[2], baseQ[3]);
    const vals: number[] = [];
    eulers.forEach(([x, y, z]) => {
      _euler.set(x, y, z, 'XYZ');
      _delta.setFromEuler(_euler);
      _out.copy(base).multiply(_delta);
      vals.push(_out.x, _out.y, _out.z, _out.w);
    });
    return new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, vals);
  };

  const ta = [0, 1.25, 2.5];
  const armedIdleTracks = [
    trackHipY(ta, [-0.5, -1.4, -0.5]),
    // Subtle breathing torso from real rifle_fire.json upper-body hold
    absQDelta('mixamorigSpine', ta, [0.0217, 0.0001, -0.0025, 0.9998], [[0, 0, 0], [0.022, 0, 0], [0, 0, 0]]),
    absQDelta('mixamorigSpine1', ta, [0.1427, 0.0005, -0.0066, 0.9897], [[0, 0, 0], [0.028, 0, 0], [0, 0, 0]]),
    absQDelta('mixamorigSpine2', ta, [0.1428, -0.0001, -0.0065, 0.9897], [[0, 0, 0], [0.02, 0, 0], [0, 0, 0]]),
    trackQ('mixamorigHead', ta, [[-0.08, 0.02, 0], [-0.1, -0.02, 0], [-0.08, 0.02, 0]]),
    // Right arm & closed trigger grip from real rifle_fire.json frame 0!
    absQ('mixamorigRightShoulder', ta, [0.2894, -0.2853, 0.7064, 0.5795]),
    absQDelta('mixamorigRightArm', ta, [0.4526, -0.1983, -0.4892, 0.7187], [[0, 0, 0], [0.018, 0, 0], [0, 0, 0]]),
    absQ('mixamorigRightForeArm', ta, [0.0739, 0.0008, -0.7536, 0.6531]),
    absQ('mixamorigRightHand', ta, [-0.2568, 0.6902, 0.1405, 0.6617]),
    // Tight closed finger curl around pistol grip
    absQ('mixamorigRightHandThumb1', ta, [0.3744, -0.0796, 0.0345, 0.9232]),
    absQ('mixamorigRightHandThumb2', ta, [-0.2076, -0.1889, 0.2828, 0.9172]),
    absQ('mixamorigRightHandIndex1', ta, [0.0855, 0.0068, 0.0650, 0.9942]),
    absQ('mixamorigRightHandIndex2', ta, [0.1636, -0.0002, 0.2530, 0.9535]),
    // Left arm forward supporting handguard
    absQ('mixamorigLeftShoulder', ta, [0.4003, 0.2235, -0.6471, 0.6091]),
    absQDelta('mixamorigLeftArm', ta, [0.3700, -0.2393, 0.2304, 0.8676], [[0, 0, 0], [0.018, 0, 0], [0, 0, 0]]),
    absQ('mixamorigLeftForeArm', ta, [0.0502, -0.0015, 0.5338, 0.8441]),
    absQ('mixamorigLeftHand', ta, [-0.2174, -0.9338, -0.2042, 0.1977]),
    absQ('mixamorigLeftHandThumb1', ta, [0.2721, 0.0824, 0.0414, 0.9578]),
    absQ('mixamorigLeftHandIndex1', ta, [0.1797, -0.0125, -0.2573, 0.9494]),
    // Grounded tactical stance
    trackQ('mixamorigLeftUpLeg', ta, [[0.14, 0.08, 0], [0.16, 0.08, 0], [0.14, 0.08, 0]]),
    trackQ('mixamorigLeftLeg', ta, [[-0.18, 0, 0], [-0.22, 0, 0], [-0.18, 0, 0]]),
    trackQ('mixamorigRightUpLeg', ta, [[-0.08, -0.06, 0], [-0.06, -0.06, 0], [-0.08, -0.06, 0]]),
    trackQ('mixamorigRightLeg', ta, [[-0.12, 0, 0], [-0.16, 0, 0], [-0.12, 0, 0]]),
  ].filter(Boolean) as THREE.KeyframeTrack[];
  results.push({
    id: 'proc_armed_idle',
    name: 'استعداد قتالي بالسلاح (ثابت)',
    slot: 'idle',
    clip: new THREE.AnimationClip('proc_armed_idle', 2.5, armedIdleTracks),
    note: 'وضعية حمل سلاح بكلتا اليدين مستخرجة من حركة rifle_fire الحقيقية لمنع ترك اليد مفتوحة',
  });

  return results;
}
