// El panel del acompañamiento 1 a 1 (lib/acompanamiento.js + pages/api/acompanamiento/*).
//
// Lo que se mira acá es lo que no se puede ver mirando la pantalla:
//   - un participante NO recibe las tareas del otro, ni en el JSON;
//   - crear, editar y borrar es solo de Cande;
//   - la clave nunca se guarda en texto y la comparación no se puede engañar;
//   - "hoy" es el día de ARGENTINA, no el del servidor ni el de Bali, que va 11 h adelante: si fuera
//     el de ella, una tarea aparecería vencida un día antes de serlo;
//   - el login contesta siempre el mismo error, así nadie averigua quién tiene cuenta;
//   - el bot que llena la trampa recibe 401, no el 200 silencioso de los formularios de leads (con un
//     200 la página le mostraría el panel).
import { registros, respuesta } from "./dobles/preparar.mjs";
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { base } from "./dobles/postgres.mjs";
import { createHash } from "node:crypto";

// La cookie viaja en claro y en la base queda su sha256: el doble tiene que buscar por la huella,
// igual que quienEs().
const COOKIE_ANDY = "cookie-de-andy";
const HUELLA_ANDY = createHash("sha256").update(COOKIE_ANDY).digest("hex");

process.env.POSTGRES_URL = "postgres://de-prueba";

const {
  claveCoincide, cookieDeSesion, fechaValida, hashearClave, hoyAR, linkValido, puedeVer, tokenDeCookie,
} = await import("../lib/acompanamiento.js");
const { default: entrar } = await import("../pages/api/acompanamiento/entrar.js");
const { default: datos } = await import("../pages/api/acompanamiento/datos.js");
const { default: tarea } = await import("../pages/api/acompanamiento/tarea.js");
const { default: paso } = await import("../pages/api/acompanamiento/paso.js");
const { default: postulacion } = await import("../pages/api/acompanamiento/postulacion.js");
const { default: instancia } = await import("../pages/api/acompanamiento/instancia.js");
const { default: material } = await import("../pages/api/acompanamiento/material.js");

// ——— Las piezas sueltas ———

test("hoy es el día de Argentina, no el del servidor", () => {
  // 30/11 a las 02:00 UTC en Argentina (UTC-3) todavía es el 29. En Bali ya es el 30 a la mañana.
  assert.equal(hoyAR(new Date("2026-11-30T02:00:00Z")), "2026-11-29");
  // Y a las 04:00 UTC ya es el 30 allá también.
  assert.equal(hoyAR(new Date("2026-11-30T04:00:00Z")), "2026-11-30");
});

test("la clave se guarda hasheada y con sal distinta cada vez", () => {
  const a = hashearClave("roble-nube-faro-123");
  const b = hashearClave("roble-nube-faro-123");
  assert.notEqual(a, b, "dos altas con la misma clave no pueden dar el mismo hash");
  assert.ok(!a.includes("roble"), "la clave no puede aparecer en lo guardado");
  assert.ok(claveCoincide("roble-nube-faro-123", a));
  assert.ok(claveCoincide("roble-nube-faro-123", b));
  assert.ok(!claveCoincide("roble-nube-faro-124", a));
  assert.ok(!claveCoincide("", a));
});

test("una clave con tilde entra igual desde la Mac y desde el celular", () => {
  // La misma letra escrita compuesta (e + acento) y precompuesta: una sola clave.
  const guardado = hashearClave("café-pampa-ronda-200");
  assert.ok(claveCoincide("café-pampa-ronda-200", guardado));
});

test("un hash roto o vacío no deja entrar a nadie", () => {
  for (const basura of ["", null, "cualquier-cosa", "scrypt$1$2$3", "md5$x$y$z$w"]) {
    assert.ok(!claveCoincide("algo", basura), String(basura));
  }
});

test("el link del acuerdo solo puede ser http o https", () => {
  assert.equal(linkValido("https://app.signwell.com/doc/abc"), "https://app.signwell.com/doc/abc");
  // Un javascript: en un href lo ejecuta el navegador de la persona que entra.
  assert.equal(linkValido("javascript:alert(1)"), null);
  assert.equal(linkValido("data:text/html,<script>"), null);
  assert.equal(linkValido("  "), null);
});

test("una fecha inventada no entra en la base", () => {
  assert.equal(fechaValida("2026-12-01"), "2026-12-01");
  assert.equal(fechaValida("2026-02-30"), null);
  assert.equal(fechaValida("mañana"), null);
  assert.equal(fechaValida(""), null);
  assert.equal(fechaValida(20261201), null);
});

