import type { EnemyArchetypeId, EnemyCombatRole } from './enemySystem';
import type { WorldId } from './worldManager';

export type MissionId =
  | 'desert_base_assault'
  | 'abandoned_city'
  | 'bunker_infiltration'
  | 'convoy_ambush'
  | 'fortress_boss';

export interface MissionWaveUnit {
  archetype: EnemyArchetypeId;
  role: EnemyCombatRole;
  x: number;
  z: number;
  isBoss?: boolean;
  bossNameAr?: string;
  bossHp?: number;
  tactic?: 'cover' | 'flank' | 'suppress' | 'rush';
}

export interface MissionWave {
  labelAr: string;
  objectiveAr: string;
  /** Optional forward progression anchor Z where player cover lane advances */
  advanceZ?: number;
  units: MissionWaveUnit[];
}

export interface MissionCoverHint {
  x: number;
  z: number;
  /** Unit normal pointing from obstacle toward player side (where player hides) */
  normalX: number;
  normalZ: number;
  width: number;
  height: number;
  kind: 'sandbag' | 'wall' | 'barrier' | 'vehicle';
}

export interface MissionSpec {
  id: MissionId;
  order: number;
  worldId: WorldId;
  nameAr: string;
  subtitleAr: string;
  difficultyAr: 'سهل' | 'متوسط' | 'صعب' | 'ملحمي';
  difficultyColor: string;
  hasBoss: boolean;
  previewUrl?: string;
  fogColor: number;
  fogDensity: number;
  skyColor: number;
  /** Semi-linear lateral & forward corridor limits (player still moves freely inside tactical lane!) */
  laneBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  playerStart: { x: number; z: number; yaw: number };
  /** Extra tactical cover positions placed flush on ground for clear Cover Fire gameplay */
  missionCovers: MissionCoverHint[];
  waves: MissionWave[];
}

export const MISSION_ORDER: MissionId[] = [
  'desert_base_assault',
  'abandoned_city',
  'bunker_infiltration',
  'convoy_ambush',
  'fortress_boss',
];

