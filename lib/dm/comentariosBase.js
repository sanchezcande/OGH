// La constancia de los comentarios ya contestados (30/10).
//
// Lo que no puede pasar es contestar dos veces. El 30/10 un envío a mano sin anotar casi hizo que
// el cron repitiera el mensaje, así que acá la anotación va ANTES del envío: tomarComentario mete
// la fila y si ya estaba no devuelve nada. Si la función se corta justo después de mandar, el
// comentario queda en "enviando" y nadie lo vuelve a tomar: peor que un lead sin respuesta es un
// lead con la misma respuesta dos veces.
//
// Tabla aparte de las de lib/dm/base.js y creada acá mismo (como dm_telegram_vistos): así esto no
// depende de tablas() ni toca la memoria del agente.
import { sql } from "@vercel/postgres";
import { TIPOS_APARTE } from "./comentarios";

let lista = false;
let conTipo = false;

/** La tabla tiene la columna tipo? Sin ella ENTREVISTA no se contesta: no habría cómo separarla de CV. */
export const conTipos = () => conTipo;

/**
 * ENTREVISTA, si está prendida en dm_config "comentarios": { desde, hasta } (lib/dm/comentarios.js,
 * comentariosParaContestar) o null. Solo con la columna tipo (después de tablaComentarios): sin ella el DM del webinar
 * se taparía con el de CV. La misma llave para el cron (pages/api/dm/comentarios.js) y el webhook (pages/api/ig/webhook.js).
 */
export function entrevistaPrendida(ajuste) {
  const e = ajuste?.entrevista;
  return e?.activo === true && conTipo ? { desde: e.desde || null, hasta: e.hasta || null } : null;
}

/**
 * TRABAJO ("comentá TRABAJO y te paso el link de la llamada"), si está prendido en dm_config "comentarios":
 * { desde, hasta } o null. Lo mismo que entrevistaPrendida, con su propia llave:
 * { ..., trabajo: { activo: true, desde: "<fecha ISO>" } }. Arranca apagado: lo prende Cande, porque esto le
 * escribe a personas reales.
 */
export function trabajoPrendido(ajuste) {
  const t = ajuste?.trabajo;
  return t?.activo === true && conTipo ? { desde: t.desde || null, hasta: t.hasta || null } : null;
}

/**
 * AUMENTO ("comentá AUMENTO", 22/12: el CTA nuevo para el dev que ya trabaja y quiere cobrar más), si está prendido en
 * dm_config "comentarios": { desde, hasta } o null. Lo mismo que trabajoPrendido, con su propia llave:
 * { ..., aumento: { activo: true, desde: "<fecha ISO>" } }. Arranca apagado: lo prende Cande, porque esto le escribe a
 * personas reales.
 */
export function aumentoPrendido(ajuste) {
  const a = ajuste?.aumento;
  return a?.activo === true && conTipo ? { desde: a.desde || null, hasta: a.hasta || null } : null;
}

