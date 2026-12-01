import { guardarEvento, hayBase } from "../lib/db";
import { ofertaVigente, pagoEnPesos } from "../lib/diaUno";

// opengatehub.com/mi-precio-fundador-pesos: el link de pago del directo, en pesos (ver lib/diaUno.js).
// Arma el pago en el momento, con el dólar de ese momento, y pasa solo a 4.500 cuando termina la oferta.
// Medir nunca puede romper el click: si la base no contesta, la persona llega igual a pagar.
export async function getServerSideProps({ res } = {}) {
  res?.setHeader("Cache-Control", "no-store");
  const oferta = ofertaVigente();
  const { destino, ok } = await pagoEnPesos(oferta);
  try {
    if (hayBase()) await guardarEvento(`${ok ? "mp_checkout" : "mp_caida"}_diauno_${oferta.clave}`, null);
  } catch (e) {
    console.error("mi-precio-fundador-pesos:", e.message);
  }
  return { redirect: { destination: destino, permanent: false } };
}

// Nunca se dibuja: getServerSideProps siempre redirige.
export default function MiPrecioFundadorPesos() {
  return null;
}
