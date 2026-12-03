import React from "react";
import Head from "next/head";
import styled, { createGlobalStyle } from "styled-components";
import { upload } from "@vercel/blob/client";

import { useTrampa } from "../lib/trampaForm";
import { cuantoFalta, diasSinRespuesta, loQueSigue, tareasComoLasVe } from "../lib/diaUnoProceso";

// "Día uno": el panel del acompañamiento 1 a 1, las tareas de cada semana que marcan Cande y la
// persona.
//
// 29/11/2026. Antes las tareas vivían en un dossier HTML por sesión y en WhatsApp, así que nadie
// sabía qué estaba hecho. Cande, textual: "estaría bueno que sea tipo una parte de opengatehub, no?
// y que tengan usuario y clave y que se recuerde en el browser o algo así, así la ingresan una sola
// vez".
//
// El nombre lo eligió ella el 30/11, después de ver "Acompañamiento 1 a 1" y decir "más marketing,
// que se sientan que son parte de algo no se, que están avanzando hacia su trabajo, medio brainwash
// que ya tienen trabajo quizás me gustaría".
//
// Por qué "Día uno" solo, sin "tu": es el nombre del lugar, no una promesa con fecha. Ese título lo
// van a leer unas treinta veces en seis semanas, y "tu día uno" en la semana 5 sin oferta se lee
// como un reproche. El empuje va en el nombre de cada semana (SEMANAS), que sube hasta Día uno: la
// última semana SIEMPRE es Día uno y las anteriores rotan las otras tres, así la escalera sirve
// igual para los 6 de Hernán que para los 4 de Andy. Las frases son de ella, tal cual: el 30/11
// probé agregarles una cola ("Empieza acá", "se arma con esto") y las rechazó, "me gustaban antes
// más simples".
//
// Las rutas de la API siguen diciendo /api/acompanamiento: nadie las ve y renombrarlas no le cambia
// nada a ellos.
//
// El diseño es el que ella aprobó como artifact: negro y burdeos, dos columnas que en el celular
// pasan a una. Desde el celular lo abren ellos, así que eso manda: los tildes son grandes y nada
// necesita apuntar fino.
//
// Lo que ve cada uno NO lo decide esta página: /api/acompanamiento/datos solo manda las tareas de
// quien tiene permiso de verlas (lib/acompanamiento.js). Acá no hay nada que esconder.

// 01/12/2026, el look. Ella: "lo haría más techie no? a la estética, y motivador". Antes era crema
// y serif, igual que el sitio. Ahora es una consola: fondo casi negro, mono para todo lo que es
// estructura y número (semanas, fechas, porcentaje) e Inter solo para el texto de la tarea, que es
// lo único que se lee de corrido. El burdeos de la marca sobre negro es el #cc5a50 de los
// carruseles, no el #6b2737, que sobre oscuro no se ve.
//
// Lo motivador no son frases pegadas encima: es que el avance se vea. El porcentaje es lo más
// grande de la pantalla, la barra está segmentada para que cada tilde mueva un bloque entero, el
// tilde se pone verde, y arriba del nombre dice en qué día del camino va.
//
// 01/12, los dos modos. Ella: "que tenga modo claro tambien". Los colores ya no son constantes de
// JavaScript sino variables de CSS, así el mismo componente sirve para los dos modos y el cambio es
// instantáneo, sin volver a dibujar nada. El burdeos NO es el mismo en los dos: sobre negro el
// #6b2737 de la web no se ve, y sobre crema el #cc5a50 de los carruseles queda lavado.
//
// Arranca en el modo que tenga puesto la compu o el celular. Si tocan el botón, esa elección le
// gana al sistema y queda guardada en ese navegador.
const TINTA = "var(--tinta)";
const BURDEOS = "var(--burdeos)";
const BURDEOS_CLARO = "var(--burdeos-claro)";
const SOBRE_BURDEOS = "var(--sobre-burdeos)";
const FONDO = "var(--fondo)";
const PANEL = "var(--panel)";
const HUECO = "var(--hueco)";
const LINEA = "var(--linea)";
const SUAVE = "var(--suave)";
const OK = "var(--ok)";
const TARDE = "var(--tarde)";
const MONO = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

const OSCURO = `
  --tinta: #edeae5;
  --burdeos: #cc5a50;
  --burdeos-claro: rgba(204, 90, 80, 0.15);
  --sobre-burdeos: #15120f;
  --fondo: #0f0f11;
  --panel: #17171a;
  --hueco: #1e1e22;
  --linea: #2c2c33;
  --suave: #8d8a86;
  --ok: #4fb286;
  --tarde: #e0a33f;
  color-scheme: dark;
`;

const CLARO = `
  --tinta: #17150f;
  --burdeos: #8a2f3d;
  --burdeos-claro: rgba(138, 47, 61, 0.1);
  --sobre-burdeos: #ffffff;
  --fondo: #f6f4f2;
  --panel: #ffffff;
  --hueco: #f6f4f2;
  --linea: #e3ded9;
  --suave: #6d655c;
  --ok: #2f6b4f;
  --tarde: #9c3b22;
  color-scheme: light;
`;

const Fondo = createGlobalStyle`
  :root { ${OSCURO} }
  /* Sin elección propia manda el sistema; con elección propia, ella le gana. */
  @media (prefers-color-scheme: light) { :root:not([data-tema="oscuro"]) { ${CLARO} } }
  :root[data-tema="claro"] { ${CLARO} }
  :root[data-tema="oscuro"] { ${OSCURO} }
  body { background: var(--fondo); margin: 0; }
  ::selection { background: var(--burdeos); color: var(--sobre-burdeos); }
`;

const Envoltorio = styled.div`
  max-width: 1080px;
  margin: 0 auto;
  padding: 28px 16px 72px;
  color: ${TINTA};
  font-family: Inter, system-ui, -apple-system, sans-serif;
  font-size: 15px;
  ::placeholder { color: ${SUAVE}; opacity: 1; }
  line-height: 1.55;
  -webkit-text-size-adjust: 100%;
`;

const Titulo = styled.h1`
  font-family: ${MONO};
  font-weight: 700;
  font-size: 1.9rem;
  letter-spacing: -0.02em;
  margin: 0;
  line-height: 1.12;

  /* El cursor que parpadea: es lo único que se mueve en toda la pantalla. */
  &::after {
    content: "_";
    color: ${BURDEOS};
    animation: late 1.1s steps(2, start) infinite;
  }
  @keyframes late { to { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { &::after { animation: none; } }
  @media (max-width: 560px) { font-size: 1.55rem; }
`;

const Bajada = styled.p`
  color: ${SUAVE};
  margin: 4px 0 22px;
  font-size: 0.94rem;
`;

const Grilla = styled.div`
  display: grid;
  grid-template-columns: 250px 1fr;
  gap: 20px;
  align-items: start;
  @media (max-width: 760px) { grid-template-columns: 1fr; }
`;

const Panel = styled.section`
  background: ${PANEL};
  border: 1px solid ${LINEA};
  border-radius: 10px;
  padding: 22px;
  min-width: 0;
`;

const Rotulo = styled.p`
  font-family: ${MONO};
  font-size: 0.68rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: ${SUAVE};
  margin: 0 0 10px;
  font-weight: 600;
`;

const Gente = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;

  button {
    width: 100%;
    text-align: left;
    background: none;
    border: 0;
    padding: 11px 10px;
    border-radius: 7px;
    font: inherit;
    color: inherit;
    cursor: pointer;
    /* En columna y no en fila: el nombre largo envolvía y la cuenta quedaba colgada en el medio. */
    display: flex;
    flex-direction: column;
    gap: 2px;
    align-items: flex-start;
  }
  button:hover { background: ${BURDEOS_CLARO}; }
  button[aria-current="true"] { background: ${BURDEOS}; color: ${SOBRE_BURDEOS}; font-weight: 500; }
  button[aria-current="true"] span { color: ${SOBRE_BURDEOS}; opacity: 0.75; }
`;

const Cuenta = styled.span`
  font-family: ${MONO};
  font-size: 0.76rem;
  color: ${SUAVE};
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
`;

const Campo = styled.input`
  font: inherit;
  color: inherit;
  background: ${HUECO};
  border: 1px solid ${LINEA};
  border-radius: 7px;
  padding: 10px 11px;
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  &:focus-visible { outline: 2px solid ${BURDEOS}; outline-offset: 1px; }
`;

const Elegir = styled.select`
  font: inherit;
  color: inherit;
  background: ${HUECO};
  border: 1px solid ${LINEA};
  border-radius: 7px;
  padding: 10px 11px;
  width: 100%;
  box-sizing: border-box;
`;

const Boton = styled.button`
  background: ${BURDEOS};
  color: ${SOBRE_BURDEOS};
  border: 0;
  border-radius: 7px;
  padding: 11px 15px;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  &:disabled { opacity: 0.55; cursor: default; }
  &:focus-visible { outline: 2px solid ${TINTA}; outline-offset: 2px; }
`;

// El "Sumar" del renglón del proceso. El Boton normal mide 11px de alto de padding y tipografía
// entera: al lado de un select de .78rem y una fecha de .70rem sobresale arriba y abajo. 02/12,
// Cande: "el botón sumar re sobresale, queda raro, o sea arriba y abajo".
const BotonChico = styled(Boton)`
  font-size: 0.78rem;
  padding: 4px 12px;
  border-radius: 6px;
`;

const BotonFino = styled(Boton)`
  background: none;
  color: ${BURDEOS};
  border: 1px solid ${LINEA};
  font-weight: 400;
  &:hover { border-color: ${BURDEOS}; }
`;

const Cabeza = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 4px;

  h2 {
    font-family: ${MONO};
    font-weight: 500;
    font-size: 1.35rem;
    letter-spacing: -0.01em;
    margin: 0;
  }
`;

// La barra va segmentada a propósito: en una barra lisa un tilde mueve dos píxeles y no se siente
// nada. En bloques, cada tilde prende uno entero.
const Barra = styled.div`
  height: 12px;
  background: ${HUECO};
  border: 1px solid ${LINEA};
  border-radius: 4px;
  overflow: hidden;
  margin: 10px 0 10px;
  i {
    display: block;
    height: 100%;
    background: repeating-linear-gradient(
      90deg, ${BURDEOS} 0 9px, transparent 9px 13px
    );
    transition: width 0.35s ease;
  }
  @media (prefers-reduced-motion: reduce) { i { transition: none; } }
`;

