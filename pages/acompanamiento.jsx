import React from "react";
import Head from "next/head";
import styled, { createGlobalStyle } from "styled-components";

import { useTrampa } from "../lib/trampaForm";

// El panel del acompañamiento 1 a 1: las tareas de cada semana, que marcan Cande y la persona.
//
// 29/11/2026. Antes las tareas vivían en un dossier HTML por sesión y en WhatsApp, así que nadie
// sabía qué estaba hecho. Cande, textual: "estaría bueno que sea tipo una parte de opengatehub, no?
// y que tengan usuario y clave y que se recuerde en el browser o algo así, así la ingresan una sola
// vez".
//
// El diseño es el que ella aprobó como artifact: negro y burdeos, dos columnas que en el celular
// pasan a una. Desde el celular lo abren ellos, así que eso manda: los tildes son grandes y nada
// necesita apuntar fino.
//
// Lo que ve cada uno NO lo decide esta página: /api/acompanamiento/datos solo manda las tareas de
// quien tiene permiso de verlas (lib/acompanamiento.js). Acá no hay nada que esconder.

const NEGRO = "#17150f";
const BURDEOS = "#6b2737";
const BURDEOS_CLARO = "#f3e4e7";
const CREMA = "#f6f4f2";
const LINEA = "#e3ded9";
const SUAVE = "#6d655c";
const OK = "#2f6b4f";
const TARDE = "#9c3b22";

const Fondo = createGlobalStyle`
  body { background: ${CREMA}; margin: 0; }
`;

const Envoltorio = styled.div`
  max-width: 1080px;
  margin: 0 auto;
  padding: 28px 16px 72px;
  color: ${NEGRO};
  font-family: Inter, system-ui, -apple-system, sans-serif;
  font-size: 15px;
  line-height: 1.55;
  -webkit-text-size-adjust: 100%;
`;

const Titulo = styled.h1`
  font-family: Newsreader, Georgia, serif;
  font-weight: 400;
  font-size: 2.1rem;
  margin: 0;
  line-height: 1.12;
  @media (max-width: 560px) { font-size: 1.7rem; }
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
  background: #fff;
  border: 1px solid ${LINEA};
  border-radius: 10px;
  padding: 16px;
  min-width: 0;
`;

const Rotulo = styled.p`
  font-size: 0.7rem;
  letter-spacing: 0.09em;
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
    display: flex;
    justify-content: space-between;
    gap: 8px;
    align-items: baseline;
  }
  button:hover { background: ${BURDEOS_CLARO}; }
  button[aria-current="true"] { background: ${BURDEOS}; color: #fff; }
  button[aria-current="true"] span { color: #fff; opacity: 0.85; }
`;

const Cuenta = styled.span`
  font-size: 0.78rem;
  color: ${SUAVE};
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
`;

const Campo = styled.input`
  font: inherit;
  color: inherit;
  background: ${CREMA};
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
  background: ${CREMA};
  border: 1px solid ${LINEA};
  border-radius: 7px;
  padding: 10px 11px;
  width: 100%;
  box-sizing: border-box;
`;

const Boton = styled.button`
  background: ${BURDEOS};
  color: #fff;
  border: 0;
  border-radius: 7px;
  padding: 11px 15px;
  font: inherit;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  &:disabled { opacity: 0.55; cursor: default; }
  &:focus-visible { outline: 2px solid ${NEGRO}; outline-offset: 2px; }
`;

const BotonFino = styled(Boton)`
  background: none;
  color: ${BURDEOS};
  border: 1px solid ${LINEA};
  font-weight: 400;
`;

const Cabeza = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 4px;

  h2 {
    font-family: Newsreader, Georgia, serif;
    font-weight: 400;
    font-size: 1.55rem;
    margin: 0;
  }
`;

const Barra = styled.div`
  height: 6px;
  background: ${LINEA};
  border-radius: 99px;
  overflow: hidden;
  margin: 12px 0 20px;
  i { display: block; height: 100%; background: ${BURDEOS}; transition: width 0.3s; }
  @media (prefers-reduced-motion: reduce) { i { transition: none; } }
`;

const Semana = styled.div`
  border-top: 1px solid ${LINEA};
  padding-top: 14px;
  margin-top: 18px;
  &:first-of-type { border-top: 0; margin-top: 0; padding-top: 0; }

  h3 {
    font-size: 0.76rem;
    letter-spacing: 0.09em;
    text-transform: uppercase;
    color: ${BURDEOS};
    margin: 0 0 9px;
    font-weight: 600;
  }
