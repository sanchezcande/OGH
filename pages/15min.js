import React, { useState } from "react";
import Head from "next/head";
import styled from "styled-components";
import { guardarEvento, hayBase } from "../lib/db";
import { evento, sid } from "../lib/embudo";
import { CUANDO, PROBADO, PROBADO_EXCLUSIVO, INVERTIR, CANAL } from "../lib/calificacion";
import { firmaDeLaPestana, idDeLaPestana, sinIg } from "../lib/dm/linkFormulario";
import { useTrampa } from "../lib/trampaForm";

// opengatehub.com/15min: tres preguntas y recién después la agenda del 1 a 1.
//
// Hasta el 15/12/2026 esto era un redirect directo a Google. Cande: "antes de agendar la llamada
// debería haber un formulario de calificación" y "quiero que venga gente interesada realmente".
// Las preguntas y el porqué de cada una están en lib/calificacion.js.
//
// Lo que NO cambia de la versión vieja:
//   - El link publicado sigue siendo limpio, sin parámetros a la vista: un link con cosas raras le
//     da desconfianza a un dev (Cande, 23/10, ya la acusaron de estafa por eso).
//   - Se sigue contando `click_15min_1a1` del lado del servidor, con el mismo nombre, para no
//     cortar la serie histórica. Ahora quiere decir "abrió la página de la llamada".
//   - Medir nunca puede romper el click: si la base no contesta, la persona llega igual a la agenda.
//
// Y nadie queda afuera: conteste lo que conteste, el botón lo lleva a reservar. El filtro no es un
// portón, es que a Cande le llegue el semáforo antes de la llamada (pages/api/califica.js).
const AGENDA = "https://calendar.app.google/fKLo7QZ8E1LakX9o7";

export async function getServerSideProps() {
  try {
    if (hayBase()) await guardarEvento("click_15min_1a1", null);
  } catch (e) {
    console.error("15min:", e.message);
  }
  return { props: { agenda: AGENDA } };
}

export default function QuinceMinutos({ agenda }) {
  const [f, setF] = useState({ nombre: "", email: "", cuando: "", probado: [], invertir: "", canal: "" });
  const [yendo, setYendo] = useState(false);
  const [error, setError] = useState("");
  const [charla, setCharla] = useState({ ig: null, firma: null });
  const { campos: camposTrampa, trampa } = useTrampa();

  React.useEffect(() => { evento("califica_vista"); }, []);

  // Si llegó con el link del agente de Instagram (/15min?ig=&f=), se guarda en la pestaña y se
  // saca de la barra, igual que en /devs: el link queda limpio a la vista. Es un dato de más, así
  // que cualquier error acá no puede romper la página.
  React.useEffect(() => {
    try {
      setCharla({
        ig: idDeLaPestana(window.location.search, () => window.sessionStorage),
        firma: firmaDeLaPestana(window.location.search, () => window.sessionStorage),
      });
      const ahora = window.location.pathname + window.location.search + window.location.hash;
      const limpia = sinIg(ahora);
      if (limpia !== ahora) window.history.replaceState(window.history.state, "", limpia);
    } catch {}
  }, []);

  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  // "Nada todavía" no convive con las demás, en los dos sentidos: si la marca, se caen las otras;
  // si marca otra, se cae ella. Si no, llegan listas tipo "nada todavía + rehice el CV".
  const marcar = (id) => setF((x) => {
    if (id === PROBADO_EXCLUSIVO) return { ...x, probado: x.probado.includes(id) ? [] : [id] };
    const sinExclusivo = x.probado.filter((p) => p !== PROBADO_EXCLUSIVO);
    return { ...x, probado: sinExclusivo.includes(id) ? sinExclusivo.filter((p) => p !== id) : [...sinExclusivo, id] };
  });

  const completo = f.email.trim() && f.cuando && f.probado.length && f.invertir;

  async function enviar(e) {
    e.preventDefault();
    if (!completo || yendo) return;
    setYendo(true);
    setError("");
    try {
      const r = await fetch("/api/califica", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...f, ...(charla.ig ? { ig: charla.ig, firma: charla.firma } : {}),
          ...(sid() ? { sid: sid() } : {}), ...camposTrampa() }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(j.error || "No se pudo guardar. Probá de nuevo.");
        setYendo(false);
        return;
      }
    } catch {
      // La reserva vale más que el dato: si la API no contesta, igual lo mandamos a la agenda.
    }
    evento("califica_enviado");
    window.location.href = agenda;
  }

  return (
    <Fondo>
      <Head>
        <title>15 minutos con Cande</title>
        <meta name="robots" content="noindex" />
      </Head>
      <Caja onSubmit={enviar}>
        <H1>Antes de agendar, tres preguntas</H1>
        <Bajada>Son 15 minutos y quiero llegar sabiendo de qué hablarte. Te lleva menos de un minuto.</Bajada>

        <Campo>
          <Label>Tu nombre</Label>
          <Input value={f.nombre} onChange={(e) => set("nombre", e.target.value)} placeholder="Ariel Gómez" />
        </Campo>

        <Campo>
          <Label>Tu email *</Label>
          <Input type="email" required value={f.email} onChange={(e) => set("email", e.target.value)} placeholder="ariel@gmail.com" />
        </Campo>

        <Campo>
          <Label>Cuándo querés que esto cambie? *</Label>
          {CUANDO.map((o) => (
            <Opcion key={o.id} $on={f.cuando === o.id} onClick={() => set("cuando", o.id)}>{o.texto}</Opcion>
          ))}
        </Campo>

        <Campo>
          <Label>Qué probaste hasta ahora? *</Label>
          <Chico>Marcá todo lo que hayas hecho</Chico>
          {PROBADO.map((o) => (
            <Opcion key={o.id} $on={f.probado.includes(o.id)} onClick={() => marcar(o.id)}>{o.texto}</Opcion>
          ))}
        </Campo>

        <Campo>
          <Label>Si en la llamada vemos que tiene sentido, estás en posición de invertir en resolverlo ahora? *</Label>
          {INVERTIR.map((o) => (
            <Opcion key={o.id} $on={f.invertir === o.id} onClick={() => set("invertir", o.id)}>{o.texto}</Opcion>
          ))}
        </Campo>

        <Campo>
          <Label>Por dónde me encontraste?</Label>
          {CANAL.map((o) => (
            <Opcion key={o.id} $on={f.canal === o.id} onClick={() => set("canal", o.id)}>{o.texto}</Opcion>
          ))}
        </Campo>

        {trampa}
        {error ? <Error>{error}</Error> : null}
        <Enviar type="submit" disabled={!completo || yendo}>
          {yendo ? "Un segundo..." : "Ver los horarios"}
        </Enviar>
      </Caja>
    </Fondo>
  );
}