// El porcentaje es lo más grande de la pantalla. Es el número que miran para saber cómo van.
const Numero = styled.div`
  font-family: ${MONO};
  font-weight: 700;
  font-size: 2.6rem;
  line-height: 1;
  letter-spacing: -0.03em;
  color: ${BURDEOS};
  font-variant-numeric: tabular-nums;
  i { font-style: normal; font-size: 1.1rem; color: ${SUAVE}; margin-left: 2px; }
  @media (max-width: 560px) { font-size: 2.1rem; }
`;

const Meta = styled.p`
  font-family: ${MONO};
  font-size: 0.72rem;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: ${SUAVE};
  margin: 5px 0 0;
`;

// Una línea sola, que cambia con el avance. No es una arenga: dice dónde está parado.
const Empuje = styled.p`
  margin: 0 0 20px;
  font-size: 0.9rem;
  color: ${SUAVE};
  b { color: ${TINTA}; font-family: ${MONO}; font-weight: 500; }
`;

const Semana = styled.div`
  border-top: 1px solid ${LINEA};
  padding-top: 22px;
  margin-top: 34px;
  &:first-of-type { border-top: 0; margin-top: 0; padding-top: 0; }

  h3 {
    font-family: ${MONO};
    font-size: 0.72rem;
    letter-spacing: 0.11em;
    text-transform: uppercase;
    color: ${SUAVE};
    margin: 0 0 14px;
    font-weight: 500;
  }
  h3 b { color: ${BURDEOS}; font-weight: 700; }
`;

// Grilla y no flex: con flex, la fecha y los botones le comían el ancho al texto y en el celular
// cada tarea caía en seis renglones de tres palabras. Con columnas fijas el texto se lleva todo lo
// que sobra y las fechas quedan alineadas una debajo de la otra. En el celular la fecha y los
// botones bajan a su propio renglón.
// $paso es el renglón del programa, que no tiene tilde: sin esa primera columna de 20px el texto
// caía adentro del hueco del checkbox y salía una letra por renglón.
const Tarea = styled.div`
  display: grid;
  grid-template-columns: ${(p) => (p.$paso ? "minmax(0, 1fr) auto auto" : "20px minmax(0, 1fr) auto")};
  column-gap: 11px;
  row-gap: 3px;
  align-items: start;
  padding: 13px 0;
  border-bottom: 1px dotted ${LINEA};
  &:last-child { border-bottom: 0; }
  ${(p) => (p.$borrador ? `opacity:.82;` : "")}

  input[type="checkbox"] {
    width: 20px;
    height: 20px;
    flex: none;
    margin: 2px 0 0;
    /* Verde al tildar: el burdeos es el color de lo que falta, no el del premio. */
    accent-color: ${OK};
  }
  label {
    min-width: 0;
    overflow-wrap: anywhere;
    cursor: pointer;
    ${(p) => (p.$lista ? `color:${SUAVE};text-decoration:line-through;` : "")}
  }

  @media (max-width: 620px) {
    grid-template-columns: ${(p) => (p.$paso ? "minmax(0, 1fr) auto auto" : "20px minmax(0, 1fr)")};
  }
`;

// La fecha, el cartel de borrador y los botones. En pantalla grande van a la derecha del texto; en
// el celular, abajo, para que el texto se lea entero.
const Acciones = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 9px;

  @media (max-width: 620px) {
    grid-column: 2 / -1;
    justify-content: flex-start;
  }
`;

const Vence = styled.span`
  font-family: ${MONO};
  font-size: 0.73rem;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  color: ${(p) => (p.$tarde ? TARDE : p.$ok ? OK : SUAVE)};
  font-weight: ${(p) => (p.$tarde ? 500 : 400)};
`;

const Chico = styled.button`
  background: none;
  border: 0;
  color: ${SUAVE};
  cursor: pointer;
  font: inherit;
  font-size: 0.78rem;
  padding: 2px 4px;
  &:hover { color: ${BURDEOS}; }
`;

const Chip = styled.span`
  font-family: ${MONO};
  font-size: 0.63rem;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  font-weight: 600;
  color: ${BURDEOS};
  background: ${BURDEOS_CLARO};
  border-radius: 99px;
  padding: 2px 7px;
  white-space: nowrap;
`;

const Notas = styled.div`
  grid-column: 2 / -1;
  margin: 3px 0 1px;
  color: ${SUAVE};
  font-size: 0.89rem;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  a { color: ${BURDEOS}; }
`;

// El detalle ya no va abajo de cada tarea: la lista se leía como un texto largo y no como una
// lista. La tarea queda en la acción sola, con una marquita, y el detalle baja al pie de la semana.
const Marca = styled.sup`
  font-family: ${MONO};
  font-size: 0.6rem;
  font-weight: 600;
  color: ${BURDEOS};
  margin-left: 4px;
  top: -0.45em;
`;

const Pie = styled.div`
  grid-column: 1 / -1;
  margin: 20px 0 0;
  padding: 15px 0 0;
  border-top: 1px solid ${LINEA};

  p {
    display: grid;
    grid-template-columns: 17px minmax(0, 1fr);
    gap: 7px;
    margin: 0 0 7px;
    color: ${SUAVE};
    font-size: 0.84rem;
    line-height: 1.5;
    &:last-child { margin-bottom: 0; }
  }
  i {
    font-family: ${MONO};
    font-style: normal;
    font-size: 0.68rem;
    font-weight: 600;
    color: ${BURDEOS};
    padding-top: 2px;
  }
  span { overflow-wrap: anywhere; white-space: pre-wrap; }
  a { color: ${BURDEOS}; }
`;

// Lo deseable va junto y abajo, bajo este renglón. Cande, 02/12: "pensemos para marcar
// imprescindible o deseable". Separarlo gana más que una etiqueta en cada tarea: el que entra ve
// primero lo que tiene que hacer sí o sí, y el resto queda como lo que suma si llega.
const SiSobra = styled.div`
  grid-column: 1 / -1;
  margin: 22px 0 4px;
  font-family: ${MONO};
  font-size: 0.63rem;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: ${SUAVE};
`;

// El interruptor de cada tarea, solo para ella: el mismo switch del modo, chiquito. Prendido es
// imprescindible, apagado es deseable. Cande, 02/12: "no puede ser un switch también?".
const Marcar = styled.button`
  position: relative;
  flex: none;
  width: 34px;
  height: 20px;
  padding: 0;
  border: 0;
  border-radius: 10px;
  background: ${(p) => (p.$clave ? BURDEOS : "rgba(120,120,128,0.26)")};
  cursor: pointer;
  transition: background 0.28s cubic-bezier(0.32, 0.72, 0, 1);

  i {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 2px 5px rgba(0, 0, 0, 0.15), 0 2px 1px rgba(0, 0, 0, 0.06);
    transform: translateX(${(p) => (p.$clave ? "14px" : "0")});
    transition: transform 0.28s cubic-bezier(0.32, 0.72, 0, 1);
  }
  &:focus-visible { outline: 2px solid ${BURDEOS}; outline-offset: 3px; }
  @media (prefers-reduced-motion: reduce) {
    transition: none;
    i { transition: none; }
  }
`;

// El switch solo no dice cuál es cuál, así que al lado va la palabra, en el gris de "editar".
const QueEs = styled.span`
  font-size: 0.78rem;
  color: ${(p) => (p.$clave ? SUAVE : BURDEOS)};
  white-space: nowrap;
`;

const Area = styled.textarea`
  font: inherit;
  color: inherit;
  background: ${HUECO};
  border: 1px solid ${LINEA};
  border-radius: 7px;
  padding: 10px 11px;
  width: 100%;
  min-height: 72px;
  box-sizing: border-box;
  resize: vertical;
  &:focus-visible { outline: 2px solid ${BURDEOS}; outline-offset: 1px; }
`;

const Pestanas = styled.div`
  display: flex;
  gap: 4px;
  margin-bottom: 12px;
  button {
    flex: 1;
    min-width: 0;
    background: none;
    border: 1px solid ${LINEA};
    border-radius: 7px;
    padding: 8px 6px;
    font: inherit;
    font-size: 0.85rem;
    color: ${SUAVE};
    cursor: pointer;
  }
  button[aria-pressed="true"] { background: ${BURDEOS}; border-color: ${BURDEOS}; color: ${SOBRE_BURDEOS}; }
`;

const TituloSemana = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
`;

const Nueva = styled.form`
  display: grid;
  grid-template-columns: 1fr 150px 130px auto;
  gap: 7px;
  margin-top: 16px;
  @media (max-width: 700px) { grid-template-columns: 1fr; }
`;

const Fila = styled.form`
  display: flex;
  gap: 7px;
  margin-top: 12px;
  flex-wrap: wrap;
  > *:first-child { flex: 1; min-width: 150px; }
`;

// Las tres partes del detalle son cajas aparte, no una lista larga con rayas. 02/12, Cande: "te
// pedí que hagas una separación entre los pasos a seguir y la parte de postulaciones, queda junto
// y marea, tipo que sean dos cajas contenedoras distintas".
const Caja = styled.div`
  background: ${HUECO};
  border: 1px solid ${LINEA};
  border-radius: 10px;
  padding: 18px 20px;
  margin-top: 20px;
  min-width: 0;

  @media (max-width: 620px) {
    padding: 15px 14px;
  }
`;

const Planilla = styled(Caja)``;

const NuevaPost = styled.form`
  display: grid;
  grid-template-columns: 1fr 1fr 150px auto;
  gap: 7px;
  margin-top: 16px;
  /* En el celular va una debajo de otra. Esto NO se puede hacer con un style en línea sobre
     <Nueva>: el inline le gana al @media y los campos quedan de un caracter de ancho. */
  @media (max-width: 700px) { grid-template-columns: 1fr; }
`;

const FilaPost = styled.div`
  /* La que ya dijo que no se apaga: queda para la cuenta, no para la vista. */
  opacity: ${(p) => (p.$cerrada ? 0.52 : 1)};
  display: grid;
  grid-template-columns: 1fr 140px 92px auto;
  gap: 8px;
  align-items: baseline;
  padding: 13px 0;
  border-bottom: 1px dotted ${LINEA};
  &:last-of-type { border-bottom: 0; }
  @media (max-width: 620px) {
    grid-template-columns: 1fr auto auto;
    row-gap: 5px;
    /* La empresa se lleva el primer renglón entero y abajo van el estado, la fecha y el borrar. */
    > *:first-child { grid-column: 1 / -1; }
  }
`;

const Empresa = styled.div`
  min-width: 0;
  overflow-wrap: anywhere;
  strong { font-weight: 600; }
  span { color: ${SUAVE}; }
  a { color: ${BURDEOS}; }
`;

