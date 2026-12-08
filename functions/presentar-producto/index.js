// presentar-producto: envia la presentacion completa de un producto (video/fotos + precio + promos con botones
// Lima/Provincia) en UNA sola llamada del agente. Antes el agente la armaba con 8-9 llamadas al modelo
// (product_media_lookup, send_media x3, send_buttons, save_variable...): eran el 71% de los tokens del bot
// (medido del 28 al 30-10-2026). El texto es el mismo que pedia el prompt; aqui ya no depende del modelo.
//
// Formato segun el origen de la conversacion (misma clave de KV que check-coverage: origen:<conversationId>):
//   anuncio  (Click-to-WhatsApp, mensajes gratis): video, texto de precio, hasta 2 fotos, promos con botones.
//   organico (web/directo, cada mensaje se cobra): video o foto con el precio en el caption + botones con foto.
//
// Datos del producto: /products/<handle>.js de la tienda (WooCommerce con cod-core, formato Shopify).
// Guarda el producto en KV (last_product:<conversationId>) para las fotos de los seguimientos.

const STORE_URL_DEFAULT = "https://aurela.pe";
const DEFAULT_PHONE_NUMBER_ID = "1241790819006805";
const API_VERSION = "v24.0";
const FREE_SHIPPING_FROM = 40;
const KV_TTL_S = 3 * 24 * 3600;
const SEND_GAP_MS = 1200;
const LIMA_PROVINCIA = [
  { id: "loc_lima", title: "Lima" },
  { id: "loc_provincia", title: "Provincia" },
];

async function handler(request, env) {
  return handleRequest(request, env || globalThis);
}

if (typeof addEventListener === "function") {
  addEventListener("fetch", (event) => event.respondWith(handleRequest(event.request, globalThis)));
}

// Un contacto que escribe con usuario de WhatsApp no trae numero, y sin celular no se puede crear el pedido (Kapta llama
// y escribe a ese numero). El agente no ve el contexto tecnico: se lo dice la herramienta.
const PEDIR_CELULAR = "IMPORTANTE: este cliente escribe SIN numero de celular visible (usuario de WhatsApp). Cuando le pidas los "
  + "datos de envio, incluye en ESE MISMO mensaje su *numero de celular* (9 digitos, empieza con 9) y pasalo en customer.phone. "
  + "Nunca le preguntes si coordinamos \"a este mismo numero\": no tenemos ninguno.";

async function handleRequest(request, env = globalThis) {
  let payload = {};
  try { payload = await request.json(); } catch { payload = {}; }
  const input = isObj(payload.input) ? { ...payload, ...payload.input } : payload;
  try {
    if (isObj(payload.autoAdmin)) return json(await autoAdmin(payload.autoAdmin, env));
    // El nodo "auto-present" del flujo llama a esta funcion sin "input" (el agente siempre manda input con el handle).
    const nodeCall = !isObj(payload.input) && Array.isArray(payload.flow_events) && !input.handle;
    if (nodeCall || input.primerTurno === true) {
      try { return json(await primerTurno(input, payload, env)); }
      catch (error) { return json({ ok: false, auto: true, reason: "error", sent: [], error: String(error && error.message || error) }); }
    }
    return json(await presentar(input, payload, env));
  } catch (error) {
    return json({ ok: false, reason: "error", sent: [], error: String(error && error.message || error) });
  }
}

