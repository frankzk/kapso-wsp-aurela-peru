async function handler(request, env) {
  return handleRequest(request, env || globalThis);
}

const DEFAULT_SHOP_DOMAIN = "aurela-peru.myshopify.com";
const DEFAULT_PUBLIC_SHOP_DOMAIN = "aurela.pe";
const DEFAULT_API_VERSION = "2026-04";
const CATALOG_CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_CATALOG_PAGES = 20;
const DEFAULT_PHONE_NUMBER_ID = "1241790819006805";
const CTWA_MAX_PAGES = 3;

const FASHION_BAG_DIRECT_RE = /\b(cartera|carteras|bolso|bolsos|morral|morrales|bandolera|bandoleras)\b/;
const FASHION_BAG_BOLSA_RE = /\b(bolsa|bolsas)\b/;
const FASHION_BAG_SUPPORT_RE = /\b(hombro|cruzado|cruzada|mano|mujer|cuero|pu|livia|almendra|daysi|daisy|madison|elegante|funcional|disenador|lujo|suave|sofisticada)\b/;
const NON_FASHION_BAG_ACCESSORY_RE = /\b(organizador|organizadora|organizadores|gancho|ganchos|armario|closet|percha|perchas|trapeador|trapeadores|escoba|escobas|parasol|auto|autos|automovil|automoviles|carro|carros|vehiculo|vehiculos|coche|coches|soporte|soportes|slimvisor|handyhold|strapsafe|tapa|tapas|rack|estante|estantes|basura|limpieza|maquillaje|cosmetico|cosmeticos|brocha|brochas|pincel|pinceles|silicona|viaje|viajes|neceser|estuche|contenedor|contenedores|malla|visera)\b/;

const PRODUCT_STOPWORDS = new Set([
  "aurela",
  "con",
  "del",
  "una",
  "alguna",
  "algunas",
  "alguno",
  "algunos",
  "compra",
  "comprar",
  "comprarlo",
  "consulta",
  "consultar",
  "color",
  "colores",
  "cuanto",
  "cuesta",
  "deseo",
  "disponible",
  "disponibles",
  "duda",
  "elegiste",
  "escogiste",
  "este",
  "hay",
  "hola",
  "info",
  "informacion",
  "interesa",
  "interesada",
  "interesado",
  "las",
  "link",
  "los",
  "mensaje",
  "modelo",
  "modelos",
  "mostrar",
  "muestrame",
  "opcion",
  "opciones",
  "otro",
  "otros",
  "otra",
  "otras",
  "para",
  "pedir",
  "pedirlo",
  "plantilla",
  "por",
  "queda",
  "quedan",
  "que",
  "precio",
  "producto",
  "products",
  "quiero",
  "sale",
  "saber",
  "seleccionaste",
  "stock",
  "talla",
  "tallas",
  "tengo",
  "tiene",
  "tienen",
  "tienes",
  "una",
  "unas",
  "unos",
  "vende",
  "venden",
  "vendes",
  "ver",
  "vistazo",
  "azul",
  "beige",
  "blanca",
  "blanco",
  "celeste",
  "gris",
  "morada",
  "morado",
  "naranja",
  "negra",
  "negro",
  "rosada",
  "rosado",
  "verde",
  // Saludo/cortesia e intencion (relleno conversacional que no es producto).
  "buenas",
  "buenos",
  "dias",
  "tardes",
  "noches",
  "gracias",
  "favor",
  "porfavor",
  "porfa",
  "dime",
  "necesito",
  "quisiera",
  // Logistica/envio: los clientes preguntan envio + producto en un mismo mensaje.
  // Estas palabras no deben "envenenar" la busqueda del producto nombrado.
  "hacen",
  "hace",
  "envio",
  "envios",
  "enviar",
  "envian",
  "envia",
  "manda",
  "mandan",
  "mandar",
  "delivery",
  "reparto",
  "provincia",
  "provincias",
  "ciudad",
  "distrito",
  "region",
  "llega",
  "llegan",
]);

const CATEGORY_RULES = [
  {
    key: "cuchillos",
    label: "cuchillos",
    triggers: [
      "cuchillo",
      "cuchillos",
      "navaja",
      "navajas",
    ],
    terms: [
      "cuchillo",
      "cuchillos",
      "navaja",
      "navajas",
      "kamisori",
      "hokkaido",
      "chef",
    ],
  },
  {
    key: "carteras",
    label: "carteras/bolsos",
    triggers: [
      "cartera",
      "carteras",
      "bolso",
      "bolsos",
      "bolsa",
      "bolsas",
      "morral",
      "morrales",
      "bandolera",
      "bandoleras",
    ],
    terms: [
      "cartera",
      "carteras",
      "bolso",
      "bolsos",
      "bolsa",
      "bolsas",
      "morral",
      "morrales",
      "bandolera",
      "bandoleras",
    ],
  },
  {
    key: "organizadores",
    label: "organizadores",
    triggers: [
      "organizador",
      "organizadores",
      "ordenador",
      "ordenadores",
    ],
    terms: [
      "organizador",
      "organizadores",
      "ordenador",
      "ordenadores",
      "rack",
      "maleta",
      "tapa",
      "tapas",
      "cubiertos",
      "estante",
    ],
  },
  {
    key: "sandalias",
    label: "sandalias",
    triggers: [
      "sandalia",
      "sandalias",
      "chancla",
      "chanclas",
      "pantufla",
      "pantuflas",
      "slide",
      "slides",
      "zapatilla casa",
      "zapatillas casa",
    ],
    terms: [
      "sandalia",
      "sandalias",
      "chancla",
      "chanclas",
      "pantufla",
      "pantuflas",
      "slide",
      "slides",
      "zapatilla casa",
      "zapatillas casa",
    ],
  },
  {
    key: "cocina",
    label: "cocina",
    triggers: ["cocina", "olla", "ollas", "sarten", "sartenes", "pinza", "utensilio", "utensilios"],
    terms: ["cocina", "olla", "ollas", "sarten", "sartenes", "pinza", "utensilio", "utensilios"],
  },
  {
    key: "bano",
    label: "bano",
    triggers: ["bano", "baño", "ducha", "drenaje", "esquinero", "inodoro", "lavamanos", "jabonera"],
    terms: ["bano", "baño", "ducha", "drenaje", "esquinero", "inodoro", "lavamanos", "jabonera"],
  },
  {
    key: "camping",
    label: "camping",
    triggers: ["camping", "campamento", "portatil", "plegable"],
    terms: ["camping", "campamento", "portatil", "plegable", "kamisori"],
  },
  {
    key: "auto",
    label: "auto",
    triggers: ["auto", "autos", "carro", "carros", "vehiculo", "vehículo", "vehiculos", "vehículos", "automovil", "automoviles", "coche", "coches", "car"],
    terms: ["auto", "autos", "carro", "carros", "vehiculo", "vehículo", "vehiculos", "vehículos", "automovil", "automoviles", "coche", "coches", "car"],
  },
  {
    key: "medias",
    label: "medias",
    triggers: ["media", "medias", "calcetin", "calcetines", "calceta", "calcetas", "soquete", "soquetes"],
    terms: ["media", "medias", "calcetin", "calcetines", "calceta", "calcetas", "soquete", "soquetes"],
  },
];

// Synonyms so customer terms match catalog wording (e.g. "medias" == "calcetines" in Peru).
const SYNONYM_GROUPS = [
  ["medias", "media", "calcetines", "calcetin", "calceta", "calcetas", "soquetes", "soquete"],
  ["sandalias", "sandalia", "slides", "slide", "chanclas", "chancla", "pantuflas", "pantufla"],
  ["mochila", "mochilas", "backpack", "backpacks"],
  ["cartera", "carteras", "bolso", "bolsos", "bolsa", "bolsas", "morral", "morrales", "bandolera", "bandoleras"],
];

const SYNONYM_MAP = buildSynonymMap(SYNONYM_GROUPS);

function buildSynonymMap(groups) {
  const map = new Map();
  for (const group of groups) {
    const normalized = [...new Set(group.map((word) => normalizeSearchText(word)).filter(Boolean))];
    for (const word of normalized) {
      const set = map.get(word) || new Set();
      normalized.forEach((other) => set.add(other));
      map.set(word, set);
    }
  }
  return map;
}

function tokenVariants(token) {
  const variants = new Set();
  const add = (value) => {
    const normalized = normalizeSearchText(value);
    if (normalized) variants.add(normalized);
  };

  add(token);
  const synonymSet = SYNONYM_MAP.get(normalizeSearchText(token));
  if (synonymSet) synonymSet.forEach(add);

  for (const variant of [...variants]) {
    expandSingularPlural(variant).forEach(add);
  }

  return [...variants];
}

function expandSingularPlural(token) {
  const output = new Set();
  const normalized = normalizeSearchText(token);
  if (!normalized || normalized.length < 4) return [];

  output.add(normalized);
  if (normalized.endsWith("es") && normalized.length > 5) output.add(normalized.slice(0, -2));
  if (normalized.endsWith("s") && normalized.length > 4) output.add(normalized.slice(0, -1));
  if (!normalized.endsWith("s")) output.add(`${normalized}s`);
  return [...output];
}

function searchableHasToken(searchable, token) {
  const normalizedSearchable = normalizeSearchText(searchable);
  const compactSearchable = compactSearchText(normalizedSearchable);
  const tokens = new Set(normalizedSearchable.split(/\s+/).filter(Boolean));

  return tokenVariants(token).some((variant) => {
    const compactVariant = compactSearchText(variant);
    if (!variant) return false;
    if (variant.includes(" ")) return normalizedSearchable.includes(variant);
    if (tokens.has(variant)) return true;
    return compactVariant.length >= 6 && compactSearchable.includes(compactVariant);
  });
}

if (typeof addEventListener === "function") {
  addEventListener("fetch", (event) => {
    event.respondWith(handleRequest(event.request, globalThis));
  });
}

// El agente no ve si el contacto tiene numero: un cliente que escribe con usuario de WhatsApp (sin numero) llega sin
// phone_number y solo con su ID de usuario. Se avisa en la respuesta para que pida el celular junto con los datos de
// envio (sin celular no hay pedido) y nunca pregunte por "este mismo numero".
function contactWithoutNumber(payload) {
  const ctx = (payload && typeof payload.execution_context === "object" && payload.execution_context) || {};
  const c = (ctx.context && typeof ctx.context === "object" && ctx.context) || {};
  const wa = (payload && typeof payload.whatsapp_context === "object" && payload.whatsapp_context) || {};
  const digits = (v) => String(v || "").replace(/\D/g, "");
  const phone = [c.phone_number, c.wa_id, c.contact?.wa_id, wa.conversation?.phone_number, wa.contact?.wa_id]
    .map(digits).find((d) => d.length >= 9);
  if (phone) return false;
  const msgs = Array.isArray(wa.messages) ? wa.messages : [];
  if (msgs.some((m) => digits(m?.from || m?.kapso?.phone_number).length >= 9)) return false;
  return Boolean(c.whatsapp_business_scoped_user_id || c.contact?.business_scoped_user_id
    || wa.conversation?.business_scoped_user_id || msgs.some((m) => m?.from_user_id));
}

