/** Zero-dependency static server: node game/tools/serve.mjs [port] */
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' };

// The design studio records which designs were approved, next to the other design files.
const approvals = resolve(root, '../design/approvals.json');

async function handleApprovals(req, res) {
    if (req.method === 'POST') {
        let body = '';
        for await (const chunk of req) if ((body += chunk).length > 20000) throw new Error('too large');
        const clean = Object.fromEntries(Object.entries(JSON.parse(body))
            .filter(([id, v]) => /^[a-z0-9-]{1,40}$/.test(id) && ['A', 'B', 'C', 'current', 'redo'].includes(v)));
        await mkdir(resolve(approvals, '..'), { recursive: true });
        await writeFile(approvals, JSON.stringify(clean, null, 2) + '\n');
    }
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(await readFile(approvals).catch(() => '{}'));
}

/** `home` is where "/" leads, e.g. '/studio/'. */
export function serve(port = 8080, home = '/') {
    // Every start gets its own address for the game, so a browser or proxy cannot reuse files from an earlier one.
    const fresh = `/@${Date.now().toString(36)}/`;
    const server = createServer(async (req, res) => {
        try {
            let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
            if (path === '/api/approvals') return await handleApprovals(req, res);
            if (path === '/') { res.writeHead(302, { location: home === '/' ? fresh.slice(1) : home, 'cache-control': 'no-store' }); return res.end(); }
            path = path.replace(/^\/@[a-z0-9]+\//, '/');
            if (path.endsWith('/')) path += 'index.html';
            const file = normalize(join(root, path));
            if (!file.startsWith(root + sep)) throw new Error('outside root');
            const body = await readFile(file);
            res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
            res.end(body);
        } catch {
            res.writeHead(404, { 'content-type': 'text/plain' });
            res.end('Not found');
        }
    });
    return new Promise((done) => server.listen(port, '0.0.0.0', () => done(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const port = Number(process.argv[2] || process.env.PORT || 8080);
    await serve(port, process.argv[3] || '/');
    console.log(`Narly Aloft running at http://localhost:${port}`);
}
