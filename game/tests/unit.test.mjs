import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRun } from '../src/sim/run.js';
import { gravityAt, tapVelocity } from '../src/sim/physics.js';
import { FAMILIES, PENDING, RECIPES, recipeFor, HAZARDS, LAYERS, PHYSICS, PROPS, RIDES, SHOP, SKY_WORLDS, WEARABLES, specialCombo } from '../src/config.js';
import { createStore, sanitize, SAVE_KEY } from '../src/core/save.js';
import { bankRun, itemState, purchase, reward } from '../src/core/progression.js';
import { existsSync } from 'node:fs';
import { ELEMENTS } from '../src/render/catalog.js';
import { playBot } from './simulate.mjs';

const BOOSTS = SHOP.filter((i) => i.kind !== 'wear');

/** A started run with an empty world, so each rule can be tested on its own. */
function bare(opts) {
    const run = createRun(opts);
    run.tap();
    run.launching = false;
    run.clouds.length = run.items.length = run.props.length = run.hazards.length = 0;
    Object.assign(run.player, { y: 15, vy: 0 });
    run.events.length = 0;
    return run;
}
const put = (run, list, o) => { const v = { id: run.nextId++, ...o }; run[list].push(v); return v; };
const itemAt = (run, kind) => put(run, 'items', { kind, x: run.player.x, y: run.player.y, taken: false });
const propAt = (run, type) => put(run, 'props', { type, x: run.player.x, y: run.player.y, r: PROPS[type].r });
const hazardAt = (run, type) => put(run, 'hazards', { type, x: run.player.x, y: run.player.y, baseY: run.player.y, r: HAZARDS[type].r, phase: 0, dead: false });
const types = (run) => run.events.map((e) => e.type);

test('the first tap bursts out of the sea without using a taco', () => {
    const run = createRun();
    assert.ok(run.player.y < 0);
    run.tap();
    assert.ok(run.player.vy > 0);
    assert.equal(run.snacks, PHYSICS.startSnacks);
    for (let i = 0; i < 120; i++) run.step();
    assert.ok(run.player.y > 8 && !run.over);
});

test('a jump costs one taco and does nothing with none left', () => {
    const run = bare();
    run.player.vy = -8;
    run.tap();
    assert.equal(run.snacks, 3);
    assert.equal(run.player.vy, PHYSICS.tapVelocity);
    run.snacks = 0;
    run.player.vy = -3;
    assert.equal(run.tap(), false);
    assert.equal(run.player.vy, -3);
    assert.ok(types(run).includes('empty'));
});

test('gravity pulls, fades in space and flips underwater', () => {
    assert.equal(gravityAt(10, false), 1);
    assert.ok(gravityAt(LAYERS.space + 1, false) < 0.6);
    assert.ok(gravityAt(LAYERS.space + 40, false) < gravityAt(LAYERS.space + 1, false));
    assert.ok(gravityAt(-5, true) < 0);
    assert.ok(tapVelocity(0, 14, -1) < 0);
});

test('clouds give free bounces', () => {
    const run = bare();
    put(run, 'clouds', { type: 'normal', x: run.player.x + 1, y: 4, w: 9 });
    Object.assign(run.player, { y: 6, vy: -8 });
    for (let i = 0; i < 80 && !run.bounces; i++) run.step();
    assert.equal(run.bounces, 1);
    assert.ok(run.player.vy > 10);
    assert.equal(run.snacks, 4);
});

test('every prop launches, and hits in a row make a combo', () => {
    for (const type of Object.keys(PROPS)) {
        const run = bare();
        propAt(run, type);
        run.step();
        assert.equal(run.bounces, 1, type);
        assert.ok(run.player.vy > 10, type);
    }
    const run = bare();
    propAt(run, 'balloon');
    run.step();
    propAt(run, 'balloon');
    run.step();
    const combo = run.events.find((e) => e.type === 'combo');
    assert.equal(combo.name, 'DOUBLE BALLOON!');
    assert.equal(run.coins, combo.bonus);
    for (let i = 0; i < 700; i++) { run.player.y = 15; run.step(); }
    assert.equal(run.chain.length, 0, 'chain expires');
});

test('tacos, sand dollars and the taco tower', () => {
    const run = bare();
    itemAt(run, 'taco');
    itemAt(run, 'coin');
    run.step();
    assert.equal(run.snacks, 5);
    assert.equal(run.coins, 1);
    itemAt(run, 'loaded');
    run.step();
    assert.equal(run.snacks, 7);
    itemAt(run, 'pile');
    run.step();
    assert.ok(run.items.filter((i) => i.kind === 'taco').length >= 20);
});

