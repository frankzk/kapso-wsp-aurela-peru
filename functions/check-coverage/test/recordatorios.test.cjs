// Recordatorios v2: despedidas sin recordatorios, 3 (no 6) para quien nunca contesto, y recordatorios de compra a medias.
// Correr: node functions/check-coverage/test/recordatorios.test.cjs
const assert = require("assert");

const CONVS = {};          // conv -> mensajes
let EXEC = {};             // conv -> { status, step, stage }
const sentMsgs = [];
globalThis.fetch = async (url, opts = {}) => {
  const u = String(url);
  if (u.includes("/meta/whatsapp/") && u.includes("/messages") && (opts.method || "GET") === "POST") {
    const b = JSON.parse(opts.body); sentMsgs.push(b);
    return new Response(JSON.stringify({ messages: [{ id: "wamid.x" }] }));
  }
  if (u.includes("/meta/whatsapp/") && u.includes("/messages")) {
    const conv = decodeURIComponent(u.split("conversation_id=")[1].split("&")[0]);
    return new Response(JSON.stringify({ data: CONVS[conv] || [] }));
  }
  if (u.includes("/executions?")) {
    const conv = decodeURIComponent(u.split("whatsapp_conversation_id=")[1].split("&")[0]);
    const e = EXEC[conv];
    return new Response(JSON.stringify({ data: e ? [{ id: `ex-${conv}`, status: e.status, started_at: "2026-11-28T10:00:00Z", current_step: { identifier: e.step } }] : [] }));
  }
  if (u.includes("/workflow_executions/ex-")) {
    const conv = u.split("/workflow_executions/ex-")[1];
    return new Response(JSON.stringify({ data: { execution_context: { vars: { stage: (EXEC[conv] || {}).stage || "explorando" } } } }));
  }
  return new Response("{}");
};
require("../index.js");
const api = globalThis.__aurelaCheckCoverage;
const kv = () => { const m = new Map(); return { get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, v); }, m }; };
const now = () => Math.floor(Date.now() / 1000);
const inb = (text, minAgo, extra = {}) => ({ id: `i${Math.random()}`, type: "text", text: { body: text }, timestamp: String(now() - minAgo * 60), from: "51987654321", kapso: { direction: "inbound" }, ...extra });
const out = (text, minAgo) => ({ id: `o${Math.random()}`, type: "text", text: { body: text }, timestamp: String(now() - minAgo * 60), kapso: { direction: "outbound" } });
const env = () => ({ KAPSO_API_KEY: "k", TELEGRAM_BOT_TOKEN: "t", TELEGRAM_CHAT_ID: "1", KV: kv() });
const decide = async (edges, conv, e, vars = {}) => (await api.handleRequest(new Request("https://x/", { method: "POST", body: JSON.stringify({
  available_edges: edges, execution_context: { vars: { stage: "explorando", ...vars }, context: { conversation_id: conv }, system: { whatsapp_config: { phone_number_id: "1241790819006805" } } },
}) }), e)).json();
const coverage = async (conv, e, input = { district: "Miraflores", province: "Lima" }, workflow = "9c2ad1b6-c99c-432a-ba19-42882d07bd5d") => (await api.handleRequest(new Request("https://x/", { method: "POST", body: JSON.stringify({
  input, execution_context: { vars: {}, context: { conversation_id: conv }, system: { workflow_id: workflow } },
}) }), e)).json();
const index = async (e) => JSON.parse((await e.KV.get("carrito_index")) || "[]");
const age = async (e, conv, patch) => { const i = await index(e); Object.assign(i.find((x) => x.c === conv), patch); await e.KV.put("carrito_index", JSON.stringify(i)); };
const sweep = (e) => api.maybeSweepCarts(e, { force: true });

