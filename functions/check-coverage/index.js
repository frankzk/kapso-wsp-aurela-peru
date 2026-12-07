async function handler(request, env) {
  return handleRequest(request, env || globalThis);
}

const CASH_ON_DELIVERY = {
  lima: ["lima metropolitana", "lima", "*"],
  callao: ["callao", "*"],
  ica: ["ica", "parcona", "la tinguina", "los aquijes", "subanjalla", "subtanjalla", "pisco", "chincha alta"],
  moquegua: ["moquegua", "samegua", "ilo"],
  tacna: ["tacna", "alto de la alianza", "ciudad nueva", "coronel gregorio albarracin lanchipa", "pocollay"],
  ayacucho: ["ayacucho", "san juan bautista", "carmen alto", "jesus nazareno", "andres avelino caceres dorregaray"],
  junin: ["huancayo", "el tambo", "chilca"],
  ancash: ["chimbote", "nuevo chimbote", "coishco", "huaraz"],
  arequipa: [
    "arequipa",
    "alto selva alegre",
    "cayma",
    "cerro colorado",
    "characato",
    "jacobo hunter",
    "mariano melgar",
    "miraflores",
    "paucarpata",
    "socabaya",
    "yanahuara",
    "jose luis bustamante y rivero",
  ],
  "la libertad": ["trujillo", "el porvenir", "la esperanza", "huanchaco", "moche", "victor larco herrera"],
  lambayeque: ["chiclayo", "jose leonardo ortiz", "la victoria", "lambayeque", "pimentel"],
  piura: ["piura", "castilla", "catacaos", "26 de octubre", "sullana", "talara"],
  puno: ["juliaca"],
  cajamarca: ["cajamarca", "banos del inca", "los banos del inca"],
  cusco: ["cusco"],
};

const SAFE_DISTRICT_LOCATION_INFERENCE = {
  chimbote: { province: "santa", region: "ancash" },
  "nuevo chimbote": { province: "santa", region: "ancash" },
  coishco: { province: "santa", region: "ancash" },
  santa: { province: "santa", region: "ancash" },
  huaraz: { province: "huaraz", region: "ancash" },
  casma: { province: "casma", region: "ancash" },
  huarmey: { province: "huarmey", region: "ancash" },
  caraz: { province: "huaylas", region: "ancash" },
  yungay: { province: "yungay", region: "ancash" },
  carhuaz: { province: "carhuaz", region: "ancash" },
  ica: { province: "ica", region: "ica" },
  parcona: { province: "ica", region: "ica" },
  "la tinguina": { province: "ica", region: "ica" },
  "los aquijes": { province: "ica", region: "ica" },
  subanjalla: { province: "ica", region: "ica" },
  subtanjalla: { province: "ica", region: "ica" },
  pisco: { province: "pisco", region: "ica" },
  "chincha alta": { province: "chincha", region: "ica" },
  moquegua: { province: "mariscal nieto", region: "moquegua" },
  samegua: { province: "mariscal nieto", region: "moquegua" },
  ilo: { province: "ilo", region: "moquegua" },
  tacna: { province: "tacna", region: "tacna" },
  "alto de la alianza": { province: "tacna", region: "tacna" },
  "ciudad nueva": { province: "tacna", region: "tacna" },
  "coronel gregorio albarracin lanchipa": { province: "tacna", region: "tacna" },
  pocollay: { province: "tacna", region: "tacna" },
  ayacucho: { province: "huamanga", region: "ayacucho" },
  "san juan bautista": { province: "huamanga", region: "ayacucho" },
  "carmen alto": { province: "huamanga", region: "ayacucho" },
  "jesus nazareno": { province: "huamanga", region: "ayacucho" },
  "andres avelino caceres dorregaray": { province: "huamanga", region: "ayacucho" },
  huancayo: { province: "huancayo", region: "junin" },
  "el tambo": { province: "huancayo", region: "junin" },
  chilca: { province: "huancayo", region: "junin" },
  chiclayo: { province: "chiclayo", region: "lambayeque" },
  "jose leonardo ortiz": { province: "chiclayo", region: "lambayeque" },
  lambayeque: { province: "lambayeque", region: "lambayeque" },
  pimentel: { province: "chiclayo", region: "lambayeque" },
  juliaca: { province: "san roman", region: "puno" },
  piura: { province: "piura", region: "piura" },
  castilla: { province: "piura", region: "piura" },
  catacaos: { province: "piura", region: "piura" },
  "26 de octubre": { province: "piura", region: "piura" },
  sullana: { province: "sullana", region: "piura" },
  talara: { province: "talara", region: "piura" },
  trujillo: { province: "trujillo", region: "la libertad" },
  "el porvenir": { province: "trujillo", region: "la libertad" },
  "la esperanza": { province: "trujillo", region: "la libertad" },
  huanchaco: { province: "trujillo", region: "la libertad" },
  moche: { province: "trujillo", region: "la libertad" },
  "victor larco herrera": { province: "trujillo", region: "la libertad" },
  arequipa: { province: "arequipa", region: "arequipa" },
  "alto selva alegre": { province: "arequipa", region: "arequipa" },
  cayma: { province: "arequipa", region: "arequipa" },
  "cerro colorado": { province: "arequipa", region: "arequipa" },
  characato: { province: "arequipa", region: "arequipa" },
  "jacobo hunter": { province: "arequipa", region: "arequipa" },
  "mariano melgar": { province: "arequipa", region: "arequipa" },
  paucarpata: { province: "arequipa", region: "arequipa" },
  socabaya: { province: "arequipa", region: "arequipa" },
  yanahuara: { province: "arequipa", region: "arequipa" },
  "jose luis bustamante y rivero": { province: "arequipa", region: "arequipa" },
  cajamarca: { province: "cajamarca", region: "cajamarca" },
  "banos del inca": { province: "cajamarca", region: "cajamarca" },
  "los banos del inca": { province: "cajamarca", region: "cajamarca" },
  cusco: { province: "cusco", region: "cusco" },
};

const LIMA_METRO_DISTRICTS = new Set([
  "barranco", "brena", "cercado de lima", "jesus maria", "la victoria", "lima",
  "lince", "magdalena del mar", "miraflores", "pueblo libre", "rimac",
  "san borja", "san isidro", "san luis", "san miguel", "santiago de surco", "surco", "surquillo",
  "ancon", "carabayllo", "comas", "independencia", "los olivos", "puente piedra",
  "san martin de porres", "smp", "santa rosa",
  "ate", "ate vitarte", "vitarte", "chaclacayo", "cieneguilla", "el agustino",
  "lurigancho-chosica", "lurigancho", "chosica", "san juan de lurigancho", "sjl", "santa anita",
  "chorrillos", "lurin", "pachacamac", "pucusana", "punta hermosa", "punta negra",
  "san bartolo", "san juan de miraflores", "sjm", "santa maria del mar",
  "villa el salvador", "ves", "villa maria del triunfo", "vmt"
]);

const LIMA_METRO_PHRASES = [
  "san juan de lurigancho", "san juan de miraflores", "san martin de porres",
  "villa maria del triunfo", "villa el salvador", "santiago de surco",
  "lurigancho chosica", "magdalena del mar", "santa maria del mar", "san felipe",
  "pueblo libre", "cercado de lima", "centro de lima", "san isidro", "san borja",
  "san luis", "san miguel", "la molina", "la victoria", "los olivos",
  "el agustino", "jesus maria", "santa anita", "santa rosa", "puente piedra",
  "punta hermosa", "punta negra", "san bartolo", "canto grande", "pte piedra",
  "villa maria"
];

const LIMA_METRO_TOKENS = new Set([
  "barranco", "brena", "chorrillos", "surquillo", "lince", "miraflores", "surco",
  "rimac", "ancon", "carabayllo", "comas", "independencia", "ate", "chaclacayo",
  "cieneguilla", "lurin", "pachacamac", "pucusana", "chosica", "lurigancho",
  "vitarte", "huaycan", "campoy", "zarate", "huascar", "bayovar", "chacarilla",
  "higuereta", "monterrico", "collique", "salamanca", "ceres", "huachipa",
  "manchay", "maranga", "magdalena", "molina", "olivos", "agustino", "cercado",
  "victoria", "porres", "porras", "sjl", "smp", "vmt", "ves", "sjm",
  "corpac", "orrantia", "caminos", "salaverry", "cavenecia", "huallamarca"
]);

const LIMA_FUZZY_WORDS = [
  "chorrillos", "surquillo", "miraflores", "carabayllo", "independencia",
  "chaclacayo", "cieneguilla", "pachacamac", "pucusana", "lurigancho",
  "chosica", "vitarte", "magdalena", "molina", "olivos", "agustino",
  "cercado", "santiago", "comas", "rimac", "ancon", "brena",
  "san isidro", "san borja", "san miguel", "jesus maria", "chacarilla", "monterrico",
  "higuereta", "salamanca", "huachipa", "manchay", "maranga", "orrantia", "cavenecia",
  "huallamarca", "salaverry", "caminos", "corpac"
];

const CALLAO_TOKENS = new Set(["callao", "ventanilla", "bellavista", "pachacutec", "oquendo"]);
const CALLAO_PHRASES = ["la perla", "la punta", "carmen de la legua", "carmen de la lengua", "mi peru"];
const CALLAO_FUZZY_WORDS = ["callao", "ventanilla", "bellavista"];

const DISTRICT_LOCATION_HINTS = {
  ...SAFE_DISTRICT_LOCATION_INFERENCE,
  miraflores: { province: "lima", region: "lima" },
  "santiago de surco": { province: "lima", region: "lima" },
  "san isidro": { province: "lima", region: "lima" },
  "san borja": { province: "lima", region: "lima" },
  "san miguel": { province: "lima", region: "lima" },
  "los olivos": { province: "lima", region: "lima" },
  callao: { province: "callao", region: "callao" }
};

const LIMA_ZONE_TO_DISTRICT = {
  corpac: "san isidro",
  orrantia: "san isidro",
  cavenecia: "san isidro",
  huallamarca: "san isidro",
  caminos: "san isidro",
  salaverry: "san isidro",
  chacarilla: "santiago de surco",
  monterrico: "santiago de surco",
  higuereta: "santiago de surco",
  maranga: "san miguel",
  salamanca: "ate",
  ceres: "ate",
  huaycan: "ate",
  huachipa: "lurigancho",
  manchay: "pachacamac",
  zarate: "san juan de lurigancho",
  campoy: "san juan de lurigancho",
  bayovar: "san juan de lurigancho",
  huascar: "san juan de lurigancho",
  collique: "comas",
  "san felipe": "jesus maria"
};

const LIMA_ZONE_ALIASES = {
  chacarrilla: "chacarilla",
  chacarila: "chacarilla",
  chacarillaa: "chacarilla",
  monterico: "monterrico",
  monterrico: "monterrico",
  monterriko: "monterrico",
  higareta: "higuereta",
  higuereyta: "higuereta",
  higuiereta: "higuereta",
  corpac: "corpac",
  corpak: "corpac",
  corpack: "corpac",
  orrantia: "orrantia",
  orrantya: "orrantia",
  orrantiah: "orrantia",
  cavenecia: "cavenecia",
  cavenesia: "cavenecia",
  cavenecya: "cavenecia",
  huallamarca: "huallamarca",
  wallamarca: "huallamarca",
  huayamarka: "huallamarca",
  salaberry: "salaverry",
  salavery: "salaverry",
  salavery: "salaverry",
  camimos: "caminos",
  caminos: "caminos",
  sanisidro: "san isidro",
  "san izidro": "san isidro",
  "san isidoro": "san isidro",
  monterricoo: "monterrico",
  huachipa: "huachipa",
  huachhipa: "huachipa",
  manchai: "manchay",
  salamnca: "salamanca",
  maranca: "maranga",
  jesusmaria: "jesus maria"
};

if (typeof addEventListener === "function") {
  addEventListener("fetch", (event) => event.respondWith(handleRequest(event.request, globalThis)));
}

async function handleRequest(request, env = globalThis) {
  const payload = await readJson(request);
  const response = await handlePayload(payload, env);
  try { await registerCart(payload, response, env); } catch { /* el registro nunca frena la respuesta */ }
  return response;
}

