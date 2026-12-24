/** Design approval: shows three live 3D designs per element and records the pick. */
import * as pc from '../vendor/playcanvas.min.mjs';
import { createAssets } from '../src/render/assets.js';
import { createWater } from '../src/render/water.js';
import { cloudModel } from '../src/render/scenery.js';
import { ROSTER } from './roster.js';
import { BATCH as FIRST } from './batch1.js';
import { BATCH as SECOND } from './batch2.js';
import { BATCH as THIRD } from './batch3.js';

const SETS = [FIRST, SECOND, THIRD];
const BATCH = SETS.flat();
const TOTAL = ROSTER.reduce((n, f) => n + f.items.length, 0);

const $ = (id) => document.getElementById(id);
const STORE = 'narly-studio:picks';
const LETTERS = ['A', 'B', 'C'];
const picks = {};
const load = (o) => { for (const e of BATCH) if (['A', 'B', 'C', 'current', 'redo'].includes(o?.[e.id])) picks[e.id] = o[e.id]; };
try { load(JSON.parse(localStorage.getItem(STORE))); } catch { /* private mode */ }
try { load(await (await fetch('/api/approvals', { cache: 'no-store' })).json()); } catch { /* static host */ }

async function save() {
    try { localStorage.setItem(STORE, JSON.stringify(picks)); } catch { /* private mode */ }
    try {
        const res = await fetch('/api/approvals', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(picks) });
        if (!res.ok) throw new Error(res.status);
        $('status').textContent = 'Saved';
    } catch { $('status').textContent = 'Not saved to the project. Open “All 162” and use “Copy my picks”.'; }
}

// ------------------------------------------------------------------ the stage
const canvas = $('stage');
const app = new pc.Application(canvas, { graphicsDeviceOptions: { antialias: true, alpha: false } });
app.graphicsDevice.maxPixelRatio = Math.min(window.devicePixelRatio || 1, 2);
app.setCanvasFillMode(pc.FILLMODE_NONE);
app.setCanvasResolution(pc.RESOLUTION_AUTO);
const assets = createAssets(app);
assets.reflect('harbour', { up: '#9adcf0', side: '#e8f8fc', down: '#a9b9a8' });
const camera = new pc.Entity('camera');
camera.addComponent('camera', { fov: 26, clearColor: new pc.Color().fromString('#19c3e3'), toneMapping: pc.TONEMAP_NEUTRAL, nearClip: 0.5, farClip: 200 });
camera.camera.layers = camera.camera.layers.filter((l) => l !== pc.LAYERID_SKYBOX);
app.root.addChild(camera);
for (const [name, euler, intensity, colour] of [['key', [42, -28, 0], 1.25, '#fff4dc'], ['rim', [38, -152, 0], 0.8, '#e6f2ff']]) {
    const light = new pc.Entity(name);
    light.addComponent('light', { type: 'directional', intensity, color: new pc.Color().fromString(colour), castShadows: name === 'key', shadowDistance: 80, shadowResolution: 2048, shadowType: pc.SHADOW_PCF5_32F, shadowBias: 0.25, normalOffsetBias: 0.08, shadowIntensity: 0.75 });
    light.setEulerAngles(...euler);
    app.root.addChild(light);
}
const water = createWater(app, assets);
const SEA = { sea: ['#12879f', '#07374c', '#d9fbff'], sky: ['#0fbbe0', '#22cde6'] };
app.start();

let index = Math.max(0, BATCH.findIndex((e) => !picks[e.id]));
let shown = [], spots = [], time = 0, yaw = 0, spin = 0;

function layout() {
    const w = window.innerWidth, h = window.innerHeight;
    app.resizeCanvas(w, h);
    const tall = w / h < 0.9;
    // World positions of the three designs; the camera frames them with room for labels.
    spots = tall ? [[0, 10.4], [0, 6.2], [0, 2.1]] : [[-4.4, 3.4], [0, 3.4], [4.4, 3.4]];
    const height = tall ? Math.max(17, 7 / (w / h)) : Math.max(9, 14.5 / (w / h));
    const centre = tall ? 5.7 : 2.9;
    const dist = height / 2 / Math.tan((13 * Math.PI) / 180);
    camera.setPosition(0, centre, dist);
    view = { x: 0, width: (height * w) / h, under: false, submerged: false };
    for (const [i, s] of shown.entries()) s.cloud.setPosition(spots[i][0], spots[i][1] - 1.85, 0);
}
let view;

