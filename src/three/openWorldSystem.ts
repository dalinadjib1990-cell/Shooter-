import type { EnemyArchetypeId, EnemyCombatRole } from './enemySystem';
import type { MissionCoverHint } from './missionSystem';
import type { WorldId } from './worldManager';

export type SectorId =
  | 'desert_outpost'
  | 'abandoned_village'
  | 'mountain_forest'
  | 'convoy_valley'
  | 'enemy_fortress';

export interface SectorGate {
  targetSectorId: SectorId;
  labelAr: string;
  x: number;
  z: number;
  color: number;
}

export interface DestructibleBarrelDef {
  x: number;
  z: number;
}

export interface SectorEnemyDef {
  archetype: EnemyArchetypeId;
  role: EnemyCombatRole;
  x: number;
  z: number;
  tactic?: 'cover' | 'flank' | 'suppress' | 'rush';
  isBoss?: boolean;
  bossNameAr?: string;
  bossHp?: number;
}

export interface OpenWorldSectorSpec {
  id: SectorId;
  worldId: WorldId;
  nameAr: string;
  zoneTypeAr: string;
  primaryObjAr: string;
  sideObjAr: string;
  fogColor: number;
  fogDensity: number;
  skyColor: number;
  playerSpawn: { x: number; z: number; yaw: number };
  coverHints: MissionCoverHint[];
  gates: SectorGate[];
  barrels: DestructibleBarrelDef[];
  enemies: SectorEnemyDef[];
  surfaceKind: 'sand' | 'asphalt' | 'grass' | 'gravel';
}

export const SECTOR_ORDER: SectorId[] = [
  'desert_outpost',
  'abandoned_village',
  'mountain_forest',
  'convoy_valley',
  'enemy_fortress',
];

/**
 * Interconnected Open-World Tactical Region Graph.
 * Reuses ALL existing 3D worlds & assets seamlessly via glowing physical travel gates + fast travel.
 * Player can approach silently (stealth crouch), use smart cover, trigger explosive fuel barrels,
 * or engage in close-range martial arts / breakdance combat.
 */
