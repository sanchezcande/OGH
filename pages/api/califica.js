import { guardarCalificacion, hayBase, quienPaga } from "../../lib/db";
import { revisar } from "../../lib/antispam";
import { CUANDO, INVERTIR, CANAL, marcadas, normalizarTelefono, semaforo, telefonoValido, unaOpcion }
  from "../../lib/calificacion";
import { firmaValida } from "../../lib/dm/firmaIg";
import { firmaDeLink, idDeLink } from "../../lib/dm/linkFormulario";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Las respuestas de /15min, antes de que la persona vea la agenda de Google.
//
// Esta API NUNCA frena a nadie: conteste lo que conteste, el front lo manda igual a reservar.
// Cande (15/12): el que contesta mal reserva igual y le llega marcado en rojo, porque si se lo
// rebota no se entera nunca de cuántos eran ni de si el filtro está bien calibrado.
//
// Y si la base no contesta, tampoco frena: se pierde el dato, no la reserva. Mismo criterio que
// /15min tenía cuando era solo un redirect ("medir nunca puede romper el click").
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  // Son tres preguntas de opciones y, al que no conocemos, el WhatsApp: se llenan rápido, así que
  // el piso es de 2 segundos y no de 3 como el de /devs, que tiene 15 campos.
  const limpio = await revisar(req, { segundos: 2 });
  if (!limpio.ok) {
    if (limpio.callar) return res.status(200).json({ ok: true });
    return res.status(limpio.codigo).json({ error: limpio.error });
  }

  const d = req.body || {};
  const cuando = unaOpcion(CUANDO, d.cuando);
  const invertir = unaOpcion(INVERTIR, d.invertir);
  const probado = marcadas(d.probado);
  const canal = unaOpcion(CANAL, d.canal);
  // El mail NO se pide en pantalla desde el 16/12: lo pide Google en la reserva y no se puede
  // precargar. Acá se sigue aceptando por si algún día vuelve a venir en el cuerpo, pero el que
  // vale es el que resuelve el servidor más abajo con quienPaga().
  const email = String(d.email || "").trim().toLowerCase();

  // Las tres son obligatorias: un formulario de calificación con preguntas opcionales no califica
  // a nadie, porque el que no quiere contestar es justo el que hay que filtrar (Cande, 15/12).
  if (!cuando) return res.status(400).json({ error: "Falta contestar cuándo querés que esto cambie" });
  if (!probado.length) return res.status(400).json({ error: "Falta marcar qué probaste hasta ahora" });
  if (!invertir) return res.status(400).json({ error: "Falta la última pregunta" });
  // El mail puede no venir: desde el 16/12/2026 la página solo se lo pide al que no tenemos en
  // `red_devs` ("el mail también teóricamente, del form en el que mandan el cv"). Si viene, tiene
  // que ser un mail de verdad; si no viene, más abajo lo busca el servidor.
  if (email && !EMAIL_RE.test(email)) return res.status(400).json({ error: "Email inválido" });
  // El teléfono es el único canal que de verdad llega para el recordatorio de la llamada, y sin
  // código de país no se puede mandar: el país no se adivina (27/11). Así que se verifica acá, no
  // solo en la pantalla. Si no viene, abajo se busca el de su formulario de /devs.
  const telefono = normalizarTelefono(d.telefono);
  if (telefono && !telefonoValido(telefono)) {
    return res.status(400).json({ error: "Al WhatsApp le falta el código de país. Ejemplo: +54 (9) 11 5555 5555" });
  }

  // El id de la charla del agente de Instagram, si llegó con su link (/15min?ig=&f=). Solo entra si
  // la firma coincide: un número cambiado a mano no ata esta fila a ninguna charla.
  const igDelLink = idDeLink(d.ig);
  const ig = igDelLink && firmaValida(igDelLink, firmaDeLink(d.firma)) ? igDelLink : null;

  const color = semaforo({ cuando, probado, invertir });

  let guardado = false;
  if (hayBase()) {
    try {
      // El que ya mandó el CV no escribió su mail acá: se busca por el id del navegador o por la
      // charla de Instagram, igual que /api/pagar-pesos. Nunca vuelve al front.
      let mail = email;
      let tel = telefono;
      let nombre = String(d.nombre || "").trim().slice(0, 120) || null;
      if (!mail || !tel) {
        const q = await quienPaga({ sid: d.sid, ig });
        if (!mail && q?.email) mail = String(q.email).trim().toLowerCase();
        if (!tel && telefonoValido(q?.whatsapp)) tel = normalizarTelefono(q.whatsapp);
        if (!nombre && q?.nombre) nombre = String(q.nombre).trim().slice(0, 120);
      }
      await guardarCalificacion({ nombre, email: mail || null, telefono: tel || null,
        cuando, probado, invertir, canal, semaforo: color, sid: d.sid, ig });
      guardado = true;
    } catch (e) {
      console.error("califica: no pude guardar:", e.message);
    }
  }

  // El color vuelve al front solo para el log del servidor y las pruebas. La página no lo usa ni lo
  // muestra: al que contesta no se le dice de qué color salió.
  console.log(`califica: ${color}${guardado ? "" : " (NO guardado)"}`);
  return res.status(200).json({ ok: true, guardado, semaforo: color });
}
