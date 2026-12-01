function isAppleMobile(): boolean {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    // iPadOS se identifica como Mac, mas possui tela multitoque.
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function download(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * Salva a imagem. No iPhone/iPad abre a folha de compartilhamento, que oferece
 * "Salvar Imagem" na galeria; nos demais aparelhos faz o download.
 * Deve ser chamada diretamente no clique, pois o navegador exige um gesto.
 *
 * @returns false quando a pessoa cancela.
 */
export async function saveImage(blob: Blob, fileName: string): Promise<boolean> {
  if (isAppleMobile() && navigator.canShare) {
    const file = new File([blob], fileName, { type: "image/png" });
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return true;
      } catch (error) {
        if ((error as Error).name === "AbortError") return false;
      }
    }
  }
  download(blob, fileName);
  return true;
}
