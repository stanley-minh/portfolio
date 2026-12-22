# Architecture du portfolio

Une seule page, en HTML, CSS et JavaScript, construite par Vite. Pas de framework : le contenu est fixe, seule la scène 3D bouge.

## Arborescence

```
index.html                  Tout le texte, les métadonnées et l'aperçu social
src/accueil/
  accueil.css               Tout le style
  page.js                   Défilement (Lenis), textes et intro (GSAP), lien avec la scène
  world.js                  La scène 3D (Three.js) : rivière, karsts, lotus, lanternes, flamme
public/
  accueil/tex/              Textures : couleurs (_c), reliefs (_n), motif de la soie (silk_m)
  accueil/tex/s/            Les mêmes, plus petites, pour les téléphones
  accueil/*.webp            Captures d'Expense Tracker
  apercu.jpg                Aperçu social (1200×630)
  cv.pdf, favicon.svg, 404.html
```

## Comment ça marche

1. `page.js` traduit le défilement en une étape `u`, de 0 (accueil) à 9 (contact).
2. À chaque image, il appelle `frame(t, u, intro)` de `world.js`.
3. `world.js` place la caméra, la flamme et les lanternes pour cette étape, puis dessine.

## Principes

- **Le texte d'abord** : tout le contenu est dans `index.html`. La 3D est un décor (`aria-hidden`), chargé après le texte. Sans JavaScript ou sans WebGL, la page reste lisible.
- **Performance** : textures plus petites sur téléphone, objets répétés dessinés en une fois (`InstancedMesh`), densité de pixels réduite si les images mettent plus de 38 ms en moyenne.
- **Accessibilité** : focus visible, focus déplacé sur la section visée par un lien, mouvement réduit respecté (pas de défilement doux ni d'intro, scène redessinée au défilement).
- **Vie privée** : polices hébergées avec le site, aucune requête vers un service externe.

`…/?cap` ouvre la page sans animation, pour faire des captures : `G.shot(temps, étape)` dans la console.
