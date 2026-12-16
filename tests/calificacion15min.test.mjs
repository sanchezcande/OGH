import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CANAL, CUANDO, INVERTIR, PROBADO, PROBADO_EXCLUSIVO,
  canalDeLink, codigoDePais, formatearTelefono, marcadas, normalizarTelefono, semaforo,
  telefonoValido, unaOpcion,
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
test("el teléfono se escribe en dos casillas, con el + puesto", () => {
  assert.equal(codigoDePais("es-AR"), "54");
  assert.equal(codigoDePais("pt-BR"), "55");
  assert.equal(codigoDePais("en-US"), "1");
  assert.equal(codigoDePais("es-419"), null, "lo que no conocemos queda vacío, no se adivina");
  assert.equal(codigoDePais(""), null);
  const src = pagina();
  assert.match(src, /<Mas>\+<\/Mas>/, "el + está puesto, no lo tiene que escribir la persona");
  assert.match(src, /aria-label="Código de país"/, "la casilla del código va separada");
  assert.match(src, /placeholder="11 5555 5555"/, "el ejemplo vive en el placeholder, no en un renglón gris");
  assert.match(src, /value=\{formatearTelefono\(tel\.cod, tel\.num\)\}/, "el número se agrupa solo mientras lo escribe");
  assert.match(src, /código de área y sin el 0 adelante/, "el error dice qué hacer, no solo que está mal");
});

// "se entiende con que se formatee solo y el placeholder" (Cande, 16/12). Se agrupa como lo
// escribiría esa persona en su país, y lo que se guarda no cambia: eso sale de normalizarTelefono.
test("el número se agrupa como lo escribe cada país", () => {
  assert.equal(formatearTelefono("54", "91155555555"), "9 11 5555 5555");
  assert.equal(formatearTelefono("54", "1155555555"), "11 5555 5555");
  assert.equal(formatearTelefono("52", "5512345678"), "55 1234 5678");
  assert.equal(formatearTelefono("1", "3055550199"), "305 555 0199");
  assert.equal(formatearTelefono("55", "11987654321"), "11 98765 4321");
  assert.equal(formatearTelefono("999", "12345678901"), "123 456 78901", "un país que no está igual se lee");
  assert.equal(formatearTelefono("54", "9"), "9", "mientras escribe no quedan espacios colgando");
  assert.equal(formatearTelefono("54", ""), "");
  // Formatear es solo para la pantalla: lo que se guarda sigue saliendo del otro lado.
  assert.equal(normalizarTelefono("+54 " + formatearTelefono("54", "91155555555")), "+5491155555555");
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
// el cv", "si ya viene del form de devs que no vuelva a aparecer acá".
test("al que ya mandó el CV no se le vuelve a pedir nombre ni mail", () => {
  assert.match(pagina(), /identidad\.listo && !identidad\.conocido/, "los campos salen solo si no lo conocemos");
  assert.match(pagina(), /api\/te-conozco/, "la página pregunta si ya lo tenemos");
  assert.match(api(), /quienPaga\(\{ sid: d\.sid, ig \}\)/, "y el servidor busca el mail solo, sin pedírselo");
  assert.ok(!/EMAIL_RE\.test\(email\)\) return/.test(api().replace(/email &&[^\n]*\n/, "")),
    "sin mail en el cuerpo la API no puede rebotar: ese dato lo pone el servidor");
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
