/*
  Renders the still pictures of the seven stages (shown when the visitor prefers
  reduced motion or the browser cannot run 3D) and the link-preview image.

  Usage (from the project folder, with a local server running on port 8123):
    python3 -m http.server 8123
    node tools/render-stills.mjs
  Needs Playwright: npm i -D playwright (or a global install).
*/
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright'));
}

const base = process.env.BASE_URL || 'http://127.0.0.1:8123';
const outDir = path.resolve('assets');
fs.mkdirSync(path.join(outDir, 'stages'), { recursive: true });

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function render({ w, h, ts, save, views }) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const extra = views ? `&views=${encodeURIComponent(JSON.stringify(views))}` : '';
  await page.goto(`${base}/tools/stills.html?w=${w}&h=${h}${extra}`);
  await page.waitForFunction(() => window.sceneReady === true, null, { timeout: 60000 });
  for (const t of ts) {
    await page.evaluate((t) => window.renderAt(t, 1), t);
    const { type, quality, file } = save(t);
    const dataUrl = await page.evaluate(([type, q]) => window.exportImage(type, q), [type, quality]);
    fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
    console.log('wrote', path.relative(process.cwd(), file));
  }
  await page.close();
}

// Seven stills, 4:3, on the page background
await render({
  w: 1200,
  h: 900,
  ts: [0, 1, 2, 3, 4, 5, 6],
  save: (t) => ({ type: 'image/webp', quality: 0.82, file: path.join(outDir, 'stages', `plan-${t + 1}.webp`) }),
});
// Link preview (WhatsApp, Facebook…): the finished building, framed closer than on
// the page because the picture is wide and only needs the building and the truck
await render({
  w: 1200,
  h: 630,
  ts: [6],
  views: { 6: { h: 20.5 } },
  save: () => ({ type: 'image/jpeg', quality: 0.86, file: path.join(outDir, 'og-image.jpg') }),
});

await browser.close();
