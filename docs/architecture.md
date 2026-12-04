# Architecture du portfolio « Sen Xanh »

Vite + React 19 + TypeScript. Three.js pour le lotus 3D du fond, GSAP pour le rideau, Lenis pour le défilement doux. Pas de routeur externe : un mini-routeur par hash suffit pour deux pages.

## Arborescence

```
index.html                  Métadonnées, aperçu social, bloc <noscript>
public/
  favicon.svg               Rosace de lotus
  cv.pdf                    À ajouter : le lien « Télécharger le CV » pointe ici
src/
  main.tsx                  Polices, styles globaux, montage de <App />
  App.tsx                   Routes, transition du rideau, Lenis, lotus 3D (chargé à part)
  styles/
    tokens.css              Couleurs (primitives puis rôles), polices, mesures
    global.css              Reset, liens, focus, boutons, utilitaires
  data/
    parcours.ts             Les étapes du parcours (contenu uniquement)
    site.ts                 Contact et projet Expense Tracker (contenu uniquement)
  hooks/
    usePrefersReducedMotion.ts   Le réglage « réduire les animations » du système
    useRoute.ts                  Mini-routeur : accueil ou étude de cas
    useActiveStep.ts             Étape au milieu de l'écran (IntersectionObserver)
    useScrollProgress.ts         Progression de lecture 0 → 1 (la perle)
  lib/
    gsap.ts                 Enregistrement unique des plugins GSAP
  components/
    LotusSymbols.tsx        Les motifs de lotus (définis une fois, réutilisés)
    Header.tsx              En-tête collant
    Hero.tsx                Haut de page
    Parcours.tsx            Liste des étapes, rail, perle
    TetCalendar.tsx         Calendrier de Tết collant
    Projects.tsx            Carte du projet
    Contact.tsx             Enveloppe lì xì et liens
    Footer.tsx              Pied de page
    Shutter.tsx             Rideau de fer entre deux pages (GSAP)
    Lotus3D/                Le lotus 3D du fond (Three.js), chargé par import dynamique
      Lotus3D.tsx           Composant : canvas fixe, caméra pilotée par le scroll
      scene.ts              Scène : lumières, matériaux, fleur, eau, lanternes, halo
      geometry.ts           Formes : pétale (surface paramétrée), réceptacle, étamines, feuilles
      textures.ts           Textures three.js (pétale, feuille, bruit) et lancement du worker
      texturePixels.ts      Calcul des pixels, sans DOM ni three.js (utilisable dans un worker)
      textures.worker.ts    Web Worker : calcule les textures sur un autre cœur
      lanterns.ts           Lanternes en papier au-dessus de l'étang
      config.ts / themes.ts Couleurs (palette par défaut + thème « Sen Xanh » du site, celui du CV)
  pages/
    Home.tsx                Accueil
    CaseStudy.tsx           Étude de cas Expense Tracker
```

## Principes

- **Contenu séparé de l'affichage** : on modifie un texte dans `data/`, jamais dans un composant.
- **Deux niveaux de tokens** : tout ce qui se lit passe par un rôle (`--heading`, `--link`, `--accent`…) ; les couleurs brutes ne servent qu'au décor (SVG, enveloppe, rideau). Un seul thème, la nuit bleue du CV : changer la palette = modifier `tokens.css` (et `Lotus3D/themes.ts` pour la scène 3D).
- **Le lotus 3D est un décor** : canvas fixe derrière le contenu (`z-index` 0), `aria-hidden`. Les sections après le Hero ont un voile (`--veil`) pour la lisibilité ; des « fenêtres » vides (`.lotus-window`) laissent voir la fleur entre deux sections.
- **Performance** : three.js est chargé à part (`React.lazy`), le texte s'affiche d'abord. Puis le lotus arrive sans figer la page :
  1. les textures (≈ 100 ms de calcul sur un Mac récent) sont calculées dans un **Web Worker** ;
  2. la scène est construite quand le navigateur est inoccupé (`requestIdleCallback`) ;
  3. les shaders sont compilés avec `renderer.compileAsync()` avant la première image ;
  4. le canvas apparaît en fondu une fois prêt.
  Pas de réfraction (`transmission`) sur les gouttes ni d'anticrénelage de l'écran : deux coûts par image sans effet visible. Petit écran ou petite machine : qualité « low » (sans ombres, reflet allégé, textures en demi-résolution, 4 fois moins de pixels).
- **Accessibilité** : un statut est toujours dit par une forme ET un mot ; liens soulignés ; focus visible ; décor en `aria-hidden` ; focus déplacé sur le titre à chaque changement de page ; mouvement réduit respecté (pas de Lenis, pas de rideau, lotus en image fixe).
- **Performance du scroll** : l'étape active passe par un IntersectionObserver ; la perle écrit une variable CSS sans re-rendu React.

## Scripts

| Commande          | Effet                                        |
| ----------------- | -------------------------------------------- |
| `npm run dev`     | Serveur de développement                     |
| `npm run build`   | Vérification TypeScript puis build de prod   |
| `npm run preview` | Sert le build pour le tester avant mise en ligne |
| `npm run lint`    | Analyse du code                              |

## À compléter

- `public/cv.pdf`
- `src/data/site.ts` : `[Comment c'était géré avant…]` et `[Trois apprentissages concrets.]`
- `src/pages/CaseStudy.tsx` : remplacer l'encadré par une vraie capture d'écran
