// Día Uno, el 1 a 1 que se ofrece en el directo del 1/12/2026. Los links de pago son:
//   /mi-precio-fundador        → PayPal de USD 2.000, para los de afuera de Argentina
//   /mi-precio-fundador-pesos  → lo mismo en pesos, por MercadoPago
//   /voy-por-mas               → PayPal de USD 4.500
//   /voy-por-mas-pesos         → lo mismo en pesos, por MercadoPago
//
// Los dos de "mi precio fundador" pasan SOLOS a 4.500 cuando termina la oferta, porque ella dice en
// vivo "hasta el jueves 3 a las 19:00 de Argentina" y eso tiene que ser verdad sin que nadie se
// acuerde de tocar nada. Los nombres, los precios y los links de PayPal los decidió y los armó Cande
// (01/12/2026). PayPal no deja elegir la dirección de sus links: por eso van detrás de estos.
import { avisar } from "./notificar";

export const FIN_FUNDADOR = Date.parse("2026-12-03T19:00:00-03:00");

// `usd` es el precio TOTAL del programa y `primerPago` es lo que se cobra ahora. Cande lo vende
// mitad y mitad: lo dijo en vivo el 1/12, "se abona 50% al principio y el 50% con el primer
// sueldo". Hasta el 3/12 los links cobraban el total de una: 13 personas clickearon el de
// fundador, dos llegaron al checkout y ninguna pago. El segundo 50% se cobra aparte, cuando
// consigue trabajo, y no sale de aca.
export const FUNDADOR = {
  clave: "fundador",
  usd: 2000,
  primerPago: 1000,
  // 03/12/2026: Cande rehizo el link para que cobre el primer pago y no el total. El viejo
  // (VNDY4D9N9ZMWJ) cobraba los 2.000 de una. Verificado abriendo la página: dice "Quiero el precio
  // fundador" y 1.000,00 USD. PayPal no deja cambiarle el monto a un link hecho: se hace otro.
  paypal: "https://www.paypal.com/ncp/payment/24AG3ZF3Q5ZUN",   // el de fundador se borró el 10/12; esta oferta ya no corre
};

// 10/12/2026: Cande baja el precio para cerrar los que quedaron en "lo pienso" de diciembre. Vuelve
// al par del 3/12, que es el que escucharon Sergio y Lucas en la llamada: 773 de entrada y 473 con
// la palabra, y el segundo pago de 500 cuando consigue trabajo. Textual suyo: "773/473 entonces
// mejor". Los links de PayPal los armó esta sesión en su cuenta Empresas con ella mirando.
// 30/12/2026: Cande fija el precio en 1.000, mitad y mitad: "500 y 500 !!!!!!!", contestando a que en
// las llamadas decia 1.000 y aca estaba cargado 773. Desde hoy se cobran 500 de entrada y 500 con el
// primer sueldo. El link de PayPal de abajo sigue cobrando 773 hasta que ella arme uno de 500.
export const REGULAR = {
  clave: "regular",
  usd: 1000,
  primerPago: 500,
  // 03/12/2026: Cande lo rehizo para que cobre el primer pago. El viejo (UL3NRT49GMX6A) se llamaba
  // "Día uno" y cobraba los 4.500 de una. Verificado abriendo la página: dice "Quiero mi trabajo en
  // tech" y 2.250,00 USD. Es el link que queda vivo desde las 19:00 ART del 3/12.
  paypal: "https://www.paypal.com/ncp/payment/24AG3ZF3Q5ZUN",   // "Quiero mi lugar en el programa", 773,00 USD
};

/** La oferta que corre en este momento. A las 19:00 en punto ya es la regular. */
export function ofertaVigente(ahora = Date.now()) {
  return ahora < FIN_FUNDADOR ? FUNDADOR : REGULAR;
}

