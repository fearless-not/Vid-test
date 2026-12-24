/**
 * The living backdrop: far coastlines, boats and leaping fish above the sea;
 * a reef with swaying kelp, fish schools and light shafts below it.
 * Scenery only: nothing here can be touched.
 */
import * as pc from '../../vendor/playcanvas.min.mjs';
import { color, mixHex } from './geometry.js';
import { LOOKS } from './environment.js';

const M = { finish: 'matte' };
const hash = (i) => ((i * 0.618034 + 0.13) % 1);
const wrap = (n, size) => ((n % size) + size) % size - size / 2;
const range = (n) => Array.from({ length: n }, (_, i) => i);

const HORIZON = {
    island(b) {
        b.blade('#ffffff', [[-7, -1], [-5.2, 0.7], [-3.6, 1.0], [-2.4, 1.9], [-0.6, 2.3], [1.2, 1.4], [2.4, 1.6], [4.4, 0.6], [6.5, -1]], 0.2, {});
        for (const x of [-4.2, 3.1, 3.7]) { b.tube('#ffffff', 0.08, 0.08, 1.4, { pos: [x, 1.4, 0] }, 6); for (const a of [-60, -20, 20, 60]) b.blade('#ffffff', [[0, 0], [0.35, 0.18], [1.0, -0.15], [0.35, 0.02]], 0.1, { pos: [x, 2.1, 0], rot: [0, a < 0 ? 180 : 0, Math.abs(a) - 30] }); }
    },
    lighthouse(b) {
        b.blade('#ffffff', [[-3, -1], [-1.8, 0.8], [0, 1.2], [1.6, 0.6], [2.8, -1]], 0.2, {});
        b.tube('#ffffff', 0.55, 0.34, 3.4, { pos: [0, 2.7, 0] }, 10);
        b.rbox('#ffffff', 1.1, 0.18, 0.6, { pos: [0, 4.5, 0] });
        b.sphere('#ffffff', 0.42, { pos: [0, 4.85, 0] });
    },
    boat(b) {
        b.blade('#ffffff', [[-1.5, 0.45], [1.7, 0.45], [1.15, -0.2], [-1.1, -0.2]], 0.2, {});
        b.tube('#ffffff', 0.05, 0.05, 3, { pos: [0, 1.9, 0] }, 6);
        b.blade('#ffffff', [[0.12, 0.7], [0.12, 3.3], [1.5, 0.75]], 0.06, {});
        b.blade('#ffffff', [[-0.12, 0.8], [-0.12, 2.7], [-1.2, 0.85]], 0.06, {});
    },
    ridge(b) { b.blade('#ffffff', [[-10, -1], [-7, 2.2], [-5.2, 1.5], [-2.2, 4.6], [0.4, 2.4], [2.6, 3.2], [5, 1.2], [7, 2.0], [10, -1]], 0.2, {}); }
};

const fish = (body, belly) => (b) => {
    b.loft((p) => (p[1] < -0.04 ? belly : body), [[-0.6, 0, 0.03, 0.05], [-0.35, 0, 0.16, 0.1], [0.2, 0, 0.3, 0.16], [0.6, 0.02, 0.06, 0.05]], {});
    b.blade(body, [[-0.5, 0], [-0.92, 0.34], [-0.8, 0], [-0.92, -0.34]], 0.05, {});
    b.blade(body, [[-0.15, 0.22], [0.05, 0.48], [0.22, 0.22]], 0.04, {});
    b.sphere('#ffffff', 0.09, { pos: [0.3, 0.06, 0.13] }, 8);
    b.sphere('#10102a', 0.05, { pos: [0.33, 0.06, 0.2] }, 8);
};
const SCHOOLS = [['#ffa21f', '#fff0c0'], ['#2fd6e8', '#eafcff'], ['#ff5f9a', '#ffd9e8'], ['#ffe23a', '#fffbe0']];

