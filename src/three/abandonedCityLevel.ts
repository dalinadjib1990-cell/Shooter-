import * as THREE from 'three';
import { MTLLoader } from 'three/addons/loaders/MTLLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import type { MissionCoverHint } from './missionSystem';
import type { DestructibleBarrelDef, SectorEnemyDef } from './openWorldSystem';

export interface ElevatedSurface {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
  /** Optional smooth walkable ramp interpolated along Z axis */
  ramp?: {
    fromZ: number;
    toZ: number;
    fromY: number;
    toY: number;
  };
}

export interface AssetLoadFailure {
  url: string;
  reason: string;
}

export interface AbandonedCityBuildResult {
  colliders: THREE.Box3[];
  elevatedSurfaces: ElevatedSurface[];
  coverHints: MissionCoverHint[];
  barrels: DestructibleBarrelDef[];
  enemies: SectorEnemyDef[];
  loadReport: {
    loaded: string[];
    failed: AssetLoadFailure[];
  };
  /** Optional real explosive-barrel GLB prototype so destructible barrels use the real imported asset! */
  barrelPrototype?: THREE.Group | null;
  stats: {
    priorityModels: number;
    deferredModels: number;
    instancedObjects: number;
    lodGroups: number;
    dustMotes: number;
  };
}

interface CityPlacement {
  url: string;
  x: number;
  z: number;
  rotY: number;
  targetHeight: number;
  /** Safety cap on horizontal X/Z span (meters) so flat/wide models like ivy or ridges NEVER balloon across the street! */
  maxFootprint?: number;
  collide?: boolean;
  colliderShrink?: number;
  castShadow?: boolean;
  /** Wrap in THREE.LOD so far distances swap to a lightweight silhouette proxy */
  lodHideDist?: number;
  lodProxyColor?: number;
  /** Optional weathered tint for untextured car body paints so no vehicle looks shiny brand-new white */
  weatherUntexturedPaint?: number;
  /** Subtle interior/checkpoint practical light (no shadows for Android FPS) */
  interiorLight?: { ox: number; oy: number; oz: number; color: number; intensity: number; distance: number };
}

const AC_BASE = '/models/worlds/abandoned_city';

/**
 * STAGE 1 — PRIORITY FOREGROUND & COMBAT CORRIDOR (Zone 1 -> Zone 2 -> Zone 3)
 * 100% REAL imported GLB/OBJ assets from the user's project — ZERO white Kenney houses,
 * ZERO untextured boxes, ZERO building-a.fbx placeholder!
 *
 * Player spawns at (0, 0, -17.5) facing +Z (camera around (0, 2.3, -22.7)):
 *  - Left foreground:  armoured-scrap-truck, corrugated rusty tin fence, wooden crates, explosive barrels, abandoned-apartment-building
 *  - Right foreground: burnt-truck-cab, corrugated rusty tin fence, ammo cans, dumpster, Ruin-1.obj (real 6-JPG ruin!)
 *  - Center street:    cracked Road001 asphalt + raised PavingStones150 sidewalks (+0.18m) + broken Concrete012 curbs + barricade_tex rusty cover plates
 *  - Mid street:       armored-security-van, city-taxi, city-bus, derelict-railcar, delivery-van (weathered), elevated-expressway-sound-barrier
 *  - Far checkpoint:   military-checkpoint, dual watchtower-scrap towers, tank_wreck + battle-tank + armored-black-suv
 */
