"use client";

import { useEffect, useRef, useState } from "react";
import { formatearBs, formatearBsCorto } from "@/lib/finanzas/dinero";
import { nombreMes, nombreMesCorto } from "@/lib/finanzas/fechas";

/**
 * Gráficos SVG sin dependencias. Colores de series validados (CVD) para
 * ingresos / gastos / ahorro; ver variables --f-serie-* en finanzas.css.
 */

export const SERIE = {
  ingreso: "var(--f-serie-ingreso)",
  gasto: "var(--f-serie-gasto)",
  ahorro: "var(--f-serie-ahorro)",
};

function useAncho<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [ancho, setAncho] = useState(600);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setAncho(Math.max(260, Math.floor(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, ancho };
}

/** Escala "bonita" para el eje Y. */
function escala(min: number, max: number) {
  const lo = Math.min(0, min);
  const hi = Math.max(0, max);
  const rango = hi - lo || 100;
  const paso0 = rango / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(paso0)));
  const paso = [1, 2, 2.5, 5, 10].map((f) => f * mag).find((p) => p >= paso0) ?? paso0;
  const ini = Math.floor(lo / paso) * paso;
  const fin = Math.ceil(hi / paso) * paso;
  const marcas: number[] = [];
  for (let v = ini; v <= fin + paso / 2; v += paso) marcas.push(Math.round(v));
  return { ini, fin, marcas };
}

interface Tip {
  x: number;
  y: number;
  titulo: string;
  filas: { color: string; etiqueta: string; valor: string }[];
}

function Tooltip({ tip }: { tip: Tip | null }) {
  if (!tip) return null;
  return (
    <div className="f-tip" style={{ left: tip.x, top: tip.y }} role="status">
      <strong>{tip.titulo}</strong>
      {tip.filas.map((f) => (
        <span key={f.etiqueta}>
          <i style={{ background: f.color }} /> {f.etiqueta} <b>{f.valor}</b>
        </span>
      ))}
    </div>
  );
}

export function Leyenda({ items }: { items: { color: string; etiqueta: string }[] }) {
  return (
    <div className="f-leyenda-graf">
      {items.map((i) => (
        <span key={i.etiqueta}>
          <i style={{ background: i.color }} /> {i.etiqueta}
        </span>
      ))}
    </div>
  );
}

const M = { arriba: 12, abajo: 28, izq: 54, der: 22 };
const ALTO = 240;

interface Serie {
  clave: string;
  etiqueta: string;
  color: string;
  valores: number[];
}

/**
 * Barras agrupadas por mes (p. ej. ingresos vs gastos), o barras divergentes
 * si hay una sola serie con valores negativos (balance).
 */
export function GraficoBarras({
  meses,
  series,
  colorNegativo,
  titulo,
}: {
  meses: string[];
  series: Serie[];
  colorNegativo?: string;
  titulo: string;
}) {
  const { ref, ancho } = useAncho<HTMLDivElement>();
  const [tip, setTip] = useState<Tip | null>(null);
  const todos = series.flatMap((s) => s.valores);
  const { ini, fin, marcas } = escala(Math.min(...todos), Math.max(...todos));
  const w = ancho - M.izq - M.der;
  const h = ALTO - M.arriba - M.abajo;
  const y = (v: number) => M.arriba + h - ((v - ini) / (fin - ini || 1)) * h;
  const grupo = w / meses.length;
  const hueco = 2;
  const anchoBarra = Math.max(3, Math.min(28, (grupo * 0.7 - hueco * (series.length - 1)) / series.length));
  const cada = Math.ceil(meses.length / Math.max(1, Math.floor(w / 56)));

  return (
    <div className="f-grafico" ref={ref} onMouseLeave={() => setTip(null)}>
      <svg width={ancho} height={ALTO} role="img" aria-label={titulo}>
        {marcas.map((v) => (
          <g key={v}>
            <line x1={M.izq} x2={ancho - M.der} y1={y(v)} y2={y(v)} className={v === 0 ? "f-eje-cero" : "f-rejilla"} />
            <text x={M.izq - 6} y={y(v)} className="f-eje-texto" textAnchor="end" dominantBaseline="middle">
              {formatearBsCorto(v)}
            </text>
          </g>
        ))}
        {meses.map((mes, i) => {
          const x0 = M.izq + i * grupo + (grupo - (anchoBarra * series.length + hueco * (series.length - 1))) / 2;
          return (
            <g key={mes}>
              {series.map((s, j) => {
                const v = s.valores[i];
                const top = Math.min(y(v), y(0));
                const alto = Math.abs(y(v) - y(0));
                const color = v < 0 && colorNegativo ? colorNegativo : s.color;
                const r = Math.min(4, anchoBarra / 2, alto);
                const x = x0 + j * (anchoBarra + hueco);
                // Extremo redondeado lejos de la línea base, base recta.
                const d =
                  alto <= 0
                    ? ""
                    : v >= 0
                      ? `M${x},${top + alto} V${top + r} Q${x},${top} ${x + r},${top} H${x + anchoBarra - r} Q${x + anchoBarra},${top} ${x + anchoBarra},${top + r} V${top + alto} Z`
                      : `M${x},${top} V${top + alto - r} Q${x},${top + alto} ${x + r},${top + alto} H${x + anchoBarra - r} Q${x + anchoBarra},${top + alto} ${x + anchoBarra},${top + alto - r} V${top} Z`;
                return d ? <path key={s.clave} d={d} fill={color} /> : null;
              })}
              {i % cada === 0 && (
                <text x={M.izq + i * grupo + grupo / 2} y={ALTO - 8} className="f-eje-texto" textAnchor="middle">
                  {nombreMesCorto(mes)}
                </text>
              )}
              <rect
                x={M.izq + i * grupo}
                y={M.arriba}
                width={grupo}
                height={h}
                fill="transparent"
                onMouseEnter={() =>
                  setTip({
                    x: Math.min(M.izq + i * grupo + grupo / 2, ancho - 120),
                    y: 8,
                    titulo: nombreMes(mes),
                    filas: series.map((s) => ({
                      color: s.valores[i] < 0 && colorNegativo ? colorNegativo : s.color,
                      etiqueta: s.etiqueta,
                      valor: formatearBs(s.valores[i]),
                    })),
                  })
                }
              />
            </g>
          );
        })}
      </svg>
      <Tooltip tip={tip} />
    </div>
  );
}

