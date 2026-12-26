/** localStorage persistence with validation, so a corrupt or old save never breaks the game. */
import { SHOP, WEARABLES } from '../config.js';
import { NEW_IDS, VARIANT_COUNT } from './variants.js';

export const SAVE_KEY = 'narly-aloft:v1';

export function defaultSave() {
    return {
        version: 2, coins: 0, best: 0, runs: 0,
        owned: [], equipped: {}, variants: {},
        settings: { music: 0.5, sfx: 0.8, shake: true, quality: 'high', hints: true }
    };
}

const count = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
const unit = (v, d) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d);

export function sanitize(raw) {
    const save = defaultSave();
    if (!raw || typeof raw !== 'object') return save;
    for (const key of ['coins', 'best', 'runs']) save[key] = count(raw[key]);
    const have = Array.isArray(raw.owned) ? raw.owned : [];
    save.owned = SHOP.map((i) => i.id).filter((id) => have.includes(id));
    for (const w of WEARABLES) {
        if (raw.equipped?.[w.slot] === w.id && save.owned.includes(w.id)) save.equipped[w.slot] = w.id;
    }
    let variants = raw.variants && typeof raw.variants === 'object' ? raw.variants : {};
    for (const id of NEW_IDS) {
        const v = Number(variants?.[id]);
        if (Number.isInteger(v) && v >= 0 && v < VARIANT_COUNT) save.variants[id] = v;
    }
    const s = raw.settings || {};
    save.settings = {
        music: unit(s.music, 0.5), sfx: unit(s.sfx, 0.8),
        shake: s.shake !== false, hints: s.hints !== false,
        quality: s.quality === 'low' ? 'low' : 'high'
    };
    return save;
}

export function createStore(storage) {
    let data;
    try { data = sanitize(JSON.parse(storage?.getItem(SAVE_KEY))); } catch { data = defaultSave(); }
    const store = {
        get data() { return data; },
        persistent: true,
        save() {
            try { storage.setItem(SAVE_KEY, JSON.stringify(data)); store.persistent = true; } catch { store.persistent = false; }
        },
        reset() {
            const settings = data.settings;
            data = defaultSave();
            data.settings = settings;
            store.save();
        }
    };
    return store;
}
