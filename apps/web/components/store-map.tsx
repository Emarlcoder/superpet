'use client';
import { useState } from 'react';
export function StoreMap() {
  const [show, setShow] = useState(false);
  return show ? (
    <iframe
      title="Ubicación de SuperPet en El Pinar Sur"
      src="https://www.google.com/maps?q=-34.8021439,-55.914434&z=17&output=embed"
      referrerPolicy="no-referrer-when-downgrade"
    />
  ) : (
    <div className="map-preview">
      <button onClick={() => setShow(true)}>Ver mapa del local</button>
    </div>
  );
}
