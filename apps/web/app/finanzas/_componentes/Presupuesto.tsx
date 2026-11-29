"use client";

import { useState } from "react";
import { eliminarPresupuesto, guardarPresupuesto } from "@/lib/finanzas/acciones";
import { estadoPresupuesto } from "@/lib/finanzas/calculos";
import { centavosATexto, formatearBs, parsearMonto, porcentaje } from "@/lib/finanzas/dinero";
import { nombreMes } from "@/lib/finanzas/fechas";
import { LINEA_AHORRO, nuevoId, type LineaPresupuesto } from "@/lib/finanzas/modelo";
import { useFinanzas } from "@/lib/finanzas/store";
import { BarraProgreso, CampoMonto, Punto, Vacio, useUI } from "./ui";

interface LineaEdicion {
  id: string;
  categoriaId: string;
  monto: string;
}

export function Presupuesto({ mes }: { mes: string }) {
  const { datos, actualizar, notificar } = useFinanzas();
  const { confirmar } = useUI();
  const [edicion, setEdicion] = useState<LineaEdicion[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const est = estadoPresupuesto(datos, mes);
  const anterior = [...datos.presupuestos]
    .filter((p) => p.mes < mes && p.lineas.length > 0)
    .sort((a, b) => b.mes.localeCompare(a.mes))[0];
  const catsGasto = datos.categorias.filter((c) => c.tipo === "gasto");

  function empezar(desde?: typeof anterior) {
    setError(null);
    const actual = datos.presupuestos.find((p) => p.mes === mes);
    const fuente = desde ?? actual;
    setEdicion(
      fuente
        ? fuente.lineas.map((l) => ({ id: nuevoId(), categoriaId: l.categoriaId, monto: centavosATexto(l.limiteCent) }))
        : [{ id: nuevoId(), categoriaId: "", monto: "" }],
    );
  }

  function guardar() {
    if (!edicion) return;
    const usadas = new Set<string>();
    const lineas: LineaPresupuesto[] = [];
    for (const l of edicion) {
      if (!l.categoriaId && !l.monto.trim()) continue;
      if (!l.categoriaId) return setError("Elige una categoría en cada línea.");
      if (usadas.has(l.categoriaId)) return setError("Hay categorías repetidas.");
      const cent = parsearMonto(l.monto);
      if (cent === null) return setError("Revisa los montos: alguno no es válido.");
      usadas.add(l.categoriaId);
      lineas.push({ id: l.id, categoriaId: l.categoriaId, limiteCent: cent });
    }
    actualizar((d) => guardarPresupuesto(d, mes, lineas));
    notificar(`Presupuesto de ${nombreMes(mes)} guardado`);
    setEdicion(null);
  }

  if (edicion) {
    const opciones = [
      ...catsGasto.map((c) => ({ id: c.id, nombre: c.nombre })),
      { id: LINEA_AHORRO, nombre: "Ahorro (aportes del mes)" },
    ];
    return (
      <div className="f-seccion">
        <section className="f-panel">
          <h2>Presupuesto de {nombreMes(mes)}</h2>
          <p className="f-muted">
            Decide cuánto quieres destinar a cada categoría. Puedes dejar fuera las que no quieras controlar.
          </p>
          <ul className="f-lineas-edicion">
            {edicion.map((l, i) => (
              <li key={l.id}>
                <label className="f-campo">
                  <span>Categoría</span>
                  <select
                    value={l.categoriaId}
                    onChange={(e) =>
                      setEdicion(edicion.map((x, j) => (j === i ? { ...x, categoriaId: e.target.value } : x)))
                    }
                  >
                    <option value="">Elegir…</option>
                    {opciones.map((o) => (
                      <option
                        key={o.id}
                        value={o.id}
                        disabled={o.id !== l.categoriaId && edicion.some((x) => x.categoriaId === o.id)}
                      >
                        {o.nombre}
                      </option>
                    ))}
                  </select>
                </label>
                <CampoMonto
                  etiqueta="Límite"
                  valor={l.monto}
                  onCambio={(v) => setEdicion(edicion.map((x, j) => (j === i ? { ...x, monto: v } : x)))}
                />
                <button
                  type="button"
                  className="f-icono"
                  aria-label="Quitar línea"
                  onClick={() => setEdicion(edicion.filter((_, j) => j !== i))}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="f-btn"
            onClick={() => setEdicion([...edicion, { id: nuevoId(), categoriaId: "", monto: "" }])}
          >
            + Añadir categoría
          </button>
          {error && (
            <p className="f-error" role="alert">
              {error}
            </p>
          )}
          <div className="f-acciones">
            <button className="f-btn" onClick={() => setEdicion(null)}>
              Cancelar
            </button>
            <button className="f-btn f-btn-primario" onClick={guardar}>
              Guardar presupuesto
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (!est.existe) {
    return (
      <div className="f-seccion">
        <Vacio
          icono="◫"
          titulo={`Sin presupuesto para ${nombreMes(mes)}`}
          texto="El presupuesto es opcional. Si quieres, define tus propios límites por categoría y compáralos con lo que gastas."
          accion={
            <div className="f-fila-botones">
              <button className="f-btn f-btn-primario" onClick={() => empezar()}>
                Crear desde cero
              </button>
              {anterior && (
                <button className="f-btn" onClick={() => empezar(anterior)}>
                  Usar como base {nombreMes(anterior.mes)}
                </button>
              )}
            </div>
          }
        />
        {est.sinPresupuesto.length > 0 && <SinPresupuesto lista={est.sinPresupuesto} />}
      </div>
    );
  }

  const usadoTotal = est.presupuestado > 0 ? est.gastadoPresupuestado / est.presupuestado : null;

  return (
    <div className="f-seccion">
      <div className="f-cabecera-vista">
        <div>
          <p className="f-sobretitulo">Presupuesto · {nombreMes(mes)}</p>
          <h2 className="f-total-grande">
            {formatearBs(est.gastadoPresupuestado)}{" "}
            <small className="f-muted">de {formatearBs(est.presupuestado)}</small>
          </h2>
          <p className={est.restante < 0 ? "f-negativo" : "f-muted"}>
            {est.restante < 0
              ? `Te pasaste por ${formatearBs(-est.restante)}`
              : `Te quedan ${formatearBs(est.restante)} · ${porcentaje(usadoTotal)} usado`}
          </p>
        </div>
        <div className="f-fila-botones">
          <button
            className="f-btn f-btn-peligro-suave"
            onClick={() =>
              confirmar({
                titulo: `¿Eliminar el presupuesto de ${nombreMes(mes)}?`,
                texto: "Tus movimientos no se tocan; solo se borran los límites de este mes.",
                confirmar: "Eliminar presupuesto",
                peligro: true,
                accion: () => actualizar((d) => eliminarPresupuesto(d, mes), "Presupuesto eliminado"),
              })
            }
          >
            Eliminar
          </button>
          <button className="f-btn f-btn-primario" onClick={() => empezar()}>
            Editar presupuesto
          </button>
        </div>
      </div>

      {est.excedidas.length > 0 && (
        <div className="f-alerta" role="status">
          <span aria-hidden>!</span>
          <span>
            {est.excedidas.length === 1 ? "Una categoría superó" : `${est.excedidas.length} categorías superaron`} su
            límite: {est.excedidas.map((l) => `${l.nombre} (+${formatearBs(-l.restante)})`).join(", ")}.
          </span>
        </div>
      )}

      <div className="f-presupuesto-lineas">
        {est.lineas.map((l) => (
          <article key={l.lineaId} className={`f-panel f-linea${l.excedido ? " excedida" : ""}`}>
            <div className="f-fila">
              <h3>
                <Punto color={l.color} /> {l.nombre}
              </h3>
              <span className={`f-etq ${l.excedido ? "f-etq-alerta" : l.usado !== null && l.usado >= 0.85 ? "f-etq-pendiente" : ""}`}>
                {porcentaje(l.usado)}
              </span>
            </div>
            <BarraProgreso valor={l.usado} color={l.color} excedido={l.excedido} etiqueta={`Uso de ${l.nombre}`} />
            <dl className="f-mini-datos">
              <div>
                <dt>Límite</dt>
                <dd>{formatearBs(l.limite)}</dd>
              </div>
              <div>
                <dt>{l.categoriaId === LINEA_AHORRO ? "Ahorrado" : "Gastado"}</dt>
                <dd>{formatearBs(l.real)}</dd>
              </div>
              <div>
                <dt>{l.restante < 0 ? (l.categoriaId === LINEA_AHORRO ? "Extra" : "Excedido") : "Disponible"}</dt>
                <dd className={l.excedido ? "f-negativo" : ""}>{formatearBs(Math.abs(l.restante))}</dd>
              </div>
            </dl>
            {!l.existeCategoria && <small className="f-muted">Esta categoría ya no existe.</small>}
          </article>
        ))}
      </div>

      {est.sinPresupuesto.length > 0 && <SinPresupuesto lista={est.sinPresupuesto} />}
    </div>
  );
}

function SinPresupuesto({ lista }: { lista: ReturnType<typeof estadoPresupuesto>["sinPresupuesto"] }) {
  return (
    <section className="f-panel">
      <h3>Gastos fuera del presupuesto</h3>
      <ul className="f-cats">
        {lista.map((c) => (
          <li key={c.categoriaId ?? "sin"} className="f-fila">
            <span>
              <Punto color={c.color} /> {c.nombre}
            </span>
            <strong>{formatearBs(c.total)}</strong>
          </li>
        ))}
      </ul>
    </section>
  );
}
