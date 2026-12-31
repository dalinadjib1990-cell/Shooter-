/**
 * Lightweight Real 3D Worlds Manager for SHOOTER 3D / ثورة الجزائر
 * Keeps only Level 1 (abandoned_city — المدينة المهجورة) active so the app stays fast & light.
 * Additional levels will be built cleanly one by one.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import {
  buildAbandonedCityLevel,
  type AssetLoadFailure,
  type ElevatedSurface,
} from './abandonedCityLevel';
import type { MissionCoverHint } from './missionSystem';
import type { DestructibleBarrelDef, SectorEnemyDef } from './openWorldSystem';

export type { ElevatedSurface };

export type WorldId = 'abandoned_city';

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

export const WORLD_ORDER: WorldId[] = ['abandoned_city'];

export const WORLD_CATALOG: Record<WorldId, WorldSpec> = {
  abandoned_city: {
    id: 'abandoned_city',
    nameAr: 'المستوى 1: المدينة المهجورة',
    subtitleAr: 'خريطة قتالية منظمة من 3 مناطق: شارع المدخل المحطم، منتصف المدينة، ونقطة التفتيش العسكرية',
    sourceLabelAr: 'أصول حقيقية PBR + LOD',
    previewUrl: '/models/worlds/abandoned_city/tex/road_col.jpg',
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

export class WorldManager {
  private readonly gltfLoader = new GLTFLoader();
  private ktx2Loader: KTX2Loader | null = null;
  private isMobile = false;
  private readonly texLoader = new THREE.TextureLoader();
  private readonly glbCache = new Map<string, THREE.Group>();
  private readonly texCache = new Map<string, THREE.Texture>();
  private activeWorldId: WorldId = 'abandoned_city';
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
        m.castShadow = !this.isMobile;
        m.receiveShadow = !this.isMobile;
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

  public async loadWorld(
    id: WorldId,
    targetGroup: THREE.Group,
    maxAnisotropy: number,
  ): Promise<LoadedWorldResult> {
    this.clearGroup(targetGroup);
    this.activeGroup = targetGroup;
    this.activeWorldId = id;
    const spec = WORLD_CATALOG[id];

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

  public dispose(): void {
    if (this.activeGroup) this.clearGroup(this.activeGroup);
    this.ktx2Loader?.dispose();
    this.ktx2Loader = null;
    this.texCache.forEach((t) => t.dispose());
    this.texCache.clear();
    this.glbCache.clear();
  }
}
