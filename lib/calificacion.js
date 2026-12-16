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
  { id: "ya", texto: "Ya, cuanto antes" },
  { id: "2-3-meses", texto: "En 2 o 3 meses" },
  { id: "este-ano", texto: "Este año, sin urgencia" },
  { id: "mirando", texto: "Todavía estoy explorando" },
];

/** Qué probó hasta ahora. Checklist: hay que marcar al menos una. */
export const PROBADO = [
  { id: "cvs", texto: "Me postulé a muchas búsquedas y no tuve respuesta" },
  { id: "rehice-cv", texto: "Actualicé mi CV" },
  { id: "linkedin", texto: "Mejoré mi perfil de LinkedIn" },
  { id: "recruiters", texto: "Contacté recruiters o pedí referidos" },
  { id: "entrevistas", texto: "Practiqué entrevistas técnicas" },
  { id: "estudie", texto: "Estudié una tecnología nueva" },
  { id: "nada", texto: "Todavía nada" },
];

/** "Nada todavía" no convive con las demás: si está, las otras se caen. */
export const PROBADO_EXCLUSIVO = "nada";

/** Si está en posición de invertir. Sin un solo número, a propósito. */
export const INVERTIR = [
  { id: "si", texto: "Sí" },
  { id: "si-me-convence", texto: "Sí, si la propuesta tiene sentido" },
  { id: "juntando", texto: "No en este momento" },
  { id: "gratis", texto: "Busco una opción sin costo" },
];

/** Por dónde llegó. */
export const CANAL = [
  { id: "linkedin", texto: "LinkedIn" },
  { id: "instagram", texto: "Instagram" },
  { id: "conocido", texto: "Me lo recomendó alguien" },
  { id: "otro", texto: "Otro" },
];

const ids = (lista) => lista.map((o) => o.id);

/** El id si está en la lista; cualquier otra cosa, null. Nunca se guarda lo que llega crudo. */
// El canal NO se pregunta más: sale del link, /15min?de=li o /15min?de=ig (Cande, 16/12/2026:
// "el por donde me encontraste no, o sea si pone los ? y cosas raras"). Son dos valores, no uno por
// publicación: lo que se frenó el 24/10 era un ?de= distinto por cada post, que sí ensucia el link
// (lib/origenForm.js). Acá el link sigue siendo corto y la respuesta no le ocupa un paso a nadie.
//
// Lo que no está en la lista cae en "otro", igual que en el formulario de /devs: una puerta nueva
// se tiene que ver aunque todavía no sepamos cuál es.
const CANAL_DE_LINK = { li: "linkedin", linkedin: "linkedin", ig: "instagram", instagram: "instagram",
                        rec: "conocido", conocido: "conocido" };

/** "?de=li" → "linkedin". Vacío → null. Cualquier otra cosa → "otro". */
export function canalDeLink(de) {
  const limpio = String(de || "").trim().toLowerCase();
  if (!limpio) return null;
  return CANAL_DE_LINK[limpio] || "otro";
}

// ——— El teléfono, con código de país sí o sí (16/12/2026) ———
//
// Cande: "pedí ahí entonces tu número de teléfono, y ahí si pedimos un buen formato con código de
// país Y SERCIORAMOS que esté con codigo de pais". No es un capricho de formato: el recordatorio de
// la llamada sale por WhatsApp y un teléfono sin código de país no se le puede mandar a nadie,
// porque el país NO se adivina (27/11, project-recordatorio-llamadas). Antes de esto, el teléfono lo
// pedía solo Google en la reserva, sin validar nada, y los que llegaban cortos se quedaban sin aviso.
//
// Se acepta como lo escribe la gente (espacios, guiones, paréntesis, 00 adelante) y se devuelve
// siempre en el mismo formato: +<dígitos>.
export function normalizarTelefono(valor) {
  let t = String(valor || "").trim();
  if (!t) return null;
  const mas = t.startsWith("+") || t.startsWith("00");
  t = t.replace(/^00/, "").replace(/[^\d]/g, "");
  if (!t) return null;
  return (mas ? "+" : "") + t;
}

