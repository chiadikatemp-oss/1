import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../public/sw.js", import.meta.url), "utf8");
const handlers = new Map();
const records = new Map();
const cacheNames = new Set();
const scope = "https://policyguard.example/app/";
const cache = {
  async addAll(urls) {
    for (const url of urls) records.set(url, { cached: url });
  },
  async match(request, options = {}) {
    const url = typeof request === "string" ? request : request.url;
    if (records.has(url)) return records.get(url);
    if (options.ignoreSearch) {
      const normalized = new URL(url);
      normalized.search = "";
      for (const [key, value] of records) {
        const cached = new URL(key);
        cached.search = "";
        if (cached.href === normalized.href) return value;
      }
    }
    return undefined;
  },
  async put(url, value) { records.set(url, value); },
};
const caches = {
  async open(name) { cacheNames.add(name); return cache; },
  async match(request, options) { return cache.match(request, options); },
  async keys() { return [...cacheNames]; },
  async delete(name) { return cacheNames.delete(name); },
};
const self = {
  registration: { scope },
  location: { origin: new URL(scope).origin },
  clients: { claim: async () => {} },
  skipWaiting: async () => {},
  addEventListener(name, handler) { handlers.set(name, handler); },
};
vm.runInNewContext(source, { self, caches, URL, fetch: async () => { throw new Error("offline"); }, Response });

const installWaits = [];
handlers.get("install")({ waitUntil(promise) { installWaits.push(promise); } });
await Promise.all(installWaits);
assert.ok(records.has(scope));
assert.ok(records.has(new URL("index.html", scope).href));
assert.ok(records.has(new URL("manifest.webmanifest", scope).href));
assert.ok(records.has(new URL("icons/icon-192.png", scope).href));
assert.ok(records.has(new URL("icons/icon-512.png", scope).href));

let navigationResponse;
const navigationWaits = [];
handlers.get("fetch")({
  request: { method: "GET", mode: "navigate", url: new URL("?tab=about", scope).href },
  waitUntil(promise) { navigationWaits.push(promise); },
  respondWith(promise) { navigationResponse = promise; },
});
assert.equal((await navigationResponse).cached, new URL("index.html", scope).href);
await Promise.all(navigationWaits);

let manifestResponse;
handlers.get("fetch")({
  request: { method: "GET", mode: "cors", url: new URL("manifest.webmanifest", scope).href },
  respondWith(promise) { manifestResponse = promise; },
});
assert.equal((await manifestResponse).cached, new URL("manifest.webmanifest", scope).href);
console.log("Offline app shell cache and offline navigation checks passed.");
