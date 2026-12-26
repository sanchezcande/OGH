// El link de pago en pesos del 1 a 1 ("Conseguí trabajo de dev en 4 semanas"), para Argentina.
//
// Cande, 09/11: el 1 a 1 no cierra (12 agendas, 6 llamadas, 0 ventas) y la objeción de las llamadas es
// la plata: 473 dólares de entrada, sin cuotas ni pesos. Este link cobra en pesos y deja pagar en cuotas
// con tarjeta: las cuotas las financia MercadoPago (el interés lo paga el que compra y a ella le llega el
// total). Lo manda ella en la llamada; el agente de DM nunca manda link de pago del 1 a 1.
//
// Mismo circuito que pagar-pesos.js: la preferencia lleva el webhook adentro y `external_reference`
// empieza con "1a1-", que es lo que el webhook mira para no mandarle el código del curso de 27.
//
// 03/12/2026, Cande: "listo entonces subimos los precios". El 1 a 1 de las llamadas y el Día Uno del
// directo son el MISMO programa y tenían dos precios: acá se cobraban 773 USD de lista (473 con el
// código) y en el directo del 1/12 ella dijo 2.000, mitad y mitad. Un dev que estuvo en el directo y
// después reservaba una llamada se iba con la mitad de precio. Desde hoy hay un solo precio: el de
// `ofertaVigente()` de lib/diaUno, y lo que cobra este link es su `primerPago`, igual que Día Uno.
//   /api/pagar-1a1                      → el primer pago de la oferta vigente, al dólar del momento
//   /api/pagar-1a1?codigo=regalo        → los 800, hasta el martes 23/12 19:00 ART (los tres lugares de Navidad)
//   /api/pagar-1a1?regalo               → lo mismo, por si lo escribe corto
//   /api/pagar-1a1?codigo=incentivo     → los 473, el nombre viejo: los links que ya están en manos de alguien
//                                         siguen cobrando lo que ella le prometió a esa persona
//
// El código nació el 3/12 porque el 2 a la noche ella dijo 473 en dos llamadas (Sergio y Lucas, que
// llegó tres veces al checkout): palabra dada es palabra dada. Desde el 9/12 sigue vivo por otro
// motivo, los tres lugares de Navidad, y con la fecha de FIN_INCENTIVO. Nunca queda abierto para
// siempre: pasada esa hora el link cobra el precio de lista sin que nadie se acuerde de tocar nada.
//
// El precio en pesos sale del dólar oficial del momento, nunca de un número cargado antes: el 30/11
// un precio fijo había quedado con el dólar viejo y lo vio ella. MercadoPago no tiene códigos de
// descuento como Gumroad: acá el precio lo pone este endpoint y el "código" es la palabra en el link.
//
// Config en Vercel: MP_ACCESS_TOKEN, el mismo de pagar-pesos. Ya no hay precios cargados a mano
// (MP_PRECIO_1A1_LISTA_ARS y MP_PRECIO_1A1_INCENTIVO_ARS quedaron sin uso y se pueden borrar).
//
// 09/12: Gumroad va con el código REGALO del 50%, limitado a 3 usos y vencido el 23/12 a las 14:00 PST
// (las 19:00 de Argentina). Cande: "subí el precio en gumroad y hacele un codigo descuento que sea:
// REGALO del 50%". Así el 50% que dice el agente por chat es verdad y los tres lugares los cuenta
// Gumroad solo: el producto vale el DOBLE de la entrada. El código viejo INCENTIVO queda con la
// rebaja fija que deja los 473, que es lo que ella prometió en las llamadas del 2/12: un link que
// ya está en manos de alguien no cobra de más.
//
// 13/12: el producto quedó en 1.600 cuatro días después de que ella volviera al par 773/473 el 10/12,
// y con esa lista INCENTIVO (473 fijos de rebaja) cobraba 1.127 en vez de 473: el link que ya tienen
// Lucas y Gustavo estaba cobrando el doble de lo que ella les dijo en la llamada. Cande, 13/12:
// "bajalo de gumroad te dije". El producto pasó a 946, que es el DOBLE de 473, así los dos códigos
// caen exactamente en 473 (REGALO con su 50% e INCENTIVO con sus 473 fijos) y "la mitad" que dice el
// agente por chat es verdad en el número. Verificado abriendo los tres links: sin código 946, con
// cualquiera de los dos códigos 473. Si alguna vez se cambia la lista de Gumroad hay que mirar los
// DOS códigos: uno es porcentaje y el otro es monto fijo, y solo coinciden si la lista es 2 x 473.
//
// Si MercadoPago no contesta, va al checkout en dólares de Gumroad: nadie que ya decidió se queda sin
// dónde pagar.
import { guardarEvento, hayBase } from "../../lib/db";
import { avisar } from "../../lib/notificar";
import { ofertaVigente, dolarOficial, enPesos } from "../../lib/diaUno";

