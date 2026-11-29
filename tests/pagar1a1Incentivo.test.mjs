// El link de pago en pesos del 1 a 1 y su código INCENTIVO (30/11/2026).
//
// Lo que no puede fallar:
//   - que el precio de lista salga con los 773 USD y NO con los 473 viejos (el 30/11 el producto
//     subió en Gumroad y el link de pesos se quedó cobrando el precio con el descuento puesto para
//     todo el mundo, que es exactamente lo que este archivo existe para que no vuelva a pasar);
//   - que la palabra del descuento sea la MISMA que la de Gumroad, porque ella dice una sola en la
//     llamada;
//   - que si MercadoPago se cae, el que vino con el código no termine pagando 773 en dólares.
import { respuesta } from "./dobles/preparar.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MP_ACCESS_TOKEN = "token-de-prueba";

const { default: pagar, conCodigo, CODIGO } = await import("../pages/api/pagar-1a1.js");

const LISTA = 1176500;      // los 773 USD a la misma cotización de siempre (~1.522)
const CON_CODIGO = 720000;  // los 473 USD, que es lo que venía cobrando este link

/** Corre el endpoint con un MercadoPago de mentira y devuelve adónde redirigió y qué pidió. */
async function correr(query, { cae = false } = {}) {
  let pedido = null;
  globalThis.fetch = async (url, opciones) => {
    if (String(url).startsWith("https://api.telegram.org/")) return { ok: true, status: 200, text: async () => "" };
    assert.equal(url, "https://api.mercadopago.com/checkout/preferences");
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

test("sin codigo cobra el precio de lista, no los 473 viejos", async () => {
  const { pedido } = await correr({});
  assert.equal(pedido.items[0].unit_price, LISTA);
  assert.notEqual(pedido.items[0].unit_price, CON_CODIGO);
  assert.match(pedido.external_reference, /^1a1-pesos-\d+$/);
});

test("con el codigo cobra el precio con el incentivo y queda anotado en la referencia", async () => {
  for (const query of [{ codigo: "incentivo" }, { codigo: "INCENTIVO" }, { incentivo: "" }]) {
    const { pedido } = await correr(query);
    assert.equal(pedido.items[0].unit_price, CON_CODIGO);
    assert.match(pedido.external_reference, /^1a1-pesos-incentivo-\d+$/);
  }
});

test("la palabra es la misma que la de Gumroad", () => {
  assert.equal(CODIGO, "incentivo");
  assert.equal(conCodigo({ codigo: " Incentivo " }), true);
  assert.equal(conCodigo({ codigo: "incentivos" }), false);
  assert.equal(conCodigo({ codigo: "otra" }), false);
  assert.equal(conCodigo({}), false);
});

test("si MercadoPago se cae, el del codigo cae en Gumroad CON el descuento", async () => {
  const conYa = await correr({ codigo: "incentivo" }, { cae: true });
  assert.equal(conYa.destino, "https://sanchezgcandelaria.gumroad.com/l/trabajo-en-4-semanas/incentivo");
  const sin = await correr({}, { cae: true });
  assert.equal(sin.destino, "https://sanchezgcandelaria.gumroad.com/l/trabajo-en-4-semanas");
});