`;

const Tarea = styled.div`
  display: flex;
  gap: 11px;
  align-items: flex-start;
  padding: 9px 0;
  border-bottom: 1px dotted ${LINEA};
  &:last-child { border-bottom: 0; }

  input[type="checkbox"] {
    width: 20px;
    height: 20px;
    flex: none;
    margin: 2px 0 0;
    accent-color: ${BURDEOS};
  }
  label {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
    cursor: pointer;
    ${(p) => (p.$lista ? `color:${SUAVE};text-decoration:line-through;` : "")}
  }
`;

const Vence = styled.span`
  font-size: 0.76rem;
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

const Acuerdo = styled.div`
  margin-top: 22px;
  border-top: 1px solid ${LINEA};
  padding-top: 16px;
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

const Vacio = styled.div`
  color: ${SUAVE};
  padding: 26px 4px;
  text-align: center;
  strong {
    display: block;
    font-family: Newsreader, Georgia, serif;
    font-size: 1.25rem;
    color: ${NEGRO};
    font-weight: 400;
    margin-bottom: 5px;
  }
`;

const Entrada = styled.div`
  max-width: 380px;
  margin: 6vh auto 0;
`;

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
const semanasDe = (p) => Array.from({ length: Number(p?.semanas) || 4 }, (_, i) => i + 1);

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
        <title>Acompañamiento 1 a 1 | OpenGateHub</title>
        {/* Esto es de ellos y de ella, no del sitio: no tiene que aparecer en Google. */}
        <meta name="robots" content="noindex,nofollow" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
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
      <Titulo>Acompañamiento 1 a 1</Titulo>
      <Bajada>Entrá con tu mail y la clave que te pasó Cande. Queda guardado en este navegador, no hace falta entrar de nuevo.</Bajada>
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
  const { yo, gente, tareas, hoy } = panel;
  const coach = yo.rol === "coach";
  const [elegido, setElegido] = React.useState(gente[0]?.id || null);

  // Si la persona elegida ya no está en la lista (la borró, o es la primera carga), se cae a la primera.
  React.useEffect(() => {
    if (!gente.some((p) => p.id === elegido)) setElegido(gente[0]?.id || null);
  }, [gente, elegido]);

  const persona = gente.find((p) => p.id === elegido) || gente[0];

  async function salir() {
    await pedir("/api/acompanamiento/salir", { method: "POST" }).catch(() => {});
    window.location.reload();
  }

  const detalle = persona ? (
    <Detalle persona={persona} tareas={tareas.filter((t) => t.persona === persona.id)}
             hoy={hoy} coach={coach} refrescar={refrescar} setAviso={setAviso} />
  ) : (
    <Vacio><strong>Todavía no hay nadie cargado</strong>Cuando Cande sume a alguien, aparece acá.</Vacio>
  );

  return (
    <>
      <Cabeza>
        <div>
          <Titulo>Acompañamiento 1 a 1</Titulo>
          <Bajada style={{ margin: "4px 0 0" }}>
            {coach
              ? "Las tareas de cada persona, semana por semana. Lo que marque cualquiera de los dos lo ve el otro."
              : `Hola, ${yo.nombre.split(" ")[0]}. Tildá lo que vayas terminando: Cande lo ve.`}
          </Bajada>
        </div>
        <Salir type="button" onClick={salir}>Salir</Salir>
      </Cabeza>
      <div style={{ height: 22 }} />
      {aviso ? <Aviso role="alert">{aviso}</Aviso> : null}
      {coach ? (
        <Grilla>
          <Panel as="aside">
            <Rotulo>Gente</Rotulo>
            <Gente>
              {gente.map((p) => {
                const mias = tareas.filter((t) => t.persona === p.id);
                const hechas = mias.filter((t) => t.hecha).length;
                return (
                  <li key={p.id}>
                    <button type="button" aria-current={p.id === persona?.id}
                            onClick={() => setElegido(p.id)}>
                      <span>{p.nombre}</span>
                      <Cuenta as="span">{hechas}/{mias.length}</Cuenta>
                    </button>
                  </li>
                );
              })}
            </Gente>
          </Panel>
          <Panel>{detalle}</Panel>
        </Grilla>
      ) : (
        <Panel>{detalle}</Panel>
      )}
    </>
  );
}

function Detalle({ persona, tareas, hoy, coach, refrescar, setAviso }) {
  const hechas = tareas.filter((t) => t.hecha).length;
  const pct = tareas.length ? Math.round((hechas * 100) / tareas.length) : 0;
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

  const marcar = (t, hecha) => hacer(() => pedir("/api/acompanamiento/tarea", {
    method: "PATCH", body: JSON.stringify({ id: t.id, hecha }),
  }));

  const borrar = (t) => hacer(() => pedir("/api/acompanamiento/tarea", {
    method: "DELETE", body: JSON.stringify({ id: t.id }),
  }));

  return (
    <>
      <Cabeza>
        <h2>{persona.nombre}</h2>
        <Cuenta>{hechas} de {tareas.length} tareas · {pct}%</Cuenta>
      </Cabeza>
      <Barra><i style={{ width: pct + "%" }} /></Barra>

      {semanasDe(persona).map((s) => {
        const dela = tareas.filter((t) => Number(t.semana) === s);
        return (
          <Semana key={s}>
            <h3>Semana {s} de {semanasDe(persona).length}</h3>
            {dela.length === 0 ? <Vence>Sin tareas cargadas.</Vence> : null}
            {dela.map((t) =>
              editando === t.id ? (
                <Editar key={t.id} tarea={t} persona={persona} onListo={() => setEditando(null)}
                        hacer={hacer} />
              ) : (
                <Tarea key={t.id} $lista={t.hecha}>
                  <input type="checkbox" id={"t-" + t.id} checked={t.hecha}
                         aria-label={"Hecha: " + t.texto}
                         onChange={(e) => marcar(t, e.target.checked)} />
                  <label htmlFor={"t-" + t.id}>{t.texto}</label>
                  <Vence $ok={t.hecha && t.vence} $tarde={!t.hecha && t.vence && t.vence < hoy}>
                    {t.vence ? (!t.hecha && t.vence < hoy ? "venció " : "") + diaMes(t.vence) : ""}
                  </Vence>
                  {coach ? (
                    <>
                      <Chico type="button" onClick={() => setEditando(t.id)}>editar</Chico>
                      <Chico type="button" onClick={() => borrar(t)} aria-label={"Borrar: " + t.texto}>×</Chico>
                    </>
                  ) : null}
                </Tarea>
              )
            )}
          </Semana>
        );
      })}

      {coach ? <Agregar persona={persona} hacer={hacer} /> : null}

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

function Agregar({ persona, hacer }) {
  const [texto, setTexto] = React.useState("");
  const [vence, setVence] = React.useState("");
  const [semana, setSemana] = React.useState(1);

  function mandar(e) {
    e.preventDefault();
    if (!texto.trim()) return;
    hacer(() => pedir("/api/acompanamiento/tarea", {
      method: "POST",
      body: JSON.stringify({ persona: persona.id, texto, vence, semana }),
    }));
    setTexto("");
    setVence("");
  }

  return (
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
  );
}

function Editar({ tarea, persona, onListo, hacer }) {
  const [texto, setTexto] = React.useState(tarea.texto);
  const [vence, setVence] = React.useState(tarea.vence || "");
  const [semana, setSemana] = React.useState(tarea.semana);

  function mandar(e) {
    e.preventDefault();
    hacer(() => pedir("/api/acompanamiento/tarea", {
      method: "PATCH",
      body: JSON.stringify({ id: tarea.id, texto, vence, semana }),
    }));
    onListo();
  }

  return (
    <Nueva onSubmit={mandar}>
      <Campo value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Texto de la tarea" required />
      <Campo type="date" value={vence} onChange={(e) => setVence(e.target.value)} aria-label="Para cuándo" />
      <Elegir value={semana} onChange={(e) => setSemana(e.target.value)} aria-label="Semana">
        {semanasDe(persona).map((s) => <option key={s} value={s}>Semana {s}</option>)}
      </Elegir>
      <div style={{ display: "flex", gap: 6 }}>
        <Boton type="submit">Guardar</Boton>
        <BotonFino type="button" onClick={onListo}>Cancelar</BotonFino>
      </div>
    </Nueva>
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
