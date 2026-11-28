// Regresion: el anuncio de RestPro ("Con RestPro™ ...") se mapeaba a SunnyRoll Pro porque "RestPro" se partia en
// "rest" + "pro" y el producto con "con ... pro" en el titulo ganaba.
const assert = require("node:assert");
require("../index.js");
const L = globalThis.__aurelaProductLookup;
const catalog = [
  { title: "RestPro: Almohada de Tracción Inversa Ergonómica para un Descanso Óptimo", handle: "restpro-almohada-de-traccion-inversa" },
  { title: "SunnyRoll Pro® - Aplicador de Protector Solar y Loción Recargable con Rodillo de Esponja", handle: "sunnyroll-pro-aplicador-de-protector-solar-y-locion-recargable-con-rodillo-de-esponja" },
  { title: "CabinRack™ - Organizador Deslizante para Platos y Tazones de Acero Inoxidable para Gabinetes", handle: "cabinrack-organizador-deslizante-para-platos-y-tazones-de-acero-inoxidable-para-gabinetes" },
  { title: "FlexiNap™-Almohada de viaje ergonómica de felpa azul, rellenable con ropa para mayor comodidad y practicidad.", handle: "flexinap-almohada-de-viaje" },
];
for (const q of ["RestPro", "Con RestPro", "restpro"]) {
  const r = L.searchCatalogProducts(catalog, q, []);
  assert.strictEqual(r.product && r.product.handle, "restpro-almohada-de-traccion-inversa", q);
}
assert.strictEqual(L.searchCatalogProducts(catalog, "SunnyRoll", []).product.handle, catalog[1].handle);
// Una palabra suelta tambien se prueba como handle ("restpro", "rest-pro"): los pedazos no deben volver por ahi.
for (const q of ["RestPro", "CabinRack"]) {
  const r = L.searchCatalogProducts(catalog, q, L.extractHandleCandidates(q));
  assert.strictEqual(r.product && r.product.handle, q === "RestPro" ? catalog[0].handle : catalog[2].handle, `${q} con handles`);
}
const cands = L.extractProductNameCandidates("😴 Descansa con mayor comodidad", "¿Buscas una almohada? 😴💤 Con RestPro™, disfruta");
assert.ok(cands.includes("RestPro"));
assert.ok(cands.every((c) => !/[\uD800-\uDFFF]/.test(c)), "sin emojis partidos");
// Productos con nombre generico al inicio ("Pack de 10 Pares de ..."): la identidad son las palabras que los distinguen.
assert.deepStrictEqual(L.productIdentityTokens("Pack de 10 Pares de Calcetines Tribal Desodorantes"), ["calcetines", "tribal"]);
assert.deepStrictEqual(L.productIdentityTokens("RestPro: Almohada de Tracción Inversa"), ["restpro"]);
assert.deepStrictEqual(L.productIdentityTokens("Bamboo Cheese Board™ - Set Premium"), ["bamboo", "cheese", "board"]);
assert.ok(L.extractProductNameCandidates("🧦 ¡10 pares!", "Descubre el Pack de 10 Pares de Calcetines Tribal, diseñados").includes("Pack de 10 Pares de Calcetines Tribal"));
assert.ok(L.extractProductNameCandidates("💕 Soporte", "¡Conoce POSTUREFIT de SoyKora, el brasier...").includes("POSTUREFIT"), "marca tras Conoce");
assert.ok(L.extractProductNameCandidates("🛡️ Fuerza", "✨ Descubre CRUCIS+, la pulsera magnetica").includes("CRUCIS"), "marca tras Descubre");
// Tipo + marca en MAYUSCULAS ("CONOCE EL BOLSO LIVIA DE AURELA"): la frase y la marca van antes que el tipo solo.
const livia = L.extractProductNameCandidates("🎄 ¡El Regalo Perfecto de Navidad! 🎄🎁", "¿TODAVÍA NO SABES QUÉ REGALAR ESTA NAVIDAD? 😍 Sorprende a esa mujer especial. 💕 ✨ CONOCE EL BOLSO LIVIA DE AURELA. Una combinación de elegancia");
assert.ok(livia.includes("BOLSO LIVIA") && livia.includes("LIVIA"), JSON.stringify(livia));
assert.ok(livia.indexOf("BOLSO LIVIA") < livia.indexOf("BOLSO") && livia.indexOf("LIVIA") < livia.indexOf("BOLSO"), "el tipo solo va al final: " + JSON.stringify(livia));
assert.deepStrictEqual(L.extractProductNameCandidates("", "Conoce como funciona el producto"), [], "sin nombre propio no inventa candidatos");
// Nombre propio en el cuerpo, sin ™ ni "Conoce" ("Fat-Burn Shorts combina cintura alta...").
const fat = L.extractProductNameCandidates("Abdomen Más Liso Al Instante", "¿Buscas una prenda que moldee tu figura sin sentirse rígida o incómoda? Fat-Burn Shorts combina cintura alta con compresión 360° para suavizar visualmente el abdomen. ✅ Tejido elástico y transpirable ✅ Disponible en negro y beige Llévalo hoy por solo S/.129. 🚚 Envío gratis");
assert.ok(fat.includes("Fat-Burn Shorts"), JSON.stringify(fat));
assert.ok(!fat.some((c) => /Tejido|Llévalo|Disponible|Envío/.test(c)), "inicios de frase comunes no son nombres: " + JSON.stringify(fat));
assert.ok(!livia.some((c) => /TODAVÍA|SABES/.test(c)), "frases en mayusculas no son nombres: " + JSON.stringify(livia));
assert.strictEqual(L.productBrandMarkToken("Bolso de Hombro Livia™ - Bolso de Cuero PU de estilo clásico y sofisticado"), "livia");
assert.strictEqual(L.productBrandMarkToken("AirClip 360™ – Mini Ventilador Recargable con Clip y Pantalla LED"), "airclip");
assert.strictEqual(L.productBrandMarkToken("RestPro: Almohada de Tracción Inversa"), "", "sin marca registrada no hay token");
console.log("OK: marcas en camelCase no se parten (RestPro no cae en SunnyRoll Pro)");
