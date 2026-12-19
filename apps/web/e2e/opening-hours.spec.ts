import { test, expect } from '@playwright/test';
import { openingStatus } from '../lib/opening-hours';
import type { Store } from '../lib/api';

const morning = { open: '09:00', close: '12:00' };
const afternoon = { open: '14:00', close: '18:00' };
const store: Store = {
  name: 'Demo',
  whatsappNumber: '',
  address: '',
  hours: '',
  deliveryAreaText: '',
  deliveryConditions: '',
  version: 1,
  operationEpoch: 'test',
  weeklyHours: [
    [morning, afternoon],
    [morning],
    [morning],
    [morning],
    [morning],
    [],
    [],
  ],
  closedDates: ['2026-12-25', '2026-12-28'],
};

test('local time, split shifts, consecutive holidays and missing hours', () => {
  const status = (iso: string, data = store) =>
    openingStatus(data, new Date(iso));
  expect(status('2026-12-21T11:59Z')?.detail).toBe('Abre hoy a las 09:00');
  expect(status('2026-12-21T12:00Z')?.open).toBe(true);
  expect(status('2026-12-21T15:00Z')?.detail).toBe('Abre hoy a las 14:00');
  expect(status('2026-12-21T17:00Z')?.detail).toBe('Hasta las 18:00');
  expect(status('2026-12-22T02:00Z')?.detail).toBe('Abre mañana a las 09:00');
  expect(status('2026-12-24T15:00Z')?.detail).toContain(
    'martes 29 de diciembre',
  );
  expect(status('2026-12-25T13:00Z')?.status).toBe('Cerrado por feriado');
  expect(
    status('2026-12-21T13:00Z', { ...store, weeklyHours: undefined }),
  ).toBeNull();
  expect(
    status('2026-12-21T13:00Z', { ...store, weeklyHours: Array(7).fill([]) })
      ?.detail,
  ).toBe('Sin próxima apertura publicada');
});
test('homepage updates at closing time and skips holidays without reloading', async ({
  page,
}) => {
  await page.route('**/api/v1/store', (r) => r.fulfill({ json: store }));
  await page.clock.install({ time: new Date('2026-12-24T14:59:30Z') });
  await page.goto('/');
  const banner = page.locator('.store-announcement');
  await expect(banner).toHaveText('Local abierto · Hasta las 12:00');
  await page.clock.fastForward(31000);
  await expect(banner).toHaveText(
    /Local cerrado · Abre el martes 29 de diciembre a las 09:00/,
  );
  await page.clock.fastForward(86400000);
  await expect(banner).toContainText('Cerrado por feriado');
  await banner.click();
  await expect(page.locator('.hours-panel [aria-current] dd')).toHaveText(
    'Cerrado por feriado',
  );
  await banner.click();
  await expect(page.locator('.hours-panel')).toBeHidden();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test('weekly menu shows shifts and upcoming closures, closes with Escape or outside click', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-12-21T13:00Z'));
  await page.route('**/api/v1/store', (r) =>
    r.fulfill({
      json: {
        ...store,
        closedDates: ['2026-12-28', '2026-12-19', '2026-12-25'],
      },
    }),
  );
  await page.goto('/');
  const toggle = page.locator('.hours-menu summary');
  const panel = page.locator('.hours-panel');
  await toggle.press('Enter');
  await expect(panel.locator('dt')).toHaveCount(7);
  await expect(panel.locator('[aria-current]')).toContainText(
    '09:00–12:00 y 14:00–18:00',
  );
  await expect(panel.locator('time')).toHaveText([
    '25 de diciembre de 2026',
    '28 de diciembre de 2026',
  ]);
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(toggle).toBeFocused();
  await toggle.click();
  await expect(panel).toBeVisible();
  await page.mouse.click(2, 90);
  await expect(panel).toBeHidden();
});

test('special hours replace the day only and can open an otherwise closed Sunday', async ({
  page,
}) => {
  const config = {
    ...store,
    specialHours: {
      '2026-12-24': [{ open: '10:00', close: '11:00' }],
      '2026-12-27': [morning, afternoon],
    },
  };
  const at = (iso: string) => openingStatus(config, new Date(iso));
  expect(at('2026-12-24T12:30Z')?.detail).toBe('Abre hoy a las 10:00');
  expect(at('2026-12-24T14:00Z')?.detail).toContain('domingo 27');
  expect(at('2026-12-27T15:00Z')?.detail).toBe('Abre hoy a las 14:00');
  expect(at('2026-12-31T12:00Z')?.detail).toBe('Hasta las 12:00');
  await page.clock.setFixedTime(new Date('2026-12-24T13:00Z'));
  await page.route('**/api/v1/store', (r) => r.fulfill({ json: config }));
  await page.goto('/');
  await page.getByText('Local abierto').click();
  await expect(page.locator('.hours-panel [aria-current] dd')).toHaveText(
    '10:00–11:00',
  );
  await expect(page.locator('.special-times li')).toHaveCount(2);
  await expect(page.locator('.store-hours summary')).toContainText(
    'Horario especial',
  );
});
