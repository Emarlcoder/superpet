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
    weeklyHours: week(morning, { open: '14:00', close: '19:00' }),
    closedDates: ['2028-02-29'],
  };
  expect(storeInput.parse(updated)).toEqual(updated);
});
it('rejects invalid hours, overlapping shifts and invalid closures', () => {
  for (const input of [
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
