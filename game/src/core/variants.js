/**
 * Three variants for each of the 25 new items. Each variant re-colours the
 * procedural model by rotating the hue of every saturated colour (whites and
 * greys stay put), so variant B or C reads as a genuinely different item
 * rather than a copy. The saved variant is what the shop sells and the world
 * and outfits actually render.
 */

/** The 25 freshly added items — three variants each. */
export const NEW_IDS = [
    // bounce props
    'donut', 'gnome', 'icecream', 'cactus', 'umbrella', 'flamingo', 'pirateflag', 'robot', 'whale', 'meteor', 'crab',
    // rides
    'kayak', 'skateboard', 'witchbroom', 'blimp', 'teacup', 'parasail', 'kite',
    // wearables
    'cowboyhat', 'headphones', 'headscarf', 'tuxedo', 'partyhorn',
    // approved-pick items (never edit the picks — only re-colour them here)
    'ghost', 'comet'
];

/** Hue shift in degrees for each variant index (0 = base). */
export const VARIANT_HUE = [0, 65, 190];

export const VARIANT_COUNT = VARIANT_HUE.length;

export const variantLabel = (i) => ['Classic', 'Pop', 'Neon'][i] || 'Classic';

export const variantFilter = (i) => `hue-rotate(${VARIANT_HUE[i]}deg)`;

const hexPattern = /^#[0-9a-fA-F]{6}$/;

function toHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const l = (max + min) / 2;
    const d = max - min;
    if (!d) return [0, 0, l];
    const s = d / (1 - Math.abs(2 * l - 1));
    let h;
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
    return [h, s, l];
}

function toHex(h, s, l) {
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let rb, gb, bb;
    if (h < 60) [rb, gb, bb] = [c, x, 0];
    else if (h < 120) [rb, gb, bb] = [x, c, 0];
    else if (h < 180) [rb, gb, bb] = [0, c, x];
    else if (h < 240) [rb, gb, bb] = [0, x, c];
    else if (h < 300) [rb, gb, bb] = [x, 0, c];
    else [rb, gb, bb] = [c, 0, x];
    return `#${[rb, gb, bb].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('')}`;
}

/** Re-colour a hex, keeping saturation and lightness so the item keeps its shading. */
function shiftKeepL(hex, degrees) {
    if (!hexPattern.test(hex) || !degrees) return hex;
    const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    const [h, s, l] = toHsl(r, g, b);
    if (s < 0.22) return hex;          // neutrals stay neutral
    return toHex((h + degrees) % 360, s, l);
}

/** Apply the variant's hue shift to every colour the builder passes to the mesh. */
export function variantify(builder, index) {
    const degrees = VARIANT_HUE[index] ?? 0;
    if (!degrees) return builder;
    return (b) => {
        const map = (a) => {
            if (typeof a === 'string' && hexPattern.test(a)) return shiftKeepL(a, degrees);
            if (typeof a === 'function') return (...args) => map(a(...args));
            if (Array.isArray(a)) return a.map(map);
            return a;
        };
        const remap = new Proxy(b, {
            get(target, prop) {
                const v = Reflect.get(target, prop);
                if (typeof v !== 'function') return v;
                return (...args) => v.apply(target, args.map(map));
            }
        });
        builder(remap);
    };
}

/** The index the shop/world should show for an item today (0 for new items). */
export const variantFor = (save, id) => {
    const v = Number.isInteger(save?.variants?.[id]) ? save.variants[id] : 0;
    return v >= 0 && v < VARIANT_COUNT ? v : 0;
};

/** Only the new 25 items get the variant picker — old ones keep their colour. */
export const variantAllowed = (id) => NEW_IDS.includes(id);

/** Set (or keep) the saved variant for an item; returns the applied variant. */
export function saveVariant(save, id, index) {
    if (!variantAllowed(id)) return 0;
    const v = Number.isInteger(index) && index >= 0 && index < VARIANT_COUNT ? index : 0;
    save.variants[id] = v;
    return v;
}
