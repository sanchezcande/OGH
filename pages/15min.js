import React, { useState } from "react";
import Head from "next/head";
import styled from "styled-components";
import { guardarEvento, hayBase } from "../lib/db";
import { evento, sid } from "../lib/embudo";
import { CUANDO, PROBADO, PROBADO_EXCLUSIVO, INVERTIR, canalDeLink, paisDelNavegador, telefonoValido }
  from "../lib/calificacion";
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
// El mismo calendario, en la version que Google deja meter adentro de otra pagina (Insertar > gv=true).
// Sale de seguir el redirect del link corto de arriba: son el MISMO horario, no dos agendas.
// El de /appointments/schedules/... (sin /calendar/ adelante) manda X-Frame-Options SAMEORIGIN y no
// se puede embeber, asi que esta ruta larga no es un capricho: es la unica que carga.
const AGENDA_EMBEBIDA =
  "https://calendar.google.com/calendar/appointments/schedules/" +
  "AcZssZ1G-AAUH1Z6LF_L1g2DGpfgJSOsEzYrbhIZwe8uek6wveJY7fG-iJDMgEvatAU9nBawz7UWPnSO?gv=true";

export async function getServerSideProps() {
  try {
    if (hayBase()) await guardarEvento("click_15min_1a1", null);
  } catch (e) {
    console.error("15min:", e.message);
  }
  return { props: { agenda: AGENDA, embebida: AGENDA_EMBEBIDA } };
}

