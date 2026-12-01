import { seededRandom } from "@/lib/random";
import styles from "./Atmosphere.module.css";

export type Mood = "cold" | "warm" | "solemn";

const random = seededRandom(11);
const pick = (min: number, range: number, digits: number) => (min + random() * range).toFixed(digits);

const SNOW = Array.from({ length: 26 }, (_, i) => ({
  className: `${styles.snow} ${i % 2 ? styles.driftRight : styles.driftLeft}`,
  style: {
    left: `${pick(0, 100, 1)}%`,
    "--size": `${pick(1.5, 3, 1)}px`,
    opacity: pick(0.3, 0.5, 2),
    animationDuration: `${pick(10, 10, 1)}s`,
    animationDelay: `-${pick(0, 20, 1)}s`,
  },
}));

const STARS = Array.from({ length: 22 }, () => ({
  left: `${pick(0, 100, 1)}%`,
  top: `${pick(0, 60, 1)}%`,
  "--size": `${pick(1, 1.8, 1)}px`,
  animationDelay: `${pick(0, 3.6, 2)}s`,
}));

/** Céu, estrelas, neve e a luz quente que surge a partir da segunda etapa. */
export function Atmosphere({ mood }: { mood: Mood }) {
  return (
    <div className={styles.sky} data-mood={mood} aria-hidden="true">
      <div className={styles.dusk} />
      {STARS.map((style, i) => (
        <span key={i} className={styles.star} style={style} />
      ))}
      <div className={styles.glow} />
      {SNOW.map((flake, i) => (
        <span key={i} {...flake} />
      ))}
    </div>
  );
}
