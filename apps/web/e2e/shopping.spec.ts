import { test, expect, type Page } from '@playwright/test';

const product = {
  id: 'food',
  name: 'Alimento de prueba',
  slug: 'alimento',
  images: [],
  skus: [
    {
      id: 'bag',
      saleUnit: 'unit',
      label: 'Bolsa / unidad',
      priceMinor: '200000',
      maxSelectable: 0,
    },
    {
      id: 'loose',
      saleUnit: 'kg',
      label: 'Kilo suelto',
      priceMinor: '15000',
      maxSelectable: 5,
    },
  ],
};
const line = {
  skuId: 'loose',
  name: product.name,
  label: 'Kilo suelto',
  saleUnit: 'kg',
  quantity: 2,
  unitPriceMinor: '15000',
  lineTotalMinor: '30000',
};

test.beforeEach(async ({ page, context }) => {
  await context.route(
    (url) => url.hostname !== '127.0.0.1',
    (r) => r.abort(),
  );
  await page.route('https://wa.me/**', (route) =>
    route.fulfill({ status: 204 }),
  );
  await page.route('**/api/v1/**', (route) => {
    const path = new URL(route.request().url()).pathname.slice(
      '/api/v1'.length,
    );
    const data: Record<string, unknown> = {
      '/catalog/filters': { brands: [], categories: [] },
      '/products': { items: [product], nextCursor: null },
      '/products/alimento': product,
      '/store': { operationEpoch: 'epoch' },
      '/cart/quote': {
        quoteId: 'quote',
        expiresAt: new Date(Date.now() + 600000).toISOString(),
        lines: [line],
        subtotalMinor: '30000',
        whatsappNumber: '+59800000000',
      },
    };
    return path in data ? route.fulfill({ json: data[path] }) : route.abort();
  });
});
async function fits(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}
async function prepareCart(page: Page) {
  await page.goto('/productos/alimento');
  await page.getByRole('button', { name: 'Sumar cantidad' }).click();
  await expect(page.getByText(/Subtotal:.*300/)).toBeVisible();
  await page.getByText('Agregar al carrito').click();
  await page.getByRole('link', { name: 'Ver carrito', exact: true }).click();
  await expect(page.getByRole('spinbutton')).toHaveValue('2');
}
async function review(page: Page) {
  await prepareCart(page);
  await page.getByLabel('Tu nombre').fill('Prueba');
  await page.getByLabel('Teléfono', { exact: true }).fill('+59800000000');
  await page.getByText('Revisar pedido').click();
  await expect(page.getByText('Subtotal revisado')).toBeVisible();
  await fits(page);
}
test('only kilos available, with bounded touch controls', async ({ page }) => {
  await page.goto('/productos');
  const card = page.locator('.product-card');
  await expect(card).toContainText('Agotado');
  await expect(card).toContainText(/150.*kg/);
  await fits(page);
  await card.click();
  await expect(page.getByLabel('Cómo lo querés comprar')).toHaveValue('loose');
  await page.getByRole('spinbutton').fill('5');
  await expect(page.getByLabel('Sumar cantidad')).toBeDisabled();
  await page.getByRole('spinbutton').fill('6');
  await expect(page.getByText('Agregar al carrito')).toBeDisabled();
  await fits(page);
});
test('bag is preferred when available, switching resets quantity', async ({
  page,
}) => {
  await page.route('**/api/v1/products/alimento', (r) =>
    r.fulfill({
      json: {
        ...product,
        skus: [{ ...product.skus[0], maxSelectable: 3 }, product.skus[1]],
      },
    }),
  );
  await page.goto('/productos/alimento');
  const select = page.getByLabel('Cómo lo querés comprar');
  await expect(select).toHaveValue('bag');
  await page.getByRole('spinbutton').fill('3');
  await select.selectOption('loose');
  await expect(page.getByRole('spinbutton')).toHaveValue('1');
  await expect(page.getByText(/Subtotal:.*150/)).toBeVisible();
});
test('lost receipt survives reload and cleared cart, replays same request', async ({
  page,
}) => {
  const requests: unknown[] = [];
  await page.route('**/api/v1/purchases', (route) => {
    const req = route.request();
    requests.push([
      req.headers()['idempotency-key'],
      req.headers()['x-operation-epoch'],
      req.postDataJSON(),
    ]);
    return requests.length === 1
      ? route.abort()
      : route.fulfill({ json: { reference: 'SP-TEST' } });
  });
  await review(page);
  await page.getByText('Coordinar por WhatsApp', { exact: true }).click();
  await expect(page.getByText(/Si hubo un corte/)).toBeVisible();
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByRole('spinbutton')).toHaveValue('2');
  const handoff = page.waitForResponse('https://wa.me/**');
  await page.getByText('Resolver este intento').click();
  expect((await handoff).status()).toBe(204);
  await expect(page.getByText('Solicitud registrada')).toBeVisible();
  expect(requests).toHaveLength(2);
  expect(requests[0]).toEqual([
    expect.any(String),
    'epoch',
    expect.objectContaining({ items: [{ skuId: 'loose', quantity: 2 }] }),
  ]);
  expect(requests[1]).toEqual(requests[0]);
  await page.reload();
  const href = await page
    .getByRole('link', { name: 'Abrir WhatsApp' })
    .getAttribute('href');
  expect(decodeURIComponent(href!)).toContain('Pedido SP-TEST');
  expect(requests).toHaveLength(2);
  await fits(page);
});
test('price change requires a new quote', async ({ page }) => {
  await page.route('**/api/v1/purchases', (r) =>
    r.fulfill({ status: 409, json: { code: 'PRICE_CHANGED' } }),
  );
  await review(page);
  await page.getByText('Coordinar por WhatsApp', { exact: true }).click();
  await expect(page.getByText(/volvé a cotizar/)).toBeVisible();
  await expect(page.getByText('Revisar pedido')).toBeEnabled();
  await expect(page.getByRole('spinbutton')).toHaveValue('2');
});
test('no purchasable format', async ({ page }) => {
  await page.route('**/api/v1/products/alimento', (r) =>
    r.fulfill({
      json: {
        ...product,
        skus: product.skus.map((s) => ({ ...s, maxSelectable: 0 })),
      },
    }),
  );
  await page.goto('/productos/alimento');
  await expect(page.getByText('Agotado', { exact: true })).toBeVisible();
  await expect(page.getByText('Agregar al carrito')).toHaveCount(0);
});
test('full cart preserves all existing items', async ({ page }) => {
  await page.goto('/productos/alimento');
  await page.evaluate(() =>
    localStorage.setItem(
      'superpet-cart',
      JSON.stringify(
        Array.from({ length: 50 }, (_, i) => ({
          skuId: String(i),
          quantity: 1,
          name: 'Producto',
          label: 'Unidad',
          saleUnit: 'unit',
          priceMinor: '500',
        })),
      ),
    ),
  );
  await page.getByText('Agregar al carrito').click();
  await expect(page.getByText(/admite hasta 50/)).toBeVisible();
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem('superpet-cart')!).length,
    ),
  ).toBe(50);
});
test('blocked attempt storage prevents submission', async ({ page }) => {
  await review(page);
  let sent = false;
  await page.route('**/api/v1/purchases', (r) => {
    sent = true;
    return r.abort();
  });
  await page.evaluate(() =>
    Object.defineProperty(Storage.prototype, 'setItem', {
      value() {
        throw new Error('quota');
      },
    }),
  );
  await page.getByText('Coordinar por WhatsApp', { exact: true }).click();
  await expect(page.getByText(/No se envió el pedido/)).toBeVisible();
  expect(sent).toBe(false);
});
test('remove, undo and edit invalidate a reviewed quote', async ({ page }) => {
  await review(page);
  await page.getByRole('button', { name: /^Quitar Alimento/ }).click();
  await expect(page.getByText('Tu carrito está vacío.')).toBeVisible();
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(page.getByRole('spinbutton')).toHaveValue('2');
  await page.getByRole('button', { name: /Sumar una unidad/ }).click();
  await expect(page.locator('.cart-subtotal')).toContainText('450');
  await expect(page.getByText('Revisar pedido')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('spinbutton')).toHaveValue('3');
});
test('shipping, contact validation, revised prices and one WhatsApp handoff', async ({
  page,
}) => {
  await page.route('**/api/v1/store', (route) =>
    route.fulfill({
      json: {
        operationEpoch: 'epoch',
        deliveryAreaText: 'Ciudad de la Costa, Canelones, Uruguay',
        deliveryConditions:
          'Costo y disponibilidad de envío a coordinar por WhatsApp.',
      },
    }),
  );
  await prepareCart(page);
  const purchases: unknown[] = [];
  await page.route('**/api/v1/cart/quote', (r) =>
    r.fulfill({
      json: {
        quoteId: 'changed',
        expiresAt: new Date(Date.now() + 600000).toISOString(),
        whatsappNumber: '+59800000000',
        lines: [{ ...line, unitPriceMinor: '16500', lineTotalMinor: '33000' }],
        subtotalMinor: '33000',
      },
    }),
  );
  await page.route('**/api/v1/purchases', (r) => {
    purchases.push(r.request().postDataJSON());
    return r.fulfill({ json: { reference: 'SP-DELIVERY' } });
  });
  const delivery = page.getByRole('combobox', { name: 'Entrega' });
  const benefit = page.getByText('Envíos gratis en Ciudad de la Costa');
  const address = page.getByLabel('Dirección de entrega (opcional)');
  await expect(address).toBeHidden();
  await expect(benefit).toBeHidden();
  await delivery.selectOption({ label: 'Envío a domicilio' });
  await expect(benefit).toBeVisible();
  await address.fill('  Calle Ñandú  123, apto. #4 & B, Solymar  ');
  await expect(page.getByText(/Costo y disponibilidad de envío/)).toBeHidden();
  await expect(page.getByText(/Para otras zonas/)).toBeVisible();
  await delivery.selectOption('pickup');
  await expect(address).toBeHidden();
  await expect(benefit).toBeHidden();
  await delivery.selectOption('shipping');
  await page.getByText('Revisar pedido').click();
  const button = page.getByRole('button', { name: 'Coordinar por WhatsApp' });
  await expect(button).toBeDisabled();
  await expect(page.getByText(/Ingresá tu nombre/)).toBeVisible();
  await expect(page.getByText(/Ingresá un teléfono válido/)).toBeVisible();
  await expect(page.locator('.price-change')).toContainText(/150.*165/);
  await expect(page.locator('.cart-item-info')).toContainText('165');
  await expect(page.locator('.cart-line-price')).toContainText('330');
  await page.getByLabel('Tu nombre').fill('  María  ');
  await page.getByLabel('Teléfono', { exact: true }).fill('+598 (00) 000-000');
  await expect(button).toBeEnabled();
  const opened = page.waitForRequest('https://wa.me/**');
  await button.click();
  const url = new URL((await opened).url());
  expect(url.pathname).toBe('/59800000000');
  const text = url.searchParams.get('text')!;
  expect(text).toContain('soy María.');
  expect(text).toContain('SP-DELIVERY');
  expect(text).toContain('Envío gratis en Ciudad de la Costa');
  expect(text).toContain(
    'Dirección de entrega: Calle Ñandú 123, apto. #4 & B, Solymar',
  );
  expect(text).toContain('En otras zonas, costo y cobertura a coordinar');
  expect(text).toMatch(/2 kg.*165.*330/);
  expect(text).not.toContain('59800000000');
  expect(purchases).toEqual([
    {
      quoteId: 'changed',
      deliveryMode: 'shipping',
      items: [{ skuId: 'loose', quantity: 2 }],
      customer: { name: 'María', phone: '+59800000000' },
    },
  ]);
  await page.getByText('Preparar un nuevo pedido').click();
  await expect(page.getByLabel('Tu nombre')).toHaveValue('');
  await delivery.selectOption('shipping');
  await expect(address).toHaveValue('');
  await expect(page.getByRole('spinbutton')).toHaveValue('2');
});
for (const mode of ['pickup', 'shipping']) {
  test(
    'omits WhatsApp address for pickup or blank shipping address: ' + mode,
    async ({ page }) => {
      await prepareCart(page);
      await page.route('**/api/v1/purchases', (r) =>
        r.fulfill({ json: { reference: 'SP-OPTIONAL' } }),
      );
      const delivery = page.getByRole('combobox', { name: 'Entrega' });
      await delivery.selectOption('shipping');
      await page
        .getByLabel('Dirección de entrega')
        .fill(mode === 'pickup' ? 'Calle Privada 42' : '   ');
      await delivery.selectOption(mode);
      await page.getByLabel('Tu nombre').fill('Prueba');
      await page.getByLabel('Teléfono', { exact: true }).fill('+59800000000');
      await page.getByText('Revisar pedido').click();
      const opened = page.waitForRequest('https://wa.me/**');
      await page.getByText('Coordinar por WhatsApp', { exact: true }).click();
      const text = new URL((await opened).url()).searchParams.get('text');
      expect(text).not.toMatch(/Dirección de entrega|Calle Privada/);
      expect(text).toContain(
        mode === 'shipping' ? 'Envío gratis' : 'Retiro en local',
      );
    },
  );
}
test('expired quote refreshes without losing contact or submitting', async ({
  page,
}) => {
  let quotes = 0;
  await page.route('**/api/v1/cart/quote', (r) =>
    r.fulfill({
      json: {
        quoteId: 'quote',
        lines: [line],
        subtotalMinor: '30000',
        whatsappNumber: '+59800000000',
        expiresAt: new Date(
          Date.now() + (++quotes === 1 ? -60000 : 600000),
        ).toISOString(),
      },
    }),
  );
  await review(page);
  await page.getByRole('button', { name: 'Actualizar precios' }).click();
  await expect(
    page.getByRole('button', { name: 'Coordinar por WhatsApp' }),
  ).toBeEnabled();
  expect(quotes).toBe(2);
  await expect(page.getByLabel('Tu nombre')).toHaveValue('Prueba');
});
test('long message stays available to copy before opening the chat', async ({
  page,
}) => {
  let opened = false;
  await page.route('https://wa.me/**', (r) => {
    opened = true;
    return r.fulfill({ status: 204 });
  });
  const lines = Array.from({ length: 12 }, (_, i) => ({
    ...line,
    skuId: String(i),
    name: 'Producto de prueba con descripción ' + i,
  }));
  await page.route('**/api/v1/cart/quote', (r) =>
    r.fulfill({
      json: {
        quoteId: 'quote',
        lines,
        subtotalMinor: '360000',
        whatsappNumber: '+59800000000',
        expiresAt: new Date(Date.now() + 600000).toISOString(),
      },
    }),
  );
  await page.route('**/api/v1/purchases', (r) =>
    r.fulfill({ json: { reference: 'SP-LONG' } }),
  );
  await page.addInitScript(
    (items) => localStorage.setItem('superpet-cart', JSON.stringify(items)),
    lines.map((l) => ({ ...l, priceMinor: l.unitPriceMinor })),
  );
  await page.goto('/carrito');
  await page
    .getByRole('combobox', { name: 'Entrega' })
    .selectOption('shipping');
  await page.getByLabel('Dirección de entrega').fill('Calle de prueba 72');
  await page.getByLabel('Tu nombre').fill('Prueba');
  await page.getByLabel('Teléfono', { exact: true }).fill('+59800000000');
  await page.getByText('Revisar pedido').click();
  await page.getByText('Coordinar por WhatsApp', { exact: true }).click();
  await expect(page.getByText(/solo la referencia/)).toBeVisible();
  await page.reload();
  await expect(page.locator('.order-receipt pre')).toContainText(
    'Dirección de entrega: Calle de prueba 72',
  );
  expect(opened).toBe(false);
  const href = await page
    .getByRole('link', { name: 'Abrir WhatsApp' })
    .getAttribute('href');
  expect(href).toContain('SP-LONG');
  expect(href).not.toContain('Producto');
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async () => {
          throw new Error('blocked');
        },
      },
    }),
  );
  await page.getByText('Copiar pedido').click();
  await expect(
    page.getByText(/No se pudo copiar automáticamente/),
  ).toBeVisible();
  expect(
    await page.evaluate(() => window.getSelection()?.toString()),
  ).toContain('descripción 11');
  await fits(page);
});
test('missing WhatsApp configuration preserves cart and permits quote retry', async ({
  page,
}) => {
  await prepareCart(page);
  await page.route(
    '**/api/v1/cart/quote',
    (r) =>
      r.fulfill({
        json: {
          quoteId: 'quote',
          lines: [line],
          subtotalMinor: '30000',
          whatsappNumber: '',
          expiresAt: new Date(Date.now() + 600000).toISOString(),
        },
      }),
    { times: 1 },
  );
  await page.getByText('Revisar pedido').click();
  await expect(page.getByText(/no configuró su número/)).toBeVisible();
  await expect(page.getByRole('spinbutton')).toHaveValue('2');
  await page.getByText('Revisar pedido').click();
  await expect(page.getByText('Subtotal revisado')).toBeVisible();
  await expect(page.getByLabel('Tu nombre')).toBeFocused();
});
