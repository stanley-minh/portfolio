import { IDENTITY } from '../data/site';
import styles from './Footer.module.css';

// Calculée une fois au chargement : un composant doit rendre le même résultat à chaque rendu.
const YEAR = new Date().getFullYear();

export function Footer() {
  return (
    <footer className={`on-accent ${styles.footer}`}>
      <div className={`wrap ${styles.inner}`}>
        <p>© {YEAR} {IDENTITY.name}</p>
      </div>
    </footer>
  );
}