export const MISSION_CATALOG: Record<MissionId, MissionSpec> = {
  desert_base_assault: {
    id: 'desert_base_assault',
    order: 1,
    worldId: 'training_arena',
    nameAr: 'اقتحام القاعدة الصحراوية',
    subtitleAr: 'تقدّم بين أكياس الرمل والحواجز الخرسانية وطهّر القطاع من قوات الحراسة',
    difficultyAr: 'سهل',
    difficultyColor: 'emerald',
    hasBoss: false,
    fogColor: 0x261f18,
    fogDensity: 0.015,
    skyColor: 0x2c241b,
    laneBounds: { minX: -12.5, maxX: 12.5, minZ: -11.5, maxZ: 15.0 },
    playerStart: { x: 0, z: -8.5, yaw: 0 },
    missionCovers: [
      { x: -2.8, z: -6.2, normalX: 0, normalZ: -1, width: 3.0, height: 1.08, kind: 'sandbag' },
      { x: 3.0, z: -6.0, normalX: 0, normalZ: -1, width: 2.8, height: 1.08, kind: 'sandbag' },
      { x: 0, z: -1.8, normalX: 0, normalZ: -1, width: 3.2, height: 1.12, kind: 'barrier' },
      { x: -5.2, z: 2.2, normalX: 0.1, normalZ: -1, width: 3.0, height: 1.15, kind: 'wall' },
      { x: 5.0, z: 2.6, normalX: -0.1, normalZ: -1, width: 3.0, height: 1.15, kind: 'wall' },
    ],
    waves: [
      {
        labelAr: 'الموجة 1: اختراق البوابة',
        objectiveAr: 'تغطَّ خلف الحواجز واقضِ على الحراس',
        units: [
          { archetype: 'swat', role: 'armed', x: -4.2, z: 7.5, tactic: 'cover' },
          { archetype: 'swat', role: 'armed', x: 4.0, z: 8.2, tactic: 'suppress' },
          { archetype: 'riot', role: 'melee', x: 0.2, z: 5.8, tactic: 'rush' },
        ],
      },
      {
        labelAr: 'الموجة 2: تعزيزات القاعدة',
        objectiveAr: 'صدّ الالتفاف الجانبي وطهّر الساحة',
        advanceZ: -1.2,
        units: [
          { archetype: 'female_scifi', role: 'armed', x: -7.2, z: 6.5, tactic: 'flank' },
          { archetype: 'sniper', role: 'armed', x: 1.2, z: 12.2, tactic: 'cover' },
          { archetype: 'space_marine', role: 'armed', x: 5.5, z: 9.0, tactic: 'suppress' },
          { archetype: 'riot', role: 'melee', x: -2.0, z: 8.0, tactic: 'rush' },
        ],
      },
    ],
  },

  abandoned_city: {
    id: 'abandoned_city',
    order: 2,
    worldId: 'urban_base',
    nameAr: 'معركة المدينة المهجورة',
    subtitleAr: 'قتال شوارع بين المباني المهجورة وحواجز الطرق مع تسلل سريع من الأجنحة',
    difficultyAr: 'متوسط',
    difficultyColor: 'sky',
    hasBoss: false,
    previewUrl: '/models/worlds/urban_base/preview.png',
    fogColor: 0x161f2d,
    fogDensity: 0.013,
    skyColor: 0x1b2638,
    laneBounds: { minX: -12.8, maxX: 12.8, minZ: -11.0, maxZ: 16.5 },
    playerStart: { x: 0, z: -7.5, yaw: 0 },
    missionCovers: [
      { x: -3.2, z: -4.8, normalX: 0, normalZ: -1, width: 3.1, height: 1.12, kind: 'barrier' },
      { x: 3.4, z: -4.5, normalX: 0, normalZ: -1, width: 3.1, height: 1.12, kind: 'barrier' },
      { x: 0, z: 0.5, normalX: 0, normalZ: -1, width: 3.4, height: 1.15, kind: 'sandbag' },
      { x: -6.2, z: 4.5, normalX: 0.15, normalZ: -1, width: 2.8, height: 1.15, kind: 'barrier' },
      { x: 6.2, z: 4.8, normalX: -0.15, normalZ: -1, width: 2.8, height: 1.15, kind: 'barrier' },
    ],
    waves: [
      {
        labelAr: 'الموجة 1: تمشيط الشارع',
        objectiveAr: 'استخدم الحواجز للرد على نيران القناص والجنود',
        units: [
          { archetype: 'swat', role: 'armed', x: -5.5, z: 8.5, tactic: 'cover' },
          { archetype: 'female_scifi', role: 'armed', x: 6.5, z: 7.5, tactic: 'flank' },
          { archetype: 'sniper', role: 'armed', x: 0.5, z: 14.2, tactic: 'cover' },
          { archetype: 'riot', role: 'melee', x: -1.5, z: 6.2, tactic: 'rush' },
        ],
      },
      {
        labelAr: 'الموجة 2: كمين المباني',
        objectiveAr: 'احسم المواجهة ضد الفرقة الآلية والمسلحين',
        advanceZ: 0.5,
        units: [
          { archetype: 'robot', role: 'armed', x: 0.0, z: 12.8, tactic: 'suppress' },
          { archetype: 'female_scifi', role: 'armed', x: -8.2, z: 8.8, tactic: 'flank' },
          { archetype: 'female_scifi', role: 'armed', x: 8.2, z: 8.8, tactic: 'flank' },
          { archetype: 'swat', role: 'armed', x: 3.2, z: 10.5, tactic: 'cover' },
        ],
      },
    ],
  },

  bunker_infiltration: {
    id: 'bunker_infiltration',
    order: 3,
    worldId: 'training_arena',
    nameAr: 'اختراق المخبأ المحصن',
    subtitleAr: 'ممر ضيق مظلم يجمع بين التغطية القريبة والاشتباك اليدوي السريع مع المقتحمين',
    difficultyAr: 'متوسط',
    difficultyColor: 'amber',
    hasBoss: false,
    fogColor: 0x0c1018,
    fogDensity: 0.024,
    skyColor: 0x0b0e16,
    laneBounds: { minX: -9.5, maxX: 9.5, minZ: -11.5, maxZ: 15.0 },
    playerStart: { x: 0, z: -8.2, yaw: 0 },
    missionCovers: [
      { x: -2.4, z: -5.4, normalX: 0, normalZ: -1, width: 2.8, height: 1.15, kind: 'wall' },
      { x: 2.6, z: -5.2, normalX: 0, normalZ: -1, width: 2.8, height: 1.15, kind: 'wall' },
      { x: -4.2, z: -0.8, normalX: 0.15, normalZ: -1, width: 2.8, height: 1.15, kind: 'wall' },
      { x: 4.2, z: -0.6, normalX: -0.15, normalZ: -1, width: 2.8, height: 1.15, kind: 'wall' },
      { x: 0, z: 3.8, normalX: 0, normalZ: -1, width: 3.2, height: 1.12, kind: 'sandbag' },
    ],
    waves: [
      {
        labelAr: 'الموجة 1: بوابة المخبأ',
        objectiveAr: 'صدّ هجوم وحدات الشغب بالقتال اليدوي أو النار القريبة',
        units: [
          { archetype: 'riot', role: 'melee', x: -2.5, z: 6.2, tactic: 'rush' },
          { archetype: 'riot', role: 'melee', x: 2.6, z: 7.0, tactic: 'rush' },
          { archetype: 'swat', role: 'armed', x: -4.8, z: 9.5, tactic: 'cover' },
          { archetype: 'swat', role: 'armed', x: 4.8, z: 9.5, tactic: 'suppress' },
        ],
      },
      {
        labelAr: 'الموجة 2: غرفة التحكم',
        objectiveAr: 'اخترق الحراسة الثقيلة وأنهِ التهديد الآلي',
        advanceZ: -0.5,
        units: [
          { archetype: 'space_marine', role: 'armed', x: -3.2, z: 10.5, tactic: 'suppress' },
          { archetype: 'robot', role: 'armed', x: 3.5, z: 11.2, tactic: 'suppress' },
          { archetype: 'female_scifi', role: 'armed', x: 0.0, z: 8.4, tactic: 'flank' },
          { archetype: 'riot', role: 'melee', x: -1.2, z: 6.0, tactic: 'rush' },
        ],
      },
    ],
  },

  convoy_ambush: {
    id: 'convoy_ambush',
    order: 4,
    worldId: 'ruins_valley',
    nameAr: 'كمين القافلة',
    subtitleAr: 'مواجهة شرسة وسط حطام الدبابات والمروحية مع نيران قمعية كثيفة ومناورات التفاف',
    difficultyAr: 'صعب',
    difficultyColor: 'orange',
    hasBoss: false,
    previewUrl: '/models/worlds/ruins_valley/tex/rubble_col.jpg',
    fogColor: 0x2a2018,
    fogDensity: 0.014,
    skyColor: 0x33271e,
    laneBounds: { minX: -13.5, maxX: 13.5, minZ: -11.5, maxZ: 17.0 },
    playerStart: { x: 0, z: -8.0, yaw: 0 },
    missionCovers: [
      { x: -3.4, z: -5.2, normalX: 0, normalZ: -1, width: 3.2, height: 1.12, kind: 'sandbag' },
      { x: 3.5, z: -5.0, normalX: 0, normalZ: -1, width: 3.2, height: 1.12, kind: 'sandbag' },
      { x: -0.5, z: -0.6, normalX: 0, normalZ: -1, width: 3.6, height: 1.2, kind: 'barrier' },
      { x: -7.0, z: 3.0, normalX: 0.25, normalZ: -1, width: 3.0, height: 1.15, kind: 'vehicle' },
      { x: 6.8, z: 3.4, normalX: -0.25, normalZ: -1, width: 3.0, height: 1.15, kind: 'vehicle' },
    ],
    waves: [
      {
        labelAr: 'الموجة 1: الكمين الأول',
        objectiveAr: 'انتقل بين الحواجز وحطام المركبات للقضاء على القافلة',
        units: [
          { archetype: 'space_marine', role: 'armed', x: -5.5, z: 9.2, tactic: 'suppress' },
          { archetype: 'swat', role: 'armed', x: 5.8, z: 8.6, tactic: 'cover' },
          { archetype: 'sniper', role: 'armed', x: 1.5, z: 14.8, tactic: 'cover' },
          { archetype: 'riot', role: 'melee', x: 0.2, z: 6.5, tactic: 'rush' },
        ],
      },
      {
        labelAr: 'الموجة 2: هجوم الدعم المدرّع',
        objectiveAr: 'دمّر الروبوتات والفرقة السريعة قبل تطويقك',
        advanceZ: -0.5,
        units: [
          { archetype: 'robot', role: 'armed', x: -4.5, z: 12.2, tactic: 'suppress' },
          { archetype: 'robot', role: 'armed', x: 4.8, z: 12.8, tactic: 'suppress' },
          { archetype: 'female_scifi', role: 'armed', x: -8.5, z: 7.5, tactic: 'flank' },
          { archetype: 'female_scifi', role: 'armed', x: 8.5, z: 7.5, tactic: 'flank' },
          { archetype: 'riot', role: 'melee', x: 0.0, z: 7.2, tactic: 'rush' },
        ],
      },
    ],
  },

  fortress_boss: {
    id: 'fortress_boss',
    order: 5,
    worldId: 'urban_base',
    nameAr: 'معركة قلعة القائد',
    subtitleAr: 'المواجهة الحاسمة ضد القائد الآلي المدرّع وحراسه النخبة في ساحة القلعة',
    difficultyAr: 'ملحمي',
    difficultyColor: 'rose',
    hasBoss: true,
    previewUrl: '/models/worlds/urban_base/preview.png',
    fogColor: 0x22161c,
    fogDensity: 0.012,
    skyColor: 0x2b1b22,
    laneBounds: { minX: -13.0, maxX: 13.0, minZ: -11.0, maxZ: 16.5 },
    playerStart: { x: 0, z: -7.8, yaw: 0 },
    missionCovers: [
      { x: -3.5, z: -5.0, normalX: 0, normalZ: -1, width: 3.2, height: 1.12, kind: 'sandbag' },
      { x: 3.5, z: -5.0, normalX: 0, normalZ: -1, width: 3.2, height: 1.12, kind: 'sandbag' },
      { x: 0, z: -0.5, normalX: 0, normalZ: -1, width: 3.4, height: 1.16, kind: 'barrier' },
      { x: -6.8, z: 3.8, normalX: 0.15, normalZ: -1, width: 3.0, height: 1.15, kind: 'barrier' },
      { x: 6.8, z: 3.8, normalX: -0.15, normalZ: -1, width: 3.0, height: 1.15, kind: 'barrier' },
    ],
    waves: [
      {
        labelAr: 'الموجة 1: الحرس النخبة',
        objectiveAr: 'تخلّص من الحرس لفتح المواجهة مع القائد',
        units: [
          { archetype: 'space_marine', role: 'armed', x: -5.5, z: 8.8, tactic: 'suppress' },
          { archetype: 'space_marine', role: 'armed', x: 5.5, z: 8.8, tactic: 'suppress' },
          { archetype: 'female_scifi', role: 'armed', x: 0.0, z: 11.2, tactic: 'flank' },
          { archetype: 'riot', role: 'melee', x: -2.0, z: 6.4, tactic: 'rush' },
        ],
      },
      {
        labelAr: 'الزعيم: القائد المدرّع تيتان-X',
        objectiveAr: 'تغطَّ من نيرانه القمعية واستهدف الرأس لإضعافه!',
        advanceZ: -0.5,
        units: [
          {
            archetype: 'robot',
            role: 'armed',
            x: 0.0,
            z: 12.6,
            isBoss: true,
            bossNameAr: 'القائد المدرّع: تيتان-X',
            bossHp: 620,
            tactic: 'suppress',
          },
          { archetype: 'female_scifi', role: 'armed', x: -7.5, z: 9.0, tactic: 'flank' },
          { archetype: 'swat', role: 'armed', x: 7.5, z: 9.0, tactic: 'cover' },
        ],
      },
    ],
  },
};
