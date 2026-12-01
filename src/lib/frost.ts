import { seededRandom } from "./random";

/** Dimensões lógicas da raspadinha; o CSS escala o canvas mantendo a proporção. */
export const CARD_WIDTH = 342;
export const CARD_HEIGHT = 216;
export const REVEAL_THRESHOLD = 0.65;

const BRUSH = 40;

export type Point = { x: number; y: number };
type Ctx = CanvasRenderingContext2D;

function snowflake(ctx: Ctx, x: number, y: number, r: number, alpha: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
  ctx.lineWidth = 1.1;
  ctx.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(-r * 0.22, -r * 0.78);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(r * 0.22, -r * 0.78);
    ctx.stroke();
  }
  ctx.restore();
}

function roundedRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function star(ctx: Ctx, x: number, y: number, r: number) {
  const k = r * 0.22;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "rgba(184,145,90,0.95)";
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(k, -k);
  ctx.lineTo(r, 0);
  ctx.lineTo(k, k);
  ctx.lineTo(0, r);
  ctx.lineTo(-k, k);
  ctx.lineTo(-r, 0);
  ctx.lineTo(-k, -k);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Pinta a cobertura de gelo e neve sobre todo o canvas. */
export function paintFrost(canvas: HTMLCanvasElement): Ctx | null {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  const W = CARD_WIDTH;
  const H = CARD_HEIGHT;
  const cssWidth = canvas.clientWidth || W;
  const scale = (cssWidth / W) * Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);

  const ice = ctx.createLinearGradient(0, 0, W, H);
  ice.addColorStop(0, "#F5F9FC");
  ice.addColorStop(0.45, "#D5E4EE");
  ice.addColorStop(0.7, "#E9F2F7");
  ice.addColorStop(1, "#C6D9E5");
  ctx.fillStyle = ice;
  ctx.fillRect(0, 0, W, H);

  const shine = ctx.createRadialGradient(W * 0.28, H * 0.18, 8, W * 0.28, H * 0.18, W * 0.7);
  shine.addColorStop(0, "rgba(255,255,255,0.75)");
  shine.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = shine;
  ctx.fillRect(0, 0, W, H);

  const random = seededRandom(5);
  for (let i = 0; i < 1500; i++) {
    ctx.fillStyle =
      random() > 0.45 ? `rgba(255,255,255,${0.3 + random() * 0.6})` : `rgba(80,118,145,${random() * 0.16})`;
    ctx.fillRect(random() * W, random() * H, 0.8 + random() * 1.4, 0.8 + random() * 1.4);
  }

  snowflake(ctx, 40, 42, 18, 0.95);
  snowflake(ctx, 300, 50, 14, 0.9);
  snowflake(ctx, 60, 176, 12, 0.85);
  snowflake(ctx, 292, 170, 20, 0.95);
  snowflake(ctx, 180, 30, 8, 0.7);
  snowflake(ctx, 250, 112, 9, 0.6);
  snowflake(ctx, 96, 110, 7, 0.6);

  ctx.strokeStyle = "rgba(176,140,80,0.9)";
  ctx.lineWidth = 1.3;
  roundedRect(ctx, 10, 10, W - 20, H - 20, 12);
  ctx.stroke();
  ctx.setLineDash([2, 5]);
  ctx.strokeStyle = "rgba(176,140,80,0.5)";
  roundedRect(ctx, 16, 16, W - 32, H - 32, 9);
  ctx.stroke();
  ctx.setLineDash([]);

  star(ctx, 10, 10, 6);
  star(ctx, W - 10, 10, 6);
  star(ctx, 10, H - 10, 6);
  star(ctx, W - 10, H - 10, 6);
  return ctx;
}

/** Remove a cobertura ao longo do segmento entre dois pontos. */
export function scratch(ctx: Ctx, from: Point, to: Point) {
  ctx.globalCompositeOperation = "destination-out";
  ctx.lineCap = "round";
  ctx.lineWidth = BRUSH;
  ctx.strokeStyle = "#000";
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(to.x, to.y, BRUSH / 2, 0, Math.PI * 2);
  ctx.fill();
}

/** Fração (0 a 1) da área já raspada, por amostragem de pixels. */
export function clearedRatio(ctx: Ctx): number {
  const { width, height } = ctx.canvas;
  const data = ctx.getImageData(0, 0, width, height).data;
  let cleared = 0;
  let total = 0;
  for (let i = 3; i < data.length; i += 4 * 23) {
    total++;
    if ((data[i] ?? 255) < 100) cleared++;
  }
  return total > 0 ? cleared / total : 0;
}
