#!/usr/bin/env node
/**
 * Serve design-system/dist on 127.0.0.1. Supports byte ranges so the
 * ambient loops can be seeked and looped.
 *
 *   node design-system/scripts/preview.mjs
 */

import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ds = dirname(dirname(fileURLToPath(import.meta.url)));
const root = join(ds, 'dist');
const port = Number(process.env.PORT) || 4173;
const host = '127.0.0.1';

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

if (!existsSync(join(root, 'index.html'))) {
  console.error('Missing design-system/dist. Run build-tokens.mjs and build-site.mjs first.');
  process.exit(1);
}

const server = createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://' + host);
  let pathname = decodeURIComponent(url.pathname);
  if (pathname.endsWith('/')) pathname += 'index.html';
  const relative = normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, '');
  const file = join(root, relative);
  if (file !== root && !file.startsWith(root + sep)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  let target = file;
  if (!existsSync(target) || !statSync(target).isFile()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const stat = statSync(target);
  const type = types[extname(target)] || 'application/octet-stream';
  const range = req.headers.range;
  if (range && /bytes=\d+-/.test(range)) {
    const match = /bytes=(\d+)-(\d*)/.exec(range);
    const start = Number(match[1]);
    const end = match[2] ? Math.min(Number(match[2]), stat.size - 1) : stat.size - 1;
    if (start >= stat.size || start > end) {
      res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
      res.end();
      return;
    }
    res.writeHead(206, {
      'Content-Type': type,
      'Content-Length': end - start + 1,
      'Content-Range': `bytes ${start}-${end}/${stat.size}`,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-cache',
    });
    createReadStream(target, { start, end }).pipe(res);
    return;
  }
  res.writeHead(200, {
    'Content-Type': type,
    'Content-Length': stat.size,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-cache',
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  createReadStream(target).pipe(res);
});

server.listen(port, host, () => {
  console.log(`Focus design system → http://${host}:${port}/`);
});
