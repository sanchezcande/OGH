// Entrar al panel del acompañamiento: mail y clave, y queda la cookie por 90 días.
//
// Las cuatro capas de lib/antispam.js (la trampa, el reloj, BotID y el tope por IP) están acá por lo
// mismo que en los otros formularios, y además porque un formulario de clave es lo único del sitio
// donde probar mil veces sirve de algo. El tope es propio y más alto que el de los formularios de
// leads: una persona que se equivoca de clave dos veces no puede quedar afuera, pero 12 intentos por
// hora desde la misma IP ya no es alguien tipeando mal.
//
// La respuesta de error es siempre la misma, "mail o clave incorrectos", también cuando el mail no
// existe. Si dijera "ese mail no está" le estaría diciendo a cualquiera quién tiene cuenta acá.
import { sql } from "@vercel/postgres";
import { crearGuardia, revisar } from "../../../lib/antispam";
import {
  abrirSesion, asegurarTablas, claveCoincide, cookieDeSesion, hayBase,
} from "../../../lib/acompanamiento";

const guardia = crearGuardia({ porIp: 12, enTotal: 60 });
const MISMO_ERROR = "Mail o clave incorrectos.";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!hayBase()) return res.status(503).json({ error: "La base no está disponible." });

  // `segundos: 1`: con el gestor de claves del navegador el envío sale rapidísimo, y el que entra con
  // su clave guardada no tiene que quedar afuera por ser rápido.
  const limpio = await revisar(req, { segundos: 1, guardia });
  if (!limpio.ok) {
    // Acá no sirve el 200 silencioso de los formularios de leads: si le contestamos "ok" a un bot, la
    // página le muestra el panel vacío. Un 401 con el mismo texto de siempre no le dice nada a nadie.
    if (limpio.callar) return res.status(401).json({ error: MISMO_ERROR });
    return res.status(limpio.codigo).json({ error: limpio.error });
  }

  const email = String(req.body?.email || "").trim().toLowerCase().slice(0, 200);
  const clave = String(req.body?.clave || "").slice(0, 200);
  if (!email || !clave) return res.status(400).json({ error: "Falta el mail o la clave." });

  try {
    await asegurarTablas();
    const { rows } = await sql`
      SELECT id, nombre, rol, clave FROM acomp_personas WHERE lower(email) = ${email}`;
    const p = rows[0];
    if (!p || !claveCoincide(clave, p.clave)) return res.status(401).json({ error: MISMO_ERROR });

    const token = await abrirSesion(p.id);
    res.setHeader("Set-Cookie", cookieDeSesion(token));
    return res.status(200).json({ ok: true, nombre: p.nombre, rol: p.rol });
  } catch (e) {
    console.error("acompanamiento/entrar:", e.message);
    return res.status(500).json({ error: "No pude entrar. Probá de nuevo en un rato." });
  }
}
