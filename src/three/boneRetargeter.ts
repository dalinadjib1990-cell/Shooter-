import * as THREE from 'three';
import type { BoneMappingEntry, RetargetMode, UnityHumanoidBone } from '../types';

export interface RestBoneData {
  bone: THREE.Bone;
  canonical: UnityHumanoidBone | null;
  localPos: THREE.Vector3;
  localQuat: THREE.Quaternion;
  worldQuat: THREE.Quaternion;
  worldPos: THREE.Vector3;
}

export interface RigSnapshot {
  bones: Map<string, RestBoneData>;
  canonicalToBone: Map<UnityHumanoidBone, RestBoneData>;
  hipHeight: number;
  allBoneNames: string[];
  mappedEntries: BoneMappingEntry[];
}

const CANONICAL_PATTERNS: Array<[UnityHumanoidBone, RegExp[]]> = [
  ['Hips', [/^hips?$/, /^pelvis$/, /^root_?hip$/, /^cog$/, /^bip\d*pelvis$/]],
  ['UpperChest', [/^upper_?chest$/, /^spine_?0?3$/, /^spine_?2$/, /^chest_?upper$/]],
  ['Chest', [/^chest$/, /^spine_?0?2$/, /^spine_?1$/, /^torso_?upper$/]],
  ['Spine', [/^spine$/, /^spine_?0?1$/, /^spine_?0?0?$/, /^abdomen$/, /^torso$/, /^waist$/]],
  ['Neck', [/^neck(_?\d+)?$/, /^cervical$/]],
  ['Head', [/^head$/, /^skull$/, /^cranium$/]],

  ['LeftShoulder', [/^(left|l)[_.]?(shoulder|clavicle|collar)$/, /^(shoulder|clavicle|collar)[_.]?(left|l)$/]],
  ['LeftUpperArm', [/^(left|l)[_.]?(upper_?arm|arm|shoulder_?upper|humerus)$/, /^(upper_?arm|arm)[_.]?(left|l)$/]],
  ['LeftLowerArm', [/^(left|l)[_.]?(fore_?arm|lower_?arm|elbow|radius)$/, /^(fore_?arm|lower_?arm)[_.]?(left|l)$/]],
  ['LeftHand', [/^(left|l)[_.]?(hand|wrist)$/, /^(hand|wrist)[_.]?(left|l)$/]],

  ['RightShoulder', [/^(right|r)[_.]?(shoulder|clavicle|collar)$/, /^(shoulder|clavicle|collar)[_.]?(right|r)$/]],
  ['RightUpperArm', [/^(right|r)[_.]?(upper_?arm|arm|shoulder_?upper|humerus)$/, /^(upper_?arm|arm)[_.]?(right|r)$/]],
  ['RightLowerArm', [/^(right|r)[_.]?(fore_?arm|lower_?arm|elbow|radius)$/, /^(fore_?arm|lower_?arm)[_.]?(right|r)$/]],
  ['RightHand', [/^(right|r)[_.]?(hand|wrist)$/, /^(hand|wrist)[_.]?(right|r)$/]],

  ['LeftUpperLeg', [/^(left|l)[_.]?(up_?leg|upper_?leg|thigh|femur|hip_?leg)$/, /^(up_?leg|upper_?leg|thigh)[_.]?(left|l)$/]],
  ['LeftLowerLeg', [/^(left|l)[_.]?(leg|lower_?leg|shin|calf|knee|tibia)$/, /^(lower_?leg|shin|calf|leg)[_.]?(left|l)$/]],
  ['LeftFoot', [/^(left|l)[_.]?(foot|ankle)$/, /^(foot|ankle)[_.]?(left|l)$/]],
  ['LeftToes', [/^(left|l)[_.]?(toe|toes|toe_?base|ball)$/, /^(toe|toes|toe_?base)[_.]?(left|l)$/]],

  ['RightUpperLeg', [/^(right|r)[_.]?(up_?leg|upper_?leg|thigh|femur|hip_?leg)$/, /^(up_?leg|upper_?leg|thigh)[_.]?(right|r)$/]],
  ['RightLowerLeg', [/^(right|r)[_.]?(leg|lower_?leg|shin|calf|knee|tibia)$/, /^(lower_?leg|shin|calf|leg)[_.]?(right|r)$/]],
  ['RightFoot', [/^(right|r)[_.]?(foot|ankle)$/, /^(foot|ankle)[_.]?(right|r)$/]],
  ['RightToes', [/^(right|r)[_.]?(toe|toes|toe_?base|ball)$/, /^(toe|toes|toe_?base)[_.]?(right|r)$/]],
];

