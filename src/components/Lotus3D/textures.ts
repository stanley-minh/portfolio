import * as THREE from 'three';
import { COLORS } from './config';

/** Une couleur en composantes [rouge, vert, bleu], de 0 à 255. */
type RGB = [number, number, number];

const hex = (c: string): RGB => {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** Transition douce de 0 à 1 entre e0 et e1 (la « smoothstep » des shaders). */
const smooth = (e0: number, e1: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** Crée un canvas 2D. `getContext` peut renvoyer `null` (navigateur très ancien) : on le signale clairement. */
function makeCanvas(width: number, height: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponible');
  return { canvas, ctx };
}

/** Bruit « valeur » 2D reproductible, pour casser l'aspect trop parfait (grain, marbrures). */
function makeNoise(seed = 1): (x: number, y: number) => number {
  const p = new Uint8Array(512);
  const perm = [...Array(256).keys()];
  let s = seed;
  for (let i = 255; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const fade = (t: number) => t * t * (3 - 2 * t);
  return (x, y) => {
    const xi = Math.floor(x) & 255;
    const yi = Math.floor(y) & 255;
    const xf = x - Math.floor(x);
    const yf = y - Math.floor(y);
    const r = (a: number, b: number) => p[p[a] + b] / 255;
    const u = fade(xf);
    const v = fade(yf);
    const a = r(xi, yi) + (r(xi + 1, yi) - r(xi, yi)) * u;
    const b = r(xi, yi + 1) + (r(xi + 1, yi + 1) - r(xi, yi + 1)) * u;
    return a + (b - a) * v;
  };
}

function toTexture(canvas: HTMLCanvasElement, srgb: boolean): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Texture couleur + texture de relief (bump) d'une même surface. */
export interface SurfaceTextures {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

/**
 * Texture du pétale : u (vertical) = base → pointe, v (horizontal) = bord → bord.
 * Les nervures sont des lignes verticales dans l'espace UV : comme la largeur du pétale
 * tend vers 0 à la base et à la pointe, elles convergent naturellement sur le modèle 3D.
 */
export function createPetalTextures(): SurfaceTextures {
  const W = 512;
  const H = 1024;
  const col = makeCanvas(W, H);
  const bump = makeCanvas(W, H);
  const cimg = col.ctx.createImageData(W, H);
  const bimg = bump.ctx.createImageData(W, H);
  const base = hex(COLORS.petalBase);
  const mid = hex(COLORS.petalMid);
  const tip = hex(COLORS.petalTip);
  const vein = hex(COLORS.petalVein);
  const noise = makeNoise(7);
  const VEINS = 26;
  for (let y = 0; y < H; y++) {
    const u = 1 - y / (H - 1);
    for (let x = 0; x < W; x++) {
      const v = (x / (W - 1)) * 2 - 1;
      const av = Math.abs(v);
      // dégradé base → milieu, puis la couleur de pointe gagne la pointe et les bords
      let c = mix(base, mid, smooth(0.0, 0.35, u));
      const blush = smooth(0.45, 1.0, u) * 0.9 + smooth(0.6, 1.0, av) * 0.45 * smooth(0.25, 0.85, u);
      const mottling = (noise(x * 0.02, y * 0.012) - 0.5) * 0.25;
      c = mix(c, tip, Math.min(1, Math.max(0, blush + mottling * blush)));
      // nervures fines, légèrement ondulées
      const wob = (noise(x * 0.01, y * 0.004) - 0.5) * 0.06;
      const vf = Math.abs(Math.cos((v + wob) * Math.PI * VEINS * 0.5));
      const veinI = Math.pow(vf, 28) * (0.35 + 0.65 * smooth(0.05, 0.6, u)) * (1 - smooth(0.92, 1.0, u));
      c = mix(c, vein, veinI * (0.18 + 0.3 * blush));
      const g = (noise(x * 0.35, y * 0.35) - 0.5) * 10; // grain
      const i = (y * W + x) * 4;
      cimg.data[i] = Math.min(255, c[0] + g);
      cimg.data[i + 1] = Math.min(255, c[1] + g);
      cimg.data[i + 2] = Math.min(255, c[2] + g);
      cimg.data[i + 3] = 255;
      const b = 128 + veinI * 90 + (noise(x * 0.12, y * 0.06) - 0.5) * 40;
      bimg.data[i] = bimg.data[i + 1] = bimg.data[i + 2] = b;
      bimg.data[i + 3] = 255;
    }
  }
  col.ctx.putImageData(cimg, 0, 0);
  bump.ctx.putImageData(bimg, 0, 0);
  return { map: toTexture(col.canvas, true), bumpMap: toTexture(bump.canvas, false) };
}

/** Feuille de lotus vue de dessus : nervures rayonnantes qui se divisent vers le bord. */
export function createLeafTextures(): SurfaceTextures {
  const N = 1024;
  const col = makeCanvas(N, N);
  const bump = makeCanvas(N, N);
  const cimg = col.ctx.createImageData(N, N);
  const bimg = bump.ctx.createImageData(N, N);
  const leaf = hex(COLORS.leaf);
  const center = hex(COLORS.leafCenter);
  const edge = hex(COLORS.leafEdge);
  const veinC = hex(COLORS.leafVein);
  const noise = makeNoise(3);
  /** Intensité (0 à 1) d'une nervure rayonnante, d'après la distance d'arc à la plus proche. */
  const veinAt = (theta: number, r: number, count: number, width: number) => {
    const f = (theta / (Math.PI * 2)) * count;
    const d = (Math.abs(f - Math.round(f)) / count) * Math.PI * 2 * r;
    return 1 - smooth(0, width, d);
  };
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const dx = (x / (N - 1)) * 2 - 1;
      const dy = (y / (N - 1)) * 2 - 1;
      const r = Math.sqrt(dx * dx + dy * dy);
      const th = Math.atan2(dy, dx) + Math.PI;
      const wob = (noise(x * 0.01, y * 0.01) - 0.5) * 0.08;
      let c = mix(center, leaf, smooth(0.02, 0.16, r));
      c = mix(c, edge, smooth(0.82, 1.0, r) * 0.6);
      c = mix(c, mix(leaf, [20, 40, 28], 0.5), (noise(x * 0.008, y * 0.008) - 0.5) * 0.5 + 0.1);
      const v1 = veinAt(th + wob * 0.3, r, 21, 0.006 + 0.006 * (1 - r)) * smooth(0.05, 0.12, r);
      const v2 = veinAt(th + Math.PI / 21 + wob * 0.3, r, 21, 0.004) * smooth(0.42, 0.52, r);
      const v3 = veinAt(th + Math.PI / 42 + wob * 0.4, r, 42, 0.003) * smooth(0.7, 0.8, r);
      const v = Math.min(1, v1 + v2 * 0.8 + v3 * 0.6);
      c = mix(c, veinC, v * 0.55);
      const g = (noise(x * 0.4, y * 0.4) - 0.5) * 8;
      const i = (y * N + x) * 4;
      cimg.data[i] = c[0] + g;
      cimg.data[i + 1] = c[1] + g;
      cimg.data[i + 2] = c[2] + g;
      cimg.data[i + 3] = 255;
      const b = 120 + v * 100 + (noise(x * 0.08, y * 0.08) - 0.5) * 30;
      bimg.data[i] = bimg.data[i + 1] = bimg.data[i + 2] = b;
      bimg.data[i + 3] = 255;
    }
  }
  col.ctx.putImageData(cimg, 0, 0);
  bump.ctx.putImageData(bimg, 0, 0);
  return { map: toTexture(col.canvas, true), bumpMap: toTexture(bump.canvas, false) };
}

/** Petite texture de bruit (relief du réceptacle et de la tige), répétée. */
export function createNoiseBump(size = 256, scale = 0.08): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const noise = makeNoise(11);
  for (let i = 0; i < size * size; i++) {
    const x = i % size;
    const y = (i / size) | 0;
    const b = 128 + (noise(x * scale, y * scale) - 0.5) * 120 + (noise(x * scale * 4, y * scale * 4) - 0.5) * 50;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = b;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = toTexture(canvas, false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Disque doux pour les grains de pollen en suspension. */
export function createSpriteTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.3, 'rgba(255,255,255,0.5)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return toTexture(canvas, true);
}
