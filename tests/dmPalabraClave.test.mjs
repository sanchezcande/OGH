// La palabra clave de una historia (lib/dm/palabraClave.js).
//
// Lo que no puede fallar: que se dispare con la palabra sola y NUNCA en medio de una charla. El
// automático viejo de ManyChat era "contiene CV" y saltaba cuando alguien escribía "mandé muchos
// cv", también en una charla personal con una amiga. Hubo que apagarlo (08/10).
import "./dobles/preparar.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";

import { readFileSync } from "node:fs";

const { palabraClaveDe, PALABRAS } = await import("../lib/dm/palabraClave.js");

test("la palabra sola dispara", () => {
  for (const t of ["TRABAJO", "trabajo", "Trabajo", "  trabajo  ", "trabajo!", "TRABAJO.", "trabajó"]) {
    assert.equal(palabraClaveDe(t)?.nombre, "trabajo", `tendría que disparar con ${JSON.stringify(t)}`);
  }
});

test("adentro de una frase NO dispara", () => {
  const frases = [
    "busco trabajo",
    "hola, estoy buscando trabajo hace meses",
    "trabajo en una fintech",
    "gracias por el trabajo que haces",
    "me quedé sin trabajo",
    "trabajo remoto",
  ];
  for (const f of frases) assert.equal(palabraClaveDe(f), null, `no tendría que disparar con ${JSON.stringify(f)}`);
});

test("otras palabras no disparan", () => {
  // "dev" era de ManyChat y apuntaba a founders: no se portó (0 ejecuciones desde el 02/10 y la
  // oferta de esa automatización ya no es la de ahora).
  for (const t of ["dev", "hola", "", null, undefined, "   "]) assert.equal(palabraClaveDe(t), null);
});

test("CV manda la lista y NO le pasa la charla a Cande", () => {
  const cv = palabraClaveDe("CV");
  assert.ok(cv, "CV sola tiene que disparar: es lo que hacía ManyChat y ya no contesta");
  assert.equal(cv.pasa, false, "la lista es un link que se sirve solo: la charla sigue con el agente");
  assert.equal(cv.textos.length, 1);
  assert.match(cv.textos[0], /opengatehub\.com\/devs/);
  assert.equal(palabraClaveDe("cv"), cv, "en minúscula es la misma");
  assert.equal(palabraClaveDe("mandé muchos cv y nada"), null, "adentro de una frase no");
});

test("CV dice lo mismo por DM que por comentario", async () => {
  const { TEXTO_CV } = await import("../lib/dm/comentarios.js");
  assert.equal(palabraClaveDe("cv").textos[0], TEXTO_CV, "una sola redacción para la misma promesa");
});

test("ninguna palabra clave le pasa la charla a Cande", () => {
  // TRABAJO la pasaba desde el 30/10 ("sacalos del agente y mandámelos a mí"). El 05/11 se midió que
  // no se atendía: de 124 charlas pasadas en 30 días, 116 no recibieron ninguna respuesta. Cande:
  // "si me pasás 124 charlas ni las leo, si me pasás solo las urgentes sí, estas cosas podrías
  // seguir vos". Lo urgente sigue pasando por los frenos, que es lo único que le llega.
  assert.equal(palabraClaveDe("TRABAJO").pasa, false);
  for (const p of Object.values(PALABRAS)) assert.ok(!p.pasa, p.nombre);
});

test("lo que contesta lleva la agenda, y ni el doc ni el link de pago", () => {
  const todo = PALABRAS.trabajo.textos.join(" ");
  assert.match(todo, /opengatehub\.com\/15min/, "el que va es el link de agendar");
  assert.ok(!/docs\.google\.com/.test(todo), "el doc muere en la charla (Hooman, 31/10): va a la llamada");
  assert.ok(!/gumroad|pagar-pesos/.test(todo), "el link de pago sirve solo para pagar (Hooman, 28/10)");
});

