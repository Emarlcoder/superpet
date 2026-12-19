import { test, expect, type Page } from '@playwright/test';

const rows = [
  ['bag', 'Bolsa', 4, 5],
  ['loose', 'Kilo suelto', 999, 0],
  ['off', 'Unidad inactiva', 0, 0],
].map(([id, label, quantity, minimum]) => ({
  product: 'Alimento húmedo',
  productStatus: 'published',
  sku: {
    id,
    label,
    active: id !== 'off',
    code: 'SP-' + id,
    saleUnit: id === 'loose' ? 'kg' : 'unit',
  },
  stock: {
    skuId: id,
    quantity: String(quantity),
    minimum: String(minimum),
    version: 2,
  },
}));
const config = {
  id: 'config',
  sourceSkuId: 'bag',
  targetSkuId: 'loose',
  gramsPerBag: '20000',
  version: 1,
  active: true,
};
test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/**', (r) => {
    const path = new URL(r.request().url()).pathname.slice(7);
    const data: Record<string, unknown> = {
      '/auth/me': {
        username: 'Demo',
        csrfToken: 'csrf',
        operationEpoch: 'epoch',
      },
      '/admin/dashboard': {
        pending: 4,
        completed: 101,
        oldestPending: '2026-09-08T18:00:00Z',
      },
      '/admin/stock': rows,
      '/admin/bulk-configs': [config],
      '/admin/products': { items: [] },
      '/admin/purchases': { items: [], nextOffset: null },
      '/admin/stock/bag/movements': [
        {
          movement: {
            id: 'one',
            delta: '4',
            balanceAfter: '4',
            createdAt: '2026-09-10T14:00:00Z',
          },
          operation: { kind: 'initial', reason: 'Registro de bolsas' },
        },
      ],
      '/admin/stock/loose/movements': [],
    };
    return path in data ? r.fulfill({ json: data[path] }) : r.abort();
  });
});
async function inventory(page: Page) {
  await page.goto('/admin');
  await page.getByRole('button', { name: 'Inventario', exact: true }).click();
  await expect(page.locator('.stock-list button')).toHaveCount(3);
}
async function fits(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}
test('overview totals and direct links filter active stock and completed orders', async ({
  page,
}) => {
  await page.goto('/admin');
  await expect(page.locator('.metrics strong')).toHaveText([
    '4',
    '101',
    '1',
    '1',
  ]);
  await fits(page);
  await page
    .getByRole('button', { name: /Sin disponibilidad/ })
    .first()
    .click();
  await expect(page.locator('.stock-list button')).toHaveCount(1);
  await expect(page.locator('.stock-list')).toContainText('999 g');
  await page.getByRole('button', { name: 'Resumen' }).click();
  await page.getByRole('button', { name: /Compras realizadas/ }).click();
  await expect(page.getByRole('combobox', { name: 'Mostrar' })).toHaveValue(
    'completed',
  );
});
test('SKU search, movement history and versioned adjustment', async ({
  page,
}) => {
  await inventory(page);
  await page.getByLabel('Buscar en inventario').fill('sp-bag');
  await page.locator('.stock-list button').click();
  await expect(page.getByText('Registro de bolsas')).toBeVisible();
  await page.getByLabel('Buscar en inventario').fill('humedo');
  await page
    .locator('.stock-list button')
    .filter({ hasText: 'SP-loose' })
    .click();
  await expect(page.getByText('Sin movimientos registrados.')).toBeVisible();
  await expect(page.getByText('Registro de bolsas')).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Operación' }).selectOption('delta');
  await page.getByLabel('Diferencia en gramos').fill('-1000');
  const review = page.getByRole('button', { name: 'Revisar movimiento' });
  await expect(review).toBeDisabled();
  await page.getByLabel('Diferencia en gramos').fill('-9');
  await page.getByLabel('Motivo').fill('Diferencia de conteo');
  await fits(page);
  await review.click();
  await expect(page.getByRole('dialog')).toContainText('999 g → 990 g');
  await page.route('**/api/v1/admin/inventory/adjustments', (r) =>
    r.fulfill({ status: 409, json: { code: 'VERSION_CONFLICT' } }),
  );
  const request = page.waitForRequest('**/inventory/adjustments');
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
  expect((await request).postDataJSON()).toEqual({
    skuId: 'loose',
    mode: 'delta',
    expectedVersion: 2,
    quantity: '-9',
    reason: 'Diferencia de conteo',
  });
  await expect(page.getByText(/Verificá el saldo actualizado/)).toBeVisible();
  await expect(page.getByText('Operación por verificar')).toHaveCount(0);
});
test('uncertain opening survives reload with same key, epoch and payload', async ({
  page,
}) => {
  const requests: unknown[] = [];
  await page.route('**/api/v1/admin/bag-openings', (r) => {
    const req = r.request();
    requests.push([
      req.headers()['idempotency-key'],
      req.headers()['x-operation-epoch'],
      req.headers()['x-csrf-token'],
      req.postDataJSON(),
    ]);
    return requests.length === 1
      ? r.abort()
      : r.fulfill({ json: { operationId: 'saved' } });
  });
  await inventory(page);
  await page
    .getByRole('combobox', { name: 'Bolsa y alimento' })
    .selectOption('config');
  const review = page.getByRole('button', { name: 'Revisar apertura' });
  await page.getByLabel('Cantidad de bolsas').fill('5');
  await expect(review).toBeDisabled();
  await page.getByLabel('Cantidad de bolsas').fill('1');
  await review.click();
  await page.getByRole('button', { name: 'Volver' }).click();
  expect(requests).toHaveLength(0);
  await review.click();
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(page.getByText('Operación por verificar')).toBeVisible();
  await page.reload();
  await page.getByText('Revisar operación').click();
  await page.getByText('Resolver el mismo intento').click();
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(page.getByText(/Operación confirmada/)).toBeVisible();
  expect(requests).toHaveLength(2);
  expect(requests[0]).toEqual([
    expect.any(String),
    'epoch',
    'csrf',
    { configId: 'config', bagCount: 1, expectedConfigVersion: 1 },
  ]);
  expect(requests[1]).toEqual(requests[0]);
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem('superpet.inventory.attempt'),
    ),
  ).toBeNull();
});
test('session required before dashboard loads', async ({ page }) => {
  let read = false;
  await page.route('**/api/v1/auth/me', (r) =>
    r.fulfill({ status: 401, json: { code: 'UNAUTHENTICATED' } }),
  );
  await page.route('**/api/v1/admin/**', (r) => {
    read = true;
    return r.abort();
  });
  await page.goto('/admin');
  await expect(page.getByText('Iniciar sesión')).toBeVisible();
  expect(read).toBe(false);
});
test('minimum changes require confirmation and refresh stock', async ({
  page,
}) => {
  await inventory(page);
  await page
    .locator('.stock-list button')
    .filter({ hasText: 'SP-bag' })
    .click();
  await page.getByLabel('Mínimo en unidades').fill('2');
  await page.getByRole('button', { name: 'Revisar aviso' }).click();
  await expect(page.getByRole('dialog')).toContainText('5 un. → 2 un.');
  await page.route('**/api/v1/admin/stock', (r) =>
    r.fulfill({
      json: rows.map((row) =>
        row.sku.id === 'bag'
          ? { ...row, stock: { ...row.stock, minimum: '2', version: 3 } }
          : row,
      ),
    }),
  );
  await page.route('**/api/v1/admin/stock/bag/minimum', (r) =>
    r.fulfill({ json: { version: 3 } }),
  );
  const sent = page.waitForRequest('**/admin/stock/bag/minimum');
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
  const request = await sent;
  expect(request.method()).toBe('PATCH');
  expect(request.postDataJSON()).toEqual({ minimum: '2', expectedVersion: 2 });
  await expect(page.locator('.stock-list button').first()).toContainText(
    'Con stock suficiente',
  );
  await expect(page.getByLabel('Mínimo en unidades')).toHaveValue('2');
});
test('restored operation epoch blocks replay and permits history review', async ({
  page,
}) => {
  await page.addInitScript(() =>
    sessionStorage.setItem(
      'superpet.inventory.attempt',
      JSON.stringify({
        kind: 'opening',
        skuId: 'bag',
        key: 'saved-key',
        epoch: 'previous',
        description: 'Apertura pendiente',
        body: { configId: 'config', bagCount: 1, expectedConfigVersion: 1 },
      }),
    ),
  );
  await page.goto('/admin');
  await page.getByText('Revisar operación').click();
  await expect(page.getByText(/El sistema fue restaurado/)).toBeVisible();
  await expect(page.getByText('Resolver el mismo intento')).toHaveCount(0);
  await expect(page.getByText('Registro de bolsas')).toBeVisible();
  await expect(page.getByText('Revisar apertura')).toHaveCount(0);
});
test('weekly hours and closures survive saving and override regular hours', async ({
  page,
}) => {
  let store = {
    name: 'Local',
    whatsappNumber: '',
    address: '',
    hours: 'Horario anterior',
    deliveryAreaText: 'Zona',
    deliveryConditions: '',
    version: 2,
  };
  const writes: Record<string, unknown>[] = [];
  await page.route('**/api/v1/admin/store', (r) => {
    if (r.request().method() === 'PATCH') {
      const body = r.request().postDataJSON();
      writes.push(body);
      store = { ...body, version: store.version + 1 };
    }
    return r.fulfill({ json: store });
  });
  await page.goto('/admin');
  const settings = page.getByRole('button', {
    name: 'Configuración',
    exact: true,
  });
  await settings.click();
  await expect(page.getByText(/Horario anterior/)).toBeVisible();
  await page.getByLabel('Lunes', { exact: true }).check();
  await page.getByLabel('Desde Lunes turno 1').fill('09:00');
  await page.getByLabel('Hasta Lunes turno 1').fill('13:00');
  await page.getByText('+ Agregar turno').click();
  await page.getByLabel('Desde Lunes turno 2').fill('12:00');
  await page.getByLabel('Hasta Lunes turno 2').fill('18:00');
  await page.getByText('Guardar configuración').click();
  await expect(page.getByText(/Cada turno debe/)).toBeVisible();
  expect(writes).toHaveLength(0);
  await page.getByLabel('Desde Lunes turno 2').fill('15:00');
  await page.getByText('Copiar a martes–viernes').click();
  await page.locator('.calendar [aria-current=date]').press('Space');
  await page.getByLabel('Mes siguiente').click();
  await page.locator('.calendar button').first().click();
  await fits(page);
  await page.getByText('Guardar configuración').click();
  await expect(page.getByText('Operación guardada.')).toBeVisible();
  expect(writes[0]).toMatchObject({ expectedVersion: 2, hours: '' });
  await page.reload();
  await settings.click();
  await expect(page.getByLabel('Desde Viernes turno 2')).toHaveValue('15:00');
  await expect(page.getByLabel('Sábado', { exact: true })).not.toBeChecked();
  await expect(page.locator('.closure')).toHaveCount(2);
  await page.locator('.closure button').last().click();
  await page.getByText('Guardar configuración').click();
  await expect(page.getByText('Operación guardada.')).toBeVisible();
  expect(writes[1]?.closedDates).toHaveLength(1);
  await page.route('**/api/v1/store', (r) => r.fulfill({ json: store }));
  await page.goto('/');
  await page.getByText('Hoy cerrado por feriado').click();
  await expect(page.locator('.store-hours')).toContainText(
    '09:00–13:00 y 15:00–18:00',
  );
});

