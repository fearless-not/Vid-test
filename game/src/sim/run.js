/**
 * One flight: player physics, collisions, pickups, combos and scoring.
 * No rendering or DOM access. Anything the view layer should react to is pushed
 * into `run.events`.
 */
import { PHYSICS, AREAS, COMBOS, specialCombo, HAZARDS, LADDER, LAYERS, PENDING, POWERS, PROPS, COMBO_WINDOW, recipeFor, RIDES, RUSH_DURATION, WEARABLES, areaAt, startSnacks } from '../config.js';
import { createRng } from '../core/rng.js';
import { createGenerator } from './generator.js';
import { bounceVelocity, clamp, cloudTop, cruiseSpeed, gravityAt, landsOn, stepVertical, tapVelocity } from './physics.js';

/** `available` lists the pending things that now have an approved design. */
export function createRun({ seed = 1, boosts = [], wearing = [], catchables = [], best = 0, available = PENDING } = {}) {
    const worn = new Set(wearing.filter((id) => WEARABLES.some((w) => w.id === id)));
    const state = {
        nextId: 1, clouds: [], items: [], props: [], hazards: [], events: [],
        boostsOwned: new Set(boosts), worn,
        catchables: new Set(catchables),
        time: 0, over: false, started: false, distance: 0, coins: 0,
        snacks: startSnacks(best),
        best, newRecord: false, area: 'harbour', underwater: false, dives: 0,
        launching: false, rush: 0, stun: 0, invuln: 0, blind: 0,
        chain: [], chainTimer: 0, combo: 0, topHeight: 0, taps: 0, bounces: 0,
        ride: null, spin: 0,
        ladder: [], ladderTimer: 0, shield: false, magnet: 0,
        available: new Set(available),
        player: { x: 0, y: -10, vx: 0, vy: 0, bonus: 0 }
    };

    const rng = createRng(seed);
    const generator = createGenerator(state, seed);
    generator.start();
    generator.ensure(0, 0);

    const emit = (type, data = {}) => state.events.push({ type, ...data });

    function addSnacks(n) { state.snacks = Math.min(PHYSICS.maxSnacks, state.snacks + n); }

    /** Tap / click / space. Returns true when something happened. */
    function tap() {
        if (state.over) return false;
        const p = state.player;
        if (!state.started) {
            state.started = true;
            state.launching = true;
            p.vy = PHYSICS.launchVelocity;
            p.bonus = 2;
            emit('start');
            return true;
        }
        if (state.stun > 0) return false;
        if (state.ride) {       // steer a vehicle upward for free
            state.ride.lift = Math.min(14, state.ride.lift + 6);
            emit('rideTap');
            return true;
        }
        if (state.rush > 0) {   // Taco Turbo: tap fast, fly high, free
            p.vy = Math.min(30, Math.max(p.vy, 9) + 4);
            p.bonus = Math.min(10, p.bonus + 1.2);
            emit('rushTap');
            return true;
        }
        if (state.snacks <= 0) { emit('empty'); return false; }
        state.snacks--;
        state.taps++;
        const dir = state.underwater ? -1 : 1;
        let power = PHYSICS.tapVelocity;
        p.vy = tapVelocity(p.vy, power, dir);
        p.bonus = Math.min(8, p.bonus + PHYSICS.tapForward);
        state.launching = false;
        emit('tap', { underwater: state.underwater });
        return true;
    }

    /** One more step of the running combo: a bounce off something, or a power-up. */
    function climb(kind) {
        state.ladder.push(kind);
        state.ladderTimer = COMBO_WINDOW;
        const steps = state.ladder.length;
        const tier = steps >= 3 ? LADDER[Math.min(steps, 6) - 3] : null;
        const recipe = recipeFor(state.ladder);
        let bonus = 0;
        if (tier) {
            bonus += tier.coins;
            addSnacks(tier.tacos || 0);
            if (tier.shield) state.shield = true;
        }
        if (recipe) {
            bonus += recipe.steps.length * 10;
            addSnacks(recipe.steps.length - 1);
        }
        state.coins += bonus;
        emit('ladder', { steps, tier: tier?.name, recipe: recipe?.name, length: recipe?.steps.length, bonus });
        if (tier?.turbo) startRush();
    }

    function breakLadder() {
        if (state.ladder.length) emit('ladderEnd');
        state.ladder = [];
        state.ladderTimer = 0;
    }

    /** Remember what was hit; two or more in quick succession make a silly combo. */
    function chainHit(type) {
        state.chain.push(type);
        if (state.chain.length > 3) state.chain.shift();
        state.chainTimer = COMBO_WINDOW;
        if (state.chain.length < 2) return 0;
        const [a, b] = state.chain.slice(-2);
        const named = COMBOS.find(([x, y]) => (x === a && y === b) || (x === b && y === a));
        const special = specialCombo(state.chain);
        const name = special ? special : named ? named[2] : a === b ? `Double ${PROPS[a].name}` : state.chain.map((id) => PROPS[id].name).join(' ');
        state.combo = state.chain.length;
        const bonus = state.chain.length + (named ? 5 : 0) + (special ? PHYSICS.specialBonus : 0);
        state.coins += bonus;
        if (special) { addSnacks(2); state.chain = []; }
        emit('combo', { name: name.toUpperCase() + '!', size: special ? 3 : state.chain.length, bonus, named: !!named, special: !!special });
        return special ? 4 : state.chain.length;
    }

    function bounceOff(obj) {
        const def = PROPS[obj.type];
        const p = state.player;
        obj.usedAt = state.time;
        const dir = state.underwater ? -1 : 1;
        const combo = chainHit(obj.type);
        p.vy = dir * Math.min(PHYSICS.maxRise, def.up + combo * 2.5);
        p.bonus = Math.min(22, Math.max(p.bonus, def.push) + combo);
        state.bounces++;
        state.launching = false;
        state.coins += def.bonus || 0;
        emit('prop', { prop: obj.type, x: obj.x, y: obj.y });
        climb(obj.type);
    }

    /** A taco tower or dreidel bursts into a shower of tacos just ahead. */
    function burst(item) {
        const count = 22 + (state.worn.has('santahat') ? 8 : 0);
        for (let i = 0; i < count; i++) {
            const row = Math.floor(i / 6);
            state.items.push({ id: state.nextId++, kind: 'taco', x: item.x + 4 + (i % 6) * 2.1 + rng.range(-0.4, 0.4), y: item.y - 3 + row * 2.1 + rng.range(-0.5, 0.5), taken: false });
        }
        state.player.vy = Math.max(state.player.vy, 13);
    }

    /** Spin to win: one prize from the Mega Taco Cradle. */
    function spinCradle(item) {
        const prize = rng.pick(['tacos', 'dollars', 'turbo', 'ride']);
        if (prize === 'tacos') addSnacks(10);
        else if (prize === 'dollars') state.coins += 50;
        else if (prize === 'turbo') startRush();
        else if (!state.ride) mount('broom');
        emit('spin', { prize, x: item.x, y: item.y });
    }

    function startRush() {
        state.rush = RUSH_DURATION;
        state.stun = 0;
        state.launching = false;
        addSnacks(3);
        state.player.vy = (state.underwater ? -1 : 1) * 20;
        emit('rush');
    }

    function mount(type) {
        const seconds = RIDES[type].seconds + (worn.has('witch') ? 2 : 0);
        state.ride = { type, left: seconds, lift: 0 };
        state.stun = state.blind = 0;
        state.launching = false;
        emit('ride', { ride: type });
    }

    function dismount() {
        const p = state.player;
        const type = state.ride.type;
        state.ride = null;
        state.invuln = 1;
        p.vy = state.underwater ? -6 : type === 'speedboat' ? 22 : 16;
        p.bonus = 6;
        emit('rideEnd', { ride: type });
    }

    function collect(item) {
        item.taken = true;
        emit('pickup', { kind: item.kind, x: item.x, y: item.y });
        const p = state.player, dir = state.underwater ? -1 : 1;
        switch (item.kind) {
        case 'taco': addSnacks(1); break;
        case 'loaded': addSnacks(2); break;
        case 'penguin':     // one punch, straight ahead
            state.stun = 0;
            state.launching = false;
            p.vy = 12 * dir;
            p.bonus = 34;
            break;
        case 'cradle': spinCradle(item); break;
        case 'coin': state.coins++; break;
        case 'pile': case 'dreidel': burst(item); break;
        case 'espresso': addSnacks(1); p.bonus = Math.min(22, p.bonus + 14); break;
        case 'coffin': p.bonus = 22; break;
        case 'portal':
            state.spin = 1.2;
            state.launching = false;
            p.vy = 22;
            p.bonus = Math.min(22, p.bonus + 10);
            emit('portal');
            break;
        case 'ride': if (!state.ride) mount(item.ride); break;
        case 'golden': startRush(); break;
        case 'bubble': state.shield = true; break;
        case 'pearl': state.coins += 25; break;
        case 'starfish': state.magnet = 8; break;
        case 'seahorse': addSnacks(1); p.bonus = Math.min(22, p.bonus + 18); break;
        case 'chest':
            for (let i = 0; i < 18; i++) state.items.push({ id: state.nextId++, kind: 'coin', x: item.x + 3 + (i % 6) * 1.5, y: item.y - 2 + Math.floor(i / 6) * 1.6, taken: false });
            break;
        case 'snorkel': state.dives = Math.max(state.dives, 1); break;
        }
        if (POWERS.includes(item.kind)) climb(item.kind);
    }

    function hit(o) {
        const p = state.player;
        const def = HAZARDS[o.type];
        if (worn.has('vulture') && (o.type === 'crow' || o.type === 'bee')) return;
        o.dead = true;
        // Taco Turbo and vehicles blast straight through without losing speed.
        if (state.rush > 0 || state.ride || state.invuln > 0) { emit('smash', { x: o.x, y: o.y }); return; }
        if (state.shield) {
            state.shield = false;
            state.invuln = 1;
            emit('shield', { x: o.x, y: o.y });
            return;
        }
        breakLadder();
        state.invuln = 1.2;
        state.stun = def.stun || 0.3;
        state.blind = def.blind || state.blind;
        state.blindBy = o.type;
        state.chain = [];
        state.launching = false;
        p.vy = def.vy * (state.underwater ? -1 : 1);
        p.bonus = -def.back * 0.6;
        emit('hit', { x: o.x, y: o.y, hazard: o.type });
    }

    function splash() {
        const p = state.player;
        if (state.dives > 0) {
            state.dives--;
            state.underwater = true;
            state.launching = false;
            state.area = 'under';
            p.vy = Math.min(-13, p.vy);
            addSnacks(2);
            emit('dive', { x: p.x });
            return;
        }
        breakLadder();
        state.over = true;
        if (state.distance > state.best && state.distance >= 1) state.newRecord = true;
        emit('gameover', { x: p.x });
    }

    function surface() {
        const p = state.player;
        state.underwater = false;
        p.vy = clamp(p.vy * 1.25, 19, 30);
        p.y = Math.max(p.y, 0.2);
        addSnacks(1);
        emit('surface', { x: p.x });
    }

    /**
     * Hunters give a warning, lunge at the height you were flying, then climb away,
     * so a well-timed tap dodges them.
     */
    function prowl(o, dt) {
        const def = HAZARDS[o.type], p = state.player;
        const bob = o.baseY + Math.sin(state.time * (def.sway ? 1.3 : 2) + o.phase) * (def.sway || 0.6);
        if (def.ai === 'puff') {
            const near = Math.hypot(p.x - o.x, p.y - o.y) < 9;
            o.puff = clamp((o.puff || 0) + (near ? dt * 2.5 : -dt), 0, 1);
            o.r = def.r * (1 + o.puff * 0.9);
        }
        if (def.ai !== 'dive') { o.y = bob; return; }
        o.mood ||= 'circle';
        if (o.mood === 'circle') {
            o.y = bob;
            const ahead = o.x - p.x;
            if (ahead > 4 && ahead < 24 && Math.abs(o.y - p.y) < 12) {
                o.mood = 'alert';
                o.moodAt = state.time;
                emit('alert', { hazard: o.type, x: o.x, y: o.y });
            }
        } else if (o.mood === 'alert') {
            if (state.time - o.moodAt > 0.55) {
                o.mood = 'dive';
                o.moodAt = state.time;
                o.targetY = state.underwater ? Math.min(-2, p.y) : Math.max(2, p.y);
            }
        } else if (o.mood === 'dive') {
            o.y += clamp(o.targetY - o.y, -11 * dt, 11 * dt);
            o.x -= 4 * dt;
            if (state.time - o.moodAt > 0.8) o.mood = 'leave';
        } else {
            o.y += clamp(o.baseY - o.y, -5 * dt, 5 * dt);
            o.x -= 2 * dt;
        }
    }

    function step(dt = PHYSICS.step) {
        if (state.over || !state.started) return;
        state.time += dt;
        state.invuln = Math.max(0, state.invuln - dt);
        state.stun = Math.max(0, state.stun - dt);
        state.blind = Math.max(0, state.blind - dt);
        state.chainTimer = Math.max(0, state.chainTimer - dt);
        if (!state.chainTimer && state.chain.length) { state.chain = []; state.combo = 0; }
        state.ladderTimer = Math.max(0, state.ladderTimer - dt);
        if (!state.ladderTimer && state.ladder.length) breakLadder();
        state.magnet = Math.max(0, state.magnet - dt);
        state.spin = Math.max(0, state.spin - dt);
        if (state.rush > 0) {
            state.rush = Math.max(0, state.rush - dt);
            if (!state.rush) emit('rushEnd');
        }
        const p = state.player;

        const area = areaAt(p.y, state.underwater);
        if (area !== state.area && !state.launching) {
            state.area = area;
            emit('area', { id: area });
        }
        const env = AREAS[state.area];
        let gravity = gravityAt(p.y, state.underwater, worn.has('helmet'));
        if (state.rush > 0) gravity *= 0.35;
        const gliding = worn.has('parachute') && !state.underwater && p.vy < 0 && !state.ride;
        if (gliding) gravity *= 0.7;
        const ride = state.ride && RIDES[state.ride.type];

        p.bonus *= Math.exp(-PHYSICS.bonusDecay * dt);
        let speed = Math.max(1.5, cruiseSpeed(p.x) + p.bonus) * env.speed;
        if (state.rush > 0) speed *= 1.35;
        if (ride) speed = cruiseSpeed(p.x) * ride.speed;
        p.vx = speed;

        const prevY = p.y;
        if (ride) {
            // Vehicles fly their own line: climbing steadily, or holding the waterline or the deep.
            state.ride.lift *= Math.exp(-2 * dt);
            const type = state.ride.type;
            const want = type === 'speedboat' ? (1.3 - p.y) * 5 : type === 'submarine' ? (-14 - p.y) * 2 : ride.climb + state.ride.lift;
            p.vy += (want - p.vy) * Math.min(1, dt * 6);
            if (p.y > LAYERS.ceiling) p.vy = Math.min(p.vy, 0);
            p.y += p.vy * dt;
            state.ride.left -= dt;
            if (state.ride.left <= 0) dismount();
        } else {
            stepVertical(p, dt, gravity, env.drag);
            if (gliding) p.vy = Math.max(p.vy, -10);
        }
        p.x += p.vx * dt;
        state.topHeight = Math.max(state.topHeight, p.y);

        if (!state.underwater && !state.launching && !state.ride) {
            for (const c of state.clouds) {
                if (!landsOn(prevY, p, c)) continue;
                p.vy = bounceVelocity(c.type, p.vy);
                p.y = cloudTop(c) + PHYSICS.radius;
                p.bonus *= 0.5;
                c.squashedAt = state.time;
                state.bounces++;
                emit('bounce', { x: p.x, y: cloudTop(c) });
                break;
            }
        }

        const reach = PHYSICS.radius + 0.9;
        // `collect` can append tacos while we walk the list, so fix the length first.
        for (let i = 0, n = state.items.length; i < n; i++) {
            const item = state.items[i];
            if (item.taken) continue;
            if (state.magnet > 0 && (item.kind === 'taco' || item.kind === 'coin')) {
                const mx = p.x - item.x, my = p.y - item.y, md = Math.hypot(mx, my);
                if (md < 11 && md > 0.01) {
                    const pull = Math.min(md, (p.vx + 16) * dt);
                    item.x += (mx / md) * pull;
                    item.y += (my / md) * pull;
                }
            }
            const grab = ['pile', 'portal', 'ride', 'coffin', 'penguin', 'cradle', 'snorkel'].includes(item.kind) ? reach + 1.1 : reach;
            const dx = p.x - item.x, dy = p.y - item.y;
            if (dx * dx + dy * dy < grab * grab) collect(item);
        }

        for (const o of state.props) {
            if (state.ride) break;
            if (o.usedAt !== undefined) continue;
            if (Math.hypot(p.x - o.x, p.y - o.y) < PHYSICS.radius + o.r * 0.85) { bounceOff(o); break; }
        }

        for (const o of state.hazards) {
            if (o.dead) continue;
            prowl(o, dt);
            if (Math.hypot(p.x - o.x, p.y - o.y) < PHYSICS.radius * 0.75 + o.r * 0.75) hit(o);
        }

        state.distance = p.x;
        if (!state.newRecord && state.best > 0 && state.distance > state.best) {
            state.newRecord = true;
            emit('record');
        }

        if (state.launching && p.vy <= 0) state.launching = false;
        if (state.ride && state.ride.type === 'speedboat') { /* skimming: the sea cannot take you */ }
        else if (state.underwater) { if (p.y > PHYSICS.seaLevel + 0.1 && p.vy > 0) surface(); }
        else if (p.vy < 0 && p.y - PHYSICS.radius * 0.5 <= PHYSICS.seaLevel) splash();

        generator.ensure(p.x, p.y);
        cull(p.x - 45);
    }

    function cull(minX) {
        const keep = (list, test) => {
            let n = 0;
            for (const it of list) if (test(it)) list[n++] = it;
            list.length = n;
        };
        keep(state.clouds, (c) => c.x + c.w > minX);
        keep(state.items, (i) => !i.taken && i.x > minX);
        keep(state.props, (o) => o.x > minX);
        keep(state.hazards, (o) => !o.dead && o.x > minX);
    }

    return Object.assign(state, { tap, step, collect, mount });
}
