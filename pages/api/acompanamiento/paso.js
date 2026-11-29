// Los pasos generales del programa: la plantilla, semana por semana, igual para todos.
//
// 29/11, Cande: "me gustaría que estén los pasos generales como para tenerlo organizado yo e irles
// soltando a ellos las tareas". Esto es el esqueleto que le sirve a ella; cuando suma a alguien,
// sus semanas arrancan copiando estos pasos como borradores (copiarPlantilla).
//
// El participante no lo ve: panelDe solo manda la plantilla si el que pregunta es el coach.
import { borrarPaso, crearPaso, editarPaso, hayBase, quienEs, tokenDeCookie } from "../../../lib/acompanamiento";

export default async function handler(req, res) {
  if (!hayBase()) return res.status(503).json({ error: "La base no está disponible." });
  res.setHeader("Cache-Control", "no-store");

  let yo;
  try {
    yo = await quienEs(tokenDeCookie(req));
  } catch (e) {
    console.error("acompanamiento/paso (sesión):", e.message);
    return res.status(500).json({ error: "No pude guardar el cambio." });
  }
  if (!yo) return res.status(401).json({ error: "Entrá con tu mail y tu clave." });

  const b = req.body || {};
  const id = String(b.id || "").slice(0, 60);
  const texto = typeof b.texto === "string" ? b.texto.trim().slice(0, 1000) : undefined;
  const detalle = typeof b.detalle === "string" ? b.detalle.slice(0, 8000) : undefined;
  const noEsElla = { error: "El programa lo arma Cande." };

  try {
    if (req.method === "POST") {
      if (!texto) return res.status(400).json({ error: "Escribí el paso." });
      const paso = await crearPaso(yo, { semana: b.semana, texto, detalle });
      return paso ? res.status(200).json({ ok: true, paso }) : res.status(403).json(noEsElla);
    }
    if (req.method === "PATCH") {
      const paso = await editarPaso(yo, id, { semana: b.semana, texto, detalle });
      return paso ? res.status(200).json({ ok: true, paso }) : res.status(403).json(noEsElla);
    }
    if (req.method === "DELETE") {
      const fue = await borrarPaso(yo, id);
      return fue ? res.status(200).json({ ok: true }) : res.status(403).json(noEsElla);
    }
    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    console.error("acompanamiento/paso:", e.message);
    return res.status(500).json({ error: "No pude guardar el cambio." });
  }
}
