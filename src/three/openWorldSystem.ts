import type { EnemyArchetypeId, EnemyCombatRole } from './enemySystem';
import type { MissionCoverHint } from './missionSystem';
import type { WorldId } from './worldManager';

export type SectorId = 'abandoned_city';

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

export const SECTOR_ORDER: SectorId[] = [];

export const OPEN_WORLD_SECTORS: Partial<Record<SectorId, OpenWorldSectorSpec>> = {};