/** Línea con marcadores y cruz de guía (evolución del ahorro). */
export function GraficoLinea({
  meses,
  valores,
  color,
  etiqueta,
  titulo,
}: {
  meses: string[];
  valores: number[];
  color: string;
  etiqueta: string;
  titulo: string;
}) {
  const { ref, ancho } = useAncho<HTMLDivElement>();
  const [activo, setActivo] = useState<number | null>(null);
  const { ini, fin, marcas } = escala(Math.min(...valores), Math.max(...valores));
  const w = ancho - M.izq - M.der;
  const h = ALTO - M.arriba - M.abajo;
  const paso = meses.length > 1 ? w / (meses.length - 1) : 0;
  const x = (i: number) => (meses.length > 1 ? M.izq + i * paso : M.izq + w / 2);
  const y = (v: number) => M.arriba + h - ((v - ini) / (fin - ini || 1)) * h;
  const d = valores.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join(" ");
  const cada = Math.ceil(meses.length / Math.max(1, Math.floor(w / 56)));

  function mover(e: React.MouseEvent<SVGRectElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const i = meses.length > 1 ? Math.round(px / paso) : 0;
    setActivo(Math.max(0, Math.min(meses.length - 1, i)));
  }

  return (
    <div className="f-grafico" ref={ref}>
      <svg width={ancho} height={ALTO} role="img" aria-label={titulo}>
        {marcas.map((v) => (
          <g key={v}>
            <line x1={M.izq} x2={ancho - M.der} y1={y(v)} y2={y(v)} className={v === 0 ? "f-eje-cero" : "f-rejilla"} />
            <text x={M.izq - 6} y={y(v)} className="f-eje-texto" textAnchor="end" dominantBaseline="middle">
              {formatearBsCorto(v)}
            </text>
          </g>
        ))}
        {meses.map((m, i) =>
          i % cada === 0 ? (
            <text key={m} x={x(i)} y={ALTO - 8} className="f-eje-texto" textAnchor="middle">
              {nombreMesCorto(m)}
            </text>
          ) : null,
        )}
        <path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
        {activo !== null && (
          <line x1={x(activo)} x2={x(activo)} y1={M.arriba} y2={M.arriba + h} className="f-guia" />
        )}
        {valores.map((v, i) => (
          <circle
            key={meses[i]}
            cx={x(i)}
            cy={y(v)}
            r={activo === i ? 5 : 4}
            fill={color}
            stroke="var(--f-superficie)"
            strokeWidth={2}
          />
        ))}
        <rect
          x={M.izq - (paso / 2 || 10)}
          y={M.arriba}
          width={w + (paso || 20)}
          height={h}
          fill="transparent"
          onMouseMove={mover}
          onClick={mover}
          onMouseLeave={() => setActivo(null)}
        />
      </svg>
      {activo !== null && (
        <Tooltip
          tip={{
            x: Math.min(x(activo), ancho - 140),
            y: 8,
            titulo: nombreMes(meses[activo]),
            filas: [{ color, etiqueta, valor: formatearBs(valores[activo]) }],
          }}
        />
      )}
    </div>
  );
}
