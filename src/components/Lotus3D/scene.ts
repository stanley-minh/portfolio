import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { COLORS, SETTINGS } from './config';
import { addLanterns } from './lanterns';
import { createPetalTextures, createLeafTextures, createNoiseBump, createSpriteTexture, type LotusTextures } from './textures';
import {
  createPetalGeometry,
  createReceptacleGeometry,
  seedPositions,
  createStamenGeometries,
  createStemGeometry,
  createLeafGeometry,
  leafHeight,
  type LeafShape,
} from './geometry';

export interface LotusSceneOptions {
  /** Mode orbit : on peut tourner autour à la souris. */
  interactive?: boolean;
  /** Une seule image, sans animation (mouvement réduit, tests). */
  still?: boolean;
  /** 'orbit' : rotation libre (page de démo). 'scroll' : la caméra suit le défilement, via `setScroll`. */
  mode?: 'orbit' | 'scroll';
  lanterns?: boolean;
  /** Plafond de densité de pixels : 1,5 suffit en plein écran et soulage la carte graphique. */
  maxDpr?: number;
  /** 'low' : sans ombres, reflet et textures moins détaillés (téléphones, petites machines). */
  quality?: 'high' | 'low';
  /**
   * Textures du pétale et de la feuille déjà calculées (voir `loadLotusTextures`, dans un worker).
   * Absentes : elles sont calculées ici, sur le fil principal (plus simple, mais la page se fige un instant).
   */
  textures?: LotusTextures;
}

export interface LotusSceneHandle {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  /** Calcule et affiche une image. */
  render: () => void;
  /** Résolue quand les shaders sont compilés et la première image dessinée : on peut montrer le canvas. */
  ready: Promise<void>;
  /**
   * Mode scroll : p ∈ [0,1] = avancement dans la page,
   * shift = décalage horizontal du sujet (+ = vers la droite), en fraction de la largeur.
   */
  setScroll: (p: number, shift?: number) => void;
  /** Libère la mémoire de la carte graphique (à appeler au démontage). */
  dispose: () => void;
}

/** Une couronne de pétales. Les longueurs sont dans l'unité de la scène (un grand pétale ≈ 1). */
interface Whorl {
  n: number; // nombre de pétales
  length: number;
  width: number;
  tilt: number; // inclinaison vers l'extérieur (radians) : 0 = dressé
  r: number; // distance au centre
  y: number; // hauteur de la base
  bend: number;
  cup: number;
  hook: number;
  az: number; // décalage angulaire de la couronne
}

/** Générateur pseudo-aléatoire reproductible : la fleur est identique à chaque chargement. */
function rng(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/**
 * Translucidité : quand la lumière arrive DERRIÈRE la face visible d'un pétale,
 * on ajoute une part de cette lumière (le pétale « s'allume » par transparence).
 */
function addTranslucency(material: THREE.Material, amount: number): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTrans = { value: amount };
    shader.fragmentShader =
      'uniform float uTrans;\n' +
      shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
          float back = max(dot(-normal, directionalLights[i].direction), 0.0);
          reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[i].color * back * uTrans;
        }
        #endif`,
      );
  };
}

