// Prueba "presentacion compacta": mismo contenido en menos mensajes. Correr: node functions/presentar-producto/test/compacta.test.cjs
const assert = require("assert");
const PRODUCTS = {
  "airclip-360": { handle: "airclip-360", title: "AirClip 360™ – Mini Ventilador", price: 8900, compare_at_price: 15000, options: [], variants: [{ id: 1, available: true }],
    images: ["https://aurela.pe/a1.png", "https://aurela.pe/a2.png", "https://aurela.pe/a3.png"], media: [{ media_type: "video", sources: [{ url: "https://aurela.pe/v.mp4", format: "mp4", height: 480 }] }] },
  bolso: { handle: "bolso", title: "Bolso Strata™ de 3 Capas", price: 11900, options: [], variants: [{ id: 1, available: true }], images: ["https://aurela.pe/b1.jpg", "https://aurela.pe/b2.jpg"], media: [] },
  uno: { handle: "uno", title: "Producto Una Foto", price: 5000, options: [], variants: [{ id: 1, available: true }], images: ["https://aurela.pe/u1.jpg"], media: [] },
};
let HIST = [], SENT = [], FAIL = () => false;
globalThis.fetch = async (url, opts = {}) => {
  const u = String(url);
  const m = u.match(/\/products\/([^/]+)\.js$/);
  if (m) { const p = PRODUCTS[decodeURIComponent(m[1])]; return { ok: Boolean(p), json: async () => p }; }
  if (u.includes("/messages?conversation_id=")) return { ok: true, json: async () => ({ data: HIST }) };
  if (u.endsWith("/messages") && opts.method === "POST") {
    const b = JSON.parse(opts.body);
    if (FAIL(b)) return { ok: false, json: async () => ({ error: { code: 131053 } }) };
    SENT.push(b); return { ok: true, json: async () => ({ messages: [{ id: "w" + SENT.length }] }) };
  }
  return { ok: false, json: async () => ({}) };
};
require("../index.js");
const api = globalThis.__aurelaPresentarProducto;
function kv(init = {}) { const st = new Map(Object.entries(init)); return { st, get: async (k) => st.get(k) ?? null, put: async (k, v) => st.set(k, String(v)) }; }
const now = () => Math.floor(Date.now() / 1000);
const ad = (text, sid) => ({ type: "text", text: { body: text }, timestamp: String(now() - 3), kapso: { direction: "inbound", phone_number: "51987654321" }, referral: { source_type: "ad", source_id: sid, headline: "x", body: "x" } });
const env = (compacta = "100") => ({ KAPSO_API_KEY: "k", KV: kv({ primer_turno_auto: "100", prueba_presentacion_compacta: compacta, "ctwa:1": "airclip-360", "ctwa:2": "bolso", "ctwa:3": "uno" }) });
const node = async (e, conv) => JSON.parse(await (await api.handleRequest(new Request("https://x/", { method: "POST", body: JSON.stringify({
  execution_context: { vars: {}, context: { conversation_id: conv, phone_number: "51987654321" } }, flow_events: [{}] }) }), e)).text());
const tool = async (e, handle, conv) => JSON.parse(await (await api.handleRequest(new Request("https://x/", { method: "POST", body: JSON.stringify({
  input: { handle, conversationId: conv }, execution_context: { context: { phone_number: "51987654321" } }, flow_events: [] }) }), e)).text());
const types = () => SENT.map((s) => (s.type === "interactive" ? (s.interactive.header ? "botones+foto" : "botones") : s.type));

