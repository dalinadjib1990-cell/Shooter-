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

export type WeaponId =
  | 'unarmed'
  | 'assault_rifle'
  | 'bullpup'
  | 'sniper'
  | 'shotgun'
  | 'smg'
  | 'pistol'
  | 'knife';

export type AudioSlot = 'fire' | 'reload' | 'equip' | 'empty' | 'hit';

export interface WeaponSpec {
  id: WeaponId;
  ar: string;
  shortAr: string;
  weaponClass: WeaponClass;
  canHolsterOnBack: boolean;
  glbUrl?: string;
  desiredLengthMeters: number;
  maxAmmo: number;
  reserveAmmo: number;
  fireRate: number;
  reloadDuration: number;
  damage: number;
  pellets: number;
  spread: number;
  zoomFov: number;
  shake: number;
  splashRadius?: number;
  muzzleColor?: number;
}

export const WEAPON_ORDER: WeaponId[] = [
  'assault_rifle',
  'bullpup',
  'sniper',
  'shotgun',
  'smg',
  'pistol',
  'knife',
  'unarmed',
];

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  assault_rifle: {
    id: 'assault_rifle',
    ar: 'بندقية هجومية',
    shortAr: 'بندقية',
    weaponClass: 'firearm',
    canHolsterOnBack: true,
    glbUrl: '/models/weapons/assault_rifle.glb',
    desiredLengthMeters: 0.9,
    maxAmmo: 30,
    reserveAmmo: 150,
    fireRate: 0.115,
    reloadDuration: 1.25,
    damage: 26,
    pellets: 1,
    spread: 0.012,
    zoomFov: 50,
    shake: 0.08,
    muzzleColor: 0xffb347,
  },
  bullpup: {
    id: 'bullpup',
    ar: 'بندقية بول باب',
    shortAr: 'بول باب',
    weaponClass: 'firearm',
    canHolsterOnBack: true,
    glbUrl: '/models/weapons/bullpup.glb',
    desiredLengthMeters: 0.84,
    maxAmmo: 35,
    reserveAmmo: 140,
    fireRate: 0.095,
    reloadDuration: 1.35,
    damage: 24,
    pellets: 1,
    spread: 0.014,
    zoomFov: 48,
    shake: 0.075,
    muzzleColor: 0xfcd34d,
  },
  sniper: {
    id: 'sniper',
    ar: 'بندقية قناصة',
    shortAr: 'قناصة',
    weaponClass: 'firearm',
    canHolsterOnBack: true,
    glbUrl: '/models/weapons/sniper.glb',
    desiredLengthMeters: 1.18,
    maxAmmo: 8,
    reserveAmmo: 40,
    fireRate: 0.68,
    reloadDuration: 1.75,
    damage: 96,
    pellets: 1,
    spread: 0.002,
    zoomFov: 32,
    shake: 0.16,
    muzzleColor: 0xfef08a,
  },
  shotgun: {
    id: 'shotgun',
    ar: 'بندقية شوت قن',
    shortAr: 'شوت قن',
    weaponClass: 'firearm',
    canHolsterOnBack: true,
    glbUrl: '/models/weapons/shotgun.glb',
    desiredLengthMeters: 0.94,
    maxAmmo: 8,
    reserveAmmo: 48,
    fireRate: 0.54,
    reloadDuration: 1.55,
    damage: 20,
    pellets: 6,
    spread: 0.075,
    zoomFov: 52,
    shake: 0.17,
    muzzleColor: 0xff8a3d,
  },
  smg: {
    id: 'smg',
    ar: 'رشاش خفيف SMG',
    shortAr: 'رشاش',
    weaponClass: 'firearm',
    canHolsterOnBack: false,
    glbUrl: '/models/weapons/smg.glb',
    desiredLengthMeters: 0.64,
    maxAmmo: 40,
    reserveAmmo: 200,
    fireRate: 0.072,
    reloadDuration: 1.05,
    damage: 17,
    pellets: 1,
    spread: 0.026,
    zoomFov: 52,
    shake: 0.055,
    muzzleColor: 0xfbbf24,
  },
  pistol: {
    id: 'pistol',
    ar: 'مسدس كاتم',
    shortAr: 'مسدس',
    weaponClass: 'firearm',
    canHolsterOnBack: false,
    glbUrl: '/models/weapons/pistol.glb',
    desiredLengthMeters: 0.34,
    maxAmmo: 15,
    reserveAmmo: 90,
    fireRate: 0.175,
    reloadDuration: 0.9,
    damage: 28,
    pellets: 1,
    spread: 0.01,
    zoomFov: 52,
    shake: 0.04,
    muzzleColor: 0xfde68a,
  },
  knife: {
    id: 'knife',
    ar: 'خنجر تكتيكي',
    shortAr: 'خنجر',
    weaponClass: 'melee',
    canHolsterOnBack: false,
    glbUrl: '/models/weapons/knife.glb',
    desiredLengthMeters: 0.42,
    maxAmmo: 0,
    reserveAmmo: 0,
    fireRate: 0.35,
    reloadDuration: 0,
    damage: 38,
    pellets: 1,
    spread: 0,
    zoomFov: 58,
    shake: 0.08,
  },
  unarmed: {
    id: 'unarmed',
    ar: 'قتال يدوي',
    shortAr: 'يدوي',
    weaponClass: 'unarmed',
    canHolsterOnBack: false,
    desiredLengthMeters: 0,
    maxAmmo: 0,
    reserveAmmo: 0,
    fireRate: 0.35,
    reloadDuration: 0,
    damage: 24,
    pellets: 1,
    spread: 0,
    zoomFov: 58,
    shake: 0.07,
  },
};