const PRIORITY_PLACEMENTS: CityPlacement[] = [
  // ==================== ZONE 1: ORGANIZED ENTRY AVENUE (Z = -20 .. -4) ====================
  // Real damaged apartments framing BOTH sides parallel to the avenue like a structured city block
  {
    url: `${AC_BASE}/buildings/abandoned-apartment-building.glb`,
    x: -14.8,
    z: -11.5,
    rotY: Math.PI * 0.5,
    targetHeight: 13.8,
    collide: true,
    colliderShrink: 0.1,
    lodHideDist: 78,
    lodProxyColor: 0x5c5247,
    interiorLight: { ox: 5.2, oy: 2.8, oz: 0, color: 0xffb36b, intensity: 6.0, distance: 14 },
  },
  {
    url: `${AC_BASE}/buildings/mint-night-abandoned-apartment-building.glb`,
    x: 14.8,
    z: -1.5,
    rotY: -Math.PI * 0.5,
    targetHeight: 14.0,
    collide: true,
    colliderShrink: 0.1,
    lodHideDist: 78,
    lodProxyColor: 0x505a55,
    interiorLight: { ox: -5.2, oy: 3.1, oz: 0.4, color: 0xffc17d, intensity: 6.5, distance: 15 },
  },

  // Wrecked trucks parked cleanly along curb lanes — wide 4.5m clear central sightline!
  {
    url: `${AC_BASE}/vehicles/armoured-scrap-truck-v1-lod0.glb`,
    x: -4.1,
    z: -9.8,
    rotY: 0.14,
    targetHeight: 2.42,
    maxFootprint: 6.2,
    collide: true,
    colliderShrink: 0.12,
  },
  {
    url: `${AC_BASE}/vehicles/burnt-truck-cab-v1-lod0.glb`,
    x: 4.2,
    z: -10.2,
    rotY: -0.16,
    targetHeight: 2.28,
    maxFootprint: 5.8,
    collide: true,
    colliderShrink: 0.12,
  },

  // Corrugated rusty tin barricade fences aligned straight along BOTH sidewalks (never jutting into road!)
  {
    url: `${AC_BASE}/props/corrugated-sheet-barricade-fence-v1-lod0.glb`,
    x: -6.2,
    z: -14.8,
    rotY: Math.PI * 0.5,
    targetHeight: 2.1,
    maxFootprint: 5.2,
    collide: true,
    castShadow: true,
  },
  {
    url: `${AC_BASE}/props/corrugated-sheet-barricade-fence-v1-lod0.glb`,
    x: 6.2,
    z: -14.8,
    rotY: -Math.PI * 0.5,
    targetHeight: 2.1,
    maxFootprint: 5.2,
    collide: true,
    castShadow: true,
  },
  {
    url: `${AC_BASE}/props/corrugated-sheet-barricade-fence-v1-lod0.glb`,
    x: -10.6,
    z: -6.0,
    rotY: 0.0,
    targetHeight: 2.2,
    maxFootprint: 5.4,
    collide: true,
  },
  {
    url: `${AC_BASE}/props/corrugated-sheet-barricade-fence-v1-lod0.glb`,
    x: 8.6,
    z: 1.6,
    rotY: -Math.PI * 0.5,
    targetHeight: 2.18,
    maxFootprint: 5.2,
    collide: true,
  },
  {
    url: `${AC_BASE}/props/corrugated-sheet-barricade-fence-v1-lod0.glb`,
    x: 11.2,
    z: 14.8,
    rotY: 0.0,
    targetHeight: 2.2,
    maxFootprint: 5.4,
    collide: true,
  },

  // Orderly wooden crates & ammo cans tucked neatly beside cover flanks (giant sideways barrels removed!)
  {
    url: `${AC_BASE}/props/wooden-military-crate.glb`,
    x: -4.2,
    z: -14.0,
    rotY: 0.08,
    targetHeight: 0.96,
    maxFootprint: 1.8,
    collide: true,
  },
  {
    url: `${AC_BASE}/props/wooden-military-crate.glb`,
    x: 4.2,
    z: -14.0,
    rotY: -0.08,
    targetHeight: 0.96,
    maxFootprint: 1.8,
    collide: true,
  },
  {
    url: `${AC_BASE}/props/ammo-can.glb`,
    x: -2.2,
    z: -13.7,
    rotY: 0.35,
    targetHeight: 0.44,
    maxFootprint: 0.8,
    collide: false,
    castShadow: false,
  },
  {
    url: `${AC_BASE}/props/ammo-can.glb`,
    x: 2.2,
    z: -13.7,
    rotY: -0.35,
    targetHeight: 0.44,
    maxFootprint: 0.8,
    collide: false,
    castShadow: false,
  },
  {
    url: `${AC_BASE}/props/dumpster-v1-lod0.glb`,
    x: 8.2,
    z: -9.8,
    rotY: -Math.PI * 0.5,
    targetHeight: 1.48,
    maxFootprint: 2.8,
    collide: true,
  },
  {
    url: `${AC_BASE}/props/double-traffic-mirror-post-v1-lod0.glb`,
    x: 7.4,
    z: -15.6,
    rotY: -2.35,
    targetHeight: 3.8,
    maxFootprint: 1.6,
    collide: false,
  },

  // Abandoned taxi cleanly parked on East curb at Zone 1/2 transition
  {
    url: `${AC_BASE}/vehicles/city-taxi-v1-lod0.glb`,
    x: 4.6,
    z: -4.2,
    rotY: -0.22,
    targetHeight: 1.56,
    maxFootprint: 4.8,
    collide: true,
    colliderShrink: 0.12,
    weatherUntexturedPaint: 0x8f7a4b,
    lodHideDist: 60,
    lodProxyColor: 0x7d6b42,
  },

  // ==================== ZONE 2: MIDTOWN AVENUE & SIDE ALLEYS (Z = -4 .. +13) ====================
  {
    url: `${AC_BASE}/buildings/apartment-block-v2-lod0.glb`,
    x: -15.8,
    z: 7.8,
    rotY: Math.PI * 0.5,
    targetHeight: 14.5,
    collide: true,
    colliderShrink: 0.12,
    lodHideDist: 76,
    lodProxyColor: 0x5c554c,
  },
  {
    url: `${AC_BASE}/buildings/apartment-block-v2-lod0.glb`,
    x: 15.8,
    z: 7.8,
    rotY: -Math.PI * 0.5,
    targetHeight: 14.2,
    collide: true,
    colliderShrink: 0.12,
    lodHideDist: 76,
    lodProxyColor: 0x554f47,
  },
  // Derelict railcar aligned cleanly along the West industrial flank
  {
    url: `${AC_BASE}/vehicles/derelict-railcar-v1-lod0.glb`,
    x: -11.2,
    z: 3.6,
    rotY: 0.0,
    targetHeight: 3.35,
    maxFootprint: 9.5,
    collide: true,
    colliderShrink: 0.14,
  },
  {
    url: `${AC_BASE}/vehicles/armored-security-van.glb`,
    x: -4.4,
    z: 2.2,
    rotY: 0.18,
    targetHeight: 2.15,
    maxFootprint: 5.8,
    collide: true,
    colliderShrink: 0.12,
  },
  {
    url: `${AC_BASE}/vehicles/city-bus-v1-lod0.glb`,
    x: 3.9,
    z: 5.2,
    rotY: -0.45,
    targetHeight: 2.86,
    maxFootprint: 9.2,
    collide: true,
    colliderShrink: 0.14,
    weatherUntexturedPaint: 0x526b68,
  },
  {
    url: `${AC_BASE}/vehicles/delivery-van-v1-lod0.glb`,
    x: -4.6,
    z: -1.8,
    rotY: 0.12,
    targetHeight: 2.12,
    maxFootprint: 5.2,
    collide: true,
    colliderShrink: 0.12,
    weatherUntexturedPaint: 0x7b7568,
    lodHideDist: 62,
    lodProxyColor: 0x6b655a,
  },
  {
    url: `${AC_BASE}/vehicles/muscle-car-v1-lod1.glb`,
    x: -4.0,
    z: 9.8,
    rotY: -0.25,
    targetHeight: 1.4,
    maxFootprint: 4.8,
    collide: true,
    colliderShrink: 0.12,
    weatherUntexturedPaint: 0x693731,
  },
  {
    url: `${AC_BASE}/props/elevated-expressway-sound-barrier-v1-lod0.glb`,
    x: -11.4,
    z: -1.6,
    rotY: Math.PI * 0.5,
    targetHeight: 2.6,
    maxFootprint: 6.0,
    collide: true,
    colliderShrink: 0.15,
  },
  {
    url: `${AC_BASE}/props/elevated-expressway-sound-barrier-v1-lod0.glb`,
    x: 11.4,
    z: 10.2,
    rotY: -Math.PI * 0.5,
    targetHeight: 2.6,
    maxFootprint: 6.0,
    collide: true,
    colliderShrink: 0.15,
  },
  {
    url: `${AC_BASE}/props/dumpster-v1-lod0.glb`,
    x: -11.6,
    z: 0.6,
    rotY: 0.0,
    targetHeight: 1.42,
    maxFootprint: 2.8,
    collide: true,
  },
  {
    url: `${AC_BASE}/props/wooden-military-crate.glb`,
    x: -6.8,
    z: 6.6,
    rotY: 0.08,
    targetHeight: 1.02,
    maxFootprint: 1.8,
    collide: true,
  },
  {
    url: `${AC_BASE}/props/wooden-military-crate.glb`,
    x: 10.8,
    z: 9.8,
    rotY: -0.1,
    targetHeight: 1.04,
    maxFootprint: 1.8,
    collide: true,
  },

  // ==================== ZONE 3: SYMMETRIC CHECKPOINT, TANKS & WATCHTOWERS (Z = +13 .. +28) ====================
  {
    url: `${AC_BASE}/buildings/military-checkpoint.glb`,
    x: 0.0,
    z: 24.5,
    rotY: Math.PI,
    targetHeight: 5.5,
    collide: true,
    colliderShrink: 0.1,
    interiorLight: { ox: 0, oy: 3.1, oz: -2.4, color: 0xffa452, intensity: 8.5, distance: 16 },
  },
  // Symmetric scrap watchtowers flanking checkpoint corners
  {
    url: `${AC_BASE}/buildings/watchtower-scrap-v1-lod0.glb`,
    x: 10.6,
    z: 22.2,
    rotY: -2.35,
    targetHeight: 11.4,
    collide: true,
    colliderShrink: 0.2,
    interiorLight: { ox: -1.1, oy: 7.4, oz: -1.1, color: 0xffd28a, intensity: 7.5, distance: 18 },
  },
  {
    url: `${AC_BASE}/buildings/watchtower-scrap-v1-lod0.glb`,
    x: -10.6,
    z: 22.2,
    rotY: 2.35,
    targetHeight: 11.4,
    collide: true,
    colliderShrink: 0.2,
  },
  // Symmetric tank fortifications guarding the checkpoint avenue
  {
    url: '/models/worlds/ruins_valley/tank_wreck.glb',
    x: -4.9,
    z: 16.2,
    rotY: 0.42,
    targetHeight: 2.55,
    maxFootprint: 6.4,
    collide: true,
    colliderShrink: 0.16,
  },
  {
    url: `${AC_BASE}/vehicles/battle-tank.glb`,
    x: 5.0,
    z: 16.2,
    rotY: -2.72,
    targetHeight: 2.6,
    maxFootprint: 6.6,
    collide: true,
    colliderShrink: 0.16,
  },
  {
    url: `${AC_BASE}/vehicles/armored-black-suv.glb`,
    x: 3.4,
    z: 11.6,
    rotY: -0.22,
    targetHeight: 1.88,
    maxFootprint: 5.0,
    collide: true,
    colliderShrink: 0.12,
  },
  // Straight chain-link catch fences closing both sides of the checkpoint perimeter
  {
    url: `${AC_BASE}/props/catch-fence-v1-lod0.glb`,
    x: -9.4,
    z: 19.6,
    rotY: 0.0,
    targetHeight: 2.85,
    maxFootprint: 5.2,
    collide: true,
  },
  {
    url: `${AC_BASE}/props/catch-fence-v1-lod0.glb`,
    x: -13.2,
    z: 19.6,
    rotY: 0.0,
    targetHeight: 2.85,
    maxFootprint: 5.2,
    collide: true,
  },
  {
    url: `${AC_BASE}/props/catch-fence-v1-lod0.glb`,
    x: 9.4,
    z: 19.6,
    rotY: 0.0,
    targetHeight: 2.85,
    maxFootprint: 5.2,
    collide: true,
  },
  // Tire debris placed neatly by curbs (never center lane)
  { url: '/models/worlds/battlefield/vehicles/debris-tire.glb', x: -3.9, z: -7.2, rotY: 0.4, targetHeight: 0.6, maxFootprint: 1.1, collide: false, castShadow: false },
  { url: '/models/worlds/battlefield/vehicles/debris-tire.glb', x: 3.9, z: 7.4, rotY: 1.7, targetHeight: 0.58, maxFootprint: 1.1, collide: false, castShadow: false },
];

