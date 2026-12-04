/**
 * Calcul des pixels des textures du lotus (pétale, feuille), en JavaScript pur.
 *
 * Ce fichier n'utilise NI le DOM NI three.js : il peut donc tourner dans un Web Worker
 * (voir textures.worker.ts), sur un autre cœur du processeur, sans bloquer la page.
 * Les couleurs sont passées en paramètre : un worker ne partage pas les variables
 * du fil principal (le thème appliqué avec `applyTheme` n'existe pas de son côté).
 */
import type { LotusColors } from './config';

/** Une couleur en composantes [rouge, vert, bleu], de 0 à 255. */
type RGB = [number, number, number];

/** Les pixels d'une surface : une image couleur et une image de relief (bump), en RGBA. */
export interface Pixels {
  width: number;
  height: number;
  color: Uint8ClampedArray<ArrayBuffer>;
  bump: Uint8ClampedArray<ArrayBuffer>;
}

const hex = (c: string): RGB => {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/**
 * Comme `mix`, mais écrit le résultat dans `out` au lieu de créer un nouveau tableau.
 * Dans une boucle d'un million de pixels, un `mix` crée un million de petits tableaux
 * que le ramasse-miettes (garbage collector) doit ensuite libérer : ici, zéro.
 * `out` peut être `a` lui-même (chaque composante ne lit que sa propre case).
 */
const mixInto = (out: RGB, a: RGB, b: RGB, t: number): RGB => {
  out[0] = a[0] + (b[0] - a[0]) * t;
  out[1] = a[1] + (b[1] - a[1]) * t;
  out[2] = a[2] + (b[2] - a[2]) * t;
  return out;
};
/** Transition douce de 0 à 1 entre e0 et e1 (la « smoothstep » des shaders). */
const smooth = (e0: number, e1: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** Bruit « valeur » 2D reproductible, pour casser l'aspect trop parfait (grain, marbrures). */
export function makeNoise(seed = 1): (x: number, y: number) => number {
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
  // Créée une seule fois (et non à chaque appel du bruit, soit des millions de fois).
  const r = (a: number, b: number) => p[p[a] + b] / 255;
  return (x, y) => {
    const fx = Math.floor(x);
    const fy = Math.floor(y);
    const xi = fx & 255;
    const yi = fy & 255;
    const xf = x - fx;
    const yf = y - fy;
    const u = fade(xf);
    const v = fade(yf);
    const a = r(xi, yi) + (r(xi + 1, yi) - r(xi, yi)) * u;
    const b = r(xi, yi + 1) + (r(xi + 1, yi + 1) - r(xi, yi + 1)) * u;
    return a + (b - a) * v;
  };
}

/** Réserve les deux images RGBA d'une surface. Uint8ClampedArray borne seul chaque valeur entre 0 et 255. */
function allocate(width: number, height: number): Pixels {
  return { width, height, color: new Uint8ClampedArray(width * height * 4), bump: new Uint8ClampedArray(width * height * 4) };
}

/**
 * Pixels du pétale : u (vertical) = base → pointe, v (horizontal) = bord → bord.
 * Les nervures sont des lignes verticales dans l'espace UV : comme la largeur du pétale
 * tend vers 0 à la base et à la pointe, elles convergent naturellement sur le modèle 3D.
 *
 * Coût : proportionnel au nombre de pixels, W × H. Avec `scale` = 0,5, chaque côté est
 * divisé par 2, donc le travail par 4 (0,5 × 0,5 = 0,25).
 *
 * @param scale résolution relative (1 = 512 × 1024). Le motif reste le même : les
 *   coordonnées du bruit sont ramenées à la pleine résolution (x / scale).
 */
export function petalPixels(colors: LotusColors, scale = 1): Pixels {
  const W = Math.round(512 * scale);
  const H = Math.round(1024 * scale);
  const out = allocate(W, H);
  const base = hex(colors.petalBase);
  const mid = hex(colors.petalMid);
  const tip = hex(colors.petalTip);
  const vein = hex(colors.petalVein);
  const noise = makeNoise(7);
  const VEINS = 26;
  const k = 1 / scale;

  // Ce qui ne dépend QUE de la colonne x est calculé une fois par colonne (W fois)
  // au lieu d'une fois par pixel (W × H fois) : c'est sortir un invariant de boucle.
  const colV = new Float32Array(W); // position horizontale, de -1 (bord) à 1 (bord)
  const colEdge = new Float32Array(W); // rosissement des bords
  for (let x = 0; x < W; x++) {
    const v = (x / (W - 1)) * 2 - 1;
    colV[x] = v;
    colEdge[x] = smooth(0.6, 1.0, Math.abs(v)) * 0.45;
  }
  const rowBase: RGB = [0, 0, 0];
  const c: RGB = [0, 0, 0];

  for (let y = 0; y < H; y++) {
    // Et ce qui ne dépend QUE de la ligne y, une fois par ligne.
    const u = 1 - y / (H - 1);
    mixInto(rowBase, base, mid, smooth(0.0, 0.35, u)); // dégradé base → milieu
    const blushU = smooth(0.45, 1.0, u) * 0.9;
    const edgeU = smooth(0.25, 0.85, u);
    const veinU = (0.35 + 0.65 * smooth(0.05, 0.6, u)) * (1 - smooth(0.92, 1.0, u));
    const Y = y * k;
    for (let x = 0; x < W; x++) {
      const X = x * k;
      // la couleur de pointe gagne la pointe et les bords
      const blush = blushU + colEdge[x] * edgeU;
      const mottling = (noise(X * 0.02, Y * 0.012) - 0.5) * 0.25;
      mixInto(c, rowBase, tip, Math.min(1, Math.max(0, blush + mottling * blush)));
      // nervures fines, légèrement ondulées
      const wob = (noise(X * 0.01, Y * 0.004) - 0.5) * 0.06;
      const vf = Math.abs(Math.cos((colV[x] + wob) * Math.PI * VEINS * 0.5));
      const veinI = Math.pow(vf, 28) * veinU;
      mixInto(c, c, vein, veinI * (0.18 + 0.3 * blush));
      const g = (noise(X * 0.35, Y * 0.35) - 0.5) * 10; // grain
      const i = (y * W + x) * 4;
      out.color[i] = Math.min(255, c[0] + g);
      out.color[i + 1] = Math.min(255, c[1] + g);
      out.color[i + 2] = Math.min(255, c[2] + g);
      out.color[i + 3] = 255;
      const b = 128 + veinI * 90 + (noise(X * 0.12, Y * 0.06) - 0.5) * 40;
      out.bump[i] = out.bump[i + 1] = out.bump[i + 2] = b;
      out.bump[i + 3] = 255;
    }
  }
  return out;
}

/**
 * Pixels de la feuille de lotus vue de dessus : nervures rayonnantes qui se divisent vers le bord.
 * @param scale résolution relative (1 = 1024 × 1024), comme pour `petalPixels`.
 */
export function leafPixels(colors: LotusColors, scale = 1): Pixels {
  const N = Math.round(1024 * scale);
  const out = allocate(N, N);
  const leaf = hex(colors.leaf);
  const center = hex(colors.leafCenter);
  const edge = hex(colors.leafEdge);
  const veinC = hex(colors.leafVein);
  // Les marbrures sombres : une couleur constante, calculée une fois (et non à chaque pixel).
  const shade = mix(leaf, [20, 40, 28], 0.5);
  const noise = makeNoise(3);
  const k = 1 / scale;
  /** Intensité (0 à 1) d'une nervure rayonnante, d'après la distance d'arc à la plus proche. */
  const veinAt = (theta: number, r: number, count: number, width: number) => {
    const f = (theta / (Math.PI * 2)) * count;
    const d = (Math.abs(f - Math.round(f)) / count) * Math.PI * 2 * r;
    return 1 - smooth(0, width, d);
  };
  const c: RGB = [0, 0, 0];
  for (let y = 0; y < N; y++) {
    const dy = (y / (N - 1)) * 2 - 1; // ne dépend que de la ligne
    const Y = y * k;
    for (let x = 0; x < N; x++) {
      const dx = (x / (N - 1)) * 2 - 1;
      const X = x * k;
      // Coordonnées polaires (rayon, angle) : les nervures rayonnent depuis le centre.
      const r = Math.sqrt(dx * dx + dy * dy);
      const th = Math.atan2(dy, dx) + Math.PI;
      const wob = (noise(X * 0.01, Y * 0.01) - 0.5) * 0.08;
      mixInto(c, center, leaf, smooth(0.02, 0.16, r));
      mixInto(c, c, edge, smooth(0.82, 1.0, r) * 0.6);
      mixInto(c, c, shade, (noise(X * 0.008, Y * 0.008) - 0.5) * 0.5 + 0.1);
      const v1 = veinAt(th + wob * 0.3, r, 21, 0.006 + 0.006 * (1 - r)) * smooth(0.05, 0.12, r);
      const v2 = veinAt(th + Math.PI / 21 + wob * 0.3, r, 21, 0.004) * smooth(0.42, 0.52, r);
      const v3 = veinAt(th + Math.PI / 42 + wob * 0.4, r, 42, 0.003) * smooth(0.7, 0.8, r);
      const v = Math.min(1, v1 + v2 * 0.8 + v3 * 0.6);
      mixInto(c, c, veinC, v * 0.55);
      const g = (noise(X * 0.4, Y * 0.4) - 0.5) * 8;
      const i = (y * N + x) * 4;
      out.color[i] = c[0] + g;
      out.color[i + 1] = c[1] + g;
      out.color[i + 2] = c[2] + g;
      out.color[i + 3] = 255;
      const b = 120 + v * 100 + (noise(X * 0.08, Y * 0.08) - 0.5) * 30;
      out.bump[i] = out.bump[i + 1] = out.bump[i + 2] = b;
      out.bump[i + 3] = 255;
    }
  }
  return out;
}
