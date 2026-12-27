/**
 * The title scene: NARLYA bursts in from the left while snacks and silly things
 * tumble around him at different depths. Tap him and he shows off.
 */
import * as pc from '../../vendor/playcanvas.min.mjs';
import { elementModel } from './world-view.js';
import { cloudModel } from './scenery.js';

export function donut(icing, seed) {
    return (b) => {
        b.torus('#d99a4a', 0.82, 0.42, {}, 1, 48, 20);
        b.torus(icing, 0.82, 0.4, { pos: [0, 0, 0.12] }, 1, 48, 20);
        const colours = ['#ffffff', '#ffe23a', '#3ad8ff', '#7cff8a', '#8a5cff'];
        for (let i = 0; i < 24; i++) {
            const a = (i / 24) * Math.PI * 2 + seed, r = 0.82 + Math.sin(i * 7.3) * 0.2;
            b.rbox(colours[i % 5], 0.2, 0.07, 0.07, { pos: [Math.cos(a) * r, Math.sin(a) * r, 0.5], rot: [0, 0, (i * 67) % 180] }, 0.5);
        }
    };
}

/** Where each thing hangs: screen fractions, depth and size, for wide and tall screens. */
const CAST = [
    { make: 'donut:#ff5fa8', wide: [0.42, 0.72], tall: [0.13, 0.7], z: 1, size: 1.15 },
    { make: 'donut:#7a3b22', wide: [0.94, 0.32], tall: [0.9, 0.44], z: -5, size: 1.1 },
    { make: 'sushi', wide: [0.53, 0.17], tall: [0.12, 0.44], z: -2, size: 1.2 },
    { make: 'toilet', wide: [0.91, 0.73], tall: [0.87, 0.74], z: 0, size: 1.35 },
    { make: 'taco', wide: [0.56, 0.86], tall: [0.5, 0.82], z: -1, size: 1 },
    { make: 'burger', wide: [0.69, 0.2], tall: [0.88, 0.22], z: -9, size: 1.4 }
];
const CLOUDS = [[0.08, 0.5, -10, 1], [0.66, 0.78, -6, 0], [0.98, 0.4, -14, 2], [0.44, 0.32, -18, 1], [0.8, 0.9, 2, 2]];

const back = (k) => { const x = Math.min(1, Math.max(0, k)) - 1; return 1 + x * x * (2.7 * x + 1.7); };   // overshoots, then settles

export function createIntro(app, assets, particles) {
    const things = CAST.map((spec, i) => {
        const [kind, hex] = spec.make.split(':');
        const e = kind === 'donut' ? assets.model(`intro:donut:${hex}`, donut(hex, i), null, {}) : elementModel(assets, kind);
        e.enabled = false;
        return { ...spec, e, i };
    });
    const clouds = CLOUDS.map(([fx, fy, z, v]) => {
        const e = cloudModel(assets, 'harbour', v, 4.6);
        e.enabled = false;
        return { e, fx, fy, z };
    });
    let age = 0, cheer = 9, on = false;

    return {
        /** Play the entrance again. */
        restart() { age = 0; cheer = 9; },
        cheer() { cheer = 0; },
        update(dt, time, { on: active, view, creature, x, y }) {
            if (!active) {
                if (on) for (const t of [...things, ...clouds]) t.e.enabled = false;
                on = false;
                return false;
            }
            on = true;
            age += dt;
            cheer += dt;
            const tall = view.width < view.height * 1.45;
            const unit = Math.min(view.height / 9.5, view.width / 15);   // keeps everything in frame when the window is narrow
            const at = (fx, fy, z) => {
                const k = (view.dist - z) / view.dist;
                return [view.x + (fx - 0.5) * view.width * k, view.y + (0.5 - fy) * view.height * k];
            };
            for (const t of things) {
                const [fx, fy] = tall ? t.tall : t.wide;
                const pop = back((age - 0.45 - t.i * 0.13) / 0.55);
                const [px, py] = at(fx, fy, t.z);
                const s = t.size * unit * Math.max(0.01, pop);
                t.e.enabled = age > 0.45 + t.i * 0.13;
                t.e.setPosition(px + Math.sin(time * 0.8 + t.i) * 0.18, py + Math.sin(time * 1.4 + t.i * 2) * 0.3 * unit, t.z);
                t.e.setLocalScale(s, s, s);
                t.e.setEulerAngles(Math.sin(time * 0.9 + t.i) * 14, Math.sin(time * 0.7 + t.i * 3) * 34, Math.sin(time * 1.1 + t.i) * 16 + (1 - pop) * 360);
            }
            for (const c of clouds) {
                const [px, py] = at(c.fx, c.fy, c.z);
                c.e.enabled = true;
                c.e.setPosition(px + Math.sin(time * 0.25 + c.fx * 9) * 0.6, py, c.z);
                c.e.setLocalScale(unit * 0.75, unit * 0.75, unit * 0.75);
            }

            // NARLYA: swoops in from off-screen with a barrel roll, then hovers, big and pleased with himself.
            const k = Math.min(1, age / 1.1), ease = back(k);
            const spin = cheer < 0.8 ? (cheer / 0.8) * 360 : 0;
            const size = 1.75 * unit * (cheer < 0.8 ? 1 + Math.sin((cheer / 0.8) * Math.PI) * 0.18 : 1);
            const hx = x - (1 - ease) * view.width * 0.8;
            const hy = y + Math.sin(time * 1.8) * 0.25 * unit - Math.sin(k * Math.PI) * 1.6 * unit;
            creature.root.setPosition(hx, hy, 0);
            creature.root.setLocalScale(size, size, size);
            const e = creature.root.getLocalEulerAngles();
            creature.root.setLocalEulerAngles(e.x + (1 - k) * 360 + spin, -24 + Math.sin(time * 0.7) * 9, 9 + Math.sin(time * 1.8) * 5 + (1 - k) * 25);
            if (k < 1) for (let i = 0; i < 3; i++) particles.emit({ x: hx - 2 * unit, y: hy + (Math.random() - 0.5) * unit, vx: -6, size: 0.6 * unit, life: 0.5, color: ['#ff4d6d', '#ffe93a', '#3ab8ff'][i] });
            else if (Math.random() < dt * 9) particles.emit({ x: hx + (Math.random() - 0.5) * 7 * unit, y: hy + (Math.random() - 0.5) * 4 * unit, z: 1, size: 0.35, life: 0.9, color: '#ffffff', shape: 'star', grow: -0.3 });
            return true;
        }
    };
}
