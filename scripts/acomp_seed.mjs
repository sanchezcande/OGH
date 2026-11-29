#!/usr/bin/env node
// Carga en el panel las tareas que ya estaban en los dossiers de cada sesión.
//
//   set -a && . ./.env.local && set +a && node scripts/acomp_seed.mjs
//
// Son TEXTUALES de `Personal Brand/clientes/hernan-juarez/semana-1.html` y `semana-2.html` y de
// `clientes/andy-menutti/guion-sesion-1.html`: acá no se inventa ninguna tarea. Las fechas son el
// día de Argentina, que es donde viven los dos.
//
// Es idempotente: cada tarea tiene id propio (h1a, a2e...), así que correrlo dos veces no duplica
// nada, y si alguien ya tildó una tarea el tilde NO se pisa (solo se actualiza el texto y la fecha).
import { sql } from "@vercel/postgres";
import { asegurarTablas, fechaValida } from "../lib/acompanamiento.js";

const TAREAS = [
  // Hernán Juárez, semana 1 (empezó el 16/11/2026, 6 semanas). Vencían el 23/11.
  ["h1a", "p-hernan", 1, "Corregir el CV: unificar los locales, borrar Burger King, sacar el CSAT, agregar el GitHub al encabezado y dejarlo en blanco y negro", "2026-11-23"],
  ["h1b", "p-hernan", 1, "Escribir las cuatro líneas con números", "2026-11-23"],
  ["h1c", "p-hernan", 1, "Mandar las tres capturas del panel para cerrar los números", "2026-11-23"],
  ["h1d", "p-hernan", 1, "Copiar el CV corregido al LinkedIn, idéntico", "2026-11-23"],
  // Hernán, semana 2. Vencen el 01/12.
  ["h2a", "p-hernan", 2, "Terminar la página de viandas con la parte de negocio y el README (cuánto cuesta cada vianda, cuál deja margen, unidad o quincena, para cuántas alcanza)", "2026-12-01"],
  ["h2b", "p-hernan", 2, "Bajar OpenCode y mirar el primer video, para empezar a moverse con la herramienta", "2026-12-01"],
  ["h2c", "p-hernan", 2, "Los dos videos de orquestar, y meterla sobre lo que ya tiene", "2026-12-01"],
  ["h2d", "p-hernan", 2, "Mandar el mail pidiendo feedback de la entrevista (mirar en el calendario el mail de quien se unió)", "2026-12-01"],
  ["h2e", "p-hernan", 2, "Arrancar SQL por los 14 minutos", "2026-12-01"],
  ["h2f", "p-hernan", 2, "Cuando la página esté, mandársela a Cande", "2026-12-01"],
  // Andy Menutti, semana 1 (empezó el 23/11/2026, 4 semanas). Vencían el 27/11.
  ["a1a", "p-andy", 1, "La plomería: en la bio de GitHub, sacar el link borrado y poner la URL que quede", "2026-11-27"],
  ["a1b", "p-andy", 1, "Exportar el editor Roland de v0 y subirlo como repo propio en andym80, con un README que diga qué hace", "2026-11-27"],
  ["a1c", "p-andy", 1, "Sacar \"Freelance xx\" del LinkedIn y reescribir esa entrada en primera persona", "2026-11-27"],
  ["a1d", "p-andy", 1, "OMNI: un video de dos minutos mostrándolo andando (la consola, el Ableton respondiendo, el MPC). Con el celular alcanza", "2026-11-27"],
  ["a1e", "p-andy", 1, "OMNI por escrito: qué es en una frase, qué problema de su oficio resuelve, cómo funciona por dentro en tres líneas, qué pasó en a16z y Buildspace, y lo del Fondo Nacional de las Artes (cuándo, categoría, documento)", "2026-11-27"],
  ["a1f", "p-andy", 1, "Los tres casos de los veinte años (Cha Cha Cha en el Movistar Arena, Fuerza Bruta con Ana Frenkel, la gira de Cristian Varela): qué era y dónde, cuánta gente, qué estaba a su cargo, qué sistema operaba y qué pasaba si fallaba. Crudo, o tres audios de WhatsApp", "2026-11-27"],
  // Andy, semana 2. Vencen el 30/11, salvo empezar a aplicar, que es del 07/12.
  ["a2a", "p-andy", 2, "Traer los links rotos del portfolio arreglados (el GitHub viejo con 404, el login de Press Manager, el portfolio borrado de AndyM80)", "2026-11-30"],
  ["a2b", "p-andy", 2, "Un portfolio que una tech y sonido", "2026-11-30"],
  ["a2c", "p-andy", 2, "El LinkedIn con el título nuevo, sin Microverse arriba, 2012 a 2021 completo, los números (10.000 asistentes), los premios en su sección, descripción en primera persona y aptitudes con Ableton, MIDI y diseño de sonido", "2026-11-30"],
  ["a2d", "p-andy", 2, "El CV en PDF, hasta dos hojas", "2026-11-30"],
  ["a2e", "p-andy", 2, "Empezar a aplicar y a hablarle a gente: productoras, agencias, puestos de Creative Technologist", "2026-12-07"],
];

// Lo que Hernán ya había entregado al 24/11, de su dossier de la semana 2.
const YA_HECHAS = { h1a: "2026-11-24", h1b: "2026-11-24" };

if (!process.env.POSTGRES_URL) {
  console.error("Falta POSTGRES_URL. Corré primero: set -a && . ./.env.local && set +a");
  process.exit(1);
}

await asegurarTablas();

const { rows: gente } = await sql`SELECT id FROM acomp_personas`;
const hay = new Set(gente.map((g) => g.id));
for (const quien of ["p-hernan", "p-andy"]) {
  if (!hay.has(quien)) {
    console.error(`Falta ${quien} en acomp_personas. Dalo de alta primero con scripts/acomp_alta.mjs.`);
    process.exit(1);
  }
}

let nuevas = 0;
for (const [id, persona, semana, texto, vence] of TAREAS) {
  const hechaEl = YA_HECHAS[id] || null;
  const { rows } = await sql`
    INSERT INTO acomp_tareas (id, persona, semana, texto, vence, hecha, hecha_el, entregada)
    VALUES (${id}, ${persona}, ${semana}, ${texto}, ${fechaValida(vence)},
            ${Boolean(hechaEl)}, ${hechaEl}, TRUE)
    ON CONFLICT (id) DO UPDATE SET
      semana = EXCLUDED.semana, texto = EXCLUDED.texto, vence = EXCLUDED.vence,
      -- Estas 21 ya se las dio en la sesión: nacen entregadas, no en borrador.
      entregada = TRUE
    RETURNING (xmax = 0) AS es_nueva`;
  if (rows[0]?.es_nueva) nuevas++;
}
console.log(`${TAREAS.length} tareas en el panel (${nuevas} nuevas, el resto ya estaban).`);
process.exit(0);
