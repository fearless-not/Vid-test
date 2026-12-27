/** NARLYA: the flying neon-purple narwhal. An original procedural hero with animation and wearables. */
import * as pc from '../../vendor/playcanvas.min.mjs';
import { BOLT, catmull, mixHex, starOutline } from './geometry.js';
import { variantify } from '../core/variants.js';

/** Every colour of the hero in one place, so he is easy to recolour. */
export const SKIN = {
    body: '#9a2cf0', back: '#5b12b8', belly: '#e3c2ff', spot: '#c35cff', lid: '#7d1fd6', lip: '#4a0d8a',
    iris: '#1fa8ff', cap: '#e3232f', capDark: '#a4121f', brass: '#d99a3c', gold: '#ffc02e', ivory: '#fff6e6', bolt: '#fff23a'
};

/** Side profile of the body: [x, centreY, radiusY, radiusZ]. */
const BODY = [[-1.3, 0.02, 0.09, 0.08], [-1.0, -0.04, 0.23, 0.19], [-0.6, -0.05, 0.47, 0.4], [-0.1, -0.02, 0.72, 0.6], [0.42, 0.02, 0.83, 0.69], [0.92, 0.03, 0.73, 0.6], [1.24, -0.01, 0.48, 0.42], [1.38, -0.04, 0.12, 0.12]];

const noise = (x, y, z) => Math.sin(x * 4.3 + y * 2.1) * Math.sin(y * 5.2 - z * 3.1) + 0.4 * Math.sin(z * 6 + x * 2.4);

/** Dark back, neon flanks, soft lavender belly, with a little mottling. */
function hide([x, y, z]) {
    const clamp = (v) => Math.max(0, Math.min(1, v));
    const belly = clamp((-y - 0.14 + Math.max(0, x - 0.4) * 0.16) / 0.26);
    let c = mixHex(SKIN.body, SKIN.back, clamp((y - 0.22) / 0.55));
    const n = noise(x, y, z);
    if (n > 0.25 && x < 0.6) c = mixHex(c, SKIN.spot, clamp((n - 0.25) * 0.9) * clamp((0.6 - x) * 2));
    return mixHex(c, SKIN.belly, belly);
}

/** Body cross-section at x, for hugging clothes to the skin. */
function section(x) {
    let lo = 0, hi = 1;
    for (let i = 0; i < 20; i++) { const mid = (lo + hi) / 2; if (catmull(BODY, mid)[0] < x) lo = mid; else hi = mid; }
    const [, cy, ry, rz] = catmull(BODY, lo);
    return { cy, ry, rz };
}
/** A band of cloth round the body between x0 and x1. */
function band(b, hex, x0, x1, grow = 1.04, opts) {
    const stations = [0, 0.25, 0.5, 0.75, 1].map((f) => { const x = x0 + (x1 - x0) * f, s = section(x); return [x, s.cy, s.ry * grow, s.rz * grow]; });
    b.loft(hex, stations, opts, 32, 8);
}

