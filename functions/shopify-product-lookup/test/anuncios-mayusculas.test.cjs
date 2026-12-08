// Anuncios con el nombre en MAYUSCULAS y "Descubre/Conoce" (08-12-2026): pastillero y Crucis+ quedaban sin enlazar.
// Correr: node functions/shopify-product-lookup/test/anuncios-mayusculas.test.cjs
require("../index.js");
const assert = require("assert");
const api = globalThis.__aurelaProductLookup;
const P = (handle, title) => ({ handle, title });
// 1) La frase completa tras "Conoce" entra como candidata (antes solo "CORTADOR").
const pas = api.extractProductNameCandidates("💊 Organiza Todo en Un Estuche",
  "💊😩 ¿CANSADO DE LLEVAR VARIOS FRASCOS? ✨ CONOCE EL CORTADOR Y ORGANIZADOR DE PASTILLAS 4 EN 1 E-CHU. Un accesorio compacto.");
assert.ok(pas.includes("CORTADOR Y ORGANIZADOR DE PASTILLAS 4 EN 1 E-CHU"), JSON.stringify(pas));
assert.ok(pas.indexOf("CORTADOR Y ORGANIZADOR DE PASTILLAS 4 EN 1 E-CHU") < pas.indexOf("CORTADOR"), "la frase completa va antes");
const cru = api.extractProductNameCandidates("🛡️ Fuerza y Estilo Romano", "✨ Descubre CRUCIS+, la pulsera magnética de cobre inspirada en Roma.");
assert.ok(cru.includes("CRUCIS"), JSON.stringify(cru));
// "Descubre una forma mucho mas practica..." no es un producto (empieza en minuscula).
assert.ok(!api.extractProductNameCandidates("x", "¡Descubre una forma mucho más práctica de organizar!").some((c) => /forma/i.test(c)));
// 2) La primera palabra del titulo vale como marca solo si es unica en el catalogo y no es generica.
const cat = [P("crucis", "Crucis+ Pulsera Magnética de Cobre de Alivio"), P("bolso-livia", "Bolso de Hombro Livia™"), P("bolso-strata", "Bolso de Cuero Strata™"),
  P("airclip", "AirClip 360™ – Mini Ventilador"), P("airclip-pack", "AirClip Pack Familiar"), P("set-pelador", "Set de Pelador de Verduras")];
assert.strictEqual(api.productLeadToken(cat[0], cat), "crucis");
assert.strictEqual(api.productLeadToken(cat[1], cat), "", "Bolso es generica / la usan varios");
assert.strictEqual(api.productLeadToken(cat[3], cat), "", "AirClip la usan dos productos: no es segura");
assert.strictEqual(api.productLeadToken(cat[5], cat), "", "Set es muy corta");
assert.strictEqual(api.productLeadToken(cat[0], []), "", "sin catalogo no decide");
console.log("anuncios-mayusculas.test: ok");
