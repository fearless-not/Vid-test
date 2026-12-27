/** Mirrors the simulation's clouds, pickups, props and hazards as pooled entities. */
import { LAYERS, areaAt } from '../config.js';
import { ELEMENTS } from './catalog.js';
import { cloudModel } from './scenery.js';
import { createCrow } from './crow.js';
import { variantify } from '../core/variants.js';

/** A catalogue object as a fresh entity. */
export const elementModel = (assets, id, variant = 0) => assets.model(`element:${id}:${variant}`, variantify(ELEMENTS[id], variant), null, { cast: true, receive: true });

const SIZE = { bubble: 1, pearl: 1, starfish: 1, seahorse: 1.1, chest: 1.1, taco: 0.85, coin: 0.9, golden: 1.4, pile: 1.25, portal: 1.5, coffin: 1.1, espresso: 1, dreidel: 1.1, loaded: 0.95, penguin: 1.2, cradle: 1.25, snorkel: 1.6 };

/** Little per-element wobbles: how each thing sways on its own when nobody is near. */
const VITALS = {
    ghost:    (t, p) => Math.sin(t * 3.4 + p) * 8,
    umbrella: (t, p) => Math.sin(t * 9.5 + p) * 4,
    cactus:   (t, p) => Math.sin(t * 1.2 + p) * 2.5,
    donut:    (t, p) => Math.sin(t * 6 + p) * 9,
    icecream: (t, p) => Math.sin(t * 8 + p) * 5,
    flamingo: (t, p) => Math.sin(t * 4.5 + p) * 10,
    robot:    (t, p) => Math.sin(t * 1.8 + p) * 3,
    whale:    (t, p) => Math.sin(t * 1.9 + p) * 5,
    meteor:   (t, p) => Math.sin(t * 3.4 + p) * 2,
    gnome:    (t, p) => Math.sin(t * 7 + p) * 8,
    pirateflag:(t, p) => Math.sin(t * 2.4 + p) * 4,
    skateboard:(t, p) => Math.sin(t * 5.2 + p) * 7,
    witchbroom:(t, p) => Math.sin(t * 6.5 + p) * 6,
    blimp:    (t, p) => Math.sin(t * 1.6 + p) * 3.5,
    comet:    (t, p) => Math.sin(t * 2.6 + p) * 5,
    kayak:    (t, p) => Math.sin(t * 4.2 + p) * 7
};

