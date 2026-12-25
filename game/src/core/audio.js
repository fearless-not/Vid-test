/** All sound and music is synthesised with WebAudio: original, and no files to download. */
const NOTE = (n) => 440 * 2 ** ((n - 69) / 12);

const SONGS = {
    harbour: { bpm: 112, root: 60, chords: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], lead: 'triangle', scale: [0, 2, 4, 7, 9] },
    sunset:  { bpm: 100, root: 62, chords: [[0, 4, 7, 11], [5, 9, 12, 16], [2, 5, 9], [7, 11, 14]], lead: 'triangle', scale: [0, 2, 4, 7, 9] },
    groove:  { bpm: 124, root: 57, chords: [[0, 3, 7, 10], [5, 9, 12, 15], [0, 3, 7, 10], [7, 10, 14]], lead: 'square', scale: [0, 3, 5, 7, 10] },
    space:   { bpm: 88,  root: 57, chords: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]], lead: 'sine', scale: [0, 3, 5, 7, 10] },
    under:   { bpm: 80,  root: 55, chords: [[0, 4, 7, 11], [-3, 0, 4, 7], [5, 9, 12], [2, 5, 9]], lead: 'sine', scale: [0, 2, 4, 7, 9] }
};

export function createAudio(settings) {
    let ctx = null, master, sfxBus, musicBus, noise;
    let song = 'harbour', step = 0, nextTime = 0, timer = null;
    const played = [];

    function init() {
        if (ctx) { if (ctx.state === 'suspended' && !document.hidden) ctx.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        master = ctx.createDynamicsCompressor();
        master.connect(ctx.destination);
        sfxBus = ctx.createGain(); musicBus = ctx.createGain();
        sfxBus.connect(master); musicBus.connect(master);
        noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const d = noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        apply();
        nextTime = ctx.currentTime + 0.1;
        timer = setInterval(schedule, 90);
    }

    function apply() {
        if (!ctx) return;
        sfxBus.gain.value = settings().sfx * 0.55;
        musicBus.gain.value = settings().music * 0.22;
    }

    function tone(freq, { at = 0, dur = 0.15, type = 'sine', vol = 0.5, to = null, bus = sfxBus, attack = 0.005 } = {}) {
        if (!ctx) return;
        const t = ctx.currentTime + at;
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g).connect(bus);
        o.start(t); o.stop(t + dur + 0.02);
    }

    function hiss({ at = 0, dur = 0.25, vol = 0.4, from = 800, to = 3000, bus = sfxBus } = {}) {
        if (!ctx) return;
        const t = ctx.currentTime + at;
        const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        s.buffer = noise;
        f.type = 'bandpass'; f.Q.value = 1;
        f.frequency.setValueAtTime(from, t);
        f.frequency.exponentialRampToValueAtTime(to, t + dur);
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        s.connect(f).connect(g).connect(bus);
        s.start(t); s.stop(t + dur + 0.02);
    }

    const arpeggio = (notes, gap, opts) => notes.forEach((n, i) => tone(NOTE(n), { at: i * gap, ...opts }));

    const SFX = {
        caw: () => { for (const at of [0, 0.17]) { tone(720, { at, dur: 0.13, type: 'sawtooth', vol: 0.3, to: 380 }); hiss({ at, dur: 0.12, vol: 0.35, from: 1800, to: 900 }); } },
        warn: () => { tone(150, { dur: 0.35, type: 'sawtooth', vol: 0.3, to: 90 }); tone(520, { at: 0.12, dur: 0.12, type: 'square', vol: 0.16 }); },
        ladder: (steps = 2) => { const base = 67 + Math.min(steps, 8) * 2; arpeggio([base, base + 4, base + 7].slice(0, Math.min(3, steps - 1)), 0.055, { type: 'triangle', dur: 0.18, vol: 0.34 }); },
        click: () => tone(660, { dur: 0.07, type: 'triangle', vol: 0.4, to: 880 }),
        start: () => { arpeggio([60, 64, 67, 72], 0.06, { type: 'triangle', dur: 0.2 }); hiss({ dur: 0.4 }); },
        boost: () => { tone(220, { dur: 0.22, type: 'sawtooth', vol: 0.22, to: 660 }); hiss({ dur: 0.28, vol: 0.5, from: 500, to: 2600 }); },
        rocketBoost: () => { tone(110, { dur: 0.4, type: 'sawtooth', vol: 0.35, to: 440 }); hiss({ dur: 0.45, vol: 0.8, from: 250, to: 1800 }); },
        empty: () => tone(180, { dur: 0.16, type: 'square', vol: 0.25, to: 120 }),
        bounce: () => { tone(200, { dur: 0.2, vol: 0.6, to: 520 }); tone(400, { at: 0.03, dur: 0.14, vol: 0.2, to: 800 }); },
        spring: () => { tone(180, { dur: 0.45, type: 'square', vol: 0.18, to: 1300 }); tone(240, { dur: 0.4, vol: 0.4, to: 900 }); },
        turboBounce: () => { SFX.spring(); arpeggio([67, 71, 74, 79, 83], 0.05, { type: 'triangle', dur: 0.2 }); },
        coin: (chain = 1) => { const n = 83 + Math.min(12, chain); tone(NOTE(n), { dur: 0.07, type: 'square', vol: 0.12 }); tone(NOTE(n + 5), { at: 0.05, dur: 0.16, type: 'square', vol: 0.12 }); },
        energy: () => arpeggio([72, 76, 81], 0.045, { dur: 0.14, vol: 0.35 }),
        rare: () => arpeggio([72, 79, 84, 88, 91], 0.055, { type: 'triangle', dur: 0.3 }),
        rocket: () => { hiss({ dur: 0.9, vol: 0.9, from: 200, to: 3000 }); arpeggio([48, 55, 60], 0.09, { type: 'sawtooth', dur: 0.25, vol: 0.25 }); },
        rainbow: () => arpeggio([60, 64, 67, 72, 76, 79, 84, 88], 0.045, { type: 'triangle', dur: 0.3 }),
        shield: () => { tone(300, { dur: 0.6, vol: 0.4, to: 900, attack: 0.15 }); tone(450, { dur: 0.6, vol: 0.25, to: 1350, attack: 0.2 }); },
        magnet: () => { for (let i = 0; i < 5; i++) tone(200 + i * 90, { at: i * 0.07, dur: 0.12, type: 'sawtooth', vol: 0.16, to: 500 + i * 90 }); },
        turbo: () => arpeggio([55, 62, 67, 74], 0.07, { type: 'square', dur: 0.18, vol: 0.18 }),
        star: () => arpeggio([84, 88, 91, 96, 91, 96], 0.06, { dur: 0.2, vol: 0.3 }),
        combo: () => { arpeggio([60, 67, 72, 76, 79, 84], 0.07, { type: 'sawtooth', dur: 0.35, vol: 0.18 }); hiss({ dur: 0.8, from: 1000, to: 6000, vol: 0.3 }); },
        hit: () => { tone(160, { dur: 0.3, type: 'sawtooth', vol: 0.5, to: 50 }); hiss({ dur: 0.2, from: 2000, to: 200, vol: 0.6 }); },
        shieldPop: () => { tone(1200, { dur: 0.2, vol: 0.4, to: 200 }); hiss({ dur: 0.25, from: 3000, to: 600 }); },
        smash: () => hiss({ dur: 0.3, from: 1500, to: 150, vol: 0.8 }),
        splash: () => { hiss({ dur: 0.8, from: 1800, to: 150, vol: 0.9 }); arpeggio([64, 60, 55, 48], 0.16, { type: 'triangle', dur: 0.35, vol: 0.3 }); },
        dive: () => { hiss({ dur: 0.7, from: 2400, to: 200, vol: 0.8 }); tone(600, { dur: 0.5, vol: 0.35, to: 150 }); },
        surface: () => { hiss({ dur: 0.5, from: 300, to: 3000, vol: 0.8 }); arpeggio([60, 67, 72], 0.06, { dur: 0.2, vol: 0.3 }); },
        record: () => arpeggio([72, 72, 72, 76, 79, 76, 79, 84], 0.11, { type: 'square', dur: 0.2, vol: 0.18 }),
        purchase: () => arpeggio([76, 83, 88, 95], 0.07, { type: 'triangle', dur: 0.25 }),
        freeze: () => { hiss({ dur: 0.45, from: 5200, to: 9000, vol: 0.5 }); arpeggio([96, 91, 100, 103], 0.04, { type: 'triangle', dur: 0.3, vol: 0.22 }); tone(180, { dur: 0.2, type: 'square', vol: 0.2, to: 60 }); },
        environment: () => arpeggio([60, 67, 74, 79], 0.14, { dur: 0.8, vol: 0.3, attack: 0.1 }),
        /** A cold, low sting for the end of a flight: a falling wail and a scrape. */
        gameover: () => {
            tone(220, { dur: 1.9, type: 'sawtooth', vol: 0.3, to: 87 });
            tone(165, { at: 0.08, dur: 1.7, type: 'triangle', vol: 0.3, to: 65 });
            arpeggio([57, 53, 50, 46], 0.22, { type: 'sawtooth', dur: 0.9, vol: 0.16 });
            hiss({ at: 0.1, dur: 1.3, vol: 0.5, from: 2600, to: 300 });
            tone(60, { at: 0.55, dur: 1.1, type: 'square', vol: 0.24, to: 55 });
        },
        /** Ice cracking as Narly freezes: a sharp shatter, a low thud and a cold hiss. */
        iceCrack: () => {
            for (const at of [0, 0.1, 0.24]) hiss({ at, dur: 0.09, from: 2000 + at * 6000, vol: 0.5 });
            tone(120, { at: 0.02, dur: 0.42, type: 'square', vol: 0.4, to: 42 });
            tone(70, { at: 0.18, dur: 0.5, type: 'triangle', vol: 0.3, to: 48 });
            hiss({ at: 0.3, dur: 0.7, vol: 0.35, from: 4600, to: 1200 });
        },
        /** A bleak splash-down thud: the flight ends. */
        fallDown: () => {
            hiss({ dur: 0.85, from: 2400, to: 130, vol: 0.85 });
            tone(220, { dur: 0.85, type: 'sawtooth', vol: 0.2, to: 55 });
            arpeggio([48, 43, 38], 0.18, { type: 'triangle', dur: 0.42, vol: 0.24 });
        }
    };

    function schedule() {
        if (!ctx || ctx.state !== 'running') return;
        if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.05;
        while (nextTime < ctx.currentTime + 0.3) {
            const s = SONGS[song];
            const eighth = 30 / s.bpm;
            const bar = Math.floor(step / 8), i = step % 8;
            const chord = s.chords[bar % s.chords.length];
            const at = nextTime - ctx.currentTime;
            const m = (freq, o) => tone(freq, { at, bus: musicBus, ...o });
            if (i === 0) for (const n of chord) m(NOTE(s.root + n), { dur: eighth * 8, vol: 0.14, attack: 0.25, type: 'triangle' });
            if (i === 0 || i === 4) m(NOTE(s.root + chord[0] - 24), { dur: eighth * 2.5, vol: 0.55 });
            if (i % 2 === 1 || (bar % 4 === 3 && i > 4)) {
                const n = i % 4 === 3 ? chord[(bar + i) % chord.length] + 12 : s.scale[(bar * 3 + i * 2) % s.scale.length] + 12;
                if ((bar * 7 + i * 5) % 6 !== 0) m(NOTE(s.root + n), { dur: eighth * 1.6, vol: s.lead === 'square' ? 0.07 : 0.2, type: s.lead });
            }
            if (s.bpm > 100 && i % 2 === 0) hiss({ at, dur: 0.04, vol: i % 4 ? 0.12 : 0.22, from: 7000, to: 9000, bus: musicBus });
            step++;
            nextTime += eighth;
        }
    }

    return {
        init, apply,
        play(name, arg) {
            played.push(name);
            if (played.length > 60) played.shift();
            if (ctx && settings().sfx > 0) SFX[name]?.(arg);
        },
        setSong(id) { if (SONGS[id]) song = id; },
        suspend() { ctx?.suspend(); },
        resume() { if (ctx?.state === 'suspended') ctx.resume(); },
        /** For tests */
        debug: () => ({ played: [...played], state: ctx?.state || 'none', song })
    };
}
