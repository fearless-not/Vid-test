/** Shared materials, studio reflections and a mesh cache, plus helpers for creating entities. */
import * as pc from '../../vendor/playcanvas.min.mjs';
import { Builder } from './geometry.js';

/**
 * A small painted copy of the surroundings for glossy surfaces to reflect:
 * the sky above, the sea or ground colour below and one bright softbox.
 */
function buildAtlas(app, { up, side, down }) {
    const size = 64;
    const face = (i) => {
        const c = document.createElement('canvas');
        c.width = c.height = size;
        const g = c.getContext('2d');
        const grad = g.createLinearGradient(0, 0, 0, size);
        const stops = i === 2 ? ['#ffffff', up, up] : i === 3 ? [down, down, down] : [up, side, down];
        grad.addColorStop(0, stops[0]); grad.addColorStop(0.55, stops[1]); grad.addColorStop(0.72, stops[2]);
        g.fillStyle = grad;
        g.fillRect(0, 0, size, size);
        if (i === 4 || i === 0) {   // soft box for a crisp highlight
            const r = g.createRadialGradient(size * 0.68, size * 0.24, 1, size * 0.68, size * 0.24, size * 0.26);
            r.addColorStop(0, '#ffffff'); r.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = r;
            g.fillRect(0, 0, size, size);
        }
        return c;
    };
    const cube = new pc.Texture(app.graphicsDevice, { cubemap: true, width: size, height: size, format: pc.PIXELFORMAT_RGBA8, mipmaps: true });
    cube.setSource([0, 1, 2, 3, 4, 5].map(face));
    const source = pc.EnvLighting.generateLightingSource(cube);
    const atlas = pc.EnvLighting.generateAtlas(source);
    source.destroy();
    cube.destroy();
    return atlas;
}

export const STUDIO_LIGHT = { up: '#8fd8ff', side: '#e8fbff', down: '#1b5f7a' };

