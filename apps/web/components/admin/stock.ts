export type StockRow = {
  product: string;
  productStatus: string;
  sku: {
    code: string;
    active: boolean;
    id: string;
    label: string;
    saleUnit: 'kg' | 'unit';
    productId: string;
    netWeightGrams: string | null;
  };
  stock: { skuId: string; quantity: string; version: number; minimum: string };
};
export type Bulk = {
  active: boolean;
  id: string;
  sourceSkuId: string;
  targetSkuId: string;
  gramsPerBag: string;
  version: number;
};

export const operationLabel = (kind: string) =>
  ({
    initial: 'Stock inicial',
    receipt: 'Reposición',
    adjustment: 'Ajuste',
    sale: 'Venta',
    bag_opening: 'Apertura de bolsas',
    return: 'Devolución',
    correction: 'Corrección',
    created: 'Compra creada',
    complete: 'Compra realizada',
    cancel: 'Compra cancelada',
    edited: 'Pendiente editada',
    record_correction: 'Corrección de registro',
    note: 'Nota',
  })[kind] ?? kind;

export type StockFilter = 'all' | 'empty' | 'low' | 'ready' | 'inactive';
export function stockState(row: StockRow): Exclude<StockFilter, 'all'> {
  if (!row.sku.active || row.productStatus !== 'published') return 'inactive';
  const amount = BigInt(row.stock.quantity);
  if (amount < (row.sku.saleUnit === 'kg' ? 1000n : 1n)) return 'empty';
  return amount <= BigInt(row.stock.minimum) ? 'low' : 'ready';
}
export const stateLabel = {
  all: 'Todas',
  empty: 'Sin disponibilidad',
  low: 'Stock bajo',
  ready: 'Con stock suficiente',
  inactive: 'Fuera de venta',
};
export function units(row: StockRow, amount: string) {
  return (
    BigInt(amount).toLocaleString('es-UY') +
    (row.sku.saleUnit === 'kg' ? ' g' : ' un.')
  );
}
export type InventoryAction = {
  kind: 'opening' | 'adjustment' | 'receipt' | 'minimum';
  skuId: string;
  description: string;
  body: Record<string, unknown>;
};
export type Attempt = InventoryAction & { key: string; epoch: string };
const journal = 'superpet.inventory.attempt';
export function readAttempt(): Attempt | null {
  const saved = sessionStorage.getItem(journal);
  if (!saved) return null;
  const a = JSON.parse(saved) as Attempt;
  if (
    !['opening', 'receipt', 'adjustment', 'minimum'].includes(a.kind) ||
    typeof a.key !== 'string' ||
    !a.key ||
    typeof a.epoch !== 'string' ||
    typeof a.skuId !== 'string' ||
    typeof a.description !== 'string' ||
    !a.body
  )
    throw new Error('Intento inválido');
  return a;
}
export function saveAttempt(a: Attempt | null) {
  if (a) sessionStorage.setItem(journal, JSON.stringify(a));
  else sessionStorage.removeItem(journal);
}
export function stockPath(a: Attempt) {
  switch (a.kind) {
    case 'adjustment':
      return '/admin/inventory/adjustments';
    case 'receipt':
      return '/admin/inventory/receipts';
    case 'opening':
      return '/admin/bag-openings';
    case 'minimum':
      return '/admin/stock/' + encodeURIComponent(a.skuId) + '/minimum';
  }
}
