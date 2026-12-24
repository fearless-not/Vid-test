/**
 * Batch 3, underwater: three designs for each new sea enemy and power-up, waiting for approval.
 * Nothing in here is imported by the game.
 */
import { eyes } from '../src/render/elements.js';
import { starOutline } from '../src/render/geometry.js';

const M = { finish: 'metal' }, MATTE = { finish: 'matte' }, GLOW = { finish: 'glow' };
const range = (n) => Array.from({ length: n }, (_, i) => i);
const ring = (n, f) => range(n).forEach((i) => f((i / n) * Math.PI * 2, i));
const hash = (i) => ((i * 0.618034) % 1);
const sp = (b, c, r, pos, scale, extra = {}) => b.sphere(c, r, { pos, ...(scale ? { scale } : {}), ...extra });
const spark = (b, x, y, z, r = 0.25, c = '#fff8d0') => b.blade(c, starOutline(4, r, r * 0.2), 0.04, { pos: [x, y, z], ...GLOW });
const teeth = (b, x0, x1, y, z, n, up = false) => range(n).forEach((i) => { const x = x0 + ((x1 - x0) * i) / (n - 1); b.blade('#ffffff', [[-0.07, 0], [0.07, 0], [0, up ? 0.18 : -0.18]], 0.08, { pos: [x, y, z] }); });
const bubbles = (b, list) => list.forEach(([x, y, r]) => { sp(b, '#d8fbff', r, [x, y, 0.3]); sp(b, '#ffffff', r * 0.3, [x - r * 0.35, y + r * 0.35, 0.3 + r * 0.9], null, GLOW); });

export const BATCH = [];
const element = (id, name, fam, ...designs) => BATCH.push({ id, name, family: fam, current: null, designs });

// ================================================================ enemies (they swim left, towards Narly)
const shark = (b, top, belly, hammer) => {
    b.loft((p) => (p[1] < -0.05 ? belly : top), [[-1.35, 0.1, 0.06, 0.1], [-1.0, 0, 0.36, 0.3], [-0.35, -0.02, 0.56, 0.45], [0.45, 0.02, 0.4, 0.34], [1.05, 0.08, 0.14, 0.14], [1.25, 0.1, 0.04, 0.05]], {});
    b.blade(top, [[-0.3, 0.4], [0.15, 1.15], [0.35, 1.05], [0.4, 0.35]], 0.14, {});
    b.blade(top, [[1.1, 0.1], [1.7, 0.75], [1.5, 0.1], [1.65, -0.45]], 0.14, {});
    for (const z of [0.42, -0.42]) b.blade(top, [[-0.35, -0.2], [0.3, -0.85], [0.3, -0.3]], 0.1, { pos: [0, 0, z] });
    if (hammer) { b.rbox(top, 0.42, 0.34, 1.5, { pos: [-1.25, 0.12, 0] }, 0.45); eyes(b, -1.25, 0.14, 0.8, 0.75, true); } else eyes(b, -0.82, 0.16, 0.45, 0.85, true);
};
element('shark', 'Shark', 'Deep Dive',
    ['Grey hunter', (b) => { shark(b, '#5d7894', '#eef4fa'); b.blade('#7a1020', [[-1.2, -0.12], [-0.45, -0.2], [-0.5, -0.45], [-1.0, -0.38]], 0.06, { pos: [0, 0, 0.5] }); teeth(b, -1.12, -0.55, -0.15, 0.55, 5); teeth(b, -1.0, -0.6, -0.4, 0.55, 4, true); }],
    ['Tiger stripes', (b) => { shark(b, '#4a8a8a', '#f4ecd0'); range(5).forEach((i) => b.blade('#16323a', [[-0.06, 0.34], [0.14, 0.34], [-0.1, -0.02]], 0.06, { pos: [-0.35 + i * 0.28, 0.02, 0.5 - i * 0.04] })); teeth(b, -1.08, -0.6, -0.18, 0.5, 5); }],
    ['Hammerhead', (b) => { shark(b, '#6a5a94', '#e8e0f8', true); teeth(b, -1.05, -0.6, -0.2, 0.45, 4); }]);

