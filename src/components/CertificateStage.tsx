"use client";

import { useState } from "react";
import content from "@content/experience.json";
import { CERT_HEIGHT, CERT_WIDTH, certificateAltText } from "@/lib/certificate/draw";
import { saveImage } from "@/lib/certificate/save";
import { delay } from "./delay";
import { CheckIcon, DownloadIcon } from "./icons";
import stage from "./Stage.module.css";
import { StepDots } from "./StepDots";
import styles from "./CertificateStage.module.css";
import type { Certificate } from "./useCertificate";

const copy = content.certificate;

export function CertificateStage({ name, certificate }: { name: string; certificate: Certificate }) {
  const [saved, setSaved] = useState(false);
  const { status, blob, url, retry } = certificate;

  const save = async () => {
    if (blob && (await saveImage(blob, copy.fileName))) setSaved(true);
  };

  return (
    <div className={styles.stage}>
      <header className={styles.header}>
        <StepDots step={3} className={styles.dots} />
        <div className={`enter ${stage.eyebrow} ${styles.eyebrow}`} style={delay(0.08)}>
          {copy.eyebrow}
        </div>
        <h1 className={`enter ${styles.title}`} style={delay(0.08)} data-stage-heading tabIndex={-1}>
          {copy.title}
        </h1>
        <p className={`enter ${styles.description}`} style={delay(0.2)}>
          {copy.description}
        </p>
      </header>

      <div className={`enter ${styles.paper}`} style={delay(0.2)}>
        {url ? (
          // O PNG gerado no próprio aparelho: também pode ser salvo tocando e segurando.
          <img src={url} width={CERT_WIDTH} height={CERT_HEIGHT} alt={certificateAltText(name)} />
        ) : (
          <p className={styles.placeholder} role="status">
            {status === "error" ? copy.error : copy.loading}
          </p>
        )}
      </div>

      <div className={styles.actions}>
        {status === "error" ? (
          <button type="button" className={stage.primary} onClick={retry}>
            {copy.retryButton}
          </button>
        ) : saved ? (
          <>
            <div className={styles.toast} role="status">
              <div className={styles.check}>
                <CheckIcon />
              </div>
              <p>
                <strong>{copy.savedTitle}</strong> {copy.savedText}
              </p>
            </div>
            <button type="button" className={`${stage.link} ${styles.again}`} onClick={save}>
              {copy.saveAgainButton}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className={`enter ${stage.primary}`}
              style={delay(0.34)}
              onClick={save}
              disabled={!blob}
            >
              <DownloadIcon />
              {copy.saveButton}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
