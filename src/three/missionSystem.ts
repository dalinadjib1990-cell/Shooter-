import type { EnemyArchetypeId, EnemyCombatRole } from './enemySystem';
import type { WorldId } from './worldManager';

export type MissionId = 'abandoned_city';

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

export const MISSION_ORDER: MissionId[] = ['abandoned_city'];

export const MISSION_CATALOG: Record<MissionId, MissionSpec> = {
  abandoned_city: {
    id: 'abandoned_city',
    order: 1,
    worldId: 'abandoned_city',
    nameAr: 'المدينة المهجورة',
    subtitleAr: 'المستوى الأول: شارع منظم ومدمّر من 3 مناطق — مدخل الشارع، منتصف المدينة، ونقطة التفتيش العسكرية',
    difficultyAr: 'متوسط',
    difficultyColor: 'sky',
    hasBoss: false,
    previewUrl: '/models/worlds/abandoned_city/tex/road_col.jpg',
    fogColor: 0x3b3126,
    fogDensity: 0.0085,
    skyColor: 0x4b3e30,
    laneBounds: { minX: -14.2, maxX: 14.2, minZ: -20.5, maxZ: 23.0 },
    playerStart: { x: 0, z: -17.5, yaw: 0 },
    missionCovers: [
      { x: -2.8, z: -14.2, normalX: 0, normalZ: -1, width: 2.9, height: 1.08, kind: 'barrier' },
      { x: 2.8, z: -14.2, normalX: 0, normalZ: -1, width: 2.9, height: 1.08, kind: 'barrier' },
      { x: -4.1, z: -11.0, normalX: 0, normalZ: -1, width: 2.9, height: 1.22, kind: 'vehicle' },
      { x: 4.2, z: -11.4, normalX: 0, normalZ: -1, width: 3.1, height: 1.2, kind: 'vehicle' },
      { x: 0.0, z: -2.6, normalX: 0, normalZ: -1, width: 3.2, height: 1.12, kind: 'barrier' },
      { x: -9.8, z: -2.8, normalX: 0.2, normalZ: -1, width: 2.6, height: 1.08, kind: 'barrier' },
      { x: -4.4, z: 1.0, normalX: 0, normalZ: -1, width: 2.8, height: 1.22, kind: 'vehicle' },
      { x: 3.9, z: 3.6, normalX: -0.25, normalZ: -1, width: 3.4, height: 1.25, kind: 'vehicle' },
      { x: -2.6, z: 6.8, normalX: 0, normalZ: -1, width: 2.6, height: 1.08, kind: 'barrier' },
      { x: 6.4, z: -1.4, normalX: -0.15, normalZ: -1, width: 2.8, height: 1.1, kind: 'barrier' },
      { x: 9.8, z: 12.2, normalX: -0.2, normalZ: -1, width: 2.6, height: 1.08, kind: 'barrier' },
      { x: -2.0, z: 14.0, normalX: 0, normalZ: -1, width: 2.9, height: 1.08, kind: 'barrier' },
      { x: -4.9, z: 14.8, normalX: 0.1, normalZ: -1, width: 3.2, height: 1.25, kind: 'vehicle' },
      { x: 5.0, z: 14.8, normalX: -0.1, normalZ: -1, width: 3.1, height: 1.22, kind: 'vehicle' },
      { x: 2.2, z: 18.6, normalX: 0, normalZ: -1, width: 2.9, height: 1.08, kind: 'barrier' },
    ],
    waves: [
      {
        labelAr: 'المنطقة 1: مدخل الشارع',
        objectiveAr: 'تغطَّ خلف الحواجز والشاحنات وطهّر مدخل الشارع',
        units: [
          { archetype: 'swat', role: 'armed', x: -3.2, z: -4.2, tactic: 'cover' },
          { archetype: 'swat', role: 'armed', x: 3.6, z: -3.5, tactic: 'suppress' },
          { archetype: 'riot', role: 'melee', x: 0.2, z: -1.2, tactic: 'rush' },
        ],
      },
      {
        labelAr: 'المنطقة 2: شارع الحافلة والأزقة',
        objectiveAr: 'تقدّم عبر منتصف الشارع واستخدم الأزقة الجانبية للالتفاف',
        advanceZ: -3.2,
        units: [
          { archetype: 'female_scifi', role: 'armed', x: -5.4, z: 8.6, tactic: 'flank' },
          { archetype: 'swat', role: 'armed', x: 5.0, z: 8.8, tactic: 'cover' },
          { archetype: 'sniper', role: 'armed', x: -1.8, z: 13.8, tactic: 'cover' },
        ],
      },
      {
        labelAr: 'المنطقة 3: نقطة التفتيش العسكرية',
        objectiveAr: 'اخترق الحاجز الأخير بين الدبابات وأسقط الحراسة المدرّعة',
        advanceZ: 8.5,
        units: [
          { archetype: 'space_marine', role: 'armed', x: 0.0, z: 16.5, tactic: 'suppress' },
          { archetype: 'robot', role: 'armed', x: 3.2, z: 19.2, tactic: 'suppress' },
          { archetype: 'female_scifi', role: 'armed', x: -7.2, z: 18.2, tactic: 'flank' },
          { archetype: 'swat', role: 'armed', x: 6.2, z: 17.0, tactic: 'cover' },
        ],
      },
    ],
  },
};