const SITIO = "https://www.opengatehub.com";
const CUOTAS = 12;

/**
 * Hasta cuándo cobran menos que la lista los links con código.
 *
 * 09/12/2026, Cande: en Londres y con la Navidad encima abre TRES lugares, y la entrada la fija ella
 * en 800 ("me haces el link de 800????") después de haber dicho mil y mil. Cierra el martes 23 a las
 * 19:00 ART: cae después del aguinaldo (se paga antes del 18) y antes de Navidad, y a las 19:00 en
 * punto los links vuelven solos al precio de lista, igual que pasó el 3/12, sin que nadie se acuerde
 * de tocar nada.
 *
 * El tope de tres lo lleva Gumroad con su propio inventario y con los 3 usos del código.
 */
export const FIN_INCENTIVO = Date.parse("2026-12-23T19:00:00-03:00");

/**
 * Cuánto cobra de entrada cada palabra. Son DOS precios a propósito, no un typo:
 *
 *   regalo    → 800, los tres lugares de Navidad que abrió el 09/12.
 *   incentivo → 473, el nombre de hasta el 9/12. Lucas Alonso y Gustavo Benítez tienen su link y a
 *               ellos ella les dijo 473 en la llamada: palabra dada es palabra dada, y un link que
 *               ya salió no puede empezar a cobrar más caro de un día para el otro.
 *
 * El que no trae ninguna palabra paga el primer pago de la oferta vigente (lib/diaUno).
 */
// 10/12/2026: las dos palabras cobran lo mismo, 473. Cande volvió al par del 3/12 (773 de lista,
// 473 con la palabra) y los 800 de los tres lugares duraron un día: "773/473 entonces mejor".
const PRECIOS = { regalo: 473, incentivo: 473 };

/** La palabra de hoy, la que ella dice en la llamada y la que está en Gumroad. */
export const CODIGO = "regalo";
const CODIGOS = Object.keys(PRECIOS);

/** Qué palabra trae el link, o "" si no trae ninguna. Vale `?codigo=regalo` y `?regalo` a secas. */
export function codigoDe(query) {
  const q = query || {};
  const valor = String(q.codigo ?? q.code ?? "").trim().toLowerCase();
  return CODIGOS.find((c) => valor === c || Object.prototype.hasOwnProperty.call(q, c)) || "";
}

/** ¿Viene con código puesto? */
export function conCodigo(query) {
  return Boolean(codigoDe(query));
}

