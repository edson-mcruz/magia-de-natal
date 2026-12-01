import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  ConfigError,
  formatRecipientsFile,
  LOCAL_FILE,
  mergeNames,
  parseRecipients,
  type Recipient,
} from "../../src/lib/recipients";

const NAMES_FILE = "names.txt";

const USAGE = `Uso:
  npm run dev:add-recipients

Lê ${NAMES_FILE} (um nome por linha; linhas vazias e iniciadas por # são ignoradas)
e acrescenta os nomes novos a ${LOCAL_FILE}, gerando um id aleatório para cada um.
Quem já está na lista mantém o id.`;

function readNames(cwd: string): string[] {
  if (process.argv.length > 2) {
    throw new ConfigError(`O comando não recebe parâmetros. Coloque os nomes em ${NAMES_FILE}.\n\n${USAGE}`);
  }
  const filePath = path.join(cwd, NAMES_FILE);
  if (!existsSync(filePath)) {
    throw new ConfigError(`Arquivo ${NAMES_FILE} não encontrado. Copie o exemplo e edite os nomes:\n  cp names.example.txt ${NAMES_FILE}\n\n${USAGE}`);
  }
  const names = readFileSync(filePath, "utf8")
    .replace(/^﻿/, "")
    .split(/\r?\n/)
    .filter((line) => line.trim() && !line.trim().startsWith("#"));
  if (names.length === 0) throw new ConfigError(`${NAMES_FILE} não tem nenhum nome.`);
  return names;
}

function main() {
  const cwd = process.cwd();
  const names = readNames(cwd);

  const filePath = path.join(cwd, LOCAL_FILE);
  const existing: Recipient[] = existsSync(filePath) ? parseRecipients(readFileSync(filePath, "utf8"), LOCAL_FILE) : [];
  const { recipients, added, skipped } = mergeNames(existing, names);

  if (added.length > 0) {
    // Valida o resultado com as mesmas regras do site e da impressão antes de gravar.
    const content = formatRecipientsFile(recipients);
    parseRecipients(content, LOCAL_FILE);
    writeFileSync(filePath, content);
  }

  const width = Math.max(...added.map(({ name }) => name.length), 0);
  console.log(added.length > 0 ? `\nAdicionados a ${LOCAL_FILE}:` : `\nNenhum nome novo; ${LOCAL_FILE} não foi alterado.`);
  for (const { id, name } of added) console.log(`  ${name.padEnd(width)}  ${id}`);
  if (skipped.length > 0) {
    console.log(`\nJá estavam na lista (id mantido): ${skipped.join(", ")}`);
    console.log("  Para duas pessoas com o mesmo nome, inclua o sobrenome.");
  }
  console.log(`\nTotal de destinatários: ${recipients.length}`);

  if (added.length > 0) {
    console.log(`
Para a Vercel, use este valor em RECIPIENTS_JSON e faça um novo deploy:
${JSON.stringify({ recipients })}
`);
  }
}

try {
  main();
} catch (error: unknown) {
  if (error instanceof ConfigError) console.error(`\nErro: ${error.message}\n\nNenhum arquivo foi alterado.\n`);
  else console.error(error);
  process.exitCode = 1;
}
