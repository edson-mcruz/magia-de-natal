import { ConfigError } from "./recipients";

/** Lê e valida APP_BASE_URL, devolvendo-a sem barra no final. */
export function getBaseUrl(env: Record<string, string | undefined> = process.env): string {
  const value = env.APP_BASE_URL?.trim();
  if (!value) {
    throw new ConfigError("APP_BASE_URL não definida. Configure-a em .env.local (veja .env.example).");
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ConfigError(`APP_BASE_URL inválida: "${value}". Exemplo: https://magia-de-natal.vercel.app`);
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new ConfigError(`APP_BASE_URL deve começar com https:// (recebido: "${value}").`);
  }
  if (url.search || url.hash) {
    throw new ConfigError(`APP_BASE_URL não pode conter "?" ou "#" (recebido: "${value}").`);
  }
  return url.href.replace(/\/+$/, "");
}

export function recipientUrl(baseUrl: string, id: string): string {
  return `${baseUrl}/${id}`;
}
