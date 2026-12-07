// Primer turno sin modelo: el nodo del flujo llama a presentar-producto sin "input".
// Correr: node functions/presentar-producto/test/primer-turno.test.cjs
const assert = require("assert");
const AIRCLIP = { handle: "airclip-360", title: "AirClip 360™ – Mini Ventilador Recargable con Clip y Pantalla LED", price: 8900, compare_at_price: 15000,
  options: [{ name: "Title", position: 1, values: ["Default Title"] }], variants: [{ id: 1, available: true, option1: "Default Title" }],
  images: ["https://aurela.pe/a1.png", "https://aurela.pe/a2.png", "https://aurela.pe/a3.png"], media: [{ media_type: "video", sources: [{ url: "https://aurela.pe/v.mp4", format: "mp4", height: 480 }] }] };
const PRODUCTS = {
  "airclip-360": AIRCLIP,
  "fat-burn": { handle: "fat-burn", title: "Fat‑Burn Shorts - Shorts para Quemar Grasa", price: 12900, options: [{ name: "Talla", position: 1, values: ["L", "XL"] }],
    variants: [{ id: 1, available: true, option1: "L" }, { id: 2, available: true, option1: "XL" }], images: ["https://aurela.pe/f1.jpg"], media: [] },
  agotado: { handle: "agotado", title: "Agotado", price: 5000, options: [], variants: [{ id: 1, available: false }], images: [], media: [] },
};
let HIST = [], SENT = [], FAIL = () => false, STORE_OK = true;
globalThis.fetch = async (url, opts = {}) => {
  const u = String(url);
  const m = u.match(/\/products\/([^/]+)\.js$/);
  if (m) { if (!STORE_OK) throw new Error("timeout"); const p = PRODUCTS[decodeURIComponent(m[1])]; return { ok: Boolean(p), json: async () => p }; }
  if (u.includes("/messages?conversation_id=")) return { ok: true, json: async () => ({ data: HIST }) };
  if (u.endsWith("/messages") && opts.method === "POST") {
    const b = JSON.parse(opts.body);
    if (FAIL(b)) return { ok: false, json: async () => ({ error: { code: 131053 } }) };
    SENT.push(b); return { ok: true, json: async () => ({ messages: [{ id: "wamid.x" + SENT.length }] }) };
  }
  return { ok: false, json: async () => ({}) };
};
require("../index.js");
const api = globalThis.__aurelaPresentarProducto;
function kv(init = {}) { const st = new Map(Object.entries(init)); return { st, get: async (k) => st.get(k) ?? null, put: async (k, v) => st.set(k, String(v)) }; }
const now = () => Math.floor(Date.now() / 1000);
const inb = (text, extra = {}) => ({ type: "text", text: { body: text }, timestamp: String(now() - 3), kapso: { direction: "inbound", phone_number: "51987654321" }, ...extra });
const ad = (text, sid = "111", extra = {}) => inb(text, { referral: { source_type: "ad", source_id: sid, headline: "✨ Brillo Natural para tu Madera", body: "Con BeeWax podrás nutrir la madera" }, ...extra });
// Asi llama el nodo del flujo: sin "input", con flow_events.
const node = async (env, conv = "conv-1", extra = {}) => JSON.parse(await (await api.handleRequest(new Request("https://x/", { method: "POST", body: JSON.stringify({
  execution_context: { vars: { stage: "explorando" }, context: { conversation_id: conv, phone_number: "51987654321" }, system: { whatsapp_config: { phone_number_id: "1241790819006805" } } },
  flow_events: [{ event_type: "action_preparing", payload: { step_identifier: "auto-present" } }], flow_info: {}, whatsapp_context: {}, ...extra }) }), env)).text());
const env = (pct = "100", more = {}) => ({ KAPSO_API_KEY: "k", KV: kv({ primer_turno_auto: pct, "ctwa:111": "airclip-360", "ctwa:222": "fat-burn", "ctwa:333": "agotado", ...more }) });

