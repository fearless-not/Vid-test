/**
 * Fluffy white clouds. The base carries a thin flat slab — the landable surface
 * at ~+0.0 ... on top of which a pillowy crown of rounded puffs is layered,
 * bright on top, pale cool blue underneath, with a soft cool-grey belly below.
 * Three shapes — wide / cumulus / stacked — all share the same white body.
 */
import { mixHex } from './geometry.js';

/** [lit crown, body, cool underside] — near-white with a world-tinted cool belly */
const CLOUDS = {
    harbour: ['#ffffff', '#f2f8ff', '#c3d9ef'],
    sunset:  ['#ffffff', '#fdf6e4', '#ddcea2'],
    groove:  ['#ffffff', '#f3e8ff', '#b9a4e0'],
    space:   ['#ffffff', '#e3e8ff', '#a8abe0']
};

/**
 * Tall, plump fluffy clouds — three shapes, all white and full-bodied:
 * 0 = wide spread (image-18-ish), 1 = a big puffy cumulus mound,
 * 2 = a tall stack of puffs. The flat slab carries the physics top; the crown
 * grows far above it so the cloud reads as a tall, full heap rather than a slab.
 */
export function cloudModel(assets, world, variant, width) {
    return assets.model(`cloud:${world}:${variant}:${width}`, (b) => {
        const [top, body, under] = CLOUDS[world];
        const soft = { finish: 'cloud' };
        const flat = width * 1.1;
        // Soft vertical shade: extra-bright crown, cooler body, pale blue belly.
        const paint = (cy) => (p) => {
            const h = Math.max(0, Math.min(1, (cy + p[1] + 0.75) / 1.7));
            return h < 0.4 ? mixHex(under, body, h / 0.4) : mixHex(body, top, (h - 0.4) / 0.6);
        };
        // The shared flat base slab: the landable surface, chunkier now.
        b.rbox(paint(-0.3), flat, 0.58, 1.55, { pos: [0, -0.34, -0.02], ...soft }, 0.55);
        if (variant === 0) {
            // Wide & full — a broad row of big, plump puffs with a soft mound in the middle.
            for (const [fx, y, r] of [[-0.36, 0.2, 0.62], [-0.14, 0.44, 0.76], [0.06, 0.5, 0.82], [0.28, 0.4, 0.64], [0.42, 0.16, 0.5]]) {
                b.sphere(paint(y), 1, { pos: [fx * flat, y, 0.1], scale: [Math.min(flat * 0.4, r * (0.92 + flat * 0.08)), r * 0.92, Math.max(0.56, r * 0.74)], ...soft }, 28);
            }
            for (const [fx, y] of [[-0.18, 0.78], [0.18, 0.84]]) b.sphere('#ffffff', 0.055, { pos: [fx * flat, y, 0.52], finish: 'glow' }, 8);
            for (const s of [-1, 1]) b.sphere(paint(-0.2), 1, { pos: [s * flat * 0.4, -0.1, 0.32], scale: [Math.min(flat * 0.24, 0.5), 0.4, 0.6], ...soft }, 18);
        } else if (variant === 1) {
            // Puffy cumulus — one big, tall mound with shoulder puffs.
            for (const [fx, y, r] of [[0, 0.52, 0.95], [-0.24, 0.34, 0.68], [0.24, 0.34, 0.7], [-0.1, 0.16, 0.52], [0.13, 0.18, 0.54], [-0.38, 0.1, 0.46], [0.38, 0.12, 0.46]]) {
                b.sphere(paint(y), 1, { pos: [fx * flat, y, 0.1], scale: [Math.min(flat * 0.42, r * (0.92 + flat * 0.08)), r * 0.94, Math.max(0.56, r * 0.72)], ...soft }, 30);
            }
            for (const [fx, fy] of [[-0.22, 0.72], [0.12, 0.92], [0.28, 0.66]]) b.sphere('#ffffff', 0.06, { pos: [fx * flat, fy, 0.5], finish: 'glow' }, 8);
        } else {
            // Tall & stacked — a tower of big, plump puffs.
            for (const [fx, y, r] of [[0, 0.24, 0.78], [-0.2, 0.06, 0.58], [0.22, 0.08, 0.56], [0.03, 0.6, 0.64], [-0.04, 0.95, 0.48]]) {
                b.sphere(paint(y), 1, { pos: [fx * flat * 0.68, y, 0.1], scale: [Math.min(flat * 0.4, r * (0.92 + flat * 0.08)), r * 0.92, Math.max(0.52, r * 0.7)], ...soft }, 28);
            }
            for (const s of [-1, 1]) b.sphere(paint(-0.2), 1, { pos: [s * flat * 0.36, -0.06, 0.28], scale: [Math.min(flat * 0.22, 0.46), 0.36, 0.5], ...soft }, 16);
            b.sphere('#ffffff', 0.055, { pos: [0.02 * flat, 1.18, 0.46], finish: 'glow' }, 8);
        }
        // Soft, puffy belly under the slab — pale cool blue, not warm mustard.
        b.sphere(paint(-0.5), 1, { pos: [0, -0.44, 0.18], scale: [flat * 0.44, 0.27, 0.6], ...soft }, 18);
    }, null, { cast: true, receive: true });
}

