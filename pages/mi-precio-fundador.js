import { guardarEvento, hayBase } from "../lib/db";
import { ofertaVigente } from "../lib/diaUno";

// opengatehub.com/mi-precio-fundador: el link de pago del directo (ver lib/diaUno.js).
//
// Es una página y no un redirect de next.config.js porque el destino cambia con la fecha, y así
// también se cuentan los clicks, igual que en /15min.
//
// Medir nunca puede romper el click: si la base no contesta, la persona llega igual a pagar.
export async function getServerSideProps({ res } = {}) {
  // Sin caché: si alguien guardara la respuesta, seguiría viendo el precio viejo después del cierre.
  res?.setHeader("Cache-Control", "no-store");
  const oferta = ofertaVigente();
  try {
    if (hayBase()) await guardarEvento(`click_diauno_${oferta.clave}`, null);
  } catch (e) {
    console.error("mi-precio-fundador:", e.message);
  }
  return { redirect: { destination: oferta.paypal, permanent: false } };
}

// Nunca se dibuja: getServerSideProps siempre redirige.
export default function MiPrecioFundador() {
  return null;
}
