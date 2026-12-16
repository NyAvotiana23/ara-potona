/**
 * Voice recordings (PRD 4.1.7): record with pause/resume, play back, and read the text of the note
 * (Transcript.tsx). On the phone the take is recorded natively (RecorderPlugin) and goes on with
 * the screen off, under a "recording" notification; in the browser (dev) MediaRecorder stands in
 * and pauses when the tab is hidden. The microphone is opened only while recording.
 */
import { IonIcon, useIonToast } from '@ionic/react';
import { closeOutline, micOutline, pause, play, stop, trashOutline } from 'ionicons/icons';
import { useEffect, useRef, useState } from 'react';
import { mediaSrc, saveRecording } from '@/infrastructure/media';
import { isNative, Recorder, type NativeTake } from '@/infrastructure/native';
import { formatDuration } from '@/shared/dates';
import { reportError } from '@/shared/errors';
import { t } from '@/shared/i18n';
import type { AudioFile } from './memoriesRepository';
import { Transcript } from './Transcript';

/** `recorder` is null for a native take. */
type Take = {
  recorder: MediaRecorder | null;
  chunks: Blob[];
  elapsed: number;
  since: number | null;
};

const toFile = (take: NativeTake): AudioFile => ({ ...take, origin: 'captured' });

/** Record button that turns into a live take with pause, resume, stop and discard. */
export function AudioRecorder(props: { onRecorded(file: AudioFile): void }) {
  const [toast] = useIonToast();
  const take = useRef<Take | null>(null);
  const [state, setState] = useState<'idle' | 'recording' | 'paused' | 'saving'>('idle');
  const [now, setNow] = useState(0);
  const onRecorded = useRef(props.onRecorded);
  useEffect(() => {
    onRecorded.current = props.onRecorded;
  });

  const elapsed = () => {
    const tk = take.current;
    return tk ? tk.elapsed + (tk.since ? performance.now() - tk.since : 0) : 0;
  };

  // Clock for the counter while recording.
  useEffect(() => {
    if (state !== 'recording') return;
    const timer = setInterval(() => setNow(elapsed()), 250);
    return () => clearInterval(timer);
  }, [state]);

  /** Native take: the counter follows the plugin's clock (the WebView sleeps with the screen). */
  function apply(s: Awaited<ReturnType<typeof Recorder.status>>) {
    if (s.state === 'idle') {
      take.current = null;
      setState((v) => (v === 'saving' ? v : 'idle'));
      return;
    }
    take.current = {
      recorder: null,
      chunks: [],
      elapsed: s.elapsedMs,
      since: s.state === 'recording' ? performance.now() : null,
    };
    setNow(s.elapsedMs);
    setState(s.state);
  }

  function pauseTake() {
    const tk = take.current;
    if (!tk || tk.since === null) return;
    if (tk.recorder) tk.recorder.pause();
    else void Recorder.pause().catch(reportError);
    tk.elapsed = elapsed();
    tk.since = null;
    setNow(tk.elapsed);
    setState('paused');
  }

  useEffect(() => {
    if (isNative) {
      // A take still running (the page was reopened) or stopped from the notification.
      const sync = () => void Recorder.status().then(apply, reportError);
      sync();
      const onShow = () => !document.hidden && sync();
      document.addEventListener('visibilitychange', onShow);
      const stopped = Recorder.addListener('stopped', (tk) => {
        take.current = null;
        setState('idle');
        onRecorded.current(toFile(tk));
        void Recorder.claim();
      });
      return () => {
        document.removeEventListener('visibilitychange', onShow);
        void stopped.then((h) => h.remove());
        // Leaving the form ends the take but keeps the file: the next launch offers it.
        if (take.current) void Recorder.stop({ keep: true }).catch(reportError);
      };
    }
    // Browser: no background recording; leaving the tab pauses the take, unmounting drops it.
    const onHide = () => document.hidden && pauseTake();
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      const tk = take.current;
      if (tk?.recorder) {
        tk.recorder.onstop = null;
        if (tk.recorder.state !== 'inactive') tk.recorder.stop();
        tk.recorder.stream.getTracks().forEach((x) => x.stop());
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pauseTake and apply only read refs
  }, []);

  async function start() {
    if (isNative) {
      try {
        if (!(await Recorder.start()).started) {
          void toast({ message: t('audio.denied'), duration: 4000 });
          return;
        }
      } catch (error) {
        reportError(error);
        void toast({ message: t('audio.error'), duration: 4000 });
        return;
      }
      take.current = { recorder: null, chunks: [], elapsed: 0, since: performance.now() };
      setNow(0);
      setState('recording');
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      void toast({ message: t('audio.denied'), duration: 4000 });
      return;
    }
    const recorder = new MediaRecorder(stream);
    const tk: Take = { recorder, chunks: [], elapsed: 0, since: performance.now() };
    recorder.ondataavailable = (e) => e.data.size && tk.chunks.push(e.data);
    take.current = tk;
    recorder.start(1000);
    setNow(0);
    setState('recording');
  }

  function resume() {
    const tk = take.current;
    if (!tk) return;
    if (tk.recorder) tk.recorder.resume();
    else void Recorder.resume().catch(reportError);
    tk.since = performance.now();
    setState('recording');
  }

  function finish(keep: boolean) {
    const tk = take.current;
    if (!tk) return;
    if (!tk.recorder) {
      take.current = null;
      setState(keep ? 'saving' : 'idle');
      Recorder.stop({ keep })
        .then(({ take: done }) => {
          if (!done) return;
          props.onRecorded(toFile(done));
          return Recorder.claim();
        })
        .catch((error: unknown) => {
          reportError(error);
          void toast({ message: t('audio.error'), duration: 4000 });
        })
        .finally(() => setState('idle'));
      return;
    }
    const recorder = tk.recorder;
    const duration = elapsed();
    recorder.onstop = () => {
      recorder.stream.getTracks().forEach((x) => x.stop());
      take.current = null;
      if (!keep) return setState('idle');
      setState('saving');
      saveRecording(new Blob(tk.chunks, { type: recorder.mimeType }), Math.round(duration))
        .then(props.onRecorded, (error: unknown) => {
          reportError(error);
          void toast({ message: t('audio.error'), duration: 4000 });
        })
        .finally(() => setState('idle'));
    };
    recorder.stop();
  }

  if (state === 'idle' || state === 'saving') {
    return (
      <button
        type="button"
        className="ap-rec__start"
        onClick={() => void start()}
        disabled={state === 'saving' || (!isNative && typeof MediaRecorder === 'undefined')}
      >
        <IonIcon icon={micOutline} aria-hidden />
        {t(state === 'saving' ? 'audio.saving' : 'audio.record')}
      </button>
    );
  }

  const live = state === 'recording';
  return (
    <div className="ap-rec" data-live={live} role="group" aria-label={t('audio.take')}>
      <span className="ap-rec__dot" aria-hidden />
      <span className="ap-rec__time" aria-live="off">
        {formatDuration(now)}
      </span>
      <span className="ap-rec__state">{t(live ? 'audio.recording' : 'audio.paused')}</span>
      <button
        type="button"
        className="ap-iconbtn"
        aria-label={t('audio.discard')}
        onClick={() => finish(false)}
      >
        <IonIcon icon={trashOutline} aria-hidden />
      </button>
      <button
        type="button"
        className="ap-iconbtn"
        aria-label={t(live ? 'audio.pause' : 'audio.resume')}
        onClick={live ? pauseTake : resume}
      >
        <IonIcon icon={live ? pause : micOutline} aria-hidden />
      </button>
      <button
        type="button"
        className="ap-iconbtn ap-iconbtn--solid"
        aria-label={t('audio.stop')}
        onClick={() => finish(true)}
      >
        <IonIcon icon={stop} aria-hidden />
      </button>
    </div>
  );
}

/** One recording: play/pause, seekable progress, and a switch to its transcription. */
export function AudioClip(props: {
  file: AudioFile & { transcription?: string | null };
  label: string;
  onRemove?(): void;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [src, setSrc] = useState<string>();
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const [reading, setReading] = useState(false);
  const total = props.file.durationMs ?? 0;

  useEffect(() => {
    let live = true;
    mediaSrc(props.file.filePath, props.file.mimeType).then(
      (s) => live && setSrc(s),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [props.file.filePath, props.file.mimeType]);

  function toggle() {
    const el = audio.current;
    if (!el) return;
    if (el.paused) void el.play();
    else el.pause();
  }

  return (
    <div className="ap-clip">
      <div className="ap-clip__row">
        <button
          type="button"
          className="ap-iconbtn ap-iconbtn--solid"
          aria-label={t(playing ? 'audio.pause' : 'audio.play')}
          onClick={toggle}
          disabled={!src}
        >
          <IonIcon icon={playing ? pause : play} aria-hidden />
        </button>
        <span className="ap-clip__main">
          <span className="ap-clip__label">{props.label}</span>
          <input
            className="ap-clip__seek"
            type="range"
            min={0}
            max={total || 1}
            step={100}
            value={Math.min(at, total)}
            aria-label={t('audio.seek')}
            aria-valuetext={formatDuration(at)}
            style={{ '--p': `${total ? (Math.min(at, total) / total) * 100 : 0}%` } as never}
            onChange={(e) => {
              const ms = Number(e.target.value);
              if (audio.current) audio.current.currentTime = ms / 1000;
              setAt(ms);
            }}
          />
        </span>
        <span className="ap-clip__time">{formatDuration(playing || at ? at : total)}</span>
        {props.onRemove && (
          <button
            type="button"
            className="ap-iconbtn"
            aria-label={t('audio.remove')}
            onClick={props.onRemove}
          >
            <IonIcon icon={closeOutline} aria-hidden />
          </button>
        )}
      </div>
      {!props.onRemove && (
        <div className="ap-clip__switch" role="tablist" aria-label={props.label}>
          <button
            type="button"
            role="tab"
            aria-selected={!reading}
            onClick={() => setReading(false)}
          >
            {t('audio.listen')}
          </button>
          <button type="button" role="tab" aria-selected={reading} onClick={() => setReading(true)}>
            {t('audio.read')}
          </button>
        </div>
      )}
      {reading && (
        <Transcript
          mediaId={props.file.id}
          filePath={props.file.filePath}
          text={props.file.transcription ?? null}
        />
      )}
      {src && (
        <audio
          ref={audio}
          src={src}
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false);
            setAt(0);
          }}
          onTimeUpdate={(e) => setAt(e.currentTarget.currentTime * 1000)}
        />
      )}
    </div>
  );
}