/** Crea la tabla la primera vez. Dos funciones a la vez no se pisan (IF NOT EXISTS). */
export async function tablaComentarios() {
  if (lista) return;
  await sql`
    CREATE TABLE IF NOT EXISTS dm_comentarios (
      id       TEXT PRIMARY KEY,                 -- el id del comentario en Instagram
      medio    TEXT,                             -- el post o reel donde está
      usuario  TEXT,                             -- quién comentó (su usuario de Instagram)
      -- enviando (constancia de que iba a salir) | enviada | vencido (pasaron los 7 días)
      -- ya_contestado (Instagram no deja dos private replies al mismo comentario)
      -- sin_aceptar (el DM quedaría en una solicitud que Cande no aceptó: se reintenta
      --               pasadas SIN_ACEPTAR_HORAS, porque ella la acepta cuando la ve) | error
      -- ya_tenia (no se mandó: buscando su charla se vio que ya le habían contestado)
      -- en_duda (buscando su charla no se pudo saber: se vuelve a buscar pasadas DUDA_HORAS)
      estado   TEXT NOT NULL DEFAULT 'enviando',
      detalle  TEXT,
      ig_id    TEXT,                             -- el id de la persona, que devuelve el envío
      creado   TIMESTAMPTZ DEFAULT NOW(),
      enviado  TIMESTAMPTZ)`;
  // La respuesta pública de abajo del comentario (02/11): cuándo se tomó. Una por comentario. Si esto
  // fallara no puede llevarse puesto el DM con la lista: sin la columna solo no sale la respuesta
  // pública (tomarPublica falla y responderEnPublico lo atrapa).
  try {
    await sql`ALTER TABLE dm_comentarios ADD COLUMN IF NOT EXISTS publica TIMESTAMPTZ`;
  } catch (e) {
    console.error("dm: no pude agregar la columna publica a dm_comentarios:", e?.message || e);
  }
  // Qué pidió el comentario (22/11): "cv", "dev" o "entrevista". Las filas de antes quedan en null y cuentan como CV o
  // DEV, que es lo que eran. Hace falta para que el DM del webinar y el de CV no se tapen entre sí (usuariosConDm). Si
  // la columna no se puede agregar, CV y DEV siguen como estaban y ENTREVISTA no sale (conTipos).
  try {
    await sql`ALTER TABLE dm_comentarios ADD COLUMN IF NOT EXISTS tipo TEXT`;
    conTipo = true;
  } catch (e) {
    console.error("dm: no pude agregar la columna tipo a dm_comentarios:", e?.message || e);
  }
  lista = true;
}

/**
 * Toma el comentario para contestarlo: devuelve true si es nuestro y false si ya lo tenía alguien
 * (otra vuelta, otra función, o ya se contestó). Queda en "enviando" hasta que se sepa cómo salió.
 */
export async function tomarComentario(id, { medio = null, usuario = null, tipo = null } = {}) {
  const { rows } = conTipo
    ? await sql`
    INSERT INTO dm_comentarios (id, medio, usuario, tipo) VALUES (${String(id)}, ${medio}, ${usuario}, ${tipo})
    ON CONFLICT (id) DO UPDATE SET estado = 'enviando', enviado = NOW()
      WHERE dm_comentarios.estado = 'sin_aceptar'
        AND dm_comentarios.enviado < NOW() - make_interval(hours => ${SIN_ACEPTAR_HORAS}::int)
    RETURNING id`
    : await sql`
    INSERT INTO dm_comentarios (id, medio, usuario) VALUES (${String(id)}, ${medio}, ${usuario})
    ON CONFLICT (id) DO UPDATE SET estado = 'enviando', enviado = NOW()
      WHERE dm_comentarios.estado = 'sin_aceptar'
        AND dm_comentarios.enviado < NOW() - make_interval(hours => ${SIN_ACEPTAR_HORAS}::int)
    RETURNING id`;
  return rows.length > 0;
}

/**
 * Toma la respuesta pública de este comentario: true si es la primera vez y false si ya estaba
 * tomada (salió, o se intentó y falló: no se reintenta, ver responderEnPublico). Solo la toma un
 * comentario cuyo DM salió ("enviada").
 */
export async function tomarPublica(id) {
  const { rows } = await sql`
    UPDATE dm_comentarios SET publica = NOW()
    WHERE id = ${String(id)} AND estado = 'enviada' AND publica IS NULL
    RETURNING id`;
  return rows.length > 0;
}

/** Cómo salió: "enviada", "vencido", "ya_contestado", "sin_aceptar" o "error". */
export async function anotarComentario(id, estado, { detalle = null, igId = null } = {}) {
  await sql`
    UPDATE dm_comentarios
    SET estado = ${estado}, detalle = ${detalle ? String(detalle).slice(0, 300) : null},
        ig_id = COALESCE(${igId}, ig_id), enviado = NOW()
    WHERE id = ${String(id)}`;
}

/**
 * Suelta un comentario tomado que no se llegó a intentar (se cortó la vuelta antes de mandar): así
 * lo agarra la vuelta siguiente. Solo si sigue en "enviando": uno que ya salió no se suelta nunca.
 */