/** Cuántos dólares cobra este link ahora. `codigo` es la palabra (o true, que es la de hoy). */
export function usdACobrar(codigo, ahora = Date.now()) {
  const primerPago = ofertaVigente(ahora).primerPago;
  const palabra = codigo === true ? CODIGO : String(codigo || "");
  const usd = PRECIOS[palabra];
  if (usd && ahora < FIN_INCENTIVO) return Math.min(usd, primerPago);
  return primerPago;
}
const LISTO = "https://docs.google.com/document/d/16OGpF3zBge4MKWxPW12FGJUdU7XMBmcQ-2zzfVahy2I/edit";
// 14/12: el 1 a 1 se dio de BAJA de Gumroad ("no lo uso mas", Cande 13/12), asi que el link viejo
// (sanchezgcandelaria.gumroad.com/l/trabajo-en-4-semanas) es una pagina muerta: "This product is not
// currently for sale". El respaldo en dolares ahora es PayPal, igual que en diaUno.js, y cobra lo
// mismo que iba a cobrar MercadoPago: con la palabra, los 473 de "Mi lugar de diciembre"; sin la
// palabra, los 773 de lista. Los dos links son de su cuenta Empresas y estan en la tarjeta Links de
// pago del dashboard. El segundo pago de 500 ("Consegui el trabajo") va aparte, cuando consigue.
const PAYPAL_CON_PALABRA = "https://www.paypal.com/ncp/payment/VZHANJEXQNVUW";   // 473,00 USD
const PAYPAL_DE_LISTA = "https://www.paypal.com/ncp/payment/24AG3ZF3Q5ZUN";      // 773,00 USD
// El 26/12/2026 Cande simplifico la oferta a 500 y 500 ("voy a hacerlo mas simple 500 y 500 ya
// fue"): este link cobra 500,00 USD, se llama "Programa 1 a 1" y sirve para los DOS pagos. Lo
// pasa ella a mano. Los 473 y 773 de abajo son lo que sigue cobrando el sitio: todavia no se
// cambio nada de eso, ni aca ni en diaUno.js ni en el dashboard.
const PAYPAL_SEGUNDO_PAGO = "https://www.paypal.com/ncp/payment/S55EYGLR4MYTY"; // 500,00 USD
const enDolaresCon = (codigo) => (codigo ? PAYPAL_CON_PALABRA : PAYPAL_DE_LISTA);
const VENTAS = { token: process.env.TELEGRAM_BOT_VENTAS, chat: process.env.TELEGRAM_CHAT_VENTAS };

async function caida(motivo, detalle, codigo) {
  try {
    await avisar("Alguien quiso pagar el 1 a 1 en pesos y no pudo", {
      "Qué pasó": motivo,
      ...(detalle ? { Detalle: detalle } : {}),
      ...(codigo ? { Código: codigo } : {}),
      "Mientras tanto": codigo
        ? "lo mandé al checkout en dólares con el descuento puesto"
        : "lo mandé al checkout en dólares",
    }, VENTAS);
  } catch (_) {}
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const codigo = codigoDe(req.query);
  const usd = usdACobrar(codigo);
  const dolar = await dolarOficial();
  const precio = enPesos(usd, dolar.valor);
  const aDolares = enDolaresCon(codigo);
  if (dolar.respaldo) await caida(`la cotización del dólar no llegó (${dolar.motivo})`, `cobré ${precio} pesos con el dólar de respaldo`, codigo);
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) {
    console.error("pagar-1a1: falta MP_ACCESS_TOKEN");
    await caida("falta MP_ACCESS_TOKEN en Vercel", null, codigo);
    return res.redirect(302, aDolares);
  }

  try {
    const r = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{
          title: "Conseguí trabajo de dev en 4 semanas",
          description: codigo && usd < ofertaVigente().primerPago
            ? `Acompañamiento 1 a 1 con Cande · primer pago de USD ${usd}, con el incentivo aplicado`
            : `Acompañamiento 1 a 1 con Cande · primer pago de USD ${usd}`,
          quantity: 1,
          currency_id: "ARS",
          unit_price: precio,
        }],
        // Hasta 12 cuotas con tarjeta, financiadas por MercadoPago.
        payment_methods: { installments: CUOTAS },
        notification_url: `${SITIO}/api/mp-webhook`,
        back_urls: { success: LISTO, pending: `${SITIO}/`, failure: `${SITIO}/` },
        auto_return: "approved",
        statement_descriptor: "OPENGATEHUB",
        external_reference: `1a1-pesos-${codigo ? codigo + "-" : ""}${Date.now()}`,
      }),
    });
    const d = await r.json().catch(() => ({}));
    const ir = d.init_point || d.sandbox_init_point;
    if (!r.ok || !ir) {
      console.error("pagar-1a1: MercadoPago contestó", r.status, JSON.stringify(d).slice(0, 300));
      await caida(`MercadoPago contestó ${r.status}`, (d.message || d.error || "sin detalle").toString().slice(0, 200), codigo);
      return res.redirect(302, aDolares);
    }
    if (hayBase()) {
      try { await guardarEvento(codigo ? "mp_checkout_1a1_incentivo" : "mp_checkout_1a1", null); } catch (e) { console.error("pagar-1a1 evento:", e.message); }
    }
    return res.redirect(302, ir);
  } catch (e) {
    console.error("pagar-1a1:", e.message);
    return res.redirect(302, aDolares);
  }
}