async function handlePayload(payload, env) {
  if (payload.carritoDebug || payload.carritoSweep) {
    const out = payload.carritoSweep ? await maybeSweepCarts(env, { force: true }) : { ran: false };
    const index = env?.KV ? await cartIndex(env) : [];
    return json({ ok: true, sweep: out, pendientes: index.length, vencen_ya: index.filter((e) => Number(e.x || 0) <= Date.now()).length, activo: await remindersV2(env) });
  }

  if (payload.watchdogDebug || payload.watchdogSeed || payload.forceSweep) {
    return watchdogAdmin(payload, env);
  }

  // Admin: disparar el digest diario manualmente (force ignora compuerta/hora).
  if (payload.forceDigest || payload.digestDebug) {
    return json(await maybeRunDailyDigest(env, { force: Boolean(payload.forceDigest) }));
  }

  if (Array.isArray(payload.available_edges)) {
    const routed = await routeFollowup(payload, env);
    try { await maybeRunWatchdog(env); } catch {}
    try { await maybeRunDailyDigest(env); } catch {}
    return routed;
  }

  const input = unwrapInput(payload);
  let region = normalizePlace(input.region || input.departamento || input.department);
  let province = normalizePlace(input.province || input.provincia || input.city);
  let district = normalizePlace(input.district || input.distrito || input.zone);
  const address = normalizePlace(input.address || input.direccion || "");
  const shalomAgency = String(input.shalomAgency || input.agenciaShalom || input.shalom_agency || "").trim();

  district = canonicalizeLimaPlace(district);
  province = canonicalizeLimaPlace(province);
  region = canonicalizeLimaPlace(region);

  const normalizedLimaLocation = normalizeLimaLocation({ region, province, district });
  region = normalizedLimaLocation.region;
  province = normalizedLimaLocation.province;
  district = normalizedLimaLocation.district;

  const inferredLocation = inferLocationFromDistrict({ region, province, district });
  if (inferredLocation) {
    region = region || inferredLocation.region;
    province = province || inferredLocation.province;
  }

  const shippingText = [address, input.shippingMethod, input.metodoEnvio, input.courier, input.agency, shalomAgency].join(" ");
  const selectedCourier = detectCourier(shippingText);
  const locationIssue = detectLocationInconsistency({ region, province, district });
  if (locationIssue) {
    return json({
      cashOnDelivery: false,
      shippingMode: "needs_location_confirmation",
      locationInconsistent: true,
      shouldAskLocationConfirmation: true,
      normalized: { district, province, region },
      suggested: locationIssue.suggested,
      message: locationIssue.message,
    });
  }

  const cod = hasCashOnDelivery({ region, province, district });
  if (cod && !selectedCourier) {
    const isLimaMetro = region === "lima" || province === "lima" || region === "callao"
      || province === "callao" || isLimaMetroDistrict(district) || isCallaoDistrict(district);
    return json({
      cashOnDelivery: true,
      shippingMode: "contraentrega",
      requiresDni: false,
      requiresAdvance: false,
      advanceAmount: 0,
      couriers: [],
      normalized: { district, province, region },
      sameDayUrgent: isLimaMetro ? sameDayUrgentInfo() : null,
      calendarioReparto: isLimaMetro ? deliveryCalendar() : null,
      message: "Zona con pago contraentrega. Puede pagar al recibir en efectivo o Yape.",
    });
  }

  if (selectedCourier === "shalom") {
    return json({
      cashOnDelivery: false,
      shippingMode: "agencia",
      courier: "Shalom",
      requiresDni: true,
      requiresAdvance: true,
      advanceAmount: 30,
      paymentRecipient: "Grupo GF SAC",
      yapePhone: "930 555 309",
      requiresFullPrepayment: false,
      balancePayment: "before_pickup",
      requiresShalomAgency: true,
      shalomAgency: shalomAgency || "",
      requiresVoucherBeforeConfirmation: true,
      shouldCreateOrder: false,
      normalized: { district, province, region },
      message: shalomAgency
        ? `Listo, lo enviamos a la agencia Shalom: ${shalomAgency}.\nPara separar tu pedido solo se hace un adelanto de S/30 que *va a cuenta del total* (el saldo lo pagas antes de recoger, cuando te llegue tu guía).\nYape: Grupo GF SAC (razón social de Aurela)\n📱 930 555 309\nTambién necesito el DNI del titular que recogerá.\nApenas me envíes el voucher, te confirmo el despacho con tu código de seguimiento Shalom ✅`
        : "Perfecto 🙌\nSí podemos enviarlo por Shalom. Para dejarlo encaminado, dime a qué agencia/oficina de Shalom deseas que llegue.\nSolo se separa con un adelanto de S/30 que *va a cuenta del total* (el saldo lo pagas antes de recoger, cuando te llegue tu guía) y con el voucher te confirmo el despacho ✅"
    });
  }

  if (selectedCourier === "olva") {
    return json({
      cashOnDelivery: false,
      shippingMode: "agencia",
      courier: "Olva Courier",
      requiresDni: false,
      requiresAdvance: false,
      advanceAmount: 0,
      requiresFullPrepayment: true,
      requiresExactAddress: true,
      requiresVoucherBeforeConfirmation: true,
      shouldCreateOrder: false,
      paymentRecipient: "Grupo GF SAC",
      yapePhone: "930 555 309",
      normalized: { district, province, region },
      message: "Perfecto 😊\nPor Olva Courier el pago es anticipado completo.\nPuedes realizarlo al Yape:\nGrupo GF SAC\n📱 930 555 309\nCuando lo realices, envíame el voucher o captura para continuar con la confirmación ✅"
    });
  }

  return json({
    cashOnDelivery: false,
    shippingMode: "agencia",
    requiresDni: true,
    requiresAdvance: true,
    advanceAmount: 30,
    courier: "Shalom",
    couriers: ["Shalom", "Olva"],
    paymentRecipient: "Grupo GF SAC",
    yapePhone: "930 555 309",
    requiresVoucherBeforeConfirmation: true,
    shouldCreateOrder: false,
    requiresShalomAgency: true,
    nextAction: "ask_shalom_agency",
    normalized: { district, province, region },
    message: "Sí, podemos enviarlo por Shalom 🙌\nPara dejarlo encaminado, dime a qué agencia/oficina de Shalom deseas que llegue.\nSolo se separa con un adelanto de S/30 que *va a cuenta del total* (el saldo lo pagas antes de recoger, cuando te llegue tu guía) y con el voucher te confirmo el despacho ✅"
  });
}

const FOLLOWUP_TERMINAL_MARKERS = [
  "orden creada", "orden_creada", "lead_perdido", "lead perdido", "handoff",
  "derivad", "no_interes", "no interes", "reclamo", "molesto", "cancel"
];

// Freno de recordatorios por NUMERO (cross-conversacion): si un cliente tiene
// varias conversaciones abiertas, cada una corre su propia escalera y lo
// "revienta" con recordatorios paralelos. Modelo de titularidad: una sola
// conversacion "duena" manda los recordatorios de ese numero; las demas se
// suprimen (ruta "esperar") mientras la duena siga activa. La titularidad se
// renueva con cada envio y caduca tras FU_OWNER_WINDOW_MS de silencio (cubre el
// gap maximo del ladder, 16h->23h = 7h), asi la duena la conserva toda su
// escalera. Si no viene id de conversacion, cae a un anti-rafaga corto por
// numero (evita textos simultaneos sin alterar la cadencia de una sola).
const FU_OWNER_WINDOW_MS = 8 * 60 * 60 * 1000; // 8 h
const FU_BURST_MS = 10 * 60 * 1000;            // 10 min (respaldo sin id)
const FU_OWNER_TTL_S = 30 * 60 * 60;           // 30 h

function extractCustomerPhone(payload, ctx) {
  const c = isPlainObject(ctx.context) ? ctx.context : {};
  let phone = c.phone_number || c.phone || "";
  if (!phone) {
    const msgs = (payload.whatsapp_context && Array.isArray(payload.whatsapp_context.messages)) ? payload.whatsapp_context.messages : [];
    for (let i = msgs.length - 1; i >= 0; i -= 1) {
      const m = msgs[i] || {};
      const dir = m.direction || (m.kapso && m.kapso.direction);
      if (dir === "inbound" && (m.from || m.phone_number)) { phone = m.from || m.phone_number; break; }
    }
  }
  return String(phone || "").replace(/[^\d]/g, "");
}

function extractConversationId(payload, ctx) {
  const c = isPlainObject(ctx.context) ? ctx.context : {};
  const sys = isPlainObject(ctx.system) ? ctx.system : {};
  const cands = [
    c.conversation_id, c.whatsapp_conversation_id, c.conversationId,
    sys.conversation_id, sys.execution_id, sys.flow_execution_id, sys.executionId,
    ctx.conversation_id, ctx.execution_id,
    payload.conversation_id, payload.execution_id,
  ];
  for (const v of cands) { if (v && typeof v === "string") return v; }
  const msgs = (payload.whatsapp_context && Array.isArray(payload.whatsapp_context.messages)) ? payload.whatsapp_context.messages : [];
  for (let i = msgs.length - 1; i >= 0; i -= 1) {
    const m = msgs[i] || {};
    const id = (m.kapso && m.kapso.whatsapp_conversation_id) || m.whatsapp_conversation_id;
    if (id) return String(id);
  }
  return "";
}

async function followupThrottleAllows(env, phone, convId, nowMs) {
  if (!env || !env.KV || !phone) return true; // sin KV/telefono: no frenar (comportamiento previo)
  const key = `fu_owner:${phone}`;
  try {
    const raw = await env.KV.get(key);
    let owner = null;
    if (raw) { try { owner = JSON.parse(raw); } catch { owner = null; } }
    const fresh = Boolean(owner && owner.ts && (nowMs - Number(owner.ts)) <= FU_OWNER_WINDOW_MS);
    if (convId) {
      // Otra conversacion es la duena y sigue activa -> suprimir esta.
      if (fresh && owner.cid && owner.cid !== convId) return false;
      await env.KV.put(key, JSON.stringify({ cid: convId, ts: nowMs }), { expirationTtl: FU_OWNER_TTL_S });
      return true;
    }
    // Sin id de conversacion: anti-rafaga (no manda dos recordatorios al mismo
    // numero en <10 min, aunque vengan de hilos distintos).
    if (fresh && (nowMs - Number(owner.ts)) < FU_BURST_MS) return false;
    await env.KV.put(key, JSON.stringify({ cid: (owner && owner.cid) || "", ts: nowMs }), { expirationTtl: FU_OWNER_TTL_S });
    return true;
  } catch {
    return true; // ante error, no frenar
  }
}

// ----- Ahorro de mensajes de servicio (30-10-2026) -----
// Meta cobra cada mensaje de servicio, salvo en las conversaciones que llegan por un anuncio Click-to-WhatsApp
// (gratis 72 h). En la semana del 22 al 29-10 se cobraron 2268, todos de conversaciones sin anuncio (242 de 318
// desde el boton de WhatsApp de la web). Dos decisiones del flujo usan esto:
//   anuncio | organico  (fu-org, tras el 3er seguimiento): las organicas terminan ahi, sin fotos ni mas textos.
//   responder | callar  (ack-guard, antes del agente): un "ok"/"gracias"/emoji de cierre, sin pregunta pendiente
//                        del bot, no se contesta (el flujo sigue como si el agente hubiera respondido).
const ORIGIN_CACHE_TTL_S = 3 * 24 * 3600;
const CLOSING_ACKS = new Set([
  "ok", "oka", "okey", "okay", "oki", "okis", "okk", "listo", "lista", "gracias", "muchas gracias", "mil gracias",
  "ok gracias", "okey gracias", "gracias ok", "listo gracias", "gracias listo", "perfecto", "perfecto gracias",
  "entendido", "entendido gracias", "vale", "genial", "excelente", "de nada", "igualmente", "bendiciones", "saludos",
  "buenas noches", "chau", "chao", "gracias amiga", "gracias amigo", "gracias senorita", "ya gracias", "ok listo",
]);
const ACK_GUARD_ACTIVE_STAGES = ["datos_envio", "esperando_confirmacion", "esperando_variante"];

function ackKey(text) {
  return String(text || "")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
}

function msgText(m) {
  return String(m?.text?.body || m?.button?.text || m?.interactive?.button_reply?.title || m?.kapso?.content || m?.content || "");
}

