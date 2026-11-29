import { mesDe, rangoMeses, sumarMeses } from "./fechas";
import {
  LINEA_AHORRO,
  type Categoria,
  type DatosFinanzas,
  type Movimiento,
  type Objetivo,
} from "./modelo";

/**
 * Todos los cálculos se derivan de la misma lista de movimientos.
 * Ninguna vista guarda totales propios: si cambia un movimiento, cambia todo.
 */

export interface ResumenMes {
  mes: string;
  ingresos: number;
  gastos: number;
  gastosPagados: number;
  gastosPendientes: number;
  cantidadPendientes: number;
  aportes: number;
  retiros: number;
  /** aportes − retiros */
  ahorroNeto: number;
  /** ingresos − gastos (el ahorro no es gasto) */
  balance: number;
  /** ingresos − gastos − ahorro neto: lo que queda libre */
  disponible: number;
  /** gastos / ingresos; null si no hubo ingresos */
  porcentajeGastado: number | null;
  cantidad: number;
}

export function delMes(movs: Movimiento[], mes: string): Movimiento[] {
  return movs.filter((m) => mesDe(m.fecha) === mes);
}

export function resumirMovimientos(movs: Movimiento[], mes = ""): ResumenMes {
  let ingresos = 0,
    gastosPagados = 0,
    gastosPendientes = 0,
    cantidadPendientes = 0,
    aportes = 0,
    retiros = 0;
  for (const m of movs) {
    if (m.tipo === "ingreso") ingresos += m.montoCent;
    else if (m.tipo === "gasto") {
      if (m.estado === "pendiente") {
        gastosPendientes += m.montoCent;
        cantidadPendientes++;
      } else gastosPagados += m.montoCent;
    } else if (m.sentido === "retiro") retiros += m.montoCent;
    else aportes += m.montoCent;
  }
  const gastos = gastosPagados + gastosPendientes;
  const ahorroNeto = aportes - retiros;
  const balance = ingresos - gastos;
  return {
    mes,
    ingresos,
    gastos,
    gastosPagados,
    gastosPendientes,
    cantidadPendientes,
    aportes,
    retiros,
    ahorroNeto,
    balance,
    disponible: balance - ahorroNeto,
    porcentajeGastado: ingresos > 0 ? gastos / ingresos : null,
    cantidad: movs.length,
  };
}

export function resumenMes(datos: DatosFinanzas, mes: string): ResumenMes {
  return resumirMovimientos(delMes(datos.movimientos, mes), mes);
}

/** Disponible acumulado de todos los meses hasta `mes` inclusive. */
export function disponibleAcumulado(datos: DatosFinanzas, mes: string): number {
  return resumirMovimientos(datos.movimientos.filter((m) => mesDe(m.fecha) <= mes)).disponible;
}

export interface TotalCategoria {
  categoriaId: string | null;
  nombre: string;
  color: string;
  total: number;
  cantidad: number;
  participacion: number;
}

export function porCategoria(
  movs: Movimiento[],
  categorias: Categoria[],
  tipo: "ingreso" | "gasto",
): TotalCategoria[] {
  const mapa = new Map<string | null, { total: number; cantidad: number }>();
  let suma = 0;
  for (const m of movs) {
    if (m.tipo !== tipo) continue;
    const clave = m.categoriaId && categorias.some((c) => c.id === m.categoriaId) ? m.categoriaId : null;
    const v = mapa.get(clave) ?? { total: 0, cantidad: 0 };
    v.total += m.montoCent;
    v.cantidad++;
    mapa.set(clave, v);
    suma += m.montoCent;
  }
  return [...mapa.entries()]
    .map(([categoriaId, v]) => {
      const c = categorias.find((x) => x.id === categoriaId);
      return {
        categoriaId,
        nombre: c?.nombre ?? "Sin categoría",
        color: c?.color ?? "#9A9A8E",
        total: v.total,
        cantidad: v.cantidad,
        participacion: suma > 0 ? v.total / suma : 0,
      };
    })
    .sort((a, b) => b.total - a.total);
}

export function mayoresGastos(movs: Movimiento[], n = 5): Movimiento[] {
  return movs
    .filter((m) => m.tipo === "gasto")
    .sort((a, b) => b.montoCent - a.montoCent)
    .slice(0, n);
}

export interface Variacion {
  actual: number;
  anterior: number;
  diferencia: number;
  /** null si el anterior era 0 */
  relativa: number | null;
}

export function variacion(actual: number, anterior: number): Variacion {
  return {
    actual,
    anterior,
    diferencia: actual - anterior,
    relativa: anterior !== 0 ? (actual - anterior) / Math.abs(anterior) : null,
  };
}

export function compararConAnterior(datos: DatosFinanzas, mes: string) {
  const a = resumenMes(datos, mes);
  const b = resumenMes(datos, sumarMeses(mes, -1));
  return {
    anteriorTieneDatos: b.cantidad > 0,
    ingresos: variacion(a.ingresos, b.ingresos),
    gastos: variacion(a.gastos, b.gastos),
    ahorro: variacion(a.ahorroNeto, b.ahorroNeto),
    balance: variacion(a.balance, b.balance),
    disponible: variacion(a.disponible, b.disponible),
  };
}

// ---------- Ahorros ----------

