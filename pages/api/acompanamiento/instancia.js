// Las instancias de una postulación: la línea de tiempo del proceso.
//
// 02/12, Cande: "que se pueda poner la fecha en la cual se programa el siguiente paso y qué es". El
// estado de la postulación dice DÓNDE está; esto dice qué pasó y qué viene, con fecha. La fecha de
// inicio es la de la postulación, que ya estaba.
//
// UNA SOLA fecha por instancia, no dos: "inmediatamente pasa la fecha ya queda como la fecha que
// pasó". Lo que está de hoy en adelante es agenda; lo que quedó atrás, pasó.
//
// `cuando` se puede vaciar mandando "" o null: una entrevista se cae y hay que desagendarla. Va tal
// cual al lib, que distingue "no lo toques" (undefined) de "vacialo".
import {
  borrarInstancia, crearInstancia, editarInstancia, hayBase, quienEs, tokenDeCookie,
} from "../../../lib/acompanamiento";

export default async function handler(req, res) {
  if (!hayBase()) return res.status(503).json({ error: "La base no está disponible." });
  res.setHeader("Cache-Control", "no-store");

  let yo;
  try {
    yo = await quienEs(tokenDeCookie(req));
  } catch (e) {
    console.error("acompanamiento/instancia (sesión):", e.message);
    return res.status(500).json({ error: "No pude guardar el cambio." });
  }
  if (!yo) return res.status(401).json({ error: "Entrá con tu mail y tu clave." });

  const b = req.body || {};
  const id = String(b.id || "").slice(0, 60);
  const datos = {
    que: typeof b.que === "string" ? b.que.trim().slice(0, 60) : undefined,
    cuando: b.cuando,
  };
  const noEsTuyo = { error: "Esa postulación no es tuya." };

  try {
    if (req.method === "POST") {
      if (!datos.que) return res.status(400).json({ error: "Decime qué instancia es." });
      const i = await crearInstancia(yo, {
        postulacion: String(b.postulacion || "").slice(0, 60),
        ...datos,
      });
      return i ? res.status(200).json({ ok: true, instancia: i }) : res.status(403).json(noEsTuyo);
    }
    if (req.method === "PATCH") {
      const i = await editarInstancia(yo, id, datos);
      return i ? res.status(200).json({ ok: true, instancia: i }) : res.status(403).json(noEsTuyo);
    }
    if (req.method === "DELETE") {
      const fue = await borrarInstancia(yo, id);
      return fue ? res.status(200).json({ ok: true }) : res.status(403).json(noEsTuyo);
    }
    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    console.error("acompanamiento/instancia:", e.message);
    return res.status(500).json({ error: "No pude guardar el cambio." });
  }
}
