import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CANAL, CUANDO, INVERTIR, PROBADO, PROBADO_EXCLUSIVO,
  canalDeLink, marcadas, normalizarTelefono, paisDelNavegador, semaforo, telefonoValido, unaOpcion,
} from "../lib/calificacion.js";

const pagina = () => readFileSync(new URL("../pages/15min.js", import.meta.url), "utf8");
const api = () => readFileSync(new URL("../pages/api/califica.js", import.meta.url), "utf8");

// El teléfono es el único canal que llega para el recordatorio de la llamada: por Instagram salió a
// 2 de 9 (27/11). Y sin código de país no se le puede mandar a nadie, porque el país NO se adivina.
// Cande, 16/12/2026: "pedimos un buen formato con código de país Y SERCIORAMOS que esté con codigo
// de pais". Por eso se verifica en la pantalla Y en la API, no en una sola de las dos.
test("un teléfono sin código de país no pasa, lo escriba como lo escriba", () => {
  for (const malo of ["11 5555 5555", "1155555555", "(011) 5555-5555", "+5411", "", null, "+", "whatsapp"]) {
    assert.equal(telefonoValido(malo), false, `pasó uno sin código de país: ${JSON.stringify(malo)}`);
  }
  for (const bueno of ["+54 9 11 5555-5555", "0054 11 5555 5555", "+1 (305) 555 0199", " +44 7700 900123 "]) {
    assert.equal(telefonoValido(bueno), true, `rebotó uno válido: ${bueno}`);
  }
  // Siempre se guarda igual, venga como venga: +<dígitos>, sin espacios ni paréntesis.
  assert.equal(normalizarTelefono("+54 9 11 5555-5555"), "+5491155555555");
  assert.equal(normalizarTelefono("0054 11 5555 5555"), "+541155555555");
});

