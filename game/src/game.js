/** Game controller: owns the state machine, the camera and the glue between sim and view. */
import * as pc from '../vendor/playcanvas.min.mjs';
import { AREAS, HAZARDS, PHYSICS, RIDES, SHOP, WEARABLES } from './config.js';
import { createStore } from './core/save.js';
import { bankRun, boostList, catchList, itemState, purchase, reward, wornList } from './core/progression.js';
import { createAudio } from './core/audio.js';
import { createInput } from './core/input.js';
import { createRun } from './sim/run.js';
import { createAssets } from './render/assets.js';
import { createCreature } from './render/narly.js';
import { createEnvironment } from './render/environment.js';
import { createParticles } from './render/particles.js';
import { createWorldView, elementModel } from './render/world-view.js';
import { createUI } from './ui/ui.js';
import { createAmbience } from './render/ambience.js';
import { createShopStage } from './render/shopstage.js';
import { createIntro } from './render/intro.js';
import { ELEMENTS } from './render/catalog.js';
import { NEW_IDS, variantFor, saveVariant } from './core/variants.js';

const FOV = 35;
const RAINBOW = ['#ff4d6d', '#ffa23a', '#ffe93a', '#4ce07a', '#3ab8ff', '#9a6bff'];
const SHOP_DEPTH = 6;                        // the shop is floated on a bright sky
const DYING = 2.6;                          // seconds from hitting the water
const WORDS = ['BOING!', 'WHEE!', 'BONK!', 'SPROING!', 'YAHOO!', 'POW!'];