export async function soltarComentario(id) {
  await sql`DELETE FROM dm_comentarios WHERE id = ${String(id)} AND estado = 'enviando'`;
}

/** Cada cuánto se vuelve a buscar la charla de un comentario que quedó en duda. */
export const DUDA_HORAS = 6;

/**
 * Cada cuánto se reintenta un comentario cuyo DM caía en una solicitud sin aceptar.
 *
 * Eso no se arregla solo del lado del código: Instagram lo rechaza hasta que Cande acepta la
 * solicitud en la app, y el aviso que le llega dice justamente "aceptale la solicitud y le mando la
 * lista". Hasta hoy esa promesa era falsa: el comentario quedaba anotado y no se intentaba nunca
 * más, así que ella aceptaba y no pasaba nada. Tres horas da varias chances dentro de los 7 días de
 * la ventana sin gastar un intento por vuelta.
 */
export const SIN_ACEPTAR_HORAS = 3;

/**
 * De estos comentarios, los que ya están en la base: esos no se vuelven a mirar. Menos dos casos, que
 * vuelven a entrar porque lo que los frenaba se puede haber destrabado solo: los que quedaron en duda
 * hace más de DUDA_HORAS (les toca otra búsqueda) y los que cayeron en una solicitud sin aceptar hace
 * más de SIN_ACEPTAR_HORAS (Cande puede haberla aceptado). La ventana de 7 días da para varias.
 */
export async function comentariosEnLaBase(ids) {
  if (!ids?.length) return [];
  const { rows } = await sql`
    SELECT id FROM dm_comentarios
    WHERE id = ANY(${ids.map(String)}::text[])
      AND NOT (estado = 'en_duda' AND enviado < NOW() - make_interval(hours => ${DUDA_HORAS}::int))
      AND NOT (estado = 'sin_aceptar' AND enviado < NOW() - make_interval(hours => ${SIN_ACEPTAR_HORAS}::int))`;
  return rows.map((r) => r.id);
}

/**
 * De estos comentarios, los que vuelven a entrar porque su DM había caído en una solicitud sin
 * aceptar. Sirve para una sola cosa: si vuelve a fallar igual, NO avisarle a Cande de nuevo. El
 * primer aviso ya salió y repetirlo cada tres horas es ruido.
 */
export async function comentariosParaReintentar(ids) {
  if (!ids?.length) return [];
  const { rows } = await sql`
    SELECT id FROM dm_comentarios
    WHERE id = ANY(${ids.map(String)}::text[])
      AND estado = 'sin_aceptar'
      AND enviado < NOW() - make_interval(hours => ${SIN_ACEPTAR_HORAS}::int)`;
  return rows.map((r) => r.id);
}

/**
 * Anota un comentario que ya tenía su respuesta de otro lado (ManyChat, el agente o Cande), cuando eso
 * se averiguó buscando su charla de a una: así la vuelta siguiente no lo vuelve a buscar. Si ya
 * estaba en la base no se toca.
 */
export async function anotarYaContestado(id, { medio = null, usuario = null } = {}) {
  await sql`
    INSERT INTO dm_comentarios (id, medio, usuario, estado, enviado) VALUES (${String(id)}, ${medio}, ${usuario}, 'ya_tenia', NOW())
    ON CONFLICT (id) DO NOTHING`;
}

/**
 * Anota que buscando la charla de este comentario no se pudo saber si ya le contestaron (Instagram
 * falló, o la charla tiene más mensajes del lead de los que se leen). Así las vueltas siguientes no
 * gastan en él la búsqueda de a una, y pasadas DUDA_HORAS se vuelve a buscar. Uno que ya tiene otro
 * estado no se toca.
 */
export async function anotarEnDuda(id, { medio = null, usuario = null } = {}) {
  await sql`
    INSERT INTO dm_comentarios (id, medio, usuario, estado, enviado) VALUES (${String(id)}, ${medio}, ${usuario}, 'en_duda', NOW())
    ON CONFLICT (id) DO UPDATE SET enviado = NOW() WHERE dm_comentarios.estado = 'en_duda'`;
}