test("la cookie de sesión es httpOnly y dura 90 días", () => {
  const c = cookieDeSesion("abc", { seguro: true });
  assert.match(c, /HttpOnly/);
  assert.match(c, /SameSite=Lax/);
  assert.match(c, /Secure/);
  assert.match(c, new RegExp("Max-Age=" + 90 * 24 * 60 * 60));
  // En localhost no va Secure, o `next dev` nunca podría guardarla.
  assert.ok(!cookieDeSesion("abc", { seguro: false }).includes("Secure"));
  // Salir la vacía.
  assert.match(cookieDeSesion("", { dias: 0 }), /Max-Age=0/);
});

test("la cookie se lee entre otras cookies", () => {
  const req = { headers: { cookie: "ogh_sid=xyz; ogh_acomp=el-token; otra=1" } };
  assert.equal(tokenDeCookie(req), "el-token");
  assert.equal(tokenDeCookie({ headers: {} }), null);
});

test("un participante solo puede tocar lo suyo", () => {
  const cande = { id: "p-cande", rol: "coach" };
  const andy = { id: "p-andy", rol: "participante" };
  assert.ok(puedeVer(cande, "p-hernan"));
  assert.ok(puedeVer(andy, "p-andy"));
  assert.ok(!puedeVer(andy, "p-hernan"));
  assert.ok(!puedeVer(null, "p-andy"));
});

// ——— Los endpoints, contra una base de mentira ———

const CLAVE_ANDY = "roble-nube-faro-123";
let hashAndy;

