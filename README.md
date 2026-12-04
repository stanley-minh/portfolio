<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/banner-dark.svg">
  <img alt="Stanley Coute, alias Phước Lan · Développeur web full-stack en formation" src=".github/assets/banner-light.svg">
</picture>

<p align="center">
  <a href="https://stanley-minh.github.io/portfolio/"><img alt="Voir le site" src="https://img.shields.io/badge/Voir_le_site-2E4A6B?style=for-the-badge&logo=githubpages&logoColor=F5C2D0"></a>
  <a href="https://github.com/stanley-minh/portfolio/actions/workflows/deploy.yml"><img alt="Statut du déploiement" src="https://img.shields.io/github/actions/workflow/status/stanley-minh/portfolio/deploy.yml?branch=main&style=for-the-badge&logo=githubactions&logoColor=F5C2D0&label=D%C3%A9ploiement&color=0F172A"></a>
</p>

# Portfolio · Stanley Coute (Phước Lan)

Portfolio de développeur web full-stack en formation : parcours, projets et contact.
Thème « Sen Xanh » (lotus sur l'eau bleu nuit), aux couleurs du CV : un lotus réaliste en 3D (Three.js), rose aux étamines dorées, posé sur un étang bleu nuit éclairé de lanternes. La caméra tourne autour de la fleur au fil du défilement.

**En ligne : https://stanley-minh.github.io/portfolio/**

## Stack

<p>
  <img alt="React 19" src="https://img.shields.io/badge/React_19-B3261E?style=for-the-badge&logo=react&logoColor=FFD873">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-B3261E?style=for-the-badge&logo=typescript&logoColor=FFD873">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-B3261E?style=for-the-badge&logo=vite&logoColor=FFD873">
  <img alt="Three.js" src="https://img.shields.io/badge/Three.js-B3261E?style=for-the-badge&logo=threedotjs&logoColor=FFD873">
  <img alt="GSAP" src="https://img.shields.io/badge/GSAP-B3261E?style=for-the-badge&logo=gsap&logoColor=FFD873">
</p>


- [Vite](https://vite.dev) + [React 19](https://react.dev) + TypeScript
- [Three.js](https://threejs.org) pour le lotus 3D du fond (géométrie, textures et eau générées par le code)
- [GSAP](https://gsap.com) pour la transition entre pages
- [Lenis](https://lenis.darkroom.engineering) pour le défilement doux
- Polices auto-hébergées avec [Fontsource](https://fontsource.org) (Archivo, Be Vietnam Pro)

## Lancer le projet

Prérequis : Node.js 20.19+ ou 22.12+.

```bash
npm install      # installe les dépendances
npm run dev      # serveur de développement sur http://localhost:5173
npm run build    # vérification TypeScript puis build de production dans dist/
npm run preview  # sert le build pour le tester
npm run lint     # analyse du code (oxlint)
```

## Accessibilité

- Lisible au clavier : lien « Aller au contenu », focus visible, focus déplacé sur le titre à chaque changement de page.
- Contrastes conformes WCAG AA : le texte est posé sur un voile bleu nuit opaque à 88-90 %, jamais directement sur la scène 3D.
- Le lotus 3D est décoratif (`aria-hidden`) : tout le contenu reste dans le HTML. Sans WebGL, le fond bleu nuit simple s'affiche.
- Les statuts du parcours sont donnés par une forme et un mot, jamais par la couleur seule.
- Le réglage système « réduire les animations » coupe le défilement doux, le rideau et l'animation du lotus (image fixe, mise à jour au défilement).
- Sans JavaScript, un bloc `<noscript>` d'[index.html](index.html) donne l'essentiel : nom, recherche d'alternance, contact et CV.
- Une adresse inconnue mène à [public/404.html](public/404.html), servie par GitHub Pages.

## Intégration et déploiement continus

| Workflow | Quand | Ce qu'il fait |
| --- | --- | --- |
| [CI](.github/workflows/ci.yml) | Chaque pull request | `npm ci` → lint → build, **sans déployer** |
| [Déploiement](.github/workflows/deploy.yml) | Chaque push sur `main` | `npm ci` → lint → build → publication sur GitHub Pages |

`main` est protégée par une règle (*Settings → Rules*) : une PR ne peut être fusionnée que si le
check « Lint et build » est vert, et `main` refuse les push forcés et la suppression.
Si une étape du déploiement échoue, rien n'est publié.

Le site est servi sous `/portfolio/` : c'est la valeur de `base` dans [vite.config.ts](vite.config.ts).
Les chemins vers `public/` passent donc par `import.meta.env.BASE_URL`, jamais par un `/` absolu.

## Bannière des README

[.github/assets/](.github/assets/) contient la bannière en deux variantes (soleil le jour, lune la nuit),
avec les tracés et les couleurs du hero. GitHub choisit la bonne grâce à la balise `<picture>`.

## Aperçu social

Quand on partage le lien du site (LinkedIn, Slack, Discord…), l'aperçu vient des balises Open Graph
(`og:*`) de [index.html](index.html) et de l'image `public/og-image.png` (1200×630).

Sa source est [.github/assets/og-image.svg](.github/assets/og-image.svg). Après une modification :

```bash
./scripts/export-og-image.sh   # macOS uniquement : SVG → PNG 1200×630
```

LinkedIn garde l'ancien aperçu en cache : le rafraîchir avec le [Post Inspector](https://www.linkedin.com/post-inspector/).

## Bannière LinkedIn

[.github/assets/linkedin-banner.svg](.github/assets/linkedin-banner.svg) est la source (1584×396, en français).
Le texte reste à droite de la photo de profil, qui recouvre le bas à gauche.

```bash
node scripts/export-linkedin-banner.mjs   # macOS : PNG en français et en anglais dans .github/assets/
```

## Structure

Voir [docs/architecture.md](docs/architecture.md).

## À compléter

- `src/pages/CaseStudy.tsx` : une capture d'écran du projet, quand l'application sera en ligne
