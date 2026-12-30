import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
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

export interface BattlefieldBuildResult {
  colliders: THREE.Box3[];
  elevatedSurfaces: ElevatedSurface[];
  coverHints: MissionCoverHint[];
  barrels: DestructibleBarrelDef[];
  enemies: SectorEnemyDef[];
  stats: {
    loadedModels: number;
    instancedRubble: number;
    dustMotes: number;
    elevatedPlatforms: number;
  };
}

interface BattlefieldPlacement {
  url: string;
  x: number;
  z: number;
  rotY: number;
  targetHeight: number;
  collide?: boolean;
  colliderShrink?: number;
  skinKind?: 'crate' | 'barrel' | 'vehicle_olive' | 'vehicle_sand' | 'tire' | 'fence' | 'rock' | 'concrete';
}

const BATTLEFIELD_PLACEMENTS: BattlefieldPlacement[] = [
  // --- Buildings & Ruins framing West/East/North sides of the Wide Main Road ---
  { url: '/models/worlds/urban_base/modular/building-sample-tower-c.glb', x: 0.0, z: 24.5, rotY: Math.PI, targetHeight: 12.2, collide: true },
  { url: '/models/worlds/urban_base/modular/building-sample-tower-a.glb', x: -17.5, z: 18.0, rotY: 0.25, targetHeight: 10.6, collide: true },
  { url: '/models/worlds/urban_base/modular/building-sample-tower-b.glb', x: 17.5, z: 18.5, rotY: -0.3, targetHeight: 10.8, collide: true },
  { url: '/models/worlds/urban_base/modular/building-sample-house-a.glb', x: 16.5, z: 4.5, rotY: -Math.PI / 2, targetHeight: 6.4, collide: true },
  { url: '/models/worlds/urban_base/modular/building-sample-house-b.glb', x: -16.8, z: -12.0, rotY: Math.PI / 2, targetHeight: 6.2, collide: true },
  { url: '/models/worlds/battlefield/modular/building-corner-window.glb', x: 13.5, z: -12.5, rotY: -Math.PI / 2, targetHeight: 5.6, collide: true },
  { url: '/models/worlds/urban_base/suburban/building-type-d.glb', x: 0.0, z: -25.0, rotY: 0, targetHeight: 5.8, collide: true },

  // --- Destroyed Heavy Military Convoy (real Valle Morta + tactical vehicles) ---
  { url: '/models/worlds/ruins_valley/tank_wreck.glb', x: -2.4, z: 3.6, rotY: 0.58, targetHeight: 2.55, collide: true, colliderShrink: 0.14 },
  { url: '/models/worlds/ruins_valley/tank.glb', x: 8.6, z: 15.2, rotY: -2.42, targetHeight: 2.65, collide: true, colliderShrink: 0.14 },
  { url: '/models/worlds/ruins_valley/heli.glb', x: -12.2, z: 18.8, rotY: 0.72, targetHeight: 3.7, collide: true, colliderShrink: 0.24 },
  { url: '/models/worlds/battlefield/vehicles/truck.glb', x: 3.8, z: -5.2, rotY: 0.22, targetHeight: 2.25, collide: true, skinKind: 'vehicle_olive', colliderShrink: 0.1 },
  { url: '/models/worlds/battlefield/vehicles/truck-flat.glb', x: -4.2, z: 13.8, rotY: -0.35, targetHeight: 2.15, collide: true, skinKind: 'vehicle_sand', colliderShrink: 0.1 },
  { url: '/models/worlds/battlefield/vehicles/suv.glb', x: 9.8, z: -2.2, rotY: -1.15, targetHeight: 1.78, collide: true, skinKind: 'vehicle_sand', colliderShrink: 0.08 },
  { url: '/models/worlds/battlefield/vehicles/debris-tire.glb', x: -0.2, z: 5.4, rotY: 0.6, targetHeight: 0.62, collide: false, skinKind: 'tire' },
  { url: '/models/worlds/battlefield/vehicles/debris-tire.glb', x: 5.4, z: -3.8, rotY: 1.9, targetHeight: 0.6, collide: false, skinKind: 'tire' },

  // --- Vaultable Low Concrete & Construction Barriers along Main Road ---
  { url: '/models/worlds/battlefield/roads/construction-barrier.glb', x: -2.8, z: -9.5, rotY: 0.06, targetHeight: 1.08, collide: true },
  { url: '/models/worlds/battlefield/roads/construction-barrier.glb', x: 2.6, z: -10.8, rotY: -0.08, targetHeight: 1.08, collide: true },
  { url: '/models/worlds/urban_base/roads/road-straight-barrier.glb', x: -4.6, z: -1.5, rotY: 0.18, targetHeight: 1.12, collide: true },
  { url: '/models/worlds/urban_base/roads/road-straight-barrier.glb', x: 4.4, z: 5.8, rotY: -0.18, targetHeight: 1.12, collide: true },
  { url: '/models/worlds/battlefield/roads/road-straight-barrier-half.glb', x: 0.5, z: 9.8, rotY: 0.04, targetHeight: 1.06, collide: true },
  { url: '/models/worlds/battlefield/roads/bridge-pillar.glb', x: -8.6, z: 12.2, rotY: 0, targetHeight: 4.4, collide: true },
  { url: '/models/worlds/battlefield/roads/bridge-pillar.glb', x: 8.6, z: 7.4, rotY: 0, targetHeight: 4.4, collide: true },

  // --- Wooden Supply Crates, Barrels & Fortified Fences (Flanking Corridors!) ---
  { url: '/models/worlds/battlefield/survival/crate-large.glb', x: -7.2, z: -6.8, rotY: 0.3, targetHeight: 1.16, collide: true, skinKind: 'crate' },
  { url: '/models/worlds/battlefield/survival/crate.glb', x: -6.2, z: -6.1, rotY: -0.15, targetHeight: 0.85, collide: true, skinKind: 'crate' },
  { url: '/models/worlds/battlefield/survival/crate-large.glb', x: 6.9, z: 1.8, rotY: -0.25, targetHeight: 1.16, collide: true, skinKind: 'crate' },
  { url: '/models/worlds/battlefield/survival/crate-open.glb', x: 7.9, z: 2.3, rotY: 0.5, targetHeight: 0.88, collide: false, skinKind: 'crate' },
  { url: '/models/worlds/battlefield/survival/crate-large.glb', x: 2.2, z: 15.8, rotY: 0.12, targetHeight: 1.18, collide: true, skinKind: 'crate' },
  { url: '/models/worlds/battlefield/survival/barrel.glb', x: -7.5, z: 2.0, rotY: 0, targetHeight: 1.02, collide: true, skinKind: 'barrel' },
  { url: '/models/worlds/battlefield/survival/barrel-open.glb', x: 7.4, z: -5.8, rotY: 0.9, targetHeight: 1.0, collide: true, skinKind: 'barrel' },
  { url: '/models/worlds/battlefield/survival/fence-fortified.glb', x: -11.4, z: -6.5, rotY: Math.PI / 2, targetHeight: 1.9, collide: true, skinKind: 'fence' },
  { url: '/models/worlds/battlefield/survival/fence-fortified.glb', x: 12.0, z: -6.2, rotY: Math.PI / 2, targetHeight: 1.9, collide: true, skinKind: 'fence' },

  // --- Desert Rocks, Dry Trees & Perimeter Shrubs ---
  { url: '/models/worlds/battlefield/survival/rock-sand-a.glb', x: -12.5, z: 2.8, rotY: 0.4, targetHeight: 1.4, collide: true, skinKind: 'rock' },
  { url: '/models/worlds/battlefield/survival/rock-sand-b.glb', x: 13.0, z: 14.5, rotY: 1.2, targetHeight: 1.55, collide: true, skinKind: 'rock' },
  { url: '/models/worlds/combat_forest/DeadTree.glb', x: -19.5, z: 3.0, rotY: 0.4, targetHeight: 7.2, collide: false },
  { url: '/models/worlds/combat_forest/DeadTree.glb', x: 19.2, z: -1.5, rotY: 1.8, targetHeight: 7.0, collide: false },
  { url: '/models/worlds/combat_forest/Bush.glb', x: -10.8, z: -10.8, rotY: 0.3, targetHeight: 0.95, collide: false },
  { url: '/models/worlds/combat_forest/Bush.glb', x: 10.6, z: 10.2, rotY: 1.7, targetHeight: 1.0, collide: false },

  // --- Street Lamps along Main Highway ---
  { url: '/models/worlds/urban_base/roads/light-curved-cross.glb', x: -6.8, z: -2.0, rotY: 0, targetHeight: 5.2, collide: false },
  { url: '/models/worlds/urban_base/roads/light-curved-cross.glb', x: 6.8, z: 9.0, rotY: Math.PI, targetHeight: 5.2, collide: false },
];

