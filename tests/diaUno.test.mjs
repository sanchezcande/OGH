// Los dos links de pago de Día Uno (01/12/2026).
//
// Lo que no puede fallar:
//   - que el precio de hoy sea el que ella dijo (un test, el de abajo: si cambia un precio, falla ahí
//     y en ningún otro lado, a propósito);
//   - que cada link lleve al PayPal de SU oferta (cruzarlos cobra cientos de dólares de más o de menos);
//   - que el precio fundador termine justo el jueves 3/12 a las 19:00 de Argentina, que es lo que
//     ella dice en vivo, ni un minuto antes ni un minuto después;
//   - que /voy-por-mas sea siempre el regular, también mientras corre la oferta;
//   - que nadie guarde la redirección en caché y siga viendo el precio viejo.
//
// 14/12/2026: estos tests estuvieron en rojo desde el 10/12 porque repetían los precios del 01/12
// (2.000 y 4.500, cobrados de una) en cada caso. Ahora el número vive SOLO en "los precios de hoy" y
// el resto habla de FUNDADOR.paypal y REGULAR.paypal: así un cambio de precio falla una vez y no
// doce, y un link cruzado se sigue viendo.
import "./dobles/preparar.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";

const { FIN_FUNDADOR, FUNDADOR, REGULAR, ofertaVigente } = await import("../lib/diaUno.js");
const { getServerSideProps: fundador } = await import("../pages/mi-precio-fundador.js");
const { getServerSideProps: regular } = await import("../pages/voy-por-mas.js");

// El único link vivo: "Quiero mi lugar en el programa", 773,00 USD. El de fundador (VNDY4D9N9ZMWJ,
// y antes UL3NRT49GMX6A por 4.500) lo borró ella el 10/12, y por eso FUNDADOR apunta acá: esa oferta
// terminó el 3/12 y no corre más.
const PAYPAL_VIVO = "https://www.paypal.com/ncp/payment/24AG3ZF3Q5ZUN";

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

// EL test de los precios. Si ella cambia uno, falla este y ningún otro: se actualizan estos cuatro
// números, se mira que el link de PayPal cobre eso, y listo. 10/12/2026, textual suyo: "773/473
// entonces mejor" (773 de entrada, 473 con la palabra, 500 con el primer sueldo).
// 30/12/2026: "500 y 500 !!!!!!!", 500 de entrada y 500 con el primer sueldo.
test("los precios de hoy: 500 de entrada y 1.000 en total", () => {
  assert.deepEqual([REGULAR.usd, REGULAR.primerPago], [1000, 500]);
  assert.equal(REGULAR.paypal, PAYPAL_VIVO);
  // La oferta fundador ya no corre (terminó el 3/12): su link apunta al vivo a propósito, así nadie
  // cae en una página muerta de PayPal si abre un link viejo.
  assert.deepEqual([FUNDADOR.usd, FUNDADOR.primerPago], [2000, 1000]);
  assert.equal(FUNDADOR.paypal, PAYPAL_VIVO);
});

test("cada link lleva al PayPal de su oferta", () => {
  assert.equal(ofertaVigente(FIN_FUNDADOR - 1).paypal, FUNDADOR.paypal);
  assert.equal(ofertaVigente(FIN_FUNDADOR).paypal, REGULAR.paypal);
});

test("el precio fundador termina el jueves 3/12 a las 19:00 de Argentina", () => {
  assert.equal(new Date(FIN_FUNDADOR).toISOString(), "2026-12-03T22:00:00.000Z");
  assert.equal(ofertaVigente(FIN_FUNDADOR - 1), FUNDADOR);
  assert.equal(ofertaVigente(FIN_FUNDADOR), REGULAR);
});

test("/mi-precio-fundador pasa solo del fundador al regular", async () => {
  const enElDirecto = Date.parse("2026-12-01T20:30:00-03:00");
  assert.equal((await abrir(fundador, enElDirecto)).destination, FUNDADOR.paypal);
  assert.equal((await abrir(fundador, FIN_FUNDADOR - 1)).destination, FUNDADOR.paypal);
  assert.equal((await abrir(fundador, FIN_FUNDADOR)).destination, REGULAR.paypal);
});

test("/voy-por-mas es siempre el regular", async () => {
  for (const ahora of [FIN_FUNDADOR - 86400000, FIN_FUNDADOR + 86400000]) {
    assert.equal((await abrir(regular, ahora)).destination, REGULAR.paypal);
  }
});

test("las redirecciones son temporales y nadie las guarda en caché", async () => {
  for (const pagina of [fundador, regular]) {
    const r = await abrir(pagina, FIN_FUNDADOR - 1);
    assert.equal(r.permanent, false);
    assert.equal(r.encabezados["Cache-Control"], "no-store");
  }
});