const PEDIR_CELULAR = "IMPORTANTE: este cliente escribe SIN numero de celular visible (usuario de WhatsApp). Cuando le pidas los "
  + "datos de envio, incluye en ESE MISMO mensaje su *numero de celular* (9 digitos, empieza con 9) y pasalo en customer.phone. "
  + "Nunca le preguntes si coordinamos \"a este mismo numero\": no tenemos ninguno.";

async function handleRequest(request, env = globalThis) {
  if (request.method === "GET") return handleRequestCore(request, env);
  let raw = "";
  try { raw = await request.text(); } catch { raw = ""; }
  const response = await handleRequestCore(new Request(request.url || "https://fn.local/", { method: "POST", body: raw || "{}", headers: { "Content-Type": "application/json" } }), env);
  let payload = null;
  try { payload = JSON.parse(raw || "{}"); } catch { payload = null; }
  if (!payload || payload.adSeed || payload.adDebug || payload.catalogDebug) return response;
  try {
    const body = await response.clone().json();
    if (!body || typeof body !== "object" || Array.isArray(body)) return response;
    let out = body;
    let changed = false;
    if (body.product && typeof body.product === "object") {
      const stocked = withStockOnly(body.product);
      if (stocked) { out = { ...out, ...stocked }; changed = true; }
    }
    if (contactWithoutNumber(payload)) { out = { ...out, contactoSinNumero: true, pedirCelular: PEDIR_CELULAR }; changed = true; }
    return changed ? json(out) : response;
  } catch {
    return response;
  }
}

// Variantes agotadas (Crucis+ 20-11: solo Negro, y el bot listo "Cobre clasico, Negro" como colores disponibles porque
// product.options trae todos los valores). Las opciones quedan solo con lo disponible; las variantes siguen con su
// availableForSale para poder responder "esta agotado" si el cliente lo pide.
function withStockOnly(product) {
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const avail = variants.filter((v) => v.availableForSale !== false);
  const sold = variants.filter((v) => v.availableForSale === false);
  if (!avail.length || !sold.length) return null;
  const label = (v) => (v.title && v.title !== "Default Title" ? v.title : Object.values(v.selectedOptions || {}).join(" / "));
  const availValues = new Set(avail.flatMap((v) => Object.values(v.selectedOptions || {}).map(String)));
  const options = Array.isArray(product.options)
    ? product.options.map((o) => (Array.isArray(o.values) ? { ...o, values: o.values.filter((x) => availValues.has(String(x))) } : o))
    : product.options;
  const disponibles = avail.map(label).filter(Boolean);
  const agotados = sold.map(label).filter(Boolean);
  return {
    product: { ...product, options },
    stock: { disponibles, agotados },
    notaStock: `STOCK: solo hay disponible ${disponibles.join(", ")}. AGOTADO: ${agotados.join(", ")}. Ofrece y muestra SOLO lo `
      + "disponible: nunca digas que hay varias opciones disponibles. Si el cliente pide lo agotado, dile con amabilidad que por "
      + "ahora esta agotado y ofrecele el disponible.",
  };
}

async function handleRequestCore(request, env = globalThis) {
  try {
    const input = await readJson(request);
    if (input.adSeed || input.adDebug) return adAdmin(input, env);
    if (input.catalogDebug) {
      const cfg = getConfig(env);
      const t0 = Date.now();
      const cat = await loadPublicCatalog(cfg, env);
      const ms = Date.now() - t0;
      let bytes = -1; try { bytes = JSON.stringify(cat).length; } catch {}
      let kvHas = false; try { kvHas = env?.KV ? Boolean(await env.KV.get(CATALOG_KV_KEY)) : false; } catch {}
      let backupCount = 0; try { const b = env?.KV ? JSON.parse((await env.KV.get(CATALOG_BACKUP_KEY)) || "[]") : []; backupCount = Array.isArray(b) ? b.length : 0; } catch {}
      return json({ ok: true, catalogDebug: true, count: cat.length, bytes, mb: bytes >= 0 ? +(bytes / 1048576).toFixed(2) : -1, kvHasCatalog: kvHas, backupCount, usingBackup: Boolean(globalThis.__AURELA_PUBLIC_CATALOG_CACHE?.respaldo), loadMs: ms });
    }
    const config = getConfig(env);
    const queryText = collectInputText(input);
    const handles = extractHandleCandidates(queryText);

    if (handles.length === 0 && !queryText) {
      return json({
        found: false,
        reason: "missing_product",
        message: "Sobre que producto deseas informacion? Pasame el link o una captura y lo reviso al toque.",
      });
    }

    let product = null;
    let catalogSearch = null;

    for (const handle of handles) {
      product = await getPublicProductByHandle(config, handle);
      if (product) break;
    }

    if (!product) {
      const catalog = await loadPublicCatalog(config, env);

      for (const handle of handles) {
        product = getCatalogProductByHandle(catalog, handle);
        if (product) break;
      }

      if (!product && queryText) {
        catalogSearch = searchCatalogProducts(catalog, queryText, handles);
        product = catalogSearch.product;
      }
    }

    // Con aurela.pe en WooCommerce el respaldo de la API de Shopify queda apagado: encontraria productos que la
    // tienda no vende (y que create-shopify-order no puede pedir), y cuando Shopify cierre solo fallaria.
    let adminChecked = null;
    const shopifyAdmin = async () => {
      if (adminChecked === null) adminChecked = Boolean(config.token) && !(await publicCatalogIsWoo(config, env));
      return adminChecked;
    };

    if (!product && (await shopifyAdmin())) {
      for (const handle of handles) {
        product = await getProductByHandle(config, handle);
        if (product) break;
      }
    }

    if (!product && queryText && (await shopifyAdmin())) {
      const products = await searchProducts(config, queryText, handles);
      product = products[0] || null;
    }

    // Rescate por anuncio (Click-to-WhatsApp): si no se identifico producto y el
    // cliente llego de un anuncio (ej. escribio solo "Precio"), identificar el
    // producto por el anuncio de origen en vez de pedir link/captura.
    let adRescued = false;
    if (!product) {
      const referral = await resolveAdReferral(env, input);
      if (referral) {
        // 1) Mapa preciso source_id -> handle (config del anuncio). Es lo mas
        // confiable: el texto del anuncio describe el uso y suele ser ambiguo.
        const mappedHandle = await getAdMappedHandle(env, referral.source_id);
        if (mappedHandle) {
          product = await getPublicProductByHandle(config, mappedHandle);
          if (!product && (await shopifyAdmin())) product = await getProductByHandle(config, mappedHandle);
        }

        // 2) AUTO-MAPEO en tiempo real: si el anuncio no esta mapeado, extraer el
        // NOMBRE del producto del anuncio (token antes de ™, o "nuestra X") y buscar
        // eso (mucho mas preciso que el cuerpo completo). Si resuelve un unico
        // producto, se aprende el mapeo (KV) para los siguientes clics. Asi un
        // anuncio nuevo se auto-mapea en el PRIMER clic, sin intervencion manual.
        let autoLearned = false;
        // Un producto solo vale para el anuncio si TODAS sus palabras de identidad (RestPro; Calcetines + Tribal)
        // aparecen en el anuncio. Sin esto, una coincidencia floja se guardaba como mapeo fijo y todos los clics
        // siguientes recibian el producto equivocado.
        const adCompact = compactSearchText(normalizeSearchText([referral.headline, referral.body].filter(Boolean).join(" ")));
        let catalogForBrand = null;
        try { catalogForBrand = await loadPublicCatalog(config, env); } catch { catalogForBrand = null; }
        const brandInAd = (p) => {
          // La palabra con ™/® es la marca del producto ("Bolso de Hombro Livia™"): si el anuncio la nombra, es ese.
          const mark = productBrandMarkToken(p?.title);
          if (mark && adCompact.includes(mark)) return true;
          // La primera palabra del titulo, si es un nombre propio que solo usa este producto en todo el catalogo
          // ("Crucis+ Pulsera Magnetica..." y el anuncio dice "Descubre CRUCIS+"), tambien identifica al producto.
          const lead = productLeadToken(p, catalogForBrand);
          if (lead && adCompact.includes(lead)) return true;
          const identity = productIdentityTokens(p?.title);
          if (identity.length > 0 && identity.every((t) => adCompact.includes(t))) return true;
          const descriptor = productDescriptorTokens(p?.title);
          return descriptor.length >= 2 && descriptor.every((t) => adCompact.includes(t));
        };
        if (!product) {
          const candidates = extractProductNameCandidates(referral.headline, referral.body);
          if (candidates.length) {
            const catalog = await loadPublicCatalog(config, env);
            for (const cand of candidates) {
              const s = searchCatalogProducts(catalog, cand, []);
              if (s.product && !s.ambiguous && brandInAd(s.product)) { product = s.product; autoLearned = true; break; }
            }
            if (!product && (await shopifyAdmin())) {
              for (const cand of candidates) {
                const ps = await searchProducts(config, cand, []);
                if (ps.length === 1 && brandInAd(ps[0])) { product = ps[0]; autoLearned = true; break; }
              }
            }
          }
        }
        if (product && autoLearned && referral.source_id && env?.KV?.put) {
          const learnedHandle = product.handle || product.__handle;
          if (learnedHandle) { try { await env.KV.put(`ctwa:${referral.source_id}`, learnedHandle); } catch { /* KV opcional */ } }
        }

        // 3) Ultimo respaldo: busqueda por el texto completo del anuncio. Con el mismo control de identidad: un
        // anuncio de calcetines llego a presentar el CarCleanKit por una coincidencia floja. Sin producto seguro,
        // el agente pregunta en vez de presentar otro.
        if (!product) {
          const adText = adReferralText(referral);
          if (adText) {
            const catalog = await loadPublicCatalog(config, env);
            const adSearch = searchCatalogProducts(catalog, adText, []);
            product = adSearch.product && brandInAd(adSearch.product) ? adSearch.product : null;
            if (!product && (await shopifyAdmin())) {
              const adProducts = await searchProducts(config, adText, []);
              product = adProducts[0] && brandInAd(adProducts[0]) ? adProducts[0] : null;
            }
          }
        }
        if (product) adRescued = true;
      }
    }

    if (!product) {
      if (catalogSearch?.ambiguous) {
        return json({
          found: false,
          reason: "ambiguous",
          input: queryText,
          handlesTried: handles,
          matches: catalogSearch.matches,
          message: buildAmbiguousMessage(catalogSearch.matches),
        });
      }

      if (catalogSearch?.categorySubtypePrompt) {
        return json({
          found: false,
          reason: "category_subtype_needed",
          category: catalogSearch.category,
          input: queryText,
          matches: [],
          message: buildOrganizerSubtypeMessage(),
          customerMessage: buildOrganizerSubtypeMessage(),
          nextAction: "ask_subtype",
        });
      }

      if (catalogSearch?.categoryMatches?.length) {
        // Solo listar productos de la categoria que SI tienen stock. Si toda la categoria
        // esta agotada, avisar + ofrecer asesora (no listar agotados).
        const availableMatches = catalogSearch.categoryMatches.filter((match) => match.available);
        if (availableMatches.length === 0) {
          return json({
            found: false,
            reason: "category_out_of_stock",
            category: catalogSearch.category,
            input: queryText,
            matches: [],
            message: buildCategoryOutOfStockMessage(catalogSearch.category),
            customerMessage: buildCategoryOutOfStockMessage(catalogSearch.category),
            nextAction: "offer_advisor",
          });
        }
        return json({
          found: false,
          reason: "category_matches",
          category: catalogSearch.category,
          input: queryText,
          matches: availableMatches,
          message: buildCategoryMatchesMessage(catalogSearch.category, availableMatches),
          customerMessage: buildCategoryMatchesMessage(catalogSearch.category, availableMatches),
          nextAction: "ask_product_choice",
        });
      }

      return json({
        found: false,
        reason: "not_found",
        input: queryText,
        handlesTried: handles,
        message: "Para no darte un dato incorrecto, pasame el link o una captura del producto y lo reviso al toque.",
      });
    }

    const normalizedProduct = normalizeAnyProduct(product, config.publicShopDomain);
    const outOfStock = isProductOutOfStock(normalizedProduct);

    if (outOfStock) {
      // Nunca ofrecer un producto agotado como alternativa: buscar solo alternativas EN STOCK
      // de la misma categoria. Si no hay ninguna, avisar + ofrecer asesora (sin empujar otra categoria).
      const catalog = await loadPublicCatalog(config, env);
      const alternatives = findInStockAlternatives(catalog, normalizedProduct);
      return json({
        found: true,
        source: normalizedProduct.__source || "shopify",
        product: normalizedProduct,
        outOfStock: true,
        alternatives,
        customerMessage: buildOutOfStockMessage(normalizedProduct, alternatives),
        nextAction: alternatives.length > 0 ? "offer_alternative" : "offer_advisor",
      });
    }

    return json({
      found: true,
      source: normalizedProduct.__source || "shopify",
      adRescued,
      // "anuncio" (Click-to-WhatsApp, mensajes gratis) u "organico" (web/directo, cada mensaje de servicio se cobra):
      // decide el formato de la presentacion. null si no vino conversationId.
      origen: adRescued ? "anuncio" : await conversationOrigin(env, input),
      product: normalizedProduct,
      outOfStock: false,
      customerMessage: buildProductFoundMessage(normalizedProduct),
      nextAction: "ask_quantity",
    });
  } catch (error) {
    return json({
      found: false,
      reason: "lookup_error",
      message: "No pude validar el producto en Shopify en este momento. Un asesor puede revisarlo.",
      error: safeError(error),
    }, 500);
  }
}

