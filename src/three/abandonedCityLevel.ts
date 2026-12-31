import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { MTLLoader } from 'three/addons/loaders/MTLLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import type { ElevatedSurface } from './battlefieldLevel';
import type { MissionCoverHint } from './missionSystem';
import type { DestructibleBarrelDef, SectorEnemyDef } from './openWorldSystem';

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
  collide?: boolean;
  colliderShrink?: number;
  castShadow?: boolean;
  /** Wrap in THREE.LOD so far distances swap to a lightweight silhouette proxy */
  lodHideDist?: number;
  lodProxyColor?: number;
  skinKind?: 'crate' | 'barrel' | 'concrete' | 'rust' | 'plaster';
  /** Subtle interior/checkpoint practical light (no shadows for Android FPS) */
  interiorLight?: { ox: number; oy: number; oz: number; color: number; intensity: number; distance: number };
}

/**
 * STAGE 1 — PRIORITY FOREGROUND & COMBAT CORRIDOR (Zone 1 -> Zone 2 -> Zone 3)
 * Real imported GLB/OBJ/FBX assets forming:
 *  - Main cracked asphalt boulevard (Z = -22 .. +28)
 *  - West cross-alley opening (Z = -3.0, X < -7)
 *  - East cross-alley opening (Z = +11.8, X > +7)
 *  - Clear Cover Fire sightlines along center lane & flanking cover behind real vehicles & barriers
 */
