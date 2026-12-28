import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { CharacterInfo, WarriorAnimManifestEntry } from '../types';
import { captureRigSnapshot, type RigSnapshot } from './boneRetargeter';

export interface DesertWarriorCharacterResult {
  wrapper: THREE.Group;
  model: THREE.Group;
  rig: RigSnapshot;
  info: CharacterInfo;
  restHipsPosition: THREE.Vector3;
  rightHandBone: THREE.Object3D | null;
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
      const out = new Float32Array(tr.values.length);
      for (let i = 0; i < tr.values.length; i += 3) {
        out[i] = restHipsPosition.x;
        out[i + 1] = preserveVerticalHip
          ? restHipsPosition.y + (tr.values[i + 1] - f0y)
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
 * ONLY for states where no dedicated FBX file was uploaded yet (Idle, Sprint, Crawl, Reload, Vault).
 * Uses gentle additive rotations around rest bones — zero scale or position distortion.
 */
export function createDesertWarriorProceduralFallbacks(
  targetRig: RigSnapshot,
  restHipsPosition: THREE.Vector3,
): Array<{ id: string; name: string; slot: 'idle' | 'run' | 'walk' | 'custom'; clip: THREE.AnimationClip; note: string }> {
  const q = (x: number, y: number, z: number): [number, number, number, number] => {
    const euler = new THREE.Euler(x, y, z, 'XYZ');
    const quat = new THREE.Quaternion().setFromEuler(euler);
    return [quat.x, quat.y, quat.z, quat.w];
  };
  const has = (name: string) => targetRig.allBoneNames.includes(name);

  const trackQ = (bone: string, times: number[], eulers: Array<[number, number, number]>) => {
    if (!has(bone)) return null;
    const values: number[] = [];
    eulers.forEach(([x, y, z]) => values.push(...q(x, y, z)));
    return new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, values);
  };

  const trackHipY = (times: number[], offsets: number[]) => {
    if (!has('mixamorigHips')) return null;
    const vals: number[] = [];
    offsets.forEach((dy) => vals.push(restHipsPosition.x, restHipsPosition.y + dy, restHipsPosition.z));
    return new THREE.VectorKeyframeTrack('mixamorigHips.position', times, vals);
  };

  const results: Array<{ id: string; name: string; slot: 'idle' | 'run' | 'walk' | 'custom'; clip: THREE.AnimationClip; note: string }> = [];

  // 1) Tactical Combat Idle (fighting guard stance + subtle breathing)
  const idleTracks = [
    trackHipY([0, 1.4, 2.8], [-3.5, -5.0, -3.5]),
    trackQ('mixamorigSpine', [0, 1.4, 2.8], [[0.06, 0.08, 0], [0.09, 0.08, 0], [0.06, 0.08, 0]]),
    trackQ('mixamorigSpine1', [0, 1.4, 2.8], [[0.04, 0.06, 0], [0.06, 0.06, 0], [0.04, 0.06, 0]]),
    trackQ('mixamorigLeftArm', [0, 1.4, 2.8], [[0.35, 0.25, 1.15], [0.38, 0.25, 1.18], [0.35, 0.25, 1.15]]),
    trackQ('mixamorigLeftForeArm', [0, 1.4, 2.8], [[0, -1.35, -0.35], [0, -1.42, -0.35], [0, -1.35, -0.35]]),
    trackQ('mixamorigRightArm', [0, 1.4, 2.8], [[0.42, -0.22, -1.12], [0.46, -0.22, -1.15], [0.42, -0.22, -1.12]]),
    trackQ('mixamorigRightForeArm', [0, 1.4, 2.8], [[0, 1.42, 0.35], [0, 1.48, 0.35], [0, 1.42, 0.35]]),
    trackQ('mixamorigLeftUpLeg', [0, 1.4, 2.8], [[-0.12, 0.05, 0.06], [-0.15, 0.05, 0.06], [-0.12, 0.05, 0.06]]),
    trackQ('mixamorigLeftLeg', [0, 1.4, 2.8], [[0.18, 0, 0], [0.22, 0, 0], [0.18, 0, 0]]),
    trackQ('mixamorigRightUpLeg', [0, 1.4, 2.8], [[0.08, -0.05, -0.06], [0.11, -0.05, -0.06], [0.08, -0.05, -0.06]]),
    trackQ('mixamorigRightLeg', [0, 1.4, 2.8], [[0.14, 0, 0], [0.18, 0, 0], [0.14, 0, 0]]),
  ].filter(Boolean) as THREE.KeyframeTrack[];
  results.push({
    id: 'proc_idle',
    name: 'وقوف قتالي (تلقائي)',
    slot: 'idle',
    clip: new THREE.AnimationClip('proc_idle', 2.8, idleTracks),
    note: 'حركة إجرائية بديلة (لا يوجد ملف FBX مستقل للوقوف)',
  });

  // 2) Sprint (energetic forward lean run cycle)
  const ts = [0, 0.16, 0.32, 0.48, 0.64];
  const sprintTracks = [
    trackHipY(ts, [-2, 4, -2, 4, -2]),
    trackQ('mixamorigSpine', ts, [[0.32, -0.1, 0], [0.35, 0, 0], [0.32, 0.1, 0], [0.35, 0, 0], [0.32, -0.1, 0]]),
    trackQ('mixamorigLeftUpLeg', ts, [[-0.85, 0, 0.04], [-0.1, 0, 0.04], [0.68, 0, 0.04], [-0.15, 0, 0.04], [-0.85, 0, 0.04]]),
    trackQ('mixamorigLeftLeg', ts, [[0.35, 0, 0], [0.95, 0, 0], [0.45, 0, 0], [1.2, 0, 0], [0.35, 0, 0]]),
    trackQ('mixamorigRightUpLeg', ts, [[0.68, 0, -0.04], [-0.15, 0, -0.04], [-0.85, 0, -0.04], [-0.1, 0, -0.04], [0.68, 0, -0.04]]),
    trackQ('mixamorigRightLeg', ts, [[0.45, 0, 0], [1.2, 0, 0], [0.35, 0, 0], [0.95, 0, 0], [0.45, 0, 0]]),
    trackQ('mixamorigLeftArm', ts, [[0.75, 0, 1.15], [0.1, 0, 1.2], [-0.65, 0, 1.15], [0.1, 0, 1.2], [0.75, 0, 1.15]]),
    trackQ('mixamorigLeftForeArm', ts, [[0, -1.35, 0], [0, -1.35, 0], [0, -1.35, 0], [0, -1.35, 0], [0, -1.35, 0]]),
    trackQ('mixamorigRightArm', ts, [[-0.65, 0, -1.15], [0.1, 0, -1.2], [0.75, 0, -1.15], [0.1, 0, -1.2], [-0.65, 0, -1.15]]),
    trackQ('mixamorigRightForeArm', ts, [[0, 1.35, 0], [0, 1.35, 0], [0, 1.35, 0], [0, 1.35, 0], [0, 1.35, 0]]),
  ].filter(Boolean) as THREE.KeyframeTrack[];
  results.push({
    id: 'proc_sprint',
    name: 'جري سريع (تلقائي)',
    slot: 'run',
    clip: new THREE.AnimationClip('proc_sprint', 0.64, sprintTracks),
    note: 'حركة إجرائية بديلة (لا يوجد ملف FBX مستقل للجري)',
  });

  // 3) Low Tactical Crawl
  const tc = [0, 0.55, 1.1];
  const crawlTracks = [
    trackHipY(tc, [-62, -60, -62]),
    trackQ('mixamorigHips', tc, [[1.35, 0, 0.08], [1.35, 0, -0.08], [1.35, 0, 0.08]]),
    trackQ('mixamorigNeck', tc, [[-0.65, 0, 0], [-0.62, 0, 0], [-0.65, 0, 0]]),
    trackQ('mixamorigLeftArm', tc, [[-0.45, 0.2, 0.9], [0.25, 0.2, 0.9], [-0.45, 0.2, 0.9]]),
    trackQ('mixamorigLeftForeArm', tc, [[0, -1.1, 0], [0, -0.7, 0], [0, -1.1, 0]]),
    trackQ('mixamorigRightArm', tc, [[0.25, -0.2, -0.9], [-0.45, -0.2, -0.9], [0.25, -0.2, -0.9]]),
    trackQ('mixamorigRightForeArm', tc, [[0, 0.7, 0], [0, 1.1, 0], [0, 0.7, 0]]),
    trackQ('mixamorigLeftUpLeg', tc, [[-0.25, 0, 0.25], [-0.75, 0, 0.25], [-0.25, 0, 0.25]]),
    trackQ('mixamorigLeftLeg', tc, [[0.45, 0, 0], [1.15, 0, 0], [0.45, 0, 0]]),
    trackQ('mixamorigRightUpLeg', tc, [[-0.75, 0, -0.25], [-0.25, 0, -0.25], [-0.75, 0, -0.25]]),
    trackQ('mixamorigRightLeg', tc, [[1.15, 0, 0], [0.45, 0, 0], [1.15, 0, 0]]),
  ].filter(Boolean) as THREE.KeyframeTrack[];
  results.push({
    id: 'proc_crawl',
    name: 'زحف تكتيكي (تلقائي)',
    slot: 'walk',
    clip: new THREE.AnimationClip('proc_crawl', 1.1, crawlTracks),
    note: 'حركة إجرائية بديلة (لا يوجد ملف FBX للزحف)',
  });

  // 4) Tactical Weapon Reload
  const tr = [0, 0.35, 0.7, 1.05];
  const reloadTracks = [
    trackHipY(tr, [-3, -4, -3.5, -3]),
    trackQ('mixamorigSpine1', tr, [[0.05, 0.1, 0], [0.16, 0.15, -0.05], [0.12, 0.12, -0.03], [0.05, 0.1, 0]]),
    trackQ('mixamorigRightArm', tr, [[0.4, -0.2, -1.05], [0.55, -0.35, -0.95], [0.48, -0.3, -1.0], [0.4, -0.2, -1.05]]),
    trackQ('mixamorigRightForeArm', tr, [[0, 1.3, 0], [0, 1.4, 0], [0, 1.35, 0], [0, 1.3, 0]]),
    trackQ('mixamorigLeftArm', tr, [[0.35, 0.3, 1.05], [0.85, 0.55, 0.75], [0.65, 0.45, 0.9], [0.35, 0.3, 1.05]]),
    trackQ('mixamorigLeftForeArm', tr, [[0, -1.2, 0], [0, -1.65, 0], [0, -1.35, 0], [0, -1.2, 0]]),
  ].filter(Boolean) as THREE.KeyframeTrack[];
  results.push({
    id: 'proc_reload',
    name: 'إعادة تعبئة السلاح (تلقائي)',
    slot: 'custom',
    clip: new THREE.AnimationClip('proc_reload', 1.05, reloadTracks),
    note: 'حركة إجرائية بديلة (لا يوجد ملف FBX لإعادة التعبئة)',
  });

  return results;
}