/** Las consultas de lib/acompanamiento.js, contestadas a mano (el doble no las conoce). */
function baseDelPanel({ sesion = HUELLA_ANDY, quien = "p-andy", rol = "participante" } = {}) {
  const personas = [
    { id: "p-cande", nombre: "Cande", email: "candelaria@opengatehub.com", rol: "coach", semanas: 4, acuerdo: null, inicio: null },
    { id: "p-hernan", nombre: "Hernán Juárez", email: "hernanjuarez04@gmail.com", rol: "participante", semanas: 6, acuerdo: null, inicio: "2026-11-16" },
    { id: "p-andy", nombre: "Andy Menutti", email: "andymenutti@gmail.com", rol: "participante", semanas: 4, acuerdo: null, inicio: "2026-11-23" },
  ];
  const tareas = [
    { id: "h1a", persona: "p-hernan", semana: 1, texto: "Corregir el CV", detalle: null, hecha: true, entregada: true, vence: "2026-11-23", hechaEl: "2026-11-24" },
    { id: "a1a", persona: "p-andy", semana: 1, texto: "La plomería del GitHub", detalle: "el link borrado", hecha: false, entregada: true, vence: "2026-11-27", hechaEl: null },
    // Esta la está preparando ella: Andy todavía no tiene que verla.
    { id: "a3a", persona: "p-andy", semana: 3, texto: "LO QUE ELLA TODAVIA NO SOLTO", detalle: null, hecha: false, entregada: false, vence: null, hechaEl: null },
  ];
  const plantilla = [{ id: "p-diag", semana: 1, texto: "Diagnóstico", detalle: "En la primera llamada..." }];
  const posts = [
    { id: "q-andy", persona: "p-andy", empresa: "Una empresa de Andy", puesto: null, link: null, estado: "Postulado", nota: null, fecha: "2026-11-28" },
    { id: "q-hernan", persona: "p-hernan", empresa: "LA EMPRESA DE HERNAN", puesto: null, link: null, estado: "Entrevista", nota: null, fecha: "2026-11-27" },
  ];
  // Las instancias del proceso de cada postulación: qué paso es y para cuándo.
  const instancias = [
    { id: "i-andy", postulacion: "q-andy", que: "RRHH", cuando: "2026-12-04" },
    { id: "i-hernan", postulacion: "q-hernan", que: "LA TECNICA DE HERNAN", cuando: "2026-12-05" },
  ];
  // Los PDF de cada sesión. El de Hernán no lo puede abrir Andy: lleva su CV adentro.
  const material = [
    { id: "m-andy", persona: "p-andy", titulo: "Andres - Semana 1", semana: 1,
      archivo: "https://x.private.blob.vercel-storage.com/andy.pdf", creado: "2026-11-23" },
    { id: "m-hernan", persona: "p-hernan", titulo: "EL PDF DE HERNAN", semana: 2,
      archivo: "https://x.private.blob.vercel-storage.com/hernan.pdf", creado: "2026-11-24" },
  ];
  base.reiniciar({});
  base.otras = async (t, p) => {
    // El DO es TODA la migración en una sentencia (ver asegurarTablas): once viajes a Neon eran
    // quince segundos de espera desde Bali.
    if (/^DO \$pb\$|^CREATE TABLE|^CREATE UNIQUE INDEX|^CREATE INDEX|^DELETE FROM acomp_sesiones WHERE vence/.test(t)) return { rows: [] };
    if (t.startsWith("SELECT id, nombre, rol, clave FROM acomp_personas")) {
      const p0 = personas.find((x) => x.email === p[0]);
      return { rows: p0 ? [{ ...p0, clave: hashAndy }] : [] };
    }
    if (t.startsWith("INSERT INTO acomp_sesiones")) return { rows: [] };
    if (t.includes("FROM acomp_sesiones s JOIN acomp_personas p")) {
      if (p[0] !== sesion) return { rows: [] };
      return { rows: [{ ...personas.find((x) => x.id === quien), rol }] };
    }
    if (t.includes("FROM acomp_personas WHERE rol <> 'coach'")) {
      return { rows: personas.filter((x) => x.rol !== "coach") };
    }
    // Ojo: con startsWith("SELECT"), no includes. Los INSERT nuevos nombran acomp_personas en su
    // WHERE (la existencia se pregunta adentro del INSERT, para no gastar un viaje a Neon) y caían
    // acá, devolviendo cero filas: el alta contestaba 403 sin que nadie tocara los permisos.
    if (t.startsWith("SELECT") && t.includes("FROM acomp_personas WHERE id =")) {
      return { rows: personas.filter((x) => x.id === p[0]) };
    }
    if (t.includes("FROM acomp_tareas") && t.includes("persona = ANY")) {
      // El orden es el del SQL: primero la lista de personas, después `soyCoach` (ver panelDe).
      const [ids, soyCoach] = p;
      return { rows: tareas.filter((x) => ids.includes(x.persona) && (soyCoach || x.entregada)) };
    }
    if (t.startsWith("SELECT id, semana, texto, detalle FROM acomp_plantilla")) return { rows: plantilla };
    if (t.includes("FROM acomp_material WHERE persona = ANY")) {
      // Las columnas son las del SQL de verdad: la URL del blob NO está entre ellas.
      return {
        rows: material.filter((m) => p[0].includes(m.persona))
          .map(({ id, persona, titulo, semana, creado }) => ({ id, persona, titulo, semana, creado })),
      };
    }
    if (t.startsWith("SELECT persona, titulo, archivo FROM acomp_material")) {
      const m = material.find((x) => x.id === p[0]);
      return { rows: m ? [m] : [] };
    }
    if (t.startsWith("INSERT INTO acomp_material")) {
      if (!personas.some((x) => x.id === p[1])) return { rows: [] };
      return { rows: [{ id: "m-nuevo", persona: p[1], titulo: p[2], semana: p[4], creado: "2026-12-03" }] };
    }
    if (t.startsWith("DELETE FROM acomp_material")) return { rowCount: 1, rows: [] };
    if (t.includes("FROM acomp_postulaciones WHERE persona = ANY")) {
      return { rows: posts.filter((x) => p[0].includes(x.persona)) };
    }
    if (t.includes("FROM acomp_instancias i JOIN acomp_postulaciones q") && t.includes("persona = ANY")) {
      const dueñas = new Set(posts.filter((x) => p[0].includes(x.persona)).map((x) => x.id));
      return { rows: instancias.filter((i) => dueñas.has(i.postulacion)) };
    }
    if (t.startsWith("SELECT q.persona FROM acomp_instancias i JOIN acomp_postulaciones q")) {
      const i = instancias.find((x) => x.id === p[0]);
      const q = i && posts.find((x) => x.id === i.postulacion);
      return { rows: q ? [{ persona: q.persona }] : [] };
    }
    if (t.startsWith("INSERT INTO acomp_instancias")) {
      return { rows: [{ id: "i-nueva", postulacion: p[1], que: p[2], cuando: p[3] }] };
    }
    if (t.startsWith("UPDATE acomp_instancias")) {
      return { rows: [{ id: p[p.length - 1], que: "RRHH", cuando: "2026-12-10" }] };
    }
    if (t.startsWith("DELETE FROM acomp_instancias")) return { rowCount: 1, rows: [] };
    if (t.startsWith("SELECT persona FROM acomp_postulaciones")) {
      const x = posts.find((y) => y.id === p[0]);
      return { rows: x ? [{ persona: x.persona }] : [] };
    }
    if (t.startsWith("SELECT 1 FROM acomp_personas")) {
      return { rows: personas.some((x) => x.id === p[0]) ? [{ "?column?": 1 }] : [] };
    }
    if (t.startsWith("INSERT INTO acomp_postulaciones")) {
      // Sin persona no inserta: el WHERE EXISTS del SQL de verdad.
      if (!personas.some((x) => x.id === p[1])) return { rows: [] };
      return { rows: [{ id: "q-nueva", persona: p[1], empresa: p[2], estado: p[6], fecha: p[5] }] };
    }
    if (t.startsWith("INSERT INTO acomp_tareas")) {
      // Params: id, semana pedida, texto, detalle, vence, persona.
      if (!personas.some((x) => x.id === p[5])) return { rows: [] };
      return {
        rows: [{
          id: "t-nueva", persona: p[5], semana: p[1], texto: p[2], detalle: p[3],
          hecha: false, entregada: false, imprescindible: true, vence: p[4], hechaEl: null,
        }],
      };
    }
    if (t.startsWith("UPDATE acomp_postulaciones")) {
      return { rows: [{ id: p[p.length - 1], estado: "Entrevista" }] };
    }
    if (t.startsWith("DELETE FROM acomp_postulaciones")) return { rowCount: 1, rows: [] };
    if (t.startsWith("SELECT persona, entregada FROM acomp_tareas")) {
      const x = tareas.find((y) => y.id === p[0]);
      return { rows: x ? [{ persona: x.persona, entregada: x.entregada }] : [] };
    }
    if (t.startsWith("UPDATE acomp_tareas SET entregada = TRUE WHERE persona")) return { rowCount: 1, rows: [] };
    if (t.startsWith("UPDATE acomp_tareas SET entregada")) {
      const x = tareas.find((y) => y.id === p[1]);
      return { rows: x ? [{ ...x, entregada: p[0] }] : [] };
    }
    if (t.startsWith("INSERT INTO acomp_plantilla") || t.startsWith("UPDATE acomp_plantilla") || t.startsWith("DELETE FROM acomp_plantilla")) {
      return { rowCount: 1, rows: [{ id: "p-diag", semana: 1, texto: "editado", detalle: null }] };
    }
    if (t.startsWith("UPDATE acomp_tareas SET hecha")) {
      const x = tareas.find((y) => y.id === p[2]);
      return { rows: x ? [{ ...x, hecha: p[0], hechaEl: p[1] }] : [] };
    }
    if (t.startsWith("DELETE FROM acomp_tareas")) return { rowCount: 0, rows: [] };
    return undefined;
  };
  return { personas, tareas, posts, instancias };
}

