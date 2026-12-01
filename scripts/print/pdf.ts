import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import type { Art } from "./art";
import { hexToRgb, type PrintConfig } from "./config";
import { chunk, computeLayout, type PageLayout } from "./layout";
import { drawCode, moduleSize, polygonPath } from "./qr";

export type Card = { name: string; url: string };

export type PrintResult = {
  bytes: Uint8Array;
  layout: PageLayout;
  pages: Card[][];
  cardMm: { width: number; height: number };
  qrMm: number;
  warnings: string[];
};

const MIN_MODULE_MM = 0.35;
const MIN_ART_DPI = 200;
const MIN_NAME_PT = 4.5;
const MM_TO_PT = 72 / 25.4;

/**
 * As fontes padrão do PDF cobrem o português, mas não todos os alfabetos.
 * Um caractere sem suporte perde o acento ou, em último caso, é omitido.
 */
function printable(font: PDFFont, text: string): string {
  const fits = (t: string) => {
    try {
      font.encodeText(t);
      return true;
    } catch {
      return false;
    }
  };
  return [...text]
    .map((char) => (fits(char) ? char : char.normalize("NFD").replace(/[\u0300-\u036f]/g, "")))
    .filter(fits)
    .join("");
}

export async function buildCardsPdf(cards: Card[], art: Art, config: PrintConfig): Promise<PrintResult> {
  const pdf = await PDFDocument.create();
  pdf.setTitle("Cartões — Magia de Natal");
  const image = art.format === "png" ? await pdf.embedPng(art.bytes) : await pdf.embedJpg(art.bytes);

  const layout = computeLayout({ ...config, aspect: art.width / art.height });
  const pages = chunk(cards, config.perPage);
  const codes = new Map(cards.map(({ url }) => [url, drawCode(url, art.qr, config.qr.errorCorrection)]));
  const color = rgb(...hexToRgb(config.qr.color));
  const background = config.qr.background === "none" ? undefined : rgb(...hexToRgb(config.qr.background));
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const nameColor = rgb(...hexToRgb(config.name.color));

  for (const pageCards of pages) {
    const page = pdf.addPage([layout.pageWidth * MM_TO_PT, layout.pageHeight * MM_TO_PT]);
    pageCards.forEach((card, i) => {
      const slot = layout.slots[i]!;
      const x = slot.x * MM_TO_PT;
      const width = slot.width * MM_TO_PT;
      const height = slot.height * MM_TO_PT;
      // O PDF mede a partir da base da folha; o layout, a partir do topo.
      const top = (layout.pageHeight - slot.y) * MM_TO_PT;
      page.drawImage(image, { x, y: top - height, width, height });

      // Os caminhos estão em pixels da arte, a partir do canto superior esquerdo.
      const origin = { x, y: top, scale: width / art.width };
      if (background) page.drawSvgPath(polygonPath(art.qr), { ...origin, color: background });
      page.drawSvgPath(codes.get(card.url)!.path, { ...origin, color });

      // Nome discreto no canto inferior esquerdo, para identificar o cartão na entrega.
      if (config.name.show) {
        const text = printable(font, card.name);
        const left = (config.name.leftPercent / 100) * width;
        const base = (config.name.sizePercent / 100) * height;
        const room = width - 2 * left;
        const size = base * Math.min(1, room / font.widthOfTextAtSize(text, base));
        page.drawText(text, {
          x: x + left,
          y: top - height + (config.name.bottomPercent / 100) * height,
          size,
          font,
          color: nameColor,
        });
      }
    });
  }

  const { width, height } = layout.slots[0]!;
  const mmPerPixel = width / art.width;
  const densest = Math.max(...[...codes.values()].map(({ modules }) => modules));
  const moduleMm = moduleSize(art.qr, densest) * mmPerPixel;
  const qrMm = moduleMm * densest;

  const warnings: string[] = [];
  if (moduleMm < MIN_MODULE_MM) {
    warnings.push(
      `o QR Code ficará com ${qrMm.toFixed(1)} mm e pode ser difícil de escanear; ` +
        "aumente a área reservada na arte ou use menos cartões por página.",
    );
  }
  const namePt = (config.name.sizePercent / 100) * height * MM_TO_PT;
  if (config.name.show && namePt < MIN_NAME_PT) {
    warnings.push(`o nome no rodapé ficará com ${namePt.toFixed(1)} pt e pode ser difícil de ler; aumente "name.sizePercent".`);
  }
  const dpi = 25.4 / mmPerPixel;
  if (dpi < MIN_ART_DPI) {
    warnings.push(`a arte será impressa a ${Math.round(dpi)} dpi; para boa qualidade, use uma imagem maior (300 dpi).`);
  }

  return { bytes: await pdf.save(), layout, pages, cardMm: { width, height }, qrMm, warnings };
}
