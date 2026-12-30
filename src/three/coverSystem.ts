import * as THREE from 'three';
import type { MissionCoverHint } from './missionSystem';

export interface CoverNode {
  id: string;
  /** Ground anchor point where player crouches safely behind cover */
  position: THREE.Vector3;
  /** Unit normal pointing from obstacle toward player (away from enemy side) */
  normal: THREE.Vector3;
  /** Unit lateral slide vector parallel to cover face */
  tangent: THREE.Vector3;
  /** Safe lateral half-width the player can slide along inside cover */
  halfWidth: number;
  /** Obstacle height in meters (<= 1.48 allows peeking/shooting over top AND vaulting!) */
  height: number;
  /** True when cover height allows shooting over top & parkour vaulting */
  isLowCover: boolean;
  /** World-space peek positions just past the left & right edges */
  leftPeekPos: THREE.Vector3;
  rightPeekPos: THREE.Vector3;
  kind: 'sandbag' | 'wall' | 'barrier' | 'vehicle';
  /** Optional world collider box that this node hugs */
  collider?: THREE.Box3;
}

const _tmpCenter = new THREE.Vector3();
const _tmpSize = new THREE.Vector3();
const _losDir = new THREE.Vector3();
const _losHit = new THREE.Vector3();
const _losRay = new THREE.Ray();

/**
 * Fast zero-allocation line-of-sight check against solid Box3 colliders.
 * Prevents acquiring enemies through walls and prevents snapping into cover through obstacles.
 */
