import * as THREE from 'three';
import { createGlowParticleTexture } from './textures';

interface SparkParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  baseScale: number;
  gravity: number;
}

interface TracerBeam {
  mesh: THREE.Mesh;
  dir: THREE.Vector3;
  speed: number;
  life: number;
  maxLife: number;
}

interface ShockRing {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface ShellCasing {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
  bounced: boolean;
}

const _tmpVec = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();

export class ShooterVFXSystem {
  public readonly group = new THREE.Group();
  private readonly glowTex: THREE.CanvasTexture;

  private readonly muzzleSprite: THREE.Sprite;
  private readonly muzzleCone: THREE.Mesh;
  private readonly muzzleLight: THREE.PointLight;
  private muzzleTimer = 0;

  private readonly slashArc: THREE.Mesh;
  private slashTimer = 0;

  private readonly sparks: SparkParticle[] = [];
  private readonly tracers: TracerBeam[] = [];
  private readonly rings: ShockRing[] = [];
  private readonly shells: ShellCasing[] = [];
  private readonly bulletHoles: THREE.Mesh[] = [];

  private readonly sparkGeo = new THREE.BoxGeometry(0.032, 0.032, 0.09);
  private readonly tracerGeo = new THREE.CylinderGeometry(0.016, 0.016, 1.5, 6);
  private readonly ringGeo = new THREE.RingGeometry(0.24, 0.34, 28);
  private readonly shellGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.055, 6);
  private readonly bulletHoleGeo = new THREE.CircleGeometry(0.048, 8);
  private readonly bulletHoleMat = new THREE.MeshBasicMaterial({
    color: 0x0b0c0e,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  private readonly shellMat = new THREE.MeshStandardMaterial({
    color: 0xd4a64a,
    metalness: 0.85,
    roughness: 0.28,
  });

  public intensity = 1.0;
  public onShellBounce?: () => void;

  constructor() {
    this.group.name = 'VFXSystem';
    this.glowTex = createGlowParticleTexture();

    // Muzzle flash sprite
    const spriteMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0xffd27a,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      opacity: 0,
    });
    this.muzzleSprite = new THREE.Sprite(spriteMat);
    this.muzzleSprite.scale.set(0.7, 0.7, 0.7);
    this.group.add(this.muzzleSprite);

    // Muzzle flash cone
    const coneGeo = new THREE.ConeGeometry(0.11, 0.52, 8);
    coneGeo.rotateX(Math.PI / 2);
    coneGeo.translate(0, 0, 0.25);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xffe49c,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.muzzleCone = new THREE.Mesh(coneGeo, coneMat);
    this.group.add(this.muzzleCone);

    // Dynamic muzzle light pulse
    this.muzzleLight = new THREE.PointLight(0xffa938, 0, 12, 2);
    this.group.add(this.muzzleLight);

    // Melee energy slash arc
    const arcGeo = new THREE.RingGeometry(0.65, 1.48, 28, 1, -Math.PI * 0.42, Math.PI * 0.84);
    arcGeo.rotateX(-Math.PI / 2);
    const arcMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.slashArc = new THREE.Mesh(arcGeo, arcMat);
    this.group.add(this.slashArc);

    // Rotate tracer cylinder to align forward along +Z
    this.tracerGeo.rotateX(Math.PI / 2);
  }

  public triggerMuzzleFlash(origin: THREE.Vector3, direction: THREE.Vector3): void {
    const scale = Math.max(0.4, this.intensity);
    this.muzzleSprite.position.copy(origin);
    this.muzzleSprite.scale.setScalar((0.58 + Math.random() * 0.26) * scale);
    (this.muzzleSprite.material as THREE.SpriteMaterial).opacity = 0.95;

    this.muzzleCone.position.copy(origin);
    _quat.setFromUnitVectors(new THREE.Vector3(0, 0, 1), direction.clone().normalize());
    this.muzzleCone.quaternion.copy(_quat);
    this.muzzleCone.scale.set(scale, scale, scale * (0.9 + Math.random() * 0.4));
    (this.muzzleCone.material as THREE.MeshBasicMaterial).opacity = 0.9;

    this.muzzleLight.position.copy(origin);
    this.muzzleLight.intensity = 10 * scale;
    this.muzzleTimer = 0.085;

    // Add glowing tracer
    this.spawnTracer(origin, direction);
  }

  private spawnTracer(origin: THREE.Vector3, direction: THREE.Vector3): void {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffc857,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.tracerGeo, mat);
    mesh.position.copy(origin).addScaledVector(direction, 0.75);
    _quat.setFromUnitVectors(new THREE.Vector3(0, 0, 1), direction);
    mesh.quaternion.copy(_quat);
    mesh.scale.set(1, 1, 1.15);
    this.group.add(mesh);