const coral = (hex, seed) => (b) => {
    const branch = (x, y, a, len, r, depth) => {
        const x2 = x + Math.sin(a) * len, y2 = y + Math.cos(a) * len;
        b.sweep(hex, [[x, y, 0], [(x + x2) / 2 + 0.1, (y + y2) / 2, 0.08], [x2, y2, 0]], [r, r * 0.7], M, 8, 8);
        b.sphere(hex, r * 0.8, { pos: [x2, y2, 0], ...M }, 8);
        if (depth > 0) for (const s of [-1, 1]) branch(x2, y2, a + s * (0.45 + hash(depth * 3 + seed) * 0.35), len * 0.75, r * 0.7, depth - 1);
    };
    for (const s of [-0.5, 0.05, 0.55]) branch(s, 0, s, 0.9, 0.2, 2);
};
const brain = (hex, dark) => (b) => b.sphere((p) => (Math.sin(p[0] * 9 + Math.sin(p[1] * 7) * 2) > 0.2 ? hex : dark), 1.2, { pos: [0, 0.1, 0], scale: [1.3, 0.8, 1], ...M }, 36);
const rock = (b) => { [[0, 0, 1.3], [1.2, -0.25, 0.85], [-1.15, -0.3, 0.75], [0.35, 0.55, 0.6]].forEach(([x, y, r]) => b.sphere('#4a6272', r, { pos: [x, y, 0], scale: [1.15, 0.85, 1], ...M }, 14)); };
const sand = (b) => { b.rbox('#c9b47e', 22, 1.6, 3.2, { pos: [0, -0.9, 0], ...M }, 0.3); range(30).forEach((i) => b.sphere(i % 3 ? '#e0cd98' : '#a89468', 0.18 + hash(i * 3) * 0.3, { pos: [(hash(i) - 0.5) * 20, -0.1, (hash(i * 7) - 0.5) * 2.4], scale: [1.8, 0.45, 1], ...M }, 8)); };
const kelpLeaf = (b) => { b.sweep('#2f8a3a', [[0, 0, 0], [0.22, 0.55, 0], [0, 1.15, 0]], [0.1, 0.08], M, 8, 8); for (const s of [-1, 1]) b.blade('#4fb04a', [[0, 0.1], [s * 0.75, 0.55], [s * 0.6, 0.8], [s * 0.1, 0.45]], 0.05, { pos: [0.08, s > 0 ? 0.1 : 0.45, 0], ...M }); };
const lolly = (c1, c2) => (b) => {
    b.tube('#ffffff', 0.14, 0.14, 3, { pos: [0, -1.9, 0] }, 8);
    b.sphere((p) => (Math.sin(Math.atan2(p[1], p[0]) * 3 + Math.hypot(p[0], p[1]) * 6) > 0 ? c1 : c2), 1.4, { scale: [1, 1, 0.35] }, 40);
};
const swirl = (hex) => (b) => {
    const pts = range(60).map((i) => { const t = i / 59, a = t * Math.PI * 5; return [Math.cos(a) * t * 7, Math.sin(a) * t * 7, 0]; });
    b.sweep(hex, pts, [0.25, 1.1], M, 8, 120);
};
const ray = (hex) => (b) => b.blade(hex, [[-0.35, 14], [0.35, 14], [2.2, -14], [-0.6, -14]], 0.02, {});