export function normalizeBoneName(raw: string): string {
  let name = raw.trim();
  // Strip namespace or armature path prefixes like "mixamorig:", "Armature|", "Character/"
  const splitParts = name.split(/[:|/\\]/);
  name = splitParts[splitParts.length - 1];
  // Remove common Mixamo/Blender/Biped prefixes
  name = name
    .replace(/^mixamorig\d*_?/i, '')
    .replace(/^def[-_]/i, '')
    .replace(/^org[-_]/i, '')
    .replace(/^mch[-_]/i, '')
    .replace(/^bip\d+[_\s-]?/i, '')
    .replace(/^j[-_]/i, '')
    .replace(/^b[-_]/i, '')
    .replace(/([a-z])([A-Z])/g, '$1_$2')
    .replace(/\s+/g, '_')
    .replace(/\.(\d+)$/, '')
    .toLowerCase();

  // Normalize Unreal / Blender side markers
  if (name.endsWith('_l')) name = `left_${name.slice(0, -2)}`;
  if (name.endsWith('_r')) name = `right_${name.slice(0, -2)}`;
  if (name.endsWith('.l')) name = `left_${name.slice(0, -2)}`;
  if (name.endsWith('.r')) name = `right_${name.slice(0, -2)}`;
  return name.replace(/_+/g, '_').replace(/^_|_$/g, '');
}

export function detectUnityBone(rawName: string): UnityHumanoidBone | null {
  const norm = normalizeBoneName(rawName);
  // Ignore finger bones when looking for hand/arm matches
  if (/thumb|index|middle|ring|pinky|finger|metacarpal|twist|roll|end$|_end$/i.test(norm)) {
    return null;
  }

  for (const [canonical, regexList] of CANONICAL_PATTERNS) {
    for (const rx of regexList) {
      if (rx.test(norm)) return canonical;
    }
  }
  return null;
}

export function captureRigSnapshot(root: THREE.Object3D): RigSnapshot {
  root.updateMatrixWorld(true);

  const bones = new Map<string, RestBoneData>();
  const canonicalToBone = new Map<UnityHumanoidBone, RestBoneData>();
  const allBoneNames: string[] = [];
  const mappedEntries: BoneMappingEntry[] = [];

  root.traverse((obj) => {
    if ((obj as THREE.Bone).isBone || obj.type === 'Bone') {
      const bone = obj as THREE.Bone;
      const canonical = detectUnityBone(bone.name);
      const worldPos = new THREE.Vector3();
      const worldQuat = new THREE.Quaternion();
      bone.getWorldPosition(worldPos);
      bone.getWorldQuaternion(worldQuat);

      const entry: RestBoneData = {
        bone,
        canonical,
        localPos: bone.position.clone(),
        localQuat: bone.quaternion.clone(),
        worldQuat,
        worldPos,
      };
      bones.set(bone.name, entry);
      allBoneNames.push(bone.name);

      if (canonical && !canonicalToBone.has(canonical)) {
        canonicalToBone.set(canonical, entry);
        mappedEntries.push({ unityBone: canonical, modelBone: bone.name });
      }
    }
  });

  // Also allow matching non-Bone named pivot groups for procedural rigs
  if (bones.size === 0) {
    root.traverse((obj) => {
      if (obj === root) return;
      const canonical = detectUnityBone(obj.name);
      if (canonical && !canonicalToBone.has(canonical)) {
        const worldPos = new THREE.Vector3();
        const worldQuat = new THREE.Quaternion();
        obj.getWorldPosition(worldPos);
        obj.getWorldQuaternion(worldQuat);
        const entry: RestBoneData = {
          bone: obj as THREE.Bone,
          canonical,
          localPos: obj.position.clone(),
          localQuat: obj.quaternion.clone(),
          worldQuat,
          worldPos,
        };
        bones.set(obj.name, entry);
        allBoneNames.push(obj.name);
        canonicalToBone.set(canonical, entry);
        mappedEntries.push({ unityBone: canonical, modelBone: obj.name });
      }
    });
  }

  const box = new THREE.Box3().setFromObject(root);
  const hips = canonicalToBone.get('Hips');
  const hipHeight = hips
    ? Math.max(0.05, hips.worldPos.y - box.min.y)
    : Math.max(0.5, (box.max.y - box.min.y) * 0.52);

  return {
    bones,
    canonicalToBone,
    hipHeight,
    allBoneNames,
    mappedEntries,
  };
}

