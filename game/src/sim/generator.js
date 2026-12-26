/**
 * Endless, streamed world. The whole sky (and sea) is a grid of cells; a cell is
 * filled the first time the flight comes near it, from a seed of its own, so
 * there are clouds to climb at every height and the layout is repeatable.
 */
import { CLOUD_TYPES, HAZARDS, LAYERS, PROPS, RIDES, areaAt, COMBOS, TRIOS, FAMILIES, PENDING, PHYSICS, RECIPES, SEA_POWERS } from '../config.js';
import { createRng } from '../core/rng.js';
import { clamp, cruiseSpeed } from './physics.js';

export const CELL = { w: 24, h: 9 };
const CLOUD_CHANCE = { harbour: 0.4, sunset: 0.36, groove: 0.32, space: 0.28 };

export function createGenerator(state, seed) {
    const done = new Map();          // "i,j" -> column index, so old entries can be forgotten

    const add = (list, props) => { const o = { id: state.nextId++, ...props }; state[list].push(o); return o; };
    const cloud = (type, x, y, w = CLOUD_TYPES[type].w) => add('clouds', { type, x, y, w });
    const item = (kind, x, y, extra) => add('items', { kind, x, y, taken: false, ...extra });
    const prop = (type, x, y, rng) => add('props', { type, x, y, baseY: y, r: PROPS[type].r, phase: rng.range(0, 6.28), usedAt: undefined });
    const hazard = (type, x, y, rng) => add('hazards', { type, x, y, baseY: y, r: HAZARDS[type].r, phase: rng.range(0, 6.28), dead: false });

    const propsIn = (area, owned) => Object.keys(PROPS).filter((id) => PROPS[id].area === area && (owned ? !PROPS[id].free && state.boostsOwned.has(id) : PROPS[id].free));
    const ready = (id) => !PENDING.includes(id) || state.available.has(id);
    const hazardsIn = (area) => Object.keys(HAZARDS).filter((id) => HAZARDS[id].areas.includes(area) && ready(id));
    const ridesIn = (area) => Object.keys(RIDES).filter((id) => RIDES[id].where.includes(area) && (!RIDES[id].price || state.boostsOwned.has(id)));

    /** A short arc of tacos, the shape of a jump. */
    function trail(x, y, count) {
        for (let i = 0; i < count; i++) {
            const f = count === 1 ? 0.5 : i / (count - 1);
            item('taco', x + i * 1.9, y + Math.sin(f * Math.PI) * 1.4);
        }
    }

    /**
     * Partner objects set out along the path a bounce throws you on, with a trail
     * of sand dollars between them, so that a combo can be flown on purpose.
     */
    function formation(rng, area, x0, y0) {
        const have = (id) => PROPS[id].free || state.boostsOwned.has(id);
        // three members of one family, picked fresh each time
        const family = rng.pick(FAMILIES).items.filter(have);
        const members = [0, 1, 2].map(() => family.splice(rng.int(0, family.length - 1), 1)[0]).filter(Boolean);
        const fits = [...TRIOS.map((t) => t.slice(0, 3)), ...COMBOS.map((c) => c.slice(0, 2)), ...(members.length === 3 ? [members, members, members, members] : [])]
            .filter((set) => set.every(have) && set.some((id) => PROPS[id].area === area));
        if (!fits.length) return;
        const set = rng.pick(fits);
        const speed = cruiseSpeed(x0);
        let x = x0 + rng.range(1, 6), y = Math.max(7, y0 + rng.range(2, 8));
        set.forEach((id, k) => {
            prop(id, x, y, rng);
            if (k === set.length - 1) return;
            // where the bounce carries you a little under half a second later
            const up = PROPS[id].up + (k + 1) * 2, vx = speed + PROPS[id].push + k + 1, t = 0.42;
            for (const f of [0.35, 0.6]) item('coin', x + vx * t * f, y + up * t * f - (PHYSICS.gravity * (t * f) ** 2) / 2);
            x += vx * t;
            y += up * t - (PHYSICS.gravity * t * t) / 2;
        });
    }

    /** A named run laid out as a line of power-ups with sand dollars between them. */
    function powerTrail(rng, under, x0, y0) {
        const sea = Object.keys(SEA_POWERS);
        const usable = (id) => (under ? id === 'coffin' || sea.includes(id) : !sea.includes(id) && !PROPS[id] && id !== 'coffin') && ready(id);
        const fits = RECIPES.filter((r) => r.steps.every(usable));
        if (!fits.length) return;
        const recipe = rng.pick(fits);
        let x = x0 + rng.range(1, 5);
        const y = under ? y0 + 4 : Math.max(9, y0 + rng.range(3, 7));
        recipe.steps.forEach((kind, k) => {
            const dy = Math.sin(k * 1.1) * 1.2;
            item(kind, x, y + dy);
            if (k < recipe.steps.length - 1) for (const f of [1, 2]) item('coin', x + f * 1.9, y + dy + (Math.sin((k + 1) * 1.1) * 1.2 - dy) * (f / 3));
            x += 5.6;
        });
    }

    function cell(i, j) {
        const rng = createRng((Math.imul(seed + 1, 73856093) ^ Math.imul(i + 7, 19349663) ^ Math.imul(j + 101, 83492791)) >>> 0);
        const x0 = i * CELL.w, y0 = j * CELL.h;
        const under = j < 0;
        const area = under ? 'under' : areaAt(y0 + CELL.h / 2);
        // The flight warms up before the difficulty ramps in: the first 500 m are kind.
        const d = clamp((x0 - 400) / 2500, 0, 1);
        const early = !under && x0 < 500;
        const at = () => [x0 + rng.range(3, CELL.w - 3), under ? y0 + rng.range(1.5, CELL.h - 1) : Math.max(7, y0 + rng.range(2, CELL.h - 1))];
        const opening = i < 1 && j < 3;
        // Faster flight sweeps through more cells every second, so help is spread thinner to match.
        const lean = PHYSICS.baseSpeed / cruiseSpeed(x0);

        if (!under && !opening && rng.chance(CLOUD_CHANCE[area] * (1 - d * 0.45) * (early ? 1.35 : 1) * (0.25 + 0.75 * lean))) {
            cloud(rng.chance(0.25 - d * 0.15) ? 'large' : 'normal', x0 + rng.range(1, CELL.w - 1), j === 0 ? rng.range(2.6, 6) : y0 + rng.range(0.5, 5));
        }
        if (i < 1) return;
        if (under && y0 < LAYERS.seaFloor) return;

        if (!opening && rng.chance((area === 'space' ? 0.17 : 0.13) + (early ? 0.17 : 0) - d * 0.06) * lean) {
            const [x, y] = at(); trail(Math.min(x, x0 + CELL.w - 6), y, rng.int(1, early ? 5 : 3));
        }
        const owned = propsIn(area, true);
        if (!opening && rng.chance(Math.min(0.12, 0.05 + owned.length * 0.008) * (early ? 1.7 : 1) * (0.3 + 0.7 * lean))) {
            const pool = owned.length && rng.chance(0.75) ? owned : propsIn(area, false);
            const [x, y] = at();
            if (pool.length) prop(rng.pick(pool), x, y, rng);
        }
        if (x0 > 320 && rng.chance(0.03 + d * 0.08)) { const [x, y] = at(); hazard(rng.pick(hazardsIn(area)), x, y, rng); }
        if (rng.chance(0.06 * (early ? 1.6 : 1))) {          // sand dollars drifting in a line
            const [x, y] = at();
            for (let k = 0; k < 4; k++) item('coin', x + k * 1.2, y + Math.sin(k) * 0.4);
        }
        if (opening) return;

        if (!under && x0 > 40 && rng.chance(0.007 * lean * (early ? 1.5 : 1))) formation(rng, area, x0, y0);
        const extra = state.worn.has('santasuit') ? 2 : 1;
        if (rng.chance(0.004 * lean * (early ? 1.8 : 1))) item('golden', ...at());
        if (rng.chance(0.0045 * extra * lean * (early ? 1.6 : 1))) item('pile', ...at());
        if (rng.chance(0.008 * lean * (early ? 1.6 : 1))) item('espresso', ...at());
        if (rng.chance(0.008 * lean * (early ? 1.6 : 1))) item('loaded', ...at());
        if (!under && rng.chance(0.003 * lean * (early ? 1.7 : 1))) item('penguin', ...at());
        if (!under && x0 > 80 && rng.chance(0.002 * lean * (early ? 1.4 : 1))) item('cradle', ...at());
        if (!under && rng.chance(0.003 * extra * lean * (early ? 1.7 : 1))) item('dreidel', ...at());
        if (area === 'groove' && rng.chance(0.022)) item('portal', ...at());
        if (under && rng.chance(0.07)) item('coffin', ...at());
        for (const id of Object.keys(SEA_POWERS)) if (under && ready(id) && rng.chance(0.015)) item(id, ...at());
        if (x0 > 60 && rng.chance((under ? 0.014 : 0.0025) * lean * (early ? 1.5 : 1))) powerTrail(rng, under, x0, y0);
        if (under && x0 > 40 && rng.chance(0.04)) { const [x, y] = at(); hazard(rng.pick(hazardsIn('under')), x, y, rng); }
        // Catchables spawn only once bought in the shop; the snorkel sits near the water.
        if (state.catchables.has('snorkel') && (area === 'harbour' || area === 'sunset') && x0 > 30 && rng.chance(0.05 * lean * (early ? 1.5 : 1))) {
            const [x, y] = at(); item('snorkel', x, y);
        }
        const rides = ridesIn(area);
        // A speedboat only makes sense at the waterline.
        const waterline = j === 0 && rides.includes('speedboat');
        const rideChance = Math.min(0.0125, 0.004 + rides.length * 0.0012) * lean * (waterline ? 6 : 1) * (early ? 3 : 1);
        if (x0 > 60 && rides.length && rng.chance(rideChance)) {
            const type = waterline && rng.chance(0.65) ? 'speedboat' : rng.pick(rides);
            const [x, y] = at();
            if (type !== 'speedboat') item('ride', x, y, { ride: type });
            else if (j === 0) item('ride', x, 3, { ride: type });
        }
    }

    const floorRow = Math.floor(LAYERS.seaFloor / CELL.h), topRow = Math.ceil(LAYERS.ceiling / CELL.h);

    return {
        start() {
            // The first few things are placed by hand so every flight opens kindly.
            trail(9, 14, 3);
            cloud('large', 17, 4.5);
            cloud('large', 31, 6);
            add('props', { type: 'ducky', x: 43, y: 10, baseY: 10, r: PROPS.ducky.r, phase: 0, usedAt: undefined });
            cloud('large', 40, 11);
            cloud('normal', 52, 15);
            // More love in the opening: two more taco lines and a sprinkle of sand dollars.
            trail(20, 17.5, 4);
            trail(62, 15, 4);
            for (let k = 0; k < 5; k++) item('coin', 42 + k * 1.8, 16.5 + Math.sin(k * 1.1) * 0.5);
        },
        /** Fill every cell from just behind (x, y) to well ahead of it. */
        ensure(x, y) {
            const i0 = Math.max(0, Math.floor((x - 30) / CELL.w)), i1 = Math.floor((x + 90) / CELL.w);
            const j0 = Math.max(floorRow, Math.floor((y - 30) / CELL.h)), j1 = Math.min(topRow, Math.floor((y + 36) / CELL.h));
            for (let i = i0; i <= i1; i++) {
                for (let j = j0; j <= j1; j++) {
                    const key = i * 1000 + (j + 100);
                    if (done.has(key)) continue;
                    done.set(key, i);
                    cell(i, j);
                }
            }
            if (done.size > 1500) for (const [key, i] of done) if (i < i0 - 2) done.delete(key);
        }
    };
}
