export type AppMode = 'studio' | 'play';

export type AnimationSlot =
  | 'idle'
  | 'walk'
  | 'run'
  | 'shoot'
  | 'melee'
  | 'jump'
  | 'custom';

export type WeaponClass = 'unarmed' | 'firearm' | 'melee';

export type CharacterPresetId = 'desert_warrior' | 'sniper';

export type AnimCategory =
  | 'movement'
  | 'unarmed'
  | 'combo'
  | 'weapon'
  | 'reaction'
  | 'excluded';

export interface WarriorAnimManifestEntry {
  id: string;
  file: string;
  ar: string;
  en: string;
  category: AnimCategory;
  weaponClass: 'unarmed' | 'firearm' | 'melee' | 'any';
  slot: AnimationSlot;
  combatOk: boolean;
  comboRole?: string;
  damage?: number;
  hitStart?: number;
  hitEnd?: number;
  duplicates?: string[];
  note?: string;
  duration: number;
  boneCount: number;
  trackCount: number;
  rawSizeKB: number;
  jsonSizeKB: number;
  url: string;
}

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
  source: 'builtin' | 'embedded' | 'uploaded' | 'library';
  duration: number;
  fileName?: string;
  matchedBones?: number;
  totalTracks?: number;
  hipScaleRatio?: number;
  category?: AnimCategory;
  weaponClass?: 'unarmed' | 'firearm' | 'melee' | 'any';
  combatOk?: boolean;
  comboRole?: string;
  damage?: number;
  hitStart?: number;
  hitEnd?: number;
  lazyUrl?: string;
  loaded?: boolean;
  jsonSizeKB?: number;
  rawSizeKB?: number;
  note?: string;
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
  weaponClass: WeaponClass;
  comboStep: number;
  isAiming: boolean;
  isBlocking: boolean;
  isCrouching: boolean;
  isCrawling: boolean;
  isSprinting: boolean;
  counterReady: boolean;
  lastDamageDealt: number;
  stateName: string;
  tripleKickActive?: boolean;
  nearObstacle?: boolean;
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
  activePreset: CharacterPresetId;
  weaponClass: WeaponClass;
  customWeaponNames: { firearm: string | null; melee: string | null };
  poseReport: PoseReport | null;
  clips: ClipItem[];
  animManifest: WarriorAnimManifestEntry[];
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
  touchControlsEnabled: boolean;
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

export const WEAPON_CLASS_LABELS_AR: Record<WeaponClass, string> = {
  unarmed: 'قتال يدوي',
  firearm: 'سلاح ناري',
  melee: 'سلاح أبيض',
};

export const CATEGORY_LABELS_AR: Record<AnimCategory, string> = {
  movement: 'حركة',
  unarmed: 'قتال يدوي',
  combo: 'كابويرا / كومبو',
  weapon: 'أسلحة',
  reaction: 'إصابات وموت',
  excluded: 'غير قتالي (مستبعد)',
};
