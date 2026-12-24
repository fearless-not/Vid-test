/** One dynamic billboard mesh for all particles, glows and trails (a single draw call). */
import * as pc from '../../vendor/playcanvas.min.mjs';
import { linear } from './geometry.js';

const SHAPES = { glow: 0, circle: 1, star: 2, heart: 3, ring: 4, square: 5 };
const MAX = 900;

function makeAtlas(device) {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size * 6; canvas.height = size;
    const g = canvas.getContext('2d');
    g.fillStyle = g.strokeStyle = '#fff';
    const at = (i) => [i * size + size / 2, size / 2];
    let [x, y] = at(0);
    const grad = g.createRadialGradient(x, y, 0, x, y, size / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.45)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, size, size);
    g.fillStyle = '#fff';
    [x, y] = at(1); g.beginPath(); g.arc(x, y, 27, 0, 7); g.fill();
    [x, y] = at(2); g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 12 : 30; g.lineTo(x + Math.cos(a) * r, y + 2 + Math.sin(a) * r); }
    g.fill();
    [x, y] = at(3); g.beginPath(); g.moveTo(x, y + 26);
    g.bezierCurveTo(x - 42, y - 4, x - 20, y - 36, x, y - 13);
    g.bezierCurveTo(x + 20, y - 36, x + 42, y - 4, x, y + 26); g.fill();
    [x, y] = at(4); g.lineWidth = 7; g.beginPath(); g.arc(x, y, 25, 0, 7); g.stroke();
    g.beginPath(); g.arc(x - 8, y - 9, 6, 0, 7); g.fill();
    [x, y] = at(5); g.fillRect(x - 20, y - 12, 40, 24);
    const tex = new pc.Texture(device, { width: canvas.width, height: size, mipmaps: true, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE });
    tex.setSource(canvas);
    return tex;
}

export function createParticles(app) {
    const device = app.graphicsDevice;
    const atlas = makeAtlas(device);
    const material = new pc.StandardMaterial();
    material.useLighting = false;
    material.useFog = false;
    material.useSkybox = false;
    material.diffuse = new pc.Color(0, 0, 0);
    material.emissive = new pc.Color(1, 1, 1);
    material.emissiveVertexColor = true;
    material.opacityMap = atlas;
    material.opacityMapChannel = 'a';
    material.opacityVertexColor = true;
    material.opacityVertexColorChannel = 'a';
    material.blendType = pc.BLEND_NORMAL;
    material.depthWrite = false;
    material.cull = pc.CULLFACE_NONE;
    material.update();

    const positions = new Float32Array(MAX * 12);
    const uvs = new Float32Array(MAX * 8);
    const colors = new Uint8Array(MAX * 16);
    const indices = new Uint16Array(MAX * 6);
    for (let i = 0; i < MAX; i++) indices.set([0, 1, 2, 0, 2, 3].map((v) => v + i * 4), i * 6);

    const mesh = new pc.Mesh(device);
    mesh.clear(true, false, MAX * 4, MAX * 6);
    mesh.setPositions(positions); mesh.setUvs(0, uvs); mesh.setColors32(colors); mesh.setIndices(indices);
    mesh.update();
    const entity = new pc.Entity('particles');
    const mi = new pc.MeshInstance(mesh, material, entity);
    mi.cull = false;
    entity.addComponent('render', { meshInstances: [mi], castShadows: false, receiveShadows: false });
    app.root.addChild(entity);

    const live = [];
    let count = 0;

    function quad(x, y, z, size, hex, alpha, shape, angle = 0) {
        if (count >= MAX || alpha <= 0.01) return;
        const i = count++;
        const h = size / 2, c = Math.cos(angle) * h, s = Math.sin(angle) * h;
        const corners = [-c + s, -s - c, c + s, s - c, c - s, s + c, -c - s, -s + c];
        const col = linear(hex), a = Math.round(Math.min(1, alpha) * 255);
        const u0 = SHAPES[shape] / 6, u1 = u0 + 1 / 6;
        const uv = [u0, 0, u1, 0, u1, 1, u0, 1];
        for (let v = 0; v < 4; v++) {
            positions[i * 12 + v * 3] = x + corners[v * 2];
            positions[i * 12 + v * 3 + 1] = y + corners[v * 2 + 1];
            positions[i * 12 + v * 3 + 2] = z;
            uvs[i * 8 + v * 2] = uv[v * 2];
            uvs[i * 8 + v * 2 + 1] = uv[v * 2 + 1];
            colors.set([col[0], col[1], col[2], a], i * 16 + v * 4);
        }
    }

    return {
        /** Immediate-mode sprite for this frame only (halos, stars). Call between begin() and end(). */
        quad,
        emit(p) {
            if (live.length >= 600) live.shift();
            live.push({ x: 0, y: 0, z: 0.5, vx: 0, vy: 0, g: 0, size: 0.4, grow: 0, life: 0.6, color: '#ffffff', alpha: 1, shape: 'circle', spin: 0, angle: 0, ...p, age: 0 });
        },
        burst(x, y, { colors: list, shape = 'circle', n = 12, speed = 7, size = 0.45, life = 0.7, g = 8 }) {
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2 + Math.random() * 0.5, v = speed * (0.4 + Math.random() * 0.6);
                this.emit({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g, size: size * (0.6 + Math.random() * 0.8), life: life * (0.6 + Math.random() * 0.6), color: list[i % list.length], shape, spin: (Math.random() - 0.5) * 8 });
            }
        },
        clear() { live.length = 0; },
        get size() { return live.length; },
        begin(dt) {
            count = 0;
            let n = 0;
            for (const p of live) {
                p.age += dt;
                if (p.age >= p.life) continue;
                p.vy -= p.g * dt;
                p.vx *= Math.exp(-1.5 * dt);
                p.x += p.vx * dt; p.y += p.vy * dt; p.angle += p.spin * dt;
                p.size += p.grow * dt;
                live[n++] = p;
            }
            live.length = n;
        },
        end() {
            for (const p of live) quad(p.x, p.y, p.z, p.size, p.color, p.alpha * Math.min(1, (1 - p.age / p.life) * 2), p.shape, p.angle);
            positions.fill(0, count * 12);
            mesh.setPositions(positions); mesh.setUvs(0, uvs); mesh.setColors32(colors);
            mesh.setIndices(indices, count * 6);
            mesh.update(pc.PRIMITIVE_TRIANGLES, false);
        }
    };
}
