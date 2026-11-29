/*
 * FINANZAS · Gráficos ligeros (HTML + SVG, sin librerías)
 * Las etiquetas son HTML real para que se lean bien en móvil.
 * Cada marca lleva data-tip: app.js muestra el tooltip al pasar o enfocar.
 */
import { esc } from "./util.js";

/** Máximo «redondo» para el eje (1, 2, 2,5, 5 × 10^k). */
/** Máximo del eje = 4 pasos «redondos» (1, 2, 2,5, 5 × 10^k) para que cada guía sea legible. */
export function maximoEje(valor) {
  if (valor <= 0) return 100;
  const paso = valor / 4;
  const pot = 10 ** Math.floor(Math.log10(paso));
  for (const f of [1, 2, 2.5, 5, 10]) if (f * pot >= paso) return f * pot * 4;
  return 40 * pot;
}

function eje(max, fmtCorto) {
  return [1, 0.75, 0.5, 0.25, 0]
    .map((p) => `<span class="fz-eje-linea" style="bottom:${p * 100}%"><span>${esc(fmtCorto(max * p))}</span></span>`)
    .join("");
}

function leyenda(series) {
  return `<ul class="fz-leyenda" role="list">${series
    .map((s) => `<li><span class="fz-muestra ${s.clase}" aria-hidden="true"></span>${esc(s.nombre)}</li>`)
    .join("")}</ul>`;
}

/**
 * Columnas agrupadas por mes.
 * filas: [{ etiqueta, tip, valores: [número…] }]   series: [{ nombre, clase }]
 */
export function columnas(filas, series, { fmtCorto, titulo }) {
  const max = maximoEje(Math.max(0, ...filas.flatMap((f) => f.valores)));
  const cols = filas.map((f) => `
    <div class="fz-col" data-tip="${esc(f.tip)}" tabindex="0">
      <div class="fz-col-barras">${f.valores
        .map((v, i) => `<span class="fz-barra ${series[i].clase}" style="height:${((Math.max(v, 0) / max) * 100).toFixed(2)}%"></span>`)
        .join("")}</div>
      <span class="fz-col-et">${esc(f.etiqueta)}</span>
    </div>`).join("");
  return `
    <figure class="fz-grafico" aria-label="${esc(titulo)}">
      ${leyenda(series)}
      <div class="fz-graf-cuerpo">
        <div class="fz-eje" aria-hidden="true">${eje(max, fmtCorto)}</div>
        <div class="fz-cols" style="--n:${filas.length}">${cols}</div>
      </div>
    </figure>`;
}

/** Líneas de evolución (una escala, sin doble eje). */
export function lineas(filas, series, { fmtCorto, titulo }) {
  const n = filas.length;
  const max = maximoEje(Math.max(0, ...filas.flatMap((f) => f.valores)));
  const x = (i) => (n === 1 ? 50 : (i / (n - 1)) * 100);
  const y = (v) => 100 - (Math.max(v, 0) / max) * 100;
  const trazos = series.map((s, k) => {
    const pts = filas.map((f, i) => x(i).toFixed(2) + "," + y(f.valores[k]).toFixed(2)).join(" ");
    return `<polyline class="fz-linea ${s.clase}" points="${pts}" vector-effect="non-scaling-stroke" />`;
  }).join("");
  const puntos = series.map((s, k) => filas.map((f, i) =>
    `<span class="fz-punto ${s.clase}" style="left:${x(i)}%;top:${y(f.valores[k])}%"></span>`).join("")).join("");
  const zonas = filas.map((f, i) =>
    `<div class="fz-zona" style="left:${n === 1 ? 0 : x(i) - 50 / (n - 1)}%;width:${n === 1 ? 100 : 100 / (n - 1)}%" data-tip="${esc(f.tip)}" tabindex="0"></div>`).join("");
  const etiquetas = filas.map((f, i) => {
    const salto = Math.ceil(n / 7);
    return i % salto === 0 || i === n - 1 ? `<span style="left:${x(i)}%">${esc(f.etiqueta)}</span>` : "";
  }).join("");
  return `
    <figure class="fz-grafico" aria-label="${esc(titulo)}">
      ${leyenda(series)}
      <div class="fz-graf-cuerpo">
        <div class="fz-eje" aria-hidden="true">${eje(max, fmtCorto)}</div>
        <div class="fz-lienzo">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${trazos}</svg>
          ${puntos}${zonas}
        </div>
      </div>
      <div class="fz-lienzo-et" aria-hidden="true">${etiquetas}</div>
    </figure>`;
}

/** Barras horizontales (magnitud, un solo tono). filas: [{ etiqueta, valor, texto }] */
export function barrasH(filas, { titulo }) {
  const max = Math.max(1, ...filas.map((f) => f.valor));
  return `
    <ul class="fz-barrash" role="list" aria-label="${esc(titulo)}">${filas.map((f) => `
      <li data-tip="${esc(f.etiqueta + " · " + f.texto + (f.extra ? " · " + f.extra : ""))}">
        <span class="fz-barrash-et">${esc(f.etiqueta)}</span>
        <span class="fz-barrash-valor">${esc(f.texto)}${f.extra ? `<small>${esc(f.extra)}</small>` : ""}</span>
        <span class="fz-barrash-pista" aria-hidden="true"><span style="width:${((f.valor / max) * 100).toFixed(2)}%"></span></span>
      </li>`).join("")}
    </ul>`;
}
