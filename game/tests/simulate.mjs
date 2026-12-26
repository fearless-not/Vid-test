/** Balance report: an autopilot plays many flights. `npm run simulate -- 200` */
import { LAYERS, PHYSICS, SHOP } from '../src/config.js';
import { reward } from '../src/core/progression.js';
import { createBot } from '../src/sim/bot.js';
import { createRun } from '../src/sim/run.js';

export function playBot(seed, { boosts = [], wearing = [], catchables = [], maxSeconds = 420, idle = false } = {}) {
    const run = createRun({ seed, boosts, wearing, catchables });
    const bot = createBot();
    run.tap();
    while (!run.over && run.time < maxSeconds) {
        if (!idle) bot(run, PHYSICS.step);
        run.step();
        run.events.length = 0;
    }
    return run;
}

if (process.argv[1]?.endsWith('simulate.mjs')) {
    const n = Number(process.argv[2] || 60);
    const all = SHOP.filter((i) => i.kind !== 'wear').map((i) => i.id);
    for (const [label, opts] of [['nothing bought', {}], ['everything bought', { boosts: all, wearing: ['parachute', 'witch', 'helmet'], catchables: ['snorkel'] }], ['no input', { idle: true }]]) {
        const runs = Array.from({ length: n }, (_, i) => playBot(i + 1, opts));
        const q = (f, p) => runs.map(f).sort((a, b) => a - b)[Math.floor(p * (n - 1))].toFixed(0);
        const reached = (y) => `${Math.round(100 * runs.filter((r) => r.topHeight >= y).length / n)}%`;
        console.log(`${label}: distance p10=${q((r) => r.distance, 0.1)} median=${q((r) => r.distance, 0.5)} p90=${q((r) => r.distance, 0.9)} | dollars median=${q(reward, 0.5)} | seconds median=${q((r) => r.time, 0.5)} | top median=${q((r) => r.topHeight, 0.5)} p90=${q((r) => r.topHeight, 0.9)} | sunset ${reached(LAYERS.sunset)} groove ${reached(LAYERS.groove)} space ${reached(LAYERS.space)}`);
    }
}