export const BATTLEFIELD_COVER_HINTS: MissionCoverHint[] = [
  { x: -2.8, z: -9.5, normalX: 0, normalZ: -1, width: 2.8, height: 1.08, kind: 'sandbag' },
  { x: 2.6, z: -10.8, normalX: 0, normalZ: -1, width: 2.6, height: 1.08, kind: 'sandbag' },
  { x: -4.6, z: -1.5, normalX: 0, normalZ: -1, width: 2.9, height: 1.12, kind: 'barrier' },
  { x: 4.4, z: 5.8, normalX: 0, normalZ: -1, width: 2.9, height: 1.12, kind: 'barrier' },
  { x: 0.5, z: 9.8, normalX: 0, normalZ: -1, width: 2.8, height: 1.06, kind: 'barrier' },
];

export const BATTLEFIELD_BARRELS: DestructibleBarrelDef[] = [
  { x: -1.2, z: 5.6 },
  { x: 5.8, z: 13.0 },
  { x: -5.6, z: 12.2 },
  { x: 6.4, z: -3.2 },
];

export const BATTLEFIELD_ENEMIES: SectorEnemyDef[] = [
  { archetype: 'swat', role: 'armed', x: -4.8, z: 8.6, tactic: 'cover' },
  { archetype: 'swat', role: 'armed', x: 5.2, z: 9.2, tactic: 'suppress' },
  { archetype: 'female_scifi', role: 'armed', x: 9.5, z: 12.0, tactic: 'flank' },
  { archetype: 'sniper', role: 'armed', x: 10.5, z: 12.8, tactic: 'cover' },
  { archetype: 'riot', role: 'melee', x: 0.4, z: 6.6, tactic: 'rush' },
  { archetype: 'space_marine', role: 'armed', x: -6.8, z: 16.5, tactic: 'suppress' },
];

