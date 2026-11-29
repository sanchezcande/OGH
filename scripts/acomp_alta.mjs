#!/usr/bin/env node
// Da de alta a alguien en el panel del acompañamiento 1 a 1, o le cambia la clave.
//
//   set -a && . ./.env.local && set +a
//   node scripts/acomp_alta.mjs --id p-nombre --nombre "Nombre Apellido" \
//        --email mail@mail.com --inicio 2026-11-23 --semanas 4
//
// Al sumar a alguien le copia los pasos generales del programa (la plantilla) como borradores, que
// es lo que pidió: "que estén los pasos generales como para tenerlo organizado yo e irles soltando
// a ellos las tareas". Con --plantilla no, no los copia.
//
// Sin --clave genera una de cuatro palabras y la IMPRIME una sola vez: eso es lo que se le pasa a la
// persona. En la base queda solo el hash (scrypt), nunca la clave.
//
// --rol coach es Cande: ve a todos y puede cargar, editar y borrar tareas.
//
// No hay registro público ni "olvidé mi clave" a propósito: son dos personas y las da ella. Si
// alguna vez hay que resetear una, se corre esto de nuevo con el mismo --id.
import { altaPersona, claveNueva, copiarPlantilla } from "../lib/acompanamiento.js";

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

// Sus semanas arrancan desde la plantilla del programa, en borrador: ella las suelta después de
// cada sesión. No pisa nada de lo que ya tenga, así que correrlo de nuevo no duplica.
if ((op("rol") || "participante") !== "coach" && op("plantilla") !== "no") {
  const { copiados } = await copiarPlantilla(id);
  if (copiados) console.log(`Le copié ${copiados} pasos del programa, en borrador.`);
}

console.log(`Listo: ${r.nombre} <${r.email}> (${r.rol})`);
console.log(`Clave: ${clave}`);
console.log("Esta clave no se puede volver a ver. Pasásela ahora.");
process.exit(0);