const PRIORITY_PLACEMENTS: CityPlacement[] = [
  // === ZONE 1: Entry Alley & Broken Street (Z = -22 .. -5) ===
  {
    url: '/models/worlds/abandoned_city/buildings/abandoned-apartment-building.glb',
    x: -16.2,
    z: -13.2,
    rotY: Math.PI * 0.5,
    targetHeight: 13.5,
    collide: true,
    colliderShrink: 0.1,
    lodHideDist: 72,
    lodProxyColor: 0x6f6457,
    interiorLight: { ox: 5.5, oy: 2.6, oz: 0, color: 0xffb36b, intensity: 6.5, distance: 15 },
  },
  // Entry cover barrier pair (clear center gap for shooting!)
  { url: '/models/worlds/battlefield/roads/construction-barrier.glb', x: -2.9, z: -14.0, rotY: 0.05, targetHeight: 1.08, collide: true },
  { url: '/models/worlds/battlefield/roads/construction-barrier.glb', x: 2.9, z: -13.6, rotY: -0.06, targetHeight: 1.08, collide: true },
  // Burnt Truck Cab & Taxi wreck as iconic Zone 1 Cover Fire landmarks
  {
    url: '/models/worlds/abandoned_city/vehicles/burnt-truck-cab-v1-lod0.glb',
    x: -5.4,
    z: -8.2,
    rotY: 0.55,
    targetHeight: 2.25,
    collide: true,
    colliderShrink: 0.14,
  },
  {
    url: '/models/worlds/abandoned_city/vehicles/city-taxi-v1-lod0.glb',
    x: 4.8,
    z: -7.0,
    rotY: -0.42,
    targetHeight: 1.56,
    collide: true,
    colliderShrink: 0.12,
    lodHideDist: 56,
    lodProxyColor: 0x9b8041,
  },
  // Props, Barricade Fence & Dumpster framing Zone 1 alley
  {
    url: '/models/worlds/abandoned_city/props/corrugated-sheet-barricade-fence-v1-lod0.glb',
    x: -8.9,
    z: -16.2,
    rotY: 1.48,
    targetHeight: 2.15,
    collide: true,
    castShadow: true,
  },
  {
    url: '/models/worlds/abandoned_city/props/dumpster-v1-lod0.glb',
    x: 8.8,
    z: -11.5,
    rotY: -1.35,
    targetHeight: 1.45,
    collide: true,
  },
  {
    url: '/models/worlds/abandoned_city/props/wooden-military-crate.glb',
    x: -6.6,
    z: -13.0,
    rotY: 0.35,
    targetHeight: 1.02,
    collide: true,
  },
  {
    url: '/models/worlds/abandoned_city/props/ammo-can.glb',
    x: -5.6,
    z: -12.6,
    rotY: 0.72,
    targetHeight: 0.48,
    collide: false,
    castShadow: false,
  },
  {
    url: '/models/worlds/abandoned_city/props/double-traffic-mirror-post-v1-lod0.glb',
    x: 7.4,
    z: -15.8,
    rotY: -2.5,
    targetHeight: 3.9,
    collide: false,
  },

  // === ZONE 2: Abandoned Avenue, Side Alleys & Bus Ambush (Z = -5 .. +13) ===
  // Notice open West Alley around Z = -3.0 (between abandoned-apartment-building & apartment-block)
  // and open East Alley around Z = +11.8 (north of mint-night-abandoned-apartment-building)!
  {
    url: '/models/worlds/abandoned_city/buildings/mint-night-abandoned-apartment-building.glb',
    x: 15.8,
    z: 2.4,
    rotY: -Math.PI * 0.5,
    targetHeight: 13.8,
    collide: true,
    colliderShrink: 0.1,
    lodHideDist: 72,
    lodProxyColor: 0x5c6862,
    interiorLight: { ox: -5.6, oy: 3.2, oz: 0.5, color: 0xffc17d, intensity: 7.5, distance: 16 },
  },
  {
    url: '/models/worlds/abandoned_city/buildings/apartment-block-v2-lod0.glb',
    x: -16.2,
    z: 8.6,
    rotY: Math.PI * 0.5,
    targetHeight: 14.5,
    collide: true,
    colliderShrink: 0.12,
    lodHideDist: 68,
    lodProxyColor: 0x6b6359,
  },
  // Diagonal abandoned City Bus creating dramatic choke point & cover lane
  {
    url: '/models/worlds/abandoned_city/vehicles/city-bus-v1-lod0.glb',
    x: 3.8,
    z: 4.8,
    rotY: -0.78,
    targetHeight: 2.85,
    collide: true,
    colliderShrink: 0.14,
  },
  // Abandoned Delivery Van & LOD1 Muscle Car on left flank
  {
    url: '/models/worlds/abandoned_city/vehicles/delivery-van-v1-lod0.glb',
    x: -5.2,
    z: 2.4,
    rotY: 0.28,
    targetHeight: 2.15,
    collide: true,
    colliderShrink: 0.12,
    lodHideDist: 58,
    lodProxyColor: 0x7c7b75,
  },
  {
    url: '/models/worlds/abandoned_city/vehicles/muscle-car-v1-lod1.glb',
    x: -4.2,
    z: 10.6,
    rotY: -0.62,
    targetHeight: 1.4,
    collide: true,
    colliderShrink: 0.12,
  },
  // Low concrete barriers & crates for Cover Fire advance + side-alley cover
  { url: '/models/worlds/urban_base/roads/road-straight-barrier.glb', x: 0.0, z: -2.2, rotY: 0.08, targetHeight: 1.12, collide: true },
  { url: '/models/worlds/battlefield/roads/road-straight-barrier-half.glb', x: -2.6, z: 6.8, rotY: 0.12, targetHeight: 1.06, collide: true },
  { url: '/models/worlds/urban_base/roads/road-straight-barrier.glb', x: 6.6, z: -1.8, rotY: -0.22, targetHeight: 1.1, collide: true },
  { url: '/models/worlds/battlefield/roads/construction-barrier.glb', x: -9.8, z: -2.8, rotY: 1.38, targetHeight: 1.06, collide: true },
  { url: '/models/worlds/battlefield/roads/construction-barrier.glb', x: 9.8, z: 12.2, rotY: -1.42, targetHeight: 1.06, collide: true },
  {
    url: '/models/worlds/abandoned_city/props/corrugated-sheet-barricade-fence-v1-lod0.glb',
    x: 11.4,
    z: 14.8,
    rotY: -0.1,
    targetHeight: 2.15,
    collide: true,
  },
  {
    url: '/models/worlds/abandoned_city/props/wooden-military-crate.glb',
    x: -6.8,
    z: 6.5,
    rotY: 0.15,
    targetHeight: 1.05,
    collide: true,
  },
  {
    url: '/models/worlds/abandoned_city/props/dumpster-v1-lod0.glb',
    x: -11.4,
    z: -0.6,
    rotY: 0.18,
    targetHeight: 1.42,
    collide: true,
  },

  // === ZONE 3: Military Checkpoint, Tank Wreck & Watchtower Terminus (Z = +13 .. +30) ===
  {
    url: '/models/worlds/abandoned_city/buildings/military-checkpoint.glb',
    x: 0.0,
    z: 25.0,
    rotY: Math.PI,
    targetHeight: 5.4,
    collide: true,
    colliderShrink: 0.1,
    interiorLight: { ox: 0, oy: 3.1, oz: -2.4, color: 0xffa452, intensity: 8.0, distance: 16 },
  },
  {
    url: '/models/worlds/abandoned_city/buildings/watchtower-scrap-v1-lod0.glb',
    x: 12.2,
    z: 20.8,
    rotY: -2.35,
    targetHeight: 11.4,
    collide: true,
    colliderShrink: 0.2,
    interiorLight: { ox: -1.2, oy: 7.4, oz: -1.2, color: 0xffd28a, intensity: 7.0, distance: 18 },
  },
  // Real heavy military tank wreck defending checkpoint left flank!
  {
    url: '/models/worlds/ruins_valley/tank_wreck.glb',
    x: -4.8,
    z: 16.6,
    rotY: 0.68,
    targetHeight: 2.55,
    collide: true,
    colliderShrink: 0.16,
  },
  {
    url: '/models/worlds/abandoned_city/vehicles/armored-black-suv.glb',
    x: 4.0,
    z: 16.2,
    rotY: -0.35,
    targetHeight: 1.88,
    collide: true,
    colliderShrink: 0.12,
  },
  {
    url: '/models/worlds/abandoned_city/props/catch-fence-v1-lod0.glb',
    x: -9.6,
    z: 19.6,
    rotY: 0.05,
    targetHeight: 2.8,
    collide: true,
  },
  {
    url: '/models/worlds/abandoned_city/props/catch-fence-v1-lod0.glb',
    x: -13.4,
    z: 19.6,
    rotY: -0.04,
    targetHeight: 2.8,
    collide: true,
  },
  { url: '/models/worlds/battlefield/roads/construction-barrier.glb', x: -1.2, z: 14.5, rotY: 0.05, targetHeight: 1.08, collide: true },
  { url: '/models/worlds/battlefield/roads/construction-barrier.glb', x: 1.8, z: 19.2, rotY: -0.1, targetHeight: 1.08, collide: true },

  // Street lamps along uneven sidewalk curbs (clear of camera!)
  { url: '/models/worlds/urban_base/roads/light-curved-cross.glb', x: -7.6, z: -11.2, rotY: 0, targetHeight: 5.4, collide: false },
  { url: '/models/worlds/urban_base/roads/light-curved-cross.glb', x: 7.6, z: -2.0, rotY: Math.PI, targetHeight: 5.4, collide: false },
  { url: '/models/worlds/urban_base/roads/light-curved-cross.glb', x: -7.6, z: 13.0, rotY: 0, targetHeight: 5.4, collide: false },
  { url: '/models/worlds/urban_base/roads/light-curved-cross.glb', x: 7.6, z: 15.2, rotY: Math.PI, targetHeight: 5.4, collide: false },
  // Tire debris & rusted barrels near wrecks
  { url: '/models/worlds/battlefield/vehicles/debris-tire.glb', x: -3.2, z: -7.0, rotY: 0.4, targetHeight: 0.62, collide: false, castShadow: false },
  { url: '/models/worlds/battlefield/vehicles/debris-tire.glb', x: 2.2, z: 6.8, rotY: 1.7, targetHeight: 0.58, collide: false, castShadow: false },
  { url: '/models/worlds/battlefield/survival/barrel.glb', x: 7.4, z: 2.0, rotY: 0, targetHeight: 1.0, collide: true, skinKind: 'rust' },
  { url: '/models/worlds/battlefield/survival/barrel-open.glb', x: -7.2, z: 10.2, rotY: 0.9, targetHeight: 0.98, collide: true, skinKind: 'rust' },
  { url: '/models/worlds/battlefield/survival/barrel.glb', x: -12.6, z: -5.4, rotY: 0.5, targetHeight: 1.0, collide: true, skinKind: 'rust' },
  { url: '/models/worlds/battlefield/survival/crate-large.glb', x: 11.4, z: 9.6, rotY: 0.3, targetHeight: 1.15, collide: true, skinKind: 'crate' },
];

