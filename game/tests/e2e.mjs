/**
 * Plays the real game in headless Chrome with taps, keys and clicks.
 *   npm install && npm run test:e2e
 * Set CHROME_PATH if Chrome is not in a standard place.
 */
import assert from 'node:assert/strict';
import { existsSync, mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import { SHOP } from '../src/config.js';
import { serve } from '../tools/serve.mjs';

const executablePath = process.env.CHROME_PATH || [
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    'C:/Program Files/Google/Chrome/Application/chrome.exe'
].find(existsSync);
if (!executablePath) throw new Error('Chrome not found: set CHROME_PATH');

const shots = process.env.SHOTS_DIR;
if (shots) mkdirSync(shots, { recursive: true });
const server = await serve(0);
const url = `http://localhost:${server.address().port}/`;
const browser = await puppeteer.launch({
    executablePath, headless: true, protocolTimeout: 180000,
    args: [...(process.env.CHROME_ARGS?.split(' ') || []), '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']
});

const errors = [];
let passed = 0, failed = 0;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(viewport) {
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(e.stack));
    page.on('console', (m) => { if (['error', 'warn', 'warning'].includes(m.type())) errors.push(m.text()); });
    page.on('requestfailed', (r) => errors.push(`request failed ${r.url()}`));
    await page.setViewport(viewport);
    page.setDefaultTimeout(180000);       // headless Chrome draws the 3D scene in software
    // Draw the 3D canvas at low resolution (the interface is unaffected) so software WebGL keeps up.
    await page.evaluateOnNewDocument((ratio) => Object.defineProperty(window, 'devicePixelRatio', { get: () => ratio }), Number(process.env.RENDER_SCALE || 0.4));
    await page.goto(url, { timeout: 180000 });
    await page.waitForFunction(() => window.__game);
    await wait(500);
    return page;
}

async function step(name, fn) {
    try { await fn(); passed++; console.log(`  ok  ${name}`); } catch (e) { failed++; console.log(`FAIL  ${name}\n      ${e.message}`); }
}

/** Tap once the control is visible and its entrance animation has settled. */
async function press(page, selector) {
    await page.waitForSelector(selector, { visible: true });
    await wait(450);
    // On a busy machine the entrance animation and the end-of-run tap lock both last longer than that.
    await page.waitForFunction((s) => {
        const panel = document.querySelector(s)?.closest('.panel, .card, [data-screen="over"]');   // shop cards pop in too
        return !panel || (!panel.classList.contains('locked') && panel.getAnimations().every((a) => a.playState === 'finished'));
    }, { polling: 50 }, selector);
    // A touch tap's click can arrive after tap() returns, so wait for the click itself.
    await page.evaluate(() => { window.__clicked = false; window.addEventListener('click', () => { window.__clicked = true; }, { once: true, capture: true }); });
    await page.tap(selector);
    await page.waitForFunction(() => window.__clicked, { polling: 50 });
}
const mode = (page) => page.evaluate(() => window.__game.debug.mode);
const until = (page, fn, arg) => page.waitForFunction(fn, { timeout: 180000, polling: 50 }, arg);
const untilMode = (page, m) => until(page, (m) => window.__game.debug.mode === m, m);
const state = (page) => page.evaluate(() => { const r = window.__game.debug.run; return { snacks: r.snacks, vy: r.player.vy, y: r.player.y, d: r.distance, coins: r.coins, taps: r.taps, bounces: r.bounces, over: r.over, area: r.area, underwater: r.underwater }; });
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('narly-aloft:v1')));
/** Keep the flyer aloft with nothing around, to test one thing at a time. */
const hover = (page, y = 14) => page.evaluate((y) => {
    const d = window.__game.debug;
    clearInterval(window.__hover);
    window.__hoverY = y;
    Object.assign(d.run.player, { y, vy: 0 });
    window.__hover = setInterval(() => { d.run.launching = false; Object.assign(d.run.player, { y, vy: 0 }); }, 8);
}, y);
const release = (page) => page.evaluate(() => { clearInterval(window.__hover); window.__hoverY = undefined; });
const clearSky = (page) => page.evaluate(() => { const r = window.__game.debug.run; r.clouds.length = r.items.length = r.props.length = r.hazards.length = 0; });
/** Drop one thing just ahead of the flyer. */
const ahead = (page, list, props, dx = 2) => page.evaluate(([list, props, dx]) => { const r = window.__game.debug.run; r[list].push({ id: r.nextId++, x: r.player.x + dx, y: window.__hoverY ?? r.player.y, baseY: window.__hoverY ?? r.player.y, taken: false, dead: false, phase: 0, r: 1.2, ...props }); }, [list, props, dx]);
const shot = (page, name) => shots && page.screenshot({ path: `${shots}/${name}.png` });