export const OPEN_WORLD_SECTORS: Record<SectorId, OpenWorldSectorSpec> = {
  desert_outpost: {
    id: 'desert_outpost',
    worldId: 'training_arena',
    nameAr: 'القاعدة الصحراوية',
    zoneTypeAr: 'نقطة انطلاق • قاعدة عسكرية',
    primaryObjAr: 'طهّر الدورية الأولى أو تسلل إلى بوابة القرية',
    sideObjAr: 'فجّر برميل الوقود قرب الحاجز',
    fogColor: 0x241d15,
    fogDensity: 0.015,
    skyColor: 0x2c241b,
    surfaceKind: 'sand',
    playerSpawn: { x: 0, z: -9.5, yaw: 0 },
    coverHints: [
      { x: -3.2, z: -6.0, normalX: 0, normalZ: -1, width: 3.0, height: 1.08, kind: 'sandbag' },
      { x: 3.4, z: -5.8, normalX: 0, normalZ: -1, width: 2.8, height: 1.08, kind: 'sandbag' },
      { x: 0, z: -0.6, normalX: 0, normalZ: -1, width: 3.2, height: 1.15, kind: 'barrier' },
    ],
    gates: [
      { targetSectorId: 'abandoned_village', labelAr: 'القرية المهجورة ←', x: 0, z: 16.5, color: 0x38bdf8 },
      { targetSectorId: 'mountain_forest', labelAr: '← ممر الغابة الجبلية', x: -16.2, z: 2.0, color: 0x34d399 },
    ],
    barrels: [
      { x: 4.5, z: 6.2 },
      { x: -5.5, z: 9.0 },
    ],
    enemies: [
      { archetype: 'swat', role: 'armed', x: -4.2, z: 7.5, tactic: 'cover' },
      { archetype: 'swat', role: 'armed', x: 4.6, z: 7.8, tactic: 'suppress' },
      { archetype: 'riot', role: 'melee', x: 0.2, z: 5.5, tactic: 'rush' },
    ],
  },

  abandoned_village: {
    id: 'abandoned_village',
    worldId: 'urban_base',
    nameAr: 'القرية المهجورة',
    zoneTypeAr: 'مبانٍ وحواجز شوارع',
    primaryObjAr: 'استعد السيطرة على ساحة القرية',
    sideObjAr: 'اقترب خلسة لتفادي القناص',
    fogColor: 0x16202e,
    fogDensity: 0.013,
    skyColor: 0x1b2638,
    surfaceKind: 'asphalt',
    playerSpawn: { x: 0, z: -10.5, yaw: 0 },
    coverHints: [
      { x: -3.2, z: -6.5, normalX: 0, normalZ: -1, width: 3.1, height: 1.12, kind: 'barrier' },
      { x: 3.4, z: -6.2, normalX: 0, normalZ: -1, width: 3.1, height: 1.12, kind: 'barrier' },
      { x: 0, z: -0.5, normalX: 0, normalZ: -1, width: 3.2, height: 1.12, kind: 'sandbag' },
    ],
    gates: [
      { targetSectorId: 'desert_outpost', labelAr: 'عودة للقاعدة الصحراوية', x: 0, z: -15.2, color: 0xf59e0b },
      { targetSectorId: 'convoy_valley', labelAr: 'وادي القافلة ←', x: 14.5, z: 4.5, color: 0xf97316 },
      { targetSectorId: 'enemy_fortress', labelAr: 'قلعة القائد (الزعيم)', x: 0, z: 17.5, color: 0xef4444 },
    ],
    barrels: [
      { x: -6.2, z: 7.4 },
      { x: 5.5, z: 8.8 },
    ],
    enemies: [
      { archetype: 'swat', role: 'armed', x: -5.5, z: 8.5, tactic: 'cover' },
      { archetype: 'female_scifi', role: 'armed', x: 6.5, z: 7.5, tactic: 'flank' },
      { archetype: 'sniper', role: 'armed', x: 0.5, z: 14.2, tactic: 'cover' },
      { archetype: 'riot', role: 'melee', x: -1.5, z: 5.8, tactic: 'rush' },
    ],
  },

  mountain_forest: {
    id: 'mountain_forest',
    worldId: 'combat_forest',
    nameAr: 'ممر الغابة الجبلية',
    zoneTypeAr: 'ممر تسلل طبيعي',
    primaryObjAr: 'اخترق الدورية بين الأشجار والصخور',
    sideObjAr: 'استخدم الانحناء للتسلل الصامت',
    fogColor: 0x12221c,
    fogDensity: 0.016,
    skyColor: 0x162b22,
    surfaceKind: 'grass',
    playerSpawn: { x: 0, z: -9.5, yaw: 0 },
    coverHints: [
      { x: -2.8, z: -5.2, normalX: 0, normalZ: -1, width: 2.8, height: 1.08, kind: 'sandbag' },
      { x: 3.0, z: -3.5, normalX: 0, normalZ: -1, width: 2.8, height: 1.08, kind: 'sandbag' },
    ],
    gates: [
      { targetSectorId: 'desert_outpost', labelAr: 'عودة للقاعدة الصحراوية', x: 15.2, z: -1.5, color: 0xf59e0b },
      { targetSectorId: 'convoy_valley', labelAr: 'وادي القافلة ←', x: 0, z: 16.5, color: 0xf97316 },
    ],
    barrels: [
      { x: 2.5, z: 8.8 },
    ],
    enemies: [
      { archetype: 'female_scifi', role: 'armed', x: -6.8, z: 6.8, tactic: 'flank' },
      { archetype: 'swat', role: 'armed', x: 5.8, z: 9.0, tactic: 'cover' },
      { archetype: 'riot', role: 'melee', x: -0.8, z: 5.8, tactic: 'rush' },
    ],
  },

  convoy_valley: {
    id: 'convoy_valley',
    worldId: 'ruins_valley',
    nameAr: 'وادي القافلة والأنقاض',
    zoneTypeAr: 'كمين مركبات ودبابات',
    primaryObjAr: 'اقضِ على فرقة الكمين والروبوت القتالي',
    sideObjAr: 'استخدم المركبات وحطام الدبابات كغطاء',
    fogColor: 0x2a2018,
    fogDensity: 0.014,
    skyColor: 0x33271e,
    surfaceKind: 'gravel',
    playerSpawn: { x: 0, z: -10.5, yaw: 0 },
    coverHints: [
      { x: -3.6, z: -6.0, normalX: 0, normalZ: -1, width: 3.2, height: 1.12, kind: 'sandbag' },
      { x: 3.6, z: -5.8, normalX: 0, normalZ: -1, width: 3.2, height: 1.12, kind: 'sandbag' },
      { x: 0, z: -0.8, normalX: 0, normalZ: -1, width: 3.4, height: 1.18, kind: 'barrier' },
    ],
    gates: [
      { targetSectorId: 'abandoned_village', labelAr: 'القرية المهجورة', x: -15.5, z: -2.5, color: 0x38bdf8 },
      { targetSectorId: 'mountain_forest', labelAr: 'ممر الغابة الجبلية', x: 0, z: -16.5, color: 0x34d399 },
      { targetSectorId: 'enemy_fortress', labelAr: 'قلعة القائد (الزعيم)', x: 0, z: 17.5, color: 0xef4444 },
    ],
    barrels: [
      { x: -4.8, z: 9.0 },
      { x: 5.8, z: 10.2 },
      { x: 0.5, z: 7.2 },
    ],
    enemies: [
      { archetype: 'space_marine', role: 'armed', x: -5.5, z: 9.2, tactic: 'suppress' },
      { archetype: 'robot', role: 'armed', x: 5.8, z: 10.6, tactic: 'suppress' },
      { archetype: 'female_scifi', role: 'armed', x: -8.2, z: 7.5, tactic: 'flank' },
      { archetype: 'sniper', role: 'armed', x: 1.5, z: 14.8, tactic: 'cover' },
    ],
  },

  enemy_fortress: {
    id: 'enemy_fortress',
    worldId: 'urban_base',
    nameAr: 'قلعة القائد المدرّع',
    zoneTypeAr: 'مواجهة زعيم • خطير',
    primaryObjAr: 'أهزم القائد المدرّع: تيتان-X وحراسه',
    sideObjAr: 'فجّر براميل الوقود لإضعاف درعه',
    fogColor: 0x22161c,
    fogDensity: 0.012,
    skyColor: 0x2b1b22,
    surfaceKind: 'asphalt',
    playerSpawn: { x: 0, z: -10.5, yaw: 0 },
    coverHints: [
      { x: -3.5, z: -5.2, normalX: 0, normalZ: -1, width: 3.2, height: 1.12, kind: 'sandbag' },
      { x: 3.5, z: -5.2, normalX: 0, normalZ: -1, width: 3.2, height: 1.12, kind: 'sandbag' },
      { x: 0, z: -0.5, normalX: 0, normalZ: -1, width: 3.4, height: 1.16, kind: 'barrier' },
    ],
    gates: [
      { targetSectorId: 'abandoned_village', labelAr: 'انسحاب للقرية المهجورة', x: 0, z: -16.0, color: 0x38bdf8 },
    ],
    barrels: [
      { x: -3.5, z: 9.8 },
      { x: 3.8, z: 9.8 },
    ],
    enemies: [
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
};
