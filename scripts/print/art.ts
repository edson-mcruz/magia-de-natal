import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import sharp, { type Sharp } from "sharp";
import { ConfigError } from "../../src/lib/recipients";
import {
  darkestLuminance,
  detectArea,
  isConvex,
  luminance,
  polygonArea,
  squareInside,
  type Pixels,
  type Quad,
} from "./area";
import { hexToRgb, type PrintConfig } from "./config";

const DETECTION_SIZE = 1200;

export type Art = {
  bytes: Uint8Array;
  format: "png" | "jpeg";
  width: number;
  height: number;
  /** Área reservada e o quadrado do QR Code dentro dela, em pixels da arte. */
  area: Quad;
  qr: Quad;
  areaSource: "detectada" | "configurada";
};

async function readPixels(image: Sharp): Promise<Pixels> {
  const { data, info } = await image
    .flatten({ background: "#ffffff" })
    .toColourspace("srgb")
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

async function findArea(bytes: Uint8Array, width: number, height: number): Promise<Quad> {
  const scale = Math.min(1, DETECTION_SIZE / Math.max(width, height));
  const small = sharp(bytes).resize(Math.round(width * scale), Math.round(height * scale));
  const quad = detectArea(await readPixels(small));
  if (!quad) {
    throw new ConfigError(
      "Não foi possível localizar a área do QR Code na arte.\n" +
        "  A detecção procura uma área clara, lisa e de quatro lados, que não encoste na borda da imagem.\n" +
        '  Ajuste a arte ou informe os quatro cantos em "qr.area", em print.config.json (veja o README).',
    );
  }
  return quad.map((p) => ({ x: (p.x + 0.5) / scale, y: (p.y + 0.5) / scale })) as Quad;
}

/** Lê a arte, localiza a área do QR Code e confere se ela é adequada. */
export async function loadArt(cwd: string, config: Pick<PrintConfig, "art" | "qr">): Promise<Art> {
  const file = path.resolve(cwd, config.art);
  if (!existsSync(file)) {
    throw new ConfigError(`Arte do cartão não encontrada: ${config.art}. Ajuste "art" em print.config.json.`);
  }
  return prepareArt(readFileSync(file), config.qr);
}

export async function prepareArt(bytes: Uint8Array, qrConfig: PrintConfig["qr"]): Promise<Art> {
  let metadata;
  try {
    metadata = await sharp(bytes).metadata();
  } catch {
    throw new ConfigError("A arte do cartão deve ser uma imagem PNG ou JPG.");
  }
  const { format, width, height } = metadata;
  if ((format !== "png" && format !== "jpeg") || !width || !height) {
    throw new ConfigError("A arte do cartão deve ser uma imagem PNG ou JPG.");
  }

  const automatic = qrConfig.area === "auto";
  const area = qrConfig.area === "auto" ? await findArea(bytes, width, height) : qrConfig.area;

  if (area.some((p) => p.x < 0 || p.y < 0 || p.x > width || p.y > height)) {
    throw new ConfigError(`"qr.area" sai da arte, que tem ${width} × ${height} pixels.`);
  }
  if (!isConvex(area) || polygonArea(area) < 100) {
    throw new ConfigError(
      '"qr.area" não forma um quadrilátero válido. Informe os cantos nesta ordem: superior esquerdo, superior direito, inferior direito, inferior esquerdo.',
    );
  }

  const qr = squareInside(area);
  if (qrConfig.background === "none") {
    const [r, g, b] = hexToRgb(qrConfig.color);
    const dark = luminance(r * 255, g * 255, b * 255);
    const light = darkestLuminance(await readPixels(sharp(bytes)), qr);
    if ((light + 0.05) / (dark + 0.05) < 4.5) {
      throw new ConfigError(
        "A área do QR Code não é clara e lisa o bastante para a leitura.\n" +
          '  Confira "qr.area" ou defina uma cor de fundo em "qr.background", por exemplo "#FFFFFF".',
      );
    }
  }

  return { bytes, format, width, height, area, qr, areaSource: automatic ? "detectada" : "configurada" };
}
