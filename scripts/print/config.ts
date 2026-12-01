import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { ConfigError } from "../../src/lib/recipients";
import { luminance, type Point, type Quad } from "./area";

export const PER_PAGE_OPTIONS = [4, 6] as const;
export type PerPage = (typeof PER_PAGE_OPTIONS)[number];

export const ORIENTATIONS = ["auto", "portrait", "landscape"] as const;
export type Orientation = (typeof ORIENTATIONS)[number];

const ERROR_LEVELS = ["L", "M", "Q", "H"] as const;

export type QrConfig = {
  /** "auto" detecta a área na arte; ou os quatro cantos, em pixels da arte. */
  area: "auto" | Quad;
  errorCorrection: (typeof ERROR_LEVELS)[number];
  color: string;
  /** "none" usa o fundo da própria arte; ou uma cor #RRGGBB atrás do QR Code. */
  background: string;
};

/**
 * Medidas em % do cartão, para que o nome fique sempre no mesmo ponto da
 * arte, com 4 ou 6 cartões por folha.
 */
export type NameConfig = {
  /** Imprime o nome do destinatário no rodapé do cartão. */
  show: boolean;
  /** Tamanho da letra. */
  sizePercent: number;
  color: string;
  /** Distância entre a borda esquerda e o texto, em % da largura do cartão. */
  leftPercent: number;
  /** Distância entre a borda de baixo e a base do texto, em % da altura do cartão. */
  bottomPercent: number;
};

export const DEFAULT_NAME: NameConfig = {
  show: true,
  sizePercent: 1.8,
  color: "#F3E3C3",
  leftPercent: 4,
  bottomPercent: 1.5,
};

export type PrintConfig = {
  art: string;
  output: string;
  perPage: PerPage;
  orientation: Orientation;
  marginMm: number;
  gapMm: number;
  qr: QrConfig;
  name: NameConfig;
};

const FILE = "print.config.json";
const MIN_CONTRAST = 4.5;

export function isPerPage(value: number): value is PerPage {
  return (PER_PAGE_OPTIONS as readonly number[]).includes(value);
}

export function hexToRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function hexLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return luminance(r * 255, g * 255, b * 255);
}

/** Valida o conteúdo de print.config.json e reúne todos os problemas em um erro. */
export function parsePrintConfig(text: string): PrintConfig {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (cause) {
    throw new ConfigError(`${FILE}: JSON inválido (${(cause as Error).message}).`);
  }

  const errors: string[] = [];
  const asObject = (value: unknown, label: string, keys: string[]): Record<string, unknown> => {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      errors.push(`"${label}" deve ser um objeto.`);
      return {};
    }
    for (const key of Object.keys(value)) {
      if (!keys.includes(key)) errors.push(`campo desconhecido "${key}" em "${label}".`);
    }
    return value as Record<string, unknown>;
  };
  const number = (value: unknown, label: string, min: number, max: number): number => {
    if (typeof value === "number" && Number.isFinite(value) && value >= min && value <= max) return value;
    errors.push(`"${label}" deve ser um número entre ${min} e ${max}.`);
    return min;
  };
  const text_ = (value: unknown, label: string): string => {
    if (typeof value === "string" && value.trim()) return value.trim();
    errors.push(`"${label}" deve ser um texto preenchido.`);
    return "";
  };
  const oneOf = <T extends string>(value: unknown, label: string, options: readonly T[]): T => {
    if (options.includes(value as T)) return value as T;
    errors.push(`"${label}" deve ser um destes valores: ${options.join(", ")}.`);
    return options[0]!;
  };
  const color = (value: unknown, label: string, alternative = ""): string => {
    if (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)) return value;
    errors.push(`"${label}" deve ser uma cor no formato #RRGGBB${alternative}.`);
    return "#000000";
  };
  const area = (value: unknown): QrConfig["area"] => {
    if (value === "auto") return "auto";
    const corners = Array.isArray(value) ? value : [];
    const points = corners.flatMap((corner: unknown): Point[] =>
      Array.isArray(corner) && corner.length === 2 && corner.every((n) => typeof n === "number" && Number.isFinite(n))
        ? [{ x: corner[0], y: corner[1] }]
        : [],
    );
    if (corners.length === 4 && points.length === 4) return points as Quad;
    errors.push('"qr.area" deve ser "auto" ou uma lista com quatro cantos [x, y], em pixels da arte.');
    return "auto";
  };

  const root = asObject(data, "configuração", [
    "art", "output", "perPage", "orientation", "marginMm", "gapMm", "qr", "name",
  ]);
  const qr = asObject(root.qr, "qr", [
    "area", "errorCorrection", "color", "background",
  ]);

  // A seção "name" é opcional; cada campo ausente usa o valor padrão.
  const name = asObject(root.name ?? {}, "name", ["show", "sizePercent", "color", "leftPercent", "bottomPercent"]);
  const show = name.show ?? DEFAULT_NAME.show;
  if (typeof show !== "boolean") errors.push('"name.show" deve ser true ou false.');

  const perPage = typeof root.perPage === "number" && isPerPage(root.perPage) ? root.perPage : undefined;
  if (!perPage) errors.push(`"perPage" deve ser ${PER_PAGE_OPTIONS.join(" ou ")}.`);

  const config: PrintConfig = {
    art: text_(root.art, "art"),
    output: text_(root.output, "output"),
    perPage: perPage ?? 4,
    orientation: oneOf(root.orientation, "orientation", ORIENTATIONS),
    marginMm: number(root.marginMm, "marginMm", 0, 60),
    gapMm: number(root.gapMm, "gapMm", 0, 60),
    qr: {
      area: area(qr.area),
      errorCorrection: oneOf(qr.errorCorrection, "qr.errorCorrection", ERROR_LEVELS),
      color: color(qr.color, "qr.color"),
      background: qr.background === "none" ? "none" : color(qr.background, "qr.background", ' ou "none"'),
    },
    name: {
      show: show === true,
      sizePercent: number(name.sizePercent ?? DEFAULT_NAME.sizePercent, "name.sizePercent", 0.5, 10),
      color: color(name.color ?? DEFAULT_NAME.color, "name.color"),
      leftPercent: number(name.leftPercent ?? DEFAULT_NAME.leftPercent, "name.leftPercent", 0, 50),
      bottomPercent: number(name.bottomPercent ?? DEFAULT_NAME.bottomPercent, "name.bottomPercent", 0, 50),
    },
  };

  if (config.output && !config.output.toLowerCase().endsWith(".pdf")) errors.push(`"output" deve terminar em .pdf.`);
  if (errors.length === 0 && config.qr.background !== "none") {
    const contrast = (hexLuminance(config.qr.background) + 0.05) / (hexLuminance(config.qr.color) + 0.05);
    if (contrast < MIN_CONTRAST) {
      errors.push(`"qr.color" precisa ser bem mais escura que "qr.background" (contraste mínimo ${MIN_CONTRAST}:1).`);
    }
  }

  if (errors.length > 0) {
    throw new ConfigError(`${FILE}: configuração inválida.\n${errors.map((e) => `  - ${e}`).join("\n")}`);
  }
  return config;
}

export function loadPrintConfig(cwd: string): PrintConfig {
  const file = path.join(cwd, FILE);
  if (!existsSync(file)) throw new ConfigError(`Arquivo ${FILE} não encontrado na raiz do projeto.`);
  return parsePrintConfig(readFileSync(file, "utf8"));
}