function applyMilitarySkin(
  root: THREE.Object3D,
  kind: BattlefieldPlacement['skinKind'],
  textures: {
    crate?: THREE.Texture | null;
    concrete?: THREE.Texture | null;
    wood?: THREE.Texture | null;
    rubble?: THREE.Texture | null;
  },
): void {
  if (!kind) return;
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if (kind === 'crate') {
      m.material = new THREE.MeshStandardMaterial({
        map: textures.crate ?? undefined,
        color: textures.crate ? 0xd8c9a8 : 0x7a6544,
        roughness: 0.88,
        metalness: 0.06,
      });
    } else if (kind === 'barrel') {
      m.material = new THREE.MeshStandardMaterial({
        color: 0x3b4240,
        roughness: 0.56,
        metalness: 0.68,
      });
    } else if (kind === 'vehicle_olive') {
      m.material = new THREE.MeshStandardMaterial({
        color: 0x4b533e,
        roughness: 0.72,
        metalness: 0.28,
      });
    } else if (kind === 'vehicle_sand') {
      m.material = new THREE.MeshStandardMaterial({
        color: 0x8f7d5d,
        roughness: 0.76,
        metalness: 0.22,
      });
    } else if (kind === 'tire') {
      m.material = new THREE.MeshStandardMaterial({
        color: 0x202226,
        roughness: 0.94,
        metalness: 0.05,
      });
    } else if (kind === 'fence') {
      m.material = new THREE.MeshStandardMaterial({
        map: textures.wood ?? undefined,
        color: textures.wood ? 0xb59b78 : 0x6e5c45,
        roughness: 0.9,
        metalness: 0.05,
      });
    } else if (kind === 'rock') {
      m.material = new THREE.MeshStandardMaterial({
        map: textures.rubble ?? undefined,
        color: textures.rubble ? 0xcab695 : 0x8a795f,
        roughness: 0.96,
        metalness: 0.02,
      });
    } else if (kind === 'concrete') {
      m.material = new THREE.MeshStandardMaterial({
        map: textures.concrete ?? undefined,
        color: textures.concrete ? 0xc9beab : 0x736c61,
        roughness: 0.92,
        metalness: 0.05,
      });
    }
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = true;
  });
}

