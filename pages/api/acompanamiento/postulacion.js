// La planilla de postulaciones: a qué aplicó, cuándo y en qué quedó.
//
// 30/11, Cande: "lo de la plantilla con postulaciones armémoslo en el panel". Hasta hoy el acuerdo
// le pedía al participante llevar una planilla aparte y compartirla; ahora la carga acá, que es
// donde ya están sus tareas, y ella la ve sin pedírsela.
//
// A diferencia de las tareas, esta la carga ÉL: es su parte del trato. Ella también puede, sobre
// la de cualquiera. Lo decide puedeVer() en el servidor, no la página.
import {
  borrarPostulacion, crearPostulacion, editarPostulacion, hayBase, quienEs, tokenDeCookie,
} from "../../../lib/acompanamiento";

const corto = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : undefined);

export default async function handler(req, res) {
  if (!hayBase()) return res.status(503).json({ error: "La base no está disponible." });
  res.setHeader("Cache-Control", "no-store");

  let yo;
  try {
    yo = await quienEs(tokenDeCookie(req));
  } catch (e) {
    console.error("acompanamiento/postulacion (sesión):", e.message);
    return res.status(500).json({ error: "No pude guardar el cambio." });
  }
  if (!yo) return res.status(401).json({ error: "Entrá con tu mail y tu clave." });

  const b = req.body || {};
  const id = String(b.id || "").slice(0, 60);
  const datos = {
    empresa: corto(b.empresa, 200),
    puesto: corto(b.puesto, 200),
    link: b.link === undefined ? undefined : String(b.link || "").slice(0, 1000),
    fecha: b.fecha,
    estado: corto(b.estado, 40),
    nota: b.nota === undefined ? undefined : String(b.nota).slice(0, 2000),
  };
  const noEsTuyo = { error: "Esa postulación no es tuya." };

  try {
    if (req.method === "POST") {
      if (!datos.empresa) return res.status(400).json({ error: "Escribí al menos la empresa." });
      const p = await crearPostulacion(yo, { persona: String(b.persona || "").slice(0, 60), ...datos });
      return p ? res.status(200).json({ ok: true, postulacion: p }) : res.status(403).json(noEsTuyo);
    }
    if (req.method === "PATCH") {
      const p = await editarPostulacion(yo, id, datos);
      return p ? res.status(200).json({ ok: true, postulacion: p }) : res.status(403).json(noEsTuyo);
    }
    if (req.method === "DELETE") {
      const fue = await borrarPostulacion(yo, id);
      return fue ? res.status(200).json({ ok: true }) : res.status(403).json(noEsTuyo);
    }
    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    console.error("acompanamiento/postulacion:", e.message);
    return res.status(500).json({ error: "No pude guardar el cambio." });
  }
}