const tentacles = (b, c, n, r, len, y) => range(n).forEach((i) => { const x = -r + (2 * r * i) / (n - 1); b.sweep(c, [[x, y, (i % 2) * 0.3 - 0.15], [x + 0.18, y - len * 0.35, 0], [x - 0.16, y - len * 0.68, 0.1], [x + 0.1, y - len, 0]], [0.1, 0.03], {}); });
element('jellyfish', 'Jellyfish', 'Deep Dive',
    ['Pink stinger', (b) => { b.lathe('#ff6fc0', [[0.95, 0], [1.0, 0.25], [0.75, 0.75], [0.3, 1.0], [0.02, 1.05]], { pos: [0, -0.05, 0] }); ring(12, (a) => sp(b, '#ffc4e8', 0.16, [Math.cos(a) * 0.9, -0.05, Math.sin(a) * 0.9])); tentacles(b, '#ff9ad6', 6, 0.6, 1.25, -0.05); eyes(b, 0, 0.4, 0.9, 1, true); }],
    ['Electric blue', (b) => { sp(b, '#3fc4ff', 0.85, [0, 0.3, 0], [1.1, 0.85, 1], GLOW); sp(b, '#bff4ff', 0.45, [0, 0.55, 0.45], [1.2, 0.6, 0.6], GLOW); tentacles(b, '#7ee8ff', 7, 0.7, 1.45, -0.25); for (const [x, y] of [[-1.15, 0.5], [1.15, -0.1]]) b.blade('#fff14a', [[0, 0.4], [-0.2, -0.02], [0, 0], [-0.08, -0.4], [0.22, 0.08], [0.02, 0.08]], 0.07, { pos: [x, y, 0.2], ...GLOW }); eyes(b, 0, 0.22, 0.86, 1.1, true); }],
    ['Lion’s mane', (b) => { b.lathe('#e8702a', [[1.1, 0], [1.05, 0.3], [0.7, 0.62], [0.02, 0.75]], { pos: [0, 0.1, 0] }); ring(9, (a) => sp(b, '#ffa23a', 0.3, [Math.cos(a) * 0.85, 0.12, Math.sin(a) * 0.85], [1, 0.7, 1])); range(13).forEach((i) => { const x = -0.8 + i * 0.133; b.sweep(i % 2 ? '#c4401f' : '#ffb35a', [[x, 0, 0.1], [x * 1.4, -0.55 - hash(i) * 0.3, 0.2], [x * 1.3 + 0.2, -1.1 - hash(i * 3) * 0.35, 0.1]], [0.07, 0.02], {}); }); eyes(b, 0, 0.42, 0.9, 1, true); }]);

const spikes = (b, c, r, n, len) => range(n).forEach((i) => { const y = 1 - (i / (n - 1)) * 2, s = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996; const d = [Math.cos(a) * s, y, Math.sin(a) * s]; if (d[2] > 0.72 && y > -0.3) return; b.sweep(c, [d.map((v) => v * r * 0.92), d.map((v) => v * (r + len))], [0.08, 0.005], {}); });
element('pufferfish', 'Pufferfish', 'Reef',
    ['Sandy spikes', (b) => { sp(b, '#e8c24a', 0.9, [0, 0, 0]); sp(b, '#fdf3cf', 0.7, [0, -0.3, 0.3]); spikes(b, '#8a6a1c', 0.9, 60, 0.3); b.blade('#e8a23c', [[0.85, 0], [1.45, 0.45], [1.35, 0], [1.45, -0.45]], 0.1, {}); eyes(b, -0.15, 0.22, 0.88, 1.15); sp(b, '#e8606a', 0.17, [-0.2, -0.2, 0.95], [1.3, 0.8, 0.6]); }],
    ['Purple grump', (b) => { sp(b, '#8a4fc8', 0.92, [0, 0, 0]); sp(b, '#d8c4f4', 0.68, [0, -0.32, 0.32]); spikes(b, '#ffd23e', 0.92, 44, 0.36); for (const s of [-1, 1]) b.blade('#b98ae8', [[0, 0.1], [s * 0.55, 0.4], [s * 0.55, -0.2]], 0.08, { pos: [s * 0.85, -0.2, 0.2] }); eyes(b, -0.1, 0.2, 0.9, 1.2, true); b.torus('#3a1458', 0.2, 0.05, { pos: [-0.1, -0.35, 0.98] }, 0.5, 18); }],
    ['Box puffer', (b) => { b.rbox('#ffd21a', 1.5, 1.35, 1.3, {}, 0.55); range(16).forEach((i) => sp(b, '#1a1230', 0.08, [(hash(i) - 0.5) * 1.2, (hash(i * 3) - 0.5) * 1.1, 0.66], [1, 1, 0.4])); b.blade('#f5a623', [[0.7, 0], [1.3, 0.4], [1.2, 0], [1.3, -0.4]], 0.12, {}); sp(b, '#ff8a9a', 0.2, [-0.55, -0.25, 0.68], [1, 0.8, 0.8]); eyes(b, -0.1, 0.22, 0.72, 1.25); }]);