/** Wearables, modelled in body space (nose toward +x). */
export const WEAR = {
    snorkel(b) {
        for (const s of [-1, 1]) {
            b.torus('#ffb020', 0.27, 0.055, { pos: [0.95, 0.27, s * 0.62], rot: [0, s * 14, 0] });
            b.sphere('#8fe8ff', 0.24, { pos: [0.95, 0.27, s * 0.58], scale: [1, 1, 0.22], finish: 'metal' });
        }
        band(b, '#23233a', 0.62, 0.7, 1.05);
        b.sweep('#ffb020', [[0.55, -0.3, 0.72], [0.35, 0.3, 0.75], [0.25, 0.95, 0.55], [0.2, 1.45, 0.35]], 0.07, {});
        b.sphere('#ff4d4d', 0.12, { pos: [0.2, 1.5, 0.35] });
    },
    parachute(b) {
        const canopy = (p, u) => (Math.floor(u * 10) % 2 ? '#ff5a5f' : '#fff4dc');
        b.lathe(canopy, [[1.45, 2.05], [1.35, 2.4], [0.95, 2.72], [0.4, 2.9], [0.02, 2.95]], { scale: [1, 1, 0.8], finish: 'matte' }, 40);
        for (const [x, z] of [[-1.35, 0], [1.35, 0], [-0.6, 0.9], [0.6, 0.9]]) b.sweep('#d8d2e8', [[x, 2.08, z], [x * 0.2, 0.75, z * 0.3]], 0.015, {});
    },
    lights(b) {
        band(b, '#1d5c38', 0.12, 0.18, 1.03);
        const s = section(0.15), colours = ['#ff3b4e', '#35e06b', '#2fb8ff', '#ffd23e', '#ff6fe0'];
        for (let i = 0; i < 18; i++) {
            const a = (i / 18) * Math.PI * 2;
            b.sphere(colours[i % 5], 0.085, { pos: [0.15 + (i % 2) * 0.09 - 0.045, s.cy + Math.cos(a) * s.ry * 1.08, Math.sin(a) * s.rz * 1.08], finish: 'glow' }, 10);
        }
    },
    santahat(b) {
        b.sweep('#d8202e', [[0.45, 0.76, 0], [0.32, 1.22, 0], [-0.05, 1.45, 0], [-0.48, 1.22, 0.1]], [0.45, 0.3, 0.16, 0.05], {}, 18);
        b.torus('#fdfbf6', 0.44, 0.11, { pos: [0.45, 0.8, 0], rot: [90, 0, 0], finish: 'matte' });
        b.sphere('#fdfbf6', 0.16, { pos: [-0.52, 1.18, 0.11], finish: 'matte' });
    },
    helmet(b) {
        b.torus('#e9eef7', 0.85, 0.07, { pos: [0.55, 0.12, 0], rot: [0, 90, 0], finish: 'metal' }, 1, 40);
        b.torus('#e9eef7', 1.02, 0.045, { pos: [0.55, 0.1, 0], finish: 'metal' }, 0.62, 36);
        b.sweep('#aab4cc', [[0.3, 1.05, 0], [0.15, 1.45, 0]], 0.03, {});
        b.blade('#ffe14d', starOutline(5, 0.22, 0.1), 0.12, { pos: [0.13, 1.55, 0], finish: 'glow' });
    },
    crown(b) {
        const at = [0.42, 0.93, 0];
        b.lathe(SKIN.gold, [[0.33, 0], [0.37, 0.16]], { pos: at, finish: 'metal' });
        for (let i = 0; i < 7; i++) {
            const a = (i / 7) * Math.PI * 2;
            b.tube(SKIN.gold, 0.09, 0.005, 0.3, { pos: [at[0] + Math.sin(a) * 0.34, 1.21, Math.cos(a) * 0.34], finish: 'metal' }, 8);
            b.sphere(i % 2 ? '#ff3f7c' : '#2fd6ff', 0.065, { pos: [at[0] + Math.sin(a) * 0.38, 1.01, Math.cos(a) * 0.38] }, 8);
        }
    },
    santasuit(b) {
        band(b, '#d8202e', -0.62, 0.36, 1.045, { finish: 'matte' });
        band(b, '#fdfbf6', 0.3, 0.44, 1.07, { finish: 'matte' });
        band(b, '#fdfbf6', -0.68, -0.56, 1.09, { finish: 'matte' });
        band(b, '#1c1726', -0.16, 0.02, 1.065);
        const s = section(-0.07);
        b.rbox(SKIN.gold, 0.24, 0.24, 0.08, { pos: [-0.07, s.cy - 0.12, s.rz * 1.07], finish: 'metal' });
    },
    vulture(b) {
        for (let i = 0; i < 9; i++) {
            const x = 0.35 - i * 0.18, y = section(x).cy + section(x).ry * 0.92;
            b.blade(i % 2 ? '#3a2c2a' : '#54403a', [[0.18, 0], [-0.1, 0.2], [-0.62, 0.34 + (i % 3) * 0.08], [-0.34, 0]], 0.09, { pos: [x, y - 0.08, ((i % 3) - 1) * 0.2], rot: [((i % 3) - 1) * 24, 0, 0], finish: 'matte' });
        }
        const s = section(0.5);
        for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; b.sphere('#f3ead8', 0.16, { pos: [0.44, s.cy + Math.cos(a) * s.ry, Math.sin(a) * s.rz], finish: 'matte' }, 10); }
    },
    cowboyhat(b) {
        b.torus('#a64b1f', 0.52, 0.09, { pos: [0.18, 0.74, 0], rot: [90, 0, 12], finish: 'matte' }, 1, 36);
        b.lathe('#7d3315', [[0.02, 0], [0.3, 0.06], [0.34, 0.3], [0.02, 0.38]], { pos: [0.18, 0.72, 0], rot: [0, 0, 12], finish: 'matte' }, 24, 14);
        b.torus('#e2a03a', 0.31, 0.045, { pos: [0.18, 1.0, 0], rot: [90, 0, 0], finish: 'metal' });
        b.sphere('#e2a03a', 0.075, { pos: [0.18, 1.1, 0], finish: 'metal' }, 10);
    },
    headphones(b) {
        b.sweep('#1d2130', [[0.05, 0.62, 0], [0.42, 1.0, 0], [0.75, 0.5, 0]], [0.06, 0.08], { finish: 'metal' }, 12, 14);
        for (const s of [-1, 1]) {
            b.torus('#1d2130', 0.34, 0.07, { pos: [0.6, 0.44, s * 0.4], rot: [90, 0, 0], finish: 'metal' }, 1, 24);
            b.sphere('#34e0ff', 0.24, { pos: [0.6, 0.44, s * 0.46], scale: [1, 1, 0.4], finish: 'metal' }, 20);
            b.sphere('#e2453f', 0.11, { pos: [0.6, 0.64, s * 0.48], finish: 'glow' }, 10);
        }
    },
    partyhorn(b) {
        b.lathe('#ff8a2a', [[0.06, 0], [0.3, 0.1], [0.58, 0.55], [0.3, 1.1], [0.02, 1.25]], { pos: [0.14, 0.55, 0], rot: [0, 0, -78] }, 20, 14);
        for (let i = 0; i < 4; i++) b.torus(i % 2 ? '#e2453f' : '#ffe14d', 0.3 - i * 0.04, 0.05, { pos: [0.14 + i * 0.13, 0.55 + Math.cos(-78 * 3.14 / 180) * i * 0.13 - Math.sin(-78 * 3.14 / 180) * i * 0.13, 0], rot: [0, 0, -78] }, 1, 20);
        b.sphere('#ffe14d', 0.1, { pos: [0.14 + 1.7 * Math.cos(-78 * 3.14 / 180), 0.55 + 1.7 * Math.sin(-78 * 3.14 / 180), 0], finish: 'glow' }, 10);
    },
    tuxedo(b) {
        band(b, '#1d2130', -0.62, 0.38, 1.06, { finish: 'matte' });
        band(b, '#1d2130', 0.32, 0.4, 1.05, { finish: 'matte' });
        for (const s of [-1, 1]) b.sweep('#f4f0ff', [[0.16, 0.6, s * 0.5], [0.36, 0.4, s * 0.6], [0.14, 0.18, s * 0.68]], 0.04, { finish: 'matte' });
        b.rbox('#f4f0ff', 0.12, 0.06, 0.3, { pos: [0.05, 0.55, 0.44], rot: [0, 0, 10], finish: 'matte' }, 0.03);
        b.sphere('#ffd23e', 0.08, { pos: [0.1, 0.42, 0.6], finish: 'metal' }, 10);
        b.torus('#e2453f', 0.13, 0.045, { pos: [0.05, 0.7, 0.55], rot: [0, 0, 0] }, 1, 18);
    },
    headscarf(b) {
        b.lathe('#f23e8c', [[0.14, -0.02], [0.46, 0.1], [0.4, 0.32], [0.02, 0.4]], { pos: [0.16, 0.6, 0], rot: [0, 0, 10], finish: 'matte' }, 24, 14);
        b.torus('#f23e8c', 0.47, 0.1, { pos: [0.16, 0.62, 0], rot: [90, 0, 0], finish: 'matte' });
        b.sphere('#ffd23e', 0.1, { pos: [0.16, 0.78, 0.34], finish: 'metal' }, 10);
        for (const s of [-1, 1]) b.sweep('#f23e8c', [[0.05, 0.92, s * 0.28], [-0.35, 0.6, s * 0.42], [-0.6, 0.7, s * 0.32]], [0.13, 0.06], { finish: 'matte' });
    },
    witch(b) {
        b.blade('#2a1650', [[0.45, 0.62], [-0.3, 0.95], [-1.75, 1.05], [-1.35, 0.62], [-1.65, 0.3], [-0.9, 0.42], [-0.1, 0.4]], 0.1, { finish: 'matte' });
        b.lathe('#211040', [[0.72, 0], [0.62, 0.06], [0.34, 0.12], [0.24, 0.55], [0.1, 0.92], [0.01, 1.15]], { pos: [0.4, 0.82, 0], rot: [0, 0, 8] });
        b.torus('#ff8a1f', 0.31, 0.05, { pos: [0.37, 1.02, 0], rot: [90, 0, 8] });
    }
};
const HEADGEAR = new Set(['santahat', 'crown', 'witch', 'helmet', 'cowboyhat', 'headphones', 'headscarf']);

