import styles from "./Stage.module.css";

export function StepDots({ step, className = "" }: { step: 1 | 2 | 3; className?: string }) {
  return (
    <div className={`${styles.dots} ${className}`} role="img" aria-label={`Etapa ${step} de 3`}>
      {[1, 2, 3].map((n) => (
        <span key={n} className={n === step ? `${styles.dot} ${styles.dotOn}` : styles.dot} />
      ))}
    </div>
  );
}
