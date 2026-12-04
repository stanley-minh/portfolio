/**
 * Web Worker : calcule les pixels du pétale et de la feuille sur un autre cœur du processeur.
 *
 * Pourquoi ? Ce calcul prend environ 100 ms sur un Mac récent, bien plus sur un téléphone.
 * Sur le fil principal, il figerait la page pendant ce temps : animations du Hero arrêtées,
 * défilement bloqué. Ici, la page reste fluide pendant que le worker travaille.
 *
 * Échange : le fil principal envoie un `TextureJob`, le worker répond par un `TextureResult`.
 * Créé par `loadLotusTextures` (textures.ts) ; Vite le compile comme un fichier à part.
 */
import { leafPixels, petalPixels } from './texturePixels';
import type { TextureJob, TextureResult } from './textures'; // `import type` : effacé à la compilation, three.js n'entre pas dans le worker

self.onmessage = ({ data }: MessageEvent<TextureJob>) => {
  const petal = petalPixels(data.colors, data.scale);
  const leaf = leafPixels(data.colors, data.scale);
  const result: TextureResult = { petal, leaf };
  // `transfer` : les images (jusqu'à 12 Mo) sont DONNÉES au fil principal au lieu d'être copiées.
  // Après l'envoi, le worker n'y a plus accès : c'est ce qui rend le transfert instantané.
  self.postMessage(result, { transfer: [petal.color.buffer, petal.bump.buffer, leaf.color.buffer, leaf.bump.buffer] });
};
