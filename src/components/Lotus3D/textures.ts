import * as THREE from 'three';
import { COLORS, type LotusColors } from './config';
import { leafPixels, makeNoise, petalPixels, type Pixels } from './texturePixels';

/** Crée un canvas 2D. `getContext` peut renvoyer `null` (navigateur très ancien) : on le signale clairement. */
function makeCanvas(width: number, height: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponible');
  return { canvas, ctx };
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

/** Les deux grandes textures de la scène, calculées ensemble (dans le worker, ou sur place). */
export interface LotusTextures {
  petal: SurfaceTextures;
  leaf: SurfaceTextures;
}

/** Message envoyé au worker : les couleurs du thème et la résolution voulue. */
export interface TextureJob {
  colors: LotusColors;
  scale: number;
}

/** Réponse du worker : les pixels calculés. */
export interface TextureResult {
  petal: Pixels;
  leaf: Pixels;
}

/** Pose des pixels déjà calculés dans deux canvas (couleur + relief) et en fait des textures. */
function toSurfaceTextures({ width, height, color, bump }: Pixels): SurfaceTextures {
  const col = makeCanvas(width, height);
  const rel = makeCanvas(width, height);
  const cimg = col.ctx.createImageData(width, height);
  const bimg = rel.ctx.createImageData(width, height);
  cimg.data.set(color);
  bimg.data.set(bump);
  col.ctx.putImageData(cimg, 0, 0);
  rel.ctx.putImageData(bimg, 0, 0);
  return { map: toTexture(col.canvas, true), bumpMap: toTexture(rel.canvas, false) };
}

/** Texture du pétale, calculée sur place (fil principal). Voir `petalPixels`. */
export function createPetalTextures(scale = 1): SurfaceTextures {
  return toSurfaceTextures(petalPixels(COLORS, scale));
}

/** Texture de la feuille, calculée sur place (fil principal). Voir `leafPixels`. */
export function createLeafTextures(scale = 1): SurfaceTextures {
  return toSurfaceTextures(leafPixels(COLORS, scale));
}

/**
 * Calcule les textures du pétale et de la feuille dans un Web Worker, sans bloquer la page.
 *
 * - Les couleurs sont lues ICI, au moment de l'appel : appeler `applyTheme` avant.
 * - Si le worker ne peut pas démarrer ou plante, on retombe sur le calcul sur place :
 *   plus lent, mais le lotus s'affiche quand même.
 * - `signal` (AbortController) : si le composant disparaît en route, le worker est arrêté
 *   et la promesse est rejetée avec `signal.reason`.
 *
 * @param scale résolution relative des textures (1 = pleine, 0,5 = 4 fois moins de pixels).
 */
export function loadLotusTextures(scale: number, signal: AbortSignal): Promise<LotusTextures> {
  const onMainThread = (): LotusTextures => ({ petal: createPetalTextures(scale), leaf: createLeafTextures(scale) });

  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    let worker: Worker;
    try {
      // new URL(…, import.meta.url) : Vite repère ce motif et compile le worker en fichier séparé.
      worker = new Worker(new URL('./textures.worker.ts', import.meta.url), { type: 'module' });
    } catch {
      resolve(onMainThread()); // pas de worker possible (navigateur ancien, politique de sécurité)
      return;
    }

    const onAbort = () => {
      stop();
      reject(signal.reason);
    };
    const stop = () => {
      worker.terminate();
      signal.removeEventListener('abort', onAbort);
    };
    signal.addEventListener('abort', onAbort, { once: true });

    worker.onmessage = ({ data }: MessageEvent<TextureResult>) => {
      stop();
      resolve({ petal: toSurfaceTextures(data.petal), leaf: toSurfaceTextures(data.leaf) });
    };
    worker.onerror = (event) => {
      event.preventDefault(); // on gère l'erreur nous-mêmes : pas de message rouge dans la console
      stop();
      console.warn('[Lotus3D] Worker indisponible, textures calculées sur place.');
      resolve(onMainThread());
    };

    const job: TextureJob = { colors: { ...COLORS }, scale };
    worker.postMessage(job);
  });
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
