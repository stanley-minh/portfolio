import { useRef } from 'react';
import { STATUS_LABEL, STEPS, type Step, type StepStatus } from '../data/parcours';
import { useActiveStep } from '../hooks/useActiveStep';
import { LanternIcon, LanternSymbols, type LanternId } from './LanternSymbols';
import { TetCalendar } from './TetCalendar';
import styles from './Parcours.module.css';

/** Chaque statut a sa propre forme de lanterne. */
const MARKER: Record<StepStatus, LanternId> = {
  done: 'lantern',
  now: 'lantern-lighting',
  objective: 'lantern-unlit',
};

/**
 * Le parcours, lisible de haut en bas comme une simple liste.
 * Chaque étape est marquée d'une lanterne : allumée, qui s'allume ou éteinte.
 * À côté, le calendrier de Tết, collant, affiche l'étape en cours de lecture
 * (aide visuelle masquée aux lecteurs d'écran, qui ont déjà tout dans le texte).
 */
export function Parcours() {
  const listRef = useRef<HTMLOListElement>(null);
  const active = useActiveStep(listRef);

  return (
    <section id="parcours" className={styles.section} aria-labelledby="parcours-title">
      {/* Les lanternes ne servent que dans cette section : leurs motifs y sont définis, une seule fois. */}
      <LanternSymbols />
      <div className="wrap">
        <h2 id="parcours-title" className={styles.title}>
          Parcours
        </h2>
        <p className={styles.intro}>
          De la Martinique au développement web, et la suite. Chaque lanterne allumée est une étape franchie, chaque
          lanterne éteinte un objectif.
        </p>

        <ul className={styles.legend} aria-label="Légende">
          <li>
            <LanternIcon id="lantern" size={36} />
            Lanterne allumée&nbsp;: terminé
          </li>
          <li>
            <LanternIcon id="lantern-lighting" size={36} />
            Lanterne qui s'allume&nbsp;: en cours
          </li>
          <li>
            <LanternIcon id="lantern-unlit" size={36} />
            Lanterne éteinte&nbsp;: objectif
          </li>
        </ul>

        <div className={styles.layout}>
          <ol ref={listRef} className={styles.steps}>
            {STEPS.map((step, index) => (
              <StepItem key={step.title} step={step} index={index} />
            ))}
          </ol>
          <TetCalendar step={STEPS[active]} number={active + 1} />
        </div>
      </div>
    </section>
  );
}

function StepItem({ step, index }: { step: Step; index: number }) {
  return (
    <li data-step={index} className={styles.step}>
      {/* L'étape en cours : sa lanterne vacille doucement, comme une bougie qu'on vient d'allumer. */}
      <span className={`${styles.lantern} ${step.status === 'now' ? styles.flicker : ''}`} aria-hidden="true">
        <LanternIcon id={MARKER[step.status]} size={56} />
      </span>

      <div className={styles.body}>
        <div className={styles.meta}>
          <span className={styles.date}>{step.date}</span>
          <span className={`${styles.status} ${styles[step.status]}`}>{STATUS_LABEL[step.status]}</span>
        </div>
        <h3 className={styles.stepTitle}>{step.title}</h3>
        <p className={styles.place}>{step.place}</p>
        <p className={styles.text}>{step.text}</p>
        {step.skills.length > 0 && (
          <ul className="chips" aria-label="Compétences travaillées">
            {step.skills.map((skill) => (
              <li key={skill}>{skill}</li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}
