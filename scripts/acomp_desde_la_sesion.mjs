#!/usr/bin/env node
// Carga en el panel Día uno las tareas que salieron de una sesión 1 a 1, leyendo un JSON por la
// entrada estándar. Lo usa la rutina `dia-uno-desde-la-llamada`, que es la que lee la
// transcripción y saca de ahí los compromisos.
//
//   set -a && . ./.env.local && set +a
//   echo '{"persona":"p-hernan","semana":4,"fuente":"Read 01/12","tareas":[
//     {"texto":"Mandar tres postulaciones", "detalle":"De la lista de la sesión", "vence":"2026-12-05"}
//   ]}' | node scripts/acomp_desde_la_sesion.mjs
//
// Pedido de Cande el 01/12/2026: "quiero que estés conectado con las charlas de los coaches para
// que vayas actualizando automáticamente".
//
// LAS TAREAS NACEN EN BORRADOR, SIEMPRE. El participante no ve nada hasta que ella aprieta
// "soltar" en el panel. Automático es que la lista se arme sola después de la sesión, no que algo
// le llegue a él sin que ella lo vea: es la misma regla de que nada sale sin que ella lo diga.
//
// No duplica: una tarea cuyo texto ya existe para esa persona se saltea, así correrlo dos veces
// sobre la misma sesión no ensucia la semana.
import { randomBytes } from "node:crypto";
import { sql } from "@vercel/postgres";

const leerEntrada = () =>
  new Promise((listo, mal) => {
    let t = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (d) => { t += d; });
    process.stdin.on("end", () => listo(t));
    process.stdin.on("error", mal);
  });

const salir = (cuerpo, codigo = 0) => {
  console.log(JSON.stringify(cuerpo));
  process.exit(codigo);
};

const fechaValida = (f) => (/^\d{4}-\d{2}-\d{2}$/.test(String(f || "")) ? f : null);

if (!process.env.POSTGRES_URL) {
  salir({ ok: false, error: "Falta POSTGRES_URL. Corré primero: set -a && . ./.env.local && set +a" }, 1);
}

let pedido;
try {
  pedido = JSON.parse(await leerEntrada());
} catch (e) {
  salir({ ok: false, error: "La entrada no es JSON: " + e.message }, 1);
}

const persona = String(pedido?.persona || "").trim();
const tareas = Array.isArray(pedido?.tareas) ? pedido.tareas : [];
const fuente = String(pedido?.fuente || "").trim();
if (!persona || !tareas.length) {
  salir({ ok: false, error: 'Faltan datos: hace falta {"persona": "p-...", "tareas": [...]}' }, 1);
}

const { rows: quien } = await sql`
  SELECT id, nombre, semanas FROM acomp_personas WHERE id = ${persona} AND rol <> 'coach'`;
if (!quien[0]) salir({ ok: false, error: `No existe el participante ${persona}` }, 1);
const tope = Number(quien[0].semanas) || 4;

const { rows: ya } = await sql`SELECT texto FROM acomp_tareas WHERE persona = ${persona}`;
const tiene = new Set(ya.map((t) => t.texto.trim().toLowerCase()));

const semanaPorDefecto = Math.min(Math.max(Number(pedido?.semana) || 1, 1), tope);
const cargadas = [];
const salteadas = [];

for (const t of tareas) {
  const texto = String(t?.texto || "").trim();
  if (!texto) continue;
  if (tiene.has(texto.toLowerCase())) { salteadas.push(texto); continue; }
  const semana = Math.min(Math.max(Number(t?.semana) || semanaPorDefecto, 1), tope);
  // La fuente queda escrita en el detalle: después de un mes nadie se acuerda de qué sesión salió
  // cada tarea, y ella las edita a mano.
  const detalle = [String(t?.detalle || "").trim(), fuente ? `(de la sesión: ${fuente})` : ""]
    .filter(Boolean)
    .join("\n");
  const id = "t" + Date.now().toString(36) + randomBytes(3).toString("hex");
  await sql`
    INSERT INTO acomp_tareas (id, persona, semana, texto, detalle, vence)
    VALUES (${id}, ${persona}, ${semana}, ${texto}, ${detalle || null}, ${fechaValida(t?.vence)})`;
  tiene.add(texto.toLowerCase());
  cargadas.push({ id, semana, texto });
}

salir({
  ok: true,
  persona: quien[0].nombre,
  cargadas: cargadas.length,
  salteadas: salteadas.length,
  detalle: cargadas,
  repetidas: salteadas,
  aviso: "Quedaron en BORRADOR: no las ve hasta que las sueltes en el panel.",
});