export function createGame(app, canvas) {
    let storage = null;
    try { storage = window.localStorage; } catch { /* storage blocked: play without saving */ }
    const store = createStore(storage);
    const audio = createAudio(() => store.data.settings);
    const assets = createAssets(app);
    const particles = createParticles(app);

    const camera = new pc.Entity('camera');
    camera.addComponent('camera', { fov: FOV, nearClip: 1, farClip: 260, clearColor: new pc.Color(0.3, 0.6, 0.95), toneMapping: pc.TONEMAP_NEUTRAL });
    camera.camera.layers = camera.camera.layers.filter((l) => l !== pc.LAYERID_SKYBOX);   // we paint our own sky
    app.root.addChild(camera);
    const environment = createEnvironment(app, assets, camera, particles);
    const world = createWorldView(app, assets, particles, (id) => variantFor(store.data, id));
    const ambience = createAmbience(app, assets, particles, (x, s) => environment.splash(x, s));
    const stage = createShopStage(app, assets, particles, canvas);
    const intro = createIntro(app, assets, particles);

    let run, creature, creatureKey, preview = null;
    let mode = 'menu';            // menu | shop | ready | play | paused | dying | over
    let settingsFrom = 'menu';
    let pull = 0, lean = 0;
    let accumulator = 0, clock = 0, shake = 0, deathTimer = 0, countdown = 0;
    let previousBest = 0, seed = Date.now() % 100000, trailClock = 0, framed = false;
    const view = { x: 0, y: 6, width: 10, height: 13, dist: 20, offset: undefined, under: false, submerged: false };
    const fall = { y: 0, vy: 0 };
    const autopilot = { bot: null };
    let mount = null, scramble = 0, wake = 0, shopItem = null, iced = false, words = 0;
    // Where he lands, NARLY is frozen into a block of ice.
    const icePane = assets.vertexMaterial({ gloss: 0.92, specular: 0.55, glow: 0.55, opacity: 0.54, fog: false });
    const ice = assets.model('sky:icecube', (b) => b.rbox((p) => (p[1] > 1.2 ? '#ffffff' : p[1] < -1 ? '#8fd8f2' : '#d4f4ff'), 4.7, 3.5, 2.8, {}, 0.22), icePane);
    const frost = assets.model('sky:frost', (b) => {
        const edge = (w, h, d, pos) => b.rbox('#ffffff', w, h, d, { pos, finish: 'glow' }, 0.9);
        for (const y of [-1.7, 1.7]) for (const z of [-1.34, 1.34]) edge(4.5, 0.1, 0.1, [0, y, z]);
        for (const x of [-2.3, 2.3]) for (const z of [-1.34, 1.34]) edge(0.1, 3.3, 0.1, [x, 0, z]);
        for (const x of [-2.3, 2.3]) for (const y of [-1.7, 1.7]) edge(0.1, 0.1, 2.6, [x, y, 0]);
        for (const [x, y, len] of [[-1.7, 1.2, 0.9], [-1.25, 1.35, 0.45], [1.8, -0.9, 0.7]]) b.rbox('#ffffff', 0.12, len, 0.04, { pos: [x, y - 0.2, 1.42], rot: [0, 0, -38], finish: 'glow' }, 0.9);
        for (let i = 0; i < 9; i++) b.sphere('#f4feff', 0.34 + (i % 3) * 0.12, { pos: [-2.1 + i * 0.53, -1.72, 0.9 - (i % 2) * 0.5], scale: [1.3, 0.7, 1], finish: 'matte' }, 12);
    }, null);
    ice.enabled = frost.enabled = false;

    /** Put the block around a point; `size` pops from big to 1 as the water freezes. */
    function placeIce(x, y, size) {
        for (const e of [ice, frost]) {
            e.enabled = true;
            e.setPosition(x, y, 0);
            e.setLocalScale(size, size, size);
            e.setEulerAngles(9, -17, 0);
        }
    }

    /** Ask for the whole screen, held sideways on phones. Silently does nothing where not allowed. */
    async function fillScreen() {
        if (navigator.webdriver) return;                        // automated tests keep their own viewport
        try {
            if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
            await screen.orientation?.lock?.('landscape');
        } catch { /* embedded frames and some browsers refuse: the game still fills its window */ }
    }

    function dress(wearing) {
        const variants = Object.fromEntries(wearing.map((id) => [id, variantFor(store.data, id)]));
        const key = wearing.map((id) => `${id}:${variants[id] ?? 0}`).sort().join();
        if (creatureKey === key) return;
        creature?.destroy();
        creature = createCreature(app, assets, wearing, variants);
        creatureKey = key;
    }

    function showPreview(id) {
        shopItem = SHOP.find((i) => i.id === id) || null;
        stage.turn(0);
        preview?.destroy();
        preview = null;
        const wearing = wornList(store.data);
        const item = WEARABLES.find((w) => w.id === id);
        if (item) dress([...wearing.filter((w) => WEARABLES.find((x) => x.id === w).slot !== item.slot), id]);
        else {
            dress(wearing);
            if (SHOP.some((i) => i.id === id)) preview = elementModel(assets, id, variantFor(store.data, id));
        }
    }

    /** Portals shuffle NARLY's outfit for a few seconds. */
    function shuffleOutfit() {
        const bySlot = {};
        for (const w of WEARABLES) (bySlot[w.slot] ||= []).push(w.id);
        const slots = Object.values(bySlot).sort(() => Math.random() - 0.5).slice(0, 3);
        dress(slots.map((list) => list[Math.floor(Math.random() * list.length)]));
        scramble = 7;
    }

    /** Show (or hide) the vehicle under NARLY. */
    function setMount(id) {
        mount?.destroy();
        mount = id ? elementModel(assets, id) : null;
    }

    function bank() {
        if (run && bankRun(store.data, run) >= 0 && run.started) store.save();
    }

    function newRun() {
        bank();
        run = createRun({ seed: ++seed, boosts: boostList(store.data), wearing: wornList(store.data), catchables: catchList(store.data), best: store.data.best, available: Object.keys(ELEMENTS) });
        previousBest = store.data.best;
        accumulator = 0;
        shake = 0;
        view.offset = undefined;
        framed = false;
        world.clear();
        particles.clear();
        ui.clearMessages();
        preview?.destroy();
        preview = null;
        setMount(null);
        scramble = 0;
        dress(wornList(store.data));
        ui.blind(null);
        iced = false;
        environment.reset('harbour', gameView(run.player));
        audio.setSong('harbour');
    }

    function go(next, screen = next) {
        mode = next;
        ui.show(screen);
    }

    function toMenu() {
        newRun();
        ui.menu(store.data);
        intro.restart();
        go('menu');
    }

    function ready() {
        newRun();
        go('ready', 'hud');
        ui.hint(store.data.settings.hints ? 'TAP! (or press Space)' : 'TAP!');
        ui.hud(run, store.data);
    }

    function doBoost() {
        if (mode === 'ready') mode = 'play';
        if (mode !== 'play') return;
        run.tap();
        handleEvents();
    }

    function pause() {
        const resuming = mode === 'paused' && countdown > 0;
        if (mode !== 'play' && mode !== 'ready' && !resuming) return;
        countdown = 0;
        ui.countdown('');
        go('paused', 'pause');
        audio.play('click');
    }

    function resume() {
        if (mode !== 'paused') return;
        ui.show('hud');
        if (!run.started) { mode = 'ready'; return; }
        countdown = 1.2;
    }

    function escape() {
        if (ui.screen === 'settings') actions.closeSettings();
        else if (ui.screen === 'help') actions.closeHelp();
        else if (ui.screen === 'shop') actions.closeShop();
        else if (mode === 'paused' && ui.screen === 'pause') resume();
        else pause();
    }

    const click = () => audio.play('click');
    const toggle = (key) => { store.data.settings[key] = !store.data.settings[key]; store.save(); click(); ui.settings(store.data); };
    const actions = {
        inRun: () => mode === 'paused',
        play: () => { click(); fillScreen(); ready(); },
        restart: () => { click(); ready(); },
        menu: () => { click(); toMenu(); },
        pause,
        resume: () => { click(); resume(); },
        settings: () => { click(); settingsFrom = ui.screen; ui.settings(store.data); ui.show('settings'); },
        closeSettings: () => { click(); ui.show(settingsFrom); },
        help: () => { click(); ui.show('help'); },
        closeHelp: () => { click(); ui.show('settings'); },
        shop: () => {
            click();
            if (mode === 'over') newRun(); // a fresh stage for the preview
            view.offset = undefined;
            environment.reset('harbour', view);
            framed = false;
            go('shop');
            showShop(undefined, true);
        },
        closeShop: () => { click(); toMenu(); },
        shopPlay: () => { click(); fillScreen(); ready(); },
        fullscreen: () => { click(); if (document.fullscreenElement) document.exitFullscreen(); else fillScreen(); },
        select: (el) => { click(); showShop(el.dataset.id); },
        variant: (el) => {
            const id = el.dataset.id, v = Number(el.dataset.v);
            if (!NEW_IDS.includes(id)) return;
            saveVariant(store.data, id, v);
            store.save();
            click();
            dress(wornList(store.data));
            world.clear();          // re-render the sky with the new variant
            showShop(id);
            showPreview(id);
        },
        buy: (el) => {
            const id = el.dataset.id;
            const result = purchase(store.data, id);
            if (!result) return;
            store.save();
            audio.play(result === 'bought' ? 'purchase' : 'click');
            showShop(id);
            if (result === 'removed') dress(wornList(store.data));
            if (result === 'bought') {
                particles.burst(run.player.x, SHOP_DEPTH, { colors: ['#ffd23e', '#ffffff', '#ff7fd0'], shape: 'star', n: 26, speed: 8, g: 6 });
                creature.trigger('bounce');
            }
        },
        toggleShake: () => toggle('shake'),
        toggleHints: () => toggle('hints'),
        toggleQuality: () => {
            store.data.settings.quality = store.data.settings.quality === 'high' ? 'low' : 'high';
            applyQuality(); store.save(); click(); ui.settings(store.data);
        },
        reset: (el) => {
            if (!el.dataset.armed) { el.dataset.armed = '1'; el.textContent = 'Tap again to erase'; click(); return; }
            run.started = false; // nothing from an abandoned flight should survive the wipe
            store.reset();
            click(); toMenu();
        }
    };
    const ui = createUI(actions);

    function showShop(select, fresh) {
        const selected = ui.shop(store.data, { select, fresh });
        showPreview(selected);
    }

    for (const [id, key] of [['set-music', 'music'], ['set-sfx', 'sfx']]) {
        const input = document.getElementById(id);
        input.addEventListener('input', () => { store.data.settings[key] = input.value / 100; audio.apply(); store.save(); });
        input.addEventListener('change', click);
    }

    function resize() {
        app.resizeCanvas(window.innerWidth, window.innerHeight);
        framed = false;
        view.offset = undefined;
    }

    function applyQuality() {
        const high = store.data.settings.quality === 'high';
        app.graphicsDevice.maxPixelRatio = high ? Math.min(window.devicePixelRatio || 1, 2) : 1;
        environment.setShadows(high);
        resize();
    }

    function screenPos(x, y) {
        const p = camera.camera.worldToScreen(new pc.Vec3(x, y, 0));
        return [p.x, p.y];
    }

    function handleEvents() {
        for (const e of run.events) {
            const p = run.player;
            switch (e.type) {
            case 'start':
                audio.play('start');
                creature.trigger('boost');
                shake = 0.5;
                splashFx(p.x, 30);
                ui.hint('');
                if (store.data.settings.hints && store.data.runs < 3) ui.banner('TAP TO JUMP', 'Each jump uses one taco. Save them for when you fall!', 'tip');
                break;
            case 'tap':
                audio.play('boost');
                creature.trigger('boost');
                shake = Math.max(shake, 0.14);
                for (let i = 0; i < 10; i++) particles.emit({ x: p.x - 0.4 + Math.random() * 0.8, y: p.y + (e.underwater ? 0.8 : -0.8), vx: (Math.random() - 0.5) * 5 + p.vx * 0.3, vy: (e.underwater ? 1 : -1) * (4 + Math.random() * 6), size: 0.45, grow: 0.8, life: 0.45, color: i % 2 ? '#ffffff' : '#bff7ee', shape: e.underwater ? 'ring' : 'circle' });
                break;
            case 'rushTap':
                audio.play('coin', 8);
                creature.trigger('boost');
                particles.burst(p.x, p.y - 0.8, { colors: RAINBOW, shape: 'star', n: 8, speed: 6, size: 0.45, life: 0.5, g: 8 });
                break;
            case 'empty':
                audio.play('empty');
                ui.toast('Out of tacos!', '#ffd2d2');
                break;
            case 'bounce':
                audio.play('bounce');
                creature.trigger('bounce');
                for (let i = 0; i < 14; i++) particles.emit({ x: e.x + (Math.random() - 0.5) * 2.6, y: e.y, z: 0.6, vx: (Math.random() - 0.5) * 7, vy: Math.random() * 2.4, size: 0.9 + Math.random() * 0.9, grow: 1.4, life: 0.6, color: '#fff6e0', alpha: 0.55, shape: 'glow' });
                particles.burst(e.x, e.y, { colors: ['#ffffff'], n: 12, speed: 6, size: 0.5, g: 10 });
                break;
            case 'prop':
                audio.play('spring');
                creature.trigger('bounce');
                shake = Math.max(shake, 0.35);
                ui.popup(WORDS[words++ % WORDS.length], ...screenPos(e.x, e.y + 1.8), 'boing');
                particles.burst(e.x, e.y, { colors: RAINBOW, shape: 'ring', n: 10, speed: 11, size: 0.7, life: 0.4, g: 0 });
                particles.burst(e.x, e.y, { colors: ['#ffffff', '#ffe14d', '#7ee8ff'], shape: 'star', n: 16, speed: 9, size: 0.5, g: 6 });
                break;
            case 'combo':
                audio.play('combo');
                creature.trigger('joy');
                ui.banner(e.name, e.special ? `SPECIAL COMBO · +${e.bonus} sand dollars · +2 tacos` : `+${e.bonus} sand dollars`, 'combo');
                shake = Math.max(shake, 0.6);
                particles.burst(p.x, p.y, { colors: RAINBOW, shape: 'star', n: 16 * e.size, speed: 15, size: 0.65, life: 1, g: 0 });
                break;
            case 'ladder':
                if (e.steps >= 2) audio.play('ladder', e.steps);
                if (e.recipe) {
                    ui.banner(`${e.recipe.toUpperCase()}!`, `${e.length}-STEP COMBO · +${e.bonus} sand dollars · +${e.length - 1} tacos`, 'combo');
                    particles.burst(p.x, p.y, { colors: RAINBOW, shape: 'star', n: 56, speed: 18, size: 0.7, life: 1.2, g: 0 });
                    shake = Math.max(shake, 0.7);
                } else if (e.tier) {
                    ui.toast(`${e.tier.toUpperCase()} COMBO +${e.bonus}`, ['#fff2a8', '#aef6ff', '#ffc2f4', '#ffd07a'][Math.min(e.steps, 6) - 3]);
                    particles.burst(p.x, p.y, { colors: RAINBOW, shape: 'ring', n: 8 * e.steps, speed: 7 + e.steps, size: 0.5, life: 0.8, g: 0 });
                }
                break;
            case 'shield':
                audio.play('shieldPop');
                ui.toast('SHIELD SAVED YOU!', '#bff4ff');
                particles.burst(e.x, e.y, { colors: ['#bff4ff', '#ffffff'], shape: 'ring', n: 30, speed: 12, size: 0.6, g: 0 });
                break;
            case 'alert':
                audio.play(e.hazard === 'crow' ? 'caw' : 'warn');
                break;
            case 'pickup':
                if (e.kind !== 'coin') creature.trigger('joy');
                if (e.kind === 'snorkel') {
                    dress([...wornList(store.data), 'snorkel']);
                    audio.play('rocketBoost');
                    ui.toast('SNORKEL!', '#bff4ff');
                    particles.burst(e.x, e.y, { colors: ['#bff4ff', '#ffffff', '#7fe4ff'], shape: 'ring', n: 30, speed: 9, size: 0.55, life: 0.7, g: 0 });
                    break;
                }
                if (e.kind === 'taco') {
                    audio.play('energy');
                    particles.burst(e.x, e.y, { colors: ['#ffc94a', '#7ed957', '#ff6b4a'], n: 8, speed: 5, size: 0.3, life: 0.4, g: 6 });
                } else if (e.kind === 'coin') {
                    audio.play('coin', 2);
                    particles.burst(e.x, e.y, { colors: ['#ffe7a8', '#ffffff'], shape: 'star', n: 5, speed: 4, size: 0.35, life: 0.4, g: 2 });
                } else if (e.kind === 'pile' || e.kind === 'dreidel') {
                    audio.play('rare');
                    ui.toast(e.kind === 'pile' ? 'TACO TOWER!' : 'DREIDEL BURST!', '#ffe08a');
                    shake = Math.max(shake, 0.6);
                    particles.burst(e.x, e.y, { colors: ['#ffc94a', '#7ed957', '#ff6b4a', '#ffffff'], shape: 'square', n: 46, speed: 14, size: 0.55, life: 1, g: 10 });
                } else if (e.kind === 'espresso') {
                    audio.play('turbo');
                    ui.toast('ESPRESSO DASH!', '#ffd9a8');
                } else if (e.kind === 'loaded') {
                    audio.play('energy');
                    ui.toast('+2 TACOS', '#d8ffb0');
                } else if (e.kind === 'penguin') {
                    audio.play('smash');
                    ui.toast('PENGUIN PUNCH!', '#bfe8ff');
                    shake = 1;
                } else if (e.kind === 'bubble') {
                    audio.play('shield');
                    ui.toast('BUBBLE SHIELD!', '#bff4ff');
                } else if (e.kind === 'starfish') {
                    audio.play('magnet');
                    ui.toast('STARFISH MAGNET!', '#ffd9a0');
                } else if (e.kind === 'seahorse') {
                    audio.play('turbo');
                    ui.toast('SEAHORSE DASH!', '#c8ffb0');
                } else if (e.kind === 'pearl' || e.kind === 'chest') {
                    audio.play('rare');
                    ui.toast(e.kind === 'pearl' ? 'PEARL! +25' : 'SUNKEN TREASURE!', '#ffe08a');
                } else if (e.kind === 'coffin') {
                    audio.play('turbo');
                    ui.toast('COFFIN SURF!', '#b8fff4');
                }
                break;
            case 'spin': {
                const prizes = { tacos: '+10 TACOS', dollars: '+50 SAND DOLLARS', turbo: 'TACO TURBO', ride: 'BROOMSTICK' };
                audio.play('rare');
                ui.banner('SPIN TO WIN', prizes[e.prize], 'combo');
                shake = 0.6;
                particles.burst(e.x, e.y, { colors: RAINBOW, shape: 'square', n: 40, speed: 13, size: 0.5, life: 1, g: 8 });
                break;
            }
            case 'portal':
                audio.play('rainbow');
                ui.banner('PORTAL!', 'Outfit shuffle', 'combo');
                shake = 0.6;
                particles.burst(p.x, p.y, { colors: RAINBOW, shape: 'ring', n: 40, speed: 14, size: 0.7, life: 0.9, g: 0 });
                shuffleOutfit();
                break;
            case 'ride':
                audio.play('rocket');
                setMount(e.ride);
                ui.toast(`${RIDES[e.ride].name.toUpperCase()}!`, '#fff2a8');
                shake = 0.5;
                particles.burst(p.x, p.y, { colors: ['#fff2a8', '#ffffff'], shape: 'star', n: 30, speed: 12, size: 0.6, g: 0 });
                break;
            case 'rideTap':
                audio.play('boost');
                creature.trigger('boost');
                break;
            case 'rideEnd':
                audio.play('boost');
                setMount(null);
                particles.burst(p.x, p.y - 1, { colors: ['#ffffff'], n: 20, speed: 8, size: 0.6, g: 4 });
                break;
            case 'rush':
                audio.play('rainbow');
                ui.banner('TACO TURBO!', 'Tap fast: nothing can stop you', 'combo');
                shake = 0.7;
                particles.burst(p.x, p.y, { colors: RAINBOW, shape: 'star', n: 60, speed: 16, size: 0.7, life: 1.1, g: 0 });
                break;
            case 'hit':
                audio.play('hit');
                shake = Math.max(shake, 0.8);
                particles.burst(e.x, e.y, { colors: ['#ff4d6d', '#ffffff', '#555a80'], n: 20, speed: 9 });
                if (e.hazard === 'crow') { audio.play('caw'); particles.burst(e.x, e.y, { colors: ['#1d1a30', '#3a3458'], shape: 'square', n: 34, speed: 11, size: 0.45, life: 1.1, g: 6 }); }
                ui.toast(`${HAZARDS[e.hazard].name}!`, '#ff8a9a');
                break;
            case 'smash':
                audio.play('smash');
                particles.burst(e.x, e.y, { colors: ['#ffd23e', '#ffffff', '#ff8a2a'], shape: 'square', n: 24, speed: 12 });
                break;
            case 'dive':
                audio.play('dive');
                splashFx(e.x, 36);
                setArea('under');
                break;
            case 'surface':
                audio.play('surface');
                splashFx(e.x, 36);
                break;
            case 'area':
                setArea(e.id);
                break;
            case 'record':
                audio.play('record');
                ui.banner('NEW RECORD!', 'Keep going!', 'record');
                particles.burst(p.x + 3, p.y + 4, { colors: RAINBOW, shape: 'square', n: 60, speed: 13, life: 1.4, g: 9 });
                break;
            case 'gameover':
                die(e);
                break;
            }
        }
        run.events.length = 0;
    }

    function setArea(id) {
        environment.set(id, view);
        audio.setSong(id);
        audio.play('environment');
        ui.banner(AREAS[id].name, AREAS[id].blurb, 'world');
    }

    function splashFx(x, n) {
        environment.splash(x, 1);
        for (let i = 0; i < n; i++) particles.emit({ x: x + (Math.random() - 0.5) * 2, y: 0.3, z: 1, vx: (Math.random() - 0.5) * 10, vy: 4 + Math.random() * 12, g: 24, size: 0.3 + Math.random() * 0.45, life: 1, color: i % 3 ? '#d9f6ff' : '#ffffff' });
    }

    function die(e) {
        mode = 'dying';
        deathTimer = DYING;
        iced = false;
        fall.y = 0;
        fall.vy = 0;
        shake = 0.9;
        ui.hint('');
        // the splash lands the very moment he drops in
        environment.splash(e.x, 1.35);
        for (let i = 0; i < 42; i++) particles.emit({ x: e.x + (Math.random() - 0.5) * 2.2, y: 0.3, z: 1, vx: (Math.random() - 0.5) * 10, vy: 4 + Math.random() * 14, g: 24, size: 0.3 + Math.random() * 0.5, life: 1.05, color: i % 3 ? '#d9f6ff' : '#ffffff' });
        bank();
    }

    function finish() {
        const isRecord = Math.floor(run.distance) > previousBest;
        ui.gameOver({ affordable: SHOP.some((i) => itemState(store.data, i.id).status === 'available'), distance: run.distance, earned: reward(run), best: store.data.best, isRecord, total: store.data.coins });
        world.clear();
        particles.clear();
        ui.clearMessages();
        go('over');
        framed = false;             // cut straight to the end-screen framing
    }

    function trail() {
        const p = run.player;
        if (run.rush > 0 || p.bonus > 6 || p.vx > 23) {
            // A fluent ribbon arc streaming behind NARLY — one smooth sweep of colour, not stacked squares.
            const ribbon = ['#8a63ff', '#3ab8ff', '#4ce07a', '#ffe93a', '#ff9a2e'];
            for (let i = 0; i < 4; i++) {
                const x = p.x - 0.9 - i * 1.55;
                const y = p.y - 0.5 + Math.sin((p.x - i * 1.5) * 0.42 + clock * 5.2) * 0.9;
                particles.emit({ x, y, z: -0.6, size: 1.05 - i * 0.16, life: 0.42, color: ribbon[i % ribbon.length], alpha: 0.9, shape: 'glow' });
            }
            if (Math.random() < 0.75) particles.emit({ x: p.x - 2.2, y: p.y + (Math.random() - 0.5) * 2.4, z: 0.9, size: 0.16 + Math.random() * 0.1, life: 0.5, color: '#ffffff', shape: 'star' });
        }
        const flame = () => ['#ffdd55', '#ff8a2a', '#ff3b2a'][Math.floor(Math.random() * 3)];
        if (run.rush > 0) {     // Taco Turbo: the tusk burns like a rocket
            const tip = creature.tuskTip();
            for (let i = 0; i < 4; i++) particles.emit({ x: tip.x - Math.random() * 1.4, y: tip.y - Math.random() * 0.5, z: tip.z, vx: p.vx - 9, vy: p.vy + (Math.random() - 0.5) * 3, size: 0.7, grow: -1.4, life: 0.25, color: flame() });
        }
        if (run.ride?.type === 'rocket') particles.emit({ x: p.x - 2.6, y: p.y - 1.1, vx: -4, size: 1, grow: -1.5, life: 0.35, color: flame() });
        if (p.bonus > 7 || Math.random() < (p.vx - 14) / 16) for (let i = 0; i < 2; i++) particles.emit({ x: p.x + Math.random() * 14 - 3, y: p.y + (Math.random() - 0.5) * 12, z: -2, vx: -12, size: 0.16, life: 0.3, color: '#ffffff', alpha: 0.8 });
    }

    function distanceFor(height) { return height / 2 / Math.tan((FOV / 2) * pc.math.DEG_TO_RAD); }

    /**
     * Camera framing for gameplay. The player climbs up, so while he rises the camera
     * looks *up* ahead of him — more sky in frame, player tucked toward the bottom —
     * so a big launch never shoots him out of view. When he falls, the camera looks
     * slightly down at what's coming, and it never lets him leave the frame.
     */
    function gameView(p) {
        const aspect = window.innerWidth / window.innerHeight;
        const height = Math.max(24, 19 / aspect) * (run?.ride ? 1.2 : 1);
        const width = height * aspect;
        const dist = distanceFor(height);
        const floor = height / 2 - 3.5;
        if (run?.underwater) {
            return { height, width, dist, x: p.x + width * 0.23, y: Math.min(5 - height / 2, p.y + height * 0.12) };
        }
        if (!run?.started) {
            return { height, width, dist, x: p.x + width * 0.23, y: p.y + height * 0.08 };   // waiting deep under the waves
        }
        const rising = p.vy > 1;
        const lead = rising ? 0.30 : -0.10;   // camera above player (look up) when rising
        const y = Math.max(floor, p.y + height * lead);
        return { height, width, dist, x: p.x + width * 0.23, y };
    }

    /** Close-up framing for menu and shop; fx/fy are where the creature sits on screen. */
    function stageView(p) {
        const w = window.innerWidth, h = window.innerHeight, aspect = w / h, side = aspect >= 1.45;
        const shop = mode === 'shop';
        const height = shop ? Math.max(11, 21 / aspect) : side ? 9.5 : Math.max(14, 9 / aspect);
        const width = height * aspect;
        const fx = shop ? 0.12 : side ? 0.66 : 0.5;
        const fy = shop ? 0.55 : side ? 0.5 : 0.6;
        return { height, width, x: p.x + width * (0.5 - fx), y: p.y - height * (0.5 - fy) };
    }

    /** Results: place the frozen NARLY exactly where the screen layout leaves room for him. */
    function tallyView(p) {
        const w = window.innerWidth, h = window.innerHeight, aspect = w / h;
        const box = document.getElementById('over-ice').getBoundingClientRect();
        const width = (5.5 * w) / Math.max(40, box.width), height = width / aspect;
        const fx = (box.left + box.width / 2) / w, fy = (box.top + box.height / 2) / h;
        return { height, width, x: p.x + width * (0.5 - fx), y: p.y - height * (0.5 - fy) };
    }

    /** Lean in on the splash and the freeze. */
    const dyingView = (p) => ({ height: 13, width: 13 * (window.innerWidth / window.innerHeight), x: p.x, y: fall.y + 0.6 });

    const OVER_HEIGHT = 300;                    // the results float far above anything else

    function updateCamera(dt) {
        const instant = !framed;
        const staged = mode === 'menu' || mode === 'shop';
        const p = staged ? { x: run.player.x, y: mode === 'shop' ? SHOP_DEPTH : 6 } : mode === 'over' ? { x: run.player.x, y: OVER_HEIGHT } : run.player;
        const target = staged ? stageView(p) : mode === 'over' ? tallyView(p) : mode === 'dying' ? dyingView(p) : gameView(p);
        const k = instant ? 1 : 1 - Math.exp(-5 * dt);
        // The camera draws back as the flight speeds up, and leans with the climb.
        const flying = mode === 'play' && run.started;
        const rush = flying ? Math.min(1, Math.max(0, (run.player.vx - 16) / 30)) : 0;
        pull += (rush - pull) * Math.min(1, dt * 2.5);
        lean += ((flying ? Math.max(-1.4, Math.min(1.4, -run.player.vy * 0.06)) : 0) - lean) * Math.min(1, dt * 3);
        if (mode === 'over') pull = lean = 0;
        view.height += (target.height * (1 + pull * 0.16) - view.height) * k;
        view.width = view.height * (window.innerWidth / window.innerHeight);
        // Horizontal position is tracked as an offset so the player never drifts out of frame at speed.
        view.offset = view.offset === undefined ? target.x - p.x : view.offset + (target.x - p.x - view.offset) * k;
        view.x = p.x + view.offset;
        // Follow the player tightly — faster when he's moving, and never let him
        // leave the frame, even at the top of a big jump.
        const vrate = staged ? 5 : mode === 'play' ? 4 + Math.min(14, Math.abs(p.vy) * 0.4) : 4;
        view.y += (target.y - view.y) * (instant ? 1 : 1 - Math.exp(-vrate * dt));
        if (mode === 'play' && !instant) {
            const half = view.height / 2 - 1.6;
            view.y = Math.max(p.y - half, Math.min(view.y, p.y + half));
        }
        view.dist = distanceFor(view.height);
        shake *= Math.exp(-6 * dt);
        const s = store.data.settings.shake && mode !== 'paused' && mode !== 'over' ? shake : 0;
        camera.setPosition(view.x + (Math.random() - 0.5) * s, view.y + (Math.random() - 0.5) * s, view.dist);
        camera.setEulerAngles(0, 0, store.data.settings.shake ? lean : 0);
        framed = true;
    }

    function update(rawDt) {
        const dt = Math.min(rawDt, 0.05);
        const frozen = mode === 'paused';
        const sdt = frozen ? 0 : dt;
        clock += sdt;

        if (frozen && countdown > 0) {
            countdown -= dt;
            ui.countdown(countdown > 0 ? String(Math.ceil(countdown / 0.4)) : '');
            if (countdown <= 0) mode = 'play';
        }

        if (mode === 'play') {
            // Up to a quarter second of catch-up keeps the game at full speed on slow devices.
            accumulator += Math.min(rawDt, 0.25);
            while (accumulator >= PHYSICS.step && mode === 'play') {
                autopilot.bot?.(run, PHYSICS.step);
                run.step();
                accumulator -= PHYSICS.step;
                if (run.events.length) handleEvents();
            }
        } else {
            accumulator = 0;
        }

        const p = run.player;
        const staged = mode === 'menu' || mode === 'shop';
        const over = mode === 'over';
        view.under = !staged && !over && run.underwater;
        view.submerged = !staged && !over && !run.underwater && (mode === 'dying' ? fall.y : p.y) < 0;
        updateCamera(dt);
        const deep = !staged && !over && !run.underwater && (mode === 'ready' || run.launching || (frozen && !run.started));
        ui.deep(deep ? Math.min(1, Math.max(0, -p.y / 7)) : 0);

        particles.begin(sdt);
        if (mode === 'play') trail();
        environment.update(sdt, clock, view);
        if (!over) ambience.update(sdt, clock, view, environment.id, mode === 'shop' ? { x: p.x, y: SHOP_DEPTH } : p, mode === 'play');
        const low = over ? [] : world.sync(run, view.x, view.y, view.width / 2, view.height / 2, { pickups: !staged, dt: sdt });
        environment.backdrop(over ? view : null);
        ui.blind(mode === 'play' && run.blind > 0 ? run.blindBy : null);

        let y = mode === 'shop' ? SHOP_DEPTH : staged ? 6 : over ? OVER_HEIGHT : p.y;
        let x = p.x;
        let shaking = false;
        if (mode === 'dying') {
            const elapsed = DYING - deathTimer;
            const riseT = Math.max(0, Math.min(1, (elapsed - 0.5) / 1.5));                   // then float back up
            const smooth = riseT * riseT * (3 - 2 * riseT);
            const buoy = Math.sin(elapsed * 2.6) * 0.42 + 0.38;
            y = -2.2 * (1 - smooth) + 2.0 * smooth + smooth * buoy;
            const settling = riseT > 0.92;                                                     // calm again at the top
            shaking = riseT > 0 && !settling;
            if (shaking) {
                y += Math.sin(elapsed * 22) * 0.1 + Math.sin(elapsed * 31.7) * 0.06;          // shivering ice block
                x = p.x + Math.sin(elapsed * 27) * 0.12 + Math.sin(elapsed * 13.1) * 0.08;
            }
            fall.y = y;
            if (!iced && elapsed >= 0.5) {
                iced = true;
                audio.play('iceCrack');
                shake = 0.55;
                particles.burst(p.x, -0.6, { colors: ['#ffffff', '#bff4ff', '#7fd0ee'], shape: 'square', n: 42, speed: 9, size: 0.42, life: 0.75, g: 1.5 });
                for (let i = 0; i < 10; i++) particles.emit({ x: p.x + (Math.random() - 0.5) * 7, y: -0.5 + (Math.random() - 0.5) * 5, z: 0.6, vx: (Math.random() - 0.5) * 3, vy: 1.4 + Math.random() * 2, size: 0.26 + Math.random() * 0.3, life: 2.0, color: '#e6fcff', shape: 'ring', spin: 2 });
            }
        }
        if (iced && (mode === 'dying' || over)) {
            placeIce(mode === 'dying' ? x : p.x, y, 1);
        } else ice.enabled = frost.enabled = false;

        const idle = staged || mode === 'ready' || (frozen && !run.started);
        const still = over || iced;
        creature.root.setPosition(x, y + (idle ? 0.12 + Math.sin(clock * 2) * 0.12 : 0), 0);
        const size = still ? 1.15 : 1.2;
        creature.root.setLocalScale(size, size, size);
        if (mode === 'dying' && shaking) creature.root.setEulerAngles(0, -12 + Math.sin(clock * 31) * 4, -16 + Math.sin(clock * 26) * 3.5);
        if (scramble > 0 && (scramble -= sdt) <= 0) dress(wornList(store.data));
        if (mount) {
            let under = run.ride?.type === 'motorcycle' ? 0.55 : run.ride?.type === 'broom' ? 0.75 : 0.9;
            if (run.ride?.type === 'present') under = -0.9;      // the chute carries him from above
            mount.setPosition(x + (under < 0 ? -0.4 : 0.1), y - under, under < 0 ? -0.6 : 0.1);
            mount.setEulerAngles(0, 0, Math.max(-25, Math.min(35, p.vy * 1.4)));
            mount.enabled = mode !== 'dying' && !over;
        }
        creature.update(sdt, {
            mode: idle || over ? 'idle' : mode === 'dying' ? 'dead' : 'play',
            vy: p.vy, vx: p.vx, stunned: run.stun > 0, under: run.underwater, frozen: still,
            happy: run.rush > 0 || mode === 'shop' || mode === 'menu', spin: run.spin, riding: !!run.ride
        });
        if (still) creature.root.setEulerAngles(0, -12, -16);
        stage.update(dt, clock, { on: mode === 'shop', view, x: p.x, y: SHOP_DEPTH, item: shopItem, preview, creature });
        intro.update(dt, clock, { on: mode === 'menu', view, creature, x: p.x, y: 6 });
        // auras for the underwater power-ups
        if (mode === 'play' && run.shield) {
            particles.quad(p.x, p.y, 1, 4.6 + Math.sin(clock * 6) * 0.2, '#bff4ff', 0.85, 'ring');
            particles.quad(p.x, p.y, 0.9, 5, '#7fe4ff', 0.25, 'glow');
        }
        if (mode === 'play' && run.magnet > 0) for (let i = 0; i < 3; i++) particles.quad(p.x, p.y, -0.6, 4 + ((1 - ((clock * 1.4 + i / 3) % 1)) * 9), '#ffd9a0', 0.35, 'ring');
        const hero = creature.root.getPosition();
        environment.reflect(run.underwater || staged || over ? [] : [{ x: hero.x, y: hero.y, r: 1.5, color: '#9a35e0' }, ...low]);
        // Skimming the surface leaves a wake of foam rings.
        if (mode === 'play' && !run.underwater && p.y > 0 && p.y < 2.2 && (wake -= sdt) <= 0) { environment.splash(p.x, 0.6); wake = 0.18; }
        // Soft contact shadow on whatever cloud is below.
        if (!idle && mode === 'play' && !run.underwater) shadow(p);

        particles.end();

        if (mode === 'dying' && (deathTimer -= dt) <= 0) finish();
        if (ui.screen === 'hud' || ui.screen === 'pause') ui.hud(run, store.data);
        ui.tick(sdt);
    }

    function shadow(p) {
        let top = null;
        for (const c of run.clouds) if (!c.gone && Math.abs(p.x - c.x) < c.w / 2 && c.y < p.y && (top === null || c.y > top)) top = c.y;
        if (top === null) return;
        const gap = p.y - top;
        if (gap < 12) particles.quad(p.x, top + 0.55, 1.2, 2.2 - gap * 0.09, '#1b2b66', 0.5 - gap * 0.035, 'glow');
    }

    createInput({
        surface: canvas,
        isPlaying: () => (mode === 'play' || mode === 'ready') && ui.screen === 'hud',
        onBoost: doBoost,
        onPause: escape,
        onConfirm: () => ui.confirm(),
        onNavigate: (d) => ui.navigate(d),
        onAnyInput: () => audio.init()
    });

    // On the title screen, tapping anywhere but a button makes him show off.
    window.addEventListener('pointerdown', (e) => {
        if (mode !== 'menu' || ui.screen !== 'menu' || e.target.closest?.('button')) return;
        audio.init();
        audio.play('spring');
        intro.cheer();
        creature.trigger('joy');
        const at = creature.root.getPosition();
        particles.burst(at.x, at.y, { colors: ['#ff5f9a', '#ffd23e', '#ffffff'], shape: 'heart', n: 18, speed: 8, size: 0.6, life: 0.9, g: 4 });
    });
    // Turning a phone upright mid-flight pauses until it is turned back.
    window.matchMedia('(orientation: portrait) and (pointer: coarse)').addEventListener?.('change', (e) => { if (e.matches && mode === 'play') pause(); });
    window.addEventListener('keydown', (e) => { if (e.code === 'KeyF' && !e.repeat) actions.fullscreen(); });
    window.addEventListener('resize', resize);
    window.addEventListener('pagehide', bank);
    window.addEventListener('blur', () => { if (mode === 'play') pause(); });
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) { bank(); pause(); audio.suspend(); } else audio.resume();
    });

    applyQuality();
    toMenu();
    app.on('update', update);

    return {
        store, audio,
        /** Hooks used by the automated browser tests. */
        debug: {
            get mode() { return mode; },
            get run() { return run; },
            get view() { return view; },
            get environment() { return environment.id; },
            get creature() { return creature; },
            particles, world, app, autopilot, screenPos,
            get scenery() { return environment.decor; },
            flush: handleEvents
        }
    };
}
