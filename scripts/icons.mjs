// Draws every icon of the extension from one set of shapes and colours: `node scripts/icons.mjs`.
// Own artwork on a 16 px grid. `--png` also renders the extension logo (needs the Playwright browser).
import fs from 'node:fs';

const themes = {
  light: { ink: '#5a5a5a', paper: '#f5f5f5', purple: '#7b4cc2', green: '#2f8a4c', blue: '#1668b8', teal: '#0e7c86', amber: '#9a6400', warn: '#bf8803', error: '#c72e0f', folder: '#c09553' },
  dark: { ink: '#c5c5c5', paper: '#2b2b2b', purple: '#b48ead', green: '#5fc27e', blue: '#5cb3ff', teal: '#4ec9b0', amber: '#e0b050', warn: '#e9c46a', error: '#f48771', folder: '#d7ba7d' },
};

const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none">${body}</svg>\n`;
const line = (d, color, width = 1.2) => `<path d="${d}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

/** A project is a window with its language on a badge. */
const window_ = (c) => `<rect x="1.6" y="2.1" width="12.8" height="11.8" rx="1.8" stroke="${c.ink}" stroke-width="1.2"/>${line('M1.8 5h12.4', c.ink)}`;
const badge = (fill, glyph, paper) => `<rect x="5.5" y="6.5" width="10.5" height="9.5" rx="2" fill="${fill}"/>${glyph(paper)}`;
const glyphs = {
  cs: (p) => line('M10.1 9.4a2.1 2.1 0 1 0 0 3.7', p) + line('M12.3 9.3v3.9M13.8 9.3v3.9M11.4 10.5h3.3M11.4 12h3.3', p, 0.75),
  fs: (p) => line('M7.5 13.6V8.9h2.7M7.5 11.1h2.2', p) + line('M12.3 9.3v3.9M13.8 9.3v3.9M11.4 10.5h3.3M11.4 12h3.3', p, 0.75),
  vb: (p) => line('M7 9.2l1.6 4.2 1.6-4.2', p, 1.1) + line('M11.7 9.2v4.2h1.4a1.05 1.05 0 0 0 0-2.1h-1.4 1.2a1.05 1.05 0 0 0 0-2.1z', p, 1),
};
const project = (lang, color) => (c) => window_(c) + badge(c[color], glyphs[lang], c.paper);
const warnMark = (c) => `<path d="M11.6 8.2l4.2 7.3H7.4z" fill="${c.warn}" stroke="${c.paper}" stroke-width=".8" stroke-linejoin="round"/>${line('M11.6 10.8v2.1M11.6 14.3v.05', c.paper, 1.1)}`;
const errorMark = (c) => `<circle cx="11.7" cy="11.7" r="4.1" fill="${c.error}" stroke="${c.paper}" stroke-width=".8"/>${line('M10.2 10.2l3 3M13.2 10.2l-3 3', c.paper, 1.2)}`;

const nodes = (c) => line('M5.5 4.2h3a2 2 0 0 1 2 2v.3M4 6v3.5a2 2 0 0 0 2 2h.5', c.ink) +
  `<circle cx="3.7" cy="4.2" r="2" stroke="${c.teal}" stroke-width="1.3"/><circle cx="10.7" cy="8.6" r="2" stroke="${c.teal}" stroke-width="1.3"/><circle cx="8.7" cy="11.6" r="2" stroke="${c.teal}" stroke-width="1.3"/>`;
const box = (c) => line('M8 1.7l5.6 3v6.6L8 14.3l-5.6-3V4.7z', c.blue) + line('M2.6 4.8L8 7.8l5.4-3M8 7.8v6.3M5.2 3.3l5.5 3', c.blue, 1);

const icons = {
  solution: (c) => line('M4.5 3V2.4a.9.9 0 0 1 .9-.9h8.2a.9.9 0 0 1 .9.9v8.2a.9.9 0 0 1-.9.9H13', c.purple) +
    `<rect x="1.2" y="4.2" width="10.6" height="10.6" rx="1.8" fill="${c.purple}"/>${line('M3.6 8.1l2.9-1.5 2.9 1.5-2.9 1.5zM3.6 10.1l2.9 1.5 2.9-1.5M3.6 12l2.9 1.5L9.4 12', c.paper, 0.9)}`,
  'solution-folder': (c) => line('M1.7 12.6V3.9a.8.8 0 0 1 .8-.8h3.7l1.5 1.7h5.8a.8.8 0 0 1 .8.8v7a.8.8 0 0 1-.8.8h-11a.8.8 0 0 1-.8-.8z', c.folder) +
    `<rect x="8.6" y="8.6" width="5" height="3.4" rx=".8" fill="${c.purple}"/>`,
  'project-cs': project('cs', 'green'),
  'project-fs': project('fs', 'blue'),
  'project-vb': project('vb', 'purple'),
  'project-error': (c) => window_(c) + errorMark(c),
  'project-missing': (c) => window_(c) + warnMark(c),
  dependencies: nodes,
  'dependencies-warning': (c) => nodes(c) + warnMark(c),
  package: box,
  'package-warning': (c) => box(c) + warnMark(c),
  'project-reference': (c) => window_(c) + line('M5 11.4h5.6M8.6 9.2l2.3 2.2-2.3 2.2', c.teal, 1.4),
  framework: (c) => [2.2, 6.5, 10.8].map((y, i) => `<rect x="${2 + i * 0}" y="${y}" width="12" height="3" rx="1" stroke="${c.amber}" stroke-width="1.1"/>`).join(''),
};

fs.mkdirSync('media/icons/light', { recursive: true });
fs.mkdirSync('media/icons/dark', { recursive: true });
for (const [theme, colours] of Object.entries(themes)) {
  for (const [name, draw] of Object.entries(icons)) fs.writeFileSync(`media/icons/${theme}/${name}.svg`, svg(draw(colours)));
}

// The view icon takes its colour from the theme.
fs.writeFileSync('media/solution.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">' +
  '<path d="M7 6V4.5A1.5 1.5 0 0 1 8.5 3h11A1.5 1.5 0 0 1 21 4.5v11a1.5 1.5 0 0 1-1.5 1.5H18"/><rect x="3" y="6.5" width="14.5" height="14.5" rx="2.5"/><path d="M6.5 11.8l3.8-2 3.8 2-3.8 2zM6.5 14.8l3.8 2 3.8-2"/></svg>\n');

const logo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6d3fb8"/><stop offset="1" stop-color="#1b2a55"/></linearGradient></defs>
<rect width="128" height="128" rx="28" fill="url(#bg)"/>
<g stroke-linejoin="round" stroke-linecap="round" fill="none">
<path d="M64 20l42 21-42 21-42-21z" fill="#ffd166" stroke="#ffd166" stroke-width="6"/>
<path d="M22 63l42 21 42-21" stroke="#6ee7d0" stroke-width="9"/>
<path d="M22 85l42 21 42-21" stroke="#c4b5fd" stroke-width="9"/>
</g></svg>
`;
fs.writeFileSync('media/icon.svg', logo);

