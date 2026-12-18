import { money, type Sku } from '../lib/api';

export function ProductPrices({ skus }: { skus: Sku[] }) {
  if (!skus.some((s) => s.maxSelectable > 0)) return <strong>Agotado</strong>;
  return (
    <div className="product-prices">
      {skus.map((s) => (
        <div key={s.id}>
          <small>{s.label}</small>
          {s.maxSelectable > 0 ? (
            <strong>
              {money(s.priceMinor)} / {s.saleUnit === 'kg' ? 'kg' : 'unidad'}
            </strong>
          ) : (
            <small>Agotado</small>
          )}
        </div>
      ))}
      <span className="product-open">Ver producto</span>
    </div>
  );
}
