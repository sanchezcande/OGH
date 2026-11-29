#!/usr/bin/env node
// Da de alta a alguien en el panel del acompañamiento 1 a 1, o le cambia la clave.
//
//   set -a && . ./.env.local && set +a
//   node scripts/acomp_alta.mjs --id p-nombre --nombre "Nombre Apellido" \
//        --email mail@mail.com --inicio 2026-11-23 --semanas 4
//
// Sin --clave genera una de cuatro palabras y la IMPRIME una sola vez: eso es lo que se le pasa a la
// persona. En la base queda solo el hash (scrypt), nunca la clave.
//
// --rol coach es Cande: ve a todos y puede cargar, editar y borrar tareas.
//
// No hay registro público ni "olvidé mi clave" a propósito: son dos personas y las da ella. Si
// alguna vez hay que resetear una, se corre esto de nuevo con el mismo --id.
import { altaPersona, claveNueva } from "../lib/acompanamiento.js";

const args = process.argv.slice(2);
const op = (n) => {
  const i = args.indexOf("--" + n);
  return i >= 0 ? args[i + 1] : undefined;
};

const id = op("id");
const nombre = op("nombre");
const email = op("email");
if (!id || !nombre || !email) {
  console.error("Faltan datos. Uso: --id p-nombre --nombre \"Nombre\" --email mail@mail.com [--inicio 2026-11-23] [--semanas 4] [--rol coach] [--clave ...]");
  process.exit(1);
}
if (!process.env.POSTGRES_URL) {
  console.error("Falta POSTGRES_URL. Corré primero: set -a && . ./.env.local && set +a");
  process.exit(1);
}

const clave = op("clave") || claveNueva();
const r = await altaPersona({
  id, nombre, email, clave,
  rol: op("rol") || "participante",
  inicio: op("inicio"),
  semanas: op("semanas"),
});

console.log(`Listo: ${r.nombre} <${r.email}> (${r.rol})`);
console.log(`Clave: ${clave}`);
console.log("Esta clave no se puede volver a ver. Pasásela ahora.");
process.exit(0);
