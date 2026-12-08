import { useEffect, useState, type ImgHTMLAttributes } from 'react';
import { mediaSrc } from '@/infrastructure/media';

/** <img> for a file in private storage. Shows the neutral placeholder until it resolves. */
export function MediaImage({
  path,
  alt = '',
  ...rest
}: { path: string } & Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'>) {
  const [src, setSrc] = useState<string>();
  useEffect(() => {
    let live = true;
    mediaSrc(path).then(
      (s) => live && setSrc(s),
      () => undefined, // missing file: the placeholder stays
    );
    return () => {
      live = false;
    };
  }, [path]);
  return src ? (
    <img src={src} alt={alt} decoding="async" loading="lazy" {...rest} />
  ) : (
    <span className={`ap-img-placeholder ${rest.className ?? ''}`} aria-hidden />
  );
}