/**
 * STAGE 2 — DEFERRED REAL DAMAGED SKYLINE, TREES & DISTANT HORIZON MOUNTAINS
 * Giant creeping-ivy and cattail-clump foliage were completely REMOVED so no oversized leaves
 * ever obscure the street, cover, or camera!
 */
const DEFERRED_PLACEMENTS: CityPlacement[] = [
  // Organized ruined apartment blocks enclosing BOTH sides & far horizon symmetrically
  { url: `${AC_BASE}/buildings/abandoned-apartment-building.glb`, x: 15.8, z: 17.5, rotY: -Math.PI * 0.5, targetHeight: 14.5, castShadow: false, lodHideDist: 82, lodProxyColor: 0x564c42 },
  { url: `${AC_BASE}/buildings/mint-night-abandoned-apartment-building.glb`, x: -15.8, z: 17.5, rotY: Math.PI * 0.5, targetHeight: 14.2, castShadow: false, lodHideDist: 82, lodProxyColor: 0x4c544f },
  { url: `${AC_BASE}/buildings/apartment-block-v2-lod0.glb`, x: -14.8, z: 32.0, rotY: 0.08, targetHeight: 17.0, castShadow: false, lodHideDist: 86, lodProxyColor: 0x4e4841 },
  { url: `${AC_BASE}/buildings/apartment-block-v2-lod0.glb`, x: 14.8, z: 32.0, rotY: -0.08, targetHeight: 16.5, castShadow: false, lodHideDist: 86, lodProxyColor: 0x4a443d },
  { url: `${AC_BASE}/buildings/abandoned-apartment-building.glb`, x: 0.0, z: 42.0, rotY: Math.PI, targetHeight: 18.0, castShadow: false, lodHideDist: 92, lodProxyColor: 0x4a433b },
  { url: `${AC_BASE}/buildings/apartment-block-v2-lod0.glb`, x: -15.2, z: -24.5, rotY: 0.0, targetHeight: 13.5, castShadow: false },
  { url: `${AC_BASE}/buildings/apartment-block-v2-lod0.glb`, x: 15.2, z: -24.5, rotY: 0.0, targetHeight: 13.0, castShadow: false },

  // Weathered boulders placed neatly beside outer building corners (never near spawn!)
  { url: `${AC_BASE}/nature/weathered-boulder.glb`, x: -13.2, z: -0.8, rotY: 0.6, targetHeight: 1.45, maxFootprint: 2.8, collide: true, lodHideDist: 58, lodProxyColor: 0x625546 },
  { url: `${AC_BASE}/nature/weathered-boulder.glb`, x: 13.0, z: 10.8, rotY: 2.1, targetHeight: 1.5, maxFootprint: 2.8, collide: true, lodHideDist: 58, lodProxyColor: 0x625546 },
  { url: `${AC_BASE}/nature/weathered-boulder.glb`, x: -12.6, z: 23.6, rotY: 1.3, targetHeight: 1.65, maxFootprint: 3.0, collide: false },
  { url: `${AC_BASE}/nature/weathered-boulder.glb`, x: 12.6, z: -15.8, rotY: 0.9, targetHeight: 1.25, maxFootprint: 2.4, collide: false },

  // Cleanly proportioned trees strictly BEHIND sidewalks & buildings (zero street/camera occlusion!)
  { url: `${AC_BASE}/nature/old-oak-tree.glb`, x: -16.8, z: -5.8, rotY: 0.7, targetHeight: 6.8, maxFootprint: 6.0, castShadow: false, lodHideDist: 68, lodProxyColor: 0x3f3c2d },
  { url: `${AC_BASE}/nature/italian-cypress-tree.glb`, x: 14.8, z: -7.8, rotY: 2.1, targetHeight: 8.2, maxFootprint: 3.6, castShadow: false, lodHideDist: 68, lodProxyColor: 0x31382a },
  { url: '/models/worlds/combat_forest/DeadTree.glb', x: -17.8, z: 23.0, rotY: 1.4, targetHeight: 7.4, maxFootprint: 5.8, castShadow: false, lodHideDist: 64, lodProxyColor: 0x4b3f33 },
  { url: '/models/worlds/combat_forest/TwistedTree.glb', x: 17.8, z: 13.5, rotY: 0.5, targetHeight: 7.8, maxFootprint: 5.8, castShadow: false, lodHideDist: 68, lodProxyColor: 0x483c2f },

  // Distant cliffs & mountains framing ONLY the far desert horizon
  { url: `${AC_BASE}/nature/cliff-face-v1-lod0.glb`, x: -44.0, z: 58.0, rotY: 0.42, targetHeight: 18.0, maxFootprint: 32.0, castShadow: false },
  { url: `${AC_BASE}/nature/cliff-face-v1-lod0.glb`, x: 44.0, z: 58.0, rotY: -0.42, targetHeight: 18.0, maxFootprint: 32.0, castShadow: false },
  { url: `${AC_BASE}/nature/mountain-ridge.glb`, x: -48.0, z: 80.0, rotY: 0.28, targetHeight: 22.0, maxFootprint: 54.0, castShadow: false },
  { url: `${AC_BASE}/nature/mountain-peak.glb`, x: 0.0, z: 88.0, rotY: -0.45, targetHeight: 28.0, maxFootprint: 58.0, castShadow: false },
  { url: `${AC_BASE}/nature/mountain-ridge.glb`, x: 48.0, z: 80.0, rotY: -0.28, targetHeight: 22.0, maxFootprint: 54.0, castShadow: false },
  { url: `${AC_BASE}/nature/mountain-peak.glb`, x: -66.0, z: 22.0, rotY: 1.4, targetHeight: 20.0, maxFootprint: 44.0, castShadow: false },
  { url: `${AC_BASE}/nature/mountain-ridge.glb`, x: 66.0, z: 22.0, rotY: -1.4, targetHeight: 20.0, maxFootprint: 44.0, castShadow: false },
];

export const ABANDONED_CITY_COVER_HINTS: MissionCoverHint[] = [
  // Zone 1 Foreground symmetric rusty barricade plates & curb trucks
  { x: -2.8, z: -14.2, normalX: 0, normalZ: -1, width: 2.9, height: 1.08, kind: 'barrier' },
  { x: 2.8, z: -14.2, normalX: 0, normalZ: -1, width: 2.9, height: 1.08, kind: 'barrier' },
  { x: -4.1, z: -11.0, normalX: 0, normalZ: -1, width: 2.9, height: 1.22, kind: 'vehicle' },
  { x: 4.2, z: -11.4, normalX: 0, normalZ: -1, width: 3.1, height: 1.2, kind: 'vehicle' },
  // Zone 2 Midtown Avenue & Side Alleys
  { x: 0.0, z: -2.6, normalX: 0, normalZ: -1, width: 3.2, height: 1.12, kind: 'barrier' },
  { x: -9.8, z: -2.8, normalX: 0.2, normalZ: -1, width: 2.6, height: 1.08, kind: 'barrier' },
  { x: -4.4, z: 1.0, normalX: 0, normalZ: -1, width: 2.8, height: 1.22, kind: 'vehicle' },
  { x: 3.9, z: 3.6, normalX: -0.25, normalZ: -1, width: 3.4, height: 1.25, kind: 'vehicle' },
  { x: -2.6, z: 6.8, normalX: 0, normalZ: -1, width: 2.6, height: 1.08, kind: 'barrier' },
  { x: 6.4, z: -1.4, normalX: -0.15, normalZ: -1, width: 2.8, height: 1.1, kind: 'barrier' },
  { x: 9.8, z: 12.2, normalX: -0.2, normalZ: -1, width: 2.6, height: 1.08, kind: 'barrier' },
  // Zone 3 Checkpoint Assault Cover (behind symmetric tanks & final rusty barricades)
  { x: -2.0, z: 14.0, normalX: 0, normalZ: -1, width: 2.9, height: 1.08, kind: 'barrier' },
  { x: -4.9, z: 14.8, normalX: 0.1, normalZ: -1, width: 3.2, height: 1.25, kind: 'vehicle' },
  { x: 5.0, z: 14.8, normalX: -0.1, normalZ: -1, width: 3.1, height: 1.22, kind: 'vehicle' },
  { x: 2.2, z: 18.6, normalX: 0, normalZ: -1, width: 2.9, height: 1.08, kind: 'barrier' },
];

