/** Small seedable PRNG (mulberry32) so runs and tests are reproducible. */
export function createRng(seed) {
    let a = seed >>> 0;
    const next = () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    next.range = (min, max) => min + next() * (max - min);
    next.int = (min, max) => Math.floor(next.range(min, max + 1));
    next.pick = (list) => list[Math.floor(next() * list.length)];
    next.chance = (p) => next() < p;
    next.weighted = (weights) => {
        const entries = Object.entries(weights).filter(([, w]) => w > 0);
        let r = next() * entries.reduce((s, [, w]) => s + w, 0);
        for (const [key, w] of entries) if ((r -= w) <= 0) return key;
        return entries[entries.length - 1][0];
    };
    return next;
}