function isClosingAck(m) {
  if (!m) return false;
  if (m.type === "reaction" || /^reacted with /i.test(msgText(m))) return true;
  if (m.type && !["text", "reaction"].includes(m.type)) return false; // botones, fotos, audios: siempre al agente
  const raw = msgText(m).trim();
  if (!raw) return false;
  const k = ackKey(raw);
  if (!k) return true; // solo emojis o signos
  return CLOSING_ACKS.has(k);
}

// ----- Recordatorios v2 (28-11-2026) -----
// 1) Compra a medias: el cliente ya dio su ubicacion (el agente consulto cobertura) y dejo de contestar. Esa
//    conversacion queda detenida dentro del agente, donde la escalera de seguimientos no corre. Un barrido (cada 5 min,
//    montado sobre el trafico de decisiones) le manda hasta 2 recordatorios: a los 25 min y a las 3 h del ultimo
//    mensaje del bot. Nada si ya hay pedido, si lo atiende una persona, si se despidio o si pasaron 23 h.
// 2) Despedida: quien cierra con "gracias", "la proxima semana", "yo te aviso"... no recibe recordatorios.
// 3) Quien nunca contesto tras la presentacion recibe 3 recordatorios, no 6.
// Apagado de emergencia sin desplegar: KV recordatorios_v2 = "off" (vuelve el comportamiento anterior).
const SALES_WORKFLOW_ID = "9c2ad1b6-c99c-432a-ba19-42882d07bd5d";
const SALES_PHONE_NUMBER_ID = "1241790819006805";
const CART_INDEX_KEY = "carrito_index";
const CART_SWEEP_EVERY_MS = 5 * 60 * 1000;
const CART_DELAYS_MS = [25 * 60 * 1000, 3 * 60 * 60 * 1000]; // desde el ultimo mensaje del bot
const CART_MAX_PER_SWEEP = 3;
const CART_WINDOW_MS = 23 * 60 * 60 * 1000;  // ventana de WhatsApp desde el ultimo mensaje del cliente
const CART_MAX_AGE_MS = 30 * 60 * 60 * 1000;
const CART_INDEX_MAX = 400;
const CART_INDEX_TTL_S = 2 * 24 * 3600;
const CART_RETRY_MS = 10 * 60 * 1000;

async function remindersV2(env) {
  try { return !(env?.KV && (await env.KV.get("recordatorios_v2")) === "off"); } catch { return true; }
}

const FAREWELL_ACKS = new Set([
  "igualmente", "de nada", "bendiciones", "saludos", "buenas noches", "chau", "chao", "hasta luego", "nos vemos",
  "cuidese", "cuidate", "que tenga buen dia", "buen dia igualmente",
]);
const THANKS_RE = /^(?:(?:a|ah|aa|aah|oh|ahh) )?(muchas |mil |muchisimas |ok |oka |okey |ya |listo |bueno |esta bien |bien |perfecto |vale )?gracias( (amiga|amigo|senorita|srta|joven|linda|bendiciones|igualmente|saludos|por la informacion|por la info|por la oferta|por todo|por su atencion|por tu atencion|muy amable|ok|listo))*$/;
const POSTPONE_RE = /\b(proxima semana|otro dia|otra oportunidad|otra ocasion|otro momento|mas adelante|(mas tarde|luego|despues) (te |le |les )?(aviso|escribo|confirmo|hablo|llamo)|sera para la proxima|para la proxima|(te|le|les|yo) aviso|me estare comunicando|yo me comunico|me comunico con|yo (te|le|les) escribo|lo voy a pensar|lo pensare|voy a pensarlo|a fin de mes|fin de mes|la quincena|cuando cobre|cuando me paguen)\b/;

function isGoodbye(m) {
  if (!m || (m.type && m.type !== "text")) return false;
  const raw = msgText(m);
  if (!raw.trim() || raw.includes("?")) return false; // una pregunta nunca es despedida
  const k = ackKey(raw);
  if (!k || k.split(" ").length > 14) return false;
  return FAREWELL_ACKS.has(k) || THANKS_RE.test(k) || POSTPONE_RE.test(k);
}

const msgDir = (m) => m?.kapso?.direction || m?.direction;

async function customerSaidGoodbye(payload, env) {
  const msgs = await liveConversationMessages(payload, env, { limit: 12 });
  if (!msgs || !msgs.length) return false;
  const lastIn = [...msgs].reverse().find((m) => msgDir(m) === "inbound" && m.type !== "reaction");
  return isGoodbye(lastIn);
}

async function customerNeverEngaged(payload, env) {
  const msgs = await liveConversationMessages(payload, env, { limit: 40 });
  if (!msgs || !msgs.length || msgs.length >= 40) return false;
  const firstOut = msgs.findIndex((m) => msgDir(m) === "outbound");
  if (firstOut < 0) return false;
  return !msgs.slice(firstOut + 1).some((m) => msgDir(m) === "inbound" && m.type !== "reaction");
}

async function cartIndex(env) {
  try { const raw = await env.KV.get(CART_INDEX_KEY); const v = raw ? JSON.parse(raw) : []; return Array.isArray(v) ? v : []; } catch { return []; }
}

// El agente consulto cobertura dentro del flujo de ventas: la conversacion entra a la lista de compras a medias.
async function registerCart(payload, response, env) {
  if (!env?.KV || Array.isArray(payload.available_edges)) return;
  const ctx = isPlainObject(payload.execution_context) ? payload.execution_context : null;
  if (!ctx) return;
  const sys = isPlainObject(ctx.system) ? ctx.system : {};
  const conv = isPlainObject(ctx.context) ? String(ctx.context.conversation_id || "") : "";
  if (!conv || (sys.workflow_id || sys.flow_id) !== SALES_WORKFLOW_ID) return;
  let body = null;
  try { body = await response.clone().json(); } catch { return; }
  const mode = body && body.shippingMode;
  if (mode !== "contraentrega" && mode !== "agencia") return;
  if (!(await remindersV2(env))) return;
  const now = Date.now();
  const index = (await cartIndex(env)).filter((e) => e && e.c !== conv && now - Number(e.t || 0) < CART_MAX_AGE_MS);
  index.push({ c: conv, m: mode === "agencia" ? "a" : "c", n: 0, t: now, x: now + CART_DELAYS_MS[0] });
  await env.KV.put(CART_INDEX_KEY, JSON.stringify(index.slice(-CART_INDEX_MAX)), { expirationTtl: CART_INDEX_TTL_S });
}

// Nombre corto para mencionarlo en un mensaje: la parte antes del guion; si aun es larga, se corta en
// una palabra completa (nunca a media palabra) y sin terminar en un conector suelto.
const BOT_NO_TIENE_RE = /\b(no (disponemos de|contamos con|tenemos|manejamos|vendemos) (ese|esa|esos|esas|otro|otra|otros|otras|modelos?|tallas?|color|colores|stock|productos?|mas|ningun[a-z]*)|por el momento no (disponemos|contamos|tenemos)|sin stock|agotad[oa]s?)\b/;
function shortProductName(title, max = 34) {
  const base = String(title || "").split(/\s[-–—]\s|:\s/)[0].replace(/\s+/g, " ").trim();
  if (base.length <= max) return base;
  const words = base.split(" ");
  const out = [];
  const cut = Math.min(max, 28); // al recortar se deja mas corto: asi no queda una frase a medias ("... de Alta")
  for (const w of words) {
    if ((out.concat(w).join(" ")).length > cut) break;
    out.push(w);
  }
  while (out.length > 1 && /^(de|del|la|el|los|las|con|para|y|en|a|por|sin)$/i.test(out[out.length - 1])) out.pop();
  return out.join(" ") || base.slice(0, max);
}

function cartReminderText(n, mode, product) {
  // Sin la palabra "pedido": quien no confirmo nada respondia "no he pedido" (03-12-2026).
  const tu = product ? `Tu *${product}*` : "Lo que estabas viendo";
  const tuMin = product ? `tu *${product}*` : "lo que estabas viendo";
  if (n === 0) {
    return mode === "a"
      ? `Hola 👋 ${tu} quedó a un paso 🙌 ¿Lo terminamos? Respóndeme por aquí y lo dejo encaminado.`
      : `Hola 👋 ${tu} quedó a un paso 🙌 ¿Lo terminamos? Respóndeme por aquí y lo dejo listo con *pago al recibir*.`;
  }
  return `Sigo por aquí 😊 Si gustas, te dejo listo ${tuMin} hoy mismo: me respondes por aquí y lo terminamos en un minuto.`;
}

