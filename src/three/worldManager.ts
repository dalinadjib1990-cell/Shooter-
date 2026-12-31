/**
 * Lazy-loaded Real 3D Worlds Manager for SHOOTER 3D / محارب الصحراء
 *
 * Every world uses ONLY real extracted assets saved under /public/models/worlds/:
 *  - training_arena : Default procedural tactical desert arena (instant 0 KB load, preserved intact!)
 *  - urban_base     : Real modular & suburban buildings + barriers + AmbientCG asphalt/concrete
 *                     extracted from fps-buildings-env-kit-main_30mo.zip
 *  - combat_forest  : Real Tree/Pine/TwistedTree/DeadTree/Rock/Bush GLBs + AmbientCG grass
 *                     extracted from fps-buildings-env-kit-main_30mo.zip
 *  - ruins_valley   : Real tank_wreck/tank/heli GLBs + rubble/gravel/concrete PBR textures
 *                     extracted from valle-morta-main_30mo-1.zip
 *
 * Note: zombieland-master_30mo.zip is preserved untouched at project root, because it contains
 * legacy Windows C++/DirectX/MilkShape assets (.3ds/.ms3d/.bmp/.dll) that cannot be natively
 * loaded in Three.js web without offline Blender conversion.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { buildAbandonedCityLevel, type AssetLoadFailure } from './abandonedCityLevel';
import {
  buildBattlefieldLevel,
  type ElevatedSurface,
} from './battlefieldLevel';
import type { MissionCoverHint } from './missionSystem';
import type { DestructibleBarrelDef, SectorEnemyDef } from './openWorldSystem';

export type WorldId = 'abandoned_city' | 'training_arena' | 'battlefield' | 'urban_base' | 'combat_forest' | 'ruins_valley';

export interface WorldSpec {
  id: WorldId;
  nameAr: string;
  subtitleAr: string;
  sourceLabelAr: string;
  previewUrl?: string;
  fogColor: number;
  fogDensity: number;
  skyColor: number;
  groundTint: number;
  arenaRadius: number;
  spawnPoints: Array<{ x: number; z: number }>;
  playerSpawn: { x: number; z: number; yaw: number };
}

export const WORLD_ORDER: WorldId[] = [
  'abandoned_city',
  'battlefield',
  'training_arena',
  'urban_base',
  'combat_forest',
  'ruins_valley',
];

export const WORLD_CATALOG: Record<WorldId, WorldSpec> = {
  abandoned_city: {
    id: 'abandoned_city',
    nameAr: 'المهمة 1: المدينة المهجورة',
    subtitleAr: 'ممر قتالي سينمائي بين أنقاض المباني والمركبات المحترقة والحاجز العسكري وجبال الأفق',
    sourceLabelAr: 'أصول حقيقية PBR + KTX2/Meshopt + LOD',
    previewUrl: '/models/worlds/abandoned_city/tex/cobblestone_col.jpg',
    fogColor: 0x3b3126,
    fogDensity: 0.0085,
    skyColor: 0x4b3e30,
    groundTint: 0xb59c7c,
    arenaRadius: 31.0,
    playerSpawn: { x: 0, z: -17.5, yaw: 0 },
    spawnPoints: [
      { x: -3.5, z: -4.0 },
      { x: 3.8, z: -3.2 },
      { x: -5.4, z: 9.0 },
      { x: 2.4, z: 18.0 },
    ],
  },
  battlefield: {
    id: 'battlefield',
    nameAr: 'ميدان القتال المتكامل',
    subtitleAr: 'طريق رئيسي، أنقاض Ruin، قافلة دبابات وشاحنات، منصات قنص مرتفعة، وبراميل وقود',
    sourceLabelAr: 'دمج كل الأصول الحقيقية (≈19 MB)',
    previewUrl: '/models/worlds/ruins_valley/tex/rubble_col.jpg',
    fogColor: 0x3b2f23,
    fogDensity: 0.0115,
    skyColor: 0x4b3c2d,
    groundTint: 0xd8c3a3,
    arenaRadius: 29.0,
    playerSpawn: { x: 0, z: -15.5, yaw: 0 },
    spawnPoints: [
      { x: -4.8, z: 8.6 },
      { x: 5.2, z: 9.2 },
      { x: 9.5, z: 12.0 },
      { x: -6.8, z: 16.5 },
    ],
  },
  training_arena: {
    id: 'training_arena',
    nameAr: 'ساحة التدريب',
    subtitleAr: 'الميدان الصحراوي الافتراضي مع الحواجز التكتيكية والأهداف',
    sourceLabelAr: 'مبني داخل المشهد (تحميل فوري)',
    fogColor: 0x0d121a,
    fogDensity: 0.015,
    skyColor: 0x0d121a,
    groundTint: 0x1b212c,
    arenaRadius: 19.5,
    playerSpawn: { x: 0, z: 0, yaw: 0 },
    spawnPoints: [
      { x: -6.5, z: 9.5 },
      { x: 2.5, z: 6.2 },
      { x: 7.2, z: 10.2 },
      { x: -1.8, z: 12.2 },
    ],
  },
  urban_base: {
    id: 'urban_base',
    nameAr: 'قاعدة عسكرية ومبانٍ',
    subtitleAr: 'أبراج ومنازل خرسانية وحواجز طرق وأرضية إسفلتية حقيقية',
    sourceLabelAr: 'fps-buildings-env-kit-main',
    previewUrl: '/models/worlds/urban_base/preview.png',
    fogColor: 0x18202c,
    fogDensity: 0.012,
    skyColor: 0x1b2636,
    groundTint: 0xffffff,
    arenaRadius: 23.0,
    playerSpawn: { x: 0, z: -2.0, yaw: 0 },
    spawnPoints: [
      { x: -6.5, z: 9.5 },
      { x: 6.5, z: 8.5 },
      { x: -1.5, z: 14.0 },
      { x: 9.5, z: 13.5 },
    ],
  },
  combat_forest: {
    id: 'combat_forest',
    nameAr: 'غابة قتالية',
    subtitleAr: 'أشجار صنوبر وغابات وصخور وشجيرات مع أرضية عشبية PBR',
    sourceLabelAr: 'fps-buildings-env-kit-main (Vegetation)',
    previewUrl: '/models/worlds/combat_forest/preview.png',
    fogColor: 0x13201b,
    fogDensity: 0.016,
    skyColor: 0x182c24,
    groundTint: 0xffffff,
    arenaRadius: 23.0,
    playerSpawn: { x: 0, z: -1.5, yaw: 0 },
    spawnPoints: [
      { x: -7.5, z: 9.0 },
      { x: 7.0, z: 10.0 },
      { x: 0.5, z: 13.5 },
      { x: -4.5, z: 14.5 },
    ],
  },
  ruins_valley: {
    id: 'ruins_valley',
    nameAr: 'وادي الحطام والدبابات',
    subtitleAr: 'دبابة قتالية وحطام دبابة ومروحية وسط أنقاض وحصى PBR',
    sourceLabelAr: 'valle-morta-main',
    previewUrl: '/models/worlds/ruins_valley/tex/rubble_col.jpg',
    fogColor: 0x241d17,
    fogDensity: 0.014,
    skyColor: 0x2c241d,
    groundTint: 0xffffff,
    arenaRadius: 24.0,
    playerSpawn: { x: 0, z: -3.0, yaw: 0 },
    spawnPoints: [
      { x: -7.0, z: 9.5 },
      { x: 7.8, z: 8.8 },
      { x: 1.0, z: 14.8 },
      { x: -9.0, z: 13.0 },
    ],
  },
};

export interface LoadedWorldResult {
  spec: WorldSpec;
  colliders: THREE.Box3[];
  spawnPoints: THREE.Vector3[];
  elevatedSurfaces?: ElevatedSurface[];
  coverHints?: MissionCoverHint[];
  barrels?: DestructibleBarrelDef[];
  barrelPrototype?: THREE.Group | null;
  enemies?: SectorEnemyDef[];
  loadReport?: {
    loaded: string[];
    failed: AssetLoadFailure[];
  };
}

interface PlacementDef {
  url: string;
  x: number;
  z: number;
  rotY: number;
  targetHeight: number;
  collide?: boolean;
  colliderShrink?: number;
}

const URBAN_PLACEMENTS: PlacementDef[] = [
  // Perimeter modular towers & houses framing combat courtyard
  { url: '/models/worlds/urban_base/modular/building-sample-tower-a.glb', x: -16, z: 14, rotY: 0.3, targetHeight: 11.5, collide: true },
  { url: '/models/worlds/urban_base/modular/building-sample-tower-b.glb', x: 16, z: 15, rotY: -0.35, targetHeight: 10.5, collide: true },
  { url: '/models/worlds/urban_base/modular/building-sample-tower-c.glb', x: 0, z: 21, rotY: Math.PI, targetHeight: 12.0, collide: true },
  { url: '/models/worlds/urban_base/modular/building-sample-house-a.glb', x: -17, z: -4, rotY: Math.PI / 2, targetHeight: 6.2, collide: true },
  { url: '/models/worlds/urban_base/modular/building-sample-house-b.glb', x: 17, z: -3, rotY: -Math.PI / 2, targetHeight: 6.2, collide: true },
  { url: '/models/worlds/urban_base/suburban/building-type-a.glb', x: -13, z: -15, rotY: 0.4, targetHeight: 6.0, collide: true },
  { url: '/models/worlds/urban_base/suburban/building-type-b.glb', x: 13, z: -15, rotY: -0.4, targetHeight: 6.4, collide: true },
  { url: '/models/worlds/urban_base/suburban/building-type-d.glb', x: 0, z: -19, rotY: 0, targetHeight: 5.8, collide: true },
  // Tactical cover barriers inside courtyard (clear sightlines for shooting!)
  { url: '/models/worlds/urban_base/roads/road-straight-barrier.glb', x: -4.2, z: 4.0, rotY: 0.15, targetHeight: 1.15, collide: true },
  { url: '/models/worlds/urban_base/roads/road-straight-barrier.glb', x: 4.5, z: 5.2, rotY: -0.25, targetHeight: 1.15, collide: true },
  { url: '/models/worlds/urban_base/roads/road-straight-barrier.glb', x: -8.0, z: 12.0, rotY: Math.PI / 2, targetHeight: 1.15, collide: true },
  { url: '/models/worlds/urban_base/roads/road-straight-barrier.glb', x: 8.5, z: 12.5, rotY: Math.PI / 2, targetHeight: 1.15, collide: true },
  // Street lamps
  { url: '/models/worlds/urban_base/roads/light-curved-cross.glb', x: -9.5, z: 1.5, rotY: 0, targetHeight: 5.2, collide: false },
  { url: '/models/worlds/urban_base/roads/light-curved-cross.glb', x: 9.5, z: 1.5, rotY: Math.PI, targetHeight: 5.2, collide: false },
];

const FOREST_PLACEMENTS: PlacementDef[] = [
  // Dense natural ring around combat clearing + tactical rocks
  { url: '/models/worlds/combat_forest/Pine.glb', x: -13, z: 14, rotY: 0.2, targetHeight: 9.5, collide: true, colliderShrink: 0.68 },
  { url: '/models/worlds/combat_forest/Tree.glb', x: -6, z: 17, rotY: 1.1, targetHeight: 8.0, collide: true, colliderShrink: 0.68 },
  { url: '/models/worlds/combat_forest/TwistedTree.glb', x: 5, z: 16.5, rotY: -0.5, targetHeight: 8.5, collide: true, colliderShrink: 0.68 },
  { url: '/models/worlds/combat_forest/Pine.glb', x: 14, z: 13, rotY: 0.9, targetHeight: 9.8, collide: true, colliderShrink: 0.68 },
  { url: '/models/worlds/combat_forest/DeadTree.glb', x: -16, z: 4, rotY: 0.4, targetHeight: 7.4, collide: true, colliderShrink: 0.65 },
  { url: '/models/worlds/combat_forest/Tree.glb', x: 16, z: 3, rotY: -0.7, targetHeight: 8.2, collide: true, colliderShrink: 0.68 },
  { url: '/models/worlds/combat_forest/Pine.glb', x: -15, z: -9, rotY: 1.8, targetHeight: 9.2, collide: true, colliderShrink: 0.68 },
  { url: '/models/worlds/combat_forest/Tree.glb', x: 15, z: -10, rotY: 2.3, targetHeight: 8.4, collide: true, colliderShrink: 0.68 },
  { url: '/models/worlds/combat_forest/TwistedTree.glb', x: -6, z: -16, rotY: 0.5, targetHeight: 8.6, collide: true, colliderShrink: 0.68 },
  { url: '/models/worlds/combat_forest/Pine.glb', x: 6, z: -16.5, rotY: -1.2, targetHeight: 9.6, collide: true, colliderShrink: 0.68 },
  { url: '/models/worlds/combat_forest/DeadTree.glb', x: 0, z: 19.5, rotY: 0.2, targetHeight: 7.8, collide: true, colliderShrink: 0.65 },
  // Mid-field cover rocks & bushes
  { url: '/models/worlds/combat_forest/RockMedium.glb', x: -4.8, z: 5.5, rotY: 0.4, targetHeight: 1.45, collide: true },
  { url: '/models/worlds/combat_forest/RockMedium.glb', x: 5.4, z: 6.8, rotY: 1.8, targetHeight: 1.55, collide: true },
  { url: '/models/worlds/combat_forest/RockMedium.glb', x: -10.5, z: 9.0, rotY: 2.6, targetHeight: 1.9, collide: true },
  { url: '/models/worlds/combat_forest/RockMedium.glb', x: 10.5, z: 0.0, rotY: 0.8, targetHeight: 1.75, collide: true },
  { url: '/models/worlds/combat_forest/Bush.glb', x: -3.2, z: 6.2, rotY: 0.2, targetHeight: 1.0, collide: false },
  { url: '/models/worlds/combat_forest/Bush.glb', x: 3.9, z: 7.5, rotY: 1.4, targetHeight: 1.05, collide: false },
  { url: '/models/worlds/combat_forest/Bush.glb', x: -9.0, z: -3.5, rotY: 0.9, targetHeight: 1.2, collide: false },
  { url: '/models/worlds/combat_forest/Bush.glb', x: 9.2, z: -4.0, rotY: 2.1, targetHeight: 1.1, collide: false },
];

const RUINS_PLACEMENTS: PlacementDef[] = [
  // Real Valle Morta heavy military assets arranged with tactical cover corridors
  { url: '/models/worlds/ruins_valley/tank_wreck.glb', x: -6.2, z: 4.8, rotY: 0.65, targetHeight: 2.65, collide: true, colliderShrink: 0.14 },
  { url: '/models/worlds/ruins_valley/tank.glb', x: 9.2, z: 12.2, rotY: -2.4, targetHeight: 2.75, collide: true, colliderShrink: 0.12 },
  { url: '/models/worlds/ruins_valley/heli.glb', x: -11.5, z: 14.5, rotY: 0.55, targetHeight: 3.9, collide: true, colliderShrink: 0.25 },
  { url: '/models/worlds/ruins_valley/tank_wreck.glb', x: 8.5, z: -7.5, rotY: -1.1, targetHeight: 2.65, collide: true, colliderShrink: 0.14 },
];

export class WorldManager {
  private readonly gltfLoader = new GLTFLoader();
  private ktx2Loader: KTX2Loader | null = null;
  private isMobile = false;
  private readonly texLoader = new THREE.TextureLoader();
  private readonly glbCache = new Map<string, THREE.Group>();
  private readonly texCache = new Map<string, THREE.Texture>();
  private activeWorldId: WorldId = 'training_arena';
  private activeGroup: THREE.Group | null = null;

  constructor() {
    this.gltfLoader.setMeshoptDecoder(MeshoptDecoder);
  }

  public setRenderer(renderer: THREE.WebGLRenderer): void {
    if (this.ktx2Loader) return;
    try {
      const ktx = new KTX2Loader();
      ktx.setTranscoderPath('/basis/');
      ktx.detectSupport(renderer);
      this.gltfLoader.setKTX2Loader(ktx);
      this.ktx2Loader = ktx;
    } catch {
      // Fallback gracefully if WebGL compressed texture probing fails
    }
  }

  public setMobile(isMobile: boolean): void {
    this.isMobile = isMobile;
  }

  public get currentWorldId(): WorldId {
    return this.activeWorldId;
  }

  private async loadGlbPrototype(url: string): Promise<THREE.Group> {
    const cached = this.glbCache.get(url);
    if (cached) return cached;
    const gltf = await this.gltfLoader.loadAsync(url);
    const root = gltf.scene;
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    this.glbCache.set(url, root);
    return root;
  }

  private async loadTilingTexture(url: string, repeat: number, maxAnisotropy: number, isColor: boolean): Promise<THREE.Texture | null> {
    const key = `${url}:${repeat}`;
    const cached = this.texCache.get(key);
    if (cached) return cached;
    try {
      const tex = await this.texLoader.loadAsync(url);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeat, repeat);
      tex.anisotropy = Math.min(8, maxAnisotropy);
      if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
      this.texCache.set(key, tex);
      return tex;
    } catch {
      return null;
    }
  }

  public clearGroup(group: THREE.Group): void {
    group.userData.abandonedCityToken = '';
    const toRemove = [...group.children];
    for (const child of toRemove) {
      child.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && m.userData.proceduralWorldProp) {
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
          else m.material?.dispose();
        }
      });
      group.remove(child);
    }
  }

  /**
   * Builds the requested world inside `targetGroup`.
   * Returns accurate AABB colliders and valid enemy spawn points.
   */
  public async loadWorld(
    id: WorldId,
    targetGroup: THREE.Group,
    maxAnisotropy: number,
  ): Promise<LoadedWorldResult> {
    this.clearGroup(targetGroup);
    this.activeGroup = targetGroup;
    this.activeWorldId = id;
    const spec = WORLD_CATALOG[id];

    // Default training_arena uses the existing procedural arena in ShooterSceneManager
    if (id === 'training_arena') {
      return {
        spec,
        colliders: [],
        spawnPoints: spec.spawnPoints.map((p) => new THREE.Vector3(p.x, 0, p.z)),
      };
    }

    // Mission 1: Abandoned City — real imported GLB/OBJ/FBX assets, PBR, LOD, instancing & mountains
    if (id === 'abandoned_city') {
      const ac = await buildAbandonedCityLevel(targetGroup, maxAnisotropy, this.isMobile, {
        loadGlbPrototype: (u) => this.loadGlbPrototype(u),
        loadTilingTexture: (u, r, a, c) => this.loadTilingTexture(u, r, a, c),
        glbCache: this.glbCache,
      });
      return {
        spec,
        colliders: ac.colliders,
        spawnPoints: spec.spawnPoints.map((p) => new THREE.Vector3(p.x, 0, p.z)),
        elevatedSurfaces: ac.elevatedSurfaces,
        coverHints: ac.coverHints,
        barrels: ac.barrels,
        barrelPrototype: ac.barrelPrototype ?? null,
        enemies: ac.enemies,
        loadReport: ac.loadReport,
      };
    }

    // Unified Battlefield Level combining Ruin-1.obj, building-a.fbx, tanks, heli, vehicles, crates & overlooks!
    if (id === 'battlefield') {
      const bf = await buildBattlefieldLevel(targetGroup, spec.arenaRadius, maxAnisotropy, {
        loadGlbPrototype: (u) => this.loadGlbPrototype(u),
        loadTilingTexture: (u, r, a, c) => this.loadTilingTexture(u, r, a, c),
        glbCache: this.glbCache,
      });
      return {
        spec,
        colliders: bf.colliders,
        spawnPoints: spec.spawnPoints.map((p) => new THREE.Vector3(p.x, 0, p.z)),
        elevatedSurfaces: bf.elevatedSurfaces,
        coverHints: bf.coverHints,
        barrels: bf.barrels,
        enemies: bf.enemies,
      };
    }

    const colliders: THREE.Box3[] = [];

    // 1. Textured Ground Plane (real PBR textures from the ZIPs!)
    const colUrl =
      id === 'urban_base'
        ? '/models/worlds/urban_base/tex/asphalt_col.jpg'
        : id === 'combat_forest'
          ? '/models/worlds/combat_forest/tex/grass_col.jpg'
          : '/models/worlds/ruins_valley/tex/gravel_col.jpg';
    const nrmUrl =
      id === 'urban_base'
        ? '/models/worlds/urban_base/tex/asphalt_nrm.jpg'
        : id === 'combat_forest'
          ? '/models/worlds/combat_forest/tex/grass_nrm.jpg'
          : '/models/worlds/ruins_valley/tex/rubble_nrm.jpg';

    const [colTex, nrmTex] = await Promise.all([
      this.loadTilingTexture(colUrl, 18, maxAnisotropy, true),
      this.loadTilingTexture(nrmUrl, 18, maxAnisotropy, false),
    ]);

    const groundGeo = new THREE.CircleGeometry(spec.arenaRadius + 4.5, 48);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      color: colTex ? 0xffffff : id === 'combat_forest' ? 0x2f4b2f : id === 'ruins_valley' ? 0x5c5042 : 0x2e343d,
      map: colTex ?? undefined,
      normalMap: nrmTex ?? undefined,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: id === 'urban_base' ? 0.86 : 0.96,
      metalness: 0.04,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.receiveShadow = true;
    groundMesh.position.y = -0.005;
    groundMesh.userData.proceduralWorldProp = true;
    targetGroup.add(groundMesh);

    // Subtle perimeter tactical ring so player can see arena limits clearly
    const rimGeo = new THREE.TorusGeometry(spec.arenaRadius, 0.22, 10, 64);
    rimGeo.rotateX(Math.PI / 2);
    const rimMat = new THREE.MeshStandardMaterial({
      color: id === 'combat_forest' ? 0x2a452e : id === 'ruins_valley' ? 0x5a4632 : 0x4b5563,
      roughness: 0.9,
      metalness: 0.15,
    });
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    rimMesh.position.y = 0.08;
    rimMesh.receiveShadow = true;
    rimMesh.userData.proceduralWorldProp = true;
    targetGroup.add(rimMesh);

    // Extra concrete tactical walls for ruins_valley (using real extracted concrete texture)
    if (id === 'ruins_valley') {
      const concreteTex = await this.loadTilingTexture(
        '/models/worlds/ruins_valley/tex/concrete_old_col.jpg',
        2,
        maxAnisotropy,
        true,
      );
      const wallPositions: Array<[number, number, number, number, number]> = [
        [3.6, 4.8, 3.4, 1.35, 0.55],
        [-2.8, 11.2, 4.2, 1.5, 0.6],
        [10.2, 2.2, 0.6, 1.4, 3.8],
        [-10.8, -4.5, 3.6, 1.6, 0.65],
      ];
      for (const [wx, wz, ww, wh, wd] of wallPositions) {
        const wGeo = new THREE.BoxGeometry(ww, wh, wd);
        const wMat = new THREE.MeshStandardMaterial({
          map: concreteTex ?? undefined,
          color: concreteTex ? 0xd9cfc0 : 0x6b6359,
          roughness: 0.92,
          metalness: 0.06,
        });
        const wMesh = new THREE.Mesh(wGeo, wMat);
        wMesh.position.set(wx, wh / 2, wz);
        wMesh.castShadow = true;
        wMesh.receiveShadow = true;
        wMesh.userData.proceduralWorldProp = true;
        targetGroup.add(wMesh);
        wMesh.updateMatrixWorld(true);
        colliders.push(new THREE.Box3().setFromObject(wMesh));
      }
    }

    // 2. Lazy-load unique GLB prototypes in parallel
    const placements =
      id === 'urban_base'
        ? URBAN_PLACEMENTS
        : id === 'combat_forest'
          ? FOREST_PLACEMENTS
          : RUINS_PLACEMENTS;

    const uniqueUrls = Array.from(new Set(placements.map((p) => p.url)));
    await Promise.allSettled(uniqueUrls.map((u) => this.loadGlbPrototype(u)));

    // 3. Place real models flush on y = 0 with accurate AABB colliders
    for (const def of placements) {
      const proto = this.glbCache.get(def.url);
      if (!proto) continue;
      const inst = proto.clone(true);
      inst.updateMatrixWorld(true);

      // Compute full box AND solid ground-contact box (skips spinning rotor discs like heli TailDisc/RotorDisc!)
      const rawBox = new THREE.Box3().setFromObject(inst);
      const isHeli = /heli\.glb$/i.test(def.url);
      let groundMinY = rawBox.min.y;
      if (isHeli) {
        let solidMin = Infinity;
        const tmpBox = new THREE.Box3();
        inst.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          if (/disc|blade|rotor/i.test(m.name)) return;
          tmpBox.setFromObject(m);
          if (tmpBox.min.y < solidMin) solidMin = tmpBox.min.y;
        });
        if (Number.isFinite(solidMin)) groundMinY = solidMin;
      }

      const sz = new THREE.Vector3();
      const ctr = new THREE.Vector3();
      rawBox.getSize(sz);
      rawBox.getCenter(ctr);

      const s = def.targetHeight / Math.max(0.01, rawBox.max.y - groundMinY);
      inst.scale.setScalar(s);

      // Wrap in pivot so rotation applies around model center cleanly
      const pivot = new THREE.Group();
      pivot.position.set(def.x, 0, def.z);
      pivot.rotation.y = def.rotY;
      inst.position.set(-ctr.x * s, -groundMinY * s, -ctr.z * s);
      pivot.add(inst);
      targetGroup.add(pivot);
      pivot.updateMatrixWorld(true);

      if (def.collide) {
        const worldBox = new THREE.Box3().setFromObject(pivot);
        if (isHeli) {
          worldBox.min.y = 0;
        }
        if (def.colliderShrink && def.colliderShrink > 0) {
          const bSize = new THREE.Vector3();
          const bCenter = new THREE.Vector3();
          worldBox.getSize(bSize);
          worldBox.getCenter(bCenter);
          const halfX = (bSize.x * (1 - def.colliderShrink)) / 2;
          const halfZ = (bSize.z * (1 - def.colliderShrink)) / 2;
          worldBox.min.x = bCenter.x - halfX;
          worldBox.max.x = bCenter.x + halfX;
          worldBox.min.z = bCenter.z - halfZ;
          worldBox.max.z = bCenter.z + halfZ;
        }
        colliders.push(worldBox);
      }
    }

    return {
      spec,
      colliders,
      spawnPoints: spec.spawnPoints.map((p) => new THREE.Vector3(p.x, 0, p.z)),
    };
  }

  public dispose(): void {
    if (this.activeGroup) this.clearGroup(this.activeGroup);
    this.ktx2Loader?.dispose();
    this.ktx2Loader = null;
    this.texCache.forEach((t) => t.dispose());
    this.texCache.clear();
    this.glbCache.clear();
  }
}
