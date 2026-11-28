// notify-team: un RECLAMO deja stage="reclamo" en la respuesta (vars), aunque Telegram falle.
// Correr: node functions/notify-team/test/vars.test.cjs
const assert = require("assert");

let telegramOk = true;
globalThis.fetch = async (url) => {
  if (String(url).includes("api.telegram.org")) return new Response(JSON.stringify(telegramOk ? { ok: true } : { description: "caido" }), { status: telegramOk ? 200 : 500 });
  return new Response("{}");
};
require("../index.js");
const api = globalThis.__aurelaNotifyTeam;
const call = async (input, env) => (await api.handleRequest(new Request("https://x/", { method: "POST", body: JSON.stringify(input) }), env)).json();

(async () => {
  const env = { TELEGRAM_BOT_TOKEN: "t", TELEGRAM_CHAT_ID: "1" };
  let r = await call({ reason: "RECLAMO", note: "llego roto" }, env);
  assert.deepStrictEqual(r, { ok: true, vars: { stage: "reclamo" } });
  r = await call({ reason: "PEDIDO MAYORISTA", product: "x" }, env);
  assert.deepStrictEqual(r, { ok: true }, "otros avisos no tocan la etapa");
  r = await call({ customerName: "Ana", paymentReported: "S/30" }, env);
  assert.deepStrictEqual(r, { ok: true }, "voucher: sin vars");
  telegramOk = false;
  r = await call({ reason: "reclamo", note: "x" }, env);
  assert.strictEqual(r.ok, false);
  assert.deepStrictEqual(r.vars, { stage: "reclamo" }, "aunque falle Telegram, la etapa queda en reclamo");
  r = await call({ reason: "RECLAMO" }, {});
  assert.strictEqual(r.reason, "missing_telegram_config");
  assert.deepStrictEqual(r.vars, { stage: "reclamo" });
  console.log("notify-team vars: OK");
})().catch((e) => { console.error(e); process.exit(1); });
