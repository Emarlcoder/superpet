import { FooterHours, StoreProvider } from '../../components/store-hours';
import { SkipToContent } from '../../components/skip-to-content';
import { HomeSectionButton } from '../../components/home-section-button';
import { CatalogLink } from '../../components/catalog-link';
import type { ReactNode } from 'react';
import { StoreHeader } from '../../components/store-header';
export default function StoreLayout({ children }: { children: ReactNode }) {
  return (
    <StoreProvider>
      <SkipToContent />
      <StoreHeader />
      <main id="contenido" tabIndex={-1}>
        {children}
      </main>
      <footer className="store-footer">
        <div>
          <strong>SuperPet</strong>
          <p>El cuidado de todos los días.</p>
          <span>Ciudad de la Costa, Uruguay</span>
          <FooterHours />
        </div>
        <div>
          <h2>Explorá la tienda</h2>
          <CatalogLink selection={{ species: 'dog' }}>Perros</CatalogLink>
          <CatalogLink selection={{ species: 'cat' }}>Gatos</CatalogLink>
          <CatalogLink>Todos los productos</CatalogLink>
        </div>
        <div>
          <h2>Tu compra</h2>
          <HomeSectionButton targetId="how-title">
            Cómo comprar
          </HomeSectionButton>
          <a href="/carrito">Mi carrito</a>
          <p>Entrega y pago a coordinar por WhatsApp.</p>
        </div>
      </footer>
    </StoreProvider>
  );
}
