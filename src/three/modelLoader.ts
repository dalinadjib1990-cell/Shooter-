import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import type { CharacterInfo, PoseReport } from '../types';
import { captureRigSnapshot, type RigSnapshot } from './boneRetargeter';
import { autoRigCharacterModel, type InternalPoseData } from './poseAutoRigger';

export interface LoadedCharacterResult {
  /** Outer transform container (controls facing offset, ground snap, position in arena) */
  wrapper: THREE.Group;
  /** Inner untouched or pose-matched skinned model root (strictly uniform scaled 1:1:1) */
  model: THREE.Group;
  rig: RigSnapshot;
  embeddedClips: THREE.AnimationClip[];
  info: CharacterInfo;
  muzzlePoint: THREE.Object3D | null;
  poseReport: PoseReport | null;
  poseData: InternalPoseData | null;
  autoRigged: boolean;
}

export interface LoadedMotionResult {
  fileName: string;
  clips: THREE.AnimationClip[];
  sourceRig: RigSnapshot | null;
  tempObject: THREE.Object3D | null;
}

function getFileExtension(fileName: string): string {
  const parts = fileName.toLowerCase().split('.');
  return parts.length > 1 ? parts.pop()! : '';
}

function countGeometryStats(root: THREE.Object3D): { meshCount: number; triangleCount: number } {
  let meshCount = 0;
  let triangleCount = 0;
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry) {
      meshCount += 1;
      const geo = mesh.geometry;
      if (geo.index) {
        triangleCount += geo.index.count / 3;
      } else if (geo.attributes.position) {
        triangleCount += geo.attributes.position.count / 3;
      }
    }
  });
  return { meshCount, triangleCount: Math.round(triangleCount) };
}

function enhanceMaterials(root: THREE.Object3D, doubleSided: boolean, maxAnisotropy: number): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;

    mesh.castShadow = true;
    mesh.receiveShadow = true;

    if (mesh.geometry && !mesh.geometry.attributes.normal) {
      mesh.geometry.computeVertexNormals();
    }

    if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
      mesh.frustumCulled = false;
    }

    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    materials.forEach((mat) => {
      if (!mat) return;
      if (doubleSided) {
        mat.side = THREE.DoubleSide;
      }
      const std = mat as THREE.MeshStandardMaterial;
      if ('map' in std && std.map) {
        std.map.colorSpace = THREE.SRGBColorSpace;
        std.map.anisotropy = Math.min(maxAnisotropy, 8);
        std.map.needsUpdate = true;
      }
      if ('emissiveMap' in std && std.emissiveMap) {
        std.emissiveMap.colorSpace = THREE.SRGBColorSpace;
      }
      if ('envMapIntensity' in std) {
        std.envMapIntensity = 0.85;
      }
      mat.needsUpdate = true;
    });
  });
}

