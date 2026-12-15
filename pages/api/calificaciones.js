import { contarCalificaciones, contarFunnel, hayBase } from "../../lib/db";
import { CUANDO, INVERTIR, CANAL } from "../../lib/calificacion";

// Mini reporte de la calificación previa a la llamada: www.opengatehub.com/api/calificaciones
//
// Solo números agregados, igual que /api/funnel: acá no sale ni un nombre ni un mail, aunque la
// tabla los tenga. Lo que Cande pidió el 15/12 ("métricas de todo", "quiero saber quiénes vienen
// de LinkedIn y quiénes de Instagram") son los cortes, no las personas.
//
// La columna "compraron" sale de cruzar por email con `compras`. Al principio va a dar casi todo
// en cero y está bien: el ciclo del 1 a 1 no se cierra el mismo día. Sirve recién con unas semanas.
const COLOR = { verde: "#3f9e6a", amarillo: "#c9a227", rojo: "#cc5a50" };
const texto = (lista, id) => (lista.find((o) => o.id === id) || {}).texto || id || "(sin contestar)";

export default async function handler(req, res) {
  const dias = Math.min(parseInt(req.query.dias || "30", 10) || 30, 365);
  let filas = [];
  let funnel = [];
  if (hayBase()) {
    try { filas = await contarCalificaciones(dias); } catch (e) { console.error("calificaciones:", e.message); }
    try { funnel = await contarFunnel(dias); } catch (e) { console.error("calificaciones funnel:", e.message); }
  }
  const n = Object.fromEntries(funnel.map((f) => [f.fase, Number(f.n)]));
  const total = filas.reduce((a, f) => a + Number(f.n), 0);

  // Un mismo corte (por color, por canal...) suma las filas que comparten ese valor.
  const por = (campo, lista) => {
    const acc = new Map();
    for (const f of filas) {
      const k = f[campo] || null;
      const v = acc.get(k) || { n: 0, compraron: 0 };
      acc.set(k, { n: v.n + Number(f.n), compraron: v.compraron + Number(f.compraron) });
    }
    const orden = lista ? lista.map((o) => o.id) : [...acc.keys()];
    return [...acc.entries()]
      .sort((a, b) => (orden.indexOf(a[0]) + 1 || 99) - (orden.indexOf(b[0]) + 1 || 99))
      .map(([k, v]) => ({ k, label: lista ? texto(lista, k) : (k || "(sin dato)"), ...v }));
  };

  const tabla = (titulo, items, colores) => `<h2>${titulo}</h2><table>${items.map((i) => {
    const pct = total ? Math.round((i.n / total) * 100) : 0;
    const punto = colores && COLOR[i.k] ? `<span class="pt" style="background:${COLOR[i.k]}"></span>` : "";
    return `<tr><td>${punto}${i.label}</td><td class="n">${i.n}</td>
      <td class="b"><div style="width:${pct}%"></div></td><td class="p">${pct}%</td>
      <td class="c">${i.compraron || ""}</td></tr>`;
  }).join("")}</table>`;

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("X-Robots-Tag", "noindex");
  return res.status(200).send(`<!doctype html><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Calificación antes de la llamada · últimos ${dias} días</title>
<style>
 body{font-family:'Space Grotesk',-apple-system,sans-serif;background:#131013;color:#f5f0f2;
   max-width:680px;margin:40px auto;padding:0 18px}
 h1{font-size:22px;margin-bottom:4px} h2{font-size:15px;margin:30px 0 8px;color:#e3d7dc}
 .sub{color:#9d8e95;font-size:13px;margin-bottom:10px}
 table{width:100%;border-collapse:collapse;font-size:14px}
 td{padding:9px 8px;border-bottom:1px solid #2a2226}
 .n{text-align:right;font-weight:700;width:46px}
 .b{width:32%}.b div{height:10px;background:#cc5a50;border-radius:99px;min-width:2px}
 .p{color:#9d8e95;width:42px;text-align:right}
 .c{color:#3f9e6a;width:34px;text-align:right;font-weight:700}
 .pt{display:inline-block;width:9px;height:9px;border-radius:99px;margin-right:7px}
 .emb{color:#9d8e95;font-size:13px;margin:14px 0 0;line-height:1.7}
</style>
<h1>Calificación antes de la llamada</h1>
<div class="sub">Últimos ${dias} días · una fila por persona (la última respuesta de cada mail) ·
 la columna verde de la derecha es cuántos de ese grupo compraron. Cambiá el período con ?dias=7</div>
<p class="emb">Abrieron /15min: <b>${n.click_15min_1a1 || 0}</b> ·
 vieron las preguntas: <b>${n.califica_vista || 0}</b> ·
 las contestaron: <b>${n.califica_enviado || 0}</b>
 ${n.califica_vista ? `(${Math.round(((n.califica_enviado || 0) / n.califica_vista) * 100)}%)` : ""}</p>
${total ? [
  tabla("Semáforo", por("semaforo"), true),
  tabla("Por dónde me encontraste", por("canal", CANAL)),
  tabla("Cuándo querés que cambie", por("cuando", CUANDO)),
  tabla("Está en posición de invertir", por("invertir", INVERTIR)),
].join("") : '<p class="emb">Todavía no contestó nadie.</p>'}`);
}
