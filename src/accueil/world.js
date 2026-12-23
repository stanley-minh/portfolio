/**
 * Le monde 3D de l'accueil : une rivière de nuit entre des karsts, remontée par la caméra.
 *
 * createWorld(canvas) → { frame(t, u, I) … } où
 *   t = le temps en secondes, u = l'étape du voyage (0 = accueil … 9 = contact),
 *   I = l'intro { open : ouverture du lotus, fire : la flamme, cam : recul de la caméra }, de 0 à 1.
 * Textures : public/accueil/tex (et tex/s, deux fois plus petites, pour les téléphones).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647, V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const C = h => new THREE.Color(h);
const tint = (g, c) => { const n = g.attributes.position.count, k = C(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };

export async function createWorld(cv, { cap }) {
  const phone = Math.min(innerWidth, innerHeight) < 600 || (navigator.maxTouchPoints > 1 && innerWidth < 1100);
  const R = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' });
  R.toneMapping = THREE.NoToneMapping; R.shadowMap.enabled = !phone; R.shadowMap.type = THREE.PCFShadowMap;
  const aniso = Math.min(16, R.capabilities.getMaxAnisotropy()), TL = new THREE.TextureLoader();
  const load = (n, srgb, rx = 0, ry = rx) => TL.loadAsync(`${import.meta.env.BASE_URL}accueil/tex/${phone ? 's/' : ''}${n}.webp`).then(t => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; if (rx) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); } return t; });
  const [petC, petN, leafC, leafN, silkM, silkN, rockC, rockN, waveN, noise] = await Promise.all([load('petal_c', 1), load('petal_n'), load('leaf_c', 1), load('leaf_n'), load('silk_m', 0, 1), load('silk_n', 0, 1), load('rock_c', 1, 1), load('rock_n', 0, 1), load('wave_n', 0, 1), load('noise', 0, 1)]);

  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, .1, 900); cam.layers.enable(1); // calque 1 : visible à l'écran, absent du reflet
  const U = { uT: { value: 0 }, uDawn: { value: 0 }, uMoon: { value: V(.055, .2, -1).normalize() }, uNz: { value: noise }, uFog: { value: C('#0e1f45') }, uFogD: { value: .0125 }, uFl: { value: V(0, 0, 0) }, uFlI: { value: 0 } };

  /* ---------- Le ciel : dégradé, étoiles nettes, voie lactée, lune, nuages, puis l'aube ---------- */
  const skyM = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`,
    fragmentShader: `uniform float uT,uDawn; uniform vec3 uMoon,uFog; uniform sampler2D uNz; varying vec3 vD;
      float h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
      float stars(vec3 d,float s,float th){ vec3 p=d*s,i=floor(p); float r=h3(i); if(r<th) return 0.; vec3 o=vec3(h3(i+7.),h3(i+13.),h3(i+29.))*.5+.25; vec3 sp=normalize(i+o); float px=max(length(fwidth(d)),1e-4); float a=length(d-sp)/px; float m=(r-th)/(1.-th); return exp(-a*a*mix(2.2,1.,m*m))*(.12+m*m*m*1.3)*(.82+.18*sin(uT*(1.5+r*40.)+r*900.)); }
      void main(){ vec3 d=normalize(vD); float y=max(d.y,0.);
        vec3 n=mix(vec3(.022,.05,.135),vec3(.0045,.0105,.036),pow(smoothstep(0.,.75,y),.6)); n=mix(uFog,n,smoothstep(-.01,.16,y));
        float az=dot(normalize(d.xz+1e-5),vec2(0.,-1.))*.5+.5;
        vec3 w=mix(vec3(1.5,.7,.3),vec3(.95,.4,.3),smoothstep(0.,.14,y)); w=mix(w,vec3(.36,.24,.38),smoothstep(.08,.34,y)); w=mix(w,vec3(.07,.11,.3),smoothstep(.28,.9,y)); w=mix(mix(uFog,vec3(.16,.17,.36),smoothstep(0.,.5,y)),w,.25+.75*pow(az,5.));
        vec3 c=mix(n,w,uDawn);
        float band=exp(-pow(dot(d,normalize(vec3(.62,.42,.35)))*3.2,2.)); vec2 q=d.xy*1.3+d.z*.4; float mw=texture2D(uNz,q*.9).r*texture2D(uNz,q*2.3+.3).g*3.4;
        c+=band*mw*vec3(.034,.04,.062)*smoothstep(.05,.4,y)*(1.-uDawn);
        c+=(stars(d,95.,.975)+stars(d,190.,.965)*.5+stars(d,46.,.99)*1.4)*vec3(.86,.92,1.)*smoothstep(.02,.2,y)*(1.-uDawn*.96);
        float md=acos(clamp(dot(d,uMoon),-1.,1.)); vec3 mt=normalize(cross(uMoon,vec3(0,1,0))),mb=cross(mt,uMoon); vec2 mu=vec2(dot(d,mt),dot(d,mb))/.021;
        float mr=length(mu),mf=max(fwidth(mr),.01),disc=1.-smoothstep(1.-mf,1.+mf,mr); float mare=smoothstep(.44,.6,texture2D(uNz,mat2(.8,.6,-.6,.8)*mu*.1+vec2(.23,.31)).r)*.5+ (texture2D(uNz,mu*.31+.5).r-.5)*.3; float limb=sqrt(max(0.,1.-mr*mr));
        float moonI=1.-uDawn*.75; vec3 moon=vec3(1.,.96,.88)*(1.-mare)*(.6+.4*limb)*1.55*moonI; 
        vec2 cp=d.xz/(d.y+.09)*.055+vec2(uT*.0011,0.); float cl=texture2D(uNz,cp).r*.6+texture2D(uNz,cp*2.7+uT*.0007).g*.3+texture2D(uNz,cp*7.).b*.14; cl=smoothstep(.5,.74,cl)*smoothstep(.02,.15,y)*(1.-smoothstep(.5,.9,y));
        float glow=exp(-md*9.)*.55+exp(-md*2.6)*.16; vec3 clC=mix(vec3(.02,.036,.085)+vec3(.62,.68,.8)*glow*1.1,mix(vec3(.3,.2,.34),vec3(1.7,.72,.4),pow(az,6.)*(1.-smoothstep(.05,.5,y))),uDawn);
        c+=vec3(.42,.52,.78)*(exp(-md*22.)*.5+exp(-md*5.)*.13)*moonI;
        c=mix(c,moon+c*uDawn,disc); c=mix(c,clC,cl*.72);
        gl_FragColor=vec4(c,1.); }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), skyM); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

  /* ---------- Lumières + éclairage ambiant tiré du ciel ---------- */
  const key = new THREE.DirectionalLight('#b9cdff', 1.5), rim = new THREE.DirectionalLight('#cfdcff', 1.25), fill = new THREE.DirectionalLight('#6f8fd8', .38); const hemi = new THREE.HemisphereLight('#7f9be0', '#0c1a26', .5); scene.add(key, key.target, rim, rim.target, fill, fill.target, hemi);
  if (!phone) { key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 24 }); key.shadow.bias = -.0004; key.shadow.normalBias = .02; key.shadow.radius = 5; }
  const flameL = new THREE.PointLight('#ffa348', 0, 14, 2), PL = [0, 1].map(() => new THREE.PointLight('#ff8a3c', 0, 11, 2)); scene.add(flameL, ...PL);
  const env = () => { const es = new THREE.Scene(), pm = new THREE.PMREMGenerator(R), em = skyM.clone(); em.uniforms = { ...U, uFog: { value: C('#1a3368') } }; es.add(new THREE.Mesh(sky.geometry, em));
    const soft = (x, y, z, s, c, k) => { const m = new THREE.Mesh(new THREE.SphereGeometry(s, 16, 12), new THREE.MeshBasicMaterial({ color: C(c).multiplyScalar(k) })); m.position.set(x, y, z); es.add(m); };
    soft(1.2, 3.2, -8, .9, '#dfe8ff', 14); soft(5, .4, 2, .5, '#ff9a4a', 9); soft(-5, .6, -1, .4, '#ff7a3a', 7); soft(-3, 5, 5, 1.6, '#8fb0ff', 1.6);
    scene.environment = pm.fromScene(es, .02, .1, 100).texture; scene.environmentIntensity = .75; pm.dispose(); }; env();
  scene.fog = new THREE.FogExp2(U.uFog.value, U.uFogD.value); scene.fog.color = U.uFog.value;

  /* Lumière qui traverse la matière (pétales, feuilles), pour la lune comme pour la flamme */
  const TRANS = `#include <lights_fragment_end>
    { vec3 tC=pow(diffuseColor.rgb,vec3(1.35))*uTr; vec3 gp=-vViewPosition;
    #if NUM_DIR_LIGHTS > 0
    for(int i=0;i<NUM_DIR_LIGHTS;i++) reflectedLight.directDiffuse+=tC*directionalLights[i].color*max(dot(-normal,directionalLights[i].direction)*.85+.15,0.)*.32;
    #endif
    #if NUM_POINT_LIGHTS > 0
    for(int i=0;i<NUM_POINT_LIGHTS;i++){ vec3 L=pointLights[i].position-gp; float dl=length(L); L/=max(dl,1e-3); reflectedLight.directDiffuse+=tC*pointLights[i].color*getDistanceAttenuation(dl,pointLights[i].distance,pointLights[i].decay)*max(dot(-normal,L)*.7+.3,0.)*.34; }
    #endif
    }`;
  const patch = (m, k, vPars, vNorm, vPos, fPars = '', fr = s => s) => { m.customProgramCacheKey = () => k; m.onBeforeCompile = s => { Object.assign(s.uniforms, { uT: U.uT }, m.userData.u || {});
    s.vertexShader = vPars + '\n' + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + vNorm).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vPos); s.fragmentShader = fPars + '\n' + fr(s.fragmentShader); }; return m; };

  /* ---------- Le lotus : 33 pétales fusionnés, ouverts ou fermés dans le shader ---------- */
  const r0 = rng(20261222);
  const WH = [{ n: 8, L: 1, w: .315, t: 1.36, c: -.3, r: .17, y: -.07, b: .3, cu: .46, h: .1, az: 0 }, { n: 8, L: .99, w: .32, t: 1.08, c: -.27, r: .16, y: -.04, b: .22, cu: .52, h: .14, az: .4 }, { n: 7, L: .93, w: .315, t: .82, c: -.24, r: .15, y: -.01, b: .12, cu: .58, h: .2, az: .17 }, { n: 6, L: .83, w: .295, t: .6, c: -.2, r: .14, y: .015, b: .05, cu: .63, h: .25, az: .73 }, { n: 4, L: .7, w: .26, t: .42, c: -.17, r: .13, y: .03, b: 0, cu: .68, h: .3, az: .3 }];
  function flowerGeo(nu, nv) { const P = [], T = [], K = [], A = [], B = [], X = []; let base = 0;
    WH.forEach((W, wi) => { for (let k = 0; k < W.n; k++) { const L = W.L * (.94 + r0() * .11), w = W.w * (.92 + r0() * .15), tw = (r0() - .5) * .32, sd = r0() * 100, az = W.az + k / W.n * TAU + (r0() - .5) * .15, to = W.t + (r0() - .5) * .13, ph = r0() * TAU;
      for (let i = 0; i < nu; i++) { const u = i / (nu - 1), ww = w * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 1.28))), .62) * (1 + .035 * Math.sin(u * 9 + sd)) + .0005;
        for (let j = 0; j < nv; j++) { const v = j / (nv - 1) * 2 - 1, x0 = v * ww, z0 = -W.b * L * u * u + W.h * L * .2 * Math.pow(Math.max(0, u - .78) / .22, 2) + W.cu * ww * v * v + .012 * L * Math.sin(u * 13 + sd + v * 2) * Math.pow(Math.abs(v), 3), a = tw * u;
          P.push(-(x0 * Math.cos(a) - z0 * Math.sin(a)), u * L, -(x0 * Math.sin(a) + z0 * Math.cos(a))); T.push((v + 1) / 2, u); const ao = lerp(.3, 1, ss(0, .62 - wi * .04, u)); K.push(ao, ao * lerp(.93, 1, u), ao * lerp(.9, 1, u)); A.push(az, W.r, W.y, ph); B.push(W.c, to, wi); } }
      for (let i = 0; i < nu - 1; i++) for (let j = 0; j < nv - 1; j++) { const a = base + i * nv + j, b = a + nv; X.push(a, b, a + 1, a + 1, b, b + 1); } base += nu * nv; } });
    const g = new THREE.BufferGeometry(); g.setIndex(X); [['position', P, 3], ['uv', T, 2], ['color', K, 3], ['aPet', A, 4], ['aTilt', B, 3]].forEach(([n, d, s]) => g.setAttribute(n, new THREE.Float32BufferAttribute(d, s))); g.computeVertexNormals(); { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > .5)) n.setXYZ(i, 0, 0, -1); } g.boundingSphere = new THREE.Sphere(V(0, .3, 0), 1.6); return g; }
  const FP = `attribute vec4 aPet; attribute vec3 aTilt; attribute float aBloom; uniform float uT;
    float bO(){ return smoothstep(0.,1.,clamp(aBloom*1.5-aTilt.z*.125,0.,1.)); }
    vec3 pR(vec3 p,float b){ float t=mix(aTilt.x,aTilt.y,b)+sin(uT*.8+aPet.w)*.012*b,c=cos(t),s=sin(t); p=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c); c=cos(aPet.x); s=sin(aPet.x); return vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c); }
    vec3 pT(){ float s=sin(aPet.x),c=cos(aPet.x); return vec3(aPet.y*s,aPet.z,aPet.y*c); }`;
  const FN = `float bb=bO(); objectNormal=pR(objectNormal,bb);`, FV = `{ float b2=bO(); transformed.z-=.34*(1.-b2)*position.y*position.y; transformed.x*=mix(.86,1.,b2); transformed=pR(transformed,b2)+pT(); }`;
  const petM = new THREE.MeshPhysicalMaterial({ map: petC, normalMap: petN, normalScale: new THREE.Vector2(.55, .55), vertexColors: true, roughness: .5, side: THREE.DoubleSide, ...(phone ? {} : { sheen: .55, sheenRoughness: .4, sheenColor: C('#ffd3e4') }), envMapIntensity: 1.1 });
  petM.userData.u = { uTr: { value: 1.25 } }; patch(petM, 'pet', FP, FN, FV, 'uniform float uTr;', s => s.replace('#include <lights_fragment_end>', TRANS));
  const petD = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), 'petd', FP, '', FV);
  /* le cœur : réceptacle, alvéoles, graines, étamines */
  function coreGeo(ns) { const G = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(); const add = (g, c) => { G.push(tint(g.index ? g.toNonIndexed() : g, c)); };
    const pr = [[.035, -.16], [.05, -.1], [.075, -.03], [.105, .05], [.14, .13], [.162, .175], [.169, .19], [.162, .203], [.13, .209], [.08, .213], [.03, .215], [0, .215]]; add(new THREE.LatheGeometry(pr.map(p => new THREE.Vector2(...p)), ns > 100 ? 56 : 14), '#aebb45');
    [[0, 1], [.05, 7], [.096, 12], [.136, 17]].forEach(([r, n], k) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + k * .4, y = .2135 - r * r * .3; if (ns > 100) add(new THREE.TorusGeometry(.0165, .0042, 6, 16).rotateX(Math.PI / 2).translate(Math.cos(a) * r, y, Math.sin(a) * r), '#c9d160'); if (ns > 100) add(new THREE.SphereGeometry(.0125, 10, 8).scale(1, .6, 1).translate(Math.cos(a) * r, y + .001, Math.sin(a) * r), '#e9e58d'); } });
    const cu = new THREE.CatmullRomCurve3([[0, 0, 0], [.035, .07, 0], [.085, .135, 0], [.145, .175, 0], [.2, .19, 0]].map(p => V(...p))), sub = (a, b) => new THREE.CatmullRomCurve3(Array.from({ length: 7 }, (_, i) => cu.getPoint(a + (b - a) * i / 6)));
    const fi = new THREE.TubeGeometry(sub(0, .52), ns > 100 ? 7 : 2, .0034, ns > 100 ? 4 : 3), an = new THREE.TubeGeometry(sub(.48, .94), ns > 100 ? 7 : 2, ns > 100 ? .0072 : .009, ns > 100 ? 5 : 3), e = cu.getPoint(.97), tp = new THREE.SphereGeometry(.0095, ns > 100 ? 7 : 3, ns > 100 ? 5 : 2).translate(e.x, e.y, e.z);
    for (let i = 0; i < ns; i++) { const th = i / ns * TAU * 7 + r0() * .2, rb = .09 + r0() * .05, s = .85 + r0() * .4; M.compose(V(Math.cos(th) * rb, -.03 + r0() * .11, Math.sin(th) * rb), Q.setFromEuler(E.set(0, -th, .15 + (r0() - .5) * .5)), V(s, s, s)); add(fi.clone().applyMatrix4(M), '#f6e6a6'); add(an.clone().applyMatrix4(M), '#f0b62c'); add(tp.clone().applyMatrix4(M), '#fff8e2'); }
    const g = mergeGeometries(G); g.scale(.84, 1.06, .84); g.translate(0, .1, 0); return g; }
  const coreM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55 });
  const stemM = new THREE.MeshStandardMaterial({ color: '#3c6a3a', roughness: .6, normalMap: petN, normalScale: new THREE.Vector2(.5, .5) });
  /* placement : la fleur d'accueil, puis les deux berges */
  const HERO = V(0, .2, 0), F = [], Lf = [];
  const near = [[-1.75, .3, -1.5, .5, .85], [1.95, .22, -2.6, .55, .6], [-2.3, .16, -3.6, .5, .15], [2.7, .4, -4.4, .6, .9], [-.95, .1, -3.2, .36, 0]]; near.forEach(([x, y, z, s, o]) => F.push({ x, y, z, s, o }));
  for (let i = 0; i < 46; i++) { const sd = i % 2 ? 1 : -1, z = -5 - i * 1.28 - r0(), d = 2.15 + Math.pow(r0(), 1.6) * 5; F.push({ x: sd * d, y: .1 + r0() * .5, z, s: .42 + r0() * .22, o: r0() < .3 ? .25 : 0 }); }
  const hiG = flowerGeo(44, 23), loG = flowerGeo(phone ? 9 : 13, phone ? 5 : 7), O3 = new THREE.Object3D();
  const inst = (g, m, n, o = {}) => { const k = new THREE.InstancedMesh(g, m, n); k.frustumCulled = false; k.castShadow = !phone && o.cast !== false; k.receiveShadow = !phone; if (o.layer) k.layers.set(o.layer); scene.add(k); return k; };
  const hero = inst(hiG, petM, 1), heroC = inst(coreGeo(170), coreM, 1), flo = inst(loG, petM, F.length, { cast: false }), floC = inst(coreGeo(phone ? 20 : 44), coreM, F.length, { cast: false }); hero.customDepthMaterial = flo.customDepthMaterial = petD;
  hiG.setAttribute('aBloom', new THREE.InstancedBufferAttribute(new Float32Array(1), 1)); loG.setAttribute('aBloom', new THREE.InstancedBufferAttribute(new Float32Array(F.length), 1));
  const stems = inst(new THREE.CylinderGeometry(.022, .03, 1, 10, 1).translate(0, -.5, 0), stemM, F.length + 80, { cast: false }); let nS = 0;
  const stem = (x, y, z, k = 1) => { O3.position.set(x, y, z); O3.rotation.set(0, 0, 0); O3.scale.set(k, y + .4, k); O3.updateMatrix(); stems.setMatrixAt(nS++, O3.matrix); };
  F.forEach((f, i) => { f.ry = r0() * TAU; f.rx = (r0() - .5) * .3; f.d = r0(); O3.position.set(f.x, f.y, f.z); O3.rotation.set(f.rx, f.ry, 0); O3.scale.setScalar(f.s); O3.updateMatrix(); f.m = O3.matrix.clone(); flo.setMatrixAt(i, f.m); stem(f.x, f.y - .06 * f.s, f.z, .8); });
  /* les feuilles */
  const mkLeaf = (a, b) => { const g = new THREE.RingGeometry(.004, 1, a, b); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), th = Math.atan2(z, x); p.setY(i, .1 * r * r + .045 * Math.sin(th * 5 + 2) * r ** 4 + .018 * Math.sin(th * 13 + 4) * r ** 6 - .03 * Math.exp(-r * r * 60)); } g.computeVertexNormals(); return g; };
  const leafM = new THREE.MeshPhysicalMaterial({ map: leafC, normalMap: leafN, normalScale: new THREE.Vector2(.8, .8), roughness: .62, specularIntensity: .55, side: THREE.DoubleSide, envMapIntensity: 1 }); leafM.userData.u = { uTr: { value: .55 } };
  patch(leafM, 'leaf', '', '', '', 'uniform float uTr;', s => s.replace('#include <lights_fragment_end>', TRANS));
  [[.72, .02, .35, .62], [-.78, .015, .1, .7], [.1, .012, -.95, .66], [-.35, .012, 1.0, .42], [1.5, .02, -.75, .55], [-1.6, .015, -.75, .6], [-2.25, .02, .1, .5], [2.35, .12, -1.9, .7], [-1.2, .02, -2.3, .7], [.85, .02, -2.4, .55]].forEach(a => Lf.push(a));
  for (let i = 0; i < 190; i++) { const sd = r0() < .5 ? 1 : -1, z = 1 - r0() * 66, d = 1.95 + Math.pow(r0(), 1.4) * 6.5, up = r0() < .36; Lf.push([sd * d, up ? .16 + r0() * .42 : .012 + r0() * .02, z, .4 + r0() * .42, up]); }
  const NL = 10, leaves = inst(mkLeaf(96, 24), leafM, NL), leafF = inst(mkLeaf(phone ? 28 : 40, phone ? 6 : 9), leafM, Lf.length - NL, { cast: false }); Lf.forEach(([x, y, z, s, up], i) => { O3.position.set(x, y, z); O3.rotation.set((r0() - .5) * (up ? .6 : .03), r0() * TAU, (r0() - .5) * (up ? .6 : .03)); O3.scale.setScalar(s); O3.updateMatrix(); (i < NL ? leaves : leafF).setMatrixAt(i < NL ? i : i - NL, O3.matrix); if (up && nS < stems.count) stem(x, y, z, .7); }); stems.count = nS;
  /* gouttes de rosée */
  { const n = 150, m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: .02, transparent: true, opacity: .32, envMapIntensity: 5, specularIntensity: 1 }), k = inst(new THREE.SphereGeometry(1, 14, 10), m, n, { cast: false, layer: 1 }), M = new THREE.Matrix4(), p = V(0, 0, 0);
    for (let i = 0; i < n; i++) { const li = Math.floor(r0() * 10), a = r0() * TAU, r = .12 + Math.sqrt(r0()) * .7; leaves.getMatrixAt(li, M); p.set(Math.cos(a) * r, 0, Math.sin(a) * r); const th = Math.atan2(p.z, p.x); p.y = .1 * r * r + .045 * Math.sin(th * 5 + 2) * r ** 4 + .018 * Math.sin(th * 13 + 4) * r ** 6 + .006; p.applyMatrix4(M); const s = .005 + Math.pow(r0(), 3) * .017; O3.position.copy(p); O3.rotation.set(0, 0, 0); O3.scale.set(s, s * .72, s); O3.updateMatrix(); k.setMatrixAt(i, O3.matrix); } }

  /* ---------- Les karsts : tours de calcaire couvertes de végétation ---------- */
  { const nd = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(noise.image, 0, 0, 256, 256); return g.getImageData(0, 0, 256, 256).data; })();
    const N = (x, y, ch) => { x = ((x % 1) + 1) % 1 * 256; y = ((y % 1) + 1) % 1 * 256; const i = x | 0, j = y | 0, f = x - i, h = y - j, q = (a, b) => nd[((b & 255) * 256 + (a & 255)) * 4 + ch] / 255; return lerp(lerp(q(i, j), q(i + 1, j), f), lerp(q(i, j + 1), q(i + 1, j + 1), f), h) - .5; };
    const G = [], place = []; for (let i = 0; i < 17; i++) for (const s of [-1, 1]) place.push([s * (24 + r0() * 9 + Math.pow(r0(), 2) * 34), 6 - i * 11 - r0() * 6, 4.5 + r0() * 6, 11 + r0() * 17]);
    for (let i = 0; i < 16; i++) place.push([(i - 7.5) * 14 + (r0() - .5) * 8 + Math.sign(i - 7.5) * 6, -215 - r0() * 60, 10 + r0() * 8, 20 + r0() * 26]);
    const nt = phone ? 44 : 96, nh = phone ? 26 : 52;
    place.forEach(([x, z, r, h]) => { const g = new THREE.CylinderGeometry(1, 1, 1, nt, nh, true), p = g.attributes.position, uv = g.attributes.uv, ox = r0(), oy = r0(), le = (r0() - .5) * .25;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i) + .5, a = Math.atan2(p.getZ(i), p.getX(i)), ca = Math.cos(a), sa = Math.sin(a); const pr = Math.pow(1 - Math.pow(y, 2.6), .52) * (1 + .18 * (1 - y)); 
        const wr = .5 + .5 * ca, w2 = .5 + .5 * sa, n1 = N(ox + wr * .35 + y * .12, oy + w2 * .35, 2), n2 = N(ox + wr * 1.1 + y * .3, oy + w2 * 1.1 - y * .16, 1), n3 = N(ox + wr * 3.1, oy + w2 * 3.1 + y * .5, 0); const rr = y > .999 ? 0 : r * Math.max(.02, pr * (1 + n1 * 1.2 + n2 * .34) + n3 * .1 * (1 - y * .5));
        p.setXYZ(i, x + ca * rr + le * y * h, (y - .03) * h * (1 + n2 * .1 * y * (1 - Math.pow(y, 6))), z + sa * rr); uv.setXY(i, a / TAU * Math.round(r * 1.1), y * h / 6); } g.computeVertexNormals(); 
      const nn = g.attributes.normal, w = nt + 1; for (let j = 0; j <= nh; j++) { const a = j * w, b = a + nt; for (const c of ['X', 'Y', 'Z']) { const m = (nn['get' + c](a) + nn['get' + c](b)) / 2; nn['set' + c](a, m); nn['set' + c](b, m); } } G.push(g); });
    const m = new THREE.Mesh(mergeGeometries(G), new THREE.MeshLambertMaterial({ map: rockC, color: new THREE.Color(1.7, 1.75, 1.8), normalMap: rockN, normalScale: new THREE.Vector2(.9, .9) })); m.frustumCulled = false; scene.add(m); }

  /* ---------- L'eau ---------- */
  const water = new Reflector(new THREE.PlaneGeometry(700, 700), { textureWidth: 512, textureHeight: 512, clipBias: .001, multisample: phone ? 0 : 4, shader: { name: 'eau', uniforms: { tDiffuse: { value: null }, color: { value: null }, textureMatrix: { value: null } },
    vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; void main(){ vUv=textureMatrix*vec4(position,1.); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform sampler2D tDiffuse,uWave,uNz; uniform vec3 color,uMoon,uFog,uFl; uniform float uT,uDawn,uFogD,uFlI; varying vec4 vUv; varying vec3 vW;
      void main(){ vec2 p=vW.xz; vec3 E=cameraPosition-vW; float D=length(E); vec3 I=E/D;
        vec2 a=texture2D(uWave,p*.055+vec2(uT*.006,uT*.011)).xy-.5,b=texture2D(uWave,p.yx*.17+vec2(-uT*.013,uT*.017)).xy-.5,c=texture2D(uWave,p*.61+vec2(uT*.03,-uT*.022)).xy-.5;
        float calm=smoothstep(.36,.62,texture2D(uNz,p*.012+uT*.001).b); vec2 n=(a*.9+b*.8+c*.5*exp(-D*.05))*mix(.09,.26,calm);
        float hr=length(p); n+=normalize(p+1e-4)*sin(hr*17.-uT*2.4)*.05*exp(-abs(hr-1.)*1.5)*step(.3,hr);
        vec2 fd=p-uFl.xz; float fr=length(fd); n+=fd/max(fr,.01)*sin(fr*22.-uT*6.)*.05*exp(-fr*2.2)*exp(-uFl.y*1.1)*uFlI;
        vec3 Nn=normalize(vec3(-n.x,1.,-n.y)); vec2 uv=vUv.xy/vUv.w; vec2 k=n*vec2(.16,.42)/(1.+D*.045);
        vec3 r=vec3(0.); float ws=0.; for(int i=0;i<5;i++){ float s=float(i)/4.-.5; float w=1.-abs(s)*.9; vec2 q=uv+k*(1.+s*1.1)+vec2(0.,s*.012*(1.+D*.05)); r+=min(texture2D(tDiffuse,clamp(q,.001,.999)).rgb,vec3(1.7))*w; ws+=w; } r/=ws;
        float F=.035+.965*pow(1.-clamp(dot(I,Nn),0.,1.),4.2); vec3 deep=mix(vec3(.0035,.0125,.022),vec3(.03,.028,.05),uDawn);
        vec3 o=mix(deep,r*vec3(.9,.95,1.),clamp(F*1.12,0.,1.));
        vec3 H=reflect(-I,Nn); float sp=pow(max(dot(H,uMoon),0.),900.)*1.5+pow(max(dot(H,uMoon),0.),120.)*.02; o+=sp*mix(vec3(.8,.88,1.),vec3(1.2,.6,.3),uDawn)*(1.-uDawn*.4);
        o+=vec3(1.,.42,.12)*uFlI*.05/(.25+fr*fr*1.2+uFl.y*uFl.y)*(.5+.5*Nn.y);
        float f=1.-exp(-pow(D*uFogD,2.)); gl_FragColor=vec4(mix(o,uFog,f),1.); }` } });
  Object.assign(water.material.uniforms, { ...U, uWave: { value: waveN } }); water.rotation.x = -Math.PI / 2; water.getReflectionCamera(cam).layers.set(0); /* le reflet ignore le calque 1 (brume, braises, rosée) */
   water.position.set(0, 0, -160); scene.add(water);

  /* ---------- Les lanternes de soie (instanciées) ---------- */
  const NR = 16, P = [null, V(1.35, 1.6, -7), V(-1.25, 1.62, -14), V(1.3, 1.58, -21), V(-1.2, 1.62, -28), V(1, 1.75, -35)], P9 = V(1.0, 1.62, -63), TC = ['#c4101a', '#e08a12', '#d63a5e', '#d9480f', '#157a68', '#5b2fb0', '#b8860b'];
  const Ln = []; const lan = (p, s, c, o = {}) => { const l = { p: p.clone(), q: p.clone(), s, c: C(TC[c]), ph: r0() * TAU, lit: 0, ...o }; Ln.push(l); return l; };
  const main = [1, 2, 3, 4, 5].map(k => lan(P[k], .43, [0, 0, 1, 3, 2, 0][k], { k })); main.push(lan(P9, .43, 0, { k: 9 }));
  const kin = [[-2.35, 1.95, -29.4, .34, 1], [-.15, 2.05, -30.2, .3, 2], [-.42, .98, -28.7, .25, 0]].map(([x, y, z, s, c], i) => lan(V(x, y, z), s, c, { k: 4, dl: .06 * (i + 1) }));
  const nHi = Ln.length, NF = phone ? 60 : 120; for (let i = 0; i < NF; i++) { const t = i / NF, z = -52 - t * 75 - r0() * 6, sp = (3 + (-z - 45) * .3) * (phone ? .5 : 1); let x = (r0() * 2 - 1) * sp; if (z > -68 && Math.abs(x) < 2.4) x = Math.sign(x || 1) * (phone ? 1.7 + r0() * .8 : 2.4 + r0() * 3); for (let k = 0; k < 30 && F.some(f => Math.hypot(f.x - x, f.z - z) < .62 + f.s); k++) x += Math.sign(x || 1) * .22; lan(V(x, .9 + Math.pow(r0(), 1.3) * (4 + (-z - 48) * .24), z), .3 + r0() * .14, i % 7, { f: r0() }); }
  const prof = y => .97 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(y), 2.25)), .5), YM = .9;
  const silkG = (nt, nh) => { const P2 = [], T = [], X = []; for (let j = 0; j <= nh; j++) { const y = -YM + 2 * YM * j / nh; for (let i = 0; i <= nt; i++) { const a = i / nt * TAU, r = prof(y) * (1 - .045 * Math.pow(Math.abs(Math.sin(a * NR / 2)), .8)); P2.push(Math.sin(a) * r, y * .93, Math.cos(a) * r); T.push(i / nt, .04 + .92 * (Math.asin(y / 1.02) / Math.asin(YM / 1.02) * .5 + .5)); } } for (let j = 0; j < nh; j++) for (let i = 0; i < nt; i++) { const a = j * (nt + 1) + i, b = a + nt + 1; X.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setIndex(X); g.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.computeVertexNormals(); const n = g.attributes.normal; for (let j = 0; j <= nh; j++) { const a = j * (nt + 1), b = a + nt; for (const c of ['X', 'Y', 'Z']) { const m = (n['get' + c](a) + n['get' + c](b)) / 2; n['set' + c](a, m); n['set' + c](b, m); } } return g; };
  const silkMat = new THREE.MeshPhysicalMaterial({ map: silkM, normalMap: silkN, normalScale: new THREE.Vector2(.8, .8), roughness: .6, side: THREE.DoubleSide, ...(phone ? {} : { sheen: .5, sheenRoughness: .35, sheenColor: C('#ffb59a') }) });
  patch(silkMat, 'silk', `attribute vec3 aTint; attribute vec2 aLit; varying vec3 vTint,vLo,vCa; varying float vLit,vPh; uniform float uT;`, '', `vTint=aTint; vLit=aLit.x; vPh=aLit.y; vLo=position; { mat3 im=mat3(instanceMatrix); vCa=transpose(im)*(cameraPosition-instanceMatrix[3].xyz)/dot(im[0],im[0]); }`,
    `varying vec3 vTint,vLo,vCa; varying float vLit,vPh; uniform float uT;`, s => s.replace('#include <map_fragment>', `vec4 mk=texture2D(map,vMapUv); float gm=smoothstep(.25,.7,mk.b),pm=mk.g; vec3 sc=vTint*(.5+.62*mk.r); vec3 pc=mix(vec3(.93,.36,.46),vec3(1.,.86,.8),smoothstep(.55,1.,pm)); diffuseColor.rgb=mix(sc,pc,smoothstep(.1,.5,pm)*.8); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.66,.26),gm);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(roughness,.3,gm);`).replace('#include <metalnessmap_fragment>', `float metalnessFactor=gm*.92;`)
      .replace('#include <emissivemap_fragment>', `{ vec3 cd=vec3(0.,-.26,0.),rd=normalize(vLo-vCa); float d2=dot(cross(rd,cd-vCa),cross(rd,cd-vCa)); vec3 td=vLo-cd; float ir=1./(.42+dot(td,td)*.95),hot=exp(-d2*5.5);
        float rb=abs(fract(vMapUv.x*${NR}.+.5)-.5); float rib=mix(.42,1.,smoothstep(.0,.055,rb)); float fk=.93+.07*sin(uT*9.+vPh*7.+sin(uT*4.3+vPh)*2.);
        vec3 tr=pow(mix(vTint,pc,smoothstep(.1,.5,pm)*.62),vec3(1.12)); vec3 em=tr*vec3(1.25,.82,.5)*(ir*.55+hot*.95)+vec3(1.,.5,.16)*hot*hot*.5*(1.-pm*.4); totalEmissiveRadiance+=em*(.72+.4*mk.r)*rib*(1.-gm*.8)*vLit*fk*1.25; }`));
  const woodM = new THREE.MeshPhysicalMaterial({ color: '#2a0f0a', roughness: .5, clearcoat: phone ? 0 : .35, clearcoatRoughness: .4, normalMap: petN, normalScale: new THREE.Vector2(.25, .25) }), goldM = new THREE.MeshStandardMaterial({ color: '#e6a94a', metalness: 1, roughness: .28, envMapIntensity: 1.8 });
  const lathe = (p, n) => new THREE.LatheGeometry(p.map(a => new THREE.Vector2(...a)), n), r9 = prof(YM);
  const wG = n => mergeGeometries([lathe([[0, 1.02], [.12, 1.02], [.2, 1.0], [.3, .97], [r9 + .03, .93], [r9 + .05, .89], [r9 + .045, .84], [r9 - .02, .82]].reverse(), n), lathe([[r9 - .02, -.82], [r9 + .045, -.84], [r9 + .05, -.89], [r9 + .02, -.94], [.3, -.975], [.16, -1], [0, -1]].reverse(), n)]);
  const gG = (a, b) => mergeGeometries([new THREE.TorusGeometry(r9 + .052, .014, a, b).rotateX(Math.PI / 2).translate(0, .865, 0), new THREE.TorusGeometry(r9 + .052, .014, a, b).rotateX(Math.PI / 2).translate(0, -.865, 0), new THREE.TorusGeometry(.055, .012, a, b >> 1).translate(0, 1.08, 0), new THREE.SphereGeometry(.055, a * 2, a + 2).translate(0, -1.07, 0), new THREE.CylinderGeometry(.05, .06, .05, 18).translate(0, -1.25, 0)]);
  const tasG = (n => { const G = [tint(new THREE.CylinderGeometry(.008, .008, .16, 6).translate(0, -1.17, 0), '#7a1010'), tint(new THREE.SphereGeometry(.062, 14, 10).scale(1, .8, 1).translate(0, -1.3, 0), '#c01818')]; for (let i = 0; i < n; i++) { const a = r0() * TAU, r = Math.sqrt(r0()) * .05, l = .55 + r0() * .12, sp = 1.35 + r0() * .5, c = new THREE.CatmullRomCurve3([V(Math.cos(a) * r, -1.3, Math.sin(a) * r), V(Math.cos(a) * r * sp, -1.3 - l * .5, Math.sin(a) * r * sp), V(Math.cos(a) * r * sp * .95 + (r0() - .5) * .02, -1.3 - l, Math.sin(a) * r * sp * .95)]); G.push(tint(new THREE.TubeGeometry(c, 5, .0036, 3), ['#d42020', '#b81414', '#e8a33a'][i % 7 === 0 ? 2 : i % 2])); } return mergeGeometries(G); });
  const tasM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55 });
  const set = (n, hi) => { const g = hi ? (phone ? silkG(96, 26) : silkG(192, 40)) : silkG(48, 12), t = new Float32Array(n * 3), l = new Float32Array(n * 2); g.setAttribute('aTint', new THREE.InstancedBufferAttribute(t, 3)); g.setAttribute('aLit', new THREE.InstancedBufferAttribute(l, 2)); return { g, t, l, ms: [inst(g, silkMat, n), inst(wG(hi ? 48 : 18), woodM, n), inst(hi ? gG(8, 48) : gG(4, 18), goldM, n), inst(tasG(hi ? (phone ? 80 : 150) : 18), tasM, n)] }; };
  const LH = set(nHi, true), LL = set(NF, false); LL.ms.forEach(m => m.castShadow = false); Ln.forEach((l, i) => { const S = i < nHi ? LH : LL, j = i < nHi ? i : i - nHi; l.c.toArray(S.t, j * 3); S.l[j * 2 + 1] = l.ph; });
  /* les perches de bambou qui les portent */
  const bamM = new THREE.MeshPhysicalMaterial({ color: '#7d7a3a', roughness: .38, normalMap: petN, normalScale: new THREE.Vector2(.35, .35) }), cordM = new THREE.MeshStandardMaterial({ color: '#3a2415', roughness: .9 }), cords = [];
  function pole(p, sd, s) { const top = p.y + s * 1.1 + .42, c = new THREE.CatmullRomCurve3([V(p.x + sd * 1.15, -.6, p.z - .25), V(p.x + sd * 1.1, top * .45, p.z - .2), V(p.x + sd * .82, top * .86, p.z - .12), V(p.x + sd * .4, top * 1.03, p.z - .04), V(p.x - sd * .06, top, p.z)]), G = [], g = new THREE.TubeGeometry(c, 90, 1, 14), pp = g.attributes.position, q = V(0, 0, 0);
    for (let i = 0; i <= 90; i++) { const t = i / 90; c.getPointAt(t, q); const node = Math.abs((t * 11) % 1 - .5) * 2, rad = lerp(.034, .011, t) * (1 + .2 * Math.pow(node, 26) - .05 * Math.pow(node, 4)); for (let j = 0; j <= 14; j++) { const k = i * 15 + j; pp.setXYZ(k, q.x + (pp.getX(k) - q.x) * rad, q.y + (pp.getY(k) - q.y) * rad, q.z + (pp.getZ(k) - q.z) * rad); } } G.push(g);
    const m = new THREE.Mesh(g, bamM); m.castShadow = m.receiveShadow = !phone; scene.add(m); const cy = new THREE.Mesh(new THREE.CylinderGeometry(.005, .005, 1, 6).translate(0, .5, 0), cordM); cy.position.set(p.x, p.y + s * 1.08, p.z); cy.scale.y = top - p.y - s * 1.08; scene.add(cy); cords.push(cy); return cy; }
  main.forEach(l => { l.cord = pole(l.p, l.p.x > 0 ? 1 : -.62, l.s); }); kin.forEach((l, i) => { l.cord = pole(l.p, i ? 1 : -.6, l.s); });

  /* ---------- La flamme, son halo, ses braises, son fil d'or ---------- */
  const bb = (fs, u, w, h, oy) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, oy, 0), new THREE.ShaderMaterial({ uniforms: { ...U, ...u }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `uniform float uS; varying vec2 vP; varying float vY; void main(){ vP=position.xy; vY=modelMatrix[3].y+position.y*uS; vec4 c=viewMatrix*modelMatrix[3]; gl_Position=projectionMatrix*(c+vec4(position.xy*uS,0.,0.)); }`, fragmentShader: fs })); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); return m; };
  const flame = bb(`uniform float uT,uS; uniform sampler2D uNz; varying vec2 vP; void main(){ float h=vP.y/2.6; vec2 p=vP; float n=texture2D(uNz,vec2(p.x*.02,p.y*.055-uT*.2)).r-.5,n2=texture2D(uNz,vec2(p.x*.04+.4,p.y*.11-uT*.36)).g-.5;
      p.x+=(sin(uT*3.1)*.1+sin(uT*7.3+h*3.)*.045+n*.5+n2*.12)*h*h; float H=.95+.04*sin(uT*8.); h/=H; float w=1.12*sqrt(clamp(h+.015,0.,1.))*pow(clamp(1.-h,0.,1.),.95)*.98; float d=abs(p.x)/max(w,1e-3); if(h>1.||h<0.) discard;
      float b=1.-smoothstep(.35,1.,d),co=1.-smoothstep(0.,.72,d); float core=co*smoothstep(.1,.32,h)*(1.-smoothstep(.62,1.,h)); vec3 c=mix(vec3(1.,.26,.03),vec3(1.,.6,.17),b); c=mix(c,vec3(1.,.86,.56),core);
      float base=1.-smoothstep(.0,.2,h); float wick=(1.-smoothstep(.05,.2,length(vec2(p.x*1.1,(h-.13)*1.9))))*.75; float a=b*(1.-base*.72)*(1.-wick*.6); vec3 o=c*a*(1.5+core*3.4)+vec3(.09,.22,1.)*base*smoothstep(1.1,.55,d)*smoothstep(0.,.05,h)*.75;
      gl_FragColor=vec4(o*smoothstep(1.,.86,h),1.); }`, { uS: { value: 0 } }, 2, 2.6, 1.3);
  const halo = bb(`uniform float uI; varying vec2 vP; varying float vY; void main(){ float r=length(vP); float a=exp(-r*5.5)*.5+exp(-r*2.4)*.12; gl_FragColor=vec4(vec3(1.,.5,.17)*a*uI*smoothstep(1.,.5,r)*smoothstep(0.,.5,vY),1.); }`, { uS: { value: 1 }, uI: { value: 0 } }, 2, 2, 0);
  const pts = (n, col) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aL', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...U, uH: { value: 800 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec2 aL; varying float vL; uniform float uH; void main(){ vL=aL.x; vec4 p=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; float s=aL.y*uH/max(-p.z,.1); vL*=min(1.,s*.6); gl_PointSize=clamp(s,1.6,60.); }`, fragmentShader: `varying float vL; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=exp(-r*r*4.5)-.011; if(a<0.||vL<=0.) discard; gl_FragColor=vec4(${col}*a*vL,1.); }` })); m.frustumCulled = false; m.layers.set(1); m.renderOrder = 6; scene.add(m); return m; };
  const NE = 160, emb = pts(NE, 'vec3(3.2,1.25,.35)'), E = Array.from({ length: NE }, () => ({ p: V(0, 0, 0), v: V(0, 0, 0), l: 0, s: 0 })), NB = 110, bug = pts(NB, 'vec3(1.5,1.9,.5)'), Bg = Array.from({ length: NB }, () => [(r0() < .5 ? -1 : 1) * (2 + r0() * 8), .15 + r0() * 1.6, 2 - r0() * 66, r0() * TAU, .4 + r0()]);
  /* traînée : un voile de lumière qui s'élargit, ondule et s'éteint en une demi-seconde ou 85 cm, quelle que soit la fréquence de l'écran */
  const NT = 64, LIFE = .5, tg = new THREE.BufferGeometry(), tp = new Float32Array(NT * 6), ta = new Float32Array(NT * 2), hist = []; { const ix = []; for (let i = 0; i < NT - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); tg.setIndex(ix); tg.setAttribute('position', new THREE.BufferAttribute(tp, 3)); tg.setAttribute('aA', new THREE.BufferAttribute(ta, 1)); tg.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(NT * 2).map((_, i) => i % 2 ? -1 : 1), 1)); }
  const trail = new THREE.Mesh(tg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute float aA,aS; varying float vA,vS; void main(){ vA=aA; vS=aS; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`, fragmentShader: `varying float vA,vS; void main(){ float e=1.-vS*vS; gl_FragColor=vec4(vec3(1.7,.72,.2)*vA*e*e*.42,1.); }` })); trail.frustumCulled = false; scene.add(trail);
  /* nappes de brume au ras de l'eau */
  const mistM = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `varying vec2 vQ; varying vec3 vW; void main(){ vQ=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: `uniform sampler2D uNz; uniform float uT,uDawn; uniform vec3 uFog; varying vec2 vQ; varying vec3 vW; void main(){ float n=texture2D(uNz,vW.xy*vec2(.013,.03)+vec2(uT*.0035,vW.z*.13)).r*.65+texture2D(uNz,vW.xy*vec2(.04,.09)+vec2(-uT*.004,vW.z*.31)).g*.35; float e=smoothstep(0.,.22,vQ.x)*smoothstep(1.,.78,vQ.x)*smoothstep(1.,.15,vQ.y)*smoothstep(0.,.12,vQ.y); float D=distance(cameraPosition,vW); gl_FragColor=vec4(uFog*1.75+vec3(.012,.02,.04),smoothstep(.36,.78,n)*e*.62*smoothstep(7.,24.,D)*smoothstep(0.,1.6,vW.y)); }` });
  for (let i = 0; i < 13; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(90 + i * 7, 5 + i * .7), mistM); m.position.set((r0() - .5) * 16, 2.2 + i * .3, -16 - i * 13.5); m.layers.set(1); m.renderOrder = 3 - i * .1; scene.add(m); }

  /* ---------- Image finale : HDR, anticrénelage, halo, étalonnage ---------- */
  const comp = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: phone ? 2 : 4 })), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .17, .62, 1);
  const out = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uT: U.uT, uPx: { value: new THREE.Vector2() } }, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uT; uniform vec2 uPx; varying vec2 vUv;
      vec3 aces(vec3 v){ const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); v=A*v; vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081; return clamp(B*(a/b),0.,1.); }
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+uT)*43758.5453); }
      vec3 g(vec2 o){ return texture2D(tDiffuse,vUv+o*uPx).rgb; }
      void main(){ vec3 c=g(vec2(0.)); vec3 n=(g(vec2(1.,0.))+g(vec2(-1.,0.))+g(vec2(0.,1.))+g(vec2(0.,-1.)))*.25; vec3 k=c-n; c=max(c+clamp(k*.45,-.06*(c+.05),.1*(c+.05)),0.);
        vec2 q=vUv-.5; c*=1.-dot(q,q)*.55; c=aces(c*1.32); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.12); c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(.41666))-.055,step(.0031308,c)); gl_FragColor=vec4(c+(h(gl_FragCoord.xy)-.5)/160.,1.); }` });
  const guard = new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec3 c=texture2D(tDiffuse,vUv).rgb; gl_FragColor=vec4((c.r>=0.&&c.g>=0.&&c.b>=0.)?min(c,vec3(7.)):vec3(0.),1.); }` }); // une seule valeur invalide noircirait toute l'image à travers le halo
  comp.addPass(new RenderPass(scene, cam)); comp.addPass(guard); comp.addPass(bloom); comp.addPass(out);
  let W = 1, H = 1, port = false, shrt = 0, q = phone ? 1.5 : 2;
  function size() { W = cv.clientWidth; H = cv.clientHeight; port = (W < 801 && W / H < 1.25) || W / H < .85; shrt = port ? clamp((740 - H) / 170) : 0; const d = Math.min(devicePixelRatio || 1, q); R.setPixelRatio(d); comp.setPixelRatio(d); R.setSize(W, H, false); comp.setSize(W, H); bloom.setSize(W * d * .5, H * d * .5); const k = phone ? .5 : q < 1.3 ? .5 : .75; water.getRenderTarget().setSize(Math.round(W * d * k), Math.round(H * d * k)); out.uniforms.uPx.value.set(1 / (W * d), 1 / (H * d)); cam.aspect = W / H; [emb, bug].forEach(m => { m.material.uniforms.uH.value = H * d; }); }

  /* ---------- Le voyage : caméra, flamme, lanternes, selon u (0 → 9) ---------- */
  const st = (p, dx, dy, dz, sx = 1) => ({ c: V(p.x + dx, p.y + dy, p.z + dz), l: V(p.x, p.y - .14, p.z), s: sx }), CK = [{ c: V(.12, .98, 3.35), l: V(0, .33, 0), s: 1 }, st(P[1], -.4, -.22, 3.1), st(P[2], .3, -.3, 3.1), st(P[3], -.4, -.2, 3.1), st(P[4], .35, -.25, 3.5), st(P[5], -.3, -.35, 3.4), { c: V(0, 1.5, -44), l: V(0, 2.9, -60), s: .25 }, { c: V(0, 1.55, -48.5), l: V(0, 2.8, -66), s: 0 }, { c: V(0, 1.5, -54), l: V(0, 2.4, -72), s: 0 }, st(P9, -.35, -.2, 3.5, 1.1)];
  const cc = new THREE.CatmullRomCurve3(CK.map(k => k.c), false, 'centripetal'), cl = new THREE.CatmullRomCurve3(CK.map(k => k.l), false, 'centripetal');
  const FA = [V(0, .66, 0), ...P.slice(1), V(.5, 1.7, -50), V(3.4, 3.2, -58), V(3.2, 2.6, -62), P9], fp = V(0, 0, 0), look = V(0, 0, 0), side = V(0, 0, 0), tmp = V(0, 0, 0), Q = new THREE.Quaternion(), EU = new THREE.Euler(), Mx = new THREE.Matrix4(), S3 = V(0, 0, 0); let lastT = 0, acc = 0, cnt = 0;
  const night = C('#0e1f45'), dawnF = C('#a8685f');
  function frame(t, u, I, P0 = { x: 0, y: 0 }, dt = 16) {
    u = clamp(u, 0, 9); const step = cap ? 1 / 30 : Math.min(.05, Math.max(0, t - lastT)); lastT = t; const dawn = ss(6.7, 9, u); U.uT.value = t; U.uDawn.value = dawn; U.uFog.value.lerpColors(night, dawnF, dawn);
    /* caméra */
    cc.getPoint(u / 9, cam.position); cl.getPoint(u / 9, look); const i0 = Math.min(8, Math.floor(u)), f0 = u - i0, sh = lerp(CK[i0].s, CK[i0 + 1].s, ss(0, 1, f0));
    const ic = (1 - I.cam) * (1 - ss(0, .5, u)); if (port) { tmp.subVectors(cam.position, look); cam.position.addScaledVector(tmp, u < .5 ? .62 : (.42 + .5 * shrt) * Math.min(1, sh)); } cam.position.x += -.5 * ic; cam.position.y -= .3 * ic; cam.position.z -= 1.25 * ic; look.y += .12 * ic;
    const up = ss(5.05, 5.75, u) * (1 - ss(5.75, 6.3, u)); look.y += up * 2.1;
    cam.position.x += P0.x * .16 + Math.sin(t * .31) * .012; cam.position.y += -P0.y * .08 + Math.sin(t * .43) * .01; cam.lookAt(look); cam.setViewOffset(W, H, port ? 0 : -W * .19 * sh, port ? H * lerp(.05, .235 + .1 * shrt, Math.min(1, sh)) : 0, W, H); cam.fov = port ? lerp(48, 34, Math.min(1, sh)) : 34; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    key.target.position.set(look.x, 0, look.z); key.position.set(look.x - 3.6, 8, look.z - 5.5); rim.target.position.copy(key.target.position); rim.position.set(look.x + 2.5, 3.4, look.z - 8); fill.target.position.copy(key.target.position); fill.position.set(look.x - 3, 4, look.z + 6);
    key.color.set('#b9cdff').lerp(tmpC.set('#ffc09a'), dawn); rim.color.set('#cfdcff').lerp(tmpC.set('#ff9a62'), dawn); rim.intensity = 1.25 + dawn * 1.2; scene.environmentIntensity = .75 + dawn * .9;
    /* flamme : elle quitte une lanterne, frôle l'eau, entre dans la suivante */
    const a = FA[i0], b = FA[i0 + 1], w = i0 === 0 ? .1 : i0 === 5 ? .5 : .2, e = ss(w, .86, f0), arc = Math.sin(Math.PI * e), low = i0 < 5 || i0 === 8 ? 1 : 0; fp.lerpVectors(a, b, e); fp.y -= arc * .55 * low; fp.x += arc * (i0 % 2 ? .55 : -.45) * low; fp.z -= arc * 1.3; fp.x += Math.sin(t * 1.3) * .03 * arc; fp.y += Math.sin(t * 1.9) * .025 * arc; fp.y = Math.max(fp.y, .34);
    const inA = i0 >= 1 && i0 <= 5 ? ss(w, w + .13, f0) : 1, inB = i0 + 1 <= 5 || i0 + 1 === 9 ? 1 - ss(.74, .86, f0) : 1, vis = I.fire * inA * inB, fs = (i0 === 0 ? lerp(.135, .1, e) : i0 >= 5 ? lerp(.1, .16, ss(5, 6, u)) : .1);
    flame.position.copy(fp); flame.position.y -= fs * .5; flame.material.uniforms.uS.value = fs * vis; flame.visible = vis > .01; halo.position.copy(fp); halo.position.y += fs * .6; halo.material.uniforms.uS.value = fs * 9; halo.material.uniforms.uI.value = vis * (.8 + .06 * Math.sin(t * 11 + Math.sin(t * 5) * 2)); const fk = 1 + .07 * Math.sin(t * 11 + Math.sin(t * 5) * 2);
    flameL.position.copy(fp); flameL.position.y += .07; flameL.intensity = (i0 === 0 ? lerp(1.1, 2, e) : 2.1) * vis * fk; U.uFl.value.copy(fp); U.uFlI.value = vis;
    { const h = hist[0]; if (h && Math.hypot(h[0] - fp.x, h[2] - fp.z) > .9) hist.length = 0; } hist.unshift([fp.x, fp.y + fs * .15, fp.z, t]); if (hist.length > NT) hist.length = NT; while (hist.length > 2 && t - hist[hist.length - 1][3] > LIFE) hist.pop();
    for (let i = 0; i < NT; i++) { const h = hist[Math.min(i, hist.length - 1)], h2 = hist[Math.min(i + 1, hist.length - 1)], age = clamp(Math.max((t - h[3]) / LIFE, i / NT)); tmp.set(h[0] - h2[0], h[1] - h2[1], h[2] - h2[2]); side.set(h[0], h[1], h[2]).sub(cam.position); const near = ss(1.2, 3.4, side.length()); side.cross(tmp).normalize(); const wd = .012 + .05 * age, o = Math.sin(h[3] * 11) * .05 * age; ta[i * 2] = ta[i * 2 + 1] = Math.pow(1 - age, 1.8) * ss(0, .12, age) * (1 - ss(.15, .85, Math.hypot(h[0] - fp.x, h[1] - fp.y, h[2] - fp.z))) * vis * near; tp.set([h[0] + side.x * (o + wd), h[1] + side.y * (o + wd), h[2] + side.z * (o + wd), h[0] + side.x * (o - wd), h[1] + side.y * (o - wd), h[2] + side.z * (o - wd)], i * 6); } tg.attributes.aA.needsUpdate = tg.attributes.position.needsUpdate = true;
    /* braises et lucioles */
    const ep = emb.geometry.attributes, burst = ss(5.7, 6.2, u) * (1 - ss(7, 8, u)); E.forEach((p, i) => { if (p.l <= 0 && vis > .2 && Math.random() < step * (.5 + burst * 2 + arc)) { p.l = 1; p.s = .006 + Math.random() * .009; p.p.set(fp.x + (Math.random() - .5) * fs * .6, fp.y + fs * (.6 + Math.random()), fp.z); p.v.set((Math.random() - .5) * .16, .22 + Math.random() * .3, (Math.random() - .5) * .16); if (burst > .1) p.v.multiplyScalar(1 + burst * 2.4); } if (p.l > 0) { p.v.x += Math.sin(t * 3 + i) * step * .25; p.v.z += Math.cos(t * 2.6 + i * 2) * step * .25; p.p.addScaledVector(p.v, step); p.l -= step * .42; } ep.position.setXYZ(i, p.p.x, p.l > 0 ? p.p.y : -50, p.p.z); ep.aL.setXY(i, Math.max(0, p.l) * (.7 + .3 * Math.sin(t * 20 + i)), p.s); }); ep.position.needsUpdate = ep.aL.needsUpdate = true;
    const bp = bug.geometry.attributes; Bg.forEach(([x, y, z, ph, s], i) => { bp.position.setXYZ(i, x + Math.sin(t * .3 * s + ph) * .6, y + Math.sin(t * .5 * s + ph * 2) * .25, z + Math.cos(t * .27 * s + ph) * .6); bp.aL.setXY(i, Math.pow(Math.max(0, Math.sin(t * 1.1 * s + ph * 3)), 3) * (1 - dawn), .017); }); bp.position.needsUpdate = bp.aL.needsUpdate = true;
    /* fleurs */
    const hb = I.open * (1 + .012 * Math.sin(t * .7)); O3.position.copy(HERO); O3.rotation.set(.1, .62 + Math.sin(t * .12) * .12, 0); O3.scale.setScalar(.62); O3.updateMatrix(); hero.setMatrixAt(0, O3.matrix); hiG.attributes.aBloom.setX(0, hb); hiG.attributes.aBloom.needsUpdate = hero.instanceMatrix.needsUpdate = true; O3.scale.setScalar(.62 * lerp(.45, 1, ss(.1, .7, hb))); O3.updateMatrix(); heroC.setMatrixAt(0, O3.matrix); heroC.instanceMatrix.needsUpdate = true;
    const ba = loG.attributes.aBloom; F.forEach((f, i) => { const go = f.z < -36 ? ss(5.5 + f.d * .7, 6.4 + f.d * .7, u) : ss(-f.z / 7 - 1.15, -f.z / 7 - .15, u) * (.35 + f.d * .65), o = Math.max(f.o, go); ba.setX(i, o); Mx.copy(f.m); S3.setScalar(o < .12 ? .001 : lerp(.45, 1, ss(.1, .7, o))); Mx.scale(S3); floC.setMatrixAt(i, Mx); }); ba.needsUpdate = floC.instanceMatrix.needsUpdate = true;
    /* lanternes */
    const cand = []; Ln.forEach((l, i) => { const S = i < nHi ? LH : LL, j = i < nHi ? i : i - nHi; l.q.copy(l.p); let sc = l.s, sw = .035;
      if (l.k) { l.lit = l.k === 9 ? ss(8.74, 8.88, u) : ss(l.k - .24 + (l.dl || 0), l.k - .1 + (l.dl || 0), u); if (l.k === 5) { const g = Math.max(0, u - 5.12); l.q.y += g * g * 10 + g * 3.2; l.q.z -= g * 30; l.q.x += g * .8; l.cord.visible = g <= 0; sw = .05; } }
      else { const g = ss(5.2 + l.f * .7, 6.1 + l.f * .85, u); l.lit = ss(.02, .2, g); l.q.y = lerp(-.7, l.p.y, g) + Math.sin(t * .5 + l.ph) * .09 * g + Math.max(0, u - 7) * .35; }
      l.q.x += l.cord ? 0 : Math.sin(t * .4 + l.ph) * .06; Q.setFromEuler(EU.set(Math.sin(t * .83 + l.ph) * sw, (l.k ? .12 : l.ph) + Math.sin(t * .21 + l.ph) * .35, Math.sin(t * .97 + l.ph * 2) * sw)); if (l.cord && l.cord.visible) { tmp.set(0, l.s * 1.5, 0).applyQuaternion(Q); l.q.x -= tmp.x; l.q.z -= tmp.z; }
      Mx.compose(l.q, Q, S3.setScalar(sc)); S.ms.forEach(m => m.setMatrixAt(j, Mx)); S.l[j * 2] = l.lit; if (l.lit > .01) cand.push(l); });
    [LH, LL].forEach(S => { S.g.attributes.aLit.needsUpdate = true; S.ms.forEach(m => { m.instanceMatrix.needsUpdate = true; }); });
    cand.sort((x, y) => x.q.distanceToSquared(look) - y.q.distanceToSquared(look)); PL.forEach((p, i) => { const l = cand[i]; p.intensity = l ? 2.6 * l.lit * (l.s / .43) * (1 - ss(5, 9, l.q.distanceTo(cam.position))) : 0; if (l) { p.position.copy(l.q); p.position.y -= l.s * .3; p.color.copy(l.c).lerp(tmpC.set('#ffb060'), .6); } });
    comp.render();
    /* qualité adaptative : si la machine peine, on baisse la densité de pixels plutôt que la fluidité */
    if (!cap && t > 3) { if (dt < 120) { acc += dt; cnt++; } if (cnt === 90) { const m = acc / 90, d = Math.min(q, devicePixelRatio || 1), lo = Math.min(1.25, devicePixelRatio || 1); acc = cnt = 0; if (m > 38 && d > lo) { q = Math.max(lo, d * .85); size(); } } }
  }
  const tmpC = C('#fff');
  size(); await R.compileAsync(scene, cam); return { frame, size, env, R, scene, cam, comp };
}