    this.tracers.push({
      mesh,
      dir: direction.clone().normalize(),
      speed: 78,
      life: 0.42,
      maxLife: 0.42,
    });
  }

  public spawnImpactSparks(point: THREE.Vector3, colorHex = 0xffb347, count = 14): void {
    const n = Math.round(count * Math.max(0.4, this.intensity));
    for (let i = 0; i < n; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xfff3c4 : colorHex,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.position.copy(point);
      const speed = 3.2 + Math.random() * 8.5;
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        Math.random() * 1.4 + 0.35,
        (Math.random() - 0.5) * 2,
      )
        .normalize()
        .multiplyScalar(speed);
      _quat.setFromUnitVectors(new THREE.Vector3(0, 0, 1), _tmpVec.copy(vel).normalize());
      mesh.quaternion.copy(_quat);

      const baseScale = (0.7 + Math.random() * 0.9) * Math.max(0.6, this.intensity);
      mesh.scale.setScalar(baseScale);
      this.group.add(mesh);

      const maxLife = 0.28 + Math.random() * 0.36;
      this.sparks.push({
        mesh,
        vel,
        life: maxLife,
        maxLife,
        baseScale,
        gravity: 14,
      });
    }
  }

  public spawnShockwave(point: THREE.Vector3, colorHex = 0xf59e0b, maxScale = 3.8): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.position.copy(point);
    mesh.position.y = Math.max(0.06, point.y);
    mesh.rotation.x = -Math.PI / 2;
    this.group.add(mesh);

    this.rings.push({
      mesh,
      life: 0.42,
      maxLife: 0.42,
      maxScale: maxScale * Math.max(0.6, this.intensity),
    });
  }

  public triggerMeleeSlash(origin: THREE.Vector3, forward: THREE.Vector3): void {
    this.slashArc.position.copy(origin);
    this.slashArc.position.y += 1.05;
    _tmpVec.copy(forward).setY(0).normalize();
    const angle = Math.atan2(_tmpVec.x, _tmpVec.z);
    this.slashArc.rotation.set(0.22, angle - Math.PI * 0.5, 0.25);
    const mat = this.slashArc.material as THREE.MeshBasicMaterial;
    mat.opacity = 0.92;
    this.slashArc.scale.setScalar(0.85 * Math.max(0.6, this.intensity));
    this.slashTimer = 0.24;

    // Slight slash spark burst in front of player
    _tmpVec.copy(origin).addScaledVector(forward, 1.35);
    _tmpVec.y += 1.05;
    this.spawnImpactSparks(_tmpVec, 0xfbbf24, 12);
  }

  /** Ejects a spinning metallic brass shell casing sideways from the weapon breech */
  public spawnShellCasing(origin: THREE.Vector3, forward: THREE.Vector3): void {
    // Cap active casings to keep mobile GPU frame time ultra-steady
    if (this.shells.length >= 12) {
      const oldest = this.shells.shift();
      if (oldest) this.group.remove(oldest.mesh);
    }
    const right = _tmpVec.set(forward.z, 0, -forward.x).normalize();
    const mesh = new THREE.Mesh(this.shellGeo, this.shellMat);
    mesh.position.copy(origin).addScaledVector(forward, -0.35).addScaledVector(right, 0.14);
    mesh.position.y += 0.04;
    this.group.add(mesh);

    const vel = right
      .clone()
      .multiplyScalar(2.4 + Math.random() * 1.1)
      .add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 2.1 + Math.random() * 0.9, (Math.random() - 0.5) * 0.6));
    const rotVel = new THREE.Vector3(
      (Math.random() - 0.5) * 20,
      (Math.random() - 0.5) * 20,
      (Math.random() - 0.5) * 20,
    );
    this.shells.push({ mesh, vel, rotVel, life: 1.45, maxLife: 1.45, bounced: false });
  }

  /** Subtle warm concrete/sandbag dust spark burst when enemy bullets hit cover */
  public spawnCoverDust(point: THREE.Vector3): void {
    this.spawnImpactSparks(point, 0xd8c39a, 7);
  }

  /** Pooled bullet hole decal stamped flush against cover/walls (capped at 48 for mobile FPS) */
  public spawnBulletHole(point: THREE.Vector3, normal: THREE.Vector3): void {
    if (this.bulletHoles.length >= 48) {
      const oldest = this.bulletHoles.shift();
      if (oldest) this.group.remove(oldest);
    }
    const decal = new THREE.Mesh(this.bulletHoleGeo, this.bulletHoleMat);
    decal.position.copy(point).addScaledVector(normal, 0.014);
    _quat.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    decal.quaternion.copy(_quat);
    decal.scale.setScalar(0.85 + Math.random() * 0.45);
    this.group.add(decal);
    this.bulletHoles.push(decal);
  }

  /** Dramatic barrel/grenade explosion burst with shockwave, fireball sparks, and dust ring */
  public spawnExplosion(point: THREE.Vector3, radius = 4.6): void {
    this.spawnShockwave(point, 0xff5a1f, radius * 1.15);
    this.spawnShockwave(point, 0xfbbf24, radius * 0.65);
    this.spawnImpactSparks(point, 0xff7a1a, 26);
    this.spawnImpactSparks(point, 0xfef08a, 14);
  }

  public clearBulletHoles(): void {
    for (const h of this.bulletHoles) {
      this.group.remove(h);
    }
    this.bulletHoles.length = 0;
  }

  public update(dt: number): void {
    // Muzzle flash fade
    if (this.muzzleTimer > 0) {
      this.muzzleTimer = Math.max(0, this.muzzleTimer - dt);
      const t = this.muzzleTimer / 0.085;
      (this.muzzleSprite.material as THREE.SpriteMaterial).opacity = t;
      (this.muzzleCone.material as THREE.MeshBasicMaterial).opacity = t * 0.9;
      this.muzzleLight.intensity = t * 10 * Math.max(0.4, this.intensity);
    } else {
      (this.muzzleSprite.material as THREE.SpriteMaterial).opacity = 0;
      (this.muzzleCone.material as THREE.MeshBasicMaterial).opacity = 0;
      this.muzzleLight.intensity = 0;
    }

    // Melee slash arc
    if (this.slashTimer > 0) {
      this.slashTimer = Math.max(0, this.slashTimer - dt);
      const t = this.slashTimer / 0.24;
      const mat = this.slashArc.material as THREE.MeshBasicMaterial;
      mat.opacity = t * 0.9;
      this.slashArc.scale.setScalar((1.35 - t * 0.5) * Math.max(0.6, this.intensity));
      this.slashArc.rotation.y += dt * 4.5;
    }

    // Sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.group.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.sparks.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.mesh.position.y < 0.03) {
        p.mesh.position.y = 0.03;
        p.vel.y *= -0.35;
        p.vel.x *= 0.6;
        p.vel.z *= 0.6;
      }
      const ratio = p.life / p.maxLife;
      p.mesh.scale.setScalar(p.baseScale * ratio);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = ratio;
      if (p.vel.lengthSq() > 0.1) {
        _tmpVec.copy(p.vel).normalize();
        _quat.setFromUnitVectors(_up, _tmpVec);
      }
    }

    // Tracers
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.group.remove(tr.mesh);
        (tr.mesh.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
        continue;
      }
      tr.mesh.position.addScaledVector(tr.dir, tr.speed * dt);
      const ratio = tr.life / tr.maxLife;
      (tr.mesh.material as THREE.MeshBasicMaterial).opacity = ratio;
    }

    // Shockwaves
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.group.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const progress = 1 - r.life / r.maxLife;
      const eased = 1 - Math.pow(1 - progress, 3);
      r.mesh.scale.setScalar(0.3 + eased * r.maxScale);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.85;
    }

    // Shell casings bounce on floor
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const sh = this.shells[i];
      sh.life -= dt;
      if (sh.life <= 0) {
        this.group.remove(sh.mesh);
        this.shells.splice(i, 1);
        continue;
      }
      sh.vel.y -= 13.5 * dt;
      sh.mesh.position.addScaledVector(sh.vel, dt);
      sh.mesh.rotation.x += sh.rotVel.x * dt;
      sh.mesh.rotation.y += sh.rotVel.y * dt;
      sh.mesh.rotation.z += sh.rotVel.z * dt;
      if (sh.mesh.position.y < 0.016) {
        sh.mesh.position.y = 0.016;
        if (!sh.bounced && sh.vel.y < -0.8) {
          sh.bounced = true;
          this.onShellBounce?.();
        }
        sh.vel.y *= -0.38;
        sh.vel.x *= 0.55;
        sh.vel.z *= 0.55;
        sh.rotVel.multiplyScalar(0.5);
      }
    }
  }

  public dispose(): void {
    this.sparks.forEach((p) => {
      this.group.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
    });
    this.sparks.length = 0;

    this.tracers.forEach((t) => {
      this.group.remove(t.mesh);
      (t.mesh.material as THREE.Material).dispose();
    });
    this.tracers.length = 0;

    this.rings.forEach((r) => {
      this.group.remove(r.mesh);
      (r.mesh.material as THREE.Material).dispose();
    });
    this.rings.length = 0;

    this.shells.forEach((sh) => {
      this.group.remove(sh.mesh);
    });
    this.shells.length = 0;

    this.clearBulletHoles();

    this.sparkGeo.dispose();
    this.tracerGeo.dispose();
    this.ringGeo.dispose();
    this.shellGeo.dispose();
    this.shellMat.dispose();
    this.bulletHoleGeo.dispose();
    this.bulletHoleMat.dispose();
    this.glowTex.dispose();
    this.muzzleCone.geometry.dispose();
    (this.muzzleCone.material as THREE.Material).dispose();
    (this.muzzleSprite.material as THREE.Material).dispose();
    this.slashArc.geometry.dispose();
    (this.slashArc.material as THREE.Material).dispose();
  }
}