async function readJson(request) {
  if (request.method === "GET") {
    const url = new URL(request.url);
    return Object.fromEntries(url.searchParams.entries());
  }

  const text = await request.text();
  if (!text.trim()) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { message: text };
  }
}

function getConfig(env = globalThis) {
  const shopDomain = env.SHOPIFY_SHOP_DOMAIN || env.sHOPIFYSHOPDOMAIN || globalThis.SHOPIFY_SHOP_DOMAIN || globalThis.sHOPIFYSHOPDOMAIN || DEFAULT_SHOP_DOMAIN;
  const publicShopDomain = env.SHOPIFY_PUBLIC_SHOP_DOMAIN || env.sHOPIFYPUBLICSHOPDOMAIN || globalThis.SHOPIFY_PUBLIC_SHOP_DOMAIN || globalThis.sHOPIFYPUBLICSHOPDOMAIN || DEFAULT_PUBLIC_SHOP_DOMAIN;
  const apiVersion = env.SHOPIFY_API_VERSION || env.sHOPIFYAPIVERSION || globalThis.SHOPIFY_API_VERSION || globalThis.sHOPIFYAPIVERSION || DEFAULT_API_VERSION;
  const token = env.SHOPIFY_ADMIN_ACCESS_TOKEN || env.sHOPIFYADMINACCESSTOKEN || globalThis.SHOPIFY_ADMIN_ACCESS_TOKEN || globalThis.sHOPIFYADMINACCESSTOKEN;

  return { apiVersion, publicShopDomain, shopDomain, token };
}

// --- Rescate por anuncio Click-to-WhatsApp ---------------------------------
// Origen de la conversacion, compartido con check-coverage (misma clave de KV, origen:<conversationId>).
async function conversationOrigin(env, input) {
  const root = isPlainObject(input.input) ? { ...input, ...input.input } : input;
  const conversationId = root.conversationId || root.conversation_id;
  if (!conversationId) return null;
  const key = `origen:${conversationId}`;
  try { const cached = env?.KV ? await env.KV.get(key) : null; if (cached === "anuncio" || cached === "organico") return cached; } catch { /* KV opcional */ }
  let origin = null;
  try { origin = (await resolveAdReferral(env, input)) ? "anuncio" : "organico"; } catch { origin = null; }
  // Solo se guarda lo seguro: si la API de Kapso fallo, "no encontre anuncio" no prueba que sea organica.
  try { if (origin === "anuncio" && env?.KV) await env.KV.put(key, origin, { expirationTtl: 3 * 24 * 3600 }); } catch { /* KV opcional */ }
  return origin;
}

async function resolveAdReferral(env, input) {
  let referral = extractInlineReferral(input);
  if (!referral) referral = await fetchCtwaReferral(env, input);
  return referral;
}

async function resolveAdText(env, input) {
  return adReferralText(await resolveAdReferral(env, input));
}

// Mapa preciso anuncio -> producto, guardado en KV como ctwa:<source_id> = handle.
async function getAdMappedHandle(env, sourceId) {
  if (!sourceId || !env?.KV?.get) return null;
  try {
    const handle = await env.KV.get(`ctwa:${sourceId}`);
    return handle || null;
  } catch {
    return null;
  }
}

function extractInlineReferral(node, depth = 0) {
  if (!node || depth > 6) return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const r = extractInlineReferral(item, depth + 1);
      if (r) return r;
    }
    return null;
  }
  if (typeof node === "object") {
    const st = String(node.source_type || node.sourceType || "").toLowerCase();
    const hasCopy = node.headline || node.body;
    const isAd = st === "ad" || st === "post";
    if ((isAd && (hasCopy || node.source_id)) || (hasCopy && (node.ctwa_clid || node.source_id || node.source_url))) {
      return {
        source_type: st || "ad",
        source_id: node.source_id || node.sourceId || node.source_ad_id || "",
        headline: node.headline || node.title || "",
        body: node.body || node.description || "",
      };
    }
    for (const value of Object.values(node)) {
      const r = extractInlineReferral(value, depth + 1);
      if (r) return r;
    }
  }
  return null;
}

function extractReferral(message) {
  const referral = message?.referral || message?.message?.referral || message?.kapso?.referral;
  if (referral && (referral.source_id || referral.source_type || referral.ctwa_clid)) return referral;
  return null;
}

function adReferralText(referral) {
  if (!referral) return "";
  const parts = [referral.headline, referral.body].filter((s) => typeof s === "string" && s.trim());
  return parts.join(" ").replace(/\s+/g, " ").trim().slice(0, 400);
}

// Extrae candidatos de NOMBRE de producto del texto del anuncio, ordenados de
// mas a menos especifico. Sirve para auto-mapear un anuncio nuevo con precision
// (buscar "TravelersBackpack" o "Cera de Abeja Natural", no todo el cuerpo).
// Las palabras que identifican al producto: el nombre antes del primer separador ("RestPro: ...", "CabinRack™ - ...")
// o, sin separador, las primeras 7 palabras, sin las genericas. "Pack de 10 Pares de Calcetines Tribal ..." da
// ["calcetines", "tribal"]: asi un anuncio de los Tribal no puede quedar mapeado al pack FourLines (antes bastaba
// con que el anuncio dijera "pack").
const IDENTITY_GENERIC = new Set(["pack", "packs", "set", "kit", "combo", "juego", "pares", "unidades", "unidad", "piezas"]);
// Respaldo para anuncios que describen sin nombrar la marca ("Con nuestra Cera de Abeja Natural..." para
// "BeeWax™ - Cera de Abeja Natural para..."): las primeras 3 palabras utiles despues del separador.
function productDescriptorTokens(title) {
  const parts = String(title || "").split(/\s[-–—:|]\s|:\s|\s[-–—]/);
  if (parts.length < 2) return [];
  return normalizeSearchText(parts.slice(1).join(" ")).split(/\s+/)
    .filter((t) => t.length >= 4 && !/^\d+$/.test(t) && !IDENTITY_GENERIC.has(t) && !PRODUCT_STOPWORDS.has(t))
    .slice(0, 3).map(compactSearchText);
}

function productIdentityTokens(title) {
  const raw = String(title || "");
  const head = raw.split(/\s[-–—:|]\s|:\s|\s[-–—]/)[0] || raw;
  return normalizeSearchText(head).split(/\s+/).slice(0, 7)
    .filter((t) => t.length >= 4 && !/^\d+$/.test(t) && !IDENTITY_GENERIC.has(t) && !PRODUCT_STOPWORDS.has(t))
    .map(compactSearchText);
}

// Primera palabra del titulo como marca (08-12-2026): vale solo si tiene 5+ letras, no es generica y ningun otro producto
// del catalogo (con otro handle) la usa en su titulo. "Crucis+ Pulsera..." -> "crucis". "Bolso ...", "Set ..." -> "".
function productLeadToken(product, catalog) {
  if (!product || !Array.isArray(catalog) || !catalog.length) return "";
  const first = normalizeSearchText(String(product.title || "")).split(/\s+/).filter(Boolean)[0] || "";
  if (first.length < 5 || /\d/.test(first) || IDENTITY_GENERIC.has(first) || PRODUCT_STOPWORDS.has(first)) return "";
  const token = compactSearchText(first);
  const handle = product.handle || product.__handle;
  const others = catalog.filter((x) => x && (x.handle || x.__handle) !== handle
    && normalizeSearchText(String(x.title || "")).split(/\s+/).map(compactSearchText).includes(token));
  return others.length ? "" : token;
}

