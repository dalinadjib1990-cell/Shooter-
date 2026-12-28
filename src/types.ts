export type AppMode = 'studio' | 'play';

export type AnimationSlot =
  | 'idle'
  | 'walk'
  | 'run'
  | 'shoot'
  | 'melee'
  | 'jump'
  | 'custom';

export type CameraPreset = 'front' | 'side' | 'back' | 'top' | 'closeup' | 'iso';

export type RetargetMode = 'safe' | 'direct';

export type UnityHumanoidBone =
  | 'Hips'
  | 'Spine'
  | 'Chest'
  | 'UpperChest'
  | 'Neck'
  | 'Head'
  | 'LeftShoulder'
  | 'LeftUpperArm'
  | 'LeftLowerArm'
  | 'LeftHand'
  | 'RightShoulder'
  | 'RightUpperArm'
  | 'RightLowerArm'
  | 'RightHand'
  | 'LeftUpperLeg'
  | 'LeftLowerLeg'
  | 'LeftFoot'
  | 'LeftToes'
  | 'RightUpperLeg'
  | 'RightLowerLeg'
  | 'RightFoot'
  | 'RightToes';

export interface BoneMappingEntry {
  unityBone: UnityHumanoidBone;
  modelBone: string;
}

export interface ClipItem {
  id: string;
  name: string;
  slot: AnimationSlot;
  source: 'builtin' | 'embedded' | 'uploaded';
  duration: number;
  fileName?: string;
  matchedBones?: number;
  totalTracks?: number;
  hipScaleRatio?: number;
}

export interface CharacterInfo {
  name: string;
  source: 'default' | 'uploaded';
  format: 'PROC' | 'GLB' | 'GLTF' | 'FBX' | 'OBJ';
  meshCount: number;
  triangleCount: number;
  boneCount: number;
  hasSkeleton: boolean;
  heightMeters: number;
  originalBounds: { x: number; y: number; z: number };
  scaleFactorApplied: number;
  mappedBones: BoneMappingEntry[];
  allBoneNames: string[];
  embeddedClipCount: number;
  warnings: string[];
}

export interface PlayHudState {
  health: number;
  maxHealth: number;
  ammo: number;
  maxAmmo: number;
  score: number;
  targetsAlive: number;
  targetsTotal: number;
  reloading: boolean;
  activeAction: string;
  hitFlash: boolean;
  speedRatio: number;
  soundMuted: boolean;
}

export interface PoseReport {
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

export interface SceneSnapshot {
  character: CharacterInfo;
  poseReport: PoseReport | null;
  clips: ClipItem[];
  activeClipId: string | null;
  isPlaying: boolean;
  playbackSpeed: number;
  motionAmplitude: number;
  autoRotate: boolean;
  showSkeleton: boolean;
  showWireframe: boolean;
  doubleSided: boolean;
  groundSnap: boolean;
  preserveProportions: boolean;
  facingOffsetDeg: number;
  retargetMode: RetargetMode;
  vfxIntensity: number;
  mode: AppMode;
  isSoftwareGl: boolean;
  loadingLabel: string | null;
  playHud: PlayHudState;
  lastError: string | null;
  lastNotice: string | null;
}

export const SLOT_LABELS_AR: Record<AnimationSlot, string> = {
  idle: 'وقوف',
  walk: 'مشي',
  run: 'جري',
  shoot: 'إطلاق نار',
  melee: 'قتال قريب',
  jump: 'قفز',
  custom: 'مخصص',
};