// ---------------------------------------------------------------------------------------------
// En pesos. El precio sale del dólar oficial del momento en que abren el link (promedio de compra y
// venta), nunca de un número cargado antes: el 30/11 un precio fijo había quedado con el dólar viejo
// y lo vio ella. El respaldo es el promedio del 30/11 y se usa solo si la cotización no llega o
// viene disparatada. Cuando pasa, a ella le llega un aviso.
export const DOLAR_RESPALDO = 1605;
const DOLAR_MIN = 1200;
const DOLAR_MAX = 2400;

export async function dolarOficial() {
  try {
    const r = await fetch("https://dolarapi.com/v1/dolares/oficial", { signal: AbortSignal.timeout(3000) });
    if (!r.ok) throw new Error(`la cotización contestó ${r.status}`);
    const d = await r.json();
    const valor = (Number(d.compra) + Number(d.venta)) / 2;
    if (!(valor >= DOLAR_MIN && valor <= DOLAR_MAX)) throw new Error(`cotización rara: ${valor}`);
    return { valor, respaldo: false };
  } catch (e) {
    console.error("diaUno dólar:", e.message);
    return { valor: DOLAR_RESPALDO, respaldo: true, motivo: e.message };
  }
}

/** De dólares a pesos, redondeado al millar. */
export const enPesos = (usd, dolar) => Math.round((usd * dolar) / 1000) * 1000;

const SITIO = "https://www.opengatehub.com";
const CUOTAS = 12;   // las financia MercadoPago, igual que en pagar-1a1.js
const VENTAS = { token: process.env.TELEGRAM_BOT_VENTAS, chat: process.env.TELEGRAM_CHAT_VENTAS };

async function aviso(titulo, campos) {
  try { await avisar(titulo, campos, VENTAS); } catch (_) {}
}

/**
 * Arma el pago de esa oferta en MercadoPago y dice adónde mandar a la persona.
 *
 * `external_reference` empieza con "1a1-": es lo que mira mp-webhook.js para tratarlo como el 1 a 1
 * (el mail "te escribo yo por WhatsApp" y el aviso a ella) y NO mandar el código del curso de 27.
 *
 * Si MercadoPago falla va al PayPal de ESA oferta, nunca a Gumroad, que tiene otro nombre y otro
 * precio. Sin back_urls a propósito: al terminar queda a la vista el comprobante de MercadoPago, y
 * lo que sigue le llega por mail.
 */
export async function pagoEnPesos(oferta, ahora = Date.now()) {
  const caer = async (motivo) => {
    console.error("diaUno pesos:", motivo);
    await aviso("Alguien quiso pagar Día Uno en pesos y no pudo", {
      "Qué pasó": motivo, Precio: `USD ${oferta.primerPago} (primer pago de ${oferta.usd})`,
      "Mientras tanto": "lo mandé a PayPal, que cobra el mismo primer pago",
    });
    return { destino: oferta.paypal, ok: false };
  };

  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) return caer("falta MP_ACCESS_TOKEN en Vercel");

  const dolar = await dolarOficial();
  const precio = enPesos(oferta.primerPago, dolar.valor);
  if (dolar.respaldo) {
    await aviso("Día Uno en pesos: usé la cotización de respaldo", {
      "Qué pasó": dolar.motivo, "Dólar usado": String(dolar.valor), Precio: `$${precio}`,
    });
  }

  try {
    const r = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        // Sin descripción: lo pidió Cande, "innecesario, ya van a saber".
        items: [{ title: "Día Uno, primer pago", quantity: 1, currency_id: "ARS", unit_price: precio }],
        payment_methods: { installments: CUOTAS },
        notification_url: `${SITIO}/api/mp-webhook`,
        statement_descriptor: "OPENGATEHUB",
        external_reference: `1a1-diauno-${oferta.clave}-${ahora}`,
      }),
    });
    const d = await r.json().catch(() => ({}));
    const ir = d.init_point || d.sandbox_init_point;
    if (!r.ok || !ir) {
      return caer(`MercadoPago contestó ${r.status}: ${String(d.message || d.error || "sin detalle").slice(0, 160)}`);
    }
    return { destino: ir, ok: true };
  } catch (e) {
    return caer(`no pude hablar con MercadoPago: ${e.message}`);
  }
}
