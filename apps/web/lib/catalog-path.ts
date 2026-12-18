const prefixes = {
  species: 'para',
  category: 'categoria',
  brand: 'marca',
  q: 'buscar',
} as const;
export type CatalogSelection = Partial<
  Record<
    keyof typeof prefixes | 'sort' | 'loose' | 'available',
    string | undefined
  >
>;

export function readCatalogPath(segments: string[]): CatalogSelection | null {
  const selection: CatalogSelection = {};
  for (const segment of segments) {
    const key = (Object.keys(prefixes) as (keyof typeof prefixes)[]).find(
      (key) => segment.startsWith(prefixes[key] + '-'),
    );
    if (!key || selection[key]) return null;
    const value = segment.slice(prefixes[key].length + 1);
    if (!value) return null;
    try {
      selection[key] = decodeURIComponent(value);
    } catch {
      return null;
    }
  }
  return selection;
}
export function catalogHref(selection: CatalogSelection) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(selection)) {
    if (value && !(key === 'sort' && value === 'name_asc'))
      params.set(key, value);
  }
  return '/productos' + (params.size ? '?' + params : '');
}
