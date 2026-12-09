// El link de pago en pesos del 1 a 1 y su código INCENTIVO (30/11/2026).
//
// Lo que no puede fallar:
//   - que sin el código salga el primer pago de la oferta vigente y NO los 473 del código (el 30/11
//     el producto subió en Gumroad y el link de pesos se quedó cobrando el precio con el descuento
//     puesto para todo el mundo, que es exactamente lo que este archivo existe para que no vuelva
//     a pasar);
//   - que el código deje de valer a la hora en que ella dijo que cierra, sin que nadie toque nada;
//   - que la palabra del descuento sea la MISMA que la de Gumroad, porque ella dice una sola en la
//     llamada;
//   - que si MercadoPago se cae, el que vino con el código no termine pagando el precio de lista
//     en dólares.
//
// 09/12/2026: los dos primeros tests estaban en rojo desde el 3/12 y nadie lo vio. Tenían los 773 de
// lista escritos a mano (ella los subió a 2.250 el 3/12), les faltaba el redondeo al millar de
// enPesos y no tapaban dolarapi.com, así que el endpoint se iba por el dólar de respaldo y el número
// nunca podía dar. Ahora los precios salen de ofertaVigente() y el dólar está tapado en 1.600: si
// ella cambia un precio, el test lo sigue; si alguien rompe el circuito, se cae de verdad.
import { respuesta } from "./dobles/preparar.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MP_ACCESS_TOKEN = "token-de-prueba";

// Igual que el resto de los tests: el import va DESPUÉS de los dobles, que son los que saben
// resolver los import sin extensión de lib/ (si se pone arriba, node no encuentra lib/notificar).
const { ofertaVigente, enPesos } = await import("../lib/diaUno.js");
const { default: pagar, conCodigo, codigoDe, CODIGO, FIN_INCENTIVO, usdACobrar } = await import("../pages/api/pagar-1a1.js");

const DOLAR = 1600;
// 09/12: dos precios a propósito. REGALO son los tres lugares de Navidad que abrió ella hoy;
// INCENTIVO es el nombre viejo y se queda en 473 porque Lucas y Gustavo ya tienen ese link y a
// ellos ella les dijo 473 en la llamada.
const USD_REGALO = 800;
const USD_INCENTIVO = 473;
const LISTA = enPesos(ofertaVigente().primerPago, DOLAR);
const CON_REGALO = enPesos(USD_REGALO, DOLAR);
const CON_INCENTIVO = enPesos(USD_INCENTIVO, DOLAR);

/** Corre el endpoint con un MercadoPago y un dólar de mentira. */
async function correr(query, { cae = false } = {}) {
  let pedido = null;
  globalThis.fetch = async (url, opciones) => {
    const u = String(url);
    if (u.startsWith("https://api.telegram.org/")) return { ok: true, status: 200, text: async () => "" };
    if (u.startsWith("https://dolarapi.com/")) return { ok: true, status: 200, json: async () => ({ compra: DOLAR, venta: DOLAR }) };
    assert.equal(u, "https://api.mercadopago.com/checkout/preferences");
    pedido = JSON.parse(opciones.body);
    if (cae) return { ok: false, status: 500, json: async () => ({ message: "se cayó" }) };
    return { ok: true, status: 200, json: async () => ({ init_point: "https://mp.example/ir" }) };
  };
  const res = respuesta();
  let destino = null;
  res.redirect = (codigo, url) => { res.codigo = codigo; destino = url; return res; };
  await pagar({ query }, res);
  return { destino, pedido };
}

test("sin codigo cobra el precio de lista, no el precio del codigo", async () => {
  const { pedido } = await correr({});
  assert.equal(pedido.items[0].unit_price, LISTA);
  assert.notEqual(pedido.items[0].unit_price, CON_REGALO);
  assert.notEqual(pedido.items[0].unit_price, CON_INCENTIVO);
  assert.notEqual(pedido.items[0].unit_price, 720000, "720.000 era el precio con el dólar viejo");
  assert.match(pedido.external_reference, /^1a1-pesos-\d+$/);
});