const pedido = (extra = {}) => ({ method: "POST", headers: {}, body: {}, ...extra });

beforeEach(() => {
  registros.length = 0;
  if (!hashAndy) hashAndy = hashearClave(CLAVE_ANDY);
});

test("entrar con la clave correcta deja la cookie", async () => {
  baseDelPanel();
  const res = respuesta();
  await entrar(pedido({ body: { email: "andymenutti@gmail.com", clave: CLAVE_ANDY } }), res);
  assert.equal(res.codigo, 200);
  assert.match(String(res.cabeceras["set-cookie"]), /^ogh_acomp=.+HttpOnly/);
});

test("la clave equivocada y un mail que no existe contestan lo MISMO", async () => {
  baseDelPanel();
  const malaClave = respuesta();
  await entrar(pedido({ body: { email: "andymenutti@gmail.com", clave: "otra" } }), malaClave);
  const noExiste = respuesta();
  await entrar(pedido({ body: { email: "nadie@example.com", clave: CLAVE_ANDY } }), noExiste);
  assert.equal(malaClave.codigo, 401);
  assert.equal(noExiste.codigo, 401);
  assert.deepEqual(malaClave.cuerpo, noExiste.cuerpo);
  assert.ok(!malaClave.cabeceras["set-cookie"]);
});

test("el bot que llena la trampa recibe 401, no un 200 que le muestre el panel", async () => {
  baseDelPanel();
  const res = respuesta();
  await entrar(pedido({ body: { email: "andymenutti@gmail.com", clave: CLAVE_ANDY, web: "http://spam" } }), res);
  assert.equal(res.codigo, 401);
  assert.ok(!res.cabeceras["set-cookie"], "un bot no se puede llevar una sesión");
});

test("sin cookie no se ve nada", async () => {
  baseDelPanel();
  const res = respuesta();
  await datos({ method: "GET", headers: {} }, res);
  assert.equal(res.codigo, 401);
});

