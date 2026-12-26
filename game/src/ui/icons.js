/** Interface artwork: small inline SVGs, and renders of the game models. */
import { VARIANT_HUE } from '../core/variants.js';
const svg = (body) => `<svg viewBox="0 0 64 64" aria-hidden="true">${body}</svg>`;
const c = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
const e = (x, y, rx, ry, f, a = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" transform="rotate(${a} ${x} ${y})"/>`;
const r = (x, y, w, h, f, rx = 3, a = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}" transform="rotate(${a} ${x + w / 2} ${y + h / 2})"/>`;
const p = (d, f) => `<path d="${d}" fill="${f}"/>`;
const l = (d, s, w = 4) => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const eyes = (x, y) => c(x - 6, y, 3.4, '#fff') + c(x + 6, y, 3.4, '#fff') + c(x - 5.5, y, 2, '#201738') + c(x + 6.5, y, 2, '#201738');

export const coinIcon = `<img class="icon" src="assets/thumbs/coin.png" alt="" draggable="false">`;
/** Pictures rendered from the real 3D models by tools/thumbs.mjs. */
export const itemIcon = (id, variant = 0) => {
    const deg = VARIANT_HUE[variant] ?? 0;
    const tint = deg ? ` style="filter:hue-rotate(${deg}deg)"` : '';
    return `<img class="icon" src="assets/thumbs/${id}.png" alt="" draggable="false"${tint}>`;
};
export const checkIcon = `<svg viewBox="0 0 34 26" aria-hidden="true"><path d="M4 13.5l7.5 8L30 3"/></svg>`;
export const snackIcon = itemIcon('taco');
export const chestIcon = itemIcon('ui-chest');
export const gearIcon = itemIcon('ui-gear');
export const homeIcon = itemIcon('ui-home');
export const replayIcon = itemIcon('ui-replay');
export const pauseIcon = itemIcon('ui-pause');
export const flagIcon = itemIcon('ui-flag');
export const medalIcon = itemIcon('ui-medal');