// Marca registrada del titulo: la palabra justo antes de ™/®/© ("Bolso de Hombro Livia™" -> "livia";
// "AirClip 360™" -> "airclip"). Vacio si el titulo no la trae o es una palabra generica.
function productBrandMarkToken(title) {
  const m = String(title || "").match(/([\p{L}\p{N}'’-]+)(?:\s+\d+)?\s*[™®©]/u);
  if (!m) return "";
  const word = normalizeSearchText(m[1]).split(/\s+/).filter(Boolean).pop() || "";
  if (word.length < 4 || /^\d+$/.test(word) || IDENTITY_GENERIC.has(word) || PRODUCT_STOPWORDS.has(word)) return "";
  return compactSearchText(word);
}

function extractProductNameCandidates(headline, body) {
  const text = [headline, body].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
  if (!text) return [];
  const out = [];
  const push = (v) => {
    const s = String(v || "").replace(/\s+/g, " ").trim();
    if (s && s.length >= 3 && !out.some((x) => x.toLowerCase() === s.toLowerCase())) out.push(s);
  };
  const W = "A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9'’®™-";

  // 1) Marca(s) antes de ™/®/©: hasta 3 palabras, y tambien solo la ultima palabra.
  const tmRe = new RegExp(`([${W}]+(?:\\s+[${W}]+){0,2})\\s*[™®©]`, "g");
  let m;
  while ((m = tmRe.exec(text)) !== null) {
    const phrase = m[1].replace(/^(la|el|los|las|tu|tus|un|una|nuestro|nuestra|nuestros|nuestras)\s+/i, "").trim();
    push(phrase);
    const words = phrase.split(" ");
    if (words.length > 1) push(words[words.length - 1]); // solo la marca final (ej. "Austin")
  }

  // 2) Frase tras "nuestro/nuestra/el/la...": el nombre suele ir ahi.
  // Admite numeros y hasta 7 palabras: "el Pack de 10 Pares de Calcetines Tribal" (antes se cortaba en "Pack de").
  const ourRe = new RegExp(`\\b(?:nuestr[oa]s?|el|la|los|las|tu|tus)\\s+([A-ZÁÉÍÓÚÑ][${W}]*(?:\\s+(?:de|del|para|con|y|a|natural|premium|pro|plus|\\d+|[A-ZÁÉÍÓÚÑ][${W}]*)){0,7})`, "g");
  while ((m = ourRe.exec(text)) !== null) push(m[1]);

  // 2b) Marca tras "Conoce / Descubre / Te presentamos" (a menudo en MAYUSCULAS y sin ™: "¡Conoce POSTUREFIT de...").
  // El nombre puede traer el tipo delante ("CONOCE EL BOLSO LIVIA DE AURELA"): se toma la frase hasta el primer conector
  // y tambien su ultima palabra (la marca), antes que la primera sola ("BOLSO" seria una categoria, no un producto).
  const introRe = new RegExp(`\\b(?:conoce|descubre|presentamos|presentamos a|te presentamos)\\s+(?:a\\s+|el\\s+|la\\s+|los\\s+|las\\s+|nuestr[oa]s?\\s+)?([+${W}]{4,}(?:\\s+[+${W}]{2,}){0,3})`, "gi");
  const introStop = /^(de|del|para|con|y|e|en|que|es|un|una|unos|unas|el|la|los|las|tu|tus|su|sus|al|por|como|hoy|ya|aqui|aquí)$/i;
  // La frase completa tras "Conoce/Descubre" hasta el primer signo de puntuacion, con conectores incluidos (08-12-2026):
  // "CONOCE EL CORTADOR Y ORGANIZADOR DE PASTILLAS 4 EN 1 E-CHU." -> antes solo quedaba "CORTADOR" (ambiguo).
  const introFullRe = /\b(?:conoce|descubre|te presentamos|presentamos)\s+(?:a\s+|el\s+|la\s+|los\s+|las\s+|nuestr[oa]s?\s+)?([^.,;:!?¡¿\n]{4,90})/gi;
  while ((m = introFullRe.exec(text)) !== null) {
    const phrase = m[1].replace(/[^\p{L}\p{N}\s+'’-]/gu, " ").replace(/\s+/g, " ").trim();
    const words = phrase.split(" ");
    if (words.length >= 3 && words.length <= 10 && /^[A-ZÁÉÍÓÚÑ0-9]/.test(words[0])) push(phrase);
  }
  while ((m = introRe.exec(text)) !== null) {
    const tokens = [];
    for (const raw of m[1].split(" ")) {
      const word = raw.replace(/\+$/, "");
      if (!/[A-ZÁÉÍÓÚÑ0-9]/.test(word[0] || "") || introStop.test(word)) break;
      tokens.push(word);
    }
    const first = tokens[0] || "";
    if (!/[A-ZÁÉÍÓÚÑ]/.test(first[0] || "") || /^(una|unos|unas|como|todo|todos|esta|este|nuestra|nuestro)$/i.test(first)) continue;
    if (tokens.length > 1) {
      push(tokens.join(" "));
      push(tokens[tokens.length - 1]);
    }
    push(first);
  }

  // 2c) Nombre propio en el cuerpo, sin ™ ni "Conoce": 2 a 4 palabras seguidas con mayuscula inicial
  // ("Fat-Burn Shorts combina cintura alta..."). Las frases todo en MAYUSCULAS son gritos del anuncio, no nombres.
  const properRe = new RegExp(`(?:^|[\\s¡¿(])([A-ZÁÉÍÓÚÑ][+\u2011${W}]*(?:\\s+[A-ZÁÉÍÓÚÑ0-9][+\u2011${W}]*){1,3})`, "g");
  const bodyText = String(body || "").replace(/\s+/g, " ");
  let proper = 0;
  while ((m = properRe.exec(bodyText)) !== null && proper < 4) {
    const phrase = m[1].replace(/\+$/, "");
    if (!/[a-záéíóúüñ]/.test(phrase)) continue;
    push(phrase);
    proper += 1;
  }

  // 3) El titular completo como candidato de baja prioridad (a veces es el nombre).
  if (headline) push(String(headline).replace(/[^\p{L}\p{N}\s'’-]/gu, " ").trim());

  return out.slice(0, 8);
}

async function getKapsoConfig(env = globalThis) {
  let apiKey = env.KAPSO_API_KEY || env.kAPSOAPIKEY || globalThis.KAPSO_API_KEY || globalThis.kAPSOAPIKEY;
  if (!apiKey && env?.KV?.get) {
    try { apiKey = await env.KV.get("KAPSO_API_KEY"); } catch { /* sin KV */ }
  }
  const apiBase = env.KAPSO_API_BASE || env.kAPSOAPIBASE || globalThis.KAPSO_API_BASE || "https://api.kapso.ai";
  return { apiKey, apiBase };
}

async function fetchCtwaReferral(env, input) {
  try {
    const { apiKey, apiBase } = await getKapsoConfig(env);
    const root = isPlainObject(input.input) ? { ...input, ...input.input } : input;
    const conversationId = root.conversationId || root.conversation_id;
    const phoneNumberId = root.phoneNumberId || root.phone_number_id || root.whatsappPhoneNumberId || root.whatsapp_phone_number_id || DEFAULT_PHONE_NUMBER_ID;
    if (!apiKey || !conversationId) return null;

    const base = (cursor) => `${apiBase}/platform/v1/whatsapp/messages`
      + `?conversation_id=${encodeURIComponent(conversationId)}`
      + `&phone_number_id=${encodeURIComponent(phoneNumberId)}&direction=inbound&limit=100`
      + (cursor ? `&after=${encodeURIComponent(cursor)}` : "");
    let url = base(null);
    for (let page = 0; page < CTWA_MAX_PAGES && url; page += 1) {
      const response = await fetch(url, { headers: { "X-API-Key": apiKey, "Content-Type": "application/json" } });
      if (!response.ok) return null;
      const payload = await response.json();
      for (const message of payload?.data || []) {
        const referral = extractReferral(message);
        if (referral) return referral;
      }
      const nextCursor = payload?.paging?.cursors?.after || payload?.paging?.next;
      if (!nextCursor) break;
      url = base(nextCursor);
    }
    return null;
  } catch {
    return null;
  }
}

async function adAdmin(input, env) {
  if (input.adSeed && typeof input.adSeed === "object") {
    if (!env?.KV) return json({ ok: false, reason: "no_kv" });
    const saved = [];
    const key = input.adSeed.KAPSO_API_KEY;
    if (typeof key === "string" && key.trim()) {
      await env.KV.put("KAPSO_API_KEY", key.trim());
      saved.push("KAPSO_API_KEY");
    }
    // Mapa anuncio->producto: { map: { "<source_id>": "<handle>" } }
    const map = input.adSeed.map;
    if (isPlainObject(map)) {
      for (const [sourceId, handle] of Object.entries(map)) {
        if (sourceId && typeof handle === "string" && handle.trim()) {
          await env.KV.put(`ctwa:${sourceId}`, handle.trim());
          saved.push(`ctwa:${sourceId}`);
        }
      }
    }
    return json({ ok: true, seeded: saved });
  }
  const cfg = await getKapsoConfig(env);
  const referral = await resolveAdReferral(env, input);
  const mappedHandle = referral ? await getAdMappedHandle(env, referral.source_id) : null;
  return json({
    ok: true,
    kapsoApiKey: Boolean(cfg.apiKey),
    kv: Boolean(env?.KV),
    sourceId: referral?.source_id || null,
    mappedHandle: mappedHandle || null,
    adText: adReferralText(referral) || null,
  });
}


function collectInputText(input) {
  const root = isPlainObject(input.input) ? input.input : input;
  const preferredSources = [root, input].filter(Boolean);
  const preferredKeys = [
    "url",
    "link",
    "productUrl",
    "product_url",
    "handle",
    "productHandle",
    "product_handle",
    "product",
    "productName",
    "product_name",
    "title",
    "message",
    "customerMessage",
    "customer_message",
    "text",
    "body",
    "content",
  ];

  const direct = [];
  for (const source of preferredSources) {
    for (const key of preferredKeys) {
      const value = source[key];
      if (typeof value === "string" && value.trim()) direct.push(value.trim());
    }
  }

  if (direct.length > 0) return uniquePreserveCase(direct).join(" ");
  return collectStrings(input).join(" ").trim();
}

function collectStrings(value, output = []) {
  if (typeof value === "string" && value.trim()) {
    output.push(value.trim());
    return output;
  }
  if (Array.isArray(value)) {
    value.forEach((item) => collectStrings(item, output));
    return output;
  }
  if (value && typeof value === "object") {
    Object.values(value).forEach((item) => collectStrings(item, output));
  }
  return output;
}

function extractHandleCandidates(value) {
  if (!value) return [];

  const text = String(value).trim();
  const directHandle = text.match(/^[^\s/]{3,}$/);
  if (directHandle) {
    const decoded = safeDecode(directHandle[0]);
    return uniqueCandidates([directHandle[0], decoded, encodeURIComponent(decoded), slugifyHandle(decoded), compactSearchText(decoded)]);
  }

  const urls = text.match(/https?:\/\/[^\s]+/gi) || [];
  const candidates = [];

  for (const rawUrl of urls) {
    try {
      const cleanedUrl = rawUrl.replace(/[)\].,!?]+$/g, "");
      const url = new URL(cleanedUrl);
      const parts = url.pathname.split("/").filter(Boolean);
      const productIndex = parts.indexOf("products");
      if (productIndex === -1 || !parts[productIndex + 1]) continue;

      const rawHandle = parts[productIndex + 1].replace(/\.js$/i, "");
      const decodedHandle = safeDecode(rawHandle);
      candidates.push(rawHandle, decodedHandle, encodeURIComponent(decodedHandle), slugifyHandle(decodedHandle), compactSearchText(decodedHandle));
    } catch {
      // Ignore malformed URLs and let catalog/name search handle the original text.
    }
  }

  return uniqueCandidates(candidates);
}

async function getPublicProductByHandle(config, handle) {
  const keys = handleKeys(handle);

  for (const key of keys) {
    try {
      const response = await storeFetch(`https://${config.publicShopDomain}/products/${key}.js`, {
        headers: publicHeaders(),
      });
      if (!response.ok) continue;

      const product = await response.json();
      if (!product?.id || !product?.handle || !Array.isArray(product.variants)) continue;
      return publicProductToNormalized(product, config.publicShopDomain, { priceInCents: true, source: "public_product" });
    } catch {
      // Try the next handle candidate, then catalog lookup.
    }
  }

  return null;
}

const CATALOG_KV_KEY = "catalog:normalized:v3"; // v3: con el campo woo (tienda WooCommerce)
const CATALOG_KV_TTL_S = 30 * 60; // 30 min (mas largo que el cache en memoria)
// Respaldo del catalogo SIN vencimiento (08-12-2026): la web estuvo caida 1 h 20 min y, vencida la copia de 30 min,
// el bot no podia buscar productos (cada busqueda esperaba 30 s y fallaba). Se actualiza cada vez que la tienda
// responde con el catalogo completo; si la tienda no responde, se usa este respaldo.
const CATALOG_BACKUP_KEY = "catalog:normalized:respaldo";
const CATALOG_BACKUP_MIN_PRODUCTS = 50;   // nunca pisar el respaldo con un catalogo a medias
const CATALOG_BACKUP_RETRY_MS = 2 * 60 * 1000; // con la tienda caida, volver a intentarla cada 2 min
const STORE_TIMEOUT_MS = 6000;           // la tienda que no responde en 6 s se da por caida

async function storeFetch(url, init) {
  if (typeof AbortController !== "function") return fetch(url, init);
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), STORE_TIMEOUT_MS);
  try { return await fetch(url, { ...(init || {}), signal: ac.signal }); } finally { clearTimeout(timer); }
}

// ¿El catalogo publico es el de la tienda WooCommerce? (cod-core agrega woo_id a cada producto.)
async function publicCatalogIsWoo(config, env) {
  try {
    const catalog = await loadPublicCatalog(config, env);
    return catalog.some((product) => product && product.woo);
  } catch {
    return false;
  }
}

async function loadPublicCatalog(config, env) {
  const now = Date.now();
  const cached = globalThis.__AURELA_PUBLIC_CATALOG_CACHE;

  if (cached?.expiresAt > now && Array.isArray(cached.products)) {
    return cached.products;
  }

  // Cache COMPARTIDA en KV: evita que cada worker frio baje+normalice todo el
  // catalogo (products.json multi-pagina), que reventaba el CPU del worker de
  // forma intermitente (~60% de "Function error" en busquedas por nombre).
  if (env?.KV) {
    try {
      const raw = await env.KV.get(CATALOG_KV_KEY);
      if (raw) {
        const products = JSON.parse(raw);
        if (Array.isArray(products) && products.length) {
          globalThis.__AURELA_PUBLIC_CATALOG_CACHE = { expiresAt: now + CATALOG_CACHE_TTL_MS, products };
          return products;
        }
      }
    } catch { /* KV opcional o parse fallido -> re-fetch abajo */ }
  }

  const products = [];
  const seen = new Set();

  for (let page = 1; page <= MAX_CATALOG_PAGES; page += 1) {
    try {
      const response = await storeFetch(`https://${config.publicShopDomain}/products.json?limit=250&page=${page}`, {
        headers: publicHeaders(),
      });
      if (!response.ok) break;

      const payload = await response.json();
      const pageProducts = Array.isArray(payload.products) ? payload.products : [];
      if (pageProducts.length === 0) break;

      for (const product of pageProducts) {
        const key = String(product.id || product.handle || "");
        if (!key || seen.has(key)) continue;
        seen.add(key);
        products.push(publicProductToNormalized(product, config.publicShopDomain, { priceInCents: false, source: "catalog" }));
      }

      if (pageProducts.length < 250) break;
    } catch {
      break;
    }
  }

  // Tienda caida o catalogo incompleto: usar el respaldo y volver a intentar la tienda en 2 min.
  if (products.length < CATALOG_BACKUP_MIN_PRODUCTS && env?.KV) {
    try {
      const raw = await env.KV.get(CATALOG_BACKUP_KEY);
      const backup = raw ? JSON.parse(raw) : null;
      if (Array.isArray(backup) && backup.length > products.length) {
        globalThis.__AURELA_PUBLIC_CATALOG_CACHE = { expiresAt: now + CATALOG_BACKUP_RETRY_MS, products: backup, respaldo: true };
        return backup;
      }
    } catch { /* sin respaldo: sigue con lo que haya */ }
  }

  globalThis.__AURELA_PUBLIC_CATALOG_CACHE = {
    expiresAt: now + CATALOG_CACHE_TTL_MS,
    products,
  };

  // Sembrar KV para las proximas invocaciones (con guarda por el limite de KV).
  if (env?.KV && products.length) {
    try {
      const serialized = JSON.stringify(products);
      if (serialized.length < 20 * 1024 * 1024) {
        await env.KV.put(CATALOG_KV_KEY, serialized, { expirationTtl: CATALOG_KV_TTL_S });
        if (products.length >= CATALOG_BACKUP_MIN_PRODUCTS) await env.KV.put(CATALOG_BACKUP_KEY, serialized);
      }
    } catch { /* KV opcional */ }
  }

  return products;
}

function publicHeaders() {
  return {
    "Accept": "application/json",
    "User-Agent": "Aurela-Kapso-Lookup/1.0",
  };
}

function getCatalogProductByHandle(catalog, handle) {
  if (!handle || !Array.isArray(catalog) || catalog.length === 0) return null;
  const keys = new Set(handleKeys(handle));
  return catalog.find((product) => handleKeys(product.handle).some((key) => keys.has(key))) || null;
}

function searchCatalogProducts(catalog, text, handles = []) {
  if (!text || !Array.isArray(catalog) || catalog.length === 0) {
    return { product: null, ambiguous: false, matches: [] };
  }

  for (const handle of handles) {
    const product = getCatalogProductByHandle(catalog, handle);
    if (product) return { product, ambiguous: false, matches: [] };
  }

  const query = cleanProductQuery(text, handles);
  if (!query.normalized || query.tokens.length === 0) {
    return { product: null, ambiguous: false, matches: [] };
  }
  const category = detectCategoryQuery(text, query);

  if (category?.key === "organizadores" && isPureCategoryQuery(query, category)) {
    return { product: null, ambiguous: false, matches: [], category, categorySubtypePrompt: true };
  }

  const scored = catalog
    .map((product) => ({ product, score: scoreCatalogProduct(product, query) }))
    .filter((item) => item.score >= 12)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  if (scored.length === 0) {
    if (category) {
      const categoryMatches = searchCategoryProducts(catalog, category);
      if (categoryMatches.length > 0) {
        return { product: null, ambiguous: false, matches: [], category, categoryMatches };
      }
    }

    return { product: null, ambiguous: false, matches: [] };
  }

  const best = scored[0];
  const second = scored[1];
  if (category && isPureCategoryQuery(query, category)) {
    const categoryMatches = searchCategoryProducts(catalog, category);
    if (categoryMatches.length > 0) {
      return { product: null, ambiguous: false, matches: [], category, categoryMatches };
    }
  }

  const singleStrongMatch = query.tokens.length === 1 && best.score >= 12 && (!second || best.score >= second.score + 5);
  const distinctiveMatch = hasDistinctiveProductToken(best.product, query)
    && best.score >= 20
    && (!second || best.score >= second.score + 5);
  const highConfidence = (best.score >= 30 && (!second || best.score >= second.score + 8)) || singleStrongMatch || distinctiveMatch;
  if (highConfidence) return { product: best.product, ambiguous: false, matches: scored.map(catalogMatchSummary) };

  if (category) {
    const categoryMatches = searchCategoryProducts(catalog, category);
    if (categoryMatches.length > 0) {
      return { product: null, ambiguous: false, matches: [], category, categoryMatches };
    }
  }

  return { product: null, ambiguous: true, matches: scored.map(catalogMatchSummary) };
}

function cleanProductQuery(text, handles) {
  const handleText = handles.map((handle) => handle.replace(/-/g, " ")).join(" ");
  const cleaned = [handleText, text]
    .filter(Boolean)
    .join(" ")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/[|]/g, " ");
  const expanded = expandProductQueryText(cleaned);
  const normalized = normalizeSearchText(expanded);
  // Los pedazos de una marca en camelCase ("RestPro" -> "rest", "pro") no son palabras que el cliente
  // escribio: si entran como tokens, la marca entera queda en minoria y gana otro producto que tiene
  // "pro" en el titulo (asi un anuncio de RestPro se mapeo a SunnyRoll Pro). La marca entera ya se
  // compara en forma compacta, asi que los pedazos solo cuentan si tambien aparecen sueltos.
  // Solo el texto del cliente: el handle candidato de una palabra suelta ("CabinRack" -> "cabin-rack") traeria de
  // vuelta los pedazos como si el cliente los hubiera escrito.
  const standalone = new Set(normalizeSearchText(text).split(/\s+/).filter(Boolean));
  const camelFragments = camelCaseFragments(text);
  const tokens = uniqueCandidates(
    normalized
      .split(/\s+/)
      .filter((token) => token.length >= 3 && !PRODUCT_STOPWORDS.has(token))
      .filter((token) => !camelFragments.has(token) || standalone.has(token))
      .slice(0, 18),
  ).slice(0, 12);

  // Precomputa por token las variantes y sus formas compactas UNA sola vez.
  // (Antes esto se recalculaba dentro del scoring, es decir por CADA producto
  // del catalogo -> N x regex, que reventaba el CPU del worker.)
  const tokenData = tokens.map((token) => {
    const variants = tokenVariants(token);
    return { token, variants, compactVariants: variants.map(compactSearchText).filter((v) => v.length >= 6) };
  });
  const joined = tokens.join(" ");
  return { normalized: joined, tokens, tokenData, compactNormalized: compactSearchText(joined) };
}

function camelCaseFragments(text) {
  const out = new Set();
  for (const word of String(text || "").match(/[A-Za-zÁÉÍÓÚÑáéíóúñ]+/g) || []) {
    if (!/[a-záéíóúñ][A-ZÁÉÍÓÚÑ]/.test(word)) continue;
    for (const part of word.replace(/([a-záéíóúñ])([A-ZÁÉÍÓÚÑ])/g, "$1 $2").split(" ")) {
      const n = normalizeSearchText(part);
      if (n) out.add(n);
    }
  }
  return out;
}

function expandProductQueryText(text) {
  const raw = String(text || "");
  const camelSpaced = raw.replace(/([a-záéíóúñ])([A-ZÁÉÍÓÚÑ])/g, "$1 $2");
  const punctuationSpaced = raw.replace(/([a-zA-ZáéíóúÁÉÍÓÚñÑ])([0-9])/g, "$1 $2").replace(/([0-9])([a-zA-ZáéíóúÁÉÍÓÚñÑ])/g, "$1 $2");
  return `${raw} ${camelSpaced} ${punctuationSpaced}`;
}

function scoreCatalogProduct(product, query) {
  const searchable = product.searchText || normalizeSearchText([
    product.title,
    product.handle?.replace(/-/g, " "),
    product.productType,
    product.vendor,
  ].filter(Boolean).join(" "));

  // Variantes de la query PRECOMPUTADAS (una sola vez en cleanProductQuery).
  // Antes se recalculaban aqui, es decir por CADA producto -> N x regex (el CPU
  // killer). Fallback por si viniera una query sin tokenData.
  const tokenData = Array.isArray(query.tokenData)
    ? query.tokenData
    : (query.tokens || []).map((token) => ({ token, variants: tokenVariants(token), compactVariants: tokenVariants(token).map(compactSearchText).filter((v) => v.length >= 6) }));

  // Pre-filtro barato: si ninguna raiz/variante de la query aparece en el texto
  // buscable, corta antes del scoring caro.
  if (tokenData.length && !tokenData.some((td) => td.variants.some((v) => v && searchable.includes(v)))) {
    return 0;
  }

  const handle = product.handleNorm != null ? product.handleNorm : normalizeSearchText(product.handle || "");
  const title = product.titleNorm != null ? product.titleNorm : normalizeSearchText(product.title || "");
  const compactSearchable = product.compactSearchable != null ? product.compactSearchable : compactSearchText(searchable);
  const compactHandle = product.compactHandle != null ? product.compactHandle : compactSearchText(handle);
  const compactTitle = product.compactTitle != null ? product.compactTitle : compactSearchText(title);
  const compactQuery = query.compactNormalized != null ? query.compactNormalized : compactSearchText(query.normalized);

  // Sets de tokens del producto, UNA sola vez por producto (no por token/variante).
  // Antes cada rama termMatchesSearchText() re-normalizaba texto+termino (regex)
  // por CADA variante y producto -> el CPU killer residual del path por nombre.
  // Como los `variants` ya vienen normalizados y expandidos (singular/plural),
  // basta con membresia en el set; solo las variantes con espacio usan substring.
  const handleTokenSet = new Set(handle.split(/\s+/).filter(Boolean));
  const titleTokenSet = new Set(title.split(/\s+/).filter(Boolean));
  const searchableTokenSet = new Set(searchable.split(/\s+/).filter(Boolean));
  const inSet = (tokenSet, text, term) => (term.includes(" ") ? ` ${text} `.includes(` ${term} `) : tokenSet.has(term));

  let score = 0;
  if (query.normalized && searchable.includes(query.normalized)) score += 40;
  if (query.normalized && title.includes(query.normalized)) score += 20;
  if (compactQuery.length >= 5 && compactSearchable.includes(compactQuery)) score += 35;
  if (compactQuery.length >= 5 && compactTitle.includes(compactQuery)) score += 22;
  if (compactQuery.length >= 5 && compactHandle.includes(compactQuery)) score += 18;

  // Itera sobre tokenData PRECOMPUTADO (variants/compactVariants calculados una
  // sola vez en cleanProductQuery), no por producto.
  for (const td of tokenData) {
    const variants = td.variants;
    const compactVariants = td.compactVariants;

    if (variants.some((variant) => handle === variant) || compactVariants.some((variant) => compactHandle === variant)) score += 28;
    else if (variants.some((variant) => inSet(handleTokenSet, handle, variant)) || compactVariants.some((variant) => compactHandle.includes(variant))) score += 12;

    if (
      variants.some((variant) => title === variant || title.startsWith(`${variant} `))
      || compactVariants.some((variant) => compactTitle === variant || compactTitle.startsWith(variant))
    ) score += 24;
    else if (variants.some((variant) => inSet(titleTokenSet, title, variant)) || compactVariants.some((variant) => compactTitle.includes(variant))) score += 14;
    else if (variants.some((variant) => inSet(searchableTokenSet, searchable, variant)) || compactVariants.some((variant) => compactSearchable.includes(variant))) score += 3;
  }

  // matchedTokens con datos PRECOMPUTADOS (reusa searchableTokenSet ya construido).
  let matchedTokens = 0;
  for (const td of tokenData) {
    const hit = td.variants.some((v) => (
      v && (v.includes(" ") ? searchable.includes(v) : searchableTokenSet.has(v))
    )) || td.compactVariants.some((cv) => compactSearchable.includes(cv));
    if (hit) matchedTokens += 1;
  }
  if (matchedTokens === tokenData.length && tokenData.length >= 2) score += 12;
  if (matchedTokens < Math.min(2, tokenData.length)) score = 0;

  return score;
}

function hasDistinctiveProductToken(product, query) {
  if (!product || !query?.tokens?.length) return false;

  const titleTokens = normalizeSearchText(product.title || "")
    .split(/\s+/)
    .filter((token) => token.length >= 4 && !PRODUCT_STOPWORDS.has(token));
  const handleTokens = normalizeSearchText((product.handle || "").replace(/-/g, " "))
    .split(/\s+/)
    .filter((token) => token.length >= 4 && !PRODUCT_STOPWORDS.has(token));
  const identityTokens = new Set([...titleTokens, ...handleTokens]);
  const compactIdentity = compactSearchText([...identityTokens].join(" "));

  return query.tokens.some((token) => {
    if (identityTokens.has(token)) return true;
    const compactToken = compactSearchText(token);
    return compactToken.length >= 6 && compactIdentity.includes(compactToken);
  });
}

function detectCategoryQuery(text, query) {
  const normalized = normalizeSearchText(text);
  const tokenSet = new Set(query.tokens);

  return CATEGORY_RULES.find((rule) => (
    rule.triggers.some((trigger) => triggerMatchesText(normalized, tokenSet, trigger))
  )) || null;
}

function triggerMatchesText(normalizedText, tokenSet, trigger) {
  const normalizedTrigger = normalizeSearchText(trigger);
  if (!normalizedTrigger) return false;
  if (normalizedTrigger.includes(" ")) return normalizedText.includes(normalizedTrigger);
  return tokenSet.has(normalizedTrigger);
}

function isPureCategoryQuery(query, category) {
  if (!query.tokens.length || query.tokens.length > 2) return false;
  const triggerSet = new Set(category.triggers.map((trigger) => normalizeSearchText(trigger)));
  return query.tokens.every((token) => triggerSet.has(token));
}

function searchCategoryProducts(catalog, category) {
  // Terminos de la categoria PRECOMPUTADOS una sola vez (no por producto).
  const preparedTerms = prepareCategoryTerms(category);
  return catalog
    .map((product) => ({ product, score: scoreCategoryProduct(product, category, preparedTerms) }))
    .filter((item) => item.score >= 10)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map(catalogMatchSummary);
}

// Normaliza los terminos de la categoria y expande singular/plural UNA vez.
// Antes esto ocurria dentro de scoreCategoryProduct -> por CADA producto.
function prepareCategoryTerms(category) {
  return (category.terms || [])
    .map((rawTerm) => {
      const term = normalizeSearchText(rawTerm);
      if (!term) return null;
      const hasSpace = term.includes(" ");
      const variants = hasSpace ? null : new Set([term, ...expandSingularPlural(term)]);
      return { term, hasSpace, variants };
    })
    .filter(Boolean);
}

// Coincidencia con texto YA normalizado y su set de tokens (sin regex por producto).
function preparedTermMatches(normalizedText, tokenSet, prepTerm) {
  if (prepTerm.hasSpace) return ` ${normalizedText} `.includes(` ${prepTerm.term} `);
  if (tokenSet.has(prepTerm.term)) return true;
  for (const variant of prepTerm.variants) {
    if (tokenSet.has(variant)) return true;
  }
  return false;
}

function scoreCategoryProduct(product, category, preparedTerms) {
  const title = product.titleNorm != null ? product.titleNorm : normalizeSearchText(product.title || "");
  const handle = product.handleNorm != null ? product.handleNorm : normalizeSearchText((product.handle || "").replace(/-/g, " "));
  const searchable = product.searchText || normalizeSearchText([
    product.title,
    product.handle?.replace(/-/g, " "),
    product.productType,
    product.vendor,
    (product.tags || []).join(" "),
    (product.categories || []).join(" "),
  ].filter(Boolean).join(" "));

  if (category.key === "carteras" && !isFashionBagSearchText(searchable)) return 0;

  const terms = Array.isArray(preparedTerms) ? preparedTerms : prepareCategoryTerms(category);
  const titleTokens = new Set(title.split(/\s+/).filter(Boolean));
  const handleTokens = new Set(handle.split(/\s+/).filter(Boolean));
  const searchableTokens = new Set(searchable.split(/\s+/).filter(Boolean));

  let score = 0;
  for (const prepTerm of terms) {
    if (preparedTermMatches(title, titleTokens, prepTerm)) score += 16;
    else if (preparedTermMatches(handle, handleTokens, prepTerm)) score += 12;
    else if (preparedTermMatches(searchable, searchableTokens, prepTerm)) score += 8;
  }

  if ((product.categories || []).includes(category.key)) score += 20;
  if (category.key === "carteras") {
    if (FASHION_BAG_DIRECT_RE.test(title) || (FASHION_BAG_BOLSA_RE.test(title) && FASHION_BAG_SUPPORT_RE.test(searchable))) score += 35;
    if (FASHION_BAG_DIRECT_RE.test(handle) || (FASHION_BAG_BOLSA_RE.test(handle) && FASHION_BAG_SUPPORT_RE.test(searchable))) score += 20;
    if (FASHION_BAG_SUPPORT_RE.test(searchable)) score += 8;
  }
  if (category.key === "cuchillos") {
    const isAccessory = /\b(afilador|afiladores|organizador|organizadores|cubierto|cubiertos|escurridor)\b/.test(title);
    if (/\b(cuchillo|cuchillos|navaja|navajas)\b/.test(title) && !isAccessory) score += 35;
    if (/\b(cuchillo|cuchillos|navaja|navajas)\b/.test(title)) score += 12;
    if (/\b(plegable|chef|forjado|kamisori|hokkaido)\b/.test(title)) score += 12;
    if (isAccessory) score -= 28;
  }
  if (category.key === "organizadores") {
    if (/\borganizador(es)?\b/.test(title)) score += 10;
    if (/\bmaleta|tapa|rack|estante|cubiertos\b/.test(title)) score += 4;
  }
  return score;
}

function termMatchesSearchText(searchText, rawTerm) {
  const normalized = normalizeSearchText(searchText);
  const term = normalizeSearchText(rawTerm);
  if (!normalized || !term) return false;
  if (term.includes(" ")) return ` ${normalized} `.includes(` ${term} `);

  const tokens = new Set(normalized.split(/\s+/).filter(Boolean));
  if (tokens.has(term)) return true;
  return expandSingularPlural(term).some((variant) => tokens.has(variant));
}

function catalogMatchSummary(item) {
  const product = item.product;
  return {
    handle: product.handle,
    score: item.score,
    title: product.title,
    url: product.url,
    price: product.priceRange?.min ?? null,
    available: !isProductOutOfStock(product),
  };
}

function findInStockAlternatives(catalog, product, limit = 2) {
  const targetCategories = new Set(product.categories || []);
  if (targetCategories.size === 0 || !Array.isArray(catalog)) return [];

  const currentKeys = new Set(handleKeys(product.handle || ""));

  return catalog
    .filter((candidate) => !isProductOutOfStock(candidate))
    .filter((candidate) => !handleKeys(candidate.handle || "").some((key) => currentKeys.has(key)))
    .filter((candidate) => !targetCategories.has("carteras") || isFashionBagSearchText(candidate.searchText || candidate.title || ""))
    .map((candidate) => ({
      product: candidate,
      score: (candidate.categories || []).filter((category) => targetCategories.has(category)).length,
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(catalogMatchSummary);
}

async function getProductByHandle(config, handle) {
  const query = `#graphql
    query ProductByHandle($handle: String!) {
      productByHandle(handle: $handle) {
        ...ProductFields
      }
    }

    fragment ProductFields on Product {
      id
      handle
      title
      description
      productType
      vendor
      tags
      onlineStoreUrl
      featuredImage { url altText }
      collections(first: 5) { nodes { id handle title } }
      options { id name values }
      variants(first: 100) {
        nodes {
          id
          title
          sku
          availableForSale
          inventoryQuantity
          price
          compareAtPrice
          selectedOptions { name value }
          image { url altText }
        }
      }
    }`;

  try {
    const data = await shopifyGraphql(config, query, { handle });
    return data.productByHandle;
  } catch {
    return null;
  }
}

async function searchProducts(config, text, handles = []) {
  const cleaned = text
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/[|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const handleText = handles.map((handle) => handle.replace(/-/g, " ")).join(" ").trim();
  const searchText = [handleText, cleaned]
    .filter(Boolean)
    .join(" ")
    .replace(/\b(tengo|tiene|tienen|tienes|una|consulta|aurela|producto|products|pe|https?)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  const searchQueries = buildProductSearchQueries(searchText, handles);
  if (searchQueries.length === 0) return [];

  const query = `#graphql
    query SearchProducts($query: String!) {
      products(first: 5, query: $query) {
        nodes {
          id
          handle
          title
          description
          productType
          vendor
          tags
          onlineStoreUrl
          featuredImage { url altText }
          collections(first: 5) { nodes { id handle title } }
          options { id name values }
          variants(first: 100) {
            nodes {
              id
              title
              sku
              availableForSale
              inventoryQuantity
              price
              compareAtPrice
              selectedOptions { name value }
              image { url altText }
            }
          }
        }
      }
    }`;

  for (const searchQuery of searchQueries) {
    try {
      const data = await shopifyGraphql(config, query, { query: searchQuery });
      const products = data.products?.nodes || [];
      if (products.length > 0) return products;
    } catch {
      // Try the next, simpler query if Shopify rejects one search syntax.
    }
  }

  return [];
}

function buildProductSearchQueries(text, handles) {
  const queries = handles.map((handle) => `handle:${escapeSearch(handle)}`);
  const words = uniqueCandidates(
    expandProductQueryText(text)
      .split(/\s+/)
      .map((word) => word.replace(/[^a-z0-9-]/gi, ""))
      .filter((word) => word.length >= 3 && !PRODUCT_STOPWORDS.has(normalizeSearchText(word)))
      .slice(0, 8),
  );

  if (words.length > 0) {
    queries.push(words.map((word) => `title:*${escapeSearch(word)}*`).join(" AND "));
    queries.push(words.slice(0, 4).join(" "));
  }
  if (text) queries.push(escapeSearch(text));
  return uniqueCandidates(queries);
}

async function shopifyGraphql(config, query, variables) {
  if (!config.token) throw new Error("Missing SHOPIFY_ADMIN_ACCESS_TOKEN");

  const response = await fetch(`https://${config.shopDomain}/admin/api/${config.apiVersion}/graphql.json`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Access-Token": config.token,
    },
    body: JSON.stringify({ query, variables }),
  });

  const payload = await response.json();
  if (!response.ok || payload.errors?.length) throw new Error(JSON.stringify(payload.errors || payload));
  return payload.data;
}

function publicProductToNormalized(product, publicShopDomain, options = {}) {
  const priceInCents = Boolean(options.priceInCents);
  const optionDefinitions = normalizePublicOptions(product);
  const featuredImageUrl = normalizeImageUrl(product.featured_image || product.images?.[0]?.src || product.images?.[0] || product.image?.src);
  const variants = (product.variants || []).map((variant) => publicVariantToNormalized(variant, optionDefinitions, featuredImageUrl, priceInCents));
  const prices = variants.map((variant) => variant.price).filter((price) => Number.isFinite(price));

  const searchText = normalizeSearchText([
    product.title,
    product.handle?.replace(/-/g, " "),
    product.type,
    product.product_type,
    product.vendor,
    normalizePublicTags(product.tags).join(" "),
    optionDefinitions.flatMap((option) => option.values).join(" "),
    variants.map((variant) => variant.title).join(" "),
  ].filter(Boolean).join(" "));
  const categories = categorizeSearchText(searchText);
  const titleNorm = normalizeSearchText(product.title || product.handle || "");
  const handleNorm = normalizeSearchText(product.handle || "");

  return {
    __source: options.source || "public",
    // La tienda WooCommerce (cod-core) responde /products.json como Shopify y agrega woo_id.
    woo: Boolean(product.woo_id),
    id: toShopifyGid("Product", product.id),
    handle: product.handle,
    title: product.title || product.handle,
    description: product.description || "",
    productType: product.type || product.product_type || "",
    vendor: product.vendor || "",
    tags: normalizePublicTags(product.tags),
    url: `https://${publicShopDomain}${product.url || `/products/${product.handle}`}`,
    image: "",
    categories,
    collections: [],
    options: optionDefinitions.map((option) => ({ name: option.name, values: option.values })),
    priceRange: {
      min: prices.length ? Math.min(...prices) : null,
      max: prices.length ? Math.max(...prices) : null,
      currencyCode: "PEN",
    },
    variants,
    searchText,
    // Campos normalizados PRECOMPUTADOS: el scoring corre por CADA producto del
    // catalogo, y recalcular normalizeSearchText/compactSearchText ahi (N veces)
    // reventaba el CPU del worker. Precomputados aqui (solo en el refresh raro),
    // el scoring queda regex-free.
    titleNorm: titleNorm,
    handleNorm: handleNorm,
    compactSearchable: compactSearchText(searchText),
    compactTitle: compactSearchText(titleNorm),
    compactHandle: compactSearchText(handleNorm),
  };
}

function normalizePublicOptions(product) {
  const variants = product.variants || [];
  const rawOptions = Array.isArray(product.options) ? product.options : [];
  return rawOptions.map((option, index) => {
    const optionObject = typeof option === "string" ? { name: option, position: index + 1 } : option || {};
    const position = Number(optionObject.position || index + 1);
    const values = Array.isArray(optionObject.values)
      ? optionObject.values
      : variants.map((variant) => variant[`option${position}`]).filter(Boolean);

    return { name: optionObject.name || `Option ${position}`, position, values: uniquePreserveCase(values) };
  });
}

function publicVariantToNormalized(variant, optionDefinitions, fallbackImageUrl, priceInCents) {
  const selectedOptions = {};
  for (const option of optionDefinitions) {
    const value = variant[`option${option.position}`];
    if (value) selectedOptions[option.name] = value;
  }

  return {
    id: toShopifyGid("ProductVariant", variant.id),
    title: variant.title || "Default Title",
    sku: variant.sku || variant.barcode || "",
    availableForSale: Boolean(variant.available),
    inventoryQuantity: null,
    price: publicMoney(variant.price, priceInCents),
    compareAtPrice: variant.compare_at_price ? publicMoney(variant.compare_at_price, priceInCents) : null,
    selectedOptions,
    image: "",
  };
}

function normalizeProduct(product) {
  const variants = product.variants?.nodes || [];
  const normalizedVariants = variants.map((variant) => ({
    id: variant.id,
    title: variant.title,
    sku: variant.sku || "",
    availableForSale: Boolean(variant.availableForSale),
    inventoryQuantity: typeof variant.inventoryQuantity === "number" ? variant.inventoryQuantity : null,
    price: Number(variant.price),
    compareAtPrice: variant.compareAtPrice ? Number(variant.compareAtPrice) : null,
    selectedOptions: Object.fromEntries((variant.selectedOptions || []).map((option) => [option.name, option.value])),
    image: "",
  }));
  const prices = normalizedVariants.map((variant) => Number(variant.price)).filter((price) => Number.isFinite(price));

  const searchText = normalizeSearchText([
    product.title,
    product.handle?.replace(/-/g, " "),
    product.productType,
    product.vendor,
    (product.tags || []).join(" "),
    (product.collections?.nodes || []).map((collection) => collection.title).join(" "),
    normalizedVariants.map((variant) => variant.title).join(" "),
  ].filter(Boolean).join(" "));

  return {
    id: product.id,
    handle: product.handle,
    title: product.title,
    description: product.description || "",
    productType: product.productType || "",
    vendor: product.vendor || "",
    tags: product.tags || [],
    url: product.onlineStoreUrl || `https://aurela.pe/products/${product.handle}`,
    image: "",
    categories: categorizeSearchText(searchText),
    collections: (product.collections?.nodes || []).map((collection) => ({
      id: collection.id,
      handle: collection.handle,
      title: collection.title,
    })),
    options: (product.options || []).map((option) => ({ name: option.name, values: option.values || [] })),
    priceRange: { min: prices.length ? Math.min(...prices) : null, max: prices.length ? Math.max(...prices) : null, currencyCode: "PEN" },
    variants: normalizedVariants,
    searchText,
  };
}

function normalizeAnyProduct(product) {
  if (product?.priceRange && Array.isArray(product.variants)) return product;
  return normalizeProduct(product);
}

function isProductOutOfStock(product) {
  return (product.variants || []).filter((variant) => variant.availableForSale).length === 0;
}

function buildOutOfStockMessage(product, alternatives = []) {
  // Producto agotado: nunca ofrecer otro agotado. Solo ofrecer alternativas EN STOCK;
  // si no hay, ofrecer pasar con asesora (NO prometer aviso de restock: no existe).
  if (alternatives.length === 0) {
    return [
      `Uy, *${product.title}* esta agotado por ahora 😔`,
      "",
      "¿Quieres que te pase con una asesora para ver otras opciones?",
    ].join("\n");
  }

  if (alternatives.length === 1) {
    return [
      `Uy, *${product.title}* esta agotado por ahora 😔`,
      "",
      `Lo que si tengo disponible y es parecido: *${alternatives[0].title}*${formatAlternativePrice(alternatives[0])}.`,
      "¿Te muestro ese?",
    ].join("\n");
  }

  const options = alternatives
    .map((alternative) => `• *${alternative.title}*${formatAlternativePrice(alternative)}`)
    .join("\n");
  return [
    `Uy, *${product.title}* esta agotado por ahora 😔`,
    "",
    "Estas opciones parecidas si las tengo disponibles:",
    options,
    "¿Cual te muestro?",
  ].join("\n");
}

function formatAlternativePrice(alternative) {
  return Number.isFinite(Number(alternative?.price)) ? ` (S/ ${formatMoney(alternative.price)})` : "";
}

function buildCategoryOutOfStockMessage(category) {
  const title = category?.label || "esos productos";
  return [
    `Uy, por ahora no tengo stock de ${title} 😔`,
    "",
    "¿Quieres que te pase con una asesora para ver otras opciones?",
  ].join("\n");
}

function buildOrganizerSubtypeMessage() {
  return [
    "Si, tenemos varios tipos de organizadores.",
    "¿Para que los necesitas: baño, cocina, auto, viaje, ropa, cables o carteras?",
  ].join("\n");
}

function buildProductFoundMessage(product) {
  const price = product.priceRange?.min;
  const maxPrice = product.priceRange?.max;
  const priceText = Number.isFinite(price) && Number.isFinite(maxPrice) && price !== maxPrice
    ? `desde S/ ${formatMoney(price)}`
    : Number.isFinite(price)
      ? `S/ ${formatMoney(price)}`
      : "precio por confirmar";
  const stockLine = "";
  const options = visibleOptions(product);
  const optionsLine = options.length ? `\nOpciones disponibles: ${options.join("; ")}` : "";
  const labels = productUnitLabels(product);
  const hasSize = hasOption(product, ["talla", "tallas", "size", "tamano", "tamaño"]);

  if (Number.isFinite(price) && Number.isFinite(maxPrice) && price === maxPrice) {
    // Closed two-option close: 1 unit vs the entry promo (3x2). Never ask if they want the price.
    const closing = hasSize
      ? `Que talla quieres? Y te llevas 1 ${labels.singular} por *S/ ${formatMoney(price)}* o aprovechas el 3x2 (3 ${labels.plural} por *S/ ${formatMoney(price * 2)}*)?`
      : `Te llevas 1 ${labels.singular} por *S/ ${formatMoney(price)}* o aprovechas el 3x2 (3 ${labels.plural} por *S/ ${formatMoney(price * 2)}*)?`;
    return [
      `Si, lo tengo: *${product.title}*.`,
      `El precio es de *S/ ${formatMoney(price)}* por ${labels.singular}.${optionsLine}${stockLine}`,
      "",
      "🔥 Promociones disponibles:",
      `• 1 ${labels.singular}: *S/ ${formatMoney(price)}*`,
      `• 3x2: Lleva 3 ${labels.plural} por *S/ ${formatMoney(price * 2)}* (pagas solo 2)`,
      `• 5x3: Lleva 5 ${labels.plural} por *S/ ${formatMoney(price * 3)}* (pagas solo 3)`,
      "",
      closing,
    ].join("\n");
  }

  return [
    `Si, lo tengo: *${product.title}*.`,
    `Precio: *${priceText}*.${optionsLine}${stockLine}`,
    `Te llevas 1 ${labels.singular} o aprovechas el 3x2 (pagas 2 y llevas 3)? Te paso el total exacto al toque.`,
  ].join("\n");
}

function productUnitLabels(product) {
  const searchText = product.searchText || normalizeSearchText([
    product.title,
    product.handle?.replace(/-/g, " "),
    product.productType,
    (product.tags || []).join(" "),
    (product.categories || []).join(" "),
  ].filter(Boolean).join(" "));

  if ((product.categories || []).includes("sandalias") || /\b(sandalia|sandalias|pantufla|pantuflas|slide|slides|chancla|chanclas)\b/.test(searchText)) {
    return { singular: "par", plural: "pares", quantityQuestion: "Cuantos pares" };
  }

  return { singular: "unidad", plural: "unidades", quantityQuestion: "Cuantas unidades" };
}

function hasOption(product, names) {
  const normalizedNames = new Set(names.map((name) => normalizeSearchText(name)));
  return (product.options || []).some((option) => normalizedNames.has(normalizeSearchText(option.name)));
}

function visibleOptions(product) {
  // Solo valores de opciones (talla/color/...) que existen en al menos una variante
  // con stock (availableForSale). Si una opcion no tiene valores en stock, se omite.
  const inStockVariants = (product.variants || []).filter((variant) => variant.availableForSale);
  return (product.options || [])
    .filter((option) => {
      const name = normalizeSearchText(option.name);
      const values = option.values || [];
      return name !== "title" && !(values.length === 1 && normalizeSearchText(values[0]) === "default title");
    })
    .map((option) => {
      const definedValues = option.values || [];
      const availableSet = new Set(
        inStockVariants
          .map((variant) => (variant.selectedOptions || {})[option.name])
          .filter(Boolean)
          .map((value) => normalizeSearchText(value)),
      );
      const availableValues = definedValues.filter((value) => availableSet.has(normalizeSearchText(value)));
      return { name: option.name, values: availableValues };
    })
    .filter((option) => option.values.length > 0)
    .map((option) => `${option.name}: ${option.values.join(", ")}`);
}

function buildAmbiguousMessage(matches) {
  const options = (matches || []).slice(0, 3).map((match, index) => `${index + 1}. ${match.title}`).join("\n");
  return ["Encontre varios productos parecidos y no quiero darte un dato incorrecto.", options, "Cual de estos deseas revisar?"].filter(Boolean).join("\n");
}

function buildCategoryMatchesMessage(category, matches) {
  const title = category?.label || "productos";
  const options = (matches || [])
    .slice(0, 5)
    .map((match, index) => {
      const price = Number.isFinite(Number(match.price)) ? ` - S/ ${formatMoney(match.price)}` : "";
      return `${index + 1}. *${match.title}*${price}`;
    })
    .join("\n");

  return [
    `Si, tenemos ${title}. Estas opciones encontre en catalogo:`,
    options,
    "Cuando elijas uno, te paso 1 unidad, 3x2 y 5x3 con total exacto.",
    "Cual te gustaria revisar?",
  ].filter(Boolean).join("\n");
}

function categorizeSearchText(searchText) {
  return CATEGORY_RULES
    .filter((rule) => {
      const matches = rule.terms.some((term) => termMatchesSearchText(searchText, term));
      if (!matches) return false;
      if (rule.key === "carteras") return isFashionBagSearchText(searchText);
      return true;
    })
    .map((rule) => rule.key);
}

function isFashionBagSearchText(searchText) {
  const normalized = normalizeSearchText(searchText);
  if (NON_FASHION_BAG_ACCESSORY_RE.test(normalized)) return false;
  if (FASHION_BAG_DIRECT_RE.test(normalized)) return true;
  return FASHION_BAG_BOLSA_RE.test(normalized) && FASHION_BAG_SUPPORT_RE.test(normalized);
}

function handleKeys(handle) {
  const decoded = safeDecode(handle);
  return uniqueCandidates([
    handle,
    decoded,
    encodeURIComponent(decoded),
    slugifyHandle(decoded),
    slugifyHandle(expandProductQueryText(decoded)),
    compactSearchText(decoded),
  ]);
}

function slugifyHandle(value) {
  return String(value)
    .replace(/([a-záéíóúñ])([A-ZÁÉÍÓÚÑ])/g, "$1 $2")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u2122\u00ae\u00a9]/g, "")
    .replace(/&/g, " y ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

function normalizeSearchText(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u2122\u00ae\u00a9]/g, "")
    // Separa fronteras digito-letra para que "2en1", "3en1", "2x1", "300g"
    // no queden como un token pegado que no matchea (ej. "pelador 2en1" ->
    // "pelador 2 en 1"). Simetrico: se aplica igual a la query y al catalogo.
    .replace(/(\d)([a-z])/g, "$1 $2")
    .replace(/([a-z])(\d)/g, "$1 $2")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compactSearchText(value) {
  return normalizeSearchText(value).replace(/\s+/g, "");
}

function normalizePublicTags(tags) {
  if (Array.isArray(tags)) return tags.map(String).map((tag) => tag.trim()).filter(Boolean);
  if (typeof tags === "string") return tags.split(",").map((tag) => tag.trim()).filter(Boolean);
  return [];
}

function normalizeImageUrl(value) {
  if (!value) return "";
  const text = String(value);
  if (text.startsWith("//")) return `https:${text}`;
  return text;
}

function publicMoney(value, priceInCents) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return null;
  const normalized = priceInCents ? amount / 100 : amount;
  return Math.round((normalized + Number.EPSILON) * 100) / 100;
}

function toShopifyGid(type, id) {
  const value = String(id || "");
  return value.startsWith("gid://shopify/") ? value : `gid://shopify/${type}/${value}`;
}

function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function escapeSearch(value) {
  return value.replace(/["'\\:]/g, " ").trim();
}

function uniqueCandidates(values) {
  return [...new Set(values.map((value) => String(value || "").trim().toLowerCase()).filter(Boolean))];
}

function uniquePreserveCase(values) {
  const seen = new Set();
  const output = [];
  for (const value of values) {
    const text = String(value || "").trim();
    const key = text.toLowerCase();
    if (!text || seen.has(key)) continue;
    seen.add(key);
    output.push(text);
  }
  return output;
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function formatMoney(value) {
  return (Math.round((Number(value) + Number.EPSILON) * 100) / 100).toFixed(2);
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

function safeError(error) {
  return error instanceof Error ? error.message : String(error);
}

globalThis.__aurelaProductLookup = { productLeadToken, withStockOnly, contactWithoutNumber, productIdentityTokens, productDescriptorTokens, productBrandMarkToken, adReferralText, extractProductNameCandidates, extractHandleCandidates, extractInlineReferral, handleRequest, handler, loadPublicCatalog, resolveAdText, searchCatalogProducts, searchCategoryProducts, scoreCatalogProduct, scoreCategoryProduct, cleanProductQuery, detectCategoryQuery, publicProductToNormalized };
