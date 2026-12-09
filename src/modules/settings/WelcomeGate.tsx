import { IonSpinner } from '@ionic/react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Avatar } from '@/shared/Avatar';
import { reportError } from '@/shared/errors';
import { t } from '@/shared/i18n';
import { invalidate } from '@/shared/useQuery';
import { NAME_MAX, profileRepository } from './profile';

/** First launch (and first launch after this update): ask a name, show the avatar it gives. */
export function WelcomeGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<'loading' | 'ask' | 'ready'>('loading');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    profileRepository()
      .name()
      .then(
        (saved) => setState(saved ? 'ready' : 'ask'),
        (error: unknown) => {
          reportError(error);
          setState('ready'); // never lock someone out of their journal over a name
        },
      );
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    try {
      await profileRepository().setName(name);
      invalidate();
      setState('ready');
    } catch (error) {
      reportError(error);
      setBusy(false);
    }
  }

  if (state === 'ready') return children;
  if (state === 'loading') {
    return (
      <div className="ap-empty" aria-busy="true">
        <IonSpinner name="crescent" aria-label={t('loading')} />
      </div>
    );
  }
  return (
    <main className="ap-welcome">
      <form className="ap-welcome__form" onSubmit={(e) => void submit(e)}>
        <div className="ap-welcome__avatar">
          <Avatar seed={name} size={128} />
        </div>
        <h1 className="ap-welcome__title">{t('welcome.title')}</h1>
        <p className="ap-welcome__body">{t('welcome.body')}</p>
        <label className="ap-field">
          <span className="ap-field__label">{t('welcome.name')}</span>
          <input
            className="ap-input ap-welcome__input"
            value={name}
            maxLength={NAME_MAX}
            autoComplete="given-name"
            autoCapitalize="words"
            enterKeyHint="go"
            placeholder={t('welcome.placeholder')}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <p className="ap-welcome__hint">{t('welcome.hint')}</p>
        <button type="submit" className="ap-btn ap-btn--primary" disabled={!name.trim() || busy}>
          {t('welcome.start')}
        </button>
      </form>
    </main>
  );
}
