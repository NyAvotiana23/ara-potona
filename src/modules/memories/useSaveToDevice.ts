import { useIonToast } from '@ionic/react';
import { saveToDevice, type DeviceCollection } from '@/infrastructure/native';
import { usePinGuard } from '@/modules/security/usePinGuard';
import { reportError } from '@/shared/errors';
import { t } from '@/shared/i18n';
import type { MediaType } from '@/shared/types/models';
import { memoriesRepository } from './memoriesRepository';

export interface SavableMedia {
  id: string;
  type: MediaType;
  filePath: string;
  mimeType: string;
  localDate: string;
}

const COLLECTION: Record<MediaType, DeviceCollection> = {
  photo: 'image',
  video: 'video',
  audio: 'audio',
};

/** Copies photos, videos and sounds to the phone's gallery / music (PIN first if asked). */
export function useSaveToDevice() {
  const guard = usePinGuard();
  const [toast] = useIonToast();

  return async function save(items: SavableMedia[]): Promise<boolean> {
    if (!items.length || !(await guard(false))) return false;
    let failed = 0;
    for (const m of items) {
      const ext = m.filePath.split('.').pop() ?? 'bin';
      try {
        await saveToDevice(
          m.filePath,
          `ara-potona-${m.localDate}-${m.id.slice(0, 8)}.${ext}`,
          m.mimeType,
          COLLECTION[m.type],
        );
        // "Tout enregistrer dans la galerie" will not copy it a second time.
        await memoriesRepository().markGallerySaved(m.id);
      } catch (error) {
        reportError(error);
        failed++;
      }
    }
    const saved = items.length - failed;
    void toast({
      message: failed
        ? t('deviceSave.partial', { saved, failed })
        : t(saved > 1 ? 'deviceSave.done.other' : 'deviceSave.done.one', { n: saved }),
      duration: 3000,
    });
    return failed === 0;
  };
}
