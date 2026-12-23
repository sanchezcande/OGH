// Que ninguna pieza salga con un CTA que no entrega nada (23/12/2026).
import test from "node:test";
import assert from "node:assert/strict";
import { avisoDelCta, palabraDelCta, porQueNoContesta } from "../lib/ctaPrendido.js";

const HOY = new Date("2026-12-23T12:00:00Z");

test("saca la palabra del CTA del caption, con tilde y sin tilde", () => {
  assert.equal(palabraDelCta("Comentá AUMENTO si ya trabajás y querés cobrar más."), "aumento");
  assert.equal(palabraDelCta("Comenta TRABAJO y te paso el link de la llamada"), "trabajo");
  assert.equal(palabraDelCta("Comentá CV y entrás donde busco devs"), "cv");
  assert.equal(palabraDelCta("un reel que no pide nada"), null);
  assert.equal(palabraDelCta(""), null);
});

test("CV y DEV contestan sin llave propia", () => {
  assert.equal(porQueNoContesta("cv", { activo: true }, HOY), null);
  assert.equal(porQueNoContesta("dev", { activo: true }, HOY), null);
});

test("la palabra sin llave en dm_config no contesta, y lo dice", () => {
  const motivo = porQueNoContesta("aumento", { activo: true }, HOY);
  assert.match(motivo, /no hay llave "aumento"/);
});

test("con la llave prendida y en rango, contesta", () => {
  const config = { activo: true, aumento: { activo: true, desde: "2026-12-22T00:00:00Z" } };
  assert.equal(porQueNoContesta("aumento", config, HOY), null);
});

test("una llave vencida no contesta (el caso de ENTREVISTA el 02/12)", () => {
  const config = { activo: true, entrevista: { activo: true, desde: "2026-11-22T03:00:00Z", hasta: "2026-12-02T00:00:00Z" } };
  assert.match(porQueNoContesta("entrevista", config, HOY), /fuera de su rango/);
});

test("con el cron de comentarios apagado no contesta ninguna", () => {
  assert.match(porQueNoContesta("cv", { activo: false }, HOY), /apagado/);
});

test("el aviso nombra la pieza, el CTA y qué hacer", () => {
  const aviso = avisoDelCta({ red: "ig-broll", item: "c271", caption: "Comentá AUMENTO si ya trabajás" }, { activo: true }, HOY);
  assert.equal(aviso.campos.CTA, "comentá AUMENTO");
  assert.equal(aviso.campos.Pieza, "ig-broll c271");
  assert.match(aviso.campos["Qué hacer"], /dm_config/);
});

test("si el CTA contesta no hay aviso", () => {
  const config = { activo: true, aumento: { activo: true, desde: "2026-12-22T00:00:00Z" } };
  assert.equal(avisoDelCta({ red: "ig-broll", item: "c271", caption: "Comentá AUMENTO" }, config, HOY), null);
  assert.equal(avisoDelCta({ red: "ig-reel", item: "x", caption: "sin cta" }, config, HOY), null);
});
