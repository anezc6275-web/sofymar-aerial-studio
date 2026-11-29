"use client";

import { eliminarMovimiento, guardarMovimiento } from "@/lib/finanzas/acciones";
import { formatearBs } from "@/lib/finanzas/dinero";
import { fechaCorta } from "@/lib/finanzas/fechas";
import type { DatosFinanzas, Movimiento } from "@/lib/finanzas/modelo";
import { useFinanzas } from "@/lib/finanzas/store";
import { ETIQUETA_TIPO } from "./FormMovimiento";
import { Punto, useUI } from "./ui";

export function etiquetaCategoria(d: DatosFinanzas, m: Movimiento): { nombre: string; color: string } {
  if (m.tipo === "ahorro") {
    const o = d.objetivos.find((x) => x.id === m.objetivoId);
    return { nombre: o ? o.nombre : "Ahorro general", color: o?.color ?? "#C9A66B" };
  }
  const c = d.categorias.find((x) => x.id === m.categoriaId);
  return { nombre: c?.nombre ?? "Sin categoría", color: c?.color ?? "#9A9A8E" };
}

/** Signo con el que el movimiento afecta al dinero disponible. */
export function montoConSigno(m: Movimiento): number {
  if (m.tipo === "ingreso") return m.montoCent;
  if (m.tipo === "ahorro" && m.sentido === "retiro") return m.montoCent;
  return -m.montoCent;
}

export function FilaMovimiento({ m, mostrarFecha = true }: { m: Movimiento; mostrarFecha?: boolean }) {
  const { datos, actualizar, notificar } = useFinanzas();
  const { abrirMovimiento, confirmar } = useUI();
  const cat = etiquetaCategoria(datos, m);
  const pendiente = m.tipo === "gasto" && m.estado === "pendiente";
  return (
    <li className={`f-mov f-mov-${m.tipo}${pendiente ? " pendiente" : ""}`}>
      <button
        type="button"
        className="f-mov-principal"
        onClick={() => abrirMovimiento({ movimiento: m })}
        aria-label={`Editar ${m.nombre}`}
      >
        <span className={`f-mov-icono f-icono-${m.tipo}`} aria-hidden>
          {m.tipo === "ingreso" ? "↓" : m.tipo === "gasto" ? "↑" : m.sentido === "retiro" ? "↩" : "◆"}
        </span>
        <span className="f-mov-texto">
          <strong>{m.nombre}</strong>
          <small>
            <Punto color={cat.color} /> {cat.nombre}
            {mostrarFecha && <> · {fechaCorta(m.fecha)}</>}
            {m.metodo && <> · {m.metodo}</>}
          </small>
        </span>
        <span className="f-mov-monto">
          <strong className={`f-monto-${m.tipo}`}>{formatearBs(montoConSigno(m), { signo: true })}</strong>
          <small>
            {pendiente ? (
              <span className="f-etq f-etq-pendiente">Pendiente</span>
            ) : m.tipo === "ahorro" ? (
              m.sentido === "retiro" ? "Retiro de ahorro" : "Aporte a ahorro"
            ) : (
              ETIQUETA_TIPO[m.tipo]
            )}
          </small>
        </span>
      </button>
      <div className="f-mov-acciones">
        {pendiente && (
          <button
            type="button"
            className="f-mini"
            onClick={() => {
              actualizar((d) => guardarMovimiento(d, { ...m, estado: "pagado", actualizado: Date.now() }));
              notificar(`${m.nombre} marcado como pagado`);
            }}
          >
            Marcar pagado
          </button>
        )}
        <button
          type="button"
          className="f-mini f-mini-peligro"
          aria-label={`Eliminar ${m.nombre}`}
          onClick={() =>
            confirmar({
              titulo: "¿Eliminar este movimiento?",
              texto: `${m.nombre} · ${formatearBs(m.montoCent)}`,
              confirmar: "Eliminar",
              peligro: true,
              accion: () => actualizar((d) => eliminarMovimiento(d, m.id), "Movimiento eliminado"),
            })
          }
        >
          Eliminar
        </button>
      </div>
    </li>
  );
}

export function ListaMovimientos({
  movimientos,
  agruparPorFecha,
}: {
  movimientos: Movimiento[];
  agruparPorFecha?: boolean;
}) {
  if (!agruparPorFecha) {
    return (
      <ul className="f-lista">
        {movimientos.map((m) => (
          <FilaMovimiento key={m.id} m={m} />
        ))}
      </ul>
    );
  }
  const grupos = new Map<string, Movimiento[]>();
  for (const m of movimientos) grupos.set(m.fecha, [...(grupos.get(m.fecha) ?? []), m]);
  return (
    <div className="f-grupos">
      {[...grupos.entries()].map(([fecha, movs]) => (
        <section key={fecha}>
          <h4 className="f-grupo-fecha">{fechaCorta(fecha)}</h4>
          <ul className="f-lista">
            {movs.map((m) => (
              <FilaMovimiento key={m.id} m={m} mostrarFecha={false} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
