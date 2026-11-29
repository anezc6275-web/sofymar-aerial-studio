"use client";

import { useRef, useState } from "react";
import {
  eliminarCategoria,
  fusionarCategoria,
  guardarCategoria,
  guardarMetodos,
} from "@/lib/finanzas/acciones";
import { hoyISO } from "@/lib/finanzas/fechas";
import { COLORES, Categoria, DatosFinanzas, datosIniciales, nuevoId, type TipoCategoria } from "@/lib/finanzas/modelo";
import { useFinanzas } from "@/lib/finanzas/store";
import { Modal, useUI } from "./ui";

export function Ajustes() {
  return (
    <div className="f-seccion">
      <div className="f-rejilla-2">
        <Categorias tipo="gasto" />
        <Categorias tipo="ingreso" />
      </div>
      <div className="f-rejilla-2">
        <Metodos />
        <Respaldo />
      </div>
    </div>
  );
}

function Categorias({ tipo }: { tipo: TipoCategoria }) {
  const { datos, actualizar, notificar } = useFinanzas();
  const { confirmar } = useUI();
  const [nueva, setNueva] = useState("");
  const [editando, setEditando] = useState<Categoria | null>(null);
  const [borrando, setBorrando] = useState<Categoria | null>(null);
  const lista = datos.categorias.filter((c) => c.tipo === tipo);
  const usos = (id: string) => datos.movimientos.filter((m) => m.categoriaId === id).length;

  function agregar(e: React.FormEvent) {
    e.preventDefault();
    const n = nueva.trim();
    if (!n) return;
    if (lista.some((c) => c.nombre.toLowerCase() === n.toLowerCase())) return notificar("Esa categoría ya existe");
    actualizar((d) =>
      guardarCategoria(d, { id: nuevoId(), nombre: n, tipo, color: COLORES[d.categorias.length % COLORES.length] }),
    );
    setNueva("");
    notificar(`Categoría «${n}» creada`);
  }

  function pedirBorrar(c: Categoria) {
    const n = usos(c.id);
    if (n === 0) {
      confirmar({
        titulo: `¿Eliminar «${c.nombre}»?`,
        confirmar: "Eliminar",
        peligro: true,
        accion: () => actualizar((d) => eliminarCategoria(d, c.id), "Categoría eliminada"),
      });
    } else setBorrando(c);
  }

  return (
    <section className="f-panel">
      <h3>Categorías de {tipo === "gasto" ? "gastos" : "ingresos"}</h3>
      <p className="f-muted f-chico">Todas son tuyas: renómbralas, cámbiales el color o elimínalas.</p>
      <ul className="f-lista-cats">
        {lista.map((c) => (
          <li key={c.id}>
            <span className="f-punto f-punto-grande" style={{ background: c.color }} aria-hidden />
            <span className="f-cat-nombre">
              {c.nombre}
              <small className="f-muted"> · {usos(c.id)} mov.</small>
            </span>
            <button className="f-mini" onClick={() => setEditando(c)}>
              Editar
            </button>
            <button className="f-mini f-mini-peligro" onClick={() => pedirBorrar(c)}>
              Eliminar
            </button>
          </li>
        ))}
        {lista.length === 0 && <li className="f-muted">Sin categorías. Crea la primera abajo.</li>}
      </ul>
      <form className="f-en-linea" onSubmit={agregar}>
        <input
          value={nueva}
          onChange={(e) => setNueva(e.target.value)}
          placeholder={`Nueva categoría de ${tipo === "gasto" ? "gasto" : "ingreso"}`}
          aria-label="Nombre de la nueva categoría"
        />
        <button className="f-btn f-btn-primario" type="submit">
          Añadir
        </button>
      </form>

      {editando && <EditarCategoria c={editando} onCerrar={() => setEditando(null)} />}
      {borrando && (
        <Modal titulo={`Eliminar «${borrando.nombre}»`} onCerrar={() => setBorrando(null)} estrecho>
          <BorrarConUso c={borrando} usos={usos(borrando.id)} onCerrar={() => setBorrando(null)} />
        </Modal>
      )}
    </section>
  );
}

function BorrarConUso({ c, usos, onCerrar }: { c: Categoria; usos: number; onCerrar: () => void }) {
  const { datos, actualizar } = useFinanzas();
  const otras = datos.categorias.filter((x) => x.tipo === c.tipo && x.id !== c.id);
  const [destino, setDestino] = useState("");
  return (
    <div className="f-form">
      <p className="f-muted">
        Tiene {usos} movimiento(s). No se borran: elige a qué categoría pasan o déjalos «Sin categoría».
      </p>
      <label className="f-campo">
        <span>Mover sus movimientos a</span>
        <select value={destino} onChange={(e) => setDestino(e.target.value)}>
          <option value="">Sin categoría</option>
          {otras.map((o) => (
            <option key={o.id} value={o.id}>
              {o.nombre}
            </option>
          ))}
        </select>
      </label>
      <div className="f-acciones">
        <button className="f-btn" onClick={onCerrar}>
          Cancelar
        </button>
        <button
          className="f-btn f-btn-peligro"
          onClick={() => {
            actualizar(
              (d) => (destino ? fusionarCategoria(d, c.id, destino) : eliminarCategoria(d, c.id)),
              "Categoría eliminada",
            );
            onCerrar();
          }}
        >
          Eliminar categoría
        </button>
      </div>
    </div>
  );
}