export async function buildBattlefieldLevel(
  targetGroup: THREE.Group,
  arenaRadius: number,
  maxAnisotropy: number,
  deps: {
    loadGlbPrototype: (url: string) => Promise<THREE.Group>;
    loadTilingTexture: (url: string, repeat: number, aniso: number, isColor: boolean) => Promise<THREE.Texture | null>;
    glbCache: Map<string, THREE.Group>;
  },
): Promise<BattlefieldBuildResult> {
  const colliders: THREE.Box3[] = [];
  const elevatedSurfaces: ElevatedSurface[] = [];
  let loadedModels = 0;

  // 1) Load PBR ground, asphalt highway, concrete, crate, wood, and rubble textures in parallel
  const [
    gravelCol,
    rubbleNrm,
    asphaltCol,
    asphaltNrm,
    concreteTex,
    barricadeCol,
    barricadeNrm,
    barricadeRough,
    crateTex,
    woodTex,
    rubbleTex,
  ] = await Promise.all([
    deps.loadTilingTexture('/models/worlds/ruins_valley/tex/gravel_col.jpg', 20, maxAnisotropy, true),
    deps.loadTilingTexture('/models/worlds/ruins_valley/tex/rubble_nrm.jpg', 20, maxAnisotropy, false),
    deps.loadTilingTexture('/models/worlds/urban_base/tex/asphalt_col.jpg', 3, maxAnisotropy, true),
    deps.loadTilingTexture('/models/worlds/urban_base/tex/asphalt_nrm.jpg', 3, maxAnisotropy, false),
    deps.loadTilingTexture('/models/worlds/ruins_valley/tex/concrete_old_col.jpg', 2, maxAnisotropy, true),
    deps.loadTilingTexture('/models/worlds/battlefield/barricade_tex/albedo.jpg', 2, maxAnisotropy, true),
    deps.loadTilingTexture('/models/worlds/battlefield/barricade_tex/normal.jpg', 2, maxAnisotropy, false),
    deps.loadTilingTexture('/models/worlds/battlefield/barricade_tex/roughness.jpg', 2, maxAnisotropy, false),
    deps.loadTilingTexture('/models/worlds/battlefield/ruin/crate.jpg', 1, maxAnisotropy, true),
    deps.loadTilingTexture('/models/worlds/battlefield/ruin/wood_rotten_0003_01_preview.jpg', 1, maxAnisotropy, true),
    deps.loadTilingTexture('/models/worlds/ruins_valley/tex/rubble_col.jpg', 2, maxAnisotropy, true),
  ]);

  if (asphaltCol) asphaltCol.repeat.set(2, 12);
  if (asphaltNrm) asphaltNrm.repeat.set(2, 12);

  // 2) Desert gravel base terrain
  const groundGeo = new THREE.CircleGeometry(arenaRadius + 6, 48);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMesh = new THREE.Mesh(
    groundGeo,
    new THREE.MeshStandardMaterial({
      map: gravelCol ?? undefined,
      normalMap: rubbleNrm ?? undefined,
      normalScale: new THREE.Vector2(0.8, 0.8),
      color: gravelCol ? 0xd8c3a3 : 0x7b6a52,
      roughness: 0.96,
      metalness: 0.03,
    }),
  );
  groundMesh.receiveShadow = true;
  groundMesh.position.y = -0.008;
  groundMesh.userData.proceduralWorldProp = true;
  targetGroup.add(groundMesh);

  // 3) Wide Central Asphalt Highway + weathered yellow dashed center stripes
  const roadGeo = new THREE.PlaneGeometry(11.4, 54);
  roadGeo.rotateX(-Math.PI / 2);
  const roadMesh = new THREE.Mesh(
    roadGeo,
    new THREE.MeshStandardMaterial({
      map: asphaltCol ?? undefined,
      normalMap: asphaltNrm ?? undefined,
      normalScale: new THREE.Vector2(0.7, 0.7),
      color: asphaltCol ? 0x99958d : 0x3b3d42,
      roughness: 0.88,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  roadMesh.receiveShadow = true;
  roadMesh.position.set(0, 0.004, 0);
  roadMesh.userData.proceduralWorldProp = true;
  targetGroup.add(roadMesh);

  // Dashed lane markings via InstancedMesh (1 draw call!)
  const stripeGeo = new THREE.PlaneGeometry(0.28, 2.2);
  stripeGeo.rotateX(-Math.PI / 2);
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xc8a44d, transparent: true, opacity: 0.72, depthWrite: false });
  const stripeCount = 10;
  const stripeInst = new THREE.InstancedMesh(stripeGeo, stripeMat, stripeCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < stripeCount; i++) {
    dummy.position.set(0, 0.012, -22 + i * 4.9);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    stripeInst.setMatrixAt(i, dummy.matrix);
  }
  stripeInst.instanceMatrix.needsUpdate = true;
  stripeInst.userData.proceduralWorldProp = true;
  targetGroup.add(stripeInst);

  // 4) Walkable Elevated Sniper Overlooks with Smooth Ramps (West & East high ground!)
  const platformMat = new THREE.MeshStandardMaterial({
    map: barricadeCol ?? concreteTex ?? undefined,
    normalMap: barricadeNrm ?? undefined,
    roughnessMap: barricadeRough ?? undefined,
    normalScale: new THREE.Vector2(0.85, 0.85),
    color: barricadeCol ? 0xd6cab8 : concreteTex ? 0xc2b7a3 : 0x6f675b,
    roughness: barricadeRough ? 1.0 : 0.9,
    metalness: 0.08,
  });
  const addOverlook = (cx: number, cz: number, w: number, d: number, h: number, rampDir: 'z-' | 'z+') => {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), platformMat);
    deck.position.set(cx, h / 2, cz);
    deck.castShadow = true;
    deck.receiveShadow = true;
    deck.userData.proceduralWorldProp = true;
    targetGroup.add(deck);

    // Low concrete parapet facing the highway for sniper cover (still lets player aim & shoot over!)
    const wallSide = cx < 0 ? w / 2 - 0.16 : -(w / 2 - 0.16);
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.92, d * 0.92), platformMat);
    parapet.position.set(cx + wallSide, h + 0.46, cz);
    parapet.castShadow = true;
    parapet.receiveShadow = true;
    parapet.userData.proceduralWorldProp = true;
    targetGroup.add(parapet);

    elevatedSurfaces.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      topY: h,
    });

    // Smooth walkable sloped ramp
    const rampLen = 4.6;
    const rampSign = rampDir === 'z-' ? -1 : 1;
    const rampCenterZ = cz + rampSign * (d / 2 + rampLen / 2);
    const slopeAngle = Math.atan2(h, rampLen);
    const rampGeo = new THREE.BoxGeometry(w * 0.72, 0.25, Math.hypot(rampLen, h));
    const rampMesh = new THREE.Mesh(rampGeo, platformMat);
    rampMesh.position.set(cx, h / 2 - 0.08, rampCenterZ);
    rampMesh.rotation.x = rampDir === 'z-' ? -slopeAngle : slopeAngle;
    rampMesh.castShadow = true;
    rampMesh.receiveShadow = true;
    rampMesh.userData.proceduralWorldProp = true;
    targetGroup.add(rampMesh);

    elevatedSurfaces.push({
      minX: cx - w * 0.36,
      maxX: cx + w * 0.36,
      minZ: Math.min(cz + rampSign * (d / 2), cz + rampSign * (d / 2 + rampLen)),
      maxZ: Math.max(cz + rampSign * (d / 2), cz + rampSign * (d / 2 + rampLen)),
      topY: h,
      ramp: {
        fromZ: cz + rampSign * (d / 2 + rampLen),
        toZ: cz + rampSign * (d / 2),
        fromY: 0,
        toY: h,
      },
    });
  };
  addOverlook(-11.2, -2.5, 4.4, 5.2, 2.0, 'z-');
  addOverlook(10.8, 12.2, 4.4, 5.2, 2.0, 'z-');

  // 5) Load ALL real GLB prototypes in parallel (shared cache = zero duplicates!)
  const uniqueUrls = Array.from(new Set(BATTLEFIELD_PLACEMENTS.map((p) => p.url)));
  await Promise.allSettled(uniqueUrls.map((u) => deps.loadGlbPrototype(u)));

  const skinTex = { crate: crateTex, concrete: concreteTex, wood: woodTex, rubble: rubbleTex };
  for (const def of BATTLEFIELD_PLACEMENTS) {
    const proto = deps.glbCache.get(def.url);
    if (!proto) continue;
    loadedModels++;
    const inst = proto.clone(true);
    if (def.skinKind) applyMilitarySkin(inst, def.skinKind, skinTex);
    inst.updateMatrixWorld(true);

    const rawBox = new THREE.Box3().setFromObject(inst);
    const isHeli = /heli\.glb$/i.test(def.url);
    let groundMinY = rawBox.min.y;
    if (isHeli) {
      let solidMin = Infinity;
      const tmpBox = new THREE.Box3();
      inst.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh || /disc|blade|rotor/i.test(m.name)) return;
        tmpBox.setFromObject(m);
        if (tmpBox.min.y < solidMin) solidMin = tmpBox.min.y;
      });
      if (Number.isFinite(solidMin)) groundMinY = solidMin;
    }

    const ctr = new THREE.Vector3();
    rawBox.getCenter(ctr);
    const s = def.targetHeight / Math.max(0.01, rawBox.max.y - groundMinY);
    inst.scale.setScalar(s);

    const pivot = new THREE.Group();
    pivot.position.set(def.x, 0, def.z);
    pivot.rotation.y = def.rotY;
    inst.position.set(-ctr.x * s, -groundMinY * s, -ctr.z * s);
    pivot.add(inst);
    targetGroup.add(pivot);
    pivot.updateMatrixWorld(true);

    if (def.collide) {
      const worldBox = new THREE.Box3().setFromObject(pivot);
      if (isHeli) worldBox.min.y = 0;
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

  // 6) Load NEW Ruin-1.obj + Ruin-web.mtl (with all 6 extracted real JPG textures!)
  try {
    const mtlLoader = new MTLLoader();
    mtlLoader.setResourcePath('/models/worlds/battlefield/ruin/');
    const materials = await mtlLoader.loadAsync('/models/worlds/battlefield/ruin/Ruin-web.mtl');
    materials.preload();

    const objLoader = new OBJLoader();
    objLoader.setMaterials(materials);
    const ruinObj = await objLoader.loadAsync('/models/worlds/battlefield/ruin/Ruin-1.obj');
    ruinObj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
        m.frustumCulled = true;
      }
    });
    const rawBox = new THREE.Box3().setFromObject(ruinObj);
    const ctr = new THREE.Vector3();
    rawBox.getCenter(ctr);
    const ruinH = Math.max(0.01, rawBox.max.y - rawBox.min.y);
    const scale = 8.4 / ruinH;
    ruinObj.scale.setScalar(scale);

    const ruinPivot = new THREE.Group();
    ruinPivot.position.set(-14.6, 0, 8.8);
    ruinPivot.rotation.y = Math.PI * 0.42;
    ruinObj.position.set(-ctr.x * scale, -rawBox.min.y * scale, -ctr.z * scale);
    ruinPivot.add(ruinObj);
    ruinPivot.userData.proceduralWorldProp = true;
    targetGroup.add(ruinPivot);
    ruinPivot.updateMatrixWorld(true);
    colliders.push(new THREE.Box3().setFromObject(ruinPivot));
    loadedModels++;
  } catch {
    // Non-fatal: rest of battlefield remains playable if OBJ fails
  }

  // 7) Load NEW building-a.fbx (with concrete PBR skin fallback for reliable shading!)
  try {
    const fbxLoader = new FBXLoader();
    const fbx = await fbxLoader.loadAsync('/models/worlds/battlefield/building-a.fbx');
    applyMilitarySkin(fbx, 'concrete', skinTex);
    const rawBox = new THREE.Box3().setFromObject(fbx);
    const ctr = new THREE.Vector3();
    rawBox.getCenter(ctr);
    const fh = Math.max(0.01, rawBox.max.y - rawBox.min.y);
    const scale = 7.4 / fh;
    fbx.scale.setScalar(scale);

    const fbxPivot = new THREE.Group();
    fbxPivot.position.set(16.8, 0, -4.5);
    fbxPivot.rotation.y = -Math.PI * 0.5;
    fbx.position.set(-ctr.x * scale, -rawBox.min.y * scale, -ctr.z * scale);
    fbxPivot.add(fbx);
    fbxPivot.userData.proceduralWorldProp = true;
    targetGroup.add(fbxPivot);
    fbxPivot.updateMatrixWorld(true);
    colliders.push(new THREE.Box3().setFromObject(fbxPivot));
    loadedModels++;
  } catch {
    // Non-fatal fallback
  }

  // 8) Instanced concrete rubble stones scattered naturally along shoulders (1 draw call!)
  const rubbleCount = 36;
  const rockGeo = new THREE.DodecahedronGeometry(0.28, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    map: rubbleTex ?? undefined,
    color: rubbleTex ? 0xc2b298 : 0x7a6c5a,
    roughness: 0.96,
    metalness: 0.04,
  });
  const rubbleInst = new THREE.InstancedMesh(rockGeo, rockMat, rubbleCount);
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < rubbleCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const rx = side * (5.6 + rand() * 8.5);
    const rz = -18 + rand() * 38;
    const sy = 0.45 + rand() * 0.7;
    const sxz = 0.65 + rand() * 1.4;
    dummy.position.set(rx, sy * 0.16, rz);
    dummy.rotation.set(rand() * 0.8, rand() * Math.PI * 2, rand() * 0.8);
    dummy.scale.set(sxz, sy, sxz * (0.7 + rand() * 0.5));
    dummy.updateMatrix();
    rubbleInst.setMatrixAt(i, dummy.matrix);
  }
  rubbleInst.instanceMatrix.needsUpdate = true;
  rubbleInst.receiveShadow = true;
  rubbleInst.userData.proceduralWorldProp = true;
  targetGroup.add(rubbleInst);

  // 9) Subtle dry desert atmospheric dust motes (1 draw call!)
  const dustCount = 110;
  const positions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    positions[i * 3] = (rand() - 0.5) * 44;
    positions[i * 3 + 1] = 0.6 + rand() * 6.5;
    positions[i * 3 + 2] = (rand() - 0.5) * 48;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xe6cfa8,
    size: 0.16,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const dustPts = new THREE.Points(dustGeo, dustMat);
  dustPts.userData.proceduralWorldProp = true;
  dustPts.userData.isBattlefieldDust = true;
  targetGroup.add(dustPts);

  return {
    colliders,
    elevatedSurfaces,
    coverHints: BATTLEFIELD_COVER_HINTS,
    barrels: BATTLEFIELD_BARRELS,
    enemies: BATTLEFIELD_ENEMIES,
    stats: {
      loadedModels,
      instancedRubble: rubbleCount,
      dustMotes: dustCount,
      elevatedPlatforms: elevatedSurfaces.length,
    },
  };
}
