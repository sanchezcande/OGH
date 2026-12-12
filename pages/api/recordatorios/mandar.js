// El cron que manda los recordatorios de llamada. Vercel lo llama cada 15 minutos.
//
// 23/11/2026: tres plantones en un día. La agenda de Google ya avisa por mail un día antes y no
// alcanza, así que una hora antes sale un mensaje por Instagram, que es donde esta gente contesta.
// El texto es fijo (lib/recordatorioLlamada.js): no pasa por el modelo, no inventa nada.
//
// Apagado de fábrica. Se prende con dm_config "recordatorios" = { "activo": true }, cuando Cande
// aprueba el texto: nada sale hacia una persona sin que ella lo diga.
//
// Si la ventana de 24 horas de Instagram se va a cerrar antes de la hora del recordatorio, sale un
// aviso previo antes de que se cierre (12/12, Fernando David). Si la reserva no trae usuario o el
// usuario no aparece, se busca la charla por el nombre. Lo que igual no sale queda anotado con el
// motivo y le llega el aviso a Cande, que todavía puede escribirle ella.
import { avisarDm, envio } from "../../../lib/dm/armado";
import { leerConfig } from "../../../lib/dm/base";
import {
  leToca, textosDelPrevio, textosDelRecordatorio, tocaPrevio,
} from "../../../lib/recordatorioLlamada";
import {
  borrarViejos, buscarContacto, marcar, paraMandar, paraPrevio, tomar, tomarPrevio, ultimoDelLead, vencer,
} from "../../../lib/dm/recordatoriosBase";

const POR_CORRIDA = 10;

export default async function handler(req, res) {
  const s = process.env.CRON_SECRET;
  if (!s || req.headers.authorization !== `Bearer ${s}`) return res.status(401).json({ error: "no" });
  if (!process.env.POSTGRES_URL) return res.status(200).json({ ok: true, mandados: 0 });

  const ajuste = await leerConfig("recordatorios");
  if (ajuste?.activo !== true) return res.status(200).json({ ok: true, mandados: 0, motivo: "apagado" });

  await vencer();
  const filas = await paraMandar(POR_CORRIDA);
  let mandados = 0;
  const sinSalir = [];

  // El aviso previo (12/12): si la ventana de 24 h se cierra antes del recordatorio de siempre, sale
  // uno antes de que se cierre. Ver tocaPrevio() en lib/recordatorioLlamada.js.
  let previos = 0;
  for (const f of await paraPrevio()) {
    try {
      const contacto = f.contacto || (await buscarContacto(f));
      if (!contacto) continue;
      const ultimo = await ultimoDelLead(contacto);
      if (!tocaPrevio({ ultimoDelLead: ultimo, mandarA: f.mandar_a, cuando: f.cuando })) continue;
      if (!(await tomarPrevio(f.uid, contacto))) continue;
      const r = await envio.mandarTextos(contacto, textosDelPrevio(f.nombre, f.link, f.cuando));
      if (r.ok || r.incierto) previos += 1;
      else sinSalir.push({ nombre: f.nombre, motivo: `aviso previo: ${r.error || "no salió"}` });
    } catch (e) {
      console.error("recordatorios: aviso previo", f.uid, e.message);
    }
  }

  for (const f of filas) {
    if (!leToca(f)) continue;
    const usuario = String(f.usuario || "").trim();
    let contacto = null;
    try {
      contacto = await buscarContacto({ usuario, nombre: f.nombre });
    } catch (e) {
      await marcar(f.uid, "error", `no se pudo buscar el contacto: ${e.message}`);
      continue;
    }
    if (!contacto) {
      if (!usuario) {
        await marcar(f.uid, "sin_usuario", "la reserva no trae usuario de Instagram y el nombre no da con una charla");
        sinSalir.push({ nombre: f.nombre, motivo: "sin usuario de Instagram" });
        continue;
      }
      // Puede aparecer más tarde (el agente lo da de alta cuando escribe): la fila queda viva.
      await marcar(f.uid, "sin_contacto", `no hay charla con @${usuario}`);
      sinSalir.push({ nombre: f.nombre, motivo: `no hay charla con @${usuario}` });
      continue;
    }
    if (!(await tomar(f.uid))) continue;
    try {
      const r = await envio.mandarTextos(contacto, textosDelRecordatorio(f.nombre, f.link));
      if (r.ok || r.incierto) {
        await marcar(f.uid, "mandado", r.por || null, contacto);
        mandados += 1;
      } else if (f.previo) {
        // Ya le llegó el aviso previo y la ventana se cerró: no es un recordatorio perdido.
        await marcar(f.uid, "mandado", `solo el aviso previo (${r.error || "ventana cerrada"})`, contacto);
      } else {
        await marcar(f.uid, "error", r.error || "no salió", contacto);
        sinSalir.push({ nombre: f.nombre, motivo: r.error || "no salió" });
      }
    } catch (e) {
      await marcar(f.uid, "error", String(e.message || e), contacto);
      sinSalir.push({ nombre: f.nombre, motivo: String(e.message || e).slice(0, 120) });
    }
  }

  // Lo que no salió se lo decimos a Cande UNA vez, con nombre y motivo: todavía está a tiempo de
  // escribirle ella antes de la llamada.
  if (sinSalir.length) {
    try {
      await avisarDm("Recordatorio de llamada sin salir", {
        Quien: sinSalir.map((x) => `${x.nombre || "?"} (${x.motivo})`).join(" · "),
      }, { contestable: false });
    } catch (e) {
      console.error("recordatorios: no se pudo avisar", e.message);
    }
  }
  try {
    await borrarViejos();
  } catch (e) {
    console.error("recordatorios: no se pudo borrar lo viejo", e.message);
  }
  return res.status(200).json({ ok: true, mandados, previos, sin_salir: sinSalir.length });
}

export const config = { maxDuration: 120 };