/**
 * STAGE 2 — DEFERRED MID/FAR BACKGROUND, OVERGROWN NATURE & SILHOUETTE DEPTH
 */
const DEFERRED_PLACEMENTS: CityPlacement[] = [
  // Overgrown ivy & weeds breaking through cracked sidewalks & ruins
  { url: '/models/worlds/abandoned_city/nature/creeping-ivy-v1-lod0.glb', x: -11.4, z: -12.5, rotY: 1.57, targetHeight: 3.2, castShadow: false },
  { url: '/models/worlds/abandoned_city/nature/creeping-ivy-v1-lod0.glb', x: 11.2, z: 2.6, rotY: -1.57, targetHeight: 3.3, castShadow: false },
  { url: '/models/worlds/abandoned_city/nature/cattail-clump-v1-lod0.glb', x: -7.8, z: -6.2, rotY: 0.4, targetHeight: 1.25, castShadow: false },
  { url: '/models/worlds/abandoned_city/nature/cattail-clump-v1-lod0.glb', x: 7.9, z: 7.6, rotY: 1.8, targetHeight: 1.35, castShadow: false },
  { url: '/models/worlds/abandoned_city/nature/cattail-clump-v1-lod0.glb', x: -7.9, z: 16.0, rotY: 2.4, targetHeight: 1.2, castShadow: false },
  // Weathered boulders along ruined alley edges
  { url: '/models/worlds/abandoned_city/nature/weathered-boulder.glb', x: -13.2, z: -1.0, rotY: 0.6, targetHeight: 1.45, collide: true, lodHideDist: 55, lodProxyColor: 0x6f6252 },
  { url: '/models/worlds/abandoned_city/nature/weathered-boulder.glb', x: 12.8, z: 10.6, rotY: 2.1, targetHeight: 1.5, collide: true, lodHideDist: 55, lodProxyColor: 0x6f6252 },
  { url: '/models/worlds/abandoned_city/nature/weathered-boulder.glb', x: -10.8, z: 23.2, rotY: 1.3, targetHeight: 1.85, collide: false },
  // Dry dead trees framing mid-distance silhouette
  { url: '/models/worlds/combat_forest/DeadTree.glb', x: -14.2, z: -6.4, rotY: 0.7, targetHeight: 6.8, castShadow: false, lodHideDist: 62, lodProxyColor: 0x4b3f33 },
  { url: '/models/worlds/combat_forest/DeadTree.glb', x: 12.4, z: -7.8, rotY: 2.1, targetHeight: 7.2, castShadow: false, lodHideDist: 62, lodProxyColor: 0x4b3f33 },
  { url: '/models/worlds/combat_forest/DeadTree.glb', x: -15.8, z: 22.8, rotY: 1.4, targetHeight: 7.8, castShadow: false, lodHideDist: 62, lodProxyColor: 0x4b3f33 },
  { url: '/models/worlds/combat_forest/TwistedTree.glb', x: 16.5, z: 13.5, rotY: 0.5, targetHeight: 8.2, castShadow: false, lodHideDist: 66, lodProxyColor: 0x483c2f },
  // Mid/far background silhouette buildings (lightweight modular towers strictly FAR from camera!)
  { url: '/models/worlds/urban_base/modular/building-sample-tower-a.glb', x: -24.5, z: 28.0, rotY: 0.25, targetHeight: 16.0, castShadow: false, lodHideDist: 75, lodProxyColor: 0x5c5347 },
  { url: '/models/worlds/urban_base/modular/building-sample-tower-b.glb', x: 24.0, z: 30.0, rotY: -0.35, targetHeight: 17.5, castShadow: false, lodHideDist: 75, lodProxyColor: 0x554d42 },
  { url: '/models/worlds/urban_base/modular/building-sample-tower-c.glb', x: -11.0, z: 39.0, rotY: 0.1, targetHeight: 19.0, castShadow: false, lodHideDist: 82, lodProxyColor: 0x524b42 },
  { url: '/models/worlds/urban_base/modular/building-sample-tower-a.glb', x: 12.5, z: 42.0, rotY: -0.18, targetHeight: 18.0, castShadow: false, lodHideDist: 82, lodProxyColor: 0x4f4840 },
  { url: '/models/worlds/urban_base/modular/building-sample-house-a.glb', x: -26.0, z: 1.5, rotY: Math.PI / 2, targetHeight: 7.5, castShadow: false },
  { url: '/models/worlds/urban_base/modular/building-sample-house-b.glb', x: 25.0, z: -12.0, rotY: -Math.PI / 2, targetHeight: 7.2, castShadow: false },
  { url: '/models/worlds/urban_base/modular/building-sample-tower-b.glb', x: 0.0, z: -36.0, rotY: 0, targetHeight: 13.5, castShadow: false },
  // Distant mountain ridges & peaks creating monumental horizon depth
  { url: '/models/worlds/abandoned_city/nature/mountain-ridge.glb', x: -34.0, z: 66.0, rotY: 0.28, targetHeight: 28.0, castShadow: false },
  { url: '/models/worlds/abandoned_city/nature/mountain-peak.glb', x: 4.0, z: 74.0, rotY: -0.45, targetHeight: 36.0, castShadow: false },
  { url: '/models/worlds/abandoned_city/nature/mountain-ridge.glb', x: 40.0, z: 62.0, rotY: -0.58, targetHeight: 26.0, castShadow: false },
  { url: '/models/worlds/abandoned_city/nature/mountain-peak.glb', x: -46.0, z: 18.0, rotY: 1.4, targetHeight: 24.0, castShadow: false },
  { url: '/models/worlds/abandoned_city/nature/mountain-ridge.glb', x: 48.0, z: 12.0, rotY: -1.52, targetHeight: 23.0, castShadow: false },
];