test("un participante recibe SOLO sus tareas, no las del otro", async () => {
  baseDelPanel({ quien: "p-andy", rol: "participante" });
  const res = respuesta();
  await datos({ method: "GET", headers: { cookie: "ogh_acomp=" + COOKIE_ANDY } }, res);
  assert.equal(res.codigo, 200);
  assert.deepEqual(res.cuerpo.gente.map((g) => g.id), ["p-andy"]);
  assert.deepEqual(res.cuerpo.tareas.map((t) => t.id), ["a1a"]);
  assert.ok(!JSON.stringify(res.cuerpo).includes("Corregir el CV"), "no puede filtrarse la tarea de Hernán");
  assert.ok(!JSON.stringify(res.cuerpo).includes("LO QUE ELLA TODAVIA NO SOLTO"),
    "un borrador no puede salir, ni siquiera en el JSON: ella todavía no se lo dio");
  assert.deepEqual(res.cuerpo.plantilla, [], "la plantilla es el esqueleto de ella, no se manda");
});

test("el participante ve el detalle de lo que SI le soltaron", async () => {
  baseDelPanel({ quien: "p-andy", rol: "participante" });
  const res = respuesta();
  await datos({ method: "GET", headers: { cookie: "ogh_acomp=" + COOKIE_ANDY } }, res);
  assert.equal(res.cuerpo.tareas[0].detalle, "el link borrado");
});

test("un borrador no se puede tildar desde afuera", async () => {
  baseDelPanel({ quien: "p-andy", rol: "participante" });
  const res = respuesta();
  await tarea(pedido({ method: "PATCH", headers: { cookie: "ogh_acomp=" + COOKIE_ANDY }, body: { id: "a3a", hecha: true } }), res);
  assert.equal(res.codigo, 404, "para él esa tarea todavía no existe");
});

test("soltar una tarea, y una semana entera, es solo de Cande", async () => {
  baseDelPanel({ quien: "p-andy", rol: "participante" });
  const una = respuesta();
  await tarea(pedido({ method: "PATCH", headers: { cookie: "ogh_acomp=" + COOKIE_ANDY }, body: { id: "a3a", entregada: true } }), una);
  assert.equal(una.codigo, 403);

  const semana = respuesta();
  await tarea(pedido({ method: "PATCH", headers: { cookie: "ogh_acomp=" + COOKIE_ANDY }, body: { persona: "p-andy", semana: 3, entregada: true } }), semana);
  assert.equal(semana.codigo, 403);
});

test("Cande suelta una tarea y una semana entera", async () => {
  baseDelPanel({ quien: "p-cande", rol: "coach" });
  const una = respuesta();
  await tarea(pedido({ method: "PATCH", headers: { cookie: "ogh_acomp=" + COOKIE_ANDY }, body: { id: "a3a", entregada: true } }), una);
  assert.equal(una.codigo, 200);
  assert.equal(una.cuerpo.tarea.entregada, true);

  const semana = respuesta();
  await tarea(pedido({ method: "PATCH", headers: { cookie: "ogh_acomp=" + COOKIE_ANDY }, body: { persona: "p-andy", semana: 3, entregada: true } }), semana);
  assert.equal(semana.codigo, 200);
  assert.equal(semana.cuerpo.soltadas, 1);
});

test("Cande ve sus borradores y la plantilla; el participante, ninguna de las dos", async () => {
  baseDelPanel({ quien: "p-cande", rol: "coach" });
  const res = respuesta();
  await datos({ method: "GET", headers: { cookie: "ogh_acomp=" + COOKIE_ANDY } }, res);
  assert.ok(res.cuerpo.tareas.some((t) => t.id === "a3a" && !t.entregada));
  assert.deepEqual(res.cuerpo.plantilla.map((p) => p.texto), ["Diagnóstico"]);
});

test("la planilla: cada uno ve y carga solo la suya", async () => {
  baseDelPanel({ quien: "p-andy", rol: "participante" });
  const ve = respuesta();
  await datos({ method: "GET", headers: { cookie: "ogh_acomp=" + COOKIE_ANDY } }, ve);
  assert.deepEqual(ve.cuerpo.postulaciones.map((q) => q.id), ["q-andy"]);
  assert.ok(!JSON.stringify(ve.cuerpo).includes("LA EMPRESA DE HERNAN"));

  // La carga ÉL: es su parte del trato, a diferencia de las tareas.
  const carga = respuesta();
  await postulacion(pedido({ headers: { cookie: "ogh_acomp=" + COOKIE_ANDY }, body: { persona: "p-andy", empresa: "Otra" } }), carga);
  assert.equal(carga.codigo, 200);

  // Pero no en la planilla del otro.
  const ajena = respuesta();
  await postulacion(pedido({ headers: { cookie: "ogh_acomp=" + COOKIE_ANDY }, body: { persona: "p-hernan", empresa: "Otra" } }), ajena);
  assert.equal(ajena.codigo, 403);

  const borrarAjena = respuesta();
  await postulacion(pedido({ method: "DELETE", headers: { cookie: "ogh_acomp=" + COOKIE_ANDY }, body: { id: "q-hernan" } }), borrarAjena);
  assert.equal(borrarAjena.codigo, 403);
});

