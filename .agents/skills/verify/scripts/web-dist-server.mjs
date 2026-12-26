#!/usr/bin/env node
/**
 * Minimal static SPA server for serving a disposable rendered copy of
 * apps/web/dist (after apps/web/env.awk placeholder substitution) on an
 * isolated localhost port without mutating apps/web/dist.
 */

import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const PORT = Number.parseInt(process.env.NOOK_WEB_PORT || "15173", 10);
const DIST_DIR = path.resolve(process.env.NOOK_WEB_DIST_DIR || ".");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
};

function resolveFile(urlPath) {
  const clean = decodeURIComponent(urlPath.split("?")[0] || "/");
  const joined = path.resolve(DIST_DIR, `.${clean}`);
  if (!joined.startsWith(DIST_DIR)) return null;
  if (fs.existsSync(joined) && fs.statSync(joined).isFile()) {
    return joined;
  }
  return null;
}

const server = http.createServer((req, res) => {
  const urlPath = req.url || "/";
  const direct = resolveFile(urlPath);
  const filePath = direct || path.join(DIST_DIR, "index.html");

  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    "Content-Type": MIME[ext] || "application/octet-stream",
    "Cache-Control": "no-store",
  });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(
    `[nook-verify-web-dist] Serving ${DIST_DIR} at http://127.0.0.1:${PORT}`,
  );
});

process.on("SIGTERM", () => server.close(() => process.exit(0)));
process.on("SIGINT", () => server.close(() => process.exit(0)));