const lure = (b, c, from, to) => { b.sweep('#3a2a44', [from, [(from[0] + to[0]) / 2, to[1] + 0.45, 0], to], 0.05, {}); sp(b, c, 0.22, to, null, GLOW); sp(b, c, 0.36, to, [1, 1, 0.2], GLOW); };
element('anglerfish', 'Anglerfish', 'Deep Dive',
    ['Midnight angler', (b) => { sp(b, '#2c2648', 0.95, [0.1, -0.1, 0], [1.1, 1, 0.9]); b.blade('#2c2648', [[0.9, 0], [1.6, 0.55], [1.45, 0], [1.6, -0.55]], 0.14, {}); b.blade('#8a1228', [[-0.95, -0.15], [0.15, -0.3], [-0.1, -0.75], [-0.75, -0.68]], 0.08, { pos: [0, 0, 0.82] }); teeth(b, -0.82, 0.02, -0.2, 0.9, 6); teeth(b, -0.66, -0.12, -0.7, 0.9, 4, true); lure(b, '#9fffd8', [-0.1, 0.75, 0], [-1.25, 0.85, 0.2]); eyes(b, -0.25, 0.28, 0.82, 1, true); }],
    ['Red gulper', (b) => { sp(b, '#a8283a', 0.9, [0.15, 0.05, 0], [1.2, 0.95, 0.9]); sp(b, '#3a0a14', 0.55, [-0.62, -0.25, 0.35], [0.9, 1.1, 0.8]); teeth(b, -1.0, -0.3, 0.14, 0.78, 5); teeth(b, -0.95, -0.35, -0.66, 0.78, 5, true); b.sweep('#a8283a', [[0.9, 0.05, 0], [1.55, 0.3, 0], [1.9, -0.15, 0]], [0.35, 0.05], {}); lure(b, '#ffd86a', [0.1, 0.8, 0], [-0.95, 1.1, 0.2]); eyes(b, 0.05, 0.35, 0.8, 0.95, true); }],
    ['Ghost angler', (b) => { sp(b, '#9ab8c8', 0.92, [0.1, -0.05, 0], [1.05, 1.05, 0.9], MATTE); ring(7, (a) => b.blade('#d8f4ff', [[-0.1, 0], [0.1, 0], [0, 0.4]], 0.08, { pos: [0.1 + Math.cos(a) * 0.9, -0.05 + Math.sin(a) * 0.9, -0.2], rot: [0, 0, (a * 180) / Math.PI - 90] })); b.blade('#1a2a3a', [[-0.8, -0.25], [0.2, -0.35], [-0.3, -0.7]], 0.08, { pos: [0, 0, 0.84] }); teeth(b, -0.66, 0.08, -0.28, 0.92, 6); lure(b, '#ff8af0', [0.1, 0.82, 0], [-1.2, 0.7, 0.2]); eyes(b, -0.1, 0.22, 0.85, 1.15, true); }]);

