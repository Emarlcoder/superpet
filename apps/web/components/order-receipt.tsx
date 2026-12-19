'use client';
import { useEffect, useRef, useState } from 'react';
import { money, type Line } from '../lib/api';
export type Quote = {
  quoteId: string;
  expiresAt: string;
  lines: Line[];
  subtotalMinor: string;
  whatsappNumber: string;
};
export type Attempt = {
  key: string;
  epoch: string;
  expires: number;
  // Keep the address outside the purchase payload, including on retries.
  whatsappAddress?: string;
  body: {
    quoteId: string;
    items: Array<{ skuId: string; quantity: number }>;
    deliveryMode: 'pickup' | 'shipping';
    customer: { name: string; phone: string };
  };
  quote: Quote;
  receipt?: { reference: string };
};

function encoded(text: string) {
  return encodeURIComponent(text.replace(/[\uD800-\uDFFF]/gu, '�'));
}
function isLong(text: string) {
  return encoded(text).length > 1800;
}
function message(a: Attempt) {
  return [
    'Hola SuperPet, soy ' + a.body.customer.name.trim().normalize() + '.',
    'Pedido ' + a.receipt?.reference,
    ...a.quote.lines.map(
      (l) =>
        l.name +
        ' — ' +
        l.label +
        ': ' +
        l.quantity +
        ' ' +
        (l.saleUnit === 'kg' ? 'kg' : 'un.') +
        ' × ' +
        money(l.unitPriceMinor) +
        ' = ' +
        money(l.lineTotalMinor),
    ),
    'Subtotal: ' + money(a.quote.subtotalMinor),
    a.body.deliveryMode === 'shipping'
      ? 'Envío gratis en Ciudad de la Costa. En otras zonas, costo y cobertura a coordinar.'
      : 'Retiro en local.',
    ...(a.body.deliveryMode === 'shipping' && a.whatsappAddress
      ? ['Dirección de entrega: ' + a.whatsappAddress]
      : []),
    'Disponibilidad a confirmar.',
  ].join('\n');
}
export function whatsappUrl(a: Attempt) {
  const full = message(a);
  const text = isLong(full)
    ? 'Hola SuperPet. Quiero coordinar el pedido ' +
      a.receipt?.reference +
      '. Voy a pegar el detalle completo a continuación.'
    : full;
  return {
    shortened: isLong(full),
    href:
      'https://wa.me/' +
      a.quote.whatsappNumber.replace(/\D/g, '') +
      '?text=' +
      encoded(text),
  };
}

export function OrderReceipt({
  attempt,
  onReset,
}: {
  attempt: Attempt;
  onReset: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const preview = useRef<HTMLPreElement>(null);
  const [feedback, setFeedback] = useState('');
  const text = message(attempt);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setFeedback('Pedido copiado. Pegalo en el chat de SuperPet.');
    } catch {
      const selection = window.getSelection();
      if (preview.current && selection)
        selection.selectAllChildren(preview.current);
      setFeedback(
        'No se pudo copiar automáticamente. Copiá el texto del pedido y pegalo en WhatsApp.',
      );
    }
  }
  return (
    <section className="order-receipt" aria-labelledby="receipt-title">
      <div>
        <h2 ref={heading} tabIndex={-1} id="receipt-title">
          Solicitud registrada
        </h2>
        <p className="reference">
          Pedido <strong>{attempt.receipt?.reference}</strong>
        </p>
        <p>
          Si todavía no lo hiciste, enviá el mensaje en WhatsApp. El local te
          confirmará la disponibilidad y coordinará la entrega y el pago.
        </p>
        <p>Podés volver a abrir el chat sin crear otro pedido.</p>
        {isLong(text) && (
          <p className="notice">
            El enlace incluye solo la referencia. Copiá el pedido completo y
            pegalo en el chat.
          </p>
        )}
        <div className="receipt-actions">
          <button className="secondary" onClick={copy}>
            Copiar pedido
          </button>
          <a
            className="button whatsapp"
            target="_blank"
            rel="noreferrer"
            href={whatsappUrl(attempt).href}
          >
            Abrir WhatsApp
          </a>
        </div>
        <p role="status">{feedback}</p>
      </div>
      <div>
        <h3>Mensaje para SuperPet</h3>
        <pre ref={preview}>{text}</pre>
      </div>
      <div className="receipt-reset">
        <p>
          Un nuevo pedido conserva el carrito y no modifica la solicitud
          anterior.
        </p>
        <button className="secondary" onClick={onReset}>
          Preparar un nuevo pedido
        </button>
      </div>
    </section>
  );
}