function buildBody(b) {
    b.loft(hide, BODY, {}, 80, 96);
    // Brow ridges, blowhole and a relaxed smirk that curls up at the corner.
    for (const s of [-1, 1]) {
        b.sweep(SKIN.lip, [[1.33, -0.17, s * 0.14], [1.12, -0.27, s * 0.47], [0.86, -0.27, s * 0.62], [0.68, -0.14, s * 0.67]], [0.018, 0.04, 0.035, 0.012], {});
        b.sphere(SKIN.body, 0.13, { pos: [0.68, -0.09, s * 0.62], scale: [1, 0.7, 0.55] });
        // the lightning-bolt birthmark, near the tail
        const t = section(-0.82);
        b.blade(SKIN.bolt, BOLT.map(([x, y]) => [x * 0.24, y * 0.24]), 0.06, { pos: [-0.8, t.cy - 0.02, s * (t.rz + 0.015)], rot: [0, 0, -28], finish: 'glow' });
    }
    b.sphere(SKIN.lip, 0.07, { pos: [0.18, 0.79, 0], scale: [1.4, 0.4, 1] });
}

function buildTusk(b) {
    // Golden spiral tusk with candy stripes, leaving the upper lip.
    const n = 11, len = 1.55, angle = 27, r = angle / 57.3;
    for (let i = 0; i < n; i++) {
        const a = i / n, c = (i + 1) / n, gold = i % 2 === 0;
        b.tube(gold ? SKIN.gold : SKIN.ivory, 0.15 * (1 - a) + 0.02, 0.15 * (1 - c) + 0.02, len / n + 0.004,
            { pos: [Math.cos(r) * len * (a + c) / 2, Math.sin(r) * len * (a + c) / 2, 0], rot: [0, 0, angle - 90], finish: gold ? 'metal' : 'gloss' }, 20);
    }
    const spiral = Array.from({ length: 26 }, (_, i) => {
        const f = i / 25, a = f * Math.PI * 9, rad = 0.15 * (1 - f) + 0.022;
        return [Math.cos(r) * len * f - Math.sin(r) * Math.cos(a) * rad, Math.sin(r) * len * f + Math.cos(r) * Math.cos(a) * rad, Math.sin(a) * rad];
    });
    b.sweep('#c97f12', spiral, [0.018, 0.006], { finish: 'metal' }, 6, 80);
    b.sphere(SKIN.gold, 0.04, { pos: [Math.cos(r) * len, Math.sin(r) * len, 0], finish: 'metal' }, 8);
}

