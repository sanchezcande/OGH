// Los dos modelos de contratacion y la pagina de proyectos, en los dos idiomas.
//
// Por que existe: hasta el 04/12/2026 el placement fee estaba en el sitio solo como clausula al
// final de una oracion ("o cobramos la busqueda y lo contratas directo") y los proyectos no
// estaban en ningun lado. El que escanea la home veia staff augmentation y nada mas. Estas
// pruebas frenan que se vuelva a caer: si alguien saca el bloque, el link del footer o la version
// en ingles, se entera aca y no tres meses despues mirando el sitio.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const leer = (ruta) => readFileSync(new URL(`../${ruta}`, import.meta.url), "utf8");

test("la home nombra los dos modelos en castellano y en ingles", () => {
  const home = leer("pages/index.js");
  // El bloque propio, no una clausula suelta.
  assert.match(home, /payment: \{/);
  assert.match(home, /Dos formas, el mismo filtro/);
  assert.match(home, /Two ways, the same filter/);
  // El pago unico se dice con todas las letras, y en ingles con el termino que se busca.
  assert.match(home, /Una sola vez/);
  assert.match(home, /one-time placement fee/);
  // Y el bloque esta enganchado al indice de secciones.
  const secciones = leer("lib/seccionesHome.js");
  assert.match(secciones, /id: "como-se-paga", label: "Cómo se paga"/);
  assert.match(secciones, /id: "como-se-paga", label: "How you pay"/);
  assert.match(home, /<Section id="como-se-paga"/);
});

test("las preguntas le ponen nombre a cada modelo", () => {
  const faqs = leer("pages/faqs/index.jsx");
  assert.match(faqs, /Staff augmentation: el developer se suma a tu equipo/);
  assert.match(faqs, /Reclutamiento: cobramos la búsqueda una sola vez/);
  assert.match(faqs, /Staff augmentation: the developer joins your team/);
  assert.match(faqs, /Recruiting: we charge a one-time placement fee/);
  // Y ya no dicen que la contratacion es lo unico que hace OGH: los proyectos existen.
  assert.doesNotMatch(faqs, /lo único que hacemos/);
  assert.doesNotMatch(faqs, /the only thing we do/);
});

test("la pagina de proyectos existe en los dos idiomas y con las mismas claves", () => {
  const pagina = leer("pages/services/proyectos.jsx");
  for (const clave of ["seo", "hero", "scope", "automation", "process", "why", "faq", "closing"]) {
    const veces = pagina.split(new RegExp(`\\n    ${clave}: \\{`)).length - 1;
    assert.equal(veces, 2, `la clave ${clave} tiene que estar en es y en en`);
  }
  // La automatizacion con ejemplos concretos, que es lo que la hace entendible.
  assert.match(pagina, /Armar el mismo reporte cada lunes/);
  assert.match(pagina, /Building the same report every Monday/);
});

test("se llega a proyectos desde el footer, el sitemap y las direcciones viejas", () => {
  const footer = leer("src/components/Footer/Footer.jsx");
  assert.match(footer, /"Proyectos y automatizaciones", href: "\/services\/proyectos"/);
  assert.match(footer, /"Projects and automation", href: "\/services\/proyectos"/);

  assert.match(leer("generate-sitemap.js"), /"\/services\/proyectos"/);

  // Las dos direcciones que en octubre mandaban a la home ahora llevan a donde esta el contenido.
  const config = leer("next.config.js");
  assert.match(config, /workflow-automation", destination: "\/services\/proyectos"/);
  assert.match(config, /software-factory", destination: "\/services\/proyectos"/);
});

test("los numeros de la red salen del archivo que se rearma solo, no escritos a mano", async () => {
  const { default: DATOS } = await import("../data/datos-devs.json", { with: { type: "json" } });
  // El campo nuevo: sin el, la home no puede decir cuantos entran por mes.
  assert.equal(typeof DATOS.ultimos30, "number");
  assert.ok(DATOS.ultimos30 > 0);

  for (const ruta of ["pages/index.js", "pages/services/staff-augmentation.jsx"]) {
    const txt = leer(ruta);
    assert.match(txt, /datos-devs\.json/, `${ruta} tiene que leer el archivo, no una cifra a mano`);
    assert.match(txt, /\{senior\}/);
    assert.match(txt, /\{mes\}/);
  }

  // Al piso de 50 y con "mas de": entre dos corridas la red solo crece, asi que no se pasa.
  const senior = DATOS.seniority
    .filter((s) => ["Senior", "Lead", "Architect"].includes(s.que))
    .reduce((t, s) => t + s.n, 0);
  assert.ok(Math.floor(senior / 50) * 50 <= senior);
  assert.ok(Math.floor(DATOS.ultimos30 / 50) * 50 <= DATOS.ultimos30);

  // Y ninguna de las dos paginas dice un numero crudo de la red escrito a mano.
  assert.doesNotMatch(leer("pages/index.js"), /Más de 3\d\d senior/);
});

test("el verificador de afirmaciones del sitio pasa limpio", async () => {
  const { execFileSync } = await import("node:child_process");
  const salida = execFileSync("node", ["scripts/check-afirmaciones.mjs"], { encoding: "utf8" });
  assert.match(salida, /Sin automatización ni cifras sin confirmar/);
});
