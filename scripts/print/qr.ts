import jsQR from "jsqr";
import QRCode from "qrcode";
import sharp from "sharp";
import { polygonArea, projectInto, type Point, type Quad } from "./area";
import type { Art } from "./art";
import type { NameConfig, QrConfig } from "./config";

/** Margem de segurança (quiet zone) exigida pelo padrão QR, em módulos. */
const QUIET_ZONE = 4;

export type Code = { path: string; modules: number };

const format = ({ x, y }: Point) => `${x.toFixed(2)} ${y.toFixed(2)}`;
export const polygonPath = (points: Point[]) => `M${points.map(format).join("L")}Z`;

/**
 * QR Code como caminho vetorial, em pixels da arte. Cada sequência de módulos
 * escuros vira um polígono, já na perspectiva da área reservada.
 */
export function drawCode(text: string, quad: Quad, errorCorrectionLevel: QrConfig["errorCorrection"]): Code {
  const { modules } = QRCode.create(text, { errorCorrectionLevel });
  const total = modules.size + QUIET_ZONE * 2;
  const project = projectInto(quad);
  const at = (col: number, row: number) => project((col + QUIET_ZONE) / total, (row + QUIET_ZONE) / total);

  const parts: string[] = [];
  for (let row = 0; row < modules.size; row++) {
    for (let col = 0; col < modules.size; col++) {
      if (!modules.get(row, col)) continue;
      const start = col;
      while (col + 1 < modules.size && modules.get(row, col + 1)) col++;
      parts.push(polygonPath([at(start, row), at(col + 1, row), at(col + 1, row + 1), at(start, row + 1)]));
    }
  }
  return { path: parts.join(""), modules: total };
}

/** Lado de um módulo, em pixels da arte (média, pois a área pode ser inclinada). */
export function moduleSize(quad: Quad, modules: number): number {
  return Math.sqrt(polygonArea(quad)) / modules;
}

function overlay(art: Art, code: Code, qr: QrConfig, extra = ""): Buffer {
  const background =
    qr.background === "none" ? "" : `<path d="${polygonPath(art.qr)}" fill="${qr.background}"/>`;
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${art.width}" height="${art.height}">` +
      `${background}<path d="${code.path}" fill="${qr.color}"/>${extra}</svg>`,
  );
}

const escapeXml = (text: string) =>
  text.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);

/** Cartão pronto em PNG, com a área reservada contornada, para conferência. */
export function renderPreview(art: Art, code: Code, qr: QrConfig, name?: { text: string; config: NameConfig }): Promise<Buffer> {
  const stroke = Math.max(2, art.width / 400);
  let extra =
    `<path d="${polygonPath(art.area)}" fill="none" stroke="#00B4FF" stroke-width="${stroke}" ` +
    `stroke-dasharray="${stroke * 4} ${stroke * 3}"/>`;
  if (name?.config.show) {
    const size = (name.config.sizePercent / 100) * art.height;
    const baseline = art.height * (1 - name.config.bottomPercent / 100);
    extra +=
      `<text x="${((name.config.leftPercent / 100) * art.width).toFixed(1)}" y="${baseline.toFixed(1)}" ` +
      `font-family="Helvetica, Arial, sans-serif" font-size="${size.toFixed(1)}" fill="${name.config.color}">` +
      `${escapeXml(name.text)}</text>`;
  }
  return sharp(art.bytes).composite([{ input: overlay(art, code, qr, extra) }]).png().toBuffer();
}

/** Lê o QR Code de volta, já sobre a arte, e devolve o texto encontrado. */
export async function readCode(art: Art, code: Code, qr: QrConfig): Promise<string | undefined> {
  const flat = await sharp(art.bytes).composite([{ input: overlay(art, code, qr) }]).png().toBuffer();

  const xs = art.qr.map((p) => p.x);
  const ys = art.qr.map((p) => p.y);
  const left = Math.max(0, Math.floor(Math.min(...xs)));
  const top = Math.max(0, Math.floor(Math.min(...ys)));
  const { data, info } = await sharp(flat)
    .extract({
      left,
      top,
      width: Math.min(art.width, Math.ceil(Math.max(...xs))) - left,
      height: Math.min(art.height, Math.ceil(Math.max(...ys))) - top,
    })
    .resize({ width: 480 })
    .flatten({ background: "#ffffff" })
    .toColourspace("srgb")
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data;
}