export function resetRigToRestPose(rig: RigSnapshot): void {
  rig.bones.forEach((data) => {
    data.bone.position.copy(data.localPos);
    data.bone.quaternion.copy(data.localQuat);
  });
  rig.bones.forEach((data) => {
    data.bone.updateMatrix();
  });
}

export interface RetargetResult {
  clip: THREE.AnimationClip;
  matchedBones: number;
  totalTracks: number;
  hipScaleRatio: number;
}

const _qSrcRest = new THREE.Quaternion();
const _qSrcRestInv = new THREE.Quaternion();
const _qSrc = new THREE.Quaternion();
const _qDelta = new THREE.Quaternion();
const _qConj = new THREE.Quaternion();
const _qConjInv = new THREE.Quaternion();
const _qOut = new THREE.Quaternion();

/**
 * Retargets an AnimationClip from a source skeleton/file onto a target character rig
 * while strictly preserving the target character's own bone lengths and proportions
 * (no stretching, no scaling artifacts, no limb twisting).
 */
export function retargetAnimationClip(
  sourceClip: THREE.AnimationClip,
  targetRig: RigSnapshot,
  sourceRig: RigSnapshot | null,
  mode: RetargetMode,
  customName?: string,
): RetargetResult {
  const newTracks: THREE.KeyframeTrack[] = [];
  const matchedBoneSet = new Set<string>();

  const sourceHipHeight = sourceRig?.hipHeight ?? targetRig.hipHeight;
  const hipScaleRatio =
    sourceHipHeight > 0.01 ? THREE.MathUtils.clamp(targetRig.hipHeight / sourceHipHeight, 0.001, 100) : 1;

  for (const track of sourceClip.tracks) {
    const dotIdx = track.name.lastIndexOf('.');
    if (dotIdx === -1) continue;

    const rawNodeName = track.name.slice(0, dotIdx);
    // Strip path segments if track is like "Armature/mixamorig:Hips.quaternion"
    const cleanNodeName = rawNodeName.split('/').pop() ?? rawNodeName;
    const prop = track.name.slice(dotIdx + 1);

    // Anti-distortion Rule 1: Drop ALL scale tracks from external motions!
    if (prop === 'scale' && mode === 'safe') continue;

    // Resolve target bone by exact name first, then canonical humanoid name
    let targetData = targetRig.bones.get(cleanNodeName);
    let sourceData = sourceRig?.bones.get(cleanNodeName) ?? null;

    if (!targetData) {
      const canonical = detectUnityBone(cleanNodeName);
      if (canonical) {
        targetData = targetRig.canonicalToBone.get(canonical);
        if (!sourceData && sourceRig) {
          sourceData = sourceRig.canonicalToBone.get(canonical) ?? null;
        }
      }
    }

    if (!targetData) continue;

    const isHips = targetData.canonical === 'Hips';
    const targetTrackName = `${targetData.bone.name}.${prop}`;

    if (prop === 'position') {
      // Anti-distortion Rule 2: Only apply position translation to Hips (scaled by hip-height ratio).
      // Applying source bone positions to arms/legs/spine stretches and distorts the body!
      if (mode === 'safe' && !isHips) continue;

      const srcVals = track.values;
      const outVals = new Float32Array(srcVals.length);

      if (isHips && mode === 'safe') {
        const sRestPos = sourceData?.localPos;
        const tRestPos = targetData.localPos;
        const refX = sRestPos ? sRestPos.x : srcVals[0] ?? 0;
        const refY = sRestPos ? sRestPos.y : srcVals[1] ?? 0;
        const refZ = sRestPos ? sRestPos.z : srcVals[2] ?? 0;

        for (let i = 0; i < srcVals.length; i += 3) {
          // Keep character centered horizontally (prevent running off turntable in studio)
          // and scale vertical bob/jump cleanly by hip height ratio
          outVals[i] = tRestPos.x + (srcVals[i] - refX) * hipScaleRatio * 0.25;
          outVals[i + 1] = tRestPos.y + (srcVals[i + 1] - refY) * hipScaleRatio;
          outVals[i + 2] = tRestPos.z + (srcVals[i + 2] - refZ) * hipScaleRatio * 0.25;
        }
      } else {
        outVals.set(srcVals);
      }

      newTracks.push(new THREE.VectorKeyframeTrack(targetTrackName, Array.from(track.times), Array.from(outVals)));
      matchedBoneSet.add(targetData.bone.name);
    } else if (prop === 'quaternion') {
      const srcVals = track.values;
      const outVals = new Float32Array(srcVals.length);

      if (mode === 'safe') {
        // Use source skeleton rest quaternion if available; otherwise frame 0
        if (sourceData) {
          _qSrcRest.copy(sourceData.localQuat);
        } else if (srcVals.length >= 4) {
          _qSrcRest.set(srcVals[0], srcVals[1], srcVals[2], srcVals[3]).normalize();
        } else {
          _qSrcRest.identity();
        }
        _qSrcRestInv.copy(_qSrcRest).invert();

        // Basis alignment conjugation: C = targetWorldRest^-1 * sourceWorldRest
        const useBasisAlignment = Boolean(sourceData);
        if (useBasisAlignment && sourceData) {
          _qConj.copy(targetData.worldQuat).invert().multiply(sourceData.worldQuat).normalize();
          _qConjInv.copy(_qConj).invert();
        }

        for (let i = 0; i < srcVals.length; i += 4) {
          _qSrc.set(srcVals[i], srcVals[i + 1], srcVals[i + 2], srcVals[i + 3]).normalize();
          // Delta relative to source rest pose
          _qDelta.copy(_qSrcRestInv).multiply(_qSrc);

          if (useBasisAlignment) {
            // Convert rotation axis from source bone frame into target bone frame
            _qDelta.premultiply(_qConj).multiply(_qConjInv);
          }

          // Apply onto target's exact rest orientation
          _qOut.copy(targetData.localQuat).multiply(_qDelta).normalize();

          outVals[i] = _qOut.x;
          outVals[i + 1] = _qOut.y;
          outVals[i + 2] = _qOut.z;
          outVals[i + 3] = _qOut.w;
        }
      } else {
        outVals.set(srcVals);
      }

      newTracks.push(new THREE.QuaternionKeyframeTrack(targetTrackName, Array.from(track.times), Array.from(outVals)));
      matchedBoneSet.add(targetData.bone.name);
    } else if (prop === 'scale' && mode === 'direct') {
      newTracks.push(new THREE.VectorKeyframeTrack(targetTrackName, Array.from(track.times), Array.from(track.values)));
      matchedBoneSet.add(targetData.bone.name);
    }
  }

  const clip = new THREE.AnimationClip(customName || sourceClip.name, sourceClip.duration, newTracks);
  return {
    clip,
    matchedBones: matchedBoneSet.size,
    totalTracks: sourceClip.tracks.length,
    hipScaleRatio,
  };
}