export const ABANDONED_CITY_COVER_HINTS: MissionCoverHint[] = [
  // Zone 1 Entry Barriers & Cars
  { x: -2.9, z: -14.0, normalX: 0, normalZ: -1, width: 2.9, height: 1.08, kind: 'barrier' },
  { x: 2.9, z: -13.6, normalX: 0, normalZ: -1, width: 2.9, height: 1.08, kind: 'barrier' },
  { x: -5.4, z: -9.4, normalX: 0, normalZ: -1, width: 2.8, height: 1.2, kind: 'vehicle' },
  { x: 4.8, z: -8.0, normalX: 0, normalZ: -1, width: 3.1, height: 1.18, kind: 'vehicle' },
  // Zone 2 Avenue Advance & Side Alleys
  { x: 0.0, z: -2.2, normalX: 0, normalZ: -1, width: 3.2, height: 1.12, kind: 'barrier' },
  { x: -9.8, z: -2.8, normalX: 0.2, normalZ: -1, width: 2.6, height: 1.06, kind: 'barrier' },
  { x: -5.2, z: 1.2, normalX: 0, normalZ: -1, width: 2.8, height: 1.2, kind: 'vehicle' },
  { x: 3.8, z: 3.1, normalX: -0.25, normalZ: -1, width: 3.4, height: 1.25, kind: 'vehicle' },
  { x: -2.6, z: 6.8, normalX: 0, normalZ: -1, width: 2.6, height: 1.06, kind: 'barrier' },
  { x: 6.6, z: -1.8, normalX: -0.15, normalZ: -1, width: 2.8, height: 1.1, kind: 'barrier' },
  { x: 9.8, z: 12.2, normalX: -0.2, normalZ: -1, width: 2.6, height: 1.06, kind: 'barrier' },
  // Zone 3 Checkpoint Assault Cover
  { x: -1.2, z: 14.5, normalX: 0, normalZ: -1, width: 2.9, height: 1.08, kind: 'barrier' },
  { x: -4.8, z: 15.0, normalX: 0.1, normalZ: -1, width: 3.2, height: 1.25, kind: 'vehicle' },
  { x: 4.0, z: 14.8, normalX: -0.1, normalZ: -1, width: 2.9, height: 1.2, kind: 'vehicle' },
  { x: 1.8, z: 19.2, normalX: 0, normalZ: -1, width: 2.9, height: 1.08, kind: 'barrier' },
];

export const ABANDONED_CITY_BARRELS: DestructibleBarrelDef[] = [
  { x: 3.4, z: -4.8 },
  { x: -3.2, z: 3.6 },
  { x: 2.8, z: 9.8 },
  { x: -2.0, z: 16.2 },
];

export const ABANDONED_CITY_ENEMIES: SectorEnemyDef[] = [
  { archetype: 'swat', role: 'armed', x: -3.5, z: -4.0, tactic: 'cover' },
  { archetype: 'swat', role: 'armed', x: 3.8, z: -3.2, tactic: 'suppress' },
  { archetype: 'riot', role: 'melee', x: 0.2, z: -1.0, tactic: 'rush' },
  { archetype: 'female_scifi', role: 'armed', x: -5.4, z: 9.0, tactic: 'flank' },
  { archetype: 'sniper', role: 'armed', x: 2.4, z: 18.0, tactic: 'cover' },
  { archetype: 'space_marine', role: 'armed', x: 0.0, z: 13.8, tactic: 'suppress' },
];

/**
 * Replaces heavy KHR_materials_transmission glass passes with lightweight tinted PBR glass
 * so Android WebGL avoids an extra full-scene transmission render pass per frame!
 */
function optimizeVehicleGlassMaterial(mat: THREE.Material): THREE.Material {
  const phys = mat as THREE.MeshPhysicalMaterial;
  if (phys.isMeshPhysicalMaterial && phys.transmission > 0.01) {
    const fastGlass = phys.clone();
    fastGlass.transmission = 0;
    fastGlass.transparent = true;
    fastGlass.opacity = Math.min(0.46, Math.max(0.26, 1 - phys.transmission * 0.58));
    fastGlass.roughness = Math.min(0.22, phys.roughness || 0.14);
    fastGlass.metalness = Math.max(0.22, phys.metalness || 0.25);
    fastGlass.depthWrite = false;
    return fastGlass;
  }
  return mat;
}

