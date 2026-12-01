/**
 * Área da arte reservada para o QR Code: um quadrilátero qualquer, para que o
 * código acompanhe superfícies inclinadas (a face de uma caixa, uma etiqueta...).
 * Todas as coordenadas são em pixels da arte.
 */

export type Point = { x: number; y: number };
/** Cantos na ordem: superior esquerdo, superior direito, inferior direito, inferior esquerdo. */
export type Quad = [Point, Point, Point, Point];
/** Imagem RGB sem canal alfa, 3 bytes por pixel. */
export type Pixels = { data: Uint8Array; width: number; height: number };

const MIN_LUMINANCE = 0.55;
const COLOR_TOLERANCE = 34;
const MIN_AREA_FRACTION = 0.01;
/** Quanto a região detectada pode diferir do quadrilátero ajustado a ela. */
const MAX_SHAPE_ERROR = 0.08;

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

export function polygonArea(points: Point[]): number {
  const sum = points.reduce((total, p, i) => {
    const next = points[(i + 1) % points.length]!;
    return total + p.x * next.y - next.x * p.y;
  }, 0);
  return Math.abs(sum) / 2;
}

export function isConvex(quad: Quad): boolean {
  const turns = quad.map((p, i) => cross(p, quad[(i + 1) % 4]!, quad[(i + 2) % 4]!));
  return turns.every((t) => t > 0) || turns.every((t) => t < 0);
}

export function contains(quad: Quad, p: Point): boolean {
  const sides = quad.map((corner, i) => cross(corner, quad[(i + 1) % 4]!, p));
  return sides.every((s) => s >= 0) || sides.every((s) => s <= 0);
}

/** Transformação projetiva que leva o quadrado unitário (u, v) ao quadrilátero. */
export function projectInto([p0, p1, p2, p3]: Quad): (u: number, v: number) => Point {
  const sx = p0.x - p1.x + p2.x - p3.x;
  const sy = p0.y - p1.y + p2.y - p3.y;
  const dx1 = p1.x - p2.x;
  const dx2 = p3.x - p2.x;
  const dy1 = p1.y - p2.y;
  const dy2 = p3.y - p2.y;
  const det = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / det;
  const h = (dx1 * sy - sx * dy1) / det;
  return (u, v) => {
    const w = g * u + h * v + 1;
    return {
      x: ((p1.x - p0.x + g * p1.x) * u + (p3.x - p0.x + h * p3.x) * v + p0.x) / w,
      y: ((p1.y - p0.y + g * p1.y) * u + (p3.y - p0.y + h * p3.y) * v + p0.y) / w,
    };
  };
}

/** Maior "quadrado" centralizado na área, com lados iguais e a mesma inclinação dela. */
export function squareInside(area: Quad): Quad {
  const [tl, tr, br, bl] = area;
  const width = (distance(tl, tr) + distance(bl, br)) / 2;
  const height = (distance(tl, bl) + distance(tr, br)) / 2;
  const side = Math.min(width, height);
  const u = (1 - side / width) / 2;
  const v = (1 - side / height) / 2;
  const project = projectInto(area);
  return [project(u, v), project(1 - u, v), project(1 - u, 1 - v), project(u, 1 - v)];
}