const chain = (b, hex, y, n) => range(n).forEach((i) => b.torus(hex, 0.17, 0.055, { pos: [0, y + i * 0.27, 0], rot: [0, i % 2 ? 90 : 0, 0], scale: [1, 1.3, 1], ...M }, 1, 20));
const anchorShape = (b, hex, extra) => { b.tube(hex, 0.14, 0.14, 1.6, { pos: [0, 0, 0], ...extra }, 20); b.torus(hex, 0.26, 0.09, { pos: [0, 1.02, 0], ...extra }, 1, 28); b.tube(hex, 0.1, 0.1, 1.05, { pos: [0, 0.55, 0], rot: [0, 0, 90], ...extra }, 16); b.sweep(hex, [[-0.95, -0.25, 0], [-0.68, -0.8, 0], [0, -0.95, 0], [0.68, -0.8, 0], [0.95, -0.25, 0]], 0.15, extra); for (const s of [-1, 1]) b.blade(hex, [[s * 0.68, -0.25], [s * 1.02, 0.15], [s * 1.22, -0.35]], 0.18, extra); };
element('anchor', 'Anchor', 'Reef',
    ['Iron deadweight', (b) => { anchorShape(b, '#4a5468', M); chain(b, '#8a94a8', 1.35, 3); eyes(b, 0, 0.2, 0.17, 0.75, true); }],
    ['Rusty wreck', (b) => { anchorShape(b, '#a85a2a', MATTE); b.sweep('#3f8a3a', [[-0.5, 0.75, 0.15], [-0.05, 0.4, 0.2], [0.2, -0.1, 0.18], [-0.1, -0.6, 0.2], [0.15, -1.15, 0.1]], 0.07, {}); for (const [x, y] of [[-0.7, -0.75], [0.55, -0.85], [0.1, 0.62]]) sp(b, '#e8e0d0', 0.11, [x, y, 0.16], [1, 1, 0.6], MATTE); eyes(b, 0, 0.18, 0.18, 0.75, true); }],
    ['Golden hook', (b) => { anchorShape(b, '#ffb30f', M); b.torus('#c4202f', 0.2, 0.08, { pos: [0, -0.15, 0], rot: [90, 0, 0] }, 1, 24); spark(b, -0.75, 0.85, 0.2, 0.28); spark(b, 0.9, -0.7, 0.2, 0.18); eyes(b, 0, 0.22, 0.18, 0.75); }]);

// ================================================================ power-ups
const halo = (b, c, r) => b.torus(c, r, 0.06, { ...GLOW }, 1, 48);
element('bubble', 'Bubble Shield', 'Deep Dive',
    ['Silver bubble', (b) => { halo(b, '#d8fbff', 1.05); halo(b, '#7fe4ff', 0.92); b.blade('#4a8ae8', [[-0.52, 0.45], [0.52, 0.45], [0.45, -0.1], [0, -0.6], [-0.45, -0.1]], 0.2, {}); b.blade('#e8f8ff', [[-0.34, 0.3], [0, 0.3], [0, -0.38], [-0.3, -0.06]], 0.04, { pos: [0, 0, 0.13] }); bubbles(b, [[-0.85, 0.85, 0.18], [0.95, -0.7, 0.13]]); eyes(b, 0, 0.12, 0.2, 0.7); }],
    ['Turtle shell', (b) => { sp(b, '#2f9a5a', 0.85, [0, 0.05, 0], [1.1, 0.9, 0.65]); for (const [x, y, r] of [[0, 0.22, 0.3], [-0.55, 0, 0.2], [0.55, 0, 0.2], [0, -0.35, 0.22]]) b.torus('#ffd86a', r, 0.045, { pos: [x, y, 0.55] }, 1, 6); halo(b, '#b8fff0', 1.18); eyes(b, 0, 0.2, 0.62, 0.85); }],
    ['Giant soap globe', (b) => { sp(b, '#8fe8ff', 0.8, [0, 0, 0]); b.torus('#ff9ad6', 0.62, 0.05, { rot: [20, 30, 25], ...GLOW }, 0.35, 32); b.torus('#fff38a', 0.7, 0.04, { rot: [-15, -25, 200], ...GLOW }, 0.3, 32); sp(b, '#ffffff', 0.2, [-0.36, 0.42, 0.66], [1.3, 0.8, 0.4], GLOW); bubbles(b, [[0.95, 0.75, 0.22], [-1.0, -0.55, 0.16], [0.7, -0.95, 0.1]]); eyes(b, 0, -0.05, 0.78, 1); }]);

