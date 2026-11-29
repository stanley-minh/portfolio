/**
 * Contenu du site hors parcours : identité, contact et projet.
 */

/*
 * Captures importées (et non posées dans public/) : Vite ajoute un hash au nom
 * (le navigateur ne garde jamais une ancienne version en cache), le préfixe
 * /portfolio/ de GitHub Pages, et le build échoue si un fichier manque.
 */
import entry800 from '../assets/expense-tracker/entry-800.webp';
import entry1600 from '../assets/expense-tracker/entry-1600.webp';
import login800 from '../assets/expense-tracker/login-800.webp';
import login1600 from '../assets/expense-tracker/login-1600.webp';
import participants800 from '../assets/expense-tracker/participants-800.webp';
import participants1600 from '../assets/expense-tracker/participants-1600.webp';
import recap800 from '../assets/expense-tracker/recap-800.webp';
import recap1600 from '../assets/expense-tracker/recap-1600.webp';

/** L'identité affichée sur le site. Un seul endroit à modifier. */
export const IDENTITY = {
  /** Nom officiel : celui du CV et de LinkedIn, que le recruteur doit retrouver. */
  name: 'Stanley Coute',
  /** Prénom vietnamien, avec ses accents (à lire en vietnamien : lang="vi"). */
  alias: 'Phước Lan',
} as const;

/**
 * La recherche d'alternance. Reprise par le Hero, le Parcours et le Contact :
 * quand la situation change, on ne modifie que cet objet
 * (et le bloc <noscript> d'index.html, qui ne peut pas l'importer).
 */
export const ALTERNANCE = {
  diploma: 'DWWM',
  city: 'Toulouse',
  start: 'dès maintenant',
  rhythm: '4 jours en entreprise et 1 jour en formation',
} as const;

export const CONTACT = {
  email: 'stanleybullet.pro@gmail.com',
  github: 'https://github.com/stanley-minh',
  linkedin: 'https://www.linkedin.com/in/stancte',
  /**
   * `public/cv.pdf`, préfixé par la `base` de Vite (`/portfolio/` en ligne).
   * Un chemin absolu `/cv.pdf` donnerait une 404 sur GitHub Pages.
   */
  cv: `${import.meta.env.BASE_URL}cv.pdf`,
} as const;

/** Affiche une URL sans « https:// » ni « www. », plus lisible dans un texte. */
export function prettyUrl(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/^www\./, '');
}

/**
 * Une capture d'écran en deux largeurs : le navigateur télécharge celle qui
 * convient à l'écran (attribut srcset), pas l'image la plus lourde partout.
 */
export interface Screenshot {
  /** 800 px de large : écrans standards et mobiles. */
  src800: string;
  /** 1600 px de large : écrans haute densité (Retina : 2 pixels physiques par pixel CSS). */
  src1600: string;
  /** Ce que montre l'image, lu à la place de l'image par un lecteur d'écran. */
  alt: string;
  /** Ce qu'il faut y remarquer, affiché sous l'image pour tout le monde. */
  caption: string;
}

/**
 * Taille commune à toutes les captures (même fenêtre de navigateur).
 * Passée en width/height à <img> : le navigateur réserve la place avant le
 * chargement, la page ne « saute » pas quand l'image arrive (CLS).
 */
export const SCREENSHOT_SIZE = { width: 1600, height: 1009 } as const;

export interface Project {
  slug: string;
  title: string;
  tagline: string;
  summary: string;
  stack: string[];
  repo: string;
  need: string;
  role: string;
  shows: string;
  /** Contenu de l'étude de cas */
  caseStudy: {
    need: string;
    choices: string[];
    /** Un apprentissage par entrée, affiché en liste comme les choix techniques. */
    learned: string[];
    /** Où en est le projet : un résultat honnête vaut mieux que pas de résultat. */
    status: string;
    /** Captures de l'application, dans l'ordre d'affichage. */
    screenshots: Screenshot[];
  };
}

