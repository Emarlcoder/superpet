'use client';
import { localDay, openingStatus } from '../lib/opening-hours';
export { localDay } from '../lib/opening-hours';
import {
  createContext,
  useContext,
  type ReactNode,
  useEffect,
  useState,
} from 'react';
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

const StoreContext = createContext<Store | undefined>(undefined);
export function StoreProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<Store>();
  useEffect(() => {
    let active = true;
    let loading = false;
    async function refresh() {
      if (document.hidden || loading) return;
      loading = true;
      try {
        const data = await api<Store>('/store');
        if (active) setStore(data);
      } catch {
        if (active) setStore(undefined);
      } finally {
        loading = false;
      }
    }
    void refresh();
    const timer = setInterval(refresh, 300000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return (
    <StoreContext.Provider value={store}>{children}</StoreContext.Provider>
  );
}
export function FooterHours() {
  const store = useContext(StoreContext);
  return store ? <StoreHours store={store} /> : null;
}
export function StoreAnnouncement() {
  const store = useContext(StoreContext);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function tick() {
      clearTimeout(timer);
      const current = new Date();
      setNow(current);
      timer = setTimeout(tick, 60000 - (current.getTime() % 60000));
    }
    tick();
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  const info = store && openingStatus(store, now);
  return (
    <div className="store-announcement" role="status">
      {info ? (
        <>
          <strong className={info.open ? 'is-open' : 'is-closed'}>
            {info.status}
          </strong>{' '}
          · {info.detail}
        </>
      ) : (
        'Retiro en el local · Envíos a coordinar · Ciudad de la Costa'
      )}
    </div>
  );
}
