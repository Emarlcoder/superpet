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
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
