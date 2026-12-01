import { Atmosphere } from "./Atmosphere";
import { Sparkle } from "./icons";
import styles from "./Notice.module.css";

/** Tela simples usada na página inicial e em endereços inexistentes. */
export function Notice({ title, text }: { title: string; text: string }) {
  return (
    <>
      <Atmosphere mood="cold" />
      <main className={styles.notice}>
        <div className={`enter ${styles.icon}`}>
          <Sparkle size={40} />
        </div>
        <h1 className={`enter ${styles.title}`}>{title}</h1>
        <p className={`enter ${styles.text}`}>{text}</p>
      </main>
    </>
  );
}
