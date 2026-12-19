import { expect, it } from 'vitest';
import { storeInput } from '../dist/domain/validation.js';
const store = {
  name: 'Local',
  whatsappNumber: '',
  address: '',
  hours: 'Anterior',
  deliveryAreaText: 'Zona',
  deliveryConditions: '',
  expectedVersion: 1,
};
const morning = { open: '09:00', close: '12:00' };
const week = (...slots) => [slots, [], [], [], [], [], []];
it('accepts legacy settings and split shifts with holiday dates', () => {
  expect(storeInput.parse(store)).toEqual(store);
  const updated = {
    ...store,
    hours: '',
    specialHours: { '2026-12-24': [morning] },
    weeklyHours: week(morning, { open: '14:00', close: '19:00' }),
    closedDates: ['2028-02-29'],
  };
  expect(storeInput.parse(updated)).toEqual(updated);
});
it('rejects invalid hours, overlapping shifts and invalid closures', () => {
  for (const input of [
    { specialHours: { '2026-02-29': [morning] } },
    { specialHours: { '2026-12-24': [] } },
    { specialHours: { '2026-12-24': [morning, morning] } },
    { specialHours: { '2026-12-24': [morning] }, closedDates: ['2026-12-24'] },
    { weeklyHours: [[]] },
    { weeklyHours: week({ ...morning, close: '25:00' }) },
    { weeklyHours: week({ ...morning, close: '08:00' }) },
    { weeklyHours: week(morning, morning) },
    { closedDates: ['2027-02-29'] },
    { closedDates: ['2028-01-01', '2028-01-01'] },
  ]) {
    expect(storeInput.safeParse({ ...store, ...input }).success).toBe(false);
  }
});