/** Eau : vrai reflet (Reflector) déformé par des vaguelettes, effet de Fresnel et reflets de lumière. */
const WaterShader = {
  name: 'LotusWater',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uTime: { value: 0 },
    uDeep: { value: new THREE.Color() },
    uFog: { value: new THREE.Color() },
    uSun: { value: new THREE.Vector3(0, 1, 0) },
    uSunColor: { value: new THREE.Color() },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vWorld;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime; uniform vec3 uDeep; uniform vec3 uFog; uniform vec3 uSun; uniform vec3 uSunColor;
    varying vec4 vUv; varying vec3 vWorld;
    void main() {
      vec2 p = vWorld.xz; float t = uTime;
      vec2 n = 0.006 * vec2(sin(p.x * 4.0 + t * 1.1), cos(p.y * 3.3 - t * 0.9));
      n += 0.004 * vec2(sin((p.x + p.y) * 7.0 - t * 1.7), cos((p.x - p.y) * 6.0 + t * 1.3));
      float d = length(p - vec2(0.05, 0.03));
      n += 0.008 * normalize(p + 1e-4) * sin(d * 16.0 - t * 2.0) * exp(-d * 0.8);
      vec4 uv = vUv; uv.xy += n * uv.w * 4.0;
      vec3 refl = texture2DProj(tDiffuse, uv).rgb;
      vec3 V = normalize(cameraPosition - vWorld);
      float fres = 0.1 + 0.9 * pow(1.0 - max(V.y, 0.0), 5.0); // Fresnel : miroir de biais, sombre de face
      vec3 col = mix(uDeep, refl * 0.85, fres);
      vec3 N = normalize(vec3(-n.x * 9.0, 1.0, -n.y * 9.0));
      vec3 R = reflect(-V, N);
      col += uSunColor * pow(max(dot(R, normalize(uSun)), 0.0), 180.0) * 0.8;
      float fog = smoothstep(5.0, 16.0, length(vWorld - cameraPosition));
      gl_FragColor = vec4(mix(col, uFog, fog), 1.0);
    }`,
};

/** Crée la scène complète dans `canvas` et lance l'animation. */
export function createLotusScene(
  canvas: HTMLCanvasElement,
  { interactive = true, still = false, mode = 'orbit', lanterns = false, maxDpr = 2, quality = 'high', textures }: LotusSceneOptions = {},
): LotusSceneHandle {
  const reduce = still || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const high = quality === 'high';
  // antialias: false : la scène est dessinée dans les images intermédiaires du post-traitement
  // (EffectComposer, plus bas), puis recopiée à l'écran par un simple rectangle plein écran.
  // L'anticrénelage de l'écran ne lisserait que ce rectangle : il coûtait de la mémoire pour rien.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxDpr));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = SETTINGS.exposure;
  renderer.shadowMap.enabled = high;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  if (COLORS.backgroundTop) {
    // ciel en dégradé vertical
    const bg = document.createElement('canvas');
    bg.width = 2;
    bg.height = 256;
    const bctx = bg.getContext('2d');
    if (bctx) {
      const grad = bctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, COLORS.backgroundTop);
      grad.addColorStop(0.75, COLORS.background);
      grad.addColorStop(1, COLORS.background);
      bctx.fillStyle = grad;
      bctx.fillRect(0, 0, 2, 256);
    }
    const sky = new THREE.CanvasTexture(bg);
    sky.colorSpace = THREE.SRGBColorSpace;
    scene.background = sky;
  } else {
    scene.background = new THREE.Color(COLORS.background);
  }
  scene.fog = new THREE.FogExp2(COLORS.background, 0.055);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.28;

  const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 60);
  camera.position.set(0.5, 2.6, 4.3);

  // ---------- Lumières ----------
  scene.add(new THREE.HemisphereLight('#a9c4e8', '#10180f', 0.35));
  const key = new THREE.DirectionalLight(COLORS.keyLight, 2.1);
  key.position.set(2.5, 4.5, 2.2);
  key.castShadow = high;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5, near: 0.5, far: 12 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  scene.add(key);
  const rim = new THREE.DirectionalLight(COLORS.rimLight, 1.7);
  rim.position.set(-2.2, 2.0, -4.0);
  scene.add(rim);
  const glow = new THREE.PointLight(COLORS.innerGlow, 0.22, 1.2, 2);
  glow.position.set(0, 0.32, 0);
  scene.add(glow);

  // ---------- Matériaux ----------
  // Textures fournies (calculées dans le worker) ou, à défaut, calculées ici. En qualité basse,
  // demi-résolution : 4 fois moins de pixels à calculer et à envoyer à la carte graphique.
  const texScale = high ? 1 : 0.5;
  const petalTex = textures?.petal ?? createPetalTextures(texScale);
  const petalMat = new THREE.MeshPhysicalMaterial({
    map: petalTex.map,
    bumpMap: petalTex.bumpMap,
    bumpScale: 1.2,
    roughness: 0.55,
    sheen: 0.7,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color(COLORS.sheen),
    side: THREE.DoubleSide,
    emissive: new THREE.Color(COLORS.petalTip),
    emissiveIntensity: 0.025,
  });
  addTranslucency(petalMat, 0.32);
  const noiseBump = createNoiseBump();
  const receptacleMat = new THREE.MeshStandardMaterial({ color: COLORS.receptacle, roughness: 0.65, bumpMap: noiseBump, bumpScale: 1.5 });
  const seedMat = new THREE.MeshStandardMaterial({ color: COLORS.seed, roughness: 0.45 });
  const holeMat = new THREE.MeshStandardMaterial({ color: COLORS.receptacleDark, roughness: 0.9 });
  const filamentMat = new THREE.MeshStandardMaterial({ color: COLORS.filament, roughness: 0.6 });
  const antherMat = new THREE.MeshStandardMaterial({ color: COLORS.anther, roughness: 0.5, emissive: COLORS.anther, emissiveIntensity: 0.05 });
  const tipMat = new THREE.MeshStandardMaterial({ color: COLORS.appendage, roughness: 0.6 });
  const stemMat = new THREE.MeshStandardMaterial({ color: COLORS.stem, roughness: 0.55, bumpMap: noiseBump, bumpScale: 2 });
  const leafTex = textures?.leaf ?? createLeafTextures(texScale);
  const leafMat = new THREE.MeshPhysicalMaterial({
    map: leafTex.map,
    bumpMap: leafTex.bumpMap,
    bumpScale: 2,
    roughness: 0.7,
    sheen: 0.3,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(COLORS.leafSheen),
    side: THREE.DoubleSide,
  });
  addTranslucency(leafMat, 0.12);
  // Gouttes : une bille brillante et translucide. Pas de vraie réfraction (`transmission`) :
  // pour quelques gouttes de 2 ou 3 pixels, elle obligeait three.js à redessiner TOUTE la scène
  // une fois de plus à chaque image (et une autre fois dans le reflet de l'eau).
  const dropMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.45 });

  // ---------- La fleur ----------
  const flower = new THREE.Group();
  scene.add(flower);
  const rand = rng(20261128);
  const animated: { g: THREE.Group; base: number; phase: number; amp: number }[] = [];

  function addWhorls(parent: THREE.Object3D, whorls: Whorl[], scale = 1): void {
    whorls.forEach((W, wi) => {
      for (let i = 0; i < W.n; i++) {
        const az = new THREE.Group();
        az.rotation.y = W.az + (i / W.n) * Math.PI * 2 + (rand() - 0.5) * 0.14;
        const tiltG = new THREE.Group();
        tiltG.position.set(0, W.y * scale, W.r * scale);
        const baseTilt = W.tilt + (rand() - 0.5) * 0.12;
        tiltG.rotation.x = baseTilt;
        const geo = createPetalGeometry({
          length: W.length * scale * (0.94 + rand() * 0.12),
          width: W.width * scale * (0.92 + rand() * 0.14),
          cup: W.cup,
          bend: W.bend,
          hook: W.hook,
          twist: (rand() - 0.5) * 0.3,
          seed: rand() * 100,
        });
        const mesh = new THREE.Mesh(geo, petalMat);
        mesh.rotation.y = Math.PI; // la face creuse (+z) regarde le centre
        mesh.castShadow = mesh.receiveShadow = high;
        tiltG.add(mesh);
        az.add(tiltG);
        parent.add(az);
        animated.push({ g: tiltG, base: baseTilt, phase: rand() * 6.28, amp: 0.02 + wi * 0.006 });
      }
    });
  }
  // 4 couronnes : de l'extérieur (ouvert, presque à plat) à l'intérieur (dressé)
  addWhorls(flower, [
    { n: 8, length: 1.0, width: 0.31, tilt: 1.25, r: 0.17, y: -0.07, bend: 0.32, cup: 0.5, hook: 0.1, az: 0.0 },
    { n: 7, length: 0.97, width: 0.32, tilt: 0.98, r: 0.155, y: -0.03, bend: 0.22, cup: 0.55, hook: 0.14, az: 0.42 },
    { n: 6, length: 0.9, width: 0.31, tilt: 0.72, r: 0.145, y: 0.0, bend: 0.12, cup: 0.6, hook: 0.2, az: 0.17 },
    { n: 5, length: 0.78, width: 0.29, tilt: 0.5, r: 0.135, y: 0.03, bend: 0.05, cup: 0.65, hook: 0.26, az: 0.73 },
  ]);

  // Calice : petite coupe claire sous les pétales, qui bouche les vides entre les couronnes
  const calyxProfile: [number, number][] = [[0.03, -0.22], [0.1, -0.17], [0.17, -0.1], [0.2, -0.04], [0.19, 0.0]];
  const calyx = new THREE.Mesh(
    new THREE.LatheGeometry(calyxProfile.map(([x, y]) => new THREE.Vector2(x, y)), 48),
    new THREE.MeshStandardMaterial({ color: COLORS.petalBase, roughness: 0.6, side: THREE.DoubleSide, emissive: COLORS.petalMid, emissiveIntensity: 0.06 }),
  );
  calyx.receiveShadow = high;
  flower.add(calyx);

  // Cœur de la fleur, un peu surélevé : réceptacle + graines + étamines
  const center = new THREE.Group();
  center.position.y = 0.1;
  center.scale.setScalar(1.2);
  flower.add(center);
  const receptacle = new THREE.Mesh(createReceptacleGeometry(), receptacleMat);
  receptacle.castShadow = receptacle.receiveShadow = high;
  center.add(receptacle);
  const seeds = seedPositions();
  const seedMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.017, 16, 10), seedMat, seeds.length);
  const holeMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.024, 20).rotateX(-Math.PI / 2), holeMat, seeds.length);
  const dummy = new THREE.Object3D();
  seeds.forEach((p, i) => {
    dummy.position.set(p.x, p.y - 0.004, p.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 0.55, 1);
    dummy.updateMatrix();
    seedMesh.setMatrixAt(i, dummy.matrix);
    dummy.position.set(p.x, p.y + 0.0015, p.z);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    holeMesh.setMatrixAt(i, dummy.matrix);
  });
  center.add(holeMesh, seedMesh);

  // Étamines : une géométrie, 230 copies (InstancedMesh = un seul appel de dessin)
  const st = createStamenGeometries();
  const COUNT = 230;
  const filaments = new THREE.InstancedMesh(st.filament, filamentMat, COUNT);
  const anthers = new THREE.InstancedMesh(st.anther, antherMat, COUNT);
  const tips = new THREE.InstancedMesh(st.tip, tipMat, COUNT);
  for (let i = 0; i < COUNT; i++) {
    const th = (i / COUNT) * Math.PI * 2 * 7.0 + rand() * 0.2; // spirale
    const rb = 0.09 + rand() * 0.05;
    dummy.position.set(Math.cos(th) * rb, -0.03 + rand() * 0.11, Math.sin(th) * rb);
    dummy.rotation.set(0, -th, 0.15 + (rand() - 0.5) * 0.5);
    const s = 0.85 + rand() * 0.4;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    filaments.setMatrixAt(i, dummy.matrix);
    anthers.setMatrixAt(i, dummy.matrix);
    tips.setMatrixAt(i, dummy.matrix);
  }
  for (const m of [filaments, anthers, tips]) {
    m.castShadow = m.receiveShadow = high;
    center.add(m);
  }

  // Tige
  const WL = SETTINGS.waterLevel;
  const stem = new THREE.Mesh(createStemGeometry([[0, -0.14, 0], [0.01, -0.35, 0.02], [0.05, -0.6, 0.05], [0.12, -1.1, 0.08]]), stemMat);
  stem.castShadow = high;
  scene.add(stem);

  // ---------- Bouton fermé ----------
  const bud = new THREE.Group();
  bud.position.set(-1.25, 0.18, -0.95);
  bud.rotation.set(0.12, 0.6, -0.1);
  addWhorls(bud, [
    { n: 5, length: 0.62, width: 0.21, tilt: 0.1, r: 0.03, y: -0.02, bend: -0.12, cup: 0.85, hook: 0.5, az: 0 },
    { n: 5, length: 0.6, width: 0.2, tilt: 0.04, r: 0.02, y: 0.0, bend: -0.14, cup: 0.9, hook: 0.55, az: 0.63 },
  ]);
  scene.add(bud);
  const budStem = new THREE.Mesh(createStemGeometry([[-1.25, 0.16, -0.95], [-1.22, -0.1, -0.92], [-1.15, -0.5, -0.88], [-1.1, -1.1, -0.85]], 0.022), stemMat);
  budStem.castShadow = high;
  scene.add(budStem);

  // ---------- Feuilles + gouttes d'eau ----------
  const dropGeo = new THREE.SphereGeometry(1, 24, 16);
  interface LeafPlacement {
    x: number;
    y: number;
    z: number;
    radius: number;
    cup: number;
    wave: number;
    rotY?: number;
    tilt?: number;
    drops?: number;
  }
  function addLeaf({ x, y, z, radius, cup, wave, rotY = 0, tilt = 0, drops = 0 }: LeafPlacement): void {
    const shape: LeafShape = { cup, wave, seed: rand() * 10 };
    const leaf = new THREE.Mesh(createLeafGeometry(shape), leafMat);
    leaf.scale.setScalar(radius);
    leaf.position.set(x, y, z);
    leaf.rotation.set(tilt, rotY, 0);
    leaf.castShadow = leaf.receiveShadow = high;
    scene.add(leaf);
    for (let i = 0; i < drops; i++) {
      const r = Math.sqrt(rand()) * 0.75;
      const th = rand() * Math.PI * 2;
      const s = (0.012 + rand() * 0.03) / radius;
      const drop = new THREE.Mesh(dropGeo, dropMat);
      drop.scale.set(s, s * 0.7, s);
      drop.position.set(Math.cos(th) * r, leafHeight(r, th, shape) + s * 0.6, Math.sin(th) * r);
      leaf.add(drop);
    }
  }
  addLeaf({ x: 1.55, y: WL + 0.006, z: 0.55, radius: 1.05, cup: 0.05, wave: 0.03, rotY: 0.4, drops: 9 });
  addLeaf({ x: -1.45, y: WL + 0.006, z: 0.85, radius: 0.85, cup: 0.04, wave: 0.035, rotY: 1.3, drops: 6 });
  addLeaf({ x: 0.35, y: WL + 0.006, z: -1.75, radius: 1.15, cup: 0.05, wave: 0.03, rotY: 2.2, drops: 5 });
  addLeaf({ x: 1.7, y: -0.02, z: -1.35, radius: 0.95, cup: 0.32, wave: 0.06, rotY: 0.9, tilt: 0.12, drops: 4 }); // feuille dressée
  scene.add(new THREE.Mesh(createStemGeometry([[1.7, -0.02, -1.35], [1.66, -0.3, -1.3], [1.6, -0.8, -1.25]], 0.022), stemMat));

  // ---------- Eau ----------
  const size = new THREE.Vector2();
  const reflectorSize = high ? 1024 : 512;
  const water = new Reflector(new THREE.PlaneGeometry(40, 40), {
    shader: WaterShader,
    textureWidth: reflectorSize,
    textureHeight: reflectorSize,
    clipBias: 0.003,
  });
  const waterMat = water.material as THREE.ShaderMaterial;
  waterMat.uniforms.uDeep.value.set(COLORS.waterDeep);
  waterMat.uniforms.uFog.value.set(COLORS.background);
  waterMat.uniforms.uSun.value.copy(key.position).normalize();
  waterMat.uniforms.uSunColor.value.set(COLORS.keyLight);
  water.rotation.x = -Math.PI / 2;
  water.position.y = WL;
  scene.add(water);

  const updateLanterns = lanterns ? addLanterns(scene, rand) : null;

  // ---------- Pollen en suspension ----------
  const P = high ? 160 : 70;
  const pp = new Float32Array(P * 3);
  const pollenPhase: number[] = [];
  for (let i = 0; i < P; i++) {
    pp[i * 3] = (rand() - 0.5) * 3;
    pp[i * 3 + 1] = WL + rand() * 1.8;
    pp[i * 3 + 2] = (rand() - 0.5) * 3;
    pollenPhase.push(rand() * 6.28);
  }
  const pollenGeo = new THREE.BufferGeometry();
  pollenGeo.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  scene.add(
    new THREE.Points(
      pollenGeo,
      new THREE.PointsMaterial({ map: createSpriteTexture(), color: '#ffe2a6', size: 0.022, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }),
    ),
  );

  // ---------- Post-traitement : halo (bloom) puis conversion des couleurs pour l'écran ----------
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(512, 512), SETTINGS.bloom.strength, SETTINGS.bloom.radius, SETTINGS.bloom.threshold));
  composer.addPass(new OutputPass());

  // ---------- Caméra ----------
  let controls: OrbitControls | null = null;
  if (mode === 'orbit') {
    controls = new OrbitControls(camera, canvas);
    controls.target.set(0, 0.08, 0);
    Object.assign(controls, {
      enableDamping: true,
      dampingFactor: 0.06,
      enablePan: false,
      minDistance: 1.8,
      maxDistance: 7,
      minPolarAngle: 0.55,
      maxPolarAngle: 1.42,
      autoRotate: !reduce,
      autoRotateSpeed: SETTINGS.autoRotateSpeed,
      enabled: interactive,
    });
    controls.update();
  }
  // Mode scroll : valeurs voulues (p, shift) et valeurs lissées (cp, cshift), qui les rattrapent en douceur.
  const view = { p: 0, shift: 0, cp: 0, cshift: 0 };
  const target = new THREE.Vector3(0, 0.08, 0);
  function placeCamera(smoothing: number): void {
    view.cp += (view.p - view.cp) * smoothing;
    view.cshift += (view.shift - view.cshift) * smoothing;
    const p = view.cp;
    const az = 0.12 + p * 2.3; // tour de ~130° autour de la fleur
    const dist = 4.6 - Math.sin(p * Math.PI) * 1.3; // se rapproche au milieu de la page
    const h = 2.5 - p * 1.35; // descend vers l'eau pour montrer le reflet
    camera.position.set(Math.sin(az) * dist, h, Math.cos(az) * dist);
    camera.lookAt(target);
    const w = canvas.clientWidth || 1;
    const hh = canvas.clientHeight || 1;
    camera.setViewOffset(w, hh, -view.cshift * w, 0, w, hh); // décale le sujet sans bouger la caméra
  }

  function resize(): void {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.getDrawingBufferSize(size);
    water.getRenderTarget().setSize(Math.min(reflectorSize * 1.5, size.x), Math.min(reflectorSize * 1.5, size.y));
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  // ---------- Animation ----------
  const timer = new THREE.Timer();
  let raf = 0;
  function tick(): void {
    timer.update();
    const t = reduce ? 2 : timer.getElapsed();
    for (const a of animated) a.g.rotation.x = a.base + Math.sin(t * 0.6 + a.phase) * a.amp; // les pétales « respirent »
    flower.rotation.z = Math.sin(t * 0.45) * 0.02;
    flower.rotation.x = Math.sin(t * 0.37) * 0.015;
    bud.rotation.z = -0.1 + Math.sin(t * 0.5 + 1) * 0.02;
    waterMat.uniforms.uTime.value = t;
    const arr = pollenGeo.attributes.position.array;
    for (let i = 0; i < P; i++) {
      arr[i * 3 + 1] += 0.0006;
      arr[i * 3] += Math.sin(t * 0.3 + pollenPhase[i]) * 0.0004;
      if (arr[i * 3 + 1] > WL + 1.9) arr[i * 3 + 1] = WL + 0.02;
    }
    pollenGeo.attributes.position.needsUpdate = true;
    if (updateLanterns) updateLanterns(t);
    if (controls) controls.update();
    else placeCamera(reduce ? 1 : 0.08);
    composer.render();
    if (!reduce) raf = requestAnimationFrame(tick);
  }

  // ---------- Premier rendu, sans figer la page ----------
  // Au premier render(), le navigateur compile tous les shaders (petits programmes de la carte
  // graphique) d'un coup : plusieurs centaines de ms pendant lesquelles la page ne répond plus.
  // compileAsync les prépare à l'avance, en parallèle quand le navigateur le permet
  // (extension KHR_parallel_shader_compile) ; on ne dessine qu'une fois tout prêt.
  // La scène est dessinée dans une image intermédiaire du composer, pas à l'écran : on vise
  // cette même cible pendant la compilation, sinon les shaders préparés ne seraient pas les bons.
  let started = false;
  let disposed = false;
  renderer.setRenderTarget(composer.readBuffer);
  const compiling = renderer.compileAsync(scene, camera);
  renderer.setRenderTarget(null);
  const ready = compiling
    .catch(() => undefined) // échec improbable : le premier render() compilera, comme avant
    .then(() => {
      if (disposed) return;
      started = true;
      tick();
    });

  return {
    renderer,
    scene,
    camera,
    render: tick,
    ready,
    setScroll(p, shift = 0) {
      view.p = p;
      view.shift = shift;
      if (reduce && started) tick(); // sans animation continue, on redessine à la demande
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls?.dispose();
      composer.dispose();
      pmrem.dispose();
      // Libère géométries, matériaux et textures : renderer.dispose() seul ne le fait pas.
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
          obj.geometry.dispose();
          const mats: THREE.Material[] = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            for (const value of Object.values(m)) if (value instanceof THREE.Texture) value.dispose();
            m.dispose();
          }
        }
      });
      water.dispose();
      renderer.dispose();
    },
  };
}