// Un paso del barrido para una conversacion. Devuelve { remove: true } o la entrada actualizada.
async function cartStep(env, cfg, entry, now) {
  const keep = (x) => ({ ...entry, x });
  if (now - Number(entry.t || 0) > CART_MAX_AGE_MS) return { remove: true, why: "vieja" };
  const api = async (path, init) => {
    const res = await fetch(`${cfg.kapsoApiBase}${path}`, { ...(init || {}), headers: { "X-API-Key": cfg.kapsoApiKey, "Content-Type": "application/json" } });
    if (!res.ok) return null;
    try { return await res.json(); } catch { return null; }
  };
  const list = await api(`/meta/whatsapp/v24.0/${SALES_PHONE_NUMBER_ID}/messages?conversation_id=${encodeURIComponent(entry.c)}&limit=30`);
  if (!list || !Array.isArray(list.data)) return keep(now + CART_RETRY_MS);
  const msgs = list.data.slice().sort((a, b) => Number(a.timestamp || 0) - Number(b.timestamp || 0));
  const ins = msgs.filter((m) => msgDir(m) === "inbound" && m.type !== "reaction");
  const outs = msgs.filter((m) => msgDir(m) === "outbound");
  if (!ins.length || !outs.length) return { remove: true, why: "sin_mensajes" };
  const lastIn = ins[ins.length - 1];
  const lastOut = outs[outs.length - 1];
  const tsMs = (m) => Number(m.timestamp || 0) * 1000;
  if (now - tsMs(lastIn) > CART_WINDOW_MS) return { remove: true, why: "fuera_de_ventana" };
  if (outs.some((m) => /#AUR|c[oó]digo de pedido/i.test(msgText(m)))) return { remove: true, why: "ya_tiene_pedido" };
  if (isGoodbye(lastIn)) return { remove: true, why: "se_despidio" };
  // El bot le acaba de decir que no tiene lo que busca: recordarle "tu pedido" seria fuera de lugar.
  if (tsMs(lastOut) >= tsMs(lastIn) && BOT_NO_TIENE_RE.test(ackKey(msgText(lastOut)))) return { remove: true, why: "bot_no_tiene_lo_pedido" };

  const execs = await api(`/platform/v1/workflows/${SALES_WORKFLOW_ID}/executions?per_page=5&whatsapp_conversation_id=${encodeURIComponent(entry.c)}`);
  const exec = execs && Array.isArray(execs.data)
    ? execs.data.slice().sort((a, b) => String(b.started_at || "").localeCompare(String(a.started_at || "")))[0] : null;
  if (!exec) return keep(now + CART_RETRY_MS);
  if (exec.status !== "waiting") return { remove: true, why: `estado_${exec.status}` }; // la atiende una persona o termino
  const step = (exec.current_step && exec.current_step.identifier) || "";
  // En la escalera de seguimientos ya recibe recordatorios: se vuelve a mirar mas tarde por si regresa al agente.
  if (step !== "sales-agent") return keep(now + 30 * 60 * 1000);
  const detail = await api(`/platform/v1/workflow_executions/${exec.id}`);
  const stage = String(detail?.data?.execution_context?.vars?.stage || "").toLowerCase();
  if (FOLLOWUP_TERMINAL_MARKERS.some((marker) => stage.includes(marker))) return { remove: true, why: "etapa_terminal" };

  // El bot aun no contesta el ultimo mensaje del cliente: no es momento de recordar.
  if (tsMs(lastIn) > tsMs(lastOut)) return keep(now + CART_RETRY_MS);
  const n = Number(entry.n || 0);
  const due = tsMs(lastOut) + CART_DELAYS_MS[Math.min(n, CART_DELAYS_MS.length - 1)];
  if (now < due) return keep(due);
  if (isQuietHourPeru()) return keep(now + 30 * 60 * 1000);

  const digits = (v) => String(v || "").replace(/\D/g, "");
  const phone = digits(lastIn?.kapso?.phone_number || lastIn.from);
  const bsuid = ins.map((m) => m.from_user_id).find(Boolean);
  const dest = phone.length >= 9 ? { to: phone } : (bsuid ? { recipient: bsuid } : null);
  if (!dest) return { remove: true, why: "sin_destinatario" };
  let product = "";
  try {
    const lp = JSON.parse((await env.KV.get(`last_product:${entry.c}`)) || "null");
    product = lp && lp.title ? shortProductName(lp.title) : "";
  } catch { product = ""; }
  const sent = await api(`/meta/whatsapp/v24.0/${SALES_PHONE_NUMBER_ID}/messages`, {
    method: "POST",
    body: JSON.stringify({ messaging_product: "whatsapp", ...dest, type: "text", text: { preview_url: false, body: cartReminderText(n, entry.m, product) } }),
  });
  if (!sent || !sent.messages || !sent.messages[0] || !sent.messages[0].id) return { remove: true, why: "envio_fallo" };
  if (n + 1 >= CART_DELAYS_MS.length) return { remove: true, why: "recordatorios_completos", sent: true };
  return { ...entry, n: n + 1, x: now + CART_DELAYS_MS[n + 1], sent: true };
}

async function maybeSweepCarts(env, { force = false } = {}) {
  try {
    if (!env?.KV) return { ran: false, reason: "sin_kv" };
    const now = Date.now();
    if (!force) {
      const last = Number(await env.KV.get("carrito_sweep_at")) || 0;
      if (now - last < CART_SWEEP_EVERY_MS) return { ran: false, reason: "compuerta" };
    }
    await env.KV.put("carrito_sweep_at", String(now), { expirationTtl: 24 * 3600 });
    if (!(await remindersV2(env))) return { ran: false, reason: "apagado" };
    const cfg = await watchdogConfig(env);
    if (!cfg.kapsoApiKey) return { ran: false, reason: "sin_clave" };
    const due = (await cartIndex(env)).filter((e) => e && Number(e.x || 0) <= now).slice(0, CART_MAX_PER_SWEEP);
    if (!due.length) return { ran: true, processed: 0 };
    const results = [];
    for (const entry of due) {
      let r;
      try { r = await cartStep(env, cfg, entry, now); } catch { r = { ...entry, x: now + CART_RETRY_MS }; }
      results.push({ c: entry.c, r });
    }
    // Se relee la lista antes de escribir: mientras tanto pudo entrar otra conversacion.
    const fresh = await cartIndex(env);
    const next = [];
    for (const e of fresh) {
      const hit = results.find((x) => x.c === e.c);
      if (!hit) { next.push(e); continue; }
      if (hit.r.remove) continue;
      const { sent, why, ...rest } = hit.r;
      next.push(Number(e.t || 0) > Number(rest.t || 0) ? e : rest); // re-registrada durante el barrido: gana la nueva
    }
    await env.KV.put(CART_INDEX_KEY, JSON.stringify(next), { expirationTtl: CART_INDEX_TTL_S });
    return { ran: true, processed: results.length, sent: results.filter((x) => x.r.sent).length, results: results.map((x) => ({ c: x.c, why: x.r.why || null, sent: Boolean(x.r.sent) })) };
  } catch (error) {
    return { ran: false, reason: "error", error: String(error && error.message || error) };
  }
}

// ----- Red de seguridad: turno sin respuesta (28-11-2026) -----
// El agente puede cerrar su turno (complete_task) sin que al cliente le llegue nada: un modelo que llama la
// herramienta en vez de escribir, o una conversacion a medias que conserva instrucciones viejas tras un cambio de
// prompt/modelo. Antes eso era silencio hasta el primer recordatorio. Ahora, al salir del agente, si lo ULTIMO de la
// conversacion es un mensaje del cliente (no un acuse de cierre ni una reaccion), el flujo toma "reintentar":
// espera corta y vuelve al agente, que arma su contexto de nuevo y responde. Una sola vez por mensaje (marca en KV).
// Apagado de emergencia sin desplegar: KV red_sin_respuesta = "off".
const UNANSWERED_MAX_AGE_S = 30 * 60;
const UNANSWERED_MARK_TTL_S = 6 * 3600;
const UNANSWERED_RECHECK_MS = 2500;
// Un rechazo definitivo se deja sin contestar a proposito. Con pedido creado o reclamo NO se salta: si el cliente
// confirmo y no recibio su codigo, o reclama y no recibio respuesta, hay que contestarle.
const UNANSWERED_SKIP_STAGES = ["no_interes", "no interes", "lead_perdido", "lead perdido", "cancel"];

function lastUnansweredInbound(msgs) {
  if (!Array.isArray(msgs) || !msgs.length) return null;
  const dir = (m) => m?.kapso?.direction || m?.direction;
  const last = msgs[msgs.length - 1];
  if (dir(last) !== "inbound" || last.type === "sticker") return null;
  if (isClosingAck(last)) {
    // Un "ok"/"gracias"/reaccion solo se contesta si el bot habia dejado una pregunta pendiente.
    if (last.type === "reaction" || /^reacted with /i.test(msgText(last))) return null;
    const prevOut = [...msgs].reverse().find((m) => dir(m) === "outbound");
    if (!prevOut || !msgText(prevOut).includes("?")) return null;
  }
  return last;
}

async function turnLeftUnanswered(payload, env, vars) {
  if (!env?.KV) return false; // sin KV no hay como limitar a un reintento por mensaje
  const stage = String(vars?.stage || "").toLowerCase();
  if (UNANSWERED_SKIP_STAGES.some((marker) => stage.includes(marker))) return false;
  const { conversationId } = whatsappConversation(payload);
  if (!conversationId) return false;
  if ((await env.KV.get("red_sin_respuesta")) === "off") return false;
  const markOf = (m) => String(m.id || m.timestamp || "");
  const fresh = (m) => { const ts = Number(m.timestamp || 0); return ts > 0 && Date.now() / 1000 - ts <= UNANSWERED_MAX_AGE_S; };

  let last = lastUnansweredInbound(await liveConversationMessages(payload, env, { limit: 12 }));
  if (!last || !fresh(last)) return false;
  const key = `sin_resp:${conversationId}`;
  if ((await env.KV.get(key)) === markOf(last)) return false; // ya se reintento por este mensaje: no hacer bucle
  // El envio del bot puede tardar un instante en figurar: se vuelve a mirar antes de decidir.
  const wait = Number(env.UNANSWERED_RECHECK_MS ?? UNANSWERED_RECHECK_MS);
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  last = lastUnansweredInbound(await liveConversationMessages(payload, env, { limit: 12 }));
  if (!last || !fresh(last)) return false;
  await env.KV.put(key, markOf(last), { expirationTtl: UNANSWERED_MARK_TTL_S });
  return true;
}

function whatsappConversation(payload) {
  const ctx = isPlainObject(payload.execution_context) ? payload.execution_context : {};
  const conv = (payload.whatsapp_context && payload.whatsapp_context.conversation) || {};
  const sys = isPlainObject(ctx.system) ? ctx.system : {};
  return {
    conversationId: conv.id || extractConversationId(payload, ctx) || "",
    phoneNumberId: conv.phone_number_id || (sys.whatsapp_config && sys.whatsapp_config.phone_number_id) || "1241790819006805",
  };
}

async function liveConversationMessages(payload, env, { direction = "", limit = 30 } = {}) {
  const { conversationId, phoneNumberId } = whatsappConversation(payload);
  const cfg = await watchdogConfig(env);
  if (!conversationId || !cfg.kapsoApiKey) return null;
  const url = `${cfg.kapsoApiBase}/meta/whatsapp/v24.0/${encodeURIComponent(phoneNumberId)}/messages`
    + `?conversation_id=${encodeURIComponent(conversationId)}&limit=${limit}${direction ? `&direction=${direction}` : ""}`;
  const res = await fetch(url, { headers: { "X-API-Key": cfg.kapsoApiKey } });
  if (!res.ok) return null;
  const body = await res.json();
  const data = Array.isArray(body?.data) ? body.data : [];
  return data.slice().sort((a, b) => Number(a.timestamp || 0) - Number(b.timestamp || 0));
}

// "anuncio" si algun entrante trae referral de Click-to-WhatsApp; "organico" si no. Ante cualquier duda, "anuncio":
// asi no se recorta nada que hoy funciona.
async function conversationOrigin(payload, env) {
  const { conversationId } = whatsappConversation(payload);
  if (!conversationId) return "anuncio";
  const key = `origen:${conversationId}`;
  try { const cached = env?.KV ? await env.KV.get(key) : null; if (cached === "anuncio" || cached === "organico") return cached; } catch {}
  let msgs = null;
  try { msgs = await liveConversationMessages(payload, env, { direction: "inbound", limit: 100 }); } catch { msgs = null; }
  if (!msgs) return "anuncio"; // sin respuesta de Kapso: no se decide ni se guarda
  const origin = msgs.some((m) => m.referral || m?.kapso?.referral) ? "anuncio" : "organico";
  try { if (env?.KV) await env.KV.put(key, origin, { expirationTtl: ORIGIN_CACHE_TTL_S }); } catch {}
  return origin;
}

// Primer turno sin modelo: muchos clientes mandan "precio" segundos despues de su primer mensaje, mientras la
// presentacion (que ya trae precio y promos) esta saliendo o recien llego. Ese mensaje ya quedo contestado: no se
// despierta al agente. Solo si la presentacion la envio el sistema (vars.presentacion_auto), el ultimo mensaje nuestro
// es el bloque de promos, y el cliente escribio antes de el o a lo mas 20 s despues.
const PRICE_ONLY_WORDS = new Set(("hola holaa ola buenas buenos buen dia dias tarde tardes noche noches quiero quisiera deseo me "
  + "gustaria saber mas informacion info sobre el la los las del de y su precio precios costo costos cuanto cuesta cuestan "
  + "vale valen sale esta es cual que tiene promociones promocion promos promo oferta ofertas por favor porfa porfavor "
  + "porfis xfa xf x fa gracias interesa").split(" "));
const AUTO_PRICE_GRACE_S = 20;
const AUTO_PRICE_WINDOW_S = 180;

function isPriceOnlyMessage(m) {
  if (!m || (m.type && m.type !== "text")) return false;
  const words = ackKey(msgText(m)).split(" ").filter(Boolean);
  return words.length > 0 && words.length <= 12 && words.every((w) => PRICE_ONLY_WORDS.has(w));
}

function presentationJustAnswered(msgs, lastIn, vars, nowS = Date.now() / 1000) {
  if (!/^SI:/.test(String(vars.presentacion_auto || ""))) return false;
  if (!isPriceOnlyMessage(lastIn)) return false;
  const dir = (m) => m?.kapso?.direction || m?.direction;
  const outs = msgs.filter((m) => dir(m) === "outbound");
  const lastOut = outs[outs.length - 1];
  if (!lastOut || !/Promociones disponibles|Aprovecha hoy/i.test(msgText(lastOut))) return false;
  const outTs = Number(lastOut.timestamp || 0);
  const inTs = Number(lastIn.timestamp || 0);
  if (nowS - outTs > AUTO_PRICE_WINDOW_S) return false;
  // Todo lo que el cliente escribio despues de su primer mensaje tiene que ser de este tipo (nada pendiente de leer).
  const ins = msgs.filter((m) => dir(m) === "inbound" && m.type !== "reaction");
  if (ins.slice(1).some((m) => !isPriceOnlyMessage(m))) return false;
  return inTs - outTs <= AUTO_PRICE_GRACE_S;
}

// Mismo sorteo que foto-seguimiento y presentar-producto: FNV-1a de "<conversacion>:escalera"; KV prueba_escalera_corta = %.
function experimentBucket(id) {
  let h = 2166136261;
  for (const ch of String(id || "")) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h % 100;
}

async function inShortLadder(env, conversationId) {
  if (!conversationId) return false;
  let raw = "";
  try { raw = env?.KV ? String((await env.KV.get("prueba_escalera_corta")) || "") : ""; } catch { raw = ""; }
  const pct = Number(raw.trim());
  if (!raw.trim() || !Number.isFinite(pct) || pct <= 0) return false;
  return experimentBucket(`${conversationId}:escalera`) < Math.min(100, pct);
}

async function decideAckGuard(payload, env, vars) {
  const stage = String(vars.stage || "").toLowerCase();
  if (ACK_GUARD_ACTIVE_STAGES.some((s) => stage.includes(s))) return { next_edge: "responder", reason: "etapa_de_cierre" };
  const msgs = await liveConversationMessages(payload, env, { limit: 30 });
  if (!msgs || !msgs.length) return { next_edge: "responder", reason: "sin_historial" };
  const dir = (m) => m?.kapso?.direction || m?.direction;
  const lastIn = [...msgs].reverse().find((m) => dir(m) === "inbound");
  if (lastIn && presentationJustAnswered(msgs, lastIn, vars)) return { next_edge: "callar", reason: "ya_respondido_por_la_presentacion" };
  if (!lastIn || !isClosingAck(lastIn)) return { next_edge: "responder" };
  const ts = Number(lastIn.timestamp || 0);
  const prevOut = [...msgs].reverse().find((m) => dir(m) === "outbound" && Number(m.timestamp || 0) <= ts);
  if (!prevOut) return { next_edge: "responder", reason: "sin_mensaje_previo" };
  if (msgText(prevOut).includes("?")) return { next_edge: "responder", reason: "pregunta_pendiente" };
  return { next_edge: "callar", reason: "acuse_de_cierre" };
}

// Pedidos por agencia sin voucher: create-shopify-order los guarda como pendientes y los crea solo a las 12 h del
// ultimo mensaje del cliente (agenciaSweep). Este disparador lo corre como maximo cada 10 minutos, solo desde pasos de
// seguimiento en los que ningun cliente espera respuesta (vencio una espera, horario, fin de turno del agente).
const AGENCIA_SWEEP_EVERY_MS = 10 * 60 * 1000;
const CREATE_ORDER_FUNCTION_ID = "7b63c9c1-4405-4e86-876a-f7fccf7daa12";
async function maybeSweepAgencia(env) {
  try {
    if (!env?.KV?.get) return;
    const index = await env.KV.get("agencia_pend_index");
    if (!index || index === "[]") return;
    const last = Number(await env.KV.get("agencia_sweep_at")) || 0;
    if (Date.now() - last < AGENCIA_SWEEP_EVERY_MS) return;
    await env.KV.put("agencia_sweep_at", String(Date.now()), { expirationTtl: 24 * 3600 });
    const cfg = await watchdogConfig(env);
    if (!cfg.kapsoApiKey) return;
    const id = env.CREATE_ORDER_FUNCTION_ID || CREATE_ORDER_FUNCTION_ID;
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 25000) : null;
    try {
      await fetch(`${cfg.kapsoApiBase}/platform/v1/functions/${id}/invoke`, {
        method: "POST",
        headers: { "X-API-Key": cfg.kapsoApiKey, "Content-Type": "application/json" },
        body: JSON.stringify({ agenciaSweep: true }),
        ...(controller ? { signal: controller.signal } : {}),
      });
    } finally {
      if (timer) clearTimeout(timer);
    }
  } catch {
    // Nunca frena el seguimiento: el proximo paso lo vuelve a intentar.
  }
}

async function routeFollowup(payload, env) {
  try {
    const edges = payload.available_edges;
    const ctx = isPlainObject(payload.execution_context) ? payload.execution_context : {};
    const vars = isPlainObject(ctx.vars) ? ctx.vars : {};
    const system = isPlainObject(ctx.system) ? ctx.system : {};
    const messages = (payload.whatsapp_context && Array.isArray(payload.whatsapp_context.messages))
      ? payload.whatsapp_context.messages
      : [];
    if (edges.includes("anuncio") && edges.includes("organico")) {
      try {
        const origin = await conversationOrigin(payload, env);
        // Tras el 3er recordatorio: quien nunca contesto nada no recibe los otros tres (misma salida que "organico").
        if (origin === "anuncio" && await remindersV2(env) && await customerNeverEngaged(payload, env)) {
          return json({ next_edge: "organico", reason: "nunca_respondio" });
        }
        return json({ next_edge: origin });
      } catch { return json({ next_edge: "anuncio" }); }
    }
    // Primer turno sin modelo: el nodo anterior ("auto-present", funcion presentar-producto) dejo su resultado en
    // vars.auto_present. Si la presentacion salio completa, el flujo va directo a los recordatorios; si no (no aplicaba
    // o fallo), el agente atiende como siempre.
    // Prueba "escalera corta" (07-12-2026): despues del 4to recordatorio, la mitad de las conversaciones termina.
    if (edges.includes("escalera_corta") && edges.includes("escalera_larga")) {
      const conv = extractConversationId(payload, ctx);
      const short = await inShortLadder(env, conv);
      return json({ next_edge: short ? "escalera_corta" : "escalera_larga", reason: short ? "prueba_escalera_corta" : "escalera_normal" });
    }
    if (edges.includes("presentado") && edges.includes("agente")) {
      const out = isPlainObject(vars.auto_present) ? vars.auto_present : {};
      const done = out.ok === true && out.auto === true && out.dryRun !== true;
      return json({ next_edge: done ? "presentado" : "agente", reason: done ? "presentacion_sin_modelo" : String(out.reason || "sin_resultado") });
    }
    if (edges.includes("responder") && edges.includes("callar")) {
      try { return json(await decideAckGuard(payload, env, vars)); } catch (error) { return json({ next_edge: "responder", error: String(error && error.message || error) }); }
    }
    // Auto-retry del lookup: si el agente quedo con un reintento pendiente
    // (pending_retry truthy), rutea a "reintentar" (espera corta + reintento);
    // si no, sigue el flujo normal. Default seguro = la otra rama.
    if (edges.includes("reintentar")) {
      const pending = String((vars.pending_retry != null ? vars.pending_retry : "")).trim().toLowerCase();
      const other = edges.find((e) => e !== "reintentar") || edges[0] || "";
      const on = pending && pending !== "0" && pending !== "false" && pending !== "no";
      if (on) return json({ next_edge: "reintentar" });
      // Red de seguridad: el agente cerro su turno sin que el cliente recibiera respuesta -> se reactiva y contesta.
      let unanswered = false;
      try { unanswered = await turnLeftUnanswered(payload, env, vars); } catch { unanswered = false; }
      return json(unanswered ? { next_edge: "reintentar", reason: "turno_sin_respuesta" } : { next_edge: other });
    }
    if (edges.includes("timeout") && edges.includes("respondio")) {
      const edge = resolveResume(system, messages);
      if (edge === "timeout") { await maybeSweepAgencia(env); await maybeSweepCarts(env); }
      return json({ next_edge: edge });
    }
    if (edges.includes("terminar")) {
      await maybeSweepAgencia(env);
      await maybeSweepCarts(env);
      const stage = String(vars.stage || "").toLowerCase();
      const isTerminal = FOLLOWUP_TERMINAL_MARKERS.some((marker) => stage.includes(marker));
      if (isTerminal) return json({ next_edge: "terminar" });
      // Quien se despide ("gracias", "la proxima semana", "yo te aviso") no recibe recordatorios.
      let bye = false;
      try { bye = (await remindersV2(env)) && (await customerSaidGoodbye(payload, env)); } catch { bye = false; }
      return json(bye ? { next_edge: "terminar", reason: "cliente_se_despidio" } : { next_edge: "seguir" });
    }
    if (edges.includes("esperar")) {
      await maybeSweepAgencia(env);
      await maybeSweepCarts(env);
      // Decision de "Horario": silencio nocturno Peru primero; luego el freno
      // por numero (una sola conversacion manda recordatorios por ventana).
      if (isQuietHourPeru()) return json({ next_edge: "esperar" });
      const phone = extractCustomerPhone(payload, ctx);
      const convId = extractConversationId(payload, ctx);
      const allowed = await followupThrottleAllows(env, phone, convId, Date.now());
      return json({ next_edge: allowed ? "enviar" : "esperar" });
    }
    return json({ next_edge: edges[0] || "" });
  } catch (error) {
    return json({ next_edge: "respondio", error: error instanceof Error ? error.message : String(error) });
  }
}

function resolveResume(system, messages) {
  const reason = system && system.last_resume && system.last_resume.reason;
  if (typeof reason === "string" && reason.length > 0) return reason === "timeout" ? "timeout" : "respondio";
  const last = messages.length > 0 ? messages[messages.length - 1] : null;
  return last && last.direction === "inbound" ? "respondio" : "timeout";
}

function isQuietHourPeru() {
  const limaHour = (new Date().getUTCHours() + 24 - 5) % 24;
  return limaHour < 7;
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

async function readJson(request) {
  if (request.method === "GET") {
    const url = new URL(request.url);
    return Object.fromEntries(url.searchParams.entries());
  }
  const text = await request.text();
  if (!text.trim()) return {};
  try { return JSON.parse(text); } catch { return { message: text }; }
}

// Ventana de entrega urgente HOY. Los dias sin reparto (domingos, 25-dic, 1-ene)
// devuelven "cerrado": antes respondia "antes_10" un domingo a las 9am y el bot
// confirmaba entrega para ese dia.
function sameDayUrgentInfo(now = new Date()) {
  const lima = limaDay(now);
  const limaHour = lima.getUTCHours();
  if (!hayReparto(lima)) {
    return { limaHour, window: "cerrado", canDeliverToday: false, deliveryWindowText: null, alertTeam: false, motivo: motivoSinReparto(lima) === "domingo" ? "domingo_sin_reparto" : "feriado_sin_reparto" };
  }
  if (limaHour < 10) return { limaHour, window: "antes_10", canDeliverToday: true, deliveryWindowText: "hoy", alertTeam: false };
  if (limaHour < 12) return { limaHour, window: "ventana_10_12", canDeliverToday: true, deliveryWindowText: "hoy entre las 3pm y 8pm", alertTeam: true };
  return { limaHour, window: "cerrado", canDeliverToday: false, deliveryWindowText: null, alertTeam: false };
}

// Calendario de reparto (Lima Metropolitana, contraentrega). El modelo NO sabe
// que dia es: el prompt no trae la fecha y una sesion puede seguir al dia
// siguiente con el contexto del anterior. El 3-oct, un sabado, le prometio a
// una clienta entrega "mañana" y el domingo le dijo "programado para hoy". Asi
// que el dia lo calcula esto, en hora de Peru, y el bot solo repite `texto`.
// No hay reparto los domingos, el 25 de diciembre ni el 1 de enero. El resto de
// feriados SI se reparte (confirmado por el equipo, 7-oct-2026).
const DIAS_SEMANA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const REPARTO_HORARIO = "entre 10am y 6pm";

// Fecha "de pared" de Lima guardada en un Date: leer SOLO con getUTC*.
function limaDay(now) {
  return new Date(now.getTime() - 5 * 60 * 60 * 1000);
}

function sumarDias(d, n) {
  return new Date(d.getTime() + n * 24 * 60 * 60 * 1000);
}

// Feriados sin reparto, como [mes (0-11), dia]. Cada año.
const FERIADOS_SIN_REPARTO = [
  { mes: 11, dia: 25, nombre: "Navidad" },
  { mes: 0, dia: 1, nombre: "Año Nuevo" },
];

// null si ese dia hay reparto; si no, "domingo" o el nombre del feriado.
function motivoSinReparto(d) {
  const f = FERIADOS_SIN_REPARTO.find((x) => x.mes === d.getUTCMonth() && x.dia === d.getUTCDate());
  if (f) return f.nombre;
  if (d.getUTCDay() === 0) return "domingo";
  return null;
}

function hayReparto(d) {
  return !motivoSinReparto(d);
}

// "Los domingos no hay reparto." / "El 25 de diciembre (Navidad) no hay reparto."
function avisoSinReparto(d) {
  const m = motivoSinReparto(d);
  if (!m) return "";
  if (m === "domingo") return "Los domingos no hay reparto.";
  return `El ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]} (${m}) no hay reparto.`;
}

function fechaTexto(d) {
  return `${DIAS_SEMANA[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`;
}

function deliveryCalendar(now = new Date()) {
  const hoy = limaDay(now);
  let siguiente = sumarDias(hoy, 1);
  const saltados = [];
  while (!hayReparto(siguiente)) { saltados.push(siguiente); siguiente = sumarDias(siguiente, 1); }
  const esManana = siguiente.getTime() - hoy.getTime() === 24 * 60 * 60 * 1000;
  const hayRepartoHoy = hayReparto(hoy);
  const cuando = esManana ? `mañana ${fechaTexto(siguiente)}` : `el ${fechaTexto(siguiente)}`;
  const texto = hayRepartoHoy
    ? `Un pedido confirmado hoy (${fechaTexto(hoy)}) llega ${cuando}, ${REPARTO_HORARIO}.${saltados.length ? " " + [...new Set(saltados.map(avisoSinReparto))].join(" ") : ""}`
    : `Hoy ${fechaTexto(hoy)} no hay reparto${motivoSinReparto(hoy) === "domingo" ? "" : ` (${motivoSinReparto(hoy)})`}. El próximo reparto es ${cuando}, ${REPARTO_HORARIO}.${saltados.length ? " " + [...new Set(saltados.map(avisoSinReparto))].join(" ") : ""}`;
  return {
    hoy: fechaTexto(hoy),
    horaLima: `${String(hoy.getUTCHours()).padStart(2, "0")}:${String(hoy.getUTCMinutes()).padStart(2, "0")}`,
    hayRepartoHoy,
    motivoSinRepartoHoy: motivoSinReparto(hoy),
    siguienteDiaDeReparto: fechaTexto(siguiente),
    siguienteEsManana: esManana,
    horario: REPARTO_HORARIO,
    texto,
  };
}

function hasCashOnDelivery({ region, province, district }) {
  const candidates = [region, province].filter(Boolean);
  const placeCandidates = [district, province, region].filter(Boolean);
  if (candidates.some((item) => item === "callao")) return true;
  if (candidates.some((item) => item === "lima")) return true;
  if (district && isLimaMetroDistrict(district)) return true;
  if (district && isCallaoDistrict(district)) return true;

  for (const place of candidates) {
    const coveredDistricts = CASH_ON_DELIVERY[place];
    if (!coveredDistricts) continue;
    if (coveredDistricts.includes("*")) return true;
    if (district && coveredDistricts.includes(district)) return true;
    if (!district && coveredDistricts.includes(place)) return true;
  }

  if (!district) {
    for (const coveredDistricts of Object.values(CASH_ON_DELIVERY)) {
      if (placeCandidates.some((item) => coveredDistricts.includes(item))) return true;
    }
  }
  return false;
}

function inferLocationFromDistrict({ region, province, district }) {
  if (!district || (region && province)) return null;
  const hint = SAFE_DISTRICT_LOCATION_INFERENCE[district];
  if (!hint) return null;
  return { region: region || hint.region, province: province || hint.province };
}

function canonicalizeLimaPlace(value) {
  if (!value) return value;
  if (LIMA_ZONE_ALIASES[value]) return LIMA_ZONE_ALIASES[value];
  const text = cleanDistrictText(value);
  if (LIMA_ZONE_ALIASES[text]) return LIMA_ZONE_ALIASES[text];
  for (const [alias, canonical] of Object.entries(LIMA_ZONE_ALIASES)) {
    const maxDist = alias.length >= 10 ? 2 : 1;
    if (Math.abs(alias.length - text.length) <= maxDist && levenshtein(text, alias) <= maxDist) return canonical;
  }
  return value;
}

function normalizeLimaLocation({ region, province, district }) {
  let nextRegion = region;
  let nextProvince = province;
  let nextDistrict = district;

  if (LIMA_ZONE_TO_DISTRICT[nextDistrict]) {
    nextDistrict = LIMA_ZONE_TO_DISTRICT[nextDistrict];
    if (!nextProvince || isLimaMetroDistrict(nextProvince) || nextProvince === nextDistrict) nextProvince = "lima";
    if (!nextRegion) nextRegion = "lima";
  }

  if (isLimaMetroDistrict(nextProvince) && (!nextDistrict || !isLimaMetroDistrict(nextDistrict) || LIMA_ZONE_TO_DISTRICT[nextDistrict])) {
    if (LIMA_ZONE_TO_DISTRICT[nextDistrict]) {
      nextDistrict = LIMA_ZONE_TO_DISTRICT[nextDistrict];
    } else {
      nextDistrict = nextProvince;
    }
    nextProvince = "lima";
    if (!nextRegion) nextRegion = "lima";
  }

  if ((nextProvince === "lima" || nextRegion === "lima") && LIMA_ZONE_TO_DISTRICT[nextDistrict]) {
    nextDistrict = LIMA_ZONE_TO_DISTRICT[nextDistrict];
    nextProvince = "lima";
    if (!nextRegion) nextRegion = "lima";
  }

  return { region: nextRegion, province: nextProvince, district: nextDistrict };
}

function isLimaMetroDistrict(district) {
  if (!district) return false;
  const text = cleanDistrictText(district);
  if (!text) return false;
  if (LIMA_METRO_DISTRICTS.has(text) || LIMA_METRO_TOKENS.has(text)) return true;
  for (const phrase of LIMA_METRO_PHRASES) if (text.includes(phrase)) return true;
  const tokens = text.split(" ").filter(Boolean);
  for (const tok of tokens) {
    if (LIMA_METRO_TOKENS.has(tok) || LIMA_METRO_DISTRICTS.has(tok)) return true;
    if (tok.length >= 5) {
      for (const word of LIMA_FUZZY_WORDS) {
        const maxDist = word.length >= 10 ? 2 : 1;
        if (Math.abs(word.length - tok.length) <= maxDist && levenshtein(tok, word) <= maxDist) return true;
      }
    }
  }
  for (const known of LIMA_METRO_DISTRICTS) {
    if (known.length < 10) continue;
    const maxDist = known.length >= 12 ? 3 : 2;
    if (Math.abs(known.length - text.length) <= maxDist && levenshtein(text, known) <= maxDist) return true;
  }
  return false;
}

function isCallaoDistrict(district) {
  if (!district) return false;
  const text = cleanDistrictText(district);
  if (!text) return false;
  if (CALLAO_TOKENS.has(text)) return true;
  for (const phrase of CALLAO_PHRASES) if (text.includes(phrase)) return true;
  for (const tok of text.split(" ").filter(Boolean)) {
    if (CALLAO_TOKENS.has(tok)) return true;
    if (tok.length >= 5) {
      for (const word of CALLAO_FUZZY_WORDS) {
        const maxDist = word.length >= 10 ? 2 : 1;
        if (Math.abs(word.length - tok.length) <= maxDist && levenshtein(tok, word) <= maxDist) return true;
      }
    }
  }
  return false;
}

function cleanDistrictText(value) {
  let text = stripAccents(String(value || "").toLowerCase());
  text = text.replace(/[^a-z0-9 ]+/g, " ").replace(/\b\d+\b/g, " ").replace(/\s+/g, " ").trim();
  text = text.replace(/\b([a-z]) ([a-z]) ([a-z])\b/g, "$1$2$3");
  text = text.replace(/\b([a-z]) ([a-z])\b/g, "$1$2");
  return text.replace(/\s+/g, " ").trim();
}

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = new Array(n + 1);
  for (let j = 0; j <= n; j += 1) prev[j] = j;
  for (let i = 1; i <= m; i += 1) {
    const cur = [i];
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = cur;
  }
  return prev[n];
}

function normalizePlace(value) {
  return stripAccents(String(value || ""))
    .toLowerCase()
    .replace(/\bprovincia constitucional del callao\b/g, "callao")
    .replace(/\blima metropolitana\b/g, "lima")
    .replace(/\blim\b|\blma\b/g, "lima")
    .replace(/\bareq\b/g, "arequipa")
    .replace(/\btruj\b/g, "trujillo")
    .replace(/\bcuz\b/g, "cusco")
    .replace(/\bcuzco\b/g, "cusco")
    .replace(/\s+/g, " ")
    .trim();
}

function detectCourier(value) {
  const text = stripAccents(String(value || "")).toLowerCase();
  if (/\b(shalom|shalon|shaloom)\b/.test(text)) return "shalom";
  if (/\bolva\b/.test(text) || /\bolva\s+curier\b/.test(text) || /\bolva\s+courier\b/.test(text)) return "olva";
  return "";
}

function detectLocationInconsistency({ region, province, district }) {
  if (!district || !province) return null;
  const expected = DISTRICT_LOCATION_HINTS[district];
  if (!expected) return null;
  const provinceMismatch = province !== expected.province && province !== expected.region;
  const regionMismatch = region && region !== expected.region && region !== expected.province;
  if (!provinceMismatch && !regionMismatch) return null;
  const districtLabel = titleCasePlace(district);
  const provinceLabel = titleCasePlace(province);
  const expectedProvinceLabel = titleCasePlace(expected.province);
  const expectedRegionLabel = titleCasePlace(expected.region);
  return {
    suggested: expected,
    message: [
      "Solo para validar 😊",
      `Me indicaste distrito ${districtLabel} y provincia ${provinceLabel}, pero ${districtLabel} corresponde a ${expectedRegionLabel}.`,
      `¿Lo registramos como ${expectedProvinceLabel}, ${expectedRegionLabel}?`
    ].join("\n")
  };
}

function titleCasePlace(value) {
  return String(value || "")
    .split(" ")
    .filter(Boolean)
    .map((part) => {
      if (part === "la") return "La";
      if (part === "de") return "de";
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join(" ");
}

function unwrapInput(payload) {
  if (payload?.input && typeof payload.input === "object" && !Array.isArray(payload.input)) return payload.input;
  return payload || {};
}

function stripAccents(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" }
  });
}

const WATCHDOG_SWEEP_INTERVAL_MS = 10 * 60 * 1000;
const WATCHDOG_MIN_SILENCE_MS = 3 * 60 * 1000;
const WATCHDOG_MAX_SILENCE_MS = 6 * 60 * 60 * 1000;
const WATCHDOG_ALERT_TTL_S = 6 * 60 * 60;
// 1398153106708478 = +51 929 332 058, linea de cobros Shalom (workflow "Aurela Cobros
// Shalom"). Ahi el bot calla a proposito ante botones y acuses: los contesta el
// dashboard. Si el dashboard no contesta un boton, este watchdog es quien lo ve.
const WATCHDOG_PHONE_IDS = ["1241790819006805", "1022274334303691", "1398153106708478"];
const WATCHDOG_MAX_ALERTS = 6;
// Guard de ejecuciones caidas: si un paso de la escalera de seguimiento falla
// (tipico: Meta rechaza el envio, error 131049 "healthy ecosystem engagement"),
// la ejecucion entera muere y el lead se queda sin los toques restantes, en
// silencio. No hay rama de error en el workflow, asi que el guard no repara la
// ejecucion: la detecta y la levanta al equipo (Telegram + dashboard) para que
// cierren a mano. Se dedupe por ejecucion en KV.
// Workflows que barre, con el nombre de la linea para el aviso. Cobros va
// primero a proposito: sus caidas son pocas y son clientas que ya compraron, asi
// que no pueden quedar tapadas por una tanda de caidas de ventas en la lista.
const FAILED_EXEC_WORKFLOWS = [
  { id: "784bb035-5d11-46ba-878f-dbf8de33fdb5", linea: "cobros" },
  { id: "9c2ad1b6-c99c-432a-ba19-42882d07bd5d", linea: "ventas" },
];
const FAILED_EXEC_TTL_S = 24 * 60 * 60;
const FAILED_EXEC_MAX_AGE_MS = 6 * 60 * 60 * 1000;
const FAILED_EXEC_PAGES = 5;
const FAILED_EXEC_MARK_MAX = 300;      // tope duro de caidas marcadas por barrido
const FAILED_EXEC_LIST_MAX = 6;        // cuantas se nombran en el aviso normal
const FAILED_EXEC_ERROR_PROBE = 8;     // cuantas se consultan para saber el motivo
const FAILED_EXEC_POST_MAX = 25;       // tope de POSTs al dashboard por barrido
const FAILED_EXEC_MASS_THRESHOLD = 8;  // a partir de aqui es caida masiva
const FAILED_EXEC_MASS_GATE_MS = 30 * 60 * 1000;
const BILLING_URL = "https://app.kapso.ai/projects/387343ab-aa79-4641-b56b-fe9cf93e274e/billing";
const WATCHDOG_TRIVIAL_WORDS = new Set([
  "ok", "okey", "oki", "okis", "ya", "listo", "lista", "gracias", "muchas",
  "mil", "si", "no", "buenas", "buenos", "noches", "dias", "dia", "buen",
  "buena", "tardes", "de", "nada", "senorita", "srta", "joven", "esta",
  "bien", "vale", "perfecto", "entendido", "amable", "muy"
]);

function watchdogIsTrivial(text) {
  const clean = String(text || "")
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z\s]/g, " ")
    .trim();
  if (!clean) return true;
  return clean.split(/\s+/).every((w) => WATCHDOG_TRIVIAL_WORDS.has(w));
}

