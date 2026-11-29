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
// 30/11/2026: el producto pasó a 773 USD en Gumroad y se creó ahí el código INCENTIVO, 300 USD menos.
// Este link hace lo mismo en pesos, con la MISMA palabra, para que ella diga una sola en la llamada:
//   /api/pagar-1a1                      → precio de lista (los 773 al dólar oficial)
//   /api/pagar-1a1?codigo=incentivo     → con el descuento (los 473, que es lo que venía cobrando)
//   /api/pagar-1a1?incentivo            → lo mismo, por si lo escribe corto
// MercadoPago no tiene códigos de descuento como Gumroad: acá el precio lo pone este endpoint, así
// que el "código" es la palabra en el link. Si MercadoPago se cae, el que venía con el código cae en
// el checkout de Gumroad CON el descuento puesto, no en el de 773.
//
// Config en Vercel:
//   MP_ACCESS_TOKEN               → el mismo de pagar-pesos
//   MP_PRECIO_1A1_LISTA_ARS       → el precio de lista en pesos (por defecto 1236800, los USD 773)
//   MP_PRECIO_1A1_INCENTIVO_ARS   → el precio con INCENTIVO (por defecto 756800, los USD 473)
// Los dos salen del dolar oficial a 1.600 (30/11/2026: 1.575 compra / 1.625 venta). La diferencia
// entre uno y otro son los 300 USD del codigo, 480.000 pesos. Cuando el dolar se mueva hay que
// tocar los dos juntos, o el descuento deja de ser de 300.
// Nombres nuevos a propósito: el viejo MP_PRECIO_1A1_ARS quedó con los 720000 cargados y, si se
// siguiera leyendo, el precio de lista habría seguido saliendo con el descuento puesto para todos.
//
// Si MercadoPago no contesta, va al checkout en dólares de Gumroad: nadie que ya decidió se queda sin
// dónde pagar.
import { guardarEvento, hayBase } from "../../lib/db";
import { avisar } from "../../lib/notificar";

const SITIO = "https://www.opengatehub.com";
const PRECIO = Number(process.env.MP_PRECIO_1A1_LISTA_ARS || 1236800);
const PRECIO_INCENTIVO = Number(process.env.MP_PRECIO_1A1_INCENTIVO_ARS || 756800);
const CUOTAS = 12;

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
  const precio = codigo ? PRECIO_INCENTIVO : PRECIO;
  const aDolares = codigo ? DOLARES_INCENTIVO : DOLARES;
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
          description: codigo
            ? "Acompañamiento 1 a 1 con Cande · precio con el incentivo aplicado"
            : "Acompañamiento 1 a 1 con Cande",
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
