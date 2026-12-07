// Primer turno sin modelo, lado del flujo: la decision "auto-route" y el "precio" que ya contesto la presentacion.
// Correr: node functions/check-coverage/test/primer-turno.test.cjs
const assert = require("assert");
let MSGS = [];
globalThis.fetch = async (url) => {
  const u = String(url);
  if (u.includes("/meta/whatsapp/") && u.includes("/messages")) return new Response(JSON.stringify({ data: MSGS }));
  return new Response("{}");
};
require("../index.js");
const api = globalThis.__aurelaCheckCoverage;
const kv = () => { const m = new Map(); return { get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, v); }, m }; };
const env = () => ({ KAPSO_API_KEY: "k", TELEGRAM_BOT_TOKEN: "t", TELEGRAM_CHAT_ID: "1", KV: kv() });
const now = () => Math.floor(Date.now() / 1000);
const inb = (text, secAgo, extra = {}) => ({ id: "i" + Math.random(), type: "text", text: { body: text }, timestamp: String(now() - secAgo), kapso: { direction: "inbound" }, ...extra });
const out = (text, secAgo, type = "text") => ({ id: "o" + Math.random(), type, text: { body: text }, timestamp: String(now() - secAgo), kapso: { direction: "outbound", content: text } });
const PROMOS = "🔥 Promociones disponibles:\n• 1 unidad: *S/ 89*\n\nPara dejártelo listo, ¿eres de *Lima* o de *Provincia*? 😊";
const decide = async (edges, vars = {}) => (await api.handleRequest(new Request("https://x/", { method: "POST", body: JSON.stringify({
  available_edges: edges, execution_context: { vars: { stage: "explorando", ...vars }, context: { conversation_id: "c1" }, system: { whatsapp_config: { phone_number_id: "1241790819006805" } } },
}) }), env())).json();
const AUTO = { presentacion_auto: "SI: el sistema ya le envio al cliente la presentacion completa de *AirClip 360™* (handle airclip-360; precio S/ 89)" };

(async () => {
  // --- auto-route ---
  const R = ["presentado", "agente"];
  assert.strictEqual((await decide(R, { auto_present: { ok: true, auto: true, sent: ["video", "precio", "promos"] } })).next_edge, "presentado");
  let d = await decide(R, { auto_present: { ok: false, auto: true, reason: "mensaje_con_contenido" } });
  assert.deepStrictEqual([d.next_edge, d.reason], ["agente", "mensaje_con_contenido"]);
  assert.strictEqual((await decide(R, {})).next_edge, "agente", "sin resultado del nodo: agente");
  assert.strictEqual((await decide(R, { auto_present: "ok" })).next_edge, "agente");
  assert.strictEqual((await decide(R, { auto_present: { ok: true } })).next_edge, "agente", "ok de la herramienta normal no cuenta");
  assert.strictEqual((await decide(R, { auto_present: { ok: true, auto: true, dryRun: true } })).next_edge, "agente");

  // --- "precio" enviado mientras salia la presentacion: ya quedo contestado ---
  const G = ["responder", "callar"];
  const pres = (promosAgo) => [inb("¡Hola! Quiero más información.", promosAgo + 14), out("Video", promosAgo + 10, "video"), out("Sí, lo tengo: *AirClip 360™*.", promosAgo + 8), out(PROMOS, promosAgo, "interactive")];
  MSGS = [...pres(6), inb("Precio", 9)]; // lo escribio antes de que salieran las promos
  d = await decide(G, AUTO); assert.deepStrictEqual([d.next_edge, d.reason], ["callar", "ya_respondido_por_la_presentacion"]);
  MSGS = [...pres(12), inb("que precio tiene?", 2)]; // 10 s despues de las promos
  assert.strictEqual((await decide(G, AUTO)).next_edge, "callar");
  MSGS = [...pres(60), inb("precio", 5)]; // 55 s despues: ya la pudo leer -> el agente contesta
  assert.strictEqual((await decide(G, AUTO)).next_edge, "responder");
  MSGS = [...pres(6), inb("Lima", 2)]; // respuesta real
  assert.strictEqual((await decide(G, AUTO)).next_edge, "responder");
  MSGS = [...pres(6), inb("precio para Chiclayo", 2)];
  assert.strictEqual((await decide(G, AUTO)).next_edge, "responder");
  MSGS = [...pres(8), inb("soy de Piura", 5), inb("precio", 2)]; // habia algo mas pendiente
  assert.strictEqual((await decide(G, AUTO)).next_edge, "responder");
  MSGS = [...pres(6), inb("Precio", 3)]; // la presentacion la hizo el agente (sin la variable): como siempre
  assert.strictEqual((await decide(G, {})).next_edge, "responder");
  assert.strictEqual((await decide(G, { presentacion_auto: "ninguna" })).next_edge, "responder");
  MSGS = [...pres(30), out("¡Genial! ¿A qué distrito?", 10), inb("precio", 2)]; // el ultimo mensaje nuestro ya no son las promos
  assert.strictEqual((await decide(G, AUTO)).next_edge, "responder");
  // El acuse de cierre de siempre no cambia.
  MSGS = [inb("hola", 100), out("Tu pedido quedó registrado.", 50), inb("gracias", 2)];
  assert.strictEqual((await decide(G, {})).next_edge, "callar");

  // Prueba escalera corta: la decision fu-cut corta a la mitad y deja seguir a la otra mitad.
  const E2 = ["escalera_larga", "escalera_corta"];
  const convs = Array.from({ length: 200 }, (_, i) => `q${i}`);
  const b = convs.find((c) => api.experimentBucket(`${c}:escalera`) < 50); const a = convs.find((c) => api.experimentBucket(`${c}:escalera`) >= 50);
  const cut = async (conv, pct) => { const e = env(); if (pct !== undefined) await e.KV.put("prueba_escalera_corta", pct);
    return (await api.handleRequest(new Request("https://x/", { method: "POST", body: JSON.stringify({ available_edges: E2, execution_context: { vars: {}, context: { conversation_id: conv } } }) }), e)).json(); };
  assert.strictEqual((await cut(b, "50")).next_edge, "escalera_corta"); assert.strictEqual((await cut(a, "50")).next_edge, "escalera_larga");
  assert.strictEqual((await cut(b)).next_edge, "escalera_larga", "sin interruptor: escalera normal"); assert.strictEqual((await cut(b, "off")).next_edge, "escalera_larga");
  console.log("OK: primer turno sin modelo (flujo)");
})().catch((err) => { console.error("FALLO:", err && err.stack || err); process.exit(1); });
