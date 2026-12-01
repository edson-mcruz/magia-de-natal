import content from "@content/experience.json";
import { fill } from "@/lib/text";
import { ChristmasTree } from "./ChristmasTree";
import { delay } from "./delay";
import stage from "./Stage.module.css";
import { StepDots } from "./StepDots";
import styles from "./MessageStage.module.css";

const copy = content.message;

export function MessageStage({ name, onContinue }: { name: string; onContinue: () => void }) {
  const values = { name, sender: content.senderName };

  return (
    <div className={styles.stage}>
      <StepDots step={2} />
      <div className={styles.bokeh} aria-hidden="true">
        <span />
        <span />
        <span />
      </div>

      <ChristmasTree className={styles.tree} />

      <h1 className={`enter ${styles.title}`} style={delay(0.55)} data-stage-heading tabIndex={-1}>
        {copy.title}
      </h1>

      <div className={styles.text}>
        {copy.paragraphs.map((paragraph, i) => (
          <p key={i} className="enter" style={delay(1 + i * 0.45)}>
            {fill(paragraph, values)}
          </p>
        ))}
      </div>

      <p className={`enter ${styles.closing}`} style={delay(2.4)}>
        {copy.closing}
      </p>

      <div className={styles.signature}>
        <span className={`enter ${styles.signOff}`} style={delay(2.4)}>
          {copy.signOff}
        </span>{" "}
        <span className={styles.signed}>{fill(copy.signature, values)}</span>
      </div>

      <button
        type="button"
        className={`enter ${stage.primary} ${styles.continue}`}
        style={delay(3.5)}
        onClick={onContinue}
      >
        {copy.continueButton}
      </button>
    </div>
  );
}
