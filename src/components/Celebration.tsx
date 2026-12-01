import type { CSSProperties } from "react";
import { seededRandom } from "@/lib/random";
import styles from "./Celebration.module.css";

const COLORS = ["#D9BE8C", "#F3E3BF", "#EEF4F8", "#A8232E", "#E9B868"];
const random = seededRandom(23);
const between = (min: number, max: number) => min + random() * (max - min);
const px = (value: number) => `${Math.round(value)}px`;

/** Confetes lançados do cartão, para cima e para os lados, que depois caem. */
const POPPED = Array.from({ length: 44 }, (_, i) => {
  const dx = between(-190, 190);
  return {
    "--dx": px(dx),
    "--dy": px(between(-250, -50)),
    "--end-x": px(dx * 1.25),
    "--end-y": px(between(320, 560)),
    "--spin": `${Math.round(between(-900, 900))}deg`,
    width: between(6, 10),
    height: between(9, 15),
    background: COLORS[i % COLORS.length],
    animationDelay: `${Math.round(between(150, 450))}ms`,
    animationDuration: `${between(2.6, 3.8).toFixed(2)}s`,
  } as CSSProperties;
});

/** Chuva que continua caindo enquanto as previsões aparecem. */
const RAIN = Array.from({ length: 56 }, (_, i) => ({
  "--sway": px(between(-70, 70)),
  "--spin": `${Math.round(between(-1080, 1080))}deg`,
  left: `${between(0, 100).toFixed(1)}%`,
  width: between(5, 9),
  height: between(8, 14),
  background: COLORS[i % COLORS.length],
  animationDelay: `${Math.round(between(500, 3400))}ms`,
  animationDuration: `${between(2.8, 4).toFixed(2)}s`,
})) as CSSProperties[];

const PARTICLES = Array.from({ length: 32 }, (_, i) => {
  const angle = (i / 32) * Math.PI * 2 + random() * 0.4;
  const reach = between(100, 230);
  return {
    "--dx": px(Math.cos(angle) * reach),
    "--dy": px(Math.sin(angle) * reach * 0.8),
    "--size": px(between(3, 6)),
    animationDelay: `${Math.round(between(100, 700))}ms`,
  } as CSSProperties;
});

/** Clarão, partículas douradas e confetes da revelação. */
export function Celebration() {
  return (
    <div className={styles.celebration} aria-hidden="true">
      <div className={styles.burst} />
      <div className={styles.center}>
        {PARTICLES.map((style, i) => (
          <span key={`s${i}`} className={styles.particle} style={style} />
        ))}
        {POPPED.map((style, i) => (
          <span key={`p${i}`} className={styles.popped} style={style} />
        ))}
      </div>
      <div className={styles.rain}>
        {RAIN.map((style, i) => (
          <span key={`r${i}`} className={styles.drop} style={style} />
        ))}
      </div>
    </div>
  );
}
