// El link en pesos del 1 a 1 (09/11): cuotas financiadas por MercadoPago, el webhook adentro, y que el
// pago no dispare el código del curso de 27.
//
// 14/12/2026: el caso del respaldo leía el TEXTO del archivo (`const aDolares = codigo ? ...`) y se
// rompió solo cuando esa línea se refactorizó a `enDolaresCon(codigo)`, sin que nada del circuito
// cambiara. Un test que mira el código fuente falla cuando alguien ordena el código y pasa cuando
// alguien rompe el comportamiento: ahora ese caso CORRE el endpoint. Los otros greps se quedan
// porque miran constantes que tienen que estar escritas así (el dominio con www, las 12 cuotas).
import "./dobles/preparar.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../pages/api/pagar-1a1.js", import.meta.url), "utf8");
const hook = readFileSync(new URL("../pages/api/mp-webhook.js", import.meta.url), "utf8");

test("cobra en pesos, con cuotas, y avisa al webhook en www", () => {
  assert.match(src, /currency_id: "ARS"/);
  assert.match(src, /payment_methods: \{ installments: CUOTAS \}/);
  assert.match(src, /const CUOTAS = 12;/);
  assert.match(src, /notification_url: `\$\{SITIO\}\/api\/mp-webhook`/);
  assert.match(src, /const SITIO = "https:\/\/www\.opengatehub\.com"/);
});

test("el pago se reconoce como 1 a 1 por su external_reference", () => {
  assert.match(src, /external_reference: `1a1-pesos-/);
  assert.match(hook, /startsWith\("1a1-"\)/);
});

test("si MercadoPago falla, manda al checkout en dólares y no a un error", async () => {
  // Las tres caídas posibles: sin token, la API que contesta mal y la API que no contesta. En las
  // tres, el que ya decidió pagar tiene que llegar a algún lado (302), nunca a un 500.
  process.env.MP_ACCESS_TOKEN = "token-de-prueba";
  const { default: pagar } = await import("../pages/api/pagar-1a1.js");
  const red = globalThis.fetch;
  const caidas = [
    { mp: () => { throw new Error("sin red"); } },
    { mp: () => ({ ok: false, status: 500, json: async () => ({ message: "se cayó" }) }) },
    { mp: () => ({ ok: true, status: 200, json: async () => ({}) }) },   // contesta sin init_point
  ];
  try {
    for (const { mp } of caidas) {
      globalThis.fetch = async (url) => {
        const u = String(url);
        if (u.startsWith("https://api.telegram.org/")) return { ok: true, status: 200, text: async () => "" };
        if (u.startsWith("https://dolarapi.com/")) return { ok: true, status: 200, json: async () => ({ compra: 1600, venta: 1600 }) };
        return mp();
      };
      for (const query of [{}, { codigo: "regalo" }]) {
        const visto = { codigo: null, destino: null };
        await pagar({ query }, {
          setHeader: () => {},
          redirect: (c, d) => { visto.codigo = c; visto.destino = d; },
          status: () => { throw new Error("no puede contestar un error: el que paga se queda sin dónde"); },
        });
        assert.equal(visto.codigo, 302);
        assert.match(visto.destino, /^https:\/\/www\.paypal\.com\/ncp\/payment\//);
      }
    }
  } finally {
    globalThis.fetch = red;
  }
  // Y sin token ni siquiera lo intenta: va derecho al checkout en dólares.
  delete process.env.MP_ACCESS_TOKEN;
  const sinToken = { destino: null };
  await pagar({ query: {} }, { setHeader: () => {}, redirect: (c, d) => { sinToken.destino = d; }, status: () => { throw new Error("500 no"); } });
  assert.match(sinToken.destino, /paypal\.com/);
  process.env.MP_ACCESS_TOKEN = "token-de-prueba";
});

test("el 1 a 1 sale del webhook antes del código del curso, y después del candado", () => {
  const candado = hook.indexOf("if (!primera) return");
  const rama = hook.indexOf("if (uno) {");
  const codigo = hook.indexOf("await codigoUnico(id)");
  assert.ok(candado > 0 && candado < rama && rama < codigo);
  assert.match(hook, /return res\.status\(200\)\.json\(\{ ok: true, unoAUno: true/);
});
