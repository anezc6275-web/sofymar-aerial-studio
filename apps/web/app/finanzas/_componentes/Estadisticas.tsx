"use client";

import { useState } from "react";
import {
  extremosDatos,
  movimientosEnRango,
  porCategoria,
  resumenMes,
  serieMensual,
  delMes,
  variacion,
} from "@/lib/finanzas/calculos";
import { formatearBs, porcentaje } from "@/lib/finanzas/dinero";
import { nombreMes, partesMes, crearMes, sumarMeses } from "@/lib/finanzas/fechas";
import { useFinanzas } from "@/lib/finanzas/store";
import { GraficoBarras, GraficoLinea, Leyenda, SERIE } from "./Graficos";
import { BarraProgreso, Punto, Vacio } from "./ui";

type Periodo = "6" | "12" | "anio" | "todo" | "personalizado";

export function Estadisticas({ mes }: { mes: string }) {
  const { datos } = useFinanzas();
  const [periodo, setPeriodo] = useState<Periodo>("6");
  const [desdeP, setDesdeP] = useState(sumarMeses(mes, -5));
  const [hastaP, setHastaP] = useState(mes);
  const [tabla, setTabla] = useState(false);
  const [mesA, setMesA] = useState(sumarMeses(mes, -1));
  const [mesB, setMesB] = useState(mes);

  const ext = extremosDatos(datos.movimientos);
  if (!ext) {
    return (
      <Vacio
        icono="▥"
        titulo="Aún no hay estadísticas"
        texto="Los gráficos se construyen solo con tus movimientos reales. Registra ingresos y gastos para verlos aquí."
      />
    );
  }

  let desde: string, hasta: string;
  switch (periodo) {
    case "6":
      [desde, hasta] = [sumarMeses(mes, -5), mes];
      break;
    case "12":
      [desde, hasta] = [sumarMeses(mes, -11), mes];
      break;
    case "anio":
      [desde, hasta] = [crearMes(partesMes(mes).anio, 1), crearMes(partesMes(mes).anio, 12)];
      break;
    case "todo":
      [desde, hasta] = [ext.primero < mes ? ext.primero : mes, ext.ultimo > mes ? ext.ultimo : mes];
      break;
    default:
      [desde, hasta] = desdeP <= hastaP ? [desdeP, hastaP] : [hastaP, desdeP];
  }

  const serie = serieMensual(datos, desde, hasta);
  const meses = serie.map((s) => s.mes);
  const movsRango = movimientosEnRango(datos.movimientos, desde, hasta);
  const cats = porCategoria(movsRango, datos.categorias, "gasto");
  const totalI = serie.reduce((s, x) => s + x.ingresos, 0);
  const totalG = serie.reduce((s, x) => s + x.gastos, 0);
  const totalA = serie.reduce((s, x) => s + x.ahorroNeto, 0);
  const conDatos = serie.filter((s) => s.cantidad > 0).length;

  return (
    <div className="f-seccion">
      <section className="f-panel f-periodo">
        <div className="f-segmento f-segmento-chico f-ancho-auto" role="group" aria-label="Período">
          {(
            [
              ["6", "6 meses"],
              ["12", "12 meses"],
              ["anio", `Año ${partesMes(mes).anio}`],
              ["todo", "Todo"],
              ["personalizado", "Personalizado"],
            ] as [Periodo, string][]
          ).map(([p, t]) => (
            <button key={p} className={`f-seg${periodo === p ? " activo" : ""}`} aria-pressed={periodo === p} onClick={() => setPeriodo(p)}>
              {t}
            </button>
          ))}
        </div>
        {periodo === "personalizado" && (
          <div className="f-fila2">
            <label className="f-campo">
              <span>Desde</span>
              <input type="month" value={desdeP} onChange={(e) => e.target.value && setDesdeP(e.target.value)} />
            </label>
            <label className="f-campo">
              <span>Hasta</span>
              <input type="month" value={hastaP} onChange={(e) => e.target.value && setHastaP(e.target.value)} />
            </label>
          </div>
        )}
        <p className="f-muted f-chico">
          {nombreMes(desde)} – {nombreMes(hasta)} · {conDatos} de {meses.length} meses con registros
        </p>
      </section>

      {movsRango.length === 0 ? (
        <Vacio icono="▥" titulo="Sin movimientos en este período" texto="Elige otro período o registra movimientos." />
      ) : (
        <>
          <div className="f-tarjetas f-tarjetas-3">
            <div className="f-tarjeta f-tarjeta-ingreso">
              <span className="f-tarjeta-titulo">Ingresos del período</span>
              <strong className="f-tarjeta-valor">{formatearBs(totalI)}</strong>
              <small>Promedio: {formatearBs(Math.round(totalI / meses.length))} / mes</small>
            </div>
            <div className="f-tarjeta f-tarjeta-gasto">
              <span className="f-tarjeta-titulo">Gastos del período</span>
              <strong className="f-tarjeta-valor">{formatearBs(totalG)}</strong>
              <small>Promedio: {formatearBs(Math.round(totalG / meses.length))} / mes</small>
            </div>
            <div className="f-tarjeta f-tarjeta-ahorro">
              <span className="f-tarjeta-titulo">Ahorro del período</span>
              <strong className="f-tarjeta-valor">{formatearBs(totalA)}</strong>
              <small>Balance: {formatearBs(totalI - totalG, { signo: true })}</small>
            </div>
          </div>

          <section className="f-panel">
            <div className="f-fila">
              <h3>Ingresos y gastos por mes</h3>
              <button className="f-enlace" onClick={() => setTabla(!tabla)} aria-pressed={tabla}>
                {tabla ? "Ver gráfico" : "Ver como tabla"}
              </button>
            </div>
            {tabla ? (
              <div className="f-tabla-envoltura">
                <table className="f-tabla f-tabla-simple">
                  <thead>
                    <tr>
                      <th>Mes</th>
                      <th className="num">Ingresos</th>
                      <th className="num">Gastos</th>
                      <th className="num">Balance</th>
                      <th className="num">Ahorro</th>
                      <th className="num">Ahorro acumulado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {serie.map((s) => (
                      <tr key={s.mes}>
                        <td>{nombreMes(s.mes)}</td>
                        <td className="num">{formatearBs(s.ingresos)}</td>
                        <td className="num">{formatearBs(s.gastos)}</td>
                        <td className={`num${s.balance < 0 ? " f-negativo" : ""}`}>{formatearBs(s.balance)}</td>
                        <td className="num">{formatearBs(s.ahorroNeto)}</td>
                        <td className="num">{formatearBs(s.ahorroAcumulado)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <>
                <Leyenda
                  items={[
                    { color: SERIE.ingreso, etiqueta: "Ingresos" },
                    { color: SERIE.gasto, etiqueta: "Gastos" },
                  ]}
                />
                <GraficoBarras
                  titulo="Ingresos y gastos por mes"
                  meses={meses}
                  series={[
                    { clave: "i", etiqueta: "Ingresos", color: SERIE.ingreso, valores: serie.map((s) => s.ingresos) },
                    { clave: "g", etiqueta: "Gastos", color: SERIE.gasto, valores: serie.map((s) => s.gastos) },
                  ]}
                />
              </>
            )}
          </section>

          {!tabla && (
            <div className="f-rejilla-2">
              <section className="f-panel">
                <h3>Balance mensual</h3>
                <p className="f-muted f-chico">Ingresos − gastos. Por debajo de cero: gastaste más de lo que ingresó.</p>
                <GraficoBarras
                  titulo="Balance mensual"
                  meses={meses}
                  colorNegativo={SERIE.gasto}
                  series={[{ clave: "b", etiqueta: "Balance", color: SERIE.ingreso, valores: serie.map((s) => s.balance) }]}
                />
              </section>
              <section className="f-panel">
                <h3>Evolución del ahorro</h3>
                <p className="f-muted f-chico">Total ahorrado al cierre de cada mes (incluye saldos iniciales).</p>
                <GraficoLinea
                  titulo="Evolución del ahorro"
                  meses={meses}
                  valores={serie.map((s) => s.ahorroAcumulado)}
                  color={SERIE.ahorro}
                  etiqueta="Ahorro acumulado"
                />
              </section>
            </div>
          )}

          <section className="f-panel">
            <h3>Gastos por categoría</h3>
            {cats.length === 0 ? (
              <p className="f-muted">Sin gastos en este período.</p>
            ) : (
              <ul className="f-cats f-cats-grandes">
                {cats.map((c) => (
                  <li key={c.categoriaId ?? "sin"}>
                    <div className="f-fila">
                      <span>
                        <Punto color={c.color} /> {c.nombre} <small className="f-muted">({c.cantidad})</small>
                      </span>
                      <span>
                        <strong>{formatearBs(c.total)}</strong> <small className="f-muted">{porcentaje(c.participacion, 1)}</small>
                      </span>
                    </div>
                    <BarraProgreso valor={c.participacion / (cats[0].participacion || 1)} color={c.color} etiqueta={c.nombre} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      <Comparacion mesA={mesA} mesB={mesB} setMesA={setMesA} setMesB={setMesB} />
    </div>
  );
}

function Comparacion({
  mesA,
  mesB,
  setMesA,
  setMesB,
}: {
  mesA: string;
  mesB: string;
  setMesA: (m: string) => void;
  setMesB: (m: string) => void;
}) {
  const { datos } = useFinanzas();
  const a = resumenMes(datos, mesA);
  const b = resumenMes(datos, mesB);
  const catsA = porCategoria(delMes(datos.movimientos, mesA), datos.categorias, "gasto");
  const catsB = porCategoria(delMes(datos.movimientos, mesB), datos.categorias, "gasto");
  const nombres = new Map<string, string>();
  for (const c of [...catsA, ...catsB]) nombres.set(c.categoriaId ?? "sin", c.nombre);
  const filas: [string, number, number, boolean][] = [
    ["Ingresos", a.ingresos, b.ingresos, true],
    ["Gastos", a.gastos, b.gastos, false],
    ["Ahorro", a.ahorroNeto, b.ahorroNeto, true],
    ["Balance", a.balance, b.balance, true],
    ["Me quedó", a.disponible, b.disponible, true],
  ];
  return (
    <section className="f-panel">
      <h3>Comparar meses</h3>
      <div className="f-fila2">
        <label className="f-campo">
          <span>Mes A</span>
          <input type="month" value={mesA} onChange={(e) => e.target.value && setMesA(e.target.value)} />
        </label>
        <label className="f-campo">
          <span>Mes B</span>
          <input type="month" value={mesB} onChange={(e) => e.target.value && setMesB(e.target.value)} />
        </label>
      </div>
      {a.cantidad === 0 && b.cantidad === 0 ? (
        <p className="f-muted">Ninguno de los dos meses tiene registros.</p>
      ) : (
        <div className="f-tabla-envoltura">
          <table className="f-tabla f-tabla-simple">
            <thead>
              <tr>
                <th>Concepto</th>
                <th className="num">{nombreMes(mesA)}</th>
                <th className="num">{nombreMes(mesB)}</th>
                <th className="num">Diferencia</th>
              </tr>
            </thead>
            <tbody>
              {filas.map(([n, va, vb, masBueno]) => {
                const v = variacion(vb, va);
                const bueno = v.diferencia === 0 ? "" : v.diferencia > 0 === masBueno ? "bueno" : "malo";
                return (
                  <tr key={n}>
                    <td>{n}</td>
                    <td className="num">{formatearBs(va)}</td>
                    <td className="num">{formatearBs(vb)}</td>
                    <td className={`num f-delta ${bueno}`}>
                      {formatearBs(v.diferencia, { signo: true })}
                      {v.relativa !== null && <small> ({porcentaje(v.relativa)})</small>}
                    </td>
                  </tr>
                );
              })}
              {[...nombres.entries()].map(([id, n]) => {
                const va = catsA.find((c) => (c.categoriaId ?? "sin") === id)?.total ?? 0;
                const vb = catsB.find((c) => (c.categoriaId ?? "sin") === id)?.total ?? 0;
                const dif = vb - va;
                return (
                  <tr key={id} className="f-fila-sub">
                    <td>↳ {n}</td>
                    <td className="num">{formatearBs(va)}</td>
                    <td className="num">{formatearBs(vb)}</td>
                    <td className={`num f-delta ${dif === 0 ? "" : dif > 0 ? "malo" : "bueno"}`}>
                      {formatearBs(dif, { signo: true })}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