console.log('Mobile (844x390, touch)');
const phone = await open({ width: 844, height: 390, isMobile: true, hasTouch: true });
const tapSky = () => phone.touchscreen.tap(520, 200);

await step('home shows logo, play, shop, settings, best and sand dollars', async () => {
    for (const sel of ['.logo', '[data-action="play"]', '[data-screen="menu"] [data-action="shop"]', '[data-screen="menu"] [data-action="settings"]', '#menu-best', '#menu-coins']) {
        assert.ok(await phone.$eval(sel, (e) => e.getBoundingClientRect().width > 0), sel);
    }
    await shot(phone, 'menu');
});

await step('held upright, the phone is asked to turn sideways', async () => {
    const shown = () => phone.$eval('#rotate', (e) => getComputedStyle(e).display !== 'none');
    assert.equal(await shown(), false);
    await phone.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await wait(500);
    assert.equal(await shown(), true);
    await phone.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true });
    await wait(500);
    assert.equal(await shown(), false);
});

await step('settings and how-to-play open and close', async () => {
    await press(phone, '[data-screen="menu"] [data-action="settings"]');
    await press(phone, '[data-action="help"]');
    await until(phone, () => !document.querySelector('[data-screen="help"]').hidden);
    await press(phone, '[data-action="closeHelp"]');
    await press(phone, '[data-action="closeSettings"]');
});

await step('PLAY, tap bursts out of the sea, each further tap eats one taco', async () => {
    await press(phone, '[data-action="play"]');
    await untilMode(phone, 'ready');
    assert.ok((await state(phone)).y < 0);
    await wait(600);
    await shot(phone, 'ready');
    await tapSky();
    await untilMode(phone, 'play');
    await until(phone, () => window.__game.debug.run.player.y > 3);
    await clearSky(phone);
    const before = await state(phone);
    await tapSky();
    const after = await state(phone);
    assert.equal(after.taps, before.taps + 1);
    assert.equal(after.snacks, before.snacks - 1);
    assert.ok(after.vy > 5, `vy ${after.vy}`);
});

await step('snacks and pearls are picked up and shown', async () => {
    await hover(phone);
    await clearSky(phone);
    await phone.evaluate(() => { window.__game.debug.run.snacks = 1; });
    await ahead(phone, 'items', { kind: 'taco' });
    await ahead(phone, 'items', { kind: 'coin' }, 3);
    await until(phone, () => window.__game.debug.run.coins >= 1 && window.__game.debug.run.snacks === 2);
    await wait(300);
    assert.equal(await phone.$eval('#hud-snack-count', (e) => e.textContent), '2');
    assert.ok(Number(await phone.$eval('#hud-coins', (e) => e.textContent)) >= 1);
});

await step('two bounces in a row announce a combo', async () => {
    await clearSky(phone);
    await ahead(phone, 'props', { type: 'ducky' }, 2);
    await ahead(phone, 'props', { type: 'ducky' }, 7);
    await until(phone, () => document.querySelector('#banner').textContent.includes('DOUBLE DUCKY'));
    await shot(phone, 'combo');
});

await step('a hazard knocks you about; a crow covers the screen', async () => {
    await clearSky(phone);
    await phone.evaluate(() => { window.__game.debug.run.invuln = 0; });
    await ahead(phone, 'hazards', { type: 'crow' });
    await until(phone, () => !document.querySelector('#blind').hidden);
    assert.ok(await phone.evaluate(() => window.__game.audio.debug().played.includes('hit')));
    await until(phone, () => document.querySelector('#blind').hidden);
});

await step('a flaming taco starts Taco Turbo with free taps', async () => {
    await clearSky(phone);
    await ahead(phone, 'items', { kind: 'golden' });
    await until(phone, () => !document.querySelector('#hud-rush').hidden);
    const snacks = (await state(phone)).snacks;
    await tapSky();
    assert.equal((await state(phone)).snacks, snacks);
    await shot(phone, 'rush');
    await phone.evaluate(() => { window.__game.debug.run.rush = 0; });
});

await step('climbing passes through all four worlds', async () => {
    for (const [y, area, look] of [[150, 'sunset', 'sunset'], [320, 'groove', 'groove'], [540, 'space', 'space'], [14, 'harbour', 'harbour']]) {
        await hover(phone, y);
        await until(phone, (a) => window.__game.debug.run.area === a, area);
        assert.equal(await phone.evaluate(() => window.__game.debug.environment), look);
        await until(phone, () => window.__game.debug.scenery.filter((s) => s.grow > 0.9).length > 6);
        await shot(phone, area);
    }
    await release(phone);
});