test("las instancias del proceso: cada uno ve y toca solo las suyas", async () => {
  baseDelPanel({ quien: "p-andy", rol: "participante" });
  const ve = respuesta();
  await datos({ method: "GET", headers: { cookie: "ogh_acomp=" + COOKIE_ANDY } }, ve);
  assert.deepEqual(ve.cuerpo.instancias.map((i) => i.id), ["i-andy"]);
  assert.ok(!JSON.stringify(ve.cuerpo).includes("LA TECNICA DE HERNAN"),
            "el proceso del otro no puede salir ni escondido en el JSON");

  // Las carga ÉL, igual que las postulaciones: es su parte del trato.
  const carga = respuesta();
  await instancia(pedido({ headers: { cookie: "ogh_acomp=" + COOKIE_ANDY },
                           body: { postulacion: "q-andy", que: "Técnica", cuando: "2026-12-10" } }), carga);
  assert.equal(carga.codigo, 200);

  // Pero no en el proceso del otro, ni creando, ni editando, ni borrando.
  const ajena = respuesta();
  await instancia(pedido({ headers: { cookie: "ogh_acomp=" + COOKIE_ANDY },
                           body: { postulacion: "q-hernan", que: "Técnica" } }), ajena);
  assert.equal(ajena.codigo, 403);

  const editaAjena = respuesta();
  await instancia(pedido({ method: "PATCH", headers: { cookie: "ogh_acomp=" + COOKIE_ANDY },
                           body: { id: "i-hernan", cuando: "2027-01-01" } }), editaAjena);
  assert.equal(editaAjena.codigo, 403);

  const borraAjena = respuesta();
  await instancia(pedido({ method: "DELETE", headers: { cookie: "ogh_acomp=" + COOKIE_ANDY },
                           body: { id: "i-hernan" } }), borraAjena);
  assert.equal(borraAjena.codigo, 403);
});

test("una instancia sin nombre no entra", async () => {
  baseDelPanel({ quien: "p-andy", rol: "participante" });
  const res = respuesta();
  await instancia(pedido({ headers: { cookie: "ogh_acomp=" + COOKIE_ANDY },
                           body: { postulacion: "q-andy", que: "   " } }), res);
  assert.equal(res.codigo, 400);
});

test("una entrevista que se cae se desagenda: la fecha se puede VACIAR", async () => {
  // Distinto de no tocarla. Si fuera un COALESCE como en las otras tablas, mandar null dejaría la
  // fecha vieja y la instancia seguiría apareciendo como el próximo paso para siempre.
  baseDelPanel({ quien: "p-andy", rol: "participante" });
  const res = respuesta();
  await instancia(pedido({ method: "PATCH", headers: { cookie: "ogh_acomp=" + COOKIE_ANDY },
                           body: { id: "i-andy", cuando: null } }), res);
  assert.equal(res.codigo, 200);
  const update = base.consultas.find((c) => c.startsWith("UPDATE acomp_instancias"));
  assert.match(update, /cuando = CASE WHEN/, "la fecha tiene que poder vaciarse, no un COALESCE");
});

test("Cande ve y toca los procesos de los dos", async () => {
  baseDelPanel({ quien: "p-cande", rol: "coach" });
  const ve = respuesta();
  await datos({ method: "GET", headers: { cookie: "ogh_acomp=" + COOKIE_ANDY } }, ve);
  assert.equal(ve.cuerpo.instancias.length, 2);

  const edita = respuesta();
  await instancia(pedido({ method: "PATCH", headers: { cookie: "ogh_acomp=" + COOKIE_ANDY },
                           body: { id: "i-hernan", cuando: "2026-12-10" } }), edita);
  assert.equal(edita.codigo, 200);
});

test("Cande ve y toca las planillas de los dos", async () => {
  baseDelPanel({ quien: "p-cande", rol: "coach" });
  const ve = respuesta();
  await datos({ method: "GET", headers: { cookie: "ogh_acomp=" + COOKIE_ANDY } }, ve);
  assert.equal(ve.cuerpo.postulaciones.length, 2);

  const edita = respuesta();
  await postulacion(pedido({ method: "PATCH", headers: { cookie: "ogh_acomp=" + COOKIE_ANDY }, body: { id: "q-hernan", estado: "Entrevista" } }), edita);
  assert.equal(edita.codigo, 200);
});