async function watchdogConfig(env) {
  const g = (a, b) => env?.[a] || env?.[b] || globalThis[a] || globalThis[b];
  const cfg = {
    kapsoApiKey: g("KAPSO_API_KEY", "kAPSOAPIKEY"),
    kapsoApiBase: g("KAPSO_API_BASE", "kAPSOAPIBASE") || "https://api.kapso.ai",
    telegramToken: g("TELEGRAM_BOT_TOKEN", "tELEGRAMBOTTOKEN"),
    telegramChatId: g("TELEGRAM_CHAT_ID", "tELEGRAMCHATID"),
    // Webhook del dashboard de la tienda (POST por cada cliente esperando).
    storeWebhookUrl: g("STORE_WEBHOOK_URL", "sTOREWEBHOOKURL") || "",
    storeWebhookSecret: g("STORE_WEBHOOK_SECRET", "sTOREWEBHOOKSECRET") || "",
  };
  if (env?.KV && (!cfg.kapsoApiKey || !cfg.telegramToken || !cfg.telegramChatId)) {
    try {
      const [k, t, c] = await Promise.all([
        cfg.kapsoApiKey ? null : env.KV.get("KAPSO_API_KEY"),
        cfg.telegramToken ? null : env.KV.get("TELEGRAM_BOT_TOKEN"),
        cfg.telegramChatId ? null : env.KV.get("TELEGRAM_CHAT_ID")
      ]);
      cfg.kapsoApiKey = cfg.kapsoApiKey || k;
      cfg.telegramToken = cfg.telegramToken || t;
      cfg.telegramChatId = cfg.telegramChatId || c;
    } catch {}
  }
  return cfg;
}

