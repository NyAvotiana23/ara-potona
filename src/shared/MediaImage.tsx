import { IonIcon } from '@ionic/react';
import { play } from 'ionicons/icons';
import { useEffect, useState, type ImgHTMLAttributes } from 'react';
import { mediaSrc } from '@/infrastructure/media';
import { formatDuration } from '@/shared/dates';

/** Resolves a private file to a URL the WebView can load; undefined while pending or missing. */
function useMediaSrc(path: string | null, mimeType?: string): string | undefined {
  const [src, setSrc] = useState<string>();
  useEffect(() => {
    if (!path) return;
    let live = true;
    mediaSrc(path, mimeType).then(
      (s) => live && setSrc(s),
      () => undefined, // missing file: the placeholder stays
    );
    return () => {
      live = false;
    };
  }, [path, mimeType]);
  return path ? src : undefined;
}

/** <img> for a file in private storage. Shows the neutral placeholder until it resolves. */
export function MediaImage({
  path,
  alt = '',
  ...rest
}: { path: string } & Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'>) {
  const src = useMediaSrc(path);
  return src ? (
    <img src={src} alt={alt} decoding="async" loading="lazy" {...rest} />
  ) : (
    <span className={`ap-img-placeholder ${rest.className ?? ''}`} aria-hidden />
  );
}

interface Visual {
  type: string;
  filePath: string;
  thumbnailPath: string | null;
  durationMs: number | null;
}

/** Square preview of a photo or a video; videos carry a play mark and their length. */
export function MediaThumb({ media }: { media: Visual }) {
  const video = media.type === 'video';
  const path = media.thumbnailPath ?? (video ? null : media.filePath);
  return (
    <>
      {path ? <MediaImage path={path} /> : <span className="ap-img-placeholder" aria-hidden />}
      {video && (
        <span className="ap-videomark" aria-hidden>
          <IonIcon icon={play} />
          {media.durationMs !== null && formatDuration(media.durationMs)}
        </span>
      )}
    </>
  );
}

/** Inline player for a stored video, poster first. */
export function MediaVideo(props: {
  path: string;
  mimeType: string;
  poster: string | null;
  label: string;
}) {
  const src = useMediaSrc(props.path, props.mimeType);
  const poster = useMediaSrc(props.poster);
  return src ? (
    <video
      className="ap-video"
      src={src}
      poster={poster}
      controls
      playsInline
      preload="metadata"
      aria-label={props.label}
    />
  ) : (
    <span className="ap-img-placeholder ap-video" aria-hidden />
  );
}
