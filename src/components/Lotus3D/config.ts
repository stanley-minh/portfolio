/**
 * Couleurs et réglages de la scène du lotus, au même endroit.
 * Pour changer la palette, on ne touche qu'à ce fichier (ou on passe un thème à `applyTheme`).
 */

/** Toutes les couleurs utilisées par la scène, au format hexadécimal `#rrggbb`. */
export interface LotusColors {
  petalBase: string; // pied du pétale
  petalMid: string; // milieu du pétale
  petalTip: string; // pointe et bords du pétale
  petalVein: string; // nervures
  sheen: string; // reflet velouté des pétales
  receptacle: string; // réceptacle (le « pommeau » central)
  receptacleDark: string; // alvéoles autour des graines
  seed: string;
  filament: string; // filet de l'étamine
  anther: string; // anthère (pollen)
  appendage: string; // petite massue au bout de l'étamine
  stem: string;
  leaf: string;
  leafCenter: string;
  leafEdge: string;
  leafVein: string;
  leafSheen: string;
  waterDeep: string;
  background: string; // bas du ciel (et brouillard)
  backgroundTop?: string; // haut du ciel : si présent, le ciel est un dégradé
  keyLight: string; // lumière principale
  rimLight: string; // contre-jour
  innerGlow: string; // lueur au cœur de la fleur
  lanternPaper: string; // papier des lanternes
  lanternGlow: string; // lumière de la bougie
  gold: string; // métal doré des lanternes
}

/** Palette naturelle par défaut (lotus rose). */
export const COLORS: LotusColors = {
  petalBase: '#fff4e2',
  petalMid: '#fff0f2',
  petalTip: '#e2557f',
  petalVein: '#c84f78',
  sheen: '#ffd9e6',
  receptacle: '#c4cc55',
  receptacleDark: '#6f7a2a',
  seed: '#e3e07e',
  filament: '#f2e3a4',
  anther: '#e9b52c',
  appendage: '#fff8e6',
  stem: '#4c6a2b',
  leaf: '#21492a',
  leafCenter: '#a3b45a',
  leafEdge: '#3f6e3c',
  leafVein: '#79a463',
  leafSheen: '#8fbfab',
  waterDeep: '#030807',
  background: '#04070a',
  keyLight: '#fff0da',
  rimLight: '#a9c8ff',
  innerGlow: '#ffd2a8',
  lanternPaper: '#b3122e',
  lanternGlow: '#ff5a2a',
  gold: '#d9a441',
};

/** Remplace une partie des couleurs (ex. le thème du portfolio) AVANT de créer la scène. */
export function applyTheme(overrides: Partial<LotusColors>): void {
  Object.assign(COLORS, overrides);
}

export const SETTINGS = {
  waterLevel: -0.55,
  bloom: { strength: 0.22, radius: 0.5, threshold: 0.93 },
  exposure: 0.92,
  autoRotateSpeed: 0.35,
} as const;
