/**
 * Shared setup for the examples: loads .env, builds a client, resolves sample
 * images, and prints results.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { VeristackError } from "./core.js";
import { Veristack } from "./veristack.js";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Tiny .env loader (KEY=value lines; variables already set win). */
function loadDotEnv(file = resolve(ROOT, ".env")) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    if (line.trim().startsWith("#")) continue;
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m) continue;
    const value = m[2].replace(/^(['"])(.*)\1$/, "$2");
    if (process.env[m[1]] === undefined) process.env[m[1]] = value;
  }
}
loadDotEnv();

export function client() {
  if (!process.env.VERISTACK_API_KEY) {
    console.error("Missing VERISTACK_API_KEY. Copy .env.example to .env and add your key.");
    process.exit(1);
  }
  return new Veristack({
    apiKey: process.env.VERISTACK_API_KEY,
    baseUrl: process.env.VERISTACK_BASE_URL || undefined,
  });
}

export const SAMPLES_DIR = resolve(ROOT, process.env.VERISTACK_SAMPLES_DIR || "samples");

/** Resolve an image argument, or fall back to a file in samples/. */
export function imageArg(arg, fallbackSample) {
  const p = arg ?? fallbackSample;
  if (!p) return undefined;
  const full = isAbsolute(p) || existsSync(p) ? resolve(p) : resolve(SAMPLES_DIR, p);
  if (!existsSync(full)) {
    console.error(`Image not found: ${full}`);
    process.exit(1);
  }
  return full;
}

/** Print JSON with long base64 strings and landmark lists shortened. */
export function show(label, data) {
  const trimmed = JSON.parse(
    JSON.stringify(data, (k, v) => {
      if (typeof v === "string" && v.length > 120) return `${v.slice(0, 40)}... (${v.length} chars)`;
      if (k === "landmark_68" && Array.isArray(v)) return `[${v.length} points]`;
      return v;
    }),
  );
  console.log(`\n=== ${label} ===`);
  console.log(JSON.stringify(trimmed, null, 2));
}

/** Run an example's main(), printing API errors clearly. */
export function run(main) {
  main().catch((err) => {
    if (err instanceof VeristackError) {
      console.error(`\nAPI error ${err.status}${err.code ? ` (${err.code})` : ""}: ${err.message}`);
      if (err.body && typeof err.body === "object") console.error(JSON.stringify(err.body, null, 2));
    } else {
      console.error(err);
    }
    process.exit(1);
  });
}