// Digest diario de conversion (CTWA vs organico) al Telegram del equipo.
// Piggyback sobre el trafico de routeFollowup (como el watchdog): compuerta en KV
// una vez por dia, tras las 9:00 Lima (ayer ya suficientemente maduro). Dispara la
// funcion campaign-report (que tiene creds de Shopify) en modo digest y esa
// calcula + envia el Telegram. Aqui solo gatillamos.
async function maybeRunDailyDigest(env, { force = false } = {}) {
  if (!env?.KV) return { ran: false, reason: "no_kv" };
  const limaHour = (new Date().getUTCHours() + 24 - 5) % 24;
  if (!force && limaHour < 9) return { ran: false, reason: "too_early" };
  const limaNow = new Date(Date.now() - 5 * 3600 * 1000);
  const y = new Date(limaNow); y.setUTCDate(y.getUTCDate() - 1);
  const yesterday = y.toISOString().slice(0, 10);
  const key = `digest:sent:${yesterday}`;
  if (!force && await env.KV.get(key)) return { ran: false, reason: "already_sent", day: yesterday };

  // kapso + telegram desde watchdogConfig (env + fallback KV, ya probado por el
  // watchdog). dash + id de campaign-report: env o KV.
  const cfg = await watchdogConfig(env);
  const g = (a, b) => env?.[a] || env?.[b] || globalThis[a] || globalThis[b];
  let dash = g("DASHBOARD_ACCESS_KEY", "dASHBOARDACCESSKEY");
  let crId = g("CAMPAIGN_REPORT_FUNCTION_ID", "cAMPAIGNREPORTFUNCTIONID");
  try {
    if (!dash) dash = await env.KV.get("DASHBOARD_ACCESS_KEY");
    if (!crId) crId = await env.KV.get("CAMPAIGN_REPORT_FUNCTION_ID");
  } catch {}
  if (!cfg.kapsoApiKey || !dash || !crId) return { ran: false, reason: "missing_config", day: yesterday };

  // Marca ANTES de disparar: evita duplicados si hay reintentos concurrentes.
  await env.KV.put(key, String(Date.now()), { expirationTtl: 60 * 60 * 48 });
  try {
    // Pasa TODO como params (dash, kapso, telegram): asi campaign-report no depende
    // de que sus propias claves esten inyectadas en su env.
    const res = await fetch(`${cfg.kapsoApiBase}/platform/v1/functions/${crId}/invoke`, {
      method: "POST",
      headers: { "X-API-Key": cfg.kapsoApiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        period: "yesterday", digest: true, key: dash, kapso_key: cfg.kapsoApiKey,
        telegram_token: cfg.telegramToken, telegram_chat_id: cfg.telegramChatId,
      }),
    });
    return { ran: true, day: yesterday, status: res.status };
  } catch (error) {
    return { ran: true, day: yesterday, error: error instanceof Error ? error.message : String(error) };
  }
}

