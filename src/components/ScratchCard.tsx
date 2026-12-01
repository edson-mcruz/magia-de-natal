"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import content from "@content/experience.json";
import { CARD_HEIGHT, CARD_WIDTH, clearedRatio, paintFrost, REVEAL_THRESHOLD, scratch, type Point } from "@/lib/frost";
import { fill } from "@/lib/text";
import { delay } from "./delay";
import { FingerIcon } from "./icons";
import stage from "./Stage.module.css";
import styles from "./ScratchCard.module.css";

const copy = content.scratch;
const CHECK_EVERY_MOVES = 5;

type Props = { opening: boolean; subtitle: string; onReveal: () => void };

export function ScratchCard({ opening, subtitle, onReveal }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const context = useRef<CanvasRenderingContext2D | null>(null);
  const lastPoint = useRef<Point | null>(null);
  const moves = useRef(0);
  const done = useRef(false);
  const [ready, setReady] = useState(false);
  const [started, setStarted] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!canvas.current) return;
    context.current = paintFrost(canvas.current);
    setReady(true);
  }, []);

  const reveal = () => {
    if (done.current) return;
    done.current = true;
    lastPoint.current = null;
    setStarted(true);
    setProgress(100);
    onReveal();
  };

  const checkProgress = () => {
    if (!context.current || done.current) return;
    const ratio = clearedRatio(context.current);
    if (ratio >= REVEAL_THRESHOLD) reveal();
    else setProgress(Math.round((ratio / REVEAL_THRESHOLD) * 100));
  };

  const toPoint = (event: PointerEvent<HTMLCanvasElement>): Point => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * CARD_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * CARD_HEIGHT,
    };
  };

  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    if (done.current || !context.current || !event.isPrimary || event.button !== 0) return;
    const point = toPoint(event);
    lastPoint.current = point;
    setStarted(true);
    scratch(context.current, point, point);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Captura é opcional: sem ela, a raspagem apenas termina ao sair do cartão.
    }
  };

  const onPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!lastPoint.current || !context.current || done.current || !event.isPrimary) return;
    const point = toPoint(event);
    scratch(context.current, lastPoint.current, point);
    lastPoint.current = point;
    moves.current += 1;
    if (moves.current % CHECK_EVERY_MOVES === 0) checkProgress();
  };

  const onPointerEnd = () => {
    if (!lastPoint.current) return;
    lastPoint.current = null;
    checkProgress();
  };

  const progressLabel =
    progress >= 100 ? copy.progressDone : started ? fill(copy.progressActive, { percent: progress }) : copy.progressIdle;

  return (
    <div className={`enter ${styles.wrapper}`} style={delay(0.5)}>
      <div className={styles.card} data-opening={opening}>
        <div className={styles.inside} aria-hidden="true">
          <div className={styles.insideLabel}>{copy.cardLabel}</div>
          <div className={styles.insideTitle}>{copy.cardTitle}</div>
          <div className={styles.insideText}>{subtitle}</div>
        </div>
        <canvas
          ref={canvas}
          className={styles.frost}
          data-ready={ready}
          width={CARD_WIDTH}
          height={CARD_HEIGHT}
          aria-hidden="true"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
        />
        {!started && (
          <div className={styles.hint}>
            <div className={styles.finger} aria-hidden="true">
              <FingerIcon />
            </div>
            <div className={styles.hintText}>
              <span className="for-touch">{copy.hintTouch}</span>
              <span className="for-mouse">{copy.hintMouse}</span>
            </div>
          </div>
        )}
      </div>

      <div className={styles.progress} data-opening={opening}>
        <div className={styles.track}>
          <div className={styles.bar} style={{ width: `${progress}%` }} />
        </div>
        <div className={styles.progressLabel}>{progressLabel}</div>
      </div>

      <button type="button" className={`${stage.link} ${styles.skip}`} onClick={reveal} disabled={opening}>
        <span className="for-touch">{copy.skipTouch}</span>
        <span className="for-mouse">{copy.skipMouse}</span>
      </button>
    </div>
  );
}