const Fondo = styled.div`
  min-height: 100vh; background: #fff; color: #1a1518;
  display: flex; justify-content: center; padding: 48px 20px 64px;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
`;
const Caja = styled.form` width: 100%; max-width: 560px; `;
const H1 = styled.h1` font-size: 28px; line-height: 1.2; margin: 0 0 10px; `;
const Bajada = styled.p` font-size: 16px; color: #5a4b51; margin: 0 0 32px; line-height: 1.5; `;
const Campo = styled.div` margin-bottom: 28px; `;
const Label = styled.label` display: block; font-size: 15.5px; font-weight: 600; margin-bottom: 10px; line-height: 1.4; `;
const Chico = styled.p` font-size: 13.5px; color: #8a7a80; margin: -4px 0 10px; `;
const Input = styled.input`
  width: 100%; background: #fff; border: 1px solid #d8ced2; border-radius: 9px;
  padding: 13px 14px; font-size: 16px; color: #1a1518;
  &:focus { outline: none; border-color: #cc5a50 }
`;
const Opcion = styled.button.attrs({ type: "button" })`
  display: block; width: 100%; text-align: left; cursor: pointer;
  margin-bottom: 8px; padding: 13px 15px; font-size: 15.5px; line-height: 1.35;
  border-radius: 9px; transition: background .15s, border-color .15s;
  border: 1px solid ${(p) => (p.$on ? "#cc5a50" : "#d8ced2")};
  background: ${(p) => (p.$on ? "#fdeeec" : "#fff")};
  color: ${(p) => (p.$on ? "#b03a2e" : "#1a1518")};
  font-weight: ${(p) => (p.$on ? 600 : 400)};
  &:hover { border-color: #cc5a50 }
`;
const Error = styled.p` font-size: 14.5px; color: #b03a2e; background: #fdeeec; border-radius: 9px; padding: 10px 12px; `;
const Enviar = styled.button`
  width: 100%; background: #cc5a50; color: #fff; border: 0; border-radius: 10px; padding: 16px;
  font-size: 16.5px; font-weight: 600; cursor: pointer; margin-top: 8px;
  &:hover:not(:disabled) { background: #b8483f }
  &:disabled { opacity: .45; cursor: not-allowed }
`;
