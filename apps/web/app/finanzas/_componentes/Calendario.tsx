"use client";

import { useState } from "react";
import { delMes, ordenarMovimientos, resumirMovimientos } from "@/lib/finanzas/calculos";
import { formatearBs, formatearBsCorto } from "@/lib/finanzas/dinero";
import { DIAS_CORTOS, diaSemana, diasDelMes, fechaLarga, hoyISO, nombreMes } from "@/lib/finanzas/fechas";
import type { Movimiento } from "@/lib/finanzas/modelo";
import { useFinanzas } from "@/lib/finanzas/store";
import { ListaMovimientos } from "./Lista";
import { Modal, useUI } from "./ui";

export function Calendario({ mes }: { mes: string }) {
  const { datos } = useFinanzas();
  const { abrirMovimiento, movimientoAbierto } = useUI();
  const [dia, setDia] = useState<string | null>(null);

  const movs = delMes(datos.movimientos, mes);
  const porDia = new Map<string, Movimiento[]>();
  for (const m of movs) porDia.set(m.fecha, [...(porDia.get(m.fecha) ?? []), m]);

  const total = diasDelMes(mes);
  const inicio = diaSemana(`${mes}-01`);
  const hoy = hoyISO();
  const celdas: (string | null)[] = [
    ...Array.from({ length: inicio }, () => null),
    ...Array.from({ length: total }, (_, i) => `${mes}-${String(i + 1).padStart(2, "0")}`),
  ];
  while (celdas.length % 7 !== 0) celdas.push(null);
  const r = resumirMovimientos(movs);

  const movsDia = dia ? ordenarMovimientos(porDia.get(dia) ?? []) : [];
  const rDia = resumirMovimientos(movsDia);

  return (
    <div className="f-seccion">
      <div className="f-leyenda">
        <span>
          <i className="f-ind f-ind-ingreso" /> Ingresos <strong>{formatearBs(r.ingresos)}</strong>
        </span>
        <span>
          <i className="f-ind f-ind-gasto" /> Gastos <strong>{formatearBs(r.gastos)}</strong>
        </span>
        <span>
          <i className="f-ind f-ind-ahorro" /> Ahorro <strong>{formatearBs(r.ahorroNeto)}</strong>
        </span>
        <span>
          <i className="f-ind f-ind-pendiente" /> Pendiente
        </span>
      </div>

      <div className="f-calendario" role="grid" aria-label={`Calendario de ${nombreMes(mes)}`}>
        {DIAS_CORTOS.map((d) => (
          <div key={d} className="f-cal-cab" role="columnheader">
            {d}
          </div>
        ))}
        {celdas.map((f, i) => {
          if (!f) return <div key={`v${i}`} className="f-cal-dia vacio" aria-hidden />;
          const lista = porDia.get(f) ?? [];
          const rd = resumirMovimientos(lista);
          const pendiente = rd.cantidadPendientes > 0;
          return (
            <button
              key={f}
              type="button"
              role="gridcell"
              className={`f-cal-dia${f === hoy ? " hoy" : ""}${lista.length ? " con" : ""}`}
              onClick={() => setDia(f)}
              aria-label={`${fechaLarga(f)}: ${lista.length} movimientos`}
            >
              <span className="f-cal-num">{Number(f.slice(8))}</span>
              {lista.length > 0 && (
                <>
                  <span className="f-cal-puntos" aria-hidden>
                    {rd.ingresos > 0 && <i className="f-ind f-ind-ingreso" />}
                    {rd.gastos > 0 && <i className="f-ind f-ind-gasto" />}
                    {rd.aportes + rd.retiros > 0 && <i className="f-ind f-ind-ahorro" />}
                    {pendiente && <i className="f-ind f-ind-pendiente" />}
                  </span>
                  <span className="f-cal-montos">
                    {rd.ingresos > 0 && <span className="f-monto-ingreso">+{formatearBsCorto(rd.ingresos)}</span>}
                    {rd.gastos > 0 && <span className="f-monto-gasto">−{formatearBsCorto(rd.gastos)}</span>}
                    {rd.aportes > 0 && <span className="f-monto-ahorro">◆{formatearBsCorto(rd.aportes)}</span>}
                  </span>
                  <span className="f-cal-nombres">
                    {lista.slice(0, 2).map((m) => (
                      <span key={m.id}>{m.nombre}</span>
                    ))}
                    {lista.length > 2 && <span>+{lista.length - 2} más</span>}
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>
      {movs.length === 0 && (
        <p className="f-muted f-centro">
          No hay movimientos en {nombreMes(mes)}. Toca cualquier día para registrar uno.
        </p>
      )}

      {dia && !movimientoAbierto && (
        <Modal titulo={fechaLarga(dia)} onCerrar={() => setDia(null)}>
          <div className="f-dia-resumen">
            <span className="f-monto-ingreso">+{formatearBs(rDia.ingresos)}</span>
            <span className="f-monto-gasto">−{formatearBs(rDia.gastos)}</span>
            {rDia.ahorroNeto !== 0 && <span className="f-monto-ahorro">◆ {formatearBs(rDia.ahorroNeto)}</span>}
          </div>
          {movsDia.length === 0 ? (
            <p className="f-muted">Sin movimientos este día.</p>
          ) : (
            <ListaMovimientos movimientos={movsDia} />
          )}
          <div className="f-acciones f-acciones-dia">
            <button className="f-btn f-btn-ingreso" onClick={() => abrirMovimiento({ tipo: "ingreso", fecha: dia })}>
              + Ingreso
            </button>
            <button className="f-btn f-btn-gasto" onClick={() => abrirMovimiento({ tipo: "gasto", fecha: dia })}>
              + Gasto
            </button>
            <button className="f-btn f-btn-ahorro" onClick={() => abrirMovimiento({ tipo: "ahorro", fecha: dia })}>
              + Ahorro
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