// ------------------------------------------------------- underwater silhouettes
const flat = (b, outline, z = 0) => b.blade('#ffffff', outline, 0.2, { pos: [0, 0, z], finish: 'flat' });
const blobby = (cx, cy, rx, ry, seed, n = 26) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2, k = 1 + 0.16 * Math.sin(a * 3 + seed) + 0.1 * Math.sin(a * 7 + seed * 2);
    return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k];
});
const line = (b, pts, r0, r1) => b.sweep('#ffffff', pts.map(([x, y]) => [x, y, 0]), [r0, r1], { finish: 'flat' }, 6, 24);

/** Tall wobbly rock stacks, coral heads, sea fans and weed. Drawn in one flat tone. */
export const SILHOUETTES = [
    (b) => { flat(b, [[-4.5, -1], [-2.6, 2], [-1.8, 9], [-2.6, 15], [-1.9, 17.2], [0.8, 17.6], [1.6, 15.5], [1.0, 9], [2.2, 3], [5, -1]]); flat(b, blobby(3.8, 1, 2.6, 2.4, 2), 0.1); },
    (b) => { flat(b, [[-6, -1], [-4, 3.5], [-2.8, 4.2], [2.8, 4.6], [4.2, 3], [6, -1]]); for (const [x, y, r, s] of [[-2.5, 4.8, 1.7, 1], [0.6, 5.6, 2.1, 4], [3, 4.4, 1.3, 7]]) flat(b, blobby(x, y, r, r * 0.8, s), 0.1); },
    (b) => {
        flat(b, blobby(0, 0, 3.2, 1.6, 3));
        for (const [a, h] of [[-0.9, 4.5], [-0.4, 6.5], [0.05, 7.5], [0.5, 6], [1, 4]]) {
            line(b, [[0, 0], [Math.sin(a) * h * 0.4, h * 0.45], [Math.sin(a) * h * 0.8, h]], 0.34, 0.08);
            for (const s of [-1, 1]) line(b, [[Math.sin(a) * h * 0.4, h * 0.45], [Math.sin(a) * h * 0.4 + s * 1.1, h * 0.72]], 0.16, 0.05);
        }
    },
    (b) => { for (const [x, h] of [[-1.6, 9], [-0.4, 13], [0.7, 8], [1.8, 11]]) line(b, [[x, -1], [x + 0.9, h * 0.33], [x - 0.6, h * 0.66], [x + 0.5, h]], 0.42, 0.06); flat(b, blobby(0, -0.5, 3, 1.2, 5)); },
    (b) => { flat(b, [[-3, -1], [-1.2, 3], [-1.6, 6.5], [-4.2, 8.2], [-2.6, 9.6], [2.8, 9.2], [4.4, 7.8], [1.4, 6.4], [1, 3], [2.8, -1]]); for (const x of [-3, -1, 2.6]) line(b, [[x, 9], [x + 0.3, 7.6], [x - 0.2, 6]], 0.14, 0.04); }
];

/** A small far-off flyer, seen as a shadow. */
export const farBird = (b) => {
    b.sphere('#ffffff', 0.22, { scale: [2, 0.6, 0.5], finish: 'flat' }, 10);
    for (const s of [-1, 1]) flat(b, [[0.15, 0], [-0.1, s * 0.12], [-0.7, s * 0.55], [-0.35, s * 0.08], [-0.3, 0]]);
};
