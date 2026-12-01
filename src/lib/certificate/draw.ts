import content from "@content/certificate.json";
import experience from "@content/experience.json";
import { fill } from "../text";

/**
 * Desenha o certificado em um canvas. Um único desenho serve para a tela e para
 * o PNG salvo, de modo que o arquivo é idêntico ao que a pessoa vê.
 * Coordenadas na grade lógica de 720 × 1018 px do design original.
 */

export const CERT_WIDTH = 720;
export const CERT_HEIGHT = 1018;

export type FontFamilies = { serif: string; sans: string; script: string };

type Ctx = CanvasRenderingContext2D;

const GOLD = "#B08848";
const NAVY = "#13284A";
const CENTER = CERT_WIDTH / 2;

const STAR = "M12 1 L13.9 10.1 L23 12 L13.9 13.9 L12 23 L10.1 13.9 L1 12 L10.1 10.1 Z";
const CORNER_LINES = [
  { d: "M14 80 C14 40 40 14 80 14", alpha: 1 },
  { d: "M24 80 C24 48 48 24 80 24", alpha: 0.6 },
  { d: "M34 40 C34 30 44 26 50 32 C55 37 50 44 44 41", alpha: 1 },
  { d: "M40 34 C30 34 26 44 32 50 C37 55 44 50 41 44", alpha: 1 },
];
const CORNER_STAR = "M20 14 L22 20 L28 22 L22 24 L20 30 L18 24 L12 22 L18 20 Z";
const SEAL_TREE = "M70 46 L80 62 L75 62 L84 76 L78 76 L88 90 L52 90 L62 76 L56 76 L65 62 L60 62 Z";
const SEAL_STAR =
  "M70 38 L71.6 42.6 L76 43 L72.6 45.8 L73.7 50 L70 47.6 L66.3 50 L67.4 45.8 L64 43 L68.4 42.6 Z";

const upper = (text: string) => text.toLocaleUpperCase("pt-BR");

/**
 * Posição de cada letra de um texto espaçado. `letterSpacing` do canvas ainda
 * não existe em todos os navegadores móveis; medir por prefixo preserva o kerning.
 */
function spacedGlyphs(ctx: Ctx, text: string, spacing: number) {
  const chars = [...text];
  let prefix = "";
  const glyphs = chars.map((char, i) => {
    prefix += char;
    return { char, x: ctx.measureText(prefix).width - ctx.measureText(char).width + i * spacing };
  });
  return { glyphs, width: ctx.measureText(text).width + Math.max(0, chars.length - 1) * spacing };
}

/** Escreve um texto centralizado em `x`, com espaçamento opcional, e devolve a largura. */
function centered(ctx: Ctx, text: string, x: number, y: number, spacing = 0): number {
  ctx.textAlign = "left";
  if (spacing === 0) {
    const width = ctx.measureText(text).width;
    ctx.fillText(text, x - width / 2, y);
    return width;
  }
  const { glyphs, width } = spacedGlyphs(ctx, text, spacing);
  for (const glyph of glyphs) ctx.fillText(glyph.char, x - width / 2 + glyph.x, y);
  return width;
}

/** Diminui a fonte até o texto caber na largura disponível. */
function fitFont(ctx: Ctx, text: string, font: (size: number) => string, size: number, max: number, spacing = 0) {
  let current = size;
  ctx.font = font(current);
  while (current > 8 && spacedGlyphs(ctx, text, spacing).width > max) {
    current -= 1;
    ctx.font = font(current);
  }
  return current;
}

