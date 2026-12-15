// Las tres preguntas que se contestan ANTES de poder reservar los 15 minutos (15/12/2026).
//
// Por qué existe esto. Cande: "antes de agendar la llamada debería haber un formulario de
// calificación" y "quiero que venga gente interesada realmente". Hasta hoy /15min era un redirect
// a la agenda de Google y entraba cualquiera; ella gastaba 15 minutos con gente que todavía no
// había hecho nada por su búsqueda.
//
// Por qué no está en el formulario de Google. Se miró el 15/12: el formulario de reserva de una
// agenda de citas solo acepta texto libre, no tiene opciones ni checklist. Las preguntas con
// opciones tienen que vivir acá.
//
// Qué NO va acá: el precio. "El precio del 1 a 1 jamás por chat, lo digo yo en la llamada"
// (14/11). La pregunta de la plata pregunta por la disposición y nunca por el monto: si llevara
// rangos, le estaría diciendo el precio antes de la llamada.
//
// Por qué se guarda el slug y no el texto. Misma razón que lib/origenForm.js: con el texto libre,
// en tres semanas la misma respuesta está escrita de cinco maneras y no se puede agrupar nada.
// Lo que llega de afuera y no está en la lista se descarta, no se guarda crudo.
//
// Y por qué el canal se PREGUNTA en vez de venir en el link: Cande frenó el ?de= por publicación
// el 24/10 porque un link con cosas raras le da desconfianza a un dev, que es justo a quien le
// habla (lib/origenForm.js, al final). Preguntarlo no ensucia ningún link y sirve para todos los
// canales, incluido el boca a boca. Cuando además viene el ?ig= del agente, ese es el dato duro.

/** Cuándo quiere que cambie. El orden es de más urgente a menos: el front lo dibuja así. */
export const CUANDO = [
  { id: "ya", texto: "Ya, estoy incómodo ahora" },
  { id: "2-3-meses", texto: "En 2 o 3 meses" },
  { id: "este-ano", texto: "Este año, sin apuro" },
  { id: "mirando", texto: "Solo estoy mirando" },
];

/** Qué probó hasta ahora. Checklist: hay que marcar al menos una. */
export const PROBADO = [
  { id: "cvs", texto: "Mandé muchos CVs y no me contestan" },
  { id: "rehice-cv", texto: "Rehice el CV" },
  { id: "linkedin", texto: "Toqué el LinkedIn" },
  { id: "recruiters", texto: "Escribí a recruiters o pedí referidos" },
  { id: "entrevistas", texto: "Practiqué entrevistas" },
  { id: "estudie", texto: "Estudié algo nuevo" },
  { id: "nada", texto: "Nada todavía" },
];

/** "Nada todavía" no convive con las demás: si está, las otras se caen. */
export const PROBADO_EXCLUSIVO = "nada";

/** Si está en posición de invertir. Sin un solo número, a propósito. */
export const INVERTIR = [
  { id: "si", texto: "Sí" },
  { id: "si-me-convence", texto: "Sí, si me convence" },
  { id: "juntando", texto: "Ahora no, estoy juntando" },
  { id: "gratis", texto: "Busco algo gratis" },
];

/** Por dónde llegó. */
export const CANAL = [
  { id: "linkedin", texto: "LinkedIn" },
  { id: "instagram", texto: "Instagram" },
  { id: "conocido", texto: "Me lo pasó un conocido" },
  { id: "otro", texto: "Otro" },
];

const ids = (lista) => lista.map((o) => o.id);

/** El id si está en la lista; cualquier otra cosa, null. Nunca se guarda lo que llega crudo. */
export function unaOpcion(lista, valor) {
  const limpio = String(valor || "").trim().toLowerCase();
  return ids(lista).includes(limpio) ? limpio : null;
}

/**
 * Lo marcado en el checklist, en el orden de la lista y sin repetidos. Si está el exclusivo,
 * vuelve solo. Si no queda nada válido, array vacío: la API lo rechaza por obligatorio.
 */
export function marcadas(valores) {
  const crudos = Array.isArray(valores) ? valores : [valores];
  const limpios = new Set(crudos.map((v) => String(v || "").trim().toLowerCase()));
  if (limpios.has(PROBADO_EXCLUSIVO)) return [PROBADO_EXCLUSIVO];
  return ids(PROBADO).filter((id) => limpios.has(id));
}

/**
 * El semáforo, que es lo único que Cande mira de un vistazo. NO bloquea: el rojo reserva igual.
 * Ella (15/12): "si total, métricas de todo". Si se lo rebotara, nunca sabríamos cuántos eran ni
 * si el filtro está bien calibrado.
 */
export function semaforo({ cuando, probado, invertir }) {
  const hizo = marcadas(probado);
  const nadaHizo = hizo.length === 0 || hizo.includes(PROBADO_EXCLUSIVO);
  if (invertir === "gratis") return "rojo";
  if (cuando === "mirando" && nadaHizo) return "rojo";
  if (cuando === "ya" && !nadaHizo && (invertir === "si" || invertir === "si-me-convence")) return "verde";
  return "amarillo";
}
