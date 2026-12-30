import * as THREE from 'three';
import { createGlowParticleTexture } from './textures';

interface SparkParticle {
  mesh: THREE.Sprite;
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
  spinSpeed?: number;
}

interface ShellCasing {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
  bounced: boolean;
}

interface FlipbookInstance {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  life: number;
  maxLife: number;
  frameCount: number;
  baseScale: number;
  growFactor: number;
  riseSpeed: number;
  billboard: boolean;
}

type SheetKey = 'bullet_impact' | 'slash_hit' | 'snow_kick';

const SHEET_URLS: Record<SheetKey, string> = {
  bullet_impact: '/assets/aistudio/bullet_impact_sheet_2048_fbf309ae.png',
  slash_hit: '/assets/aistudio/slash_hit_sheet_2048__1__034b561f.png',
  snow_kick: '/assets/aistudio/snow_kick_sheet_2048__1__7477d946.png',
};

const SHEET_META: Record<SheetKey, { cols: number; rows: number; frames: number; additive: boolean }> = {
  bullet_impact: { cols: 8, rows: 8, frames: 50, additive: false },
  slash_hit: { cols: 8, rows: 8, frames: 42, additive: true },
  snow_kick: { cols: 8, rows: 8, frames: 54, additive: false },
};

const KENNEY_URLS = {
  muzzleA: '/vfx/kenney/muzzle_01.png',
  muzzleB: '/vfx/kenney/muzzle_03.png',
  flare: '/vfx/kenney/flare_01.png',
  spark: '/vfx/kenney/spark_01.png',
  slash: '/vfx/kenney/slash_01.png',
  smoke: '/vfx/kenney/smoke_01.png',
  scorch: '/vfx/kenney/scorch_01.png',
  trace: '/vfx/kenney/trace_01.png',
  fire: '/vfx/kenney/fire_01.png',
  flame: '/vfx/kenney/flame_02.png',
  ring: '/vfx/kenney/circle_03.png',
} as const;

const FLIPBOOK_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FLIPBOOK_FRAG = `
uniform sampler2D uMap;
uniform float uFrame;
uniform float uCols;
uniform float uRows;
uniform float uOpacity;
uniform vec3 uColor;
varying vec2 vUv;
void main() {
  float f = floor(uFrame);
  float col = mod(f, uCols);
  float row = floor(f / uCols);
  // Flip Y so row 0 is the TOP row of the PNG sprite sheet
  vec2 cellUv = vec2((col + vUv.x) / uCols, 1.0 - (row + 1.0 - vUv.y) / uRows);
  vec4 tex = texture2D(uMap, cellUv);
  float alpha = tex.a * uOpacity;
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(tex.rgb * uColor, alpha);
}
`;

const _tmpVec = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _zAxis = new THREE.Vector3(0, 0, 1);

export class ShooterVFXSystem {
  public readonly group = new THREE.Group();
  private readonly glowTex: THREE.CanvasTexture;
  private readonly loader = new THREE.TextureLoader();

  // Shared uploaded flipbook & Kenney textures (zero clones per particle!)
  private readonly sheetTextures: Partial<Record<SheetKey, THREE.Texture>> = {};
  private readonly kenneyTex: Partial<Record<keyof typeof KENNEY_URLS, THREE.Texture>> = {};

  private readonly muzzleSprite: THREE.Sprite;
  private readonly muzzleCone: THREE.Mesh;
  private readonly muzzleLight: THREE.PointLight;
  private muzzleTimer = 0;
  private muzzleAlt = false;

  private readonly slashArc: THREE.Mesh;
  private slashTimer = 0;

  private readonly kickRibbon: THREE.Mesh;
  private kickRibbonTimer = 0;
  private kickRibbonDur = 0.42;

  private readonly sparks: SparkParticle[] = [];
  private readonly tracers: TracerBeam[] = [];
  private readonly rings: ShockRing[] = [];
  private readonly shells: ShellCasing[] = [];
  private readonly bulletHoles: THREE.Mesh[] = [];
  private readonly flipbooks: FlipbookInstance[] = [];

