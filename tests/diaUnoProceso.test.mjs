// La línea de tiempo de cada postulación en el panel Día uno (lib/diaUnoProceso.js), 02/12/2026.
//
// Lo que se mira acá es lo que no se ve mirando la pantalla un martes cualquiera:
//   - la cuenta de días es SOLO hacia adelante. Cande: "te dije solo faltan x días, no pongas fue
//     hace x días". Un "hace 5 días" que se cuela ensucia todas las filas viejas;
//   - no hay campo "ya pasó": lo dice la fecha. Hoy todavía cuenta como pendiente, porque la
//     entrevista puede ser a las seis de la tarde;
//   - "qué sigue" es la MÁS PRÓXIMA, no la primera cargada ni la última;
//   - el contador de silencio arranca recién a los diez días y solo para las que siguen en
//     Postulado: si ya contestaron, el silencio dejó de ser el problema;
//   - todas las fechas son el día de ARGENTINA. Si se compararan como Date con hora, en Bali
//     (11 h adelante) una entrevista de hoy aparecería como pasada desde la madrugada.
import { test } from "node:test";
import assert from "node:assert/strict";

const { cuantoFalta, diasSinRespuesta, loQueSigue, tareasComoLasVe } =
  await import("../lib/diaUnoProceso.js");

const HOY = "2026-12-02";

// ——— cuantoFalta ———

test("la cuenta de días es solo hacia adelante", () => {
  assert.equal(cuantoFalta("2026-12-04", HOY), "faltan 2 días");
  assert.equal(cuantoFalta("2026-12-03", HOY), "falta 1 día", "uno solo va en singular");
  assert.equal(cuantoFalta("2026-12-02", HOY), "es hoy");
  // Lo de atrás no se cuenta: la fila muestra la fecha y nada más.
  assert.equal(cuantoFalta("2026-12-01", HOY), "");
  assert.equal(cuantoFalta("2026-11-27", HOY), "");
});

test("sin fecha no inventa una cuenta", () => {
  assert.equal(cuantoFalta(null, HOY), "");
  assert.equal(cuantoFalta("", HOY), "");
  assert.equal(cuantoFalta("2026-12-04", null), "");
});

test("la cuenta cruza fin de mes y año sin romperse", () => {
  assert.equal(cuantoFalta("2027-01-01", "2026-12-30"), "faltan 2 días");
  assert.equal(cuantoFalta("2026-12-01", "2026-11-30"), "falta 1 día");
});

// ——— loQueSigue ———

test("qué sigue es la más próxima, no la primera cargada", () => {
  const lista = [
    { id: "i3", que: "Con el CTO", cuando: "2026-12-20" },
    { id: "i1", que: "RRHH", cuando: "2026-11-27" },
    { id: "i2", que: "Técnica", cuando: "2026-12-04" },
  ];
  assert.equal(loQueSigue(lista, HOY).que, "Técnica");
});

test("la de hoy todavía cuenta como pendiente", () => {
  // La entrevista puede ser a las seis de la tarde: hasta que el día no termina, falta.
  const lista = [{ id: "i1", que: "Técnica", cuando: HOY }];
  assert.equal(loQueSigue(lista, HOY).que, "Técnica");
});

test("si todo ya pasó no hay próximo paso, y eso es información", () => {
  const lista = [
    { id: "i1", que: "RRHH", cuando: "2026-11-27" },
    { id: "i2", que: "Técnica", cuando: "2026-12-01" },
  ];
  assert.equal(loQueSigue(lista, HOY), null, "sin próximo paso, alguien se tiene que mover");
});

test("una instancia sin fecha no es el próximo paso", () => {
  const lista = [{ id: "i1", que: "RRHH", cuando: null }];
  assert.equal(loQueSigue(lista, HOY), null);
});

test("sin instancias no explota", () => {
  assert.equal(loQueSigue([], HOY), null);
  assert.equal(loQueSigue(undefined, HOY), null);
});

// ——— diasSinRespuesta ———

test("el silencio se cuenta recién a los diez días", () => {
  const q = (fecha) => ({ estado: "Postulado", fecha });
  assert.equal(diasSinRespuesta(q("2026-11-30"), HOY), 0, "dos días de silencio es normal");
  assert.equal(diasSinRespuesta(q("2026-11-23"), HOY), 0, "nueve tampoco");
  assert.equal(diasSinRespuesta(q("2026-11-22"), HOY), 10, "diez sí");
  assert.equal(diasSinRespuesta(q("2026-11-20"), HOY), 12);
});

test("si ya contestaron, el silencio dejó de ser el problema", () => {
  const vieja = "2026-10-01";
  for (const estado of ["Me contestaron", "Entrevista", "Oferta", "No"]) {
    assert.equal(diasSinRespuesta({ estado, fecha: vieja }, HOY), 0, estado);
  }
  assert.equal(diasSinRespuesta({ estado: "Postulado", fecha: vieja }, HOY), 62);
});

test("sin fecha o sin postulación no cuenta nada", () => {
  assert.equal(diasSinRespuesta(null, HOY), 0);
  assert.equal(diasSinRespuesta({ estado: "Postulado", fecha: null }, HOY), 0);
  assert.equal(diasSinRespuesta({ estado: "Postulado", fecha: "2026-11-20" }, null), 0);
});

// ——— tareasComoLasVe: ella mirando el panel con los ojos del participante ———

const TAREAS = [
  { id: "a", persona: "p-hernan", texto: "Corregir el CV", entregada: true },
  { id: "b", persona: "p-hernan", texto: "Tres postulaciones mas", entregada: false },
  { id: "c", persona: "p-andres", texto: "La del otro", entregada: true },
];

test("en su propio panel ella ve todo, borradores incluidos", () => {
  const vistas = tareasComoLasVe(TAREAS, "p-hernan", false);
  assert.deepEqual(vistas.map((t) => t.id), ["a", "b"]);
});

test("mirando como el, un borrador NO aparece", () => {
  // Si apareciera, ella estaria mirando una pantalla que el no tiene: todavia no se lo dio.
  const vistas = tareasComoLasVe(TAREAS, "p-hernan", true);
  assert.deepEqual(vistas.map((t) => t.id), ["a"]);
});

test("nunca se cuela una tarea de otra persona", () => {
  for (const comoEl of [true, false]) {
    const vistas = tareasComoLasVe(TAREAS, "p-hernan", comoEl);
    assert.ok(vistas.every((t) => t.persona === "p-hernan"), "comoEl=" + comoEl);
  }
});

test("sin tareas no explota", () => {
  assert.deepEqual(tareasComoLasVe(undefined, "p-hernan", true), []);
  assert.deepEqual(tareasComoLasVe([], "p-hernan", false), []);
});
