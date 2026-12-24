/** The sea: rolling waves, foam, light shafts, splash rings and reflections of whatever hovers above. */
import * as pc from '../../vendor/playcanvas.min.mjs';
import { rgb } from './geometry.js';

const WAVES = `
float swell(float x, float z, float t) {
    return sin(x * 0.55 + t * 1.7 + z * 0.25) * 0.26 + sin(x * 1.33 - t * 2.3 + z * 0.6) * 0.13 + sin(x * 2.9 + t * 3.4) * 0.045;
}`;

const VERTEX = `
attribute vec3 aPosition;   // x: across, y: row (0 deep, 1 front edge, 2 back edge), z: depth
attribute vec2 aUv0;        // x: 0 front face, 1 top surface
uniform mat4 matrix_model;
uniform mat4 matrix_viewProjection;
uniform float uTime;
uniform float uBottom;
varying vec3 vWorld;
varying float vTop;
varying float vCrest;
${WAVES}
void main() {
    vec4 w = matrix_model * vec4(aPosition.x, 0.0, aPosition.z, 1.0);
    float crest = swell(w.x, 0.0, uTime);
    w.y = aPosition.y < 0.5 ? uBottom : swell(w.x, w.z, uTime) + (aPosition.y > 1.5 ? 0.7 : 0.0);
    vWorld = w.xyz;
    vTop = aUv0.x;
    vCrest = crest;
    gl_Position = matrix_viewProjection * w;
}`;

const FRAGMENT = `
precision highp float;
uniform float uTime;
uniform float uOpacity;
uniform vec3 uShallow, uDeep, uFoam, uSky;
uniform vec4 uBlob[8];      // x, height above water, radius, packed colour
uniform vec4 uRipple[4];    // x, age, strength
varying vec3 vWorld;
varying float vTop;
varying float vCrest;
${WAVES}
float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5), b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7))) * 43758.5);
    float c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7))) * 43758.5), d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7))) * 43758.5);
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
vec3 unpack(float c) { return vec3(floor(c / 65536.0), floor(mod(c / 256.0, 256.0)), mod(c, 256.0)) / 255.0; }
void main() {
    float x = vWorld.x, t = uTime, foam = 0.0, shade = 0.0;
    float depth = max(0.0, vCrest - vWorld.y);
    vec3 col;
    if (vTop < 0.5) {
        col = mix(uShallow, uDeep, smoothstep(0.0, 9.0, depth));
        // slanting shafts of light and a moving net of caustics just below the surface
        float shaft = sin(x * 0.62 + depth * 0.22 + t * 0.35) * sin(x * 0.27 - depth * 0.08 - t * 0.22);
        col += uShallow * pow(max(shaft, 0.0), 3.0) * 0.55 * exp(-depth * 0.16);
        float n = noise(vec2(x * 1.5 + t * 0.5, depth * 2.4 - t * 0.7)) + noise(vec2(x * 2.7 - t * 0.8, depth * 3.1 + t * 0.4));
        col += uFoam * pow(clamp(1.0 - abs(n - 1.0) * 2.4, 0.0, 1.0), 3.0) * 0.13 * exp(-depth * 0.7);
        foam = smoothstep(0.34, 0.02, depth) * (0.45 + 0.55 * noise(vec2(x * 3.2 - t * 1.3, depth * 9.0)));
    } else {
        float z = vWorld.z;
        float e = 0.08;
        vec3 nrm = normalize(vec3(
            swell(x - e, z, t) - swell(x + e, z, t) + (noise(vec2(x * 3.0 + t, z * 3.0)) - 0.5) * 0.12,
            2.0 * e,
            swell(x, z - e, t) - swell(x, z + e, t) + (noise(vec2(x * 3.0, z * 3.0 - t)) - 0.5) * 0.12));
        float far = smoothstep(0.0, -14.0, z);
        float fresnel = 0.18 + 0.7 * far + 0.25 * pow(1.0 - nrm.y, 0.6);
        col = mix(uShallow, uSky, clamp(fresnel, 0.0, 1.0));
        float glint = pow(max(0.0, dot(nrm, normalize(vec3(-0.45, 0.8, 0.4)))), 60.0);
        col += vec3(1.0, 0.98, 0.9) * glint * 0.45 * step(0.55, noise(vec2(x * 5.0, z * 5.0 + t * 2.0)));
        foam = smoothstep(-0.9, 0.3, z) * 0.55 * noise(vec2(x * 2.2 - t, z * 4.0 + t));
    }
    for (int i = 0; i < 8; i++) {
        vec4 b = uBlob[i];
        if (b.z <= 0.0) continue;
        float dx = (x - b.x + sin(depth * 5.0 + t * 5.0) * 0.18) / b.z;
        float near = clamp(1.0 - b.y / 16.0, 0.0, 1.0);
        float body = exp(-dx * dx * 1.6) * near;
        col = mix(col, unpack(b.w), body * 0.5 * exp(-pow(depth - 0.9 - b.y * 0.12, 2.0) * 0.9) * (1.0 - vTop));
        shade = max(shade, body * exp(-depth * 2.2) * 0.3 * (vTop < 0.5 ? 1.0 : exp(-vWorld.z * vWorld.z * 0.4)));
    }
    for (int i = 0; i < 4; i++) {
        vec4 r = uRipple[i];
        if (r.z <= 0.0) continue;
        float ring = (abs(x - r.x) - r.y * 6.0) * 2.2;
        foam += exp(-ring * ring) * exp(-r.y * 1.5) * r.z * exp(-depth * 1.4);
    }
    col *= 1.0 - shade;
    col = mix(col, uFoam, clamp(foam, 0.0, 1.0));
    gl_FragColor = vec4(col, uOpacity);
}`;