function placeNormalizedModel(
  proto: THREE.Group,
  def: CityPlacement,
  targetGroup: THREE.Group,
  colliders: THREE.Box3[],
  isMobile: boolean,
  textures: { rust?: THREE.Texture | null; crate?: THREE.Texture | null },
): number {
  const inst = proto.clone(true);
  const wantShadow = def.castShadow !== false && !isMobile ? true : def.castShadow === true && def.targetHeight >= 1.0;

  inst.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if (def.skinKind === 'rust') {
      m.material = new THREE.MeshStandardMaterial({
        map: textures.rust ?? undefined,
        color: textures.rust ? 0xbd9d82 : 0x5c4636,
        roughness: 0.72,
        metalness: 0.48,
      });
    } else if (def.skinKind === 'crate') {
      m.material = new THREE.MeshStandardMaterial({
        map: textures.crate ?? undefined,
        color: textures.crate ? 0xd8c9a8 : 0x7a6544,
        roughness: 0.88,
        metalness: 0.06,
      });
    } else if (Array.isArray(m.material)) {
      m.material = m.material.map(optimizeVehicleGlassMaterial);
    } else if (m.material) {
      m.material = optimizeVehicleGlassMaterial(m.material);
    }
    m.castShadow = wantShadow;
    m.receiveShadow = true;
    m.frustumCulled = true;
  });

  inst.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(inst);
  const ctr = new THREE.Vector3();
  rawBox.getCenter(ctr);
  const h = Math.max(0.01, rawBox.max.y - rawBox.min.y);
  const s = def.targetHeight / h;
  inst.scale.setScalar(s);

  const pivot = new THREE.Group();
  pivot.position.set(def.x, 0, def.z);
  pivot.rotation.y = def.rotY;
  inst.position.set(-ctr.x * s, -rawBox.min.y * s, -ctr.z * s);
  pivot.userData.proceduralWorldProp = true;

  let addedLod = 0;
  if (def.lodHideDist && def.lodProxyColor !== undefined) {
    const lod = new THREE.LOD();
    lod.position.copy(pivot.position);
    lod.rotation.copy(pivot.rotation);
    pivot.position.set(0, 0, 0);
    pivot.rotation.set(0, 0, 0);
    pivot.add(inst);
    lod.addLevel(pivot, 0);

    // Lightweight distant silhouette proxy (12 triangles!)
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

  // Optional subtle interior/watchtower practical light (no shadows for Android FPS)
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

  const baseTex = '/models/worlds/abandoned_city/tex';

  // 1) Load real PBR textures in parallel (albedo sRGB + normal/roughness linear)
  const [
    asphaltCol,
    asphaltNrm,
    cobbleCol,
    cobbleNrm,
    cobbleArh,
    dirtCol,
    dirtNrm,
    gravelCol,
    gravelNrm,
    rubbleCol,
    rubbleNrm,
    concreteCol,
    concreteNrm,
    concreteArh,
    grassCol,
    rustCol,
    plasterCol,
    plasterNrm,
    crateTex,
  ] = await Promise.all([
    deps.loadTilingTexture('/models/worlds/urban_base/tex/asphalt_col.jpg', 2, maxAnisotropy, true),
    deps.loadTilingTexture('/models/worlds/urban_base/tex/asphalt_nrm.jpg', 2, maxAnisotropy, false),
    deps.loadTilingTexture(`${baseTex}/cobblestone_col.jpg`, 2, maxAnisotropy, true),
    deps.loadTilingTexture(`${baseTex}/cobblestone_nrm.jpg`, 2, maxAnisotropy, false),
    deps.loadTilingTexture(`${baseTex}/cobblestone_arh.jpg`, 2, maxAnisotropy, false),
    deps.loadTilingTexture(`${baseTex}/dirt_mud_col.jpg`, 14, maxAnisotropy, true),
    deps.loadTilingTexture(`${baseTex}/dirt_mud_nrm.jpg`, 14, maxAnisotropy, false),
    deps.loadTilingTexture(`${baseTex}/gravel_road_col.jpg`, 6, maxAnisotropy, true),
    deps.loadTilingTexture(`${baseTex}/gravel_road_nrm.jpg`, 6, maxAnisotropy, false),
    deps.loadTilingTexture(`${baseTex}/rubble_col.jpg`, 2, maxAnisotropy, true),
    deps.loadTilingTexture(`${baseTex}/rubble_nrm.jpg`, 2, maxAnisotropy, false),
    deps.loadTilingTexture(`${baseTex}/concrete_old_col.jpg`, 2, maxAnisotropy, true),
    deps.loadTilingTexture(`${baseTex}/concrete_old_nrm.jpg`, 2, maxAnisotropy, false),
    deps.loadTilingTexture(`${baseTex}/concrete_old_arh.jpg`, 2, maxAnisotropy, false),
    deps.loadTilingTexture(`${baseTex}/grass_ground_col.jpg`, 2, maxAnisotropy, true),
    deps.loadTilingTexture(`${baseTex}/rust_metal_col.jpg`, 1, maxAnisotropy, true),
    deps.loadTilingTexture(`${baseTex}/plaster_damaged_col.jpg`, 2, maxAnisotropy, true),
    deps.loadTilingTexture(`${baseTex}/plaster_damaged_nrm.jpg`, 2, maxAnisotropy, false),
    deps.loadTilingTexture('/models/worlds/battlefield/ruin/crate.jpg', 1, maxAnisotropy, true),
  ]);

  if (asphaltCol) asphaltCol.repeat.set(2.4, 14);
  if (asphaltNrm) asphaltNrm.repeat.set(2.4, 14);
  if (cobbleCol) cobbleCol.repeat.set(1.8, 18);
  if (cobbleNrm) cobbleNrm.repeat.set(1.8, 18);
  if (cobbleArh) cobbleArh.repeat.set(1.8, 18);
  if (gravelCol) gravelCol.repeat.set(2.5, 16);
  if (gravelNrm) gravelNrm.repeat.set(2.5, 16);

  // 2) Varied Multi-Surface Ground Layers (NO flat single-texture plane!)
  // 2a. Expansive outer dusty desert/dirt basin reaching distant mountains
  const basinGeo = new THREE.PlaneGeometry(175, 175);
  basinGeo.rotateX(-Math.PI / 2);
  const basinMesh = new THREE.Mesh(
    basinGeo,
    new THREE.MeshStandardMaterial({
      map: dirtCol ?? undefined,
      normalMap: dirtNrm ?? undefined,
      normalScale: new THREE.Vector2(0.75, 0.75),
      color: dirtCol ? 0xc2ab8d : 0x76654e,
      roughness: 0.96,
      metalness: 0.02,
    }),
  );
  basinMesh.position.set(0, -0.04, 16);
  basinMesh.receiveShadow = true;
  basinMesh.userData.isGroundFloor = true;
  basinMesh.userData.proceduralWorldProp = true;
  targetGroup.add(basinMesh);

  // 2b. Gravel road shoulders flanking the broken asphalt street
  const shoulderGeo = new THREE.PlaneGeometry(28, 66);
  shoulderGeo.rotateX(-Math.PI / 2);
  const shoulderMesh = new THREE.Mesh(
    shoulderGeo,
    new THREE.MeshStandardMaterial({
      map: gravelCol ?? undefined,
      normalMap: gravelNrm ?? undefined,
      normalScale: new THREE.Vector2(0.85, 0.85),
      color: gravelCol ? 0xc8b599 : 0x786a56,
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

  // 2c. Main Cracked Old Asphalt Avenue (11.2m wide, 62m long)
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltCol ?? undefined,
    normalMap: asphaltNrm ?? undefined,
    normalScale: new THREE.Vector2(0.9, 0.9),
    color: asphaltCol ? 0xa39b8e : 0x3b3d42,
    roughness: 0.88,
    metalness: 0.06,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const roadGeo = new THREE.PlaneGeometry(11.2, 62);
  roadGeo.rotateX(-Math.PI / 2);
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.position.set(0, 0.0, 4);
  roadMesh.receiveShadow = true;
  roadMesh.userData.isGroundFloor = true;
  roadMesh.userData.proceduralWorldProp = true;
  targetGroup.add(roadMesh);

  // 2d. Connected Cross-Alley Spur Roads (West Z=-3.0 & East Z=+11.8) for real flanking gameplay!
  const addSideAlley = (cx: number, cz: number, lengthX: number, widthZ: number) => {
    const aGeo = new THREE.PlaneGeometry(lengthX, widthZ);
    aGeo.rotateX(-Math.PI / 2);
    const aMesh = new THREE.Mesh(aGeo, roadMat);
    aMesh.position.set(cx, 0.005, cz);
    aMesh.receiveShadow = true;
    aMesh.userData.isGroundFloor = true;
    aMesh.userData.proceduralWorldProp = true;
    targetGroup.add(aMesh);
  };
  addSideAlley(-12.5, -3.0, 14.5, 6.2); // West side alley opening
  addSideAlley(12.5, 11.8, 14.5, 6.2); // East side alley opening

  // 2e. Eroded Stone / Cobblestone Sidewalks (split cleanly around the two side alley openings!)
  const swMat = new THREE.MeshStandardMaterial({
    map: cobbleCol ?? concreteCol ?? undefined,
    normalMap: cobbleNrm ?? concreteNrm ?? undefined,
    roughnessMap: cobbleArh ?? undefined,
    normalScale: new THREE.Vector2(0.8, 0.8),
    color: cobbleCol ? 0xc2b7a5 : 0x6f675b,
    roughness: cobbleArh ? 1.0 : 0.92,
    metalness: 0.04,
  });
  const addSidewalkSeg = (x: number, zMin: number, zMax: number, height = 0.09) => {
    const len = zMax - zMin;
    const cz = (zMin + zMax) * 0.5;
    const sw = new THREE.Mesh(new THREE.BoxGeometry(3.8, height + 0.02, len), swMat);
    sw.position.set(x, height * 0.5 - 0.01, cz);
    sw.receiveShadow = true;
    sw.castShadow = false;
    sw.userData.isGroundFloor = true;
    sw.userData.proceduralWorldProp = true;
    targetGroup.add(sw);
    elevatedSurfaces.push({ minX: x - 1.9, maxX: x + 1.9, minZ: zMin, maxZ: zMax, topY: height });
  };
  // West sidewalk split at alley Z=[-6.1, +0.1]
  addSidewalkSeg(-7.5, -24, -6.2);
  addSidewalkSeg(-7.5, 0.2, 32);
  // East sidewalk split at alley Z=[+8.7, +14.9]
  addSidewalkSeg(7.5, -24, 8.6);
  addSidewalkSeg(7.5, 15.0, 32);

  // 2f. Real Walkable Elevation Platforms + Smooth Ramps (West Alley Overlook & Zone 3 Checkpoint Terrace)
  const platMat = new THREE.MeshStandardMaterial({
    map: concreteCol ?? undefined,
    normalMap: concreteNrm ?? undefined,
    roughnessMap: concreteArh ?? undefined,
    normalScale: new THREE.Vector2(0.82, 0.82),
    color: concreteCol ? 0xbeb19e : 0x6f675b,
    roughness: concreteArh ? 1.0 : 0.92,
    metalness: 0.05,
  });
  const addWalkablePlatform = (cx: number, cz: number, w: number, d: number, h: number, rampDir: 'z-' | 'z+') => {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), platMat);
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
    const rampMesh = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.86, 0.16, Math.hypot(rampLen, h)),
      platMat,
    );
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
  addWalkablePlatform(-11.4, -3.4, 3.0, 3.2, 0.68, 'z-'); // West alley raised flank terrace
  addWalkablePlatform(9.6, 17.6, 3.4, 4.0, 0.82, 'z-');  // East Watchtower approach terrace

  // 2g. Cracked plaster & weathered concrete retaining walls flanking alleys & edges
  const wallMat = new THREE.MeshStandardMaterial({
    map: plasterCol ?? concreteCol ?? undefined,
    normalMap: plasterNrm ?? concreteNrm ?? undefined,
    normalScale: new THREE.Vector2(0.85, 0.85),
    color: plasterCol ? 0xc4b096 : 0x7a6f5f,
    roughness: 0.94,
    metalness: 0.03,
  });
  const wallDefs: Array<[number, number, number, number, number, number]> = [
    [-10.4, -20.5, 0.55, 2.2, 5.2, 0.04],
    [10.4, -19.0, 0.55, 2.5, 5.4, -0.05],
    [-17.4, -3.0, 0.65, 2.8, 7.6, 0.0], // Closes far end of West alley visually
    [17.4, 11.8, 0.65, 2.8, 7.6, 0.0],  // Closes far end of East alley visually
    [-10.2, 13.8, 0.55, 1.9, 4.4, 0.05],
  ];
  for (const [wx, wz, ww, wh, wd, ry] of wallDefs) {
    const wMesh = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, wd), wallMat);
    wMesh.position.set(wx, wh * 0.5, wz);
    wMesh.rotation.y = ry;
    wMesh.castShadow = !isMobile;
    wMesh.receiveShadow = true;
    wMesh.userData.proceduralWorldProp = true;
    targetGroup.add(wMesh);
    wMesh.updateMatrixWorld(true);
    colliders.push(new THREE.Box3().setFromObject(wMesh));
  }

  // 3) Instanced Surface Micro-Detail (ZERO artificial repetition, 1 draw call per group!)
  const dummy = new THREE.Object3D();
  let seed = 8713;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  let instancedObjects = 0;

  // 3a. Faded cracked yellow road markings (14 instances)
  const stripeGeo = new THREE.PlaneGeometry(0.26, 2.15);
  stripeGeo.rotateX(-Math.PI / 2);
  const stripeInst = new THREE.InstancedMesh(
    stripeGeo,
    new THREE.MeshBasicMaterial({ color: 0xb99a52, transparent: true, opacity: 0.58, depthWrite: false }),
    14,
  );
  for (let i = 0; i < 14; i++) {
    dummy.position.set((rand() - 0.5) * 0.08, 0.012, -23 + i * 4.2);
    dummy.rotation.set(0, (rand() - 0.5) * 0.05, 0);
    dummy.scale.set(1, 1, 0.8 + rand() * 0.35);
    dummy.updateMatrix();
    stripeInst.setMatrixAt(i, dummy.matrix);
  }
  stripeInst.instanceMatrix.needsUpdate = true;
  stripeInst.computeBoundingSphere();
  stripeInst.userData.proceduralWorldProp = true;
  targetGroup.add(stripeInst);
  instancedObjects += 14;

  // 3b. Uneven broken sidewalk curb blocks (skipping alley openings!)
  const curbPositions: Array<{ x: number; z: number }> = [];
  for (let i = 0; i < 22; i++) {
    const z = -23 + i * 2.55;
    if (z < -6.3 || z > 0.3) curbPositions.push({ x: -5.6, z });
    if (z < 8.5 || z > 15.1) curbPositions.push({ x: 5.6, z });
  }
  const curbInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.32, 0.14, 2.1),
    new THREE.MeshStandardMaterial({
      map: concreteCol ?? undefined,
      normalMap: concreteNrm ?? undefined,
      color: concreteCol ? 0xb4ab9b : 0x6f685d,
      roughness: 0.94,
    }),
    curbPositions.length,
  );
  curbPositions.forEach((cp, i) => {
    dummy.position.set(cp.x + (rand() - 0.5) * 0.08, 0.04 + (rand() - 0.5) * 0.025, cp.z);
    dummy.rotation.set((rand() - 0.5) * 0.04, (rand() - 0.5) * 0.09, (rand() - 0.5) * 0.06);
    dummy.scale.set(1, 0.85 + rand() * 0.35, 0.85 + rand() * 0.25);
    dummy.updateMatrix();
    curbInst.setMatrixAt(i, dummy.matrix);
  });
  curbInst.instanceMatrix.needsUpdate = true;
  curbInst.computeBoundingSphere();
  curbInst.receiveShadow = true;
  curbInst.userData.proceduralWorldProp = true;
  targetGroup.add(curbInst);
  instancedObjects += curbPositions.length;

  // 3c. Mixed sand/dirt drift patches over cracked asphalt (20 instances, polygonOffset)
  const patchGeo = new THREE.CircleGeometry(1.4, 12);
  patchGeo.rotateX(-Math.PI / 2);
  const patchInst = new THREE.InstancedMesh(
    patchGeo,
    new THREE.MeshStandardMaterial({
      map: dirtCol ?? undefined,
      color: 0xb99d76,
      roughness: 0.98,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    }),
    20,
  );
  for (let i = 0; i < 20; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    dummy.position.set(side * (2.5 + rand() * 3.2), 0.015, -18 + i * 2.25 + (rand() - 0.5) * 1.1);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(0.8 + rand() * 1.4, 1, 0.7 + rand() * 1.5);
    dummy.updateMatrix();
    patchInst.setMatrixAt(i, dummy.matrix);
  }
  patchInst.instanceMatrix.needsUpdate = true;
  patchInst.computeBoundingSphere();
  patchInst.userData.proceduralWorldProp = true;
  targetGroup.add(patchInst);
  instancedObjects += 20;

  // 3d. Concrete destruction rubble chunks (78 desktop / 46 mobile)
  const rubCount = isMobile ? 46 : 78;
  const rubInst = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.24, 0),
    new THREE.MeshStandardMaterial({
      map: rubbleCol ?? undefined,
      normalMap: rubbleNrm ?? undefined,
      color: rubbleCol ? 0xc0b29b : 0x7a6c5a,
      roughness: 0.96,
      metalness: 0.03,
    }),
    rubCount,
  );
  for (let i = 0; i < rubCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    dummy.position.set(side * (4.1 + rand() * 6.8), 0.06 + rand() * 0.06, -22 + rand() * 48);
    dummy.rotation.set(rand() * 1.2, rand() * Math.PI * 2, rand() * 1.2);
    const sx = 0.55 + rand() * 1.45;
    dummy.scale.set(sx, 0.35 + rand() * 0.65, sx * (0.65 + rand() * 0.55));
    dummy.updateMatrix();
    rubInst.setMatrixAt(i, dummy.matrix);
  }
  rubInst.instanceMatrix.needsUpdate = true;
  rubInst.computeBoundingSphere();
  rubInst.receiveShadow = true;
  rubInst.userData.proceduralWorldProp = true;
  targetGroup.add(rubInst);
  instancedObjects += rubCount;

  // 3e. Overgrown dry grass/weed tufts along curb & alley cracks
  const grassCount = isMobile ? 34 : 56;
  const tuftInst = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.22, 0.42, 4),
    new THREE.MeshStandardMaterial({
      map: grassCol ?? undefined,
      color: 0x7e7a4c,
      roughness: 0.96,
      metalness: 0.0,
    }),
    grassCount,
  );
  for (let i = 0; i < grassCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    dummy.position.set(side * (5.8 + rand() * 5.2), 0.2, -22 + rand() * 46);
    dummy.rotation.set((rand() - 0.5) * 0.22, rand() * Math.PI * 2, (rand() - 0.5) * 0.22);
    const sc = 0.65 + rand() * 0.85;
    dummy.scale.set(sc, sc * (0.7 + rand() * 0.9), sc);
    dummy.updateMatrix();
    tuftInst.setMatrixAt(i, dummy.matrix);
  }
  tuftInst.instanceMatrix.needsUpdate = true;
  tuftInst.computeBoundingSphere();
  tuftInst.userData.proceduralWorldProp = true;
  targetGroup.add(tuftInst);
  instancedObjects += grassCount;

  // 4) STAGE 1: Load Priority Foreground GLB Prototypes in Parallel with HONEST failure tracking
  const uniquePriorityUrls = Array.from(new Set(PRIORITY_PLACEMENTS.map((p) => p.url)));
  const prioResults = await Promise.allSettled(uniquePriorityUrls.map((u) => deps.loadGlbPrototype(u)));
  prioResults.forEach((res, idx) => {
    const url = uniquePriorityUrls[idx];
    if (res.status === 'fulfilled') {
      loaded.push(url);
    } else {
      const reason = res.reason instanceof Error ? res.reason.message : String(res.reason);
      failed.push({ url, reason });
      console.error(`[AbandonedCity] Failed to load asset: ${url} -> ${reason}`);
    }
  });

  const skinTex = { rust: rustCol, crate: crateTex };
  for (const def of PRIORITY_PLACEMENTS) {
    const proto = deps.glbCache.get(def.url);
    if (!proto) continue;
    lodGroups += placeNormalizedModel(proto, def, targetGroup, colliders, isMobile, skinTex);
    priorityModels++;
  }

  // 5) Real Ruin-1.obj + Ruin-web.mtl (right side Zone 1 landmark!)
  const ruinUrl = '/models/worlds/battlefield/ruin/Ruin-1.obj';
  try {
    const mtlLoader = new MTLLoader();
    mtlLoader.setResourcePath('/models/worlds/battlefield/ruin/');
    const materials = await mtlLoader.loadAsync('/models/worlds/battlefield/ruin/Ruin-web.mtl');
    materials.preload();
    const objLoader = new OBJLoader();
    objLoader.setMaterials(materials);
    const ruinObj = await objLoader.loadAsync(ruinUrl);
    ruinObj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = !isMobile;
        m.receiveShadow = true;
        m.frustumCulled = true;
      }
    });
    const rBox = new THREE.Box3().setFromObject(ruinObj);
    const rCtr = new THREE.Vector3();
    rBox.getCenter(rCtr);
    const scale = 8.6 / Math.max(0.01, rBox.max.y - rBox.min.y);
    ruinObj.scale.setScalar(scale);

    const pivot = new THREE.Group();
    pivot.position.set(14.6, 0, -10.5);
    pivot.rotation.y = -Math.PI * 0.48;
    ruinObj.position.set(-rCtr.x * scale, -rBox.min.y * scale, -rCtr.z * scale);
    pivot.add(ruinObj);
    pivot.userData.proceduralWorldProp = true;
    targetGroup.add(pivot);
    pivot.updateMatrixWorld(true);
    colliders.push(new THREE.Box3().setFromObject(pivot));
    priorityModels++;
    loaded.push(ruinUrl);
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    failed.push({ url: ruinUrl, reason });
    console.error(`[AbandonedCity] Failed to load OBJ: ${ruinUrl} -> ${reason}`);
  }

  // 6) Real building-a.fbx (left Zone 3 flank structure!)
  const fbxUrl = '/models/worlds/battlefield/building-a.fbx';
  try {
    const fbxLoader = new FBXLoader();
    const fbx = await fbxLoader.loadAsync(fbxUrl);
    fbx.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.material = new THREE.MeshStandardMaterial({
        map: concreteCol ?? undefined,
        normalMap: concreteNrm ?? undefined,
        color: concreteCol ? 0xc2b6a3 : 0x70675b,
        roughness: 0.92,
        metalness: 0.04,
      });
      m.castShadow = !isMobile;
      m.receiveShadow = true;
    });
    const fBox = new THREE.Box3().setFromObject(fbx);
    const fCtr = new THREE.Vector3();
    fBox.getCenter(fCtr);
    const scale = 7.8 / Math.max(0.01, fBox.max.y - fBox.min.y);
    fbx.scale.setScalar(scale);

    const pivot = new THREE.Group();
    pivot.position.set(-16.0, 0, 22.8);
    pivot.rotation.y = Math.PI * 0.45;
    fbx.position.set(-fCtr.x * scale, -fBox.min.y * scale, -fCtr.z * scale);
    pivot.add(fbx);
    pivot.userData.proceduralWorldProp = true;
    targetGroup.add(pivot);
    pivot.updateMatrixWorld(true);
    colliders.push(new THREE.Box3().setFromObject(pivot));
    priorityModels++;
    loaded.push(fbxUrl);
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    failed.push({ url: fbxUrl, reason });
    console.error(`[AbandonedCity] Failed to load FBX: ${fbxUrl} -> ${reason}`);
  }

  // 7) Subtle airborne desert-city dust motes (1 draw call!)
  const dustCount = isMobile ? 85 : 145;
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
      color: 0xe6cfa8,
      size: 0.17,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    }),
  );
  dustPts.userData.proceduralWorldProp = true;
  dustPts.userData.isBattlefieldDust = true;
  targetGroup.add(dustPts);

  // 8) STAGE 2: Stream distant mountains, ivy/weeds & far silhouette towers WITHOUT blocking play entry!
  const sessionToken = targetGroup.uuid;
  targetGroup.userData.abandonedCityToken = sessionToken;
  const uniqueDeferredUrls = Array.from(new Set(DEFERRED_PLACEMENTS.map((p) => p.url)));
  void Promise.allSettled(uniqueDeferredUrls.map((u) => deps.loadGlbPrototype(u))).then((defResults) => {
    if (targetGroup.userData.abandonedCityToken !== sessionToken || !targetGroup.parent) return;
    defResults.forEach((res, idx) => {
      const url = uniqueDeferredUrls[idx];
      if (res.status === 'rejected') {
        const reason = res.reason instanceof Error ? res.reason.message : String(res.reason);
        console.error(`[AbandonedCity] Deferred asset failed: ${url} -> ${reason}`);
      }
    });
    for (const def of DEFERRED_PLACEMENTS) {
      const proto = deps.glbCache.get(def.url);
      if (!proto) continue;
      placeNormalizedModel(proto, def, targetGroup, colliders, isMobile, skinTex);
      deferredModels++;
    }
  });

  if (failed.length > 0) {
    console.warn(`[AbandonedCity] Built with ${loaded.length} loaded, ${failed.length} failed.`);
  }

  return {
    colliders,
    elevatedSurfaces,
    coverHints: ABANDONED_CITY_COVER_HINTS,
    barrels: ABANDONED_CITY_BARRELS,
    enemies: ABANDONED_CITY_ENEMIES,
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