test("cada codigo cobra SU precio y queda anotado en la referencia", async () => {
  for (const query of [{ codigo: "regalo" }, { codigo: "REGALO" }, { regalo: "" }]) {
    const { pedido } = await correr(query);
    assert.equal(pedido.items[0].unit_price, CON_REGALO);
    assert.match(pedido.external_reference, /^1a1-pesos-regalo-\d+$/);
  }
});

test("el link viejo de INCENTIVO sigue cobrando los 473 prometidos", async () => {
  // Lucas Alonso y Gustavo Benítez tienen su link desde el 3/12 y ella les dijo 473 en la llamada.
  // Que la entrada de hoy sea 800 no les puede subir el precio a ellos.
  for (const query of [{ codigo: "incentivo" }, { incentivo: "" }]) {
    const { pedido } = await correr(query);
    assert.equal(pedido.items[0].unit_price, CON_INCENTIVO);
    assert.match(pedido.external_reference, /^1a1-pesos-incentivo-\d+$/);
  }
});

test("el codigo se apaga solo a la hora del cierre", () => {
  // Los tres lugares de Navidad cierran el martes 23/12 a las 19:00 ART (Cande, 09/12). A las 19:00
  // en punto el link con el código tiene que cobrar el precio de lista sin que nadie toque nada.
  const unSegundoAntes = FIN_INCENTIVO - 1000;
  const unSegundoDespues = FIN_INCENTIVO + 1000;
  assert.equal(usdACobrar("regalo", unSegundoAntes), USD_REGALO);
  assert.equal(usdACobrar(true, unSegundoAntes), USD_REGALO);
  assert.equal(usdACobrar("incentivo", unSegundoAntes), USD_INCENTIVO);
  assert.equal(usdACobrar("regalo", unSegundoDespues), ofertaVigente(unSegundoDespues).primerPago);
  assert.equal(usdACobrar("incentivo", unSegundoDespues), ofertaVigente(unSegundoDespues).primerPago);
  assert.equal(usdACobrar("", unSegundoAntes), ofertaVigente(unSegundoAntes).primerPago);
});

test("el codigo nunca cobra MAS que el precio de lista", () => {
  // Si algún día el precio de lista baja de 473, el código no puede ser el camino caro.
  const ahora = Date.now();
  assert.ok(usdACobrar(true, ahora) <= ofertaVigente(ahora).primerPago);
});

test("la palabra es la misma que la de Gumroad", () => {
  // 09/12: la palabra es REGALO, la del código de Gumroad. "incentivo", el nombre de hasta el 9/12,
  // sigue valiendo porque hay links viejos en manos de gente a la que ella ya les prometió el precio.
  assert.equal(CODIGO, "regalo");
  assert.equal(conCodigo({ codigo: " Regalo " }), true);
  assert.equal(codigoDe({ codigo: " Regalo " }), "regalo");
  assert.equal(codigoDe({ codigo: "incentivo" }), "incentivo");
  assert.equal(codigoDe({}), "");
  assert.equal(conCodigo({ codigo: "incentivo" }), true);
  assert.equal(conCodigo({ codigo: "regalos" }), false);
  assert.equal(conCodigo({ codigo: "otra" }), false);
  assert.equal(conCodigo({}), false);
});

test("si MercadoPago se cae, el del codigo cae en Gumroad CON el descuento", async () => {
  const conYa = await correr({ codigo: "regalo" }, { cae: true });
  assert.equal(conYa.destino, "https://sanchezgcandelaria.gumroad.com/l/trabajo-en-4-semanas/regalo");
  const viejo = await correr({ codigo: "incentivo" }, { cae: true });
  assert.equal(viejo.destino, "https://sanchezgcandelaria.gumroad.com/l/trabajo-en-4-semanas/incentivo");
  const sin = await correr({}, { cae: true });
  assert.equal(sin.destino, "https://sanchezgcandelaria.gumroad.com/l/trabajo-en-4-semanas");
});