const vec = (hex) => rgb(hex).map((v) => v / 255);

export function createWater(app, assets) {
    const device = app.graphicsDevice;
    const material = new pc.ShaderMaterial({ uniqueName: 'sea', vertexGLSL: VERTEX, fragmentGLSL: FRAGMENT, attributes: { aPosition: pc.SEMANTIC_POSITION, aUv0: pc.SEMANTIC_TEXCOORD0 } });
    material.cull = pc.CULLFACE_NONE;
    material.blendType = pc.BLEND_NORMAL;

    const COLS = 220;
    const rows = [[0, 2.5, 0], [1, 0.4, 0], [1, 0.4, 1], [2, -16, 1]];  // row, z, top
    const pos = [], uv = [], idx = [];
    for (const [row, z, top] of rows) for (let c = 0; c <= COLS; c++) { pos.push(c / COLS - 0.5, row, z); uv.push(top, 0); }
    for (const r of [0, 2]) for (let c = 0; c < COLS; c++) {
        const a = r * (COLS + 1) + c, d = a + COLS + 1;
        idx.push(a, d, a + 1, a + 1, d, d + 1);
    }
    const mesh = new pc.Mesh(device);
    mesh.setPositions(pos); mesh.setUvs(0, uv); mesh.setIndices(idx); mesh.update();
    const entity = assets.entity(mesh, material);
    entity.render.meshInstances[0].cull = false;

    const blobs = new Float32Array(32), ripples = new Float32Array(16);
    let next = 0;
    let opacity = 1;

    return {
        /** A ring of foam spreading from x. */
        ripple(x, strength = 1) {
            ripples.set([x, 0, strength, 0], next * 4);
            next = (next + 1) % 4;
        },
        /** `near` lists things above the surface: {x, y, r, color}. */
        update(dt, time, view, colours, near = []) {
            for (let i = 0; i < 4; i++) { ripples[i * 4 + 1] += dt; if (ripples[i * 4 + 1] > 3) ripples[i * 4 + 2] = 0; }
            blobs.fill(0);
            near.filter((o) => o.y > 0 && o.y < 16).sort((a, b) => a.y - b.y).slice(0, 8).forEach((o, i) => {
                const [r, g, b] = rgb(o.color);
                blobs.set([o.x, o.y, o.r, r * 65536 + g * 256 + b], i * 4);
            });
            const want = view.submerged || view.under ? 0.45 : 1;
            opacity += (want - opacity) * Math.min(1, dt * 8);
            entity.setPosition(view.x, 0, 0);
            entity.setLocalScale(view.width * 2.6, 1, 1);
            material.setParameter('uTime', time % 1000);
            material.setParameter('uOpacity', opacity);
            material.setParameter('uBottom', view.under ? -0.7 : -44);
            material.setParameter('uShallow', vec(colours.sea[0]));
            material.setParameter('uDeep', vec(colours.sea[1]));
            material.setParameter('uFoam', vec(colours.sea[2]));
            material.setParameter('uSky', vec(colours.sky[1]));
            material.setParameter('uBlob[0]', blobs);
            material.setParameter('uRipple[0]', ripples);
        }
    };
}
