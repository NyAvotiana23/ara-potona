import { IonLabel, IonSegment, IonSegmentButton, useIonToast } from '@ionic/react';
import { useState } from 'react';
import { reportError } from '@/shared/errors';
import { t, tp } from '@/shared/i18n';
import { invalidate, useQuery } from '@/shared/useQuery';
import {
  NO_FILTERS,
  quotesRepository,
  type QuoteFilters,
  type QuoteFrequency,
} from './quotesRepository';

type Unit = 'minutes' | 'hours';
type ChipState = 'only' | 'not' | undefined;

/** How often the quote changes, and which quotes may be shown. */
export function QuoteSettings() {
  const [toast] = useIonToast();
  const frequency = useQuery(() => quotesRepository().frequency(), []);
  const filters = useQuery(() => quotesRepository().filters(), []);
  const facets = useQuery(() => quotesRepository().facets(), []);
  const count = useQuery(async () => (await quotesRepository().list()).length, []);
  const [search, setSearch] = useState('');

  async function save(run: () => Promise<void>) {
    try {
      await run();
      invalidate(); // home quote and notifications follow
    } catch (error) {
      reportError(error);
      void toast({ message: t('error.save'), duration: 4000, color: 'danger' });
    }
  }

  const f = filters.data ?? NO_FILTERS;
  const setFilters = (next: QuoteFilters) => save(() => quotesRepository().setFilters(next));

  /** Tap cycle: neutral, then "only these", then "hide", then neutral. */
  function cycle(kind: 'themes' | 'authors', value: string) {
    const not = kind === 'themes' ? 'notThemes' : 'notAuthors';
    const only = f[kind].includes(value);
    const hidden = f[not].includes(value);
    void setFilters({
      ...f,
      [kind]: only ? f[kind].filter((v) => v !== value) : hidden ? f[kind] : [...f[kind], value],
      [not]: only ? [...f[not], value] : f[not].filter((v) => v !== value),
    });
  }

  const q = search.trim().toLowerCase();
  const visible = (list: [string, number][] = [], label: (v: string) => string) =>
    list.filter(([v]) => !q || label(v).toLowerCase().includes(q));
  const authorLabel = (a: string) => a || t('quotes.author.unknown');

  function chips(
    kind: 'themes' | 'authors',
    list: [string, number][],
    label: (v: string) => string,
  ) {
    const not = kind === 'themes' ? 'notThemes' : 'notAuthors';
    return (
      <div className="ap-chips ap-chips--wrap">
        {list.map(([value, n]) => {
          const state: ChipState = f[kind].includes(value)
            ? 'only'
            : f[not].includes(value)
              ? 'not'
              : undefined;
          const name = label(value);
          return (
            <button
              key={value}
              type="button"
              className="ap-chip ap-chip--filter"
              data-state={state}
              aria-pressed={state === 'only'}
              aria-label={
                state
                  ? t(state === 'only' ? 'quotes.filters.only' : 'quotes.filters.not', { name })
                  : name
              }
              onClick={() => cycle(kind, value)}
            >
              {name}
              <span className="ap-chip__count">{n}</span>
            </button>
          );
        })}
      </div>
    );
  }

  const freq = frequency.data;
  const filtered = Object.values(f).some((l) => l.length > 0);

  return (
    <div className="ap-quote-settings">
      <section>
        <h2 className="ap-group__label">{t('quotes.frequency')}</h2>
        {freq && (
          <FrequencyEditor
            value={freq}
            onChange={(next) => void save(() => quotesRepository().setFrequency(next))}
          />
        )}
        <p className="ap-packs__hint">{t('quotes.frequency.notif')}</p>
      </section>

      <section>
        <h2 className="ap-group__label">{t('quotes.filters')}</h2>
        <p className="ap-packs__hint">{t('quotes.filters.hint')}</p>
        <input
          type="search"
          className="ap-input"
          value={search}
          placeholder={t('quotes.filters.search')}
          aria-label={t('quotes.filters.search')}
          onChange={(e) => setSearch(e.target.value)}
        />
        <p className="ap-quote-settings__count" role="status">
          {count.data !== undefined && tp('quotes.filters.count', count.data)}
        </p>
        {filtered && (
          <button type="button" className="ap-link" onClick={() => void setFilters(NO_FILTERS)}>
            {t('quotes.filters.reset')}
          </button>
        )}
        <h3 className="ap-quote-settings__h">{t('quotes.filters.themes')}</h3>
        {chips(
          'themes',
          visible(facets.data?.themes, (v) => v),
          (v) => v,
        )}
        <h3 className="ap-quote-settings__h">{t('quotes.filters.authors')}</h3>
        {chips('authors', visible(facets.data?.authors, authorLabel), authorLabel)}
      </section>
    </div>
  );
}

function FrequencyEditor({
  value,
  onChange,
}: {
  value: QuoteFrequency;
  onChange: (f: QuoteFrequency) => void;
}) {
  const minutes = value.every === 'minutes' ? value.minutes : 60;
  const [unit, setUnit] = useState<Unit>(minutes % 60 === 0 ? 'hours' : 'minutes');
  const amount = unit === 'hours' ? minutes / 60 : minutes;

  return (
    <div className="ap-quote-settings__freq">
      <IonSegment
        value={value.every}
        onIonChange={(e) =>
          onChange(
            e.detail.value === 'day'
              ? { every: 'day', time: '08:00' }
              : { every: 'minutes', minutes: 60 },
          )
        }
      >
        <IonSegmentButton value="day">
          <IonLabel>{t('quotes.frequency.day')}</IonLabel>
        </IonSegmentButton>
        <IonSegmentButton value="minutes">
          <IonLabel>{t('quotes.frequency.interval')}</IonLabel>
        </IonSegmentButton>
      </IonSegment>
      {value.every === 'day' ? (
        <label className="ap-quote-settings__row">
          {t('quotes.frequency.at')}
          <input
            type="time"
            className="ap-input ap-input--time"
            value={value.time}
            onChange={(e) => e.target.value && onChange({ every: 'day', time: e.target.value })}
          />
        </label>
      ) : (
        <div className="ap-quote-settings__row">
          {t('quotes.frequency.every')}
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={unit === 'hours' ? 168 : 1440}
            className="ap-input ap-input--num"
            aria-label={t('quotes.frequency.count')}
            defaultValue={amount}
            key={`${unit}-${amount}`}
            onBlur={(e) => {
              const n = Math.round(Number(e.target.value));
              if (n >= 1 && n !== amount)
                onChange({ every: 'minutes', minutes: unit === 'hours' ? n * 60 : n });
            }}
          />
          <select
            className="ap-input ap-input--unit"
            value={unit}
            aria-label={t('quotes.frequency.every')}
            onChange={(e) => {
              const next = e.target.value as Unit;
              setUnit(next);
              onChange({ every: 'minutes', minutes: next === 'hours' ? amount * 60 : amount });
            }}
          >
            <option value="minutes">{t('quotes.unit.minutes')}</option>
            <option value="hours">{t('quotes.unit.hours')}</option>
          </select>
        </div>
      )}
    </div>
  );
}
