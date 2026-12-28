import * as THREE from 'three';
import type { WeaponClass } from '../types';

export interface AttachedWeaponRig {
  container: THREE.Group;
  rifle: THREE.Group;
  blade: THREE.Group;
  customFirearm: THREE.Group;
  customMelee: THREE.Group;
  muzzlePoint: THREE.Object3D;
  customWeaponNames: { firearm: string | null; melee: string | null };
  setWeaponClass: (cls: WeaponClass) => void;
  setCustomWeapon: (cls: 'firearm' | 'melee', obj: THREE.Object3D, name: string) => void;
  clearCustomWeapon: (cls: 'firearm' | 'melee') => void;
  rotateCustomWeapon: (cls: 'firearm' | 'melee') => void;
  dispose: () => void;
}

/**
 * Constructs tactical 3D weapon sockets (Assault Rifle + Combat Blade + Custom Upload Slots)
 * calibrated for Mixamo's RightHand local bone space (units scaled cleanly to parent bone).
 */
export function attachDesertWarriorWeapons(rightHandBone: THREE.Object3D): AttachedWeaponRig {
  const container = new THREE.Group();
  container.name = 'DesertWarrior_WeaponAnchor';

  // Detect bone scale space (Mixamo FBX bones live in ~cm space so 1 unit ≈ 1 cm)
  const child = rightHandBone.children[0];
  const isCmSpace = child ? child.position.length() > 0.8 : true;
  const s = isCmSpace ? 100 : 1; // scale meters -> bone local space

  // --- Tactical Black Assault Rifle ---
  const rifle = new THREE.Group();
  rifle.name = 'DW_TacticalRifle';

  const gunMetal = new THREE.MeshStandardMaterial({
    color: 0x1c2026,
    roughness: 0.42,
    metalness: 0.78,
  });
  const polymer = new THREE.MeshStandardMaterial({
    color: 0x14171c,
    roughness: 0.74,
    metalness: 0.14,
  });
  const accent = new THREE.MeshStandardMaterial({
    color: 0x2f3640,
    roughness: 0.35,
    metalness: 0.82,
  });
  const opticGlass = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x0891b2,
    emissiveIntensity: 0.65,
    roughness: 0.15,
    metalness: 0.3,
  });

  // Receiver
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.055 * s, 0.08 * s, 0.34 * s), gunMetal);
  receiver.position.set(0, 0.03 * s, 0.12 * s);
  receiver.castShadow = true;
  rifle.add(receiver);

  // Handguard / rail
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.05 * s, 0.064 * s, 0.28 * s), polymer);
  guard.position.set(0, 0.035 * s, 0.40 * s);
  guard.castShadow = true;
  rifle.add(guard);

  // Top rail
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.028 * s, 0.015 * s, 0.48 * s), accent);
  rail.position.set(0, 0.074 * s, 0.24 * s);
  rifle.add(rail);

  // Holographic sight
  const sight = new THREE.Mesh(new THREE.BoxGeometry(0.038 * s, 0.045 * s, 0.08 * s), polymer);
  sight.position.set(0, 0.098 * s, 0.14 * s);
  rifle.add(sight);

  const lens = new THREE.Mesh(new THREE.BoxGeometry(0.028 * s, 0.028 * s, 0.01 * s), opticGlass);
  lens.position.set(0, 0.1 * s, 0.18 * s);
  rifle.add(lens);

  // Barrel & suppressor
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.013 * s, 0.015 * s, 0.28 * s, 10), gunMetal);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.04 * s, 0.62 * s);
  rifle.add(barrel);

  const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.02 * s, 0.02 * s, 0.14 * s, 12), accent);
  suppressor.rotation.x = Math.PI / 2;
  suppressor.position.set(0, 0.04 * s, 0.77 * s);
  rifle.add(suppressor);

  // Pistol grip & angled magazine
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038 * s, 0.11 * s, 0.045 * s), polymer);
  grip.position.set(0, -0.04 * s, 0.01 * s);
  grip.rotation.x = 0.22;
  rifle.add(grip);

  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.034 * s, 0.16 * s, 0.068 * s), polymer);
  mag.position.set(0, -0.075 * s, 0.20 * s);
  mag.rotation.x = -0.18;
  rifle.add(mag);

  // Buttstock
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.044 * s, 0.095 * s, 0.22 * s), polymer);
  stock.position.set(0, 0.015 * s, -0.14 * s);
  rifle.add(stock);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.name = 'DW_MuzzlePoint';
  muzzlePoint.position.set(0, 0.04 * s, 0.86 * s);
  rifle.add(muzzlePoint);

  // Align rifle with palm grip in Mixamo RightHand local frame
  rifle.position.set(-0.02 * s, 0.06 * s, 0.02 * s);
  rifle.rotation.set(Math.PI * 0.42, Math.PI * 0.06, -Math.PI * 0.48);

  // --- Tactical Combat Blade / Sword ---
  const blade = new THREE.Group();
  blade.name = 'DW_CombatBlade';

  const steel = new THREE.MeshStandardMaterial({
    color: 0xaab4c2,
    roughness: 0.22,
    metalness: 0.92,
  });
  const guardMat = new THREE.MeshStandardMaterial({
    color: 0x202630,
    roughness: 0.4,
    metalness: 0.8,
  });
  const handleMat = new THREE.MeshStandardMaterial({
    color: 0x16191e,
    roughness: 0.85,
    metalness: 0.1,
  });

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018 * s, 0.02 * s, 0.18 * s, 10), handleMat);
  handle.position.set(0, 0, 0);
  blade.add(handle);

  const crossguard = new THREE.Mesh(new THREE.BoxGeometry(0.14 * s, 0.022 * s, 0.032 * s), guardMat);
  crossguard.position.set(0, 0.095 * s, 0);
  blade.add(crossguard);

  const bladeBody = new THREE.Mesh(new THREE.BoxGeometry(0.046 * s, 0.72 * s, 0.008 * s), steel);
  bladeBody.position.set(0, 0.46 * s, 0);
  bladeBody.castShadow = true;
  blade.add(bladeBody);

  const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.032 * s, 0.12 * s, 4), steel);
  bladeTip.scale.set(0.85, 1, 0.2);
  bladeTip.position.set(0, 0.88 * s, 0);
  blade.add(bladeTip);

  blade.position.set(-0.01 * s, 0.07 * s, 0.02 * s);
  blade.rotation.set(0, 0, -Math.PI * 0.46);

  // --- Custom Uploaded Weapon Sockets (ready for user's future 3D guns/swords!) ---
  const customFirearm = new THREE.Group();
  customFirearm.name = 'DW_CustomFirearmSocket';
  customFirearm.position.copy(rifle.position);
  customFirearm.rotation.copy(rifle.rotation);

  const customMelee = new THREE.Group();
  customMelee.name = 'DW_CustomMeleeSocket';
  customMelee.position.copy(blade.position);
  customMelee.rotation.copy(blade.rotation);

  const customWeaponNames: { firearm: string | null; melee: string | null } = {
    firearm: null,
    melee: null,
  };

  let activeClass: WeaponClass = 'unarmed';

  const syncVisibility = (): void => {
    const hasCustomFirearm = customFirearm.children.length > 0;
    const hasCustomMelee = customMelee.children.length > 0;
    rifle.visible = activeClass === 'firearm' && !hasCustomFirearm;
    customFirearm.visible = activeClass === 'firearm' && hasCustomFirearm;
    blade.visible = activeClass === 'melee' && !hasCustomMelee;
    customMelee.visible = activeClass === 'melee' && hasCustomMelee;
  };

  const disposeGroupChildren = (grp: THREE.Group): void => {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    grp.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) geos.add(m.geometry);
      if (m.material) {
        const arr = Array.isArray(m.material) ? m.material : [m.material];
        arr.forEach((mat) => mats.add(mat));
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    while (grp.children.length > 0) grp.remove(grp.children[0]);
  };

  const setCustomWeapon = (cls: 'firearm' | 'melee', obj: THREE.Object3D, name: string): void => {
    const socket = cls === 'firearm' ? customFirearm : customMelee;
    disposeGroupChildren(socket);

    // Uniformly normalize uploaded weapon to realistic meters scaled to Mixamo bone space
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const maxDim = Math.max(0.001, size.x, size.y, size.z);
    const desiredMeters = cls === 'firearm' ? 0.86 : 0.96;
    const scale = (desiredMeters * s) / maxDim;

    obj.scale.multiplyScalar(scale);
    obj.position.set(
      -center.x * scale,
      -center.y * scale + (cls === 'melee' ? desiredMeters * s * 0.28 : 0),
      -center.z * scale + (cls === 'firearm' ? desiredMeters * s * 0.22 : 0),
    );
    obj.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });

    socket.add(obj);
    customWeaponNames[cls] = name;
    syncVisibility();
  };

  const clearCustomWeapon = (cls: 'firearm' | 'melee'): void => {
    const socket = cls === 'firearm' ? customFirearm : customMelee;
    disposeGroupChildren(socket);
    customWeaponNames[cls] = null;
    syncVisibility();
  };

  const rotateCustomWeapon = (cls: 'firearm' | 'melee'): void => {
    const socket = cls === 'firearm' ? customFirearm : customMelee;
    socket.rotation.y += Math.PI / 2;
  };

  container.add(rifle);
  container.add(blade);
  container.add(customFirearm);
  container.add(customMelee);
  rightHandBone.add(container);

  const setWeaponClass = (cls: WeaponClass): void => {
    activeClass = cls;
    syncVisibility();
  };
  setWeaponClass('unarmed');

  const dispose = (): void => {
    if (container.parent) container.parent.remove(container);
    disposeGroupChildren(container);
  };

  return {
    container,
    rifle,
    blade,
    customFirearm,
    customMelee,
    muzzlePoint,
    customWeaponNames,
    setWeaponClass,
    setCustomWeapon,
    clearCustomWeapon,
    rotateCustomWeapon,
    dispose,
  };
}