async function presentar(input, payload, env) {
  const ctx = isObj(payload.execution_context) ? payload.execution_context : {};
  const c = isObj(ctx.context) ? ctx.context : {};
  const conversationId = input.conversationId || input.conversation_id || c.conversation_id || payload.whatsapp_context?.conversation?.id || "";
  const phoneNumberId = input.phoneNumberId || input.phone_number_id || c.phone_number_id || DEFAULT_PHONE_NUMBER_ID;
  const handle = handleFrom(input.handle || input.url || input.productUrl || "");
  if (!handle) return { ok: false, reason: "missing_handle", sent: [] };

  const storeUrl = String((await getEnv(env, "STORE_PUBLIC_URL")) || STORE_URL_DEFAULT).replace(/\/+$/, "");
  const got = await productWithBackup(env, storeUrl, handle);
  if (!got.product) return { ok: false, reason: got.reason, handle, sent: [] };
  const product = got.product;
  const variants = Array.isArray(product.variants) ? product.variants : [];
  if (!variants.some((v) => v.available)) return { ok: false, reason: "out_of_stock", handle, sent: [] };

  const apiKey = await getEnv(env, "KAPSO_API_KEY");
  const apiBase = (await getEnv(env, "KAPSO_API_BASE")) || "https://api.kapso.ai";
  if (!apiKey) return { ok: false, reason: "missing_kapso_key", sent: [] };
  const kapso = { apiKey, apiBase, phoneNumberId };

  const history = conversationId ? await conversationMessages(kapso, conversationId) : null;
  const recipient = recipientFrom(input, c, history);
  if (!recipient) return { ok: false, reason: "missing_recipient", sent: [] };
  const firstContact = history ? !history.some((m) => dir(m) === "outbound") : false;
  const origen = await conversationOrigin(env, conversationId, history);

  const copy = buildCopy(product, { firstContact });
  const media = productMedia(product);
  const compacta = origen !== "organico" && await inExperiment(env, COMPACT_KEY, conversationId, "compacta");
  const plan = origen === "organico" ? planOrganico(copy, media) : (compacta ? planAnuncioCompacto : planAnuncio)(copy, media);

  if (input.dryRun || input.dry_run) {
    return { ok: true, dryRun: true, origen, firstContact, recipient: recipient.to ? "telefono" : "usuario", ...(recipient.to ? {} : { contactoSinNumero: true }), plan, followupHint: `te quedó pendiente el *${copy.shortTitle}*` };
  }

  const sent = [];
  for (const [i, step] of plan.entries()) {
    // Pausa corta entre mensajes: enviados de corrido, WhatsApp a veces los entrega desordenados (botones antes que
    // la ultima foto).
    if (i > 0) await new Promise((resolve) => setTimeout(resolve, SEND_GAP_MS));
    const r = await sendStep(kapso, recipient, step);
    if (!r.ok) return { ok: false, reason: "send_failed", step: step.kind, error: r.error, sent, origen };
    sent.push(...r.kinds);
  }

  if (env?.KV && conversationId) {
    const lp = { handle: product.handle || handle, title: product.title, images: media.images.slice(0, 6), video: media.video || null, at: Date.now() };
    try { await env.KV.put(`last_product:${conversationId}`, JSON.stringify(lp), { expirationTtl: KV_TTL_S }); } catch { /* KV opcional */ }
    // Producto nuevo: las fotos de los seguimientos vuelven a empezar por la 3ra.
    try { await env.KV.put(`fu_media_idx:${conversationId}`, "0", { expirationTtl: KV_TTL_S }); } catch { /* KV opcional */ }
  }

  const followupHint = `te quedó pendiente el *${copy.shortTitle}* — recuerda que en la mayoría de zonas pagas al recibir y el envío es gratis 🙌`;
  return {
    ok: true,
    origen,
    presentacion: compacta ? "compacta" : "normal",
    sent,
    product: { handle: product.handle || handle, title: product.title, price: money(product.price), compareAt: product.compare_at_price ? money(product.compare_at_price) : null, options: copy.options },
    followupHint,
    // "vars" en la respuesta de una herramienta guarda esas variables del flujo: el recordatorio queda listo sin que
    // el agente gaste otra llamada en save_variable.
    vars: { followup_hint: followupHint },
    instrucciones: "La presentacion YA se envio al cliente y el followup_hint ya quedo guardado. No escribas texto ni mandes fotos ni botones: llama complete_task."
      + (recipient.to ? "" : " " + PEDIR_CELULAR),
    ...(recipient.to ? {} : { contactoSinNumero: true }),
  };
}

// ----- Primer turno sin modelo (30-11-2026) -----
// El 79% del gasto en IA era el primer turno: el cliente llega de un anuncio con el texto predeterminado, el agente
// busca el producto y llama a esta misma funcion (3-4 llamadas al modelo para un paso que no decide nada). Ahora un
// nodo del flujo ("auto-present", antes del agente) llama aqui directo: si el caso es el tipico, la presentacion sale
// sin modelo y el flujo sigue a los recordatorios; si no, responde ok=false y el agente atiende como siempre.
// Aplica SOLO si se cumple todo:
//   - la conversacion no tiene ningun mensaje nuestro todavia (primer contacto);
//   - el cliente escribio 1 a 3 mensajes de texto y el clic del anuncio (referral.source_id) esta entre ellos;
//   - ese anuncio ya esta enlazado a un producto (KV ctwa:<source_id>, el mismo mapa que usa shopify-product-lookup);
//   - lo que escribio es solo la apertura ("hola, quiero informacion / precio / tallas del <producto>"): cualquier
//     palabra fuera de eso (una ciudad, una pregunta, una cantidad) lo manda al agente;
//   - el producto existe y tiene stock.
// Interruptor en KV: primer_turno_auto = "off" | porcentaje 0-100 de conversaciones (sin valor = 0, apagado).
// Se cambia sin desplegar: invoke con { autoAdmin: { pct: 20, KAPSO_API_KEY: "<la clave>" } }.
const AUTO_SWITCH_KEY = "primer_turno_auto";
// Pruebas A/B de mensajes (07-12-2026): porcentaje 0-100 de conversaciones en la variante nueva; "off" o vacio = 0.
// Cada prueba sortea con su propia sal, asi los grupos de una no coinciden con los de la otra.
const COMPACT_KEY = "prueba_presentacion_compacta";  // presentacion con menos mensajes (mismo contenido)
const LADDER_KEY = "prueba_escalera_corta";           // recordatorios sin fotos y escalera de 4 pasos (lo leen check-coverage y foto-seguimiento)
const AUTO_WORDS_KEY = "primer_turno_palabras";
const AUTO_MAX_WORDS = 25;
const AUTO_MAX_INBOUND = 3;
const AUTO_MAX_AGE_S = 15 * 60;
const AUTO_BUDGET_MS = 21000; // el nodo del flujo corta a los 30 s y tumba la conversacion: se termina mucho antes
const AUTO_FETCH_MS = 9000;
const OPENING_WORDS = new Set(("hola holaa holaaa ola alo buenas buenos buen dia dias tarde tardes noche noches quiero quisiera deseo "
  + "necesito me gustaria conseguir obtener saber conocer mas informacion info inf sobre el la los las del de y e o su sus "
  + "precio precios costo costos cuanto cuesta cuestan vale valen sale salen esta estan es son cual cuales que tiene tienen "
  + "promociones promocion promos promo oferta ofertas tallas talla colores color disponibles "
  + "disponible por favor porfa porfavor porfis xfa xf x fa esto este esta ese esa producto productos interesa interesado "
  + "interesada gracias un una lo en para con amiga amigo srta senorita pack set kit par pares unidad "
  + "unidades moldeador moldeadores reductor reductores original nuevo nueva").split(" "));

