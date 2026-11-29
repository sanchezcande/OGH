#!/usr/bin/env node
// Carga los pasos generales del programa: la plantilla, igual para todos.
//
//   set -a && . ./.env.local && set +a && node scripts/acomp_plantilla_seed.mjs
//
// Los cinco pasos y sus textos son TEXTUALES del doc de venta de ella, "Conseguí trabajo de dev en
// 4 semanas" (docs.google.com/document/d/16OGpF3zBge4MKWxPW12FGJUdU7XMBmcQ-2zzfVahy2I), bloque
// "CÓMO TE ACOMPAÑO: cinco pasos, de la primera llamada hasta que firmás". Acá no se inventa nada.
//
// A qué semana va cada paso NO está en el doc: el doc los da como cinco pasos seguidos, sin
// semanas. El reparto de abajo es un punto de partida para que no arranque en blanco, y ella lo
// mueve desde la pantalla en dos clics.
//
// Idempotente: si un paso con el mismo texto ya está, no lo duplica.
import { sql } from "@vercel/postgres";
import { asegurarTablas, leerPlantilla } from "../lib/acompanamiento.js";

const PASOS = [
  [1, "Diagnóstico",
   "En la primera llamada vemos tu experiencia, qué estás buscando y dónde se está trabando tu búsqueda. Ahí acordamos cuántas postulaciones y cuántos mensajes vas a mandar por semana, y armamos tu plan."],
  [1, "Tu CV y tu LinkedIn, listos para mandar",
   "Los dejamos para que en segundos se entienda qué sabés hacer y qué resolviste. El día que quedan listos te lo escribo y lo anotamos en la planilla: desde esa fecha corren los 60 días."],
  [2, "Dónde buscar y a quién escribirle",
   "Según datos de Ashby, una postulación con referido termina en oferta el 7,3% de las veces, y una por el botón, el 0,2%. Un mensaje no es un referido, pero es la forma de llegar a uno."],
  [3, "Preparación para cada entrevista",
   "Antes de cada entrevista la preparamos juntos: cómo contar tu recorrido y tus proyectos, las preguntas sobre cómo trabajás y la parte técnica que te toque, con live coding, take-home o revisión de código. Si el puesto lo pide, también system design. Después la repasamos: qué funcionó y qué cambiar para la próxima."],
  [4, "Una llamada por semana hasta que firmes",
   "60 minutos conmigo: vemos qué pasó en la semana y qué hacés en la que viene. Entre llamadas, me escribís por WhatsApp."],
];

if (!process.env.POSTGRES_URL) {
  console.error("Falta POSTGRES_URL. Corré primero: set -a && . ./.env.local && set +a");
  process.exit(1);
}

await asegurarTablas();
const ya = new Set((await leerPlantilla()).map((p) => p.texto));
let nuevos = 0;
for (const [semana, texto, detalle] of PASOS) {
  if (ya.has(texto)) continue;
  const id = "p-" + texto.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").slice(0, 40);
  await sql`INSERT INTO acomp_plantilla (id, semana, texto, detalle)
            VALUES (${id}, ${semana}, ${texto}, ${detalle})
            ON CONFLICT (id) DO NOTHING`;
  nuevos++;
}
console.log(`${PASOS.length} pasos en el programa (${nuevos} nuevos).`);
process.exit(0);
