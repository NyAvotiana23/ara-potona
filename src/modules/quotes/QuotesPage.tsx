import { IonIcon, IonLabel, IonSegment, IonSegmentButton, useIonToast } from '@ionic/react';
import { Share } from '@capacitor/share';
import {
  cloudDownloadOutline,
  heart,
  heartOutline,
  optionsOutline,
  shareSocialOutline,
  trashOutline,
} from 'ionicons/icons';
import { useState } from 'react';
import { QuoteSettings } from './QuoteSettings';
import { EmptyState, PageLayout } from '@/shared/components';
import { reportError } from '@/shared/errors';
import { t, tp } from '@/shared/i18n';
import { invalidate, useQuery } from '@/shared/useQuery';
import { quoteAsText, quotesRepository, type QuoteItem } from './quotesRepository';

/** Favourite toggle + share, shared by the home card and the library. */
export function useQuoteActions() {
  const [toast] = useIonToast();
  return {
    async toggleFavorite(q: QuoteItem) {
      try {
        await quotesRepository().setFavorite(q.id, !q.isFavorite);
        invalidate();
      } catch (error) {
        reportError(error);
        void toast({ message: t('error.save'), duration: 4000, color: 'danger' });
      }
    },
    async share(q: QuoteItem) {
      const text = quoteAsText(q);
      try {
        if ((await Share.canShare()).value) {
          await Share.share({ text, dialogTitle: t('quotes.share') });
          return;
        }
        await navigator.clipboard.writeText(text);
        void toast({ message: t('quotes.copied'), duration: 2500 });
      } catch {
        // Share sheet dismissed: nothing to do.
      }
    },
  };
}

export function QuoteActions({ quote }: { quote: QuoteItem }) {
  const actions = useQuoteActions();
  return (
    <span className="ap-quote__actions">
      <button
        type="button"
        className="ap-iconbtn"
        aria-pressed={quote.isFavorite}
        aria-label={t(quote.isFavorite ? 'quotes.favorite.remove' : 'quotes.favorite.add')}
        onClick={() => void actions.toggleFavorite(quote)}
      >
        <IonIcon
          icon={quote.isFavorite ? heart : heartOutline}
          className={quote.isFavorite ? 'ap-fav-on' : undefined}
          aria-hidden
        />
      </button>
      <button
        type="button"
        className="ap-iconbtn"
        aria-label={t('quotes.share')}
        onClick={() => void actions.share(quote)}
      >
        <IonIcon icon={shareSocialOutline} aria-hidden />
      </button>
    </span>
  );
}

export function QuoteBody({ quote }: { quote: QuoteItem }) {
  return (
    <figure className="ap-quote__fig">
      <blockquote className="ap-quote__text">{quote.text}</blockquote>
      {(quote.author || quote.themes.length > 0) && (
        <figcaption className="ap-quote__author">
          {quote.author}
          {quote.author && quote.source && <cite>, {quote.source}</cite>}
          {quote.themes.length > 0 && (
            <span className="ap-quote__themes">
              {quote.themes.map((th) => (
                <span key={th} className="ap-quote__theme">
                  {th}
                </span>
              ))}
            </span>
          )}
        </figcaption>
      )}
    </figure>
  );
}

/** Optional packs (PRD 4.4.2): import a downloaded JSON file, list and remove them. */
function QuotePacks() {
  const [toast] = useIonToast();
  const { data = [] } = useQuery(() => quotesRepository().packs(), []);

  async function importFile(file: File | undefined) {
    if (!file) return;
    let data: unknown;
    try {
      data = JSON.parse(await file.text());
    } catch {
      return void toast({ message: t('quotes.packs.invalid'), duration: 4000, color: 'danger' });
    }
    try {
      const { count } = await quotesRepository().importPack(data);
      invalidate();
      void toast({ message: tp('quotes.packs.imported', count), duration: 2500 });
    } catch (error) {
      reportError(error);
      void toast({ message: t('quotes.packs.invalid'), duration: 4000, color: 'danger' });
    }
  }

  async function remove(pack: string) {
    try {
      await quotesRepository().removePack(pack);
      invalidate();
    } catch (error) {
      reportError(error);
      void toast({ message: t('error.save'), duration: 4000, color: 'danger' });
    }
  }

  return (
    <section className="ap-quotes ap-packs">
      <h2 className="ap-group__label">{t('quotes.packs')}</h2>
      <p className="ap-packs__hint">{t('quotes.packs.hint')}</p>
      {data.length > 0 && (
        <ul className="ap-packs__list">
          {data.map((p) => (
            <li key={p.pack}>
              <span>
                {p.pack} · {tp('quotes.packs.size', p.count)}
              </span>
              <button
                type="button"
                className="ap-iconbtn"
                aria-label={t('quotes.packs.remove', { name: p.pack })}
                onClick={() => void remove(p.pack)}
              >
                <IonIcon icon={trashOutline} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <label className="ap-btn ap-btn--tonal">
        <IonIcon icon={cloudDownloadOutline} aria-hidden />
        {t('quotes.packs.import')}
        <input
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            void importFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </label>
    </section>
  );
}

const PAGE = 100;

/** Every quote the filters allow, the favourites, or the quote settings (PRD 4.4.2). */
export function QuotesPage() {
  const [view, setView] = useState<'all' | 'favorites' | 'settings'>('all');
  const [shown, setShown] = useState(PAGE);
  const { data = [], loading } = useQuery(
    async () => (view === 'settings' ? [] : quotesRepository().list(view === 'favorites')),
    [view],
  );
  return (
    <PageLayout title={t('quotes.title')} back="/home">
      <IonSegment
        className="ap-quotes__seg"
        value={view}
        onIonChange={(e) => {
          setView(e.detail.value as typeof view);
          setShown(PAGE);
        }}
        aria-label={t('quotes.title')}
      >
        <IonSegmentButton value="all">
          <IonLabel>{t('quotes.all')}</IonLabel>
        </IonSegmentButton>
        <IonSegmentButton value="favorites">
          <IonLabel>{t('memories.view.favorites')}</IonLabel>
        </IonSegmentButton>
        <IonSegmentButton value="settings">
          <IonLabel>{t('quotes.settings')}</IonLabel>
        </IonSegmentButton>
      </IonSegment>
      {view === 'settings' ? (
        <>
          <QuoteSettings />
          <QuotePacks />
        </>
      ) : data.length === 0 && !loading ? (
        view === 'favorites' ? (
          <EmptyState
            icon={heartOutline}
            title={t('quotes.favorites.empty.title')}
            body={t('quotes.favorites.empty.body')}
          />
        ) : (
          <EmptyState
            icon={optionsOutline}
            title={t('quotes.empty.title')}
            body={t('quotes.empty.body')}
          />
        )
      ) : (
        <ul className="ap-quotes">
          {data.slice(0, shown).map((q) => (
            <li key={q.id} className="ap-quote">
              <QuoteBody quote={q} />
              <QuoteActions quote={q} />
            </li>
          ))}
          {data.length > shown && (
            <li className="ap-quotes__more">
              <button
                type="button"
                className="ap-btn ap-btn--tonal"
                onClick={() => setShown((n) => n + PAGE)}
              >
                {t('quotes.more')}
              </button>
            </li>
          )}
        </ul>
      )}
    </PageLayout>
  );
}
