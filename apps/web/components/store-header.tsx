'use client';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { HomeSectionButton } from './home-section-button';
import { useRouter } from 'next/navigation';
import type { CatalogSelection } from '../lib/catalog-path';
import { selectCatalog } from '../lib/catalog-session';
import { CatalogLink } from './catalog-link';
import Image from 'next/image';
import { loadCart } from '../lib/cart-storage';
export function StoreHeader() {
  const router = useRouter();
  const [count, setCount] = useState(0);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  useEffect(() => {
    const update = () =>
      setCount(loadCart().reduce((n, l) => n + l.quantity, 0));
    update();
    window.addEventListener('cart-update', update);
    return () => window.removeEventListener('cart-update', update);
  }, []);
  return (
    <header className="store-header">
      <div className="store-announcement">
        Retiro en el local · Envíos a coordinar · Ciudad de la Costa
      </div>
      <div className="header">
        <Link href="/" aria-label="SuperPet, inicio" className="brand">
          <Image
            src="/logo.png"
            alt="SuperPet Pet Shop"
            width={144}
            height={78}
            priority
            unoptimized
            className="logo"
          />
        </Link>
        <form
          className="header-search"
          action="/productos"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            selectCatalog({
              q: String(
                new FormData(event.currentTarget).get('q') ?? '',
              ).trim(),
            });
            router.push('/productos');
          }}
        >
          <label className="sr-only" htmlFor="header-query">
            Buscar productos
          </label>
          <input
            id="header-query"
            name="q"
            type="search"
            placeholder="¿Qué necesita tu mascota?"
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
        </form>
        <Menu
          label="Contactanos"
          open={openMenu === 'contact'}
          onOpen={() => setOpenMenu('contact')}
          onClose={() => setOpenMenu(null)}
        >
          <strong>¿Necesitás ayuda?</strong>
          <p>Te asesoramos con productos, envíos y pedidos.</p>
          <a
            href="https://wa.me/59891445630"
            target="_blank"
            rel="noopener noreferrer"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
            >
              <path d="M21 11.8a9 9 0 0 1-13.4 7.9L3 21l1.3-4.5A9 9 0 1 1 21 11.8Z" />
              <path d="M8 7c-1 1 0 4 2 6s5 3 6 2l.4-1.3-2.5-1.3-1 1c-1.5-.6-2.7-1.8-3.3-3.2l1-1L9.3 7Z" />
            </svg>
            <span>
              WhatsApp<small>+598 91 445 630</small>
            </span>
          </a>
          <div className="contact-social">
            <span>Seguinos</span>
            <a
              href="https://www.instagram.com/superpet.uy/"
              aria-label="Instagram de SuperPet"
              target="_blank"
              rel="noopener noreferrer"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
              >
                <rect x="3" y="3" width="18" height="18" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle
                  cx="17.5"
                  cy="6.5"
                  r="1"
                  fill="currentColor"
                  stroke="none"
                />
              </svg>
            </a>
          </div>
        </Menu>
        <HomeSectionButton targetId="how-title" className="header-help">
          ¿Cómo comprar?<small>Coordiná por WhatsApp</small>
        </HomeSectionButton>
        <Link className="header-cart" href="/carrito">
          <svg
            viewBox="0 0 24 24"
            width="27"
            height="27"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            aria-hidden="true"
          >
            <path d="M2 3h3l3 13h12l2-9H6" />
            <circle cx="9" cy="21" r="1" />
            <circle cx="19" cy="21" r="1" />
          </svg>
          <span>
            Mi carrito
            <strong>
              {count} {count === 1 ? 'artículo' : 'artículos'}
            </strong>
          </span>
        </Link>
      </div>
      <nav className="store-nav" aria-label="Categorías de productos">
        <Menu
          label="Perros"
          open={openMenu === 'dogs'}
          onOpen={() => setOpenMenu('dogs')}
          onClose={() => setOpenMenu(null)}
          items={[
            ['Alimento seco', { species: 'dog', q: 'Alimento seco' }],
            ['Alimento húmedo', { species: 'dog', q: 'Alimento húmedo' }],
            ['Snacks', { species: 'dog', q: 'Snacks' }],
          ]}
        />
        <Menu
          label="Gatos"
          open={openMenu === 'cats'}
          onOpen={() => setOpenMenu('cats')}
          onClose={() => setOpenMenu(null)}
          items={[
            ['Alimento seco', { species: 'cat', q: 'Alimento seco' }],
            ['Alimento húmedo', { species: 'cat', q: 'Alimento húmedo' }],
            ['Snacks', { species: 'cat', q: 'Snacks' }],
          ]}
        />
        <Menu
          label="Cuidado e higiene"
          open={openMenu === 'care'}
          onOpen={() => setOpenMenu('care')}
          onClose={() => setOpenMenu(null)}
          items={[
            ['Piedras y arenas', { q: 'Piedras y arenas' }],
            ['Pañales', { q: 'Pañales' }],
            ['Perfumes', { q: 'Perfumes' }],
            ['Cepillos', { q: 'Cepillos' }],
            ['Shampoos', { q: 'Shampoos' }],
            ['Bolsas', { q: 'Bolsas' }],
          ]}
        />
        <Menu
          label="Accesorios y juguetes"
          open={openMenu === 'accessories'}
          onOpen={() => setOpenMenu('accessories')}
          onClose={() => setOpenMenu(null)}
          items={[
            ['Transportadoras', { q: 'Transportadoras' }],
            [
              'Collares, correas y arneses',
              { q: 'Collares, correas y arneses' },
            ],
            ['Juguetes', { q: 'Juguetes' }],
            ['Camas', { q: 'Camas' }],
            ['Rascadores', { q: 'Rascadores' }],
            ['Comederos', { q: 'Comederos' }],
            ['Ropa', { q: 'Ropa' }],
          ]}
        />
        <HomeSectionButton
          targetId="location-title"
          className="header-location"
        >
          ¿Dónde estamos?
        </HomeSectionButton>
      </nav>
    </header>
  );
}

function Menu({
  label,
  items,
  children,
  open,
  onOpen,
  onClose,
}: {
  label: string;
  items?: Array<[string, CatalogSelection]>;
  children?: ReactNode;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
}) {
  const panelId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <div
      className={children ? 'header-contact' : 'store-nav-menu'}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') onOpen();
      }}
      onPointerLeave={(event) => {
        if (
          event.pointerType === 'mouse' &&
          open &&
          !event.currentTarget.contains(document.activeElement)
        )
          onClose();
      }}
      onBlur={(event) => {
        if (open && !event.currentTarget.contains(event.relatedTarget))
          onClose();
      }}
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') {
          onClose();
          trigger.current?.focus();
        }
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={(event) => {
          if (
            event.nativeEvent instanceof PointerEvent &&
            event.nativeEvent.pointerType === 'mouse'
          )
            onOpen();
          else if (open) onClose();
          else onOpen();
        }}
        ref={trigger}
      >
        {label}
      </button>

      <div
        className={children ? 'contact-panel' : 'store-nav-panel'}
        id={panelId}
        hidden={!open}
      >
        {children}
        {items?.map(([name, selection]) => (
          <CatalogLink key={name} selection={selection} onSelect={onClose}>
            {name}
          </CatalogLink>
        ))}
      </div>
    </div>
  );
}
