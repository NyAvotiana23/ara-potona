/**
 * The text side of a voice note (PRD 4.1.7): Whisper transcribes it on the phone, and the user can
 * always type or correct it. The audio is never replaced. The model is downloaded only after the
 * user agrees, the first time they ask for a transcription.
 */
import { useIonAlert, useIonToast } from '@ionic/react';
import { useState } from 'react';
import { transcriber } from '@/infrastructure/native';
import { reportError } from '@/shared/errors';
import { t } from '@/shared/i18n';
import { invalidate, useQuery } from '@/shared/useQuery';
import { memoriesRepository } from './memoriesRepository';

export const megabytes = (bytes: number) => `${Math.round(bytes / 1_000_000)} Mo`;

export function Transcript(props: { mediaId: string; filePath: string; text: string | null }) {
  const status = useQuery(() => transcriber.status(), []);
  const [alert] = useIonAlert();
  const [toast] = useIonToast();
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const save = (text: string) =>
    memoriesRepository()
      .setTranscription(props.mediaId, text)
      .then(() => invalidate());

  async function transcribe() {
    const state = status.data;
    if (!state || busy) return;
    if (!state.installed) {
      const agreed = await new Promise<boolean>((resolve) => {
        void alert({
          header: t('transcript.model.title'),
          message: t('transcript.model.body', { size: megabytes(state.bytes) }),
          buttons: [
            { text: t('action.cancel'), role: 'cancel', handler: () => resolve(false) },
            { text: t('transcript.model.go'), handler: () => resolve(true) },
          ],
        });
      });
      if (!agreed) return;
      setBusy(t('transcript.downloading', { p: 0 }));
      try {
        await transcriber.download((r) =>
          setBusy(t('transcript.downloading', { p: Math.floor(r * 100) })),
        );
      } catch (error) {
        reportError(error);
        setBusy(null);
        void toast({ message: t('transcript.downloadFailed'), duration: 5000, color: 'danger' });
        return;
      }
    }
    setBusy(t('transcript.working'));
    try {
      const text = await transcriber.transcribe(props.filePath);
      if (text) await save(text);
      else void toast({ message: t('transcript.nothing'), duration: 5000 });
    } catch (error) {
      reportError(error);
      void toast({ message: t('transcript.failed'), duration: 5000, color: 'danger' });
    } finally {
      setBusy(null);
    }
  }

  if (draft !== null) {
    return (
      <div className="ap-clip__text" role="tabpanel">
        <textarea
          className="ap-input ap-transcript__input"
          value={draft}
          rows={5}
          aria-label={t('transcript.label')}
          placeholder={t('transcript.placeholder')}
          onChange={(e) => setDraft(e.target.value)}
        />
        <div className="ap-transcript__actions">
          <button type="button" className="ap-link" onClick={() => setDraft(null)}>
            {t('action.cancel')}
          </button>
          <button
            type="button"
            className="ap-btn ap-btn--tonal"
            onClick={() => void save(draft).then(() => setDraft(null), reportError)}
          >
            {t('action.save')}
          </button>
        </div>
      </div>
    );
  }

  const text = props.text?.trim();
  return (
    <div className="ap-clip__text" role="tabpanel">
      {busy ? (
        <p className="ap-transcript__status" role="status">
          {busy}
        </p>
      ) : (
        <p className="ap-transcript__body">{text || t('transcript.empty')}</p>
      )}
      {!busy && (
        <div className="ap-transcript__actions">
          {text ? (
            <button type="button" className="ap-link" onClick={() => setDraft(text)}>
              {t('transcript.edit')}
            </button>
          ) : (
            <>
              {status.data?.supported && (
                <button
                  type="button"
                  className="ap-btn ap-btn--tonal"
                  onClick={() => void transcribe()}
                >
                  {t('transcript.auto')}
                </button>
              )}
              <button type="button" className="ap-link" onClick={() => setDraft('')}>
                {t('transcript.write')}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
