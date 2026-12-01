import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import nextEnv from "@next/env";
import { ConfigError, loadRecipients } from "../../src/lib/recipients";
import { getBaseUrl, recipientUrl } from "../../src/lib/urls";
import { loadArt, type Art } from "./art";
import { isPerPage, loadPrintConfig, PER_PAGE_OPTIONS, type PerPage } from "./config";
import { buildCardsPdf, type Card } from "./pdf";
import { drawCode, readCode, renderPreview } from "./qr";

const USAGE = `Uso:
  npm run dev:generate-print                      gera o PDF dos cartões com o padrão de print.config.json
  npm run dev:generate-print -- [opções]

Opções:
  --per-page N   cartões por folha A4: ${PER_PAGE_OPTIONS.join(" ou ")} (padrão: perPage de print.config.json)
  --preview      gera só a imagem de um cartão, para conferir o QR Code, em vez do PDF
  --help         mostra esta ajuda`;

type Command = "card" | "preview";
type Arguments = { command: Command; perPage?: PerPage } | { command: "help" };

function readArguments(): Arguments {
  let parsed;
  try {
    parsed = parseArgs({
      options: { "per-page": { type: "string" }, preview: { type: "boolean" }, help: { type: "boolean" } },
    });
  } catch {
    throw new ConfigError(`Parâmetros inválidos: ${process.argv.slice(2).join(" ")}\n\n${USAGE}`);
  }

  const { values } = parsed;
  if (values.help) return { command: "help" };
  const command: Command = values.preview ? "preview" : "card";

  const raw = values["per-page"];
  if (raw === undefined) return { command };
  const perPage = Number(raw);
  if (!isPerPage(perPage)) {
    throw new ConfigError(`--per-page deve ser ${PER_PAGE_OPTIONS.join(" ou ")} (recebido: "${raw}").`);
  }
  return { command, perPage };
}

const describeArea = (art: Art) =>
  `${art.areaSource}: [${art.area.map((p) => `[${Math.round(p.x)}, ${Math.round(p.y)}]`).join(", ")}]`;

async function main() {
  const args = readArguments();
  if (args.command === "help") {
    console.log(USAGE);
    return;
  }

  const cwd = process.cwd();
  // Mesmas regras de .env do Next.js, com os valores de produção: o material
  // impresso deve apontar para o endereço publicado.
  nextEnv.loadEnvConfig(cwd, false, { info: () => {}, error: console.error });

  const fileConfig = loadPrintConfig(cwd);
  const config = { ...fileConfig, perPage: args.perPage ?? fileConfig.perPage };
  const baseUrl = getBaseUrl();
  const { recipients, source } = loadRecipients({ cwd });
  const cards: Card[] = recipients.map(({ id, name }) => ({ name, url: recipientUrl(baseUrl, id) }));
  const art = await loadArt(cwd, config);

  const save = (file: string, content: Uint8Array) => {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, content);
    return path.relative(cwd, file);
  };
  const outputPath = path.resolve(cwd, config.output);

  if (args.command === "preview") {
    const code = drawCode(cards[0]!.url, art.qr, config.qr.errorCorrection);
    const name = { text: cards[0]!.name, config: config.name };
    const file = save(outputPath.replace(/\.pdf$/i, "-preview.png"), await renderPreview(art, code, config.qr, name));
    console.log(`
Prévia gerada (o contorno azul marca a área do QR Code e não aparece no PDF)
  Área do QR Code:  ${describeArea(art)}
  Leitura:          ${(await readCode(art, code, config.qr)) === cards[0]!.url ? "ok" : "FALHOU"}
  Arquivo:          ${file}
`);
    return;
  }

  const unreadable: string[] = [];
  for (const card of cards) {
    const code = drawCode(card.url, art.qr, config.qr.errorCorrection);
    if ((await readCode(art, code, config.qr)) !== card.url) unreadable.push(card.name);
  }

  const result = await buildCardsPdf(cards, art, config);
  const file = save(outputPath, result.bytes);

  const { warnings } = result;
  if (unreadable.length > 0) {
    warnings.unshift(`a conferência automática não conseguiu ler o QR Code de: ${unreadable.join(", ")}. Teste antes de imprimir.`);
  }
  if (/^https?:\/\/(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(baseUrl)) {
    warnings.unshift(`APP_BASE_URL aponta para ${baseUrl}; os QR Codes não funcionarão em outros aparelhos.`);
  }

  const { cardMm, layout } = result;
  console.log(`\nOrdem dos cartões (da esquerda para a direita, de cima para baixo):`);
  result.pages.forEach((page, i) => {
    console.log(`  Página ${i + 1}: ${page.map((card, j) => `${j + 1}. ${card.name}`).join("   ")}`);
  });
  console.log(`
Cartões gerados com sucesso
  Origem dos destinatários:   ${source}
  URL base:                   ${baseUrl}
  Destinatários processados:  ${recipients.length}
  Cartões gerados:            ${cards.length}
  Páginas A4:                 ${result.pages.length}
  Cartões por página:         ${config.perPage} (${layout.columns} × ${layout.rows})
  Tamanho do cartão:          ${cardMm.width.toFixed(1)} × ${cardMm.height.toFixed(1)} mm (QR Code: ${result.qrMm.toFixed(1)} mm)
  Área do QR Code:            ${describeArea(art)}
  QR Codes conferidos:        ${cards.length - unreadable.length} de ${cards.length} lidos corretamente
  Arquivo:                    ${file}`);
  for (const warning of warnings) console.warn(`\n  Atenção: ${warning}`);
  console.log("\n  Imprima em tamanho real (100%), sem a opção de ajustar à página.\n");
}

main().catch((error: unknown) => {
  if (error instanceof ConfigError) console.error(`\nErro: ${error.message}\n\nNenhum arquivo foi gerado.\n`);
  else console.error(error);
  process.exitCode = 1;
});
