"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Prediction } from "@/lib/predictions";
import { Atmosphere, type Mood } from "./Atmosphere";
import { CertificateStage } from "./CertificateStage";
import { MessageStage } from "./MessageStage";
import { ScratchStage } from "./ScratchStage";
import styles from "./Stage.module.css";
import { useCertificate } from "./useCertificate";

type Stage = "scratch" | "message" | "certificate";

const MOODS: Record<Stage, Mood> = { scratch: "cold", message: "warm", certificate: "solemn" };
const LEAVE_MS = 380;

type Props = { name: string; predictions: Prediction[] };

/** Conduz a sequência: raspadinha e previsões → mensagem → certificado. */
export function Experience({ name, predictions }: Props) {
  const [stage, setStage] = useState<Stage>("scratch");
  const [leaving, setLeaving] = useState(false);
  const container = useRef<HTMLElement>(null);
  const firstRender = useRef(true);

  // O certificado é preparado já na mensagem, para estar pronto na etapa final.
  const certificate = useCertificate(name, stage !== "scratch");

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo(0, 0);
    container.current?.querySelector<HTMLElement>("[data-stage-heading]")?.focus({ preventScroll: true });
  }, [stage]);

  const goTo = useCallback((next: Stage) => {
    setLeaving(true);
    setTimeout(() => {
      setStage(next);
      setLeaving(false);
    }, LEAVE_MS);
  }, []);

  return (
    <>
      <Atmosphere mood={MOODS[stage]} />
      <main ref={container} className={styles.main} data-leaving={leaving}>
        {stage === "scratch" && (
          <ScratchStage name={name} predictions={predictions} onContinue={() => goTo("message")} />
        )}
        {stage === "message" && <MessageStage name={name} onContinue={() => goTo("certificate")} />}
        {stage === "certificate" && <CertificateStage name={name} certificate={certificate} />}
      </main>
    </>
  );
}