function EditarCategoria({ c, onCerrar }: { c: Categoria; onCerrar: () => void }) {
  const { datos, actualizar } = useFinanzas();
  const [nombre, setNombre] = useState(c.nombre);
  const [color, setColor] = useState(c.color);
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal titulo="Editar categoría" onCerrar={onCerrar} estrecho>
      <form
        className="f-form"
        onSubmit={(e) => {
          e.preventDefault();
          const r = Categoria.safeParse({ ...c, nombre: nombre.trim(), color });
          if (!r.success) return setError(r.error.issues[0]?.message ?? "Nombre no válido");
          if (datos.categorias.some((x) => x.id !== c.id && x.tipo === c.tipo && x.nombre.toLowerCase() === r.data.nombre.toLowerCase()))
            return setError("Ya existe otra categoría con ese nombre");
          actualizar((d) => guardarCategoria(d, r.data));
          onCerrar();
        }}
      >
        <label className="f-campo">
          <span>Nombre</span>
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} />
        </label>
        <div className="f-campo">
          <span>Color</span>
          <div className="f-colores">
            {COLORES.map((x) => (
              <button
                key={x}
                type="button"
                className={`f-color${x === color ? " activo" : ""}`}
                style={{ background: x }}
                aria-label={`Color ${x}`}
                aria-pressed={x === color}
                onClick={() => setColor(x)}
              />
            ))}
          </div>
        </div>
        {error && <p className="f-error">{error}</p>}
        <div className="f-acciones">
          <button type="button" className="f-btn" onClick={onCerrar}>
            Cancelar
          </button>
          <button type="submit" className="f-btn f-btn-primario">
            Guardar
          </button>
        </div>
      </form>
    </Modal>
  );
}

function Metodos() {
  const { datos, actualizar } = useFinanzas();
  const [nuevo, setNuevo] = useState("");
  return (
    <section className="f-panel">
      <h3>Métodos de pago y recepción</h3>
      <p className="f-muted f-chico">Sugerencias al registrar. También puedes escribir uno nuevo en cada movimiento.</p>
      <div className="f-chips">
        {datos.metodos.map((m) => (
          <span key={m} className="f-chip">
            {m}
            <button
              className="f-chip-x"
              aria-label={`Quitar ${m}`}
              onClick={() => actualizar((d) => guardarMetodos(d, d.metodos.filter((x) => x !== m)))}
            >
              ×
            </button>
          </span>
        ))}
      </div>
      <form
        className="f-en-linea"
        onSubmit={(e) => {
          e.preventDefault();
          if (!nuevo.trim()) return;
          actualizar((d) => guardarMetodos(d, [...d.metodos, nuevo]));
          setNuevo("");
        }}
      >
        <input value={nuevo} onChange={(e) => setNuevo(e.target.value)} placeholder="Nuevo método" aria-label="Nuevo método" />
        <button className="f-btn" type="submit">
          Añadir
        </button>
      </form>
    </section>
  );
}

function Respaldo() {
  const { datos, reemplazar, notificar } = useFinanzas();
  const { confirmar } = useUI();
  const archivo = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  function exportar() {
    const blob = new Blob([JSON.stringify(datos, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mi-finanzas-respaldo-${hoyISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notificar("Respaldo descargado");
  }

  async function importar(f: File) {
    setError(null);
    try {
      const r = DatosFinanzas.safeParse(JSON.parse(await f.text()));
      if (!r.success) return setError("El archivo no es un respaldo válido de Mi Finanzas.");
      confirmar({
        titulo: "¿Restaurar este respaldo?",
        texto: `Contiene ${r.data.movimientos.length} movimientos. Reemplazará los datos actuales de Mi Finanzas en este navegador (las demás secciones no se tocan).`,
        confirmar: "Restaurar",
        peligro: true,
        accion: () => {
          reemplazar(r.data);
          notificar("Respaldo restaurado");
        },
      });
    } catch {
      setError("No se pudo leer el archivo.");
    }
  }

  return (
    <section className="f-panel">
      <h3>Privacidad y respaldo</h3>
      <p className="f-muted f-chico">
        Tus finanzas se guardan solo en este navegador, separadas de la agencia y de los clientes. No se envían
        a ningún servidor ni se conectan con bancos. Descarga un respaldo de vez en cuando para no perderlas si
        borras los datos del navegador o cambias de equipo.
      </p>
      <div className="f-fila-botones">
        <button className="f-btn f-btn-primario" onClick={exportar}>
          Descargar respaldo
        </button>
        <button className="f-btn" onClick={() => archivo.current?.click()}>
          Restaurar respaldo
        </button>
        <input
          ref={archivo}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) importar(f);
            e.target.value = "";
          }}
        />
      </div>
      {error && <p className="f-error">{error}</p>}
      <hr className="f-separador" />
      <button
        className="f-btn f-btn-peligro-suave"
        onClick={() =>
          confirmar({
            titulo: "¿Borrar todos los datos de Mi Finanzas?",
            texto: "Se eliminarán movimientos, presupuestos y objetivos. Las categorías vuelven a las iniciales. Esta acción no se puede deshacer; descarga un respaldo antes si lo necesitas.",
            confirmar: "Borrar todo",
            peligro: true,
            accion: () => {
              reemplazar(datosIniciales());
              notificar("Datos borrados");
            },
          })
        }
      >
        Borrar todos mis datos
      </button>
    </section>
  );
}
