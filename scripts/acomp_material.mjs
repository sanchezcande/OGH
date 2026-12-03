#!/usr/bin/env node
// Cuelga un PDF de la ficha de alguien en el panel Día uno, desde la Mac.
//
//   set -a && . ./.env.local && set +a
//   node scripts/acomp_material.mjs p-hernan "../Personal Brand/clientes/hernan-juarez/Hernan - Semana 1.pdf"
//
// El título sale del nombre del archivo y la semana del título ("Semana 3" -> 3). Para ponerle otro
// título va como tercer argumento.
//
// Desde el panel ella sube los nuevos con el botón; esto es para los que ya estaban en la carpeta
// cuando el panel no existía (03/12/2026, los tres de Hernán y los dos de Andrés).
//
// El archivo va al blob PRIVADO: sin el token da 403, así que el link no se le puede mandar a
// nadie. Se abre por /api/acompanamiento/material?id=..., que mira quién entró.
import { basename } from "node:path";
import { readFile } from "node:fs/promises";
import { put } from "@vercel/blob";
import { crearMaterial } from "../lib/acompanamiento.js";

const [persona, ruta, tituloPedido] = process.argv.slice(2);
const salir = (cuerpo, codigo = 0) => { console.log(JSON.stringify(cuerpo)); process.exit(codigo); };

if (!persona || !ruta) {
  salir({ ok: false, error: 'Uso: node scripts/acomp_material.mjs <p-persona> <archivo.pdf> ["Título"]' }, 1);
}
for (const falta of ["POSTGRES_URL", "BLOB_READ_WRITE_TOKEN"]) {
  if (!process.env[falta]) {
    salir({ ok: false, error: `Falta ${falta}. Corré primero: set -a && . ./.env.local && set +a` }, 1);
  }
}

const datos = await readFile(ruta);
const titulo = (tituloPedido || basename(ruta).replace(/\.pdf$/i, "")).trim();
const semana = (titulo.match(/semana\s*(\d+)/i) || [])[1];

const { url } = await put(`dia-uno/${persona}/${basename(ruta)}`, datos, {
  access: "private",
  contentType: "application/pdf",
  addRandomSuffix: true,
  token: process.env.BLOB_READ_WRITE_TOKEN,
});

const fila = await crearMaterial({ id: "p-cande", rol: "coach" }, { persona, titulo, archivo: url, semana });
if (!fila) salir({ ok: false, error: `No se pudo colgar: ¿existe ${persona}?`, titulo }, 1);
salir({ ok: true, ...fila });