async function maybeRunWatchdog(env, { force = false } = {}) {
  if (!env?.KV) return { ran: false, reason: "no_kv" };
  if (!force && isQuietHourPeru()) return { ran: false, reason: "quiet_hours" };
  const now = Date.now();
  if (!force) {
    const last = Number(await env.KV.get("watchdog:last_sweep") || 0);
    if (now - last < WATCHDOG_SWEEP_INTERVAL_MS) return { ran: false, reason: "gated" };
  }
  await env.KV.put("watchdog:last_sweep", String(now), { expirationTtl: 3600 });
  const cfg = await watchdogConfig(env);
  if (!cfg.kapsoApiKey || !cfg.telegramToken || !cfg.telegramChatId) return { ran: false, reason: "missing_credentials" };
  const swept = await watchdogSweep(cfg, env, now);
  // Guard aparte: no debe poder romper el sweep de clientes esperando.
  let failedExecs = null;
  try { failedExecs = await watchdogFailedExecutions(cfg, env, now); } catch { failedExecs = { error: true }; }
  return { ...swept, failedExecs };
}

// Barre las ejecuciones en estado "failed" de cada workflow de
// FAILED_EXEC_WORKFLOWS y avisa por cada una
// que no se haya avisado antes. Dos cosas importan y la primera version las
// erraba: (1) el motivo real —quedarse sin creditos de IA tumba TODAS las
// respuestas del agente y no tiene nada que ver con un envio rechazado por
// Meta— y (2) la escala: el 9-sep cayeron 99 ejecuciones en 1h40 y un aviso
// con tope de 5 nombres no transmitia que la tienda estaba muda. Best-effort
// de punta a punta.
async function watchdogFailedExecutions(cfg, env, now) {
  if (!env?.KV) return { ran: false, reason: "no_kv" };
  // Ojo: las ejecuciones fallidas quedan mezcladas entre cientos de ejecuciones
  // vivas (waiting), asi que una sola pagina de 100 no alcanza — la caida del
  // 9-sep aparecia en la posicion 134. Se recorren varias paginas.
  // Un workflow que no responde no tumba el barrido de los otros.
  const rows = [];
  const errores = {};
  for (const wf of FAILED_EXEC_WORKFLOWS) {
    let cursor = null;
    let leidas = 0;
    for (let page = 0; page < FAILED_EXEC_PAGES; page += 1) {
      let url = `${cfg.kapsoApiBase}/platform/v1/workflows/${wf.id}/executions?limit=100`;
      if (cursor) url += `&after=${encodeURIComponent(cursor)}`;
      let payload;
      try {
        const res = await fetch(url, { headers: { "X-API-Key": cfg.kapsoApiKey } });
        if (!res.ok) { if (!leidas) errores[wf.linea] = "http_" + res.status; break; }
        payload = await res.json();
      } catch { if (!leidas) errores[wf.linea] = "request_failed"; break; }
      const data = payload?.data || [];
      leidas += data.length;
      for (const e of data) rows.push({ e, linea: wf.linea });
      cursor = payload?.paging?.cursors?.after || null;
      if (!cursor || !data.length) break;
    }
  }
  if (Object.keys(errores).length === FAILED_EXEC_WORKFLOWS.length) {
    return { ran: false, reason: "sin_datos", errores };
  }

  // Se marcan TODAS las caidas nuevas en KV (no solo las que se listan), si no
  // el conteo miente y el barrido siguiente vuelve a avisar por las mismas.
  const fresh = [];
  for (const { e, linea } of rows) {
    if (e?.status !== "failed") continue;
    const endedAt = Date.parse(e.ended_at || e.last_event_at || "");
    if (Number.isFinite(endedAt) && now - endedAt > FAILED_EXEC_MAX_AGE_MS) continue;
    const key = `watchdog:failedexec:${e.id}`;
    try { if (await env.KV.get(key)) continue; } catch { continue; }
    try { await env.KV.put(key, "1", { expirationTtl: FAILED_EXEC_TTL_S }); } catch {}
    fresh.push({
      id: e.id,
      linea,
      step: (e.current_step || {}).identifier || "?",
      convId: e.whatsapp_conversation_id || "",
      endedAt: e.ended_at || "",
    });
    if (fresh.length >= FAILED_EXEC_MARK_MAX) break;
  }
  if (!fresh.length) return { ran: true, total: 0, alerted: 0, ...(Object.keys(errores).length ? { errores } : {}) };
  const porLinea = {};
  for (const f of fresh) porLinea[f.linea] = (porLinea[f.linea] || 0) + 1;
  const lineas = Object.keys(porLinea);
  const desglose = lineas.length > 1 ? ` (${lineas.map((l) => `${l} ${porLinea[l]}`).join(" · ")})` : ` de ${lineas[0]}`;

  // Motivo real: se lee el evento execution_failed de una muestra (no de las
  // 99, seria una llamada por ejecucion) y se clasifica.
  const causes = {};
  const probe = fresh.slice(0, FAILED_EXEC_ERROR_PROBE);
  for (const f of probe) {
    let msg = "";
    try {
      const res = await fetch(`${cfg.kapsoApiBase}/platform/v1/workflow_executions/${f.id}/events`, { headers: { "X-API-Key": cfg.kapsoApiKey } });
      if (res.ok) {
        const body = await res.json();
        const arr = Array.isArray(body) ? body : (body?.data || []);
        for (const ev of arr) {
          const t = ev.event_type || ev.type;
          if (t === "execution_failed" || t === "step_failed") { msg = String((ev.payload || ev.data || {}).error || ""); break; }
        }
      }
    } catch {}
    f.cause = classifyExecError(msg);
    causes[f.cause.key] = (causes[f.cause.key] || 0) + 1;
  }
  const dominant = Object.keys(causes).sort((a, b) => causes[b] - causes[a])[0] || "desconocido";
  const critical = probe.some((f) => f.cause && f.cause.critical && f.cause.key === dominant);
  const label = (probe.find((f) => f.cause && f.cause.key === dominant) || {}).cause?.label || "motivo no identificado";

  // Telefono/nombre solo de las que se van a nombrar (una llamada por cliente).
  const listed = fresh.slice(0, FAILED_EXEC_LIST_MAX);
  for (const f of listed) {
    if (!f.convId) continue;
    try {
      const res = await fetch(`${cfg.kapsoApiBase}/platform/v1/whatsapp/conversations/${f.convId}`, { headers: { "X-API-Key": cfg.kapsoApiKey } });
      if (!res.ok) continue;
      const body = await res.json();
      const c = body?.data || body || {};
      f.phone = c.phone_number || "";
      f.name = (c.kapso || {}).contact_name || f.phone || "";
    } catch {}
  }

  // Cada caida con SU motivo si se consulto (las primeras FAILED_EXEC_ERROR_PROBE,
  // cobros incluido porque va primero); si no, el dominante del barrido.
  for (const f of fresh.slice(0, FAILED_EXEC_POST_MAX)) await postExecutionFailed(cfg, f, (f.cause && f.cause.key) || dominant, fresh.length);

  // Caida masiva: un aviso agregado, con el total y que hacer. Se limita a uno
  // cada media hora para no ametrallar el Telegram mientras dura la caida.
  const masiva = fresh.length >= FAILED_EXEC_MASS_THRESHOLD;
  let text;
  if (masiva) {
    try {
      if (await env.KV.get("watchdog:failedexec:mass")) return { ran: true, total: fresh.length, alerted: 0, cause: dominant, gated: true, porLinea };
      await env.KV.put("watchdog:failedexec:mass", "1", { expirationTtl: Math.floor(FAILED_EXEC_MASS_GATE_MS / 1000) });
    } catch {}
    const extra = dominant === "sin_creditos"
      ? `\n\n👉 *RECARGA AQUI:* ${BILLING_URL}\nMientras tanto el bot NO responde a nadie: solo salen los recordatorios automaticos, que no gastan IA. Cada consulta nueva se pierde.`
      : "\n\nEsas conversaciones se cortaron y no van a recibir lo que faltaba. Revisalas en Kapso.";
    const muestra = listed.filter((f) => f.phone).slice(0, FAILED_EXEC_LIST_MAX)
      .map((f) => `• *${f.name || f.phone}* (+${f.phone}) — ${f.linea}`).join("\n");
    const quienes = muestra ? `\n\nAlgunos de los afectados:\n${muestra}${fresh.length > listed.length ? `\n…y ${fresh.length - listed.length} mas.` : ""}` : "";
    text = `🚨 *CAIDA MASIVA — ${fresh.length} ejecuciones caidas*${desglose}\n\nMotivo: *${label}*.${extra}${quienes}`;
  } else {
    const lines = listed.map((f) => {
      const who = f.phone ? `*${f.name || f.phone}* (+${f.phone})` : `conversacion \`${f.convId || "?"}\``;
      const why = f.cause ? f.cause.label : label;
      return `• ${who} — *${f.linea}*\n  paso \`${f.step}\` — ${why}`;
    });
    const resto = fresh.length > listed.length ? `\n\n…y ${fresh.length - listed.length} mas (total ${fresh.length}).` : "";
    const que = [];
    if (porLinea.cobros) que.push("Cobros: clientas que ya compraron y se quedaron sin respuesta sobre su saldo.");
    if (porLinea.ventas) que.push("Ventas: esos leads no van a recibir los toques que faltaban.");
    text = `🛑 *Ejecuciones caidas* (${fresh.length})${desglose}\n\n${lines.join("\n")}${resto}\n\n${que.join("\n")}\nEscribiles a mano desde Kapso.`;
  }

  const EXTRA_TELEGRAM_CHAT_IDS = ["8844863582"];
  const recipients = [...new Set([cfg.telegramChatId, ...EXTRA_TELEGRAM_CHAT_IDS].filter(Boolean).map((x) => String(x)))];
  for (const chatId of recipients) {
    try {
      await fetch(`https://api.telegram.org/bot${cfg.telegramToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text, parse_mode: "Markdown" })
      });
    } catch {}
  }
  return { ran: true, total: fresh.length, alerted: fresh.length, cause: dominant, masiva, critical, porLinea, ...(Object.keys(errores).length ? { errores } : {}) };
}

// Traduce el error crudo de Kapso a algo accionable. Quedarse sin creditos es
// la unica categoria critica: no corta un seguimiento, apaga el bot entero.
function classifyExecError(msg) {
  const m = String(msg || "").trim();
  if (/insufficient credits/i.test(m)) return { key: "sin_creditos", label: "sin creditos de IA en Kapso", critical: true, reason: "insufficient_credits" };
  if (/rate.?limit|too many requests|429/i.test(m)) return { key: "rate_limit", label: "limite de peticiones del proveedor", critical: false, reason: "rate_limited" };
  if (/\b13\d{4}\b|not delivered|whatsapp|messag\w*\s+fail/i.test(m)) return { key: "envio", label: "Meta rechazo el envio", critical: false, reason: "followup_send_failed" };
  if (/timeout|timed out/i.test(m)) return { key: "timeout", label: "timeout del agente", critical: false, reason: "agent_timeout" };
  if (!m) return { key: "desconocido", label: "sin detalle en el evento", critical: false, reason: "execution_failed" };
  return { key: "otro", label: m.slice(0, 90), critical: false, reason: "execution_failed" };
}

const EXEC_FAIL_REASONS = {
  sin_creditos: "insufficient_credits",
  rate_limit: "rate_limited",
  envio: "followup_send_failed",
  timeout: "agent_timeout",
  desconocido: "execution_failed",
  otro: "execution_failed",
};

// POST al dashboard por cada ejecucion caida. El `reason` lleva el motivo real
// (antes iba siempre "followup_send_failed", que para una caida por creditos
// mandaba al equipo a buscar el problema donde no estaba).
async function postExecutionFailed(cfg, f, causeKey, total) {
  const url = cfg.storeWebhookUrl;
  if (!url) return;
  const reason = EXEC_FAIL_REASONS[causeKey] || "execution_failed";
  const body = JSON.stringify({
    event: "workflow.execution.failed",
    phone_number: f.phone || "",
    conversation_id: f.convId || "",
    reason,
    context_summary: f.linea === "cobros"
      ? `La ejecucion de cobros murio en el paso ${f.step}; la clienta no recibira respuesta sobre su saldo.`
      : `La ejecucion murio en el paso ${f.step}; el cliente no recibira respuesta ni los seguimientos restantes.`,
    workflow_line: f.linea || "",
    failed_step: f.step || "",
    total_failed: total || 1,
  });
  const headers = { "Content-Type": "application/json" };
  if (cfg.storeWebhookSecret) {
    headers["X-Webhook-Secret"] = cfg.storeWebhookSecret;
    const sig = await hmacHex(cfg.storeWebhookSecret, body);
    if (sig) headers["X-Kapso-Signature"] = sig;
  }
  try { await fetch(url, { method: "POST", headers, body }); } catch {}
}

async function watchdogSweep(cfg, env, now) {
  const sinceIso = new Date(now - WATCHDOG_MAX_SILENCE_MS).toISOString();
  const candidates = [];
  for (const phoneId of WATCHDOG_PHONE_IDS) {
    let cursor = null;
    for (let page = 0; page < 3; page += 1) {
      let url = `${cfg.kapsoApiBase}/platform/v1/whatsapp/conversations?phone_number_id=${encodeURIComponent(phoneId)}&status=active&last_active_after=${encodeURIComponent(sinceIso)}&limit=100`;
      if (cursor) url += `&after=${encodeURIComponent(cursor)}`;
      let payload;
      try {
        const res = await fetch(url, { headers: { "X-API-Key": cfg.kapsoApiKey } });
        if (!res.ok) break;
        payload = await res.json();
      } catch { break; }

      for (const convo of payload?.data || []) {
        const k = convo.kapso || {};
        const lastIn = Date.parse(k.last_inbound_at || "");
        const lastOut = Date.parse(k.last_outbound_at || "");
        if (!Number.isFinite(lastIn)) continue;
        if (Number.isFinite(lastOut) && lastOut >= lastIn) continue;
        const silence = now - lastIn;
        if (silence < WATCHDOG_MIN_SILENCE_MS || silence > WATCHDOG_MAX_SILENCE_MS) continue;
        const text = String(k.last_message_text || "").trim();
        if (/^Reacted with /i.test(text)) continue;
        if (watchdogIsTrivial(text)) continue;
        candidates.push({ id: convo.id, name: k.contact_name || convo.phone_number || "?", phone: convo.phone_number || "", minutes: Math.round(silence / 60000), text: text.slice(0, 80) });
      }
      cursor = payload?.paging?.cursors?.after || null;
      if (!cursor || !(payload?.data || []).length) break;
    }
  }

  const fresh = [];
  for (const c of candidates) {
    const key = `watchdog:alerted:${c.id}`;
    if (await env.KV.get(key)) continue;
    fresh.push(c);
    await env.KV.put(key, "1", { expirationTtl: WATCHDOG_ALERT_TTL_S });
    if (fresh.length >= WATCHDOG_MAX_ALERTS) break;
  }
  if (fresh.length === 0) return { ran: true, candidates: candidates.length, alerted: 0 };

  // Aviso al dashboard de la tienda por cada cliente esperando (best-effort,
  // antes del envio a Telegram). No-op si no hay STORE_WEBHOOK_URL configurada.
  for (const c of fresh) {
    await postWaitingAlert(cfg, c);
  }

  const lines = fresh.map((c) => `• *${c.name}* (+${c.phone}) — ${c.minutes} min esperando\n  _"${c.text}"_`);
  const text = `⚠️ *Clientes esperando respuesta* (bot en silencio >3 min)\n\n${lines.join("\n")}\n\nEntra a Kapso para atenderlos.`;
  // Destinatario(s) principal(es) + adicionales fijos (cada uno debe haber iniciado el bot).
  const EXTRA_TELEGRAM_CHAT_IDS = ["8844863582"];
  const wdRecipients = [...new Set([cfg.telegramChatId, ...EXTRA_TELEGRAM_CHAT_IDS].filter(Boolean).map((s) => String(s)))];
  for (const chatId of wdRecipients) {
    try {
      await fetch(`https://api.telegram.org/bot${cfg.telegramToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text, parse_mode: "Markdown" })
      });
    } catch {}
  }
  return { ran: true, candidates: candidates.length, alerted: fresh.length };
}

