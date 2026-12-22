/**
 * Page d'accueil « Grâce à… » : le défilement, les textes, et le lien avec la scène 3D.
 * Le texte est dans index.html : sans JavaScript ou sans WebGL, tout reste lisible.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const cap = new URLSearchParams(location.search).has('cap'); // …/?cap : aucune boucle, images à la demande (captures, aperçu social)
let lenis;
gsap.registerPlugin(ScrollTrigger);
if (!still && !cap) { lenis = new Lenis({ lerp: .085 }); lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0); }
/* Position dans le voyage : 0 = accueil, 1 = Ân điển, … 9 = contact ; on ralentit à chaque étape */
const secs = $$('main > section'); let Y = [];
const measure = () => { const vh = innerHeight; Y = secs.map((s, i) => { const r = s.getBoundingClientRect(), top = r.top + scrollY; return i ? top + (r.height - vh) / 2 : 0; }); Y[Y.length - 1] = Math.min(Y.at(-1), document.documentElement.scrollHeight - vh); };
const where = () => { const y = scrollY; let i = 0; while (i < Y.length - 2 && y >= Y[i + 1]) i++; const t = clamp((y - Y[i]) / (Y[i + 1] - Y[i])); return i + t * .3 + t * t * (3 - 2 * t) * .7; };
measure(); addEventListener('resize', measure); addEventListener('load', measure); document.fonts?.ready.then(measure);
/* Les textes entrent et sortent avec le défilement */
if (!still) $$('.st:not(.hero) .tx').forEach(tx => { const st = tx.closest('.st'), el = [...tx.children];
  gsap.timeline({ scrollTrigger: { trigger: st, start: 'top 55%', end: 'bottom 45%', scrub: .4 } })
    .from(el, { autoAlpha: 0, y: 46, stagger: .05, duration: .22, ease: 'power2.out' }).to(tx, { autoAlpha: 0, y: -40, duration: .16, ease: 'power1.in' }, .86); });
if (!still) gsap.to('.hero .tx', { autoAlpha: 0, y: -50, ease: 'none', scrollTrigger: { trigger: '.hero', start: '18% top', end: '46% top', scrub: .4 } });
addEventListener('click', e => { const a = e.target.closest('a[href^="#"]');
  if (a) { e.preventDefault(); const t = a.dataset.go ? 0 : $(a.getAttribute('href')); (t || $('#accueil')).focus({ preventScroll: true }); if (lenis) lenis.scrollTo(t, { duration: 2.4 }); else scrollTo({ top: t ? t.getBoundingClientRect().top + scrollY : 0 }); }
  if (e.target.id === 'cp') navigator.clipboard?.writeText('stanley.bullet.pro@gmail.com').then(() => { e.target.textContent = 'Adresse copiée'; }, () => { e.target.textContent = 'Copie impossible'; }); });

try {
  const { createWorld } = await import('./world.js'); // chargée à part : three.js est lourd, le texte s'affiche avant
  const cv = $('#gl'), W = await createWorld(cv, { cap, still });
  const I = { open: 0, fire: 0, cam: 0 };
  addEventListener('resize', W.size);
  cv.addEventListener('webglcontextlost', () => cv.classList.remove('on')); cv.addEventListener('webglcontextrestored', () => { W.env(); W.size(); cv.classList.add('on'); });
  if (cap) { cv.classList.add('on'); window.G = { W, where, shot: (t, u = where(), i = { open: 1, fire: 1, cam: 1 }) => W.frame(t, u, i) }; window.READY = 1; }
  else if (still) { Object.assign(I, { open: 1, fire: 1, cam: 1 }); const d = () => requestAnimationFrame(() => W.frame(4, where(), I)); d(); addEventListener('scroll', d, { passive: true }); addEventListener('resize', d); cv.classList.add('on'); }
  else {
    const P = { x: 0, y: 0 }; addEventListener('pointermove', e => { P.x = e.clientX / innerWidth - .5; P.y = e.clientY / innerHeight - .5; });
    let u = where(), t0 = 0; W.frame(0, u, { open: 1, fire: 1, cam: 1 }); W.frame(0, u, I); // une image cachée d'abord : elle compile tous les shaders avant l'intro
    gsap.ticker.add((t, dt) => { if (document.hidden) return; t0 += Math.min(dt, 60) / 1000; u += (where() - u) * (1 - Math.exp(-dt / 140)); W.frame(t0, u, I, P, dt); });
    cv.classList.add('on');
    gsap.timeline({ delay: .4 }).to(I, { fire: 1, duration: 1.4, ease: 'power2.out' }).to(I, { open: 1, duration: 4.6, ease: 'power2.inOut' }, .25).to(I, { cam: 1, duration: 5, ease: 'power2.inOut' }, 0);
  }
} catch (err) { console.warn('Scène 3D indisponible', err); }
