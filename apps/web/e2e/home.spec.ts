import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('https://www.google.com/**', (r) =>
    r.fulfill({ body: 'Mapa' }),
  );
  await page.route('**/api/v1/products?*', (r) =>
    r.fulfill({ json: { items: [], nextCursor: null } }),
  );
  await page.goto('/');
  await expect(page.locator('.home-product')).toContainText(/120.*kg/);
});

test('pet shortcuts apply the right filter and the map loads on request', async ({
  page,
}) => {
  await expect(page.locator('iframe[src*="google.com/maps"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Ver mapa del local' }).click();
  await expect(
    page.getByTitle('Ubicación de SuperPet en El Pinar Sur'),
  ).toBeVisible();
  await page.locator('.pet-links').getByRole('link', { name: 'Gatos' }).click();
  await expect(
    page.getByRole('combobox', { name: 'Para', exact: true }),
  ).toHaveValue('cat');
});

test('category navigation closes on Escape and filters on selection', async ({
  page,
  isMobile,
}) => {
  const nav = page.getByRole('navigation', { name: 'Categorías de productos' });
  const toggle = nav.getByRole('button', { name: 'Menú' });
  const dogs = nav.getByRole('button', { name: 'Perros' });
  if (isMobile) {
    await expect(dogs).toBeHidden();
    await toggle.tap();
  }
  await dogs.focus();
  await dogs.press('Enter');
  await expect(dogs).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(dogs).toBeFocused();
  await expect(dogs).toHaveAttribute('aria-expanded', 'false');
  if (isMobile) {
    await page.keyboard.press('Escape');
    await expect(toggle).toBeFocused();
    await toggle.tap();
    await dogs.tap();
  } else await dogs.click();
  await nav.getByRole('link', { name: 'Todo para perros' }).click();
  await expect(
    page.getByRole('combobox', { name: 'Para', exact: true }),
  ).toHaveValue('dog');
  if (isMobile) await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});
test('header and homepage fit narrow and tablet layouts', async ({ page }) => {
  for (const width of [320, 360, 640, 768, 900, 920, 1280]) {
    await page.setViewportSize({ width, height: 780 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      String(width),
    ).toBe(width);
    if (width === 360)
      expect(
        await page
          .locator('header')
          .evaluate((el) => el.getBoundingClientRect().height),
      ).toBeLessThan(220);
  }
});
