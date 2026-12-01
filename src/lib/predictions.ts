import repertoire from "@content/predictions.json";

export type PredictionCategory = {
  id: string;
  icon: string;
  label: string;
  title: string;
  phrases: string[];
};

export type Prediction = Omit<PredictionCategory, "phrases"> & { phrase: string };

/** FNV-1a de 32 bits com mistura final: simples, estável e sem dependências. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Escolhe o índice de maior pontuação para (destinatário, categoria, índice).
 * O resultado é sempre o mesmo para o mesmo id e cada categoria é independente.
 * Acrescentar uma frase no fim da lista só afeta quem for sorteado para ela.
 */
export function pickIndex(recipientId: string, categoryId: string, length: number): number {
  let best = 0;
  let bestScore = -1;
  for (let i = 0; i < length; i++) {
    const score = hash(`${recipientId}:${categoryId}:${i}`);
    if (score > bestScore) {
      best = i;
      bestScore = score;
    }
  }
  return best;
}

export function selectPredictions(
  recipientId: string,
  categories: PredictionCategory[] = repertoire.categories,
): Prediction[] {
  return categories.map(({ phrases, ...category }) => {
    const phrase = phrases[pickIndex(recipientId, category.id, phrases.length)];
    if (!phrase) {
      throw new Error(`content/predictions.json: a categoria "${category.id}" precisa de ao menos uma frase.`);
    }
    return { ...category, phrase };
  });
}