export function hasLineOfSight(
  from: THREE.Vector3,
  to: THREE.Vector3,
  colliders: THREE.Box3[],
  minOccluderHeight = 0.85,
  ignoreBox?: THREE.Box3,
): boolean {
  _losDir.copy(to).sub(from);
  const maxDist = _losDir.length();
  if (maxDist <= 0.2) return true;
  _losDir.multiplyScalar(1 / maxDist);
  _losRay.set(from, _losDir);

  for (let i = 0; i < colliders.length; i++) {
    const box = colliders[i];
    if (box === ignoreBox) continue;
    if (box.max.y < minOccluderHeight) continue;
    const hit = _losRay.intersectBox(box, _losHit);
    if (hit) {
      const d = hit.distanceTo(from);
      if (d > 0.18 && d < maxDist - 0.22) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Generates clean, playable Cover Nodes from:
 *   1) Curated mission cover hints (sandbags, concrete walls, barriers, vehicles)
 *   2) Automatically detected real 3D world colliders (buildings, tanks, rocks, road barriers)
 */
export function buildCoverNodes(
  colliders: THREE.Box3[],
  missionHints: MissionCoverHint[] = [],
): CoverNode[] {
  const nodes: CoverNode[] = [];

  const pushNode = (
    id: string,
    pos: THREE.Vector3,
    normal: THREE.Vector3,
    tangent: THREE.Vector3,
    halfWidth: number,
    height: number,
    kind: CoverNode['kind'],
    collider?: THREE.Box3,
  ) => {
    const tooClose = nodes.some(
      (n) => n.position.distanceTo(pos) < 1.25 && n.normal.dot(normal) > 0.7,
    );
    if (tooClose) return;
    const peekOut = halfWidth + 0.42;
    const leftPeekPos = pos.clone().addScaledVector(tangent, -peekOut);
    const rightPeekPos = pos.clone().addScaledVector(tangent, peekOut);
    nodes.push({
      id,
      position: pos,
      normal,
      tangent,
      halfWidth,
      height,
      isLowCover: height <= 1.48,
      leftPeekPos,
      rightPeekPos,
      kind,
      collider,
    });
  };

  for (let i = 0; i < missionHints.length; i++) {
    const h = missionHints[i];
    const normal = new THREE.Vector3(h.normalX, 0, h.normalZ).normalize();
    const tangent = new THREE.Vector3(-normal.z, 0, normal.x).normalize();
    const hw = Math.max(0.75, h.width * 0.42);
    // Player side cover node
    const frontPos = new THREE.Vector3(h.x, 0, h.z).addScaledVector(normal, 0.76);
    pushNode(`mcover_${i}`, frontPos, normal, tangent, hw, h.height, h.kind);
    // Opposite enemy side cover node so enemies can also shelter behind the exact same barrier!
    const backNormal = normal.clone().negate();
    const backTangent = tangent.clone().negate();
    const backPos = new THREE.Vector3(h.x, 0, h.z).addScaledVector(backNormal, 0.76);
    pushNode(`mcover_${i}_b`, backPos, backNormal, backTangent, hw, h.height, h.kind);
  }

  for (let i = 0; i < colliders.length; i++) {
    const box = colliders[i];
    box.getSize(_tmpSize);
    box.getCenter(_tmpCenter);
    // Skip huge perimeter towers or tiny ground clutter
    if (_tmpSize.x < 1.1 && _tmpSize.z < 1.1) continue;
    if (_tmpSize.x > 12 || _tmpSize.z > 12) continue;
    if (_tmpSize.y < 0.72) continue;

    const kind: CoverNode['kind'] = _tmpSize.y > 1.7 ? 'vehicle' : 'wall';
    const clampedH = Math.min(2.2, _tmpSize.y);
    const pad = 0.62;

    // Generate smart cover nodes on ALL valid faces (front/back & sides if wide enough)
    if (_tmpSize.x >= 1.25) {
      const hwX = Math.max(0.65, Math.min(2.2, _tmpSize.x * 0.42));
      pushNode(
        `acover_${i}_nz`,
        new THREE.Vector3(_tmpCenter.x, 0, box.min.z - pad),
        new THREE.Vector3(0, 0, -1),
        new THREE.Vector3(1, 0, 0),
        hwX,
        clampedH,
        kind,
        box,
      );
      pushNode(
        `acover_${i}_pz`,
        new THREE.Vector3(_tmpCenter.x, 0, box.max.z + pad),
        new THREE.Vector3(0, 0, 1),
        new THREE.Vector3(-1, 0, 0),
        hwX,
        clampedH,
        kind,
        box,
      );
    }
    if (_tmpSize.z >= 1.55) {
      const hwZ = Math.max(0.65, Math.min(2.2, _tmpSize.z * 0.42));
      pushNode(
        `acover_${i}_nx`,
        new THREE.Vector3(box.min.x - pad, 0, _tmpCenter.z),
        new THREE.Vector3(-1, 0, 0),
        new THREE.Vector3(0, 0, -1),
        hwZ,
        clampedH,
        kind,
        box,
      );
      pushNode(
        `acover_${i}_px`,
        new THREE.Vector3(box.max.x + pad, 0, _tmpCenter.z),
        new THREE.Vector3(1, 0, 0),
        new THREE.Vector3(0, 0, 1),
        hwZ,
        clampedH,
        kind,
        box,
      );
    }
  }

  return nodes;
}

/**
 * Builds crisp, low-poly ground-flush mission cover props (sandbag stacks, tactical concrete barriers)
 * so every mission has unmistakable Cover Fire positions with real Box3 collision!
 */
let _coverTexLoader: THREE.TextureLoader | null = null;
let _cachedWallMat: THREE.MeshStandardMaterial | null = null;
let _cachedBarrelMat: THREE.MeshStandardMaterial | null = null;

function getSharedBarricadeMat(): THREE.MeshStandardMaterial {
  if (_cachedWallMat) return _cachedWallMat;
  if (!_coverTexLoader) _coverTexLoader = new THREE.TextureLoader();
  const base = '/models/worlds/battlefield/barricade_tex';
  const albedo = _coverTexLoader.load(`${base}/albedo.jpg`);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  const normal = _coverTexLoader.load(`${base}/normal.jpg`);
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  const rough = _coverTexLoader.load(`${base}/roughness.jpg`);
  rough.wrapS = rough.wrapT = THREE.RepeatWrapping;
  _cachedWallMat = new THREE.MeshStandardMaterial({
    map: albedo,
    normalMap: normal,
    roughnessMap: rough,
    normalScale: new THREE.Vector2(0.85, 0.85),
    color: 0xd0c6b8,
    roughness: 1.0,
    metalness: 0.08,
  });
  return _cachedWallMat;
}

function getSharedFuelBarrelMat(): THREE.MeshStandardMaterial {
  if (_cachedBarrelMat) return _cachedBarrelMat;
  if (!_coverTexLoader) _coverTexLoader = new THREE.TextureLoader();
  const tex = _coverTexLoader.load('/models/worlds/battlefield/ruin/flamable.jpg');
  tex.colorSpace = THREE.SRGBColorSpace;
  _cachedBarrelMat = new THREE.MeshStandardMaterial({
    map: tex,
    color: 0xf4e4df,
    roughness: 0.52,
    metalness: 0.46,
  });
  return _cachedBarrelMat;
}

export function buildMissionCoverMeshes(
  hints: MissionCoverHint[],
  targetGroup: THREE.Group,
): THREE.Box3[] {
  const boxes: THREE.Box3[] = [];
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x9b8461, roughness: 0.94, metalness: 0.04 });
  const wallMat = getSharedBarricadeMat();
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.55, metalness: 0.25 });
  const vehMat = new THREE.MeshStandardMaterial({ color: 0x3b444f, roughness: 0.68, metalness: 0.42 });

  for (const h of hints) {
    const yaw = Math.atan2(-h.normalX, -h.normalZ);
    const g = new THREE.Group();
    g.position.set(h.x, 0, h.z);
    g.rotation.y = yaw;
    g.userData.missionCoverProp = true;

    if (h.kind === 'sandbag') {
      const rows = 3;
      const cols = Math.max(3, Math.round(h.width / 0.72));
      const bagGeo = new THREE.BoxGeometry(0.68, 0.34, 0.44);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const m = new THREE.Mesh(bagGeo, bagMat);
          const ox = (c - (cols - 1) / 2) * 0.7 + (r % 2 === 0 ? 0 : 0.14);
          m.position.set(ox, 0.17 + r * 0.32, 0);
          m.castShadow = true;
          m.receiveShadow = true;
          m.userData.missionCoverProp = true;
          g.add(m);
        }
      }
      // Subtle top yellow chevron strip for crisp readability on phones
      const cap = new THREE.Mesh(new THREE.BoxGeometry(h.width * 0.62, 0.045, 0.12), stripeMat);
      cap.position.set(0, 1.02, -0.18);
      cap.userData.missionCoverProp = true;
      g.add(cap);
    } else if (h.kind === 'vehicle') {
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(h.width, h.height * 0.72, 1.15), vehMat);
      chassis.position.set(0, h.height * 0.36, 0);
      chassis.castShadow = true;
      chassis.receiveShadow = true;
      chassis.userData.missionCoverProp = true;
      g.add(chassis);
      const top = new THREE.Mesh(new THREE.BoxGeometry(h.width * 0.68, h.height * 0.32, 0.92), vehMat);
      top.position.set(0, h.height * 0.85, 0);
      top.userData.missionCoverProp = true;
      g.add(top);
    } else {
      const body = new THREE.Mesh(new THREE.BoxGeometry(h.width, h.height, 0.56), wallMat);
      body.position.set(0, h.height / 2, 0);
      body.castShadow = true;
      body.receiveShadow = true;
      body.userData.missionCoverProp = true;
      g.add(body);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(h.width * 0.92, 0.06, 0.59), stripeMat);
      stripe.position.set(0, h.height - 0.12, 0);
      stripe.userData.missionCoverProp = true;
      g.add(stripe);
    }

    targetGroup.add(g);
    g.updateMatrixWorld(true);
    boxes.push(new THREE.Box3().setFromObject(g));
  }

  return boxes;
}

