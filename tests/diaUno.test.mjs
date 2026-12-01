// Los dos links de pago de Día Uno (01/12/2026).
//
// Lo que no puede fallar:
//   - que cada link lleve al PayPal de SU precio (cruzarlos cobra 2.500 dólares de más o de menos);
//   - que el precio fundador termine justo el jueves 3/12 a las 19:00 de Argentina, que es lo que
//     ella dice en vivo, ni un minuto antes ni un minuto después;
//   - que /voy-por-mas sea siempre el de 4.500, también mientras corre la oferta;
//   - que nadie guarde la redirección en caché y siga viendo el precio viejo.
import "./dobles/preparar.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";

const { FIN_FUNDADOR, FUNDADOR, REGULAR, ofertaVigente } = await import("../lib/diaUno.js");
const { getServerSideProps: fundador } = await import("../pages/mi-precio-fundador.js");
const { getServerSideProps: regular } = await import("../pages/voy-por-mas.js");

const DE_2000 = "https://www.paypal.com/ncp/payment/VNDY4D9N9ZMWJ";
const DE_4500 = "https://www.paypal.com/ncp/payment/UL3NRT49GMX6A";

/** Corre una página como si fuera esa hora y devuelve la redirección y los encabezados. */
async function abrir(pagina, ahora) {
  const reloj = Date.now;
  const encabezados = {};
  Date.now = () => ahora;
  try {
    const r = await pagina({ res: { setHeader: (k, v) => { encabezados[k] = v; } } });
    return { ...r.redirect, encabezados };
  } finally {
    Date.now = reloj;
  }
}

test("cada precio va con su link de PayPal", () => {
  assert.deepEqual([FUNDADOR.usd, FUNDADOR.paypal], [2000, DE_2000]);
  assert.deepEqual([REGULAR.usd, REGULAR.paypal], [4500, DE_4500]);
});

test("el precio fundador termina el jueves 3/12 a las 19:00 de Argentina", () => {
  assert.equal(new Date(FIN_FUNDADOR).toISOString(), "2026-12-03T22:00:00.000Z");
  assert.equal(ofertaVigente(FIN_FUNDADOR - 1), FUNDADOR);
  assert.equal(ofertaVigente(FIN_FUNDADOR), REGULAR);
});

test("/mi-precio-fundador pasa solo de 2.000 a 4.500", async () => {
  const enElDirecto = Date.parse("2026-12-01T20:30:00-03:00");
  assert.equal((await abrir(fundador, enElDirecto)).destination, DE_2000);
  assert.equal((await abrir(fundador, FIN_FUNDADOR - 1)).destination, DE_2000);
  assert.equal((await abrir(fundador, FIN_FUNDADOR)).destination, DE_4500);
});

test("/voy-por-mas es siempre el de 4.500", async () => {
  for (const ahora of [FIN_FUNDADOR - 86400000, FIN_FUNDADOR + 86400000]) {
    assert.equal((await abrir(regular, ahora)).destination, DE_4500);
  }
});

test("las redirecciones son temporales y nadie las guarda en caché", async () => {
  for (const pagina of [fundador, regular]) {
    const r = await abrir(pagina, FIN_FUNDADOR - 1);
    assert.equal(r.permanent, false);
    assert.equal(r.encabezados["Cache-Control"], "no-store");
  }
});