export function aportesDeObjetivo(movs: Movimiento[], objetivoId: string): Movimiento[] {
  return movs
    .filter((m) => m.tipo === "ahorro" && m.objetivoId === objetivoId)
    .sort((a, b) => (a.fecha === b.fecha ? b.creado - a.creado : b.fecha.localeCompare(a.fecha)));
}

export function acumuladoObjetivo(obj: Objetivo, movs: Movimiento[]): number {
  let total = obj.saldoInicialCent;
  for (const m of movs) {
    if (m.tipo !== "ahorro" || m.objetivoId !== obj.id) continue;
    total += m.sentido === "retiro" ? -m.montoCent : m.montoCent;
  }
  return total;
}

export function progresoObjetivo(obj: Objetivo, movs: Movimiento[]) {
  const acumulado = acumuladoObjetivo(obj, movs);
  return {
    acumulado,
    faltante: Math.max(0, obj.metaCent - acumulado),
    progreso: obj.metaCent > 0 ? Math.max(0, acumulado / obj.metaCent) : null,
    completado: obj.metaCent > 0 && acumulado >= obj.metaCent,
  };
}

/** Total ahorrado (saldos iniciales + aportes − retiros), incluido ahorro sin objetivo. */
export function ahorroTotalHasta(datos: DatosFinanzas, mes: string | null): number {
  let total = datos.objetivos.reduce((s, o) => s + o.saldoInicialCent, 0);
  for (const m of datos.movimientos) {
    if (m.tipo !== "ahorro") continue;
    if (mes && mesDe(m.fecha) > mes) continue;
    total += m.sentido === "retiro" ? -m.montoCent : m.montoCent;
  }
  return total;
}

// ---------- Presupuesto ----------

export interface EstadoLinea {
  lineaId: string;
  categoriaId: string;
  nombre: string;
  color: string;
  limite: number;
  real: number;
  restante: number;
  /** real / limite; null si el límite es 0 */
  usado: number | null;
  excedido: boolean;
  existeCategoria: boolean;
}

export function estadoPresupuesto(datos: DatosFinanzas, mes: string) {
  const pres = datos.presupuestos.find((p) => p.mes === mes);
  const movs = delMes(datos.movimientos, mes);
  const r = resumirMovimientos(movs, mes);
  const lineas: EstadoLinea[] = (pres?.lineas ?? []).map((l) => {
    const esAhorro = l.categoriaId === LINEA_AHORRO;
    const cat = datos.categorias.find((c) => c.id === l.categoriaId);
    const real = esAhorro
      ? Math.max(0, r.ahorroNeto)
      : movs
          .filter((m) => m.tipo === "gasto" && m.categoriaId === l.categoriaId)
          .reduce((s, m) => s + m.montoCent, 0);
    return {
      lineaId: l.id,
      categoriaId: l.categoriaId,
      nombre: esAhorro ? "Ahorro" : (cat?.nombre ?? "Categoría eliminada"),
      color: esAhorro ? "#C9A66B" : (cat?.color ?? "#9A9A8E"),
      limite: l.limiteCent,
      real,
      restante: l.limiteCent - real,
      usado: l.limiteCent > 0 ? real / l.limiteCent : null,
      // El ahorro por encima de lo planeado no es una alerta; solo los gastos.
      excedido: !esAhorro && real > l.limiteCent,
      existeCategoria: esAhorro || !!cat,
    };
  });
  const lineasGasto = lineas.filter((l) => l.categoriaId !== LINEA_AHORRO);
  const presupuestado = lineasGasto.reduce((s, l) => s + l.limite, 0);
  const gastadoPresupuestado = lineasGasto.reduce((s, l) => s + l.real, 0);
  const idsConLinea = new Set(lineas.map((l) => l.categoriaId));
  const sinPresupuesto = porCategoria(movs, datos.categorias, "gasto").filter(
    (c) => !c.categoriaId || !idsConLinea.has(c.categoriaId),
  );
  return {
    existe: !!pres,
    lineas,
    presupuestado,
    gastadoPresupuestado,
    restante: presupuestado - gastadoPresupuestado,
    excedidas: lineas.filter((l) => l.excedido),
    sinPresupuesto,
    gastosTotales: r.gastos,
  };
}

// ---------- Estadísticas ----------

export function serieMensual(datos: DatosFinanzas, desde: string, hasta: string) {
  const meses = rangoMeses(desde, hasta);
  return meses.map((mes) => ({
    ...resumenMes(datos, mes),
    ahorroAcumulado: ahorroTotalHasta(datos, mes),
  }));
}

export function movimientosEnRango(movs: Movimiento[], desde: string, hasta: string): Movimiento[] {
  return movs.filter((m) => {
    const ms = mesDe(m.fecha);
    return ms >= desde && ms <= hasta;
  });
}

/** Primer y último mes con movimientos, o null si no hay ninguno. */
export function extremosDatos(movs: Movimiento[]): { primero: string; ultimo: string } | null {
  if (movs.length === 0) return null;
  let primero = mesDe(movs[0].fecha);
  let ultimo = primero;
  for (const m of movs) {
    const ms = mesDe(m.fecha);
    if (ms < primero) primero = ms;
    if (ms > ultimo) ultimo = ms;
  }
  return { primero, ultimo };
}

export function ordenarMovimientos(movs: Movimiento[]): Movimiento[] {
  return [...movs].sort((a, b) =>
    a.fecha === b.fecha ? b.creado - a.creado : b.fecha.localeCompare(a.fecha),
  );
}
