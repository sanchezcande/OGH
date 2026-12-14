// La palabra clave de una historia: alguien contesta "TRABAJO" y le llega la agenda para una llamada.
//
// 29/10. Antes esto lo hacía ManyChat, que cobra por contacto: una historia que funciona le mete
// cientos de contactos pagos a la cuenta. Acá no hay tope, y además la respuesta es fija, así que
// no depende de que el modelo se acuerde de la oferta (que no la conoce: su guion no se tocó).
//
// Es a propósito más estricta que ManyChat: palabra sola, nada más. "CV por DM (contiene CV)" se
// metía en charlas reales cuando alguien escribía "mandé muchos cv" y hubo que apagarlo (08/10).
// Acá la regla es la misma que quedó para DEV y CV: el mensaje ES la palabra, y listo.
//
// 31/10: lo que sale es la AGENDA y ya no el doc. Hooman escuchó la charla de la noche anterior
// (16 personas recibieron el doc y no contestó ninguna) y lo dijo así: "forget about the doc for
// now... promote it on your socials direct to the calendar". El doc entrega información y la
// charla se muere ahí; la agenda la termina de contar ella en la llamada, que es donde cierra.
// El link de pago tampoco va: sirve solo para pagar, y si tiene info al lado aparecen preguntas en
// vez de compras (Hooman, 28/10).

import { TEXTO_CV } from "./comentarios";
import { LINK_LLAMADA } from "../ofertaWhatsapp";

/** El texto sin tildes, sin mayúsculas, sin signos y con los espacios juntados. */
const plano = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Las palabras que disparan una respuesta fija, con lo que contestan.
 *
 * `pasa` dice si después de contestar la charla se le pasa a Cande. Hoy ninguna la pasa.
 *
 * Con TRABAJO la pasaba, por pedido del 30/10 ("sacalos del agente y mandámelos a mí"): el que
 * levanta la mano por una oferta de 473 lo atendía ella. 05/11: no lo atendía. De las 124 charlas
 * que se le pasaron en 30 días, 116 (el 94%) no recibieron ninguna respuesta, y en 3 escribió ella.
 * Cande, 05/11: "si me pasás 124 charlas ni las leo, si me pasás solo las urgentes sí, estas cosas
 * podrías seguir vos". Así que la sigue el agente, que el paso 10 de su prompt ya sabe llevar el 1 a
 * 1 entero (quién es, cuánto sale, la garantía, el quiero) y que nunca manda el link de pago: el 1 a
 * 1 se cierra en la llamada con ella. Lo urgente se le sigue pasando por donde se le pasó siempre,
 * los frenos de lib/dm/frenos.js: alguien que contrata, crisis, enojo, pagos, otro idioma o que pida
 * hablar con ella. Con CV tampoco pasa: la lista es un link que se sirve solo.
 */
