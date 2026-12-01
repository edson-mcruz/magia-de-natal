import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import { contains, polygonArea, projectInto, squareInside, type Quad } from "../scripts/print/area";
import { prepareArt } from "../scripts/print/art";
import { DEFAULT_NAME, parsePrintConfig } from "../scripts/print/config";
import { computeLayout } from "../scripts/print/layout";
import { buildCardsPdf } from "../scripts/print/pdf";
import { drawCode, readCode, renderPreview } from "../scripts/print/qr";

const raw = JSON.parse(readFileSync("print.config.json", "utf8"));
const config = parsePrintConfig(
  JSON.stringify({ ...raw, qr: { area: "auto", errorCorrection: "M", color: "#0B1A33", background: "none" } }),
);
const close = (a: number, b: number, tolerance = 1e-6) => assert.ok(Math.abs(a - b) < tolerance, `${a} ≠ ${b}`);
const URL_TEXT = "https://magia-de-natal.vercel.app/a82f91";

/** Arte de teste com fundo escuro e "neve", sobre a qual se desenha a área reservada. */
const snow = Array.from({ length: 150 }, (_, i) => `<circle cx="${(i * 97) % 800}" cy="${(i * 61) % 1200}" r="3" fill="#fff"/>`).join("");
const art = (shapes: string, background = "#14233c", format: "png" | "jpeg" = "png") =>
  sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1200"><rect width="800" height="1200" fill="${background}"/>${snow}${shapes}</svg>`,
    ),
  )[format]({ quality: 85 }).toBuffer();
const polygon = (points: number[][], fill = "#F2ECDD") => `<polygon points="${points.join(" ")}" fill="${fill}"/>`;

const AREAS: Record<string, number[][]> = {
  "quadrado reto": [[200, 600], [500, 600], [500, 900], [200, 900]],
  "retângulo alto": [[200, 500], [480, 500], [480, 1000], [200, 1000]],
  "face inclinada": [[416, 928], [600, 886], [600, 1092], [418, 1140]],
  "em perspectiva": [[250, 600], [560, 560], [520, 900], [290, 860]],
  girado: [[350, 500], [600, 600], [500, 850], [250, 750]],
};

describe("layout", () => {
  for (const perPage of [4, 6] as const) {
    for (const aspect of [0.6, 0.709, 1, 1.41, 1.8]) {
      for (const orientation of ["auto", "portrait", "landscape"] as const) {
        it(`${perPage} por página, proporção ${aspect}, ${orientation}`, () => {
          const { slots, pageWidth, pageHeight } = computeLayout({ perPage, orientation, marginMm: 8, gapMm: 6, aspect });
          assert.equal(slots.length, perPage);
          for (const s of slots) {
            close(s.width / s.height, aspect);
            assert.ok(s.x >= 8 - 1e-6 && s.y >= 8 - 1e-6);
            assert.ok(s.x + s.width <= pageWidth - 8 + 1e-6 && s.y + s.height <= pageHeight - 8 + 1e-6);
          }
          // Centralizado na folha
          close(Math.min(...slots.map((s) => s.x)), pageWidth - Math.max(...slots.map((s) => s.x + s.width)));
          close(Math.min(...slots.map((s) => s.y)), pageHeight - Math.max(...slots.map((s) => s.y + s.height)));
        });
      }
    }
  }
  it("rejeita margens sem espaço útil", () => {
    assert.throws(() => computeLayout({ perPage: 6, orientation: "portrait", marginMm: 60, gapMm: 60, aspect: 1 }), /espaço/);
  });
});

