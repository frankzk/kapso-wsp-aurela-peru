// Test del rescate por anuncio Click-to-WhatsApp (fetch + KV mockeados).
// Correr: node functions/shopify-product-lookup/test/adrescue.test.cjs
require("../index.js");
const assert = require("assert");
const api = globalThis.__aurelaProductLookup;

const AD = {
  source_type: "ad",
  source_id: "120247343724380657",
  headline: "✨ Madera Como Nueva",
  body: "¿Tus muebles de madera perdieron su brillo? Con nuestra Cera de Abeja Natural puedes devolverles el color y la protección.",
};
const payload = {
  input: { message: "Precio", conversationId: "c1", phoneNumberId: "1241790819006805" },
  whatsapp_context: { messages: [{ text: { body: "Precio" }, referral: AD }] },
};

// unit: extractInlineReferral + adReferralText
const ref = api.extractInlineReferral(payload);
assert.ok(ref && ref.source_id === AD.source_id, "extrae referral inline");
assert.ok(/cera de abeja/i.test(api.adReferralText(ref)), "adReferralText incluye el cuerpo");

const CATALOG = { products: [
  { id: 1, handle: "cloudslides", title: "CloudSlides - Sandalias", tags: [], variants: [{ id: 11, available: true, price: "89.00", title: "Default" }], images: [{ src: "//x/a.jpg" }], options: [] },
  { id: 2, handle: "cera-de-abeja-natural-para-el-cuidado-de-los-muebles", title: "BeeWax™ - Cera de Abeja Natural para el Cuidado y Protección de Muebles 300 gramos", tags: [], variants: [{ id: 22, available: true, price: "79.00", title: "Default" }], images: [{ src: "//x/b.jpg" }], options: [] },
]};

globalThis.fetch = async (url) => {
  const u = String(url);
  if (u.includes("/products.json")) return { ok: true, json: async () => CATALOG };
  if (u.includes("/products/") && u.endsWith(".js")) {
    // getPublicProductByHandle del handle mapeado
    if (u.includes("cera-de-abeja")) return { ok: true, json: async () => CATALOG.products[1] };
    return { ok: false, status: 404, json: async () => ({}) };
  }
  return { ok: false, status: 404, json: async () => ({}) };
};

function fakeKV(init = {}) {
  const m = new Map(Object.entries(init));
  return { async get(k) { return m.has(k) ? m.get(k) : null; }, async put(k, v) { m.set(k, String(v)); } };
}
function req(body) { return { method: "POST", url: "http://x", text: async () => JSON.stringify(body) }; }

