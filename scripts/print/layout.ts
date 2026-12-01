import { ConfigError } from "../../src/lib/recipients";
import type { Orientation, PerPage } from "./config";

/** Geometria pura, em milímetros, com origem no canto superior esquerdo da folha. */

export const A4 = { short: 210, long: 297 };

export type Box = { x: number; y: number; width: number; height: number };

export type PageLayout = {
  pageWidth: number;
  pageHeight: number;
  columns: number;
  rows: number;
  /** Uma posição por cartão: da esquerda para a direita, de cima para baixo. */
  slots: Box[];
};

type Options = {
  perPage: PerPage;
  orientation: Orientation;
  marginMm: number;
  gapMm: number;
  /** Largura ÷ altura da arte. */
  aspect: number;
};

const GRIDS: Record<PerPage, [number, number][]> = {
  4: [[2, 2], [1, 4], [4, 1]],
  6: [[2, 3], [3, 2], [1, 6], [6, 1]],
};

/** Escolhe a combinação de folha e grade em que o cartão fica maior, sem distorcê-lo. */
export function computeLayout({ perPage, orientation, marginMm, gapMm, aspect }: Options): PageLayout {
  const pages = [
    { pageWidth: A4.short, pageHeight: A4.long, name: "portrait" },
    { pageWidth: A4.long, pageHeight: A4.short, name: "landscape" },
  ].filter(({ name }) => orientation === "auto" || orientation === name);

  let best: PageLayout | undefined;
  let bestWidth = 0;

  for (const { pageWidth, pageHeight } of pages) {
    for (const [columns, rows] of GRIDS[perPage]) {
      const cellWidth = (pageWidth - 2 * marginMm - (columns - 1) * gapMm) / columns;
      const cellHeight = (pageHeight - 2 * marginMm - (rows - 1) * gapMm) / rows;
      if (cellWidth <= 0 || cellHeight <= 0) continue;

      const width = Math.min(cellWidth, cellHeight * aspect);
      if (width <= bestWidth + 1e-6) continue;

      const height = width / aspect;
      const left = (pageWidth - columns * width - (columns - 1) * gapMm) / 2;
      const top = (pageHeight - rows * height - (rows - 1) * gapMm) / 2;
      const slots = Array.from({ length: perPage }, (_, i) => ({
        x: left + (i % columns) * (width + gapMm),
        y: top + Math.floor(i / columns) * (height + gapMm),
        width,
        height,
      }));
      best = { pageWidth, pageHeight, columns, rows, slots };
      bestWidth = width;
    }
  }

  if (!best || bestWidth < 20) {
    throw new ConfigError("As margens e os espaçamentos configurados não deixam espaço suficiente para os cartões.");
  }
  return best;
}

export function chunk<T>(items: T[], size: number): T[][] {
  const pages: T[][] = [];
  for (let i = 0; i < items.length; i += size) pages.push(items.slice(i, i + size));
  return pages;
}
