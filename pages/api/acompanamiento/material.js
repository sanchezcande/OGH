// Los PDF de las sesiones: colgarlos de una ficha, sacarlos, y servirlos.
//
// 03/12, Cande: "tambien le subiria todos los pdfs que hago, a ambos". Hasta hoy se los mandaba por
// WhatsApp y a la semana estaban diez mensajes mas arriba.
//
// El GET es el que importa: el archivo vive en un blob PRIVADO (sin el token da 403), asi que la
// URL del blob no sale nunca al navegador. Esta ruta mira la cookie, se fija si esa persona puede
// ver ese PDF, y recien ahi lo baja con el token y lo devuelve. Un participante abre solo el suyo.
import {
  borrarMaterial, crearMaterial, hayBase, materialPara, quienEs, tokenDeCookie,
} from "../../../lib/acompanamiento";

// Un nombre de archivo para la cabecera: ASCII, porque un Content-Disposition con tildes lo
// rechazan algunos navegadores y el PDF se baja sin nombre.
const nombreSimple = (s) =>
  String(s || "material")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9 ._-]/g, "")
    .trim()
    .slice(0, 80) || "material";

export default async function handler(req, res) {
  if (!hayBase()) return res.status(503).json({ error: "La base no está disponible." });
  res.setHeader("Cache-Control", "no-store");

  let yo;
  try {
    yo = await quienEs(tokenDeCookie(req));
  } catch (e) {
    console.error("acompanamiento/material (sesión):", e.message);
    return res.status(500).json({ error: "No pude abrir el archivo." });
  }
  if (!yo) return res.status(401).json({ error: "Entrá con tu mail y tu clave." });

  try {
    if (req.method === "GET") {
      const m = await materialPara(yo, String(req.query.id || "").slice(0, 60));
      if (!m) return res.status(404).json({ error: "Ese archivo no está." });
      const r = await fetch(m.archivo, {
        headers: { Authorization: `Bearer ${process.env.BLOB_READ_WRITE_TOKEN}` },
      });
      if (!r.ok) {
        console.error("acompanamiento/material (blob):", r.status);
        return res.status(502).json({ error: "No pude traer el archivo." });
      }
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `inline; filename="${nombreSimple(m.titulo)}.pdf"`);
      return res.status(200).send(Buffer.from(await r.arrayBuffer()));
    }
    if (req.method === "POST") {
      const b = req.body || {};
      const m = await crearMaterial(yo, {
        persona: String(b.persona || "").slice(0, 60),
        titulo: String(b.titulo || "").slice(0, 120),
        archivo: String(b.archivo || "").slice(0, 1000),
        semana: b.semana,
      });
      return m
        ? res.status(200).json({ ok: true, material: m })
        : res.status(403).json({ error: "Los PDF los sube Cande." });
    }
    if (req.method === "DELETE") {
      const fue = await borrarMaterial(yo, String(req.body?.id || "").slice(0, 60));
      return fue
        ? res.status(200).json({ ok: true })
        : res.status(403).json({ error: "Los PDF los saca Cande." });
    }
    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    console.error("acompanamiento/material:", e.message);
    return res.status(500).json({ error: "No pude guardar el archivo." });
  }
}
