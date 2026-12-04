/**
 * La lanterne en papier rose lotus (« đèn lồng »), la même que celles qui flottent
 * au-dessus de l'étang du lotus 3D. Dessinée une seule fois, puis réutilisée
 * avec `<use href="#lantern" />`.
 * Chaque motif tient dans un rectangle de 30 × 42 (viewBox="-15 -21 30 42").
 *
 * Trois états, trois FORMES différentes (pas seulement trois couleurs) :
 *  - lantern          : allumée, pleine de lumière, étape terminée
 *  - lantern-lighting : sombre avec une flamme au centre, étape en cours
 *  - lantern-unlit    : simple contour en pointillé, éteinte, objectif
 *
 * Comme dans LotusSymbols : les couleurs passent par `style` (du CSS), car
 * `var(--x)` n'est pas fiable dans un attribut SVG (fill="var(--x)").
 */

/** Le ballon de papier, un peu plus large que haut. */
const BODY = { cx: 0, cy: -1.5, rx: 11, ry: 10 };
/** Les arceaux de bambou, vus de face : des ellipses de plus en plus étroites. */
const RIBS = [6.5, 2.2];
/** La flamme de la bougie : une goutte, pointe en haut. */
const FLAME = 'M0,-7 C2.6,-3.6 2.8,0.4 0,2.4 C-2.8,0.4 -2.6,-3.6 0,-7 Z';
/** Le pompon, qui s'évase vers le bas. */
const TASSEL = 'M-1.2,10.5 L1.2,10.5 L2.6,19 L-2.6,19 Z';

interface FrameProps {
  /** Remplissage des coiffes et du pompon ('none' pour la lanterne éteinte). */
  fill: string;
  stroke: string;
}

/** Ce qui ne change pas d'un état à l'autre : le cordon, les deux coiffes et le pompon. */
function Frame({ fill, stroke }: FrameProps) {
  return (
    <>
      <path d="M0,-21 L0,-14" fill="none" strokeWidth={0.9} style={{ stroke }} />
      <rect x={-5} y={-14} width={10} height={2.8} rx={0.8} strokeWidth={0.6} style={{ fill, stroke }} />
      <rect x={-5} y={8.2} width={10} height={2.8} rx={0.8} strokeWidth={0.6} style={{ fill, stroke }} />
      <path d={TASSEL} strokeWidth={0.6} style={{ fill, stroke }} />
    </>
  );
}

/** Les arceaux, dessinés par-dessus le papier. */
function Ribs({ stroke }: { stroke: string }) {
  return (
    <>
      {RIBS.map((rx) => (
        <ellipse key={rx} cx={BODY.cx} cy={BODY.cy} rx={rx} ry={BODY.ry} fill="none" strokeWidth={0.6} style={{ stroke }} />
      ))}
    </>
  );
}

export function LanternSymbols() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        {/* Le papier éclairé de l'intérieur : blanc chaud au centre (la bougie), rose sur les bords. */}
        <radialGradient id="lantern-light" cx="0.5" cy="0.55" r="0.6">
          <stop offset="0" style={{ stopColor: 'var(--vang-reflet)' }} />
          <stop offset="0.25" style={{ stopColor: 'var(--vang-nhat)' }} />
          <stop offset="0.6" style={{ stopColor: 'var(--hong-sen)' }} />
          <stop offset="1" style={{ stopColor: 'var(--hong-dam)' }} />
        </radialGradient>
        {/* La flamme : dorée à la base, presque blanche à la pointe. */}
        <linearGradient id="flame-light" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" style={{ stopColor: 'var(--vang-sen)' }} />
          <stop offset="1" style={{ stopColor: 'var(--vang-reflet)' }} />
        </linearGradient>
        {/*
          Halo : une copie floutée de la forme, posée sous l'original (feMerge).
          La zone du filtre est agrandie (-50 % / 200 %) : sinon le flou serait coupé net au bord.
        */}
        <filter id="lantern-halo" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="2.2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        {/*
          Même halo pour la flamme, avec une zone bien plus large : elle se mesure en % de la
          forme filtrée, et 200 % d'une flamme étroite couperait le flou en une bande rectangulaire.
        */}
        <filter id="flame-halo" x="-200%" y="-100%" width="500%" height="300%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="2.2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>

        <g id="lantern">
          <Frame fill="var(--vang-sen)" stroke="var(--vang-sam)" />
          <ellipse {...BODY} filter="url(#lantern-halo)" style={{ fill: 'url(#lantern-light)' }} />
          <Ribs stroke="var(--hong-dam)" />
        </g>
        <g id="lantern-lighting">
          <Frame fill="var(--vang-sen)" stroke="var(--vang-sam)" />
          <ellipse {...BODY} strokeWidth={0.9} style={{ fill: 'var(--xanh-sau)', stroke: 'var(--hong-sen)' }} />
          <Ribs stroke="var(--hong-dam)" />
          <path d={FLAME} filter="url(#flame-halo)" style={{ fill: 'url(#flame-light)' }} />
        </g>
        <g id="lantern-unlit">
          <Frame fill="none" stroke="var(--mark)" />
          <ellipse {...BODY} strokeWidth={1} strokeDasharray="2.5 2.5" style={{ fill: 'none', stroke: 'var(--mark)' }} />
        </g>
      </defs>
    </svg>
  );
}

export type LanternId = 'lantern' | 'lantern-lighting' | 'lantern-unlit';

/**
 * Une lanterne isolée (marqueurs et légende du parcours).
 * @param size hauteur en pixels ; la largeur suit les proportions du motif (30 × 42).
 */
export function LanternIcon({ id, size }: { id: LanternId; size: number }) {
  return (
    <svg viewBox="-15 -21 30 42" width={(size * 30) / 42} height={size} aria-hidden="true" focusable="false">
      <use href={`#${id}`} />
    </svg>
  );
}
