// Los dos links de Día Uno en pesos, por MercadoPago (01/12/2026).
//
// Lo que no puede fallar:
//   - que el precio salga del dólar de ese momento y no de uno cargado antes;
//   - que cada link cobre el PRIMER PAGO de su oferta, y el fundador pase solo al regular cuando
//     termina la oferta (los números viven en diaUno.test.mjs, acá se habla de primerPago);
//   - que la referencia empiece con "1a1-": si no, al que paga le llega el código del curso de 27;
//   - que una cotización caída o disparatada no cobre cualquier cosa, y que ella se entere;
//   - que si MercadoPago falla vaya al PayPal de su precio y nunca a Gumroad.
import "./dobles/preparar.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MP_ACCESS_TOKEN = "token-de-prueba";
process.env.TELEGRAM_BOT_VENTAS = "bot-de-prueba";
process.env.TELEGRAM_CHAT_VENTAS = "2";

// 14/12/2026: este archivo repetía 2.000 y 4.500 (el TOTAL, y de los precios del 01/12) en cada caso,
// así que quedó en rojo desde que el 03/12 los links pasaron a cobrar el primer pago y desde que el
// 10/12 el regular bajó a 773. Ahora los casos hablan de `primerPago` y el número está en un solo
// lugar, diaUno.test.mjs.
const { DOLAR_RESPALDO, FIN_FUNDADOR, FUNDADOR, REGULAR, enPesos } = await import("../lib/diaUno.js");
const { getServerSideProps: fundador } = await import("../pages/mi-precio-fundador-pesos.js");
const { getServerSideProps: regular } = await import("../pages/voy-por-mas-pesos.js");

const OFICIAL = { compra: 1580, venta: 1630 };   // promedio 1.605

/** Abre una página con una cotización y un MercadoPago de mentira, como si fuera esa hora. */
async function abrir(pagina, { ahora = FIN_FUNDADOR - 1, dolar = OFICIAL, mp = { ok: true, status: 200, cuerpo: { init_point: "https://mp.example/ir" } } } = {}) {
  const reloj = Date.now, red = globalThis.fetch;
  const visto = { pedido: null, avisos: [] };
  Date.now = () => ahora;
  globalThis.fetch = async (url, opciones) => {
    const u = String(url);
    if (u.startsWith("https://api.telegram.org/")) {
      visto.avisos.push(JSON.parse(opciones.body).text);
      return { ok: true, status: 200, text: async () => "" };
    }
    if (u === "https://dolarapi.com/v1/dolares/oficial") {
      if (dolar instanceof Error) throw dolar;
      return { ok: true, status: 200, json: async () => dolar };
    }
    assert.equal(u, "https://api.mercadopago.com/checkout/preferences");
    visto.pedido = JSON.parse(opciones.body);
    if (mp instanceof Error) throw mp;
    return { ok: mp.ok, status: mp.status, json: async () => mp.cuerpo };
  };
  try {
    const encabezados = {};
    const r = await pagina({ res: { setHeader: (k, v) => { encabezados[k] = v; } } });
    return { ...visto, ...r.redirect, encabezados };
  } finally {
    Date.now = reloj;
    globalThis.fetch = red;
  }
}

test("el precio en pesos sale del dólar de ese momento", async () => {
  assert.equal((await abrir(fundador)).pedido.items[0].unit_price, enPesos(FUNDADOR.primerPago, 1605));
  const subio = await abrir(fundador, { dolar: { compra: 1650, venta: 1750 } });
  assert.equal(subio.pedido.items[0].unit_price, enPesos(FUNDADOR.primerPago, 1700));
  // Y el precio cambia de verdad cuando cambia el dólar: con el mismo monto, 1.700 cobra más que 1.605.
  assert.ok(subio.pedido.items[0].unit_price > enPesos(FUNDADOR.primerPago, 1605));
  assert.equal(enPesos(2000, 1605.4), 3211000);                                            // redondea al millar
});

test("cada link cobra el primer pago de su oferta, y el fundador pasa solo al regular", async () => {
  const de = async (p, ahora) => (await abrir(p, { ahora })).pedido.items[0].unit_price;
  assert.equal(await de(fundador, FIN_FUNDADOR - 1), enPesos(FUNDADOR.primerPago, 1605));
  assert.equal(await de(fundador, FIN_FUNDADOR), enPesos(REGULAR.primerPago, 1605));
  assert.equal(await de(regular, FIN_FUNDADOR - 86400000), enPesos(REGULAR.primerPago, 1605));
  // Lo que se cobra es el PRIMER pago, no el total: cobrar el total de una fue lo que no vendió
  // (13 clicks, 2 checkouts, 0 pagos), y por eso el 03/12 se rehicieron los links.
  assert.notEqual(await de(regular, FIN_FUNDADOR), enPesos(REGULAR.usd, 1605));
});

test("la referencia lo trata como el 1 a 1, no como el curso, y dice qué precio pagó", async () => {
  assert.match((await abrir(fundador)).pedido.external_reference, /^1a1-diauno-fundador-\d+$/);
  assert.match((await abrir(regular)).pedido.external_reference, /^1a1-diauno-regular-\d+$/);
});

test("se llama Día Uno, sin descripción, en pesos y hasta 12 cuotas", async () => {
  const { pedido, destination, permanent, encabezados } = await abrir(fundador);
  assert.equal(pedido.items[0].title, "Día Uno, primer pago");
  assert.equal("description" in pedido.items[0], false);
  assert.equal(pedido.items[0].currency_id, "ARS");
  assert.equal(pedido.payment_methods.installments, 12);
  assert.equal(pedido.notification_url, "https://www.opengatehub.com/api/mp-webhook");
  assert.deepEqual([destination, permanent, encabezados["Cache-Control"]], ["https://mp.example/ir", false, "no-store"]);
});

test("si la cotización no llega o viene disparatada usa el respaldo y avisa", async () => {
  for (const dolar of [new Error("no responde"), { compra: 16, venta: 17 }, { compra: 16050, venta: 16050 }, {}]) {
    const r = await abrir(fundador, { dolar });
    assert.equal(r.pedido.items[0].unit_price, enPesos(FUNDADOR.primerPago, DOLAR_RESPALDO));
    assert.equal(r.avisos.length, 1);
    assert.match(r.avisos[0], /respaldo/);
  }
  assert.equal((await abrir(fundador)).avisos.length, 0, "con la cotización bien no avisa nada");
});

test("si MercadoPago falla va al PayPal de su precio, nunca a Gumroad, y avisa", async () => {
  const caidas = [new Error("sin red"), { ok: false, status: 500, cuerpo: { message: "se cayó" } }, { ok: true, status: 200, cuerpo: {} }];
  for (const mp of caidas) {
    const f = await abrir(fundador, { mp });
    const r = await abrir(regular, { mp });
    assert.deepEqual([f.destination, r.destination], [FUNDADOR.paypal, REGULAR.paypal]);
    assert.match(f.avisos.join(" "), /no pudo/);
  }
  assert.equal((await abrir(fundador, { ahora: FIN_FUNDADOR, mp: new Error("sin red") })).destination, REGULAR.paypal);
});
