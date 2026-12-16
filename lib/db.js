// Conexión a Postgres. La usa el formulario de /devs.
//
// @vercel/postgres lee POSTGRES_URL del entorno solo. Si la base todavía no está
// creada, esto NO tiene que romper el formulario: preferimos guardar el lead por
// mail antes que perderlo por un problema de infraestructura.
import { sql } from "@vercel/postgres";
import { idDeCharla } from "./dm/linkFormulario";

export const hayBase = () => Boolean(process.env.POSTGRES_URL);

/** Crea la tabla si no existe. Es idempotente, se puede llamar en cada request. */
export async function asegurarTabla() {
  await sql`
    CREATE TABLE IF NOT EXISTS leads_devs (
      id          SERIAL PRIMARY KEY,
      nombre      TEXT NOT NULL,
      email       TEXT NOT NULL,
      seniority   TEXT,
      buscando    TEXT,
      trabado_en  TEXT,
      origen      TEXT,
      compro      BOOLEAN NOT NULL DEFAULT FALSE,
      creado      TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  // Un mail no puede entrar dos veces. Sin esto, el que recarga la página de
  // gracias te ensucia la base con duplicados.
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS leads_devs_email_idx ON leads_devs (lower(email))`;
}

export async function guardarLead({ nombre, email, seniority, buscando, trabadoEn, origen }) {
  await asegurarTabla();
  const { rows } = await sql`
    INSERT INTO leads_devs (nombre, email, seniority, buscando, trabado_en, origen)
    VALUES (${nombre}, ${email}, ${seniority || null}, ${buscando || null},
            ${trabadoEn || null}, ${origen || null})
    ON CONFLICT (lower(email)) DO UPDATE
      SET nombre = EXCLUDED.nombre,
          seniority = COALESCE(EXCLUDED.seniority, leads_devs.seniority),
          buscando = COALESCE(EXCLUDED.buscando, leads_devs.buscando),
          trabado_en = COALESCE(EXCLUDED.trabado_en, leads_devs.trabado_en)
    RETURNING id, creado`;
  return rows[0];
}