test("una postulación sin empresa no entra", async () => {
  baseDelPanel({ quien: "p-andy", rol: "participante" });
  const res = respuesta();
  await postulacion(pedido({ headers: { cookie: "ogh_acomp=" + COOKIE_ANDY }, body: { persona: "p-andy", empresa: "   " } }), res);
  assert.equal(res.codigo, 400);
});

test("el programa lo arma Cande, no el participante", async () => {
  baseDelPanel({ quien: "p-andy", rol: "participante" });
  for (const [metodo, body] of [["POST", { texto: "un paso mío" }], ["PATCH", { id: "p-diag", texto: "x" }], ["DELETE", { id: "p-diag" }]]) {
    const res = respuesta();
    await paso(pedido({ method: metodo, headers: { cookie: "ogh_acomp=" + COOKIE_ANDY }, body }), res);
    assert.equal(res.codigo, 403, metodo);
  }
});

test("Cande ve a los dos", async () => {
  baseDelPanel({ quien: "p-cande", rol: "coach" });
  const res = respuesta();
  await datos({ method: "GET", headers: { cookie: "ogh_acomp=" + COOKIE_ANDY } }, res);
  assert.equal(res.codigo, 200);
  assert.deepEqual(res.cuerpo.gente.map((g) => g.id), ["p-hernan", "p-andy"]);
  assert.equal(res.cuerpo.tareas.length, 3, "las dos entregadas y el borrador que está preparando");
});

test("el participante puede tildar lo suyo y no lo del otro", async () => {
  baseDelPanel({ quien: "p-andy", rol: "participante" });
  const mia = respuesta();
  await tarea(pedido({ method: "PATCH", headers: { cookie: "ogh_acomp=" + COOKIE_ANDY }, body: { id: "a1a", hecha: true } }), mia);
  assert.equal(mia.codigo, 200);
  assert.equal(mia.cuerpo.tarea.hecha, true);

  const ajena = respuesta();
  await tarea(pedido({ method: "PATCH", headers: { cookie: "ogh_acomp=" + COOKIE_ANDY }, body: { id: "h1a", hecha: true } }), ajena);
  assert.equal(ajena.codigo, 404);
});

test("crear y borrar tareas es solo de Cande", async () => {
  baseDelPanel({ quien: "p-andy", rol: "participante" });
  const creando = respuesta();
  await tarea(pedido({ headers: { cookie: "ogh_acomp=" + COOKIE_ANDY }, body: { persona: "p-andy", texto: "me pongo una tarea yo", semana: 1 } }), creando);
  assert.equal(creando.codigo, 403);

  const borrando = respuesta();
  await tarea(pedido({ method: "DELETE", headers: { cookie: "ogh_acomp=" + COOKIE_ANDY }, body: { id: "a1a" } }), borrando);
  assert.equal(borrando.codigo, 403);
});

// La existencia de la persona dejó de ser un SELECT aparte y vive adentro del INSERT, para ahorrar
// un viaje a Neon. Si el WHERE se escribiera mal, el alta pasaría a inventar filas colgadas.
test("no se carga nada a una persona que no existe", async () => {
  baseDelPanel({ quien: "p-cande", rol: "coach" });

  const suelta = respuesta();
  await tarea(pedido({
    headers: { cookie: "ogh_acomp=" + COOKIE_ANDY },
    body: { persona: "p-fantasma", texto: "Algo" },
  }), suelta);
  assert.equal(suelta.codigo, 403, "una tarea a nadie no se guarda");

  const planilla = respuesta();
  await postulacion(pedido({
    headers: { cookie: "ogh_acomp=" + COOKIE_ANDY },
    body: { persona: "p-fantasma", empresa: "Otra" },
  }), planilla);
  assert.equal(planilla.codigo, 403, "una postulación a nadie tampoco");
});

// ——— Los PDF de las sesiones ———
//
// El archivo vive en un blob PRIVADO: pedirlo sin el token da 403. Por eso la URL del blob no sale
// nunca al navegador y el PDF pasa por /api/acompanamiento/material, que mira quién entró. Si eso
// se rompiera, el PDF de uno (con su CV adentro) lo abriría el otro con solo cambiar el id.

/** fetch de mentira para el blob: devuelve un PDF y guarda con qué cabeceras se lo pidieron. */
function blobDeMentira() {
  const pedidos = [];
  const antes = globalThis.fetch;
  globalThis.fetch = async (url, opciones) => {
    pedidos.push({ url: String(url), opciones });
    return { ok: true, status: 200, arrayBuffer: async () => new TextEncoder().encode("%PDF-1.4").buffer };
  };
  return { pedidos, devolver: () => { globalThis.fetch = antes; } };
}

