import { useEffect, useRef } from 'react';
import { applyTheme } from './config';
import { createLotusScene, type LotusSceneHandle } from './scene';
import { THEME_SEN_XANH } from './themes';
import styles from './Lotus3D.module.css';

/**
 * Le lotus 3D en arrière-plan fixe de tout le site.
 *
 * - La caméra tourne autour de la fleur au fil du défilement (0 en haut de page, 1 en bas).
 * - Sur grand écran, dans le Hero, la fleur est décalée à droite pour laisser le texte à gauche.
 * - Purement décoratif : `aria-hidden`, tout le contenu reste dans le HTML.
 * - Si WebGL est indisponible, on garde simplement le fond bleu nuit du CSS.
 */
export function Lotus3D() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    applyTheme(THEME_SEN_XANH); // les couleurs doivent être posées AVANT la création des textures
    // Petit écran ou petite machine : version allégée (sans ombres, reflet moins détaillé).
    const light = window.matchMedia('(max-width: 700px)').matches || (navigator.hardwareConcurrency ?? 8) <= 4;

    let lotus: LotusSceneHandle;
    try {
      lotus = createLotusScene(canvas, { mode: 'scroll', lanterns: true, interactive: false, maxDpr: 1.5, quality: light ? 'low' : 'high' });
    } catch (error) {
      console.warn('[Lotus3D] WebGL indisponible, fond simple conservé.', error);
      return;
    }

    const onScroll = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const p = Math.min(1, window.scrollY / max);
      const heroP = Math.min(1, window.scrollY / window.innerHeight);
      const eased = heroP * heroP * (3 - 2 * heroP); // smoothstep : départ et arrivée en douceur
      const shift = window.innerWidth >= 900 ? 0.22 * (1 - eased) : 0; // à droite dans le Hero, puis au centre
      lotus.setScroll(p, shift);
    };
    // Lenis fait défiler la vraie fenêtre : l'événement `scroll` natif suffit.
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    onScroll();

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      lotus.dispose();
    };
  }, []); // [] : une seule scène pour toute la visite

  return <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />;
}