export function createWorldView(app, assets, particles, getVariant = () => 0) {
    const live = new Map();
    const pools = new Map();
    let frame = 0;
    const t3 = (id) => getVariant(id);

    function view(id, key, make) {
        let v = live.get(id);
        if (!v) {
            const entity = pools.get(key)?.pop() || make();
            entity.enabled = true;
            v = { entity, key, ox: 0, oy: 0, vx: 0, vy: 0 };
            live.set(id, v);
        }
        v.frame = frame;
        return v;
    }

    /**
     * Everything hangs on a soft spring: it sways as NARLY rushes past, rocks
     * when a neighbour is struck, then settles. Purely visual.
     */
    let shocks = [];
    function react(v, x, y, run, dt) {
        const p = run.player;
        const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
        if (d < 3.6 && d > 0.2) {
            const push = (1 - d / 3.6) * Math.min(24, Math.hypot(p.vx, p.vy)) * 1.6 * dt;
            v.vx += (dx / d) * push;
            v.vy += (dy / d) * push;
        }
        for (const s of shocks) {
            const sx = x - s.x, sy = y - s.y, sd = Math.hypot(sx, sy);
            if (sd > 0.3 && sd < 8) { v.vx += (sx / sd) * (1 - sd / 8) * 7; v.vy += (sy / sd) * (1 - sd / 8) * 7; }
        }
        v.vx += (-38 * v.ox - 5 * v.vx) * dt;
        v.vy += (-38 * v.oy - 5 * v.vy) * dt;
        v.ox += v.vx * dt;
        v.oy += v.vy * dt;
        return v;
    }

    function release(id, v) {
        v.entity.enabled = false;
        if (!pools.has(v.key)) pools.set(v.key, []);
        pools.get(v.key).push(v.entity);
        live.delete(id);
    }

    /** A soft cast shadow behind each thing, to lift it off the sky. */
    const drop = (x, y, size) => particles.quad(x + 0.45, y - 0.55, -1.6, size, '#0b1245', 0.3, 'glow');
    /** How much something notices NARLY coming: 0 far away, 1 nearly on it. */
    const notice = (o, p) => Math.max(0, 1 - Math.hypot(o.x - p.x - 4, o.y - p.y) / 9);

    return {
        get count() { return live.size; },
        clear() { for (const [id, v] of live) release(id, v); },
        /** Returns the things low enough for the sea to reflect. */
        sync(run, camX, camY, halfW, halfH, { pickups = true, dt = 1 / 60 } = {}) {
            frame++;
            const low = [];
            const mirror = (e, x, y, r) => { if (y > 0 && y < 16) low.push({ x, y, r, color: e.tint }); };
            shocks = run.props.filter((o) => o.usedAt !== undefined && run.time - o.usedAt < dt * 1.01 + 1e-3);
            const t = run.time;
            // Above water you only see the sky; diving shows what is below.
            const visible = (x, y, pad = 6) => Math.abs(x - camX) < halfW + pad && Math.abs(y - camY) < halfH + pad
                && (run.underwater ? y < 1 : y > 0);

            for (const c of run.clouds) {
                if (!visible(c.x, c.y)) continue;
                const world = areaAt(Math.min(c.y, LAYERS.ceiling));
                const variant = c.id % 3;
                const e = view(c.id, `c:${world}:${variant}:${c.w}`, () => cloudModel(assets, world, variant, c.w)).entity;
                const since = c.squashedAt === undefined ? 9 : t - c.squashedAt;
                const dip = since < 0.6 ? Math.sin(since * 16) * Math.exp(-since * 6) * 0.45 : 0;
                const bob = Math.sin(t * 0.7 + c.id * 1.37) * 0.14;
                e.setPosition(c.x, c.y - dip + bob, 0);
                e.setLocalScale(1 + dip * 0.3 + Math.sin(t * 0.9 + c.id * 1.7) * 0.025, 1 - dip * 0.5 + Math.cos(t * 0.8 + c.id * 1.3) * 0.02, 1);
                e.setEulerAngles(0, 0, Math.sin(t * 0.5 + c.id * 0.9) * 1.5);
                mirror(e, c.x, c.y, c.w * 0.4);
                // a fresh bounce makes the cloud shiver and shed little sparkles
                if (since < 0.12 && since >= 0) for (let k = 0; k < 5; k++) particles.quad(c.x + (Math.random() - 0.5) * c.w, c.y + 0.6, -0.6, 0.5 + Math.random() * 0.5, '#ffffff', 0.85, 'glow');
            }

            if (pickups) for (const item of run.items) {
                if (item.taken || !visible(item.x, item.y)) continue;
                const id = item.kind === 'ride' ? item.ride : item.kind;
                const v = react(view(item.id, `i:${id}`, () => elementModel(assets, id, t3(id))), item.x, item.y, run, dt), e = v.entity;
                const bob = Math.sin(t * 3 + item.id) * 0.18;
                const y = item.y + bob + v.oy;
                e.setPosition(item.x + v.ox, y, 0);
                mirror(e, item.x, y, 0.7);
                const spin = item.kind === 'portal' ? [0, Math.sin(t * 2) * 20, t * 90]
                    : item.kind === 'cradle' ? [0, 0, -t * 120]
                    : item.kind === 'dreidel' ? [0, t * 220, Math.sin(t * 3) * 8]
                        : [0, Math.sin(t * 2.2 + item.id) * 28, Math.sin(t * 1.7 + item.id) * 9];
                e.setEulerAngles(...spin);
                const keen = notice(item, run.player);
                const s = (SIZE[item.kind] || 1) * 1.3 * (1 + Math.sin(t * 5 + item.id) * 0.04 + keen * (0.16 + Math.sin(t * 22) * 0.07));
                if (item.kind !== 'coin') drop(item.x, y, item.kind === 'snorkel' ? 4.6 : 3.2);
                e.setLocalScale(s, s, s);
                if (item.kind === 'golden' || item.kind === 'ride') particles.quad(item.x, y, -0.9, 5.5 + Math.sin(t * 4) * 0.5, '#fff6b0', 0.75, 'glow');
                else if (item.kind === 'snorkel') {
                    particles.quad(item.x, y, -0.9, 6 + Math.sin(t * 3.4 + item.id) * 0.9, '#bff4ff', 0.9, 'glow');
                    particles.quad(item.x, y, -0.9, 3.2 + Math.sin(t * 6 + item.id) * 0.55, '#ffffff', 0.85, 'ring');
                } else if (item.kind === 'pile' || item.kind === 'portal' || item.kind === 'cradle') particles.quad(item.x, y, -0.9, 4.5, '#fff6c8', 0.4, 'glow');
            }

            if (pickups) for (const o of run.props) {
                if (!visible(o.x, o.y)) continue;
                const v = react(view(o.id, `p:${o.type}`, () => elementModel(assets, o.type, t3(o.type))), o.x, o.y, run, dt), e = v.entity;
                const since = o.usedAt === undefined ? 9 : t - o.usedAt;
                const pop = since < 0.6 ? Math.sin(since * 18) * Math.exp(-since * 5) * 0.5 : 0;
                const floaty = o.type === 'ghost' || o.type === 'whale' || o.type === 'blimp';
                const wobble = VITALS[o.type] ? VITALS[o.type](t, o.phase) : 0;
                e.setPosition(o.x + v.ox, o.y + Math.sin(t * 2 + o.phase) * 0.15 + v.oy + Math.sin(t * 1.7 + o.phase) * (floaty ? 0.45 : 0.2), -0.3);
                mirror(e, o.x, o.y, 1);
                e.setEulerAngles(v.vy * 2.5 + wobble, Math.sin(t * 1.3 + o.phase) * 26 + v.vx * 4 + wobble * 1.2, Math.sin(t * 1.8 + o.phase) * 6 - v.vx * 3 - (since < 1 ? since * 40 : 0));
                const spent = o.usedAt === undefined ? 1 : Math.max(0.6, 1 - since);
                const big = spent * 1.3;
                // It sees him coming and hops about in excitement; once struck it reels and spins away.
                const keen = o.usedAt === undefined ? notice(o, run.player) : 0;
                const hop = keen * Math.abs(Math.sin(t * 9 + o.phase)) * 0.55;
                const jig = keen * Math.sin(t * 18 + o.phase);
                if (keen > 0) {
                    e.setPosition(o.x + v.ox, o.y + Math.sin(t * 2 + o.phase) * 0.15 + v.oy + hop, -0.3);
                    e.setEulerAngles(0, -keen * 30 + jig * 12, jig * 13);
                } else if (since < 0.9) e.setEulerAngles(0, since * 800, Math.sin(since * 20) * 30 * (1 - since));
                e.setLocalScale((1 + pop + jig * 0.07) * big, (1 - pop - jig * 0.07) * big, big);
                if (o.usedAt === undefined) drop(o.x, o.y + hop * 0.3, 4);
            }

            if (pickups) for (const o of run.hazards) {
                if (o.dead || !visible(o.x, o.y)) continue;
                const crow = o.type === 'crow';
                const v = react(view(o.id, `h:${o.type}`, () => (crow ? createCrow(assets) : elementModel(assets, o.type))), o.x, o.y, run, dt), e = v.entity;
                e.setPosition(o.x + v.ox, o.y + v.oy, 0);
                mirror(e, o.x, o.y, 1);
                drop(o.x, o.y, 3.8);
                const mood = o.mood || 'circle', age = o.moodAt === undefined ? 0 : t - o.moodAt;
                if (crow) {
                    e.animate(dt, t, mood, age, o.phase);
                    e.setLocalScale(1.45, 1.45, 1.45);
                    // loose feathers trail behind a stooping crow
                    if (mood === 'dive' && Math.random() < dt * 24) particles.emit({ x: o.x + 0.8, y: o.y + (Math.random() - 0.5), vx: 3, vy: 1 + Math.random() * 2, g: 3, size: 0.3, life: 0.8, color: '#1d1a30', shape: 'square', spin: 8 });
                } else {
                    // hunters and pufferfish face the flyer
                    const faces = o.type === 'shark' || o.type === 'anglerfish';
                    e.setEulerAngles(0, Math.sin(t * 2 + o.phase) * 14, faces ? (mood === 'alert' ? -12 : mood === 'dive' ? Math.sign(o.y - o.targetY) * 22 : Math.sin(t * 2) * 4) : Math.sin(t * 3 + o.phase) * 9);
                    const puff = o.type === 'pufferfish' ? 1 + (o.puff || 0) * 0.9 : o.type === 'jellyfish' ? 1 + Math.sin(t * 5 + o.phase) * 0.08 : 1;
                    e.setLocalScale(puff, o.type === 'jellyfish' ? 2 - puff : puff, puff);
                }
                if (mood === 'alert') {     // a clear warning before the lunge
                    particles.quad(o.x, o.y + 2.2, 0.5, 1.7, '#ff2f55', 0.95, 'circle');
                    for (const dy of [2.52, 2.42, 2.32]) particles.quad(o.x, o.y + dy, 0.6, 0.3, '#ffffff', 1, 'circle');
                    particles.quad(o.x, o.y + 1.86, 0.6, 0.3, '#ffffff', 1, 'circle');
                    particles.quad(o.x, o.y + 1.78, 0.6, 0.34, '#ffffff', 1, 'circle');
                }
                particles.quad(o.x, o.y, -0.9, 3.8, '#ff2f55', 0.3 + Math.sin(t * 6) * 0.12, 'glow');
            }

            for (const [id, v] of live) if (v.frame !== frame) release(id, v);
            return low;
        }
    };
}
