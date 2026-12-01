import type { CSSProperties } from "react";

/** Atraso, em segundos, para a animação da classe global "enter". */
export const delay = (seconds: number) => ({ "--delay": `${seconds}s` }) as CSSProperties;
