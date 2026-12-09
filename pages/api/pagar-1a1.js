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
//   /api/pagar-1a1?codigo=regalo        → los 473, hasta el martes 23/12 19:00 ART (los tres lugares de Navidad)
//   /api/pagar-1a1?regalo               → lo mismo, por si lo escribe corto
//   /api/pagar-1a1?codigo=incentivo     → igual que regalo: es el nombre viejo y los links que anden dando vueltas valen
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
// 09/12: Gumroad quedó en 946 con el código REGALO del 50%, que lo deja en 473, limitado a 3 usos y
// vencido el 23/12 a las 14:00 PST (las 19:00 de Argentina). Cande: "subí el precio en gumroad y hacele
// un codigo descuento que sea: REGALO del 50%". Así el 50% que dice el agente por chat es verdad y los
// tres lugares los cuenta Gumroad solo. El código viejo INCENTIVO quedó en 473 de rebaja fija, que
// sobre 946 da el mismo precio: un link viejo no cobra de más.
//
// Si MercadoPago no contesta, va al checkout en dólares de Gumroad: nadie que ya decidió se queda sin
// dónde pagar.
import { guardarEvento, hayBase } from "../../lib/db";
import { avisar } from "../../lib/notificar";
import { ofertaVigente, dolarOficial, enPesos } from "../../lib/diaUno";

const SITIO = "https://www.opengatehub.com";
const CUOTAS = 12;

/**
 * Hasta cuándo cobra 473 el link con el código.
 *
 * 09/12/2026, Cande: en Londres y con la Navidad encima abre TRES lugares a 473 + 500 con el primer
 * sueldo, el precio que escucharon en las llamadas de noviembre. Decidido por ella después de ver que
 * la ventana de fundador (1.000 de entrada) hizo 13 clicks, 2 checkouts y cero pagos, y que las cuatro
 * ventas del 1 a 1 entraron todas con una entrada de 150 a 473. Cierra el martes 23 a las 19:00 ART:
 * cae después del aguinaldo (se paga antes del 18) y antes de Navidad, y a las 19:00 en punto el link
 * vuelve solo al precio de lista, igual que pasó el 3/12, sin que nadie se acuerde de tocar nada.
 *
 * El tope de tres lo lleva Gumroad con su propio inventario ("5 left" el 09/12: lo baja ella a 3).
 */
export const FIN_INCENTIVO = Date.parse("2026-12-23T19:00:00-03:00");
const USD_INCENTIVO = 473;

/** Cuántos dólares cobra este link ahora, con o sin el código. */
export function usdACobrar(codigo, ahora = Date.now()) {
  const primerPago = ofertaVigente(ahora).primerPago;
  if (codigo && ahora < FIN_INCENTIVO) return Math.min(USD_INCENTIVO, primerPago);
  return primerPago;
}

/** El único código que existe hoy. Se escribe igual que el de Gumroad para no tener dos palabras. */
export const CODIGO = "regalo";
// El mismo nombre que el código de Gumroad, para que ella no tenga que acordarse de dos palabras.
// "incentivo" es como se llamaba hasta el 9/12 y sigue valiendo: hay links viejos dando vueltas
// (Lucas Alonso y Gustavo Benítez tienen el suyo) y ninguno tiene que cobrar de más.
const CODIGOS = [CODIGO, "incentivo"];

/** ¿Viene con el código puesto? Vale `?codigo=incentivo` y también `?incentivo` a secas. */
export function conCodigo(query) {
  const q = query || {};
  const valor = String(q.codigo ?? q.code ?? "").trim().toLowerCase();
  return CODIGOS.some((c) => valor === c || Object.prototype.hasOwnProperty.call(q, c));
}
const LISTO = "https://docs.google.com/document/d/16OGpF3zBge4MKWxPW12FGJUdU7XMBmcQ-2zzfVahy2I/edit";
const DOLARES = "https://sanchezgcandelaria.gumroad.com/l/trabajo-en-4-semanas";
// El mismo producto con el código aplicado: el que vino con descuento no cae en el precio de lista.
const DOLARES_INCENTIVO = `${DOLARES}/${CODIGO}`;
const VENTAS = { token: process.env.TELEGRAM_BOT_VENTAS, chat: process.env.TELEGRAM_CHAT_VENTAS };

async function caida(motivo, detalle, codigo) {
  try {
    await avisar("Alguien quiso pagar el 1 a 1 en pesos y no pudo", {
      "Qué pasó": motivo,
      ...(detalle ? { Detalle: detalle } : {}),
      ...(codigo ? { Código: CODIGO } : {}),
      "Mientras tanto": codigo
        ? "lo mandé al checkout en dólares con el descuento puesto"
        : "lo mandé al checkout en dólares",
    }, VENTAS);
  } catch (_) {}
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const codigo = conCodigo(req.query);
  const usd = usdACobrar(codigo);
  const dolar = await dolarOficial();
  const precio = enPesos(usd, dolar.valor);
  const aDolares = codigo ? DOLARES_INCENTIVO : DOLARES;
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
          description: codigo && usd === USD_INCENTIVO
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
        external_reference: `1a1-pesos-${codigo ? CODIGO + "-" : ""}${Date.now()}`,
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
