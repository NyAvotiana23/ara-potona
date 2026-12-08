import { App } from '@capacitor/app';
import { IonIcon, IonSpinner } from '@ionic/react';
import { fingerPrintOutline, lockClosedOutline } from 'ionicons/icons';
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { authenticateBiometry, isBiometryAvailable } from '@/infrastructure/native';
import { reportError } from '@/shared/errors';
import { t } from '@/shared/i18n';
import { lock, refusal } from './lock';
import { PIN_PATTERN, type LockConfig } from './lockService';
import { PinField } from './PinField';

/**
 * Covers the app while locked. At launch the app is not rendered at all; after that the lock is a
 * modal dialog on top, so a half-written memory survives (PRD 3.3).
 */
export function LockGate({ children }: { children: ReactNode }) {
  const [locked, setLocked] = useState<boolean | null>(null);
  const [opened, setOpened] = useState(false);

  const unlock = useCallback(() => {
    setLocked(false);
    setOpened(true);
  }, []);

  useEffect(() => {
    // An unreadable store keeps the app locked: never fail open.
    lock.load().then(
      (config) => (config ? setLocked(true) : unlock()),
      (error: unknown) => {
        reportError(error);
        setLocked(true);
      },
    );

    let away: { at: number; config: LockConfig } | null = null;
    const paused = App.addListener('pause', () => {
      void lock.load().then((config) => {
        if (!config) away = null;
        else if (config.autoLock === 0) setLocked(true);
        else away = { at: Date.now(), config };
      }, reportError);
    });
    const resumed = App.addListener('resume', () => {
      if (away && Date.now() - away.at >= away.config.autoLock * 1000) setLocked(true);
      away = null;
    });
    return () => {
      void paused.then((h) => h.remove());
      void resumed.then((h) => h.remove());
    };
  }, [unlock]);

  if (locked === null) {
    return (
      <div className="ap-empty" aria-busy="true">
        <IonSpinner name="crescent" aria-label={t('loading')} />
      </div>
    );
  }
  return (
    <>
      {opened && children}
      {locked && <LockScreen onUnlock={unlock} />}
    </>
  );
}

function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [key, setKey] = useState('');
  const [forgot, setForgot] = useState(false);
  const [newKey, setNewKey] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [biometry, setBiometry] = useState(false);

  const withBiometry = useCallback(async () => {
    if (await authenticateBiometry(t('lock.biometry.reason'), t('lock.usePin'))) {
      await lock.resetAttempts();
      onUnlock();
    }
  }, [onUnlock]);

  useEffect(() => {
    // The top layer makes everything behind inert, Ionic overlays included.
    if (!dialog.current?.open) dialog.current?.showModal();
    let prompted = false;
    // Only prompt once the app is on screen: immediate auto-lock mounts this in the background.
    const prompt = async () => {
      if (prompted || document.visibilityState !== 'visible') return;
      if (!(await lock.load())?.biometry || !(await isBiometryAvailable())) return;
      setBiometry(true);
      if (prompted) return;
      prompted = true;
      await withBiometry();
    };
    const onVisible = () => void prompt().catch(reportError);
    document.addEventListener('visibilitychange', onVisible);
    onVisible();
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [withBiometry]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (forgot && !PIN_PATTERN.test(pin)) return setError(t('lock.pin.rule'));
    if (forgot && pin !== confirm) return setError(t('lock.pin.mismatch'));
    setBusy(true);
    setError('');
    try {
      if (forgot) {
        const result = await lock.recover(key, pin);
        if (result.ok) setNewKey(result.recoveryKey!);
        else setError(refusal(result, t('lock.recovery.wrong')));
      } else {
        const result = await lock.verify(pin);
        if (result.ok) onUnlock();
        else {
          setError(refusal(result));
          setPin('');
        }
      }
    } catch (cause) {
      reportError(cause);
      setError(t('error.body'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      className="ap-lock"
      aria-label={t('lock.title')}
      onCancel={(e) => e.preventDefault()}
      onClose={() => dialog.current?.showModal()}
    >
      <IonIcon className="ap-empty__icon" icon={lockClosedOutline} aria-hidden />
      {newKey ? (
        <>
          <h2>{t('lock.recovery.title')}</h2>
          <p>{t('lock.recovery.body')}</p>
          <output className="ap-lock__key">{newKey}</output>
          <button type="button" className="ap-btn ap-btn--primary" onClick={onUnlock}>
            {t('lock.recovery.done')}
          </button>
        </>
      ) : (
        <form className="ap-lock__form" onSubmit={(e) => void submit(e)}>
          <h2>{t(forgot ? 'lock.forgot.title' : 'lock.title')}</h2>
          {forgot && (
            <>
              <p>{t('lock.forgot.body')}</p>
              <label className="ap-lock__field">
                <span>{t('lock.recovery.field')}</span>
                <input
                  className="ap-input"
                  autoCapitalize="characters"
                  autoComplete="off"
                  spellCheck={false}
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                />
              </label>
            </>
          )}
          <PinField label={t(forgot ? 'lock.pin.new' : 'lock.pin')} value={pin} onChange={setPin} />
          {forgot && (
            <PinField label={t('lock.pin.confirm')} value={confirm} onChange={setConfirm} />
          )}
          {error && (
            <p className="ap-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="ap-btn ap-btn--primary" disabled={busy || !pin}>
            {t('lock.unlock')}
          </button>
          {biometry && !forgot && (
            <button
              type="button"
              className="ap-btn ap-btn--tonal"
              onClick={() => void withBiometry().catch(reportError)}
            >
              <IonIcon icon={fingerPrintOutline} aria-hidden />
              {t('lock.biometry.use')}
            </button>
          )}
          <button
            type="button"
            className="ap-link"
            onClick={() => {
              setForgot(!forgot);
              setPin('');
              setError('');
            }}
          >
            {t(forgot ? 'action.cancel' : 'lock.forgot')}
          </button>
        </form>
      )}
    </dialog>
  );
}
