"use client";

import { useState } from "react";
import { delMes, ordenarMovimientos, porCategoria } from "@/lib/finanzas/calculos";
import { formatearBs, porcentaje } from "@/lib/finanzas/dinero";
import { nombreMes } from "@/lib/finanzas/fechas";
import { useFinanzas } from "@/lib/finanzas/store";
import { ListaMovimientos } from "./Lista";
import { Punto, Vacio, useUI } from "./ui";

/** Vista de INGRESOS o GASTOS del mes seleccionado. Lee de la misma lista de movimientos. */
export function VistaTipo({
  tipo,
  mes,
  irA,
}: {
  tipo: "ingreso" | "gasto";
  mes: string;
  irA: (s: string) => void;
}) {
  const { datos } = useFinanzas();
  const { abrirMovimiento } = useUI();
  const [cat, setCat] = useState<string | null | undefined>(undefined); // undefined = todas
  const [estado, setEstado] = useState<"todos" | "pagado" | "pendiente">("todos");

  const movsTipo = delMes(datos.movimientos, mes).filter((m) => m.tipo === tipo);
  const totales = porCategoria(movsTipo, datos.categorias, tipo);
  const total = movsTipo.reduce((s, m) => s + m.montoCent, 0);
  const pendientes = movsTipo.filter((m) => m.estado === "pendiente");
  const visibles = ordenarMovimientos(
    movsTipo.filter(
      (m) =>
        (cat === undefined ||
          (cat === null
            ? !m.categoriaId || !datos.categorias.some((c) => c.id === m.categoriaId)
            : m.categoriaId === cat)) &&
        (tipo !== "gasto" || estado === "todos" || m.estado === estado),
    ),
  );
  const palabra = tipo === "ingreso" ? "ingresos" : "gastos";

  return (
    <div className="f-seccion">
      <div className="f-cabecera-vista">
        <div>
          <p className="f-sobretitulo">{nombreMes(mes)}</p>
          <h2 className={`f-total-grande f-monto-${tipo}`}>{formatearBs(total)}</h2>
          <p className="f-muted">
            {movsTipo.length} {movsTipo.length === 1 ? (tipo === "ingreso" ? "ingreso" : "gasto") : palabra}
            {tipo === "gasto" && pendientes.length > 0 && (
              <>
                {" "}
                · {formatearBs(pendientes.reduce((s, m) => s + m.montoCent, 0))} pendiente
              </>
            )}
          </p>
        </div>
        <div className="f-fila-botones">
          <button className="f-btn" onClick={() => irA("ajustes")}>
            Categorías
          </button>
          <button
            className="f-btn f-btn-primario"
            onClick={() => abrirMovimiento({ tipo, fecha: mesEsActualOFecha(mes) })}
          >
            + {tipo === "ingreso" ? "Registrar ingreso" : "Registrar gasto"}
          </button>
        </div>
      </div>

      {movsTipo.length === 0 ? (
        <Vacio
          icono={tipo === "ingreso" ? "↓" : "↑"}
          titulo={`Aún no registraste ${palabra} en ${nombreMes(mes)}`}
          texto={
            tipo === "ingreso"
              ? "Anota cada dinero que recibas: sueldo, trabajos, ventas… El monto puede cambiar cada mes."
              : "Anota cada gasto, pagado o pendiente. Aparecerá en el calendario, el balance y las estadísticas."
          }
          accion={
            <button
              className="f-btn f-btn-primario"
              onClick={() => abrirMovimiento({ tipo, fecha: mesEsActualOFecha(mes) })}
            >
              {tipo === "ingreso" ? "Registrar mi primer ingreso del mes" : "Registrar mi primer gasto del mes"}
            </button>
          }
        />
      ) : (
        <>
          <div className="f-chips" role="group" aria-label="Filtrar por categoría">
            <button className={`f-chip${cat === undefined ? " activo" : ""}`} onClick={() => setCat(undefined)}>
              Todas
            </button>
            {totales.map((t) => (
              <button
                key={t.categoriaId ?? "sin"}
                className={`f-chip${cat === t.categoriaId ? " activo" : ""}`}
                onClick={() => setCat(t.categoriaId)}
              >
                <Punto color={t.color} /> {t.nombre} · {formatearBs(t.total)}{" "}
                <small>{porcentaje(t.participacion)}</small>
              </button>
            ))}
          </div>
          {tipo === "gasto" && (
            <div className="f-segmento f-segmento-chico f-ancho-auto">
              {(["todos", "pagado", "pendiente"] as const).map((e) => (
                <button
                  key={e}
                  className={`f-seg${estado === e ? " activo" : ""}`}
                  aria-pressed={estado === e}
                  onClick={() => setEstado(e)}
                >
                  {e === "todos" ? "Todos" : e === "pagado" ? "Pagados" : "Pendientes"}
                </button>
              ))}
            </div>
          )}
          <section className="f-panel">
            {visibles.length === 0 ? (
              <p className="f-muted">Ningún registro con este filtro.</p>
            ) : (
              <ListaMovimientos movimientos={visibles} agruparPorFecha />
            )}
          </section>
        </>
      )}
    </div>
  );
}

/** Para registrar dentro del mes que se está viendo: hoy si es el mes actual, si no el día 1. */
export function mesEsActualOFecha(mes: string): string {
  const d = new Date();
  const hoy = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return hoy.startsWith(mes) ? hoy : `${mes}-01`;
}