/** Finds nearest valid cover node within `maxDist` of player */
export function findNearestCoverNode(
  nodes: CoverNode[],
  pos: THREE.Vector3,
  maxDist = 3.2,
  excludeId?: string | null,
): CoverNode | null {
  let best: CoverNode | null = null;
  let bestDist = maxDist;
  for (const n of nodes) {
    if (excludeId && n.id === excludeId) continue;
    const d = Math.hypot(n.position.x - pos.x, n.position.z - pos.z);
    if (d < bestDist) {
      bestDist = d;
      best = n;
    }
  }
  return best;
}

/** Finds the best next tactical cover node for cover-to-cover dashing (preferring forward or input direction) */
export function findNextCoverNode(
  nodes: CoverNode[],
  current: CoverNode,
  desiredDir: THREE.Vector3,
  maxDist = 9.8,
): CoverNode | null {
  let best: CoverNode | null = null;
  let bestScore = -Infinity;
  const dirLen = desiredDir.length();
  const hasDir = dirLen > 0.15;
  const dxN = hasDir ? desiredDir.x / dirLen : 0;
  const dzN = hasDir ? desiredDir.z / dirLen : 1;

  for (const n of nodes) {
    if (n.id === current.id) continue;
    const dx = n.position.x - current.position.x;
    const dz = n.position.z - current.position.z;
    const d = Math.hypot(dx, dz);
    if (d < 1.8 || d > maxDist) continue;
    const dot = (dx / d) * dxN + (dz / d) * dzN;
    if (hasDir && dot < 0.18) continue;
    const score = dot * 3.2 - d * 0.18;
    if (score > bestScore) {
      bestScore = score;
      best = n;
    }
  }
  return best;
}

