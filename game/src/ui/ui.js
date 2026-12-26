/** DOM screens: menu, HUD, pause, settings, shop, help and game over. */
import { itemState } from '../core/progression.js';
import { AREAS, LAYERS, PHYSICS, PROPS, RIDES, SHOP, SKY_WORLDS, areaAt } from '../config.js';
import { chestIcon, coinIcon, snackIcon, gearIcon, homeIcon, itemIcon, replayIcon, pauseIcon, flagIcon, medalIcon, checkIcon } from './icons.js';
import { NEW_IDS, VARIANT_HUE, variantFor, variantLabel } from '../core/variants.js';

const CROW = (cls) => `<svg class="mob ${cls}" viewBox="0 0 200 140"><g class="wing back"><path d="M95 70 40 5 52 38 22 22 42 52 12 46 50 72Z"/></g><ellipse cx="108" cy="80" rx="44" ry="28"/><circle cx="146" cy="62" r="21"/><path d="M162 56l34 10-34 10Z" fill="#ffae22"/><path d="M70 80 24 92 36 80 18 74 70 68Z"/><circle cx="152" cy="57" r="6" fill="#fff"/><circle cx="154" cy="58" r="3" fill="#e3263d"/><path d="M142 46l20 8" stroke="#0c0a18" stroke-width="5"/><g class="wing front"><path d="M108 74 66 4 74 40 46 20 62 56 34 46 76 82Z"/></g></svg>`;
const CROW_SCREEN = CROW('one') + CROW('two') + CROW('three') + Array.from({ length: 16 }, (_, i) => `<i class="feather" style="left:${(i * 61.8) % 100}%;animation-delay:${((i * 0.37) % 1.2).toFixed(2)}s;--turn:${(i * 47) % 360}deg"></i>`).join('');
const INK_SCREEN = Array.from({ length: 7 }, (_, i) => `<i class="ink" style="left:${(i * 37.3 + 8) % 90}%;top:${(i * 53.7 + 10) % 72}%;--size:${22 + ((i * 7) % 5) * 5}vmin;animation-delay:${i * 0.05}s"></i>`).join('');

const $ = (sel, root = document) => root.querySelector(sel);
const fmt = (n) => Math.floor(n).toLocaleString('en-US');

