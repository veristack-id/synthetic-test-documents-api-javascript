/**
 * HTTP core for the Veristack API (Node 20+, no dependencies).
 * Every request sends the `X-API-Key` header. Keep the key on the server:
 * never ship it in browser or mobile code.
 */
import { openAsBlob } from "node:fs";
import { basename } from "node:path";

export const DEFAULT_BASE_URL = "https://veristack.id/api/v1";

/**
 * Thrown for any non-2xx response. `body` holds the parsed JSON error, when there is one.
 * Face and document endpoints answer {"error": {"code", "message"}, "request_id"};
 * synthetic document endpoints answer {"error": "code", "message"}. Both are read here.
 */
export class VeristackError extends Error {
  constructor(status, body, path) {
    const err = body && typeof body === "object" ? body.error : undefined;
    const msg =
      (err && typeof err === "object" && err.message) ||
      (body && typeof body === "object" && (body.message || (typeof err === "string" && err))) ||
      (typeof body === "string" && body) ||
      `HTTP ${status}`;
    super(`${path} -> ${status}: ${msg}`);
    this.name = "VeristackError";
    this.status = status;
    this.body = body;
    this.path = path;
  }

  /** The error code, e.g. "insufficient_funds", "rate_limited", "no_face". */
  get code() {
    const err = this.body && typeof this.body === "object" ? this.body.error : undefined;
    return err && typeof err === "object" ? err.code : err;
  }

  /** The request id to quote when you report a problem, when the API sent one. */
  get requestId() {
    return this.body && typeof this.body === "object" ? (this.body.request_id ?? undefined) : undefined;
  }
}

/** An image may be a file path, a Buffer/Uint8Array or a Blob. */
export async function toBlob(input) {
  if (input instanceof Blob) return { blob: input, name: input.name || "image.jpg" };
  if (typeof input === "string") return { blob: await openAsBlob(input), name: basename(input) };
  if (input instanceof Uint8Array) return { blob: new Blob([input]), name: "image.jpg" };
  throw new TypeError("Image must be a file path, Buffer/Uint8Array or Blob.");
}

export class VeristackCore {
  /**
   * @param {object} opts
   * @param {string} opts.apiKey      Your Veristack API key.
   * @param {string} [opts.baseUrl]   Defaults to https://veristack.id/api/v1.
   * @param {number} [opts.timeoutMs] Per-request timeout, default 60 s.
   */
  constructor({ apiKey, baseUrl = DEFAULT_BASE_URL, timeoutMs = 60_000 } = {}) {
    if (!apiKey) throw new Error("Veristack: apiKey is required (set VERISTACK_API_KEY).");
    this.apiKey = apiKey;
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.timeoutMs = timeoutMs;
  }

  /** Send a request; returns parsed JSON (or text). Throws VeristackError on non-2xx. */
  async request(method, path, { json, form, query } = {}) {
    const url = new URL(this.baseUrl + path);
    for (const [k, v] of Object.entries(query ?? {})) {
      if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
    }
    const headers = { "X-API-Key": this.apiKey, Accept: "application/json" };
    let body;
    if (json !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(json);
    } else if (form) {
      body = form; // fetch sets the multipart boundary
    }
    const res = await fetch(url, { method, headers, body, signal: AbortSignal.timeout(this.timeoutMs) });
    const text = await res.text();
    let data = text;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      /* not JSON */
    }
    if (!res.ok) throw new VeristackError(res.status, data, path);
    return data;
  }

  /**
   * POST multipart/form-data. `files` is a list of [fieldName, image] pairs and
   * `fields` an object of plain form values; undefined and null are skipped.
   */
  async multipart(path, files, fields = {}) {
    const form = new FormData();
    for (const [field, input] of files) {
      if (input === undefined || input === null) continue;
      const { blob, name } = await toBlob(input);
      form.append(field, blob, name);
    }
    for (const [k, v] of Object.entries(fields)) {
      if (v !== undefined && v !== null) form.append(k, String(v));
    }
    return this.request("POST", path, { form });
  }

  /** Download a URL (with the API key) into a Buffer. */
  async download(url) {
    const res = await fetch(url, { headers: { "X-API-Key": this.apiKey } });
    if (!res.ok) throw new VeristackError(res.status, await res.text(), url);
    return Buffer.from(await res.arrayBuffer());
  }
}