// Firma HMAC-SHA256 (hex) del cuerpo con el secret, para que el dashboard valide
// el POST igual que valida los webhooks de Kapso. Best-effort.
async function hmacHex(secret, body) {
  try {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const sig = await crypto.subtle.sign("HMAC", key, enc.encode(body));
    return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    return "";
  }
}

// POST al dashboard por un cliente que quedo esperando (bot en silencio). URL y
// secret salen del entorno (STORE_WEBHOOK_URL / STORE_WEBHOOK_SECRET); si no hay
// URL es no-op. No afecta el envio a Telegram.
async function postWaitingAlert(cfg, c) {
  const url = cfg.storeWebhookUrl;
  if (!url) return;
  const body = JSON.stringify({
    event: "conversation.waiting",
    phone_number: c.phone || "",
    conversation_id: c.id || "",
    reason: "bot_silent",
    context_summary: String(c.text || "").replace(/\s+/g, " ").trim(),
    minutes_waiting: c.minutes,
  });
  const headers = { "Content-Type": "application/json" };
  if (cfg.storeWebhookSecret) {
    headers["X-Webhook-Secret"] = cfg.storeWebhookSecret;
    const sig = await hmacHex(cfg.storeWebhookSecret, body);
    if (sig) headers["X-Kapso-Signature"] = sig;
  }
  try {
    await fetch(url, { method: "POST", headers, body });
  } catch {}
}

async function watchdogAdmin(payload, env) {
  if (payload.watchdogSeed && typeof payload.watchdogSeed === "object") {
    if (!env?.KV) return json({ ok: false, reason: "no_kv" });
    const allowed = ["KAPSO_API_KEY", "TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID", "DASHBOARD_ACCESS_KEY", "CAMPAIGN_REPORT_FUNCTION_ID"];
    const saved = [];
    for (const key of allowed) {
      const value = payload.watchdogSeed[key];
      if (typeof value === "string" && value.trim()) {
        await env.KV.put(key, value.trim());
        saved.push(key);
      }
    }
    return json({ ok: true, seeded: saved });
  }
  if (payload.forceSweep) {
    const result = await maybeRunWatchdog(env, { force: true });
    return json({ ok: true, ...result });
  }
  const cfg = await watchdogConfig(env);
  return json({ ok: true, kv: Boolean(env?.KV), kapsoApiKey: Boolean(cfg.kapsoApiKey), telegramToken: Boolean(cfg.telegramToken), telegramChatId: Boolean(cfg.telegramChatId), quietHours: isQuietHourPeru() });
}

globalThis.__aurelaCheckCoverage = {
  isGoodbye,
  customerSaidGoodbye,
  customerNeverEngaged,
  registerCart,
  maybeSweepCarts,
  cartReminderText,
  inShortLadder,
  experimentBucket,
  presentationJustAnswered,
  isPriceOnlyMessage,
  shortProductName,
  turnLeftUnanswered,
  lastUnansweredInbound,
  routeFollowup,
  maybeSweepAgencia,
  deliveryCalendar,
  sameDayUrgentInfo,
  maybeRunWatchdog,
  maybeRunDailyDigest,
  watchdogSweep,
  watchdogFailedExecutions,
  postExecutionFailed,
  classifyExecError,
  watchdogConfig,
  postWaitingAlert,
  hmacHex,
  followupThrottleAllows,
  extractConversationId,
  extractCustomerPhone,
  routeFollowup,
  isClosingAck,
  conversationOrigin,
  decideAckGuard,
  canonicalizeLimaPlace,
  cleanDistrictText,
  detectCourier,
  detectLocationInconsistency,
  handleRequest,
  handler,
  hasCashOnDelivery,
  inferLocationFromDistrict,
  isCallaoDistrict,
  isLimaMetroDistrict,
  levenshtein,
  normalizeLimaLocation,
  normalizePlace
};