// El estado se pinta: de un vistazo se ve dónde está cada una sin leer la palabra.
const COLOR_ESTADO = {
  Postulado: [SUAVE, "transparent"],
  "Me contestaron": [TINTA, HUECO],
  Entrevista: [BURDEOS, BURDEOS_CLARO],
  Oferta: [OK, "rgba(79,178,134,0.14)"],
  No: [SUAVE, "transparent"],
};

const Estado = styled.select`
  font: inherit;
  font-size: 0.82rem;
  color: ${(p) => (COLOR_ESTADO[p.$e] || COLOR_ESTADO.Postulado)[0]};
  background: ${(p) => (COLOR_ESTADO[p.$e] || COLOR_ESTADO.Postulado)[1]};
  font-weight: ${(p) => (p.$e === "Entrevista" || p.$e === "Oferta" ? 600 : 400)};
  border: 1px solid ${(p) => (p.$e === "Entrevista" || p.$e === "Oferta" ? "transparent" : LINEA)};
  border-radius: 99px;
  padding: 3px 8px;
  width: 100%;
`;

// ——— La línea de tiempo de una postulación ———
//
// Cande, 02/12: "que se pueda poner la fecha en la cual se programa el siguiente paso y qué es y la
// fecha en la cual pasó, y la fecha de inicio". El estado dice DÓNDE está; esto dice qué pasó y qué
// viene. Cada instancia tiene su nombre (RRHH, Técnica, o la que ella escriba) y dos fechas: para
// cuándo está agendada y cuándo pasó de verdad.

const Linea = styled.div`
  grid-column: 1 / -1;
  margin: 9px 0 2px;
  padding: 10px 0 2px 13px;
  border-left: 2px solid ${LINEA};
`;

const Instancia = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto auto auto;
  gap: 8px;
  align-items: center;
  margin-bottom: 8px;

  /* Lo que ya pasó se lee firme; lo que todavía falta, más suave: es agenda, no historia. */
  > b {
    font-size: 0.82rem;
    font-weight: ${(p) => (p.$paso ? 600 : 500)};
    color: ${(p) => (p.$paso ? TINTA : SUAVE)};
    overflow-wrap: anywhere;
  }

  @media (max-width: 620px) {
    grid-template-columns: minmax(0, 1fr) auto;
    > b { grid-column: 1 / -1; }
  }
`;

// Cuánto falta, contado. Cande, 02/12: "no me gusta que diga falta, de última que haga la cuenta,
// faltan x días me gusta". Nada que marcar a mano: lo dice el calendario.
const Faltan = styled.span`
  font-family: ${MONO};
  font-size: 0.68rem;
  white-space: nowrap;
  color: ${(p) => (p.$paso ? SUAVE : BURDEOS)};
  font-weight: ${(p) => (p.$hoy ? 700 : 400)};
`;

// "es el:" / "fue el:", pegado a la fecha. Ella lo pidió así: "ahí debería decir, es el: y la fecha".
const EsEl = styled.span`
  font-family: ${MONO};
  font-size: 0.68rem;
  color: ${SUAVE};
  white-space: nowrap;
`;

// Las dos fechas de una instancia. La de "cuándo" se escribe; la de "pasó" también, y vacía quiere
// decir que todavía no pasó. Chiquitas: son datos, no títulos.
const Fecha = styled.input`
  font: inherit;
  font-family: ${MONO};
  font-size: 0.7rem;
  color: ${(p) => (p.$lleno ? TINTA : SUAVE)};
  background: ${(p) => (p.$lleno ? HUECO : "transparent")};
  border: 1px solid ${LINEA};
  border-radius: 7px;
  padding: 2px 6px;
  width: 140px;
  &:focus { outline: 2px solid ${BURDEOS}; outline-offset: 1px; }
`;

// El renglón de "qué sigue": la instancia agendada más próxima, arriba de todo en la fila. Es lo
// único que ella necesita ver sin abrir nada.
const QueSigue = styled.span`
  font-family: ${MONO};
  font-size: 0.7rem;
  color: ${BURDEOS};
  white-space: nowrap;
`;

const Sumar = styled.form`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  margin-top: 9px;
`;

const Cual = styled.select`
  font: inherit;
  font-size: 0.78rem;
  border: 1px solid ${LINEA};
  border-radius: 7px;
  padding: 3px 7px;
  background: ${FONDO};
  color: ${TINTA};
`;

// El embudo: cuántas hay en cada paso. Es lo primero que mira ella en la sesión y lo que le
// muestra a él que el problema no es "mandé pocas" o "mandé muchas", sino dónde se traba.
const Embudo = styled.ol`
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin: 0 0 20px;
  padding: 0;

  li {
    flex: 1 1 86px;
    border: 1px solid ${LINEA};
    border-radius: 9px;
    padding: 7px 9px;
  }
  b {
    display: block;
    font-family: ${MONO};
    font-size: 1.15rem;
    font-weight: 700;
    line-height: 1.1;
  }
  span {
    font-family: ${MONO};
    font-size: 0.6rem;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: ${SUAVE};
  }
`;

// Una postulación que se mandó y hace rato que no contesta nadie: el seguimiento que en una
// planilla no se ve y acá canta solo.
const Espera = styled.span`
  font-family: ${MONO};
  font-size: 0.68rem;
  color: ${TARDE};
  white-space: nowrap;
`;

// Una fila de PDF: el nombre a la izquierda, la semana y el sacar a la derecha.
const Papel = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  gap: 10px;
  align-items: center;
  padding: 9px 0;
  border-top: 1px solid ${LINEA};
  &:first-of-type { border-top: 0; }
  > a {
    /* justify-self para que el subrayado llegue hasta donde llega el nombre y no hasta el borde
       de la caja: con 1fr la raya cruzaba la fila entera y parecía un separador. */
    justify-self: start;
    max-width: 100%;
    color: ${TINTA};
    text-decoration: none;
    border-bottom: 1px solid ${BURDEOS};
    overflow-wrap: anywhere;
    &:hover { color: ${BURDEOS}; }
  }
`;

const Suelto = styled.p`
  margin: 0;
  color: ${SUAVE};
  font-size: 0.88rem;
`;

const Acuerdo = styled(Caja)`
  p { margin: 0 0 8px; color: ${SUAVE}; font-size: 0.88rem; }
  a { color: ${BURDEOS}; }
`;

const Aviso = styled.div`
  background: ${BURDEOS_CLARO};
  border-radius: 8px;
  padding: 11px 13px;
  font-size: 0.88rem;
  margin-bottom: 18px;
`;

// El cartel de cuando ella está mirando el panel con los ojos del participante. Va arriba de todo
// y en burdeos, porque la pantalla de abajo es igual a la de él: sin este cartel no se sabe dónde
// estás parada. 02/12, Cande: "desde administrador, tengo que poder impersonar para ver la vista
// de él, porque yo no puedo cambiar eso, les pertenece a ellos".
const Espiando = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  background: ${BURDEOS_CLARO};
  border: 1px solid ${BURDEOS};
  border-radius: 10px;
  padding: 11px 13px;
  margin-bottom: 18px;

  > p {
    margin: 0;
    font-family: ${MONO};
    font-size: 0.8rem;
    color: ${TINTA};

    b { color: ${BURDEOS}; }
    span { color: ${SUAVE}; }
  }
`;

const Vacio = styled.div`
  color: ${SUAVE};
  padding: 26px 4px;
  text-align: center;
  font-family: ${MONO};
  font-size: 0.85rem;
  strong {
    display: block;
    font-family: ${MONO};
    font-size: 1.1rem;
    color: ${TINTA};
    font-weight: 400;
    margin-bottom: 5px;
  }
`;

const Entrada = styled.div`
  max-width: 380px;
  margin: 6vh auto 0;
`;

// El interruptor de modo: el switch del iPhone, con las medidas de Apple (51x31, perilla de 27,
// 2 de borde) y su curva de animación. Adentro de la perilla va la lunita, y el sol cuando está
// en claro. Sin cartel de texto al lado: el dibujo ya dice en qué modo estás.
const Modo = styled.label`
  display: inline-flex;
  align-items: center;
  cursor: pointer;
  user-select: none;
`;

const Pastilla = styled.button`
  position: relative;
  flex: none;
  width: 51px;
  height: 31px;
  padding: 0;
  border: 0;
  border-radius: 15.5px;
  background: ${(p) => (p.$oscuro ? BURDEOS : "rgba(120,120,128,0.22)")};
  cursor: pointer;
  transition: background 0.28s cubic-bezier(0.32, 0.72, 0, 1);

  i {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 27px;
    height: 27px;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 3px 8px rgba(0, 0, 0, 0.15), 0 3px 1px rgba(0, 0, 0, 0.06),
      0 0 0 0.5px rgba(0, 0, 0, 0.04);
    display: flex;
    align-items: center;
    justify-content: center;
    transform: translateX(${(p) => (p.$oscuro ? "20px" : "0")});
    transition: transform 0.28s cubic-bezier(0.32, 0.72, 0, 1);
  }
  svg { display: block; }

  &:focus-visible { outline: 2px solid ${BURDEOS}; outline-offset: 3px; }
  @media (prefers-reduced-motion: reduce) {
    transition: none;
    i { transition: none; }
  }
`;

// La luna de la perilla: una recortada, no una medialuna dibujada a mano.
const Luna = () => (
  <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true">
    <path
      d="M13.3 10.2A5.8 5.8 0 0 1 5.8 2.7 5.8 5.8 0 1 0 13.3 10.2Z"
      fill="#3c3c43"
    />
  </svg>
);

const Sol = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"
       stroke="#c8820f" strokeWidth="1.3" strokeLinecap="round" fill="none">
    <circle cx="8" cy="8" r="3.1" fill="#c8820f" stroke="none" />
    <path d="M8 1.2v1.6M8 13.2v1.6M1.2 8h1.6M13.2 8h1.6M3.2 3.2l1.1 1.1M11.7 11.7l1.1 1.1M12.8 3.2l-1.1 1.1M4.3 11.7l-1.1 1.1" />
  </svg>
);

const Salir = styled.button`
  background: none;
  border: 0;
  color: ${SUAVE};
  font: inherit;
  font-size: 0.85rem;
  cursor: pointer;
  text-decoration: underline;
  padding: 0;
