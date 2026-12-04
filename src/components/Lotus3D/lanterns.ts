import * as THREE from 'three';
import { COLORS } from './config';

/** Papier de lanterne : 16 côtes verticales + centre plus lumineux (la bougie est au milieu). */
function paperTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponible');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  // Haut et bas du ballon assombris (prune foncé) : ils seront multipliés par la couleur du papier.
  g.addColorStop(0, '#2a0f22');
  g.addColorStop(0.5, '#ffffff');
  g.addColorStop(1, '#2a0f22');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  ctx.globalCompositeOperation = 'multiply';
  for (let i = 0; i < 16; i++) {
    const x = i * 32;
    const rg = ctx.createLinearGradient(x, 0, x + 32, 0);
    rg.addColorStop(0, '#6e6e6e');
    rg.addColorStop(0.5, '#ffffff');
    rg.addColorStop(1, '#6e6e6e');
    ctx.fillStyle = rg;
    ctx.fillRect(x, 0, 32, 256);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Lanternes en papier (couleur `COLORS.lanternPaper`) qui flottent au-dessus de l'étang (lumière + reflet dans l'eau).
 * @returns une fonction à appeler à chaque image avec le temps (s), pour le balancement.
 */
export function addLanterns(scene: THREE.Scene, rand: () => number): (t: number) => void {
  const paper = paperTexture();
  const paperMat = new THREE.MeshStandardMaterial({
    color: COLORS.lanternPaper,
    map: paper,
    emissive: COLORS.lanternGlow,
    emissiveMap: paper,
    emissiveIntensity: 2.4,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: COLORS.gold, metalness: 1, roughness: 0.35 });
  const cordMat = new THREE.MeshStandardMaterial({ color: '#2a1408', roughness: 0.9 });
  const profile: [number, number][] = [[0.04, -0.5], [0.26, -0.46], [0.42, -0.32], [0.5, -0.1], [0.5, 0.1], [0.42, 0.32], [0.26, 0.46], [0.04, 0.5]];
  const body = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 48);
  const cap = new THREE.CylinderGeometry(0.22, 0.27, 0.09, 32);
  const tassel = new THREE.CylinderGeometry(0.012, 0.05, 0.5, 10);
  const cord = new THREE.CylinderGeometry(0.008, 0.008, 1.6, 6);

  // 9 lanternes en arc DERRIÈRE la fleur, du côté opposé au trajet de la caméra (angles 3,0 → 5,8 rad) :
  // elles restent toujours en arrière-plan, jamais collées à l'objectif. Basses au-dessus de l'eau,
  // pour rester visibles même quand la caméra regarde vers le bas.
  const spots = [...Array(9)].map((_, i) => {
    const ang = 3.0 + (i / 8) * 2.8 + (rand() - 0.5) * 0.15;
    const r = 5.5 + rand() * 2.5;
    return { x: Math.sin(ang) * r, y: -0.15 + (r - 5.5) * 0.12 + rand() * 0.55, z: Math.cos(ang) * r, s: 0.36 + rand() * 0.14 };
  });
  const items = spots.map(({ x, y, z, s }) => {
    const g = new THREE.Group();
    const top = new THREE.Mesh(cap, goldMat);
    top.position.y = 0.5;
    const bottom = new THREE.Mesh(cap, goldMat);
    bottom.position.y = -0.5;
    bottom.rotation.x = Math.PI;
    const t = new THREE.Mesh(tassel, goldMat);
    t.position.y = -0.82;
    const c = new THREE.Mesh(cord, cordMat);
    c.position.y = 1.35;
    g.add(new THREE.Mesh(body, paperMat), top, bottom, t, c);
    g.scale.setScalar(s);
    g.position.set(x, y, z);
    scene.add(g);
    return { g, y, ph: rand() * 6.28, spin: (rand() - 0.5) * 0.2 };
  });
  // deux vraies sources de lumière chaude, pour que les lanternes éclairent l'eau et la fleur
  [2, 6].forEach((i) => items[i].g.add(new THREE.PointLight(COLORS.lanternGlow, 9, 0, 2)));

  return (t) => {
    for (const it of items) {
      it.g.position.y = it.y + Math.sin(t * 0.55 + it.ph) * 0.07;
      it.g.rotation.y = it.ph + t * it.spin;
      it.g.rotation.z = Math.sin(t * 0.4 + it.ph) * 0.03;
    }
  };
}
