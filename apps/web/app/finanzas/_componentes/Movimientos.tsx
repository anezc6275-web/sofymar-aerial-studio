"use client";

import { useMemo, useState } from "react";
import { eliminarMovimiento } from "@/lib/finanzas/acciones";
import { ordenarMovimientos, resumirMovimientos } from "@/lib/finanzas/calculos";
import { formatearBs } from "@/lib/finanzas/dinero";
import { MESES, fechaCorta } from "@/lib/finanzas/fechas";
import type { TipoMovimiento } from "@/lib/finanzas/modelo";
import { useFinanzas } from "@/lib/finanzas/store";
import { ETIQUETA_TIPO } from "./FormMovimiento";
import { etiquetaCategoria, montoConSigno } from "./Lista";
import { Punto, Vacio, useUI } from "./ui";

const PAGINA = 100;

export function Movimientos() {
  const { datos, actualizar } = useFinanzas();
  const { abrirMovimiento, confirmar } = useUI();
  const [q, setQ] = useState("");
  const [anio, setAnio] = useState("");
  const [mes, setMes] = useState("");
  const [cat, setCat] = useState("");
  const [tipo, setTipo] = useState<"" | TipoMovimiento>("");
  const [estado, setEstado] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [limite, setLimite] = useState(PAGINA);

  const anios = useMemo(
    () => [...new Set(datos.movimientos.map((m) => m.fecha.slice(0, 4)))].sort().reverse(),
    [datos.movimientos],
  );

  const filtrados = useMemo(() => {
    const texto = q.trim().toLowerCase();
    return ordenarMovimientos(
      datos.movimientos.filter((m) => {
        if (anio && !m.fecha.startsWith(anio)) return false;
        if (mes && m.fecha.slice(5, 7) !== mes) return false;
        if (tipo && m.tipo !== tipo) return false;
        if (estado === "pendiente" && !(m.tipo === "gasto" && m.estado === "pendiente")) return false;
        if (estado === "pagado" && m.tipo === "gasto" && m.estado === "pendiente") return false;
        if (desde && m.fecha < desde) return false;
        if (hasta && m.fecha > hasta) return false;
        if (cat) {
          if (cat === "__sin") {
            if (m.tipo === "ahorro" || datos.categorias.some((c) => c.id === m.categoriaId)) return false;
          } else if (cat.startsWith("obj:")) {
            const id = cat.slice(4);
            if (m.tipo !== "ahorro" || (m.objetivoId ?? "") !== id) return false;
          } else if (m.categoriaId !== cat) return false;
        }
        if (texto) {
          const etq = etiquetaCategoria(datos, m).nombre;
          const heno = `${m.nombre} ${m.notas} ${m.metodo} ${etq}`.toLowerCase();
          if (!heno.includes(texto)) return false;
        }
        return true;
      }),
    );
  }, [datos, q, anio, mes, cat, tipo, estado, desde, hasta]);

  const r = resumirMovimientos(filtrados);
  const hayFiltros = q || anio || mes || cat || tipo || estado || desde || hasta;

  function limpiar() {
    setQ("");
    setAnio("");
    setMes("");
    setCat("");
    setTipo("");
    setEstado("");
    setDesde("");
    setHasta("");
  }

  if (datos.movimientos.length === 0) {
    return (
      <Vacio
        icono="≡"
        titulo="Tu historial está vacío"
        texto="Cada ingreso, gasto o aporte que registres aparecerá aquí, con búsqueda y filtros."
        accion={
          <button className="f-btn f-btn-primario" onClick={() => abrirMovimiento()}>
            Registrar movimiento
          </button>
        }
      />
    );
  }

  return (
    <div className="f-seccion">
      <section className="f-panel f-filtros">
        <label className="f-campo f-buscar">
          <span>Buscar</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Nombre, nota, método o categoría"
          />
        </label>
        <label className="f-campo">
          <span>Año</span>
          <select value={anio} onChange={(e) => setAnio(e.target.value)}>
            <option value="">Todos</option>
            {anios.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </label>
        <label className="f-campo">
          <span>Mes</span>
          <select value={mes} onChange={(e) => setMes(e.target.value)}>
            <option value="">Todos</option>
            {MESES.map((n, i) => (
              <option key={n} value={String(i + 1).padStart(2, "0")}>
                {n.charAt(0).toUpperCase() + n.slice(1)}
              </option>
            ))}
          </select>
        </label>
        <label className="f-campo">
          <span>Tipo</span>
          <select value={tipo} onChange={(e) => setTipo(e.target.value as "" | TipoMovimiento)}>
            <option value="">Todos</option>
            <option value="ingreso">Ingresos</option>
            <option value="gasto">Gastos</option>
            <option value="ahorro">Ahorros</option>
          </select>
        </label>
        <label className="f-campo">
          <span>Categoría</span>
          <select value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="">Todas</option>
            <optgroup label="Ingresos">
              {datos.categorias
                .filter((c) => c.tipo === "ingreso")
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
            </optgroup>
            <optgroup label="Gastos">
              {datos.categorias
                .filter((c) => c.tipo === "gasto")
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
            </optgroup>
            <optgroup label="Ahorros">
              <option value="obj:">Ahorro general</option>
              {datos.objetivos.map((o) => (
                <option key={o.id} value={`obj:${o.id}`}>
                  {o.nombre}
                </option>
              ))}
            </optgroup>
            <option value="__sin">Sin categoría</option>
          </select>
        </label>
        <label className="f-campo">
          <span>Estado</span>
          <select value={estado} onChange={(e) => setEstado(e.target.value)}>
            <option value="">Todos</option>
            <option value="pagado">Pagado / realizado</option>
            <option value="pendiente">Pendiente</option>
          </select>
        </label>
        <label className="f-campo">
          <span>Desde</span>
          <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
        </label>
        <label className="f-campo">
          <span>Hasta</span>
          <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />
        </label>
        {hayFiltros && (
          <button className="f-enlace f-limpiar" onClick={limpiar}>
            Limpiar filtros
          </button>
        )}
      </section>

      <div className="f-resumen-filtro">
        <span>
          <strong>{filtrados.length}</strong> movimientos
        </span>
        <span>
          Ingresos <strong className="f-monto-ingreso">{formatearBs(r.ingresos)}</strong>
        </span>
        <span>
          Gastos <strong className="f-monto-gasto">{formatearBs(r.gastos)}</strong>
        </span>
        <span>
          Ahorro <strong className="f-monto-ahorro">{formatearBs(r.ahorroNeto)}</strong>
        </span>
      </div>

      {filtrados.length === 0 ? (
        <p className="f-muted f-centro">Ningún movimiento coincide con los filtros.</p>
      ) : (
        <div className="f-tabla-envoltura">
          <table className="f-tabla">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Nombre</th>
                <th>Categoría</th>
                <th>Tipo</th>
                <th className="num">Monto</th>
                <th>Estado</th>
                <th>
                  <span className="f-oculto">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtrados.slice(0, limite).map((m) => {
                const c = etiquetaCategoria(datos, m);
                const pendiente = m.tipo === "gasto" && m.estado === "pendiente";
                return (
                  <tr key={m.id}>
                    <td data-etq="Fecha">{fechaCorta(m.fecha)} {m.fecha.slice(0, 4)}</td>
                    <td data-etq="Nombre" className="f-td-nombre">
                      <button className="f-enlace-fila" onClick={() => abrirMovimiento({ movimiento: m })}>
                        {m.nombre}
                      </button>
                      {m.notas && <small className="f-muted">{m.notas}</small>}
                    </td>
                    <td data-etq="Categoría">
                      <Punto color={c.color} /> {c.nombre}
                    </td>
                    <td data-etq="Tipo">
                      <span className={`f-etq f-etq-${m.tipo}`}>
                        {m.tipo === "ahorro" && m.sentido === "retiro" ? "Retiro" : ETIQUETA_TIPO[m.tipo]}
                      </span>
                    </td>
                    <td data-etq="Monto" className={`num f-monto-${m.tipo}`}>
                      {formatearBs(montoConSigno(m), { signo: true })}
                    </td>
                    <td data-etq="Estado">
                      {pendiente ? (
                        <span className="f-etq f-etq-pendiente">Pendiente</span>
                      ) : (
                        <span className="f-muted">{m.tipo === "gasto" ? "Pagado" : m.tipo === "ingreso" ? "Recibido" : "Realizado"}</span>
                      )}
                    </td>
                    <td className="f-td-acciones">
                      <button className="f-mini" onClick={() => abrirMovimiento({ movimiento: m })}>
                        Editar
                      </button>
                      <button
                        className="f-mini f-mini-peligro"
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
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filtrados.length > limite && (
            <button className="f-btn f-centro-bloque" onClick={() => setLimite(limite + PAGINA)}>
              Ver más ({filtrados.length - limite} restantes)
            </button>
          )}
        </div>
      )}
    </div>
  );
}