export const PALABRAS = {
  trabajo: {
    nombre: "trabajo",
    pasa: false,
    // El que escribe la palabra ACABA de leer la historia, que ya dice "busco 5 devs para
    // ayudarlos 1 a 1 a que consigan trabajo en este mes" y "vas a ser vos o alguien más?".
    // Repetírselo acá es hacerle leer dos veces lo mismo (Cande, 30/10). Así que el DM entrega
    // lo que la historia prometió ("te cuento cómo") y cierra pidiendo un veredicto.
    // El cierre es una pregunta SIEMPRE, y pide el lugar y no una opinión: "qué te parece" te lo
    // contesta cualquiera que no va a comprar. Es la falla número uno de sus 26 llamadas.
    // 02/11: Cande dictó el cierre palabra por palabra y apretaba con el cupo ("Voy a tomar 5 este
    // mes y ya quedan 2 no másss"). No se le corrigen las letras estiradas ni los emojis, que es
    // como escribe ella, y el primer mensaje quedó intacto.
    //
    // 05/11: el análisis de 913 charlas mide qué porcentaje vuelve a escribir según cuál fue la
    // última cosa que le mandamos. Cerrar con el cupo ("Te guardo un lugar o se lo queda otro? Son 5
    // no más!") contesta el 14%; cerrar con el link del doc, el 13%; preguntarle por su problema
    // ("querés que te cuente cómo te podría ayudar con eso?"), el 92%. El cupo y el link le piden
    // DECIDIR solo, y al que todavía no está convencido le sale más barato el silencio; la pregunta
    // le pide seguir hablando, y mientras habla se vende. Cande, 05/11: "cambiémoslo ya a ese
    // diálogo". El dato del cupo no se pierde: lo dice ella en la llamada, cuando ya le está hablando.
    //
    // 09/12: los tres lugares de Navidad. Cande, desde Londres: "poné que el regalo es que lo cobro
    // al precio inicial, que subí el precio un tiempo pero que tengo una rebaja del 50% por Navidad".
    // El monto sigue sin salir por chat (lo dice ella en la llamada, regla del 14/11): lo que sale es
    // que hay tres lugares, que el regalo es el precio al 50% y que cierra el martes 23. Cande, 09/12:
    // "no digas con el que arranqué, decí al 50% ya está, no tienen que saber". Nada de precios viejos, y
    // tampoco se explica qué es el regalo ("muy textual"). El cierre lo escribió ella: "vemos si calificás",
    // que da vuelta quién le vende a quién y además es verdad, el 1 a 1 no es para el que no le puede poner
    // horas (DATOS "El 1 a 1"). Va con carita o por escrito suena dura. La pregunta del
    // final no se toca: es lo que hace que el 92% vuelva a escribir, contra el 14% del cupo solo.
    // No se repite lo que ya dijo la historia (tres devs, cuatro semanas, arrancar ahora y no en enero):
    // "ya saben si leyeron la historia, sacala" (Cande, 09/12), que es la misma regla del 30/10.
    // Pasado el martes 23 a las 19:00 ART esto vuelve al texto de antes (el de la agenda sola).
    textos: [
      `Buenaaas 🙂  gracias por escribir! Por Navidad, a los tres que entren antes del martes 23 les hago el 50%. Agendá una llamada de 15 min y vemos si calificás :)\n\n${LINK_LLAMADA}`,
      "Contame, hace cuánto que estás buscando?",
    ],
  },
  // 14/12: AUMENTO, la palabra del lanzamiento de LinkedIn (los 5 posts de los 10 checks de la
  // entrevista, li-post 156 a 160). Cande eligió la palabra ("no diría eso, diría más un, comentá:
  // aumento") y qué le llega: "La agenda /15min". Es la misma entrega que TRABAJO, porque es el mismo
  // programa; lo que cambia es de dónde viene, que es el dev que YA trabaja y quiere cobrar más
  // (project-target-senior-que-sube), así que la pregunta del cierre pregunta por eso y no por la
  // búsqueda. El monto no sale por chat (regla del 14/11) y acá tampoco va el 50% de Navidad que sí
  // lleva TRABAJO: si lo quiere, se agrega al primer mensaje.
  //
  // La pregunta del final no es decorativa: de 913 charlas, cerrar pidiendo que decida contesta el 14%
  // y cerrar preguntándole por su problema contesta el 92% (05/11, ver el comentario de TRABAJO).
  //
  // OJO: esto cubre al que ESCRIBE "aumento" por DM. El comentario de Instagram va por otro camino
  // (lib/dm/comentarios.js, tipoDelComentario) y ahí AUMENTO todavía no existe; en LinkedIn los
  // comentarios no los contesta ningún automático.
  aumento: {
    nombre: "aumento",
    pasa: false,
    textos: [
      `Buenaaas 🙂  gracias por escribir! Agendá una llamada de 15 min conmigo y vemos si calificás :)\n\n${LINK_LLAMADA}`,
      "Contame, hace cuánto que no te suben el sueldo?",
    ],
  },
  // 31/10: lo que hacía la automatización "CV por DM (match exacto)" de ManyChat, que desde que la
  // cuenta tiene el tope de contactos en 2.500 no le contesta a nadie nuevo. El texto es el mismo
  // que ya sale por los comentarios (lib/dm/comentarios.js, TEXTO_CV): una sola redacción para la
  // misma promesa, la pida por comentario o por DM.
  cv: {
    nombre: "cv",
    pasa: false,
    textos: [TEXTO_CV],
  },
  // 03/11, Cande: "decir que si es de Cuba me escriba CUBA por privado y les doy acceso gratis ... así ayudo un poco y
  // armo buena visibilidad en Cuba". Desde Cuba no se puede pagar afuera (ni Gumroad ni MercadoPago), así que el
  // programa de 27 va regalado. Cada uno recibe su propio código de 100% y de un solo uso (lib/gumroadCodigos.js, el
  // mismo camino que el pago en pesos), con su link ya puesto: así queda quién lo pidió y el código no se comparte.
  // El texto no vive acá sino en el ajuste mensaje_cuba, que carga Cande: sin él, CUBA no dispara nada y lo atiende el
  // agente como siempre. No pasa a Cande (serían cientos de charlas en su bandeja), y al que lo recibió el agente no le
  // vende nada después: ni el programa ni el 1 a 1 (lib/dm/agente.js y el freno `regalo` de lib/dm/frenos.js).
  cuba: {
    nombre: "cuba",
    pasa: false,
    regalo: true,
    textos: [],
  },
};

/**
 * Los mensajes de un regalo: el texto del ajuste (mensaje_cuba) partido en un mensaje por párrafo, con el link de la
 * persona donde dice {link}. Vacío si el texto no tiene dónde poner el link: sin link no hay regalo.
 */
export function textosDelRegalo(mensaje, link) {
  const t = String(mensaje || "").trim();
  if (!t.includes("{link}") || !link) return [];
  return t.split(/\n\s*\n/).map((m) => m.trim().replaceAll("{link}", link)).filter(Boolean);
}

/**
 * Si el mensaje ES una palabra clave, devuelve su respuesta. Si no, null.
 *
 * Tiene que ser la palabra sola: "trabajo" sí, "busco trabajo" no, "TRABAJO!" sí (el signo no
 * cuenta). `regalos`: si las palabras que regalan el programa (CUBA) están prendidas. `conRegalo`: si este contacto
 * ya recibió el regalo. Alguien que escribe una frase con la palabra adentro está hablando, no pidiendo el link,
 * y ese mensaje lo sigue atendiendo el agente como siempre.
 */
export function palabraClaveDe(texto, { regalos = false, conRegalo = false } = {}) {
  const p = plano(texto);
  if (!p || p.includes(" ")) return null;
  const clave = Object.hasOwn(PALABRAS, p) ? PALABRAS[p] : null;
  // Un regalo (CUBA) solo con su texto cargado en los ajustes: sin él, el mensaje lo atiende el agente como siempre.
  if (clave?.regalo && !regalos) return null;
  // Al que ya tiene el regalo, las otras palabras no le contestan con su texto fijo (TRABAJO le mandaría la agenda del
  // 1 a 1): las atiende el agente, que sabe que lo tiene regalado y tiene el freno para no venderle.
  if (clave && !clave.regalo && conRegalo) return null;
  return clave;
}
