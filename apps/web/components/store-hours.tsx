'use client';
import { localDay, openingStatus } from '../lib/opening-hours';
export { localDay } from '../lib/opening-hours';
import {
  createContext,
  useContext,
  useRef,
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
function schedule(store: Store, today: string) {
  const dates = (store.closedDates ?? []).filter((d) => d >= today).sort();
  const day = (new Date(today + 'T00:00:00Z').getUTCDay() + 6) % 7;
  const format = (slots: { open: string; close: string }[]) =>
    slots.map((s) => s.open + '–' + s.close).join(' y ') || 'Cerrado';
  const hours = store.weeklyHours?.map(format);
  const special = Object.entries(store.specialHours ?? {})
    .filter(([key]) => key >= today)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, slots]) => ({ date, text: format(slots) }));
  const todaySpecial = special.find((s) => s.date === today)?.text;
  if (hours && todaySpecial) hours[day] = todaySpecial;
  return { dates, day, hours, special, todaySpecial };
}

function HoursMenu({
  store,
  now,
  info,
}: {
  store: Store;
  now: Date;
  info: NonNullable<ReturnType<typeof openingStatus>>;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  const today = localDay(now);
  const { dates, day, hours, special, todaySpecial } = schedule(store, today);
  useEffect(() => {
    const element = menu.current!;
    function closeOutside(event: Event) {
      if (element.open && !element.contains(event.target as Node))
        element.open = false;
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape' && element.open) {
        element.open = false;
        element.querySelector('summary')?.focus();
      }
    }
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
      document.removeEventListener('keydown', escape);
    };
  }, []);
  return (
    <details ref={menu} className="hours-menu">
      <summary className="store-announcement" title="Horarios y feriados">
        <span role="status">
          <strong className={info.open ? 'is-open' : 'is-closed'}>
            {info.status}
          </strong>{' '}
          · {info.detail}
        </span>
      </summary>
      <section
        className="hours-panel"
        aria-label="Horarios y feriados"
        tabIndex={0}
      >
        <h2>Horarios del local</h2>
        {hours ? (
          <dl>
            {hours.map((text, i) => (
              <div key={i} aria-current={i === day ? 'date' : undefined}>
                <dt>
                  {weekdays[i]}
                  {i === day && (
                    <small>{todaySpecial ? 'Hoy · Especial' : 'Hoy'}</small>
                  )}
                </dt>
                <dd>
                  {i === day && dates.includes(today)
                    ? 'Cerrado por feriado'
                    : text}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p>{store.hours || 'Sin horario semanal publicado.'}</p>
        )}
        {!!special.length && (
          <>
            <h3>Horarios especiales</h3>
            <ul className="special-times">
              {special.map(({ date, text }) => (
                <li key={date}>
                  <time dateTime={date}>{dateLabel(date)}</time>
                  <b>{text}</b>
                </li>
              ))}
            </ul>
          </>
        )}
        <h3>Feriados y cierres</h3>
        {dates.length ? (
          <ul>
            {dates.map((d) => (
              <li key={d}>
                <time dateTime={d}>{dateLabel(d)}</time>
                <b>Cerrado</b>
              </li>
            ))}
          </ul>
        ) : (
          <p>No hay próximos cierres programados.</p>
        )}
      </section>
    </details>
  );
}
export function StoreHours({ store }: { store: Store }) {
  const [today, setToday] = useState(localDay);
  useEffect(() => {
    const timer = setInterval(() => setToday(localDay()), 60000);
    return () => clearInterval(timer);
  }, []);
  const { dates, day, hours, special, todaySpecial } = schedule(store, today);
  if (!hours && !store.hours && !dates.length && !special.length) return null;
  return (
    <details className="store-hours">
      <summary>
        {dates.includes(today)
          ? 'Hoy cerrado por feriado'
          : todaySpecial
            ? 'Hoy · Horario especial · ' + todaySpecial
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
      {!!special.length && (
        <>
          <b>Horarios especiales</b>
          {special.map(({ date, text }) => (
            <p key={date}>
              {dateLabel(date)} · {text}
            </p>
          ))}
        </>
      )}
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
  if (store && info) return <HoursMenu store={store} now={now} info={info} />;
  return (
    <div className="store-announcement" role="status">
      Retiro en el local · Envíos a coordinar · Ciudad de la Costa
    </div>
  );
}
