'use client';
import { StoreHours } from './store-hours';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { api, ApiError, media, money, type Store } from '../lib/api';
import { loadCart, saveCart, type CartItem } from '../lib/cart-storage';
import { CartSuggestions } from './cart-suggestions';
import {
  OrderReceipt,
  whatsappUrl,
  type Attempt,
  type Quote,
} from './order-receipt';

const storageError =
  'No pudimos guardar los cambios. Revisá el almacenamiento del navegador antes de continuar.';
const ATTEMPT = 'superpet-attempt';
const internationalPhone = /^\+[1-9]\d{7,14}$/;
function requestError(e: unknown) {
  return e instanceof ApiError
    ? e.message
    : 'No pudimos conectar con SuperPet. Revisá tu conexión e intentá de nuevo.';
}

export function Cart() {
  const [ready, setReady] = useState(false);
  const [removed, setRemoved] = useState<CartItem[] | null>(null);
  const [expired, setExpired] = useState(false);
  const [checked, setChecked] = useState(false);
  const errorBox = useRef<HTMLParagraphElement>(null);
  const contactBox = useRef<HTMLDivElement>(null);
  const reviewBox = useRef<HTMLDivElement>(null);
  const submitting = useRef(false);
  const cartRevision = useRef(0);
  const [cart, setCart] = useState<CartItem[]>([]),
    [name, setName] = useState(''),
    [phone, setPhone] = useState('+598'),
    [address, setAddress] = useState(''),
    [delivery, setDelivery] = useState<'pickup' | 'shipping'>('pickup'),
    [store, setStore] = useState<Store | null>(null),
    [quote, setQuote] = useState<Quote | null>(null),
    [attempt, setAttempt] = useState<Attempt | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  useEffect(() => {
    setCart(loadCart());
    setReady(true);
    try {
      const a = JSON.parse(
        sessionStorage.getItem(ATTEMPT) ?? 'null',
      ) as Attempt | null;
      if (a && a.expires > Date.now()) {
        if (!Array.isArray(a.quote.lines) || !a.body.customer || !a.key)
          throw new Error();
        setAttempt(a);
        setName(a.body.customer.name);
        setPhone(a.body.customer.phone);
        setDelivery(a.body.deliveryMode);
        setAddress(a.whatsappAddress ?? '');
      } else sessionStorage.removeItem(ATTEMPT);
    } catch {
      setError(storageError);
    }
    function refreshCart(e: StorageEvent) {
      if (e.key === 'superpet-cart' || e.key === null) {
        cartRevision.current++;
        setCart(loadCart());
        setRemoved(null);
        setQuote(null);
      }
    }
    window.addEventListener('storage', refreshCart);
    return () => window.removeEventListener('storage', refreshCart);
  }, []);
  const cleanName = name.trim().normalize();
  const cleanAddress = address.trim().normalize().replace(/\s+/gu, ' ');
  const cleanPhone = phone.replace(/[ ()-]/g, '');
  const validName =
    cleanName.length > 0 &&
    cleanName.length <= 120 &&
    [...cleanName].every(
      (c) => c.charCodeAt(0) >= 32 && c.charCodeAt(0) !== 127,
    );
  const validPhone = internationalPhone.test(cleanPhone);
  useEffect(() => {
    if (error) errorBox.current?.focus();
  }, [error]);
  useEffect(() => {
    if (!quote || attempt) return;
    const invalid = contactBox.current?.querySelector<HTMLInputElement>(
      'input[aria-invalid="true"]',
    );
    if (invalid) invalid.focus();
    else reviewBox.current?.focus();
    const until = Date.parse(quote.expiresAt);

    const timer = setTimeout(
      () => setExpired(true),
      Math.max(0, until - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [quote, attempt]);

  function update(items: CartItem[], allowUndo = false) {
    if (!saveCart(items)) {
      setError(storageError);
      return;
    }
    setRemoved(allowUndo ? cart : null);
    setError('');
    setCart(items);
    setQuote(null);
  }
  async function quoteCart() {
    if (submitting.current) return;
    submitting.current = true;
    const revision = cartRevision.current;
    setRemoved(null);
    setBusy(true);
    setError('');
    try {
      const [settings, value] = await Promise.all([
        api<Store>('/store'),
        api<Quote>('/cart/quote', {
          method: 'POST',
          body: JSON.stringify({
            items: cart.map(({ skuId, quantity }) => ({ skuId, quantity })),
            deliveryMode: delivery,
          }),
        }),
      ]);
      if (revision === cartRevision.current) {
        if (
          !Number.isFinite(Date.parse(value.expiresAt)) ||
          !settings.operationEpoch
        )
          throw new Error();
        if (!internationalPhone.test(value.whatsappNumber)) {
          setError(
            'El local todavía no configuró su número de WhatsApp. Tu carrito sigue guardado.',
          );
          return;
        }
        setStore(settings);
        setExpired(false);
        setQuote(value);
        setChecked(true);
      } else
        setError(
          'El carrito cambió en otra pestaña. Revisá el pedido nuevamente.',
        );
    } catch (e) {
      setError(requestError(e));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  async function coordinate() {
    if (submitting.current) return;
    if (!attempt) {
      if (!store || !quote || !validPhone || !validName) return;
      if (Date.parse(quote.expiresAt) <= Date.now()) {
        setExpired(true);
        return;
      }
    }
    submitting.current = true;
    setBusy(true);
    setError('');
    const a = attempt ?? {
      key: crypto.randomUUID(),
      epoch: store!.operationEpoch,
      expires: Date.now() + 86400000,
      ...(delivery === 'shipping' && cleanAddress
        ? { whatsappAddress: cleanAddress }
        : {}),
      body: {
        quoteId: quote!.quoteId,
        items: quote!.lines.map(({ skuId, quantity }) => ({ skuId, quantity })),
        deliveryMode: delivery,
        customer: { name: cleanName, phone: cleanPhone },
      },
      quote: quote!,
    };
    try {
      if (!attempt) {
        try {
          sessionStorage.setItem(ATTEMPT, JSON.stringify(a));
        } catch {
          setError(storageError + ' No se envió el pedido.');
          return;
        }
        setAttempt(a);
      }
      const receipt = await api<{ reference: string }>('/purchases', {
        method: 'POST',
        headers: { 'Idempotency-Key': a.key, 'X-Operation-Epoch': a.epoch },
        body: JSON.stringify(a.body),
      });
      if (!receipt.reference) throw new Error();
      const saved = { ...a, receipt };
      setAttempt(saved);
      try {
        sessionStorage.setItem(ATTEMPT, JSON.stringify(saved));
      } catch {
        setError(
          'Pedido registrado. Guardá la referencia y abrí WhatsApp desde acá.',
        );
        return;
      }
      const url = whatsappUrl(saved);
      if (!url.shortened) {
        try {
          window.location.assign(url.href);
        } catch {
          setError(
            'No se pudo abrir WhatsApp. Tu pedido ya está registrado. Usá el enlace o copiá el mensaje.',
          );
        }
      }
    } catch (e) {
      const rejected =
        e instanceof ApiError &&
        [
          'QUOTE_EXPIRED',
          'QUOTE_MISMATCH',
          'STORE_CHANGED',
          'STORE_NOT_CONFIGURED',
          'PRICE_CHANGED',
          'CATALOG_CHANGED',
          'STOCK_INSUFFICIENT',
          'VALIDATION_ERROR',
          'INVALID_QUANTITY',
        ].includes(e.code);
      if (rejected) {
        newAttempt();
        setError(e.message + ' Revisá los datos y volvé a cotizar el pedido.');
        return;
      }
      setError(
        requestError(e) +
          ' Si hubo un corte, resolvé este mismo intento antes de crear otro.',
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  function newAttempt(resetContact = false) {
    try {
      sessionStorage.removeItem(ATTEMPT);
    } catch {
      setError(storageError);
      return;
    }
    setCart(loadCart());
    if (resetContact) {
      setName('');
      setPhone('+598');
      setAddress('');
      setDelivery('pickup');
      setChecked(false);
    }
    setAttempt(null);
    setQuote(null);
    setError('');
  }
  const reviewed = attempt?.quote ?? quote;
  // A different tab may have edited or cleared the live cart after submission.
  const displayed: CartItem[] =
    reviewed?.lines.map((line) => ({
      ...(!attempt ? cart.find((item) => item.skuId === line.skuId) : {}),
      ...line,
      priceMinor: line.unitPriceMinor,
    })) ?? cart;
  const changedPrices =
    quote?.lines.filter((line) =>
      cart.some(
        (l) => l.skuId === line.skuId && line.unitPriceMinor !== l.priceMinor,
      ),
    ) ?? [];
  const estimated = cart.reduce(
    (sum, item) =>
      sum +
      BigInt(item.priceMinor) *
        BigInt(Number.isSafeInteger(item.quantity) ? item.quantity : 0),
    0n,
  );
  function changeQuantity(skuId: string, quantity: number) {
    update(
      cart.map((item) => (item.skuId === skuId ? { ...item, quantity } : item)),
    );
  }
  if (!ready)
    return (
      <p role="status" className="catalog">
        Cargando carrito…
      </p>
    );
  return (
    <section className="catalog cart">
      <ol className="cart-steps" aria-label="Etapas del pedido">
        {['Carrito', 'Revisión', 'Coordinación'].map((step, i) => (
          <li
            key={step}
            aria-current={
              i === (attempt?.receipt ? 2 : reviewed ? 1 : 0)
                ? 'step'
                : undefined
            }
          >
            {step}
          </li>
        ))}
      </ol>
      <h1 className="page-title">
        {attempt?.receipt ? 'Coordiná tu pedido' : 'Tu carrito'}
      </h1>
      {error && (
        <p role="alert" className="error" ref={errorBox} tabIndex={-1}>
          {error}
        </p>
      )}
      {attempt?.receipt ? (
        <OrderReceipt attempt={attempt} onReset={() => newAttempt(true)} />
      ) : (
        <>
          <div className="cart-layout">
            <div className="cart-main">
              <section
                className="cart-items"
                aria-label="Productos en tu carrito"
              >
                {removed && (
                  <div className="undo-remove" role="status">
                    Producto quitado{' '}
                    <button
                      className="secondary"
                      disabled={busy}
                      onClick={() => update(removed)}
                    >
                      Deshacer
                    </button>
                  </div>
                )}
                <div className="cart-lines">
                  {displayed.map((l) => (
                    <div key={l.skuId} className="cart-line">
                      <div className="cart-item-info">
                        {l.imageKey && (
                          <img
                            src={media(l.imageKey, l.imageUrl)}
                            alt=""
                            width="64"
                            height="64"
                          />
                        )}
                        <div>
                          <strong>{l.name}</strong>
                          <p>
                            {l.label} · {money(l.priceMinor)} /{' '}
                            {l.saleUnit === 'kg' ? 'kg' : 'unidad'}
                          </p>
                        </div>
                      </div>
                      <div className="cart-quantity">
                        <button
                          aria-label={'Restar una unidad de ' + l.name}
                          disabled={!!attempt || busy || l.quantity <= 1}
                          onClick={() =>
                            changeQuantity(l.skuId, l.quantity - 1)
                          }
                        >
                          −
                        </button>
                        <label>
                          <span className="sr-only">Cantidad de {l.name}</span>
                          <input
                            disabled={!!attempt || busy}
                            inputMode="numeric"
                            onFocus={(e) => e.currentTarget.select()}
                            type="number"
                            min="1"
                            max={l.saleUnit === 'kg' ? 5 : 999}
                            step="1"
                            value={l.quantity}
                            onChange={(e) => {
                              const value = Number(e.target.value);
                              if (
                                Number.isInteger(value) &&
                                value >= 1 &&
                                value <= Number(e.target.max)
                              )
                                changeQuantity(l.skuId, value);
                            }}
                          />
                        </label>
                        <button
                          aria-label={'Sumar una unidad de ' + l.name}
                          disabled={
                            !!attempt ||
                            busy ||
                            l.quantity >= (l.saleUnit === 'kg' ? 5 : 999)
                          }
                          onClick={() =>
                            changeQuantity(l.skuId, l.quantity + 1)
                          }
                        >
                          +
                        </button>
                      </div>
                      <strong className="cart-line-price">
                        {money(
                          reviewed?.lines.find((line) => line.skuId === l.skuId)
                            ?.lineTotalMinor ??
                            (
                              BigInt(l.priceMinor) *
                              BigInt(
                                Number.isSafeInteger(l.quantity)
                                  ? l.quantity
                                  : 0,
                              )
                            ).toString(),
                        )}
                      </strong>
                      <button
                        aria-label={'Quitar ' + l.name + ' · ' + l.label}
                        className="secondary"
                        disabled={!!attempt || busy}
                        onClick={() =>
                          update(
                            cart.filter((x) => x.skuId !== l.skuId),
                            true,
                          )
                        }
                      >
                        Quitar
                      </button>
                    </div>
                  ))}
                </div>
                {!displayed.length && (
                  <div className="empty-cart">
                    <h2>Tu carrito está vacío.</h2>
                    <p>
                      Elegí productos para tu mascota y coordiná tu pedido por
                      WhatsApp.
                    </p>
                    <Link className="button" href="/productos">
                      Explorar productos
                    </Link>
                  </div>
                )}
              </section>
              {!!displayed.length && (
                <section
                  className="checkout-contact"
                  aria-label="Contacto y entrega"
                >
                  <div ref={contactBox} className="form-grid">
                    <h3>Datos de contacto</h3>
                    <label>
                      Tu nombre
                      <input
                        required
                        aria-invalid={checked && !validName}
                        aria-describedby={
                          checked && !validName ? 'name-error' : undefined
                        }
                        value={name}
                        disabled={!!attempt || busy}
                        maxLength={120}
                        onChange={(e) => setName(e.target.value)}
                        autoComplete="name"
                      />
                    </label>
                    {checked && !validName && (
                      <p className="field-error" id="name-error">
                        Ingresá tu nombre para coordinar el pedido.
                      </p>
                    )}
                    <label>
                      Teléfono
                      <input
                        required
                        aria-invalid={checked && !validPhone}
                        aria-describedby="phone-help"
                        value={phone}
                        disabled={!!attempt || busy}
                        onChange={(e) => setPhone(e.target.value)}
                        autoComplete="tel"
                        type="tel"
                      />
                    </label>
                    <p
                      id="phone-help"
                      className={
                        checked && !validPhone ? 'field-error' : 'checkout-hint'
                      }
                    >
                      {checked && !validPhone
                        ? 'Ingresá un teléfono válido con + y de 8 a 15 dígitos.'
                        : 'Incluí el código de país, por ejemplo +598 para Uruguay.'}
                    </p>
                    <label>
                      Entrega
                      <select
                        value={delivery}
                        disabled={!!attempt || busy}
                        onChange={(e) => {
                          setDelivery(e.target.value as 'pickup' | 'shipping');
                          setQuote(null);
                        }}
                      >
                        <option value="pickup">Retiro en local</option>
                        <option value="shipping">Envío a domicilio</option>
                      </select>
                    </label>
                    {delivery === 'shipping' && (
                      <>
                        <label>
                          Dirección de entrega (opcional)
                          <input
                            autoComplete="shipping address-line1"
                            placeholder="Calle, número, apto. y localidad"
                            maxLength={250}
                            aria-describedby="address-help"
                            value={address}
                            disabled={!!attempt || busy}
                            onChange={(e) => setAddress(e.target.value)}
                          />
                        </label>
                        <p className="checkout-hint" id="address-help">
                          Si la completás, la incluimos en el mensaje de
                          WhatsApp.
                        </p>
                      </>
                    )}
                  </div>
                  <div className="delivery-summary">
                    {delivery === 'shipping' ? (
                      <>
                        <strong>Envíos gratis en Ciudad de la Costa</strong>
                        <p>
                          Para otras zonas, consultá el costo y la cobertura por
                          WhatsApp.
                        </p>
                        {store?.deliveryAreaText && (
                          <p>
                            Zona de reparto habitual: {store.deliveryAreaText}
                          </p>
                        )}
                        {store?.deliveryConditions &&
                          store.deliveryConditions !==
                            'Costo y disponibilidad de envío a coordinar por WhatsApp.' && (
                            <p>{store.deliveryConditions}</p>
                          )}
                      </>
                    ) : (
                      <>
                        <strong>Retiro en local</strong>
                        {store?.address && <p>{store.address}</p>}
                        {store && <StoreHours store={store} />}
                        <p>Coordiná el horario de retiro por WhatsApp.</p>
                      </>
                    )}
                  </div>
                </section>
              )}
            </div>
            {!!displayed.length && (
              <aside className="cart-summary">
                <h2>Resumen del pedido</h2>
                <p className="checkout-hint">
                  Precios en pesos uruguayos (UYU). Coordinás el pago con el
                  local.
                </p>
                <div className="cart-subtotal">
                  <span>
                    {reviewed ? 'Subtotal revisado' : 'Subtotal estimado'}
                  </span>
                  <strong aria-live="polite">
                    {money(reviewed?.subtotalMinor ?? estimated.toString())}
                  </strong>
                </div>
                {attempt && !busy && (
                  <p role="status">
                    Falta confirmar si se registró este pedido. Resolvé el mismo
                    intento para recuperar su referencia sin duplicarlo.
                  </p>
                )}
                {quote && !attempt && (
                  <div className="quote-review" tabIndex={-1} ref={reviewBox}>
                    <h3>
                      {expired ? 'La cotización venció' : 'Revisá tu pedido'}
                    </h3>
                    {expired ? (
                      <p>
                        Actualizá los precios para continuar. Tus datos se
                        conservan.
                      </p>
                    ) : (
                      <>
                        {changedPrices.length > 0 && (
                          <div className="price-change" role="status">
                            <strong>Cambios de precio</strong>
                            {changedPrices.map((l) => (
                              <p key={l.skuId}>
                                {l.name} · {l.label}: antes{' '}
                                {money(
                                  cart.find((item) => item.skuId === l.skuId)!
                                    .priceMinor,
                                )}
                                , ahora {money(l.unitPriceMinor)}.
                              </p>
                            ))}
                          </div>
                        )}
                        {quote.lines.map((l) => (
                          <p key={l.skuId}>
                            {l.name} · {l.quantity}{' '}
                            {l.saleUnit === 'kg' ? 'kg' : 'un.'} ×{' '}
                            {money(l.unitPriceMinor)} ={' '}
                            <strong>{money(l.lineTotalMinor)}</strong>
                          </p>
                        ))}
                        <strong>Subtotal: {money(quote.subtotalMinor)}</strong>
                      </>
                    )}
                  </div>
                )}
                <p className="checkout-hint">
                  {!reviewed
                    ? 'Primero verificamos los precios y la disponibilidad.'
                    : !attempt
                      ? 'Al continuar registrás una solicitud pendiente. Enviá el mensaje en WhatsApp para coordinar.'
                      : ''}{' '}
                  El pedido no reserva stock.
                </p>
                {!attempt && (!quote || expired) ? (
                  <button
                    disabled={
                      busy ||
                      !cart.every(
                        (l) => Number.isInteger(l.quantity) && l.quantity > 0,
                      )
                    }
                    onClick={quoteCart}
                  >
                    {busy
                      ? 'Consultando…'
                      : expired && quote
                        ? 'Actualizar precios'
                        : 'Revisar pedido'}
                  </button>
                ) : (
                  <button
                    className="whatsapp"
                    disabled={
                      busy ||
                      (!attempt && (!validName || !validPhone || !store))
                    }
                    onClick={coordinate}
                  >
                    {busy
                      ? 'Registrando…'
                      : attempt
                        ? 'Resolver este intento'
                        : 'Coordinar por WhatsApp'}
                  </button>
                )}
                {!attempt && (
                  <Link href="/productos">Elegir más productos</Link>
                )}
              </aside>
            )}
            {!attempt && !quote && <CartSuggestions cart={cart} />}
          </div>
        </>
      )}
    </section>
  );
}