test("el PDF de uno no lo abre el otro", async () => {
  baseDelPanel({ quien: "p-andy", rol: "participante" });
  const blob = blobDeMentira();
  try {
    const res = respuesta();
    await material({ method: "GET", headers: { cookie: "ogh_acomp=" + COOKIE_ANDY }, query: { id: "m-hernan" } }, res);
    assert.equal(res.codigo, 404, "el de Hernán no existe para Andy");
    assert.equal(blob.pedidos.length, 0, "ni siquiera se pidió el archivo");
  } finally {
    blob.devolver();
  }
});

test("el PDF propio se abre, y la URL del blob no sale del servidor", async () => {
  baseDelPanel({ quien: "p-andy", rol: "participante" });
  const blob = blobDeMentira();
  process.env.BLOB_READ_WRITE_TOKEN = "token-de-prueba";
  try {
    const res = respuesta();
    await material({ method: "GET", headers: { cookie: "ogh_acomp=" + COOKIE_ANDY }, query: { id: "m-andy" } }, res);
    assert.equal(res.codigo, 200);
    assert.equal(res.cabeceras["content-type"], "application/pdf");
    assert.equal(blob.pedidos.length, 1);
    assert.equal(blob.pedidos[0].url, "https://x.private.blob.vercel-storage.com/andy.pdf");
    assert.match(blob.pedidos[0].opciones.headers.Authorization, /^Bearer /,
      "sin el token el blob privado contesta 403");
    // El nombre del archivo que baja no puede llevar tildes: algunos navegadores lo descartan entero.
    assert.match(res.cabeceras["content-disposition"], /^inline; filename="[\x20-\x7e]+\.pdf"$/);
  } finally {
    blob.devolver();
    delete process.env.BLOB_READ_WRITE_TOKEN;
  }
});

test("el panel manda la ficha del PDF, nunca la URL del blob", async () => {
  baseDelPanel({ quien: "p-andy", rol: "participante" });
  const res = respuesta();
  await datos({ method: "GET", headers: { cookie: "ogh_acomp=" + COOKIE_ANDY } }, res);
  assert.deepEqual(res.cuerpo.material.map((m) => m.id), ["m-andy"], "el de Hernán no viaja");
  assert.ok(!JSON.stringify(res.cuerpo).includes("blob.vercel-storage.com"));
});

test("los PDF los sube y los saca Cande, no el participante", async () => {
  baseDelPanel({ quien: "p-andy", rol: "participante" });

  const subiendo = respuesta();
  await material(pedido({
    headers: { cookie: "ogh_acomp=" + COOKIE_ANDY },
    body: { persona: "p-andy", titulo: "Mío", archivo: "https://x.private.blob.vercel-storage.com/y.pdf" },
  }), subiendo);
  assert.equal(subiendo.codigo, 403);

  const sacando = respuesta();
  await material(pedido({
    method: "DELETE", headers: { cookie: "ogh_acomp=" + COOKIE_ANDY }, body: { id: "m-andy" },
  }), sacando);
  assert.equal(sacando.codigo, 403);
});

test("Cande cuelga un PDF y la semana sale del título", async () => {
  baseDelPanel({ quien: "p-cande", rol: "coach" });

  const res = respuesta();
  await material(pedido({
    headers: { cookie: "ogh_acomp=" + COOKIE_ANDY },
    body: {
      persona: "p-andy", titulo: "Andres - Semana 3", semana: "3",
      archivo: "https://x.private.blob.vercel-storage.com/nuevo.pdf",
    },
  }), res);
  assert.equal(res.codigo, 200);
  assert.equal(res.cuerpo.material.semana, 3);

  // Un link que no es http no entra: el href lo abre el navegador de la persona, no el nuestro.
  const raro = respuesta();
  await material(pedido({
    headers: { cookie: "ogh_acomp=" + COOKIE_ANDY },
    body: { persona: "p-andy", titulo: "Raro", archivo: "javascript:alert(1)" },
  }), raro);
  assert.equal(raro.codigo, 403);

  // Y tampoco se le cuelga nada a alguien que no existe.
  const fantasma = respuesta();
  await material(pedido({
    headers: { cookie: "ogh_acomp=" + COOKIE_ANDY },
    body: { persona: "p-fantasma", titulo: "Algo", archivo: "https://x.private.blob.vercel-storage.com/z.pdf" },
  }), fantasma);
  assert.equal(fantasma.codigo, 403);
});