test('penguin punches forward and the prize wheel pays out', () => {
    const run = bare();
    itemAt(run, 'penguin');
    run.step();
    run.step();
    assert.ok(run.player.vx > 30);
    const seen = new Set();
    for (let seed = 1; seed <= 40; seed++) {
        const r = bare({ seed });
        itemAt(r, 'cradle');
        r.step();
        seen.add(r.events.find((e) => e.type === 'spin').prize);
    }
    assert.deepEqual([...seen].sort(), ['dollars', 'ride', 'tacos', 'turbo']);
});

test('every vehicle carries you a long way and then lets go', () => {
    for (const [type, def] of Object.entries(RIDES)) {
        const run = bare();
        if (type === 'submarine') Object.assign(run, { underwater: true, area: 'under' });
        run.mount(type);
        const x = run.player.x, taps = run.snacks;
        run.tap();
        assert.equal(run.snacks, taps, `${type}: steering is free`);
        for (let i = 0; i < 120 * def.seconds + 10; i++) { run.hazards.length = run.items.length = 0; run.step(); }
        assert.equal(run.ride, null, type);
        assert.ok(run.player.x - x > 40, `${type} ${run.player.x - x}`);
    }
});

test('a portal flings you up', () => {
    const run = bare();
    itemAt(run, 'portal');
    run.step();
    assert.ok(run.player.vy > 15 && run.spin > 0);
    assert.ok(types(run).includes('portal'));
});

test('flaming taco: Taco Turbo taps are free and ignore hazards, then end', () => {
    const run = bare();
    itemAt(run, 'golden');
    run.step();
    assert.ok(run.rush > 0);
    const snacks = run.snacks, vy = run.player.vy;
    run.tap();
    assert.equal(run.snacks, snacks);
    assert.ok(run.player.vy >= vy);
    hazardAt(run, 'bee');
    run.step();
    assert.equal(run.stun, 0);
    for (let i = 0; i < 700; i++) { run.player.y = 15; run.step(); }
    assert.equal(run.rush, 0);
});

test('hazards knock you off course; the crow blocks the view', () => {
    for (const type of Object.keys(HAZARDS)) {
        const run = bare();
        hazardAt(run, type);
        run.step();
        assert.ok(types(run).includes('hit'), type);
        assert.equal(run.player.vy, HAZARDS[type].vy, type);
        assert.equal(run.blind > 0, !!HAZARDS[type].blind);
    }
});

const fallIn = (run) => { Object.assign(run.player, { y: 1, vy: -12 }); for (let i = 0; i < 60 && !run.over && !run.underwater; i++) run.step(); };

test('falling in the sea ends the flight without a snorkel', () => {
    const run = bare();
    fallIn(run);
    assert.equal(run.over, true);
    assert.ok(types(run).includes('gameover'));
});

test('with a caught snorkel: one dive, upside-down controls, then back out', () => {
    const run = bare({ catchables: ['snorkel'] });
    // catch it once (the sky spawn, or a direct pickup) — one dive per run
    itemAt(run, 'snorkel');
    run.step();
    assert.equal(run.dives, 1);
    fallIn(run);
    assert.equal(run.underwater, true);
    assert.equal(run.snacks, 6, 'two bonus tacos on the way in');
    run.tap();
    assert.ok(run.player.vy < 0, 'a tap dives deeper');
    run.snacks = 0;
    for (let i = 0; i < 1200 && run.underwater; i++) run.step();
    assert.equal(run.underwater, false, 'floats back up');
    assert.equal(run.snacks, 1, 'one taco on the way out');
    assert.ok(run.player.vy > 15);
    run.clouds.length = run.props.length = run.hazards.length = run.items.length = 0;
    fallIn(run);
    assert.equal(run.over, true, 'only once per flight');
});

test('climbing passes through all four worlds, far apart', () => {
    const run = bare();
    for (const area of [...SKY_WORLDS.slice(1), 'harbour']) {
        Object.assign(run.player, { y: (LAYERS[area] ?? 10) + 3, vy: 0 });
        run.step();
        assert.equal(run.area, area);
    }
    assert.ok(LAYERS.sunset >= 100 && LAYERS.space >= 4 * LAYERS.sunset);
});

