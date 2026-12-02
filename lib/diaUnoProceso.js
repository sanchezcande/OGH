// Las cuentas de la planilla de postulaciones del panel Día uno: cuánto falta, qué sigue y cuánto
// hace que una postulación no se mueve.
//
// Viven acá y no en pages/dia-uno.jsx porque son lógica pura de fechas y hay que poder probarlas:
// el .jsx no se puede importar desde node --test. Y no van en lib/acompanamiento.js porque ese
// importa @vercel/postgres, que no puede entrar al bundle del navegador.
//
// Todas las fechas son strings "YYYY-MM-DD" en hora de ARGENTINA (hoyAR), no Date: comparar
// strings así ya ordena bien y no hay zona horaria que corra un día.

/**
 * Cuántos días faltan para una fecha. Solo hacia adelante: lo que ya pasó no se cuenta, muestra la
 * fecha y listo. Cande, 02/12: "te dije solo faltan x días, no pongas fue hace x días".
 */
export function cuantoFalta(cuando, hoy) {
  if (!cuando || !hoy) return "";
  const d = Math.round((Date.parse(cuando) - Date.parse(hoy)) / 86400000);
  if (d < 0) return "";
  if (d === 0) return "es hoy";
  if (d === 1) return "falta 1 día";
  return `faltan ${d} días`;
}

/**
 * La instancia que viene: la de fecha más próxima de hoy en adelante. Es lo que ella mira primero.
 *
 * No hay un campo "ya pasó": lo dice la fecha. Cande, 02/12: "inmediatamente pasa la fecha ya queda
 * como la fecha que pasó". Devuelve null si no hay nada agendado, que también es información: esa
 * postulación no tiene próximo paso y alguien se tiene que mover.
 */
export function loQueSigue(lista, hoy) {
  const porVenir = (lista || []).filter((i) => i.cuando && (!hoy || i.cuando >= hoy));
  if (!porVenir.length) return null;
  return porVenir.reduce((a, b) => (a.cuando <= b.cuando ? a : b));
}

/**
 * Hace cuántos días se mandó una postulación a la que todavía no contestaron. Cero hasta los diez
 * días: antes de eso el silencio es normal y un cartel en cada fila no dice nada. Solo cuenta para
 * las que siguen en Postulado; si ya contestaron, el silencio dejó de ser el problema.
 */
export function diasSinRespuesta(q, hoy) {
  if (!q || q.estado !== "Postulado" || !q.fecha || !hoy) return 0;
  const d = Math.floor((Date.parse(hoy) - Date.parse(q.fecha)) / 86400000);
  return d >= 10 ? d : 0;
}

/**
 * Las tareas de una persona como las recibiría ella misma. Con `comoElla` en false (ella mirando su
 * propio panel de coach) van todas, borradores incluidos; en true, la pantalla tiene que quedar
 * igual a la de él, y un borrador todavía no se lo dio nadie.
 *
 * 02/12, Cande: "desde administrador, tengo que poder impersonar para ver la vista de él". Que el
 * filtro viva acá y no suelto en el JSX es para poder probar que no se filtre un borrador: si se
 * filtrara, ella estaría mirando una pantalla que él no tiene.
 */
export function tareasComoLasVe(tareas, personaId, comoEl) {
  return (tareas || []).filter(
    (t) => t.persona === personaId && (!comoEl || t.entregada)
  );
}
