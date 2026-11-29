import type { MouseEvent } from 'react';
import { EXPENSE_TRACKER as project, SCREENSHOT_SIZE } from '../data/site';
import { ArrowLeftIcon, CodeIcon } from '../components/Icons';
import styles from './CaseStudy.module.css';

interface CaseStudyProps {
  onBack: () => void;
}

/** L'étude de cas Expense Tracker. Le contenu est dans `data/site.ts`. */
export function CaseStudy({ onBack }: CaseStudyProps) {
  const handleBack = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    onBack();
  };

  return (
    <main id="contenu" tabIndex={-1} className={styles.main}>
      <article className={`wrap ${styles.article}`}>
        <p className={styles.kicker}>Étude de cas</p>
        <h1 id="page-title" tabIndex={-1} className={styles.title}>
          {project.title}
        </h1>
        <p className={styles.tagline}>{project.tagline}</p>

        <h2 className={styles.h2}>Le besoin</h2>
        <p className={styles.p}>{project.caseStudy.need}</p>

        <h2 className={styles.h2}>Aperçu</h2>
        {/* Honnête et sans données personnelles : rien de réel n'apparaît à l'écran. */}
        <p className={styles.p}>Captures réalisées avec un compte et des données de démonstration.</p>
        <div className={styles.gallery}>
          {project.caseStudy.screenshots.map((screenshot) => (
            <figure key={screenshot.src800} className={styles.figure}>
              {/* srcSet + sizes : le navigateur connaît la largeur affichée (sizes) et la
                  densité de l'écran, il choisit le fichier le plus léger qui reste net.
                  764px = 860px de colonne moins les deux marges de 48px. */}
              <img
                src={screenshot.src800}
                srcSet={`${screenshot.src800} 800w, ${screenshot.src1600} 1600w`}
                sizes="(min-width: 860px) 764px, 100vw"
                width={SCREENSHOT_SIZE.width}
                height={SCREENSHOT_SIZE.height}
                alt={screenshot.alt}
                loading="lazy"
                decoding="async"
                className={styles.screenshot}
              />
              <figcaption className={styles.caption}>{screenshot.caption}</figcaption>
            </figure>
          ))}
        </div>

        <h2 className={styles.h2}>Choix techniques</h2>
        <ul className={styles.list}>
          {project.caseStudy.choices.map((choice) => (
            <li key={choice}>{choice}</li>
          ))}
        </ul>

        <h2 className={styles.h2}>Ce que j'ai appris</h2>
        <ul className={styles.list}>
          {project.caseStudy.learned.map((lesson) => (
            <li key={lesson}>{lesson}</li>
          ))}
        </ul>

        <h2 className={styles.h2}>Où en est le projet</h2>
        <p className={styles.p}>{project.caseStudy.status}</p>

        <div className={styles.footer}>
          {/* Ouvert dans un nouvel onglet, le lien mène aussi à la section Projets. */}
          <a href={`${import.meta.env.BASE_URL}#projets`} className="btn btn--outline" onClick={handleBack}>
            <ArrowLeftIcon />
            Retour aux projets
          </a>
          <a href={project.repo} className="btn btn--ghost">
            <CodeIcon />
            Voir le code sur GitHub
          </a>
        </div>
      </article>
    </main>
  );
}
