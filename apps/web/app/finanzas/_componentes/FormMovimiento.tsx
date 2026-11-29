"use client";

import { useId, useMemo, useState } from "react";
import { eliminarMovimiento, guardarCategoria, guardarMovimiento } from "@/lib/finanzas/acciones";
import { centavosATexto, formatearBs, parsearMonto } from "@/lib/finanzas/dinero";
import { hoyISO } from "@/lib/finanzas/fechas";
import { COLORES, Movimiento, nuevoId, type TipoMovimiento } from "@/lib/finanzas/modelo";
import { useFinanzas } from "@/lib/finanzas/store";
import { CampoMonto, Modal, useUI, type AbrirMovimiento } from "./ui";

const NUEVA = "__nueva__";

export const ETIQUETA_TIPO: Record<TipoMovimiento, string> = {
  ingreso: "Ingreso",
  gasto: "Gasto",
  ahorro: "Ahorro",
};

export function FormMovimiento({ inicial }: { inicial: AbrirMovimiento }) {
  const { datos, actualizar, notificar } = useFinanzas();
  const { cerrarMovimiento, confirmar } = useUI();
  const base = inicial.movimiento;
  const editando = !!base;
  const uid = useId();

  const [tipo, setTipo] = useState<TipoMovimiento>(base?.tipo ?? inicial.tipo ?? "gasto");
  const [nombre, setNombre] = useState(base?.nombre ?? "");
  const [monto, setMonto] = useState(base ? centavosATexto(base.montoCent) : "");
  const [fecha, setFecha] = useState(base?.fecha ?? inicial.fecha ?? hoyISO());
  const [categoriaId, setCategoriaId] = useState<string>(base?.categoriaId ?? "");
  const [categoriaTocada, setCategoriaTocada] = useState(editando);
  const [nuevaCategoria, setNuevaCategoria] = useState("");
  const [metodo, setMetodo] = useState(base?.metodo ?? "");
  const [estado, setEstado] = useState(base?.estado ?? "pagado");
  const [objetivoId, setObjetivoId] = useState<string>(base?.objetivoId ?? inicial.objetivoId ?? "");
  const [sentido, setSentido] = useState(base?.sentido ?? inicial.sentido ?? "aporte");
  const [notas, setNotas] = useState(base?.notas ?? "");
  const [error, setError] = useState<string | null>(null);

  const categorias = useMemo(
    () => datos.categorias.filter((c) => c.tipo === tipo),
    [datos.categorias, tipo],
  );

  /** Registro rápido: si el nombre coincide con uno anterior o con una categoría, se sugiere. */
  function alCambiarNombre(v: string) {
    setNombre(v);
    if (categoriaTocada || tipo === "ahorro") return;
    const t = v.trim().toLowerCase();
    if (!t) return;
    const previo = [...datos.movimientos]
      .reverse()
      .find((m) => m.tipo === tipo && m.nombre.trim().toLowerCase() === t);
    const cat =
      (previo?.categoriaId && categorias.find((c) => c.id === previo.categoriaId)) ||
      categorias.find((c) => c.nombre.toLowerCase() === t) ||
      categorias.find((c) => t.length >= 4 && c.nombre.toLowerCase().startsWith(t));
    if (cat) setCategoriaId(cat.id);
    if (previo?.metodo && !metodo) setMetodo(previo.metodo);
  }

  function cambiarTipo(t: TipoMovimiento) {
    setTipo(t);
    if (t !== tipo) {
      setCategoriaId("");
      setCategoriaTocada(false);
    }
  }

  function construir(): Movimiento | null {
    const cent = parsearMonto(monto);
    if (!nombre.trim()) return setError("Escribe un nombre o descripción."), null;
    if (cent === null || cent <= 0) return setError("Escribe un monto mayor que 0."), null;
    let catId: string | null = categoriaId && categoriaId !== NUEVA ? categoriaId : null;
    if (categoriaId === NUEVA) {
      const n = nuevaCategoria.trim();
      if (!n) return setError("Escribe el nombre de la nueva categoría."), null;
      const existente = categorias.find((c) => c.nombre.toLowerCase() === n.toLowerCase());
      if (existente) catId = existente.id;
      else {
        catId = nuevoId();
        const cat = {
          id: catId,
          nombre: n,
          tipo: tipo === "ingreso" ? ("ingreso" as const) : ("gasto" as const),
          color: COLORES[datos.categorias.length % COLORES.length],
        };
        actualizar((d) => guardarCategoria(d, cat));
      }
    }
    const ahora = Date.now();
    const r = Movimiento.safeParse({
      id: base?.id ?? nuevoId(),
      tipo,
      nombre: nombre.trim(),
      montoCent: cent,
      fecha,
      categoriaId: tipo === "ahorro" ? null : catId,
      metodo: tipo === "ahorro" ? "" : metodo.trim(),
      estado: tipo === "gasto" ? estado : "pagado",
      objetivoId: tipo === "ahorro" ? objetivoId || null : null,
      sentido: tipo === "ahorro" ? sentido : "aporte",
      notas: notas.trim(),
      creado: base?.creado ?? ahora,
      actualizado: ahora,
    });
    if (!r.success) {
      setError(r.error.issues[0]?.message ?? "Revisa los datos.");
      return null;
    }
    setError(null);
    return r.data;
  }

  function guardar(otro: boolean) {
    const m = construir();
    if (!m) return;
    actualizar((d) => guardarMovimiento(d, m));
    notificar(`${ETIQUETA_TIPO[m.tipo]} ${editando ? "actualizado" : "registrado"}: ${formatearBs(m.montoCent)}`);
    if (otro) {
      setNombre("");
      setMonto("");
      setNotas("");
      setCategoriaTocada(false);
      setCategoriaId("");
      document.getElementById(`${uid}-nombre`)?.focus();
    } else cerrarMovimiento();
  }

  function eliminar() {
    if (!base) return;
    confirmar({
      titulo: "¿Eliminar este movimiento?",
      texto: `${base.nombre} · ${formatearBs(base.montoCent)}. Se actualizarán todos los totales.`,
      confirmar: "Eliminar",
      peligro: true,
      accion: () => {
        actualizar((d) => eliminarMovimiento(d, base.id), "Movimiento eliminado");
        cerrarMovimiento();
      },
    });
  }

  const titulo = editando ? `Editar ${ETIQUETA_TIPO[tipo].toLowerCase()}` : "Registrar movimiento";

  return (
    <Modal titulo={titulo} onCerrar={cerrarMovimiento}>
      <form
        className="f-form"
        onSubmit={(e) => {
          e.preventDefault();
          guardar(false);
        }}
      >
        <div className="f-segmento" role="radiogroup" aria-label="Tipo de movimiento">
          {(["gasto", "ingreso", "ahorro"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={tipo === t}
              className={`f-seg f-seg-${t}${tipo === t ? " activo" : ""}`}
              onClick={() => cambiarTipo(t)}
            >
              {ETIQUETA_TIPO[t]}
            </button>
          ))}
        </div>
        {tipo === "ahorro" && (
          <p className="f-nota">
            Un ahorro es una <strong>reasignación</strong> de tu dinero: no cuenta como gasto ni baja tu
            balance, pero sí reduce tu dinero disponible del mes.
          </p>
        )}

        <label className="f-campo" htmlFor={`${uid}-nombre`}>
          <span>{tipo === "ingreso" ? "Descripción" : "Nombre"}</span>
          <input
            id={`${uid}-nombre`}
            value={nombre}
            onChange={(e) => alCambiarNombre(e.target.value)}
            placeholder={
              tipo === "ingreso" ? "Ej.: Pago de un trabajo" : tipo === "gasto" ? "Ej.: Alquiler" : "Ej.: Aporte"
            }
            autoComplete="off"
            list={`${uid}-nombres`}
            required
          />
          <datalist id={`${uid}-nombres`}>
            {[...new Set(datos.movimientos.filter((m) => m.tipo === tipo).map((m) => m.nombre))]
              .slice(-30)
              .map((n) => (
                <option key={n} value={n} />
              ))}
          </datalist>
        </label>

        <div className="f-fila2">
          <CampoMonto etiqueta="Monto" valor={monto} onCambio={setMonto} requerido />
          <label className="f-campo">
            <span>Fecha</span>
            <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
          </label>
        </div>

        {tipo !== "ahorro" ? (
          <>
            <div className="f-fila2">
              <label className="f-campo">
                <span>Categoría</span>
                <select
                  value={categoriaId}
                  onChange={(e) => {
                    setCategoriaId(e.target.value);
                    setCategoriaTocada(true);
                  }}
                >
                  <option value="">Sin categoría</option>
                  {categorias.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                  <option value={NUEVA}>+ Nueva categoría…</option>
                </select>
              </label>
              <label className="f-campo">
                <span>{tipo === "ingreso" ? "Método de recepción" : "Método de pago"}</span>
                <input
                  value={metodo}
                  onChange={(e) => setMetodo(e.target.value)}
                  list={`${uid}-metodos`}
                  placeholder="Ej.: Efectivo, QR…"
                  autoComplete="off"
                />
                <datalist id={`${uid}-metodos`}>
                  {datos.metodos.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </label>
            </div>
            {categoriaId === NUEVA && (
              <label className="f-campo">
                <span>Nombre de la nueva categoría</span>
                <input value={nuevaCategoria} onChange={(e) => setNuevaCategoria(e.target.value)} autoFocus />
              </label>
            )}
          </>
        ) : (
          <div className="f-fila2">
            <label className="f-campo">
              <span>Objetivo</span>
              <select value={objetivoId} onChange={(e) => setObjetivoId(e.target.value)}>
                <option value="">Ahorro general (sin objetivo)</option>
                {datos.objetivos.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.nombre}
                  </option>
                ))}
              </select>
            </label>
            <div className="f-campo">
              <span>Operación</span>
              <div className="f-segmento f-segmento-chico">
                {(["aporte", "retiro"] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={`f-seg${sentido === s ? " activo" : ""}`}
                    aria-pressed={sentido === s}
                    onClick={() => setSentido(s)}
                  >
                    {s === "aporte" ? "Aportar" : "Retirar"}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {tipo === "gasto" && (
          <div className="f-campo">
            <span>Estado</span>
            <div className="f-segmento f-segmento-chico">
              {(["pagado", "pendiente"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`f-seg${estado === s ? " activo" : ""}`}
                  aria-pressed={estado === s}
                  onClick={() => setEstado(s)}
                >
                  {s === "pagado" ? "Pagado" : "Pendiente"}
                </button>
              ))}
            </div>
          </div>
        )}

        <label className="f-campo">
          <span>Notas (opcional)</span>
          <textarea value={notas} onChange={(e) => setNotas(e.target.value)} rows={2} />
        </label>

        {error && (
          <p className="f-error" role="alert">
            {error}
          </p>
        )}

        <div className="f-acciones">
          {editando && (
            <button type="button" className="f-btn f-btn-peligro-suave f-izq" onClick={eliminar}>
              Eliminar
            </button>
          )}
          {!editando && (
            <button type="button" className="f-btn" onClick={() => guardar(true)}>
              Guardar y añadir otro
            </button>
          )}
          <button type="submit" className="f-btn f-btn-primario">
            {editando ? "Guardar cambios" : "Guardar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