function plainWords(text) {
  return String(text || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
}

function stemWord(w) {
  return w.length > 4 ? w.replace(/(es|s)$/, "") : w;
}

// true si el mensaje es solo una apertura: todas sus palabras son genericas o nombran al producto / al anuncio.
function isOpeningMessage(text, productText = "", extraWords = "") {
  const words = plainWords(text);
  if (!words.length || words.length > AUTO_MAX_WORDS) return false;
  const allowed = new Set([...OPENING_WORDS].map(stemWord));
  for (const w of plainWords(`${productText} ${extraWords}`)) allowed.add(stemWord(w));
  return words.every((w) => allowed.has(stemWord(w)));
}

function bucketOf(id) {
  let h = 2166136261;
  for (const ch of String(id || "")) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h % 100;
}

async function autoPct(env, key = AUTO_SWITCH_KEY) {
  let raw = "";
  try { raw = env?.KV ? String((await env.KV.get(key)) || "") : ""; } catch { raw = ""; }
  const n = Number(raw.trim());
  if (!raw.trim() || !Number.isFinite(n)) return 0; // "off", vacio o cualquier texto: apagado
  return Math.max(0, Math.min(100, Math.round(n)));
}

async function inExperiment(env, key, conversationId, salt) {
  if (!conversationId) return false;
  const pct = await autoPct(env, key);
  return pct > 0 && bucketOf(`${conversationId}:${salt}`) < pct;
}

async function autoAdmin(cfg, env) {
  if (!env?.KV) return { ok: false, reason: "no_kv" };
  const key = await getEnv(env, "KAPSO_API_KEY");
  const authed = Boolean(key) && cfg.KAPSO_API_KEY === key;
  const changed = [];
  if (cfg.pct !== undefined || cfg.words !== undefined || cfg.compacta !== undefined || cfg.escalera !== undefined) {
    if (!authed) return { ok: false, reason: "no_autorizado" };
    if (cfg.pct !== undefined) { await env.KV.put(AUTO_SWITCH_KEY, String(cfg.pct)); changed.push(AUTO_SWITCH_KEY); }
    if (cfg.words !== undefined) { await env.KV.put(AUTO_WORDS_KEY, String(cfg.words)); changed.push(AUTO_WORDS_KEY); }
    if (cfg.compacta !== undefined) { await env.KV.put(COMPACT_KEY, String(cfg.compacta)); changed.push(COMPACT_KEY); }
    if (cfg.escalera !== undefined) { await env.KV.put(LADDER_KEY, String(cfg.escalera)); changed.push(LADDER_KEY); }
  }
  let words = "";
  try { words = String((await env.KV.get(AUTO_WORDS_KEY)) || ""); } catch { words = ""; }
  return { ok: true, pct: await autoPct(env), words, compacta: await autoPct(env, COMPACT_KEY), escalera: await autoPct(env, LADDER_KEY), changed };
}

function referralOf(m) {
  const r = m?.referral || m?.kapso?.referral;
  return r && r.source_id ? r : null;
}

function inboundText(m) {
  return String(m?.text?.body || m?.kapso?.content || "");
}

// Revisa el historial: { ok, reason, sourceId, referral, texts }.
function autoEligibility(history, nowS = Date.now() / 1000) {
  const msgs = (history || []).slice().sort((a, b) => Number(a.timestamp || 0) - Number(b.timestamp || 0));
  if (msgs.some((m) => dir(m) === "outbound")) return { ok: false, reason: "ya_hay_respuesta" };
  const ins = msgs.filter((m) => dir(m) === "inbound" && m.type !== "reaction");
  if (!ins.length) return { ok: false, reason: "sin_mensajes" };
  if (ins.length > AUTO_MAX_INBOUND) return { ok: false, reason: "muchos_mensajes" };
  if (ins.some((m) => m.type !== "text")) return { ok: false, reason: "no_es_texto" };
  if (nowS - Number(ins[ins.length - 1].timestamp || 0) > AUTO_MAX_AGE_S) return { ok: false, reason: "mensaje_viejo" };
  const referral = ins.map(referralOf).find(Boolean);
  if (!referral) return { ok: false, reason: "sin_anuncio" };
  return { ok: true, sourceId: String(referral.source_id), referral, texts: ins.map(inboundText) };
}

async function fetchWithTimeout(url, init, ms = AUTO_FETCH_MS) {
  if (typeof AbortController !== "function") return fetch(url, init);
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), ms);
  try { return await fetch(url, { ...(init || {}), signal: ac.signal }); } finally { clearTimeout(timer); }
}

