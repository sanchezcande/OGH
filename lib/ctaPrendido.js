// Que ninguna pieza salga con un CTA que no entrega nada (23/12/2026).
//
// El 23/12 Cande vio gente comentando TRABAJO en sus reels sin recibir nada. El camino de TRABAJO
// estaba escrito desde el 03/12 y el de AUMENTO desde el 22/12, pero los dos arrancan apagados a
// propósito (los prende ella, porque le escriben a personas reales) y la llave nunca se guardó en
// dm_config. Resultado: tres semanas de captions diciendo "Comentá TRABAJO", cero respuestas, y
// nadie se enteró. Es la misma falla silenciosa que las tres corridas de outbound en 0.
//
// Esto no frena la publicación: perder el horario cuesta más que un CTA flojo, y la agenda nunca se
// frena por una pieza. Lo que hace es avisarle a Cande el mismo día, por Telegram, que lo que acaba
// de salir pide una palabra que no está prendida.
//
// Funciones puras: sin base y sin red.

/** El texto sin tildes y en minúscula. */
const plano = (s) =>
  String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/**
 * La palabra que el caption le pide comentar ("Comentá AUMENTO y te paso..." → "aumento"), o null si
 * el caption no pide ninguna. Mira solo la primera: es la del CTA, y las que vienen después suelen
 * ser la palabra adentro de una frase.
 */
export function palabraDelCta(caption) {
  const m = String(caption || "").match(/coment[aá]\s+([A-Za-zÁÉÍÓÚÑáéíóúñ]{2,20})\b/i);
  return m ? plano(m[1]) : null;
}

/** Las palabras que contestan sin llave propia: están en el código y no se apagan desde dm_config. */
export const SIN_LLAVE = new Set(["cv", "dev"]);

/** Esta hora está adentro de { desde, hasta } (ISO, cualquiera puede faltar)? Una fecha ilegible no deja pasar nada. */
function dentroDe(rango, t) {
  if (!Number.isFinite(t)) return false;
  if (rango?.desde && !(t >= Date.parse(rango.desde))) return false;
  if (rango?.hasta && !(t < Date.parse(rango.hasta))) return false;
  return true;
}

/**
 * Por qué esta palabra no va a recibir respuesta, o null si sí la va a recibir. `config` es dm_config
 * "comentarios" tal cual está guardado. Devuelve el motivo en castellano, listo para el aviso.
 */
export function porQueNoContesta(palabra, config, ahora = new Date()) {
  if (!palabra) return null;
  const c = config || {};
  if (c.activo !== true) return "el cron de comentarios está apagado (dm_config comentarios, activo)";
  if (SIN_LLAVE.has(palabra)) return null;
  const llave = c[palabra];
  if (!llave) return `no hay llave "${palabra}" en dm_config comentarios: ese comentario pasa por charla y no recibe nada`;
  if (llave.activo !== true) return `la llave "${palabra}" está en false`;
  if (!dentroDe(llave, ahora.getTime())) {
    return `la llave "${palabra}" está prendida pero fuera de su rango (desde ${llave.desde || "-"}, hasta ${llave.hasta || "-"})`;
  }
  return null;
}

/**
 * El aviso que hay que mandarle a Cande por lo que acaba de salir, o null si no hay nada que avisar.
 * `fila` es la de cola_publicaciones (red, item, caption).
 */
export function avisoDelCta(fila, config, ahora = new Date()) {
  const palabra = palabraDelCta(fila?.caption);
  const motivo = porQueNoContesta(palabra, config, ahora);
  if (!motivo) return null;
  return {
    titulo: "Salió una pieza con un CTA que no contesta",
    campos: {
      Pieza: `${fila?.red || "?"} ${fila?.item || "?"}`,
      CTA: `comentá ${palabra.toUpperCase()}`,
      Motivo: motivo,
      "Qué hacer": `prender la llave en dm_config "comentarios": { "${palabra}": { "activo": true, "desde": "<ISO>" } }`,
    },
  };
}
