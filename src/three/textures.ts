import * as THREE from 'three';

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createTurntableTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const [canvas, ctx] = makeCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;

  // Radial brushed studio disc base
  const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.5);
  bg.addColorStop(0, '#222833');
  bg.addColorStop(0.58, '#171c25');
  bg.addColorStop(0.86, '#12161e');
  bg.addColorStop(1, '#0e1218');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric rings
  const radii = [0.18, 0.34, 0.50, 0.66, 0.80, 0.90, 0.955];
  radii.forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r * cx, 0, Math.PI * 2);
    ctx.strokeStyle =
      idx === 5
        ? 'rgba(245, 158, 11, 0.58)'
        : idx === 4
          ? 'rgba(255, 255, 255, 0.16)'
          : 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = idx === 5 ? 3.5 : 1.6;
    ctx.stroke();
  });

  // Degree tick marks around outer bezel
  for (let deg = 0; deg < 360; deg += 5) {
    const rad = (deg * Math.PI) / 180;
    const isMajor = deg % 45 === 0;
    const isMid = deg % 15 === 0;
    const inner = cx * (isMajor ? 0.855 : isMid ? 0.875 : 0.888);
    const outer = cx * 0.90;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * inner, cy + Math.sin(rad) * inner);
    ctx.lineTo(cx + Math.cos(rad) * outer, cy + Math.sin(rad) * outer);
    ctx.strokeStyle = isMajor ? 'rgba(245, 158, 11, 0.72)' : 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = isMajor ? 2.6 : 1.2;
    ctx.stroke();
  }

  // Axis crosshairs (subtle front/side calibration)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - cx * 0.80, cy);
  ctx.lineTo(cx + cx * 0.80, cy);
  ctx.moveTo(cx, cy - cy * 0.80);
  ctx.lineTo(cx, cy + cy * 0.80);
  ctx.stroke();

  // Forward arrow pointing +Z (bottom in canvas space maps to +Z)
  ctx.beginPath();
  ctx.moveTo(cx, cy + cx * 0.83);
  ctx.lineTo(cx - 18, cy + cx * 0.75);
  ctx.lineTo(cx + 18, cy + cx * 0.75);
  ctx.closePath();
  ctx.fillStyle = 'rgba(245, 158, 11, 0.78)';
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(maxAnisotropy, 8);
  texture.needsUpdate = true;
  return texture;
}

export function createArenaFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);

  ctx.fillStyle = '#151922';
  ctx.fillRect(0, 0, size, size);

  // Subtle concrete grain noise
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 18 + Math.floor(Math.random() * 20);
    ctx.fillStyle = `rgba(${v + 4}, ${v + 8}, ${v + 15}, 0.25)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Tile seams
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.055)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    const pos = (i * size) / 4;
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, size);
    ctx.moveTo(0, pos);
    ctx.lineTo(size, pos);
    ctx.stroke();
  }

  // Major cross border
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.14)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(1.5, 1.5, size - 3, size - 3);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(14, 14);
  texture.anisotropy = Math.min(maxAnisotropy, 8);
  texture.needsUpdate = true;
  return texture;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(0.78, 'rgba(0, 0, 0, 0.08)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createGlowParticleTexture(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = makeCanvas(size, size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 240, 1)');
  grad.addColorStop(0.28, 'rgba(255, 198, 92, 0.92)');
  grad.addColorStop(0.62, 'rgba(245, 120, 24, 0.34)');
  grad.addColorStop(1, 'rgba(245, 90, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