export const ABANDONED_CITY_BARRELS: DestructibleBarrelDef[] = [
  { x: 2.9, z: -6.4 },
  { x: -3.0, z: 3.8 },
  { x: 2.6, z: 9.4 },
  { x: -2.0, z: 16.0 },
];

export const ABANDONED_CITY_ENEMIES: SectorEnemyDef[] = [
  { archetype: 'swat', role: 'armed', x: -3.2, z: -4.2, tactic: 'cover' },
  { archetype: 'swat', role: 'armed', x: 3.6, z: -3.5, tactic: 'suppress' },
  { archetype: 'riot', role: 'melee', x: 0.2, z: -1.2, tactic: 'rush' },
  { archetype: 'female_scifi', role: 'armed', x: -5.4, z: 8.6, tactic: 'flank' },
  { archetype: 'sniper', role: 'armed', x: -1.8, z: 13.8, tactic: 'cover' },
  { archetype: 'space_marine', role: 'armed', x: 0.0, z: 16.5, tactic: 'suppress' },
];

/**
 * Safely optimizes genuine glass materials (replacing expensive KHR_materials_transmission
 * full-scene render pass on Android) WITHOUT ever turning solid corrugated metal/truck bodies transparent!
 * Also weathers untextured shiny white vehicle paints into dusty war-torn colors.
 */
function prepareRealAssetMaterial(mat: THREE.Material, weatherPaint?: number): THREE.Material {
  const std = mat as THREE.MeshStandardMaterial;
  const phys = mat as THREE.MeshPhysicalMaterial;
  const name = (mat.name || '').toLowerCase();
  const isGlassName = /glass|window|clear|windshield|lamp|beacon|screen/.test(name);
  const hasTexture = Boolean(std.map);

  if (!hasTexture && phys.isMeshPhysicalMaterial && phys.transmission > 0.2 && isGlassName) {
    const fastGlass = phys.clone();
    fastGlass.transmission = 0;
    fastGlass.transparent = true;
    fastGlass.opacity = Math.min(0.46, Math.max(0.28, 1 - phys.transmission * 0.56));
    fastGlass.roughness = Math.min(0.22, phys.roughness || 0.14);
    fastGlass.metalness = Math.max(0.22, phys.metalness || 0.25);
    fastGlass.depthWrite = false;
    return fastGlass;
  }

  // If a solid textured material (e.g. corrugated fence) accidentally flagged transmission in export,
  // disable transmission so it renders 100% opaque with its real PBR rust texture!
  if (phys.isMeshPhysicalMaterial && phys.transmission > 0 && hasTexture && !isGlassName) {
    const opaqueFix = phys.clone();
    opaqueFix.transmission = 0;
    opaqueFix.transparent = false;
    opaqueFix.opacity = 1;
    opaqueFix.depthWrite = true;
    return opaqueFix;
  }

  // Weather untextured shiny body paints on city vehicles so delivery-van/taxi/bus never look brand-new white
  if (weatherPaint !== undefined && !hasTexture && name.includes('paint_body') && std.isMeshStandardMaterial) {
    const dusty = std.clone();
    dusty.color.setHex(weatherPaint);
    dusty.roughness = 0.82;
    dusty.metalness = 0.22;
    if ((dusty as THREE.MeshPhysicalMaterial).clearcoat !== undefined) {
      (dusty as THREE.MeshPhysicalMaterial).clearcoat = 0.08;
    }
    return dusty;
  }

  return mat;
}

function placeNormalizedModel(
  proto: THREE.Group,
  def: CityPlacement,
  targetGroup: THREE.Group,
  colliders: THREE.Box3[],
  isMobile: boolean,
): number {
  const inst = proto.clone(true);
  const wantShadow = !isMobile && def.castShadow !== false;
  const wantReceive = !isMobile || def.targetHeight >= 4.0;

  inst.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if (Array.isArray(m.material)) {
      m.material = m.material.map((mt) => prepareRealAssetMaterial(mt, def.weatherUntexturedPaint));
    } else if (m.material) {
      m.material = prepareRealAssetMaterial(m.material, def.weatherUntexturedPaint);
    }
    m.castShadow = wantShadow;
    m.receiveShadow = wantReceive;
    m.frustumCulled = true;
  });

  inst.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(inst);
  const ctr = new THREE.Vector3();
  const rawSize = new THREE.Vector3();
  rawBox.getCenter(ctr);
  rawBox.getSize(rawSize);
  const h = Math.max(0.01, rawSize.y);
  let s = def.targetHeight / h;
  if (def.maxFootprint && def.maxFootprint > 0) {
    const horizMax = Math.max(0.01, rawSize.x, rawSize.z);
    s = Math.min(s, def.maxFootprint / horizMax);
  }
  if (!Number.isFinite(s) || s <= 0) {
    return 0;
  }
  inst.scale.setScalar(s);

  const pivot = new THREE.Group();
  pivot.position.set(def.x, 0, def.z);
  pivot.rotation.y = def.rotY;
  inst.position.set(-ctr.x * s, -rawBox.min.y * s, -ctr.z * s);
  pivot.userData.proceduralWorldProp = true;

  // Guard against corrupt quantized bounds encroaching into the central spawn camera corridor
  if (def.maxFootprint && def.maxFootprint > 0) {
    const checkBox = new THREE.Box3().setFromObject(inst);
    const cSz = new THREE.Vector3();
    checkBox.getSize(cSz);
    if (cSz.x > def.maxFootprint * 1.4 || cSz.z > def.maxFootprint * 1.4) {
      return 0;
    }
  }

  let addedLod = 0;
  if (def.lodHideDist && def.lodProxyColor !== undefined) {
    const lod = new THREE.LOD();
    lod.position.copy(pivot.position);
    lod.rotation.copy(pivot.rotation);
    pivot.position.set(0, 0, 0);
    pivot.rotation.set(0, 0, 0);
    pivot.add(inst);
    lod.addLevel(pivot, 0);

    const sizeVec = new THREE.Vector3();
    rawBox.getSize(sizeVec);
    const proxy = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(0.8, sizeVec.x * s), Math.max(0.8, sizeVec.y * s), Math.max(0.8, sizeVec.z * s)),
      new THREE.MeshStandardMaterial({ color: def.lodProxyColor, roughness: 0.96, metalness: 0.02 }),
    );
    proxy.position.y = sizeVec.y * s * 0.5;
    proxy.userData.proceduralWorldProp = true;
    lod.addLevel(proxy, def.lodHideDist);
    lod.userData.proceduralWorldProp = true;
    targetGroup.add(lod);
    lod.updateMatrixWorld(true);
    addedLod = 1;
  } else {
    pivot.add(inst);
    targetGroup.add(pivot);
    pivot.updateMatrixWorld(true);
  }

  if (def.interiorLight && !isMobile) {
    const pl = new THREE.PointLight(
      def.interiorLight.color,
      def.interiorLight.intensity,
      def.interiorLight.distance,
      2,
    );
    pl.position.set(
      def.x + def.interiorLight.ox,
      def.interiorLight.oy,
      def.z + def.interiorLight.oz,
    );
    pl.userData.proceduralWorldProp = true;
    targetGroup.add(pl);
  }

  if (def.collide) {
    const box = new THREE.Box3().setFromObject(addedLod ? inst : pivot);
    box.min.y = Math.min(box.min.y, 0);
    if (def.colliderShrink && def.colliderShrink > 0) {
      const bSize = new THREE.Vector3();
      const bCenter = new THREE.Vector3();
      box.getSize(bSize);
      box.getCenter(bCenter);
      const halfX = bSize.x * (1 - def.colliderShrink) * 0.5;
      const halfZ = bSize.z * (1 - def.colliderShrink) * 0.5;
      box.min.x = bCenter.x - halfX;
      box.max.x = bCenter.x + halfX;
      box.min.z = bCenter.z - halfZ;
      box.max.z = bCenter.z + halfZ;
    }
    colliders.push(box);
  }

  return addedLod;
}