async function primerTurno(input, payload, env) {
  const started = Date.now();
  const no = (reason, extra = {}) => ({ ok: false, auto: true, reason, sent: [], ...extra });
  const dry = Boolean(input.dryRun || input.dry_run);
  const ctx = isObj(payload.execution_context) ? payload.execution_context : {};
  const c = isObj(ctx.context) ? ctx.context : {};
  const sys = isObj(ctx.system) ? ctx.system : {};
  const conversationId = input.conversationId || input.conversation_id || c.conversation_id || payload.whatsapp_context?.conversation?.id || "";
  const phoneNumberId = input.phoneNumberId || input.phone_number_id || c.phone_number_id || sys.whatsapp_config?.phone_number_id || DEFAULT_PHONE_NUMBER_ID;
  if (!conversationId) return no("sin_conversacion");

  const pct = await autoPct(env);
  const bucket = bucketOf(conversationId);
  if (!dry && (pct <= 0 || bucket >= pct)) return no(pct <= 0 ? "apagado" : "fuera_del_porcentaje", { bucket });

  const apiKey = await getEnv(env, "KAPSO_API_KEY");
  const apiBase = (await getEnv(env, "KAPSO_API_BASE")) || "https://api.kapso.ai";
  if (!apiKey) return no("missing_kapso_key");
  const kapso = { apiKey, apiBase, phoneNumberId };
  let history = await conversationMessages(kapso, conversationId);
  if (!history) return no("sin_historial");
  // Simulacro sobre conversaciones ya atendidas (solo con dryRun): mira la conversacion como estaba antes de
  // nuestro primer mensaje, para comparar lo que habria hecho con lo que hizo el agente.
  const shadow = dry && input.shadow === true;
  if (shadow) {
    const ts = (m) => Number(m.timestamp || 0);
    const leadTs = Math.max(0, ...history.filter((m) => dir(m) === "inbound" && referralOf(m)).map(ts));
    const firstOut = Math.min(...history.filter((m) => dir(m) === "outbound" && ts(m) >= leadTs).map(ts), Infinity);
    history = history.filter((m) => ts(m) < firstOut); // lo anterior al clic se conserva: un cliente que vuelve va al agente
  }
  const lastTs = Math.max(0, ...history.map((m) => Number(m.timestamp || 0)));
  const elig = autoEligibility(history, shadow ? lastTs : undefined);
  if (!elig.ok) return no(elig.reason, { bucket });

  let handle = "";
  try { handle = env?.KV ? String((await env.KV.get(`ctwa:${elig.sourceId}`)) || "") : ""; } catch { handle = ""; }
  handle = handleFrom(handle);
  if (!handle) return no("anuncio_sin_enlazar", { sourceId: elig.sourceId, bucket });

  const storeUrl = String((await getEnv(env, "STORE_PUBLIC_URL")) || STORE_URL_DEFAULT).replace(/\/+$/, "");
  const got = await productWithBackup(env, storeUrl, handle);
  if (!got.product) return no(got.reason, { handle, sourceId: elig.sourceId, bucket });
  const product = got.product;
  const variants = Array.isArray(product.variants) ? product.variants : [];
  if (!variants.some((v) => v.available)) return no("out_of_stock", { handle, sourceId: elig.sourceId, bucket });

  let extraWords = "";
  try { extraWords = env?.KV ? String((await env.KV.get(AUTO_WORDS_KEY)) || "") : ""; } catch { extraWords = ""; }
  const productText = `${product.title || ""} ${String(product.handle || handle).replace(/-/g, " ")} ${elig.referral.headline || ""} ${elig.referral.body || ""}`;
  const offTopic = elig.texts.find((t) => !isOpeningMessage(t, productText, extraWords));
  if (offTopic !== undefined) return no("mensaje_con_contenido", { handle, bucket, texto: offTopic.slice(0, 120) });

  const recipient = recipientFrom(input, c, history);
  if (!recipient) return no("missing_recipient", { handle, bucket });

  const copy = buildCopy(product, { firstContact: true });
  const media = productMedia(product);
  const compacta = await inExperiment(env, COMPACT_KEY, conversationId, "compacta");
  const plan = (compacta ? planAnuncioCompacto : planAnuncio)(copy, media);
  const followupHint = `te quedó pendiente el *${copy.shortTitle}* — recuerda que en la mayoría de zonas pagas al recibir y el envío es gratis 🙌`;
  const realHandle = product.handle || handle;
  if (dry) {
    return { ok: true, auto: true, dryRun: true, bucket, pct, handle: realHandle, title: product.title, sourceId: elig.sourceId, plan: plan.map((p) => p.kind), texts: elig.texts };
  }

  // Un reintento del nodo no debe repetir la presentacion.
  const lockKey = `auto_pres:${conversationId}`;
  if (env?.KV) {
    let taken = null;
    try { taken = await env.KV.get(lockKey); } catch { taken = null; }
    if (taken) return { ok: true, auto: true, duplicate: true, sent: [], handle: realHandle };
    try { await env.KV.put(lockKey, String(Date.now()), { expirationTtl: 3600 }); } catch { /* KV opcional */ }
  }

  const sent = [];
  const skipped = [];
  let failure = "";
  for (const [i, step] of plan.entries()) {
    if (Date.now() - started > AUTO_BUDGET_MS) { failure = "sin_tiempo"; break; }
    if (i > 0) await new Promise((resolve) => setTimeout(resolve, SEND_GAP_MS));
    const r = await sendStep(kapso, recipient, step, AUTO_FETCH_MS);
    if (r.skipped) skipped.push(r.skipped);
    if (r.ok) { sent.push(...r.kinds); continue; }
    if (step.fallbackText) { failure = "send_failed:precio"; break; }
    // Una foto suelta que falla no frena el resto: el precio y las promos son lo que importa.
    if (step.type === "image" || step.type === "video") { skipped.push(step.kind); continue; }
    failure = `send_failed:${step.kind}`;
    break;
  }

  const hasPrice = ["precio", "video+precio", "foto+precio"].some((k) => sent.includes(k));
  const hasPromos = sent.includes("promos") || sent.includes("promos+foto");
  if (hasPrice || hasPromos) {
    if (env?.KV) {
      const lp = { handle: realHandle, title: product.title, images: media.images.slice(0, 6), video: media.video || null, at: Date.now() };
      try { await env.KV.put(`last_product:${conversationId}`, JSON.stringify(lp), { expirationTtl: KV_TTL_S }); } catch { /* KV opcional */ }
      try { await env.KV.put(`fu_media_idx:${conversationId}`, "0", { expirationTtl: KV_TTL_S }); } catch { /* KV opcional */ }
      try { await env.KV.put(`origen:${conversationId}`, "anuncio", { expirationTtl: KV_TTL_S }); } catch { /* KV opcional */ }
    }
  }
  const complete = hasPrice && hasPromos;
  const sinNumero = recipient.to ? "" : " " + PEDIR_CELULAR;
  const nota = complete
    ? `SI: el sistema ya le envio al cliente la presentacion completa de *${product.title}* (handle ${realHandle}; precio S/ ${fmt(money(product.price))}), con sus promos 3x2 y 5x3 y los botones Lima/Provincia. Quedo pendiente la pregunta "¿eres de Lima o de Provincia?".${sinNumero}`
    : (sent.length
      ? `PARCIAL: de la presentacion de *${product.title}* (handle ${realHandle}) el sistema solo logro enviar: ${sent.join(", ")}. Completa lo que falta (seccion 4) sin repetir lo ya enviado.${sinNumero}`
      : "");
  const out = {
    auto: true, sent, skipped, handle: realHandle, sourceId: elig.sourceId, bucket, ms: Date.now() - started, presentacion: compacta ? "compacta" : "normal",
    ...(recipient.to ? {} : { contactoSinNumero: true }),
  };
  if (!complete) {
    return { ok: false, reason: failure || "incompleta", ...out, ...(nota ? { vars: { presentacion_auto: nota } } : {}) };
  }
  return { ok: true, ...out, followupHint, vars: { followup_hint: followupHint, presentacion_auto: nota } };
}