  private readonly flipbookGeo = new THREE.PlaneGeometry(1, 1);
  private readonly tracerGeo = new THREE.PlaneGeometry(0.14, 1.9);
  private readonly ringGeo = new THREE.RingGeometry(0.24, 0.34, 28);
  private readonly decalRingGeo = new THREE.PlaneGeometry(1, 1);
  private readonly shellGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.055, 6);
  private readonly bulletHoleGeo = new THREE.PlaneGeometry(0.16, 0.16);
  private readonly bulletHoleMat = new THREE.MeshBasicMaterial({
    color: 0x0f1114,
    transparent: true,
    opacity: 0.9,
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

    // Preload all uploaded 8x8 sprite sheets & Kenney Particle Pack PNGs lazily (non-blocking)
    this.preloadTextures();

    // Muzzle flash sprite (upgraded to Kenney muzzle_01/muzzle_03 once loaded)
    const spriteMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0xffd27a,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      opacity: 0,
    });
    this.muzzleSprite = new THREE.Sprite(spriteMat);
    this.muzzleSprite.scale.set(0.75, 0.75, 0.75);
    this.group.add(this.muzzleSprite);

    // Muzzle flash cone
    const coneGeo = new THREE.ConeGeometry(0.1, 0.54, 8);
    coneGeo.rotateX(Math.PI / 2);
    coneGeo.translate(0, 0, 0.26);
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

    // OpenVFX slash.arc crescent (textured with Kenney slash_01 once loaded)
    const arcGeo = new THREE.PlaneGeometry(2.1, 2.1);
    arcGeo.rotateX(-Math.PI / 2);
    const arcMat = new THREE.MeshBasicMaterial({
      map: this.glowTex,
      color: 0xf59e0b,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.slashArc = new THREE.Mesh(arcGeo, arcMat);
    this.group.add(this.slashArc);

    // OpenVFX trail.hook-kick-curved-banner ribbon (curved sweeping energy arc for kicks!)
    const ribbonGeo = new THREE.RingGeometry(0.78, 1.38, 28, 1, -Math.PI * 0.65, Math.PI * 1.15);
    ribbonGeo.rotateX(-Math.PI * 0.42);
    const ribbonMat = new THREE.MeshBasicMaterial({
      map: this.glowTex,
      color: 0x3fd8ff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.kickRibbon = new THREE.Mesh(ribbonGeo, ribbonMat);
    this.group.add(this.kickRibbon);

    // Orient tracer plane along +Z flight path
    this.tracerGeo.rotateX(Math.PI / 2);
  }

  private preloadTextures(): void {
    if (typeof window === 'undefined') return;

    (Object.keys(SHEET_URLS) as SheetKey[]).forEach((key) => {
      this.loader.load(
        SHEET_URLS[key],
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.minFilter = THREE.LinearMipmapLinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.wrapS = THREE.ClampToEdgeWrapping;
          tex.wrapT = THREE.ClampToEdgeWrapping;
          this.sheetTextures[key] = tex;
        },
        undefined,
        () => {
          // Non-fatal fallback
        },
      );
    });

    (Object.keys(KENNEY_URLS) as Array<keyof typeof KENNEY_URLS>).forEach((key) => {
      this.loader.load(
        KENNEY_URLS[key],
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          this.kenneyTex[key] = tex;
          if (key === 'scorch') {
            this.bulletHoleMat.map = tex;
            this.bulletHoleMat.color.setHex(0x1b1917);
            this.bulletHoleMat.needsUpdate = true;
          } else if (key === 'slash') {
            const mat = this.slashArc.material as THREE.MeshBasicMaterial;
            mat.map = tex;
            mat.needsUpdate = true;
            const rMat = this.kickRibbon.material as THREE.MeshBasicMaterial;
            rMat.map = tex;
            rMat.needsUpdate = true;
          } else if (key === 'muzzleA' && this.muzzleSprite) {
            const sMat = this.muzzleSprite.material as THREE.SpriteMaterial;
            sMat.map = tex;
            sMat.needsUpdate = true;
          }
        },
        undefined,
        () => {
          // Non-fatal fallback
        },
      );
    });
  }

  /** Plays a pooled 8x8 flipbook sprite sheet using a zero-clone ShaderMaterial */
  public spawnFlipbook(
    sheet: SheetKey,
    point: THREE.Vector3,
    opts?: {
      scale?: number;
      grow?: number;
      duration?: number;
      color?: number;
      opacity?: number;
      riseSpeed?: number;
      billboard?: boolean;
      rotZ?: number;
    },
  ): void {
    const tex = this.sheetTextures[sheet];
    if (!tex) return;
    // Cap simultaneous flipbooks for rock-solid Android FPS
    if (this.flipbooks.length >= 16) {
      const oldest = this.flipbooks.shift();
      if (oldest) {
        this.group.remove(oldest.mesh);
        oldest.mat.dispose();
      }
    }
    const meta = SHEET_META[sheet];
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: tex },
        uFrame: { value: 0 },
        uCols: { value: meta.cols },
        uRows: { value: meta.rows },
        uOpacity: { value: opts?.opacity ?? 1.0 },
        uColor: { value: new THREE.Color(opts?.color ?? 0xffffff) },
      },
      vertexShader: FLIPBOOK_VERT,
      fragmentShader: FLIPBOOK_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: meta.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    const mesh = new THREE.Mesh(this.flipbookGeo, mat);
    mesh.position.copy(point);
    const baseScale = (opts?.scale ?? 1.0) * Math.max(0.5, this.intensity);
    mesh.scale.setScalar(baseScale);
    if (opts?.rotZ) mesh.rotation.z = opts.rotZ;
    this.group.add(mesh);

    const maxLife = opts?.duration ?? 0.55;
    this.flipbooks.push({
      mesh,
      mat,
      life: maxLife,
      maxLife,
      frameCount: meta.frames,
      baseScale,
      growFactor: opts?.grow ?? 0.25,
      riseSpeed: opts?.riseSpeed ?? 0,
      billboard: opts?.billboard !== false,
    });
  }

  public triggerMuzzleFlash(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    colorHex = 0xffd27a,
    tracerColorHex?: number,
    scaleMul = 1.0,
  ): void {
    const scale = Math.max(0.4, this.intensity) * scaleMul;
    this.muzzleAlt = !this.muzzleAlt;
    const muzzleTex = (this.muzzleAlt ? this.kenneyTex.muzzleA : this.kenneyTex.muzzleB) ?? this.kenneyTex.flare ?? this.glowTex;
    const sMat = this.muzzleSprite.material as THREE.SpriteMaterial;
    sMat.map = muzzleTex;
    sMat.color.setHex(colorHex);
    sMat.opacity = 0.96;
    this.muzzleSprite.position.copy(origin);
    this.muzzleSprite.scale.setScalar((0.62 + Math.random() * 0.24) * scale);

    this.muzzleCone.position.copy(origin);
    _quat.setFromUnitVectors(_zAxis, _tmpVec.copy(direction).normalize());
    this.muzzleCone.quaternion.copy(_quat);
    this.muzzleCone.scale.set(scale, scale, scale * (0.9 + Math.random() * 0.35));
    const cMat = this.muzzleCone.material as THREE.MeshBasicMaterial;
    cMat.color.setHex(colorHex);
    cMat.opacity = 0.88;

    this.muzzleLight.color.setHex(colorHex);
    this.muzzleLight.position.copy(origin);
    this.muzzleLight.intensity = 10 * scale;
    this.muzzleTimer = 0.085;

    // OpenVFX projectile.tracer + Kenney trace_01.png (teal-cyan for sniper, brass-amber for others!)
    this.spawnTracer(origin, direction, tracerColorHex ?? colorHex);
  }

  private spawnTracer(origin: THREE.Vector3, direction: THREE.Vector3, colorHex = 0xffc857): void {
    const tex = this.kenneyTex.trace ?? this.glowTex;
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      color: colorHex,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.tracerGeo, mat);
    mesh.position.copy(origin).addScaledVector(direction, 0.85);
    _quat.setFromUnitVectors(_zAxis, _tmpVec.copy(direction).normalize());
    mesh.quaternion.copy(_quat);
    mesh.scale.set(1.0, 1.0, 1.25);
    this.group.add(mesh);

    this.tracers.push({
      mesh,
      dir: direction.clone().normalize(),
      speed: 86,
      life: 0.26,
      maxLife: 0.26,
    });
  }

  /** Plays the uploaded bullet_impact_sheet_2048 flipbook + Kenney spark burst on bullet hits */
  public spawnBulletImpact(point: THREE.Vector3, colorHex = 0xffb347, isEnemy = false): void {
    this.spawnFlipbook('bullet_impact', point, {
      scale: isEnemy ? 1.05 : 1.25,
      grow: 0.2,
      duration: 0.42,
      color: isEnemy ? 0xffe4b8 : 0xffffff,
      opacity: 0.96,
      rotZ: Math.random() * Math.PI * 2,
    });
    this.spawnImpactSparks(point, colorHex, isEnemy ? 10 : 8);
  }

  /** Plays the uploaded slash_hit_sheet_2048 bright blue-white star flash on punch/elbow/kick hits */
  public spawnMeleeHitFlash(point: THREE.Vector3, heavy = false): void {
    this.spawnFlipbook('slash_hit', point, {
      scale: heavy ? 1.48 : 1.05,
      grow: 0.3,
      duration: heavy ? 0.36 : 0.28,
      color: heavy ? 0x7df2ff : 0xffffff,
      opacity: 1.0,
      rotZ: Math.random() * Math.PI,
    });
    this.spawnImpactSparks(point, heavy ? 0x3fd8ff : 0xffe49e, heavy ? 14 : 9);
  }

  /** Plays the uploaded snow_kick_sheet_2048 dust & debris puff for kicks, slides, landings, vaults, & sprints */
  public spawnKickDust(point: THREE.Vector3, scale = 1.15, tintHex = 0xe8dcc8, riseSpeed = 0.28): void {
    this.spawnFlipbook('snow_kick', point, {
      scale,
      grow: 0.4,
      duration: 0.56,
      color: tintHex,
      opacity: 0.88,
      riseSpeed,
      rotZ: (Math.random() - 0.5) * 0.45,
    });
  }

  /**
   * OpenVFX-inspired curved kick trail & spinning-back-kick slipstream ring:
   *  - 'hook': curved glowing banner ribbon (#3fd8ff cyan -> #7a5cff violet accent)
   *  - 'spin': warm amber-orange ground slipstream ring (#ffe49e / #ff5e1a) + dust puff
   */
  public spawnKickTrail(origin: THREE.Vector3, forward: THREE.Vector3, style: 'hook' | 'spin' = 'hook'): void {
    _tmpVec.copy(forward).setY(0).normalize();
    const angle = Math.atan2(_tmpVec.x, _tmpVec.z);
    if (style === 'hook') {
      this.kickRibbon.position.copy(origin);
      this.kickRibbon.position.y += 1.08;
      this.kickRibbon.rotation.set(0.32, angle - Math.PI * 0.45, 0.38);
      const rMat = this.kickRibbon.material as THREE.MeshBasicMaterial;
      rMat.color.setHex(0x3fd8ff);
      rMat.opacity = 0.92;
      this.kickRibbon.scale.setScalar(0.95 * Math.max(0.6, this.intensity));
      this.kickRibbonDur = 0.42;
      this.kickRibbonTimer = 0.42;
      this.spawnShockwave(origin, 0x7a5cff, 2.3);
    } else {
      // Spinning back-kick floor slipstream!
      this.kickRibbon.position.copy(origin);
      this.kickRibbon.position.y += 0.72;
      this.kickRibbon.rotation.set(0.08, angle - Math.PI * 0.3, -0.12);
      const rMat = this.kickRibbon.material as THREE.MeshBasicMaterial;
      rMat.color.setHex(0xffa938);
      rMat.opacity = 0.95;
      this.kickRibbon.scale.setScalar(1.18 * Math.max(0.6, this.intensity));
      this.kickRibbonDur = 0.48;
      this.kickRibbonTimer = 0.48;
      this.spawnShockwave(origin, 0xff5e1a, 3.2);
      this.spawnShockwave(origin, 0xffe49e, 2.1);
    }
    const footPos = origin.clone();
    footPos.y = Math.max(0.28, footPos.y + 0.28);
    this.spawnKickDust(footPos, style === 'spin' ? 1.55 : 1.15, 0xebe0cc, 0.32);
  }

  public spawnImpactSparks(point: THREE.Vector3, colorHex = 0xffb347, count = 12): void {
    const n = Math.min(20, Math.round(count * Math.max(0.4, this.intensity)));
    const sparkTex = this.kenneyTex.spark ?? this.glowTex;
    for (let i = 0; i < n; i++) {
      const mat = new THREE.SpriteMaterial({
        map: sparkTex,
        color: i % 3 === 0 ? 0xfff7d6 : colorHex,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Sprite(mat);
      mesh.position.copy(point);
      const speed = 3.0 + Math.random() * 8.0;
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        Math.random() * 1.3 + 0.3,
        (Math.random() - 0.5) * 2,
      )
        .normalize()
        .multiplyScalar(speed);

      const baseScale = (0.14 + Math.random() * 0.16) * Math.max(0.6, this.intensity);
      mesh.scale.setScalar(baseScale);
      this.group.add(mesh);

      const maxLife = 0.24 + Math.random() * 0.3;
      this.sparks.push({
        mesh,
        vel,
        life: maxLife,
        maxLife,
        baseScale,
        gravity: 13.5,
      });
    }
  }

  public spawnShockwave(point: THREE.Vector3, colorHex = 0xf59e0b, maxScale = 3.6): void {
    const ringTex = this.kenneyTex.ring;
    const mat = new THREE.MeshBasicMaterial({
      map: ringTex,
      color: colorHex,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(ringTex ? this.decalRingGeo : this.ringGeo, mat);
    mesh.position.copy(point);
    mesh.position.y = Math.max(0.06, point.y);
    mesh.rotation.x = -Math.PI / 2;
    this.group.add(mesh);

    this.rings.push({
      mesh,
      life: 0.44,
      maxLife: 0.44,
      maxScale: maxScale * Math.max(0.6, this.intensity),
      spinSpeed: 2.2,
    });
  }

  public triggerMeleeSlash(origin: THREE.Vector3, forward: THREE.Vector3, isBlade = false): void {
    this.slashArc.position.copy(origin);
    this.slashArc.position.y += 1.05;
    _tmpVec.copy(forward).setY(0).normalize();
    const angle = Math.atan2(_tmpVec.x, _tmpVec.z);
    this.slashArc.rotation.set(0.18, angle - Math.PI * 0.5, isBlade ? 0.42 : 0.2);
    const mat = this.slashArc.material as THREE.MeshBasicMaterial;
    mat.color.setHex(isBlade ? 0xc4fffa : 0xffca64);
    mat.opacity = 0.94;
    this.slashArc.scale.setScalar((isBlade ? 1.15 : 0.9) * Math.max(0.6, this.intensity));
    this.slashTimer = 0.34;

    _tmpVec.copy(origin).addScaledVector(forward, 1.3);
    _tmpVec.y += 1.05;
    this.spawnImpactSparks(_tmpVec, isBlade ? 0x38e8ff : 0xfbbf24, 10);
  }

  /** Ejects a spinning metallic brass shell casing sideways from the weapon breech */
  public spawnShellCasing(origin: THREE.Vector3, forward: THREE.Vector3): void {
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

  /** Subtle concrete/sandbag dust burst when enemy bullets hit cover */
  public spawnCoverDust(point: THREE.Vector3): void {
    this.spawnFlipbook('bullet_impact', point, {
      scale: 0.92,
      grow: 0.18,
      duration: 0.36,
      color: 0xe6d3b3,
      opacity: 0.85,
    });
  }

  /** Pooled bullet hole decal using Kenney scorch_01.png stamped flush against cover/walls */
  public spawnBulletHole(point: THREE.Vector3, normal: THREE.Vector3): void {
    if (this.bulletHoles.length >= 48) {
      const oldest = this.bulletHoles.shift();
      if (oldest) this.group.remove(oldest);
    }
    const decal = new THREE.Mesh(this.bulletHoleGeo, this.bulletHoleMat);
    decal.position.copy(point).addScaledVector(normal, 0.014);
    _quat.setFromUnitVectors(_zAxis, normal);
    decal.quaternion.copy(_quat);
    decal.rotateZ(Math.random() * Math.PI * 2);
    decal.scale.setScalar(0.8 + Math.random() * 0.45);
    this.group.add(decal);
    this.bulletHoles.push(decal);
  }

  /** Dramatic barrel explosion layering Kenney fire/smoke/ring + bullet_impact_sheet_2048 + sparks */
  public spawnExplosion(point: THREE.Vector3, radius = 4.6): void {
    this.spawnShockwave(point, 0xff5a1f, radius * 1.25);
    this.spawnShockwave(point, 0xfbbf24, radius * 0.72);
    this.spawnFlipbook('bullet_impact', point, { scale: radius * 0.72, grow: 0.35, duration: 0.65, color: 0xffb366, opacity: 0.96 });
    this.spawnKickDust(new THREE.Vector3(point.x, Math.max(0.4, point.y), point.z), radius * 0.65, 0x5c5349, 0.65);

    const fireTex = this.kenneyTex.fire ?? this.kenneyTex.flame ?? this.glowTex;
    const smokeTex = this.kenneyTex.smoke ?? this.glowTex;
    for (let i = 0; i < 6; i++) {
      const isFire = i < 3;
      const mat = new THREE.SpriteMaterial({
        map: isFire ? fireTex : smokeTex,
        color: isFire ? (i === 0 ? 0xfff3a3 : 0xff6b1a) : 0x3b3532,
        transparent: true,
        opacity: isFire ? 0.95 : 0.72,
        blending: isFire ? THREE.AdditiveBlending : THREE.NormalBlending,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.position.copy(point).add(new THREE.Vector3((Math.random() - 0.5) * 1.2, Math.random() * 0.7, (Math.random() - 0.5) * 1.2));
      const baseScale = isFire ? 1.8 + Math.random() * 1.1 : 2.1 + Math.random() * 1.3;
      sp.scale.setScalar(baseScale);
      this.group.add(sp);
      this.sparks.push({
        mesh: sp,
        vel: new THREE.Vector3((Math.random() - 0.5) * 2.8, isFire ? 2.6 + Math.random() * 1.8 : 1.6 + Math.random() * 1.1, (Math.random() - 0.5) * 2.8),
        life: isFire ? 0.48 : 0.92,
        maxLife: isFire ? 0.48 : 0.92,
        baseScale,
        gravity: isFire ? -1.2 : -0.4,
      });
    }
    this.spawnImpactSparks(point, 0xff8a2b, 16);
  }

  public clearBulletHoles(): void {
    for (const h of this.bulletHoles) {
      this.group.remove(h);
    }
    this.bulletHoles.length = 0;
  }

  public update(dt: number, camera?: THREE.Camera): void {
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

    // OpenVFX slash arc fade
    if (this.slashTimer > 0) {
      this.slashTimer = Math.max(0, this.slashTimer - dt);
      const t = this.slashTimer / 0.34;
      const mat = this.slashArc.material as THREE.MeshBasicMaterial;
      mat.opacity = t * 0.92;
      this.slashArc.scale.setScalar((1.35 - t * 0.45) * Math.max(0.6, this.intensity));
      this.slashArc.rotation.y += dt * 4.2;
    }

    // OpenVFX curved kick ribbon fade
    if (this.kickRibbonTimer > 0) {
      this.kickRibbonTimer = Math.max(0, this.kickRibbonTimer - dt);
      const t = this.kickRibbonTimer / Math.max(0.05, this.kickRibbonDur);
      const rMat = this.kickRibbon.material as THREE.MeshBasicMaterial;
      rMat.opacity = t * 0.92;
      this.kickRibbon.scale.setScalar((1.38 - t * 0.38) * Math.max(0.6, this.intensity));
      this.kickRibbon.rotation.y += dt * 6.5;
    }

    // Animated 8x8 flipbook sprite sheets
    for (let i = this.flipbooks.length - 1; i >= 0; i--) {
      const fb = this.flipbooks[i];
      fb.life -= dt;
      if (fb.life <= 0) {
        this.group.remove(fb.mesh);
        fb.mat.dispose();
        this.flipbooks.splice(i, 1);
        continue;
      }
      const progress = 1 - fb.life / fb.maxLife;
      fb.mat.uniforms.uFrame.value = Math.min(fb.frameCount - 1, progress * fb.frameCount);
      fb.mat.uniforms.uOpacity.value = Math.min(1, (1 - progress) * 2.1);
      fb.mesh.scale.setScalar(fb.baseScale * (1 + progress * fb.growFactor));
      if (fb.riseSpeed !== 0) {
        fb.mesh.position.y += fb.riseSpeed * dt;
      }
      if (fb.billboard && camera) {
        fb.mesh.quaternion.copy(camera.quaternion);
      }
    }

    // Sparks / explosion fire & smoke sprites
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
      p.mesh.scale.setScalar(p.baseScale * (p.gravity < 0 ? 1.4 - ratio * 0.4 : ratio));
      (p.mesh.material as THREE.SpriteMaterial).opacity = ratio;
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
      if (r.spinSpeed) r.mesh.rotation.z += r.spinSpeed * dt;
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

    this.flipbooks.forEach((fb) => {
      this.group.remove(fb.mesh);
      fb.mat.dispose();
    });
    this.flipbooks.length = 0;

    this.shells.forEach((sh) => {
      this.group.remove(sh.mesh);
    });
    this.shells.length = 0;

    this.clearBulletHoles();

    Object.values(this.sheetTextures).forEach((t) => t?.dispose());
    Object.values(this.kenneyTex).forEach((t) => t?.dispose());

    this.flipbookGeo.dispose();
    this.tracerGeo.dispose();
    this.ringGeo.dispose();
    this.decalRingGeo.dispose();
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
    this.kickRibbon.geometry.dispose();
    (this.kickRibbon.material as THREE.Material).dispose();
  }
}