export const AUDIO_SLOT_LABELS_AR: Record<AudioSlot, string> = {
  fire: 'إطلاق',
  reload: 'تلقيم',
  equip: 'تبديل',
  empty: 'فراغ',
  hit: 'إصابة',
};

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
  reserveAmmo: number;
  reloadProgress: number;
  weaponId: WeaponId;
  backWeaponId: WeaponId | null;
  weaponSwitching: boolean;
  score: number;
  targetsAlive: number;
  targetsTotal: number;
  reloading: boolean;
  activeAction: string;
  hitFlash: boolean;
  reticleOnTarget?: boolean;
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
  combatState?: string;
  comboChainName?: string;
  powerCharge?: number;
  powerCooldown?: number;
  dodgeIFrame?: boolean;
  blockLevel?: 'high' | 'low' | 'none';
  combatMode?: 'unarmed' | 'armed';
  enemiesAlive?: number;
  enemiesTotal?: number;
  enemyLoading?: boolean;
  gamepadConnected?: boolean;
  gamepadName?: string;
  activeWorldId?: string;
  worldLoading?: boolean;
  lastHitHeadshot?: boolean;
  // Cover Shooter & Mission Progression fields
  inCover?: boolean;
  coverPeeking?: boolean;
  coverNearby?: boolean;
  nextCoverAvailable?: boolean;
  coverKind?: 'sandbag' | 'wall' | 'barrier' | 'vehicle';
  cqcPrompt?: boolean;
  missionId?: string;
  missionNameAr?: string;
  missionWaveIndex?: number;
  missionWaveTotal?: number;
  missionObjectiveAr?: string;
  missionVictory?: boolean;
  bossNameAr?: string;
  bossHealth?: number;
  bossMaxHealth?: number;
  // Full Tactical FSM, Peek, Stealth & Interconnected Open-World Sectors
  heroFsmState?: string;
  coverPeekSide?: 'left' | 'right' | 'center' | 'none';
  isFiring?: boolean;
  isReloading?: boolean;
  isPeeking?: boolean;
  lockedTarget?: {
    id: string;
    screenX: number;
    screenY: number;
    dist: number;
    hpRatio: number;
  } | null;
  stealthState?: 'hidden' | 'alert' | 'combat';
  activeSectorId?: string;
  activeSectorNameAr?: string;
  sectorPrimaryObjAr?: string;
  sectorSideObjAr?: string;
  nearbyGateLabelAr?: string;
  nearbyGateSectorId?: string;
  aimAssistEnabled?: boolean;
  /** Vertical screen offset in vh units synced with clamped camera aim pitch & raycast NDC Y */
  crosshairOffsetY?: number;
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
  weaponId: WeaponId;
  backWeaponId: WeaponId | null;
  weaponsLoadedCount: number;
  customWeaponNames: { firearm: string | null; melee: string | null };
  loadedAudioSlots: Record<string, string>;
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
  loadingProgress: number;
  bootReady: boolean;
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