async function parseRawObjectFromBuffer(
  buffer: ArrayBuffer,
  fileName: string,
): Promise<{ object: THREE.Group; clips: THREE.AnimationClip[]; format: 'GLB' | 'GLTF' | 'FBX' | 'OBJ' }> {
  const ext = getFileExtension(fileName);

  if (ext === 'glb' || ext === 'gltf') {
    const loader = new GLTFLoader();
    return new Promise((resolve, reject) => {
      loader.parse(
        buffer,
        '',
        (gltf) => {
          resolve({
            object: gltf.scene,
            clips: gltf.animations ?? [],
            format: ext === 'glb' ? 'GLB' : 'GLTF',
          });
        },
        (err) => reject(new Error(`تعذّر قراءة ملف ${ext.toUpperCase()}: ${String(err)}`)),
      );
    });
  }

  if (ext === 'fbx') {
    const loader = new FBXLoader();
    try {
      const group = loader.parse(buffer, '');
      return {
        object: group,
        clips: group.animations ?? [],
        format: 'FBX',
      };
    } catch (err) {
      throw new Error(`تعذّر قراءة ملف FBX: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  if (ext === 'obj') {
    const loader = new OBJLoader();
    const text = new TextDecoder().decode(buffer);
    const group = loader.parse(text);
    const clayMat = new THREE.MeshStandardMaterial({
      color: 0xc2c9d4,
      roughness: 0.62,
      metalness: 0.14,
    });
    group.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.material = clayMat.clone();
      }
    });
    return {
      object: group,
      clips: [],
      format: 'OBJ',
    };
  }

  throw new Error('صيغة الملف غير مدعومة. الصيغ المدعومة: GLB, GLTF, FBX, OBJ');
}

async function buildCharacterFromBuffer(
  buffer: ArrayBuffer,
  fileName: string,
  doubleSided: boolean,
  maxAnisotropy: number,
  targetHeight = 1.82,
  enableAutoRig = true,
): Promise<LoadedCharacterResult> {
  const { object, clips, format } = await parseRawObjectFromBuffer(buffer, fileName);
  enhanceMaterials(object, doubleSided, maxAnisotropy);

  object.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(object);
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);

  const warnings: string[] = [];
  if (rawSize.lengthSq() < 1e-6) {
    throw new Error('الملف لا يحتوي على مجسمات ثلاثية الأبعاد صالحة.');
  }

  // Strictly UNIFORM scaling so body proportions can NEVER distort or squash!
  const heightBasis = rawSize.y > 0.001 ? rawSize.y : Math.max(rawSize.x, rawSize.y, rawSize.z);
  const uniformScale = targetHeight / heightBasis;
  object.scale.multiplyScalar(uniformScale);

  // Recompute bounds after uniform scale and pivot cleanly at bottom-center (0, 0, 0)
  object.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(object);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);

  object.position.x -= scaledCenter.x;
  object.position.z -= scaledCenter.z;
  object.position.y -= scaledBox.min.y;
  object.updateMatrixWorld(true);

  let finalModel: THREE.Group = object;
  let rig = captureRigSnapshot(object);
  let muzzlePoint: THREE.Object3D | null = null;
  let poseReport: PoseReport | null = null;
  let poseData: InternalPoseData | null = null;
  let autoRigged = false;

  // If the imported model has NO skeleton (like Hitem3D AI-generated sniper character!),
  // automatically read its real walking pose and construct a pose-matched rig with rigid weapon lock!
  if (enableAutoRig && rig.allBoneNames.length === 0) {
    const autoRig = autoRigCharacterModel(object);
    if (autoRig) {
      // Compute raw bottom minY of the baked geometry and apply strictly UNIFORM scale (1:1:1)
      const bakedBox = new THREE.Box3().setFromObject(autoRig.skinnedGroup);
      const bakedHeight = Math.max(0.01, bakedBox.max.y - bakedBox.min.y);
      const rigScale = targetHeight / bakedHeight;

      const torsoOffsetX = autoRig.poseData.torsoCenter.x * rigScale;
      const torsoOffsetZ = autoRig.poseData.torsoCenter.z * rigScale;
      const bottomY = bakedBox.min.y * rigScale;

      autoRig.skinnedGroup.scale.setScalar(rigScale);
      autoRig.skinnedGroup.position.set(-torsoOffsetX, -bottomY, -torsoOffsetZ);
      autoRig.skinnedGroup.updateMatrixWorld(true);

      finalModel = autoRig.skinnedGroup;
      rig = autoRig.rig;
      muzzlePoint = autoRig.muzzlePoint;
      poseReport = autoRig.report;
      poseData = autoRig.poseData;
      autoRigged = true;

      // Dispose original static geometry after cloning into SkinnedMesh
      disposeObject3D(object);
    }
  }

  const wrapper = new THREE.Group();
  wrapper.name = 'CharacterWrapper';
  wrapper.add(finalModel);
  finalModel.updateMatrixWorld(true);

  const { meshCount, triangleCount } = countGeometryStats(finalModel);

  if (!autoRigged && rig.allBoneNames.length === 0) {
    warnings.push('لا يحتوي المجسم على هيكل عظام (Rig). يمكن عرضه وتدويره، ولتكييف الحركات يُفضّل ملف GLB أو FBX مزود بعظام.');
  }

  const info: CharacterInfo = {
    name: fileName.replace(/\.[^/.]+$/, ''),
    source: 'uploaded',
    format,
    meshCount,
    triangleCount,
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
    embeddedClipCount: clips.length,
    warnings,
  };

  return {
    wrapper,
    model: finalModel,
    rig,
    embeddedClips: clips,
    info,
    muzzlePoint,
    poseReport,
    poseData,
    autoRigged,
  };
}

export async function loadCharacterFile(
  file: File,
  doubleSided: boolean,
  maxAnisotropy: number,
  targetHeight = 1.82,
): Promise<LoadedCharacterResult> {
  const buffer = await file.arrayBuffer();
  return buildCharacterFromBuffer(buffer, file.name, doubleSided, maxAnisotropy, targetHeight, true);
}

export async function loadCharacterFromUrl(
  url: string,
  fileName: string,
  doubleSided: boolean,
  maxAnisotropy: number,
  targetHeight = 1.82,
  enableAutoRig = true,
): Promise<LoadedCharacterResult> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`تعذّر تحميل الملف ${fileName} (${res.status})`);
  const buffer = await res.arrayBuffer();
  return buildCharacterFromBuffer(buffer, fileName, doubleSided, maxAnisotropy, targetHeight, enableAutoRig);
}

async function buildMotionFromBuffer(buffer: ArrayBuffer, fileName: string): Promise<LoadedMotionResult> {
  const ext = getFileExtension(fileName);
  if (ext === 'obj') {
    throw new Error('ملفات OBJ لا تحتوي على حركات. استخدم ملفات FBX أو GLB أو GLTF للحركات.');
  }
  const { object, clips } = await parseRawObjectFromBuffer(buffer, fileName);
  if (clips.length === 0) {
    throw new Error('لم يتم العثور على أي حركات (Animation Clips) داخل هذا الملف.');
  }
  object.updateMatrixWorld(true);
  const sourceRig = captureRigSnapshot(object);

  return {
    fileName,
    clips,
    sourceRig: sourceRig.allBoneNames.length > 0 ? sourceRig : null,
    tempObject: object,
  };
}

export async function loadMotionFile(file: File): Promise<LoadedMotionResult> {
  const buffer = await file.arrayBuffer();
  return buildMotionFromBuffer(buffer, file.name);
}

export async function loadMotionFromUrl(url: string, fileName: string): Promise<LoadedMotionResult> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`تعذّر تحميل الحركة ${fileName} (${res.status})`);
  const buffer = await res.arrayBuffer();
  return buildMotionFromBuffer(buffer, fileName);
}

export async function loadWeaponFile(
  file: File,
  doubleSided: boolean,
  maxAnisotropy: number,
): Promise<{ object: THREE.Group; name: string }> {
  const buffer = await file.arrayBuffer();
  const { object } = await parseRawObjectFromBuffer(buffer, file.name);
  enhanceMaterials(object, doubleSided, maxAnisotropy);
  return {
    object,
    name: file.name.replace(/\.[^/.]+$/, ''),
  };
}

export function disposeObject3D(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      geometries.add(mesh.geometry);
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (!m) return;
        materials.add(m);
        const rec = m as unknown as Record<string, unknown>;
        Object.values(rec).forEach((val) => {
          if (val && (val as THREE.Texture).isTexture) {
            textures.add(val as THREE.Texture);
          }
        });
      });
    }
  });

  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
  textures.forEach((t) => t.dispose());
}
