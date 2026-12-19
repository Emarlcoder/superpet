import { useState } from 'react';
import type { Store } from '../../lib/api';
import { weekdays, localDay, dateLabel } from '../store-hours';

type Slots = NonNullable<Store['weeklyHours']>[number];
function timeAfter(value: string) {
  if (!value || value === '23:59') return '';
  const d = new Date('2000-01-01T' + value + ':00Z');
  return new Date(d.getTime() + 60000).toISOString().slice(11, 16);
}
function Shifts({
  slots,
  label,
  onChange,
}: {
  slots: Slots;
  label: string;
  onChange: (next: Slots) => void;
}) {
  return (
    <>
      {slots.map((slot, j) => {
        const previous = slots[j - 1]?.close;
        const invalid =
          (slot.open && slot.close && slot.close <= slot.open) ||
          (previous && slot.open && previous >= slot.open);
        return (
          <div key={j}>
            <div className="shift">
              {(['open', 'close'] as const).map((field) => {
                const title = field === 'open' ? 'Desde' : 'Hasta';
                return (
                  <label key={field}>
                    {title}
                    <input
                      type="time"
                      required
                      aria-label={title + ' ' + label + ' turno ' + (j + 1)}
                      ref={(input) => {
                        input?.setCustomValidity(
                          invalid ? 'Revisá el orden de los horarios.' : '',
                        );
                      }}
                      value={slot[field]}
                      max={
                        field === 'open'
                          ? '23:58'
                          : j === 0 && slots.length === 2
                            ? '23:57'
                            : undefined
                      }
                      min={timeAfter(
                        field === 'close' ? slot.open : (previous ?? ''),
                      )}
                      onChange={(e) =>
                        onChange(
                          slots.map((s, k) =>
                            k === j ? { ...s, [field]: e.target.value } : s,
                          ),
                        )
                      }
                    />
                  </label>
                );
              })}
            </div>
            {invalid && (
              <p role="alert" className="error">
                Cada turno debe terminar después de abrir y no superponerse con
                el anterior.
              </p>
            )}
          </div>
        );
      })}
      {!!slots.length && (
        <button
          type="button"
          className="shift-action"
          disabled={slots.length === 1 && (slots[0]?.close ?? '') > '23:57'}
          onClick={() =>
            onChange(
              slots.length === 1
                ? [...slots, { open: '', close: '' }]
                : slots.slice(0, 1),
            )
          }
        >
          {slots.length === 1 ? '+ Agregar turno' : 'Quitar segundo turno'}
        </button>
      )}
    </>
  );
}
export function ScheduleEditor({
  store,
  change,
}: {
  store: Store;
  change: (s: Store) => void;
}) {
  const today = localDay();
  const [month, setMonth] = useState(
    () => new Date(today.slice(0, 7) + '-01T00:00:00Z'),
  );
  const year = month.getUTCFullYear(),
    index = month.getUTCMonth();
  const count = new Date(Date.UTC(year, index + 1, 0)).getUTCDate();
  const dates = store.closedDates ?? [];
  const [specialMode, setSpecialMode] = useState(false);
  const special = store.specialHours ?? {};
  const upcoming = Object.keys(special)
    .filter((d) => d >= today)
    .sort();
  function setSpecial(date: string, slots?: Slots) {
    const next = { ...special };
    if (slots) next[date] = slots;
    else delete next[date];
    change({ ...store, specialHours: next });
  }
  function selectDate(date: string) {
    if (special[date]) {
      document
        .getElementById('special-' + date)
        ?.querySelector('input')
        ?.focus();
      return;
    }
    if (!specialMode) {
      toggle(date);
      return;
    }
    if (dates.includes(date)) return;
    const usual = week[(new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7];
    setSpecial(date, usual?.length ? usual : [{ open: '', close: '' }]);
    requestAnimationFrame(() =>
      document
        .getElementById('special-' + date)
        ?.querySelector('input')
        ?.focus(),
    );
  }
  const week = store.weeklyHours ?? weekdays.map(() => []);
  function update(i: number, slots: Slots) {
    change({
      ...store,
      weeklyHours: week.map((day, j) => (i === j ? slots : day)),
    });
  }
  function toggle(date: string) {
    change({
      ...store,
      closedDates: dates.includes(date)
        ? dates.filter((d) => d !== date)
        : [...dates, date].sort(),
    });
  }
  return (
    <div className="schedule">
      <section>
        <h2>Horarios semanales</h2>
        <p>
          Hora de Uruguay. Activá los días de atención y agregá un segundo turno
          si cerrás al mediodía.
        </p>
        {!store.weeklyHours && (
          <p className="notice">
            {store.hours
              ? 'Horario actual: ' +
                store.hours +
                '. Se reemplazará cuando guardes la semana.'
              : 'Todavía no hay un horario publicado.'}
          </p>
        )}
        {week.map((slots, i) => (
          <div className="workday" key={i}>
            <div className="workday-head">
              <label>
                <input
                  type="checkbox"
                  checked={!!slots.length}
                  onChange={(e) =>
                    update(i, e.target.checked ? [{ open: '', close: '' }] : [])
                  }
                />
                {weekdays[i]}
              </label>
              {!slots.length && (
                <span>{store.weeklyHours ? 'Cerrado' : 'Sin definir'}</span>
              )}
              {i === 0 && !!slots.length && (
                <button
                  type="button"
                  className="secondary"
                  disabled={!slots.every((s) => s.open && s.close)}
                  onClick={() => {
                    if (
                      week.slice(1, 5).some((day) => day.length) &&
                      !confirm(
                        '¿Reemplazar los horarios de martes a viernes por los del lunes?',
                      )
                    )
                      return;
                    change({
                      ...store,
                      weeklyHours: week.map((day, j) => (j < 5 ? slots : day)),
                    });
                  }}
                >
                  Copiar a martes–viernes
                </button>
              )}
            </div>
            <Shifts
              slots={slots}
              label={weekdays[i]!}
              onChange={(next) => update(i, next)}
            />
          </div>
        ))}
        {store.weeklyHours && (
          <button
            type="button"
            className="secondary"
            onClick={() => {
              if (confirm('¿Dejar de publicar el horario semanal?'))
                change({ ...store, weeklyHours: undefined });
            }}
          >
            Quitar horario semanal
          </button>
        )}
      </section>
      <section>
        <h2>Feriados y horarios especiales</h2>
        <div className="date-mode">
          <button
            type="button"
            aria-pressed={!specialMode}
            onClick={() => setSpecialMode(false)}
          >
            Cierre total
          </button>
          <button
            type="button"
            aria-pressed={specialMode}
            onClick={() => setSpecialMode(true)}
          >
            Horario especial
          </button>
        </div>
        <p>
          {specialMode
            ? 'Elegí una fecha y ajustá los turnos debajo del calendario. Si está cerrada, quitá primero el cierre.'
            : 'Marcá los días sin atención. Volvé a pulsar para quitar un cierre.'}
        </p>
        <div className="month">
          <button
            type="button"
            className="secondary"
            aria-label="Mes anterior"
            onClick={() => setMonth(new Date(Date.UTC(year, index - 1, 1)))}
          >
            ‹
          </button>
          <strong aria-live="polite">
            {month.toLocaleDateString('es-UY', {
              month: 'long',
              year: 'numeric',
              timeZone: 'UTC',
            })}
          </strong>
          <button
            type="button"
            className="secondary"
            aria-label="Mes siguiente"
            onClick={() => setMonth(new Date(Date.UTC(year, index + 1, 1)))}
          >
            ›
          </button>
        </div>
        <div className="calendar">
          {weekdays.map((name) => (
            <b key={name}>{name.slice(0, 2)}</b>
          ))}
          {Array.from({ length: count }, (_, i) => {
            const date =
              month.toISOString().slice(0, 8) + String(i + 1).padStart(2, '0');
            return (
              <button
                type="button"
                key={date}
                style={
                  i === 0
                    ? { gridColumnStart: ((month.getUTCDay() + 6) % 7) + 1 }
                    : undefined
                }
                disabled={
                  (date < today && !dates.includes(date)) ||
                  (specialMode && dates.includes(date))
                }
                aria-current={today === date ? 'date' : undefined}
                className={special[date] ? 'special-date' : undefined}
                aria-pressed={dates.includes(date) || !!special[date]}
                aria-label={
                  dateLabel(date) +
                  (special[date]
                    ? ', horario especial'
                    : dates.includes(date)
                      ? ', cerrado'
                      : '')
                }
                onClick={() => selectDate(date)}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
        <h3>Horarios especiales</h3>
        {!upcoming.length && <p>No hay horarios especiales programados.</p>}
        {upcoming.map((date) => (
          <div className="special-editor" key={date} id={'special-' + date}>
            <div className="workday-head">
              <b>{dateLabel(date)}</b>
              <button
                type="button"
                className="shift-action"
                aria-label={'Quitar horario especial del ' + dateLabel(date)}
                onClick={() => setSpecial(date)}
              >
                Quitar
              </button>
            </div>
            <Shifts
              label={dateLabel(date)}
              slots={special[date]!}
              onChange={(next) => setSpecial(date, next)}
            />
          </div>
        ))}
        <h3>Cierres programados</h3>
        {!dates.some((d) => d >= today) && <p>No hay próximos cierres.</p>}
        {dates
          .filter((d) => d >= today)
          .map((d) => (
            <div key={d} className="closure">
              {dateLabel(d)}
              <button
                type="button"
                aria-label={'Quitar ' + dateLabel(d)}
                onClick={() => toggle(d)}
              >
                Quitar
              </button>
            </div>
          ))}
      </section>
    </div>
  );
}
