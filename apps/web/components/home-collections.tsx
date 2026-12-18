import { cache, Suspense } from 'react';
import { CatalogLink } from './catalog-link';
import Link from 'next/link';
import { ProductPrices } from './product-prices';
import { media } from '../lib/api';
import { getFilters, getHomeProducts } from '../lib/public-data';

function CategoryIcon({ name }: { name: string }) {
  const category = name.toLocaleLowerCase();
  return (
    <svg
      width="44"
      height="44"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {category.includes('alimento') ? (
        <>
          <path d="M8 24h32l-4 14H12zM6 38h36" />
          <path d="M16 17c-3-4 3-4 0-8M25 18c-3-4 3-4 0-8M33 17c-3-4 3-4 0-8" />
        </>
      ) : category.includes('juguete') ? (
        <>
          <circle cx="24" cy="24" r="16" />
          <path d="M10 17c12 0 22 9 23 22M19 9c-1 13 8 23 21 23" />
        </>
      ) : category.includes('higiene') ? (
        <>
          <path d="M17 20h14v20H17zM20 14h8v6M24 14V8h12" />
          <circle cx="9" cy="24" r="3" />
          <circle cx="37" cy="18" r="3" />
        </>
      ) : (
        <>
          <path d="M10 18h28v13H10z" />
          <rect x="19" y="15" width="10" height="19" rx="2" />
          <path d="M24 34v6" />
          <circle cx="24" cy="41" r="3" />
        </>
      )}
    </svg>
  );
}
const filtersForPage = cache(() =>
  getFilters().catch(() => ({ categories: [], brands: [] })),
);
export function HomeCollections() {
  return (
    <>
      <Suspense
        fallback={
          <p className="home-loading" role="status">
            Cargando categorías…
          </p>
        }
      >
        <Categories />
      </Suspense>
      <Suspense
        fallback={
          <div
            className="home-section home-product-grid"
            role="status"
            aria-label="Cargando productos"
          >
            {[1, 2, 3, 4].map((i) => (
              <div className="product-skeleton" key={i} />
            ))}
          </div>
        }
      >
        <Products />
      </Suspense>
      <Suspense fallback={null}>
        <Brands />
      </Suspense>
    </>
  );
}
async function Categories() {
  const filters = await filtersForPage();
  return (
    <section
      className="home-section"
      id="categorias"
      aria-labelledby="categories-title"
    >
      <div className="section-heading">
        <h2 id="categories-title">Comprá por categoría</h2>
        <CatalogLink>Ver todo</CatalogLink>
      </div>
      <div className="home-category-links">
        {filters.categories.map((c) => (
          <CatalogLink key={c.id} selection={{ category: c.id }}>
            <span className="category-mark" aria-hidden="true">
              <CategoryIcon name={c.name} />
            </span>
            {c.name}
          </CatalogLink>
        ))}
      </div>
      {!filters.categories.length && (
        <p>
          Explorá los productos disponibles en nuestro{' '}
          <CatalogLink>catálogo</CatalogLink>.
        </p>
      )}
    </section>
  );
}
async function Products() {
  const result = await getHomeProducts().catch(() => null);
  const products = result?.items ?? [];
  return (
    <section
      className="home-section home-products"
      aria-labelledby="products-title"
    >
      <div className="section-heading">
        <h2 id="products-title">Encontrá su próximo favorito</h2>
        <CatalogLink>Ver catálogo</CatalogLink>
      </div>
      {!result ? (
        <p>
          No pudimos cargar los productos.{' '}
          <CatalogLink>Ir al catálogo</CatalogLink>
        </p>
      ) : products.length === 0 ? (
        <p>
          Estamos preparando nuestro catálogo. Pronto vas a encontrar nuestros
          productos acá.
        </p>
      ) : (
        <div className="home-product-grid">
          {products.map((p) => {
            const photo = p.images[0];
            const variants = photo?.variants.toSorted(
              (a, b) => a.width - b.width,
            );
            return (
              <Link
                className="home-product"
                key={p.id}
                href={'/productos/' + p.slug}
              >
                {photo && variants?.[0] && (
                  <img
                    src={media(variants[0].key, variants[0].url)}
                    srcSet={variants
                      .map((v) => media(v.key, v.url) + ' ' + v.width + 'w')
                      .join(', ')}
                    sizes="(max-width: 900px) calc(50vw - 52px), (max-width: 1200px) calc(25vw - 54px), 246px"
                    alt={photo.alt}
                    loading="lazy"
                    width="240"
                    height="220"
                  />
                )}
                <h3>{p.name}</h3>
                <ProductPrices skus={p.skus} />
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
async function Brands() {
  const filters = await filtersForPage();
  if (!filters.brands.length) return null;
  return (
    <section
      className="home-section"
      id="marcas"
      aria-labelledby="brands-title"
    >
      <div className="section-heading">
        <h2 id="brands-title">Marcas para cuidarlos</h2>
        <CatalogLink>Explorar catálogo</CatalogLink>
      </div>
      <div className="home-brands">
        {filters.brands.map((b) => (
          <CatalogLink key={b.id} selection={{ brand: b.id }}>
            {b.name}
          </CatalogLink>
        ))}
      </div>
    </section>
  );
}
