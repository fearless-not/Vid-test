/** Harbour shop rules and run rewards. Pure functions over the save data. */
import { SHOP } from '../config.js';

const find = (id) => SHOP.find((i) => i.id === id);

export function itemState(save, id) {
    const item = find(id);
    if (save.owned.includes(id)) {
        if (!item.slot) return { item, price: item.price, status: 'active' };
        return { item, price: item.price, status: save.equipped[item.slot] === id ? 'worn' : 'owned' };
    }
    return { item, price: item.price, status: save.coins >= item.price ? 'available' : 'locked' };
}

/** Buy (wearables go straight on), or put a wearable on / take it off. */
export function purchase(save, id) {
    const state = itemState(save, id);
    const { slot } = state.item;
    if (state.status === 'available') {
        save.coins -= state.price;
        save.owned.push(id);
        if (slot) save.equipped[slot] = id;
        return 'bought';
    }
    if (state.status === 'owned') { save.equipped[slot] = id; return 'worn'; }
    if (state.status === 'worn') { delete save.equipped[slot]; return 'removed'; }
    return null;
}

export const wornList = (save) => Object.values(save.equipped);
/** Owned bounce objects and vehicles: the things that now appear in the sky. */
export const boostList = (save) => save.owned.filter((id) => find(id) && !find(id).slot && find(id).kind !== 'catch');
/** Owned catchables: the things that spawn in-flight to be caught. */
export const catchList = (save) => save.owned.filter((id) => find(id) && find(id).kind === 'catch');

/** Sand dollars for a flight: what was picked up plus one per 10 metres. */
export function reward(run) {
    const total = run.coins + Math.floor(run.distance / 10);
    return Math.floor(total * (run.worn.has('crown') ? 1.25 : 1) * (run.worn.has('lights') ? 1.1 : 1));
}

/**
 * Credit a run into the save. Safe to call repeatedly (game over, quitting,
 * closing the tab): only the not-yet-banked amount is added.
 */
export function bankRun(save, run) {
    if (!run.started) return 0;
    const total = reward(run);
    const delta = total - (run.banked || 0);
    save.coins += delta;
    run.banked = total;
    if (!run.counted) { save.runs++; run.counted = true; }
    save.best = Math.max(save.best, Math.floor(run.distance));
    return delta;
}