export async function buildAbandonedCityLevel(
  targetGroup: THREE.Group,
  maxAnisotropy: number,
  isMobile: boolean,
  deps: {
    loadGlbPrototype: (url: string) => Promise<THREE.Group>;
    loadTilingTexture: (url: string, repeat: number, aniso: number, isColor: boolean) => Promise<THREE.Texture | null>;
    glbCache: Map<string, THREE.Group>;
  },
): Promise<AbandonedCityBuildResult> {
  const colliders: THREE.Box3[] = [];
  const elevatedSurfaces: ElevatedSurface[] = [];
  const loaded: string[] = [];
  const failed: AssetLoadFailure[] = [];
  let priorityModels = 0;
  let deferredModels = 0;
  let lodGroups = 0;

  const tex = `${AC_BASE}/tex`;
  const barTex = '/models/worlds/battlefield/barricade_tex';

  // 1) Load real PBR textures (AmbientCG Road001, PavingStones150, Concrete012, Bricks066, Ground037,
  //    Textures_Barricade_30mo, and Valle Morta masonry/rubble/rust/gravel maps!)
  const skipMob = async () => null as THREE.Texture | null;
  const [
    roadCol,
    roadNrm,
    roadRgh,
    pavingCol,
    pavingNrm,
    pavingRgh,
    curbCol,
    curbNrm,
    curbRgh,
    earthCol,
    earthNrm,
    gravelCol,
    gravelNrm,
    rubbleCol,
    rubbleNrm,
    bricksCol,
    bricksNrm,
    bricksRgh,
    bricksDarkCol,
    bricksDarkNrm,
    stoneCol,
    stoneNrm,
    stoneArh,
    plasterCol,
    plasterNrm,
    rustCol,
    rustNrm,
    rustArh,
    barricadeAlb,
    barricadeNrm,
    barricadeRgh,
    grassCol,
  ] = await Promise.all([
    deps.loadTilingTexture(`${tex}/road_col.jpg`, 2, maxAnisotropy, true),
    deps.loadTilingTexture(`${tex}/road_nrm.jpg`, 2, maxAnisotropy, false),
    isMobile ? skipMob() : deps.loadTilingTexture(`${tex}/road_rgh.jpg`, 2, maxAnisotropy, false),
    deps.loadTilingTexture(`${tex}/paving_col.jpg`, 2, maxAnisotropy, true),
    isMobile ? skipMob() : deps.loadTilingTexture(`${tex}/paving_nrm.jpg`, 2, maxAnisotropy, false),
    isMobile ? skipMob() : deps.loadTilingTexture(`${tex}/paving_rgh.jpg`, 2, maxAnisotropy, false),
    deps.loadTilingTexture(`${tex}/curb_concrete_col.jpg`, 2, maxAnisotropy, true),
    isMobile ? skipMob() : deps.loadTilingTexture(`${tex}/curb_concrete_nrm.jpg`, 2, maxAnisotropy, false),
    isMobile ? skipMob() : deps.loadTilingTexture(`${tex}/curb_concrete_rgh.jpg`, 2, maxAnisotropy, false),
    deps.loadTilingTexture(`${tex}/earth_col.jpg`, 14, maxAnisotropy, true),
    isMobile ? skipMob() : deps.loadTilingTexture(`${tex}/earth_nrm.jpg`, 14, maxAnisotropy, false),
    deps.loadTilingTexture(`${tex}/gravel_road_col.jpg`, 6, maxAnisotropy, true),
    isMobile ? skipMob() : deps.loadTilingTexture(`${tex}/gravel_road_nrm.jpg`, 6, maxAnisotropy, false),
    deps.loadTilingTexture(`${tex}/rubble_col.jpg`, 2, maxAnisotropy, true),
    isMobile ? skipMob() : deps.loadTilingTexture(`${tex}/rubble_nrm.jpg`, 2, maxAnisotropy, false),
    deps.loadTilingTexture(`${tex}/bricks_col.jpg`, 2, maxAnisotropy, true),
    isMobile ? skipMob() : deps.loadTilingTexture(`${tex}/bricks_nrm.jpg`, 2, maxAnisotropy, false),
    isMobile ? skipMob() : deps.loadTilingTexture(`${tex}/bricks_rgh.jpg`, 2, maxAnisotropy, false),
    deps.loadTilingTexture(`${tex}/bricks_dark_col.jpg`, 2, maxAnisotropy, true),
    isMobile ? skipMob() : deps.loadTilingTexture(`${tex}/bricks_dark_nrm.jpg`, 2, maxAnisotropy, false),
    deps.loadTilingTexture(`${tex}/stone_masonry_col.jpg`, 2, maxAnisotropy, true),
    isMobile ? skipMob() : deps.loadTilingTexture(`${tex}/stone_masonry_nrm.jpg`, 2, maxAnisotropy, false),
    isMobile ? skipMob() : deps.loadTilingTexture(`${tex}/stone_masonry_arh.jpg`, 2, maxAnisotropy, false),
    deps.loadTilingTexture(`${tex}/plaster_damaged_col.jpg`, 2, maxAnisotropy, true),
    isMobile ? skipMob() : deps.loadTilingTexture(`${tex}/plaster_damaged_nrm.jpg`, 2, maxAnisotropy, false),
    deps.loadTilingTexture(`${tex}/rust_metal_col.jpg`, 1, maxAnisotropy, true),
    isMobile ? skipMob() : deps.loadTilingTexture(`${tex}/rust_metal_nrm.jpg`, 1, maxAnisotropy, false),
    isMobile ? skipMob() : deps.loadTilingTexture(`${tex}/rust_metal_arh.jpg`, 1, maxAnisotropy, false),
    deps.loadTilingTexture(`${barTex}/albedo.jpg`, 1, maxAnisotropy, true),
    deps.loadTilingTexture(`${barTex}/normal.jpg`, 1, maxAnisotropy, false),
    isMobile ? skipMob() : deps.loadTilingTexture(`${barTex}/roughness.jpg`, 1, maxAnisotropy, false),
    deps.loadTilingTexture(`${tex}/grass_ground_col.jpg`, 2, maxAnisotropy, true),
  ]);

  if (roadCol) roadCol.repeat.set(1.0, 6.2);
  if (roadNrm) roadNrm.repeat.set(1.0, 6.2);
  if (roadRgh) roadRgh.repeat.set(1.0, 6.2);
  if (pavingCol) pavingCol.repeat.set(1.4, 14);
  if (pavingNrm) pavingNrm.repeat.set(1.4, 14);
  if (pavingRgh) pavingRgh.repeat.set(1.4, 14);
  if (gravelCol) gravelCol.repeat.set(3.2, 16);
  if (gravelNrm) gravelNrm.repeat.set(3.2, 16);

  // 2) Multi-Surface Ground Layers (ZERO flat uniform ground!)
  // 2a. Expansive outer dirt & rock basin reaching distant cliffs/mountains
  const basinGeo = new THREE.PlaneGeometry(180, 180);
  basinGeo.rotateX(-Math.PI / 2);
  const basinMesh = new THREE.Mesh(
    basinGeo,
    new THREE.MeshStandardMaterial({
      map: earthCol ?? undefined,
      normalMap: earthNrm ?? undefined,
      normalScale: new THREE.Vector2(0.85, 0.85),
      color: earthCol ? 0xb59c7c : 0x5c4d3a,
      roughness: 0.96,
      metalness: 0.02,
    }),
  );
  basinMesh.position.set(0, -0.05, 16);
  basinMesh.receiveShadow = true;
  basinMesh.userData.isGroundFloor = true;
  basinMesh.userData.proceduralWorldProp = true;
  targetGroup.add(basinMesh);

  // 2b. Gravel & crushed rubble shoulders flanking the asphalt avenue
  const shoulderGeo = new THREE.PlaneGeometry(29, 68);
  shoulderGeo.rotateX(-Math.PI / 2);
  const shoulderMesh = new THREE.Mesh(
    shoulderGeo,
    new THREE.MeshStandardMaterial({
      map: gravelCol ?? undefined,
      normalMap: gravelNrm ?? undefined,
      normalScale: new THREE.Vector2(0.9, 0.9),
      color: gravelCol ? 0xb6a288 : 0x675b49,
      roughness: 0.95,
      metalness: 0.03,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  shoulderMesh.position.set(0, -0.02, 5);
  shoulderMesh.receiveShadow = true;
  shoulderMesh.userData.isGroundFloor = true;
  shoulderMesh.userData.proceduralWorldProp = true;
  targetGroup.add(shoulderMesh);

  // 2c. Main Damaged Asphalt Street (real Road001_2K-JPG!)
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadCol ?? undefined,
    normalMap: roadNrm ?? undefined,
    roughnessMap: roadRgh ?? undefined,
    normalScale: new THREE.Vector2(1.0, 1.0),
    color: roadCol ? 0x999084 : 0x35373b,
    roughness: roadRgh ? 1.0 : 0.88,
    metalness: 0.06,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const roadGeo = new THREE.PlaneGeometry(10.4, 62);
  roadGeo.rotateX(-Math.PI / 2);
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.position.set(0, 0.0, 4);
  roadMesh.receiveShadow = true;
  roadMesh.userData.isGroundFloor = true;
  roadMesh.userData.proceduralWorldProp = true;
  targetGroup.add(roadMesh);

  // 2d. Connected West & East Cross-Alleys (real asphalt!)
  const alleyMat = roadMat.clone();
  const addSideAlley = (cx: number, cz: number, lengthX: number, widthZ: number) => {
    const aGeo = new THREE.PlaneGeometry(lengthX, widthZ);
    aGeo.rotateX(-Math.PI / 2);
    const aMesh = new THREE.Mesh(aGeo, alleyMat);
    aMesh.position.set(cx, 0.006, cz);
    aMesh.receiveShadow = true;
    aMesh.userData.isGroundFloor = true;
    aMesh.userData.proceduralWorldProp = true;
    targetGroup.add(aMesh);
  };
  addSideAlley(-12.5, -2.9, 15.0, 6.2); // West side alley opening
  addSideAlley(12.5, 11.6, 15.0, 6.2);  // East side alley opening

  // 2e. CLEARLY RAISED PAVED SIDEWALKS (+0.18m, real PavingStones150_1K-JPG!)
  const swMat = new THREE.MeshStandardMaterial({
    map: pavingCol ?? undefined,
    normalMap: pavingNrm ?? undefined,
    roughnessMap: pavingRgh ?? undefined,
    normalScale: new THREE.Vector2(1.0, 1.0),
    color: pavingCol ? 0xb8a995 : 0x6f6659,
    roughness: pavingRgh ? 1.0 : 0.92,
    metalness: 0.04,
  });
  const addSidewalkSeg = (x: number, zMin: number, zMax: number, height = 0.18) => {
    const len = zMax - zMin;
    const cz = (zMin + zMax) * 0.5;
    const sw = new THREE.Mesh(new THREE.BoxGeometry(3.8, height + 0.04, len), swMat);
    sw.position.set(x, height * 0.5 - 0.02, cz);
    sw.receiveShadow = true;
    sw.castShadow = !isMobile;
    sw.userData.isGroundFloor = true;
    sw.userData.proceduralWorldProp = true;
    targetGroup.add(sw);
    elevatedSurfaces.push({ minX: x - 1.9, maxX: x + 1.9, minZ: zMin, maxZ: zMax, topY: height });
  };
  // West sidewalk split around West cross-alley Z = [-6.0, +0.2]
  addSidewalkSeg(-7.1, -24, -6.1);
  addSidewalkSeg(-7.1, 0.3, 32);
  // East sidewalk split around East cross-alley Z = [+8.5, +14.7]
  addSidewalkSeg(7.1, -24, 8.4);
  addSidewalkSeg(7.1, 14.8, 32);

  // 2f. Raised Walkable Concrete Platforms + Smooth Ramps (West Alley Overlook & East Watchtower Terrace)
  const concreteMat = new THREE.MeshStandardMaterial({
    map: curbCol ?? undefined,
    normalMap: curbNrm ?? undefined,
    roughnessMap: curbRgh ?? undefined,
    normalScale: new THREE.Vector2(0.88, 0.88),
    color: curbCol ? 0xaba090 : 0x6b6358,
    roughness: curbRgh ? 1.0 : 0.92,
    metalness: 0.05,
  });
  const addWalkablePlatform = (cx: number, cz: number, w: number, d: number, h: number, rampDir: 'z-' | 'z+') => {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), concreteMat);
    deck.position.set(cx, h * 0.5, cz);
    deck.castShadow = !isMobile;
    deck.receiveShadow = true;
    deck.userData.isGroundFloor = true;
    deck.userData.proceduralWorldProp = true;
    targetGroup.add(deck);
    elevatedSurfaces.push({ minX: cx - w * 0.5, maxX: cx + w * 0.5, minZ: cz - d * 0.5, maxZ: cz + d * 0.5, topY: h });

    const rampLen = 2.8;
    const sign = rampDir === 'z-' ? -1 : 1;
    const slope = Math.atan2(h, rampLen);
    const rampMesh = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.16, Math.hypot(rampLen, h)), concreteMat);
    rampMesh.position.set(cx, h * 0.5 - 0.05, cz + sign * (d * 0.5 + rampLen * 0.5));
    rampMesh.rotation.x = rampDir === 'z-' ? -slope : slope;
    rampMesh.receiveShadow = true;
    rampMesh.userData.isGroundFloor = true;
    rampMesh.userData.proceduralWorldProp = true;
    targetGroup.add(rampMesh);
    elevatedSurfaces.push({
      minX: cx - w * 0.43,
      maxX: cx + w * 0.43,
      minZ: Math.min(cz + sign * d * 0.5, cz + sign * (d * 0.5 + rampLen)),
      maxZ: Math.max(cz + sign * d * 0.5, cz + sign * (d * 0.5 + rampLen)),
      topY: h,
      ramp: {
        fromZ: cz + sign * (d * 0.5 + rampLen),
        toZ: cz + sign * d * 0.5,
        fromY: 0,
        toY: h,
      },
    });
  };
  addWalkablePlatform(-11.4, -3.4, 3.0, 3.2, 0.68, 'z-');
  addWalkablePlatform(9.6, 17.6, 3.4, 4.0, 0.82, 'z-');

  // 2g. Eroded Brick, Stone Masonry & Damaged Plaster Walls flanking alleys & ruins
  const brickWallMat = new THREE.MeshStandardMaterial({
    map: bricksCol ?? undefined,
    normalMap: bricksNrm ?? undefined,
    roughnessMap: bricksRgh ?? undefined,
    normalScale: new THREE.Vector2(1.0, 1.0),
    color: bricksCol ? 0xa98d77 : 0x6b5040,
    roughness: bricksRgh ? 1.0 : 0.94,
    metalness: 0.03,
  });
  const stoneWallMat = new THREE.MeshStandardMaterial({
    map: stoneCol ?? plasterCol ?? undefined,
    normalMap: stoneNrm ?? plasterNrm ?? undefined,
    roughnessMap: stoneArh ?? undefined,
    normalScale: new THREE.Vector2(0.95, 0.95),
    color: stoneCol ? 0xa59b8b : 0x6d6458,
    roughness: stoneArh ? 1.0 : 0.94,
    metalness: 0.03,
  });
  const rustyBarricadeMat = new THREE.MeshStandardMaterial({
    map: barricadeAlb ?? rustCol ?? undefined,
    normalMap: barricadeNrm ?? rustNrm ?? undefined,
    roughnessMap: barricadeRgh ?? rustArh ?? undefined,
    normalScale: new THREE.Vector2(1.0, 1.0),
    color: barricadeAlb ? 0xbdad99 : 0x6e4f3b,
    roughness: 0.84,
    metalness: 0.42,
  });

  // Eroded perimeter walls (real brick & stone masonry — NEVER white!)
  const wallDefs: Array<[number, number, number, number, number, number, THREE.Material]> = [
    [-9.6, -18.8, 0.6, 2.3, 5.4, 0.04, brickWallMat],
    [9.6, -18.2, 0.6, 2.5, 5.6, -0.05, stoneWallMat],
    [-17.4, -2.9, 0.7, 3.0, 7.8, 0.0, stoneWallMat], // Closes far West alley
    [17.4, 11.6, 0.7, 3.0, 7.8, 0.0, brickWallMat],  // Closes far East alley
    [-9.4, 13.8, 0.6, 2.1, 4.8, 0.05, brickWallMat],
    [9.4, -5.8, 0.55, 1.9, 3.8, -0.06, brickWallMat],
  ];
  for (const [wx, wz, ww, wh, wd, ry, mat] of wallDefs) {
    const wMesh = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, wd), mat);
    wMesh.position.set(wx, wh * 0.5, wz);
    wMesh.rotation.y = ry;
    wMesh.castShadow = !isMobile;
    wMesh.receiveShadow = true;
    wMesh.userData.proceduralWorldProp = true;
    targetGroup.add(wMesh);
    wMesh.updateMatrixWorld(true);
    colliders.push(new THREE.Box3().setFromObject(wMesh));
  }

  // 2h. Real Rusty Corrugated Metal & Eroded Concrete Tactical Cover Plates
  //     (Using user's Textures_Barricade_30mo.zip -> battlefield/barricade_tex + Concrete012 + Bricks066!)
  const tacticalBarricades: Array<[number, number, number, number, number, THREE.Material]> = [
    [-2.8, -14.2, 2.8, 1.08, 0.36, rustyBarricadeMat],
    [2.8, -14.2, 2.8, 1.08, 0.36, rustyBarricadeMat],
    [0.0, -2.6, 3.2, 1.12, 0.44, concreteMat],
    [-9.8, -2.8, 2.5, 1.08, 0.36, rustyBarricadeMat],
    [-2.6, 6.8, 2.6, 1.08, 0.42, brickWallMat],
    [6.4, -1.4, 2.7, 1.1, 0.4, rustyBarricadeMat],
    [9.8, 12.2, 2.5, 1.08, 0.36, rustyBarricadeMat],
    [-2.0, 14.0, 2.9, 1.08, 0.42, concreteMat],
    [2.2, 18.6, 2.9, 1.08, 0.42, rustyBarricadeMat],
  ];
  for (const [bx, bz, bw, bh, bd, mat] of tacticalBarricades) {
    const bMesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
    bMesh.position.set(bx, bh * 0.5, bz);
    bMesh.castShadow = !isMobile;
    bMesh.receiveShadow = true;
    bMesh.userData.proceduralWorldProp = true;
    targetGroup.add(bMesh);
    bMesh.updateMatrixWorld(true);
    colliders.push(new THREE.Box3().setFromObject(bMesh));

    // Top weathered concrete/steel lip cap for authentic AAA silhouette
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(bw + 0.08, 0.08, bd + 0.08),
      mat === rustyBarricadeMat ? rustyBarricadeMat : concreteMat,
    );
    cap.position.set(bx, bh - 0.02, bz);
    cap.receiveShadow = true;
    cap.userData.proceduralWorldProp = true;
    targetGroup.add(cap);
  }

  // 3) Instanced Surface Micro-Detail (1 draw call each — blazing fast on Android!)
  const dummy = new THREE.Object3D();
  let seed = 8713;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  let instancedObjects = 0;

  // 3a. Faded cracked yellow road markings (14 instances)
  const stripeGeo = new THREE.PlaneGeometry(0.24, 2.2);
  stripeGeo.rotateX(-Math.PI / 2);
  const stripeInst = new THREE.InstancedMesh(
    stripeGeo,
    new THREE.MeshBasicMaterial({ color: 0xaf9046, transparent: true, opacity: 0.52, depthWrite: false }),
    14,
  );
  for (let i = 0; i < 14; i++) {
    dummy.position.set((rand() - 0.5) * 0.06, 0.014, -22 + i * 4.1);
    dummy.rotation.set(0, (rand() - 0.5) * 0.04, 0);
    dummy.scale.set(1, 1, 0.78 + rand() * 0.35);
    dummy.updateMatrix();
    stripeInst.setMatrixAt(i, dummy.matrix);
  }
  stripeInst.instanceMatrix.needsUpdate = true;
  stripeInst.computeBoundingSphere();
  stripeInst.userData.proceduralWorldProp = true;
  targetGroup.add(stripeInst);
  instancedObjects += 14;

  // 3b. Uneven broken concrete sidewalk curbs lining BOTH raised sidewalks (skipping alley openings!)
  const curbPositions: Array<{ x: number; z: number }> = [];
  for (let i = 0; i < 23; i++) {
    const z = -23 + i * 2.45;
    if (z < -6.2 || z > 0.4) curbPositions.push({ x: -5.2, z });
    if (z < 8.3 || z > 14.9) curbPositions.push({ x: 5.2, z });
  }
  const curbInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.32, 0.22, 2.05),
    concreteMat,
    curbPositions.length,
  );
  curbPositions.forEach((cp, i) => {
    dummy.position.set(cp.x + (rand() - 0.5) * 0.06, 0.09 + (rand() - 0.5) * 0.02, cp.z);
    dummy.rotation.set((rand() - 0.5) * 0.03, (rand() - 0.5) * 0.08, (rand() - 0.5) * 0.05);
    dummy.scale.set(1, 0.88 + rand() * 0.26, 0.86 + rand() * 0.24);
    dummy.updateMatrix();
    curbInst.setMatrixAt(i, dummy.matrix);
  });
  curbInst.instanceMatrix.needsUpdate = true;
  curbInst.computeBoundingSphere();
  curbInst.receiveShadow = !isMobile;
  curbInst.userData.proceduralWorldProp = true;
  targetGroup.add(curbInst);
  instancedObjects += curbPositions.length;

  // 3c. Mixed earth/sand drift patches over cracked asphalt (22 instances)
  const patchGeo = new THREE.CircleGeometry(1.45, 12);
  patchGeo.rotateX(-Math.PI / 2);
  const patchInst = new THREE.InstancedMesh(
    patchGeo,
    new THREE.MeshStandardMaterial({
      map: earthCol ?? undefined,
      color: 0xa48966,
      roughness: 0.98,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    }),
    22,
  );
  for (let i = 0; i < 22; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    dummy.position.set(side * (2.1 + rand() * 3.0), 0.016, -19 + i * 2.15 + (rand() - 0.5) * 1.1);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(0.8 + rand() * 1.5, 1, 0.7 + rand() * 1.5);
    dummy.updateMatrix();
    patchInst.setMatrixAt(i, dummy.matrix);
  }
  patchInst.instanceMatrix.needsUpdate = true;
  patchInst.computeBoundingSphere();
  patchInst.userData.proceduralWorldProp = true;
  targetGroup.add(patchInst);
  instancedObjects += 22;

  // 3d. Concrete destruction rubble chunks pushed cleanly to curbs/sidewalks (clear center avenue!)
  const rubCount = isMobile ? 24 : 70;
  const rubInst = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.22, 0),
    new THREE.MeshStandardMaterial({
      map: rubbleCol ?? undefined,
      normalMap: rubbleNrm ?? undefined,
      color: rubbleCol ? 0xb5a48b : 0x6f614f,
      roughness: 0.96,
      metalness: 0.03,
    }),
    rubCount,
  );
  for (let i = 0; i < rubCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    dummy.position.set(side * (5.2 + rand() * 6.0), 0.14 + rand() * 0.05, -18 + rand() * 44);
    dummy.rotation.set(rand() * 1.2, rand() * Math.PI * 2, rand() * 1.2);
    const sx = 0.5 + rand() * 1.15;
    dummy.scale.set(sx, 0.32 + rand() * 0.52, sx * (0.65 + rand() * 0.45));
    dummy.updateMatrix();
    rubInst.setMatrixAt(i, dummy.matrix);
  }
  rubInst.instanceMatrix.needsUpdate = true;
  rubInst.computeBoundingSphere();
  rubInst.receiveShadow = !isMobile;
  rubInst.userData.proceduralWorldProp = true;
  targetGroup.add(rubInst);
  instancedObjects += rubCount;

  // 3e. Loose fallen dark bricks scattered neatly along eroded walls & ruins
  const brickCount = isMobile ? 16 : 52;
  const brickInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.26, 0.12, 0.16),
    new THREE.MeshStandardMaterial({
      map: bricksDarkCol ?? bricksCol ?? undefined,
      normalMap: bricksDarkNrm ?? bricksNrm ?? undefined,
      color: 0xa6836a,
      roughness: 0.95,
    }),
    brickCount,
  );
  for (let i = 0; i < brickCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    dummy.position.set(side * (5.8 + rand() * 4.2), 0.16, -16 + rand() * 40);
    dummy.rotation.set((rand() - 0.5) * 0.2, rand() * Math.PI * 2, (rand() - 0.5) * 0.2);
    dummy.scale.set(0.85 + rand() * 0.4, 0.8 + rand() * 0.4, 0.85 + rand() * 0.4);
    dummy.updateMatrix();
    brickInst.setMatrixAt(i, dummy.matrix);
  }
  brickInst.instanceMatrix.needsUpdate = true;
  brickInst.computeBoundingSphere();
  brickInst.userData.proceduralWorldProp = true;
  targetGroup.add(brickInst);
  instancedObjects += brickCount;

  // 3f. Small low dry weed tufts strictly along OUTER sidewalk/wall edges (never near camera!)
  const grassCount = isMobile ? 10 : 30;
  const tuftInst = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.11, 0.22, 4),
    new THREE.MeshStandardMaterial({
      map: grassCol ?? undefined,
      color: 0x6f6c42,
      roughness: 0.96,
      metalness: 0.0,
    }),
    grassCount,
  );
  for (let i = 0; i < grassCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    dummy.position.set(side * (7.8 + rand() * 3.2), 0.2, -14 + rand() * 38);
    dummy.rotation.set((rand() - 0.5) * 0.18, rand() * Math.PI * 2, (rand() - 0.5) * 0.18);
    const sc = 0.6 + rand() * 0.55;
    dummy.scale.set(sc, sc * (0.65 + rand() * 0.55), sc);
    dummy.updateMatrix();
    tuftInst.setMatrixAt(i, dummy.matrix);
  }
  tuftInst.instanceMatrix.needsUpdate = true;
  tuftInst.computeBoundingSphere();
  tuftInst.userData.proceduralWorldProp = true;
  targetGroup.add(tuftInst);
  instancedObjects += grassCount;

  // 4) STAGE 1: Load ALL Priority Real GLBs in Parallel with HONEST failure tracking
  const uniquePriorityUrls = Array.from(new Set(PRIORITY_PLACEMENTS.map((p) => p.url)));
  const prioResults = await Promise.allSettled(uniquePriorityUrls.map((u) => deps.loadGlbPrototype(u)));
  prioResults.forEach((res, idx) => {
    const url = uniquePriorityUrls[idx];
    if (res.status === 'fulfilled') {
      loaded.push(url);
    } else {
      const reason = res.reason instanceof Error ? res.reason.message : String(res.reason);
      failed.push({ url, reason });
      console.error(`[AbandonedCity] FAILED asset: ${url} -> ${reason}`);
    }
  });

  for (const def of PRIORITY_PLACEMENTS) {
    const proto = deps.glbCache.get(def.url);
    if (!proto) continue;
    lodGroups += placeNormalizedModel(proto, def, targetGroup, colliders, isMobile);
    priorityModels++;
  }

  // 5) Real Ruin-1.obj + Ruin-web.mtl (with ALL 6 real JPG war ruin textures!)
  const ruinUrl = '/models/worlds/battlefield/ruin/Ruin-1.obj';
  try {
    const mtlLoader = new MTLLoader();
    mtlLoader.setResourcePath('/models/worlds/battlefield/ruin/');
    const materials = await mtlLoader.loadAsync('/models/worlds/battlefield/ruin/Ruin-web.mtl');
    materials.preload();
    const objLoader = new OBJLoader();
    objLoader.setMaterials(materials);
    const ruinProto = await objLoader.loadAsync(ruinUrl);
    ruinProto.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = !isMobile;
        m.receiveShadow = true;
        m.frustumCulled = true;
      }
    });
    const rBox = new THREE.Box3().setFromObject(ruinProto);
    const rCtr = new THREE.Vector3();
    rBox.getCenter(rCtr);
    const rH = Math.max(0.01, rBox.max.y - rBox.min.y);

    // Place TWO real ruined landmarks: Zone 1 right foreground & Zone 1 rear-left flank!
    const ruinPlacements: Array<[number, number, number, number]> = [
      [12.6, -11.4, -Math.PI * 0.48, 8.8],
      [-13.0, -20.5, Math.PI * 0.52, 8.2],
    ];
    for (const [rx, rz, rrot, rh] of ruinPlacements) {
      const inst = ruinProto.clone(true);
      const scale = rh / rH;
      inst.scale.setScalar(scale);
      const pivot = new THREE.Group();
      pivot.position.set(rx, 0, rz);
      pivot.rotation.y = rrot;
      inst.position.set(-rCtr.x * scale, -rBox.min.y * scale, -rCtr.z * scale);
      pivot.add(inst);
      pivot.userData.proceduralWorldProp = true;
      targetGroup.add(pivot);
      pivot.updateMatrixWorld(true);
      colliders.push(new THREE.Box3().setFromObject(pivot));
      priorityModels++;
    }
    loaded.push(ruinUrl);
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    failed.push({ url: ruinUrl, reason });
    console.error(`[AbandonedCity] FAILED OBJ: ${ruinUrl} -> ${reason}`);
  }

  // 6) Subtle airborne desert-city dust motes (1 draw call!)
  const dustCount = isMobile ? 40 : 145;
  const dPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dPos[i * 3] = (rand() - 0.5) * 40;
    dPos[i * 3 + 1] = 0.5 + rand() * 8.0;
    dPos[i * 3 + 2] = -20 + rand() * 54;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  const dustPts = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({
      color: 0xe3cba2,
      size: 0.17,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
  );
  dustPts.userData.proceduralWorldProp = true;
  dustPts.userData.isBattlefieldDust = true;
  targetGroup.add(dustPts);

  // 7) STAGE 2: Stream far real damaged apartments, cliffs & mountains WITHOUT blocking entry or stuttering mobile!
  const sessionToken = targetGroup.uuid;
  targetGroup.userData.abandonedCityToken = sessionToken;
  const deferredList = isMobile
    ? DEFERRED_PLACEMENTS.filter(
        (d) =>
          !d.url.includes('old-oak-tree') &&
          !d.url.includes('italian-cypress-tree') &&
          d.z > -20,
      )
    : DEFERRED_PLACEMENTS;
  const uniqueDeferredUrls = Array.from(new Set(deferredList.map((p) => p.url)));
  const startDeferred = () => {
    if (targetGroup.userData.abandonedCityToken !== sessionToken || !targetGroup.parent) return;
    void Promise.allSettled(uniqueDeferredUrls.map((u) => deps.loadGlbPrototype(u))).then((defResults) => {
      if (targetGroup.userData.abandonedCityToken !== sessionToken || !targetGroup.parent) return;
      defResults.forEach((res, idx) => {
        const url = uniqueDeferredUrls[idx];
        if (res.status === 'rejected') {
          const reason = res.reason instanceof Error ? res.reason.message : String(res.reason);
          console.error(`[AbandonedCity] Deferred asset FAILED: ${url} -> ${reason}`);
        }
      });
      for (const def of deferredList) {
        const proto = deps.glbCache.get(def.url);
        if (!proto) continue;
        placeNormalizedModel(proto, def, targetGroup, colliders, isMobile);
        deferredModels++;
      }
    });
  };
  if (isMobile && typeof window !== 'undefined') {
    window.setTimeout(startDeferred, 1400);
  } else {
    startDeferred();
  }

  if (failed.length > 0) {
    console.warn(`[AbandonedCity] Loaded ${loaded.length}, FAILED ${failed.length}:`, failed);
  }

  return {
    colliders,
    elevatedSurfaces,
    coverHints: ABANDONED_CITY_COVER_HINTS,
    barrels: ABANDONED_CITY_BARRELS,
    enemies: ABANDONED_CITY_ENEMIES,
    barrelPrototype: null,
    loadReport: { loaded, failed },
    stats: {
      priorityModels,
      deferredModels,
      instancedObjects,
      lodGroups,
      dustMotes: dustCount,
    },
  };
}