function channelLuminance(value: number): number {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Luminância relativa (WCAG), de 0 a 1. */
export function luminance(r: number, g: number, b: number): number {
  return 0.2126 * channelLuminance(r) + 0.7152 * channelLuminance(g) + 0.0722 * channelLuminance(b);
}

/**
 * Luminância das partes mais escuras da área (percentil 2). Denuncia uma área
 * mal posicionada, que invada o desenho ao redor.
 */
export function darkestLuminance(pixels: Pixels, quad: Quad): number {
  const xs = quad.map((p) => p.x);
  const ys = quad.map((p) => p.y);
  const values: number[] = [];
  const step = Math.max(1, Math.floor(Math.sqrt(polygonArea(quad) / 20_000)));
  for (let y = Math.max(0, Math.ceil(Math.min(...ys))); y <= Math.min(pixels.height - 1, Math.max(...ys)); y += step) {
    for (let x = Math.max(0, Math.ceil(Math.min(...xs))); x <= Math.min(pixels.width - 1, Math.max(...xs)); x += step) {
      if (!contains(quad, { x, y })) continue;
      const i = (y * pixels.width + x) * 3;
      values.push(luminance(pixels.data[i]!, pixels.data[i + 1]!, pixels.data[i + 2]!));
    }
  }
  values.sort((a, b) => a - b);
  return values[Math.floor(values.length * 0.02)] ?? 0;
}

function convexHull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const half = (list: Point[]) => {
    const chain: Point[] = [];
    for (const p of list) {
      while (chain.length >= 2 && cross(chain.at(-2)!, chain.at(-1)!, p) <= 0) chain.pop();
      chain.push(p);
    }
    chain.pop();
    return chain;
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

/** Maior quadrilátero com vértices no contorno convexo. */
function largestQuad(hull: Point[]): Quad | undefined {
  // Descarta os vértices menos relevantes: 36 bastam e mantêm a busca instantânea.
  const points = [...hull];
  while (points.length > 36) {
    let weakest = 0;
    let smallest = Infinity;
    points.forEach((p, i) => {
      const area = Math.abs(cross(points.at(i - 1)!, p, points[(i + 1) % points.length]!));
      if (area < smallest) [weakest, smallest] = [i, area];
    });
    points.splice(weakest, 1);
  }

  let best: Quad | undefined;
  let bestArea = 0;
  const n = points.length;
  for (let a = 0; a < n - 3; a++)
    for (let b = a + 1; b < n - 2; b++)
      for (let c = b + 1; c < n - 1; c++)
        for (let d = c + 1; d < n; d++) {
          const quad: Quad = [points[a]!, points[b]!, points[c]!, points[d]!];
          const area = polygonArea(quad);
          if (area > bestArea) [best, bestArea] = [quad, area];
        }
  return best;
}

type Line = { center: Point; direction: Point };

/** Reta que melhor se ajusta aos pontos (mínimos quadrados, perpendicular). */
function fitLine(points: Point[]): Line {
  const center = {
    x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
    y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
  };
  let xx = 0;
  let xy = 0;
  let yy = 0;
  for (const p of points) {
    xx += (p.x - center.x) ** 2;
    xy += (p.x - center.x) * (p.y - center.y);
    yy += (p.y - center.y) ** 2;
  }
  const angle = Math.atan2(2 * xy, xx - yy) / 2;
  return { center, direction: { x: Math.cos(angle), y: Math.sin(angle) } };
}

function intersect(a: Line, b: Line): Point {
  const det = a.direction.x * b.direction.y - a.direction.y * b.direction.x;
  const t = ((b.center.x - a.center.x) * b.direction.y - (b.center.y - a.center.y) * b.direction.x) / det;
  return { x: a.center.x + a.direction.x * t, y: a.center.y + a.direction.y * t };
}

/**
 * Alinha cada lado ao contorno da região, usando só o trecho central do lado.
 * Assim, cantos arredondados não entortam nem encolhem o quadrilátero.
 */
function alignToOutline(quad: Quad, outline: Point[]): Quad | undefined {
  const lines = quad.map((a, i) => {
    const b = quad[(i + 1) % 4]!;
    const length = distance(a, b);
    const near = outline.filter((p) => {
      const along = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / length ** 2;
      return along > 0.2 && along < 0.8 && Math.abs(cross(a, b, p)) / length < Math.max(4, length * 0.05);
    });
    return near.length >= 8 ? fitLine(near) : undefined;
  });
  const [l0, l1, l2, l3] = lines;
  if (!l0 || !l1 || !l2 || !l3) return undefined;
  const corners: Quad = [intersect(l3, l0), intersect(l0, l1), intersect(l1, l2), intersect(l2, l3)];
  return corners.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)) ? corners : undefined;
}

/** Ordena os cantos: superior esquerdo primeiro e depois em sentido horário. */
export function orderCorners(quad: Quad): Quad {
  const cx = quad.reduce((sum, p) => sum + p.x, 0) / 4;
  const cy = quad.reduce((sum, p) => sum + p.y, 0) / 4;
  const clockwise = [...quad].sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
  const first = clockwise.reduce((best, p, i) => (p.x + p.y < clockwise[best]!.x + clockwise[best]!.y ? i : best), 0);
  return [0, 1, 2, 3].map((i) => clockwise[(first + i) % 4]!) as Quad;
}

/**
 * Procura na arte a maior área clara, lisa e de quatro lados. Áreas encostadas
 * na borda são ignoradas, pois costumam ser o fundo do cartão.
 */
export function detectArea({ data, width, height }: Pixels): Quad | undefined {
  const total = width * height;
  // Número da região a que cada pixel pertence (0 = ainda nenhuma)
  const label = new Int32Array(total);
  let current = 0;
  const isLight = (i: number) => luminance(data[i * 3]!, data[i * 3 + 1]!, data[i * 3 + 2]!) >= MIN_LUMINANCE;
  const similar = (i: number, seed: number) =>
    Math.abs(data[i * 3]! - data[seed * 3]!) <= COLOR_TOLERANCE &&
    Math.abs(data[i * 3 + 1]! - data[seed * 3 + 1]!) <= COLOR_TOLERANCE &&
    Math.abs(data[i * 3 + 2]! - data[seed * 3 + 2]!) <= COLOR_TOLERANCE;

  let best: Quad | undefined;
  let bestArea = total * MIN_AREA_FRACTION;

  for (let seed = 0; seed < total; seed++) {
    if (label[seed] || !isLight(seed)) continue;

    // Região contínua de cor parecida com a do pixel inicial
    const region = [seed];
    const outline: Point[] = [];
    label[seed] = ++current;
    let touchesBorder = false;
    for (let k = 0; k < region.length; k++) {
      const i = region[k]!;
      const x = i % width;
      const y = (i - x) / width;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) touchesBorder = true;
      let onOutline = false;
      const neighbors = [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width];
      for (const n of neighbors) {
        if (n < 0 || n >= total) continue;
        if (label[n] === current) continue;
        if (label[n] || !similar(n, seed)) {
          onOutline = true;
          continue;
        }
        label[n] = current;
        region.push(n);
      }
      if (onOutline) outline.push({ x, y });
    }
    if (touchesBorder || region.length <= bestArea) continue;

    const hull = convexHull(region.map((i) => ({ x: i % width, y: Math.floor(i / width) })));
    const inner = largestQuad(hull);
    const aligned = inner && alignToOutline(inner, outline);
    const quad = aligned && alignToOutline(aligned, outline);
    if (!quad) continue;
    const quadArea = polygonArea(quad);
    if (Math.abs(region.length - quadArea) / quadArea > MAX_SHAPE_ERROR) continue;

    best = orderCorners(quad);
    bestArea = region.length;
  }
  return best;
}
