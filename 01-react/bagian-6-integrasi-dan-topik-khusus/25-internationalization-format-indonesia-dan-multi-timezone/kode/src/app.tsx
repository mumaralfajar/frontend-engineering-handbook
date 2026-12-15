// File: src/app.tsx
import { useEffect, useState } from 'react';
import {
  formatMessage,
  formatPlural,
  getLocaleDirection,
  loadNamespace,
  type DictionaryMap,
  type SupportedLocale,
} from './i18n/dictionaries.ts';
import {
  formatIdrFromRupiah,
  formatOutletDateTime,
  type IndonesianTimeZone,
} from './i18n/format-indonesia.ts';

const SAMPLE_UTC = '2026-12-16T02:30:00.000Z';

export function App() {
  const [locale, setLocale] = useState<SupportedLocale>('id');
  const [timeZone, setTimeZone] = useState<IndonesianTimeZone>('Asia/Jakarta');
  const [waitingCount, setWaitingCount] = useState<number>(1);
  const [dict, setDict] = useState<DictionaryMap>({});

  useEffect(() => {
    let cancelled = false;
    void Promise.all([loadNamespace(locale, 'common'), loadNamespace(locale, 'booking')]).then(
      ([commonDict, bookingDict]) => {
        if (!cancelled) {
          setDict({ ...commonDict, ...bookingDict });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [locale]);

  const dir = getLocaleDirection(locale);

  return (
    <main className="shell" dir={dir} lang={locale}>
      <section className="panel">
        <h1 data-testid="page-title">{formatMessage(dict, 'title')}</h1>
        <div className="row">
          <button
            type="button"
            onClick={() => setLocale((prev) => (prev === 'id' ? 'en' : 'id'))}
          >
            Ganti Bahasa ({locale.toUpperCase()})
          </button>

          <label htmlFor="tz-select">{formatMessage(dict, 'timezoneLabel')}:</label>
          <select
            id="tz-select"
            value={timeZone}
            onChange={(e) => setTimeZone(e.target.value as IndonesianTimeZone)}
          >
            <option value="Asia/Jakarta">WIB (Jakarta)</option>
            <option value="Asia/Makassar">WITA (Makassar)</option>
            <option value="Asia/Jayapura">WIT (Jayapura)</option>
          </select>

          <button type="button" onClick={() => setWaitingCount((c) => (c === 1 ? 3 : 1))}>
            Ubah Antrean ({waitingCount})
          </button>
        </div>
      </section>

      <section className="panel">
        <div className="grid">
          <article className="card">
            <strong>{formatMessage(dict, 'slotTimeLabel')}</strong>
            <p data-testid="formatted-time">{formatOutletDateTime(SAMPLE_UTC, timeZone, locale)}</p>
          </article>
          <article className="card">
            <strong>{formatMessage(dict, 'feeLabel')}</strong>
            <p data-testid="formatted-idr">{formatIdrFromRupiah(150000)}</p>
          </article>
          <article className="card">
            <strong>{formatMessage(dict, 'confirmedBadge')}</strong>
            <p data-testid="plural-summary">{formatPlural(dict, 'queueSummary', waitingCount, locale)}</p>
          </article>
        </div>
      </section>
    </main>
  );
}