(async () => {
  // --- Reconocer la apertura ---
  const T = AIRCLIP.title + " airclip 360";
  for (const ok of ["¡Hola! Quiero el precio y las promociones del AirClip 360™.", "¡Hola! Quiero más información.", "Precio", "precio por favor", "Hola, me gustaría conseguir más información sobre esto.", "Qué precio tiene?", "Buenas tardes"])
    assert.ok(api.isOpeningMessage(ok, T), ok);
  for (const no of ["Hola quiero info, soy de Barranca", "precio para Lima x favor", "Hola quiero 2", "cuanto con envio hasta Los Organos", "es para dolores de las articulaciones?", "quiero en color rojo", "Que medidas tiene", "que modelos hay", "", "😀"])
    assert.ok(!api.isOpeningMessage(no, T), no);
  assert.ok(api.isOpeningMessage("¡Hola! Quiero información y tallas de los shorts moldeadores Fat‑Burn", PRODUCTS["fat-burn"].title + " fat burn"));
  assert.ok(!api.isOpeningMessage("hola quiero las plantillas ortopedicas", T), "palabra que no es del producto");
  assert.ok(api.isOpeningMessage("hola quiero las plantillas ortopedicas", T, "plantillas, ortopedicas"), "palabras extra configurables");

  // --- Caso tipico: anuncio enlazado + texto predeterminado ---
  let e = env(); HIST = [ad("¡Hola! Quiero el precio y las promociones del AirClip 360™.")]; SENT = [];
  let r = await node(e);
  assert.ok(r.ok && r.auto, JSON.stringify(r));
  assert.deepStrictEqual(r.sent, ["video+precio", "foto", "foto", "promos"]);
  assert.deepStrictEqual(SENT.map((s) => s.type), ["video", "image", "image", "interactive"], "4 mensajes: el precio va en el video");
  assert.match(SENT[0].video.caption, /^¡Hola! Soy \*Akemi\* de Aurela/); assert.match(SENT[0].video.caption, /Queda en \*S\/ 89\*/);
  assert.match(SENT[3].interactive.body.text, /3 unidades por \*S\/ 178\*[\s\S]*Lima\* o de \*Provincia/);
  assert.strictEqual(SENT[0].to, "51987654321");
  assert.match(r.vars.followup_hint, /^te quedó pendiente el \*AirClip 360™\*/);
  assert.match(r.vars.presentacion_auto, /^SI: .*handle airclip-360; precio S\/ 89/);
  assert.ok(e.KV.st.get("last_product:conv-1").includes("a3.png")); assert.strictEqual(e.KV.st.get("origen:conv-1"), "anuncio");
  // Un reintento del nodo no repite la presentacion.
  SENT = []; r = await node(e); assert.ok(r.ok && r.duplicate); assert.strictEqual(SENT.length, 0);

  // Dos mensajes de apertura seguidos ("precio" justo despues): igual aplica.
  e = env(); HIST = [ad("¡Hola! Quiero más información."), inb("Precio")]; SENT = [];
  r = await node(e, "conv-2"); assert.ok(r.ok, JSON.stringify(r)); assert.strictEqual(SENT.length, 4);

  // --- Casos que van al agente (no se envia nada) ---
  const noAplica = async (label, hist, reason, envX = env(), conv = "c-" + label) => {
    HIST = hist; SENT = []; const out = await node(envX, conv);
    assert.deepStrictEqual([out.ok, out.auto, out.reason, SENT.length], [false, true, reason, 0], label + " " + JSON.stringify(out));
    return out;
  };
  await noAplica("apagado", [ad("¡Hola! Quiero más información.")], "apagado", env("off"));
  await noAplica("sinvalor", [ad("¡Hola! Quiero más información.")], "apagado", { KAPSO_API_KEY: "k", KV: kv({ "ctwa:111": "airclip-360" }) });
  await noAplica("organico", [inb("Hola, precio")], "sin_anuncio");
  await noAplica("yarespondido", [ad("¡Hola! Quiero más información."), { type: "text", text: { body: "hola" }, timestamp: String(now()), kapso: { direction: "outbound" } }], "ya_hay_respuesta");
  await noAplica("sinenlace", [ad("¡Hola! Quiero más información.", "999")], "anuncio_sin_enlazar");
  await noAplica("agotado", [ad("¡Hola! Quiero más información.", "333")], "out_of_stock");
  await noAplica("ciudad", [ad("¡Hola! Quiero más información. Soy de Piura")], "mensaje_con_contenido");
  await noAplica("segundo", [ad("¡Hola! Quiero más información."), inb("Lima")], "mensaje_con_contenido");
  await noAplica("audio", [ad("¡Hola! Quiero más información."), inb("", { type: "audio" })], "no_es_texto");
  await noAplica("muchos", [ad("hola"), inb("precio"), inb("info"), inb("precio")], "muchos_mensajes");
  await noAplica("viejo", [ad("¡Hola! Quiero más información.", "111", { timestamp: String(now() - 3600) })], "mensaje_viejo");
  STORE_OK = false; await noAplica("tienda", [ad("¡Hola! Quiero más información.")], "tienda_no_responde"); STORE_OK = true;

  // --- Porcentaje: solo las conversaciones cuyo numero cae por debajo ---
  const convs = Array.from({ length: 400 }, (_, i) => `conv-${i}-x`);
  const share = convs.filter((c) => api.bucketOf(c) < 20).length / convs.length;
  assert.ok(share > 0.13 && share < 0.27, "reparto del 20%: " + share);
  const fuera = convs.find((c) => api.bucketOf(c) >= 20); const dentro = convs.find((c) => api.bucketOf(c) < 20);
  await noAplica("pct", [ad("¡Hola! Quiero más información.")], "fuera_del_porcentaje", env("20"), fuera);
  HIST = [ad("¡Hola! Quiero más información.")]; SENT = []; r = await node(env("20"), dentro); assert.ok(r.ok);

  // --- Fallos al enviar ---
  // El video falla: se salta y el resto sale completo.
  e = env(); HIST = [ad("¡Hola! Quiero más información.")]; SENT = []; FAIL = (b) => b.type === "video";
  r = await node(e, "conv-v"); assert.ok(r.ok, JSON.stringify(r)); assert.deepStrictEqual(r.sent, ["precio", "foto", "foto", "promos"]); assert.deepStrictEqual(r.skipped, ["video"]);
  assert.deepStrictEqual(SENT.map((s) => s.type), ["text", "image", "image", "interactive"]); assert.match(SENT[0].text.body, /Queda en \*S\/ 89\*/);
  // Falla el primer texto: no se envio nada util -> agente, sin nota.
  e = env(); SENT = []; FAIL = () => true;
  r = await node(e, "conv-t"); assert.strictEqual(r.ok, false); assert.strictEqual(r.reason, "send_failed:precio"); assert.ok(!r.vars, "sin nota: el agente presenta desde cero");
  assert.ok(!e.KV.st.get("last_product:conv-t"));
  // Sale el video pero falla el texto del precio: PARCIAL, el agente completa.
  e = env(); SENT = []; FAIL = (b) => b.type !== "video";
  r = await node(e, "conv-t2"); assert.strictEqual(r.ok, false); assert.match(r.vars.presentacion_auto, /^PARCIAL: .*solo logro enviar: video\+precio\./);
  // Fallan los botones: queda PARCIAL y el agente completa.
  e = env(); SENT = []; FAIL = (b) => b.type === "interactive";
  r = await node(e, "conv-b"); assert.strictEqual(r.ok, false); assert.match(r.vars.presentacion_auto, /^PARCIAL: .*solo logro enviar: video\+precio, foto, foto/);
  FAIL = () => false;

  // --- Sin numero visible (usuario de WhatsApp) ---
  e = env(); SENT = [];
  HIST = [{ type: "text", text: { body: "¡Hola! Quiero más información." }, timestamp: String(now() - 2), from_user_id: "PE.123", kapso: { direction: "inbound" }, referral: { source_type: "ad", source_id: "111" } }];
  r = JSON.parse(await (await api.handleRequest(new Request("https://x/", { method: "POST", body: JSON.stringify({ execution_context: { context: { conversation_id: "conv-bs" } }, flow_events: [] }) }), e)).text());
  assert.ok(r.ok && r.contactoSinNumero, JSON.stringify(r)); assert.strictEqual(SENT[0].recipient, "PE.123"); assert.match(r.vars.presentacion_auto, /SIN numero de celular/);

  // --- El agente sigue usando la herramienta igual que antes (con input.handle) ---
  HIST = [ad("hola")]; SENT = [];
  r = JSON.parse(await (await api.handleRequest(new Request("https://x/", { method: "POST", body: JSON.stringify({ input: { handle: "airclip-360", conversationId: "conv-tool" }, execution_context: { context: { phone_number: "51987654321" } }, flow_events: [] }) }), env("off"))).text());
  assert.ok(r.ok && !r.auto); assert.deepStrictEqual(r.vars, { followup_hint: r.followupHint }); assert.strictEqual(SENT.length, 4);
  // Herramienta del agente con el video caido: el precio sale como texto y la presentacion sigue.
  HIST = [ad("hola")]; SENT = []; FAIL = (b) => b.type === "video";
  r = JSON.parse(await (await api.handleRequest(new Request("https://x/", { method: "POST", body: JSON.stringify({ input: { handle: "airclip-360", conversationId: "conv-tool2" }, execution_context: { context: { phone_number: "51987654321" } }, flow_events: [] }) }), env("off"))).text());
  assert.ok(r.ok, JSON.stringify(r)); assert.deepStrictEqual(r.sent, ["precio", "foto", "foto", "promos"]); FAIL = () => false;

  // --- Simulacro (dryRun): dice que haria, sin enviar ni mirar el porcentaje ---
  HIST = [ad("¡Hola! Quiero más información.")]; SENT = [];
  r = JSON.parse(await (await api.handleRequest(new Request("https://x/", { method: "POST", body: JSON.stringify({ primerTurno: true, dryRun: true, conversationId: "conv-dry" }) }), env("off"))).text());
  assert.ok(r.ok && r.dryRun); assert.strictEqual(r.handle, "airclip-360"); assert.strictEqual(SENT.length, 0);

  // --- Interruptor: solo con la clave ---
  e = env("off");
  const admin = async (cfg) => JSON.parse(await (await api.handleRequest(new Request("https://x/", { method: "POST", body: JSON.stringify({ autoAdmin: cfg }) }), e)).text());
  assert.deepStrictEqual([(await admin({})).pct, (await admin({ pct: 50 })).reason, (await admin({ pct: 50, KAPSO_API_KEY: "mala" })).reason], [0, "no_autorizado", "no_autorizado"]);
  assert.strictEqual((await admin({ pct: 30, KAPSO_API_KEY: "k" })).pct, 30); assert.strictEqual((await admin({ pct: "off", KAPSO_API_KEY: "k" })).pct, 0);

  console.log("primer-turno.test: ok");
})().catch((e) => { console.error(e); process.exit(1); });
