// Salir: se borra la sesión de la base y se vacía la cookie.
import { cerrarSesion, cookieDeSesion, hayBase, tokenDeCookie } from "../../../lib/acompanamiento";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const token = tokenDeCookie(req);
  if (token && hayBase()) {
    try { await cerrarSesion(token); } catch (e) { console.error("acompanamiento/salir:", e.message); }
  }
  // La cookie se vacía igual aunque la base falle: el que apretó "salir" tiene que salir.
  res.setHeader("Set-Cookie", cookieDeSesion("", { dias: 0 }));
  return res.status(200).json({ ok: true });
}
