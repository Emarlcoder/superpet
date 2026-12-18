'use client';
import { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  rememberCatalog,
  forgetCatalog,
  resumeCatalog,
} from '../lib/catalog-session';
import { catalogHref, type CatalogSelection } from '../lib/catalog-path';
import type { CatalogFilters } from '../lib/public-data';
import { ProductPrices } from './product-prices';
import { api, media, type Product } from '../lib/api';

type Results = { items: Product[]; nextCursor: string | null; total?: number };
export function Catalog() {
  const params = useSearchParams();
  const species = params.get('species') ?? '',
    category = params.get('category') ?? '',
    brand = params.get('brand') ?? '',
    sort = params.get('sort') ?? 'name_asc',
    available = params.get('available') === '1',
    loose = params.get('loose') === '1';
  const search = params.get('q') ?? '';
  const [q, setQ] = useState(search);
  const [expanded, setExpanded] = useState(false);
  const [filters, setFilters] = useState<CatalogFilters | null>(null);
  const [filterError, setFilterError] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [total, setTotal] = useState<number>();
  const [retry, setRetry] = useState(0);
  const [pagination, setPagination] = useState<{
    url: string;
    cursor: string;
  }>();
  const [next, setNext] = useState<string | null>(null);
  const pages = useRef(1);
  const scrollTarget = useRef<number | null>(null);
  useEffect(() => {
    if (loading || scrollTarget.current === null) return;
    window.scrollTo({ top: scrollTarget.current, behavior: 'instant' });
    scrollTarget.current = null;
  }, [loading, products]);
  const brands =
    filters?.brands.filter(
      (b) => !category || b.categoryIds.includes(category),
    ) ?? [];
  const selection = {
    species,
    category,
    brand,
    sort,
    q: search,
    available: available ? '1' : '',
    loose: loose ? '1' : '',
  };
  const url = catalogHref(selection);
  const cursor = pagination?.url === url ? pagination.cursor : '';
  function update(patch: CatalogSelection) {
    forgetCatalog();
    setPagination(undefined);
    window.history.replaceState(
      null,
      '',
      catalogHref({ ...selection, ...patch }),
    );
  }
  useEffect(() => {
    setQ(search);
    setPagination(undefined);
  }, [search]);
  useEffect(() => {
    if (q === search) return;
    const timer = setTimeout(() => {
      update({ q });
    }, 250);
    return () => clearTimeout(timer);
  }, [q, url]);
  useEffect(() => {
    const controller = new AbortController();
    setFilterError(false);
    api<CatalogFilters>('/catalog/filters', {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(90000)]),
    })
      .then(setFilters)
      .catch(() => {
        if (!controller.signal.aborted) setFilterError(true);
      });
    return () => controller.abort();
  }, [retry]);
  useEffect(() => {
    if (q !== search) return;
    const controller = new AbortController();
    const resume = !cursor ? resumeCatalog() : undefined;
    setLoading(true);
    setError('');
    if (!cursor) {
      setProducts([]);
      setTotal(undefined);
      setNext(null);
    }
    async function fetchResults() {
      const query = new URLSearchParams(url.split('?')[1]);
      query.set('limit', '24');
      let after = cursor;
      let count = 0;
      const items: Product[] = [];
      do {
        if (after) {
          query.set('cursor', after);
          query.delete('withTotal');
        } else query.set('withTotal', '1');
        const result = await api<Results>('/products?' + query, {
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(90000),
          ]),
        });
        if (controller.signal.aborted) return;
        if (!after) setTotal(result.total);
        items.push(...result.items);
        after = result.nextCursor ?? '';
        count++;
      } while (after && count < (resume?.pages ?? 1));
      pages.current = cursor ? pages.current + 1 : count;
      setProducts((previous) =>
        Array.from(
          new Map(
            (cursor ? [...previous, ...items] : items).map((p) => [p.id, p]),
          ).values(),
        ),
      );
      setNext(after || null);
      if (resume) {
        forgetCatalog();
        scrollTarget.current = resume.y;
      }
    }
    fetchResults()
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [url, cursor, retry, q]);
  const chips: [keyof CatalogSelection, string][] = [
    ['q', search],
    [
      'species',
      species === 'dog' ? 'Perros' : species === 'cat' ? 'Gatos' : '',
    ],
    [
      'category',
      category
        ? (filters?.categories.find((c) => c.id === category)?.name ??
          'Categoría')
        : '',
    ],
    [
      'brand',
      brand
        ? (filters?.brands.find((b) => b.id === brand)?.name ?? 'Marca')
        : '',
    ],
    ['loose', loose ? 'Por kilo' : ''],
    ['available', available ? 'Con stock' : ''],
  ];
  function clear() {
    setQ('');
    update({
      q: '',
      species: '',
      category: '',
      brand: '',
      available: '',
      loose: '',
      sort: '',
    });
  }
  const busy = loading || q !== search;
  return (
    <section className="catalog discovery">
      <h1 className="page-title">Su próximo favorito</h1>
      <div className="discovery-tools">
        <label>
          Buscar productos
          <input
            type="search"
            maxLength={100}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Nombre del producto"
          />
        </label>
        <label>
          Para
          <select
            value={species}
            onChange={(e) => update({ species: e.target.value })}
          >
            <option value="">Perros y gatos</option>
            <option value="dog">Perros</option>
            <option value="cat">Gatos</option>
          </select>
        </label>
        <label>
          Ordenar
          <select
            value={sort}
            onChange={(e) => update({ sort: e.target.value })}
          >
            <option value="name_asc">Nombre</option>
            <option value="price_asc">Menor precio por unidad</option>
            <option value="price_desc">Mayor precio por unidad</option>
          </select>
        </label>
        <button
          className="filter-toggle secondary"
          aria-expanded={expanded}
          aria-controls="more-filters"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? 'Ocultar filtros' : 'Más filtros'}
        </button>
      </div>
      <div id="more-filters" className="filter-options" data-open={expanded}>
        <label>
          Categoría
          <select
            value={category}
            onChange={(e) => {
              const id = e.target.value;
              update({
                category: id,
                brand:
                  !id ||
                  filters?.brands
                    .find((b) => b.id === brand)
                    ?.categoryIds.includes(id)
                    ? brand
                    : '',
              });
            }}
          >
            <option value="">Todas</option>
            {filters?.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Marca
          <select
            value={brand}
            onChange={(e) => update({ brand: e.target.value })}
          >
            <option value="">Todas</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={loose}
            onChange={() => update({ loose: loose ? '' : '1' })}
          />
          Por kilo
        </label>
        <label>
          <input
            type="checkbox"
            checked={available}
            onChange={() => update({ available: available ? '' : '1' })}
          />
          Solo con stock
        </label>
      </div>
      {filterError && (
        <p role="alert">
          No pudimos cargar las marcas y categorías.{' '}
          <button onClick={() => setRetry(retry + 1)}>
            Reintentar filtros
          </button>
        </p>
      )}
      <div className="filter-chips">
        {chips.map(
          ([key, label]) =>
            label && (
              <button
                key={key}
                aria-label={'Quitar ' + label}
                onClick={() => {
                  if (key === 'q') setQ('');
                  update({ [key]: '' });
                }}
              >
                {label} ×
              </button>
            ),
        )}
        {url !== '/productos' && (
          <button className="clear-filters" onClick={clear}>
            Limpiar filtros
          </button>
        )}
      </div>
      {error ? (
        <p role="alert">
          {error}{' '}
          <button onClick={() => setRetry(retry + 1)}>Reintentar</button>
        </p>
      ) : (
        <p role="status">
          {busy
            ? 'Cargando catálogo…'
            : (total ?? products.length) +
              ((total ?? products.length) === 1 ? ' producto' : ' productos')}
        </p>
      )}
      {(!busy || cursor) && (
        <div className="product-grid">
          {products.map((p) => (
            <Link
              className="product-card"
              onNavigate={() => rememberCatalog(p.slug, pages.current)}
              href={'/productos/' + p.slug}
              key={p.id}
            >
              {p.images[0]?.variants[0] ? (
                <img
                  src={media(
                    p.images[0].variants[0].key,
                    p.images[0].variants[0].url,
                  )}
                  alt={p.images[0].alt}
                  loading="lazy"
                  className="product-image"
                />
              ) : (
                <div className="product-image" />
              )}
              <h2>{p.name}</h2>
              <ProductPrices skus={p.skus} />
            </Link>
          ))}
        </div>
      )}
      {next && !busy && !error && (
        <button
          className="secondary catalog-load-more"
          onClick={() => setPagination({ url, cursor: next })}
        >
          Ver más productos
        </button>
      )}
      {!busy && !error && !products.length && (
        <div className="empty">
          <h2>No hay productos para mostrar</h2>
          <p>Probá con menos palabras o quitá algún filtro.</p>
        </div>
      )}
    </section>
  );
}
