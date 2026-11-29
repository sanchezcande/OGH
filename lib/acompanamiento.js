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

let listas = false;
export async function asegurarTablas() {
  if (listas) return;
  await sql`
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
    )`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS acomp_personas_email_idx ON acomp_personas (lower(email))`;
  await sql`
    CREATE TABLE IF NOT EXISTS acomp_tareas (
      id        TEXT PRIMARY KEY,
      persona   TEXT NOT NULL REFERENCES acomp_personas(id) ON DELETE CASCADE,
      semana    INTEGER NOT NULL DEFAULT 1,
      texto     TEXT NOT NULL,
      vence     DATE,
      hecha     BOOLEAN NOT NULL DEFAULT FALSE,
      hecha_el  DATE,
      creado    TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  await sql`CREATE INDEX IF NOT EXISTS acomp_tareas_persona_idx ON acomp_tareas (persona)`;
  await sql`
    CREATE TABLE IF NOT EXISTS acomp_sesiones (
      token     TEXT PRIMARY KEY,
      persona   TEXT NOT NULL REFERENCES acomp_personas(id) ON DELETE CASCADE,
      creado    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      vence     TIMESTAMPTZ NOT NULL
    )`;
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
  const { rows: tareas } = ids.length
    ? await sql`SELECT id, persona, semana, texto, hecha,
                       to_char(vence,'YYYY-MM-DD') AS vence,
                       to_char(hecha_el,'YYYY-MM-DD') AS "hechaEl"
                FROM acomp_tareas WHERE persona = ANY(${ids}) ORDER BY semana, vence NULLS LAST, creado`
    : { rows: [] };
  return {
    yo: { id: yo.id, nombre: yo.nombre, rol: yo.rol },
    hoy: hoyAR(),
    gente: personas,
    tareas,
  };
}

/** Puede este tocar las tareas de aquel. El coach sí; el participante, solo las suyas. */
export const puedeVer = (yo, personaId) => yo?.rol === "coach" || yo?.id === personaId;

export async function marcarTarea(yo, id, hecha) {
  await asegurarTablas();
  const { rows } = await sql`SELECT persona FROM acomp_tareas WHERE id = ${id}`;
  if (!rows[0] || !puedeVer(yo, rows[0].persona)) return null;
  const el = hecha ? hoyAR() : null;
  const { rows: nueva } = await sql`
    UPDATE acomp_tareas SET hecha = ${Boolean(hecha)}, hecha_el = ${el}
    WHERE id = ${id}
    RETURNING id, persona, semana, texto, hecha,
              to_char(vence,'YYYY-MM-DD') AS vence, to_char(hecha_el,'YYYY-MM-DD') AS "hechaEl"`;
  return nueva[0] || null;
}

/** Crear, editar y borrar tareas es solo de Cande: las tareas las da ella. */
export async function crearTarea(yo, { persona, texto, vence, semana }) {
  if (yo.rol !== "coach") return null;
  await asegurarTablas();
  const { rows: existe } = await sql`SELECT semanas FROM acomp_personas WHERE id = ${persona}`;
  if (!existe[0]) return null;
  const s = Math.min(Math.max(Number(semana) || 1, 1), Number(existe[0].semanas) || 4);
  const id = "t" + Date.now().toString(36) + randomBytes(3).toString("hex");
  const { rows } = await sql`
    INSERT INTO acomp_tareas (id, persona, semana, texto, vence)
    VALUES (${id}, ${persona}, ${s}, ${texto}, ${fechaValida(vence)})
    RETURNING id, persona, semana, texto, hecha,
              to_char(vence,'YYYY-MM-DD') AS vence, to_char(hecha_el,'YYYY-MM-DD') AS "hechaEl"`;
  return rows[0];
}

export async function editarTarea(yo, id, { texto, vence, semana }) {
  if (yo.rol !== "coach") return null;
  await asegurarTablas();
  // Lo que no viene en el pedido no se toca; `vence: ""` (vacío a propósito) sí borra la fecha.
  // Sin esta diferencia, editar el texto de una tarea le volaba la fecha de vencimiento.
  const tocaVence = vence !== undefined;
  const nuevaFecha = tocaVence ? fechaValida(vence) : null;
  const { rows } = await sql`
    UPDATE acomp_tareas SET
      texto = COALESCE(${typeof texto === "string" && texto.trim() ? texto.trim() : null}, texto),
      vence = CASE WHEN ${tocaVence} THEN ${nuevaFecha}::date ELSE vence END,
      semana = COALESCE(${Number(semana) > 0 ? Math.floor(Number(semana)) : null}, semana)
    WHERE id = ${id}
    RETURNING id, persona, semana, texto, hecha,
              to_char(vence,'YYYY-MM-DD') AS vence, to_char(hecha_el,'YYYY-MM-DD') AS "hechaEl"`;
  return rows[0] || null;
}

export async function borrarTarea(yo, id) {
  if (yo.rol !== "coach") return false;
  await asegurarTablas();
  const { rowCount } = await sql`DELETE FROM acomp_tareas WHERE id = ${id}`;
  return rowCount > 0;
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
