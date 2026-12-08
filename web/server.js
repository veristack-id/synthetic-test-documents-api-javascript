// Browser demo server: serves web/public and proxies /api/* to Veristack,
// adding the X-API-Key header here so the key never reaches the browser.
//
// Usage: npm run web
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { Readable } from "node:stream";
import { client } from "../src/env.js";
import { ALLOWED } from "./allowed.js";

const vs = client();
const PORT = Number(process.env.PORT || 3033);
const PUBLIC = join(dirname(fileURLToPath(import.meta.url)), "public");
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".jpg": "image/jpeg",
  ".png": "image/png",
};

async function proxy(req, res, path, search) {
  if (!ALLOWED.some((re) => re.test(path))) {
    res.writeHead(404, { "content-type": "application/json" });
    return res.end(JSON.stringify({ error: "not_proxied", message: `${path} is not exposed by this demo.` }));
  }
  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  const started = Date.now();
  const upstream = await fetch(vs.baseUrl + path + search, {
    method: req.method,
    headers: {
      "X-API-Key": vs.apiKey,
      ...(req.headers["content-type"] && { "content-type": req.headers["content-type"] }),
    },
    body: hasBody ? Readable.toWeb(req) : undefined,
    duplex: hasBody ? "half" : undefined,
  });
  const body = Buffer.from(await upstream.arrayBuffer());
  console.log(`${req.method} ${path} -> ${upstream.status} (${Date.now() - started} ms)`);
  res.writeHead(upstream.status, {
    "content-type": upstream.headers.get("content-type") ?? "application/json",
    "cache-control": "no-store",
  });
  res.end(body);
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname.startsWith("/api/")) return await proxy(req, res, url.pathname.slice(4), url.search);
    // Static files: web/public, samples/ under /samples/, and src/shared/ (code
    // used by both Node and the browser) under /lib/
    const mounts = [
      ["/samples/", join(PUBLIC, "..", "..", "samples")],
      ["/lib/", join(PUBLIC, "..", "..", "src", "shared")],
    ];
    const mount = mounts.find(([prefix]) => url.pathname.startsWith(prefix));
    const [base, rel] = mount
      ? [mount[1], url.pathname.slice(mount[0].length - 1)]
      : [PUBLIC, url.pathname === "/" ? "/index.html" : url.pathname];
    const root = normalize(base);
    const file = normalize(join(root, decodeURIComponent(rel)));
    if (!file.startsWith(root)) throw Object.assign(new Error("forbidden"), { code: "ENOENT" });
    const data = await readFile(file);
    res.writeHead(200, { "content-type": TYPES[extname(file).toLowerCase()] ?? "application/octet-stream" });
    res.end(data);
  } catch (err) {
    const notFound = err.code === "ENOENT" || err.code === "EISDIR";
    if (!notFound) console.error(err);
    res.writeHead(notFound ? 404 : 502, { "content-type": "application/json" });
    res.end(JSON.stringify(notFound ? { error: "not_found" } : { error: "proxy_error", message: String(err.message) }));
  }
}).listen(PORT, () => console.log(`Veristack synthetic document demo on http://localhost:${PORT}  (API: ${vs.baseUrl})`));
