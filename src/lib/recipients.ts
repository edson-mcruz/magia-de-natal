import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * Fonte única de destinatários, usada pela aplicação web e pela ferramenta de
 * impressão. Depende de `node:fs`, portanto só roda no servidor ou em scripts.
 *
 * Prioridade:
 *   1. variável de ambiente RECIPIENTS_JSON
 *   2. arquivo recipients.local.json, gerado por `npm run dev:add-recipients`
 */

export type Recipient = { id: string; name: string };

export type LoadedRecipients = { recipients: Recipient[]; source: string };

export class ConfigError extends Error {
  override name = "ConfigError";
}

export const LOCAL_FILE = "recipients.local.json";
const ID_PATTERN = /^[a-z0-9][a-z0-9-]{3,31}$/;
const MAX_NAME_LENGTH = 40;

function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const normalizeName = (name: string) => name.trim().replace(/\s+/g, " ");

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateEntry(entry: unknown, label: string): { errors: string[]; recipient?: Recipient } {
  if (!isObject(entry)) return { errors: [`${label}: deve ser um objeto com "id" e "name".`] };

  const errors: string[] = [];
  const id = typeof entry.id === "string" ? entry.id.trim() : "";
  const name = typeof entry.name === "string" ? normalizeName(entry.name) : "";

  if (!id) {
    errors.push(`${label}: campo obrigatório "id" ausente ou vazio.`);
  } else if (!ID_PATTERN.test(id)) {
    errors.push(`${label}: id "${id}" inválido. Use de 4 a 32 letras minúsculas, números ou hífens, sem acentos.`);
  } else if (name && id === slugify(name)) {
    errors.push(`${label}: id "${id}" é o próprio nome do destinatário. Use um código que não dependa do nome.`);
  }

  if (!name) {
    errors.push(`${label}: campo obrigatório "name" ausente ou vazio.`);
  } else if (name.length > MAX_NAME_LENGTH) {
    errors.push(`${label}: o nome passa de ${MAX_NAME_LENGTH} caracteres.`);
  }

  return errors.length > 0 ? { errors } : { errors, recipient: { id, name } };
}

/** Interpreta e valida a configuração, reunindo todos os problemas em um único erro. */
export function parseRecipients(text: string, source: string): Recipient[] {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^﻿/, ""));
  } catch (cause) {
    throw new ConfigError(`${source}: JSON inválido (${(cause as Error).message}).`);
  }

  if (!isObject(data) || !Array.isArray(data.recipients)) {
    throw new ConfigError(`${source}: esperado um objeto com a lista "recipients".`);
  }
  if (data.recipients.length === 0) {
    throw new ConfigError(`${source}: a lista "recipients" está vazia.`);
  }

  const errors: string[] = [];
  const recipients: Recipient[] = [];
  const firstPosition = new Map<string, number>();

  data.recipients.forEach((entry: unknown, index) => {
    const label = `destinatário ${index + 1}`;
    const result = validateEntry(entry, label);
    errors.push(...result.errors);
    if (!result.recipient) return;

    const { id } = result.recipient;
    const previous = firstPosition.get(id);
    if (previous !== undefined) {
      errors.push(`${label}: id "${id}" duplicado (já usado pelo destinatário ${previous}).`);
      return;
    }
    firstPosition.set(id, index + 1);
    recipients.push(result.recipient);
  });

  if (errors.length > 0) {
    throw new ConfigError(`${source}: configuração inválida.\n${errors.map((e) => `  - ${e}`).join("\n")}`);
  }
  return recipients;
}

type LoadOptions = {
  cwd?: string;
  env?: Record<string, string | undefined>;
};

export function loadRecipients(options: LoadOptions = {}): LoadedRecipients {
  const { cwd = /*turbopackIgnore: true*/ process.cwd(), env = process.env } = options;

  if (env.RECIPIENTS_JSON?.trim()) {
    const source = "variável RECIPIENTS_JSON";
    return { recipients: parseRecipients(env.RECIPIENTS_JSON, source), source };
  }

  const filePath = path.join(/*turbopackIgnore: true*/ cwd, LOCAL_FILE);
  if (existsSync(filePath)) {
    return { recipients: parseRecipients(readFileSync(filePath, "utf8"), LOCAL_FILE), source: LOCAL_FILE };
  }

  throw new ConfigError(
    `Nenhum destinatário configurado. Copie names.example.txt para names.txt, edite os nomes e rode "npm run dev:add-recipients", ou defina a variável de ambiente RECIPIENTS_JSON.`,
  );
}

export function findRecipient(id: string): Recipient | undefined {
  return loadRecipients().recipients.find((recipient) => recipient.id === id);
}

/** Identificador aleatório de 6 caracteres hexadecimais, como "a82f91". */
export const randomId = () => randomBytes(3).toString("hex");

export type MergeResult = { recipients: Recipient[]; added: Recipient[]; skipped: string[] };

/**
 * Acrescenta nomes ao fim da lista, gerando um id novo para cada um. Os
 * destinatários existentes e os seus ids nunca mudam, porque podem já estar
 * impressos. Um nome já presente (ignorando acentos, maiúsculas e espaços) é
 * pulado, o que permite rodar o comando de novo com a lista inteira.
 */
export function mergeNames(existing: Recipient[], names: string[], newId: () => string = randomId): MergeResult {
  const cleaned = names.map(normalizeName).filter(Boolean);
  const tooLong = cleaned.filter((name) => name.length > MAX_NAME_LENGTH);
  if (tooLong.length > 0) {
    throw new ConfigError(
      `Nomes com mais de ${MAX_NAME_LENGTH} caracteres:\n${tooLong.map((name) => `  - ${name}`).join("\n")}`,
    );
  }

  const known = new Set(existing.map(({ name }) => slugify(name)));
  const usedIds = new Set(existing.map(({ id }) => id));
  const added: Recipient[] = [];
  const skipped: string[] = [];

  for (const name of cleaned) {
    const key = slugify(name);
    if (known.has(key)) {
      skipped.push(name);
      continue;
    }
    let id = newId();
    for (let attempt = 0; usedIds.has(id) || !ID_PATTERN.test(id) || id === key; attempt++) {
      if (attempt >= 100) throw new ConfigError(`Não foi possível gerar um id único para "${name}".`);
      id = newId();
    }
    known.add(key);
    usedIds.add(id);
    added.push({ id, name });
  }

  return { recipients: [...existing, ...added], added, skipped };
}

/** Conteúdo do arquivo de destinatários, com um destinatário por linha. */
export function formatRecipientsFile(recipients: Recipient[]): string {
  const lines = recipients.map(({ id, name }) => `    { "id": ${JSON.stringify(id)}, "name": ${JSON.stringify(name)} }`);
  return `{\n  "recipients": [\n${lines.join(",\n")}\n  ]\n}\n`;
}
