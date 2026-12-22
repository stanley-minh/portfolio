<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset=".github/assets/banner-still.jpg">
  <img alt="Stanley Coute, alias Phước Lan, développeur web full-stack en formation. Une flamme dans un lotus rose allume des lanternes de soie, une à une, sur une rivière de nuit." src=".github/assets/banner.webp">
</picture>

<p align="center">
  <a href="https://stanley-minh.github.io/portfolio/"><img alt="Voir le site" src="https://img.shields.io/badge/Voir_le_site-B3181C?style=for-the-badge&logo=githubpages&logoColor=FFE3A8"></a>
  <a href="https://github.com/stanley-minh/portfolio/actions/workflows/deploy.yml"><img alt="Statut du déploiement" src="https://img.shields.io/github/actions/workflow/status/stanley-minh/portfolio/deploy.yml?branch=main&style=for-the-badge&logo=githubactions&logoColor=FFCF73&label=D%C3%A9ploiement&color=08122C"></a>
</p>

# Portfolio · Stanley Coute (Phước Lan)

Portfolio de développeur full stack, pour les entreprises et les recruteurs.

Thème « Grâce à… », autour du mot vietnamien *ân điển* (la grâce) : une flamme naît dans un lotus et allume une lanterne à chaque étape, sur une rivière de nuit en 3D que la caméra remonte au défilement.

**En ligne : https://stanley-minh.github.io/portfolio/**

## Stack

<p>
  <img alt="Vite" src="https://img.shields.io/badge/Vite-08122C?style=for-the-badge&logo=vite&logoColor=FFCF73">
  <img alt="Three.js" src="https://img.shields.io/badge/Three.js-08122C?style=for-the-badge&logo=threedotjs&logoColor=FFCF73">
  <img alt="GSAP" src="https://img.shields.io/badge/GSAP-08122C?style=for-the-badge&logo=gsap&logoColor=FFCF73">
</p>

- HTML, CSS et JavaScript, avec [Vite](https://vite.dev)
- [Three.js](https://threejs.org) et des shaders GLSL pour la rivière 3D
- [GSAP](https://gsap.com) pour l'intro et les textes
- [Lenis](https://lenis.darkroom.engineering) pour le défilement doux
- Polices auto-hébergées avec [Fontsource](https://fontsource.org) (Be Vietnam Pro, Chonburi)

## Lancer le projet

Prérequis : Node.js 20.19+ ou 22.12+.

```bash
npm install      # installe les dépendances
npm run dev      # serveur de développement sur http://localhost:5173
npm run build    # build de production dans dist/
npm run preview  # sert le build pour le tester
npm run lint     # analyse du code (oxlint)
```

## Accessibilité

- Tout le contenu est dans le HTML : la page reste lisible sans JavaScript et sans WebGL. La 3D est décorative (`aria-hidden`).
- Au clavier : focus visible, et déplacé sur la section quand on suit un lien du menu.
- Le réglage système « réduire les animations » coupe le défilement doux et l'intro.
- Une adresse inconnue mène à [public/404.html](public/404.html), servie par GitHub Pages.

## Intégration et déploiement continus

| Workflow | Quand | Ce qu'il fait |
| --- | --- | --- |
| [CI](.github/workflows/ci.yml) | Chaque pull request | `npm ci` → lint → build, **sans déployer** |
| [Déploiement](.github/workflows/deploy.yml) | Chaque push sur `main` | `npm ci` → lint → build → publication sur GitHub Pages |

`main` est protégée par une règle (*Settings → Rules*) : une PR ne peut être fusionnée que si le
check « Lint et build » est vert, et `main` refuse les push forcés et la suppression.
Si une étape du déploiement échoue, rien n'est publié.

Le site est servi sous `/portfolio/` : c'est la valeur de `base` dans [vite.config.js](vite.config.js).
Les chemins vers `public/` passent donc par `import.meta.env.BASE_URL`, jamais par un `/` absolu.

## Bannière du README

`.github/assets/banner.webp` est filmée dans la scène 3D de l'accueil : la flamme allume les lanternes une à une (boucle de 6 s).
Si le visiteur a demandé moins d'animations, la balise `<picture>` affiche l'image fixe `banner-still.jpg`.

## Aperçu social

Quand on partage le lien du site (LinkedIn, Slack, Discord…), l'aperçu vient des balises Open Graph
(`og:*`) d'[index.html](index.html) et de l'image `public/apercu.jpg` (1200×630).

LinkedIn garde l'ancien aperçu en cache : le rafraîchir avec le [Post Inspector](https://www.linkedin.com/post-inspector/).

## Bannière LinkedIn

[.github/assets/linkedin-banner.svg](.github/assets/linkedin-banner.svg) est la source (1584×396, en français).
Le texte reste à droite de la photo de profil, qui recouvre le bas à gauche.

```bash
node scripts/export-linkedin-banner.mjs   # macOS : PNG en français et en anglais dans .github/assets/
```

## Structure

Voir [docs/architecture.md](docs/architecture.md).
