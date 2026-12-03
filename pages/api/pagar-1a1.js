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
//   /api/pagar-1a1?codigo=incentivo     → los 473 de antes, SOLO hasta el viernes 5/12 19:00 ART
//   /api/pagar-1a1?incentivo            → lo mismo, por si lo escribe corto
//
// El código sigue vivo unos días a propósito: el 2/12 a la noche ella dijo ese número en dos llamadas
// (Sergio dijo que contestaba el viernes, Lucas se quedó con este link y llegó tres veces al
// checkout). Palabra dada es palabra dada, pero no queda abierto para siempre: pasado el viernes
// 19:00 ART el link con el código cobra el precio de lista, sin que nadie se acuerde de tocar nada.
//
// El precio en pesos sale del dólar oficial del momento, nunca de un número cargado antes: el 30/11
// un precio fijo había quedado con el dólar viejo y lo vio ella. MercadoPago no tiene códigos de
// descuento como Gumroad: acá el precio lo pone este endpoint y el "código" es la palabra en el link.
//
// Config en Vercel: MP_ACCESS_TOKEN, el mismo de pagar-pesos. Ya no hay precios cargados a mano
// (MP_PRECIO_1A1_LISTA_ARS y MP_PRECIO_1A1_INCENTIVO_ARS quedaron sin uso y se pueden borrar).
//
// FALTA Y LO HACE ELLA: Gumroad sigue en 773 con el código INCENTIVO. Es el camino en dólares y el
// respaldo de acá, así que mientras no lo cambie conviven los dos precios para el que paga en USD.
//
// Si MercadoPago no contesta, va al checkout en dólares de Gumroad: nadie que ya decidió se queda sin
// dónde pagar.
import { guardarEvento, hayBase } from "../../lib/db";
import { avisar } from "../../lib/notificar";
import { ofertaVigente, dolarOficial, enPesos } from "../../lib/diaUno";

const SITIO = "https://www.opengatehub.com";
const CUOTAS = 12;

/** Los 473 USD que ella dijo en las llamadas del 2/12 valen hasta el viernes 5/12 a las 19:00 ART. */
export const FIN_INCENTIVO = Date.parse("2026-12-05T19:00:00-03:00");
const USD_INCENTIVO = 473;

/** Cuántos dólares cobra este link ahora, con o sin el código. */
export function usdACobrar(codigo, ahora = Date.now()) {
  const primerPago = ofertaVigente(ahora).primerPago;
  if (codigo && ahora < FIN_INCENTIVO) return Math.min(USD_INCENTIVO, primerPago);
  return primerPago;
}

/** El único código que existe hoy. Se escribe igual que el de Gumroad para no tener dos palabras. */
export const CODIGO = "incentivo";

/** ¿Viene con el código puesto? Vale `?codigo=incentivo` y también `?incentivo` a secas. */
export function conCodigo(query) {
  const q = query || {};
  const valor = String(q.codigo ?? q.code ?? "").trim().toLowerCase();
  return valor === CODIGO || Object.prototype.hasOwnProperty.call(q, CODIGO);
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
