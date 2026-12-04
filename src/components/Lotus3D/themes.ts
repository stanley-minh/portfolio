import type { LotusColors } from './config';

/**
 * Thème « Sen Xanh » du portfolio, aux couleurs du CV : lotus rose aux étamines dorées,
 * eau et ciel bleu nuit, lanternes de papier rose.
 * Appliqué par-dessus `config.ts` avec `applyTheme(THEME_SEN_XANH)`.
 * Les teintes reprennent celles de src/styles/tokens.css (même palette, côté 3D).
 */
export const THEME_SEN_XANH: Partial<LotusColors> = {
  petalBase: '#fff6f8',
  petalMid: '#f8dde4', // --hong-phan
  petalTip: '#d9577f', // --hong-sen
  petalVein: '#b83a62',
  sheen: '#ffd9e6',
  receptacle: '#cdb04a',
  receptacleDark: '#5c4a1d',
  seed: '#ecd58e',
  filament: '#f3dc9a',
  anther: '#d4a84b', // --vang-sen
  appendage: '#fff5e6',
  stem: '#3b5634',
  leaf: '#1c3a30',
  leafCenter: '#8f9f5c',
  leafEdge: '#33584a',
  leafVein: '#6f9070',
  leafSheen: '#9fb8d0', // reflet bleuté du ciel de nuit
  waterDeep: '#040914',
  background: '#0f172a', // --muc : se fond avec le fond CSS du site
  backgroundTop: '#2e4a6b', // --xanh-dem : le bleu du bandeau du CV
  keyLight: '#fff3ea',
  rimLight: '#f58fb0', // contre-jour rose
  innerGlow: '#ffd9a0',
  lanternPaper: '#d9577f', // --hong-sen
  lanternGlow: '#ff8fa8',
  gold: '#d4a84b', // --vang-sen
};
