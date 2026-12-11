import type { CatalogSelection } from './catalog-path';
const key = 'superpet.catalog.filters';
let current: CatalogSelection = {};
export const catalogNavigation = 'superpet:catalog-navigation';
export function readCatalogSession(): CatalogSelection {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? 'null') ?? current;
  } catch {
    return current;
  }
}
export function saveCatalogSession(selection: CatalogSelection) {
  current = selection;
  try {
    sessionStorage.setItem(key, JSON.stringify(selection));
  } catch {
    /* Keep filters in memory if storage is unavailable. */
  }
}
export function selectCatalog(selection: CatalogSelection) {
  saveCatalogSession(selection);
  window.dispatchEvent(new Event(catalogNavigation));
}