// ----- Producto con respaldo (08-12-2026) -----
// La web estuvo caida 1 h 20 min y la presentacion esperaba 30 s y fallaba. Cada producto que se lee bien se guarda en
// KV (prod_respaldo:<handle>, se renueva cada 6 h, dura 60 dias); si la tienda no responde en 8 s o da error 5xx, se
// usa esa copia. Un 404 (producto que ya no existe) nunca usa la copia.
const PRODUCT_TIMEOUT_MS = 8000;
const PRODUCT_BACKUP_REFRESH_MS = 6 * 3600 * 1000;
const PRODUCT_BACKUP_TTL_S = 60 * 24 * 3600;

async function productWithBackup(env, storeUrl, handle) {
  const key = `prod_respaldo:${handle}`;
  let backup = null;
  const readBackup = async () => {
    if (backup !== null) return backup;
    try { backup = env?.KV ? JSON.parse((await env.KV.get(key)) || "null") : null; } catch { backup = null; }
    return backup;
  };
  try {
    const res = await fetchWithTimeout(`${storeUrl}/products/${encodeURIComponent(handle)}.js`, { headers: { Accept: "application/json", "User-Agent": "Aurela-Kapso-Bot/1.0" } }, PRODUCT_TIMEOUT_MS);
    // 4xx: el producto no existe (no se usa la copia). 5xx o sin respuesta: tienda con problemas, se usa la copia.
    if (!res.ok && !(Number(res.status) >= 500)) return { product: null, reason: "product_not_found" };
    if (res.ok) {
      const product = await res.json();
      if (product && Array.isArray(product.variants)) {
        const b = await readBackup();
        if (env?.KV && (!b || !b.at || Date.now() - b.at > PRODUCT_BACKUP_REFRESH_MS)) {
          try { await env.KV.put(key, JSON.stringify({ at: Date.now(), p: product }), { expirationTtl: PRODUCT_BACKUP_TTL_S }); } catch { /* KV opcional */ }
        }
        return { product, backup: false };
      }
    }
  } catch { /* tienda caida o lenta: respaldo */ }
  const b = await readBackup();
  if (b && b.p && Array.isArray(b.p.variants)) return { product: b.p, backup: true };
  return { product: null, reason: "tienda_no_responde" };
}

// ----- Texto -----

