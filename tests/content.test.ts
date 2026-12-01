import assert from "node:assert/strict";
import { describe, it } from "node:test";
import repertoire from "../content/predictions.json";
import { pickIndex, selectPredictions } from "../src/lib/predictions";
import { fill } from "../src/lib/text";

const ids = Array.from({ length: 3000 }, (_, i) => (i * 7919 + 4096).toString(16));

describe("seleção das previsões", () => {
  it("é sempre igual para o mesmo destinatário", () => {
    assert.deepEqual(selectPredictions("a82f91"), selectPredictions("a82f91"));
  });
  it("permanece estável entre versões do projeto", () => {
    // Mudar o algoritmo trocaria as previsões de cartões já impressos.
    const snapshot = ["a82f91", "b73d25", "c91e42"].map((id) => ["money", "work", "luck"].map((c) => pickIndex(id, c, 6)));
    assert.deepEqual(snapshot, [[5, 2, 1], [0, 1, 5], [4, 0, 1]]);
  });
  it("entrega uma frase válida por categoria", () => {
    for (const id of ids.slice(0, 200)) {
      selectPredictions(id).forEach((prediction, i) => {
        assert.ok(repertoire.categories[i]!.phrases.includes(prediction.phrase));
      });
    }
  });
  it("distribui todas as frases de forma equilibrada", () => {
    for (const category of ["money", "work", "luck"]) {
      const count = new Array<number>(6).fill(0);
      for (const id of ids) count[pickIndex(id, category, 6)]!++;
      for (const n of count) assert.ok(n > 400 && n < 600, `${category}: ${count}`);
    }
  });
  it("escolhe cada categoria de forma independente", () => {
    const pairs = new Set(ids.map((id) => `${pickIndex(id, "money", 6)}-${pickIndex(id, "work", 6)}`));
    assert.equal(pairs.size, 36);
  });
  it("preserva a maioria das escolhas ao acrescentar uma frase", () => {
    const changed = ids.filter((id) => pickIndex(id, "money", 6) !== pickIndex(id, "money", 7));
    assert.ok(changed.every((id) => pickIndex(id, "money", 7) === 6));
    assert.ok(changed.length < ids.length * 0.2);
  });
});

describe("conteúdo", () => {
  it("toda categoria tem os campos necessários e ids únicos", () => {
    for (const c of repertoire.categories) {
      for (const field of [c.id, c.label, c.title, c.icon, ...c.phrases]) assert.ok(field.trim());
      assert.ok(c.phrases.length > 0);
    }
    assert.equal(new Set(repertoire.categories.map((c) => c.id)).size, repertoire.categories.length);
  });
  it("substitui marcadores sem interpretar o valor", () => {
    assert.equal(fill("Olá, {name}! {x}", { name: "$& {name}" }), "Olá, $& {name}! {x}");
  });
});