export function createAssets(app) {
    const device = app.graphicsDevice;
    const cache = new Map();
    const atlases = new Map();
    /** Make everything glossy reflect these surroundings (built once per key). */
    function reflect(key, colours) {
        if (!atlases.has(key)) atlases.set(key, buildAtlas(app, colours));
        app.scene.envAtlas = atlases.get(key);
    }
    reflect('studio', STUDIO_LIGHT);

    function vertexMaterial({ lit = true, glow = 0.05, gloss = 0.7, specular = 0.22, metal = false, opacity = 1, additive = false, fog = true, diffuse = 1, tonemap = true } = {}) {
        const m = new pc.StandardMaterial();
        m.useFog = fog;
        m.cull = pc.CULLFACE_NONE;
        if (lit) {
            m.diffuse = new pc.Color(diffuse, diffuse, diffuse);
            m.useTonemap = tonemap;
            m.diffuseVertexColor = true;
            m.emissive = new pc.Color(glow, glow, glow);
            m.useMetalness = metal;
            if (metal) m.metalness = 0.88;
            else m.specular = new pc.Color(specular, specular, specular);
            m.gloss = gloss;
        } else {
            m.useLighting = false;
            m.useSkybox = false;
            m.useTonemap = false;
            m.diffuse = new pc.Color(0, 0, 0);
            m.emissive = new pc.Color(1, 1, 1);
        }
        m.emissiveVertexColor = true;
        if (opacity < 1 || additive) {
            m.opacity = opacity;
            m.blendType = additive ? pc.BLEND_ADDITIVEALPHA : pc.BLEND_NORMAL;
            m.depthWrite = false;
        }
        m.update();
        return m;
    }

    const materials = {
        gloss: vertexMaterial(),
        matte: vertexMaterial({ gloss: 0.2, specular: 0.03, glow: 0.08 }),
        metal: vertexMaterial({ metal: true, gloss: 0.74, glow: 0.1 }),
        glow: vertexMaterial({ lit: false }),
        flat: vertexMaterial({ lit: false }),
        cloud: vertexMaterial({ gloss: 0.25, specular: 0.02, glow: 0.82, diffuse: 0.3, tonemap: false }),
        glass: vertexMaterial({ opacity: 0.3, lit: false }),
        ray: vertexMaterial({ opacity: 0.09, lit: false, additive: true, fog: false }),
        sunbeam: vertexMaterial({ opacity: 0.035, lit: false, additive: true, fog: false })
    };

    const inkMaterial = vertexMaterial({ lit: false });
    inkMaterial.cull = pc.CULLFACE_FRONT;       // only the far side of the swollen shell shows: a rim of ink
    inkMaterial.update();
    materials.ink = inkMaterial;

    /** A slightly swollen, dark copy of a model, which draws a bold edge around it. */
    function outline(parts, width) {
        const positions = [], indices = [], colors = [];
        for (const part of parts) {
            const p = [], n = [], idx = [];
            part.mesh.getPositions(p); part.mesh.getNormals(n); part.mesh.getIndices(idx);
            const base = positions.length / 3;
            for (let i = 0; i < p.length; i += 3) {
                positions.push(p[i] + n[i] * width, p[i + 1] + n[i + 1] * width, p[i + 2] + n[i + 2] * width);
                colors.push(3, 2, 14, 255);
            }
            // The builder's winding is mixed, so turn every triangle to agree with its normals.
            for (let t = 0; t < idx.length; t += 3) {
                const [i, j, k] = [idx[t], idx[t + 1], idx[t + 2]];
                const u = [0, 1, 2].map((q) => p[j * 3 + q] - p[i * 3 + q]), v = [0, 1, 2].map((q) => p[k * 3 + q] - p[i * 3 + q]);
                const face = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
                const agrees = [0, 1, 2].reduce((s, q) => s + face[q] * (n[i * 3 + q] + n[j * 3 + q] + n[k * 3 + q]), 0) >= 0;
                indices.push(base + i, base + (agrees ? j : k), base + (agrees ? k : j));
            }
        }
        const mesh = new pc.Mesh(device);
        mesh.setPositions(positions);
        mesh.setColors32(new Uint8Array(colors));
        if (positions.length / 3 > 65535) mesh.setIndices(new Uint32Array(indices));
        else mesh.setIndices(new Uint16Array(indices));
        mesh.update();
        mesh.incRefCount();
        return { mesh, finish: 'ink', count: 0 };
    }
    const INKED = /^(element|narly|crow|intro):/;

    /** A model is a list of { mesh, finish } parts. */
    function mesh(key, build) {
        let parts = cache.get(key);
        if (!parts) {
            const b = new Builder();
            build(b);
            if (!key.startsWith('sky:')) b.shade(key.startsWith('cloud:') ? 0.35 : 1);
            parts = b.mesh(device);
            for (const p of parts) p.mesh.incRefCount(); // keep cached meshes alive when entities are destroyed
            if (INKED.test(key)) parts = [...parts, outline(parts, key.startsWith('narly:') ? 0.038 : 0.052)];
            cache.set(key, parts);
        }
        return parts;
    }

    /** `parts` may also be a single bare mesh. `material` overrides the finishes. */
    function entity(parts, material = null, { cast = false, receive = false, parent = null } = {}) {
        const e = new pc.Entity();
        const list = Array.isArray(parts) ? parts : [{ mesh: parts, finish: 'gloss' }];
        const meshInstances = list.map((p) => {
            const mi = new pc.MeshInstance(p.mesh, p.finish === 'ink' ? inkMaterial : material || materials[p.finish], e);
            if (p.finish === 'ink') mi.castShadow = false;
            return mi;
        });
        e.addComponent('render', { meshInstances, castShadows: cast, receiveShadows: receive });
        e.tint = list.reduce((a, p) => ((p.count || 0) > (a.count || 0) ? p : a), list[0]).tint || '#888888';
        (parent || app.root).addChild(e);
        return e;
    }

    /** Build-and-place shortcut. */
    function model(key, build, material, opts) { return entity(mesh(key, build), material, opts); }

    return { device, reflect, materials, vertexMaterial, mesh, entity, model };
}
