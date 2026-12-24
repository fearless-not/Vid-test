/** Marshmallow clouds, the dim silhouettes behind each world and the ice of the results screen. */
import { mixHex } from './geometry.js';

/** [lit crown, body, warm shaded underside] */
const CLOUDS = {
    harbour: ['#fffde6', '#fff0a8', '#ffc766'],
    sunset:  ['#fffde6', '#ffeca8', '#ffbc6c'],
    groove:  ['#fff2e6', '#ffd3b8', '#c884cc'],
    space:   ['#e9ecff', '#bcc1f2', '#6f69b8']
};

/** A rounded slab with a couple of billows on top, like a soft cream loaf. */
export function cloudModel(assets, world, variant, width) {
    return assets.model(`cloud:${world}:${variant}:${width}`, (b) => {
        const [top, body, under] = CLOUDS[world];
        const paint = (cy) => (p) => {
            const h = Math.max(0, Math.min(1, (cy + p[1] + 0.55) / 1.45));
            return h < 0.42 ? mixHex(under, body, h / 0.42) : mixHex(body, top, (h - 0.42) / 0.58);
        };
        const soft = { finish: 'cloud' };
        b.rbox(paint(-0.14), width * 0.94, 1.0, 1.5, { pos: [0, -0.14, 0], ...soft }, 0.5);
        const layout = [
            [[-0.14, 0.34, 0.82], [0.21, 0.12, 0.6]],
            [[-0.24, 0.14, 0.58], [0.04, 0.4, 0.88], [0.3, 0.06, 0.48]],
            [[0.15, 0.36, 0.84], [-0.21, 0.14, 0.62]]
        ][variant % 3];
        for (const [fx, y, r] of layout) {
            const rx = Math.min(width * 0.32, r * (0.8 + width * 0.11));
            b.sphere(paint(y), 1, { pos: [fx * width, y, 0.05], scale: [rx, r * 0.95, 0.7], ...soft }, 22);
        }
        b.sphere(paint(-0.2), 1, { pos: [-width * 0.36, -0.2, 0.35], scale: [width * 0.17, 0.34, 0.6], ...soft }, 16);
        b.sphere(paint(-0.22), 1, { pos: [width * 0.34, -0.22, 0.35], scale: [width * 0.18, 0.32, 0.6], ...soft }, 16);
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
