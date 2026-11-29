"use client";

import { useState } from "react";
import { eliminarObjetivo, guardarObjetivo } from "@/lib/finanzas/acciones";
import { ahorroTotalHasta, aportesDeObjetivo, progresoObjetivo } from "@/lib/finanzas/calculos";
import { centavosATexto, formatearBs, parsearMonto, porcentaje } from "@/lib/finanzas/dinero";
import { fechaLarga, hoyISO } from "@/lib/finanzas/fechas";
import { COLORES, Objetivo, nuevoId } from "@/lib/finanzas/modelo";
import { useFinanzas } from "@/lib/finanzas/store";
import { ListaMovimientos } from "./Lista";
import { BarraProgreso, CampoMonto, Modal, Vacio, useUI } from "./ui";

const SUGERENCIAS = ["Fondo de emergencia", "Comprar computadora", "Comprar cámara", "Viaje", "Ahorro personal"];

export function Ahorros() {
  const { datos, actualizar } = useFinanzas();
  const { abrirMovimiento, confirmar } = useUI();
  const [form, setForm] = useState<{ objetivo?: Objetivo; nombre?: string } | null>(null);
  const [abierto, setAbierto] = useState<string | null>(null);

  const total = ahorroTotalHasta(datos, null);
  const general = datos.movimientos
    .filter((m) => m.tipo === "ahorro" && !m.objetivoId)
    .reduce((s, m) => s + (m.sentido === "retiro" ? -m.montoCent : m.montoCent), 0);
  const movsGeneral = datos.movimientos.filter((m) => m.tipo === "ahorro" && !m.objetivoId);

  return (
    <div className="f-seccion">
      <div className="f-cabecera-vista">
        <div>
          <p className="f-sobretitulo">Total ahorrado</p>
          <h2 className="f-total-grande f-monto-ahorro">{formatearBs(total)}</h2>
          <p className="f-muted">
            Los aportes son reasignaciones de tu dinero: no se cuentan como gastos.
          </p>
        </div>
        <div className="f-fila-botones">
          <button className="f-btn" onClick={() => abrirMovimiento({ tipo: "ahorro" })}>
            Registrar aporte
          </button>
          <button className="f-btn f-btn-primario" onClick={() => setForm({})}>
            + Nuevo objetivo
          </button>
        </div>
      </div>

      {datos.objetivos.length === 0 ? (
        <Vacio
          icono="◆"
          titulo="Crea tu primer objetivo de ahorro"
          texto="Tú eliges el nombre, la meta y la fecha. Algunas ideas para empezar:"
          accion={
            <div className="f-chips f-centro">
              {SUGERENCIAS.map((s) => (
                <button key={s} className="f-chip" onClick={() => setForm({ nombre: s })}>
                  {s}
                </button>
              ))}
              <button className="f-chip" onClick={() => setForm({})}>
                Otro objetivo…
              </button>
            </div>
          }
        />
      ) : (
        <div className="f-objetivos">
          {datos.objetivos.map((o) => {
            const p = progresoObjetivo(o, datos.movimientos);
            const aportes = aportesDeObjetivo(datos.movimientos, o.id);
            return (
              <article key={o.id} className={`f-panel f-objetivo${p.completado ? " completado" : ""}`}>
                <div className="f-objetivo-cab" style={{ borderColor: o.color }}>
                  <div>
                    <h3>{o.nombre}</h3>
                    {o.descripcion && <p className="f-muted f-chico">{o.descripcion}</p>}
                  </div>
                  {p.completado && <span className="f-etq f-etq-ok">¡Meta cumplida!</span>}
                </div>
                <div className="f-objetivo-cifras">
                  <strong>{formatearBs(p.acumulado)}</strong>
                  <span className="f-muted">de {formatearBs(o.metaCent)}</span>
                </div>
                <BarraProgreso valor={p.progreso} color={o.color} etiqueta={`Progreso de ${o.nombre}`} />
                <div className="f-fila f-chico">
                  <span>{porcentaje(p.progreso)}</span>
                  <span className="f-muted">
                    {p.completado ? "Completado" : `Faltan ${formatearBs(p.faltante)}`}
                    {o.fechaObjetivo && <> · hasta el {fechaLarga(o.fechaObjetivo)}</>}
                  </span>
                </div>
                <div className="f-fila-botones">
                  <button
                    className="f-btn f-btn-ahorro"
                    onClick={() => abrirMovimiento({ tipo: "ahorro", objetivoId: o.id, fecha: hoyISO() })}
                  >
                    + Aportar
                  </button>
                  <button
                    className="f-btn"
                    onClick={() =>
                      abrirMovimiento({ tipo: "ahorro", objetivoId: o.id, sentido: "retiro", fecha: hoyISO() })
                    }
                  >
                    Retirar
                  </button>
                  <button className="f-btn" onClick={() => setForm({ objetivo: o })}>
                    Editar
                  </button>
                  <button
                    className="f-btn f-btn-peligro-suave"
                    onClick={() =>
                      confirmar({
                        titulo: `¿Eliminar «${o.nombre}»?`,
                        texto:
                          aportes.length > 0
                            ? `Tiene ${aportes.length} aporte(s). Puedes conservarlos como ahorro general (el dinero sigue apartado) o borrarlos también.`
                            : "El objetivo se eliminará.",
                        confirmar: aportes.length > 0 ? "Eliminar y conservar aportes" : "Eliminar",
                        peligro: true,
                        alterno:
                          aportes.length > 0
                            ? {
                                texto: "Eliminar con sus aportes",
                                accion: () =>
                                  actualizar((d) => eliminarObjetivo(d, o.id, true), "Objetivo y aportes eliminados"),
                              }
                            : undefined,
                        accion: () => actualizar((d) => eliminarObjetivo(d, o.id, false), "Objetivo eliminado"),
                      })
                    }
                  >
                    Eliminar
                  </button>
                </div>
                <button
                  className="f-enlace"
                  aria-expanded={abierto === o.id}
                  onClick={() => setAbierto(abierto === o.id ? null : o.id)}
                >
                  {abierto === o.id ? "Ocultar aportes" : `Ver aportes (${aportes.length})`}
                </button>
                {abierto === o.id && (
                  <div>
                    {o.saldoInicialCent > 0 && (
                      <p className="f-muted f-chico">Saldo inicial: {formatearBs(o.saldoInicialCent)}</p>
                    )}
                    {aportes.length === 0 ? (
                      <p className="f-muted f-chico">Aún no hay aportes registrados.</p>
                    ) : (
                      <ListaMovimientos movimientos={aportes} />
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {movsGeneral.length > 0 && (
        <section className="f-panel">
          <div className="f-fila">
            <h3>Ahorro general (sin objetivo)</h3>
            <strong className="f-monto-ahorro">{formatearBs(general)}</strong>
          </div>
          <ListaMovimientos movimientos={movsGeneral} />
        </section>
      )}

      {form && <FormObjetivo inicial={form} onCerrar={() => setForm(null)} />}
    </div>
  );
}

function FormObjetivo({ inicial, onCerrar }: { inicial: { objetivo?: Objetivo; nombre?: string }; onCerrar: () => void }) {
  const { datos, actualizar, notificar } = useFinanzas();
  const o = inicial.objetivo;
  const [nombre, setNombre] = useState(o?.nombre ?? inicial.nombre ?? "");
  const [meta, setMeta] = useState(o ? centavosATexto(o.metaCent) : "");
  const [saldo, setSaldo] = useState(o && o.saldoInicialCent ? centavosATexto(o.saldoInicialCent) : "");
  const [fecha, setFecha] = useState(o?.fechaObjetivo ?? "");
  const [descripcion, setDescripcion] = useState(o?.descripcion ?? "");
  const [color, setColor] = useState(o?.color ?? COLORES[(datos.objetivos.length + 3) % COLORES.length]);
  const [error, setError] = useState<string | null>(null);

  function guardar(e: React.FormEvent) {
    e.preventDefault();
    const metaCent = parsearMonto(meta);
    const saldoCent = saldo.trim() ? parsearMonto(saldo) : 0;
    if (metaCent === null) return setError("Escribe el monto objetivo.");
    if (saldoCent === null) return setError("El monto ya ahorrado no es válido.");
    const r = Objetivo.safeParse({
      id: o?.id ?? nuevoId(),
      nombre: nombre.trim(),
      metaCent,
      saldoInicialCent: saldoCent,
      fechaObjetivo: fecha || null,
      descripcion: descripcion.trim(),
      color,
      creado: o?.creado ?? Date.now(),
    });
    if (!r.success) return setError(r.error.issues[0]?.message ?? "Revisa los datos.");
    actualizar((d) => guardarObjetivo(d, r.data));
    notificar(o ? "Objetivo actualizado" : "Objetivo creado");
    onCerrar();
  }

  return (
    <Modal titulo={o ? "Editar objetivo" : "Nuevo objetivo de ahorro"} onCerrar={onCerrar}>
      <form className="f-form" onSubmit={guardar}>
        <label className="f-campo">
          <span>Nombre</span>
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} required />
        </label>
        <div className="f-fila2">
          <CampoMonto etiqueta="Monto objetivo" valor={meta} onCambio={setMeta} requerido />
          <CampoMonto etiqueta="Ya ahorrado antes (opcional)" valor={saldo} onCambio={setSaldo} />
        </div>
        <p className="f-nota">
          «Ya ahorrado antes» es dinero que tenías apartado antes de usar esta app. No cuenta como ahorro de
          ningún mes. Los aportes nuevos regístralos con «Aportar» para que queden con fecha.
        </p>
        <label className="f-campo">
          <span>Fecha objetivo (opcional)</span>
          <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </label>
        <label className="f-campo">
          <span>Descripción (opcional)</span>
          <textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} rows={2} />
        </label>
        <div className="f-campo">
          <span>Color</span>
          <div className="f-colores">
            {COLORES.map((c) => (
              <button
                key={c}
                type="button"
                className={`f-color${c === color ? " activo" : ""}`}
                style={{ background: c }}
                aria-label={`Color ${c}`}
                aria-pressed={c === color}
                onClick={() => setColor(c)}
              />
            ))}
          </div>
        </div>
        {error && (
          <p className="f-error" role="alert">
            {error}
          </p>
        )}
        <div className="f-acciones">
          <button type="button" className="f-btn" onClick={onCerrar}>
            Cancelar
          </button>
          <button type="submit" className="f-btn f-btn-primario">
            {o ? "Guardar cambios" : "Crear objetivo"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