test('bought things appear in the sky; unbought ones never do', () => {
    const tour = (boosts) => {
        const seen = new Set();
        for (const height of [6, 20, 160, 340, 560]) {
            for (const seed of [9, 10, 11, 12]) {
                const run = createRun({ seed, boosts });
                run.tap();
                for (let i = 0; i < 150; i++) {
                    run.ride = null;
                    Object.assign(run.player, { y: height, vy: 0 });
                    run.player.x += 30;
                    run.step();
                    run.props.forEach((p) => seen.add(p.type));
                    run.items.forEach((it) => it.ride && seen.add(it.ride));
                }
            }
        }
        return seen;
    };
    const none = tour([]);
    assert.ok([...none].filter((id) => PROPS[id]).every((id) => PROPS[id].free));
    assert.ok(![...none].some((id) => RIDES[id]?.price));
    const all = tour(BOOSTS.map((b) => b.id));
    for (const b of BOOSTS.filter((b) => (PROPS[b.id]?.area ?? '') !== 'under' && b.id !== 'submarine' && b.kind !== 'catch')) assert.ok(all.has(b.id), b.id);
});

test('the world is endless and stays a bounded size', () => {
    const run = bare({ seed: 3 });
    for (let i = 0; i < 400; i++) { Object.assign(run.player, { y: 20, vy: 0 }); run.player.x += 30; run.step(); }
    assert.ok(run.distance > 11000);
    assert.ok(run.clouds.length < 90 && run.items.length < 600 && run.props.length < 150 && run.hazards.length < 150);
});

test('shop: locked, buy, wear, take off', () => {
    const save = sanitize(null);
    assert.equal(itemState(save, 'snorkel').status, 'locked');
    assert.equal(purchase(save, 'snorkel'), null);
    save.coins = 500;
    assert.equal(purchase(save, 'snorkel'), 'bought');
    assert.equal(save.coins, 400);
    assert.equal(save.equipped.face, undefined, 'catchables are not a wearable');
    assert.equal(purchase(save, 'snorkel'), null, 'bought catchables cannot be un-bought');
    assert.equal(purchase(save, 'balloon'), 'bought');
    assert.equal(itemState(save, 'balloon').status, 'active');
    assert.equal(purchase(save, 'balloon'), null);
});

test('at least 50 distinct 3D elements, each shop item with a price, text and picture', () => {
    assert.ok(Object.keys(ELEMENTS).length >= 50);
    for (const item of SHOP) assert.ok(item.name && item.desc && item.price > 0, item.id);
    for (const id of [...Object.keys(ELEMENTS), ...WEARABLES.map((w) => w.id)]) assert.ok(existsSync(new URL(`../assets/thumbs/${id}.png`, import.meta.url)), id);
    for (const id of [...Object.keys(PROPS), ...Object.keys(RIDES), ...Object.keys(HAZARDS)]) assert.ok(ELEMENTS[id] || PENDING.includes(id), id);
});

test('rewards are banked once; the crown adds a quarter', () => {
    const save = sanitize(null);
    const run = bare();
    run.coins = 10;
    run.distance = 205;
    assert.equal(bankRun(save, run), 30);
    assert.equal(bankRun(save, run), 0);
    assert.equal(save.best, 205);
    assert.equal(reward({ coins: 10, distance: 205, worn: new Set(['crown']) }), 37);
});

test('saves persist, and bad or old data is repaired', () => {
    const memory = new Map();
    const storage = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v) };
    const store = createStore(storage);
    store.data.coins = 1000;
    purchase(store.data, 'santahat');
    store.save();
    assert.equal(createStore(storage).data.equipped.head, 'santahat');
    memory.set(SAVE_KEY, '{nope');
    assert.equal(createStore(storage).data.coins, 0);
    const old = sanitize({ version: 1, coins: 50, best: 900, owned: { skins: ['mint'] }, equipped: { head: 'crown' } });
    assert.deepEqual([old.coins, old.best, old.owned, old.equipped], [50, 900, [], {}]);
});

test('the autopilot can play: flights last, and everything bought goes further', () => {
    const median = (opts) => Array.from({ length: 30 }, (_, i) => playBot(i + 1, opts).distance).sort((a, b) => a - b)[15];
    const plain = median({});
    assert.ok(plain > 200, `${plain}`);
    assert.ok(median({ boosts: BOOSTS.filter((b) => b.kind !== 'catch').map((b) => b.id), wearing: ['parachute', 'helmet', 'witch'], catchables: ['snorkel'] }) > plain * 1.5);
});