await step('pause freezes the flight; settings work from pause; resume continues', async () => {
    await hover(phone);
    await press(phone, '#hud [data-action="pause"]');
    await untilMode(phone, 'paused');
    const a = await state(phone);
    await wait(500);
    assert.equal((await state(phone)).d, a.d);
    await press(phone, '[data-screen="pause"] [data-action="settings"]');
    await press(phone, '#set-shake');
    assert.equal((await saved(phone)).settings.shake, false);
    await press(phone, '[data-action="closeSettings"]');
    await press(phone, '[data-action="resume"]');
    await untilMode(phone, 'play');
    await release(phone);
});

await step('hitting the sea ends the run; the tally and save are right', async () => {
    await clearSky(phone);
    await phone.evaluate(() => { const r = window.__game.debug.run; r.rush = 0; r.launching = false; Object.assign(r.player, { y: 2, vy: -10 }); });
    await untilMode(phone, 'over');
    await wait(700);
    const save = await saved(phone);
    const s = await state(phone);
    assert.equal(save.best, Math.floor(s.d));
    assert.equal(save.coins, s.coins + Math.floor(s.d / 10));
    assert.equal(await phone.$eval('#over-record', (e) => e.hidden), false);
    await shot(phone, 'tally');
});

await step('replay starts fresh; start over and home from pause work', async () => {
    await press(phone, '[data-screen="over"] [data-action="restart"]');
    await untilMode(phone, 'ready');
    assert.equal((await state(phone)).d, 0);
    await tapSky();
    await press(phone, '#hud [data-action="pause"]');
    await press(phone, '[data-screen="pause"] [data-action="restart"]');
    await untilMode(phone, 'ready');
    await press(phone, '#hud [data-action="pause"]');
    await press(phone, '[data-screen="pause"] [data-action="menu"]');
    await untilMode(phone, 'menu');
});

await step('shop: buy, wear and take off; boosts appear in flight', async () => {
    await phone.evaluate(() => { window.__game.store.data.coins = 1000; window.__game.store.save(); });
    await press(phone, '[data-screen="menu"] [data-action="shop"]');
    await press(phone, '.card .buy[data-id="snorkel"]');
    const saveAfterBuy = await saved(phone);
    assert.ok(saveAfterBuy.owned.includes('snorkel'));
    assert.equal(saveAfterBuy.equipped.face, undefined, 'catchables are not wearable');
    assert.ok(!(await saved(phone)).owned.includes('face'));
    await press(phone, '.card .buy[data-id="snorkel"]');
    await press(phone, '.card .buy[data-id="snorkel"]');
    await shot(phone, 'chest-wearables');
    await press(phone, '.card .buy[data-id="balloon"]');
    const save = await saved(phone);
    assert.deepEqual([...save.owned].sort(), ['balloon', 'snorkel']);
    assert.equal(save.coins, 860);
    await shot(phone, 'shop-bought');
    assert.equal(await phone.$$eval('#shop-list .card', (c) => c.length), SHOP.length);
    assert.equal(await phone.$('#shop-tabs'), null);
    assert.ok(await phone.$$eval('#shop-list img', (imgs) => imgs.every((i) => i.complete && i.naturalWidth > 0)));
    await press(phone, '[data-action="shopPlay"]');
    assert.ok(await phone.evaluate(() => window.__game.debug.run.boostsOwned.has('balloon')));
});

await step('with the snorkel you dive, controls flip, and you come back up', async () => {
    await untilMode(phone, 'ready');
    await wait(900);
    await tapSky();
    await until(phone, () => window.__game.debug.run.player.y > 3);
    await clearSky(phone);
    await phone.evaluate(() => {
        const r = window.__game.debug.run;
        r.items.push({ id: r.nextId++, kind: 'snorkel', x: r.player.x, y: r.player.y + 1, taken: false });
    });
    await until(phone, () => (window.__game.debug.run.dives ?? 0) >= 1, 'caught the snorkel');
    await phone.evaluate(() => { const r = window.__game.debug.run; r.launching = false; Object.assign(r.player, { y: 2, vy: -12 }); });
    await until(phone, () => window.__game.debug.run.underwater);
    await hover(phone, -12);
    await release(phone);
    await tapSky();
    assert.ok((await state(phone)).vy < 0, 'tap dives');
    await hover(phone, -12);
    await wait(2500);
    assert.equal(await phone.evaluate(() => window.__game.debug.environment), 'under');
    await shot(phone, 'underwater');
    await release(phone);
    await phone.evaluate(() => { const r = window.__game.debug.run; r.snacks = 0; r.props.length = r.hazards.length = 0; });
    await until(phone, () => !window.__game.debug.run.underwater);
    assert.equal((await state(phone)).over, false);
});

