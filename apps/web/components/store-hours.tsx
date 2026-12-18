'use client';
import { useEffect, useState } from 'react';
import { api, type Store } from '../lib/api';

export const weekdays = [
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Domingo',
];
export function localDay() {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Montevideo',
  }).format(new Date());
}
export function dateLabel(date: string) {
  return new Date(date + 'T12:00:00Z').toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
export function StoreHours({ store }: { store: Store }) {
  const [today, setToday] = useState(localDay);
  useEffect(() => {
    const timer = setInterval(() => setToday(localDay()), 60000);
    return () => clearInterval(timer);
  }, []);
  const dates = (store.closedDates ?? []).filter((d) => d >= today).sort();
  const day = (new Date(today + 'T00:00:00Z').getUTCDay() + 6) % 7;
  const hours = store.weeklyHours?.map(
    (slots) =>
      slots.map((s) => s.open + '–' + s.close).join(' y ') || 'Cerrado',
  );
  if (!hours && !store.hours && !dates.length) return null;
  return (
    <details className="store-hours">
      <summary>
        {dates.includes(today)
          ? 'Hoy cerrado por feriado'
          : hours
            ? 'Hoy · ' + hours[day]
            : 'Horarios y feriados'}
      </summary>
      {hours
        ? hours.map((text, i) => (
            <p key={i}>
              <b>{weekdays[i]}</b> · {text}
            </p>
          ))
        : store.hours && <p>{store.hours}</p>}
      {dates.length > 0 && (
        <>
          <b>Feriados sin atención</b>
          {dates.map((d) => (
            <p key={d}>{dateLabel(d)}</p>
          ))}
        </>
      )}
    </details>
  );
}
export function FooterHours() {
  const [store, setStore] = useState<Store>();
  useEffect(() => {
    api<Store>('/store')
      .then(setStore)
      .catch(() => {});
  }, []);
  return store ? <StoreHours store={store} /> : null;
}