(async () => {
  // Con video: video con el precio, 1 foto, promos con la otra foto de cabecera (3 mensajes).
  HIST = [ad("¡Hola! Quiero más información.", "1")]; SENT = [];
  let r = await node(env(), "c-video");
  assert.ok(r.ok, JSON.stringify(r)); assert.strictEqual(r.presentacion, "compacta");
  assert.deepStrictEqual(r.sent, ["video+precio", "foto", "promos+foto"]); assert.deepStrictEqual(types(), ["video", "image", "botones+foto"]);
  assert.match(SENT[0].video.caption, /Queda en \*S\/ 89\*/); assert.strictEqual(SENT[1].image.link, "https://aurela.pe/a1.png");
  assert.strictEqual(SENT[2].interactive.header.image.link, "https://aurela.pe/a2.png"); assert.match(r.vars.presentacion_auto, /^SI:/);
  // Sin video, 2 fotos: la 1ra con el precio y las promos con la 2da de cabecera (2 mensajes).
  HIST = [ad("¡Hola! Quiero más información.", "2")]; SENT = [];
  r = await node(env(), "c-bolso"); assert.ok(r.ok); assert.deepStrictEqual(r.sent, ["foto+precio", "promos+foto"]); assert.deepStrictEqual(types(), ["image", "botones+foto"]);
  assert.match(SENT[0].image.caption, /Sí, lo tengo: \*Bolso Strata™/);
  // Una sola foto: foto con el precio y promos sin cabecera.
  HIST = [ad("¡Hola! Quiero más información.", "3")]; SENT = [];
  r = await node(env(), "c-uno"); assert.ok(r.ok); assert.deepStrictEqual(types(), ["image", "botones"]);
  // Falla la foto de cabecera: la foto va suelta y las promos sin cabecera (no se pierde contenido).
  HIST = [ad("¡Hola! Quiero más información.", "1")]; SENT = []; FAIL = (b) => b.type === "interactive" && b.interactive.header;
  r = await node(env(), "c-header"); assert.ok(r.ok, JSON.stringify(r)); assert.deepStrictEqual(r.sent, ["video+precio", "foto", "foto", "promos"]);
  assert.deepStrictEqual(types(), ["video", "image", "image", "botones"]);
  // Falla la foto que llevaba el precio: el precio sale como texto.
  HIST = [ad("¡Hola! Quiero más información.", "2")]; SENT = []; FAIL = (b) => b.type === "image" && b.image.caption;
  r = await node(env(), "c-foto"); assert.ok(r.ok, JSON.stringify(r)); assert.deepStrictEqual(r.sent, ["precio", "promos+foto"]); assert.deepStrictEqual(r.skipped, ["foto"]);
  FAIL = () => false;
  // La herramienta del agente usa la misma variante.
  HIST = [ad("hola", "1")]; SENT = [];
  r = await tool(env(), "bolso", "c-tool"); assert.ok(r.ok); assert.strictEqual(r.presentacion, "compacta"); assert.deepStrictEqual(types(), ["image", "botones+foto"]);
  // Apagada: la presentacion de siempre.
  HIST = [ad("¡Hola! Quiero más información.", "2")]; SENT = [];
  r = await node(env("off"), "c-off"); assert.strictEqual(r.presentacion, "normal"); assert.deepStrictEqual(types(), ["text", "image", "image", "botones"]);
  // Reparto 50/50 independiente del primer turno.
  const convs = Array.from({ length: 1000 }, (_, i) => `conv-${i}-z`);
  const inB = convs.filter((c) => api.bucketOf(`${c}:compacta`) < 50).length;
  assert.ok(inB > 440 && inB < 560, "reparto 50%: " + inB);
  const both = convs.filter((c) => api.bucketOf(`${c}:compacta`) < 50 && api.bucketOf(`${c}:escalera`) < 50).length;
  assert.ok(both > 180 && both < 320, "las dos pruebas sortean por separado: " + both);
  // Interruptores, solo con la clave.
  const e = env("0");
  const admin = async (cfg) => JSON.parse(await (await api.handleRequest(new Request("https://x/", { method: "POST", body: JSON.stringify({ autoAdmin: cfg }) }), e)).text());
  assert.strictEqual((await admin({ compacta: 50 })).reason, "no_autorizado");
  const a = await admin({ compacta: 50, escalera: 50, KAPSO_API_KEY: "k" }); assert.deepStrictEqual([a.compacta, a.escalera], [50, 50]);
  console.log("compacta.test: ok");
})().catch((e) => { console.error(e); process.exit(1); });

// Respaldo del producto: con la tienda caida se presenta con la ultima copia buena; un 404 no usa la copia.
(async () => {
  await new Promise((r) => setTimeout(r, 1500));
  const st = new Map(); const KV = { get: async (k) => st.get(k) ?? null, put: async (k, v) => st.set(k, String(v)) };
  const real = globalThis.fetch; let mode = "ok";
  globalThis.fetch = async (url, opts) => {
    if (String(url).includes("/products/")) {
      if (mode === "caida") throw new Error("Connection reset");
      if (mode === "404") return { ok: false, status: 404, json: async () => ({}) };
    }
    return real(url, opts);
  };
  const p = globalThis.__aurelaPresentarProducto;
  let r = await p.productWithBackup({ KV }, "https://aurela.pe", "bolso"); require("assert").ok(r.product && !r.backup);
  require("assert").ok(st.get("prod_respaldo:bolso"), "copia guardada");
  mode = "caida"; r = await p.productWithBackup({ KV }, "https://aurela.pe", "bolso"); require("assert").ok(r.product && r.backup, "usa la copia");
  r = await p.productWithBackup({ KV }, "https://aurela.pe", "otro"); require("assert").strictEqual(r.reason, "tienda_no_responde");
  mode = "404"; r = await p.productWithBackup({ KV }, "https://aurela.pe", "bolso"); require("assert").strictEqual(r.reason, "product_not_found");
  globalThis.fetch = real;
  console.log("respaldo producto: ok");
})().catch((e) => { console.error(e); process.exit(1); });
