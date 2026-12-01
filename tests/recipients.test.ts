import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import {
  ConfigError,
  formatRecipientsFile,
  loadRecipients,
  mergeNames,
  parseRecipients,
} from "../src/lib/recipients";
import { getBaseUrl, recipientUrl } from "../src/lib/urls";

const json = (recipients: unknown) => JSON.stringify({ recipients });
const rejects = (text: string, pattern: RegExp) =>
  assert.throws(() => parseRecipients(text, "teste"), (e) => e instanceof ConfigError && pattern.test(e.message));

describe("parseRecipients", () => {
  it("aceita uma lista válida e normaliza espaços", () => {
    assert.deepEqual(parseRecipients(json([{ id: "a82f91", name: "  Ana   Maria " }]), "teste"), [
      { id: "a82f91", name: "Ana Maria" },
    ]);
  });
  it("rejeita JSON e estruturas inválidas", () => {
    rejects("{", /JSON inválido/);
    rejects("[]", /lista "recipients"/);
    rejects(json([]), /vazia/);
    rejects(json(["x"]), /objeto com "id" e "name"/);
  });
  it("rejeita campos ausentes", () => {
    rejects(json([{ name: "Ana" }]), /"id" ausente/);
    rejects(json([{ id: "a82f91" }]), /"name" ausente/);
    rejects(json([{ id: "a82f91", name: "  " }]), /"name" ausente/);
  });
  it("rejeita ids duplicados, malformados ou iguais ao nome", () => {
    rejects(json([{ id: "a82f91", name: "Ana" }, { id: "a82f91", name: "Bia" }]), /duplicado/);
    for (const id of ["abc", "A82F91", "a/b/c", "joão1", "a b c d"]) rejects(json([{ id, name: "Ana" }]), /inválido/);
    rejects(json([{ id: "joao", name: "João" }]), /próprio nome/);
  });
  it("informa todos os problemas de uma vez", () => {
    rejects(json([{ id: "x", name: "Ana" }, { id: "b73d25" }]), /destinatário 1[\s\S]*destinatário 2/);
  });
});

describe("loadRecipients", () => {
  const dir = (files: Record<string, string>) => {
    const cwd = mkdtempSync(path.join(tmpdir(), "magia-"));
    for (const [file, text] of Object.entries(files)) writeFileSync(path.join(cwd, file), text);
    return cwd;
  };
  const one = (name: string) => json([{ id: "a82f91", name }]);
  const all = { "recipients.local.json": one("Local") };
  const load = (files: Record<string, string>, env: Record<string, string>) =>
    loadRecipients({ cwd: dir(files), env }).recipients[0]?.name;

  it("segue a prioridade: ambiente, arquivo local", () => {
    assert.equal(load(all, { RECIPIENTS_JSON: one("Ambiente") }), "Ambiente");
    assert.equal(load(all, { RECIPIENTS_JSON: " " }), "Local");
  });
  it("explica como configurar quando não há lista", () => {
    assert.throws(() => load({}, { NODE_ENV: "development" }), /Nenhum destinatário[\s\S]*names\.example\.txt/);
  });
  it("não recorre ao arquivo local quando a variável é inválida", () => {
    assert.throws(() => load(all, { RECIPIENTS_JSON: "{" }), /RECIPIENTS_JSON/);
  });
});

describe("mergeNames", () => {
  const ids = (...list: string[]) => () => list.shift() ?? "ffffff";
  const existing = [{ id: "a82f91", name: "João" }];

  it("gera ids para os nomes novos e mantém os existentes", () => {
    const result = mergeNames(existing, ["  Ana   Maria ", "", "Carlos"], ids("b73d25", "c91e42"));
    assert.deepEqual(result.recipients, [
      { id: "a82f91", name: "João" },
      { id: "b73d25", name: "Ana Maria" },
      { id: "c91e42", name: "Carlos" },
    ]);
    assert.deepEqual(result.added.map((r) => r.name), ["Ana Maria", "Carlos"]);
  });
  it("pula nomes já presentes, ignorando acentos e maiúsculas", () => {
    const result = mergeNames(existing, ["joao", "Ana", "ANA"], ids("b73d25", "c91e42"));
    assert.deepEqual(result.added, [{ id: "b73d25", name: "Ana" }]);
    assert.deepEqual(result.skipped, ["joao", "ANA"]);
  });
  it("gera outro id quando o sorteado já existe ou é inválido", () => {
    const result = mergeNames(existing, ["Ana"], ids("a82f91", "ana", "d00d01"));
    assert.deepEqual(result.added, [{ id: "d00d01", name: "Ana" }]);
  });
  it("rejeita nomes longos demais", () => {
    assert.throws(() => mergeNames([], ["x".repeat(41)]), (e) => e instanceof ConfigError && /40 caracteres/.test(e.message));
  });
  it("produz um arquivo que passa na validação", () => {
    const { recipients } = mergeNames(existing, ["Ana", "Carlos", "Maria \"Mel\""]);
    assert.deepEqual(parseRecipients(formatRecipientsFile(recipients), "teste"), recipients);
  });
});

describe("URLs", () => {
  it("monta o endereço apenas com o identificador", () => {
    assert.equal(recipientUrl(getBaseUrl({ APP_BASE_URL: "https://exemplo.com/" }), "a82f91"), "https://exemplo.com/a82f91");
  });
  it("rejeita valores inválidos", () => {
    for (const APP_BASE_URL of ["", "exemplo.com", "ftp://exemplo.com", "https://exemplo.com/?a=1"]) {
      assert.throws(() => getBaseUrl({ APP_BASE_URL }), ConfigError);
    }
  });
});
