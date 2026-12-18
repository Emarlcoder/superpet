'use client';
import { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { ProductPrices } from './product-prices';
import { catalogReturn } from '../lib/catalog-session';
import {
  api,
  ApiError,
  media,
  money,
  type Product,
  type Sku,
} from '../lib/api';
import { loadCart, MAX_LINES, saveCart } from '../lib/cart-storage';
export function ProductDetail({ slug }: { slug: string }) {
  const zoom = useRef<HTMLDialogElement>(null);
  const [photo, setPhoto] = useState(0);
  const [related, setRelated] = useState<Product[]>([]);
  const [retry, setRetry] = useState(0);
  const [product, setProduct] = useState<Product | null>(null),
    [selected, setSelected] = useState(''),
    [quantity, setQuantity] = useState(1),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(90000),
    ]);
    setError('');
    setProduct(null);
    setPhoto(0);
    setRelated([]);
    setNotice('');
    setQuantity(1);
    api<Product>('/products/' + encodeURIComponent(slug), { signal })
      .then((p) => {
        if (controller.signal.aborted) return;
        setProduct(p);
        if (p.categoryId) {
          const params = new URLSearchParams({
            category: p.categoryId,
            available: '1',
            limit: '5',
          });
          if (p.species?.length === 1) params.set('species', p.species[0]!);
          api<{ items: Product[] }>('/products?' + params, { signal })
            .then((data) => {
              if (!controller.signal.aborted)
                setRelated(
                  data.items.filter((item) => item.id !== p.id).slice(0, 4),
                );
            })
            .catch(() => {
              /* Recommendations are optional. */
            });
        }
        setSelected(
          p.skus.find((s) => s.saleUnit === 'unit' && s.maxSelectable > 0)
            ?.id ??
            p.skus.find((s) => s.maxSelectable > 0)?.id ??
            p.skus[0]?.id ??
            '',
        );
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setError(
            e instanceof ApiError && e.status === 404
              ? 'Este producto ya no está disponible.'
              : e.message,
          );
      });
    return () => controller.abort();
  }, [slug, retry]);
  if (error)
    return (
      <section className="catalog">
        <p role="alert">{error}</p>
        <button onClick={() => setRetry(retry + 1)}>Reintentar</button>{' '}
        <Link href={catalogReturn(slug)}>Volver al catálogo</Link>
      </section>
    );
  if (!product) return <p role="status">Cargando producto…</p>;
  const sku = product.skus.find((s) => s.id === selected);
  function add(sku: Sku) {
    const cart = loadCart(),
      existing = cart.find((l) => l.skuId === sku.id);
    const next = quantity + (existing?.quantity ?? 0);
    if (next > sku.maxSelectable) {
      setNotice(
        'La cantidad total supera la disponibilidad. Revisá tu carrito.',
      );
      return;
    }
    const image = product!.images[0]?.variants[0];
    if (!existing && cart.length >= MAX_LINES) {
      setNotice(
        'El carrito admite hasta 50 productos. Quitá uno antes de agregar otro.',
      );
      return;
    }
    const saved = saveCart([
      ...cart.filter((l) => l.skuId !== sku.id),
      {
        ...(image ? { imageKey: image.key, imageUrl: image.url ?? '' } : {}),
        skuId: sku.id,
        quantity: next,
        name: product!.name,
        label: sku.label,
        saleUnit: sku.saleUnit,
        priceMinor: sku.priceMinor,
      },
    ]);
    setNotice(
      saved
        ? 'Agregado a tu carrito.'
        : 'No se pudo guardar el carrito. Revisá el almacenamiento del navegador.',
    );
  }
  const photos = product.images.filter((i) => i.variants.length);
  const current = photos[photo];
  const variants = current?.variants.toSorted((a, b) => a.width - b.width);
  const largest = variants?.at(-1);
  return (
    <>
      <section className="product-detail">
        <div className="gallery">
          {current && largest && (
            <>
              <button
                className="zoom-trigger"
                aria-label="Ampliar foto"
                onClick={() => zoom.current?.showModal()}
              >
                <img
                  src={media(largest.key, largest.url)}
                  alt={current.alt}
                  width={largest.width}
                  height={largest.height}
                  srcSet={variants
                    ?.map((v) => media(v.key, v.url) + ' ' + v.width + 'w')
                    .join(', ')}
                  sizes="(max-width:800px) 95vw, (max-width:1200px) 46vw, 544px"
                  fetchPriority="high"
                />
                <span>＋ Ampliar</span>
              </button>
              {photos.length > 1 && (
                <div className="thumbnails">
                  {photos.map((image, i) => {
                    const thumb = image.variants[0]!;
                    return (
                      <button
                        key={image.id}
                        aria-label={'Foto ' + (i + 1)}
                        aria-pressed={i === photo}
                        onClick={() => setPhoto(i)}
                      >
                        <img
                          alt=""
                          src={media(thumb.key, thumb.url)}
                          width="64"
                          height="64"
                        />
                      </button>
                    );
                  })}
                </div>
              )}
              <dialog
                ref={zoom}
                className="zoom-dialog"
                aria-label="Foto ampliada"
              >
                <button onClick={() => zoom.current?.close()}>Cerrar</button>
                <img src={media(largest.key, largest.url)} alt={current.alt} />
              </dialog>
            </>
          )}
        </div>
        <div>
          <Link href={catalogReturn(slug)}>Volver al catálogo</Link>
          <h1 className="page-title">{product.name}</h1>

          {product.skus.length > 1 && (
            <label>
              Cómo lo querés comprar
              <select
                value={selected}
                onChange={(e) => {
                  setSelected(e.target.value);
                  setQuantity(1);
                  setNotice('');
                }}
              >
                {product.skus.map((s) => (
                  <option key={s.id} value={s.id} disabled={!s.maxSelectable}>
                    {s.label} ·{' '}
                    {s.maxSelectable ? money(s.priceMinor) : 'Agotado'}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!sku || !sku.maxSelectable ? (
            <p role="status">Agotado</p>
          ) : (
            <>
              <p className="price">
                {money(sku.priceMinor)}{' '}
                <small>por {sku.saleUnit === 'kg' ? 'kg' : 'unidad'}</small>
              </p>
              <div className="buy-quantity">
                <label htmlFor="buy-count">
                  Cantidad ({sku.saleUnit === 'kg' ? 'kg' : 'unidades'})
                </label>
                <div className="cart-quantity">
                  <button
                    aria-label="Restar cantidad"
                    disabled={quantity <= 1}
                    onClick={() => setQuantity(quantity - 1)}
                  >
                    −
                  </button>
                  <input
                    id="buy-count"
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max={sku.maxSelectable}
                    step="1"
                    value={quantity || ''}
                    onChange={(e) => {
                      setQuantity(Number(e.target.value));
                      setNotice('');
                    }}
                  />
                  <button
                    aria-label="Sumar cantidad"
                    disabled={quantity >= sku.maxSelectable}
                    onClick={() => setQuantity(quantity + 1)}
                  >
                    +
                  </button>
                </div>
              </div>
              <div className="purchase-action">
                <p aria-live="polite">
                  {Number.isInteger(quantity) &&
                  quantity >= 1 &&
                  quantity <= sku.maxSelectable
                    ? 'Subtotal: ' +
                      money(
                        (BigInt(sku.priceMinor) * BigInt(quantity)).toString(),
                      )
                    : 'Elegí una cantidad entera entre 1 y ' +
                      sku.maxSelectable +
                      '.'}
                </p>
                <button
                  className="add-product"
                  disabled={
                    !Number.isInteger(quantity) ||
                    quantity < 1 ||
                    quantity > sku.maxSelectable
                  }
                  onClick={() => add(sku)}
                >
                  Agregar al carrito
                </button>
              </div>
            </>
          )}
          <p role="status">
            {notice} {notice && <Link href="/carrito">Ver carrito</Link>}
          </p>
          <p>Retiro en el local o envío a coordinar. Sin pago online.</p>
          <p className="description">{product.description}</p>
        </div>
      </section>
      {!!related.length && (
        <section className="home-section">
          <h2>También te puede interesar</h2>
          <div className="home-product-grid">
            {related.map((p) => {
              const img = p.images[0]?.variants[0];
              return (
                <Link
                  className="home-product"
                  key={p.id}
                  href={'/productos/' + p.slug}
                >
                  {img && (
                    <img loading="lazy" alt="" src={media(img.key, img.url)} />
                  )}
                  <h3>{p.name}</h3>
                  <ProductPrices skus={p.skus} />
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}
