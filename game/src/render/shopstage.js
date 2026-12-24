/**
 * The shop's underwater showcase beside the ice cubes: each thing shows what it
 * does. Bouncers are bounced on, rides are ridden, outfits are modelled.
 * Drag across Narly to turn him.
 */
export function createShopStage(app, assets, particles, canvas) {
    let spin = 0, drag = null, on = false, shown = false;

    canvas.addEventListener('pointerdown', (e) => { if (on) drag = e.clientX; });
    window.addEventListener('pointermove', (e) => { if (drag !== null) { spin += (e.clientX - drag) * 0.8; drag = e.clientX; } });
    window.addEventListener('pointerup', () => { drag = null; });
    window.addEventListener('pointercancel', () => { drag = null; });

    return {
        turn(deg) { spin = deg; },
        update(dt, time, { on: active, x, y, item, preview, creature }) {
            on = active;
            if (!active) {
                if (shown && creature) creature.root.setEulerAngles(0, 0, 0);
                shown = false;
                return;
            }
            shown = true;
            const turn = Math.sin(time * 0.7) * 24 + spin;
            const hero = creature.root;
            // bubbles drifting up past him
            if (Math.random() < dt * 7) particles.emit({ x: x + (Math.random() - 0.5) * 4, y: y - 3 + Math.random() * 2, z: 0.5, vy: 1.5 + Math.random() * 2, size: 0.15 + Math.random() * 0.3, life: 3, color: '#d8fbff', alpha: 0.8, shape: 'ring' });
            particles.quad(x, y, -1.5, 8, '#5fe0e8', 0.22, 'glow');

            if (!item || item.kind === 'wear') {            // Narly models it
                hero.setPosition(x, y + Math.sin(time * 2) * 0.18, 0);
                hero.setLocalScale(1.4, 1.4, 1.4);
                hero.setEulerAngles(0, turn, Math.sin(time * 1.3) * 5);
                if (preview) preview.enabled = false;
                return;
            }
            if (!preview) return;
            preview.enabled = true;
            if (item.kind === 'ride') {                     // take it for a spin
                const hum = Math.sin(time * 9) * 0.05;
                const under = item.id === 'present' ? -1.4 : 1.15;
                preview.setLocalScale(1, 1, 1);
                preview.setPosition(x, y - 0.7 + hum, 0);
                preview.setEulerAngles(0, turn, Math.sin(time * 1.6) * 5);
                hero.setPosition(x, y - 0.7 + under + hum, 0.3);
                hero.setLocalScale(0.85, 0.85, 0.85);
                hero.setEulerAngles(0, turn * 0.5, Math.sin(time * 1.6) * 5);
                if (Math.random() < dt * 20) particles.emit({ x: x - 2.2, y: y - 1.2 + Math.random(), z: -0.5, vx: -5, size: 0.2, life: 0.6, color: '#d8fbff', shape: 'ring' });
                return;
            }
            // a bouncer: Narly drops onto it again and again to show the spring
            const cycle = (time % 1.7) / 1.7;
            const height = Math.sin(cycle * Math.PI) * 1.5;
            const squash = cycle < 0.14 ? Math.sin((cycle / 0.14) * Math.PI) * 0.3 : 0;
            preview.setPosition(x, y - 1.9 - squash * 0.6, 0);
            preview.setLocalScale(1.25 * (1 + squash), 1.25 * (1 - squash), 1.25);
            preview.setEulerAngles(0, turn, 0);
            hero.setPosition(x - 0.25, y - 0.1 + height - squash * 0.9, 0);
            hero.setLocalScale(0.8, 0.8, 0.8);
            hero.setEulerAngles(0, 0, Math.cos(cycle * Math.PI) * 14);
            if (cycle < dt / 1.7 + 0.001) particles.burst(x, y - 1.1, { colors: ['#ffffff', '#ffe14d', '#7ee8ff'], shape: 'star', n: 10, speed: 5, size: 0.3, life: 0.5, g: 6 });
        }
    };
}
