/** Renders the shop and HUD icons from the real 3D models into assets/thumbs/. Needs `npm install`. */
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { serve } from './serve.mjs';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const executablePath = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync);
const server = await serve(0);
const browser = await puppeteer.launch({ executablePath, headless: true, args: [...(process.env.CHROME_ARGS?.split(' ') || []), '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
page.on('console', (m) => { if (m.type() === 'error') console.error(m.text()); });
await page.goto(`http://localhost:${server.address().port}/tools/thumbs.html`);
await page.waitForFunction(() => window.ids);
const { elements, wear, ui } = await page.evaluate(() => window.ids);
const out = join(root, 'assets/thumbs');
await mkdir(out, { recursive: true });
const save = async (name, url) => writeFile(join(out, `${name}.png`), Buffer.from(url.split(',')[1], 'base64'));
for (const id of ui) await save(id, await page.evaluate((i) => window.render(i, { size: 192 }), id));
for (const id of elements) await save(id, await page.evaluate((i) => window.render(i), id));
for (const id of wear) await save(id, await page.evaluate((i) => window.render('hero', { hero: [i] }), id));
await save('hero', await page.evaluate(() => window.render('hero', { size: 640, hero: [] })));
console.log(`${elements.length + wear.length + ui.length + 1} icons written to assets/thumbs`);
await browser.close();
server.close();