function show() {
    const item = BATCH[index];
    for (const s of shown) { s.model.destroy(); s.cloud.destroy(); }
    shown = item.designs.map(([, build], i) => ({
        model: assets.model(`studio:${item.id}:${i}`, build, null, { cast: true, receive: true }),
        cloud: cloudModel(assets, 'harbour', i, 3)
    }));
    layout();
    const fam = ROSTER.find((f) => f.name === item.family);
    $('family').textContent = `${item.family} family · ${item.current ? 'new look' : 'new element'} · combo “${fam.combo}”`;
    $('name').textContent = item.name;
    const done = BATCH.filter((e) => picks[e.id]).length;
    const set = SETS.find((s) => s.includes(item));
    $('count').textContent = `Set ${SETS.indexOf(set) + 1} · ${set.indexOf(item) + 1} of ${set.length}`;
    $('fill').style.width = `${(100 * set.filter((e) => picks[e.id]).length) / set.length}%`;
    $('cards').replaceChildren(...item.designs.map(([label], i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `card${picks[item.id] === LETTERS[i] ? ' chosen' : ''}`;
        button.innerHTML = `<b>${LETTERS[i]}</b>${label}`;
        button.onclick = () => choose(LETTERS[i]);
        return button;
    }));
    $('open-roster').textContent = `All ${TOTAL}`;
    $('keep').hidden = !item.current;
    if (item.current) $('keep-img').src = `../assets/thumbs/${item.current}.png`;
    $('keep').classList.toggle('chosen', picks[item.id] === 'current');
    $('redo').classList.toggle('chosen', picks[item.id] === 'redo');
    $('back').disabled = index === 0;
    $('next').textContent = index === BATCH.length - 1 ? 'Finish ›' : 'Skip ›';
}

let busy = false;
function choose(value) {
    if (busy) return;
    busy = true;
    picks[BATCH[index].id] = value;
    save();
    show();
    setTimeout(() => { busy = false; step(1); }, 450);
}
function step(d) {
    if (index + d >= BATCH.length) { openRoster(); return; }
    index = Math.max(0, index + d);
    yaw = spin = 0;
    show();
}

function openRoster() {
    const done = BATCH.filter((e) => picks[e.id]).length;
    $('summary').textContent = done === BATCH.length
        ? `All ${BATCH.length} elements designed so far are decided. Tell me in the chat and I will add your picks to the game and prepare the next set.`
        : `${done} of ${BATCH.length} designed elements decided. Nothing new goes into the game until you have picked it.`;
    $('families').replaceChildren(...ROSTER.map((f, n) => {
        const box = document.createElement('div');
        const set = SETS.findIndex((s) => s.some((e) => e.family === f.name)) + 1;
        const ids = BATCH.filter((e) => e.family === f.name);
        box.className = `fam${ids.length ? '' : ' later'}`;
        box.innerHTML = `<h3>${f.name}</h3><em>${f.combo} ${set ? ` · set ${set}` : ''}</em><ul>${f.items.map((it) => {
            const entry = ids.find((e) => e.name === it.name);
            const state = entry ? (picks[entry.id] ? (picks[entry.id].length === 1 ? `design ${picks[entry.id]}` : picks[entry.id] === 'current' ? 'keep current' : 'redo') : 'to choose') : it.current ? 'in game' : 'awaiting designs';
            return `<li>${it.name}<span>${state}</span></li>`;
        }).join('')}</ul>`;
        return box;
    }));
    $('roster').hidden = false;
}

$('open-roster').onclick = openRoster;
$('close-roster').onclick = () => { $('roster').hidden = true; };
$('copy').onclick = async () => {
    const text = JSON.stringify(picks);
    try { await navigator.clipboard.writeText(text); $('copy').textContent = 'Copied'; } catch {
        const area = document.createElement('textarea');
        area.value = text;
        $('summary').after(area);
        area.select();
    }
};
$('back').onclick = () => step(-1);
$('next').onclick = () => step(1);
$('keep').onclick = () => choose('current');
$('redo').onclick = () => choose('redo');
window.addEventListener('keydown', (e) => {
    const k = e.key.toUpperCase();
    if (LETTERS.includes(k)) choose(k);
    else if (e.key === 'ArrowLeft') step(-1);
    else if (e.key === 'ArrowRight') step(1);
});

let drag = null;
canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, moved: 0 }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag.x; drag.x = e.clientX; drag.moved += Math.abs(dx); yaw += dx * 0.6; });
canvas.addEventListener('pointerup', () => { drag = null; });
window.addEventListener('resize', layout);

const screen = new pc.Vec3();
app.on('update', (dt) => {
    time += dt;
    if (!drag) spin += dt;
    const near = [];
    shown.forEach((s, i) => {
        const [x, y] = spots[i];
        const bob = Math.sin(time * 1.6 + i * 2) * 0.12;
        s.model.setPosition(x, y + bob, 0);
        s.model.setEulerAngles(4, yaw + Math.sin(spin * 0.8) * 38, 0);
        near.push({ x, y: Math.min(y, 6), r: 1.1, color: s.model.tint });
    });
    water.update(dt, time, view, SEA, spots[0][0] === spots[1][0] ? near.slice(2) : near);
    const cards = $('cards').children;
    spots.forEach(([x, y], i) => {
        if (!cards[i]) return;
        camera.camera.worldToScreen(new pc.Vec3(x, y - 1.55, 1), screen);
        cards[i].style.left = `${screen.x}px`;
        cards[i].style.top = `${screen.y}px`;
    });
});

show();
window.__studio = { picks, get index() { return index; }, batch: BATCH, go(i) { index = i; show(); } };
