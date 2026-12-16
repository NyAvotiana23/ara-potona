import { useIonAlert, useIonToast } from '@ionic/react';
import { t, type MessageKey } from '@/shared/i18n';
import { lock, refusal } from './lock';

/**
 * Asks the app PIN again before data leaves the private storage. Without a PIN set there is
 * nothing to ask. `always` is for the full export; copying media to the gallery asks only when
 * the user turned that on in Security.
 */
export function usePinGuard() {
  const [alert] = useIonAlert();
  const [toast] = useIonToast();

  return async function guard(always: boolean, message?: MessageKey): Promise<boolean> {
    const config = await lock.load();
    if (!config || (!always && !config.guardDeviceSave)) return true;
    return new Promise<boolean>((resolve) => {
      void alert({
        header: t('guard.title'),
        message: t(message ?? (always ? 'guard.export' : 'guard.save')),
        backdropDismiss: false,
        inputs: [
          {
            name: 'pin',
            type: 'password',
            placeholder: t('lock.pin'),
            attributes: { inputmode: 'numeric', maxlength: 8, autocomplete: 'off' },
          },
        ],
        buttons: [
          { text: t('action.cancel'), role: 'cancel', handler: () => resolve(false) },
          {
            text: t('guard.confirm'),
            handler: async (data: { pin?: string }) => {
              const check = await lock.verify(data.pin ?? '');
              if (check.ok) return resolve(true);
              void toast({ message: refusal(check), duration: 3000, position: 'top' });
              return false; // stays open for another try
            },
          },
        ],
      });
    });
  };
}