function buildCap(b) {
    b.lathe(SKIN.cap, [[0.5, -0.05], [0.49, 0.14], [0.4, 0.3], [0.22, 0.4], [0.02, 0.43]], { pos: [0.18, 0.66, 0], rot: [0, 0, 12], finish: 'matte' });
    b.torus(SKIN.capDark, 0.49, 0.035, { pos: [0.19, 0.64, 0], rot: [90, 0, 12] });
    b.rbox(SKIN.cap, 0.62, 0.075, 0.6, { pos: [-0.36, 0.55, 0], rot: [0, 0, 20], finish: 'matte' }, 0.7);
    b.sphere(SKIN.capDark, 0.06, { pos: [0.09, 1.08, 0] }, 10);
}

/** Brass aviator goggles pushed up on the forehead. */
function buildGoggles(b) {
    const tilt = -34;
    for (const s of [-1, 1]) {
        const c = [0.83, 0.72, s * 0.24];
        b.tube(SKIN.brass, 0.23, 0.2, 0.16, { pos: c, rot: [s * 12, 0, tilt], finish: 'metal' }, 28);
        b.torus(SKIN.brass, 0.19, 0.04, { pos: [c[0] + 0.05, c[1] + 0.075, c[2] + s * 0.018], rot: [90 + s * 12, 0, tilt], finish: 'metal' });
        b.sphere('#1b3550', 0.18, { pos: [c[0] + 0.045, c[1] + 0.066, c[2] + s * 0.015], rot: [s * 12, 0, tilt], scale: [1, 0.26, 1], finish: 'metal' });
        b.sphere('#dff6ff', 0.035, { pos: [c[0] + 0.02, c[1] + 0.14, c[2] + 0.07], finish: 'glow' }, 8);
    }
    b.sweep(SKIN.brass, [[0.89, 0.76, -0.1], [0.94, 0.78, 0], [0.89, 0.76, 0.1]], 0.03, { finish: 'metal' });
    for (const s of [-1, 1]) b.sweep('#5b3418', [[0.78, 0.68, s * 0.42], [0.48, 0.63, s * 0.6], [0.15, 0.62, s * 0.56]], 0.045, { finish: 'matte' });
}

