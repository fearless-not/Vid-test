/**
 * The crow as a little puppet with flapping wings, so it can loiter, spot NARLYA,
 * rear back, stoop and climb away. It wears whichever crow design was approved.
 */
import * as pc from '../../vendor/playcanvas.min.mjs';
import { PICKS } from './approved.js';

const M = { finish: 'matte' };
const INK = '#10102a';

/** Eyes on the side the camera sees: the whole puppet is turned about, so that is -z here. */
function eyes(b, x, y, z, k = 1, mean = false) {
    for (const s of [-1, 1]) {
        b.sphere('#ffffff', 0.14 * k, { pos: [x + s * 0.15 * k, y, -z] }, 14);
        b.sphere(INK, 0.072 * k, { pos: [x + s * 0.12 * k, y - 0.01 * k, -z - 0.1 * k] }, 12);
        b.sphere('#ffffff', 0.026 * k, { pos: [x + s * 0.09 * k, y + 0.035 * k, -z - 0.17 * k], finish: 'glow' }, 6);
        if (mean) b.rbox('#f5a623', 0.27 * k, 0.055 * k, 0.06 * k, { pos: [x + s * 0.16 * k, y + 0.16 * k, -z - 0.11 * k], rot: [0, 0, -s * 24] });
    }
}

/** Body without wings, one wing (hinged at its root, pointing up) and where the hinges sit. */
const RIGS = {
    current: {
        hinge: [-0.05, 0.2, 0.45],
        body(b) {
            b.sphere('#191626', 0.62, { scale: [1.15, 0.95, 0.9], ...M }, 28);
            b.sphere('#191626', 0.42, { pos: [0.45, 0.42, 0.05], ...M });
            b.tube('#ffae22', 0.2, 0.005, 0.55, { pos: [1.02, 0.34, 0.1], rot: [0, 0, -98] });
            for (const y of [0.12, -0.08]) b.blade('#262037', [[0, 0.08], [-0.7, 0.05], [0, -0.08]], 0.1, { pos: [-0.55, y, 0], rot: [0, 0, -y * 80], ...M });
            eyes(b, 0.55, 0.52, 0.38, 0.85, true);
        }
    },
    A: {        // Sly raven
        hinge: [-0.1, 0.1, 0.5],
        body(b) {
            b.sphere('#232338', 0.66, { pos: [0, -0.15, 0], scale: [1.1, 1, 0.9] });
            b.sphere('#232338', 0.45, { pos: [0.3, 0.55, 0.1] });
            b.sweep('#f5a623', [[0.66, 0.55, 0.15], [1.05, 0.48, 0.15], [1.35, 0.28, 0.15]], [0.2, 0.02], {});
            for (let i = 0; i < 3; i++) b.sweep('#1a1a2a', [[-0.55, -0.35, (i - 1) * 0.12], [-1.3, -0.55 - i * 0.1, (i - 1) * 0.3]], [0.14, 0.06], {});
            for (const s of [-1, 1]) b.sweep('#f5a623', [[s * 0.18 + 0.1, -0.75, 0], [s * 0.2 + 0.1, -1.15, 0.05], [s * 0.2 + 0.35, -1.18, 0.15]], 0.055, {});
            eyes(b, 0.36, 0.68, 0.45, 0.75, true);
        }
    },
    B: {        // Scarecrow bane
        hinge: [-0.2, 0.05, 0.5],
        body(b) {
            b.sphere('#262a4e', 0.66, { pos: [0, -0.15, 0], scale: [1.1, 1, 0.9], ...M });
            b.sphere('#3a3f6b', 0.44, { pos: [-0.18, 0.02, -0.3], scale: [1.15, 0.85, 0.45], ...M });   // sheen along the back
            b.sphere('#2a2f55', 0.45, { pos: [0.3, 0.55, 0.1], ...M });
            b.sweep('#f5a623', [[0.5, 0.6, 0.12], [1.1, 0.53, 0.12], [1.42, 0.4, 0.12]], [0.2, 0.02], M);
            b.sweep('#c9721e', [[0.55, 0.5, 0.1], [1.02, 0.42, 0.1]], [0.15, 0.02], M);
            b.tube('#d9b36a', 0.62, 0.62, 0.09, { pos: [0.28, 0.95, 0.1], rot: [0, 0, -8], ...M }, 40);
            b.lathe('#e6c583', [[0.38, 0], [0.3, 0.32], [0.02, 0.38]], { pos: [0.3, 0.98, 0.1], ...M });
            b.torus('#c4202f', 0.36, 0.06, { pos: [0.29, 1.04, 0.1], rot: [90, 0, -8] }, 1, 32);
            b.torus('#efe0b8', 0.4, 0.03, { pos: [0.285, 0.97, 0.1], rot: [90, 0, -8] }, 1, 32);
            eyes(b, 0.34, 0.62, 0.5, 0.8);
        }
    },
    C: {        // Fluffy chick crow
        hinge: [0, 0, 0.75],
        body(b) {
            b.sphere('#2c2c44', 0.9, { pos: [0, -0.05, 0], ...M });
            for (let i = 0; i < 5; i++) b.sweep('#2c2c44', [[0, 0.75, 0], [(i - 2) * 0.16, 1.15, 0], [(i - 2) * 0.34, 1.25, 0]], [0.1, 0.02], M);
            b.blade('#ffb320', [[-0.25, 0.08], [0, 0.18], [0.25, 0.08], [0, -0.28]], 0.3, { pos: [0.25, -0.15, -0.9] });
            for (const s of [-1, 1]) b.sphere('#ffb320', 0.2, { pos: [s * 0.32, -0.95, -0.25], scale: [1.2, 0.45, 1.3] });
            eyes(b, 0.15, 0.22, 0.85, 1.2);
        }
    }
};

