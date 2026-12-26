/** Marshmallow clouds, the dim silhouettes behind each world and the ice of the results screen. */
import { mixHex } from './geometry.js';

/** [lit crown, body, warm shaded underside] */
const CLOUDS = {
    harbour: ['#fffde6', '#fff0a8', '#ffc766'],
    sunset:  ['#fffde6', '#ffeca8', '#ffbc6c'],
    groove:  ['#fff2e6', '#ffd3b8', '#c884cc'],
    space:   ['#e9ecff', '#bcc1f2', '#6f69b8']
};

/**
 * Flat-bottomed fluffy clouds — three shapes, each replacing the old slab look:
 * 0 = wide flat cloud (image-18), 1 = puffy cumulus with sparkle dots (image-19),
 * 2 = tall stacked puff. The flat slab keeps the physics top (~+0.55) a clean line.
 */
export function cloudModel(assets, world, variant, width) {
    return assets.model(`cloud:${world}:${variant}:${width}`, (b) => {
        const [top, body, under] = CLOUDS[world];
        const soft = { finish: 'cloud' };
        const flat = width * 1.12;
        const paint = (cy) => (p) => {
            const h = Math.max(0, Math.min(1, (cy + p[1] + 0.62) / 1.35));
            return h < 0.4 ? mixHex(under, body, h / 0.4) : mixHex(body, top, (h - 0.4) / 0.6);
        };
        // The shared flat base slab: the landable surface.
        b.rbox(paint(-0.2), flat, 0.42, 1.4, { pos: [0, -0.32, 0], ...soft }, 0.4);
        if (variant === 0) {
            // Wide & flat
            for (const [fx, y, r] of [[-0.26, 0.18, 0.42], [0.02, 0.36, 0.62], [0.27, 0.2, 0.4]]) {
                b.sphere(paint(y), 1, { pos: [fx * flat, y, 0.04], scale: [Math.min(flat * 0.32, r * (0.8 + flat * 0.1)), r * 0.72, Math.max(0.42, r * 0.58)], ...soft }, 22);
            }
            for (const s of [-1, 1]) b.sphere(paint(-0.2), 1, { pos: [s * flat * 0.4, -0.18, 0.3], scale: [Math.min(flat * 0.2, 0.4), 0.34, 0.58], ...soft }, 16);
        } else if (variant === 1) {
            // Puffy cumulus with sparkle dots
            for (const [fx, y, r] of [[-0.26, 0.3, 0.52], [0.03, 0.46, 0.62], [0.28, 0.3, 0.46], [-0.11, 0.14, 0.42], [0.13, 0.16, 0.4]]) {
                b.sphere(paint(y), 1, { pos: [fx * flat, y, 0.05], scale: [Math.min(flat * 0.3, r * (0.86 + flat * 0.08)), r * 0.78, Math.max(0.42, r * 0.6)], ...soft }, 24);
            }
            for (const [fx, fy] of [[-0.2, 0.56], [0.14, 0.7], [0.3, 0.5]]) b.sphere('#ffffff', 0.05, { pos: [fx * flat, fy, 0.44], finish: 'glow' }, 8);
        } else {
            // Tall & stacked
            for (const [fx, y, r] of [[0, 0.22, 0.56], [-0.22, 0.06, 0.44], [0.24, 0.08, 0.46]]) {
                b.sphere(paint(y), 1, { pos: [fx * flat * 0.6, y, 0.05], scale: [Math.min(flat * 0.36, r * (0.9 + flat * 0.08)), r * 0.64, Math.max(0.42, r * 0.56)], ...soft }, 22);
            }
            b.sphere(paint(0.42), 1, { pos: [0.02 * flat, 0.42, 0.05], scale: [Math.min(flat * 0.3, 0.6), 0.5, 0.44], ...soft }, 20);
            for (const s of [-1, 1]) b.sphere(paint(-0.2), 1, { pos: [s * flat * 0.4, -0.16, 0.26], scale: [Math.min(flat * 0.2, 0.4), 0.32, 0.52], ...soft }, 16);
        }
        // Warm belly under the slab
        b.sphere(paint(-0.42), 1, { pos: [0, -0.46, 0.14], scale: [flat * 0.38, 0.2, 0.58], ...soft }, 16);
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
