/** Brush-painted cloud streaks, drawn once on a 2D canvas and used as textures. */
import * as pc from '../../vendor/playcanvas.min.mjs';

/** Each stroke: [start, control, control, end, thickness] in 0..1 canvas units. */
const STROKES = [
    [[0.02, 0.62, 0.3, 0.2, 0.55, 0.85, 0.98, 0.3, 0.3], [0.2, 0.7, 0.4, 0.62, 0.6, 0.72, 0.82, 0.55, 0.14]],
    [[0.03, 0.55, 0.35, 0.05, 0.7, 0.3, 0.97, 0.55, 0.18], [0.03, 0.55, 0.3, 0.95, 0.68, 0.8, 0.97, 0.55, 0.14], [0.35, 0.52, 0.55, 0.44, 0.7, 0.6, 0.9, 0.5, 0.08]],
    [[0.02, 0.4, 0.3, 0.75, 0.6, 0.35, 0.98, 0.5, 0.26], [0.3, 0.3, 0.45, 0.2, 0.55, 0.35, 0.72, 0.22, 0.1]],
    [[0.05, 0.75, 0.4, 0.55, 0.65, 0.55, 0.95, 0.2, 0.22]]
];

export function streakTextures(device) {
    const W = 1024, H = 256;
    return STROKES.map((set) => {
        const canvas = document.createElement('canvas');
        canvas.width = W; canvas.height = H;
        const g = canvas.getContext('2d');
        for (const [x0, y0, x1, y1, x2, y2, x3, y3, thick] of set) {
            const at = (t) => [0, 1].map((k) => {
                const p = k ? [y0, y1, y2, y3] : [x0, x1, x2, x3], u = 1 - t;
                return (u * u * u * p[0] + 3 * u * u * t * p[1] + 3 * u * t * t * p[2] + t * t * t * p[3]) * (k ? H : W);
            });
            // Three passes: a faint wide halo, the body, then a brighter core.
            for (const [width, alpha, blur] of [[1.25, 0.25, 14], [0.8, 0.6, 3], [0.34, 0.75, 2]]) {
                const edge = (side) => Array.from({ length: 61 }, (_, i) => {
                    const t = i / 60, a = at(Math.max(0, t - 0.01)), b = at(Math.min(1, t + 0.01)), p = at(t);
                    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
                    const half = Math.sin(Math.PI * t) ** 0.7 * thick * H * 0.5 * width;
                    return [p[0] - ((b[1] - a[1]) / len) * half * side, p[1] + ((b[0] - a[0]) / len) * half * side];
                });
                g.fillStyle = `rgba(255,255,255,${alpha})`;
                g.filter = `blur(${blur}px)`;
                g.beginPath();
                [...edge(1), ...edge(-1).reverse()].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
                g.fill();
            }
        }
        const texture = new pc.Texture(device, { width: W, height: H, format: pc.PIXELFORMAT_RGBA8, mipmaps: true, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE });
        texture.setSource(canvas);
        return texture;
    });
}