function buildCopy(product, { firstContact }) {
  const title = String(product.title || "").trim();
  const shortTitle = title.split(/\s[-–—]\s/)[0].trim() || title;
  const price = money(product.price);
  const compare = product.compare_at_price ? money(product.compare_at_price) : 0;
  const footwear = /\b(sandalia|pantufla|slide|zapat|calzado|chancla)/i.test(title);
  const unit = footwear ? "par" : "unidad";
  const units = footwear ? "pares" : "unidades";
  const hola = firstContact ? "¡Hola! Soy *Akemi* de Aurela 😊\n\n" : "";
  const envio = price > FREE_SHIPPING_FROM ? " con *envío gratis* 📦" : "";
  const ancla = compare > price ? `\nAntes *S/ ${fmt(compare)}*, hoy *S/ ${fmt(price)}* 🔥` : "";
  const options = (product.options || [])
    .filter((o) => o && o.name && !/^title$/i.test(o.name) && Array.isArray(o.values) && o.values.length > 1)
    .map((o) => ({ name: o.name, values: availableValues(product, o) }))
    .filter((o) => o.values.length);
  const opciones = options.length ? "\n\n" + options.map((o) => `${o.name}: ${o.values.join(", ")}`).join(" · ") : "";
  const pregunta = "\n\nPara dejártelo listo, ¿eres de *Lima* o de *Provincia*? 😊";
  const key = productKey(title, product.handle);

  let precio;
  let promos;
  if (key === "beewax") {
    precio = `${hola}Sí, es la *BeeWax™ – Cera de Abeja Natural para Muebles* 🪵✨\n\n`
      + "Con una sola pasada la madera reseca vuelve a lucir *como nueva*: la nutre, la protege de rayones y humedad, y deja un *brillo natural que dura semanas*. Y rinde muchísimo — un pote de 300g te alcanza para varios muebles.\n\n"
      + `Queda en *S/ ${fmt(price)}*${envio} y en la mayoría de zonas *pagas al recibir* (revisas tu producto en la puerta antes de pagar 🙌).${ancla}`;
    promos = `🔥 *Aprovecha hoy:*\n• 1 unidad (300g): *S/ ${fmt(price)}*\n• *3x2*: llevas 3 por *S/ ${fmt(price * 2)}* (pagas 2) — para dejar *toda la casa* impecable\n• *5x3*: llevas 5 por *S/ ${fmt(price * 3)}* (pagas 3)${pregunta}`;
  } else {
    precio = `${hola}Sí, lo tengo: *${title}*.\n\nQueda en *S/ ${fmt(price)}* por ${unit}${envio} y en la mayoría de zonas *pagas al recibir* 😊.${ancla}`;
    const regalos = GIFTS[key] || null;
    const l1 = `• 1 ${unit}: *S/ ${fmt(price)}*${regalos ? ` + ${regalos[0]}` : ""}`;
    const l3 = `• 3x2: Lleva 3 ${units} por *S/ ${fmt(price * 2)}* (pagas solo 2)${regalos ? ` + ${regalos[1]}` : ""}`;
    const l5 = `• 5x3: Lleva 5 ${units} por *S/ ${fmt(price * 3)}* (pagas solo 3)${regalos ? ` + ${regalos[2]}` : ""}`;
    promos = `🔥 Promociones disponibles:\n${l1}\n${l3}\n${l5}${opciones}${pregunta}`;
  }
  return { title, shortTitle, precio, promos: promos.slice(0, 1024), options };
}

// Regalos por cantidad (los agrega create-shopify-order; aqui solo se comunican, como pide el prompt).
const GIFTS = {
  eggmixer: ["*Papel para Freidora de Aire* GRATIS 🎁", "*Papel para Freidora* + *Malla Coladora* GRATIS 🎁🎁", "*Papel para Freidora* + *Malla Coladora* + *CrabHolder* GRATIS 🎁🎁🎁"],
  suntent: ["*Kit Playero Infantil* + *Pistola de Agua* GRATIS 🎁🎁", "*2 Pistolas de Agua* + *Kit Playero* GRATIS 🎁🎁🎁", "*2 Kit Playero* + *2 Pistolas de Agua* GRATIS 🎁🎁🎁🎁"],
};

function productKey(title, handle) {
  const t = `${title} ${handle}`.toLowerCase();
  if (/beewax|cera-de-abeja|cera de abeja/.test(t)) return "beewax";
  if (/eggmixer/.test(t)) return "eggmixer";
  if (/suntent/.test(t)) return "suntent";
  return "";
}

function availableValues(product, option) {
  const idx = Number(option.position || 1);
  const vs = (product.variants || []).filter((v) => v.available).map((v) => v[`option${idx}`]).filter(Boolean);
  return option.values.filter((val) => vs.includes(val));
}

// ----- Medios y planes de envio -----