test("el link va limpio, sin parámetros", () => {
  const todo = PALABRAS.trabajo.textos.join(" ");
  // Un link con ?utm= o ?de= le da desconfianza al dev, y a Cande ya la acusaron de estafa esta
  // semana. La cuenta de clicks pasa del lado del servidor, en pages/15min.js.
  assert.ok(!/opengatehub\.com\/15min\?/.test(todo), "el link que ve el dev no lleva parámetros");
});

test("no repite lo que ya dice la historia", () => {
  const todo = PALABRAS.trabajo.textos.join(" ");
  assert.ok(!/buscando 5 devs/i.test(todo), "eso ya lo leyó en la historia, no se lo repetimos");
  assert.ok(!/vas a ser vos o alguien/i.test(todo), "la pregunta de la historia tampoco se repite");
  assert.match(todo, /agend/i, "entrega lo que la historia prometió: dónde sigue la charla");
});

test("la página de la agenda cuenta el click y termina en el calendario", () => {
  const src = readFileSync(new URL("../pages/15min.js", import.meta.url), "utf8");
  assert.match(src, /guardarEvento\(/, "sin esto Cande no sabe cuánta gente abre el calendario");
  assert.match(src, /catch/, "medir nunca puede romper el click");
  // Desde el 15/12/2026 la página ya no redirige sola: pregunta las tres de la calificación y
  // recién después muestra la agenda (lib/calificacion.js). Y desde el 16/12 el calendario de Google
  // está EMBEBIDO acá mismo, no es un salto a otra página: "se puede poner el calendario de google
  // embebido en mi pagina del form?" (Cande). Lo que no cambió es que TERMINA en el calendario.
  assert.match(src, /calendar\.app\.google/, "el link de Google tiene que seguir estando de salida");
  assert.match(src, /appointments\/schedules\//, "y el calendario embebido, que es lo que ve la persona");
  assert.match(src, /gv=true/, "sin gv=true Google no deja embeberlo");
  assert.match(src, /<Marco src=\{embebida\}/, "el iframe del calendario aparece al contestar");
  assert.match(src, /setReservando\(true\)/, "contestar prende el calendario en la misma página");
  // Y nadie queda afuera por contestar mal: la página no mira el semáforo para dejarlo pasar.
  assert.ok(!/semaforo/i.test(src), "el filtro no es un portón: el rojo reserva igual");
});

test("el último mensaje le pregunta por él y no por el lugar", () => {
  const ultimo = PALABRAS.trabajo.textos[PALABRAS.trabajo.textos.length - 1].trim();
  // El 30/10 el cierre era "Te guardo un lugar o se lo queda otro? Son 5 no más!". El 02/11 Cande lo
  // reescribió para que apretara con el cupo sin preguntar. El 05/11 se midieron 913 charlas por la
  // última cosa que les mandamos: el cupo trae el 14% de respuestas, el link del doc el 13%, y
  // preguntarle por su problema el 92%. El cupo le pide decidir solo y el silencio le sale más
  // barato; la pregunta le pide seguir hablando. Decisión de Cande el 05/11 ("cambiémoslo ya a ese
  // diálogo") y queda escrito acá para que no se "arregle" sola más adelante.
  assert.ok(ultimo.endsWith("?"), "el cierre es una pregunta");
  assert.ok(!/\b5\b|quedan|lugar|cupo/i.test(ultimo), "el cupo se cuenta en la llamada, no acá");
  // Y sigue sin pedir una opinión: con "qué te parece" contesta cualquiera que no va a comprar, y es
  // la falla número uno de sus 26 llamadas. Lo que se pide son datos de su búsqueda.
  assert.ok(!/qué te parece|te gustaría saber/i.test(ultimo), "eso pide una opinión, no datos");
});

// Cómo habla ella en primera persona. Es una lista y no una regla general a propósito: cada vez que
// ella reescribe el texto aparece una forma nueva, y lo que no puede pasar es que el test la rechace.
// 14/12/2026: estuvo en rojo desde el 09/12, cuando ella metió los tres lugares de Navidad y el texto
// pasó de "Agendá una llamada de 15 min conmigo" a "les hago el 50%... vemos si calificás". Sigue
// siendo ella hablando, lo que estaba corto era el regex, que solo conocía "conmigo", "voy a" y "yo".
const PRIMERA_PERSONA = /\bconmigo\b|\bvoy a\b|\byo\b|\bhago\b|\bte (cuento|espero|dejo|paso|escribo)\b/i;

test("habla ella, no una empresa", () => {
  const todo = PALABRAS.trabajo.textos.join(" ");
  // "nosotros" y "trabajamos" la convierten en una agencia, y el que contesta la historia la busca a
  // ella (Hooman, 28/10: "Trabajamos" y "seguimos" se leen como "we"). "Seguimos" salió de la lista el
  // 02/11: su texto decía "te cuento cómo seguimoss", que es ella hablándole al dev.
  assert.ok(!/\bnosotros\b|trabajamos/i.test(todo), todo);
  assert.match(todo, PRIMERA_PERSONA, "tiene que hablar ella");
});

// Lo mismo para AUMENTO: lo que entrega es la agenda de ella, no la de una agencia.
test("AUMENTO también habla ella", () => {
  const todo = PALABRAS.aumento.textos.join(" ");
  assert.ok(!/\bnosotros\b|trabajamos/i.test(todo), todo);
  assert.match(todo, PRIMERA_PERSONA, "tiene que hablar ella");
});

test("sin signos de apertura", () => {
  for (const t of PALABRAS.trabajo.textos) assert.ok(!/[¿¡]/.test(t), t);
});

test("sin guion largo", () => {
  for (const t of PALABRAS.trabajo.textos) assert.ok(!t.includes("—"), t);
});

// Pedido de Cande, 30/10: "sacalos del agente y mandámelos a mí". El que contesta la palabra recibe
// los dos mensajes y la charla pasa a ella, en código y no en el guion: el que levanta la mano por
// una oferta de 473 lo atiende ella.

test("después de la palabra clave sigue el agente, y solo pasa lo que quedó sin contestar", () => {
  const src = readFileSync(new URL("../lib/dm/agente.js", import.meta.url), "utf8");
  const i = src.indexOf("const clave = !evento");
  assert.ok(i > 0, "no encontré el corte de la palabra clave en agente.js");
  const bloque = src.slice(i, i + 4600);
  // El pase por `clave.pasa` sigue en el código (hoy ninguna palabra lo prende) y lo mira el test de
  // arriba. Lo que tiene que seguir pasando acá es el otro caso: el lead escribió más cosas
  // mientras esperaba que Cande aceptara la solicitud, y eso no se lo contestó nadie.
  assert.match(bloque, /claveEsperando && turno\.mensajes_del_lead/,
    "lo que escribió mientras esperaba la solicitud no lo contesta nadie: eso sí se le pasa");
  assert.match(bloque, /palabra clave/, "y el motivo tiene que decir por qué se la pasa");
});

test("el aviso del tope de altas sale una vez por día, no una por alta", () => {
  const src = readFileSync(new URL("../lib/dm/agente.js", import.meta.url), "utf8");
  assert.match(src, /tocaAvisarDelTope/, "sin la guarda, el aviso sale en cada alta");
  assert.match(src, /AVISO_TOPE_CADA_MS = 86400000/);
  // La guarda va PEGADA a la condición del aviso: si se escribe aparte, igual sale.
  assert.match(src, /van \+ 1 >= aj\.altas_por_dia && \(await tocaAvisarDelTope\(\)\)/);
});

/* ---------- CUBA (03/11): el programa regalado a los devs de Cuba ---------- */

test("CUBA solo dispara con el regalo prendido, y como palabra sola", () => {
  assert.equal(palabraClaveDe("CUBA"), null, "sin el texto cargado lo atiende el agente");
  for (const t of ["CUBA", "cuba", "Cuba!", " CUBA 🇨🇺 "]) {
    const c = palabraClaveDe(t, { regalos: true });
    assert.equal(c?.nombre, "cuba", t);
    assert.equal(c.pasa, false, "no le llena la bandeja a Cande");
    assert.equal(c.regalo, true);
  }
  for (const f of ["soy de cuba", "cuba gracias", "hola desde cuba"]) assert.equal(palabraClaveDe(f, { regalos: true }), null, f);
  assert.equal(palabraClaveDe("trabajo", { regalos: true })?.nombre, "trabajo", "las demás siguen igual");
  assert.equal(palabraClaveDe("constructor"), null, "una propiedad de los objetos no es una palabra clave");
});

test("el regalo: un mensaje por párrafo, con el link donde dice {link}; sin {link} no hay regalo", async () => {
  const { textosDelRegalo } = await import("../lib/dm/palabraClave.js");
  assert.deepEqual(textosDelRegalo("Uno de prueba\n\nDos: {link}", "https://x.test/CUBA1"), ["Uno de prueba", "Dos: https://x.test/CUBA1"]);
  assert.deepEqual(textosDelRegalo("Sin link de prueba", "https://x.test/CUBA1"), []);
  assert.deepEqual(textosDelRegalo("Con {link}", ""), []);
});

test("el código de Cuba: uno por charla, con el id entero, y se reconoce", async () => {
  const { codigoDeCuba, esCodigoDeCuba, esCodigoDePesos } = await import("../lib/compras.js");
  assert.equal(codigoDeCuba("17841400000000001"), "CUBA17841400000000001");
  assert.equal(codigoDeCuba(77), "CUBA77");
  assert.ok(esCodigoDeCuba("cuba77") && esCodigoDeCuba("CUBA77"));
  assert.ok(!esCodigoDeCuba("PESOS77") && !esCodigoDePesos("CUBA77") && !esCodigoDeCuba("cuba"));
});

test("el texto de CUBA se carga solo con {link} (o vacío, que lo apaga)", async () => {
  const { validarAjustes, ajustesDesde } = await import("../lib/dm/base.js");
  assert.equal(ajustesDesde({}).mensaje_cuba, "", "apagado de fábrica");
  assert.equal(validarAjustes({ mensaje_cuba: "Texto de prueba {link}" }).ok, true);
  assert.equal(validarAjustes({ mensaje_cuba: "" }).ok, true);
  assert.equal(validarAjustes({ mensaje_cuba: "Texto de prueba sin link" }).ok, false);
  assert.equal(validarAjustes({ mensaje_cuba: "x".repeat(900) + "{link}" }).ok, false);
});

test("al que tiene el regalo de CUBA no le sale nada que venda: ni la llamada, ni el 1 a 1, ni cuánto sale, ni un link de pago", async () => {
  const { revisar, MOTIVO_REGALO } = await import("../lib/dm/frenos.js");
  const salida = (mensajes) => ({
    accion: "responder", mensajes, aviso_para_cande: "", seguimiento_en_horas: null, motivo: "",
    estado: { quien: "dev", busca: "si", dolor: "", etapa: "seguimiento", link_formulario_enviado: false, precio_dicho: false },
  });
  const op = { textosDelLead: ["de prueba"], linkDePago: "get.opengatehub.com/l/de-prueba", regalo: true };
  for (const m of [
    ["Te cuento todo en una llamada de 15 minutos, agendá acá:\nwww.opengatehub.com/15min"],
    ["Estoy buscando 5 devs para acompañarlos 1 a 1 este mes"],
    ["Por ahora está en 27 dólares porque recién lo estoy lanzando"],
    ["Te dejo el link\nget.opengatehub.com/l/de-prueba"],
  ]) assert.deepEqual(revisar(salida(m), op), { ok: false, motivo: MOTIVO_REGALO }, m.join(" / "));
  assert.deepEqual(revisar(salida(["Daleee, cualquier duda del módulo me escribís :)"]), op), { ok: true });
  assert.deepEqual(revisar(salida(["Te cuento todo en una llamada de 15 minutos, agendá acá:\nwww.opengatehub.com/15min"]), { ...op, regalo: false }), { ok: true },
    "sin el regalo, la llamada sigue saliendo como siempre");
});

test("al que ya tiene el regalo solo le contesta CUBA: las otras palabras van al agente", () => {
  assert.equal(palabraClaveDe("TRABAJO", { regalos: true, conRegalo: true }), null);
  assert.equal(palabraClaveDe("CV", { regalos: true, conRegalo: true }), null);
  assert.equal(palabraClaveDe("CUBA", { regalos: true, conRegalo: true })?.nombre, "cuba");
});

test("el regalo de CUBA no se borra con las charlas viejas: es lo que dice que ya tiene el programa", () => {
  const src = readFileSync(new URL("../lib/dm/base.js", import.meta.url), "utf8");
  const i = src.indexOf("export async function borrarViejas");
  assert.ok(i > 0);
  assert.match(src.slice(i, i + 1200), /NOT \(accion = 'palabra_clave' AND motivo = 'palabra clave: cuba'\)/);
});

test("crear el código de 100% sirve dos veces con el mismo nombre: si ya existe, devuelve ese", async () => {
  const { crearCodigo100 } = await import("../lib/gumroadCodigos.js");
  const antes = { fetch: globalThis.fetch, token: process.env.GUMROAD_ACCESS_TOKEN };
  const pedidos = [];
  process.env.GUMROAD_ACCESS_TOKEN = "token-de-prueba";
  globalThis.fetch = async (url, op = {}) => {
    pedidos.push(`${op.method || "GET"} ${String(url).split("?")[0]}`);
    const json = (d, status = 200) => ({ ok: status < 400, status, json: async () => d });
    if (/\/v2\/products$/.test(String(url).split("?")[0])) return json({ products: [{ id: "p1", custom_permalink: "acelerador-de-carrera" }] });
    if (op.method === "POST") return json({ success: false, message: "ya existe" }, 422);
    return json({ offer_codes: [{ name: "CUBA77" }] });
  };
  try {
    assert.equal(await crearCodigo100("CUBA77"), "CUBA77");
    assert.equal(await crearCodigo100("CUBA88"), null, "si no existe y no se pudo crear, no hay código");
    assert.ok(pedidos.some((p) => p.startsWith("GET") && p.endsWith("/offer_codes")), pedidos.join(" | "));
  } finally {
    globalThis.fetch = antes.fetch;
    if (antes.token === undefined) delete process.env.GUMROAD_ACCESS_TOKEN; else process.env.GUMROAD_ACCESS_TOKEN = antes.token;
  }
});


// AUMENTO, 14/12/2026: la palabra del lanzamiento de LinkedIn (los 4 primeros posts de los 10 checks
// cierran con "Comentá AUMENTO y te escribo"). Cande eligió qué le llega: "La agenda /15min".
test("AUMENTO manda la agenda, como palabra sola y sin decir el precio", () => {
  for (const t of ["AUMENTO", "aumento", "Aumento", "  aumento  ", "aumento!"]) {
    assert.equal(palabraClaveDe(t)?.nombre, "aumento", `tendría que disparar con ${JSON.stringify(t)}`);
  }
  for (const f of ["quiero un aumento", "me dieron un aumento el año pasado", "aumento de sueldo"]) {
    assert.equal(palabraClaveDe(f), null, `no tendría que disparar con ${JSON.stringify(f)}`);
  }
  const textos = PALABRAS.aumento.textos;
  // Lo que pidió: la agenda. Nunca el link de pago ni el monto (regla del 14/11, el precio lo dice
  // ella en la llamada).
  assert.match(textos.join(" "), /opengatehub\.com\/15min/, "tiene que mandar la agenda");
  for (const t of textos) {
    assert.ok(!/[¿¡]/.test(t) && !t.includes("—"), t);
    assert.ok(!/\d{3,}|USD|dólares|gumroad|paypal|pagar/i.test(t), `no va plata ni link de pago: ${t}`);
  }
  // Cierra con una pregunta: de 913 charlas, pedir que decida contesta el 14% y preguntarle por su
  // problema el 92% (05/11).
  assert.ok(textos.at(-1).trim().endsWith("?"), textos.at(-1));
  // No pasa la charla a Cande: la sigue el agente (05/11, "si me pasás 124 charlas ni las leo").
  assert.equal(PALABRAS.aumento.pasa, false);
});