export async function asegurarTablaCalc() {
  await sql`
    CREATE TABLE IF NOT EXISTS leads_calculadora (
      id            SERIAL PRIMARY KEY,
      nombre        TEXT NOT NULL,
      email         TEXT NOT NULL,
      team_size     TEXT,
      salary        TEXT,
      industry      TEXT,
      tasks         TEXT,
      hours_lost    NUMERIC,
      monthly_cost  NUMERIC,
      savings       NUMERIC,
      creado        TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
}

/** Acá NO deduplicamos por mail: si alguien corre la calculadora dos veces con
 *  respuestas distintas, las dos corridas son información que vale. */
export async function guardarLeadCalc(d) {
  await asegurarTablaCalc();
  const tareas = Array.isArray(d.tasks) ? d.tasks.join(", ") : (d.tasks || null);
  const num = (v) => (v === undefined || v === null || v === "" ? null : Number(v));
  const { rows } = await sql`
    INSERT INTO leads_calculadora
      (nombre, email, team_size, salary, industry, tasks, hours_lost, monthly_cost, savings)
    VALUES (${d.name}, ${d.email}, ${d.teamSize || null}, ${d.salary || null},
            ${d.industry || null}, ${tareas}, ${num(d.hoursLost)},
            ${num(d.monthlyCost)}, ${num(d.potentialSavings)})
    RETURNING id, creado`;
  return rows[0];
}

export async function asegurarTablaRed() {
  await sql`
    CREATE TABLE IF NOT EXISTS red_devs (
      id              SERIAL PRIMARY KEY,
      nombre          TEXT NOT NULL,
      email           TEXT,
      pais            TEXT,
      roles           TEXT,
      rol_principal   TEXT,
      seniority       TEXT,
      experiencia     TEXT,
      stack           TEXT,
      cuando_arrancas TEXT,
      dedicacion      TEXT,
      tarifa          TEXT,
      situacion       TEXT,
      ingles          TEXT,
      clientes_ext    TEXT,
      como_llegaste   TEXT,
      linkedin        TEXT,
      github          TEXT,
      cv_url          TEXT,
      proyecto        TEXT,
      idiomas         TEXT,
      whatsapp        TEXT,
      telegram        TEXT,
      video           TEXT,
      trabado_en      TEXT,
      creado          TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  // Índice parcial: el que se anota por el formulario no puede entrar dos veces con
  // el mismo mail, pero los candidatos que busca Cande a mano muchas veces todavía no
  // tienen mail, y con un UNIQUE común solo podría cargar uno.
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS red_devs_email_idx
            ON red_devs (lower(email)) WHERE email IS NOT NULL`;
  await sql`ALTER TABLE red_devs ALTER COLUMN email DROP NOT NULL`;
  await sql`ALTER TABLE red_devs ADD COLUMN IF NOT EXISTS origen TEXT`;
  await sql`ALTER TABLE red_devs ADD COLUMN IF NOT EXISTS nota TEXT`;
  // Datos del pipeline de búsqueda: en qué está cada uno, el puntaje de la
  // entrevista y el CV. No vienen del formulario, los carga ella.
  await sql`ALTER TABLE red_devs ADD COLUMN IF NOT EXISTS estado TEXT`;
  await sql`ALTER TABLE red_devs ADD COLUMN IF NOT EXISTS score NUMERIC`;
  await sql`ALTER TABLE red_devs ADD COLUMN IF NOT EXISTS cv_archivo TEXT`;
  // De qué charla de Instagram vino (20/10): el id del contacto del agente de DM que trae el link del
  // formulario (?ig=, lib/dm/linkFormulario.js). Vacío: llegó por otro lado. En el primer minuto después del
  // deploy la pueden querer crear dos funciones a la vez (dos personas llenando el formulario). Postgres las
  // pone en fila (el ALTER traba la tabla) y la segunda ve la columna hecha y sigue; si igual tira que ya
  // existe, se sigue también, como con el índice de dm_salidas en lib/dm/base.js: esa persona no puede
  // quedar sin guardar por una columna que ya está.
  await sql`ALTER TABLE red_devs ADD COLUMN IF NOT EXISTS ig_contacto TEXT`.catch(yaEstaba);
  // Por qué puerta entró al formulario (24/10/2026). El ?de= ya se medía en funnel_eventos, pero ahí
  // nadie tiene nombre: no se podía cruzar un lead ni una compra con la puerta que lo trajo. Acá sí,
  // y como `compras` se junta por email, también dice qué puerta trae compradores. Ver lib/origenForm.js.
  await sql`ALTER TABLE red_devs ADD COLUMN IF NOT EXISTS puerta TEXT`.catch(yaEstaba);
  // El id anónimo del navegador (lib/embudo.js, `ogh_sid`), que es el MISMO que firma cada fila de
  // funnel_eventos (10/11). Sin esto no se puede saber quién es el que tocó pagar y no pagó:
  // funnel_eventos tiene fase, sid y fecha, y nada más, así que los 41 abandonos de pago de los
  // últimos 30 días no tenían nombre ni forma de contacto. Con el sid acá, cada evento del embudo
  // se ata a una ficha que ya trae mail, WhatsApp, Telegram y la charla de Instagram.
  // No es un dato personal: es un número al azar del navegador. Sirve solo para unir las dos puntas.
  await sql`ALTER TABLE red_devs ADD COLUMN IF NOT EXISTS sid TEXT`.catch(yaEstaba);
  await sql`CREATE INDEX IF NOT EXISTS red_devs_sid_idx ON red_devs (sid) WHERE sid IS NOT NULL`.catch(yaEstaba);
}

/** Lo que tira Postgres cuando otra función creó lo mismo un instante antes. Cualquier otro error sigue de largo. */
function yaEstaba(e) {
  if (!["42701", "23505", "42P07"].includes(e?.code)) throw e;
}

/**
 * Un dev que se anota dos veces actualiza su ficha en vez de duplicarse. Devuelve { id, creado, ig_compartido }:
 * ig_compartido, si el id de charla con el que vino (ig_contacto) ya está en la ficha de otro mail.
 */
/** El sid del navegador como lo manda la página: hasta 40 caracteres de letras y números (lo arma
 *  `sid()` en lib/embudo.js con Math.random y la fecha en base 36). Cualquier otra cosa es texto de
 *  afuera y no entra en la base. */
export function sidDeLead(valor) {
  // Solo texto, como idDeCharla en lib/dm/linkFormulario.js: lo que llega al cuerpo del formulario
  // es JSON de una API pública y un número que "parece" un sid no es uno de los nuestros.
  if (typeof valor !== "string") return null;
  const s = valor.trim();
  return /^[a-z0-9]{8,40}$/i.test(s) ? s : null;
}

/**
 * Lo que la persona puso en "País y ciudad" del formulario, buscándola por la charla de Instagram
 * con la que le llegó el link (`red_devs.ig_contacto`).
 *
 * Para qué: /comprar no tiene que volver a preguntarle el país a alguien que YA lo contestó en el
 * formulario (Cande, 10/11: "qué es ese form aparte, agregalo al form normal"). El formulario lo
 * pide obligatorio desde siempre, así que preguntarlo de nuevo antes de pagar es un paso de más
 * justo donde menos se lo banca.
 *
 * Devuelve el texto tal cual lo escribió, o null. Nunca tira: sin base, sin id o sin fila devuelve
 * null y la página cae en el país que trae Vercel, como si no supiéramos nada.
 */
export async function paisDelLead(ig) {
  const charla = idDeCharla(ig);
  if (!process.env.POSTGRES_URL || !charla) return null;
  try {
    const { rows } = await sql`
      SELECT pais FROM red_devs WHERE ig_contacto = ${charla} ORDER BY creado DESC LIMIT 1`;
    return rows[0]?.pais || null;
  } catch (e) {
    console.error("paisDelLead:", e.message);
    return null;
  }
}


/**
 * Quién es la persona detrás de un clic de pago, para el aviso de Telegram cuando el pago en pesos
 * falla (16/11: Cande vio "Alguien quiso pagar en pesos y no pudo" y no tenía a quién escribirle).
 * Une por el sid del navegador (red_devs.sid) o por el id de la charla de Instagram. Nunca tira.
 */
export async function quienPaga({ sid, ig } = {}) {
  const s = String(sid || "").slice(0, 60);
  const charla = idDeCharla(ig);
  if (!process.env.POSTGRES_URL || (!s && !charla)) return {};
  try {
    const { rows } = await sql`
      SELECT nombre, email, pais, whatsapp, ig_contacto FROM red_devs
      WHERE (${s} <> '' AND sid = ${s}) OR (${charla || ""} <> '' AND ig_contacto = ${charla || ""})
      ORDER BY creado DESC LIMIT 1`;
    const contacto = rows[0]?.ig_contacto || charla;
    let usuario = null;
    if (contacto) {
      const c = await sql`SELECT ig_usuario FROM dm_contactos WHERE id = ${contacto} LIMIT 1`;
      usuario = c.rows[0]?.ig_usuario || null;
    }
    return { nombre: rows[0]?.nombre, email: rows[0]?.email, pais: rows[0]?.pais,
             whatsapp: rows[0]?.whatsapp, instagram: usuario ? "@" + usuario : null };
  } catch (e) {
    console.error("quienPaga:", e.message);
    return {};
  }
}

export async function guardarDev(d) {
  await asegurarTablaRed();
  const lista = (v) => (Array.isArray(v) && v.length ? v.join(", ") : null);
  // "Otro" se guarda pegado a la lista, si no se pierde lo que escribió a mano.
  const conOtro = (arr, otro) => {
    const l = Array.isArray(arr) ? arr.filter((x) => x !== "Otro") : [];
    if (otro) l.push(otro);
    return l.length ? l.join(", ") : null;
  };
  const idiomas = (d.idiomas || [])
    .map((i) => `${i}${d.idiomasNivel?.[i] ? ` (${d.idiomasNivel[i]})` : ""}`)
    .join(", ") || null;

  const { rows } = await sql`
    INSERT INTO red_devs (nombre, email, pais, roles, rol_principal, seniority, experiencia,
      stack, cuando_arrancas, dedicacion, tarifa, situacion, ingles, clientes_ext,
      como_llegaste, linkedin, github, cv_url, proyecto, idiomas, whatsapp, telegram,
      video, trabado_en, origen, nota, ig_contacto, puerta, sid)
    VALUES (${d.nombre}, ${d.email}, ${d.pais || null},
      ${conOtro(d.roles, d.rolOtro)}, ${d.rolPrincipal || null}, ${d.seniority || null},
      ${d.experiencia || null}, ${conOtro(d.stack, d.stackOtro)},
      ${d.cuandoArrancas || null}, ${d.dedicacion || null}, ${d.tarifa || null},
      ${d.situacion || null}, ${d.ingles || null}, ${d.clientesExt || null},
      ${d.comoLlegaste || null}, ${d.linkedin || null}, ${d.github || null},
      ${d.cv || null}, ${d.proyecto || null}, ${idiomas},
      ${d.whatsapp || null}, ${d.telegram || null}, ${d.video || null}, ${d.trabadoEn || null},
      ${d.origen || 'formulario'}, ${d.nota || null}, ${idDeCharla(d.ig)}, ${d.puerta || null},
      ${sidDeLead(d.sid)})
    ON CONFLICT (lower(email)) WHERE email IS NOT NULL DO UPDATE SET
      nombre = EXCLUDED.nombre, pais = EXCLUDED.pais, roles = EXCLUDED.roles,
      rol_principal = EXCLUDED.rol_principal, seniority = EXCLUDED.seniority,
      experiencia = EXCLUDED.experiencia, stack = EXCLUDED.stack,
      cuando_arrancas = EXCLUDED.cuando_arrancas, dedicacion = EXCLUDED.dedicacion,
      tarifa = EXCLUDED.tarifa, situacion = EXCLUDED.situacion, ingles = EXCLUDED.ingles,
      clientes_ext = EXCLUDED.clientes_ext, como_llegaste = EXCLUDED.como_llegaste,
      linkedin = EXCLUDED.linkedin, github = EXCLUDED.github,
      cv_url = COALESCE(EXCLUDED.cv_url, red_devs.cv_url),
      proyecto = EXCLUDED.proyecto, idiomas = EXCLUDED.idiomas,
      whatsapp = EXCLUDED.whatsapp, telegram = EXCLUDED.telegram,
      video = EXCLUDED.video, trabado_en = EXCLUDED.trabado_en,
      nota = COALESCE(EXCLUDED.nota, red_devs.nota),
      -- Si vuelve a llenarlo sin el link de la charla, no se pierde de dónde vino la primera vez.
      ig_contacto = COALESCE(EXCLUDED.ig_contacto, red_devs.ig_contacto),
      -- La puerta es la PRIMERA por la que entró: si vuelve a llenarlo desde otro link, no se pisa.
      puerta = COALESCE(red_devs.puerta, EXCLUDED.puerta),
      -- El sid, al revés que la puerta: vale el ÚLTIMO. Es el navegador en el que está ahora, que es
      -- de donde van a salir los eventos de pago. Si vuelve sin sid, se conserva el que había.
      sid = COALESCE(EXCLUDED.sid, red_devs.sid),
      creado = NOW()
    RETURNING id, creado,
      -- El link de esa charla ya lo usó otro mail (otra fila: la misma persona actualiza la suya). Lo más probable es
      -- que el lead lo haya reenviado: /api/devs-red no le deja a la charla la nota del formulario y el aviso lo dice.
      EXISTS (SELECT 1 FROM red_devs o WHERE o.ig_contacto = red_devs.ig_contacto AND o.id <> red_devs.id) AS ig_compartido`;
  return rows[0];
}

// ——— Embudo de devs: eventos anónimos para ver dónde se pierde la gente ———
// sid = id aleatorio por navegador (localStorage), sin ningún dato personal.
export async function guardarEvento(fase, sid) {
  await sql`CREATE TABLE IF NOT EXISTS funnel_eventos (
    id SERIAL PRIMARY KEY, fase TEXT NOT NULL, sid TEXT,
    creado TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
  await sql`INSERT INTO funnel_eventos (fase, sid) VALUES (${fase}, ${sid || null})`;
}

export async function contarFunnel(dias = 30) {
  // Personas únicas (sid) por fase; el orden lo da el front.
  const { rows } = await sql`
    SELECT fase, COUNT(DISTINCT COALESCE(sid, id::text)) AS n
    FROM funnel_eventos
    WHERE creado > NOW() - make_interval(days => ${dias})
    GROUP BY fase`;
  return rows;
}

// ——— Calificación antes de la llamada de 15 minutos (15/12/2026) ———
// Las respuestas de /15min. Ver lib/calificacion.js para el porqué de cada pregunta.
//
// El email se pide acá aunque Google lo vuelva a pedir en la reserva: es la ÚNICA llave que
// después junta esta fila con `compras` y con `red_devs`. Sin él, "métricas de todo" se queda en
// contar formularios. El sid del navegador se guarda igual, para el que no llegue a reservar.
export async function tablaCalificacion() {
  await sql`CREATE TABLE IF NOT EXISTS calificacion_llamada (
    id SERIAL PRIMARY KEY,
    nombre      TEXT,
    email       TEXT,
    telefono    TEXT,
    cuando      TEXT NOT NULL,
    probado     TEXT[] NOT NULL,
    invertir    TEXT NOT NULL,
    canal       TEXT,
    semaforo    TEXT NOT NULL,
    sid         TEXT,
    ig_contacto TEXT,
    creado      TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
  await sql`ALTER TABLE calificacion_llamada ADD COLUMN IF NOT EXISTS telefono TEXT`.catch(yaEstaba);
  await sql`CREATE INDEX IF NOT EXISTS calificacion_email_idx ON calificacion_llamada (lower(email))`.catch(yaEstaba);
}

/**
 * Guarda una calificación. Siempre inserta: si la misma persona la contesta dos veces, quedan las
 * dos, porque lo que cambió entre una y otra es justamente el dato (hoy "estoy juntando", en
 * febrero "sí"). El panel se queda con la última por email.
 */
export async function guardarCalificacion(d) {
  await tablaCalificacion();
  const { rows } = await sql`
    INSERT INTO calificacion_llamada (nombre, email, telefono, cuando, probado, invertir, canal, semaforo, sid, ig_contacto)
    VALUES (${d.nombre || null}, ${d.email || null}, ${d.telefono || null}, ${d.cuando}, ${d.probado}, ${d.invertir},
            ${d.canal || null}, ${d.semaforo}, ${sidDeLead(d.sid)}, ${idDeCharla(d.ig)})
    RETURNING id, creado`;
  return rows[0];
}

/**
 * Lo que Cande quiso ver: cuántos llegaron, de qué color, por qué canal, y cuántos de cada grupo
 * terminaron comprando. El cruce con `compras` es por email en minúsculas, igual que el del CRM.
 */
export async function contarCalificaciones(dias = 30) {
  await tablaCalificacion();
  const { rows } = await sql`
    WITH c AS (
      -- Una fila por persona. La llave es el mail cuando lo hay, y si no el navegador: desde el
      -- 16/12/2026 el mail puede faltar, porque a quien ya mandó el CV no se le vuelve a pedir.
      SELECT DISTINCT ON (COALESCE(lower(email), sid, id::text)) *
      FROM calificacion_llamada
      WHERE creado > NOW() - make_interval(days => ${dias})
      ORDER BY COALESCE(lower(email), sid, id::text), creado DESC)
    SELECT c.semaforo, c.canal, c.cuando, c.invertir,
           count(*)::int AS n,
           count(*) FILTER (WHERE p.email IS NOT NULL)::int AS compraron
    FROM c LEFT JOIN (SELECT DISTINCT lower(email) AS email FROM compras WHERE email IS NOT NULL) p
      ON p.email = lower(c.email)
    GROUP BY c.semaforo, c.canal, c.cuando, c.invertir
    ORDER BY n DESC`;
  return rows;
}
