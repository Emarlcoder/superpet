'use client';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { HomeSectionButton } from './home-section-button';
import { StoreAnnouncement } from './store-hours';
import { StoreSearch } from './store-search';
import type { CatalogSelection } from '../lib/catalog-path';

import { CatalogLink } from './catalog-link';
import Image from 'next/image';
import { loadCart } from '../lib/cart-storage';

function PurchaseGuideIcon() {
  return (
    <svg
      aria-hidden="true"
      width="23"
      height="23"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="8" y="2" width="8" height="4" rx="1.5" />
      <path d="M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2" />
      <path d="m8.5 13 2.5 2.5 4.5-5" />
    </svg>
  );
}

export function StoreHeader() {
  const [count, setCount] = useState(0);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const navigation = useRef<HTMLElement>(null);
  function closeNavigation() {
    setExpanded(false);
    setOpenMenu(null);
  }
  useEffect(() => {
    if (!expanded) return;
    function outside(event: Event) {
      if (!navigation.current?.contains(event.target as Node))
        closeNavigation();
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [expanded]);
  useEffect(() => {
    const update = () =>
      setCount(loadCart().reduce((n, l) => n + l.quantity, 0));
    update();
    window.addEventListener('cart-update', update);
    window.addEventListener('storage', update);
    return () => {
      window.removeEventListener('cart-update', update);
      window.removeEventListener('storage', update);
    };
  }, []);
  return (
    <header className="store-header">
      <StoreAnnouncement />
      <div className="header">
        <Link href="/" aria-label="SuperPet, inicio" className="brand">
          <Image
            src="/logo.png"
            alt="SuperPet Pet Shop"
            width={144}
            height={78}
            priority
            sizes="(max-width: 640px) 92px, (max-width: 800px) 110px, 144px"
            className="logo"
          />
        </Link>
        <StoreSearch />
        <Menu
          label={
            <>
              <svg
                aria-hidden="true"
                width="23"
                height="23"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
              >
                <path d="M21.5 11.5a9 9 0 0 1-9.5 9 10 10 0 0 1-4.6-1.1L2.5 21l1.6-4.7a8.5 8.5 0 0 1-1.6-4.8 9 9 0 0 1 9.5-9 9 9 0 0 1 9.5 9Z" />
                <path
                  d="M8 11.5h.1m3.9 0h.1m3.9 0h.1"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </svg>
              Contactanos
            </>
          }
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
          <PurchaseGuideIcon />
          <span>
            ¿Cómo comprar?<small>Coordiná por WhatsApp</small>
          </span>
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
      <nav
        ref={navigation}
        className="store-nav"
        aria-label="Categorías de productos"
        onKeyDown={(event) => {
          if (expanded && event.key === 'Escape') {
            closeNavigation();
            toggle.current?.focus();
          }
        }}
      >
        <div className="mobile-links">
          <button
            ref={toggle}
            aria-expanded={expanded}
            aria-controls="nav-options"
            onClick={() => {
              setOpenMenu(null);
              setExpanded(!expanded);
            }}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 20 20"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path
                d={
                  expanded ? 'M4 4l12 12M4 16L16 4' : 'M2 4h16M2 10h16M2 16h16'
                }
              />
            </svg>
            Menú
          </button>
          <CatalogLink onSelect={closeNavigation}>Catálogo</CatalogLink>
          <HomeSectionButton targetId="how-title" className="mobile-help">
            <PurchaseGuideIcon />
            Cómo comprar
          </HomeSectionButton>
        </div>
        <div
          id="nav-options"
          className="nav-options"
          data-expanded={expanded}
          onClick={(event) => {
            if ((event.target as HTMLElement).closest('a,.header-location'))
              closeNavigation();
          }}
        >
          <Menu
            label="Perros"
            open={openMenu === 'dogs'}
            onOpen={() => setOpenMenu('dogs')}
            onClose={() => setOpenMenu(null)}
            items={[
              ['Todo para perros', { species: 'dog' }],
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
              ['Todo para gatos', { species: 'cat' }],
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
            <svg
              aria-hidden="true"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinejoin="round"
            >
              <path d="M20 10c0 5.3-8 12-8 12S4 15.3 4 10a8 8 0 1 1 16 0Z" />
              <circle cx="12" cy="10" r="2.8" />
            </svg>
            ¿Dónde estamos?
          </HomeSectionButton>
        </div>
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
  label: ReactNode;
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
        if (
          event.pointerType === 'mouse' &&
          !window.matchMedia('(max-width: 900px)').matches
        )
          onOpen();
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
          event.stopPropagation();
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
            event.nativeEvent.pointerType === 'mouse' &&
            !window.matchMedia('(max-width: 900px)').matches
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