const shellHalf = (b, c, y, s, rot) => { range(7).forEach((i) => { const a = -1.2 + i * 0.4; b.sweep(c, [[0, y, -0.25], [Math.sin(a) * 0.7, y + s * 0.14, Math.cos(a) * 0.35], [Math.sin(a) * 1.15, y + s * 0.02, Math.cos(a) * 0.6]], [0.1, 0.22], {}); }); };
element('pearl', 'Pearl Oyster', 'Deep Dive',
    ['Pink oyster', (b) => { shellHalf(b, '#ff9ab8', -0.45, -1); range(7).forEach((i) => { const a = -1.2 + i * 0.4; b.sweep('#ff7aa0', [[0, -0.35, -0.4], [Math.sin(a) * 0.8, 0.45, -0.45], [Math.sin(a) * 1.05, 0.85, -0.35]], [0.1, 0.24], {}); }); sp(b, '#fdfaff', 0.42, [0, -0.02, 0.15], null, M); spark(b, -0.2, 0.2, 0.62, 0.22, '#ffffff'); eyes(b, 0, -0.55, 0.72, 0.85); }],
    ['Royal clam', (b) => { sp(b, '#6a48c8', 0.8, [0, -0.55, 0], [1.35, 0.5, 0.9]); sp(b, '#8a68e8', 0.75, [0, 0.55, -0.35], [1.35, 0.55, 0.7], { rot: [-40, 0, 0] }); b.torus('#ffd23e', 0.78, 0.06, { pos: [0, -0.4, 0], rot: [90, 0, 0], scale: [1.35, 1, 0.9], ...M }, 1, 48); sp(b, '#fff6d8', 0.46, [0, -0.02, 0.1], null, M); spark(b, 0.55, 0.3, 0.5, 0.24); eyes(b, 0, -0.66, 0.74, 0.8); }],
    ['Loose treasure pearl', (b) => { sp(b, '#f4f0ff', 0.82, [0, 0.05, 0], null, M); b.torus('#c8b8ff', 1.05, 0.045, { rot: [70, 0, 20], ...GLOW }, 1, 56); spark(b, -0.75, 0.8, 0.5, 0.3, '#ffffff'); spark(b, 0.9, -0.55, 0.4, 0.2, '#ffffff'); eyes(b, 0, 0.05, 0.8, 1.05); }]);

const star = (b, c, r, inner, depth) => b.blade(c, starOutline(5, r, inner), depth, {});
element('starfish', 'Starfish Magnet', 'Deep Dive',
    ['Orange grabber', (b) => { star(b, '#ff7a1f', 1.3, 0.6, 0.45); ring(5, (a) => range(3).forEach((i) => sp(b, '#ffd9a0', 0.09 - i * 0.015, [Math.sin(a) * (0.55 + i * 0.22), Math.cos(a) * (0.55 + i * 0.22), 0.24], [1, 1, 0.5]))); eyes(b, 0, 0.08, 0.3, 1); b.torus('#a83a0a', 0.2, 0.05, { pos: [0, -0.24, 0.28], rot: [0, 0, 180] }, 0.5, 18); }],
    ['Horseshoe star', (b) => { b.sweep('#e3263d', [[-0.7, -0.75, 0], [-0.82, 0.2, 0], [-0.45, 0.8, 0], [0.45, 0.8, 0], [0.82, 0.2, 0], [0.7, -0.75, 0]], 0.3, {}); for (const s of [-1, 1]) b.tube('#dfe6f4', 0.31, 0.31, 0.36, { pos: [s * 0.69, -0.88, 0], rot: [0, 0, -s * 5], ...M }, 24); b.blade('#ff9a2a', starOutline(5, 0.52, 0.24), 0.2, { pos: [0, -0.15, 0] }); for (const [x, y] of [[0, -1.1], [-0.25, -1.35], [0.25, -1.35]]) spark(b, x, y, 0.1, 0.16); eyes(b, 0, 0.78, 0.3, 0.8); }],
    ['Cobalt star', (b) => { star(b, '#2f6fe0', 1.25, 0.55, 0.4); b.blade('#7ee8ff', starOutline(5, 0.7, 0.3), 0.06, { pos: [0, 0, 0.23] }); for (const r of [1.45, 1.65]) b.torus('#7ee8ff', r, 0.03, { ...GLOW }, 1, 48); eyes(b, 0, 0.06, 0.3, 0.95); }]);

