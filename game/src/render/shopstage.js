/**
 * The shop stage: Narly floats on the left in a bright sky while ice-cube items
 * float in a panel on the right. Donuts and clouds drift around the frame.
 * Bouncers are bounced on, rides are ridden, outfits are modelled.
 * Drag across Narly to turn him.
 */
import { donut } from './intro.js';
import { cloudModel } from './scenery.js';

/** Where each decoration hangs: screen fractions, depth and size. Mostly around the panel's edges. */
const DECOR = [
    { kind: 'donut', hex: '#ffe14d', wide: [0.08, 0.09], tall: [0.13, 0.1], z: 1.5, size: 0.55, i: 0 },
    { kind: 'cloud', wide: [0.05, 0.4], tall: [0.06, 0.4], z: -6, size: 1.05, i: 1 },
    { kind: 'cloud', wide: [0.94, 0.09], tall: [0.92, 0.09], z: -8, size: 1.25, i: 2 },
    { kind: 'donut', hex: '#ff5f9b', wide: [0.94, 0.42], tall: [0.9, 0.4], z: 1.2, size: 1.3, i: 3 },
    { kind: 'donut', hex: '#ffffff', wide: [0.93, 0.82], tall: [0.88, 0.8], z: 0.5, size: 0.72, i: 4 },
    { kind: 'donut', hex: '#ff5f9b', wide: [0.12, 0.9], tall: [0.13, 0.88], z: 0.8, size: 0.58, i: 5 },
    { kind: 'donut', hex: '#b5712c', wide: [0.3, 0.08], tall: [0.3, 0.06], z: -3, size: 0.5, i: 6 },
    { kind: 'cloud', wide: [0.62, 0.03], tall: [0.6, 0.04], z: -12, size: 1.15, i: 7 },
    { kind: 'cloud', wide: [0.38, 0.06], tall: [0.4, 0.05], z: -10, size: 0.95, i: 8 }
];

export function createShopStage(app, assets, particles, canvas) {
    let spin = 0, drag = null, on = false, shown = false;

    canvas.addEventListener('pointerdown', (e) => { if (on) drag = e.clientX; });
    window.addEventListener('pointermove', (e) => { if (drag !== null) { spin += (e.clientX - drag) * 0.8; drag = e.clientX; } });
    window.addEventListener('pointerup', () => { drag = null; });
    window.addEventListener('pointercancel', () => { drag = null; });

    const decor = DECOR.map((spec) => {
        const e = spec.kind === 'donut' ? assets.model(`shop:donut:${spec.hex}`, donut(spec.hex, spec.i), null, {}) : cloudModel(assets, 'harbour', spec.i % 3, spec.kind === 'cloud' ? 4.6 : 3.6);
        e.enabled = false;
        return { ...spec, e };
    });

    return {
        turn(deg) { spin = deg; },
        update(dt, time, { on: active, view, x, y, item, preview, creature }) {
            on = active;
            if (!active) {
                if (shown && creature) creature.root.setEulerAngles(0, 0, 0);
                shown = false;
                for (const d of decor) d.e.enabled = false;
                return;
            }
            shown = true;
            const turn = Math.sin(time * 0.7) * 22 + spin;
            const hero = creature.root;
            const tall = view.width < view.height * 1.45;
            const unit = Math.min(view.height / 10.5, view.width / 16);
            const at = (fx, fy, z) => {
                const k = (view.dist + z) / view.dist;
                return [view.x + (fx - 0.5) * view.width * k, view.y + (0.5 - fy) * view.height * k];
            };
            for (const d of decor) {
                const [fx, fy] = tall ? d.tall : d.wide;
                const [px, py] = at(fx, fy, d.z);
                const s = d.size * unit * ((d.kind === 'cloud' ? 1.05 : 1) * ((view.dist + d.z) / view.dist));
                d.e.enabled = true;
                d.e.setPosition(px + Math.sin(time * 0.8 + d.i * 1.7) * 0.22, py + Math.sin(time * 1.25 + d.i * 2.1) * 0.3 * unit, d.z);
                d.e.setLocalScale(s, s, s);
                if (d.kind === 'donut') d.e.setEulerAngles(Math.sin(time * 0.9 + d.i) * 10, Math.sin(time * 0.7 + d.i * 3) * 30, Math.sin(time * 1.2 + d.i) * 13);
                else d.e.setEulerAngles(0, 0, 0);
            }
            if (Math.random() < dt * 6) particles.emit({ x: x + (Math.random() - 0.5) * 6, y: y + (Math.random() - 0.5) * 4.5, z: 0.5, size: 0.3, life: 1, color: '#ffffff', shape: 'star', grow: -0.3 });

            if (!item || item.kind === 'wear') {            // Narly models it
                hero.setPosition(x, y + Math.sin(time * 2) * 0.18, 0);
                hero.setLocalScale(1.5, 1.5, 1.5);
                hero.setEulerAngles(0, turn, Math.sin(time * 1.3) * 5);
                if (preview) preview.enabled = false;
                return;
            }
            if (!preview) return;
            preview.enabled = true;
            if (item.kind === 'ride') {                     // take it for a spin
                const hum = Math.sin(time * 9) * 0.05;
                const under = item.id === 'present' ? -1.4 : 1.15;
                preview.setLocalScale(1, 1, 1);
                preview.setPosition(x, y - 0.7 + hum, 0);
                preview.setEulerAngles(0, turn, Math.sin(time * 1.6) * 5);
                hero.setPosition(x, y - 0.7 + under + hum, 0.3);
                hero.setLocalScale(0.85, 0.85, 0.85);
                hero.setEulerAngles(0, turn * 0.5, Math.sin(time * 1.6) * 5);
                if (Math.random() < dt * 20) particles.emit({ x: x - 2.2, y: y - 1.2 + Math.random(), z: -0.5, vx: -5, size: 0.2, life: 0.6, color: '#d8fbff', shape: 'ring' });
                return;
            }
            // a bouncer: Narly drops onto it again and again to show the spring
            const cycle = (time % 1.7) / 1.7;
            const height = Math.sin(cycle * Math.PI) * 1.5;
            const squash = cycle < 0.14 ? Math.sin((cycle / 0.14) * Math.PI) * 0.3 : 0;
            preview.setPosition(x, y - 1.9 - squash * 0.6, 0);
            preview.setLocalScale(1.25 * (1 + squash), 1.25 * (1 - squash), 1.25);
            preview.setEulerAngles(0, turn, 0);
            hero.setPosition(x - 0.25, y - 0.1 + height - squash * 0.9, 0);
            hero.setLocalScale(0.8, 0.8, 0.8);
            hero.setEulerAngles(0, 0, Math.cos(cycle * Math.PI) * 14);
            if (cycle < dt / 1.7 + 0.001) particles.burst(x, y - 1.1, { colors: ['#ffffff', '#ffe14d', '#7ee8ff'], shape: 'star', n: 10, speed: 5, size: 0.3, life: 0.5, g: 6 });
        }
    };
}