export function createAmbience(app, assets, particles, splash) {
    const flat = () => {
        const m = new pc.StandardMaterial();
        m.useFog = m.useLighting = m.useSkybox = m.useTonemap = false;
        m.diffuse = new pc.Color(0, 0, 0);
        m.emissive = new pc.Color(1, 1, 1);
        m.cull = pc.CULLFACE_NONE;
        m.update();
        return m;
    };
    const tint = (m, hex) => { const c = color(hex); if (!m.emissive.equals(c)) { m.emissive.copy(c); m.update(); } };
    const farMat = flat(), midMat = flat(), leaperMat = flat(), whaleMat = flat();

    const horizon = [['island', farMat, -30, 0.06, 1.5], ['ridge', farMat, -32, 0.55, 1.6], ['lighthouse', midMat, -24, 0.36, 0.95], ['boat', midMat, -18, 0.78, 0.8], ['island', midMat, -26, 0.68, 0.9], ['boat', farMat, -24, 0.19, 0.6]]
        .map(([id, mat, z, u, size]) => ({ id, z, u, size, e: assets.model(`sky:horizon:${id}`, HORIZON[id], mat) }));
    const sunRays = range(4).map((i) => ({ e: assets.model('sky:ray:warm', ray('#fff6c8'), assets.materials.sunbeam), u: hash(i * 2), w: 1 + (i % 3) * 0.7 }));
    const leaper = assets.model('sky:leaper', fish('#ffffff', '#ffffff'), leaperMat);
    const leap = { wait: 3, t: -1, x: 0, dir: 1 };
    const whale = assets.model('sky:whale', (b) => {
        b.loft('#ffffff', [[-4.5, 0.2, 0.1, 0.1], [-2.5, 0, 0.55, 0.4], [1.0, 0, 1.5, 1], [3.4, -0.1, 1.2, 0.8], [4.3, -0.2, 0.2, 0.2]], {});
        b.blade('#ffffff', [[-4.3, 0.2], [-5.9, 1.3], [-5.2, 0.15], [-5.9, -0.9]], 0.2, {});
        b.blade('#ffffff', [[0.8, -0.8], [-0.6, -2.3], [1.8, -1.2]], 0.2, {});
    }, whaleMat);

    // the reef
    const floor = range(4).map((i) => ({ e: assets.model('sea:sand', sand, null, { receive: true }), i }));
    const decor = range(16).map((i) => {
        const kind = i % 4;
        const hex = ['#ff5f7a', '#ff9a2a', '#c86cff', '#ffd23e'][(i >> 2) % 4];
        const e = kind === 0 ? assets.model(`sea:coral:${hex}`, coral(hex, i), null, {})
            : kind === 1 ? assets.model('sea:rock', rock, null, {})
                : kind === 2 ? assets.model(`sea:brain:${hex}`, brain(hex, mixHex(hex, '#20103a', 0.45)), null, {})
                    : assets.model(`sea:coral:b:${hex}`, coral(mixHex(hex, '#ffffff', 0.3), i + 7), null, {});
        return { e, u: hash(i), z: -3 - (i % 3) * 2.2, size: 0.6 + hash(i * 5) * 0.8 };
    });
    const kelp = range(12).map((i) => {
        const root = new pc.Entity('kelp');
        app.root.addChild(root);
        let parent = root;
        const joints = range(4 + (i % 3)).map((k) => {
            const joint = new pc.Entity();
            parent.addChild(joint);
            joint.setLocalPosition(0, k ? 1.12 : 0, 0);
            assets.model('sea:kelp', kelpLeaf, null, { parent: joint });
            parent = joint;
            return joint;
        });
        return { root, joints, u: hash(i * 3 + 1), z: -2.4 - (i % 4) * 2, size: 0.85 + hash(i) * 0.6 };
    });
    const schools = SCHOOLS.map(([body, belly], s) => ({
        u: hash(s * 5), v: 0.2 + (s % 3) * 0.24, z: -4 - s * 1.8, speed: 1.6 + s * 0.5,
        fish: range(11).map((i) => ({ e: assets.model(`sea:fish:${body}`, fish(body, belly), null, {}), dx: (hash(i) - 0.5) * 6, dy: (hash(i * 7) - 0.5) * 3, flee: 0, away: 0 }))
    }));
    const deepRays = range(7).map((i) => ({ e: assets.model('sky:ray:cold', ray('#aef6ff'), assets.materials.ray), u: hash(i), w: 0.6 + (i % 3) * 0.6 }));

    const candy = range(7).map((i) => {
        const [c1, c2] = [['#ff6fb5', '#ffe3f2'], ['#7ee8ff', '#c46bff'], ['#ffd23e', '#ff7a5c']][i % 3];
        const e = assets.model(`sky:lolly:${i % 3}`, lolly(c1, c2), assets.materials.glass, {});
        e.enabled = false;
        return { e, u: hash(i * 4 + 2), v: hash(i * 6 + 1), z: -12 - (i % 3) * 5, size: 0.8 + hash(i) * 0.7 };
    });
    const swirls = ['#ff5fd0', '#35d6ff', '#ffb02e', '#6dff9a'].map((hex, i) => {
        const e = assets.model(`sky:swirl:${i}`, swirl(hex), assets.materials.glass, {});
        e.enabled = false;
        return { e, u: hash(i * 3 + 2), v: [0.3, -0.35, 0.05, -0.1][i], z: -26 - i * 2, size: 0.8 + (i % 2) * 0.5 };
    });
    let bubbleClock = 0;
    return {
        update(dt, time, view, envId, player, active) {
            const under = envId === 'under';
            const look = LOOKS[envId];
            const hw = (z) => (view.width / 2) * ((view.dist - z) / view.dist);
            const hh = (z) => (view.height / 2) * ((view.dist - z) / view.dist);
            const place = (u, z, parallax, margin) => {
                const half = hw(z) + margin;
                return view.x + wrap(u * half * 2 - view.x * parallax, half * 2);
            };

            // ---- above the sea
            const coast = !under && (envId === 'harbour' || envId === 'sunset');
            tint(farMat, mixHex(look.shadow, look.sky[1], 0.62));
            tint(midMat, mixHex(look.shadow, look.sky[1], 0.4));
            tint(leaperMat, mixHex(look.shadow, look.sea[0], 0.5));
            for (const h of horizon) {
                h.e.enabled = coast && (h.id === 'ridge' ? envId === 'sunset' : envId === 'sunset' ? h.id !== 'lighthouse' : true);
                if (!h.e.enabled) continue;
                const bob = h.id === 'boat' ? Math.sin(time * 1.3 + h.u * 9) * 0.12 : 0;
                h.e.setPosition(place(h.u, h.z, 0.22 + (h.z + 32) * 0.01, 12), 0.5 + bob, h.z);
                h.e.setLocalScale(h.size, h.size, h.size);
                h.e.setEulerAngles(0, 0, h.id === 'boat' ? Math.sin(time * 1.1 + h.u * 7) * 3 : 0);
            }
            if (coast) {
                const sx = view.x + hw(-40) * 0.55, sy = view.y + hh(-40) * 0.5;
                const warm = envId === 'sunset' ? '#ffd27a' : '#fff9d8';
                particles.quad(sx, sy, -40, 16 + Math.sin(time * 0.7), warm, 0.5, 'glow');
                particles.quad(sx, sy, -39.8, 4.6, warm, 0.95, 'circle');
            }
            for (const [i, r] of sunRays.entries()) {
                r.e.enabled = coast;
                if (!coast) continue;
                r.e.setPosition(view.x + (r.u - 0.3) * hw(-12) * 2 + Math.sin(time * 0.35 + i * 2) * 1.6, view.y, -12);
                r.e.setLocalScale(r.w, hh(-12) / 12, 1);
                r.e.setEulerAngles(0, 0, -28 + Math.sin(time * 0.25 + i) * 3);
            }
            if (!under && active && leap.t < 0 && (leap.wait -= dt) <= 0) {
                leap.t = 0;
                leap.x = view.x + (Math.random() * 0.8 - 0.1) * hw(-7);
                leap.dir = Math.random() < 0.5 ? -1 : 1;
                splash(leap.x, 0.5);
            }
            leaper.enabled = !under && leap.t >= 0;
            if (leaper.enabled) {
                leap.t += dt;
                const k = leap.t / 1.3;
                leaper.setPosition(leap.x + leap.dir * k * 5, Math.sin(k * Math.PI) * 3.6 - 0.4, -7);
                leaper.setEulerAngles(0, leap.dir > 0 ? 0 : 180, 65 - k * 130);
                leaper.setLocalScale(1.3, 1.3, 1.3);
                if (k >= 1) { leap.t = -1; leap.wait = 3 + Math.random() * 5; splash(leap.x + leap.dir * 5, 0.5); }
            }
            // seeds and spray drifting close to the lens give the air some depth
            if (!under && envId !== 'space') for (let i = 0; i < 16; i++) {
                const z = 2 + (i % 3) * 2;
                particles.quad(view.x + wrap(hash(i) * hw(z) * 2 - view.x * 1.35 - time * (0.6 + (i % 4) * 0.2), hw(z) * 2), view.y + wrap(hash(i * 9) * hh(z) * 2 - view.y * 1.2 + Math.sin(time + i) * 0.8, hh(z) * 2), z, 0.09 + (i % 4) * 0.035, envId === 'sunset' ? '#ffe2a8' : '#ffffff', 0.5, 'glow');
            }
            if (envId === 'space' && Math.random() < dt * 0.6) particles.emit({ x: view.x + Math.random() * hw(-20), y: view.y + Math.random() * hh(-20), z: -20, vx: -38, vy: -16, size: 0.5, grow: -0.4, life: 0.9, color: '#dfe6ff', shape: 'star' });
            if (envId === 'groove') for (let i = 0; i < 5; i++) particles.quad(view.x + wrap(hash(i) * hw(-25) * 2 - view.x * 0.2, hw(-25) * 2), view.y - hh(-25) * 0.6 + Math.sin(time * 1.2 + i * 2) * 3, -25, 7 + Math.sin(time * 4 + i) * 1.5, ['#ff4dd2', '#35e6ff', '#ffe23a', '#8a5cff', '#4cffa0'][i], 0.34, 'glow');

            for (const c of candy) {
                c.e.enabled = envId === 'sunset';
                if (!c.e.enabled) continue;
                const span = (hw(c.z) + 4) * 2;
                c.e.setPosition(view.x + wrap(c.u * span - view.x * 0.4, span), view.y + (c.v - 0.45) * hh(c.z) * 1.6 + Math.sin(time * 0.6 + c.u * 9), c.z);
                c.e.setLocalScale(c.size, c.size, c.size);
                c.e.setEulerAngles(0, Math.sin(time * 0.5 + c.u * 7) * 25, Math.sin(time * 0.4 + c.v * 9) * 25);
            }
            for (const [i, s] of swirls.entries()) {
                s.e.enabled = envId === 'groove';
                if (!s.e.enabled) continue;
                const span = (hw(s.z) + 10) * 2;
                s.e.setPosition(view.x + wrap(s.u * span - view.x * 0.25, span), view.y + s.v * hh(s.z) * 1.4, s.z);
                s.e.setLocalScale(s.size, s.size, s.size);
                s.e.setEulerAngles(0, 0, time * (i % 2 ? 14 : -10));
            }

            // ---- below the sea
            whale.enabled = under;
            if (under) {
                tint(whaleMat, mixHex(look.shadow, look.sky[0], 0.4));
                whale.setPosition(view.x + wrap(-time * 1.1 - view.x * 0.12, hw(-30) * 2 + 30), view.y + hh(-30) * 0.28 + Math.sin(time * 0.4), -30);
                whale.setEulerAngles(0, 180, Math.sin(time * 0.8) * 3);
                whale.setLocalScale(1.4, 1.4, 1.4);
            }
            for (const f of floor) {
                f.e.enabled = under;
                if (under) f.e.setPosition(Math.floor(view.x / 21) * 21 + (f.i - 1) * 21, view.y - hh(-4) * 0.93, -4);
            }
            for (const d of decor) {
                d.e.enabled = under;
                if (!under) continue;
                // fixed in the world, re-used once it has slid out of sight
                const span = (hw(d.z) + 6) * 2;
                d.e.setPosition(view.x + wrap(d.u * span - view.x, span), view.y - hh(d.z) * 0.9, d.z);
                d.e.setLocalScale(d.size, d.size, d.size);
            }
            for (const [i, k] of kelp.entries()) {
                k.root.enabled = under;
                if (!under) continue;
                const span = (hw(k.z) + 5) * 2;
                k.root.setPosition(view.x + wrap(k.u * span - view.x, span), view.y - hh(k.z) * 0.94, k.z);
                k.root.setLocalScale(k.size, k.size, k.size);
                k.joints.forEach((j, n) => j.setLocalEulerAngles(0, 0, Math.sin(time * 1.5 + i + n * 0.7) * 9 + Math.sin(time * 0.6 + i) * 4));
            }
            for (const s of schools) {
                const half = hw(s.z) + 8;
                const cx = view.x + wrap(s.u * half * 2 - view.x - time * s.speed, half * 2);
                const cy = view.y + (s.v - 0.35) * hh(s.z) * 1.6 + Math.sin(time * 0.6 + s.u * 9) * 1.2;
                for (const [i, f] of s.fish.entries()) {
                    f.e.enabled = under;
                    if (!under) continue;
                    const x = cx + f.dx + Math.sin(time * 2 + i) * 0.3, y = cy + f.dy + Math.sin(time * 2.6 + i * 2) * 0.2;
                    // they scatter as Narly tears through
                    if (Math.hypot(x - player.x, y - player.y) < 5) { f.flee = 1; f.away = y > player.y ? 1 : -1; }
                    f.flee = Math.max(0, f.flee - dt * 0.6);
                    f.e.setPosition(x, y + f.away * f.flee * 3, s.z);
                    f.e.setEulerAngles(0, 180 + Math.sin(time * 9 + i) * 16, -f.away * f.flee * 30);
                    f.e.setLocalScale(0.75, 0.75, 0.75);
                }
            }
            for (const [i, r] of deepRays.entries()) {
                r.e.enabled = under;
                if (!under) continue;
                const span = hw(-6) * 2 + 8;
                r.e.setPosition(view.x + wrap(r.u * span - view.x * 0.5 + Math.sin(time * 0.4 + i) * 2, span), view.y + 1, -6 - (i % 3) * 3);
                r.e.setLocalScale(r.w * (1 + Math.sin(time * 0.8 + i * 2) * 0.25), hh(-6) / 12, 1);
                r.e.setEulerAngles(0, 0, -16 + Math.sin(time * 0.3 + i) * 4);
            }
            if (under) {
                for (let i = 0; i < 60; i++) {      // marine snow
                    const z = -6 + (i % 5) * 2;
                    particles.quad(view.x + wrap(hash(i) * hw(z) * 2 - view.x + Math.sin(time * 0.5 + i), hw(z) * 2), view.y + wrap(hash(i * 11) * hh(z) * 2 - view.y - time * (0.3 + (i % 3) * 0.15), hh(z) * 2), z, 0.07 + (i % 4) * 0.03, '#d8f8ff', 0.45, 'circle');
                }
                if ((bubbleClock -= dt) <= 0) {
                    bubbleClock = 0.12;
                    const column = (Math.floor(time * 0.4) % 3) - 1;
                    particles.emit({ x: view.x + column * hw(-2) * 0.6 + Math.random() * 0.6, y: view.y - hh(-2) * 0.85, z: -2, vy: 4 + Math.random() * 2, vx: Math.sin(time * 5) * 0.6, size: 0.18 + Math.random() * 0.35, life: 4, color: '#dcfbff', alpha: 0.75, shape: 'ring' });
                    if (active) particles.emit({ x: player.x - 1.6, y: player.y + 0.2, vx: -1, vy: 3, size: 0.25 + Math.random() * 0.25, life: 1.4, color: '#e8fdff', alpha: 0.8, shape: 'ring' });
                }
            }
        }
    };
}