export function createUI(actions) {
    const screens = [...document.querySelectorAll('[data-screen]')];
    let current = null;
    let selected = SHOP[0].id;
    let hudCache = {};
    let toastTimer = 0, bannerTimer = 0, lockTimer = 0;
    let lastShop = { coins: null, owned: null };

    for (const [name, icon] of Object.entries({ coin: coinIcon, snack: snackIcon, chest: chestIcon, gear: gearIcon, home: homeIcon, replay: replayIcon, pause: pauseIcon, flag: flagIcon, medal: medalIcon })) {
        document.querySelectorAll(`[data-icon="${name}"]`).forEach((e) => { e.innerHTML = icon; });
    }

    // Height gauge: each world's band is sized by how far you have to climb through it.
    const tops = [LAYERS.sunset, LAYERS.groove, LAYERS.space, LAYERS.ceiling];
    $('#hud-altitude').innerHTML = `${SKY_WORLDS.map((id, i) => `<i class="band ${id}" style="bottom:${(100 * AREAS[id].from) / LAYERS.ceiling}%;height:${(100 * (tops[i] - AREAS[id].from)) / LAYERS.ceiling}%" title="${AREAS[id].name}"></i>`).join('')}<b id="hud-marker"></b>`;

    document.addEventListener('click', (e) => {
        const button = e.target.closest('button[data-action]');
        if (button && !button.disabled) actions[button.dataset.action]?.(button);
    });

    const focusables = () => [...(current ? $(`[data-screen="${current}"]`).querySelectorAll('button:not([disabled]), input') : [])];

    const ui = {
        get screen() { return current; },

        show(name) {
            current = name;
            clearTimeout(lockTimer);
            for (const s of screens) s.hidden = s.dataset.screen !== name;
            $('#hud').hidden = !(name === 'hud' || name === 'pause' || (name === 'settings' && actions.inRun()));
            document.activeElement?.blur?.();
            const panel = $('[data-screen="over"] .panel');
            panel.classList.remove('locked');
            if (name === 'over') {
                // Ignore frantic boost taps that arrive just as the run ends.
                panel.classList.add('locked');
                lockTimer = setTimeout(() => panel.classList.remove('locked'), 550);
            }
        },

        confirm() {
            if ($('[data-screen="over"] .panel.locked') && current === 'over') return;
            $(`[data-screen="${current}"] [data-primary]`)?.click();
        },
        navigate(dir) {
            const list = focusables();
            if (!list.length) return;
            const i = list.indexOf(document.activeElement);
            list[i < 0 ? 0 : (i + dir + list.length) % list.length].focus();
        },

        menu(save) {
            $('#menu-best').textContent = `${fmt(save.best)} m`;
            $('#menu-coins').textContent = fmt(save.coins);
        },

        hud(run, save) {
            const set = (key, value, apply) => { if (hudCache[key] !== value) { hudCache[key] = value; apply(value); } };
            set('distance', Math.floor(run.distance), (v) => { $('#hud-distance').textContent = fmt(v); });
            set('best', Math.max(save.best, Math.floor(run.distance)), (v) => { $('#hud-best').textContent = `BEST ${fmt(v)} m`; });
            set('coins', run.coins, (v) => { $('#hud-coins').textContent = fmt(v); });
            set('snacks', run.snacks, (v) => {
                $('#hud-snack-count').textContent = v;
                $('#hud-snacks').classList.toggle('full', v >= PHYSICS.maxSnacks);
                $('#hud-snacks').classList.toggle('low', v <= 1);
                bump($('#hud-snacks'));
            });
            set('rush', run.rush > 0, (v) => { $('#hud-rush').hidden = !v; });
            const height = Math.max(0, Math.round(run.player.y));
            set('height', height, (v) => {
                $('#hud-marker').style.bottom = `${Math.min(100, (100 * v) / LAYERS.ceiling)}%`;
                $('#hud-marker').textContent = `${fmt(v)} m`;
                $('#hud-altitude').dataset.world = areaAt(v);
            });
        },

        deep(amount) {
            const el = $('#deep');
            el.hidden = amount <= 0;
            el.style.opacity = amount;
        },

        /** What covers the screen: a mobbing crow, octopus ink or the anglerfish's dark. */
        blind(kind) {
            const el = $('#blind');
            const next = kind ? (kind === 'octopus' ? 'ink' : kind === 'anglerfish' ? 'dark' : 'crow') : '';
            if (el.dataset.kind === next) return;
            el.dataset.kind = next;
            el.hidden = !next;
            el.innerHTML = next === 'crow' ? CROW_SCREEN : next === 'ink' ? INK_SCREEN : '';
        },

        hint(text) {
            const el = $('#hint');
            el.textContent = text || '';
            el.hidden = !text;
        },
        toast(text, color = '#fff') {
            const el = $('#toast');
            el.textContent = text;
            el.style.color = color;
            restart(el);
            toastTimer = 1.6;
        },
        banner(title, sub = '', kind = '') {
            const el = $('#banner');
            const words = kind === 'combo' ? title.split(' ').map((w, i) => `<em class="${i % 2 ? 'alt' : ''}">${w}</em>`).join(' ') : title;
            const area = kind === 'world' ? '<small>Welcome to</small>' : '';
            el.innerHTML = `${area}<b>${words}</b><span>${sub}</span>`;
            el.className = kind;
            restart(el);
            bannerTimer = 2.4;
        },
        frost(on) { $('#frost').hidden = !on; },
        popup(text, x, y, kind = '') {
            const el = document.createElement('div');
            el.className = `popup ${kind}`;
            el.textContent = text;
            el.style.left = `${x}px`;
            el.style.top = `${y}px`;
            $('#popups').appendChild(el);
            setTimeout(() => el.remove(), 800);
        },
        clearMessages() {
            toastTimer = bannerTimer = 0;
            $('#toast').hidden = $('#banner').hidden = true;
            $('#popups').innerHTML = '';
            ui.hint('');
            ui.countdown('');
            hudCache = {};
        },
        countdown(text) { $('#countdown').textContent = text; $('#countdown').hidden = !text; },
        tick(dt) {
            if (toastTimer > 0 && (toastTimer -= dt) <= 0) $('#toast').hidden = true;
            if (bannerTimer > 0 && (bannerTimer -= dt) <= 0) $('#banner').hidden = true;
        },

        gameOver({ distance, height, earned, best, isRecord, total, affordable }) {
            $('#over-alert').hidden = !affordable;
            $('#over-distance').textContent = `${fmt(distance)} m`;
            $('#over-best').textContent = `${fmt(best)} m`;
            $('#over-height').textContent = `${fmt(height)} m`;
            $('#over-coins').textContent = `+${fmt(earned)}`;
            $('#over-total').textContent = fmt(total);
            $('#over-record').hidden = !isRecord;
            $('#over-title').textContent = isRecord ? 'New best! Down you went anyway.' : 'The sea caught you.';
        },

        settings(save) {
            const s = save.settings;
            $('#set-music').value = Math.round(s.music * 100);
            $('#set-sfx').value = Math.round(s.sfx * 100);
            for (const [id, on] of [['#set-shake', s.shake], ['#set-hints', s.hints]]) {
                $(id).textContent = on ? 'On' : 'Off';
                $(id).setAttribute('aria-pressed', on);
            }
            $('#set-quality').textContent = s.quality === 'high' ? 'High' : 'Battery saver';
            $('#set-reset').textContent = 'Erase progress';
            $('#set-reset').dataset.armed = '';
        },

        shop(save, { select, fresh = false } = {}) {
            if (select) selected = select;
            else if (fresh) selected = SHOP[0].id;
            const coins = save.coins;
            $('#shop-coins').textContent = fmt(coins);
            // celebrate the change: a pop on the purse when the coins move,
            // and a flash on whichever card was just bought
            const purse = $('.shop-purse');
            if (lastShop.coins !== coins && !fresh) {
                purse.classList.remove('bump'); void purse.offsetWidth; purse.classList.add('bump');
            }
            const justBought = new Set();
            if (!fresh && lastShop.owned) {
                for (const item of SHOP) {
                    if (save.owned.includes(item.id) && !lastShop.owned.has(item.id)) justBought.add(item.id);
                }
            }
            const scroll = $('#shop-list').scrollTop;
            const states = new Map(SHOP.map((item) => [item.id, itemState(save, item.id)]));
            const owned = (st) => ['active', 'owned', 'worn'].includes(st.status);
            const labelFor = (item, st) => {
                if (owned(st)) {
                    if (st.status === 'worn') return 'TAKE OFF';
                    if (st.status === 'owned' && item.kind === 'catch') return 'CATCH IN SKY';
                    if (st.status === 'owned') return 'WEAR';
                    return '✓ OWNED';
                }
                return `${coinIcon}${fmt(st.price)}`;
            };
            // Locked items sit inside a frosted ice block with a big coin price underneath;
            // owned items are flat teal tiles with a cyan checkmark.
            $('#shop-list').innerHTML = SHOP.map((item) => {
                const st = states.get(item.id);
                const v = variantFor(save, item.id);
                const tile = owned(st) ? ' owned' : '';
                const aria = st.status === 'available' ? `Buy ${item.name} for ${fmt(st.price)}` : owned(st) ? `${labelFor(item, st)} ${item.name}` : `Locked: ${item.name} — ${fmt(st.price)} sand dollars`;
                const button = owned(st)
                    ? `<button class="price-label owned" data-action="buy" data-id="${item.id}" aria-label="${aria}">${checkIcon}<span class="lbl">${labelFor(item, st)}</span></button>`
                    : `<button class="price-label ${st.status}" data-action="buy" data-id="${item.id}" aria-label="${aria}" ${st.status === 'locked' ? 'disabled' : ''}>${coinIcon}<span>${fmt(st.price)}</span></button>`;
                const freshClass = justBought.has(item.id) ? ' fresh' : '';
                return `<article class="card ${st.status} ${item.kind}${tile}${freshClass} ${item.id === selected ? 'selected' : ''}" data-item="${item.id}">
                    <button class="preview" data-action="select" data-id="${item.id}" aria-label="Preview ${item.name}">${itemIcon(item.id, v)}</button>
                    ${button}
                </article>`;
            }).join('');
            $('#shop-list').scrollTop = fresh ? 0 : scroll;
            lastShop = { coins, owned: new Set(save.owned) };
            const item = SHOP.find((i) => i.id === selected);
            $('#shop-preview-name').textContent = item.name;
            $('#shop-preview-desc').textContent = item.desc;
            const picker = $('#shop-variants');
            if (NEW_IDS.includes(item.id)) {
                const v = variantFor(save, item.id);
                picker.hidden = false;
                picker.innerHTML = VARIANT_HUE.map((deg, i) => `<button data-action="variant" data-id="${item.id}" data-v="${i}" class="${i === v ? 'sel' : ''}" aria-label="Variant ${variantLabel(i)}" title="${variantLabel(i)}"><img src="assets/thumbs/${item.id}.png" alt="" draggable="false" style="filter:hue-rotate(${deg}deg)"></button>`).join('');
            } else {
                picker.hidden = true;
                picker.innerHTML = '';
            }
            return selected;
        }
    };
    return ui;
}

function restart(el) {
    el.hidden = false;
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
}
function bump(el) {
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
}
