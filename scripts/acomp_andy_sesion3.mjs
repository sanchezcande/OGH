#!/usr/bin/env node
// Las tareas que salieron de la sesión 3 de Andrés Menutti (mié 09/12/2026, 19:27 a 19:50 ART).
//
//   set -a && . ./.env.local && set +a && node scripts/acomp_andy_sesion3.mjs
//
// Salen de la transcripción de esa llamada (~/GrabadorLlamadas/Llamadas/20261209-192736.txt) y
// del entregable `Personal Brand/clientes/andy-menutti/Andres - Semana 3.html`. Acá no se
// inventa ninguna tarea.
//
// NACEN EN BORRADOR (entregada = FALSE, el default): las suelta ella desde el panel. El
// ON CONFLICT no toca `entregada` ni `hecha`, así que correrlo dos veces no le desarma nada.
import { sql } from "@vercel/postgres";
import { asegurarTablas, fechaValida } from "../lib/acompanamiento.js";

const VENCE = "2026-12-16"; // el día de la sesión 4, hora Argentina
const TAREAS = [
  [
    "a3a",
    "Veinte mensajes a gente de tu propia agenda",
    "Veinticinco años en una industria chica son cientos de personas que ya saben cómo trabajás, y a un conocido le contesta casi todo el mundo contra el 8% de un desconocido. No les pedís trabajo: les contás qué hacés ahora y les pedís un nombre. La plantilla es la primera del PDF de la Semana 3.",
  ],
  [
    "a3b",
    "Una persona de adentro por cada postulación que tengas abierta",
    "El formulario no tiene a quién recordarle que existís, y en ElevenLabs además no te podés volver a postular. LinkedIn, buscador, el nombre de la empresa, pestaña Personas, filtro por país, y le escribís al que hace tu trabajo ahí, no a recursos humanos. No le pedís que empuje tu CV: le preguntás qué tiene que arreglar esa persona en el primer mes.",
  ],
  [
    "a3c",
    "El segundo toque, a los tres o cuatro días, a cada uno que ya tocaste",
    "Entre el 42% y el 57% de las respuestas de un mensaje en frío llegan después del primero. Dos toques por persona y después la dejás en paz. El seguimiento no repite el primer mensaje: trae algo que no estaba, o pide menos. Los cinco textos están en la Semana 3.",
  ],
  [
    "a3d",
    "Completar las aptitudes de LinkedIn",
    "Están a medio llenar y es uno de los campos por los que un reclutador filtra cuando busca gente. TouchDesigner, Web Audio, ESP32, TypeScript, Node, React, PostgreSQL, diseño de sonido, audio para shows en vivo.",
  ],
  [
    "a3e",
    "Una interacción real por día en LinkedIn",
    "En el post de una persona de adentro de las empresas que te interesan, no en el de la marca. Un comentario que aporte algo tuyo hace que después te abran el perfil: es aparecerle a quien decide sin escribirle todavía.",
  ],
  [
    "a3f",
    "Los noventa segundos, en voz alta, antes de la Semana 4",
    "Es lo que contestás cuando te dicen contame de vos. El texto está en el PDF de la Semana 3 y lo trabajamos juntos en la última sesión. Practicalo en voz alta hasta que salga sin pensar.",
  ],
];

if (!process.env.POSTGRES_URL) {
  console.error("Falta POSTGRES_URL. Corré primero: set -a && . ./.env.local && set +a");
  process.exit(1);
}

await asegurarTablas();
const { rows: hay } = await sql`SELECT id FROM acomp_personas WHERE id = 'p-andy'`;
if (!hay.length) {
  console.error("Falta p-andy en acomp_personas.");
  process.exit(1);
}

let nuevas = 0;
for (const [id, texto, detalle] of TAREAS) {
  const { rows } = await sql`
    INSERT INTO acomp_tareas (id, persona, semana, texto, detalle, vence)
    VALUES (${id}, 'p-andy', 3, ${texto}, ${detalle}, ${fechaValida(VENCE)})
    ON CONFLICT (id) DO UPDATE SET
      semana = EXCLUDED.semana, texto = EXCLUDED.texto,
      detalle = EXCLUDED.detalle, vence = EXCLUDED.vence
    RETURNING (xmax = 0) AS es_nueva`;
  if (rows[0]?.es_nueva) nuevas++;
}
console.log(`${TAREAS.length} tareas de la sesión 3 de Andrés (${nuevas} nuevas). En BORRADOR: las suelta ella.`);
process.exit(0);
