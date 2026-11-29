// Lo que ve el que está adentro: él mismo, a quién puede ver y las tareas.
//
// El filtro de quién ve a quién está en panelDe(), en el servidor. Un participante no recibe las
// tareas del otro ni en el JSON: no alcanza con esconderlas en la pantalla.
import { hayBase, panelDe, quienEs, tokenDeCookie } from "../../../lib/acompanamiento";

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  if (!hayBase()) return res.status(503).json({ error: "La base no está disponible." });
  // Esto cambia con cada marca que pone cualquiera de los dos: no se guarda en ningún caché.
  res.setHeader("Cache-Control", "no-store");
  try {
    const yo = await quienEs(tokenDeCookie(req));
    if (!yo) return res.status(401).json({ error: "Entrá con tu mail y tu clave." });
    return res.status(200).json(await panelDe(yo));
  } catch (e) {
    console.error("acompanamiento/datos:", e.message);
    return res.status(500).json({ error: "No pude traer las tareas." });
  }
}
