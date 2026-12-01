import { guardarEvento, hayBase } from "../lib/db";
import { REGULAR, pagoEnPesos } from "../lib/diaUno";

// opengatehub.com/voy-por-mas-pesos: Día Uno al precio regular, en pesos (ver lib/diaUno.js).
// Arma el pago en el momento, con el dólar de ese momento.
// Medir nunca puede romper el click: si la base no contesta, la persona llega igual a pagar.
export async function getServerSideProps({ res } = {}) {
  res?.setHeader("Cache-Control", "no-store");
  const { destino, ok } = await pagoEnPesos(REGULAR);
  try {
    if (hayBase()) await guardarEvento(`${ok ? "mp_checkout" : "mp_caida"}_diauno_voypormas`, null);
  } catch (e) {
    console.error("voy-por-mas-pesos:", e.message);
  }
  return { redirect: { destination: destino, permanent: false } };
}

// Nunca se dibuja: getServerSideProps siempre redirige.
export default function VoyPorMasPesos() {
  return null;
}
