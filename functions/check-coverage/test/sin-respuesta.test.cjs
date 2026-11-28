// Red de seguridad "turno sin respuesta": al salir del agente (decision reintentar | continuar), si lo ultimo de la
// conversacion es un mensaje del cliente sin contestar, el flujo vuelve al agente. Una sola vez por mensaje.
// Correr: node functions/check-coverage/test/sin-respuesta.test.cjs
const assert = require("assert");

let pages = [];        // respuestas sucesivas de la API de mensajes (la ultima se repite)
let fetches = 0;
let apiOk = true;
globalThis.fetch = async (url) => {
  const u = String(url);
  if (u.includes("/meta/whatsapp/") && u.includes("/messages")) {
    fetches += 1;
    if (!apiOk) return new Response("{}", { status: 500 });
    const data = pages.length > 1 ? pages.shift() : pages[0];
    return new Response(JSON.stringify({ data }));
  }
  return new Response("{}");
};
require("../index.js");
const api = globalThis.__aurelaCheckCoverage;
const kv = () => { const m = new Map(); return { get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, v); }, m }; };
const now = () => Math.floor(Date.now() / 1000);
const inb = (text, ago = 5, extra = {}) => ({ id: `in-${text}-${ago}`, type: "text", text: { body: text }, timestamp: String(now() - ago), kapso: { direction: "inbound" }, ...extra });
const out = (text, ago = 3) => ({ id: `out-${text}`, type: "text", text: { body: text }, timestamp: String(now() - ago), kapso: { direction: "outbound" } });
const payload = (vars = {}) => ({
  available_edges: ["reintentar", "continuar"],
  execution_context: { vars: { stage: "explorando", ...vars }, context: { conversation_id: "conv-1" }, system: { whatsapp_config: { phone_number_id: "1241790819006805" } } },
});
const env = () => ({ KAPSO_API_KEY: "k", TELEGRAM_BOT_TOKEN: "t", TELEGRAM_CHAT_ID: "1", UNANSWERED_RECHECK_MS: 0, KV: kv() });
const decide = async (p, e) => (await api.routeFollowup(p, e)).json();

(async () => {
  // 1) El cliente dio sus datos y el agente cerro el turno sin escribirle: vuelve al agente. Una sola vez.
  let e = env();
  pages = [[out("¿me confirmas nombre completo, dirección y referencia?", 60), inb("Maria Lopez, Av Larco 123, frente al parque", 8)]];
  let r = await decide(payload(), e);
  assert.deepStrictEqual(r, { next_edge: "reintentar", reason: "turno_sin_respuesta" });
  r = await decide(payload(), e);
  assert.deepStrictEqual(r, { next_edge: "continuar" }, "mismo mensaje: no entra en bucle");
  // ...pero un mensaje NUEVO sin respuesta si vuelve a contar.
  pages = [[out("¿me confirmas tus datos?", 60), inb("Maria Lopez, Av Larco 123", 40), inb("hola? siguen ahi", 4)]];
  r = await decide(payload(), e);
  assert.strictEqual(r.next_edge, "reintentar");

  // 2) Lo normal: el bot ya respondio (presentacion, texto): sigue a los seguimientos.
  e = env();
  pages = [[inb("Hola quiero info", 20), out("🔥 Promociones disponibles… ¿eres de Lima o de Provincia?", 5)]];
  assert.deepStrictEqual(await decide(payload(), e), { next_edge: "continuar" });

  // 3) Acuse de cierre sin pregunta pendiente o reaccion: el silencio es correcto.
  pages = [[out("Listo, tu pedido quedó registrado.", 60), inb("gracias", 5)]];
  assert.strictEqual((await decide(payload(), env())).next_edge, "continuar");
  pages = [[out("¿Confirmas y registro tu pedido?", 60), inb("x", 5, { type: "reaction", text: undefined, kapso: { direction: "inbound", content: "Reacted with 👍" } })]];
  assert.strictEqual((await decide(payload(), env())).next_edge, "continuar");
  pages = [[out("¿eres de Lima o de Provincia?", 60), inb("x", 5, { type: "sticker", text: undefined })]];
  assert.strictEqual((await decide(payload(), env())).next_edge, "continuar");
  // Un "ok" a una pregunta pendiente SI espera respuesta.
  pages = [[out("¿Confirmas y registro tu pedido?", 60), inb("ok", 5)]];
  assert.strictEqual((await decide(payload(), env())).next_edge, "reintentar");

  // 4) Rechazo definitivo: se deja sin contestar a proposito, sin consultar nada.
  fetches = 0;
  pages = [[inb("ya no quiero, gracias", 5)]];
  for (const stage of ["no_interesado", "lead_perdido"]) assert.strictEqual((await decide(payload({ stage }), env())).next_edge, "continuar");
  assert.strictEqual(fetches, 0);
  // Con pedido creado o reclamo SI se contesta: el cliente confirmo y no recibio su codigo / reclamo sin respuesta.
  pages = [[out("¿Confirmas y registro tu pedido?", 60), inb("si", 6)]];
  assert.strictEqual((await decide(payload({ stage: "orden_creada" }), env())).next_edge, "reintentar");
  pages = [[inb("mi pedido llego roto, quiero mi dinero", 6)]];
  assert.strictEqual((await decide(payload({ stage: "reclamo" }), env())).next_edge, "reintentar");
  // ...salvo el "gracias" de despedida tras el pedido.
  pages = [[out("Listo, tu pedido quedó registrado. *Código de pedido:* #AUR1", 60), inb("gracias", 6)]];
  assert.strictEqual((await decide(payload({ stage: "orden_creada" }), env())).next_edge, "continuar");

  // 5) El envio del bot aparece en la segunda mirada (retraso del registro): no reintenta.
  pages = [[inb("Miraflores", 6)], [inb("Miraflores", 6), out("¡Genial, Miraflores! ¿me confirmas tus datos?", 1)]];
  assert.strictEqual((await decide(payload(), env())).next_edge, "continuar");

  // 6) Mensaje viejo, API caida, sin KV o apagado de emergencia: flujo normal.
  pages = [[inb("hola", 3 * 3600)]];
  assert.strictEqual((await decide(payload(), env())).next_edge, "continuar");
  pages = [[inb("hola", 5)]];
  apiOk = false; assert.strictEqual((await decide(payload(), env())).next_edge, "continuar"); apiOk = true;
  assert.strictEqual((await decide(payload(), { KAPSO_API_KEY: "k", UNANSWERED_RECHECK_MS: 0 })).next_edge, "continuar");
  e = env(); await e.KV.put("red_sin_respuesta", "off");
  assert.strictEqual((await decide(payload(), e)).next_edge, "continuar");

  // 7) El reintento de busqueda de siempre (pending_retry) no cambia y no consulta mensajes.
  fetches = 0;
  assert.deepStrictEqual(await decide(payload({ pending_retry: "1" }), env()), { next_edge: "reintentar" });
  assert.strictEqual(fetches, 0);

  console.log("OK: red de seguridad de turno sin respuesta");
})().catch((e) => { console.error("FALLO:", e && e.stack || e); process.exit(1); });