test('special date can be edited and removed independently of the weekly schedule', async ({
  page,
}) => {
  const regular = [{ open: '08:30', close: '20:30' }];
  const config = {
    name: 'Demo',
    hours: '',
    deliveryAreaText: 'Zona',
    address: '',
    whatsappNumber: '',
    deliveryConditions: '',
    weeklyHours: Array(7).fill(regular),
    version: 1,
    closedDates: ['2026-12-25'],
    specialHours: {},
  };
  await page.clock.setFixedTime(new Date('2026-12-18T15:00Z'));
  await page.route('**/api/v1/admin/store', (r) => {
    if (r.request().method() === 'PATCH')
      Object.assign(config, r.request().postDataJSON(), {
        version: config.version + 1,
      });
    return r.fulfill({ json: config });
  });
  await page.goto('/admin');
  const settings = page.getByRole('button', {
    name: 'Configuración',
    exact: true,
  });
  await settings.click();
  await page.getByText('Horario especial', { exact: true }).click();
  await expect(page.locator('.calendar button').nth(24)).toBeDisabled();
  await page.locator('.calendar button').nth(23).click();
  const end = page.locator('.special-editor input').last();
  await expect(end).toHaveValue('20:30');
  await end.fill('14:00');
  await fits(page);
  await page.getByText('Guardar configuración').click();
  await expect(page.getByText('Operación guardada.')).toBeVisible();
  expect(config.specialHours).toEqual({
    '2026-12-24': [{ open: '08:30', close: '14:00' }],
  });
  expect(config.weeklyHours).toEqual(Array(7).fill(regular));
  await page.reload();
  await settings.click();
  await expect(end).toHaveValue('14:00');
  await page
    .locator('.special-editor')
    .getByText('Quitar', { exact: true })
    .click();
  await page.getByText('Guardar configuración').click();
  await expect(page.getByText('Operación guardada.')).toBeVisible();
  expect(config.specialHours).toEqual({});
  expect(config.closedDates).toEqual(['2026-12-25']);
});