/**
 * Borra la duda de un comentario que, buscando de nuevo, resultó sin contestar: así tomarComentario lo
 * puede tomar. Solo si sigue "en_duda": nada que haya salido se borra.
 */
export async function soltarDuda(id) {
  await sql`DELETE FROM dm_comentarios WHERE id = ${String(id)} AND estado = 'en_duda'`;
}

/**
 * Los usuarios (en minúscula) que ya tienen su DM de CV por algún comentario: salió, estaba saliendo,
 * o Instagram dijo que ese comentario ya tenía su private reply. Al que comenta CV otra vez, en otro
 * reel, no se le manda de nuevo.
 *
 * Con `tipo` "entrevista", los que ya tienen el DM del webinar. Sin tipo, los de CV y DEV, como siempre (las filas sin
 * tipo son de antes y eran CV o DEV): el DM del webinar no cuenta como el de CV. Sin la columna tipo, la consulta de
 * siempre, y para ENTREVISTA nadie (el cron no la prende sin columna, ver conTipos).
 */
export async function usuariosConDm(tipo = null) {
  const suyo = TIPOS_APARTE.includes(tipo);
  if (suyo && !conTipo) return [];
  const { rows } = !conTipo
    ? await sql`
    SELECT DISTINCT LOWER(usuario) AS usuario FROM dm_comentarios
    WHERE usuario IS NOT NULL AND estado IN ('enviada', 'enviando', 'ya_contestado')`
    : suyo
      ? await sql`
    SELECT DISTINCT LOWER(usuario) AS usuario FROM dm_comentarios
    WHERE usuario IS NOT NULL AND estado IN ('enviada', 'enviando', 'ya_contestado') AND tipo = ${tipo}`
      : await sql`
    SELECT DISTINCT LOWER(usuario) AS usuario FROM dm_comentarios
    WHERE usuario IS NOT NULL AND estado IN ('enviada', 'enviando', 'ya_contestado')
      AND (tipo IS NULL OR tipo NOT IN ('entrevista', 'trabajo', 'aumento'))`;
  return rows.map((r) => r.usuario);
}

/**
 * Esta persona ya tiene su DM de CV por algún comentario? Es usuariosConDm para uno solo: lo que
 * mira el webhook (lib/dm/webhookIg.js), que atiende un comentario por vez y no necesita la lista
 * entera. Al que comenta CV otra vez, en otro reel, no se le manda de nuevo.
 *
 * Con `tipo` "entrevista", si ya tiene el DM del webinar; sin tipo, el de CV (el del webinar no cuenta), como usuariosConDm.
 */
export async function tieneDmDeCV(usuario, tipo = null) {
  const u = String(usuario || "").trim().toLowerCase();
  if (!u) return false;
  const suyo = TIPOS_APARTE.includes(tipo);
  if (suyo && !conTipo) return false;
  const { rows } = conTipo
    ? suyo
      ? await sql`
    SELECT 1 FROM dm_comentarios
    WHERE LOWER(usuario) = ${u} AND estado IN ('enviada', 'enviando', 'ya_contestado') AND tipo = ${tipo} LIMIT 1`
      : await sql`
    SELECT 1 FROM dm_comentarios
    WHERE LOWER(usuario) = ${u} AND estado IN ('enviada', 'enviando', 'ya_contestado')
      AND (tipo IS NULL OR tipo NOT IN ('entrevista', 'trabajo', 'aumento')) LIMIT 1`
    : await sql`
    SELECT 1 FROM dm_comentarios
    WHERE LOWER(usuario) = ${u} AND estado IN ('enviada', 'enviando', 'ya_contestado') LIMIT 1`;
  return rows.length > 0;
}

/** Cuántos comentarios hay por estado (para la respuesta del cron y el dashboard). */
export async function contarComentarios() {
  const { rows } = await sql`SELECT estado, COUNT(*)::int AS n FROM dm_comentarios GROUP BY estado`;
  return Object.fromEntries(rows.map((r) => [r.estado, r.n]));
}
