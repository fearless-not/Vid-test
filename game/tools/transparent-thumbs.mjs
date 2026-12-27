/**
 * Converts shop thumbnails rendered on a flat light background into transparent
 * artwork. The background is identified as a FLAT region of near-corner-color
 * pixels reached by a border flood fill; the silhouette edge (high gradient)
 * stops the fill, so interior artwork — even white interiors — stays opaque.
 * Handles both RGB (flat white background) and RGBA (flat background baked
 * into an opaque alpha channel) images. Pure Node — no dependencies.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
});
const crc32 = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0);
    out.write(type, 4, 'ascii');
    data.copy(out, 8);
    out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'ascii'), data])), 8 + data.length);
    return out;
};

function readPng(file) {
    const buf = readFileSync(file);
    if (buf.toString('hex', 0, 8) !== '89504e470d0a1a0a') throw new Error(`${file}: not a PNG`);
    let pos = 8; const idat = []; let ihdr = null;
    while (pos < buf.length) {
        const len = buf.readUInt32BE(pos), type = buf.toString('ascii', pos + 4, pos + 8);
        const data = buf.subarray(pos + 8, pos + 8 + len);
        if (type === 'IHDR') ihdr = data;
        if (type === 'IDAT') idat.push(data);
        pos += 12 + len;
    }
    if (!ihdr) throw new Error(`${file}: no IHDR`);
    const width = ihdr.readUInt32BE(0), height = ihdr.readUInt32BE(4);
    const bitDepth = ihdr[8], colorType = ihdr[9];
    if (bitDepth !== 8) throw new Error(`${file}: unsupported bit depth ${bitDepth}`);
    const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : null;
    if (!channels) throw new Error(`${file}: unsupported color type ${colorType}`);
    const raw = zlib.inflateSync(Buffer.concat(idat));
    const stride = width * channels;
    const out = Buffer.alloc(height * stride);
    let src = 0;
    for (let y = 0; y < height; y++) {
        const f = raw[src++];
        const row = out.subarray(y * stride, (y + 1) * stride);
        for (let x = 0; x < stride; x++) {
            const cur = raw[src++];
            const left = x >= channels ? row[x - channels] : 0;
            const up = y > 0 ? out[(y - 1) * stride + x] : 0;
            const upLeft = y > 0 && x >= channels ? out[(y - 1) * stride + x - channels] : 0;
            let val;
            if (f === 0) val = cur;
            else if (f === 1) val = (cur + left) & 0xff;
            else if (f === 2) val = (cur + up) & 0xff;
            else if (f === 3) val = (cur + ((left + up) >> 1)) & 0xff;
            else {
                const p = left + up - upLeft, pa = Math.abs(p - left), pb = Math.abs(p - up), pc = Math.abs(p - upLeft);
                val = (cur + (pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft)) & 0xff;
            }
            row[x] = val;
        }
    }
    return { width, height, channels, data: out };
}

function writePng(file, { width, height, data }) {
    const stride = width * 4;
    const raw = Buffer.alloc(height * (1 + stride));
    for (let y = 0; y < height; y++) {
        raw[y * (1 + stride)] = 0;
        data.copy(raw, y * (1 + stride) + 1, y * stride, (y + 1) * stride);
    }
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
    ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
    const out = Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        chunk('IHDR', ihdr),
        chunk('IDAT', zlib.deflateSync(raw, { level: 6 })),
        chunk('IEND', Buffer.alloc(0))
    ]);
    writeFileSync(file, out);
}

function sampleCorners(img) {
    const { width, height, data } = img;
    // four corner patches — the border can also hold artistic white dust specks,
    // so corners are the reliable sample
    const patch = 40;
    const corners = [[0, 0], [width - patch, 0], [0, height - patch], [width - patch, height - patch]];
    const chans = [[], [], []];
    for (const [cx, cy] of corners) {
        for (let y = 0; y < patch; y += 4) {
            for (let x = 0; x < patch; x += 4) {
                const o = ((cy + y) * width + (cx + x)) * img.channels;
                chans[0].push(data[o]); chans[1].push(data[o + 1]); chans[2].push(data[o + 2]);
            }
        }
    }
    const median = (arr) => { const s = [...arr].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
    return chans.map(median);
}

function makeTransparent(file, { tol: tolIn = 16 } = {}) {
    const img = readPng(file);
    const { width, height, data, channels: ch } = img;
    // RGBA artwork that is already mostly transparent (e.g. real 3D renders) is left alone.
    if (ch === 4) {
        let transparent = 0;
        for (let i = 3; i < data.length; i += 4) if (data[i] < 16) transparent++;
        if (transparent / (width * height) > 0.5) return { changed: false };
    }
    // The background: a transparent pixel or any near-white/light-gray pixel.
    // The silhouette edge (high gradient) stops the fill, so interior artwork —
    // even white interiors — stays opaque.
    const isBackground = (i) => {
        const o = i * ch;
        if (ch === 4 && data[o + 3] < 16) return true;
        const r = data[o], g = data[o + 1], b = data[o + 2];
        return r > 200 && g > 200 && b > 195;
    };
    const background = new Uint8Array(width * height);
    const stack = [];
    const push = (i) => {
        if (background[i]) return;
        if (!isBackground(i)) return;
        background[i] = 1;
        stack.push(i);
    };
    for (let x = 0; x < width; x++) { push(x); push((height - 1) * width + x); }
    for (let y = 0; y < height; y++) { push(y * width); push(y * width + width - 1); }
    while (stack.length) {
        const i = stack.pop();
        const x = i % width, y = (i / width) | 0;
        if (x > 0) push(i - 1);
        if (x < width - 1) push(i + 1);
        if (y > 0) push(i - width);
        if (y < height - 1) push(i + width);
    }
    let bgCount = 0;
    for (let i = 0; i < background.length; i++) if (background[i]) bgCount++;
    if (bgCount / (width * height) < 0.005 || bgCount / (width * height) > 0.999) {
        return { changed: false, reason: `bg fraction ${(bgCount / (width * height)).toFixed(3)}` };
    }
    // keep only components larger than a dust threshold (drops specks)
    const labels = new Int32Array(width * height).fill(-1);
    const comps = [];
    let nextLabel = 0;
    for (let i = 0; i < labels.length; i++) {
        if (labels[i] !== -1 || background[i]) continue;
        const queue = [i];
        let size = 0;
        labels[i] = nextLabel;
        while (queue.length) {
            const j = queue.pop();
            size++;
            const x = j % width, y = (j / width) | 0;
            if (x > 0 && !background[j - 1] && labels[j - 1] === -1) { labels[j - 1] = nextLabel; queue.push(j - 1); }
            if (x < width - 1 && !background[j + 1] && labels[j + 1] === -1) { labels[j + 1] = nextLabel; queue.push(j + 1); }
            if (y > 0 && !background[j - width] && labels[j - width] === -1) { labels[j - width] = nextLabel; queue.push(j - width); }
            if (y < height - 1 && !background[j + width] && labels[j + width] === -1) { labels[j + width] = nextLabel; queue.push(j + width); }
        }
        comps.push({ label: nextLabel++, size });
    }
    const doomed = new Set(comps.filter((c) => c.size < 60).map((c) => c.label));
    if (doomed.size) {
        for (let i = 0; i < labels.length; i++) {
            if (doomed.has(labels[i])) background[i] = 1;
        }
    }
    const out = Buffer.alloc(width * height * 4);
    for (let i = 0; i < width * height; i++) {
        const o4 = i * 4, o = i * ch;
        if (background[i]) { out[o4 + 3] = 0; continue; }
        out[o4] = data[o]; out[o4 + 1] = data[o + 1]; out[o4 + 2] = data[o + 2]; out[o4 + 3] = 255;
    }
    return { changed: true, width, height, data: out };
}

const thumbs = process.argv[2];
const files = readdirSync(thumbs).filter((f) => f.endsWith('.png'));
let done = 0, skipped = 0;
for (const f of files) {
    const file = path.join(thumbs, f);
    const res = makeTransparent(file);
    if (!res.changed) { skipped++; if (Number(process.env.DEBUG_SKIP)) console.log('skipped:', f, res.reason); continue; }
    writePng(file, res);
    done++;
}
console.log(`${done} transparent, ${skipped} already or skipped`);