if (process.argv.includes('--png')) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 128, height: 128 } });
  await page.setContent(`<body style="margin:0">${logo.replace('width="128" height="128"', 'width="128" height="128" style="display:block"')}</body>`);
  await page.screenshot({ path: 'media/icon.png', omitBackground: true });
  // A sheet of every icon, to look at them on both backgrounds.
  const sheet = Object.entries(themes).map(([theme]) => `<div style="background:${theme === 'dark' ? '#1f1f1f' : '#f8f8f8'};color:${theme === 'dark' ? '#ccc' : '#333'};padding:12px;font:13px sans-serif;width:230px">` +
    Object.keys(icons).map((n) => `<div style="display:flex;gap:8px;align-items:center;margin:5px 0">${fs.readFileSync(`media/icons/${theme}/${n}.svg`, 'utf8')}<span style="width:140px">${n}</span>${fs.readFileSync(`media/icons/${theme}/${n}.svg`, 'utf8').replace('width="16" height="16"', 'width="48" height="48"')}</div>`).join('') + '</div>').join('');
  await page.setViewportSize({ width: 508, height: 820 });
  await page.setContent(`<body style="margin:0;display:flex">${sheet}</body>`);
  fs.mkdirSync('test-output', { recursive: true });
  await page.screenshot({ path: 'test-output/icons.png', fullPage: true });
  await browser.close();
}
console.log(Object.keys(icons).length, 'icons, light and dark');