// Cande, 16/12: "podrías formatearlo visualmente tipo que ya tenga el + por default y que separe
// código país". Son dos casillas con el + fijo, y el código viene puesto según el idioma del
// navegador: el argentino no tiene que acordarse de que es 54.
test("el campo del teléfono es el de la bandera y la lista de países", () => {
  const src = pagina();
  // Cande, 16/12, con una captura de intl-tel-input: "así lo quiero". Las banderas, los nombres de
  // los países, el ejemplo de cada país y el formato mientras escribe los pone la librería: hacer
  // eso a mano para 200 países es justamente lo que salió mal dos veces hoy.
  assert.match(src, /import\("intl-tel-input"\)/, "el campo lo maneja intl-tel-input");
  assert.match(src, /loadUtils/, "sin utils no formatea ni valida por país");
  assert.match(src, /countryNameLocale: "es"/, "los países se leen en castellano");
  assert.match(src, /uiTranslations: es/, "y el buscador también");
  assert.match(src, /countryOrder: \["ar"/, "Argentina primero: de ahí viene la mayoría");
  assert.match(src, /separateDialCode: false/, "el código no va aparte, la bandera ya lo dice");
  assert.ok(!/<Ok>/.test(src), "no hay renglón gris explicando: alcanza el ejemplo del placeholder");
});

// El país con el que abre el campo sale del navegador, para no hacerla buscar en una lista de 200.
test("el campo abre en el país de la persona", () => {
  assert.equal(paisDelNavegador("es-AR"), "ar");
  assert.equal(paisDelNavegador("en-US"), "us");
  assert.equal(paisDelNavegador("pt-BR"), "br");
  assert.equal(paisDelNavegador("es"), "ar", "sin país en el idioma, arranca en Argentina");
  assert.equal(paisDelNavegador(""), "ar");
});

test("el teléfono se verifica en los dos lados, no solo en la pantalla", () => {
  assert.match(pagina(), /telefonoValido\(f\.telefono\)/, "la pantalla no deja mandar sin código de país");
  assert.match(api(), /telefonoValido\(telefono\)/, "la API tiene que verificarlo igual: el front se puede saltear");
});

// Cande, 16/12: "el por donde me encontraste no, o sea si pone los ? y cosas raras". El canal pasó a
// salir del link (/15min?de=li), así que la pregunta no va más en la pantalla.
test("el canal sale del link y ya no es una pregunta", () => {
  assert.equal(canalDeLink("li"), "linkedin");
  assert.equal(canalDeLink("IG "), "instagram");
  assert.equal(canalDeLink("zzz"), "otro", "una puerta nueva se guarda como otro, no se pierde");
  assert.equal(canalDeLink(""), null);
  assert.ok(!/Por dónde me encontraste/.test(pagina()), "la pregunta del canal salió de la pantalla");
  assert.ok(CANAL.some((o) => o.id === "linkedin") && CANAL.some((o) => o.id === "instagram"),
    "los ids del canal siguen siendo los mismos, para no partir lo ya guardado");
});

// Cande, 16/12: "el nombre ya lo tenemos", "el mail también teóricamente, del form en el que mandan
// el cv" y, esa misma noche, "el nombre y mail completalos vos con los datos que ya vienen del form
// de devs". Precargarlos en la reserva de Google no se puede (probado con name=, email=,
// prefill_name=, firstName=, invitee_name= y guestName=: los campos siguen vacíos), y Google los
// pide siempre. Así que la página no los pregunta: los pide Google una sola vez y el mail que sirve
// para cruzar con `compras` lo resuelve el servidor.
test("la página no pide nombre ni mail: los pide Google una sola vez", () => {
  const src = pagina();
  assert.ok(!/Tu nombre/.test(src), "el nombre no se pregunta más acá");
  assert.ok(!/Tu email/.test(src), "el mail tampoco");
  assert.ok(!/type="email"/.test(src), "y no quedó ninguna casilla de mail suelta");
  assert.match(src, /api\/te-conozco/, "la página sigue preguntando si ya tenemos su WhatsApp");
  assert.match(api(), /quienPaga\(\{ sid: d\.sid, ig \}\)/, "y el servidor busca el mail solo, sin pedírselo");
});

// El 16/12 saqué el nombre y el mail de la pantalla y en el mismo corte se fueron las tres
// preguntas: la página quedó pidiendo un WhatsApp y nada más, y los tests pasaron igual porque
// miraban lib/calificacion.js y no lo que se dibuja. Esto es lo que lo habría frenado.
test("las tres preguntas están en la pantalla, no solo en el archivo de opciones", () => {
  const src = pagina();
  assert.match(src, /CUANDO\.map/, "falta la pregunta de cuándo");
  assert.match(src, /PROBADO\.map/, "falta la de qué probaste");
  assert.match(src, /INVERTIR\.map/, "falta la de invertir");
  assert.match(src, /Cuándo querés que esto cambie/);
  assert.match(src, /Qué probaste hasta ahora/);
  assert.match(src, /estás en posición de invertir/);
});

// El filtro no es un portón: conteste lo que conteste, reserva igual (Cande, 15/12).
test("el semáforo marca pero no deja a nadie afuera", () => {
  assert.equal(semaforo({ cuando: "ya", probado: ["cvs"], invertir: "si" }), "verde");
  assert.equal(semaforo({ cuando: "mirando", probado: [PROBADO_EXCLUSIVO], invertir: "si" }), "rojo");
  assert.equal(semaforo({ cuando: "ya", probado: ["cvs"], invertir: "gratis" }), "rojo");
  assert.equal(semaforo({ cuando: "2-3-meses", probado: ["cvs"], invertir: "juntando" }), "amarillo");
  assert.ok(!/semaforo/i.test(pagina()), "la pantalla no mira el color para dejarlo pasar");
});

test("las respuestas se guardan como slugs, no como el texto de la pantalla", () => {
  assert.equal(unaOpcion(CUANDO, " YA "), "ya");
  assert.equal(unaOpcion(CUANDO, "cualquier cosa"), null);
  assert.equal(unaOpcion(INVERTIR, "gratis"), "gratis");
  assert.deepEqual(marcadas(["cvs", PROBADO_EXCLUSIVO, "linkedin"]), [PROBADO_EXCLUSIVO],
    "\"todavía nada\" no convive con las otras");
  assert.deepEqual(marcadas(["cvs", "DROP TABLE", "LinkedIn"]), ["cvs", "linkedin"]);
  assert.ok(PROBADO.every((o) => /^[a-z-]+$/.test(o.id)), "los ids son slugs");
});
