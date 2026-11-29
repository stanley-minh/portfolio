import * as THREE from 'three';

/** Réglages de forme d'un pétale (longueur et largeur dans l'unité de la scène). */
export interface PetalOptions {
  length?: number;
  /** Demi-largeur maximale. */
  width?: number;
  /** Creux en cuillère. */
  cup?: number;
  /** Courbure vers l'extérieur. */
  bend?: number;
  /** Retour de la pointe vers l'intérieur. */
  hook?: number;
  /** Torsion le long du pétale (radians). */
  twist?: number;
  seed?: number;
  /** Résolution de la grille (u = longueur, v = largeur). */
  nu?: number;
  nv?: number;
}

/**
 * Pétale de lotus = surface paramétrée (u, v).
 *  u ∈ [0,1] : de la base à la pointe     v ∈ [-1,1] : d'un bord à l'autre
 * Repère local : x = largeur, y = longueur, z = profondeur (+z = face intérieure, creuse).
 */
export function createPetalGeometry({
  length = 1,
  width = 0.3,
  cup = 0.55,
  bend = 0.2,
  hook = 0.15,
  twist = 0,
  seed = 0,
  nu = 56,
  nv = 30,
}: PetalOptions = {}): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < nu; i++) {
    const u = i / (nu - 1);
    // largeur : obovale (plus large vers 60 %), pointue au bout, étroite à la base
    const w = width * Math.pow(Math.sin(Math.PI * Math.pow(u, 1.3)), 0.6) * (1 + 0.04 * Math.sin(u * 9 + seed));
    for (let j = 0; j < nv; j++) {
      const v = (j / (nv - 1)) * 2 - 1;
      const x = v * w;
      const y = u * length;
      const z =
        -bend * length * u * u + // se recourbe vers l'extérieur
        hook * length * 0.2 * Math.pow(Math.max(0, u - 0.78) / 0.22, 2) + // pointe qui revient vers l'intérieur
        cup * w * v * v + // creux en cuillère
        0.012 * length * Math.sin(u * 14 + seed) * Math.pow(Math.abs(v), 3); // bord légèrement ondulé
      const a = twist * u;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      pos.push(x * ca - z * sa, y, x * sa + z * ca);
      uv.push((v + 1) / 2, u);
    }
  }
  for (let i = 0; i < nu - 1; i++) {
    for (let j = 0; j < nv - 1; j++) {
      const a = i * nv + j;
      const b = a + nv;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setIndex(idx);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/** Réceptacle : profil (rayon, hauteur) tourné autour de l'axe Y, dessus presque plat. */
export function createReceptacleGeometry(): THREE.LatheGeometry {
  const profile: [number, number][] = [
    [0.035, -0.16], [0.05, -0.1], [0.075, -0.03], [0.105, 0.05], [0.14, 0.13], [0.162, 0.175],
    [0.168, 0.19], [0.162, 0.202], [0.13, 0.209], [0.08, 0.213], [0.03, 0.215], [0.0, 0.215],
  ];
  const g = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 96);
  g.computeVertexNormals();
  return g;
}

/** Positions des graines sur le dessus du réceptacle (anneaux concentriques). */
export function seedPositions(): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  const rings: [number, number][] = [[0, 1], [0.048, 7], [0.093, 12], [0.135, 17]];
  rings.forEach(([r, n], k) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + k * 0.4;
      out.push(new THREE.Vector3(Math.cos(a) * r, 0.213 - r * r * 0.12, Math.sin(a) * r));
    }
  });
  return out;
}

/** Étamine dans un repère local : part de l'origine, monte et s'écarte vers +x. */
export function createStamenGeometries(): { filament: THREE.TubeGeometry; anther: THREE.TubeGeometry; tip: THREE.SphereGeometry } {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.035, 0.07, 0),
    new THREE.Vector3(0.085, 0.135, 0),
    new THREE.Vector3(0.145, 0.175, 0),
    new THREE.Vector3(0.2, 0.19, 0),
  ]);
  /** Un morceau de la courbe, de a à b (0 à 1). */
  const sub = (a: number, b: number, n = 8) =>
    new THREE.CatmullRomCurve3([...Array(n + 1)].map((_, i) => curve.getPoint(a + (b - a) * (i / n))));
  const filament = new THREE.TubeGeometry(sub(0, 0.5), 16, 0.0032, 5, false);
  const anther = new THREE.TubeGeometry(sub(0.46, 0.95), 16, 0.0068, 6, false);
  const tip = new THREE.SphereGeometry(0.0095, 8, 6);
  const e = curve.getPoint(0.97);
  tip.translate(e.x, e.y, e.z);
  return { filament, anther, tip };
}

/** Tige courbe (tube) qui plonge dans l'eau. */
export function createStemGeometry(points: [number, number, number][], radius = 0.028): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  return new THREE.TubeGeometry(curve, 64, radius, 12, false);
}

/** Forme d'une feuille : creux et ondulation du bord. */
export interface LeafShape {
  cup: number;
  wave: number;
  seed: number;
}

/**
 * Hauteur d'un point de la feuille, selon son rayon r (0 à 1) et son angle θ :
 * creux (cup·r²) + bord ondulé (sinus en θ, surtout près du bord, d'où r⁴ et r⁶).
 */
export function leafHeight(r: number, th: number, { cup, wave, seed }: LeafShape): number {
  return cup * r * r + wave * Math.sin(th * 6 + seed) * Math.pow(r, 4) + wave * 0.4 * Math.sin(th * 13 + seed * 2) * Math.pow(r, 6);
}

/** Feuille de lotus : disque subdivisé (RingGeometry) déformé par `leafHeight`. */
export function createLeafGeometry(shape: LeafShape): THREE.RingGeometry {
  const g = new THREE.RingGeometry(0.004, 1, 160, 36);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    p.setY(i, leafHeight(Math.sqrt(x * x + z * z), Math.atan2(z, x), shape));
  }
  g.computeVertexNormals();
  return g;
}
