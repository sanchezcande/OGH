// El panel del acompañamiento 1 a 1: las tareas de cada semana, que marcan Cande y la persona.
//
// 29/11/2026. Hasta hoy las tareas de cada sesión vivían en un dossier HTML y en WhatsApp: nadie
// sabía qué estaba hecho, y una tarea que nadie revisa no es una tarea. Cande, textual: "estaría
// bueno que sea tipo una parte de opengatehub, no? y que tengan usuario y clave y que se recuerde
// en el browser o algo así, así la ingresan una sola vez".
//
// Por qué sesión en la base y no una cookie firmada: no hace falta inventar un secreto nuevo (uno
// más que se puede perder en un redeploy y dejar a los dos afuera), y si alguna vez hay que echar a
// alguien se borra la fila. La cookie lleva solo un número al azar; lo que vale está acá.
//
// Las fechas son de Argentina a propósito: Cande vive en Bali (11 h adelante) y los dos
// participantes están en Buenos Aires. Si "hoy" fuera el de ella, una tarea aparecería vencida un
// día antes de serlo. Ver `hoyAR`.
import { sql } from "@vercel/postgres";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "crypto";

export const COOKIE = "ogh_acomp";
/** 90 días: entran una sola vez, que es lo que pidió. */
export const DIAS_SESION = 90;

export const hayBase = () => Boolean(process.env.POSTGRES_URL);

// ——— Fechas ———

/** Hoy en Argentina, "YYYY-MM-DD". Es el día de los que usan esto, no el del servidor ni el de Bali. */
export function hoyAR(ahora = new Date()) {
  // en-CA da el ISO ya armado (2026-11-29), así no hay que pegar partes a mano.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
    year: "numeric", month: "2-digit", day: "2-digit",
  }).format(ahora);
}

/** Una fecha como la manda un <input type=date>, o null. Cualquier otra cosa no entra en la base. */
export function fechaValida(v) {
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(s + "T00:00:00Z");
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s ? null : s;
}

// ——— Claves ———

const SCRYPT = { N: 16384, r: 8, p: 1, largo: 64 };