describe("área do QR Code", () => {
  for (const [name, corners] of Object.entries(AREAS)) {
    for (const format of ["png", "jpeg"] as const) {
      it(`detecta e preenche: ${name} (${format})`, async () => {
        const prepared = await prepareArt(await art(polygon(corners), undefined, format), config.qr);
        prepared.area.forEach((p, i) => {
          close(p.x, corners[i]![0]!, 5);
          close(p.y, corners[i]![1]!, 5);
        });
        const expected = corners.map(([x, y]) => ({ x: x!, y: y! })) as Quad;
        const center = { x: prepared.qr.reduce((s, p) => s + p.x, 0) / 4, y: prepared.qr.reduce((s, p) => s + p.y, 0) / 4 };
        for (const p of prepared.qr) {
          assert.ok(contains(expected, { x: p.x + (center.x - p.x) * 0.03, y: p.y + (center.y - p.y) * 0.03 }));
        }
        const code = drawCode(URL_TEXT, prepared.qr, "M");
        assert.equal(await readCode(prepared, code, config.qr), URL_TEXT);
        assert.equal((await sharp(await renderPreview(prepared, code, config.qr)).metadata()).width, 800);
      });
    }
  }
  for (const [radius, border] of [[0, "#D9BE8C"], [24, "none"], [32, "#D9BE8C"], [32, "#F3E3BF"]] as const) {
    it(`não entorta com cantos de raio ${radius} e borda ${border}`, async () => {
      const panel = `<rect x="250" y="600" width="300" height="300" rx="${radius}" fill="#fff" stroke="${border}" stroke-width="5"/>`;
      const { area } = await prepareArt(await art(panel), config.qr);
      const expected = [[250, 600], [550, 600], [550, 900], [250, 900]];
      area.forEach((p, i) => {
        close(p.x, expected[i]![0]!, 5);
        close(p.y, expected[i]![1]!, 5);
      });
    });
  }
  it("ignora um fundo claro e encontra o painel", async () => {
    const frame = '<rect x="240" y="590" width="320" height="320" fill="#a8232e"/>';
    const prepared = await prepareArt(await art(frame + polygon(AREAS["quadrado reto"]!.map(([x, y]) => [x! + 50, y!])), "#ffffff"), config.qr);
    close(prepared.area[0].x, 250, 5);
  });
  it("explica quando não há área reservada", async () => {
    await assert.rejects(prepareArt(await art(""), config.qr), /Não foi possível localizar/);
    await assert.rejects(prepareArt(await art('<circle cx="400" cy="700" r="200" fill="#fff"/>'), config.qr), /Não foi possível/);
  });
  it("usa os cantos configurados e acusa posição ruim", async () => {
    const image = await art(polygon(AREAS["quadrado reto"]!));
    const at = (points: number[][]) => ({ ...config.qr, area: points.map(([x, y]) => ({ x: x!, y: y! })) as Quad });
    const prepared = await prepareArt(image, at([[210, 610], [490, 610], [490, 890], [210, 890]]));
    assert.equal(prepared.areaSource, "configurada");
    await assert.rejects(prepareArt(image, at([[100, 610], [400, 610], [400, 890], [100, 890]])), /clara e lisa/);
    await assert.rejects(prepareArt(image, at([[210, 610], [900, 610], [900, 890], [210, 890]])), /sai da arte/);
    await assert.rejects(prepareArt(image, at([[210, 610], [490, 890], [490, 610], [210, 890]])), /quadrilátero válido/);
  });
  it("uma cor de fundo permite qualquer posição", async () => {
    const qr = { ...config.qr, background: "#FFFFFF", area: AREAS.girado!.map(([x, y]) => ({ x: x!, y: y! })) as Quad };
    const prepared = await prepareArt(await art(""), qr);
    assert.equal(await readCode(prepared, drawCode(URL_TEXT, prepared.qr, "M"), qr), URL_TEXT);
  });
  it("projeta os cantos exatamente e mantém o quadrado centralizado", () => {
    const quad = AREAS["em perspectiva"]!.map(([x, y]) => ({ x: x!, y: y! })) as Quad;
    const project = projectInto(quad);
    [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([u, v], i) => {
      close(project(u!, v!).x, quad[i]!.x);
      close(project(u!, v!).y, quad[i]!.y);
    });
    const tall: Quad = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 300 }, { x: 0, y: 300 }];
    assert.deepEqual(squareInside(tall).map((p) => Math.round(p.y)), [100, 100, 200, 200]);
  });
});

