import { useEffect, useRef, useState } from 'react';
import { applyTheme } from './config';
import { createLotusScene, type LotusSceneHandle } from './scene';
import { loadLotusTextures } from './textures';
import { THEME_SEN_XANH } from './themes';
import styles from './Lotus3D.module.css';

/**
 * Attend que le navigateur soit inoccupé (premier affichage fini, pas de saisie en cours),
 * au plus tard `timeout` ms. Safari ne connaît pas `requestIdleCallback` : court délai à la place.
 * Rejetée avec `signal.reason` si le composant disparaît avant.
 */
function whenIdle(signal: AbortSignal, timeout = 1500): Promise<void> {
  return new Promise((resolve, reject) => {
    let cancel: () => void;
    const onAbort = () => {
      cancel();
      reject(signal.reason);
    };
    const done = () => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(done, { timeout });
      cancel = () => window.cancelIdleCallback(id);
    } else {
      const id = window.setTimeout(done, 200);
      cancel = () => window.clearTimeout(id);
    }
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Le lotus 3D en arrière-plan fixe de tout le site.
 *
 * - La caméra tourne autour de la fleur au fil du défilement (0 en haut de page, 1 en bas).
 * - Sur grand écran, dans le Hero, la fleur est décalée à droite pour laisser le texte à gauche.
 * - Purement décoratif : `aria-hidden`, tout le contenu reste dans le HTML.
 * - Si WebGL est indisponible, on garde simplement le fond bleu nuit du CSS.
 *
 * Chargement en trois temps, pour que le texte et ses animations restent fluides :
 * 1. les textures sont calculées dans un Web Worker (un autre cœur du processeur) ;
 * 2. en même temps, on attend que le navigateur ait fini le premier affichage ;
 * 3. la scène est construite, ses shaders compilés sans bloquer, puis le canvas apparaît en fondu.
 */
export function Lotus3D() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    applyTheme(THEME_SEN_XANH); // les couleurs doivent être posées AVANT le calcul des textures
    // Petit écran ou petite machine : version allégée (sans ombres, reflet et textures moins détaillés).
    const light = window.matchMedia('(max-width: 700px)').matches || (navigator.hardwareConcurrency ?? 8) <= 4;
    // Un seul signal pour tout annuler si le composant disparaît en cours de chargement
    // (en développement, le StrictMode de React monte et démonte chaque composant une fois).
    const controller = new AbortController();
    let lotus: LotusSceneHandle | null = null;

    const onScroll = () => {
      if (!lotus) return;
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const p = Math.min(1, window.scrollY / max);
      const heroP = Math.min(1, window.scrollY / window.innerHeight);
      const eased = heroP * heroP * (3 - 2 * heroP); // smoothstep : départ et arrivée en douceur
      const shift = window.innerWidth >= 900 ? 0.22 * (1 - eased) : 0; // à droite dans le Hero, puis au centre
      lotus.setScroll(p, shift);
    };

    const start = async () => {
      // 1 et 2 en parallèle : Promise.all attend les deux.
      const [textures] = await Promise.all([loadLotusTextures(light ? 0.5 : 1, controller.signal), whenIdle(controller.signal)]);
      controller.signal.throwIfAborted(); // démonté pendant l'attente : on s'arrête là
      // 3. Construction (rapide : les textures sont prêtes), puis compilation des shaders.
      lotus = createLotusScene(canvas, { mode: 'scroll', lanterns: true, interactive: false, maxDpr: 1.5, quality: light ? 'low' : 'high', textures });
      // Lenis fait défiler la vraie fenêtre : l'événement `scroll` natif suffit.
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll);
      onScroll();
      await lotus.ready;
      if (!controller.signal.aborted) setReady(true);
    };

    start().catch((error: unknown) => {
      if (controller.signal.aborted) return; // démonté en route : ce n'est pas une erreur
      console.warn('[Lotus3D] WebGL indisponible, fond simple conservé.', error);
    });

    return () => {
      controller.abort();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      lotus?.dispose();
    };
  }, []); // [] : une seule scène pour toute la visite

  return <canvas ref={canvasRef} className={`${styles.canvas} ${ready ? styles.ready : ''}`} aria-hidden="true" />;
}
