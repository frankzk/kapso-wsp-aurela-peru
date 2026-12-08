// Respaldo del catalogo sin vencimiento: con la tienda caida el bot sigue encontrando productos.
// Correr: node functions/shopify-product-lookup/test/respaldo-catalogo.test.cjs
require("../index.js");
const assert = require("assert");
const api = globalThis.__aurelaProductLookup;
const prod = (i) => ({ id: i, handle: `producto-${i}`, title: i === 7 ? "Cortador Organizador de Pastillas 4 en 1" : `Producto numero ${i}`, tags: [], options: [],
  images: [{ src: "//x/a.jpg" }], variants: [{ id: i * 10, available: true, price: "59.00", title: "Default" }], woo_id: i });
let mode = "ok"; let calls = 0;
globalThis.fetch = async (url, init = {}) => {
  const u = String(url); calls += 1;
  if (mode === "caida") throw new Error("Connection reset by peer");
  if (mode === "lenta") {
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => resolve({ ok: true, json: async () => ({ products: [] }) }), 20000);
      init.signal?.addEventListener("abort", () => { clearTimeout(t); reject(new Error("aborted")); });
    });
  }
  if (u.includes("/products.json")) return { ok: true, json: async () => (u.includes("page=1") ? { products: Array.from({ length: 80 }, (_, i) => prod(i + 1)) } : { products: [] }) };
  return { ok: false, status: 404, json: async () => ({}) };
};
const kv = () => { const m = new Map(); return { m, get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, v); }, delete: async (k) => m.delete(k) }; };
const cfg = { publicShopDomain: "aurela.pe" };
(async () => {
  const env = { KV: kv() };
  // 1) Tienda bien: se llena la copia de 30 min y el respaldo.
  globalThis.__AURELA_PUBLIC_CATALOG_CACHE = null;
  let cat = await api.loadPublicCatalog(cfg, env);
  assert.strictEqual(cat.length, 80); assert.ok(env.KV.m.get("catalog:normalized:respaldo"), "respaldo guardado");
  // 2) Vence la copia de 30 min y la tienda se cae: se usa el respaldo.
  env.KV.m.delete("catalog:normalized:v3"); globalThis.__AURELA_PUBLIC_CATALOG_CACHE = null; mode = "caida";
  cat = await api.loadPublicCatalog(cfg, env);
  assert.strictEqual(cat.length, 80, "usa el respaldo"); assert.ok(globalThis.__AURELA_PUBLIC_CATALOG_CACHE.respaldo);
  const r = await (await api.handleRequest(new Request("https://x/", { method: "POST", body: JSON.stringify({ input: { message: "quiero el cortador organizador de pastillas" } }) }), env)).json();
  assert.strictEqual(r.found, true, JSON.stringify(r).slice(0, 200)); assert.strictEqual(r.product.handle, "producto-7");
  // 3) Tienda lenta: no espera 20 s, corta a los 6 s y usa el respaldo.
  globalThis.__AURELA_PUBLIC_CATALOG_CACHE = null; mode = "lenta";
  const t0 = Date.now(); cat = await api.loadPublicCatalog(cfg, env);
  assert.strictEqual(cat.length, 80); assert.ok(Date.now() - t0 < 8000, "corta a tiempo: " + (Date.now() - t0));
  // 4) Un catalogo a medias (tienda devuelve pocos productos) no pisa el respaldo.
  mode = "ok"; globalThis.fetch = async (url) => (String(url).includes("page=1") ? { ok: true, json: async () => ({ products: [prod(1), prod(2)] }) } : { ok: true, json: async () => ({ products: [] }) });
  env.KV.m.delete("catalog:normalized:v3"); globalThis.__AURELA_PUBLIC_CATALOG_CACHE = null;
  cat = await api.loadPublicCatalog(cfg, env);
  assert.strictEqual(cat.length, 80, "con 2 productos usa el respaldo"); assert.strictEqual(JSON.parse(env.KV.m.get("catalog:normalized:respaldo")).length, 80);
  console.log("respaldo-catalogo.test: ok");
})().catch((e) => { console.error(e); process.exit(1); });
