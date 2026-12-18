'use client';
import { useEffect, useState, useRef } from 'react';
import { api, ApiError } from '../../lib/api';
import type { Run } from '../admin';
import {
  readAttempt,
  saveAttempt,
  stockPath,
  units,
  stateLabel,
  stockState,
  operationLabel,
  type Attempt,
  type StockRow,
  type StockFilter,
  type Bulk,
  type InventoryAction,
} from './stock';

type Movement = {
  movement: {
    id: string;
    delta: string;
    balanceAfter: string;
    createdAt: string;
  };
  operation: { kind: string; reason: string };
};
const normalize = (v: string) =>
  v
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
export function InventoryAdmin({
  run,
  epoch,
  initialFilter,
  initialId,
  onPending,
  openCatalog,
}: {
  run: Run;
  epoch: string;
  initialFilter: StockFilter;
  initialId: string;
  onPending: (v: boolean) => void;
  openCatalog: () => void;
}) {
  const [rows, setRows] = useState<StockRow[]>([]);
  const [bulk, setBulk] = useState<Bulk[]>([]);
  const [selected, setSelected] = useState(initialId);
  const [filter, setFilter] = useState(initialFilter);
  const [query, setQuery] = useState('');
  const [format, setFormat] = useState('');
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState<Attempt | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [review, setReview] = useState<InventoryAction | null>(null);
  const confirmBox = useRef<HTMLDialogElement>(null);
  const sending = useRef(false);
  const editor = useRef<HTMLElement>(null);
  const [feedback, setFeedback] = useState('');
  function refresh() {
    setReload((n) => n + 1);
  }
  useEffect(() => {
    try {
      const last = readAttempt();
      setSaved(last);
      if (last) setSelected(last.skuId);
    } catch {
      setBlocked(true);
    }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(30000),
    ]);
    setLoading(true);
    setError('');
    Promise.all([
      api<StockRow[]>('/admin/stock', { signal }),
      api<Bulk[]>('/admin/bulk-configs', { signal }),
    ])
      .then(([stock, configs]) => {
        if (controller.signal.aborted) return;
        setRows(stock);
        setBulk(configs.filter((c) => c.active));
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError(
            'No se pudieron actualizar las existencias. Volvé a cargar antes de operar.',
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reload]);
  useEffect(() => {
    if (review) confirmBox.current?.showModal();
  }, [review]);
  const row = rows.find((r) => r.sku.id === selected);
  useEffect(() => {
    if (row && !loading && !saved) editor.current?.focus();
  }, [row, loading, saved]);
  const shown = rows.filter(
    (r) =>
      (filter === 'all' || filter === stockState(r)) &&
      (!format || r.sku.saleUnit === format) &&
      normalize([r.product, r.sku.label, r.sku.code].join(' ')).includes(
        normalize(query.trim()),
      ),
  );
  function clear() {
    try {
      saveAttempt(null);
      setSaved(null);
      onPending(false);
      setFeedback('');
      return true;
    } catch {
      setBlocked(true);
      return false;
    }
  }
  async function execute(action: InventoryAction) {
    if (sending.current || blocked) return;
    sending.current = true;
    setFeedback('');
    try {
      const attempt = saved ?? { ...action, key: crypto.randomUUID(), epoch };
      if (attempt.epoch !== epoch) return;
      try {
        saveAttempt(attempt);
      } catch {
        setBlocked(true);
        return;
      }
      setSaved(attempt);
      onPending(true);
      try {
        await run(
          stockPath(attempt),
          attempt.body,
          attempt.kind === 'minimum' ? 'PATCH' : 'POST',
          attempt.key,
        );
      } catch (e) {
        if (
          e instanceof ApiError &&
          e.status >= 400 &&
          e.status < 500 &&
          ![
            'RETRY_SAME_ATTEMPT',
            'IDEMPOTENCY_IN_PROGRESS',
            'IDEMPOTENCY_CONFLICT',
            'IDEMPOTENCY_EXPIRED',
            'RECOVERY_REVIEW_REQUIRED',
            'CSRF_REJECTED',
            'UNAUTHENTICATED',
            'RATE_LIMITED',
          ].includes(e.code)
        ) {
          clear();
          setFeedback(
            e.code === 'VERSION_CONFLICT'
              ? 'Los datos cambiaron. Verificá el saldo actualizado antes de continuar.'
              : e.message,
          );
        } else
          setFeedback(
            'No se confirmó el resultado. Revisá el historial antes de continuar.',
          );
        refresh();
        return;
      }
      clear();
      setSelected(attempt.skuId);
      setFeedback(
        'Operación confirmada. Revisá el saldo y los movimientos actualizados.',
      );
      refresh();
    } finally {
      sending.current = false;
      confirmBox.current?.close();
      setReview(null);
    }
  }
  return (
    <section className="inventory">
      <div className="admin-heading">
        <h1 className="page-title">Inventario</h1>
        <button className="secondary" disabled={loading} onClick={refresh}>
          Actualizar
        </button>
      </div>
      {blocked && (
        <p role="alert" className="error">
          No se pudo acceder al registro de recuperación de esta pestaña. Revisá
          el almacenamiento del navegador y el historial antes de operar.
        </p>
      )}
      {feedback && (
        <p role="status" className="notice">
          {feedback}
        </p>
      )}
      {saved && (
        <section className="panel recovery">
          <h2>Operación por verificar</h2>
          <p>{saved.description}</p>
          <p>
            Revisá los movimientos. Si resolvés el intento, se aplicará si
            todavía no se registró.
          </p>
          {saved.epoch === epoch ? (
            <button disabled={blocked} onClick={() => setReview(saved)}>
              Resolver el mismo intento
            </button>
          ) : (
            <p role="alert">
              El sistema fue restaurado. No se puede reenviar esta operación.
            </p>
          )}
          <button
            className="secondary"
            onClick={() => {
              if (
                window.confirm(
                  '¿Ya verificaste el saldo y el historial? Se quitará el aviso sin ejecutar ningún movimiento.',
                )
              ) {
                clear();
                refresh();
              }
            }}
          >
            Ya verifiqué el historial
          </button>
        </section>
      )}
      {loading ? (
        <p role="status">Actualizando inventario…</p>
      ) : error ? (
        <p role="alert" className="error">
          {error}
        </p>
      ) : (
        <>
          <div className="inventory-tools">
            <label>
              Buscar en inventario
              <input
                type="search"
                placeholder="Producto o SKU"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (!saved) setSelected('');
                }}
              />
            </label>
            <label>
              Disponibilidad
              <select
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value as StockFilter);
                  if (!saved) setSelected('');
                }}
              >
                {Object.entries(stateLabel).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Presentación
              <select
                value={format}
                onChange={(e) => {
                  setFormat(e.target.value);
                  if (!saved) setSelected('');
                }}
              >
                <option value="">Todas</option>
                <option value="unit">Bolsas y unidades</option>
                <option value="kg">Suelto</option>
              </select>
            </label>
          </div>
          <p role="status">
            {shown.length} de {rows.length} presentaciones
          </p>
          <div className="stock-list">
            {shown.map((r) => (
              <button
                className="stock-link"
                key={r.sku.id}
                aria-pressed={r === row}
                onClick={() => {
                  setSelected(r.sku.id);
                  if (row === r) editor.current?.focus();
                }}
              >
                <span>
                  {r.product}
                  <small>
                    {r.sku.label} · {r.sku.code}
                  </small>
                </span>
                <span>
                  {units(r, r.stock.quantity)}
                  <small>Mínimo {units(r, r.stock.minimum)}</small>
                </span>
                <span className={'availability ' + stockState(r)}>
                  {stateLabel[stockState(r)]}
                </span>
              </button>
            ))}
          </div>
          {!shown.length && <p>No hay presentaciones para estos filtros.</p>}
          {row && (
            <section
              ref={editor}
              tabIndex={-1}
              className="panel stock-editor"
              key={row.sku.id + ':' + row.stock.version}
            >
              <h2>
                {row.product} · {row.sku.label}
              </h2>
              <p>
                {row.sku.code} · Saldo actual{' '}
                <strong>{units(row, row.stock.quantity)}</strong>
                {row.sku.saleUnit === 'kg' &&
                  ' · ' + BigInt(row.stock.quantity) / 1000n + ' kg enteros'}
              </p>
              {!saved && !blocked && (
                <MovementForm row={row} review={setReview} />
              )}
              <History row={row} />
            </section>
          )}
          {!saved && !blocked && (
            <section className="panel">
              <h2>Abrir bolsas para venta suelta</h2>
              {bulk.length ? (
                <Opening rows={rows} configs={bulk} review={setReview} />
              ) : (
                <>
                  <p>
                    Activá la venta por kilo y configurá el peso de la bolsa en
                    el catálogo.
                  </p>
                  <button onClick={openCatalog}>Ir al catálogo</button>
                </>
              )}
            </section>
          )}
        </>
      )}
      <dialog
        ref={confirmBox}
        aria-label="Confirmar operación"
        onCancel={(e) => {
          if (sending.current) e.preventDefault();
          else setReview(null);
        }}
      >
        {review && (
          <>
            <h2>Confirmar operación</h2>
            <p>{review.description}</p>
            <div className="actions">
              <button
                className="secondary"
                onClick={() => {
                  confirmBox.current?.close();
                  setReview(null);
                }}
              >
                Volver
              </button>
              <button onClick={() => void execute(review)}>Confirmar</button>
            </div>
          </>
        )}
      </dialog>
    </section>
  );
}
type Review = (action: InventoryAction) => void;
function MovementForm({ row, review }: { row: StockRow; review: Review }) {
  const [mode, setMode] = useState('count');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [minimum, setMinimum] = useState(row.stock.minimum);
  const { sku, stock } = row;
  const unit = sku.saleUnit === 'kg' ? 'gramos' : 'unidades';
  const base = { skuId: sku.id, expectedVersion: stock.version };
  const receipt = mode === 'initial' || mode === 'receipt';
  const amount = /^-?\d{1,12}$/.test(quantity) ? BigInt(quantity) : null;
  const balance = BigInt(stock.quantity);
  const after =
    amount === null ? null : mode === 'count' ? amount : balance + amount;
  const valid =
    after !== null &&
    after !== balance &&
    after >= 0n &&
    after <= 999999999999n &&
    (!receipt || amount! > 0n);
  const title = row.product + ' · ' + sku.label + ' (' + sku.code + ')';
  return (
    <div className="inventory-forms">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid || !reason.trim()) return;
          const value = amount!.toString();
          review({
            skuId: sku.id,
            kind: receipt ? 'receipt' : 'adjustment',
            body: receipt
              ? {
                  kind: mode,
                  reason: reason.trim(),
                  lines: [{ ...base, quantity: value }],
                }
              : { ...base, mode, quantity: value, reason: reason.trim() },
            description:
              title +
              ' · ' +
              (receipt
                ? operationLabel(mode)
                : mode === 'count'
                  ? 'Conteo físico'
                  : 'Ajuste') +
              ' · ' +
              units(row, stock.quantity) +
              ' → ' +
              units(row, String(after)) +
              ' · ' +
              reason.trim(),
          });
        }}
      >
        <label>
          Operación
          <select
            value={mode}
            onChange={(e) => {
              setMode(e.target.value);
              setQuantity('');
              setReason('');
            }}
          >
            <option value="count">Conteo físico</option>
            <option value="delta">Ajuste de diferencia (+ / −)</option>
            <option value="initial">Stock inicial</option>
            {sku.saleUnit === 'unit' && (
              <option value="receipt">Reposición de unidades</option>
            )}
          </select>
        </label>
        <label>
          {mode === 'count'
            ? 'Saldo final'
            : mode === 'delta'
              ? 'Diferencia'
              : 'Cantidad a ingresar'}{' '}
          en {unit}
          <input
            type="number"
            required
            step="1"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
        </label>
        <label>
          Motivo
          <input
            required
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Sin datos personales"
          />
        </label>
        {quantity && (
          <p role="status">
            {valid
              ? 'Nuevo saldo: ' + units(row, String(after))
              : 'Revisá la cantidad. El saldo debe cambiar y no puede ser negativo.'}
          </p>
        )}
        <button disabled={!valid || !reason.trim()}>Revisar movimiento</button>
      </form>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!/^\d{1,12}$/.test(minimum)) return;
          const value = BigInt(minimum).toString();
          review({
            kind: 'minimum',
            skuId: sku.id,
            description:
              title +
              ' · Mínimo: ' +
              units(row, stock.minimum) +
              ' → ' +
              units(row, value),
            body: { minimum: value, expectedVersion: stock.version },
          });
        }}
      >
        <label>
          Mínimo en {unit}
          <input
            required
            type="number"
            min="0"
            max="999999999999"
            step="1"
            value={minimum}
            onChange={(e) => setMinimum(e.target.value)}
          />
        </label>
        <p>
          El aviso aparece cuando el saldo llega al mínimo o queda por debajo.
        </p>
        <button className="secondary" disabled={minimum === stock.minimum}>
          Revisar aviso
        </button>
      </form>
    </div>
  );
}
function Opening({
  rows,
  configs,
  review,
}: {
  rows: StockRow[];
  configs: Bulk[];
  review: Review;
}) {
  const [id, setId] = useState('');
  const [count, setCount] = useState('1');
  const config = configs.find((c) => c.id === id);
  const source = rows.find((r) => r.sku.id === config?.sourceSkuId);
  const target = rows.find((r) => r.sku.id === config?.targetSkuId);
  const bags = /^[1-9]\d{0,5}$/.test(count) ? BigInt(count) : 0n;
  const grams = bags * BigInt(config?.gramsPerBag ?? 0);
  const valid =
    source &&
    target &&
    bags > 0n &&
    bags <= BigInt(source.stock.quantity) &&
    BigInt(target.stock.quantity) + grams <= 999999999999n;
  const detail = valid
    ? source.product +
      ' · ' +
      source.sku.code +
      ' → ' +
      target.sku.code +
      ' · Abrir ' +
      bags +
      ' bolsa(s) y sumar ' +
      units(target, String(grams)) +
      ' al suelto.'
    : '';
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid || !config) return;
        review({
          kind: 'opening',
          skuId: source.sku.id,
          description: detail,
          body: {
            configId: id,
            expectedConfigVersion: config.version,
            bagCount: Number(bags),
          },
        });
      }}
    >
      <label>
        Bolsa y alimento
        <select required value={id} onChange={(e) => setId(e.target.value)}>
          <option value="">Seleccionar</option>
          {configs.map((c) => {
            const r = rows.find((item) => item.sku.id === c.sourceSkuId);
            return (
              <option key={c.id} value={c.id}>
                {r?.product} · {r?.sku.code} ({c.gramsPerBag} g)
              </option>
            );
          })}
        </select>
      </label>
      <label>
        Cantidad de bolsas
        <input
          value={count}
          onChange={(e) => setCount(e.target.value)}
          type="number"
          required
          min="1"
          max="999999"
          step="1"
        />
      </label>
      {config && (
        <p role="status">
          {detail || 'Revisá la cantidad y el stock de bolsas disponibles.'}
        </p>
      )}
      <button disabled={!valid}>Revisar apertura</button>
    </form>
  );
}
function History({ row }: { row: StockRow }) {
  const [items, setItems] = useState<Movement[] | null>(null);
  const [kind, setKind] = useState('');
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError(false);
    api<Movement[]>('/admin/stock/' + row.sku.id + '/movements', {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]),
    })
      .then((data) => {
        if (!controller.signal.aborted) setItems(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [row.sku.id, retry]);
  const displayed = items?.filter((h) => !kind || h.operation.kind === kind);
  return (
    <section className="stock-history">
      <h3>Últimos 100 movimientos</h3>
      {error ? (
        <p role="alert">
          No se pudo cargar el historial.{' '}
          <button onClick={() => setRetry(retry + 1)}>Reintentar</button>
        </p>
      ) : !items ? (
        <p role="status">Cargando historial…</p>
      ) : !items.length ? (
        <p>Sin movimientos registrados.</p>
      ) : (
        <>
          <label>
            Filtrar movimientos
            <select value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="">Todos</option>
              {[...new Set(items.map((h) => h.operation.kind))].map((k) => (
                <option key={k} value={k}>
                  {operationLabel(k)}
                </option>
              ))}
            </select>
          </label>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Operación y motivo</th>
                  <th>Diferencia</th>
                  <th>Saldo</th>
                </tr>
              </thead>
              <tbody>
                {displayed?.map(({ movement: m, operation: o }) => (
                  <tr key={m.id}>
                    <td>
                      {new Date(m.createdAt).toLocaleString('es-UY', {
                        timeZone: 'America/Montevideo',
                      })}
                    </td>
                    <td>
                      {operationLabel(o.kind)}
                      <small>{o.reason}</small>
                    </td>
                    <td>{units(row, m.delta)}</td>
                    <td>{units(row, m.balanceAfter)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
