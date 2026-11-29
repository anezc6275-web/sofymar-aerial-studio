import {
  type Categoria,
  type DatosFinanzas,
  type LineaPresupuesto,
  type Movimiento,
  type Objetivo,
} from "./modelo";

/** Transformaciones puras sobre los datos. Cada una devuelve un objeto nuevo. */

function upsert<T extends { id: string }>(lista: T[], item: T): T[] {
  const i = lista.findIndex((x) => x.id === item.id);
  if (i === -1) return [...lista, item];
  const copia = [...lista];
  copia[i] = item;
  return copia;
}

export function guardarMovimiento(d: DatosFinanzas, m: Movimiento): DatosFinanzas {
  const metodo = m.metodo.trim();
  const metodos =
    metodo && !d.metodos.some((x) => x.toLowerCase() === metodo.toLowerCase())
      ? [...d.metodos, metodo]
      : d.metodos;
  return { ...d, movimientos: upsert(d.movimientos, { ...m, metodo }), metodos };
}

export function eliminarMovimiento(d: DatosFinanzas, id: string): DatosFinanzas {
  return { ...d, movimientos: d.movimientos.filter((m) => m.id !== id) };
}

export function guardarCategoria(d: DatosFinanzas, c: Categoria): DatosFinanzas {
  return { ...d, categorias: upsert(d.categorias, c) };
}

/** Los movimientos de la categoría quedan "Sin categoría" (no se borran) y sale de los presupuestos. */
export function eliminarCategoria(d: DatosFinanzas, id: string): DatosFinanzas {
  return {
    ...d,
    categorias: d.categorias.filter((c) => c.id !== id),
    movimientos: d.movimientos.map((m) => (m.categoriaId === id ? { ...m, categoriaId: null } : m)),
    presupuestos: d.presupuestos.map((p) => ({
      ...p,
      lineas: p.lineas.filter((l) => l.categoriaId !== id),
    })),
  };
}

/** Pasa todos los movimientos de una categoría a otra y elimina la primera. */
export function fusionarCategoria(d: DatosFinanzas, origen: string, destino: string): DatosFinanzas {
  const conMovs = {
    ...d,
    movimientos: d.movimientos.map((m) =>
      m.categoriaId === origen ? { ...m, categoriaId: destino } : m,
    ),
  };
  return eliminarCategoria(conMovs, origen);
}

export function guardarObjetivo(d: DatosFinanzas, o: Objetivo): DatosFinanzas {
  return { ...d, objetivos: upsert(d.objetivos, o) };
}

/**
 * Al eliminar un objetivo, sus aportes se conservan como "ahorro general"
 * (el dinero sigue apartado) salvo que se pida borrarlos.
 */
export function eliminarObjetivo(d: DatosFinanzas, id: string, borrarAportes: boolean): DatosFinanzas {
  return {
    ...d,
    objetivos: d.objetivos.filter((o) => o.id !== id),
    movimientos: borrarAportes
      ? d.movimientos.filter((m) => !(m.tipo === "ahorro" && m.objetivoId === id))
      : d.movimientos.map((m) => (m.objetivoId === id ? { ...m, objetivoId: null } : m)),
  };
}

export function guardarPresupuesto(d: DatosFinanzas, mes: string, lineas: LineaPresupuesto[]): DatosFinanzas {
  const otros = d.presupuestos.filter((p) => p.mes !== mes);
  return { ...d, presupuestos: [...otros, { mes, lineas }].sort((a, b) => a.mes.localeCompare(b.mes)) };
}

export function eliminarPresupuesto(d: DatosFinanzas, mes: string): DatosFinanzas {
  return { ...d, presupuestos: d.presupuestos.filter((p) => p.mes !== mes) };
}

export function guardarMetodos(d: DatosFinanzas, metodos: string[]): DatosFinanzas {
  const limpios: string[] = [];
  for (const m of metodos.map((x) => x.trim()).filter(Boolean)) {
    if (!limpios.some((x) => x.toLowerCase() === m.toLowerCase())) limpios.push(m);
  }
  return { ...d, metodos: limpios };
}

