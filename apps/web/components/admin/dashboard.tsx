'use client';
import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import {
  stockState,
  units,
  stateLabel,
  type StockRow,
  type StockFilter,
} from './stock';

type Summary = {
  pending: number;
  completed: number;
  oldestPending: string | null;
};
export function Dashboard({
  inventory,
  purchases,
}: {
  inventory: (filter: StockFilter, id?: string) => void;
  purchases: (status: string) => void;
}) {
  const [data, setData] = useState<{
    summary: Summary;
    rows: StockRow[];
    time: Date;
  }>();
  const [reload, setReload] = useState(0);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(30000),
    ]);
    setError(false);
    setData(undefined);
    Promise.all([
      api<Summary>('/admin/dashboard', { signal }),
      api<StockRow[]>('/admin/stock', { signal }),
    ])
      .then(([summary, rows]) => {
        if (!controller.signal.aborted)
          setData({ summary, rows, time: new Date() });
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [reload]);
  const empty = data?.rows.filter((r) => stockState(r) === 'empty') ?? [];
  const low = data?.rows.filter((r) => stockState(r) === 'low') ?? [];
  const alerts = [...empty, ...low];
  return (
    <section className="dashboard">
      <div className="admin-heading">
        <h1 className="page-title">Resumen</h1>
        <button className="secondary" onClick={() => setReload(reload + 1)}>
          Actualizar
        </button>
      </div>
      {error ? (
        <p className="error" role="alert">
          No se pudo cargar el resumen. Volvé a actualizar.
        </p>
      ) : !data ? (
        <p role="status">Cargando resumen…</p>
      ) : (
        <>
          <p className="admin-muted">
            Actualizado a las {data.time.toLocaleTimeString('es-UY')} · Compras
            de todo el historial y presentaciones publicadas activas.
          </p>
          <div className="metrics">
            <button onClick={() => purchases('pending')}>
              Compras pendientes<strong>{data.summary.pending}</strong>
              <small>
                {data.summary.oldestPending
                  ? 'Más antigua · ' +
                    new Date(data.summary.oldestPending).toLocaleDateString(
                      'es-UY',
                    )
                  : 'Sin pendientes'}
              </small>
            </button>
            <button onClick={() => purchases('completed')}>
              Compras realizadas<strong>{data.summary.completed}</strong>
              <small>Ver historial →</small>
            </button>
            <button onClick={() => inventory('empty')}>
              Sin disponibilidad<strong>{empty.length}</strong>
              <small>Menos de 1 unidad o 1 kg</small>
            </button>
            <button onClick={() => inventory('low')}>
              Stock bajo<strong>{low.length}</strong>
              <small>En el mínimo o por debajo</small>
            </button>
          </div>
          <section className="panel">
            <div className="admin-heading">
              <h2>Para reponer</h2>
              <button className="secondary" onClick={() => inventory('all')}>
                Ver inventario
              </button>
            </div>
            {!alerts.length ? (
              <p>No hay avisos de reposición.</p>
            ) : (
              alerts.slice(0, 8).map((r) => (
                <button
                  key={r.sku.id}
                  className="stock-link"
                  onClick={() => inventory('all', r.sku.id)}
                >
                  <span>
                    {r.product}
                    <small>
                      {r.sku.label} · {r.sku.code}
                    </small>
                  </span>
                  <span>
                    {units(r, r.stock.quantity)}
                    <small>{stateLabel[stockState(r)]} →</small>
                  </span>
                </button>
              ))
            )}
            {alerts.length > 8 && <p>Mostrando 8 de {alerts.length} avisos.</p>}
          </section>
        </>
      )}
    </section>
  );
}