export const EXPENSE_TRACKER: Project = {
  slug: 'expense-tracker',
  title: 'Expense Tracker',
  tagline: 'Suivi des dépenses et des paiements pour le CCR Toulouse.',
  summary:
    'React côté interface. Une première version en Symfony et API Platform, puis une réécriture du back-end en PHP MVC natif, servie par Nginx sous Docker.',
  stack: ['React', 'PHP MVC', 'Docker', 'Nginx'],
  repo: 'https://github.com/stanley-minh/Expense-Tracker',
  need: 'Le CCR Toulouse, une église, devait suivre ses dépenses et savoir qui avait payé ou non.',
  role: 'Tout le projet, seul : recueil du besoin, conception, front-end, back-end et base de données.',
  shows: 'Faire évoluer une application existante, de Symfony à du PHP sans framework.',
  caseStudy: {
    need: "Le CCR Toulouse, une église, avait besoin d'un outil de gestion pour suivre ses dépenses et voir, pour chaque personne, si les paiements avaient été effectués ou non. Jusque-là, tout était suivi dans un tableur.",
    choices: [
      "React 19 et TypeScript pour l'interface, avec des appels à l'API typés et des classes d'erreur dédiées.",
      'Version 1 : Symfony, API Platform et une authentification par jeton JWT.',
      "Version 2 : back-end réécrit en PHP 8.5 natif, en MVC, sans framework ni Composer, pour comprendre ce qui se passe sous le capot d'un framework.",
      "Une session PHP dans un cookie HttpOnly à la place du JWT : aucun jeton n'est stocké côté JavaScript, une faille XSS ne peut donc pas le voler.",
      "Les parts de chacun ne sont jamais stockées : l'interface les recalcule à partir du montant et du nombre de participants, elles restent donc toujours justes.",
      'Docker Compose (Nginx, PHP-FPM, MySQL 9.7 LTS) : le même environnement sur chaque machine, lancé en une seule commande.',
    ],
    learned: [
      "Ce que fait un framework à ma place : en réécrivant le back-end sans Symfony, j'ai codé moi-même le contrôleur frontal, le routeur et l'autoloader PSR-4.",
      "Sécuriser une authentification : mots de passe hachés avec bcrypt (72 octets au maximum) et, à la connexion, la même réponse dans le même délai, que l'e-mail existe ou non, pour qu'on ne puisse pas deviner quels comptes existent.",
      "Manipuler de l'argent sans erreur d'arrondi : montants stockés en centimes, et partage au centime près par division euclidienne (42,50 € entre 4 personnes : 10,63 + 10,63 + 10,62 + 10,62).",
    ],
    status:
      "Un prototype qui fonctionne de bout en bout (comptes, saisie, récapitulatif, validation des paiements), mais pas encore utilisé par l'église. Il tourne pour l'instant en local, sous Docker. Prochaine étape, le mettre en ligne pour que l'église l'essaie.",
    screenshots: [
      {
        src800: recap800,
        src1600: recap1600,
        alt: "Page Récapitulatif : trois totaux (toutes les dépenses, à valider, validées), des onglets de filtre et le tableau des dépenses avec, pour chacune, l'avancement des paiements.",
        caption:
          'Le récapitulatif : ce qui reste à valider et, pour chaque dépense partagée, combien de personnes ont déjà payé.',
      },
      {
        src800: participants800,
        src1600: participants1600,
        alt: "Fenêtre Participants d'un repas à 126 € : six personnes à 21 € chacune, quatre cochées comme ayant payé, 84 € encaissés et 42 € restants.",
        caption:
          "Le partage d'une dépense : la part de chacun est calculée au centime près, il ne reste qu'à cocher qui a payé.",
      },
      {
        src800: entry800,
        src1600: entry1600,
        alt: "Page Saisie : le total du mois, 685 €, réparti par catégorie, puis le formulaire d'ajout d'une dépense.",
        caption: 'La saisie : le total du mois par catégorie, puis le formulaire pour ajouter une dépense.',
      },
      {
        src800: login800,
        src1600: login1600,
        alt: "Page de connexion : le titre Expense Tracker, le logo de l'église et le formulaire e-mail et mot de passe, sur fond sombre.",
        caption: "La connexion, aux couleurs du logo de l'église : or et charbon, en thème clair comme en sombre.",
      },
    ],
  },
};
