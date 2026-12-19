import type { Store } from './api';

const zone = 'America/Montevideo';
const dayFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: zone });
const clock = new Intl.DateTimeFormat('es-UY', {
  timeZone: zone,
  hourCycle: 'h23',
  hour: '2-digit',
  minute: '2-digit',
});
const nextDate = new Intl.DateTimeFormat('es-UY', {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

export function localDay(now = new Date()) {
  return dayFormat.format(now);
}

export function openingStatus(store: Store, now: Date) {
  const today = localDay(now);
  const time = clock.format(now);
  const closed = new Set(store.closedDates);
  const week = store.weeklyHours;
  const holiday = closed.has(today);
  const special = store.specialHours ?? {};
  const nextSpecial = Object.keys(special)
    .filter((d) => d >= today)
    .sort();
  if (!week && !holiday && !special[today]) return null;
  const status = holiday ? 'Cerrado por feriado' : 'Local cerrado';
  const date = new Date(today + 'T00:00:00Z');
  const regular = week?.some((slots) => slots.length);
  const limit = regular ? 7 * (closed.size + 1) : nextSpecial.length;
  for (let i = 0; i <= limit; i++) {
    if (!regular) {
      const key = nextSpecial[i];
      if (!key) break;
      date.setTime(Date.parse(key + 'T00:00:00Z'));
    }
    const offset = regular
      ? i
      : (date.getTime() - Date.parse(today + 'T00:00:00Z')) / 86400000;
    const key = date.toISOString().slice(0, 10);
    if (!closed.has(key)) {
      const slots = special[key] ?? week?.[(date.getUTCDay() + 6) % 7] ?? [];
      for (const slot of slots) {
        if (offset === 0 && time >= slot.close) continue;
        if (offset === 0 && time >= slot.open) {
          return {
            open: true,
            status: 'Local abierto',
            detail: 'Hasta las ' + slot.close,
          };
        }
        const when =
          offset === 0
            ? 'hoy'
            : offset === 1
              ? 'mañana'
              : 'el ' + nextDate.format(date).replace(',', '');
        return {
          open: false,
          status,
          detail: 'Abre ' + when + ' a las ' + slot.open,
        };
      }
    }
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return { open: false, status, detail: 'Sin próxima apertura publicada' };
}