describe("print.config.json", () => {
  const rejects = (patch: object, pattern: RegExp) =>
    assert.throws(() => parsePrintConfig(JSON.stringify({ ...raw, ...patch })), pattern);
  it("rejeita valores inválidos", () => {
    rejects({ perPage: 5 }, /perPage/);
    rejects({ marginMm: "8" }, /marginMm/);
    rejects({ margem: 1 }, /desconhecido/);
    rejects({ output: "a.png" }, /\.pdf/);
    rejects({ qr: { ...raw.qr, color: "azul" } }, /qr\.color/);
    rejects({ qr: { ...raw.qr, color: "#FFFFFF", background: "#000000" } }, /contraste/);
    rejects({ qr: { ...raw.qr, area: "centro" } }, /qr\.area/);
    rejects({ qr: { ...raw.qr, area: [[0, 0], [1, 0], [1, 1]] } }, /qr\.area/);
    rejects({ qr: { ...raw.qr, area: [[0, 0], [1, 0], [1, 1], [0, "1"]] } }, /qr\.area/);
    rejects({ name: { show: "sim" } }, /name\.show/);
    rejects({ name: { sizePercent: 20 } }, /name\.sizePercent/);
    rejects({ name: { color: "creme" } }, /name\.color/);
    rejects({ name: { leftPercent: -1 } }, /name\.leftPercent/);
    rejects({ name: { tamanho: 7 } }, /desconhecido/);
  });
  it("usa o padrão quando a seção name é omitida ou incompleta", () => {
    const { name: _, ...withoutName } = raw;
    assert.deepEqual(parsePrintConfig(JSON.stringify(withoutName)).name, DEFAULT_NAME);
    assert.deepEqual(parsePrintConfig(JSON.stringify({ ...raw, name: { show: false } })).name, { ...DEFAULT_NAME, show: false });
  });
});

describe("PDF", () => {
  const cards = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `P${i}`, url: `https://exemplo.com/id${i}00` }));
  for (const [count, perPage, expected] of [[10, 4, 3], [10, 6, 2], [4, 4, 1], [5, 4, 2], [1, 6, 1]] as const) {
    it(`${count} destinatários, ${perPage} por página: ${expected} página(s) A4`, async () => {
      const prepared = await prepareArt(await art(polygon(AREAS["face inclinada"]!)), config.qr);
      const { bytes } = await buildCardsPdf(cards(count), prepared, { ...config, perPage });
      const pdf = await PDFDocument.load(bytes);
      assert.equal(pdf.getPageCount(), expected);
      for (const page of pdf.getPages()) {
        const sides = [page.getWidth(), page.getHeight()].map((pt) => Math.round((pt / 72) * 25.4)).sort((a, b) => a - b);
        assert.deepEqual(sides, [210, 297]);
      }
    });
  }
  it("imprime nomes acentuados, longos ou com letras fora do alfabeto latino", async () => {
    const prepared = await prepareArt(await art(polygon(AREAS["face inclinada"]!)), config.qr);
    const names = ["Conceição Araújo", "Łukasz 李", "Maria Aparecida dos Santos Albuquerque"];
    const list = names.map((name, i) => ({ name, url: `https://exemplo.com/id${i}00` }));
    const pdf = await PDFDocument.load((await buildCardsPdf(list, prepared, config)).bytes);
    assert.equal(pdf.getPageCount(), 1);
  });
  it("rejeita arte que não seja PNG ou JPG", async () => {
    await assert.rejects(prepareArt(Buffer.from("texto"), config.qr), /PNG ou JPG/);
  });
});
