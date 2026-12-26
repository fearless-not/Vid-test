/** A simple autopilot used by automated tests (and the balance report) to play runs. */
import { AREAS, PHYSICS } from '../config.js';
import { clamp, gravityAt, stepVertical } from './physics.js';

export function createBot() {
    let cooldown = 0;
    return function think(run, dt) {
        cooldown -= dt;
        if (!run.started) { run.tap(); return; }
        const p = run.player;
        if (cooldown > 0) return;
        if (run.rush > 0) { cooldown = 0.18; run.tap(); return; }
        if (run.ride) return;
        const dir = run.underwater ? -1 : 1;
        if (run.snacks <= 0 || p.vy * dir > -3) return;   // wait until falling (rising, underwater)
        // Will something bounce us soon without spending a taco?
        const body = { x: p.x, y: p.y, vy: p.vy };
        const env = AREAS[run.area];
        for (let t = 0; t < 0.8; t += 1 / 30) {
            stepVertical(body, 1 / 30, gravityAt(body.y, run.underwater), env.drag);
            body.x += p.vx / 30;
            if (!run.underwater && run.clouds.some((c) => Math.abs(body.x - c.x) < c.w / 2 && Math.abs(body.y - c.y - 1.4) < 0.7)) return;
            if (run.props.some((o) => o.usedAt === undefined && Math.hypot(body.x - o.x, body.y - o.y) < o.r + PHYSICS.radius * 0.8)) return;
        }
        // Tap when a taco is within reach above, or when about to splash.
        const tasty = run.items.some((i) => !i.taken && i.kind === 'taco' && i.x > p.x && i.x < p.x + 7 && (i.y - p.y) * dir > -1 && (i.y - p.y) * dir < 7);
        // A catchable is worth aiming at: it buys a dive.
        const catchableNear = run.items.some((i) => !i.taken && i.kind === 'snorkel' && i.x > p.x && i.x < p.x + 6 && Math.abs(i.y - p.y) < 4);
        const low = run.underwater ? false : p.y < clamp(-p.vy * 0.25, 2.5, 5);
        if (tasty || catchableNear || low || (!run.underwater && run.area === 'harbour' && p.y < 6)) {
            run.tap();
            cooldown = 0.35;
        }
    };
}
