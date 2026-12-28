/** Flat painted skies, streak clouds, the sea and the silhouettes behind it all, cross-fading between worlds. */
import * as pc from '../../vendor/playcanvas.min.mjs';
import { SILHOUETTES, farBird } from './scenery.js';
import { color, linear, mixHex, rgb } from './geometry.js';
import { streakTextures } from './paint.js';
import { createWater } from './water.js';

/**
 * Sky top and horizon, sea (shallow, deep, foam), lights and streak tint for each world.
 * The skies are flat, saturated colour, as in the reference.
 */
export const LOOKS = {
    harbour: { sky: ['#1399d8', '#2fd8e8'], sea: ['#12879f', '#07374c', '#d9fbff'], sun: '#fff4dc', rim: '#e6f2ff', streak: '#cdf4fc', shadow: '#0a86ac' },
    sunset:  { sky: ['#c83ee0', '#fb6ff8'], sea: ['#7a3fb8', '#27134f', '#ffd6fb'], sun: '#ffe2c0', rim: '#ff8ae6', streak: '#ffa9e8', shadow: '#a332c4' },
    groove:  { sky: ['#4a2ed8', '#8a4cf0'], sea: ['#4a2ea8', '#160d4a', '#e6c8ff'], sun: '#ffd0f4', rim: '#35e6ff', streak: '#b28bff', shadow: '#3a1c9c' },
    space:   { sky: ['#050733', '#231854'], sea: ['#33248a', '#0b0730', '#cbbdff'], sun: '#dfe6ff', rim: '#8f7cff', streak: '#4c46a8', shadow: '#05061c' },
    under:   { sky: ['#0c4b6e', '#05101f'], sea: ['#155e7d', '#020a18', '#a8e8ee'], sun: '#a8f4ea', rim: '#2f9fd8', streak: '#2f86a0', shadow: '#050f22' }
};
// Bounce light is kept close to neutral, so yellows and golds do not turn green over a cyan sky.
const reflections = (look) => ({ up: mixHex(look.sky[0], '#ffffff', 0.4), side: mixHex(look.sky[1], '#ffffff', 0.82), down: mixHex(look.sea[0], '#ffe6bd', 0.6) });

