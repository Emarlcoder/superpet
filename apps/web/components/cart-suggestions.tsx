'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, media, money, type Product } from '../lib/api';
import type { CartItem } from '../lib/cart-storage';
export function CartSuggestions({ cart }: { cart: CartItem[] }) {
  const [groups, setGroups] = useState<Product[][]>([]);
  useEffect(() => {
    const controller = new AbortController();
    Promise.all(
      ['dog', 'cat'].map((species) =>
        api<{ items: Product[] }>(
          '/products?species=' + species + '&limit=12',
          { signal: controller.signal },
        )
          .then((r) => r.items)
          .catch(() => []),
      ),
    ).then((results) => {
      if (!controller.signal.aborted) setGroups(results);
    });
    return () => controller.abort();
  }, []);
  const sections = groups.map((group, i) => {
    const products = group
      .filter(
        (p) =>
          p.skus.some((s) => s.maxSelectable > 0) &&
          !cart.some((l) => p.skus.some((s) => s.id === l.skuId)),
      )
      .slice(0, 4);
    if (!products.length) return null;
    return (
      <section key={i}>
        <h3>{i === 0 ? 'Para perros' : 'Para gatos'}</h3>
        <div className="cart-shelf">
          {products.map((p) => {
            const img = p.images[0]?.variants[0],
              sku =
                p.skus.find(
                  (s) => s.saleUnit === 'unit' && s.maxSelectable > 0,
                ) ?? p.skus.find((s) => s.maxSelectable > 0)!;
            return (
              <Link href={'/productos/' + p.slug} key={p.id}>
                {img && (
                  <img alt="" src={media(img.key, img.url)} loading="lazy" />
                )}
                <strong>{p.name}</strong>
                <span>
                  {money(sku.priceMinor)} /{' '}
                  {sku.saleUnit === 'kg' ? 'kg' : 'unidad'}
                </span>
              </Link>
            );
          })}
        </div>
      </section>
    );
  });
  return sections.some(Boolean) ? (
    <div className="cart-suggestions">
      <h2>También te puede interesar</h2>
      {sections}
    </div>
  ) : null;
}
