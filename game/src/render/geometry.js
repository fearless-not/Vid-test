/** Tiny procedural modelling kit. Every model in the game is built from these primitives. */
import * as pc from '../../vendor/playcanvas.min.mjs';

const hexCache = new Map();
export function rgb(hex) {
    let c = hexCache.get(hex);
    if (!c) {
        const n = parseInt(hex.slice(1), 16);
        c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
        hexCache.set(hex, c);
    }
    return c;
}
/** Vertex colour buffers are read as linear light, so convert from sRGB. */
const linearCache = new Map();
export function linear(hex) {
    let c = linearCache.get(hex);
    if (!c) {
        // Richer than the source colour: pushed away from grey, so shadows read deep rather than washed out.
        const raw = rgb(hex), grey = raw[0] * 0.3 + raw[1] * 0.6 + raw[2] * 0.1;
        c = raw.map((v) => Math.round(255 * (Math.max(0, Math.min(255, grey + (v - grey) * 1.14)) / 255) ** 2.3));
        if (linearCache.size > 4000) linearCache.clear();
        linearCache.set(hex, c);
    }
    return c;
}
export const color = (hex) => new pc.Color().fromString(hex);
export function mixHex(a, b, t) {
    const x = rgb(a), y = rgb(b);
    return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

const channel = () => ({ p: [], n: [], c: [], i: [] });

/**
 * Collects vertex-coloured triangles, one channel per surface finish:
 * 'gloss' (default), 'matte', 'metal' or 'glow'. Pass `finish` in any options object.
 */
export class Builder {
    constructor() { this.channels = new Map(); this.finish = 'gloss'; this.parts = []; }

    /** Append a parametric grid; fn(u, v) returns [position, normal]. */
    grid(fn, us, vs, hex, { pos = [0, 0, 0], scale = [1, 1, 1], rot = [0, 0, 0], finish = this.finish } = {}) {
        let ch = this.channels.get(finish);
        if (!ch) this.channels.set(finish, ch = channel());
        const m = new pc.Mat4().setTRS(new pc.Vec3(...pos), new pc.Quat().setFromEulerAngles(...rot), new pc.Vec3(...scale));
        const nm = new pc.Mat4().copy(m).invert().transpose();
        const base = ch.p.length / 3;
        const v3 = new pc.Vec3();
        const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
        for (let iv = 0; iv <= vs; iv++) {
            for (let iu = 0; iu <= us; iu++) {
                const [p, n] = fn(iu / us, iv / vs);
                m.transformPoint(v3.set(...p), v3);
                ch.p.push(v3.x, v3.y, v3.z);
                [v3.x, v3.y, v3.z].forEach((x, k) => { lo[k] = Math.min(lo[k], x); hi[k] = Math.max(hi[k], x); });
                nm.transformVector(v3.set(...n), v3).normalize();
                ch.n.push(v3.x, v3.y, v3.z);
                const col = linear(typeof hex === 'function' ? hex(p, iu / us, iv / vs) : hex);
                ch.c.push(col[0], col[1], col[2], 255);
            }
        }
        this.parts.push({ ch, from: base, to: ch.p.length / 3, c: lo.map((x, k) => (x + hi[k]) / 2), r: Math.cbrt([0, 1, 2].reduce((v, k) => v * Math.max(0.05, (hi[k] - lo[k]) / 2), 1)) });
        for (let iv = 0; iv < vs; iv++) {
            for (let iu = 0; iu < us; iu++) {
                const a = base + iv * (us + 1) + iu, b = a + 1, c = a + us + 1, d = c + 1;
                ch.i.push(a, c, b, b, c, d);
            }
        }
        return this;
    }

    /** Smooth surface from a position function; normals come from its slopes, pointing away from `core(u, v)`. */
    surface(f, us, vs, hex, core, opts) {
        const e = 1e-3;
        return this.grid((u, v) => {
            const p = f(u, v);
            const vv = Math.min(1 - e * 4, Math.max(e * 4, v));
            const uu = Math.min(1 - e, Math.max(e, u));
            const a = f(uu + e, vv), b = f(uu - e, vv), c = f(uu, vv + e), d = f(uu, vv - e);
            const du = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dv = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
            let n = [du[1] * dv[2] - du[2] * dv[1], du[2] * dv[0] - du[0] * dv[2], du[0] * dv[1] - du[1] * dv[0]];
            const o = core(u, v);
            const out = [p[0] - o[0], p[1] - o[1], p[2] - o[2]];
            if (Math.hypot(...n) < 1e-9) n = out;
            else if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) n = [-n[0], -n[1], -n[2]];
            return [p, n];
        }, us, vs, hex, opts);
    }

    /** Organic body along x. Stations are [x, centreY, radiusY, radiusZ]. */
    loft(hex, stations, opts, seg = 32, rings = 40) {
        const at = (v) => catmull(stations, v);
        return this.surface((u, v) => {
            const [x, cy, ry, rz] = at(v);
            const a = u * Math.PI * 2;
            return [x, cy + Math.cos(a) * Math.max(0, ry), Math.sin(a) * Math.max(0, rz)];
        }, seg, rings, hex, (u, v) => { const [x, cy] = at(v); return [x, cy, 0]; }, opts);
    }

    /** Tube swept along a curved path; radius may be a number or a list. */
    sweep(hex, path, radius, opts, seg = 10, steps = 24) {
        const radii = (Array.isArray(radius) ? radius : [radius, radius]).map((r) => [r]);
        const at = (v) => catmull(path, v);
        const frame = (v) => {
            const a = at(Math.max(0, v - 0.01)), b = at(Math.min(1, v + 0.01));
            const t = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
            const up = Math.abs(t[2]) > 0.92 ? [0, 1, 0] : [0, 0, 1];
            const s = norm(cross(t, up));
            return [s, cross(s, t)];
        };
        this.surface((u, v) => {
            const c = at(v), [s, t] = frame(v), r = catmull(radii, v)[0], a = u * Math.PI * 2;
            return [0, 1, 2].map((k) => c[k] + (s[k] * Math.cos(a) + t[k] * Math.sin(a)) * r);
        }, seg, steps, hex, (u, v) => at(v), opts);
        for (const [v, r] of [[0, radii[0][0]], [1, radii[radii.length - 1][0]]]) {
            if (r > 0.015) this.sphere(hex, r, { ...opts, pos: at(v).map((x, k) => x * (opts?.scale?.[k] ?? 1) + (opts?.pos?.[k] ?? 0)), scale: opts?.scale }, 10);
        }
        return this;
    }

    /** Surface of revolution round y. Profile is [radius, y] from bottom to top. */
    lathe(hex, profile, opts, seg = 28, rings = 24) {
        const at = (v) => catmull(profile, v);
        return this.surface((u, v) => {
            const [r, y] = at(v), a = u * Math.PI * 2;
            return [Math.sin(a) * Math.max(0, r), y, Math.cos(a) * Math.max(0, r)];
        }, seg, rings, hex, (u, v) => [0, at(v)[1], 0], opts);
    }

    /** Rounded, pillow-edged slab from a 2D outline: fins, wings, leaves, flames. */
    blade(hex, outline, thick, opts) {
        const n = outline.length;
        const cx = outline.reduce((s, p) => s + p[0], 0) / n, cy = outline.reduce((s, p) => s + p[1], 0) / n;
        for (const side of [1, -1]) {
            this.surface((u, v) => {
                const p = outline[Math.round(u * n) % n];
                return [cx + (p[0] - cx) * v, cy + (p[1] - cy) * v, side * (thick / 2) * Math.sqrt(Math.max(0, 1 - v ** 4))];
            }, n, 6, hex, () => [cx, cy, 0], opts);
        }
        return this;
    }

    /** Box with soft edges. `e` near 0 is sharp, 1 is an ellipsoid. */
    rbox(hex, w, h, d, opts, e = 0.28) {
        const s = (x) => Math.sign(x) * Math.abs(x) ** e;
        return this.surface((u, v) => {
            const th = u * Math.PI * 2, ph = v * Math.PI;
            return [s(Math.sin(ph)) * s(Math.sin(th)) * w / 2, s(Math.cos(ph)) * h / 2, s(Math.sin(ph)) * s(Math.cos(th)) * d / 2];
        }, 22, 16, hex, () => [0, 0, 0], opts);
    }

    sphere(hex, r, opts, detail = 16) {
        return this.grid((u, v) => {
            const th = u * Math.PI * 2, ph = v * Math.PI;
            const n = [Math.sin(ph) * Math.sin(th), Math.cos(ph), Math.sin(ph) * Math.cos(th)];
            return [[n[0] * r, n[1] * r, n[2] * r], n];
        }, Math.max(8, Math.round(detail * 0.78)), Math.max(6, Math.round(detail * 0.55)), hex, opts);
    }

    /** Lumpy rock. */
    rock(hex, r, seed, opts) {
        const bump = (x, y, z) => 1 + 0.22 * Math.sin(x * 3 + seed) * Math.sin(y * 4 + seed * 2) + 0.12 * Math.sin(z * 7 + y * 5 + seed);
        return this.grid((u, v) => {
            const th = u * Math.PI * 2, ph = v * Math.PI;
            const n = [Math.sin(ph) * Math.sin(th), Math.cos(ph), Math.sin(ph) * Math.cos(th)];
            const k = bump(...n) * r;
            return [[n[0] * k, n[1] * k, n[2] * k], n];
        }, 14, 10, hex, opts);
    }

    /** Cylinder / cone along +y, centred, with caps. */
    tube(hex, rBottom, rTop, h, opts, seg = 16) {
        const slope = (rBottom - rTop) / h;
        const ring = (u) => [Math.sin(u * Math.PI * 2), Math.cos(u * Math.PI * 2)];
        this.grid((u, v) => {
            const [s, c] = ring(u);
            const r = rTop + (rBottom - rTop) * v;
            return [[s * r, h / 2 - v * h, c * r], [s, slope, c]];
        }, seg, 1, hex, opts);
        for (const [y, r, dir] of [[h / 2, rTop, 1], [-h / 2, rBottom, -1]]) {
            if (r <= 0.001) continue;
            this.grid((u, v) => {
                const [s, c] = ring(dir > 0 ? u : 1 - u);
                const k = r * (dir > 0 ? v : v);
                return [[s * k, y, c * k], [0, dir, 0]];
            }, seg, 1, hex, opts);
        }
        return this;
    }

    /** Torus in the XY plane; arc < 1 makes a partial ring starting at +x, counter-clockwise. */
    torus(hex, R, r, opts, arc = 1, seg = 24, sides = 8) {
        return this.grid((u, v) => {
            const a = u * Math.PI * 2 * arc, b = v * Math.PI * 2;
            const n = [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)];
            return [[Math.cos(a) * R + n[0] * r, Math.sin(a) * R + n[1] * r, n[2] * r], n];
        }, seg, sides, hex, opts);
    }

    box(hex, w, h, d, opts) {
        const faces = [
            [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
            [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
            [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]
        ];
        const half = [w / 2, h / 2, d / 2];
        for (const [n, a, b] of faces) {
            this.grid((u, v) => [[0, 1, 2].map((k) => (n[k] + a[k] * (u * 2 - 1) + b[k] * (1 - v * 2)) * half[k]), n], 1, 1, hex, opts);
        }
        return this;
    }

    /** Extruded 2D outline (counter-clockwise, star-shaped around the origin). */
    extrude(hex, outline, depth, opts) {
        const n = outline.length;
        const at = (u) => outline[Math.round(u * n) % n];
        for (const dir of [1, -1]) {
            this.grid((u, v) => {
                const p = at(dir > 0 ? 1 - u : u);
                return [[p[0] * v, p[1] * v, (depth / 2) * dir], [0, 0, dir]];
            }, n, 1, hex, opts);
        }
        for (let k = 0; k < n; k++) {
            const a = outline[k], b = outline[(k + 1) % n];
            const normal = [b[1] - a[1], a[0] - b[0], 0];
            this.grid((u, v) => {
                const p = u ? b : a;
                return [[p[0], p[1], depth / 2 - v * depth], normal];
            }, 1, 1, hex, opts);
        }
        return this;
    }

    /** Copy triangles built elsewhere into this model, moved, turned and scaled. */
    merge(channels, pos, rot = [0, 0, 0], k = 1) {
        const m = new pc.Mat4().setTRS(new pc.Vec3(...pos), new pc.Quat().setFromEulerAngles(...rot), new pc.Vec3(k, k, k));
        const turn = new pc.Mat4().setTRS(pc.Vec3.ZERO, new pc.Quat().setFromEulerAngles(...rot), pc.Vec3.ONE);
        const v = new pc.Vec3();
        for (const [finish, from] of channels) {
            let to = this.channels.get(finish);
            if (!to) this.channels.set(finish, to = channel());
            const base = to.p.length / 3;
            for (let i = 0; i < from.p.length; i += 3) {
                m.transformPoint(v.set(from.p[i], from.p[i + 1], from.p[i + 2]), v);
                to.p.push(v.x, v.y, v.z);
                turn.transformVector(v.set(from.n[i], from.n[i + 1], from.n[i + 2]), v);
                to.n.push(v.x, v.y, v.z);
            }
            for (const c of from.c) to.c.push(c);
            for (const i of from.i) to.i.push(base + i);
        }
        return this;
    }

    /**
     * Baked contact shading: a vertex darkens where other parts of the model crowd
     * the side it faces, and a little underneath. This is what gives things weight.
     */
    shade(strength = 1) {
        for (const own of this.parts) {
            const { ch } = own;
            if (ch === this.channels.get('glow')) continue;
            for (let i = own.from; i < own.to; i++) {
                const px = ch.p[i * 3], py = ch.p[i * 3 + 1], pz = ch.p[i * 3 + 2];
                const nx = ch.n[i * 3], ny = ch.n[i * 3 + 1], nz = ch.n[i * 3 + 2];
                let occ = 0;
                for (const o of this.parts) {
                    if (o === own) continue;
                    const dx = o.c[0] - px, dy = o.c[1] - py, dz = o.c[2] - pz;
                    const d = Math.hypot(dx, dy, dz) || 1e-3;
                    const facing = (nx * dx + ny * dy + nz * dz) / d;
                    if (facing > 0) occ += facing * Math.min(1, (o.r * o.r) / (d * d)) ** 1.5;
                }
                const k = 1 - strength * (Math.min(0.55, occ * 0.42) + Math.max(0, -ny) * 0.2);
                for (let c = 0; c < 3; c++) ch.c[i * 4 + c] = Math.round(ch.c[i * 4 + c] * k);
            }
        }
        this.parts = [];
        return this;
    }

    mesh(device) {
        return [...this.channels].map(([finish, ch]) => {
            const mesh = new pc.Mesh(device);
            mesh.setPositions(ch.p);
            mesh.setNormals(ch.n);
            mesh.setColors32(ch.c);
            mesh.setIndices(ch.i);
            mesh.update();
            // The overall colour, for reflections in the water.
            const sum = [0, 0, 0];
            for (let i = 0; i < ch.c.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += ch.c[i + k];
            const tint = '#' + sum.map((v) => Math.round(255 * (v / (ch.c.length / 4) / 255) ** (1 / 2.2)).toString(16).padStart(2, '0')).join('');
            return { mesh, finish, tint, count: ch.p.length };
        });
    }
}

const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Catmull-Rom through a list of equal-length arrays, t in 0..1. */
export function catmull(points, t) {
    const n = points.length - 1;
    const f = Math.min(n - 1e-6, Math.max(0, t * n));
    const i = Math.floor(f), k = f - i;
    const p0 = points[Math.max(0, i - 1)], p1 = points[i], p2 = points[i + 1], p3 = points[Math.min(n, i + 2)];
    return p1.map((_, j) => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * k + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * k * k + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * k * k * k));
}

export function starOutline(points, outer, inner) {
    return Array.from({ length: points * 2 }, (_, i) => {
        const a = Math.PI / 2 + (i / (points * 2)) * Math.PI * 2;
        const r = i % 2 ? inner : outer;
        return [Math.cos(a) * r, Math.sin(a) * r];
    });
}
export function heartOutline(size, n = 24) {
    return Array.from({ length: n }, (_, i) => {
        const t = -(i / n) * Math.PI * 2;
        return [size * (16 * Math.sin(t) ** 3) / 17, size * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17];
    });
}
export const BOLT = [[0.1, 0.9], [-0.55, -0.05], [-0.08, -0.02], [-0.2, -0.9], [0.55, 0.15], [0.08, 0.1]];