await step('a vehicle carries you, then lets go', async () => {
    await hover(phone);
    await clearSky(phone);
    await release(phone);
    await phone.evaluate(() => { const r = window.__game.debug.run; r.launching = false; Object.assign(r.player, { y: 20, vy: 5 }); });
    await ahead(phone, 'items', { kind: 'ride', ride: 'motorcycle' });
    await until(phone, () => window.__game.debug.run.ride?.type === 'motorcycle');
    await shot(phone, 'ride');
    await until(phone, () => !window.__game.debug.run.ride);
});

await step('progress survives a reload', async () => {
    const before = await saved(phone);
    await phone.reload();
    await phone.waitForFunction(() => window.__game);
    const after = await phone.evaluate(() => window.__game.store.data);
    assert.deepEqual([...after.owned].sort(), [...before.owned].sort());
    assert.ok(after.owned.includes('snorkel'));
});

console.log('Desktop (1280x720, keyboard and mouse)');
const desk = await open({ width: 1280, height: 720 });

await step('Enter starts, Space and left-click boost, right-click does not', async () => {
    await desk.keyboard.press('Enter');
    await untilMode(desk, 'ready');
    await desk.keyboard.press('Space');
    await untilMode(desk, 'play');
    await clearSky(desk);
    let e = (await state(desk)).snacks;
    await desk.keyboard.press('Space');
    assert.equal((await state(desk)).snacks, e - 1);
    await desk.mouse.click(600, 300);
    assert.equal((await state(desk)).snacks, e - 2);
    await desk.mouse.click(600, 300, { button: 'right' });
    assert.equal((await state(desk)).snacks, e - 2);
    assert.equal(await desk.evaluate(() => window.__game.audio.debug().state), 'running');
    assert.ok(await desk.evaluate(() => window.__game.audio.debug().played.includes('boost')));
});

await step('Escape pauses and resumes; Enter confirms in menus', async () => {
    await hover(desk);
    await desk.keyboard.press('Escape');
    await untilMode(desk, 'paused');
    await desk.keyboard.press('Escape');
    await untilMode(desk, 'play');
    await desk.keyboard.press('Escape');
    await desk.keyboard.press('Enter');
    await untilMode(desk, 'play');
    await release(desk);
});

await step('arrow keys move menu focus; resizing keeps the player on screen', async () => {
    await desk.keyboard.press('Escape');
    for (let i = 0; i < 4; i++) await desk.keyboard.press('ArrowDown');
    await desk.keyboard.press('Enter');
    await untilMode(desk, 'menu');
    await desk.keyboard.press('Enter');
    await desk.keyboard.press('Space');
    for (const [width, height] of [[2560, 800], [700, 1100], [800, 800], [1280, 720]]) {
        await desk.setViewport({ width, height });
        await hover(desk);
        await wait(900);
        const [x, y] = await desk.evaluate(() => window.__game.debug.screenPos(window.__game.debug.run.player.x, window.__game.debug.run.player.y));
        assert.ok(x > width * 0.08 && x < width * 0.5 && y > 0 && y < height, `${width}x${height}: ${x.toFixed()},${y.toFixed()}`);
        await shot(desk, `desktop-${width}x${height}`);
        await release(desk);
    }
});

await step('switching tabs away pauses and saves the run', async () => {
    await desk.evaluate(() => {
        window.__game.debug.run.coins = 7;
        Object.defineProperty(document, 'hidden', { value: true, configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
    });
    await untilMode(desk, 'paused');
    assert.ok((await saved(desk)).coins >= 7);
});

await step('a full unassisted flight by the autopilot runs cleanly', async () => {
    await phone.close();
    await desk.close();
    const page = await open({ width: 844, height: 390, isMobile: true, hasTouch: true });
    await page.evaluate(async () => { const { createBot } = await import('/src/sim/bot.js'); window.__game.debug.autopilot.bot = createBot(); });
    await press(page, '[data-action="play"]');
    await page.touchscreen.tap(520, 200);
    await until(page, () => window.__game.debug.run.distance > 80 || window.__game.debug.run.over);
    const s = await state(page);
    console.log(`      flew ${s.d.toFixed()} m, ${s.taps} jumps, ${s.bounces} bounces`);
});

await step('no console errors or warnings', async () => assert.deepEqual(errors, []));

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
