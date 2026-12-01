"use client";

import { useEffect, useRef, useState } from "react";
import content from "@content/experience.json";
import type { Prediction } from "@/lib/predictions";
import { fill } from "@/lib/text";
import { Celebration } from "./Celebration";
import { delay } from "./delay";
import { PredictionIcon, Sparkle } from "./icons";
import { ScratchCard } from "./ScratchCard";
import stage from "./Stage.module.css";
import { StepDots } from "./StepDots";
import styles from "./ScratchStage.module.css";

const copy = content.scratch;
/** Tempo em que o cartão aberto fica em destaque antes de dar lugar às previsões. */
const OPENING_MS = 2800;
const CELEBRATION_MS = 7500;

type Phase = "covered" | "opening" | "revealed";
type Props = { name: string; predictions: Prediction[]; onContinue: () => void };

/** Trechos entre *asteriscos* ganham destaque. */
function emphasize(text: string) {
  return text.split("*").map((part, i) => (i % 2 ? <em key={i}>{part}</em> : part));
}

export function ScratchStage({ name, predictions, onContinue }: Props) {
  const [phase, setPhase] = useState<Phase>("covered");
  const [celebrating, setCelebrating] = useState(false);
  const results = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (phase === "covered") return;
    if (phase === "revealed") {
      results.current?.focus({ preventScroll: true });
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPhase("revealed");
      return;
    }
    const timer = setTimeout(() => setPhase("revealed"), OPENING_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  useEffect(() => {
    if (!celebrating) return;
    const timer = setTimeout(() => setCelebrating(false), CELEBRATION_MS);
    return () => clearTimeout(timer);
  }, [celebrating]);

  const reveal = () => {
    setPhase("opening");
    setCelebrating(true);
  };

  return (
    <div className={styles.stage}>
      <header className={styles.header}>
        <StepDots step={1} className={styles.dots} />
        <div className={`enter ${stage.eyebrow}`} style={delay(0.08)}>
          <span className={styles.spark}>
            <Sparkle />
          </span>
          {copy.eyebrow}
          <span className={styles.spark}>
            <Sparkle />
          </span>
        </div>
        <h1 className={`enter ${styles.title}`} style={delay(0.2)} data-stage-heading tabIndex={-1}>
          {fill(copy.greeting, { name })}
        </h1>
        <p className={`enter ${styles.question}`} style={delay(0.2)}>
          {copy.question}
        </p>
        <p className={`enter ${styles.intro}`} style={delay(0.34)}>
          {emphasize(copy.intro)}
        </p>
      </header>

      <div className={styles.content}>
        {phase !== "revealed" && (
          <ScratchCard
            opening={phase === "opening"}
            subtitle={predictions.map((p) => p.label).join(" · ")}
            onReveal={reveal}
          />
        )}

        {phase === "revealed" && (
          <div ref={results} className={styles.results} tabIndex={-1} role="region" aria-label={copy.cardLabel}>
            {predictions.map((prediction, i) => (
              <article key={prediction.id} className={`enter ${styles.card}`} style={delay(0.1 + i * 0.45)}>
                <div className={styles.cardHead}>
                  <div className={styles.cardIcon}>
                    <PredictionIcon name={prediction.icon} />
                  </div>
                  <div>
                    <div className={styles.cardLabel}>{prediction.label}</div>
                    <h2 className={styles.cardTitle}>{prediction.title}</h2>
                  </div>
                </div>
                <p className={styles.cardText}>{prediction.phrase}</p>
              </article>
            ))}
            <button
              type="button"
              className={`enter ${stage.secondary} ${styles.continue}`}
              style={delay(0.4 + predictions.length * 0.45)}
              onClick={onContinue}
            >
              {copy.continueButton}
            </button>
          </div>
        )}

        {celebrating && <Celebration />}
      </div>
    </div>
  );
}
