/**
 * Draws the launcher icon and the splash screens: a clock, ringed by the default categories in
 * their colours. Run `node scripts/build-icon.mjs` after changing SYSTEM_CATEGORIES; needs Chrome
 * (CHROME=/path/to/chrome when it is not in the default Windows folder).
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const RES = resolve('android/app/src/main/res');
const INK = '#2f47ad'; // --ap-ink, light theme

const source = readFileSync('src/modules/categories/categoriesRepository.ts', 'utf8');
const categories = [...source.matchAll(/color: '(#\w{6})', icon: '([\w-]+)'/g)];
if (categories.length !== 10) throw new Error(`Expected 10 categories, got ${categories.length}`);

const glyph = (name) =>
  readFileSync(`node_modules/ionicons/dist/svg/${name}-outline.svg`, 'utf8')
    .replace(/^<svg[^>]*>|<\/svg>\s*$/g, '')
    .replace(/stroke-width="32(px)?"/g, 'stroke-width="40"');

// Units are the dp of a 108 dp adaptive icon: all of it fits the 66 dp circle no mask ever cuts.
const RING = 25.4;
const PLATE = 7.1;
const GLYPH = 8.2;
const plates = categories.map(([, color, icon], i) => {
  const angle = (i / categories.length) * 2 * Math.PI - Math.PI / 2;
  const x = 54 + RING * Math.cos(angle);
  const y = 54 + RING * Math.sin(angle);
  return `<circle cx="${x}" cy="${y}" r="${PLATE}" fill="${color}"/>
    <g transform="translate(${x - GLYPH / 2} ${y - GLYPH / 2}) scale(${GLYPH / 512})" color="#fff">${glyph(icon)}</g>`;
});
const mark = `${plates.join('')}
  <circle cx="54" cy="54" r="13" fill="#fff" stroke="${INK}" stroke-width="2.8"/>
  <path d="M54 46.2V54l5.4 3.4" fill="none" stroke="${INK}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`;

const work = mkdtempSync(join(tmpdir(), 'ara-icon-'));

/** Renders `body`, in a viewBox centred on the mark, to a PNG of width x height. */
function render(file, width, height, viewBox, body) {
  const html = join(work, 'icon.html');
  // Drawn at the top left of a larger window: Chrome refuses very small ones.
  writeFileSync(
    html,
    `<body style="margin:0;background:transparent"><svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${viewBox}" style="display:block">${body}</svg>`,
  );
  execFileSync(
    CHROME,
    [
      '--headless',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      '--default-background-color=00000000',
      `--user-data-dir=${join(work, 'profile')}`,
      `--window-size=${width},${height}`,
      `--screenshot=${join(RES, file)}`,
      pathToFileURL(html).href,
    ],
    { stdio: 'ignore' },
  );
}

const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [name, k] of Object.entries(DENSITIES)) {
  const dir = `mipmap-${name}`;
  render(`${dir}/ic_launcher_foreground.png`, 108 * k, 108 * k, '0 0 108 108', mark);
  // Before Android 8: the shape is part of the picture.
  const box = '18 18 72 72';
  const edge = 'fill="#fff" stroke="#00000014" stroke-width="0.6"';
  render(
    `${dir}/ic_launcher.png`,
    48 * k,
    48 * k,
    box,
    `<rect x="19" y="19" width="70" height="70" rx="15" ${edge}/>${mark}`,
  );
  render(
    `${dir}/ic_launcher_round.png`,
    48 * k,
    48 * k,
    box,
    `<circle cx="54" cy="54" r="35" ${edge}/>${mark}`,
  );
}

const SPLASHES = {
  drawable: [480, 320],
  'drawable-land-mdpi': [480, 320],
  'drawable-land-hdpi': [800, 480],
  'drawable-land-xhdpi': [1280, 720],
  'drawable-land-xxhdpi': [1600, 960],
  'drawable-land-xxxhdpi': [1920, 1280],
};
for (const [dir, [w, h]] of Object.entries(SPLASHES)) {
  const paint = (folder, width, height) => {
    // The mark takes about 40% of the short side.
    const unit = 160 / Math.min(width, height);
    const [vw, vh] = [width * unit, height * unit];
    const box = `${54 - vw / 2} ${54 - vh / 2} ${vw} ${vh}`;
    const paper = `<rect x="${54 - vw / 2}" y="${54 - vh / 2}" width="${vw}" height="${vh}" fill="#fff"/>`;
    render(`${folder}/splash.png`, width, height, box, paper + mark);
  };
  paint(dir, w, h);
  if (dir !== 'drawable') paint(dir.replace('land', 'port'), h, w);
}
rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