/** El hash que se guarda. Nunca, en ningún caso, la clave en texto. */
export function hashearClave(clave) {
  const sal = randomBytes(16);
  const h = scryptSync(normal(clave), sal, SCRYPT.largo, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p });
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${sal.toString("hex")}$${h.toString("hex")}`;
}

/** Comparación en tiempo constante: el tiempo de la respuesta no tiene que decir nada de la clave. */
export function claveCoincide(clave, guardado) {
  try {
    const [algo, N, r, p, sal, esperado] = String(guardado || "").split("$");
    if (algo !== "scrypt" || !sal || !esperado) return false;
    const h = scryptSync(normal(clave), Buffer.from(sal, "hex"), Buffer.from(esperado, "hex").length,
      { N: Number(N), r: Number(r), p: Number(p) });
    const e = Buffer.from(esperado, "hex");
    return h.length === e.length && timingSafeEqual(h, e);
  } catch {
    return false;
  }
}

// NFKC: una clave con tilde escrita en la Mac y en el celular es la MISMA clave. Sin esto, la tecla
// muerta de un teclado y el acento compuesto del otro dan dos cadenas distintas y la misma persona
// entra en una y no en la otra.
const normal = (clave) => String(clave == null ? "" : clave).normalize("NFKC");

/** Una clave fácil de dictar por WhatsApp y difícil de adivinar: cuatro palabras y un número. */
export function claveNueva(palabras = PALABRAS) {
  const al = (n) => palabras[randomBytes(2).readUInt16BE(0) % palabras.length];
  const num = 100 + (randomBytes(2).readUInt16BE(0) % 900);
  return [al(), al(), al(), num].join("-");
}

// Palabras cortas, sin tildes y sin ñ: la clave se dicta por WhatsApp y se escribe en un celular.
const PALABRAS = ("roble cedro salto rio nube faro lazo trigo barro remo pino sauce cobre bruma " +
  "duna cresta surco musgo tinta vela grieta alba ambar brisa canto ciervo dorso espiga fresno " +
  "gema hielo junco lirio malva nardo olivo pampa quebracho ronda sierra tomillo urna viento").split(" ");

// ——— Tablas ———

/** Lo que tira Postgres cuando otra función creó lo mismo un instante antes (igual que en lib/db.js). */
function yaEstaba(e) {
  if (!["42701", "23505", "42P07"].includes(e?.code)) throw e;
}

// Las tablas, en UN SOLO viaje a la base.
//
// Antes esto eran once `await sql` en fila. Desde Bali cada viaje a Neon tarda de 300 a 1.700 ms,
// así que el panel tardaba diez o quince segundos en abrir y Cande lo dijo el 02/12: "tarda
// ochomil años en entrar". El tiempo no se iba en las consultas, se iba en la fila de ida y vuelta.
// Todo junto adentro de un DO es una sola sentencia, o sea un solo viaje, y sigue siendo idempotente
// porque cada paso lleva IF NOT EXISTS.
//
// Si agregás una tabla o una columna, va ACÁ ADENTRO. Un `await sql` suelto más arriba o más abajo
// le vuelve a sumar un viaje a cada arranque.
let listas = false;
export async function asegurarTablas() {
  if (listas) return;
  await sql`
    DO $pb$
    BEGIN
      CREATE TABLE IF NOT EXISTS acomp_personas (
        id        TEXT PRIMARY KEY,
        nombre    TEXT NOT NULL,
        email     TEXT NOT NULL,
        clave     TEXT NOT NULL,
        rol       TEXT NOT NULL DEFAULT 'participante',
        inicio    DATE,
        semanas   INTEGER NOT NULL DEFAULT 4,
        acuerdo   TEXT,
        creado    TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS acomp_personas_email_idx ON acomp_personas (lower(email));

      CREATE TABLE IF NOT EXISTS acomp_tareas (
        id        TEXT PRIMARY KEY,
        persona   TEXT NOT NULL REFERENCES acomp_personas(id) ON DELETE CASCADE,
        semana    INTEGER NOT NULL DEFAULT 1,
        texto     TEXT NOT NULL,
        vence     DATE,
        hecha     BOOLEAN NOT NULL DEFAULT FALSE,
        hecha_el  DATE,
        creado    TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS acomp_tareas_persona_idx ON acomp_tareas (persona);

      -- 29/11, lo que pidió al ver la primera versión: "me gustaría que estén los pasos generales
      -- como para tenerlo organizado yo e irles soltando a ellos las tareas y que se vayan
      -- agregando los detalles a medida que avanzamos en las reuniones".
      --
      --   entregada: una tarea nace en BORRADOR y solo la ve ella. Recién cuando la suelta la ve el
      --   participante. Así prepara la semana entera con tiempo y la va soltando tras cada sesión.
      --   detalle: la tarea no nace completa. Arranca con el título y después de cada reunión ella
      --   le suma notas y links. Es el campo que crece.
      --   imprescindible: lo que hay que hacer sí o sí esta semana contra lo que estaría bueno.
      --   Cande, 02/12: "pensemos para marcar imprescindible o deseable". Nace en TRUE: si ella la
      --   dio en la sesión es porque hay que hacerla, y lo deseable lo marca aparte.
      ALTER TABLE acomp_tareas ADD COLUMN IF NOT EXISTS entregada BOOLEAN NOT NULL DEFAULT FALSE;
      ALTER TABLE acomp_tareas ADD COLUMN IF NOT EXISTS detalle TEXT;
      ALTER TABLE acomp_tareas ADD COLUMN IF NOT EXISTS imprescindible BOOLEAN NOT NULL DEFAULT TRUE;

      -- La plantilla del programa: los pasos generales, semana por semana, iguales para todos. Es el
      -- esqueleto de ella. Cuando suma a alguien, sus semanas arrancan copiando esto (ver altaPersona).
      CREATE TABLE IF NOT EXISTS acomp_plantilla (
        id      TEXT PRIMARY KEY,
        semana  INTEGER NOT NULL DEFAULT 1,
        texto   TEXT NOT NULL,
        detalle TEXT,
        creado  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      -- La planilla de postulaciones, que hasta el 30/11 era una planilla aparte que el participante
      -- tenía que llevar al día y compartir. Cande: "lo de la plantilla con postulaciones armémoslo
      -- en el panel". Acá la carga él, que es su tarea, y ella la ve sin pedírsela.
      --
      -- Y de paso resuelve una fecha que no existía en ningún lado: los 60 días de la garantía
      -- corren desde que empieza a aplicar, o sea desde la primera postulación cargada acá.
      CREATE TABLE IF NOT EXISTS acomp_postulaciones (
        id      TEXT PRIMARY KEY,
        persona TEXT NOT NULL REFERENCES acomp_personas(id) ON DELETE CASCADE,
        empresa TEXT NOT NULL,
        puesto  TEXT,
        link    TEXT,
        fecha   DATE,
        estado  TEXT NOT NULL DEFAULT 'Postulado',
        nota    TEXT,
        creado  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS acomp_post_persona_idx ON acomp_postulaciones (persona);

      -- Las instancias de cada postulacion: la linea de tiempo del proceso. Cande, 02/12: "que se
      -- pueda poner la fecha en la cual se programa el siguiente paso y que es y la fecha en la
      -- cual paso, y la fecha de inicio".
      --
      --   que:    RRHH, Tecnica, o lo que ella escriba. Texto libre a proposito: cada empresa le
      --           pone un nombre distinto al mismo paso y una lista cerrada envejece mal.
      --   cuando: la fecha, UNA SOLA. Cande, 02/12: "no tiene sentido que esten las dos fechas a la
      --           vez, o sea inmediatamente pasa la fecha ya queda como la fecha que paso". Si es de
      --           hoy en adelante esta agendada; si quedo atras, paso. No hace falta marcarlo.
      --
      -- La fecha de inicio de la postulacion ya vive en acomp_postulaciones.fecha.
      CREATE TABLE IF NOT EXISTS acomp_instancias (
        id          TEXT PRIMARY KEY,
        postulacion TEXT NOT NULL REFERENCES acomp_postulaciones(id) ON DELETE CASCADE,
        que         TEXT NOT NULL,
        cuando      DATE,
        creado      TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      -- Nacio con dos fechas el 02/12 a la manana y se fue a la tarde, el mismo dia.
      ALTER TABLE acomp_instancias DROP COLUMN IF EXISTS paso_el;
      CREATE INDEX IF NOT EXISTS acomp_inst_post_idx ON acomp_instancias (postulacion);

      -- Los PDF que ella arma despues de cada sesion ("Hernan - Semana 2"). Hasta el 03/12 se los
      -- mandaba por WhatsApp y se perdian en el hilo. Cande: "tambien le subiria todos los pdfs
      -- que hago, a ambos".
      --
      -- La columna archivo es la URL del blob PRIVADO de Vercel: pedirla sin el token da 403, asi que el
      -- link suelto no sirve y no se manda al navegador. El PDF se abre por
      -- /api/acompanamiento/material?id=..., que primero mira quien entro.
      CREATE TABLE IF NOT EXISTS acomp_material (
        id      TEXT PRIMARY KEY,
        persona TEXT NOT NULL REFERENCES acomp_personas(id) ON DELETE CASCADE,
        titulo  TEXT NOT NULL,
        archivo TEXT NOT NULL,
        semana  INTEGER,
        creado  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS acomp_material_persona_idx ON acomp_material (persona);

      CREATE TABLE IF NOT EXISTS acomp_sesiones (
        token     TEXT PRIMARY KEY,
        persona   TEXT NOT NULL REFERENCES acomp_personas(id) ON DELETE CASCADE,
        creado    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        vence     TIMESTAMPTZ NOT NULL
      );
    END
    $pb$`.catch(yaEstaba);
  listas = true;
}

// ——— Sesiones ———

const huella = (t) => createHash("sha256").update(String(t)).digest("hex");

/** Abre la sesión y devuelve el valor que va en la cookie. En la base queda solo su huella. */
export async function abrirSesion(personaId) {
  await asegurarTablas();
  const token = randomBytes(32).toString("base64url");
  await sql`
    INSERT INTO acomp_sesiones (token, persona, vence)
    VALUES (${huella(token)}, ${personaId}, NOW() + make_interval(days => ${DIAS_SESION}))`;
  // Las sesiones vencidas no sirven para nada y la base de Neon tiene cuota: se van acá, que es la
  // única vez por día que alguien toca esta tabla.
  await sql`DELETE FROM acomp_sesiones WHERE vence < NOW()`.catch(() => {});
  return token;
}

export async function cerrarSesion(token) {
  if (!token) return;
  await asegurarTablas();
  await sql`DELETE FROM acomp_sesiones WHERE token = ${huella(token)}`;
}

/** Quién es el que manda este pedido, o null. Nunca devuelve la clave. */
export async function quienEs(token) {
  if (!token || !hayBase()) return null;
  await asegurarTablas();
  const { rows } = await sql`
    SELECT p.id, p.nombre, p.email, p.rol, p.semanas, p.acuerdo,
           to_char(p.inicio, 'YYYY-MM-DD') AS inicio
    FROM acomp_sesiones s JOIN acomp_personas p ON p.id = s.persona
    WHERE s.token = ${huella(token)} AND s.vence > NOW()`;
  return rows[0] || null;
}

/** La cookie de la sesión tal como la manda el navegador. */
export function tokenDeCookie(req) {
  const crudo = String(req?.headers?.cookie || "");
  for (const parte of crudo.split(";")) {
    const i = parte.indexOf("=");
    if (i < 0) continue;
    if (parte.slice(0, i).trim() === COOKIE) return decodeURIComponent(parte.slice(i + 1).trim());
  }
  return null;
}

/** El Set-Cookie. `secure` solo fuera de localhost, o en `next dev` no se guardaría nunca. */
export function cookieDeSesion(token, { dias = DIAS_SESION, seguro = process.env.NODE_ENV === "production" } = {}) {
  const partes = [`${COOKIE}=${token ? encodeURIComponent(token) : ""}`, "Path=/", "HttpOnly",
    "SameSite=Lax", `Max-Age=${token ? dias * 24 * 60 * 60 : 0}`];
  if (seguro) partes.push("Secure");
  return partes.join("; ");
}

// ——— Lo que ve cada uno ———

/**
 * La foto completa para la página: quién soy, a quién veo y sus tareas.
 *
 * Un participante se ve SOLO a él. Esto se filtra acá, en el servidor: si se filtrara en la página,
 * cualquiera podría leer las tareas del otro abriendo la consola.
 */
export async function panelDe(yo) {
  await asegurarTablas();
  const soyCoach = yo.rol === "coach";
  const { rows: personas } = soyCoach
    ? await sql`SELECT id, nombre, email, rol, semanas, acuerdo, to_char(inicio,'YYYY-MM-DD') AS inicio
                FROM acomp_personas WHERE rol <> 'coach' ORDER BY inicio NULLS LAST, nombre`
    : await sql`SELECT id, nombre, email, rol, semanas, acuerdo, to_char(inicio,'YYYY-MM-DD') AS inicio
                FROM acomp_personas WHERE id = ${yo.id}`;
  const ids = personas.map((p) => p.id);
  // Las tres consultas que siguen no dependen entre sí, así que van JUNTAS. Una atrás de la otra
  // eran tres viajes en fila a Neon, que desde Bali son uno o dos segundos cada uno. Si agregás
  // otra consulta que no necesite el resultado de estas, sumala a este mismo Promise.all.
  const [tareas, postulaciones, plantilla, instancias, material] = await Promise.all([
    // El participante recibe SOLO lo entregado. Una tarea en borrador no sale de acá ni en el JSON:
    // ella la está preparando y todavía no se la dio.
    ids.length
      ? sql`SELECT id, persona, semana, texto, detalle, hecha, entregada, imprescindible,
                   to_char(vence,'YYYY-MM-DD') AS vence,
                   to_char(hecha_el,'YYYY-MM-DD') AS "hechaEl"
            FROM acomp_tareas
            WHERE persona = ANY(${ids}) AND (${soyCoach} OR entregada)
            ORDER BY semana, vence NULLS LAST, creado`.then((r) => r.rows)
      : [],
    // La planilla: cada uno la suya, y ella las de todos. Mismo filtro que las tareas.
    ids.length
      ? sql`SELECT id, persona, empresa, puesto, link, estado, nota,
                   to_char(fecha,'YYYY-MM-DD') AS fecha
            FROM acomp_postulaciones WHERE persona = ANY(${ids})
            ORDER BY fecha DESC NULLS LAST, creado DESC`.then((r) => r.rows)
      : [],
    // La plantilla es el esqueleto de ella, no algo que el participante tenga que ver.
    soyCoach ? leerPlantilla() : [],
    // Las instancias de todas sus postulaciones, de una. Traerlas por postulacion serian nueve
    // viajes a Neon; acá es uno solo y el front las agrupa.
    ids.length
      ? sql`SELECT i.id, i.postulacion, i.que,
                   to_char(i.cuando,'YYYY-MM-DD') AS cuando
            FROM acomp_instancias i JOIN acomp_postulaciones q ON q.id = i.postulacion
            WHERE q.persona = ANY(${ids})
            ORDER BY i.cuando NULLS LAST, i.creado`.then((r) => r.rows)
      : [],
    // Los PDF de las sesiones. Va la ficha, NO la URL del blob: es de un store privado y sin el
    // token da 403, asi que en el navegador no sirve para nada y solo muestra donde viven.
    ids.length
      ? sql`SELECT id, persona, titulo, semana, to_char(creado,'YYYY-MM-DD') AS creado
            FROM acomp_material WHERE persona = ANY(${ids})
            ORDER BY semana NULLS LAST, creado`.then((r) => r.rows)
      : [],
  ]);
  return {
    yo: { id: yo.id, nombre: yo.nombre, rol: yo.rol },
    hoy: hoyAR(),
    gente: personas,
    tareas,
    postulaciones,
    plantilla,
    instancias,
    material,
  };
}

// ——— La planilla de postulaciones ———

/** Los estados, en el orden en que pasan. Fijos: una planilla con estados libres no se puede mirar. */
export const ESTADOS = ["Postulado", "Me contestaron", "Entrevista", "Oferta", "No"];

/** La carga el participante (es su tarea) y también ella. Cada uno sobre lo suyo. */
export async function crearPostulacion(yo, { persona, empresa, puesto, link, fecha, estado, nota }) {
  if (!puedeVer(yo, persona)) return null;
  await asegurarTablas();
  const id = "q" + Date.now().toString(36) + randomBytes(3).toString("hex");
  // Que la persona exista se pregunta ADENTRO del INSERT: preguntarlo antes era un viaje más a
  // Neon, y desde Bali cada viaje es casi un segundo. Sin persona no inserta y devuelve 0 filas,
  // que es lo mismo que decía el SELECT de antes.
  const { rows } = await sql`
    INSERT INTO acomp_postulaciones (id, persona, empresa, puesto, link, fecha, estado, nota)
    SELECT ${id}, ${persona}, ${empresa}, ${puesto || null}, ${linkValido(link)},
           ${fechaValida(fecha) || hoyAR()}, ${ESTADOS.includes(estado) ? estado : ESTADOS[0]}, ${nota || null}
    WHERE EXISTS (SELECT 1 FROM acomp_personas WHERE id = ${persona})
    RETURNING id, persona, empresa, puesto, link, estado, nota, to_char(fecha,'YYYY-MM-DD') AS fecha`;
  return rows[0] || null;
}

export async function editarPostulacion(yo, id, { empresa, puesto, link, fecha, estado, nota }) {
  await asegurarTablas();
  const { rows: duena } = await sql`SELECT persona FROM acomp_postulaciones WHERE id = ${id}`;
  if (!duena[0] || !puedeVer(yo, duena[0].persona)) return null;
  const tocaLink = link !== undefined;
  const tocaNota = nota !== undefined;
  const { rows } = await sql`
    UPDATE acomp_postulaciones SET
      empresa = COALESCE(${typeof empresa === "string" && empresa.trim() ? empresa.trim() : null}, empresa),
      puesto = COALESCE(${typeof puesto === "string" && puesto.trim() ? puesto.trim() : null}, puesto),
      link = CASE WHEN ${tocaLink} THEN ${tocaLink ? linkValido(link) : null} ELSE link END,
      nota = CASE WHEN ${tocaNota} THEN ${tocaNota ? String(nota).trim() || null : null} ELSE nota END,
      fecha = COALESCE(${fechaValida(fecha)}::date, fecha),
      estado = COALESCE(${ESTADOS.includes(estado) ? estado : null}, estado)
    WHERE id = ${id}
    RETURNING id, persona, empresa, puesto, link, estado, nota, to_char(fecha,'YYYY-MM-DD') AS fecha`;
  return rows[0] || null;
}

export async function borrarPostulacion(yo, id) {
  await asegurarTablas();
  const { rows } = await sql`SELECT persona FROM acomp_postulaciones WHERE id = ${id}`;
  if (!rows[0] || !puedeVer(yo, rows[0].persona)) return false;
  const { rowCount } = await sql`DELETE FROM acomp_postulaciones WHERE id = ${id}`;
  return rowCount > 0;
}

// ——— Las instancias de una postulación ———

/**
 * Los nombres que se ofrecen primero. NO son una lista cerrada: el campo es texto libre porque cada
 * empresa le pone un nombre distinto al mismo paso ("culture fit", "con el CTO", "take home") y una
 * lista cerrada envejece mal. Estos tres son los que se repiten, así no hay que escribirlos.
 */
export const INSTANCIAS = ["RRHH", "Técnica", "Oferta"];

/** Una instancia nueva: qué es y para cuándo. */
export async function crearInstancia(yo, { postulacion, que, cuando }) {
  await asegurarTablas();
  const nombre = String(que || "").trim();
  if (!nombre) return null;
  const { rows: duena } = await sql`SELECT persona FROM acomp_postulaciones WHERE id = ${postulacion}`;
  if (!duena[0] || !puedeVer(yo, duena[0].persona)) return null;
  const id = "i" + Date.now().toString(36) + randomBytes(3).toString("hex");
  const { rows } = await sql`
    INSERT INTO acomp_instancias (id, postulacion, que, cuando)
    VALUES (${id}, ${postulacion}, ${nombre.slice(0, 60)}, ${fechaValida(cuando)})
    RETURNING id, postulacion, que, to_char(cuando,'YYYY-MM-DD') AS cuando`;
  return rows[0];
}

/**
 * Cambiar una instancia. `cuando` se puede VACIAR mandando "" o null, que es distinto de no tocarlo:
 * una entrevista que se cayó se desagenda borrándole la fecha. Por eso el CASE WHEN y no el COALESCE
 * de las otras funciones.
 */
export async function editarInstancia(yo, id, { que, cuando }) {
  await asegurarTablas();
  const { rows: duena } = await sql`
    SELECT q.persona FROM acomp_instancias i JOIN acomp_postulaciones q ON q.id = i.postulacion
    WHERE i.id = ${id}`;
  if (!duena[0] || !puedeVer(yo, duena[0].persona)) return null;
  const tocaCuando = cuando !== undefined;
  const { rows } = await sql`
    UPDATE acomp_instancias SET
      que = COALESCE(${typeof que === "string" && que.trim() ? que.trim().slice(0, 60) : null}, que),
      cuando = CASE WHEN ${tocaCuando} THEN ${tocaCuando ? fechaValida(cuando) : null} ELSE cuando END
    WHERE id = ${id}
    RETURNING id, postulacion, que, to_char(cuando,'YYYY-MM-DD') AS cuando`;
  return rows[0] || null;
}

export async function borrarInstancia(yo, id) {
  await asegurarTablas();
  const { rows } = await sql`
    SELECT q.persona FROM acomp_instancias i JOIN acomp_postulaciones q ON q.id = i.postulacion
    WHERE i.id = ${id}`;
  if (!rows[0] || !puedeVer(yo, rows[0].persona)) return false;
  const { rowCount } = await sql`DELETE FROM acomp_instancias WHERE id = ${id}`;
  return rowCount > 0;
}

/** Los pasos generales del programa, semana por semana. */
export async function leerPlantilla() {
  await asegurarTablas();
  const { rows } = await sql`SELECT id, semana, texto, detalle FROM acomp_plantilla ORDER BY semana, creado`;
  return rows;
}

/** Puede este tocar las tareas de aquel. El coach sí; el participante, solo las suyas. */
export const puedeVer = (yo, personaId) => yo?.rol === "coach" || yo?.id === personaId;

export async function marcarTarea(yo, id, hecha) {
  await asegurarTablas();
  const { rows } = await sql`SELECT persona, entregada FROM acomp_tareas WHERE id = ${id}`;
  const t = rows[0];
  // Un borrador no se puede tildar desde afuera: para el participante todavía no existe.
  if (!t || !puedeVer(yo, t.persona) || (yo.rol !== "coach" && !t.entregada)) return null;
  const el = hecha ? hoyAR() : null;
  const { rows: nueva } = await sql`
    UPDATE acomp_tareas SET hecha = ${Boolean(hecha)}, hecha_el = ${el}
    WHERE id = ${id}
    RETURNING id, persona, semana, texto, detalle, hecha, entregada, imprescindible,
              to_char(vence,'YYYY-MM-DD') AS vence, to_char(hecha_el,'YYYY-MM-DD') AS "hechaEl"`;
  return nueva[0] || null;
}

/**
 * Crear, editar y borrar tareas es solo de Cande: las tareas las da ella.
 *
 * Nace en BORRADOR. Ella arma la semana entera cuando tiene tiempo y la suelta después de la
 * sesión; hasta entonces el participante no la ve.
 */
export async function crearTarea(yo, { persona, texto, detalle, vence, semana }) {
  if (yo.rol !== "coach") return null;
  await asegurarTablas();
  const id = "t" + Date.now().toString(36) + randomBytes(3).toString("hex");
  const pedida = Math.max(Number(semana) || 1, 1);
  // El tope de semanas sale de la misma consulta que inserta: antes era un SELECT aparte, o sea un
  // viaje más a Neon. Sin persona no inserta y devuelve 0 filas.
  const { rows } = await sql`
    INSERT INTO acomp_tareas (id, persona, semana, texto, detalle, vence)
    SELECT ${id}, p.id, LEAST(${pedida}, COALESCE(p.semanas, 4)), ${texto},
           ${detalle || null}, ${fechaValida(vence)}
    FROM acomp_personas p WHERE p.id = ${persona}
    RETURNING id, persona, semana, texto, detalle, hecha, entregada, imprescindible,
              to_char(vence,'YYYY-MM-DD') AS vence, to_char(hecha_el,'YYYY-MM-DD') AS "hechaEl"`;
  return rows[0] || null;
}

export async function editarTarea(yo, id, { texto, detalle, vence, semana, imprescindible }) {
  if (yo.rol !== "coach") return null;
  await asegurarTablas();
  // Lo que no viene en el pedido no se toca; `vence: ""` y `detalle: ""` (vacíos a propósito) sí
  // borran. Sin esta diferencia, editar el texto de una tarea le volaba la fecha de vencimiento.
  const tocaVence = vence !== undefined;
  const tocaDetalle = detalle !== undefined;
  const { rows } = await sql`
    UPDATE acomp_tareas SET
      texto = COALESCE(${typeof texto === "string" && texto.trim() ? texto.trim() : null}, texto),
      detalle = CASE WHEN ${tocaDetalle} THEN ${tocaDetalle ? String(detalle).trim() || null : null} ELSE detalle END,
      vence = CASE WHEN ${tocaVence} THEN ${tocaVence ? fechaValida(vence) : null}::date ELSE vence END,
      semana = COALESCE(${Number(semana) > 0 ? Math.floor(Number(semana)) : null}, semana),
      imprescindible = COALESCE(${typeof imprescindible === "boolean" ? imprescindible : null}, imprescindible)
    WHERE id = ${id}
    RETURNING id, persona, semana, texto, detalle, hecha, entregada, imprescindible,
              to_char(vence,'YYYY-MM-DD') AS vence, to_char(hecha_el,'YYYY-MM-DD') AS "hechaEl"`;
  return rows[0] || null;
}

/** Soltar una tarea: a partir de acá la ve el participante. Solo ella. */
export async function entregarTarea(yo, id, entregada = true) {
  if (yo.rol !== "coach") return null;
  await asegurarTablas();
  const { rows } = await sql`
    UPDATE acomp_tareas SET entregada = ${Boolean(entregada)} WHERE id = ${id}
    RETURNING id, persona, semana, texto, detalle, hecha, entregada, imprescindible,
              to_char(vence,'YYYY-MM-DD') AS vence, to_char(hecha_el,'YYYY-MM-DD') AS "hechaEl"`;
  return rows[0] || null;
}

/** Soltar una semana entera de una, que es como las va a dar: después de cada sesión. */
export async function entregarSemana(yo, persona, semana) {
  if (yo.rol !== "coach") return null;
  await asegurarTablas();
  const s = Number(semana);
  if (!Number.isInteger(s) || s < 1) return null;
  const { rowCount } = await sql`
    UPDATE acomp_tareas SET entregada = TRUE
    WHERE persona = ${persona} AND semana = ${s} AND NOT entregada`;
  return { soltadas: rowCount };
}

export async function borrarTarea(yo, id) {
  if (yo.rol !== "coach") return false;
  await asegurarTablas();
  const { rowCount } = await sql`DELETE FROM acomp_tareas WHERE id = ${id}`;
  return rowCount > 0;
}

// ——— La plantilla del programa ———

export async function crearPaso(yo, { semana, texto, detalle }) {
  if (yo.rol !== "coach") return null;
  await asegurarTablas();
  const id = "p" + Date.now().toString(36) + randomBytes(3).toString("hex");
  const { rows } = await sql`
    INSERT INTO acomp_plantilla (id, semana, texto, detalle)
    VALUES (${id}, ${Math.max(Number(semana) || 1, 1)}, ${texto}, ${detalle || null})
    RETURNING id, semana, texto, detalle`;
  return rows[0];
}

export async function editarPaso(yo, id, { semana, texto, detalle }) {
  if (yo.rol !== "coach") return null;
  await asegurarTablas();
  const tocaDetalle = detalle !== undefined;
  const { rows } = await sql`
    UPDATE acomp_plantilla SET
      texto = COALESCE(${typeof texto === "string" && texto.trim() ? texto.trim() : null}, texto),
      detalle = CASE WHEN ${tocaDetalle} THEN ${tocaDetalle ? String(detalle).trim() || null : null} ELSE detalle END,
      semana = COALESCE(${Number(semana) > 0 ? Math.floor(Number(semana)) : null}, semana)
    WHERE id = ${id}
    RETURNING id, semana, texto, detalle`;
  return rows[0] || null;
}

export async function borrarPaso(yo, id) {
  if (yo.rol !== "coach") return false;
  await asegurarTablas();
  const { rowCount } = await sql`DELETE FROM acomp_plantilla WHERE id = ${id}`;
  return rowCount > 0;
}

/**
 * Copia la plantilla a las tareas de una persona, en BORRADOR. Es lo que hace que las semanas de
 * alguien nuevo arranquen desde el esqueleto en vez de una hoja en blanco.
 *
 * Solo copia los pasos que entran en sus semanas (Hernán va con 6 y Andy con 4), y nunca pisa lo
 * que esa persona ya tiene: se puede correr de nuevo sin duplicar.
 */
export async function copiarPlantilla(personaId) {
  await asegurarTablas();
  const { rows: p } = await sql`SELECT semanas FROM acomp_personas WHERE id = ${personaId}`;
  if (!p[0]) return { copiados: 0 };
  const pasos = (await leerPlantilla()).filter((x) => x.semana <= (Number(p[0].semanas) || 4));
  const { rows: ya } = await sql`SELECT texto FROM acomp_tareas WHERE persona = ${personaId}`;
  const tiene = new Set(ya.map((t) => t.texto));
  let copiados = 0;
  for (const paso of pasos) {
    if (tiene.has(paso.texto)) continue;
    const id = "t" + Date.now().toString(36) + randomBytes(3).toString("hex");
    await sql`
      INSERT INTO acomp_tareas (id, persona, semana, texto, detalle)
      VALUES (${id}, ${personaId}, ${paso.semana}, ${paso.texto}, ${paso.detalle})`;
    copiados++;
  }
  return { copiados };
}

// ——— Los PDF de las sesiones ———

/**
 * Cuelga un PDF de la ficha de alguien. Lo sube ella; el participante solo lo abre.
 *
 * El archivo ya esta en el blob privado cuando esto corre: el navegador lo sube derecho ahi
 * (pages/api/acompanamiento/material-subir.js), porque una funcion serverless no acepta cuerpos de
 * mas de 4,5 MB y un PDF con capturas los pasa facil.
 */
export async function crearMaterial(yo, { persona, titulo, archivo, semana }) {
  if (yo.rol !== "coach") return null;
  await asegurarTablas();
  const url = linkValido(archivo);
  const nombre = String(titulo || "").trim().slice(0, 120);
  if (!url || !nombre) return null;
  const n = Number(semana);
  const id = "m" + Date.now().toString(36) + randomBytes(3).toString("hex");
  const { rows } = await sql`
    INSERT INTO acomp_material (id, persona, titulo, archivo, semana)
    SELECT ${id}, ${persona}, ${nombre}, ${url},
           ${Number.isFinite(n) && n > 0 ? Math.min(Math.trunc(n), 52) : null}
    WHERE EXISTS (SELECT 1 FROM acomp_personas WHERE id = ${persona})
    RETURNING id, persona, titulo, semana, to_char(creado,'YYYY-MM-DD') AS creado`;
  return rows[0] || null;
}

/** Saca el PDF de la ficha. El archivo queda en el blob: borrarlo de verdad lo decide ella. */
export async function borrarMaterial(yo, id) {
  if (yo.rol !== "coach") return false;
  await asegurarTablas();
  const { rowCount } = await sql`DELETE FROM acomp_material WHERE id = ${id}`;
  return rowCount > 0;
}

/**
 * El PDF que pide alguien, para la ruta que lo sirve. Un participante abre SOLO el suyo: el PDF
 * lleva su CV y lo que hablaron en la sesion.
 */
export async function materialPara(yo, id) {
  await asegurarTablas();
  const { rows } = await sql`SELECT persona, titulo, archivo FROM acomp_material WHERE id = ${id}`;
  const m = rows[0];
  return m && puedeVer(yo, m.persona) ? m : null;
}

/** El link del acuerdo firmado. Lo pega Cande; la persona lo abre. */
export async function guardarAcuerdo(yo, personaId, url) {
  if (yo.rol !== "coach") return null;
  await asegurarTablas();
  const limpio = linkValido(url);
  if (url && !limpio) return { error: "Ese link no parece una dirección web" };
  const { rows } = await sql`
    UPDATE acomp_personas SET acuerdo = ${limpio} WHERE id = ${personaId}
    RETURNING id, acuerdo`;
  return rows[0] || null;
}

/** Solo http(s). Un `javascript:` en un href lo abre el navegador del que entra, no el nuestro. */
export function linkValido(url) {
  const s = String(url || "").trim();
  if (!s) return null;
  try {
    const u = new URL(s);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Da de alta (o actualiza) a una persona. La usa scripts/acomp_alta.mjs. */
export async function altaPersona({ id, nombre, email, clave, rol = "participante", inicio, semanas }) {
  await asegurarTablas();
  const hash = hashearClave(clave);
  const { rows } = await sql`
    INSERT INTO acomp_personas (id, nombre, email, clave, rol, inicio, semanas)
    VALUES (${id}, ${nombre}, ${String(email).toLowerCase()}, ${hash}, ${rol},
            ${fechaValida(inicio)}, ${Number(semanas) || 4})
    ON CONFLICT (id) DO UPDATE SET
      nombre = EXCLUDED.nombre, email = EXCLUDED.email, clave = EXCLUDED.clave,
      rol = EXCLUDED.rol, inicio = EXCLUDED.inicio, semanas = EXCLUDED.semanas
    RETURNING id, nombre, email, rol`;
  return rows[0];
}