/** A broad wing with fingered flight feathers, rising from its root. */
function wing(b) {
    b.blade('#322c4e', [[0.4, 0], [0.24, 0.8], [-0.13, 1.34], [-0.33, 1.06], [-0.46, 1.3], [-0.56, 0.92], [-0.78, 1.04], [-0.73, 0.66], [-0.98, 0.7], [-0.56, 0.04]], 0.12, M);
    b.blade('#4f4678', [[0.3, 0.04], [0.16, 0.62], [-0.2, 0.76], [-0.44, 0.47], [-0.4, 0.05]], 0.2, M);
    b.blade('#6f64a2', [[0.26, 0.03], [0.13, 0.5], [-0.1, 0.62], [-0.34, 0.4], [-0.31, 0.05]], 0.24, M);
    b.blade('#211c3a', [[-0.66, 0.12], [-0.5, 0.88], [-0.74, 1.12], [-0.8, 0.96], [-0.55, 0.05]], 0.06, M);
}

export function createCrow(assets) {
    const rig = RIGS[PICKS.crow] || RIGS.current;
    const key = PICKS.crow && RIGS[PICKS.crow] ? PICKS.crow : 'current';
    const root = new pc.Entity('crow'), turn = new pc.Entity(), pose = new pc.Entity();
    pc.Application.getApplication().root.addChild(root);
    root.addChild(turn);
    turn.addChild(pose);
    turn.setLocalEulerAngles(0, 180, 0);        // face the flyer coming from the left
    const opts = { cast: true, receive: true, parent: pose };
    const body = assets.model(`crow:${key}`, rig.body, null, opts);
    const wings = [1, -1].map((s) => {
        const hinge = new pc.Entity();
        pose.addChild(hinge);
        hinge.setLocalPosition(rig.hinge[0], rig.hinge[1], rig.hinge[2] * s);
        assets.model('crow:wing', wing, null, { ...opts, parent: hinge });
        return { hinge, s };
    });
    root.tint = body.tint;

    let beat = 0;
    /** mood: 'circle' | 'alert' | 'dive' | 'leave' */
    root.animate = (dt, t, mood, age, phase) => {
        const rate = mood === 'alert' ? 26 : mood === 'leave' ? 20 : mood === 'dive' ? 34 : 9;
        beat += dt * rate;
        const glide = mood === 'circle' && Math.sin(t * 1.4 + phase) > 0.55;
        const lift = mood === 'dive' ? 48 + Math.sin(beat) * 8          // wings swept back and half folded
            : glide ? 55 + Math.sin(t * 6) * 4
                : 55 + Math.sin(beat + phase) * (mood === 'alert' ? 90 : 78);
        for (const w of wings) w.hinge.setLocalEulerAngles(lift * w.s, 0, mood === 'dive' ? 62 : -8);
        const pitch = mood === 'alert' ? 24 + Math.sin(t * 40) * 3 : mood === 'dive' ? -34 : mood === 'leave' ? 22 : Math.sin(t * 2 + phase) * 6;
        pose.setLocalEulerAngles(-18, mood === 'circle' ? Math.sin(t * 0.9 + phase) * 24 : 0, pitch);
        const squash = mood === 'alert' ? 1 + Math.sin(Math.min(1, age / 0.55) * Math.PI) * 0.22 : mood === 'dive' ? 1.12 : 1;
        pose.setLocalScale(mood === 'dive' ? squash : 1, mood === 'dive' ? 0.9 : squash, 1);
        pose.setLocalPosition(0, mood === 'circle' || mood === 'leave' ? -Math.sin(beat + phase) * 0.12 : 0, 0);
    };
    return root;
}
