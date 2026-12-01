#!/usr/bin/env node
// Las tareas que salieron de la sesión 2 de Andrés Menutti (lun 30/11/2026, 18:00 a 18:37 ART).
//
//   set -a && . ./.env.local && set +a && node scripts/acomp_andy_sesion2.mjs
//
// Salen de la transcripción de esa llamada (~/GrabadorLlamadas/Read/andy_semana2_3011.txt) y del
// entregable `Personal Brand/clientes/andy-menutti/donde-buscar.html`, de donde sale cada link.
// Acá no se inventa ninguna tarea.
//
// NACEN EN BORRADOR (entregada = FALSE, el default): las suelta ella desde el panel. El
// ON CONFLICT no toca `entregada` ni `hecha`, así que correrlo dos veces no le desarma nada.
import { sql } from "@vercel/postgres";
import { asegurarTablas, fechaValida } from "../lib/acompanamiento.js";

const VENCE = "2026-12-07"; // el día de la sesión 3, hora Argentina
const TAREAS = [
  [
    "a2f",
    "Escribirle a Nicolas Requena, de Monks",
    "Hace lo mismo que vos y ya está adentro. Este primer mensaje es suave: que te cuente cómo es trabajar ahí y en qué anda el equipo, y le mostrás el portfolio para que te conozca. No le pidas que te recomiende en el primer mensaje. Su perfil: https://www.linkedin.com/in/nicolas-requena-90b16110b · La plantilla es el mensaje 1 del PDF.",
  ],
  [
    "a2g",
    "Escribirle a Recursos Humanos de Monks para volver al proceso",
    "Te postulaste hace cinco meses, llegaste a la segunda entrevista y nunca te dieron feedback. La búsqueda de Creative Technologist se volvió a compartir hace dos semanas y sigue abierta: https://www.linkedin.com/jobs/view/4456364549/ · Contás que tuviste la entrevista, que no hubo feedback y preguntás si se puede retomar. En esa entrevista te vendiste de menos, así que ahora va al revés: lo que aportás con veinte años de sonido en vivo.",
  ],
  [
    "a2h",
    "WPP Production: escribirle a alguien de adentro y a Recursos Humanos",
    "El aviso es de hace una semana: https://www.linkedin.com/jobs/view/4485235626/ · Mandás tu perfil directo, no solo el formulario. El formulario solo te pone en una pila. Arrancá el mensaje por lo que no sos (no venís de efectos visuales, venís del sonido) y seguí por lo que sí.",
  ],
  [
    "a2i",
    "Mandar la postulación al C++ Backend Optimization Engineer de The Audio Programmer",
    "https://theaudioprogrammer.zohorecruit.eu/jobs/Careers/70233000001993049/C-Backend-Optimization-Engineer · C++ no tenés y se dice de frente: tenés Python, veinte años de audio y hoy se aprende rápido con IA. No es un tablero con formulario, es una consultora de selección, así que te conocen y te pueden mover a otra búsqueda. Antes de escribirle a Joshua Hodge, mirá x.com/audioprogrammer: acaba de sacar su primer plugin en diez años y dio una charla en la AES, y eso es el gancho del mensaje 5.",
  ],
  [
    "a2j",
    "ElevenLabs: filtrar su gente por Argentina en LinkedIn y escribirles",
    "Te venís postulando por la página a todo lo que ves y no te llamó nadie: el formulario solo no alcanza. Entrás a la empresa en LinkedIn, pestaña Personas, filtrás por Argentina y le escribís a todos los que encuentres, uno por uno. Empezá por https://www.linkedin.com/search/results/companies/?keywords=ElevenLabs",
  ],
  [
    "a2k",
    "Entrar a las comunidades de Discord y preguntar ahí",
    "Tu campo vive en Discord y en el foro de Derivative, no en los tableros. Entrás, preguntás cómo es trabajar en lo que hacen y si saben de oportunidades. Los servidores: https://www.google.com/search?q=touchdesigner+discord+community+server y https://www.google.com/search?q=rust+audio+discord+community · El foro de Derivative y Music Hackspace están en la sección 9 del PDF.",
  ],
  [
    "a2l",
    "Los avisos de Europa y los remotos con país: mandar propuesta como contractor",
    "No tenés ciudadanía de la Unión Europea, así que el empleo en relación de dependencia ahí queda afuera, pero el contrato no. A esos les escribís ofreciendo tu trabajo como contractor, con el portfolio. Arrancá por el Lead TouchDesigner de Fivestone, que ya es por contrato y remoto: https://jobs.interactiveimmersive.io/job/lead-touchdesigner-remote-contract/ · El ejemplo de propuesta completo está al final del PDF. El no ya lo tenés: lo que arriesgás son quince minutos de mail.",
  ],
  [
    "a2m",
    "Adaptar el CV a cada aviso, no mandar el mismo",
    "Lo propusiste vos en la llamada y es exactamente así. Tenés tres versiones armadas (automotriz, audio y QA, sonido y UX): la que mandás es la que habla del aviso que estás contestando.",
  ],
  [
    "a2n",
    "Mandarme los mensajes antes de mandarlos",
    "Los reviso y te los devuelvo. Las plantillas del PDF son para tomar la idea, no para copiar y pegar: escribilo con tus palabras y después me lo pasás.",
  ],
  [
    "a2o",
    "Cargar cada postulación acá, en Postulaciones",
    "Empresa, puesto, link y fecha, apenas la mandás. Así veo en qué anda cada una sin tener que preguntarte, y los sesenta días de la garantía arrancan con la primera que cargues.",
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
    VALUES (${id}, 'p-andy', 2, ${texto}, ${detalle}, ${fechaValida(VENCE)})
    ON CONFLICT (id) DO UPDATE SET
      semana = EXCLUDED.semana, texto = EXCLUDED.texto,
      detalle = EXCLUDED.detalle, vence = EXCLUDED.vence
    RETURNING (xmax = 0) AS es_nueva`;
  if (rows[0]?.es_nueva) nuevas++;
}
console.log(`${TAREAS.length} tareas de la sesión 2 de Andrés (${nuevas} nuevas). En BORRADOR: las suelta ella.`);
process.exit(0);
