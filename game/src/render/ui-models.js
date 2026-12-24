/** Interface icons modelled in 3D, so buttons have the same depth as the world. Rendered by tools/thumbs.mjs. */
import { starOutline } from './geometry.js';

const M = { finish: 'metal' };
const range = (n) => Array.from({ length: n }, (_, i) => i);

export const UI_MODELS = {
    gear(b) {
        const c = '#9fb6d6';
        b.torus(c, 0.72, 0.27, M, 1, 48, 16);
        range(8).forEach((i) => {
            const a = (i / 8) * Math.PI * 2;
            b.rbox(c, 0.42, 0.46, 0.5, { pos: [Math.cos(a) * 1.04, Math.sin(a) * 1.04, 0], rot: [0, 0, (a * 180) / Math.PI - 90], ...M }, 0.3);
        });
        b.torus('#e9f1ff', 0.4, 0.1, { pos: [0, 0, 0.2], ...M }, 1, 40);
        b.sphere('#27457a', 0.34, { scale: [1, 1, 0.4] });
    },
    home(b) {
        b.rbox('#fff1d6', 1.65, 1.25, 1.1, { pos: [0, -0.38, 0] }, 0.14);
        for (const s of [-1, 1]) b.rbox('#e8473f', 1.5, 0.34, 1.35, { pos: [s * 0.55, 0.55, 0], rot: [0, 0, -s * 38] }, 0.25);
        b.sphere('#e8473f', 0.2, { pos: [0, 1.0, 0], scale: [1, 1, 3.2] });
        b.rbox('#b4533a', 0.3, 0.6, 0.3, { pos: [0.66, 0.9, -0.2] }, 0.2);
        b.rbox('#2f7fb8', 0.5, 0.78, 0.12, { pos: [0, -0.6, 0.56] }, 0.3);
        b.sphere('#ffd23e', 0.07, { pos: [0.14, -0.6, 0.66], ...M });
        for (const x of [-0.56, 0.56]) b.rbox('#7fd4f4', 0.3, 0.3, 0.1, { pos: [x, -0.2, 0.56] }, 0.25);
    },
    chest(b) {
        const wood = (p) => (Math.abs(((p[1] + 3) * 3.4) % 1 - 0.5) > 0.42 ? '#5a2f1a' : '#a35a2c');
        b.rbox(wood, 2.1, 0.95, 1.3, { pos: [0, -0.45, 0] }, 0.16);
        b.tube(wood, 0.66, 0.66, 2.02, { pos: [0, 0.04, 0], rot: [0, 0, 90], scale: [1, 1, 1] }, 28);
        for (const x of [-0.72, 0.72]) {
            b.rbox('#ffc93a', 0.2, 1.02, 1.38, { pos: [x, -0.45, 0], ...M }, 0.12);
            b.torus('#ffc93a', 0.66, 0.085, { pos: [x, 0.04, 0], rot: [0, 90, 0], ...M }, 1, 40);
        }
        b.rbox('#ffc93a', 2.16, 0.14, 1.36, { pos: [0, 0.03, 0], ...M }, 0.1);
        b.rbox('#ffe27a', 0.42, 0.5, 0.18, { pos: [0, -0.14, 0.68], ...M }, 0.3);
        b.sphere('#3a2410', 0.08, { pos: [0, -0.14, 0.79] });
    },
    replay(b) {
        const c = '#fffaf0';
        b.torus(c, 0.82, 0.24, { rot: [0, 0, 62] }, 0.8, 48, 16);
        for (const a of [62, 350]) b.sphere(c, 0.24, { pos: [Math.cos((a * Math.PI) / 180) * 0.82, Math.sin((a * Math.PI) / 180) * 0.82, 0] });
        const a = (62 * Math.PI) / 180;
        b.lathe(c, [[0.02, -0.02], [0.52, 0], [0.02, 0.72]], { pos: [Math.cos(a) * 0.82, Math.sin(a) * 0.82, 0], rot: [0, 0, 62 + 180] }, 24, 2);
    },
    play(b) { b.blade('#fffaf0', [[-0.65, -0.95], [1.0, 0], [-0.65, 0.95]], 0.55, {}); },
    pause(b) { for (const x of [-0.45, 0.45]) b.rbox('#17798c', 0.5, 1.85, 0.6, { pos: [x, 0, 0] }, 0.3); },
    flag(b) {
        b.sphere('#8fb8c8', 0.7, { pos: [0, -1, 0], scale: [1.4, 0.3, 1] });
        b.tube('#e9eef6', 0.07, 0.07, 2.2, { pos: [-0.2, 0.05, 0], ...M });
        b.sphere('#ffd23e', 0.14, { pos: [-0.2, 1.2, 0], ...M });
        b.blade('#ff5a5f', [[-0.16, 1.08], [-0.16, 0.25], [1.15, 0.66]], 0.16, {});
    },
    medal(b) {
        for (const s of [-1, 1]) b.blade('#2f8fd8', [[s * 0.1, 0], [s * 0.75, -1.3], [s * 0.45, -1.1], [s * 0.15, -1.35]], 0.14, { pos: [0, 0, -0.2] });
        b.blade('#ffc93a', starOutline(14, 1.0, 0.86), 0.3, { ...M });
        b.sphere('#fff3b0', 0.68, { pos: [0, 0, 0.12], scale: [1, 1, 0.3], ...M });
        b.blade('#e8912a', starOutline(5, 0.48, 0.22), 0.14, { pos: [0, 0, 0.32] });
    }
};