/** True solo si trae código de país: un + adelante y entre 8 y 15 dígitos (E.164). */
export function telefonoValido(valor) {
  const t = normalizarTelefono(valor);
  return Boolean(t && /^\+\d{8,15}$/.test(t));
}

// El código de país que le ponemos por defecto a la casilla, sacado del idioma del navegador.
// No adivina nada que la persona no pueda cambiar de un tecleo: es para que el argentino no tenga
// que acordarse de que es 54, no para completarle el teléfono. Si el navegador no dice el país, la
// casilla sale vacía con el + adelante y lo escribe la persona.
const CODIGO_POR_PAIS = {
  AR: "54", MX: "52", CO: "57", CL: "56", PE: "51", UY: "598", BR: "55", VE: "58",
  EC: "593", BO: "591", PY: "595", CR: "506", PA: "507", GT: "502", HN: "504",
  SV: "503", NI: "505", DO: "1", CU: "53", PR: "1", ES: "34", US: "1", CA: "1",
  GB: "44", DE: "49", FR: "33", IT: "39", PT: "351", NL: "31", IE: "353", AU: "61",
};

/** "es-AR" → "54". Lo que no conocemos devuelve null y la casilla queda vacía. */
export function codigoDePais(idioma) {
  const m = String(idioma || "").toUpperCase().match(/[-_]([A-Z]{2})\b/);
  return (m && CODIGO_POR_PAIS[m[1]]) || null;
}

// Cómo se escribe el teléfono mientras lo tipean: UNA sola casilla, con el + ya puesto, y el
// número que se va separando solo con espacios, paréntesis y un guion (Cande, 16/12: "un solo text
// area pero que quede separado con espacios guiones parentesis y con el + puesto y un numero
// ejemplo de placeholder gris"). El ejemplo vive en el placeholder: no hay ningún renglón gris
// explicando nada.
//
// No es una librería de teléfonos: es el largo del código de área de los países de los que viene su
// gente. Cualquier otro cae en el patrón de abajo y se lee igual. Formatear nunca cambia lo que se
// guarda: eso sale de normalizarTelefono, que deja +<dígitos> y nada más.
const AREA_POR_PAIS = {
  "54": 2, "52": 2, "55": 2, "56": 1, "57": 3, "51": 3, "598": 2, "593": 2, "591": 1,
  "595": 3, "58": 3, "34": 3, "1": 3, "44": 4, "351": 3, "49": 3, "33": 1, "39": 3,
};
const CODIGOS = Object.keys(AREA_POR_PAIS).sort((a, b) => b.length - a.length);

function partirResto(resto) {
  if (resto.length < 4) return resto;
  // Los últimos cuatro van después del guion, que es como se lee un teléfono en casi todos lados.
  const corte = resto.length >= 7 ? resto.length - 4 : Math.ceil(resto.length / 2);
  return `${resto.slice(0, corte)}-${resto.slice(corte)}`;
}

/** "+5491155555555" → "+54 9 (11) 5555-5555". Solo para la pantalla; nunca para guardar. */
export function formatearTelefono(valor) {
  const digitos = String(valor || "").replace(/[^\d]/g, "");
  if (!digitos) return "+";

  const cod = CODIGOS.find((c) => digitos.startsWith(c)) || digitos.slice(0, 2);
  let resto = digitos.slice(cod.length);
  if (!resto) return `+${cod}`;

  // En Argentina el 9 de los celulares va suelto, pegado al código de país, como lo escribe todo el
  // mundo: +54 9 (11) 5555-5555.
  let suelto = "";
  if (cod === "54" && resto.startsWith("9")) {
    suelto = " 9";
    resto = resto.slice(1);
  }
  if (!resto) return `+${cod}${suelto}`;

  const largoArea = AREA_POR_PAIS[cod] || 3;
  const area = resto.slice(0, largoArea);
  const cola = resto.slice(largoArea);
  if (!cola) return `+${cod}${suelto} (${area}`;
  return `+${cod}${suelto} (${area}) ${partirResto(cola)}`;
}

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
