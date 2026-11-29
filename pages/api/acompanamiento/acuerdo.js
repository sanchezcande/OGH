// El link del acuerdo firmado de cada persona. Lo pega Cande, lo abre la persona.
//
// Pidió que el acuerdo firmado quedara colgado acá, al lado de las tareas, para no buscarlo en
// WhatsApp cada vez. El link va a salir de SignWell.
import { guardarAcuerdo, hayBase, quienEs, tokenDeCookie } from "../../../lib/acompanamiento";

export default async function handler(req, res) {
  if (req.method !== "PATCH" && req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  if (!hayBase()) return res.status(503).json({ error: "La base no está disponible." });
  res.setHeader("Cache-Control", "no-store");

  try {
    const yo = await quienEs(tokenDeCookie(req));
    if (!yo) return res.status(401).json({ error: "Entrá con tu mail y tu clave." });
    const persona = String(req.body?.persona || "").slice(0, 60);
    const r = await guardarAcuerdo(yo, persona, String(req.body?.acuerdo || "").slice(0, 1000));
    if (!r) return res.status(403).json({ error: "El acuerdo lo carga Cande." });
    if (r.error) return res.status(400).json({ error: r.error });
    return res.status(200).json({ ok: true, ...r });
  } catch (e) {
    console.error("acompanamiento/acuerdo:", e.message);
    return res.status(500).json({ error: "No pude guardar el link." });
  }
}
