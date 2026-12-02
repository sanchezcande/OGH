// Marcar, crear, editar, soltar y borrar tareas.
//
// Marcar la puede marcar cualquiera de los dos: es el punto de todo esto, que el que la hizo la
// tilde y el otro lo vea. Crear, editar, soltar y borrar es solo de Cande (rol "coach"), porque las
// tareas las da ella en la sesión. Eso lo decide el servidor en lib/acompanamiento.js, no la página.
//
// Soltar (`entregada`) es lo que hace que el participante vea la tarea: hasta entonces es un
// borrador de ella. Con `persona` y `semana` en vez de `id` se suelta una semana entera de una, que
// es como las va a dar.
import {
  borrarTarea, crearTarea, editarTarea, entregarSemana, entregarTarea, hayBase, marcarTarea,
  quienEs, tokenDeCookie,
} from "../../../lib/acompanamiento";

export default async function handler(req, res) {
  if (!hayBase()) return res.status(503).json({ error: "La base no está disponible." });
  res.setHeader("Cache-Control", "no-store");

  let yo;
  try {
    yo = await quienEs(tokenDeCookie(req));
  } catch (e) {
    console.error("acompanamiento/tarea (sesión):", e.message);
    return res.status(500).json({ error: "No pude guardar el cambio." });
  }
  if (!yo) return res.status(401).json({ error: "Entrá con tu mail y tu clave." });

  const b = req.body || {};
  const id = String(b.id || "").slice(0, 60);
  const texto = typeof b.texto === "string" ? b.texto.trim().slice(0, 1000) : undefined;
  // El detalle crece reunión a reunión, así que tiene lugar de sobra para notas y links.
  const detalle = typeof b.detalle === "string" ? b.detalle.slice(0, 8000) : undefined;

  try {
    if (req.method === "PATCH") {
      // Dos pedidos distintos por el mismo verbo: tildar (hecha) y corregir (texto / fecha / semana).
      if (typeof b.hecha === "boolean") {
        const t = await marcarTarea(yo, id, b.hecha);
        return t ? res.status(200).json({ ok: true, tarea: t }) : res.status(404).json({ error: "Esa tarea no es tuya." });
      }
      if (typeof b.entregada === "boolean") {
        if (b.persona && b.semana !== undefined) {
          const r = await entregarSemana(yo, String(b.persona).slice(0, 60), b.semana);
          return r ? res.status(200).json({ ok: true, ...r }) : res.status(403).json({ error: "Las tareas las suelta Cande." });
        }
        const t = await entregarTarea(yo, id, b.entregada);
        return t ? res.status(200).json({ ok: true, tarea: t }) : res.status(403).json({ error: "Las tareas las suelta Cande." });
      }
      const t = await editarTarea(yo, id, {
        texto, detalle, vence: b.vence, semana: b.semana,
        imprescindible: typeof b.imprescindible === "boolean" ? b.imprescindible : undefined,
      });
      return t ? res.status(200).json({ ok: true, tarea: t }) : res.status(403).json({ error: "Las tareas las edita Cande." });
    }

    if (req.method === "POST") {
      if (!texto) return res.status(400).json({ error: "Escribí qué tiene que hacer." });
      const t = await crearTarea(yo, { persona: String(b.persona || "").slice(0, 60), texto, detalle, vence: b.vence, semana: b.semana });
      return t ? res.status(200).json({ ok: true, tarea: t }) : res.status(403).json({ error: "Las tareas las carga Cande." });
    }

    if (req.method === "DELETE") {
      const fue = await borrarTarea(yo, id);
      return fue ? res.status(200).json({ ok: true }) : res.status(403).json({ error: "Las tareas las borra Cande." });
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    console.error("acompanamiento/tarea:", e.message);
    return res.status(500).json({ error: "No pude guardar el cambio." });
  }
}
