import { CERT_HEIGHT, CERT_WIDTH, drawCertificate, type FontFamilies } from "./draw";

/** Fator de exportação: 720 × 1018 vira um PNG de 1440 × 2036. */
const EXPORT_SCALE = 2;
const FONT_TIMEOUT_MS = 6000;

function readFontFamilies(): FontFamilies {
  const styles = getComputedStyle(document.documentElement);
  const read = (variable: string, fallback: string) =>
    `${styles.getPropertyValue(variable).trim() || fallback}, ${fallback}`;
  return {
    serif: read("--font-serif", "Georgia"),
    sans: read("--font-sans", "sans-serif"),
    script: read("--font-script", "cursive"),
  };
}

/**
 * Espera as variações usadas no desenho. Pede somente a fonte principal de cada
 * família: as de reserva criadas pelo next/font apontam para fontes do sistema
 * (Arial, Times New Roman) que não existem em muitos celulares e fariam o
 * carregamento falhar. Uma fonte que falhe ou demore nunca impede o certificado.
 */
async function loadFonts(fonts: FontFamilies, sample: string) {
  const primary = (families: string) => families.split(",")[0]!.trim();
  const [serif, sans, script] = [primary(fonts.serif), primary(fonts.sans), primary(fonts.script)];
  const variants = [
    `500 20px ${serif}`,
    `600 20px ${serif}`,
    `700 20px ${serif}`,
    `italic 500 20px ${serif}`,
    `700 20px ${sans}`,
    `400 20px ${script}`,
  ];
  const loading = Promise.allSettled(variants.map((font) => document.fonts.load(font, sample)));
  const timeout = new Promise((resolve) => setTimeout(resolve, FONT_TIMEOUT_MS));
  await Promise.race([loading, timeout]);
}

export async function renderCertificate(name: string): Promise<Blob> {
  const fonts = readFontFamilies();
  await loadFonts(fonts, `${name} ${name.toLocaleUpperCase("pt-BR")} ãçéÇÃ 2027`);

  const canvas = document.createElement("canvas");
  canvas.width = CERT_WIDTH * EXPORT_SCALE;
  canvas.height = CERT_HEIGHT * EXPORT_SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponível neste navegador.");
  ctx.scale(EXPORT_SCALE, EXPORT_SCALE);
  drawCertificate(ctx, name, fonts);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      canvas.width = 0; // libera memória em aparelhos mais simples
      if (blob) resolve(blob);
      else reject(new Error("Falha ao gerar a imagem."));
    }, "image/png");
  });
}
