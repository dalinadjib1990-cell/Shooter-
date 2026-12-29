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
  /** Obstacle height in meters (<= 1.45 allows peeking/shooting over top!) */
  height: number;
  kind: 'sandbag' | 'wall' | 'barrier' | 'vehicle';
  /** Optional world collider box that this node hugs */
  collider?: THREE.Box3;
}

const _tmpCenter = new THREE.Vector3();
const _tmpSize = new THREE.Vector3();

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

  for (let i = 0; i < missionHints.length; i++) {
    const h = missionHints[i];
    const normal = new THREE.Vector3(h.normalX, 0, h.normalZ).normalize();
    const tangent = new THREE.Vector3(-normal.z, 0, normal.x).normalize();
    const pos = new THREE.Vector3(h.x, 0, h.z).addScaledVector(normal, 0.78);
    nodes.push({
      id: `mcover_${i}`,
      position: pos,
      normal,
      tangent,
      halfWidth: Math.max(0.75, h.width * 0.42),
      height: h.height,
      kind: h.kind,
    });
  }

  for (let i = 0; i < colliders.length; i++) {
    const box = colliders[i];
    box.getSize(_tmpSize);
    box.getCenter(_tmpCenter);
    // Skip huge perimeter towers or tiny ground clutter
    if (_tmpSize.x < 1.1 && _tmpSize.z < 1.1) continue;
    if (_tmpSize.x > 12 || _tmpSize.z > 12) continue;
    if (_tmpSize.y < 0.75) continue;

    // Place a tactical cover node on the -Z face (facing player's forward sector)
    const alongX = _tmpSize.x >= _tmpSize.z;
    const halfWidth = Math.max(0.65, Math.min(2.2, (alongX ? _tmpSize.x : _tmpSize.z) * 0.42));
    const normal = new THREE.Vector3(0, 0, -1);
    const tangent = new THREE.Vector3(1, 0, 0);
    const pos = new THREE.Vector3(_tmpCenter.x, 0, box.min.z - 0.62);

    // Avoid duplicates right on top of curated mission nodes
    const tooClose = nodes.some((n) => n.position.distanceTo(pos) < 1.55);
    if (tooClose) continue;

    nodes.push({
      id: `acover_${i}`,
      position: pos,
      normal,
      tangent,
      halfWidth,
      height: Math.min(2.2, _tmpSize.y),
      kind: _tmpSize.y > 1.7 ? 'vehicle' : 'wall',
      collider: box,
    });
  }

  return nodes;
}

/**
 * Builds crisp, low-poly ground-flush mission cover props (sandbag stacks, tactical concrete barriers)
 * so every mission has unmistakable Cover Fire positions with real Box3 collision!
 */
export function buildMissionCoverMeshes(
  hints: MissionCoverHint[],
  targetGroup: THREE.Group,
): THREE.Box3[] {
  const boxes: THREE.Box3[] = [];
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x9b8461, roughness: 0.94, metalness: 0.04 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x5c6470, roughness: 0.88, metalness: 0.1 });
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
