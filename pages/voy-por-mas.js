import { guardarEvento, hayBase } from "../lib/db";
import { REGULAR } from "../lib/diaUno";

// opengatehub.com/voy-por-mas: Día Uno al precio regular (ver lib/diaUno.js).
//
// Es una página y no un redirect de next.config.js para poder contar los clicks, igual que /15min.
// Medir nunca puede romper el click: si la base no contesta, la persona llega igual a pagar.
export async function getServerSideProps({ res } = {}) {
  res?.setHeader("Cache-Control", "no-store");
  try {
    if (hayBase()) await guardarEvento("click_diauno_voypormas", null);
  } catch (e) {
    console.error("voy-por-mas:", e.message);
  }
  return { redirect: { destination: REGULAR.paypal, permanent: false } };
}

// Nunca se dibuja: getServerSideProps siempre redirige.
export default function VoyPorMas() {
  return null;
}