const fin = [[0.18, 0.08], [-0.05, 0.08], [-0.3, -0.04], [-0.54, -0.22], [-0.72, -0.44], [-0.84, -0.62], [-0.7, -0.68], [-0.5, -0.62], [-0.3, -0.5], [-0.12, -0.36], [0.04, -0.22], [0.14, -0.08]];
const fluke = (s) => [[0.05, 0], [-0.24, s * 0.26], [-0.62, s * 0.62], [-0.86, s * 0.66], [-0.66, s * 0.34], [-0.62, s * 0.05], [-0.3, -s * 0.04]];

export function createCreature(app, assets, wearing = [], variants = {}) {
    const { model } = assets;
    const root = new pc.Entity('creature');
    app.root.addChild(root);
    const squash = new pc.Entity();
    root.addChild(squash);
    const part = (name, build, parent = squash) => model(`narly:${name}`, build, null, { parent, cast: true });
    const joint = (x, y, z, parent = squash) => { const e = new pc.Entity(); e.setLocalPosition(x, y, z); parent.addChild(e); return e; };

    const worn = new Set(wearing);
    part('body', buildBody);
    const tusk = joint(1.22, 0.12, 0);
    part('tusk', buildTusk, tusk);
    if (![...worn].some((id) => HEADGEAR.has(id))) part('cap', buildCap);
    const goggles = joint(0.83, 0.72, 0);
    goggles.setLocalScale(1.3, 1.3, 1.3);
    part('goggles', buildGoggles, joint(-0.83, -0.74, 0, goggles));

    const tail = joint(-1.16, -0.02, 0);
    part('tail', (b) => {
        b.loft(hide, [[-0.72, 0.16, 0.06, 0.05], [-0.4, 0.08, 0.1, 0.08], [-0.1, 0.02, 0.17, 0.14], [0.16, 0, 0.2, 0.17]], {}, 20, 16);
        for (const s of [-1, 1]) b.blade(SKIN.body, fluke(s), 0.12, { pos: [-0.56, 0.14, 0], rot: [s * 62, 0, -8] });
    }, tail);

    // Eyes with heavy, unbothered lids.
    const eyes = joint(0, 0, 0);
    const pupils = joint(0, 0, 0, eyes);
    const lids = joint(0.9, 0.25, 0);
    part('eyes', (b) => {
        for (const s of [-1, 1]) b.sphere('#ffffff', 0.21, { pos: [0.9, 0.2, s * 0.49], scale: [1.08, 0.9, 0.62] }, 28);
    }, eyes);
    part('pupils', (b) => {
        for (const s of [-1, 1]) {
            b.sphere(SKIN.iris, 0.115, { pos: [0.95, 0.17, s * 0.6], scale: [1, 1, 0.42] }, 24);
            b.sphere('#0c0620', 0.062, { pos: [0.965, 0.17, s * 0.642], scale: [1, 1, 0.4] });
            b.sphere('#ffffff', 0.028, { pos: [1.0, 0.215, s * 0.665], finish: 'glow' }, 8);
        }
    }, pupils);
    part('lids', (b) => {
        for (const s of [-1, 1]) {
            b.surface((u, v) => {
                const a = u * Math.PI * 2, p = v * Math.PI * 0.5;
                return [Math.sin(p) * Math.sin(a) * 0.255, Math.cos(p) * 0.21 + 0.01, s * 0.49 + Math.sin(p) * Math.cos(a) * 0.17];
            }, 28, 10, SKIN.lid, () => [0, 0, s * 0.49]);
            b.sweep(SKIN.lip, [[-0.25, 0.012, s * 0.53], [0, 0.0, s * 0.665], [0.25, 0.028, s * 0.53]], 0.022, {});
        }
    }, lids);

    // The mouth: a wide grin on the side the camera sees, with one tongue lolling out of it.
    const mouth = joint(1.0, -0.27, 0);
    part('mouth', (b) => {
        b.sphere('#4a0830', 0.3, { pos: [0.0, -0.07, 0.34], scale: [1.0, 1.0, 1.4] }, 28);
        b.rbox('#ffffff', 0.34, 0.1, 0.5, { pos: [0.1, 0.07, 0.4], rot: [0, 0, 6] }, 0.45);
    }, mouth);
    const tongue = joint(0.06, -0.15, 0.36, mouth);
    part('tongue', (b) => {
        b.sweep('#ff4f7a', [[-0.08, 0.04, 0], [0.08, -0.1, 0.01], [0.16, -0.38, 0.05]], [0.11, 0.095, 0.05], {});
    }, tongue);
    mouth.enabled = false;

    const flippers = [-1, 1].map((s) => {
        const j = joint(0.3, -0.46, s * 0.56);
        part(`flipper${s}`, (b) => b.blade((p) => mixHex(SKIN.body, SKIN.back, Math.min(1, -p[1])), fin, 0.14, { rot: [-s * 24, 0, 0] }), j);
        return j;
    });

    for (const id of worn) if (WEAR[id]) part(`wear:${id}:${variants[id] ?? 0}`, variantify(WEAR[id], variants[id] ?? 0));

    const anim = { time: 0, flap: 0, squashT: 9, boostT: 9, joyT: 9, blink: 2, blinkDouble: false, tilt: 0, open: 0, wagT: 9, tongueT: 9 };

    return {
        root, wearing: [...worn],
        trigger(kind) {
            if (kind === 'bounce') { anim.squashT = 0; anim.wagT = 0; anim.tongueT = 0; }
            if (kind === 'boost') { anim.boostT = 0; anim.wagT = 0; anim.tongueT = 0; }
            if (kind === 'joy') { anim.joyT = 0; anim.wagT = 0; anim.tongueT = 0; }
        },
        /** mode: 'idle' | 'play' | 'dead' */
        update(dt, { mode = 'idle', vy = 0, vx = 10, stunned = false, happy = false, under = false, spin = 0, riding = false, frozen = false } = {}) {
            if (frozen) dt = 0;       // caught in the ice: nothing moves
            anim.joyT += dt;
            anim.time += dt;
            anim.squashT += dt;
            anim.boostT += dt;
            anim.wagT += dt;
            anim.tongueT += dt;
            anim.blink -= dt;
            if (anim.blink < -0.12) {
                if (anim.blinkDouble) { anim.blink = 1.4 + Math.random() * 2.6; anim.blinkDouble = false; }
                else {
                    anim.blink = 1.4 + Math.random() * 2.6;
                    if (Math.random() < 0.22) { anim.blink = 0.32; anim.blinkDouble = true; }   // a quick double-blink
                }
            }
            const t = anim.time;
            const excited = happy || (anim.boostT < 1.2) || anim.squashT < 1.2 || anim.joyT < 1.2 || anim.wagT < 1.6;
            const boosting = anim.boostT < 0.45;
            const bouncing = anim.squashT < 0.45;
            const falling = mode === 'play' && !riding && (under ? -vy : vy) < -7;
            const state = boosting ? 'boost' : bouncing ? 'bounce' : falling ? 'fall' : mode === 'play' ? 'fly' : 'idle';

            anim.flap += dt * { boost: 24, bounce: 14, fall: 17, fly: 9, idle: 2.6 }[state];
            const sweep = { boost: 34, bounce: 22, fall: 26, fly: 20, idle: 10 }[state];
            flippers.forEach((f) => f.setLocalEulerAngles(0, 0, Math.sin(anim.flap) * sweep));
            const wag = anim.wagT < 0.75 ? (1 - anim.wagT / 0.75) : 0;
            const tailSpeed = state === 'idle' ? 3 : (excited ? 26 : 14);
            const tailAmp = state === 'idle' ? 12 : 20 + wag * 34 + (excited ? 8 : 0);
            tail.setLocalEulerAngles(Math.sin(t * tailSpeed * 0.4) * 7, 0, Math.sin(t * tailSpeed + 1) * tailAmp);

            let sx = 1, sy = 1;
            if (bouncing) {
                const s = Math.cos(anim.squashT * 18) * Math.exp(-anim.squashT * 7) * 0.26;
                sx += s; sy -= s;
            } else if (boosting) {
                const s = Math.sin(Math.min(1, anim.boostT / 0.45) * Math.PI) * 0.14;
                sx += s; sy -= s * 0.6;
            } else sy += Math.sin(t * 2.6) * 0.016;
            squash.setLocalScale(sx, sy, sy);

            // Nose follows the flight path: up while climbing, down into a dive.
            const path = Math.atan2(vy, Math.max(6, vx)) * 57.3;
            const target = mode === 'play' ? Math.max(-62, Math.min(62, riding ? path * 0.4 : path)) : Math.sin(t * 1.3) * 4;
            anim.tilt += (target - anim.tilt) * Math.min(1, dt * 7);
            const roll = stunned ? t * 800 : 0;
            root.setLocalEulerAngles(spin ? spin * 720 : 0, mode === 'idle' ? -26 + Math.sin(t * 0.7) * 10 : -14, mode === 'dead' ? -80 : anim.tilt + roll);

            const worried = falling || stunned || mode === 'dead' || frozen;
            const joyful = !worried && (happy || boosting || bouncing || anim.joyT < 0.9);
            const shut = anim.blink < 0 && !worried;
            const wide = worried ? 1.16 : joyful ? 1.08 : 1;
            eyes.setLocalScale(1, 1, 1);
            pupils.setLocalPosition(0, worried ? 0.03 : Math.max(-0.05, Math.min(0.05, vy * 0.004)), 0);
            const gaze = worried ? 0.8 : 1;
            pupils.setLocalScale(1, gaze === 1 ? 1 : 0.92, 1);
            eyes.setLocalPosition(0.9 - 0.9 * wide, 0.2 - 0.2 * wide, 0);
            eyes.setLocalScale(wide, wide, 1);
            anim.open += ((joyful ? 1 : worried ? 0.7 : 0) - anim.open) * Math.min(1, dt * 14);
            mouth.enabled = anim.open > 0.08 || frozen;
            const o = frozen ? 0.8 : anim.open;
            mouth.setLocalScale(worried ? o * 0.75 : o, o * (worried ? 1.15 : 1), 1);
            const showing = (happy || anim.tongueT < 0.8) && !worried;
            const inOut = anim.tongueT < 0.8 ? Math.sin(anim.tongueT / 0.8 * Math.PI * 2) : Math.sin(t * 12);
            tongue.enabled = showing;
            if (showing) {
                const pop = anim.tongueT < 0.8 ? Math.max(0.15, Math.sin(anim.tongueT / 0.8 * Math.PI)) : 1;
                tongue.setLocalScale(1, pop, 1);
                tongue.setLocalEulerAngles(0, 0, Math.sin(t * 22) * (10 + inOut * 14) - Math.min(22, vx * 0.7));
            }
            // Lids: half closed when cool, wide open in trouble, a happy squint in a frenzy.
            lids.setLocalPosition(0.9, shut ? 0.1 : worried ? 0.33 : happy ? 0.2 : 0.235, 0);
            lids.setLocalScale(1, shut ? 1.35 : 1, 1);
            lids.setLocalEulerAngles(0, 0, worried ? 14 : -7);
            return state;
        },
        /** Tip of the tusk in world space (for the Taco Turbo flame). */
        tuskTip() { return tusk.getWorldTransform().transformPoint(new pc.Vec3(1.4, 0.72, 0)); },
        destroy() { root.destroy(); }
    };
}