export function createEnvironment(app, assets, camera, particles) {
    const device = app.graphicsDevice;

    // Sky: a vertex-coloured backdrop that follows the camera.
    const skyMesh = new pc.Mesh(device);
    const skyColors = new Uint8Array(16);
    skyMesh.setPositions([-0.5, 0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, -0.5, 0]);
    skyMesh.setNormals([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]);
    skyMesh.setColors32(skyColors);
    skyMesh.setIndices([0, 2, 1, 1, 2, 3]);
    skyMesh.update();
    const sky = assets.entity(skyMesh, assets.vertexMaterial({ lit: false, fog: false }));

    const water = createWater(app, assets);

    /** A flat, fog-free material in one colour, for streaks and silhouettes. */
    function tone(opacity, map = null) {
        const m = new pc.StandardMaterial();
        m.useFog = m.useLighting = m.useSkybox = m.useTonemap = false;
        m.diffuse = new pc.Color(0, 0, 0);
        m.emissive = new pc.Color(1, 1, 1);
        m.cull = pc.CULLFACE_NONE;
        m.opacity = opacity;
        if (map) { m.opacityMap = map; m.opacityMapChannel = 'a'; }
        if (map || opacity < 1) { m.blendType = pc.BLEND_NORMAL; m.depthWrite = false; }
        m.update();
        return m;
    }

    const quad = new pc.Mesh(device);
    quad.setPositions([-0.5, -0.5, 0, 0.5, -0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 0]);
    quad.setNormals([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]);
    quad.setUvs(0, [0, 1, 1, 1, 0, 0, 1, 0]);
    quad.setIndices([0, 1, 2, 2, 1, 3]);
    quad.update();
    quad.incRefCount();
    const streakMats = streakTextures(device).map((t) => tone(0.85, t));
    const streaks = Array.from({ length: 9 }, (_, i) => ({
        entity: assets.entity(quad, streakMats[i % streakMats.length]),
        u: (i * 0.618 + 0.11) % 1, v: (i * 0.377 + 0.2) % 1, len: 15 + (i % 4) * 8, tall: 2.6 + (i % 3) * 1.4, z: -22 - (i % 5) * 3, flip: i % 2 ? -1 : 1
    }));

    // Far flyers, dim underwater silhouettes (two distances) and the results screen.
    const birdMat = tone(0.4);
    const birds = Array.from({ length: 4 }, (_, i) => ({ entity: assets.model('sky:bird', farBird, birdMat), u: (i * 0.618) % 1, v: (i * 0.29 + 0.25) % 1, z: -18 - i * 4, speed: 1 + (i % 3) * 0.6 }));
    const nearMat = tone(1), farMat = tone(1);
    const reef = Array.from({ length: 8 }, (_, i) => {
        const far = i % 2 === 1;
        return { entity: assets.model(`sky:reef${i % SILHOUETTES.length}`, SILHOUETTES[i % SILHOUETTES.length], far ? farMat : nearMat), u: (i * 0.618 + 0.05) % 1, z: far ? -17 : -8, size: (far ? 1.25 : 0.85) * (0.8 + ((i * 7) % 5) / 10) };
    });

    // Results screen: a sheet of pale painted water with soft wavy bands.
    const sheet = document.createElement('canvas');
    sheet.width = 1024; sheet.height = 576;
    {
        const g = sheet.getContext('2d');
        // bright, open cyan sky with soft swirling white bands
        const wash = g.createLinearGradient(0, 0, 0, 576);
        wash.addColorStop(0, '#62e0f7'); wash.addColorStop(0.42, '#31c6e4'); wash.addColorStop(1, '#14a3c6');
        g.fillStyle = wash; g.fillRect(0, 0, 1024, 576);
        for (let i = 0; i < 7; i++) {
            const y = 40 + i * 42, amp = 12 + (i % 3) * 10;
            g.fillStyle = `rgba(255,255,255,${0.06 + i * 0.016})`;
            g.beginPath();
            g.moveTo(0, y);
            for (let x = 0; x <= 1024; x += 32) g.lineTo(x, y + Math.sin(x * 0.0055 + i * 1.7) * amp);
            g.lineTo(1024, y + 66); g.lineTo(0, y + 66); g.closePath(); g.fill();
        }
        // scattered white motes
        for (let i = 0; i < 22; i++) {
            const x = (i * 431.7) % 1024, y = (i * 173.3) % 430 + 10;
            g.fillStyle = `rgba(255,255,255,${0.35 + (i % 4) * 0.14})`;
            g.beginPath(); g.arc(x, y, 3 + (i % 3) * 2.2, 0, Math.PI * 2); g.fill();
        }
        // dark teal rollers at the bottom, with crisp white scalloped crests
        const rows = [
            { y0: 368, amp: 13, fill: '#22b2d3', crest: null },
            { y0: 418, amp: 16, fill: '#0d7595', crest: 'rgba(235,253,255,0.42)' },
            { y0: 472, amp: 14, fill: '#07374c', crest: 'rgba(235,253,255,0.68)' }
        ];
        for (const row of rows) {
            g.fillStyle = row.fill;
            g.beginPath();
            g.moveTo(0, row.y0);
            for (let x = 0; x <= 1024; x += 16) g.lineTo(x, row.y0 + Math.sin(x * 0.0075 + row.y0) * row.amp);
            g.lineTo(1024, 576); g.lineTo(0, 576); g.closePath(); g.fill();
            if (row.crest) {
                g.strokeStyle = row.crest; g.lineWidth = 4.5; g.lineCap = 'round'; g.beginPath();
                for (let x = 0; x <= 1024; x += 16) { const y = row.y0 + Math.sin(x * 0.0075 + row.y0) * row.amp; x === 0 ? g.moveTo(x, y) : g.lineTo(x, y); }
                g.stroke();
            }
        }
    }
    const sheetTexture = new pc.Texture(device, { width: 1024, height: 576, format: pc.PIXELFORMAT_RGBA8, mipmaps: true, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE });
    sheetTexture.setSource(sheet);
    const sheetMat = new pc.StandardMaterial();
    sheetMat.useFog = sheetMat.useLighting = sheetMat.useSkybox = sheetMat.useTonemap = false;
    sheetMat.diffuse = new pc.Color(0, 0, 0);
    sheetMat.emissive = new pc.Color(1, 1, 1);
    sheetMat.emissiveMap = sheetTexture;
    sheetMat.cull = pc.CULLFACE_NONE;
    sheetMat.update();
    const sheetEntity = assets.entity(quad, sheetMat);
    sheetEntity.enabled = false;

    // Lights: a warm key light and a coloured rim light from behind.
    const sunLight = new pc.Entity('sun');
    sunLight.addComponent('light', { type: 'directional', intensity: 1.25, castShadows: true, shadowDistance: 80, shadowResolution: 1024, shadowType: pc.SHADOW_PCF5_32F, shadowBias: 0.3, normalOffsetBias: 0.08, shadowIntensity: 0.75 });
    sunLight.setEulerAngles(42, -28, 0);
    app.root.addChild(sunLight);
    const rimLight = new pc.Entity('rim');
    rimLight.addComponent('light', { type: 'directional', intensity: 1.2 });
    rimLight.setEulerAngles(38, -152, 0);
    app.root.addChild(rimLight);
    app.scene.fog.type = pc.FOG_LINEAR;

    const stars = Array.from({ length: 90 }, (_, i) => ({ u: (i * 0.61803) % 1, v: (i * 0.31831 + 0.07 * Math.sin(i)) % 1, s: 0.1 + ((i * 7) % 10) / 45, p: i }));

    let envId = 'harbour';
    let near = [];
    const current = structuredClone(LOOKS.harbour);
    const halfWidth = (view, z) => (view.width / 2) * ((view.dist - z) / view.dist);
    const halfHeight = (view, z) => (view.height / 2) * ((view.dist - z) / view.dist);
    const wrap = (n, size) => ((n % size) + size) % size - size / 2;

    function arrive(id) {
        envId = id;
        assets.reflect(`world:${id}`, reflections(LOOKS[id]));
    }

    return {
        get id() { return envId; },
        /** What is drawn behind the play field right now (used by tests). */
        get decor() {
            return [...streaks.map(() => 'streak'), ...(envId === 'under' ? reef.map(() => 'reef') : birds.map(() => 'bird'))].map((name) => ({ name, grow: 1 }));
        },
        set(id) { if (id !== envId) arrive(id); },
        reset(id) { arrive(id); Object.assign(current, structuredClone(LOOKS[id])); },
        setShadows(on) { sunLight.light.castShadows = on; },
        /** Things close to the water, so it can reflect them. */
        reflect(list) { near = list; },
        splash(x, strength) { water.ripple(x, strength); },
        /** The painted water of the results screen, filling the view; pass null to take it away. */
        backdrop(view) {
            sheetEntity.enabled = view !== null;
            if (view === null) return;
            const k = (view.dist + 3) / view.dist;
            sheetEntity.setPosition(view.x, view.y, -3);
            sheetEntity.setLocalScale(view.width * k * 1.02, view.height * k * 1.02, 1);
        },
        update(dt, time, view) {
            const target = LOOKS[envId];
            const t = 1 - Math.exp(-2.2 * dt);
            for (const key of Object.keys(target)) {
                const step = (a, b) => (close(a, b) ? b : mixHex(a, b, t));
                current[key] = Array.isArray(target[key]) ? target[key].map((c, i) => step(current[key][i], c)) : step(current[key], target[key]);
            }

            const back = 45;
            const k = (view.dist + back) / view.dist;
            sky.setPosition(view.x, view.y, -back);
            sky.setLocalScale(view.width * k * 1.3, view.height * k * 1.15, 1);
            current.sky.forEach((hex, r) => { const c = linear(hex); skyColors.set([c[0], c[1], c[2], 255, c[0], c[1], c[2], 255], r * 8); });
            skyMesh.setColors32(skyColors);
            skyMesh.update(pc.PRIMITIVE_TRIANGLES, false);

            water.update(dt, time, view, current, near);

            rimLight.light.color = color(current.rim);
            sunLight.light.color = color(current.sun);
            app.scene.skyboxIntensity = envId === 'space' ? 0.7 : 0.85;
            app.scene.fog.color = color(current.sky[1]);
            app.scene.fog.start = view.dist + 10;
            app.scene.fog.end = view.dist + 80;

            // Streaks slide past more slowly than the world, which gives a sense of depth and speed.
            const tint = color(current.streak);
            for (const m of streakMats) { if (!m.emissive.equals(tint)) { m.emissive.copy(tint); m.update(); } }
            for (const s of streaks) {
                const hw = halfWidth(view, s.z) + s.len / 2, hh = halfHeight(view, s.z) + s.tall;
                s.entity.setPosition(view.x + wrap(s.u * hw * 2 - view.x * 0.4 - time * 0.6, hw * 2), view.y + wrap(s.v * hh * 2 - view.y * 0.3, hh * 2), s.z);
                s.entity.setLocalScale(s.len * s.flip, s.tall, 1);
                s.entity.enabled = envId !== 'under';      // no cloud wisps below the waves
            }

            const under = envId === 'under';
            const shadow = color(current.shadow);
            for (const [m, amount] of [[birdMat, 1], [nearMat, 0], [farMat, 0.45]]) {
                const c = amount === 1 ? shadow : color(mixHex(current.shadow, current.sky[0], amount));
                if (!m.emissive.equals(c)) { m.emissive.copy(c); m.update(); }
            }
            for (const d of birds) {
                d.entity.enabled = !under && envId !== 'space';
                const hw = halfWidth(view, d.z) + 4, hh = halfHeight(view, d.z);
                d.entity.setPosition(view.x + wrap(d.u * hw * 2 - view.x * 0.55 + time * d.speed, hw * 2), view.y + wrap(d.v * hh * 2 - view.y * 0.4, hh * 1.8), d.z);
                d.entity.setLocalScale(1, 1 + Math.sin(time * 7 + d.u * 9) * 0.7, 1);
            }
            for (const d of reef) {
                d.entity.enabled = under;
                if (!under) continue;
                const hw = halfWidth(view, d.z) + 8;
                d.entity.setPosition(view.x + wrap(d.u * hw * 2.2 - view.x * (d.z < -10 ? 0.35 : 0.6), hw * 2.2), view.y - halfHeight(view, d.z) * 1.02, d.z);
                d.entity.setLocalScale(d.size, d.size, 1);
            }

            if (envId === 'space' || envId === 'groove') {
                const z = -42, w = halfWidth(view, z) * 2, h = halfHeight(view, z) * 2;
                for (const s of stars) {
                    particles.quad(view.x + wrap(s.u * w - view.x * 0.15, w), view.y + (s.v - 0.45) * h, z, s.s * (s.p % 9 ? 1 : 3) * (1 + 0.4 * Math.sin(time * 3 + s.p)), '#ffffff', envId === 'space' ? 0.9 : 0.5, s.p % 9 ? 'circle' : 'star');
                }
            }
            if (under && Math.random() < dt * 9) {
                particles.emit({ x: view.x + (Math.random() - 0.5) * view.width, y: view.y - 8 + Math.random() * 10, z: -1 - Math.random() * 3, vy: 2 + Math.random() * 3, size: 0.2 + Math.random() * 0.4, life: 4, color: '#c8f8ff', alpha: 0.6, shape: 'ring' });
            }
        }
    };
}

function close(a, b) {
    const x = rgb(a), y = rgb(b);
    return Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) + Math.abs(x[2] - y[2]) < 24;
}
