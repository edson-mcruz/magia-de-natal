/** Substitui marcadores como {name}; marcadores desconhecidos permanecem no texto. */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (marker, key: string) =>
    Object.hasOwn(values, key) ? String(values[key]) : marker,
  );
}