const horse = (b, c, fin) => { b.sweep(c, [[0.35, -1.05, 0], [0.65, -0.8, 0], [0.45, -0.55, 0], [0.15, -0.72, 0]], [0.05, 0.14], {}); b.sweep(c, [[0.4, -0.95, 0], [-0.05, -0.55, 0], [0.3, -0.05, 0], [0.15, 0.55, 0]], [0.14, 0.4, 0.42, 0.24], {}, 16, 48); sp(b, c, 0.42, [0.05, 0.72, 0]); b.tube(c, 0.11, 0.15, 0.55, { pos: [-0.42, 0.55, 0], rot: [0, 0, 70] }, 16); b.torus(c, 0.12, 0.05, { pos: [-0.7, 0.45, 0], rot: [0, 90, 0] }, 1, 20); range(4).forEach((i) => b.blade(fin, [[0, 0.15], [0.45, 0.22 - i * 0.04], [0.38, -0.1], [0, -0.1]], 0.08, { pos: [0.5 - i * 0.03, 0.55 - i * 0.34, 0] })); range(3).forEach((i) => b.blade(fin, [[-0.12, 0], [0.04, 0.36], [0.14, 0]], 0.1, { pos: [-0.05 + i * 0.18, 1.08 - i * 0.07, 0], rot: [0, 0, -i * 20] })); eyes(b, -0.02, 0.8, 0.38, 0.8); };
element('seahorse', 'Seahorse Dash', 'Reef',
    ['Sunny seahorse', (b) => { horse(b, '#ffb320', '#ff6f3a'); bubbles(b, [[1.1, -0.2, 0.12], [1.35, 0.25, 0.08]]); }],
    ['Teal racer', (b) => { horse(b, '#1fbfae', '#b6fff0'); b.torus('#e3263d', 0.4, 0.07, { pos: [0.05, 0.86, 0], rot: [72, 0, -8] }, 1, 32); for (const y of [0.35, -0.05, -0.45]) b.blade('#ffffff', [[0, 0.04], [0.75, 0], [0, -0.04]], 0.04, { pos: [0.75, y, 0.2], ...GLOW }); }],
    ['Coral dragon', (b) => { horse(b, '#e84a8a', '#ffd23e'); range(7).forEach((i) => sp(b, '#ffd23e', 0.07, [0.05 + Math.sin(i * 1.3) * 0.12, 0.3 - i * 0.18, 0.4], null, M)); spark(b, -0.85, 1.05, 0.2, 0.22); }]);

const chestBox = (b, wood, trim) => { b.rbox(wood, 1.9, 0.9, 1.15, { pos: [0, -0.5, 0] }, 0.14); for (const x of [-0.62, 0.62]) b.rbox(trim, 0.18, 0.96, 1.2, { pos: [x, -0.5, 0], ...M }, 0.12); b.rbox(wood, 1.9, 0.45, 1.05, { pos: [0, 0.5, -0.52], rot: [-55, 0, 0] }, 0.35); for (const x of [-0.62, 0.62]) b.rbox(trim, 0.18, 0.5, 1.1, { pos: [x, 0.5, -0.52], rot: [-55, 0, 0], ...M }, 0.3); };
const loot = (b) => range(34).forEach((i) => b.tube(i % 3 ? '#ffc62e' : '#ffab0f', 0.17, 0.17, 0.05, { pos: [(hash(i) - 0.5) * 1.5, 0.0 + hash(i * 7) * 0.28 - Math.abs(hash(i) - 0.5) * 0.25, (hash(i * 3) - 0.5) * 0.7], rot: [hash(i * 5) * 70 - 35, 0, hash(i * 9) * 70 - 35], ...M }, 14));
element('chest', 'Sunken Chest', 'Reef',
    ['Pirate hoard', (b) => { chestBox(b, '#8a4a1c', '#ffc62e'); loot(b); spark(b, -0.55, 0.5, 0.4, 0.26); spark(b, 0.7, 0.2, 0.5, 0.18); eyes(b, 0, -0.45, 0.62, 1); }],
    ['Barnacle chest', (b) => { chestBox(b, '#3a6a5a', '#8aa0a8'); loot(b); for (const [x, y] of [[-0.8, -0.8], [0.8, -0.25], [0.35, -0.85], [-0.4, -0.15]]) sp(b, '#d8d0c0', 0.12, [x, y, 0.6], [1, 1, 0.6], MATTE); b.sweep('#4fae3a', [[0.95, -0.9, 0.4], [1.2, -0.3, 0.4], [0.95, 0.25, 0.3], [1.25, 0.85, 0.2]], 0.07, {}); eyes(b, -0.05, -0.5, 0.62, 1); }],
    ['Jewel casket', (b) => { chestBox(b, '#7a1f6a', '#ffd86a'); loot(b); for (const [c, x, y] of [['#3fd0ff', -0.35, 0.3], ['#ff3f6a', 0.15, 0.4], ['#4fe07a', 0.55, 0.22]]) b.lathe(c, [[0.02, -0.2], [0.22, 0], [0.12, 0.15], [0.02, 0.16]], { pos: [x, y, 0.2], ...M }, 8, 8); spark(b, 0.15, 0.85, 0.3, 0.26); eyes(b, 0, -0.45, 0.62, 1); }]);
