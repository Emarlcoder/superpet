'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api, media, type Product } from '../lib/api';
import { catalogHref } from '../lib/catalog-path';
import { forgetCatalog } from '../lib/catalog-session';

export function StoreSearch() {
  const router = useRouter();
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Product[]>([]);
  const q = term.trim();
  useEffect(() => {
    if (!open || q.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api<{ items: Product[] }>(
        '/products?' + new URLSearchParams({ q, limit: '4' }),
        {
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(8000),
          ]),
        },
      )
        .then((data) => {
          if (!controller.signal.aborted) setItems(data.items);
        })
        .catch(() => {
          /* Full search stays available. */
        });
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, open]);
  function close() {
    setOpen(false);
    setItems([]);
  }
  return (
    <form
      className="header-search"
      action="/productos"
      role="search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) close();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.currentTarget.querySelector('input')?.focus();
          close();
        }
      }}
      onSubmit={(e) => {
        e.preventDefault();
        forgetCatalog();
        close();
        router.push(catalogHref({ q }));
      }}
    >
      <label className="sr-only" htmlFor="header-query">
        Buscar productos
      </label>
      <input
        id="header-query"
        name="q"
        type="search"
        maxLength={100}
        autoComplete="off"
        placeholder="¿Qué necesita tu mascota?"
        value={term}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          if (e.target.value.trim() !== q) setItems([]);
          setTerm(e.target.value);
          setOpen(true);
        }}
      />
      <button aria-label="Buscar" type="submit">
        <svg
          viewBox="0 0 24 24"
          width="22"
          height="22"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <circle cx="10" cy="10" r="6" />
          <path d="m15 15 6 6" />
        </svg>
      </button>
      {open && items.length > 0 && (
        <div className="suggestions" aria-label="Sugerencias" role="region">
          {items.map((p) => {
            const img = p.images[0]?.variants[0];
            return (
              <Link key={p.id} href={'/productos/' + p.slug} onNavigate={close}>
                {img && (
                  <img
                    src={media(img.key, img.url)}
                    alt=""
                    width="44"
                    height="44"
                  />
                )}
                {p.name}
                {!p.skus.some((s) => s.maxSelectable > 0) && (
                  <small>Agotado</small>
                )}
              </Link>
            );
          })}
          <button type="submit">Ver todos los resultados</button>
        </div>
      )}
    </form>
  );
}
