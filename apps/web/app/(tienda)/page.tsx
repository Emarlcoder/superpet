import { PetLinks } from '../../components/pet-links';
import { StoreMap } from '../../components/store-map';
import { HowToBuy } from '../../components/how-to-buy';
import { HomePromotions } from '../../components/home-promotions';
import { Suspense } from 'react';
import { HomeCollections } from '../../components/home-collections';

export default function Home() {
  return (
    <>
      <h1 className="sr-only">SuperPet — todo para perros y gatos</h1>
      <div id="promociones">
        <Suspense
          fallback={
            <div
              className="promotion-placeholder"
              aria-label="Cargando promociones"
            />
          }
        >
          <HomePromotions />
        </Suspense>
      </div>
      <PetLinks />
      <div className="shopping-benefits">
        <div>
          <strong>Retirá en el local</strong>
          <span>Coordinamos cuándo pasar</span>
        </div>
        <div>
          <strong>Envíos a coordinar</strong>
          <span>Envíos gratis en Ciudad de la Costa</span>
        </div>
        <div>
          <strong>Alimento por kilo</strong>
          <span>De 1 a 5 kg por alimento</span>
        </div>
      </div>
      <HomeCollections />
      <HowToBuy />
      <section className="store-location" aria-labelledby="location-title">
        <div>
          <h2 id="location-title" tabIndex={-1}>
            ¿Dónde estamos?
          </h2>
          <address>
            Av. Pérez Butler esquina Facundo Machado, parada 11.
            <br />
            El Pinar Sur, Ciudad de la Costa, Canelones.
          </address>
          <a
            href="https://www.google.com/maps/place/Superpet+Pet+Shop/@-34.8021439,-55.914434,17z/data=!3m1!4b1!4m6!3m5!1s0x959f8b7133a7199d:0x75923353dd12972b!8m2!3d-34.8021439!4d-55.914434!16s%2Fg%2F11t6hr70xw"
            target="_blank"
            rel="noopener noreferrer"
          >
            Abrir en Google Maps
          </a>
        </div>
        <StoreMap />
      </section>
    </>
  );
}
