// Keep only navigation metadata in this tab. Re-fetch prices and availability on return.
let previous:
  { url: string; slug: string; pages: number; y: number } | undefined;
export function rememberCatalog(slug: string, pages: number) {
  previous = {
    url: location.pathname + location.search,
    slug,
    pages,
    y: window.scrollY,
  };
}
export function catalogReturn(slug: string) {
  return previous?.slug === slug ? previous.url : '/productos';
}
export function resumeCatalog() {
  return previous?.url === location.pathname + location.search
    ? previous
    : undefined;
}
export function forgetCatalog() {
  previous = undefined;
}