test('tacos are capped at twelve', () => {
    assert.equal(PHYSICS.maxSnacks, 12);
    const run = bare();
    run.snacks = 11;
    itemAt(run, 'loaded');
    run.step();
    assert.equal(run.snacks, 12);
});

test('three matching objects in a row make a special combo', () => {
    const run = bare();
    for (const type of ['money', 'monkey', 'toilet']) { run.player.y = 15; propAt(run, type); run.step(); }
    const special = run.events.filter((e) => e.type === 'combo').at(-1);
    assert.ok(special.special);
    assert.equal(special.name, 'DOUBLE MONEY MONKEY TOILET!');
    assert.ok(special.bonus >= PHYSICS.specialBonus);
});

test('any three different members of a family make its special combo', () => {
    assert.equal(specialCombo(['cow', 'egg', 'pumpkin']), 'Barnyard Bash');
    assert.equal(specialCombo(['soap', 'ducky', 'plunger']), 'Squeaky Clean');
    assert.equal(specialCombo(['cow', 'cow', 'egg']), undefined);
    assert.equal(specialCombo(['cow', 'soap', 'egg']), undefined);
    for (const { items } of FAMILIES) for (const id of items) assert.ok(PROPS[id], id);
});

const power = (run, kind) => put(run, 'items', { kind, x: run.player.x, y: run.player.y, taken: false });
const flying = () => { const run = createRun({ seed: 3 }); run.tap(); for (const k of ['clouds', 'items', 'props', 'hazards']) run[k].length = 0; Object.assign(run.player, { x: 20, y: 14, vy: 0 }); run.launching = false; run.snacks = 2; return run; };

test('combos climb three, four and five steps with bigger rewards', () => {
    const run = flying();
    const tiers = [];
    for (const kind of ['loaded', 'espresso', 'loaded', 'espresso', 'loaded']) {
        for (const k of ['clouds', 'items', 'props', 'hazards']) run[k].length = 0;
        power(run, kind);
        run.events.length = 0;
        run.step();
        tiers.push(run.events.find((e) => e.type === 'ladder')?.tier);
    }
    assert.deepEqual(tiers, [undefined, undefined, 'Triple', 'Quad', 'Penta']);
    assert.ok(run.shield && run.rush > 0);
});

test('a named run is recognised in any order, longest first', () => {
    assert.equal(recipeFor(['penguin', 'espresso', 'loaded']).name, 'Rocket Breakfast');
    assert.equal(recipeFor(['espresso', 'pile', 'loaded', 'penguin']).name, 'Grand Buffet');
    assert.equal(recipeFor(['espresso', 'espresso', 'loaded']), undefined);
    for (const r of RECIPES) assert.ok(r.steps.length >= 3 && r.steps.length <= 5, r.name);
});

test('pending sea creatures stay out until they are approved', () => {
    const kinds = (available) => {
        const seen = new Set();
        for (let seed = 1; seed < 6; seed++) {
            const run = createRun({ seed, available });
            for (let x = 0; x < 1500; x += 60) {
                run.tap(); run.underwater = true; Object.assign(run.player, { x, y: -15, vy: 0 });
                run.step();
                for (const o of [...run.items, ...run.hazards]) seen.add(o.kind || o.type);
            }
        }
        return seen;
    };
    const locked = kinds([]);
    assert.ok(PENDING.every((id) => !locked.has(id)));
    const open = kinds(PENDING);
    assert.ok(PENDING.every((id) => open.has(id)), PENDING.filter((id) => !open.has(id)).join());
});

test('a bubble shield takes one hit; the crow warns, then dives', () => {
    const run = flying();
    run.shield = true;
    put(run, 'hazards', { type: 'bee', x: run.player.x, y: run.player.y, baseY: run.player.y, phase: 0, r: 0.7 });
    run.step();
    assert.ok(!run.shield && run.stun === 0);
    put(run, 'hazards', { type: 'crow', x: run.player.x + 18, y: run.player.y + 6, baseY: run.player.y + 6, phase: 0, r: 0.8 });
    const crow = run.hazards.at(-1);
    run.step();
    assert.equal(crow.mood, 'alert');
    for (let i = 0; i < 90; i++) { run.player.y = 14; run.player.vy = 0; run.step(); }
    assert.ok(crow.y < 19);
});
