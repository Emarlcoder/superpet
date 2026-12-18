import { test, expect } from '@playwright/test';
const food = {
  id: 'food',
  slug: 'pollo',
  name: 'Pollo húmedo',
  species: ['dog'],
  categoryId: 'food',
  images: [1, 2].map((n) => ({
    id: String(n),
    alt: 'Pollo ' + n,
    variants: [{ key: 'photo.png', width: 320, height: 320 }],
  })),
  skus: [
    {
      id: 'kg',
      label: 'Suelto',
      saleUnit: 'kg',
      priceMinor: '15000',
      maxSelectable: 3,
    },
  ],
};
const other = { ...food, id: 'other', slug: 'arroz', name: 'Arroz' };
test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/catalog/filters', (r) =>
    r.fulfill({
      json: {
        categories: [{ id: 'food', name: 'Alimentos' }],
        brands: [{ id: 'brand', name: 'Prueba', categoryIds: ['food'] }],
      },
    }),
  );
  await page.route('**/api/v1/media/photo.png', (r) =>
    r.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320"><circle cx="160" cy="160" r="130" fill="teal"/></svg>',
    }),
  );
  await page.route('**/api/v1/products?*', (r) => {
    const p = new URL(r.request().url()).searchParams;
    if (p.get('q') === 'nada')
      return r.fulfill({ json: { items: [], total: 0, nextCursor: null } });
    const all = p.has('category') || p.has('q') || p.has('loose');
    return r.fulfill({
      json: {
        items: all ? [food, other] : p.has('cursor') ? [other] : [food],
        total: 2,
        nextCursor: all || p.has('cursor') ? null : 'second',
      },
    });
  });
  await page.route('**/api/v1/products/pollo', (r) =>
    r.fulfill({ json: food }),
  );
  await page.route('**/api/v1/products/arroz', (r) =>
    r.fulfill({ json: other }),
  );
});
test('filters survive reload, show totals, clear and recover from no matches', async ({
  page,
  isMobile,
}) => {
  await page.goto('/productos');
  if (isMobile) await page.getByRole('button', { name: 'Más filtros' }).click();
  await page
    .getByRole('combobox', { name: 'Categoría', exact: true })
    .selectOption('food');
  await page
    .getByRole('combobox', { name: 'Marca', exact: true })
    .selectOption('brand');
  await page.getByRole('checkbox', { name: 'Por kilo' }).check();
  const query = page.waitForRequest(
    (r) => r.url().includes('available=1') && r.url().includes('loose=1'),
  );
  await page.getByLabel('Solo con stock').check();
  expect((await query).url()).toContain('brand=brand');
  await expect(
    page.getByRole('status').filter({ hasText: '2 productos' }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Quitar Prueba' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Quitar Por kilo' }).click();
  await expect(page).not.toHaveURL(/loose=/);
  await page.locator('.discovery input[type=search]').fill('nada');
  await expect(page.getByText('No hay productos para mostrar')).toBeVisible();
  await page.getByText('Limpiar filtros').click();
  await expect(page).toHaveURL(/\/productos$/);
  await expect(page.locator('.product-card')).toHaveCount(1);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test('suggestions, gallery zoom, related products and cart', async ({
  page,
}) => {
  await page.goto('/productos');
  await page.locator('#header-query').fill('pollo');
  await page.locator('.suggestions a').first().click();
  await page.getByRole('button', { name: 'Foto 2' }).click();
  await page.getByRole('button', { name: 'Ampliar foto' }).click();
  await expect(page.getByRole('dialog').getByAltText('Pollo 2')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.locator('.home-product')).toHaveCount(1);
  await expect(page.locator('.home-product')).toContainText('Arroz');
  await page.getByText('Agregar al carrito').click();
  await expect(
    page.getByText('Agregado a tu carrito.', { exact: false }),
  ).toBeVisible();
});
test('return restores additional pages and chosen species', async ({
  page,
}) => {
  await page.goto('/productos?species=dog');
  await page.getByText('Ver más productos').click();
  await expect(page.locator('.product-card')).toHaveCount(2);
  await page.locator('.product-card').last().click();
  await page.getByText('Volver al catálogo').click();
  await expect(page).toHaveURL(/species=dog/);
  await expect(page.locator('.product-card')).toHaveCount(2);
});