(async () => {
  // 1) Con mapa source_id->handle en KV: rescate PRECISO (no ambiguo).
  const kvMapped = fakeKV({ "ctwa:120247343724380657": "cera-de-abeja-natural-para-el-cuidado-de-los-muebles" });
  const r1 = await (await api.handleRequest(req(payload), { KV: kvMapped, sHOPIFYPUBLICSHOPDOMAIN: "aurela.pe" })).json();
  assert.strictEqual(r1.found, true, "mapa: debe encontrar producto");
  assert.strictEqual(r1.adRescued, true, "mapa: adRescued");
  assert.ok(/cera de abeja/i.test(r1.product.title), "mapa: es la cera BeeWax");

  // 2) Sin mapa (catalogo chico y limpio): cae al respaldo por texto y tambien halla la cera.
  const r2 = await (await api.handleRequest(req(payload), { KV: fakeKV(), sHOPIFYPUBLICSHOPDOMAIN: "aurela.pe" })).json();
  assert.ok(r2.found === true || r2.reason === "ambiguous", "sin mapa: respaldo por texto o ambiguo (no cae al arranque)");

  // 3) Sin anuncio ni producto: comportamiento previo (not_found), no rompe.
  const r3 = await (await api.handleRequest(req({ input: { message: "Precio" } }), { sHOPIFYPUBLICSHOPDOMAIN: "aurela.pe" })).json();
  assert.strictEqual(r3.found, false, "sin anuncio -> not_found");

  // 4) Anuncio nuevo sin mapa, con el tipo delante de la marca y en MAYUSCULAS ("CONOCE EL BOLSO LIVIA DE AURELA"):
  // se reconoce por la marca ™ del titulo, se presenta ESE bolso (no una lista de bolsos) y queda aprendido.
  const BOLSOS = { products: [
    ...CATALOG.products,
    { id: 3, handle: "bolso-livia", title: "Bolso de Hombro Livia™ - Bolso de Cuero PU de estilo clásico y sofisticado", tags: [], variants: [{ id: 33, available: true, price: "129.00", title: "Default" }], images: [{ src: "//x/c.jpg" }], options: [] },
    { id: 4, handle: "bolso-violette", title: "Bolso de Hombro Violette™ para Mujer - Cartera Elegante y Funcional", tags: [], variants: [{ id: 44, available: true, price: "169.00", title: "Default" }], images: [{ src: "//x/d.jpg" }], options: [] },
    { id: 5, handle: "bolso-madison", title: "Bolso Madison Cartera de Cuero de Gran Capacidad para la Mujer Contemporánea", tags: [], variants: [{ id: 55, available: true, price: "149.00", title: "Default" }], images: [{ src: "//x/e.jpg" }], options: [] },
  ] };
  const prevFetch = globalThis.fetch;
  globalThis.__AURELA_PUBLIC_CATALOG_CACHE = null; // el catalogo de los casos anteriores queda en memoria
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes("/products.json")) return { ok: true, json: async () => BOLSOS };
    if (u.includes("/products/bolso-livia")) return { ok: true, json: async () => BOLSOS.products[2] };
    return { ok: false, status: 404, json: async () => ({}) };
  };
  const LIVIA_AD = { source_type: "ad", source_id: "120250089568410657", headline: "🎄 ¡El Regalo Perfecto de Navidad! 🎄🎁",
    body: "¿TODAVÍA NO SABES QUÉ REGALAR ESTA NAVIDAD? 😍 Sorprende a esa mujer especial. 💕 ✨ CONOCE EL BOLSO LIVIA DE AURELA. Una combinación de elegancia, estilo clásico y practicidad para acompañarla todos los días." };
  const kvLivia = fakeKV();
  const r4 = await (await api.handleRequest(req({ input: { message: "¡Hola! Quiero más información", conversationId: "c4", phoneNumberId: "1241790819006805" },
    whatsapp_context: { messages: [{ text: { body: "¡Hola! Quiero más información" }, referral: LIVIA_AD }] } }), { KV: kvLivia, sHOPIFYPUBLICSHOPDOMAIN: "aurela-livia.test" })).json();
  assert.strictEqual(r4.found, true, "Livia: encuentra el producto del anuncio: " + JSON.stringify(r4).slice(0, 300));
  assert.match(r4.product.title, /Livia/);
  assert.strictEqual(await kvLivia.get("ctwa:120250089568410657"), "bolso-livia", "Livia: el anuncio queda aprendido");
  // 5) Anuncio con el nombre propio al inicio de una frase, sin ™ ni "Conoce" ("Fat-Burn Shorts combina...").
  globalThis.__AURELA_PUBLIC_CATALOG_CACHE = null;
  const FAJAS = { products: [
    ...BOLSOS.products,
    { id: 6, handle: "fat-burn-shorts", title: "Fat‑Burn Shorts - Shorts para Quemar Grasa – Faja Moldeadora de Compresión y Control Abdomen", tags: [], variants: [{ id: 66, available: true, price: "129.00", title: "Default" }], images: [{ src: "//x/f.jpg" }], options: [] },
    { id: 7, handle: "calzon-faja", title: "Calzón Faja Moldeador 360° SoyKora®", tags: [], variants: [{ id: 77, available: true, price: "89.00", title: "Default" }], images: [{ src: "//x/g.jpg" }], options: [] },
  ] };
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes("/products.json")) return { ok: true, json: async () => FAJAS };
    if (u.includes("/products/fat-burn-shorts")) return { ok: true, json: async () => FAJAS.products.find((p) => p.handle === "fat-burn-shorts") };
    return { ok: false, status: 404, json: async () => ({}) };
  };
  const FAT_AD = { source_type: "ad", source_id: "120250064291440657", headline: "Abdomen Más Liso Al Instante",
    body: "¿Buscas una prenda que moldee tu figura sin sentirse rígida o incómoda? Fat-Burn Shorts combina cintura alta con compresión 360° para suavizar visualmente el abdomen y definir la cintura desde el primer uso. ✅ Tejido elástico y transpirable ✅ Soporte en la zona lumbar ✅ Disponible en negro y beige Llévalo hoy por solo S/.129. 🚚 Envío gratis" };
  const kvFat = fakeKV();
  const r5 = await (await api.handleRequest(req({ input: { message: "Q precio tiene", conversationId: "c5", phoneNumberId: "1241790819006805" },
    whatsapp_context: { messages: [{ text: { body: "¡Hola! Quiero más información" }, referral: FAT_AD }] } }), { KV: kvFat, sHOPIFYPUBLICSHOPDOMAIN: "aurela-fajas.test" })).json();
  assert.strictEqual(r5.found, true, "Fat-Burn: encuentra el producto del anuncio: " + JSON.stringify(r5).slice(0, 300));
  assert.match(r5.product.title, /Burn Shorts/);
  assert.strictEqual(await kvFat.get("ctwa:120250064291440657"), "fat-burn-shorts");
  globalThis.fetch = prevFetch;

  console.log("OK: rescate por anuncio (mapa + respaldo) pasa todos los asserts");
})().catch((e) => { console.error("FALLO:", e.message); process.exit(1); });