export default function QuinceMinutos({ agenda, embebida }) {
  const [f, setF] = useState({ nombre: "", email: "", telefono: "", cuando: "", probado: [], invertir: "" });
  const [yendo, setYendo] = useState(false);
  const [reservando, setReservando] = useState(false);
  const [error, setError] = useState("");
  const [charla, setCharla] = useState({ ig: null, firma: null });
  const [canal, setCanal] = useState(null);
  // El campo del teléfono con la bandera y la lista de países, como el que ella pasó de ejemplo
  // (16/12: "así lo quiero"). Lo maneja intl-tel-input, que trae las banderas, los nombres de los
  // países en castellano, el ejemplo de cada país en el placeholder y el formato mientras escribe.
  // Se carga solo en el navegador y solo en esta página: la librería de formato pesa.
  const [telTocado, setTelTocado] = useState(false);
  const cajaTel = React.useRef(null);
  const iti = React.useRef(null);
  // listo = ya preguntamos si lo conocemos. Hasta que no vuelva, no se muestran nombre y mail, para
  // no mostrarlos y escondérselos en la cara a la persona que ya mandó el CV.
  const [identidad, setIdentidad] = useState({ listo: false, conocido: false, nombre: null, telefono: false });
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
      const p = new URLSearchParams(window.location.search);
      setCanal(canalDeLink(p.get("de")) || (idDeLaPestana(window.location.search, () => window.sessionStorage) ? "instagram" : null));
      const ahora = window.location.pathname + window.location.search + window.location.hash;
      const limpia = sinIg(ahora);
      if (limpia !== ahora) window.history.replaceState(window.history.state, "", limpia);
    } catch {}
  }, []);

  // Si ya mandó el CV por /devs, el nombre y el mail ya los tenemos: no se los volvemos a pedir
  // (Cande, 16/12). Si no lo conocemos, o si la consulta falla, salen los dos campos como siempre.
  React.useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        // Ojo: el efecto de arriba ya le sacó el ?ig= a la barra, así que acá se lee de la pestaña,
        // que es donde lo dejó. Leer window.location.search otra vez devuelve vacío.
        const q = new URLSearchParams();
        if (sid()) q.set("sid", sid());
        const ig = idDeLaPestana(window.location.search, () => window.sessionStorage);
        const firma = firmaDeLaPestana(window.location.search, () => window.sessionStorage);
        if (ig) q.set("ig", ig);
        if (firma) q.set("f", firma);
        const r = await fetch(`/api/te-conozco?${q.toString()}`);
        const j = await r.json();
        if (vivo) setIdentidad({ listo: true, conocido: Boolean(j.conocido), nombre: j.nombre || null, telefono: Boolean(j.telefono) });
      } catch {
        if (vivo) setIdentidad({ listo: true, conocido: false, nombre: null, telefono: false });
      }
    })();
    return () => { vivo = false; };
  }, []);

  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  // "Nada todavía" no convive con las demás, en los dos sentidos: si la marca, se caen las otras;
  // si marca otra, se cae ella. Si no, llegan listas tipo "nada todavía + rehice el CV".
  const marcar = (id) => setF((x) => {
    if (id === PROBADO_EXCLUSIVO) return { ...x, probado: x.probado.includes(id) ? [] : [id] };
    const sinExclusivo = x.probado.filter((p) => p !== PROBADO_EXCLUSIVO);
    return { ...x, probado: sinExclusivo.includes(id) ? sinExclusivo.filter((p) => p !== id) : [...sinExclusivo, id] };
  });

  // Si ya lo conocemos no hace falta el mail. Si no, sí: es la única llave que después junta esta
  // respuesta con una compra.
  // El campo existe recién cuando sabemos que no tenemos su teléfono, así que el arranque espera a
  // eso. Si la librería no carga, el campo queda como una casilla normal y la persona escribe su
  // número igual: lo que se guarda lo verifica el servidor de todos modos.
  const muestraTel = identidad.listo && !identidad.telefono;
  React.useEffect(() => {
    if (!muestraTel || !cajaTel.current || iti.current) return;
    let vivo = true;
    (async () => {
      try {
        const [{ default: intlTelInput }, { default: es }] = await Promise.all([
          import("intl-tel-input"),
          import("intl-tel-input/locale/es"),
        ]);
        if (!vivo || !cajaTel.current) return;
        iti.current = intlTelInput(cajaTel.current, {
          initialCountry: paisDelNavegador(navigator.language || (navigator.languages || [])[0]),
          // "Buscar", "Cerrar" y los textos de la lista en castellano, y los nombres de los países
          // también: la librería los saca del navegador con countryNameLocale.
          uiTranslations: es,
          countryNameLocale: "es",
          // Los países de los que viene su gente, arriba de todo, para no scrollear 200 banderas.
          countryOrder: ["ar", "mx", "co", "cl", "pe", "uy", "br", "ve", "ec", "bo", "py", "es", "us"],
          // Escribe su número como lo escribe en su país; lo que se guarda es el internacional.
          numberDisplayFormat: "NATIONAL",
          // El código de país no se muestra aparte: la bandera ya lo dice, como en el ejemplo que
          // pasó ella. Lo que se guarda sigue siendo el número internacional completo.
          separateDialCode: false,
          formatAsYouType: true,
          placeholderNumberPolicy: "AGGRESSIVE",
          loadUtils: () => import("intl-tel-input/utils"),
        });
        const leer = () => {
          const n = iti.current?.getNumber() || "";
          setF((x) => (x.telefono === n ? x : { ...x, telefono: n }));
        };
        cajaTel.current.addEventListener("input", leer);
        cajaTel.current.addEventListener("countrychange", leer);
        cajaTel.current.addEventListener("blur", () => setTelTocado(true));
      } catch (e) {
        console.error("15min: no cargó el campo de teléfono:", e.message);
      }
    })();
    return () => { vivo = false; };
  }, [muestraTel]);

  const completo = f.cuando && f.probado.length && f.invertir && identidad.listo &&
    (identidad.conocido || f.email.trim()) &&
    (identidad.telefono || telefonoValido(f.telefono));

  async function enviar(e) {
    e.preventDefault();
    if (!completo || yendo) return;
    setYendo(true);
    setError("");
    try {
      const r = await fetch("/api/califica", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...f, ...(canal ? { canal } : {}), ...(charla.ig ? { ig: charla.ig, firma: charla.firma } : {}),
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
    // Antes esto era window.location.href = agenda: contestaba y se iba a una pagina de Google.
    // Cande, 16/12/2026: "se puede poner el calendario de google embebido en mi pagina del form?".
    // Ahora el calendario aparece acá mismo, debajo del titulo, y el link de Google queda solo como
    // salida de emergencia por si el iframe no carga (bloqueador de cookies de terceros, por ejemplo).
    setReservando(true);
    try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch {}
  }

  if (reservando) {
    return (
      <Fondo>
        <Head>
          <title>15 minutos con Cande</title>
          <meta name="robots" content="noindex" />
        </Head>
        <Ancha>
          <H1>Listo, elegí el horario</H1>
          <Bajada>Te llega la invitación por mail con el link de la llamada.</Bajada>
          <Marco src={embebida} title="Horarios disponibles" frameBorder="0" />
          <Salida href={agenda} target="_blank" rel="noopener noreferrer">
            Si no te carga el calendario, abrilo acá
          </Salida>
        </Ancha>
      </Fondo>
    );
  }

  return (
    <Fondo>
      <Head>
        <title>15 minutos con Cande</title>
        <meta name="robots" content="noindex" />
      </Head>
      <Caja onSubmit={enviar}>
        <H1>Antes de agendar, tres preguntas</H1>

        {identidad.listo && !identidad.conocido ? (
          <>
            <Campo>
              <Label>Tu nombre</Label>
              <Input value={f.nombre} onChange={(e) => set("nombre", e.target.value)} placeholder="Ariel Gómez" />
            </Campo>
            <Campo>
              <Label>Tu email *</Label>
              <Input type="email" required value={f.email} onChange={(e) => set("email", e.target.value)} placeholder="ariel@gmail.com" />
            </Campo>
          </>
        ) : null}
        {muestraTel ? (
          <Campo>
            <Label>Tu WhatsApp *</Label>
            <CajaTel>
              <input ref={cajaTel} type="tel" name="telefono" autoComplete="tel" />
            </CajaTel>
            {telTocado && !telefonoValido(f.telefono) ? (
              <Aviso>Ese número quedó corto. Elegí tu país en la bandera y escribí tu WhatsApp completo, sin el 0.</Aviso>
            ) : null}
          </Campo>
        ) : null}
        {identidad.conocido ? (
          <Campo>
            <Chico>
              Te tengo de tu formulario{identidad.nombre ? `, ${identidad.nombre}` : ""}.{" "}
              <Otro onClick={() => setIdentidad({ ...identidad, conocido: false, nombre: null })}>No soy yo</Otro>
            </Chico>
          </Campo>
        ) : null}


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
const Ancha = styled.div` width: 100%; max-width: 820px; `;
const Marco = styled.iframe`
  width: 100%; height: 720px; border: 1px solid #d8ced2; border-radius: 12px; background: #fff;
  @media (max-width: 700px) { height: 640px }
`;
const Salida = styled.a`
  display: block; margin-top: 14px; font-size: 14px; color: #8a7a80; text-decoration: underline;
  &:hover { color: #cc5a50 }
`;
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
const Otro = styled.button.attrs({ type: "button" })`
  background: none; border: 0; padding: 0; font: inherit; color: #cc5a50;
  text-decoration: underline; cursor: pointer;
`;
const CajaTel = styled.div`
  .iti { width: 100% }
  input {
    width: 100%; background: #fff; border: 1px solid #d8ced2; border-radius: 9px;
    padding: 13px 14px; font-size: 16px; color: #1a1518; font-family: inherit;
    &:focus { outline: none; border-color: #cc5a50 }
  }
  .iti__country-list, .iti__dropdown-content { border-radius: 9px; border-color: #d8ced2; font-size: 15px }
  .iti__country.iti__highlight, .iti__country:hover { background: #fdeeec }
  .iti__search-input { padding: 11px 13px; font-size: 15px }
`;
const Aviso = styled.p` font-size: 13.5px; color: #b03a2e; margin: 8px 0 0; line-height: 1.45; `;
const Error = styled.p` font-size: 14.5px; color: #b03a2e; background: #fdeeec; border-radius: 9px; padding: 10px 12px; `;
const Enviar = styled.button`
  width: 100%; background: #cc5a50; color: #fff; border: 0; border-radius: 10px; padding: 16px;
  font-size: 16.5px; font-weight: 600; cursor: pointer; margin-top: 8px;
  &:hover:not(:disabled) { background: #b8483f }
  &:disabled { opacity: .45; cursor: not-allowed }
`;
