import {
  IonItem,
  IonLabel,
  IonList,
  IonSegment,
  IonSegmentButton,
  IonToggle,
  useIonToast,
} from '@ionic/react';
import { useState, type FormEvent } from 'react';
import { authenticateBiometry, isBiometryAvailable } from '@/infrastructure/native';
import { PageLayout } from '@/shared/components';
import { reportError } from '@/shared/errors';
import { t } from '@/shared/i18n';
import { invalidate, useQuery } from '@/shared/useQuery';
import { lock, refusal } from './lock';
import { AUTO_LOCK_CHOICES, PIN_PATTERN } from './lockService';
import { PinField } from './PinField';

/** PIN, biometrics and auto-lock (PRD 4.8), plus what happens to the data (PRD 8.3). */
export function SecurityPage() {
  const [toast] = useIonToast();
  const { data } = useQuery(
    async () => ({ config: await lock.load(), biometry: await isBiometryAvailable() }),
    [],
  );
  const [current, setCurrent] = useState('');
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [recoveryKey, setRecoveryKey] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const config = data?.config;

  const reset = () => {
    setCurrent('');
    setPin('');
    setConfirm('');
    setError('');
    invalidate();
  };

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await task();
    } catch (cause) {
      reportError(cause);
      void toast({ message: t('error.save'), duration: 4000, color: 'danger' });
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!PIN_PATTERN.test(pin)) return setError(t('lock.pin.rule'));
    if (pin !== confirm) return setError(t('lock.pin.mismatch'));
    void run(async () => {
      if (config) {
        const check = await lock.changePin(current, pin);
        if (!check.ok) return setError(refusal(check));
        void toast({ message: t('security.changed'), duration: 2000 });
      } else {
        setRecoveryKey(await lock.enable(pin));
      }
      reset();
    });
  }

  const disable = () =>
    void run(async () => {
      const check = await lock.disable(current);
      if (!check.ok) return setError(refusal(check));
      reset();
    });

  const setBiometry = (on: boolean) =>
    void run(async () => {
      // Turning it on needs one successful scan; cancelling leaves it off.
      if (!on || (await authenticateBiometry(t('lock.biometry.reason'), t('action.cancel')))) {
        await lock.update({ biometry: on });
      }
      invalidate();
    });

  return (
    <PageLayout title={t('security.title')} back="/profile">
      {recoveryKey ? (
        <div className="ap-empty">
          <h2>{t('lock.recovery.title')}</h2>
          <p>{t('lock.recovery.body')}</p>
          <output className="ap-lock__key">{recoveryKey}</output>
          <button
            type="button"
            className="ap-btn ap-btn--primary"
            onClick={() => setRecoveryKey('')}
          >
            {t('lock.recovery.done')}
          </button>
        </div>
      ) : (
        data && (
          <>
            {config && (
              <IonList inset>
                {data.biometry && (
                  <IonItem>
                    <IonToggle
                      checked={config.biometry}
                      disabled={busy}
                      onIonChange={(e) => {
                        // Syncing to the stored value also fires this: ignore no-ops.
                        if (e.detail.checked !== config.biometry) setBiometry(e.detail.checked);
                      }}
                    >
                      {t('security.biometry')}
                    </IonToggle>
                  </IonItem>
                )}
                <IonItem>
                  <IonToggle
                    checked={config.guardDeviceSave ?? false}
                    disabled={busy}
                    onIonChange={(e) => {
                      if (e.detail.checked === (config.guardDeviceSave ?? false)) return;
                      void run(async () => {
                        await lock.update({ guardDeviceSave: e.detail.checked });
                        invalidate();
                      });
                    }}
                  >
                    <IonLabel>
                      {t('security.guardSave')}
                      <p>{t('security.guardSave.hint')}</p>
                    </IonLabel>
                  </IonToggle>
                </IonItem>
                <IonItem lines="none">
                  <IonLabel>{t('security.autoLock')}</IonLabel>
                </IonItem>
                <IonItem lines="none">
                  <IonSegment
                    value={String(config.autoLock)}
                    aria-label={t('security.autoLock')}
                    onIonChange={(e) =>
                      void run(async () => {
                        await lock.update({ autoLock: Number(e.detail.value) });
                        invalidate();
                      })
                    }
                  >
                    {AUTO_LOCK_CHOICES.map((s) => (
                      <IonSegmentButton key={s} value={String(s)}>
                        <IonLabel>{s ? `${s / 60} min` : t('security.autoLock.now')}</IonLabel>
                      </IonSegmentButton>
                    ))}
                  </IonSegment>
                </IonItem>
              </IonList>
            )}
            <form className="ap-lock__form ap-lock__form--page" onSubmit={submit}>
              <h2>{t(config ? 'security.change' : 'security.enable')}</h2>
              {!config && <p>{t('security.intro')}</p>}
              {config && (
                <PinField label={t('lock.pin.current')} value={current} onChange={setCurrent} />
              )}
              <PinField label={t('lock.pin.new')} value={pin} onChange={setPin} />
              <PinField label={t('lock.pin.confirm')} value={confirm} onChange={setConfirm} />
              {error && (
                <p className="ap-error" role="alert">
                  {error}
                </p>
              )}
              <button type="submit" className="ap-btn ap-btn--primary" disabled={busy}>
                {t(config ? 'security.change' : 'security.enable')}
              </button>
              {config && (
                <button
                  type="button"
                  className="ap-btn ap-btn--danger"
                  disabled={busy || !current}
                  onClick={disable}
                >
                  {t('security.disable')}
                </button>
              )}
            </form>
          </>
        )
      )}
      <p className="ap-lock__privacy">{t('security.privacy')}</p>
    </PageLayout>
  );
}