// Fotos de un color agotado fuera, y primero las del color disponible. Caso Crucis+ (18-11): solo hay Negro y la 2da
// foto era "crucis-cobre-clasico-3x4.jpg". La tienda no dice que foto es de que color: se usa la foto destacada de
// cada variante y, si no hay, el nombre del archivo (el color sin tildes ni espacios: "cobre-clasico", "negro").
function slugColor(v) {
  return String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function variantValues(v) {
  const vals = [v?.option1, v?.option2, v?.option3].filter(Boolean);
  if (!vals.length && v?.title && v.title !== "Default Title") vals.push(...String(v.title).split(" / "));
  return vals.map(slugColor).filter((x) => x.length >= 4);
}

function filterImagesByStock(product, images) {
  const variants = Array.isArray(product.variants) ? product.variants : [];
  if (variants.length < 2 || variants.every((v) => v.available)) return images;
  const availableVals = new Set(variants.filter((v) => v.available).flatMap(variantValues));
  const soldOutVals = [...new Set(variants.filter((v) => !v.available).flatMap(variantValues))].filter((x) => !availableVals.has(x));
  const soldOutImgs = new Set(variants.filter((v) => !v.available).map((v) => v.featured_image?.src || v.featured_image).filter(Boolean)
    .map((u) => String(u).split("?")[0].replace(/^https?:/, "")));
  const file = (u) => slugColor(decodeURIComponent(String(u).split("?")[0].split("/").pop() || ""));
  const has = (u, vals) => [...vals].some((x) => file(u).includes(x));
  const multi = (u) => /(^|-)(ambas|ambos|colores|todos|todas|variantes)(-|$)/.test(file(u)); // "crucis-ambas.jpg"
  const kept = images.filter((u) => !soldOutImgs.has(String(u).split("?")[0].replace(/^https?:/, ""))
    && !multi(u) && !(has(u, soldOutVals) && !has(u, availableVals)));
  if (!kept.length) return images;
  return [...kept.filter((u) => has(u, availableVals)), ...kept.filter((u) => !has(u, availableVals))];
}

function productMedia(product) {
  const allImages = (product.images || []).map((s) => (typeof s === "string" ? s : s?.src)).filter((s) => /^https:\/\//i.test(s || ""));
  const images = filterImagesByStock(product, allImages);
  let video = "";
  for (const m of product.media || []) {
    if (m?.media_type !== "video") continue;
    const srcs = (m.sources || []).filter((s) => s?.url);
    const mp4 = srcs.filter((s) => /mp4/i.test(s.format || s.mime_type || s.url));
    const pick = (mp4.length ? mp4 : srcs).sort((a, b) => (Number(a.height) || 1e9) - (Number(b.height) || 1e9))[0];
    if (pick) { video = pick.url; break; }
  }
  return { images, video };
}

// El texto del precio va como texto del video (un mensaje menos por presentacion: Kapso cobra cada mensaje sobre los
// 100 mil del plan, 07-12-2026). Si el video falla, el precio se manda como texto aparte (fallbackText).
function planAnuncio(copy, media) {
  const plan = [];
  if (media.video) plan.push({ kind: "video+precio", type: "video", link: media.video, caption: copy.precio.slice(0, 1024), fallbackText: copy.precio });
  else plan.push({ kind: "precio", type: "text", text: copy.precio });
  for (const img of media.images.slice(0, 2)) plan.push({ kind: "foto", type: "image", link: img, caption: "" });
  plan.push({ kind: "promos", type: "buttons", body: copy.promos, buttons: LIMA_PROVINCIA });
  return plan;
}

// Prueba "presentacion compacta": el mismo contenido en menos mensajes. Con video: video con el precio, 1 foto y las
// promos con la otra foto de cabecera (3 mensajes en vez de 4). Sin video: la 1ra foto con el precio y las promos con
// la 2da de cabecera (2 en vez de 4).
function planAnuncioCompacto(copy, media) {
  const imgs = media.images;
  const plan = [];
  let header = "";
  if (media.video) {
    plan.push({ kind: "video+precio", type: "video", link: media.video, caption: copy.precio.slice(0, 1024), fallbackText: copy.precio });
    if (imgs.length >= 2) { plan.push({ kind: "foto", type: "image", link: imgs[0], caption: "" }); header = imgs[1]; } else header = imgs[0] || "";
  } else if (imgs[0]) {
    plan.push({ kind: "foto+precio", type: "image", link: imgs[0], caption: copy.precio.slice(0, 1024), fallbackText: copy.precio });
    header = imgs[1] || "";
  } else {
    plan.push({ kind: "precio", type: "text", text: copy.precio });
  }
  plan.push({ kind: header ? "promos+foto" : "promos", type: "buttons", body: copy.promos, buttons: LIMA_PROVINCIA, headerImage: header });
  return plan;
}

// Envia un paso con respaldo: si el video o la foto que llevaba el precio falla, el precio sale como texto; si la foto
// de cabecera de las promos falla, la foto va suelta y las promos sin cabecera. Devuelve los tipos enviados.
async function sendStep(kapso, recipient, step, timeoutMs = 0) {
  const send = async (st) => {
    try { return await sendMessage(kapso, recipient, st, timeoutMs); } catch (error) { return { ok: false, error: String(error && error.message || error) }; }
  };
  let r = await send(step);
  if (r.ok) return { ok: true, kinds: [step.kind] };
  if (step.fallbackText) {
    const t = await send({ kind: "precio", type: "text", text: step.fallbackText });
    if (t.ok) return { ok: true, kinds: ["precio"], skipped: step.type === "video" ? "video" : "foto" };
    return { ok: false, error: t.error, skipped: step.type === "video" ? "video" : "foto" };
  }
  if (step.headerImage) {
    const kinds = [];
    const f = await send({ kind: "foto", type: "image", link: step.headerImage, caption: "" });
    if (f.ok) kinds.push("foto");
    r = await send({ ...step, headerImage: "" });
    if (r.ok) return { ok: true, kinds: kinds.concat("promos"), skipped: f.ok ? undefined : "foto" };
  }
  return { ok: false, error: r.error };
}

function planOrganico(copy, media) {
  const plan = [];
  let headerImage = "";
  if (media.video) {
    plan.push({ kind: "video+precio", type: "video", link: media.video, caption: copy.precio.slice(0, 1024) });
    headerImage = media.images[0] || "";
  } else if (media.images[0]) {
    plan.push({ kind: "foto+precio", type: "image", link: media.images[0], caption: copy.precio.slice(0, 1024) });
    headerImage = media.images[1] || "";
  } else {
    plan.push({ kind: "precio", type: "text", text: copy.precio });
  }
  plan.push({ kind: headerImage ? "promos+foto" : "promos", type: "buttons", body: copy.promos, buttons: LIMA_PROVINCIA, headerImage });
  return plan;
}

// ----- WhatsApp (proxy de Kapso) -----

// WhatsApp baja la foto/video desde el link tal cual: un nombre con "™" sin codificar le da HTTP 400 y el mensaje
// falla (131053), como paso con el video del AirClip el 30-10.
function mediaLink(url) {
  const s = String(url || "");
  try { return encodeURI(decodeURI(s)); } catch { return encodeURI(s); }
}

async function sendMessage(kapso, recipient, step, timeoutMs = 0) {
  const msg = { messaging_product: "whatsapp", ...recipient };
  if (step.type === "text") Object.assign(msg, { type: "text", text: { preview_url: false, body: step.text } });
  else if (step.type === "image") Object.assign(msg, { type: "image", image: { link: mediaLink(step.link), ...(step.caption ? { caption: step.caption } : {}) } });
  else if (step.type === "video") Object.assign(msg, { type: "video", video: { link: mediaLink(step.link), ...(step.caption ? { caption: step.caption } : {}) } });
  else if (step.type === "buttons") {
    Object.assign(msg, {
      type: "interactive",
      interactive: {
        type: "button",
        ...(step.headerImage ? { header: { type: "image", image: { link: mediaLink(step.headerImage) } } } : {}),
        body: { text: step.body.slice(0, 1024) },
        action: { buttons: step.buttons.map((b) => ({ type: "reply", reply: { id: b.id, title: b.title.slice(0, 20) } })) },
      },
    });
  }
  const url = `${kapso.apiBase}/meta/whatsapp/${API_VERSION}/${encodeURIComponent(kapso.phoneNumberId)}/messages`;
  const init = { method: "POST", headers: { "X-API-Key": kapso.apiKey, "Content-Type": "application/json" }, body: JSON.stringify(msg) };
  const r = timeoutMs > 0 ? await fetchWithTimeout(url, init, timeoutMs) : await fetch(url, init);
  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data?.messages?.[0]?.id) return { ok: false, error: JSON.stringify(data?.error || data).slice(0, 300) };
  return { ok: true, id: data.messages[0].id };
}

async function conversationMessages(kapso, conversationId) {
  try {
    const url = `${kapso.apiBase}/meta/whatsapp/${API_VERSION}/${encodeURIComponent(kapso.phoneNumberId)}/messages?conversation_id=${encodeURIComponent(conversationId)}&limit=100`;
    const r = await fetch(url, { headers: { "X-API-Key": kapso.apiKey } });
    if (!r.ok) return null;
    const body = await r.json();
    return Array.isArray(body?.data) ? body.data : null;
  } catch {
    return null;
  }
}

function dir(m) {
  return m?.kapso?.direction || m?.direction || "";
}

function recipientFrom(input, c, history) {
  const digits = (v) => String(v || "").replace(/\D/g, "");
  const phone = digits(input.to || input.phone || c.phone_number || c.wa_id || c.contact?.wa_id);
  if (phone.length >= 9) return { to: phone };
  for (const m of [...(history || [])].reverse()) {
    if (dir(m) !== "inbound") continue;
    const p = digits(m?.kapso?.phone_number || m?.from);
    if (p.length >= 9) return { to: p };
  }
  const bsuid = c.whatsapp_business_scoped_user_id || c.contact?.business_scoped_user_id
    || (history || []).map((m) => m?.from_user_id).find(Boolean);
  return bsuid ? { recipient: bsuid } : null;
}

// "anuncio" si algun entrante trae referral de Click-to-WhatsApp. Sin datos, "anuncio" (formato de siempre).
async function conversationOrigin(env, conversationId, history) {
  if (!conversationId) return "anuncio";
  const key = `origen:${conversationId}`;
  try { const cached = env?.KV ? await env.KV.get(key) : null; if (cached === "anuncio" || cached === "organico") return cached; } catch { /* KV opcional */ }
  if (!history) return "anuncio";
  const origin = history.some((m) => dir(m) === "inbound" && (m.referral || m?.kapso?.referral)) ? "anuncio" : "organico";
  try { if (env?.KV) await env.KV.put(key, origin, { expirationTtl: KV_TTL_S }); } catch { /* KV opcional */ }
  return origin;
}

// ----- Utilidades -----

function handleFrom(value) {
  const s = String(value || "").trim();
  const m = s.match(/\/products\/([^/?#\s]+)/i);
  const h = m ? m[1] : s;
  try { return decodeURIComponent(h).replace(/\.js$/i, "").replace(/\/+$/, "").trim(); } catch { return h.trim(); }
}

async function getEnv(env, name) {
  const alt = name.replace(/_/g, "").replace(/^./, (x) => x.toLowerCase());
  const direct = env?.[name] || env?.[alt] || globalThis[name] || globalThis[alt];
  if (direct) return String(direct);
  try { const v = env?.KV ? await env.KV.get(name) : null; if (v) return String(v); } catch { /* KV opcional */ }
  return "";
}

function money(cents) {
  const n = Number(cents || 0);
  return Math.round(n) / 100;
}

function fmt(n) {
  const v = Math.round(Number(n) * 100) / 100;
  return Number.isInteger(v) ? String(v) : v.toFixed(2);
}

function isObj(v) {
  return Boolean(v) && typeof v === "object" && !Array.isArray(v);
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

globalThis.__aurelaPresentarProducto = {
  filterImagesByStock, handleRequest, buildCopy, productMedia, planAnuncio, planOrganico, handleFrom, recipientFrom,
  isOpeningMessage, autoEligibility, bucketOf, primerTurno, planAnuncioCompacto, productWithBackup };
