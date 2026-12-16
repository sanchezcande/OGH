import { hayBase, quienPaga } from "../../lib/db";
import { telefonoValido } from "../../lib/calificacion";
import { firmaValida } from "../../lib/dm/firmaIg";
import { firmaDeLink, idDeLink } from "../../lib/dm/linkFormulario";

// "Te conozco?" para /15min (16/12/2026).
//
// Cande: "el nombre ya lo tenemos", "el mail también teóricamente, del form en el que mandan el
// cv", "tienen que aparecer SOLO si agendan solo la reunion pero si vienen del form del cv se
// debería autocompletar". Así que la página pregunta primero si ya sabemos quién es, y recién si
// no sabemos le pide nombre y mail.
//
// Devuelve el NOMBRE DE PILA y nada más. El mail no sale nunca de acá: lo resuelve el servidor otra
// vez cuando guarda la respuesta (pages/api/califica.js), igual que /api/pagar-pesos. Un sid es un
// id al azar del navegador de esa persona, pero aun así no hay razón para mandarle un mail de
// vuelta a una pantalla.
export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  res.setHeader("Cache-Control", "no-store");

  if (!hayBase()) return res.status(200).json({ conocido: false, nombre: null, telefono: false });

  const id = idDeLink(req.query?.ig);
  const ig = id && firmaValida(id, firmaDeLink(req.query?.f)) ? id : null;

  try {
    const q = await quienPaga({ sid: req.query?.sid, ig });
    const nombre = String(q?.nombre || "").trim().split(/\s+/)[0] || null;
    // Conocido quiere decir que tenemos el mail, que es lo que hace que no haga falta pedírselo.
    // El teléfono va aparte: muchos de `red_devs` lo dejaron sin código de país, y uno así no sirve
    // para el recordatorio de WhatsApp, así que a esos hay que pedírselo igual.
    return res.status(200).json({
      conocido: Boolean(q?.email),
      nombre: q?.email ? nombre : null,
      telefono: telefonoValido(q?.whatsapp),
    });
  } catch (e) {
    console.error("te-conozco:", e.message);
    return res.status(200).json({ conocido: false, nombre: null, telefono: false });
  }
}