/** Returns true if an incoming shot from `shooterPos` toward `playerPos` is intercepted by `cover` */
export function isShotBlockedByCover(
  shooterPos: THREE.Vector3,
  cover: CoverNode | null,
  isPeeking: boolean,
): boolean {
  if (!cover || isPeeking) return false;
  // Cover blocks bullets coming from the opposite side of `cover.normal`
  const toShooterX = shooterPos.x - cover.position.x;
  const toShooterZ = shooterPos.z - cover.position.z;
  const len = Math.hypot(toShooterX, toShooterZ);
  if (len < 0.4) return false;
  const dot = (toShooterX / len) * cover.normal.x + (toShooterZ / len) * cover.normal.z;
  return dot < -0.15;
}

/**
 * Finds the best tactical cover node for an enemy facing `threatPos`.
 * Strictly selects nodes whose normal points AWAY from the threat (so cover shields the enemy!).
 */
export function findEnemyCoverNode(
  nodes: CoverNode[],
  enemyPos: THREE.Vector3,
  threatPos: THREE.Vector3,
  maxDist = 11.5,
): CoverNode | null {
  let best: CoverNode | null = null;
  let bestScore = -Infinity;
  for (const n of nodes) {
    const distE = Math.hypot(n.position.x - enemyPos.x, n.position.z - enemyPos.z);
    if (distE > maxDist) continue;
    const tx = threatPos.x - n.position.x;
    const tz = threatPos.z - n.position.z;
    const tLen = Math.hypot(tx, tz);
    if (tLen < 3.5 || tLen > 24.0) continue;
    // Good enemy cover has its normal pointing opposite the player/threat!
    const protection = -((tx / tLen) * n.normal.x + (tz / tLen) * n.normal.z);
    if (protection < 0.35) continue;
    const score = protection * 3.0 - distE * 0.25 + (n.isLowCover ? 0.5 : 0.2);
    if (score > bestScore) {
      bestScore = score;
      best = n;
    }
  }
  return best;
}

/** Builds a realistic 3-part destructible tactical fuel barrel with hazard stripe */
export function buildFuelBarrelMesh(x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.userData.fuelBarrel = true;

  const bodyMat = getSharedFuelBarrelMat();
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.36, metalness: 0.78 });
  const hazardMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42, metalness: 0.15 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.92, 16), bodyMat);
  body.position.y = 0.46;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.326, 0.326, 0.16, 16), hazardMat);
  stripe.position.y = 0.56;
  g.add(stripe);

  const rimGeo = new THREE.TorusGeometry(0.32, 0.025, 8, 16);
  rimGeo.rotateX(Math.PI / 2);
  const topRim = new THREE.Mesh(rimGeo, rimMat);
  topRim.position.y = 0.91;
  g.add(topRim);

  const midRim = new THREE.Mesh(rimGeo, rimMat);
  midRim.position.y = 0.32;
  g.add(midRim);

  const botRim = new THREE.Mesh(rimGeo, rimMat);
  botRim.position.y = 0.04;
  g.add(botRim);

  return g;
}

/** Builds a glowing open-world sector travel gate beacon sitting flush on y = 0 */
export function buildSectorGateMesh(x: number, z: number, colorHex: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const ringGeo = new THREE.RingGeometry(1.15, 1.48, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.045;
  g.add(ring);

  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.4, metalness: 0.72 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85 });
  const pGeo = new THREE.CylinderGeometry(0.08, 0.11, 2.4, 8);
  [-1.35, 1.35].forEach((ox) => {
    const p = new THREE.Mesh(pGeo, pillarMat);
    p.position.set(ox, 1.2, 0);
    g.add(p);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.16), beaconMat);
    tip.position.set(ox, 2.48, 0);
    g.add(tip);
  });

  const bar = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.14, 0.14), beaconMat);
  bar.position.y = 2.48;
  g.add(bar);

  return g;
}
