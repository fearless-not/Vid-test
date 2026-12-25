/** DOM screens: menu, HUD, pause, settings, shop, help and game over. */
import { itemState } from '../core/progression.js';
import { AREAS, COMBO_WINDOW, LADDER, LAYERS, PHYSICS, PROPS, RIDES, SHOP, SKY_WORLDS, areaAt } from '../config.js';
import { chestIcon, coinIcon, snackIcon, gearIcon, homeIcon, itemIcon, replayIcon, pauseIcon, flagIcon, medalIcon } from './icons.js';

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
            const steps = run.ladder.length;
            set('ladder', steps, (v) => {
                const el = $('#hud-ladder');
                el.hidden = v < 2;
                if (v < 2) return;
                const next = LADDER.find((t) => t.steps > v);
                el.dataset.tier = Math.min(v, 6);
                $('#ladder-count').textContent = `×${v}`;
                $('#ladder-pips').innerHTML = [1, 2, 3, 4, 5, 6].map((n) => `<i class="${n <= v ? 'on' : ''}"></i>`).join('');
                $('#ladder-next').textContent = next ? `${next.steps - v} more: ${next.name}` : 'MEGA! Keep it going';
                bump(el);
            });
            if (steps >= 2) $('#ladder-time').style.width = `${(100 * run.ladderTimer) / COMBO_WINDOW}%`;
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
            $('#shop-coins').textContent = fmt(save.coins);
            const scroll = $('#shop-list').scrollTop;
            const states = new Map(SHOP.map((item) => [item.id, itemState(save, item.id)]));
            const labelFor = (item) => {
                const st = states.get(item.id);
                return { worn: 'TAKE OFF', owned: 'WEAR', active: '✓ OWNED', available: `${coinIcon}${fmt(st.price)}`, locked: `${coinIcon}${fmt(st.price)}` }[st.status];
            };
            const buyButton = (item, cls) => {
                const st = states.get(item.id);
                const aria = st.status === 'available' || st.status === 'locked' ? `Buy ${item.name} for ${st.price}` : `${labelFor(item)} ${item.name}`;
                return `<button class="${cls}" data-action="buy" data-id="${item.id}" aria-label="${aria}" ${['locked', 'active'].includes(st.status) ? 'disabled' : ''}>${labelFor(item)}</button>`;
            };
            // Every item sits in its own block of ice, with its price (or what you can do with it) underneath.
            $('#shop-list').innerHTML = SHOP.map((item) => `<article class="card ${states.get(item.id).status} ${item.kind} ${item.id === selected ? 'selected' : ''}" data-item="${item.id}">
                    <button class="preview" data-action="select" data-id="${item.id}" aria-label="Preview ${item.name}">${itemIcon(item.id)}</button>
                    ${buyButton(item, 'buy')}
                </article>`).join('');
            $('#shop-list').scrollTop = fresh ? 0 : scroll;
            const item = SHOP.find((i) => i.id === selected);
            $('#shop-preview-name').textContent = item.name;
            $('#shop-preview-desc').textContent = item.desc;
            const bar = (name, value, max) => `<span>${name}<i><em style="width:${Math.round(Math.max(0.12, Math.min(1, value / max)) * 100)}%"></em></i></span>`;
            const prop = PROPS[item.id], ride = RIDES[item.id];
            $('#shop-preview-stats').innerHTML = item.kind === 'bounce' ? bar('Lift', prop.up - 14, 18) + bar('Push', prop.push, 18)
                : item.kind === 'ride' ? bar('Speed', ride.speed, 2.6) + bar('Time', ride.seconds, 6) + bar('Climb', ride.climb, 17) : '';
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
