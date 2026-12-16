/**
 * "Créer un album PDF": the memories of a period as one printable HTML page, month by month, with
 * their photos, places and dates. Android's print framework turns it into a PDF (printHtml), so no
 * PDF library ships with the app. Photos are referenced by their private path: the page is loaded
 * with the app's files folder as base URL, in a WebView where JavaScript stays off.
 */
import { getDb, type Db } from '@/infrastructure/database/db';
import { formatLongDate, formatMonthYear } from '@/shared/dates';
import { getLocale, t, tp } from '@/shared/i18n';

const escape = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );

const CSS = `
@page { size: A4; margin: 16mm; }
* { box-sizing: border-box; }
body { font-family: sans-serif; color: #1f1d1a; font-size: 11pt; line-height: 1.45; margin: 0; }
h1 { font-size: 24pt; font-weight: 600; margin: 0 0 4pt; }
.period { color: #6b665e; margin: 0 0 24pt; }
h2 { font-size: 15pt; font-weight: 600; margin: 24pt 0 8pt; text-transform: capitalize;
  break-after: avoid; }
article { break-inside: avoid; border-top: 1px solid #e4e0d8; padding: 10pt 0; }
.meta { color: #6b665e; font-size: 9.5pt; margin: 0; }
.dot { display: inline-block; width: 7pt; height: 7pt; border-radius: 50%; margin-right: 4pt; }
h3 { font-size: 12.5pt; font-weight: 600; margin: 3pt 0; }
p.text { margin: 4pt 0; white-space: pre-wrap; }
.photos { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4pt; margin-top: 6pt; }
.photos.one { grid-template-columns: 1fr; }
.photos img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 4pt; }
.photos.one img { aspect-ratio: auto; max-height: 120mm; object-fit: contain; }
`;

interface Row {
  id: string;
  title: string | null;
  description: string | null;
  local_date: string;
  local_time: string;
  category: string;
  color: string;
  place: string | null;
  tags: string | null;
}

export async function buildAlbum(
  period: { from: string; to: string },
  owner: string | null,
  db: Db = getDb(),
): Promise<{ html: string; count: number }> {
  const memories = await db.query<Row>(
    `SELECT m.id, m.title, m.description, m.local_date, m.local_time, c.name AS category,
       c.color, p.name AS place,
       (SELECT group_concat(t.name, ', ') FROM memory_tags mt JOIN tags t ON t.id = mt.tag_id
         WHERE mt.memory_id = m.id) AS tags
     FROM memories m JOIN categories c ON c.id = m.category_id
     LEFT JOIN places p ON p.id = m.place_id
     WHERE m.local_date BETWEEN ? AND ? AND m.is_hidden = 0
     ORDER BY m.local_date, m.local_time`,
    [period.from, period.to],
  );
  const media = await db.query<{ memory_id: string; type: string; file_path: string }>(
    `SELECT memory_id, type, file_path FROM media WHERE memory_id IN
       (SELECT id FROM memories WHERE local_date BETWEEN ? AND ?) ORDER BY sort_order`,
    [period.from, period.to],
  );

  let body = '';
  let month = '';
  for (const m of memories) {
    const current = m.local_date.slice(0, 7);
    if (current !== month) {
      month = current;
      body += `<h2>${escape(formatMonthYear(m.local_date))}</h2>`;
    }
    const own = media.filter((x) => x.memory_id === m.id);
    const photos = own.filter((x) => x.type === 'photo');
    const others = [
      ...(own.some((x) => x.type === 'video')
        ? [tp('album.videos', own.filter((x) => x.type === 'video').length)]
        : []),
      ...(own.some((x) => x.type === 'audio')
        ? [tp('album.sounds', own.filter((x) => x.type === 'audio').length)]
        : []),
    ];
    const meta = [
      `${formatLongDate(m.local_date)}, ${m.local_time}`,
      m.category,
      ...(m.place ? [m.place] : []),
    ];
    body += `<article>
<p class="meta"><span class="dot" style="background:${escape(m.color)}"></span>${meta.map(escape).join(' · ')}</p>
${m.title ? `<h3>${escape(m.title)}</h3>` : ''}
${m.description ? `<p class="text">${escape(m.description)}</p>` : ''}
${m.tags || others.length ? `<p class="meta">${escape([...(m.tags ? [m.tags] : []), ...others].join(' · '))}</p>` : ''}
${
  photos.length
    ? `<div class="photos${photos.length === 1 ? ' one' : ''}">${photos
        .map((p) => `<img src="${escape(p.file_path)}" alt="">`)
        .join('')}</div>`
    : ''
}
</article>`;
  }

  const title = owner ? t('album.titleOf', { name: owner }) : t('album.title');
  const range = t('album.period', {
    from: formatLongDate(period.from),
    to: formatLongDate(period.to),
  });
  const html = `<!DOCTYPE html><html lang="${getLocale()}"><head><meta charset="utf-8">
<title>${escape(title)}</title><style>${CSS}</style></head><body>
<h1>${escape(title)}</h1><p class="period">${escape(range)} · ${escape(tp('memories.count', memories.length))}</p>
${body}</body></html>`;
  return { html, count: memories.length };
}