function wrap(ctx: Ctx, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Quebra o texto no mesmo número de linhas, mas com larguras equilibradas. */
function wrapBalanced(ctx: Ctx, text: string, maxWidth: number): string[] {
  const target = wrap(ctx, text, maxWidth).length;
  let best = wrap(ctx, text, maxWidth);
  for (let width = maxWidth; width > 100; width -= 8) {
    const lines = wrap(ctx, text, width);
    if (lines.length > target) break;
    best = lines;
  }
  return best;
}

function fillPath(ctx: Ctx, d: string, color: string | CanvasGradient, x: number, y: number, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.fill(new Path2D(d));
  ctx.restore();
}

/** Estrela de quatro pontas centralizada, com `size` de lado. */
function starAt(ctx: Ctx, cx: number, cy: number, size: number, color = GOLD) {
  fillPath(ctx, STAR, color, cx - size / 2, cy - size / 2, size / 24);
}

function rule(ctx: Ctx, x1: number, x2: number, y: number, color: string | CanvasGradient = GOLD) {
  ctx.fillStyle = color;
  ctx.fillRect(x1, y - 0.5, x2 - x1, 1);
}

function fadeRule(ctx: Ctx, x1: number, x2: number, y: number, stops: [number, number][]) {
  const gradient = ctx.createLinearGradient(x1, 0, x2, 0);
  for (const [offset, alpha] of stops) gradient.addColorStop(offset, `rgba(176,136,72,${alpha})`);
  rule(ctx, x1, x2, y, gradient);
}

function drawPaper(ctx: Ctx) {
  // Elipse centrada em 50% 40% que alcança o canto mais distante, como no CSS de referência.
  const cy = CERT_HEIGHT * 0.4;
  const rx = CENTER * Math.SQRT2;
  const ry = (CERT_HEIGHT - cy) * Math.SQRT2;
  ctx.fillStyle = "#E9DCBF";
  ctx.fillRect(0, 0, CERT_WIDTH, CERT_HEIGHT);
  ctx.save();
  ctx.translate(CENTER, cy);
  ctx.scale(1, ry / rx);
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  gradient.addColorStop(0, "#FBF6EA");
  gradient.addColorStop(0.55, "#F5EDDA");
  gradient.addColorStop(1, "#E9DCBF");
  ctx.fillStyle = gradient;
  ctx.fillRect(-CERT_WIDTH, -CERT_HEIGHT * 2, CERT_WIDTH * 2, CERT_HEIGHT * 4);
  ctx.restore();
}

function drawFrame(ctx: Ctx) {
  const frame = (inset: number, width: number, color: string) => {
    const offset = inset + width / 2;
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.strokeRect(offset, offset, CERT_WIDTH - offset * 2, CERT_HEIGHT - offset * 2);
  };
  frame(24, 2, "#B8915A");
  frame(32, 1, "rgba(184,145,90,0.7)");
  ctx.setLineDash([3, 3]);
  frame(38, 1, "rgba(184,145,90,0.35)");
  ctx.setLineDash([]);

  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
    ctx.save();
    ctx.translate(sx === 1 ? 18 : CERT_WIDTH - 18, sy === 1 ? 18 : CERT_HEIGHT - 18);
    ctx.scale(sx, sy);
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 1.4;
    ctx.lineCap = "round";
    for (const { d, alpha } of CORNER_LINES) {
      ctx.globalAlpha = alpha;
      ctx.stroke(new Path2D(d));
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = GOLD;
    ctx.fill(new Path2D(CORNER_STAR));
    for (const [x, y] of [[14, 88], [88, 14]] as const) {
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** Nome em uma linha; se ficaria pequeno demais, em duas linhas equilibradas. */
function drawName(ctx: Ctx, name: string, font: (size: number) => string, y: number) {
  const MAX_WIDTH = 560;
  const size = fitFont(ctx, name, font, 66, MAX_WIDTH, 3);
  const words = name.split(" ");
  if (size >= 33 || words.length === 1) {
    centered(ctx, name, CENTER, y, 3);
    return;
  }

  const splits = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")] as const);
  const longest = (pair: readonly [string, string]) => Math.max(...pair.map((line) => ctx.measureText(line).width));
  const lines = splits.reduce((best, pair) => (longest(pair) < longest(best) ? pair : best));
  const lineSize = Math.min(...lines.map((line) => fitFont(ctx, line, font, 33, MAX_WIDTH, 2)));
  ctx.font = font(lineSize);
  centered(ctx, lines[0], CENTER, y - 27, 2);
  centered(ctx, lines[1], CENTER, y + 8, 2);
}

function drawHeading(ctx: Ctx, fonts: FontFamilies, name: string) {
  const serif = (style: string) => (size: number) => `${style} ${size}px ${fonts.serif}`;
  const sans = (size: number) => `700 ${size}px ${fonts.sans}`;

  const header = upper(content.header);
  fitFont(ctx, header, sans, 13, 500, 5);
  ctx.fillStyle = "#7A5A2A";
  centered(ctx, header, CENTER, 92, 5);

  starAt(ctx, CENTER, 121, 22);
  fadeRule(ctx, 267, 337, 121, [[0, 0], [1, 1]]);
  fadeRule(ctx, 383, 453, 121, [[0, 1], [1, 0]]);

  ctx.fillStyle = NAVY;
  content.titleLines.forEach((line, i) => {
    fitFont(ctx, upper(line), serif("700"), 50, 560, 1.5);
    centered(ctx, upper(line), CENTER, 199 + i * 51, 1.5);
  });
  const afterTitle = 199 + (content.titleLines.length - 1) * 51;

  ctx.fillStyle = "#9C7338";
  const subtitle = upper(content.subtitle);
  fitFont(ctx, subtitle, serif("600"), 26, 400, 6);
  const half = centered(ctx, subtitle, CENTER, afterTitle + 44, 6) / 2 + 14;
  rule(ctx, CENTER - half - 46, CENTER - half, afterTitle + 35.5);
  rule(ctx, CENTER + half, CENTER + half + 46, afterTitle + 35.5);

  ctx.fillStyle = "#5B4B33";
  ctx.font = serif("italic 500")(24);
  centered(ctx, content.certifyText, CENTER, afterTitle + 107);

  ctx.fillStyle = NAVY;
  drawName(ctx, upper(name), serif("600"), afterTitle + 175);
  fadeRule(ctx, 210, 510, afterTitle + 197.5, [[0, 0], [0.2, 1], [0.8, 1], [1, 0]]);

  ctx.fillStyle = "#3E3424";
  ctx.font = serif("500")(22);
  const body = wrapBalanced(ctx, content.bodyText, 480);
  body.forEach((line, i) => centered(ctx, line, CENTER, afterTitle + 234.3 + i * 29.7));
  return afterTitle + 234.3 + (body.length - 1) * 29.7 + 30.7;
}

/** Lista de autorizações. Reduz a escala se textos personalizados forem mais longos. */
function drawAuthorizations(ctx: Ctx, fonts: FontFamilies, top: number) {
  const LEFT = 110;
  const WIDTH = 500;
  const BOTTOM = 750.5;

  const layout = (k: number) => {
    ctx.font = `500 ${21 * k}px ${fonts.serif}`;
    const items = content.authorizations.map((text) => wrap(ctx, text, WIDTH - 30));
    ctx.font = `700 ${24 * k}px ${fonts.serif}`;
    const highlight = wrap(ctx, content.highlightedAuthorization, WIDTH - 66);
    const listHeight = items.reduce((sum, lines) => sum + lines.length * 28.35 * k + 12 * k, 0);
    const boxHeight = highlight.length * 30 * k + 22;
    return { k, items, highlight, boxHeight, height: listHeight + 4 * k + boxHeight };
  };

  let plan = layout(1);
  for (let k = 0.97; k > 0.5 && top + plan.height > BOTTOM; k -= 0.03) plan = layout(k);

  const { k } = plan;
  let y = top;
  ctx.textAlign = "left";
  for (const lines of plan.items) {
    starAt(ctx, LEFT + 8, y + 14 * k, 16 * k);
    ctx.fillStyle = "#2B2418";
    ctx.font = `500 ${21 * k}px ${fonts.serif}`;
    for (const line of lines) {
      ctx.fillText(line, LEFT + 30, y + 20 * k);
      y += 28.35 * k;
    }
    y += 12 * k;
  }
  y += 4 * k;

  const fillGradient = ctx.createLinearGradient(LEFT, 0, LEFT + WIDTH, 0);
  fillGradient.addColorStop(0, "rgba(217,190,140,0.38)");
  fillGradient.addColorStop(1, "rgba(217,190,140,0.12)");
  ctx.beginPath();
  const [x0, y0, x1, y1, r] = [LEFT + 0.5, y + 0.5, LEFT + WIDTH - 0.5, y + plan.boxHeight - 0.5, 5.5];
  ctx.moveTo(x0 + r, y0);
  ctx.arcTo(x1, y0, x1, y1, r);
  ctx.arcTo(x1, y1, x0, y1, r);
  ctx.arcTo(x0, y1, x0, y0, r);
  ctx.arcTo(x0, y0, x1, y0, r);
  ctx.closePath();
  ctx.fillStyle = fillGradient;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(176,136,72,0.45)";
  ctx.stroke();

  starAt(ctx, LEFT + 27, y + plan.boxHeight / 2, 20, "#A8232E");
  ctx.fillStyle = NAVY;
  ctx.font = `700 ${24 * k}px ${fonts.serif}`;
  plan.highlight.forEach((line, i) => ctx.fillText(line, LEFT + 51, y + 11 + 22 * k + i * 30 * k));
}

function drawSeal(ctx: Ctx, fonts: FontFamilies, x: number, y: number) {
  const C = 70;
  const INK = "#4A3510";
  ctx.save();
  ctx.translate(x, y);

  fillPath(ctx, "M50 112 L38 162 L52 152 L60 166 L68 118 Z", "#A8232E", 0, 0);
  fillPath(ctx, "M90 112 L102 162 L88 152 L80 166 L72 118 Z", "#8D1C26", 0, 0);

  const gold = (r: number) => {
    const gradient = ctx.createLinearGradient(C - r, C - r, C + r, C + r);
    gradient.addColorStop(0, "#F6E2B0");
    gradient.addColorStop(0.5, "#C9A05A");
    gradient.addColorStop(1, "#8E6A2E");
    return gradient;
  };

  // Borda serrilhada
  const POINTS = 28;
  ctx.beginPath();
  for (let i = 0; i < POINTS * 2; i++) {
    const radius = i % 2 === 0 ? 62 : 55;
    const angle = (i * Math.PI) / POINTS - Math.PI / 2;
    ctx.lineTo(C + radius * Math.cos(angle), C + radius * Math.sin(angle));
  }
  ctx.closePath();
  ctx.fillStyle = gold(62);
  ctx.fill();

  const circle = (r: number) => {
    ctx.beginPath();
    ctx.arc(C, C, r, 0, Math.PI * 2);
  };
  circle(54);
  ctx.fillStyle = gold(54);
  ctx.fill();
  ctx.strokeStyle = "#7A5A22";
  ctx.lineWidth = 1;
  ctx.stroke();
  circle(36);
  ctx.stroke();

  // Inscrição repetida duas vezes, distribuída por toda a circunferência
  const RADIUS = 41.5;
  const ring = `${upper(content.sealText)} · `.repeat(2);
  let size = 9.5;
  ctx.fillStyle = INK;
  ctx.font = `700 ${size}px ${fonts.sans}`;
  const circumference = 2 * Math.PI * RADIUS;
  while (size > 5 && ctx.measureText(ring).width + ring.length * 0.6 > circumference) {
    size -= 0.25;
    ctx.font = `700 ${size}px ${fonts.sans}`;
  }
  const spacing = (circumference - ctx.measureText(ring).width) / ring.length;
  const phrase = spacedGlyphs(ctx, upper(content.sealText), spacing);
  const { glyphs } = spacedGlyphs(ctx, ring, spacing);
  ctx.textAlign = "center";
  for (const glyph of glyphs) {
    // A primeira repetição fica centralizada no topo do selo.
    const middle = glyph.x + ctx.measureText(glyph.char).width / 2 - phrase.width / 2;
    ctx.save();
    ctx.translate(C, C);
    ctx.rotate(middle / RADIUS);
    ctx.fillText(glyph.char, 0, -RADIUS);
    ctx.restore();
  }
  ctx.textAlign = "left";

  ctx.globalAlpha = 0.85;
  fillPath(ctx, SEAL_TREE, INK, 0, 0);
  ctx.fillStyle = INK;
  ctx.fillRect(67, 90, 6, 6);
  ctx.globalAlpha = 1;
  fillPath(ctx, SEAL_STAR, INK, 0, 0);
  ctx.restore();
}

function drawSignatures(ctx: Ctx, fonts: FontFamilies) {
  const slots = [
    { x: 184, size: 40, angle: -4 },
    { x: 536, size: 44, angle: -3 },
  ];
  content.signatures.slice(0, slots.length).forEach((signature, i) => {
    const slot = slots[i]!;
    const name = fill(signature.name, { sender: experience.senderName });

    ctx.save();
    ctx.translate(slot.x, 858);
    ctx.rotate((slot.angle * Math.PI) / 180);
    ctx.fillStyle = "#1B2E55";
    fitFont(ctx, name, (size) => `400 ${size}px ${fonts.script}`, slot.size, 180);
    centered(ctx, name, 0, 0);
    ctx.restore();

    rule(ctx, slot.x - 95, slot.x + 95, 874.5, "#8C6C3E");
    ctx.fillStyle = "#3E3424";
    fitFont(ctx, upper(name), (size) => `700 ${size}px ${fonts.sans}`, 11, 200, 1.5);
    centered(ctx, upper(name), slot.x, 895, 1.5);
    ctx.fillStyle = "#5B4B33";
    fitFont(ctx, signature.role, (size) => `italic 500 ${size}px ${fonts.serif}`, 15, 200);
    centered(ctx, signature.role, slot.x, 914);
  });
}

function drawFooter(ctx: Ctx, fonts: FontFamilies) {
  const footer = upper(content.footer);
  fitFont(ctx, footer, (size) => `700 ${size}px ${fonts.sans}`, 11, 420, 4);
  ctx.fillStyle = "#7A5A2A";
  const half = centered(ctx, footer, CENTER, 956, 4) / 2 + 12;
  rule(ctx, CENTER - half - 30, CENTER - half, 951.5);
  rule(ctx, CENTER + half, CENTER + half + 30, 951.5);
}

export function drawCertificate(ctx: Ctx, name: string, fonts: FontFamilies) {
  ctx.textBaseline = "alphabetic";
  drawPaper(ctx);
  drawFrame(ctx);
  const listTop = drawHeading(ctx, fonts, name);
  drawAuthorizations(ctx, fonts, listTop);
  drawSignatures(ctx, fonts);
  drawSeal(ctx, fonts, 290, 750);
  drawFooter(ctx, fonts);
}

/** Versão em texto do certificado, para leitores de tela. */
export function certificateAltText(name: string): string {
  const signatures = content.signatures
    .map((s) => `${fill(s.name, { sender: experience.senderName })}, ${s.role}`)
    .join("; ");
  return [
    content.header,
    `${content.titleLines.join(" ")} ${content.subtitle}`,
    `${content.certifyText} ${name} ${content.bodyText}`,
    ...content.authorizations,
    content.highlightedAuthorization,
    content.sealText,
    signatures,
    content.footer,
  ]
    .map((text) => text.replace(/[.:]$/, ""))
    .join(". ");
}
