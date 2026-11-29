#!/usr/bin/env node
/**
 * Serve the repo so the landing page and the design-system assets
 * share one origin.
 *
 *   node landing/preview.mjs
 *
 * Then open http://127.0.0.1:4180/landing/
 */

import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const repo = dirname(dirname(fileURLToPath(import.meta.url)));
const port = Number(process.env.PORT) || 4180;
const host = "127.0.0.1";

const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

const server = createServer((req, res) => {
  const url = new URL(req.url || "/", `http://${host}`);
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === "/") {
    res.writeHead(302, { Location: "/landing/" });
    res.end();
    return;
  }
  if (pathname.endsWith("/")) pathname += "index.html";
  const relative = normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, "");
  const file = join(repo, relative);
  if (file !== repo && !file.startsWith(repo + sep)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  if (!existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }
  const stat = statSync(file);
  const type = types[extname(file)] || "application/octet-stream";
  res.writeHead(200, {
    "Content-Type": type,
    "Content-Length": stat.size,
    "Cache-Control": "no-cache",
  });
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  createReadStream(file).pipe(res);
});

server.listen(port, host, () => {
  console.log(`Focus landing → http://${host}:${port}/landing/`);
});
