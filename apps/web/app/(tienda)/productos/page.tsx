import { Suspense } from 'react';
import { Catalog } from '../../../components/catalog';
export default function Page() {
  return (
    <Suspense fallback={<p role="status">Cargando catálogo…</p>}>
      <Catalog />
    </Suspense>
  );
}