`;

// ——— Ayudas ———

const diaMes = (f) => (f ? f.slice(8, 10) + "/" + f.slice(5, 7) : "");

// El nombre de cada semana, la escalera que sube hasta el nombre del panel. Son frases de Cande,
// tal cual: nada de colas ni de explicaciones.
//
// La última semana SIEMPRE es "Día uno" y la anterior "Tu lunes uno", que es la más inminente de
// las tres; el resto rotan. Así la escalera termina igual con los 6 de Hernán que con los 4 de
// Andy, que es lo que ella aprobó el 30/11.
const ESCALERA = ["Camino a tu día uno", "Tu próximo primer día", "Tu lunes uno"];
export function nombreSemana(s, total) {
  if (s >= total) return "Día uno";
  if (s === total - 1) return "Tu lunes uno";
  return ESCALERA[(s - 1) % ESCALERA.length];
}
const semanasDe = (p) => Array.from({ length: Number(p?.semanas) || 4 }, (_, i) => i + 1);

// En qué día del camino va, contando desde el día que arrancó. Es el dato que más empuja y el que
// no tenían en ningún lado: "día 16" pesa distinto que "noviembre".
export function diaDelCamino(inicio, hoy) {
  if (!inicio || !hoy) return 0;
  const a = Date.parse(inicio + "T00:00:00Z");
  const b = Date.parse(hoy + "T00:00:00Z");
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.max(1, Math.round((b - a) / 86400000) + 1);
}

// La línea de abajo de la barra. Dice dónde está parado, no "vos podés".
// Días desde que la mandó, solo para las que siguen sin respuesta y ya pasaron 10. Es el
// recordatorio de seguimiento que una planilla nunca da.
/**
 * La instancia que viene: la de fecha más próxima de hoy en adelante. Es lo que ella mira primero.
 *
 * No hay un campo "ya pasó": lo dice la fecha. Cande, 02/12: "inmediatamente pasa la fecha ya queda
 * como la fecha que pasó". Devuelve null si no hay nada agendado, que también es información: esa
 * postulación no tiene próximo paso y alguien se tiene que mover.
 */

export function fraseDeAvance(hechas, total, pct) {
  if (!total) return "Todavía no hay tareas cargadas.";
  if (hechas === 0) return "Sin tildar todavía. La primera la marcás vos.";
  if (pct >= 100) return "Todo tildado. Lo que sigue son postulaciones.";
  if (pct >= 67) return "Falta poco para el final de la lista.";
  if (pct >= 34) return "Pasaste la mitad.";
  return "Ya arrancaste.";
}

async function pedir(url, opciones) {
  const r = await fetch(url, {
    ...opciones,
    headers: { "Content-Type": "application/json", ...(opciones?.headers || {}) },
  });
  let cuerpo = {};
  try { cuerpo = await r.json(); } catch (e) { /* una 500 de Vercel no viene en JSON */ }
  if (!r.ok) throw new Error(cuerpo.error || "No pude guardar el cambio.");
  return cuerpo;
}

// El modo claro y el oscuro. Sin elección guardada arranca con el del sistema; el botón la guarda
// en ese navegador, que es donde ellos entran una sola vez.
const GUARDADO = "diauno-tema";

function BotonModo() {
  const [tema, setTema] = React.useState(null);

  React.useEffect(() => {
    let elegido = null;
    try { elegido = localStorage.getItem(GUARDADO); } catch (e) { /* navegación privada */ }
    if (elegido === "claro" || elegido === "oscuro") {
      document.documentElement.dataset.tema = elegido;
      setTema(elegido);
      return undefined;
    }
    // Sin elección propia seguimos al sistema, también si lo cambian con la página abierta: si no,
    // el botón termina ofreciendo el modo que ya está puesto.
    const consulta = window.matchMedia("(prefers-color-scheme: light)");
    const mirar = () => setTema(consulta.matches ? "claro" : "oscuro");
    mirar();
    consulta.addEventListener("change", mirar);
    return () => consulta.removeEventListener("change", mirar);
  }, []);

  function cambiar() {
    const nuevo = tema === "claro" ? "oscuro" : "claro";
    document.documentElement.dataset.tema = nuevo;
    try { localStorage.setItem(GUARDADO, nuevo); } catch (e) { /* navegación privada */ }
    setTema(nuevo);
  }

  // Hasta que el efecto corra no sabemos en qué modo está, y un botón que dice lo contrario de lo
  // que se ve es peor que no tenerlo.
  if (!tema) return null;
  const oscuro = tema === "oscuro";
  return (
    <Modo>
      <Pastilla type="button" role="switch" aria-checked={oscuro} $oscuro={oscuro}
                aria-label="Modo oscuro" title={oscuro ? "Modo oscuro" : "Modo claro"}
                onClick={cambiar}>
        <i>{oscuro ? <Luna /> : <Sol />}</i>
      </Pastilla>
    </Modo>
  );
}

// ——— La página ———

export default function Acompanamiento() {
  const [panel, setPanel] = React.useState(null);
  const [cargando, setCargando] = React.useState(true);
  const [aviso, setAviso] = React.useState("");

  const traer = React.useCallback(async () => {
    try {
      const d = await pedir("/api/acompanamiento/datos");
      setPanel(d);
      setAviso("");
    } catch (e) {
      setPanel(null);
    } finally {
      setCargando(false);
    }
  }, []);

  React.useEffect(() => { traer(); }, [traer]);

  return (
    <>
      <Head>
        <title>Día uno | OpenGateHub</title>
        {/* Esto es de ellos y de ella, no del sitio: no tiene que aparecer en Google. */}
        <meta name="robots" content="noindex,nofollow" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* La mono va solo acá: el resto del sitio no la usa y no vale cargarla en todas las páginas. */}
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;700&display=swap"
          rel="stylesheet"
        />
      </Head>
      <Fondo />
      <Envoltorio>
        {cargando ? (
          <Vacio>Un segundo...</Vacio>
        ) : panel ? (
          <Adentro panel={panel} refrescar={traer} aviso={aviso} setAviso={setAviso} />
        ) : (
          <Login onEntro={traer} />
        )}
      </Envoltorio>
    </>
  );
}

// ——— Entrar ———

function Login({ onEntro }) {
  const { campos, trampa } = useTrampa();
  const [email, setEmail] = React.useState("");
  const [clave, setClave] = React.useState("");
  const [error, setError] = React.useState("");
  const [mandando, setMandando] = React.useState(false);

  async function entrar(e) {
    e.preventDefault();
    setMandando(true);
    setError("");
    try {
      await pedir("/api/acompanamiento/entrar", {
        method: "POST",
        body: JSON.stringify({ email, clave, ...campos() }),
      });
      onEntro();
    } catch (err) {
      setError(err.message);
      setMandando(false);
    }
  }

  return (
    <Entrada>
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 10 }}>
        <BotonModo />
      </div>
      <Titulo>Día uno</Titulo>
      <Bajada>Entrá con tu mail y la clave que te pasó Cande. Queda guardado en este navegador: entrás una vez y listo.</Bajada>
      <Panel as="form" onSubmit={entrar}>
        {error ? <Aviso role="alert">{error}</Aviso> : null}
        <Rotulo as="label" htmlFor="mail">Mail</Rotulo>
        <Campo id="mail" type="email" autoComplete="username" required value={email}
               onChange={(e) => setEmail(e.target.value)} placeholder="tu@mail.com" />
        <div style={{ height: 12 }} />
        <Rotulo as="label" htmlFor="clave">Clave</Rotulo>
        <Campo id="clave" type="password" autoComplete="current-password" required value={clave}
               onChange={(e) => setClave(e.target.value)} />
        {trampa}
        <div style={{ height: 16 }} />
        <Boton type="submit" disabled={mandando} style={{ width: "100%" }}>
          {mandando ? "Entrando..." : "Entrar"}
        </Boton>
      </Panel>
    </Entrada>
  );
}

// ——— Adentro ———

function Adentro({ panel, refrescar, aviso, setAviso }) {
  const { yo, gente, tareas: delServidor, hoy, plantilla = [], postulaciones = [],
          instancias = [], material = [] } = panel;
  const coach = yo.rol === "coach";

  // Tildar y cambiar de imprescindible a deseable se dibujan en el acto y NO recargan el panel.
  // Antes cada clic eran dos viajes a la base (guardar y volver a leer todo) y desde su Mac eso
  // son segundos: parecía que el tilde no agarraba. Ahora va un solo viaje, el de guardar, y la
  // pantalla ya muestra el cambio. Si el guardado falla, vuelve atrás y se lo dice.
  const [optimista, setOptimista] = React.useState({});
  // Lo recién agregado se pinta en el acto, igual que el tilde. El panel entero tarda cerca de un
  // segundo en volver de Neon, y hasta entonces la pantalla no mostraba la tarea ni la postulación
  // nueva: el formulario se vaciaba y parecía que el botón no había agarrado. 02/12, Cande:
  // "acabo de sumar un trabajo al de Tomás y no aparece enseguida".
  const [recien, setRecien] = React.useState({ tareas: [], postulaciones: [], instancias: [] });
  // sumar(que, fila) pinta una fila que todavía no está en el servidor. Con `enLugarDe` reemplaza
  // la provisional por la de verdad cuando el servidor contesta, y con fila null la saca si el
  // guardado falló. Desde Bali el POST tarda uno o dos segundos: sin esto el formulario se vacía y
  // no pasa nada, que es lo que ella vio.
  const sumar = React.useCallback((que, fila, enLugarDe) => {
    setRecien((r) => {
      const sin = enLugarDe ? r[que].filter((x) => x.id !== enLugarDe) : r[que];
      return { ...r, [que]: fila ? [...sin, fila] : sin };
    });
  }, []);

  const tareas = React.useMemo(() => {
    const vivas = delServidor.map((t) => (t.id in optimista ? { ...t, ...optimista[t.id] } : t));
    const faltan = recien.tareas.filter((n) => !vivas.some((t) => t.id === n.id));
    return [...vivas, ...faltan].sort(
      (a, b) => Number(a.semana) - Number(b.semana) || (a.vence || "9").localeCompare(b.vence || "9")
    );
  }, [delServidor, optimista, recien.tareas]);

  // Mismo orden que trae el servidor: por fecha, y las que no tienen, al final.
  const insts = React.useMemo(() => {
    const faltan = recien.instancias.filter((n) => !instancias.some((i) => i.id === n.id));
    return [...instancias, ...faltan].sort(
      (a, b) => (a.cuando || "9").localeCompare(b.cuando || "9")
    );
  }, [instancias, recien.instancias]);

  // Mismo orden que trae el servidor: la más nueva arriba, y sin fecha al final.
  const postus = React.useMemo(() => {
    const faltan = recien.postulaciones.filter((n) => !postulaciones.some((q) => q.id === n.id));
    return [...postulaciones, ...faltan].sort(
      (a, b) => (b.fecha || "").localeCompare(a.fecha || "")
    );
  }, [postulaciones, recien.postulaciones]);

  // Cuando llega una lectura nueva del servidor, lo pintado a mano ya está adentro: se descarta.
  React.useEffect(() => { setOptimista({}); }, [delServidor]);
  React.useEffect(() => {
    setRecien({ tareas: [], postulaciones: [], instancias: [] });
  }, [delServidor, postulaciones, instancias]);

  async function cambiarYa(t, campos) {
    setOptimista((o) => ({ ...o, [t.id]: { ...o[t.id], ...campos } }));
    try {
      await pedir("/api/acompanamiento/tarea", {
        method: "PATCH", body: JSON.stringify({ id: t.id, ...campos }),
      });
      setAviso("");
    } catch (e) {
      setAviso(e.message);
      setOptimista((o) => { const n = { ...o }; delete n[t.id]; return n; });
    }
  }
  const [elegido, setElegido] = React.useState(gente[0]?.id || null);
  // "Gente" son las tareas de cada uno; "El programa" es la plantilla, el esqueleto de ella.
  const [vista, setVista] = React.useState("gente");
  // Mirar el panel como lo ve el participante. No es un modo de edición: es la MISMA pantalla que
  // ve él, de solo lectura. 02/12, Cande: "tengo que poder impersonar para ver la vista de él,
  // porque yo no puedo cambiar eso, les pertenece a ellos". Lo que tilda él es suyo.
  const [espiando, setEspiando] = React.useState(false);
  // Cambiar de persona apaga el espejo: no se mira a uno con los ojos del otro.
  React.useEffect(() => { setEspiando(false); }, [elegido]);

  // Si la persona elegida ya no está en la lista (la borró, o es la primera carga), se cae a la primera.
  React.useEffect(() => {
    if (!gente.some((p) => p.id === elegido)) setElegido(gente[0]?.id || null);
  }, [gente, elegido]);

  const persona = gente.find((p) => p.id === elegido) || gente[0];

  async function salir() {
    await pedir("/api/acompanamiento/salir", { method: "POST" }).catch(() => {});
    window.location.reload();
  }

  // Espiando, el panel es el de él: los borradores no existen (todavía no se los dio) y no hay un
  // solo botón de ella. Lo de las tareas se filtra acá y no en Detalle, así la pantalla recibe
  // exactamente los mismos datos que recibiría él.
  const suyas = persona ? tareasComoLasVe(tareas, persona.id, espiando) : [];
  const detalle = persona ? (
    <Detalle persona={persona} tareas={suyas}
             postulaciones={postus.filter((q) => q.persona === persona.id)}
             instancias={insts}
             material={material.filter((m) => m.persona === persona.id)}
             hoy={hoy} coach={coach && !espiando} soloMirar={espiando}
             verComoEl={coach && !espiando ? () => setEspiando(true) : null}
             refrescar={refrescar} setAviso={setAviso}
             cambiarYa={cambiarYa} sumar={sumar} />
  ) : (
    <Vacio><strong>Todavía no hay nadie cargado</strong>Cuando Cande sume a alguien, aparece acá.</Vacio>
  );

  // Espiando se dibuja la pantalla de él: su saludo, su cartel de los 5 lugares y nada de ella.
  const comoEl = !coach || espiando;
  const nombreDeQuienMira = espiando && persona ? persona.nombre : yo.nombre;

  return (
    <>
      <Cabeza>
        <div>
          <Titulo>Día uno</Titulo>
          <Bajada style={{ margin: "4px 0 0" }}>
            {comoEl
              ? `Hola, ${nombreDeQuienMira.split(" ")[0]}. Cada cosa que tildás acá te acerca a tu día uno.`
              : "Las tareas de cada persona, semana por semana. Lo que marque cualquiera de los dos lo ve el otro."}
          </Bajada>
          {/* "Lo veo yo del otro lado" SALIÓ el 01/12, y no vuelve: "esta frase pedorra que no dice
              nada". Ya lo sabe quien está adentro. */}
          {/* Lo único que les dice que hay alguien más adentro, sin mostrarles nada del otro. El
              título no da pertenencia; esto sí. */}
          {comoEl ? <Bajada style={{ margin: "6px 0 0", fontSize: ".84rem" }}>Sos uno de los 5 lugares de este mes.</Bajada> : null}
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <BotonModo />
          <Salir type="button" onClick={salir}>Salir</Salir>
        </div>
      </Cabeza>
      <div style={{ height: 22 }} />
      {espiando && persona ? (
        <Espiando role="status">
          <p>
            Estás viendo el panel como lo ve <b>{persona.nombre}</b>.{" "}
            <span>Mirás y no tocás: los tildes son suyos.</span>
          </p>
          <BotonFino type="button" onClick={() => setEspiando(false)}>Volver a mi vista</BotonFino>
        </Espiando>
      ) : null}
      {aviso ? <Aviso role="alert">{aviso}</Aviso> : null}
      {coach && !espiando ? (
        <Grilla>
          <Panel as="aside">
            <Pestanas>
              <button type="button" aria-pressed={vista === "gente"} onClick={() => setVista("gente")}>Gente</button>
              <button type="button" aria-pressed={vista === "programa"} onClick={() => setVista("programa")}>El programa</button>
            </Pestanas>
            {vista === "gente" ? (
              <Gente>
                {gente.map((p) => {
                  const mias = tareas.filter((t) => t.persona === p.id);
                  // Mismo criterio que el porcentaje de adentro: se cuenta lo imprescindible.
                  const suyas = mias.filter((t) => t.imprescindible !== false);
                  const hechas = suyas.filter((t) => t.hecha).length;
                  const borradores = mias.filter((t) => !t.entregada).length;
                  return (
                    <li key={p.id}>
                      <button type="button" aria-current={p.id === persona?.id}
                              onClick={() => { setElegido(p.id); setVista("gente"); }}>
                        <span>{p.nombre}</span>
                        <Cuenta as="span">
                          {hechas}/{suyas.length}{borradores ? ` · ${borradores} sin soltar` : ""}
                        </Cuenta>
                      </button>
                    </li>
                  );
                })}
              </Gente>
            ) : (
              <Bajada style={{ margin: 0, fontSize: ".86rem" }}>
                Los pasos generales, iguales para todos. Cuando sumes a alguien, sus semanas arrancan desde acá.
              </Bajada>
            )}
          </Panel>
          <Panel>
            {vista === "programa"
              ? <Programa plantilla={plantilla} setAviso={setAviso} refrescar={refrescar} />
              : detalle}
          </Panel>
        </Grilla>
      ) : (
        <Panel>{detalle}</Panel>
      )}
    </>
  );
}

function Detalle({ persona, tareas, postulaciones, instancias, material = [], hoy, coach,
                   soloMirar, verComoEl, refrescar, setAviso, cambiarYa, sumar }) {
  // El porcentaje mide lo imprescindible: es lo que ella pidió sí o sí. Lo deseable suma aparte,
  // así nadie llega al 100 por lo que "estaría bueno" sin haber hecho lo que había que hacer.
  const claves = tareas.filter((t) => t.imprescindible !== false);
  const hechas = claves.filter((t) => t.hecha).length;
  const deseablesHechas = tareas.filter((t) => t.imprescindible === false && t.hecha).length;
  const pct = claves.length ? Math.round((hechas * 100) / claves.length) : 0;
  const dia = diaDelCamino(persona.inicio, hoy);
  const semanaDeHoy = Math.min(
    semanasDe(persona).length,
    dia ? Math.ceil(dia / 7) : 1
  );
  const [editando, setEditando] = React.useState(null);

  // TODA escritura de esta pantalla pasa por acá o por marcar(). Mirando como él no se guarda nada:
  // el tilde es de él y la API, que la llama ella, se lo dejaría cambiar. El freno va en este
  // único lugar a propósito, así una pantalla nueva de abajo no se olvida de ponerlo.
  // repintar() fuerza un dibujo nuevo después de negar un cambio. Sin eso, un select o una fecha
  // que ella toca estando en la vista de él se quedan mostrando el valor nuevo: React no vuelve a
  // dibujar si no cambió ningún estado, así que el control queda mintiendo. Con el dibujo nuevo,
  // React restaura el valor del servidor. El checkbox además frena el clic antes de tildarse.
  const [, repintar] = React.useReducer((n) => n + 1, 0);
  const noPuedo = () => {
    setAviso("Estás mirando como " + persona.nombre.split(" ")[0] +
      ". Esto lo marca él: volvé a tu vista para cambiar algo.");
    repintar();
  };

  async function hacer(fn) {
    if (soloMirar) return noPuedo();
    try {
      await fn();
      setAviso("");
    } catch (e) {
      setAviso(e.message);
    }
    refrescar();
  }

  const marcar = (t, hecha) => (soloMirar ? noPuedo() : cambiarYa(t, { hecha }));

  const cambiarMarca = (t) => (soloMirar ? noPuedo() : cambiarYa(t, { imprescindible: t.imprescindible === false }));

  const borrar = (t) => hacer(() => pedir("/api/acompanamiento/tarea", {
    method: "DELETE", body: JSON.stringify({ id: t.id }),
  }));

  // Soltar: hasta acá la tarea era un borrador que solo veía ella.
  const soltar = (t) => hacer(() => pedir("/api/acompanamiento/tarea", {
    method: "PATCH", body: JSON.stringify({ id: t.id, entregada: true }),
  }));

  const soltarSemana = (s) => hacer(() => pedir("/api/acompanamiento/tarea", {
    method: "PATCH", body: JSON.stringify({ persona: persona.id, semana: s, entregada: true }),
  }));

  return (
    <>
      <Cabeza>
        <div style={{ minWidth: 0 }}>
          <h2>{persona.nombre}</h2>
          <Meta>
            {dia ? "día " + dia + " · " : ""}
            {semanaDeHoy} de {semanasDe(persona).length} semanas
            {verComoEl ? (
              <>
                {" · "}
                <Chico type="button" onClick={verComoEl}
                       style={{ padding: 0, textDecoration: "underline" }}>
                  ver su panel
                </Chico>
              </>
            ) : null}
          </Meta>
        </div>
        <Numero>{pct}<i>%</i></Numero>
      </Cabeza>
      <Barra><i style={{ width: pct + "%" }} /></Barra>
      <Empuje>
        {fraseDeAvance(hechas, claves.length, pct)}{" "}
        <b>{hechas}/{claves.length}</b>
        {deseablesHechas ? <span> · {deseablesHechas} deseables de regalo</span> : null}
      </Empuje>

      <Caja>
      <Rotulo>{coach ? "Sus pasos, semana por semana" : "Tus pasos, semana por semana"}</Rotulo>
      {semanasDe(persona).map((s) => {
        const dela = tareas.filter((t) => Number(t.semana) === s);
        const sinSoltar = dela.filter((t) => !t.entregada).length;
        // Las que tienen detalle se numeran de 1 en adelante dentro de la semana, y el texto va al pie.
        const deLaSemana = dela.filter((t) => t.imprescindible !== false);
        const siSobra = dela.filter((t) => t.imprescindible === false);
        const ordenadas = [...deLaSemana, ...siSobra];
        const conNota = ordenadas.filter((t) => t.detalle);
        return (
          <Semana key={s}>
            <TituloSemana>
              <h3>
                <b>{String(s).padStart(2, "0")}</b>/{String(semanasDe(persona).length).padStart(2, "0")}
                {" · "}{nombreSemana(s, semanasDe(persona).length)}
              </h3>
              {coach && sinSoltar ? (
                <Chico type="button" onClick={() => soltarSemana(s)}>
                  soltar la semana ({sinSoltar})
                </Chico>
              ) : null}
            </TituloSemana>
            {dela.length === 0 ? <Vence>Sin tareas cargadas.</Vence> : null}
            {ordenadas.map((t, i) => (
              <React.Fragment key={t.id}>
              {i === deLaSemana.length && siSobra.length ? (
                <SiSobra>Si te sobra tiempo</SiSobra>
              ) : null}
              {editando === t.id ? (
                <Editar tarea={t} persona={persona} onListo={() => setEditando(null)}
                        hacer={hacer} />
              ) : (
                <Tarea $lista={t.hecha} $borrador={coach && !t.entregada}>
                  <input type="checkbox" id={"t-" + t.id} checked={t.hecha}
                         aria-label={"Hecha: " + t.texto}
                         onClick={soloMirar ? (e) => { e.preventDefault(); noPuedo(); } : undefined}
                         onChange={(e) => marcar(t, e.target.checked)} />
                  <label htmlFor={"t-" + t.id}>
                    {t.texto}
                    {t.detalle ? <Marca>{conNota.findIndex((x) => x.id === t.id) + 1}</Marca> : null}
                  </label>
                  <Acciones>
                    {coach && !t.entregada ? <Chip>borrador</Chip> : null}
                    <Vence $ok={t.hecha && t.vence} $tarde={!t.hecha && t.vence && t.vence < hoy}>
                      {t.vence ? (!t.hecha && t.vence < hoy ? "venció " : "") + diaMes(t.vence) : ""}
                    </Vence>
                    {coach ? (
                      <>
                        <QueEs $clave={t.imprescindible !== false}>
                          {t.imprescindible === false ? "deseable" : "imprescindible"}
                        </QueEs>
                        <Marcar type="button" role="switch"
                                aria-checked={t.imprescindible !== false}
                                aria-label="Imprescindible"
                                $clave={t.imprescindible !== false}
                                onClick={() => cambiarMarca(t)}
                                title="Prendido es imprescindible, apagado es deseable">
                          <i />
                        </Marcar>
                        {!t.entregada ? <Chico type="button" onClick={() => soltar(t)}>soltar</Chico> : null}
                        <Chico type="button" onClick={() => setEditando(t.id)}>editar</Chico>
                        <Chico type="button" onClick={() => borrar(t)} aria-label={"Borrar: " + t.texto}>×</Chico>
                      </>
                    ) : null}
                  </Acciones>
                </Tarea>
              )}
              </React.Fragment>
            ))}
            {conNota.length ? (
              <Pie>
                {conNota.map((t, i) => (
                  <p key={t.id}><i>{i + 1}</i><span>{t.detalle}</span></p>
                ))}
              </Pie>
            ) : null}
          </Semana>
        );
      })}

      {coach ? <Agregar persona={persona} hacer={hacer} sumar={sumar} /> : null}
      </Caja>

      <Material persona={persona} material={material} coach={coach} hacer={hacer}
                refrescar={refrescar} setAviso={setAviso} />

      <ListaPostulaciones persona={persona} postulaciones={postulaciones} instancias={instancias}
                          coach={coach} hacer={hacer} hoy={hoy} sumar={sumar} />

      <Acuerdo>
        <Rotulo>El acuerdo</Rotulo>
        {persona.acuerdo ? (
          <p>Firmado. <a href={persona.acuerdo} target="_blank" rel="noopener noreferrer">Abrir el acuerdo</a></p>
        ) : (
          <p>Todavía no está cargado el link del acuerdo firmado.</p>
        )}
        {coach ? <GuardarAcuerdo persona={persona} hacer={hacer} /> : null}
      </Acuerdo>
    </>
  );
}

// La tarea nueva nace en borrador: ella arma la semana entera y la suelta después de la sesión.
function Agregar({ persona, hacer, sumar }) {
  const [texto, setTexto] = React.useState("");
  const [vence, setVence] = React.useState("");
  const [semana, setSemana] = React.useState(1);

  function mandar(e) {
    e.preventDefault();
    if (!texto.trim()) return;
    // Se pinta ANTES de mandarla: el viaje a la base tarda uno o dos segundos y la tarea tiene que
    // estar en la lista apenas toca Agregar. Cuando el servidor contesta, la provisional se cambia
    // por la de verdad (que ya trae su id); si falla, se saca y el error se lo dice el aviso.
    const provisional = {
      id: "nueva-" + Date.now(), persona: persona.id, semana: Number(semana) || 1,
      texto: texto.trim(), detalle: null, hecha: false, entregada: false,
      imprescindible: true, vence: vence || null, hechaEl: null,
    };
    sumar?.("tareas", provisional);
    hacer(async () => {
      try {
        const r = await pedir("/api/acompanamiento/tarea", {
          method: "POST",
          body: JSON.stringify({ persona: persona.id, texto, vence, semana }),
        });
        sumar?.("tareas", r?.tarea, provisional.id);
      } catch (e) {
        sumar?.("tareas", null, provisional.id);
        throw e;
      }
    });
    setTexto("");
    setVence("");
  }

  return (
    <>
      <Nueva onSubmit={mandar}>
        <Campo value={texto} onChange={(e) => setTexto(e.target.value)}
               placeholder="Qué tiene que hacer" aria-label="Tarea nueva" required />
        <Campo type="date" value={vence} onChange={(e) => setVence(e.target.value)}
               aria-label="Para cuándo" />
        <Elegir value={semana} onChange={(e) => setSemana(e.target.value)} aria-label="Semana">
          {semanasDe(persona).map((s) => <option key={s} value={s}>Semana {s}</option>)}
        </Elegir>
        <Boton type="submit">Agregar</Boton>
      </Nueva>
      <Bajada style={{ margin: "7px 0 0", fontSize: ".84rem" }}>
        Queda en borrador: la ves solo vos hasta que la sueltes. El detalle se lo agregás con "editar".
      </Bajada>
    </>
  );
}

// Acá es donde la tarea crece: después de cada reunión ella le suma al detalle lo que haga falta,
// y el participante lo ve apenas la tarea está soltada.
function Editar({ tarea, persona, onListo, hacer }) {
  const [texto, setTexto] = React.useState(tarea.texto);
  const [detalle, setDetalle] = React.useState(tarea.detalle || "");
  const [vence, setVence] = React.useState(tarea.vence || "");
  const [semana, setSemana] = React.useState(tarea.semana);

  function mandar(e) {
    e.preventDefault();
    hacer(() => pedir("/api/acompanamiento/tarea", {
      method: "PATCH",
      body: JSON.stringify({ id: tarea.id, texto, detalle, vence, semana }),
    }));
    onListo();
  }

  return (
    <form onSubmit={mandar} style={{ borderBottom: "1px dotted " + LINEA, padding: "9px 0" }}>
      <Nueva as="div" style={{ marginTop: 0 }}>
        <Campo value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Texto de la tarea" required />
        <Campo type="date" value={vence} onChange={(e) => setVence(e.target.value)} aria-label="Para cuándo" />
        <Elegir value={semana} onChange={(e) => setSemana(e.target.value)} aria-label="Semana">
          {semanasDe(persona).map((s) => <option key={s} value={s}>Semana {s}</option>)}
        </Elegir>
        <div />
      </Nueva>
      <div style={{ height: 7 }} />
      <Area value={detalle} onChange={(e) => setDetalle(e.target.value)}
            aria-label="Detalle de la tarea"
            placeholder="El detalle: notas, links, lo que sumes después de cada reunión" />
      <div style={{ display: "flex", gap: 6, marginTop: 7 }}>
        <Boton type="submit">Guardar</Boton>
        <BotonFino type="button" onClick={onListo}>Cancelar</BotonFino>
      </div>
    </form>
  );
}

// ——— El programa: la plantilla, los pasos generales ———
//
// 29/11, Cande: "me gustaría que estén los pasos generales como para tenerlo organizado yo e irles
// soltando a ellos las tareas". Esto es para ella sola: el participante no lo ve ni lo recibe.
// Cuando suma a alguien, sus semanas arrancan copiando estos pasos como borradores.
function Programa({ plantilla, setAviso, refrescar }) {
  const [editando, setEditando] = React.useState(null);

  async function hacer(fn) {
    try {
      await fn();
      setAviso("");
    } catch (e) {
      setAviso(e.message);
    }
    refrescar();
  }

  const semanas = [...new Set(plantilla.map((p) => Number(p.semana)))].sort((a, b) => a - b);

  return (
    <>
      <Cabeza>
        <h2>El programa</h2>
        <Cuenta>{plantilla.length} pasos</Cuenta>
      </Cabeza>
      <Bajada style={{ marginTop: 0 }}>
        Los pasos generales, semana por semana, iguales para todos. Esto no lo ve nadie más que vos.
      </Bajada>

      {plantilla.length === 0 ? (
        <Vacio><strong>Todavía no hay pasos</strong>Escribí abajo el primero y armá el esqueleto de las semanas.</Vacio>
      ) : null}

      {semanas.map((s) => (
        <Semana key={s}>
          <h3>Semana {s}</h3>
          {plantilla.filter((p) => Number(p.semana) === s).map((paso) =>
            editando === paso.id ? (
              <EditarPaso key={paso.id} paso={paso} onListo={() => setEditando(null)} hacer={hacer} />
            ) : (
              <Tarea key={paso.id} $paso>
                <label style={{ marginLeft: 0, cursor: "default" }}>{paso.texto}</label>
                <Chico type="button" onClick={() => setEditando(paso.id)}>editar</Chico>
                <Chico type="button" aria-label={"Borrar el paso: " + paso.texto}
                       onClick={() => hacer(() => pedir("/api/acompanamiento/paso", {
                         method: "DELETE", body: JSON.stringify({ id: paso.id }),
                       }))}>×</Chico>
                {paso.detalle ? (
                  <Notas style={{ gridColumn: "1 / -1", margin: "4px 0 0" }}>{paso.detalle}</Notas>
                ) : null}
              </Tarea>
            )
          )}
        </Semana>
      ))}

      <AgregarPaso hacer={hacer} />
    </>
  );
}

function AgregarPaso({ hacer }) {
  const [texto, setTexto] = React.useState("");
  const [detalle, setDetalle] = React.useState("");
  const [semana, setSemana] = React.useState(1);

  function mandar(e) {
    e.preventDefault();
    if (!texto.trim()) return;
    hacer(() => pedir("/api/acompanamiento/paso", {
      method: "POST", body: JSON.stringify({ texto, detalle, semana }),
    }));
    setTexto("");
    setDetalle("");
  }

  return (
    <form onSubmit={mandar} style={{ marginTop: 18 }}>
      <Fila as="div" style={{ marginTop: 0 }}>
        <Campo value={texto} onChange={(e) => setTexto(e.target.value)}
               placeholder="El paso: qué pasa esa semana" aria-label="Paso nuevo" required />
        {/* Hasta 8: Hernán va con 6 semanas y nadie necesita más por ahora. */}
        <Elegir value={semana} onChange={(e) => setSemana(e.target.value)} aria-label="Semana"
                style={{ width: 130, flex: "none" }}>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>Semana {s}</option>)}
        </Elegir>
        <Boton type="submit" style={{ flex: "none" }}>Agregar</Boton>
      </Fila>
      <div style={{ height: 7 }} />
      <Area value={detalle} onChange={(e) => setDetalle(e.target.value)}
            aria-label="Detalle del paso" placeholder="El detalle (opcional)" />
    </form>
  );
}

function EditarPaso({ paso, onListo, hacer }) {
  const [texto, setTexto] = React.useState(paso.texto);
  const [detalle, setDetalle] = React.useState(paso.detalle || "");
  const [semana, setSemana] = React.useState(paso.semana);

  function mandar(e) {
    e.preventDefault();
    hacer(() => pedir("/api/acompanamiento/paso", {
      method: "PATCH", body: JSON.stringify({ id: paso.id, texto, detalle, semana }),
    }));
    onListo();
  }

  return (
    <form onSubmit={mandar} style={{ borderBottom: "1px dotted " + LINEA, padding: "9px 0" }}>
      <Fila as="div" style={{ marginTop: 0 }}>
        <Campo value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Texto del paso" required />
        <Elegir value={semana} onChange={(e) => setSemana(e.target.value)} aria-label="Semana"
                style={{ width: 130, flex: "none" }}>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>Semana {s}</option>)}
        </Elegir>
      </Fila>
      <div style={{ height: 7 }} />
      <Area value={detalle} onChange={(e) => setDetalle(e.target.value)} aria-label="Detalle del paso" />
      <div style={{ display: "flex", gap: 6, marginTop: 7 }}>
        <Boton type="submit">Guardar</Boton>
        <BotonFino type="button" onClick={onListo}>Cancelar</BotonFino>
      </div>
    </form>
  );
}

// ——— La planilla de postulaciones ———
//
// 30/11, Cande: "lo de la plantilla con postulaciones armémoslo en el panel". Antes era una planilla
// aparte que él tenía que llevar al día y compartirle. Esta la carga él, que es su parte del trato,
// y ella la ve sin pedírsela.
//
// La fecha de la primera postulación es cuándo empezó a aplicar, que es desde cuándo corren los 60
// días de la garantía. Por eso se muestra arriba.
const ESTADOS = ["Postulado", "Me contestaron", "Entrevista", "Oferta", "No"];
// Las instancias que se repiten, para no escribirlas. NO es una lista cerrada: "Otra" abre un
// campo, porque cada empresa le pone un nombre distinto al mismo paso. Igual a INSTANCIAS en
// lib/acompanamiento.js; si cambiás una, cambiá la otra.
const INSTANCIAS = ["RRHH", "Técnica", "Oferta"];

function ListaPostulaciones({ persona, postulaciones, instancias = [], coach, hacer, hoy, sumar }) {
  const [abierto, setAbierto] = React.useState(null);
  const empezo = postulaciones.map((q) => q.fecha).filter(Boolean).sort()[0];
  const vivas = postulaciones.filter((q) => q.estado !== "No").length;
  const cuantas = (e) => postulaciones.filter((q) => q.estado === e).length;

  const cambiar = (q, campos) => hacer(() => pedir("/api/acompanamiento/postulacion", {
    method: "PATCH", body: JSON.stringify({ id: q.id, ...campos }),
  }));
  const borrar = (q) => hacer(() => pedir("/api/acompanamiento/postulacion", {
    method: "DELETE", body: JSON.stringify({ id: q.id }),
  }));
  // Una fila abierta por vez: nueve procesos desplegados a la vez no se leen.

  return (
    <Planilla>
      <Rotulo>{coach ? "Sus postulaciones" : "Tus postulaciones"}</Rotulo>
      {postulaciones.length ? (
        <Bajada style={{ margin: "0 0 10px", fontSize: ".84rem" }}>
          {postulaciones.length} en total, {vivas} sin cerrar. Empezaste a aplicar el {diaMes(empezo)}.
        </Bajada>
      ) : (
        <Bajada style={{ margin: "0 0 10px", fontSize: ".84rem" }}>
          {coach
            ? "Todavía no cargó ninguna."
            : "Anotá acá cada lugar al que te postulás, apenas lo mandás. Es lo que miramos las dos en la sesión."}
        </Bajada>
      )}

      {postulaciones.length ? (
        <Embudo>
          {ESTADOS.map((e) => (
            <li key={e}><b>{cuantas(e)}</b><span>{e}</span></li>
          ))}
        </Embudo>
      ) : null}

      {postulaciones.map((q) => {
        const suyas = instancias.filter((i) => i.postulacion === q.id);
        const sigue = loQueSigue(suyas, hoy);
        const abierta = abierto === q.id;
        return (
          <FilaPost key={q.id} $cerrada={q.estado === "No"}>
            <Empresa>
              <strong>{q.empresa}</strong>
              {q.puesto ? <span> · {q.puesto}</span> : null}
              {q.link ? <span> · <a href={q.link} target="_blank" rel="noopener noreferrer">el aviso</a></span> : null}
              {q.nota ? <Notas style={{ margin: "2px 0 0" }}>{q.nota}</Notas> : null}
              {/* Lo que viene, sin abrir nada: es la única línea que ella necesita de un vistazo. */}
              <Notas style={{ margin: "3px 0 0" }}>
                <Chico type="button" onClick={() => setAbierto(abierta ? null : q.id)}
                       aria-expanded={abierta}
                       style={{ padding: 0, textDecoration: "underline" }}>
                  {abierta ? "cerrar el proceso" : suyas.length
                    ? `el proceso (${suyas.length})`
                    : "anotar el proceso"}
                </Chico>
                {sigue ? (
                <QueSigue>
                  {"  ·  sigue: " + sigue.que + ", " +
                   (cuantoFalta(sigue.cuando, hoy) || "el " + diaMes(sigue.cuando))}
                </QueSigue>
              ) : null}
              </Notas>
            </Empresa>
            <Estado value={q.estado} $e={q.estado} aria-label={"Estado de " + q.empresa}
                    onChange={(e) => cambiar(q, { estado: e.target.value })}>
              {ESTADOS.map((e) => <option key={e} value={e}>{e}</option>)}
            </Estado>
            <Vence>
              {diaMes(q.fecha)}
              {diasSinRespuesta(q, hoy) ? <><br /><Espera>{diasSinRespuesta(q, hoy)} días</Espera></> : null}
            </Vence>
            <Chico type="button" onClick={() => borrar(q)} aria-label={"Borrar " + q.empresa}>×</Chico>
            {abierta ? (
              <Proceso postulacion={q} instancias={suyas} hacer={hacer} hoy={hoy} sumar={sumar} />
            ) : null}
          </FilaPost>
        );
      })}

      <AgregarPostulacion persona={persona} hacer={hacer} sumar={sumar} hoy={hoy} />
    </Planilla>
  );
}

/**
 * El proceso de una postulación: qué instancias tuvo, cuándo están agendadas y cuándo pasaron.
 *
 * Las dos fechas son distintas a propósito. "Para cuándo" es la agenda: lo que ella mira para saber
 * qué le viene esta semana a cada uno. "Pasó el" es el hecho: se completa después, y mientras esté
 * vacía la instancia sigue contando como pendiente. Una entrevista que se cae se desagenda
 * borrando la fecha, no borrando la instancia.
 */
function Proceso({ postulacion, instancias, hacer, hoy, sumar }) {
  const [abierto, setAbierto] = React.useState(false);
  // La que todavía no pasó. Mientras haya una, no se agrega otra: el formulario ni aparece.
  const pendiente = instancias.find((i) => i.cuando && hoy && i.cuando >= hoy);
  const cambiar = (i, campos) => hacer(() => pedir("/api/acompanamiento/instancia", {
    method: "PATCH", body: JSON.stringify({ id: i.id, ...campos }),
  }));
  const borrar = (i) => hacer(() => pedir("/api/acompanamiento/instancia", {
    method: "DELETE", body: JSON.stringify({ id: i.id }),
  }));

  return (
    <Linea>
      {instancias.length ? (
        instancias.map((i) => {
          // Sin fecha no se sabe: se muestra vacío, no "falta".
          const paso = i.cuando && hoy ? i.cuando < hoy : false;
          return (
            <Instancia key={i.id} $paso={paso}>
              <b>{i.que}</b>
              <Faltan $paso={paso} $hoy={i.cuando === hoy}>{cuantoFalta(i.cuando, hoy)}</Faltan>
              <EsEl>{i.cuando ? (paso ? "fue el:" : "es el:") : ""}</EsEl>
              <Fecha type="date" value={i.cuando || ""} $lleno={!!i.cuando}
                     aria-label={"Fecha de " + i.que}
                     onChange={(e) => cambiar(i, { cuando: e.target.value || null })} />
              <Chico type="button" onClick={() => borrar(i)} aria-label={"Borrar " + i.que}>×</Chico>
            </Instancia>
          );
        })
      ) : (
        <Notas style={{ margin: 0 }}>Todavía no hay ninguna instancia anotada.</Notas>
      )}
      {pendiente ? (
        // Una sola instancia pendiente por vez. Cande, 02/12: "no puede haber dos en Falta". Un
        // proceso es una fila: la que sigue se anota cuando esta pasó, no antes.
        <Notas style={{ margin: "9px 0 0" }}>
          Cuando pase {pendiente.que}, anotá la que sigue.
        </Notas>
      ) : abierto ? (
        <SumarInstancia postulacion={postulacion} hacer={hacer} sumar={sumar}
                        cerrar={() => setAbierto(false)} />
      ) : (
        <Chico type="button" onClick={() => setAbierto(true)}
               style={{ marginTop: 9, textDecoration: "underline" }}>
          + Agregar instancia
        </Chico>
      )}
    </Linea>
  );
}

/**
 * Sumar una instancia. El desplegable trae las tres que se repiten y una opción "Otra", que abre un
 * campo para escribirla: cada empresa le pone un nombre distinto al mismo paso y una lista cerrada
 * envejece mal. Pedido de Cande, 02/12: "rrhh, técnica, y una que sea agregar, y que se abra un
 * text field para escribir algo".
 */
function SumarInstancia({ postulacion, hacer, sumar, cerrar }) {
  const [cual, setCual] = React.useState(INSTANCIAS[0]);
  const [otra, setOtra] = React.useState("");
  const [cuando, setCuando] = React.useState("");
  const esOtra = cual === "Otra";
  const nombre = esOtra ? otra.trim() : cual;

  function mandar(e) {
    e.preventDefault();
    if (!nombre) return;
    // Se pinta antes de mandarla, como la tarea y la postulación: el viaje a Neon tarda un segundo
    // o dos y el renglón tiene que estar apenas toca Sumar.
    const provisional = {
      id: "nueva-" + Date.now(), postulacion: postulacion.id, que: nombre, cuando: cuando || null,
    };
    sumar?.("instancias", provisional);
    hacer(async () => {
      try {
        const r = await pedir("/api/acompanamiento/instancia", {
          method: "POST",
          body: JSON.stringify({ postulacion: postulacion.id, que: nombre, cuando: cuando || null }),
        });
        sumar?.("instancias", r?.instancia, provisional.id);
      } catch (e) {
        sumar?.("instancias", null, provisional.id);
        throw e;
      }
    });
    setOtra("");
    setCuando("");
    setCual(INSTANCIAS[0]);
    if (cerrar) cerrar();
  }

  return (
    <Sumar onSubmit={mandar}>
      <Cual value={cual} onChange={(e) => setCual(e.target.value)} aria-label="Qué instancia">
        {INSTANCIAS.map((x) => <option key={x} value={x}>{x}</option>)}
        <option value="Otra">Otra...</option>
      </Cual>
      {esOtra ? (
        <Campo value={otra} onChange={(e) => setOtra(e.target.value)} maxLength={60} autoFocus
               placeholder="Cómo se llama" aria-label="Nombre de la instancia"
               style={{ width: 170 }} />
      ) : null}
      <Fecha type="date" value={cuando} $lleno={!!cuando}
             onChange={(e) => setCuando(e.target.value)} aria-label="Qué día" />
      <BotonChico type="submit" disabled={!nombre}>Sumar</BotonChico>
      {cerrar ? <Chico type="button" onClick={cerrar}>cancelar</Chico> : null}
    </Sumar>
  );
}

function AgregarPostulacion({ persona, hacer, sumar, hoy }) {
  const [empresa, setEmpresa] = React.useState("");
  const [puesto, setPuesto] = React.useState("");
  const [link, setLink] = React.useState("");
  const [fecha, setFecha] = React.useState("");

  function mandar(e) {
    e.preventDefault();
    if (!empresa.trim()) return;
    const provisional = {
      id: "nueva-" + Date.now(), persona: persona.id, empresa: empresa.trim(),
      puesto: puesto.trim() || null, link: link.trim() || null,
      estado: ESTADOS[0], nota: null, fecha: fecha || hoy,
    };
    sumar?.("postulaciones", provisional);
    hacer(async () => {
      try {
        const r = await pedir("/api/acompanamiento/postulacion", {
          method: "POST",
          body: JSON.stringify({ persona: persona.id, empresa, puesto, link, fecha }),
        });
        sumar?.("postulaciones", r?.postulacion, provisional.id);
      } catch (e) {
        sumar?.("postulaciones", null, provisional.id);
        throw e;
      }
    });
    setEmpresa("");
    setPuesto("");
    setLink("");
    setFecha("");
  }

  return (
    <NuevaPost onSubmit={mandar}>
      <Campo value={empresa} onChange={(e) => setEmpresa(e.target.value)}
             placeholder="Empresa" aria-label="Empresa" required />
      <Campo value={puesto} onChange={(e) => setPuesto(e.target.value)}
             placeholder="Puesto" aria-label="Puesto" />
      <Campo type="date" value={fecha} onChange={(e) => setFecha(e.target.value)}
             aria-label="Cuándo te postulaste" />
      <Boton type="submit">Anotar</Boton>
      <Campo value={link} onChange={(e) => setLink(e.target.value)}
             placeholder="Link del aviso (opcional)" aria-label="Link del aviso"
             style={{ gridColumn: "1 / -1" }} />
    </NuevaPost>
  );
}

// Los PDF de las sesiones, colgados de la ficha. 03/12, Cande: "también le subiría todos los pdfs
// que hago, a ambos". Antes iban por WhatsApp y a los tres días estaban veinte mensajes más arriba.
//
// El link que se dibuja acá NO es el del blob: es /api/acompanamiento/material?id=..., que mira la
// cookie antes de devolver el archivo. El PDF lleva el CV de la persona y lo que hablaron.
function Material({ persona, material, coach, hacer, refrescar, setAviso }) {
  const lista = [...material].sort(
    (a, b) => (a.semana || 99) - (b.semana || 99) || (a.creado || "").localeCompare(b.creado || "")
  );

  return (
    <Caja>
      <Rotulo>{coach ? "Los PDF de sus sesiones" : "Los PDF de tus sesiones"}</Rotulo>
      {lista.length === 0 ? (
        <Suelto>
          {coach
            ? "Todavía no le subiste ningún PDF."
            : "Todavía no hay PDF. Cuando Cande suba el de una sesión, lo abrís desde acá."}
        </Suelto>
      ) : (
        lista.map((m) => (
          <Papel key={m.id}>
            <a href={`/api/acompanamiento/material?id=${encodeURIComponent(m.id)}`}
               target="_blank" rel="noopener noreferrer">{m.titulo}</a>
            {m.semana ? <Chip>Semana {m.semana}</Chip> : <span />}
            {coach ? (
              <Chico type="button"
                     onClick={() => hacer(() => pedir("/api/acompanamiento/material", {
                       method: "DELETE",
                       body: JSON.stringify({ id: m.id }),
                     }))}>sacar</Chico>
            ) : null}
          </Papel>
        ))
      )}
      {coach ? <SubirPdf persona={persona} refrescar={refrescar} setAviso={setAviso} /> : null}
    </Caja>
  );
}

// El PDF va del navegador derecho al blob, sin pasar por la función: una serverless no acepta
// cuerpos de más de 4,5 MB (mismo motivo que /api/cv-upload). Recién cuando está arriba se anota
// la fila, así nunca queda una ficha apuntando a un archivo que no subió.
function SubirPdf({ persona, refrescar, setAviso }) {
  const [archivo, setArchivo] = React.useState(null);
  const [titulo, setTitulo] = React.useState("");
  const [yendo, setYendo] = React.useState(false);
  const campo = React.useRef(null);

  function elegir(e) {
    const f = e.target.files?.[0] || null;
    setArchivo(f);
    // El nombre del archivo ya dice qué es ("Hernan - Semana 2.pdf"): se usa de título y ella lo
    // corrige si quiere.
    if (f && !titulo.trim()) setTitulo(f.name.replace(/\.pdf$/i, ""));
  }

  async function mandar(e) {
    e.preventDefault();
    if (!archivo || yendo) return;
    setYendo(true);
    setAviso("");
    try {
      const subido = await upload(`dia-uno/${persona.id}/${archivo.name}`, archivo, {
        access: "private",
        contentType: "application/pdf",
        handleUploadUrl: "/api/acompanamiento/material-subir",
      });
      const semana = (titulo.match(/semana\s*(\d+)/i) || [])[1];
      await pedir("/api/acompanamiento/material", {
        method: "POST",
        body: JSON.stringify({
          persona: persona.id, titulo: titulo.trim() || archivo.name, archivo: subido.url, semana,
        }),
      });
      setArchivo(null);
      setTitulo("");
      if (campo.current) campo.current.value = "";
      refrescar();
    } catch (err) {
      setAviso(err.message || "No pude subir el PDF.");
    } finally {
      setYendo(false);
    }
  }

  return (
    <Fila onSubmit={mandar}>
      <Campo value={titulo} onChange={(e) => setTitulo(e.target.value)}
             placeholder="Hernán - Semana 2" aria-label="Cómo se llama el PDF" />
      <input ref={campo} type="file" accept="application/pdf" onChange={elegir}
             aria-label="El PDF" style={{ fontSize: "0.8rem", maxWidth: "100%" }} />
      <BotonFino type="submit" disabled={!archivo || yendo}>
        {yendo ? "Subiendo..." : "Subir"}
      </BotonFino>
    </Fila>
  );
}

function GuardarAcuerdo({ persona, hacer }) {
  const [url, setUrl] = React.useState(persona.acuerdo || "");
  React.useEffect(() => { setUrl(persona.acuerdo || ""); }, [persona.id, persona.acuerdo]);

  function mandar(e) {
    e.preventDefault();
    hacer(() => pedir("/api/acompanamiento/acuerdo", {
      method: "PATCH",
      body: JSON.stringify({ persona: persona.id, acuerdo: url.trim() }),
    }));
  }

  return (
    <Fila onSubmit={mandar}>
      <Campo value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..."
             aria-label="Link del acuerdo firmado" />
      <BotonFino type="submit">Guardar</BotonFino>
    </Fila>
  );
}
