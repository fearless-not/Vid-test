/** Builds dist/narly-aloft.zip containing only what players need. No dependencies. */
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateRawSync } from 'node:zlib';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const include = ['index.html', 'styles.css', 'icon.svg', 'manifest.webmanifest', 'assets', 'src', 'vendor'];

async function walk(path) {
    try {
        const entries = await readdir(join(root, path), { withFileTypes: true });
        return (await Promise.all(entries.map((e) => walk(`${path}/${e.name}`)))).flat();
    } catch (e) {
        if (e.code !== 'ENOTDIR') throw e;
        return [path];
    }
}

const files = (await Promise.all(include.map(walk))).flat().sort();
const locals = [], central = [];
let offset = 0;
for (const name of files) {
    const data = await readFile(join(root, name));
    const packed = deflateRawSync(data, { level: 9 });
    const n = Buffer.from(name);
    // shared fields: version, flags, method (deflate), time, date (1 Jan 2026), crc, sizes, name length
    const fields = Buffer.alloc(26);
    fields.writeUInt16LE(20, 0); fields.writeUInt16LE(0x800, 2); fields.writeUInt16LE(8, 4);
    fields.writeUInt16LE(((2026 - 1980) << 9) | (1 << 5) | 1, 8);
    fields.writeUInt32LE(crc32(data), 10); fields.writeUInt32LE(packed.length, 14); fields.writeUInt32LE(data.length, 18);
    fields.writeUInt16LE(n.length, 22);
    const local = Buffer.concat([Buffer.from('504b0304', 'hex'), fields, n, packed]);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(offset, 10);
    central.push(Buffer.concat([Buffer.from('504b01021400', 'hex'), fields, tail, n]));
    locals.push(local);
    offset += local.length;
}
const directory = Buffer.concat(central);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16);
await mkdir(join(root, 'dist'), { recursive: true });
const zip = Buffer.concat([...locals, directory, end]);
await writeFile(join(root, 'dist/narly-aloft.zip'), zip);
console.log(`dist/narly-aloft.zip: ${files.length} files, ${(zip.length / 1e6).toFixed(2)} MB`);