(async () => {
  // ---- Despedidas
  const bye = (t) => api.isGoodbye({ type: "text", text: { body: t } });
  for (const t of ["Gracias", "ok gracias", "Muchas gracias señorita", "Gracias por la oferta", "Igualmente", "La próxima semana le aviso", "yo te aviso", "Lo siento, será para la próxima.", "a fin de mes lo compro", "luego te escribo"]) assert.ok(bye(t), t);
  for (const t of ["ok", "listo", "si", "Miraflores", "Maria Lopez, Av Larco 123, gracias", "gracias, cuanto cuesta el envio?", "lo quiero para mas tarde hoy mismo", "Selected: Lima"]) assert.ok(!bye(t), t);
  assert.ok(!api.isGoodbye({ type: "image", kapso: { content: "gracias" } }));

  // ---- fu-terminal: quien se despide sale de la escalera; el resto sigue.
  let e = env();
  CONVS.c1 = [inb("Hola quiero info", 30), out("Promociones… ¿eres de Lima o de Provincia?", 29), inb("Gracias", 2)];
  assert.deepStrictEqual(await decide(["terminar", "seguir"], "c1", e), { next_edge: "terminar", reason: "cliente_se_despidio" });
  CONVS.c2 = [inb("Hola quiero info", 30), out("Promociones… ¿eres de Lima o de Provincia?", 29)];
  assert.deepStrictEqual(await decide(["terminar", "seguir"], "c2", e), { next_edge: "seguir" });
  CONVS.c3 = [inb("Hola", 30), out("¿eres de Lima o de Provincia?", 29), inb("gracias", 20), out("¡A ti!", 19), inb("mejor si, soy de Lima", 1)];
  assert.strictEqual((await decide(["terminar", "seguir"], "c3", e)).next_edge, "seguir", "si despues vuelve a escribir, ya no es despedida");
  assert.strictEqual((await decide(["terminar", "seguir"], "c1", e, { stage: "orden_creada" })).next_edge, "terminar");
  await e.KV.put("recordatorios_v2", "off");
  assert.deepStrictEqual(await decide(["terminar", "seguir"], "c1", e), { next_edge: "seguir" }, "apagado: comportamiento anterior");

  // ---- fu-org: tras el 3er recordatorio, quien nunca contesto no sigue; quien contesto algo, si.
  e = env();
  const ref = { kapso: { direction: "inbound", referral: { source_id: "1" } } };
  CONVS.n1 = [inb("Hola quiero info", 300, ref), out("presentacion", 299), out("recordatorio 1", 250), out("recordatorio 2", 200), out("recordatorio 3", 20)];
  assert.deepStrictEqual(await decide(["anuncio", "organico"], "n1", e), { next_edge: "organico", reason: "nunca_respondio" });
  CONVS.n2 = [inb("Hola quiero info", 300, ref), out("presentacion", 299), inb("Selected: Lima", 290), out("¿distrito?", 289), out("recordatorio 3", 20)];
  assert.deepStrictEqual(await decide(["anuncio", "organico"], "n2", e), { next_edge: "anuncio" });
  CONVS.n3 = [inb("Hola quiero info", 300, ref), out("presentacion", 299), inb("x", 280, { type: "reaction", text: undefined, kapso: { direction: "inbound", content: "Reacted with 👍" } }), out("recordatorio 3", 20)];
  assert.strictEqual((await decide(["anuncio", "organico"], "n3", e)).next_edge, "organico", "una reaccion no cuenta como respuesta");
  CONVS.n4 = [inb("Hola quiero info", 300), out("presentacion", 299)];
  assert.deepStrictEqual(await decide(["anuncio", "organico"], "n4", e), { next_edge: "organico" }, "sin anuncio: como antes");

  // ---- Compra a medias: registro al consultar cobertura (solo en el flujo de ventas).
  e = env();
  let r = await coverage("m1", e);
  assert.strictEqual(r.shippingMode, "contraentrega");
  let idx = await index(e);
  assert.deepStrictEqual([idx.length, idx[0].c, idx[0].m, idx[0].n], [1, "m1", "c", 0]);
  await coverage("m1", e); assert.strictEqual((await index(e)).length, 1, "no se duplica");
  await coverage("otro-flujo", e, { district: "Miraflores", province: "Lima" }, "banco-de-pruebas");
  await api.handleRequest(new Request("https://x/", { method: "POST", body: JSON.stringify({ input: { district: "Comas", province: "Lima" } }) }), e); // consulta suelta, sin conversacion
  assert.strictEqual((await index(e)).length, 1);
  r = await coverage("a1", e, { district: "Yurimaguas", province: "Alto Amazonas", region: "Loreto", shippingMethod: "shalom" });
  assert.strictEqual((await index(e)).find((x) => x.c === "a1").m, "a");

  // Aun no toca (el bot escribio hace 5 min): se reprograma para los 25 min.
  CONVS.m1 = [inb("Hola", 40), out("presentacion", 39), inb("Miraflores", 6), out("¿me confirmas nombre, dirección y referencia?", 5)];
  CONVS.a1 = [inb("Hola", 40), out("presentacion", 39), inb("Yurimaguas", 6), out("¿a qué agencia Shalom?", 5)];
  EXEC = { m1: { status: "waiting", step: "sales-agent" }, a1: { status: "waiting", step: "sales-agent" } };
  await age(e, "m1", { x: Date.now() - 1000 }); await age(e, "a1", { x: Date.now() - 1000 });
  let sw = await sweep(e);
  assert.strictEqual(sw.sent, 0); assert.strictEqual(sentMsgs.length, 0);
  assert.ok((await index(e)).find((x) => x.c === "m1").x > Date.now() + 15 * 60 * 1000);

  // Pasaron 30 min sin respuesta: primer recordatorio (con el producto y el texto segun el modo).
  await e.KV.put("last_product:m1", JSON.stringify({ title: "AirClip 360™ – Mini Ventilador Recargable con Clip" }));
  CONVS.m1[2] = inb("Miraflores", 31); CONVS.a1[2] = inb("Yurimaguas", 31);
  CONVS.m1[3] = out("¿me confirmas nombre, dirección y referencia?", 30); CONVS.a1[3] = out("¿a qué agencia Shalom?", 30);
  await age(e, "m1", { x: Date.now() - 1000 }); await age(e, "a1", { x: Date.now() - 1000 });
  const quiet = ((new Date().getUTCHours() + 24 - 5) % 24) < 7;
  sw = await sweep(e);
  if (!quiet) {
    assert.strictEqual(sw.sent, 2, JSON.stringify(sw) + JSON.stringify(await index(e)));
    const m1 = sentMsgs.find((m) => /AirClip/.test(m.text.body));
    assert.strictEqual(m1.to, "51987654321");
    assert.match(m1.text.body, /Tu \*AirClip 360™\* quedó a un paso[\s\S]*pago al recibir/); assert.ok(!/pedido/i.test(m1.text.body), "sin la palabra pedido");
    assert.ok(sentMsgs.some((m) => /encaminado/.test(m.text.body) && !/pago al recibir/.test(m.text.body)), "agencia: sin 'pago al recibir'");
    idx = await index(e);
    assert.strictEqual(idx.find((x) => x.c === "m1").n, 1);
    // Segundo y ultimo a las 3 h del anterior; despues sale de la lista.
    CONVS.m1 = [inb("Hola", 260), out("presentacion", 259), inb("Miraflores", 240), out("¿me confirmas nombre, dirección y referencia?", 215), out("recordatorio 1", 185)];
    await age(e, "m1", { x: Date.now() - 1000 });
    sentMsgs.length = 0;
    sw = await sweep(e);
    assert.strictEqual(sentMsgs.length, 1, JSON.stringify(sw) + JSON.stringify(await index(e))); assert.match(sentMsgs[0].text.body, /Sigo por aquí/);
    assert.ok(!(await index(e)).some((x) => x.c === "m1"), "con 2 recordatorios sale de la lista");
  }

  // Casos en los que NO se recuerda y la conversacion sale de la lista.
  const quita = async (conv, msgs, exec, why) => {
    const e2 = env(); await coverage(conv, e2); CONVS[conv] = msgs; EXEC = { [conv]: exec };
    await age(e2, conv, { x: Date.now() - 1000 }); sentMsgs.length = 0;
    const s2 = await sweep(e2);
    assert.strictEqual(sentMsgs.length, 0, conv); assert.strictEqual(s2.results[0].why, why, JSON.stringify(s2));
    assert.strictEqual((await index(e2)).length, 0, conv);
  };
  const base = [inb("Hola", 90), out("presentacion", 89), inb("Miraflores", 60)];
  await quita("q1", [...base, out("Listo, tu pedido quedó registrado. *Código de pedido:* #AUR901", 40)], { status: "waiting", step: "sales-agent" }, "ya_tiene_pedido");
  await quita("q2", [...base, out("¿me confirmas tus datos?", 50), inb("gracias, la próxima semana le aviso", 45), out("¡Dale!", 44)], { status: "waiting", step: "sales-agent" }, "se_despidio");
  await quita("q6", [...base, inb("soy alergica a lo sintetico, cual seria", 52), out("Por el momento no disponemos de modelos en 100% algodón. Si buscas otra cosa me avisas.", 50)], { status: "waiting", step: "sales-agent" }, "bot_no_tiene_lo_pedido");
  await quita("q3", [...base, out("¿me confirmas tus datos?", 50)], { status: "handoff", step: "sales-agent" }, "estado_handoff");
  await quita("q4", [...base, out("¿me confirmas tus datos?", 50)], { status: "waiting", step: "sales-agent", stage: "reclamo" }, "etapa_terminal");
  await quita("q5", [inb("Hola", 26 * 60), out("presentacion", 26 * 60 - 1), inb("Miraflores", 24 * 60), out("¿datos?", 24 * 60 - 1)], { status: "waiting", step: "sales-agent" }, "fuera_de_ventana");

  // En la escalera de seguimientos o con el cliente esperando respuesta del bot: se queda en la lista, sin enviar.
  e = env(); await coverage("k1", e); await coverage("k2", e);
  CONVS.k1 = [...base, out("¿me confirmas tus datos?", 50)]; CONVS.k2 = [...base, out("¿datos?", 50), inb("una consulta, llega a Comas?", 1)];
  EXEC = { k1: { status: "waiting", step: "fu-w2" }, k2: { status: "waiting", step: "sales-agent" } };
  await age(e, "k1", { x: Date.now() - 1000 }); await age(e, "k2", { x: Date.now() - 1000 }); sentMsgs.length = 0;
  await sweep(e);
  assert.strictEqual(sentMsgs.length, 0); assert.strictEqual((await index(e)).length, 2);

  // Nombre corto del producto: nunca cortado a media palabra ni terminado en un conector.
  assert.strictEqual(api.shortProductName("AirClip 360™ – Mini Ventilador Recargable con Clip y Pantalla LED"), "AirClip 360™");
  assert.strictEqual(api.shortProductName("PostureFit Brasier Corrector de Postura con Soporte Ergonómico en X"), "PostureFit Brasier Corrector");
  assert.strictEqual(api.shortProductName("Bóxer Confort"), "Bóxer Confort");
  assert.strictEqual(api.shortProductName("Fat‑Burn Shorts Reductores de Alta Compresión para Mujer"), "Fat‑Burn Shorts Reductores");
  assert.strictEqual(api.shortProductName("Bividi Camiseta de Alta Compresión"), "Bividi Camiseta de Alta Compresión");

  // Despedidas con muletilla al inicio ("A ok gracias", 03-12-2026).
  const g = (t) => api.isGoodbye({ type: "text", text: { body: t } });
  for (const t of ["A ok gracias", "Ah ok gracias", "a gracias", "Ok gracias", "gracias"]) assert.ok(g(t), t);
  for (const t of ["a ok", "a ver gracias que precio tiene?", "ah ok y cuanto cuesta"]) assert.ok(!g(t), t);
  assert.ok(!/pedido/i.test(api.cartReminderText(1, "c", "AirClip 360™")) && /tu \*AirClip 360™\*/.test(api.cartReminderText(1, "c", "AirClip 360™")));
  assert.match(api.cartReminderText(0, "c", ""), /^Hola 👋 Lo que estabas viendo quedó a un paso/);

  // Compuerta de 5 minutos y apagado de emergencia.
  e = env(); await coverage("g1", e);
  assert.strictEqual((await api.maybeSweepCarts(e)).ran, true);
  assert.deepStrictEqual(await api.maybeSweepCarts(e), { ran: false, reason: "compuerta" });
  await e.KV.put("recordatorios_v2", "off");
  assert.strictEqual((await sweep(e)).reason, "apagado");
  await coverage("g2", e); assert.ok(!(await index(e)).some((x) => x.c === "g2"), "apagado: no registra");

  console.log("OK: recordatorios v2" + (quiet ? " (horario de silencio: envios no probados)" : ""));
})().catch((err) => { console.error("FALLO:", err && err.stack || err); process.exit(1); });
