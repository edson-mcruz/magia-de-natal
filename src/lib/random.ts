/**
 * Gerador pseudoaleatório com semente, usado somente na decoração. Com a mesma
 * semente, servidor e navegador desenham exatamente a mesma cena.
 */
export function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 9301 + 49297) % 233280;
    return state / 233280;
  };
}
