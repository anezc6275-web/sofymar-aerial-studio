/*
 * FINANZAS · Cálculos (funciones puras, sin acceso al DOM ni al almacenamiento)
 * ------------------------------------------------------------
 * Reglas contables del módulo:
 *  - Los movimientos «cancelado» nunca suman.
 *  - Ingresos/gastos del período = pagados + pendientes (lo registrado).
 *  - «Recibido» = solo ingresos con estado «pagado».
 *  - Un cobro NO es un ingreso: lo contratado solo cuenta cuando se registra
 *    un pago. Cada pago ES un movimiento de ingreso con cobroId, de modo que
 *    el mismo pago no puede contarse dos veces (una sola fuente de verdad).
 *  - Los costos recurrentes solo generan previsiones; no suman como gasto
 *    hasta que se registra el pago como movimiento.
 *  - Sin conversiones automáticas: solo se convierte con el tipo de cambio
 *    manual que define el usuario (ajustes.tipoCambio.bobPorUsd).
 */

/* ---------------- Fechas ---------------- */

const pad = (n) => String(n).padStart(2, "0");

export function hoyISO(d = new Date()) {
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
}
export const mesDe = (fecha) => fecha.slice(0, 7);
export function diasEnMes(anio, mes1) { return new Date(Date.UTC(anio, mes1, 0)).getUTCDate(); }

export function sumarMeses(mes, n) {
  const [a, m] = mes.split("-").map(Number);
  const total = a * 12 + (m - 1) + n;
  return Math.floor(total / 12) + "-" + pad((total % 12) + 1);
}
export function rangoMes(mes) {
  const [a, m] = mes.split("-").map(Number);
  return { desde: mes + "-01", hasta: mes + "-" + pad(diasEnMes(a, m)) };
}
export function mesesEntre(desde, hasta) {
  const lista = [];
  for (let m = mesDe(desde); m <= mesDe(hasta) && lista.length < 240; m = sumarMeses(m, 1)) lista.push(m);
  return lista;
}
export function sumarDias(fecha, n) {
  const [a, m, d] = fecha.split("-").map(Number);
  const f = new Date(Date.UTC(a, m - 1, d + n));
  return f.getUTCFullYear() + "-" + pad(f.getUTCMonth() + 1) + "-" + pad(f.getUTCDate());
}
export function diasEntre(desde, hasta) {
  const a = Date.UTC(...desde.split("-").map((x, i) => Number(x) - (i === 1 ? 1 : 0)));
  const b = Date.UTC(...hasta.split("-").map((x, i) => Number(x) - (i === 1 ? 1 : 0)));
  return Math.round((b - a) / 86400000);
}
export const enRango = (fecha, desde, hasta) => (!desde || fecha >= desde) && (!hasta || fecha <= hasta);

/** Siguiente fecha según frecuencia. diaAncla evita que el 31 se «corra» a 30, 28…  */
export function avanzarFecha(fecha, frecuencia, diaAncla) {
  if (frecuencia === "semanal") return sumarDias(fecha, 7);
  const meses = { mensual: 1, trimestral: 3, anual: 12 }[frecuencia];
  if (!meses) throw new Error("Frecuencia desconocida: " + frecuencia);
  const nuevoMes = sumarMeses(mesDe(fecha), meses);
  const [a, m] = nuevoMes.split("-").map(Number);
  const dia = Math.min(diaAncla || Number(fecha.slice(8)), diasEnMes(a, m));
  return nuevoMes + "-" + pad(dia);
}

/** Período anterior equivalente: meses completos se desplazan por meses; si no, por días. */
export function periodoAnterior(desde, hasta) {
  const finDeMes = rangoMes(mesDe(hasta)).hasta === hasta;
  if (desde.endsWith("-01") && finDeMes) {
    const n = mesesEntre(desde, hasta).length;
    const ini = sumarMeses(mesDe(desde), -n);
    return { desde: ini + "-01", hasta: rangoMes(sumarMeses(mesDe(desde), -1)).hasta };
  }
  const largo = diasEntre(desde, hasta) + 1;
  return { desde: sumarDias(desde, -largo), hasta: sumarDias(desde, -1) };
}

/* ---------------- Moneda y vista ---------------- */

/**
 * vista: { moneda: "BOB"|"USD", consolidar: boolean, tc: número de Bs por 1 US$ | null }
 * Devuelve el monto expresado en la moneda de la vista, o null si no puede incluirse
 * (otra moneda y sin consolidar o sin tipo de cambio).
 */
export function valorEn(cent, moneda, vista) {
  if (moneda === vista.moneda) return cent;
  if (!vista.consolidar || !vista.tc) return null;
  return moneda === "USD" ? Math.round(cent * vista.tc) : Math.round(cent / vista.tc);
}

/** Construye la vista a partir de ajustes.vista ("BOB" | "USD" | "CONS_BOB" | "CONS_USD"). */
export function crearVista(ajustes) {
  const clave = ajustes?.vista || "BOB";
  const tc = ajustes?.tipoCambio?.bobPorUsd || null;
  const consolidar = clave.startsWith("CONS_") && !!tc;
  const moneda = clave.endsWith("USD") ? "USD" : "BOB";
  return { moneda, consolidar, tc: consolidar ? tc : null, clave: consolidar ? clave : moneda };
}

/** Suma montos en la vista. fuera = centavos en la otra moneda que no se pudieron incluir. */
export function sumar(items, vista, montoDe = (x) => x.montoCent, monedaDe = (x) => x.moneda) {
  let total = 0, fuera = 0;
  for (const it of items) {
    const v = valorEn(montoDe(it), monedaDe(it), vista);
    if (v === null) fuera += montoDe(it); else total += v;
  }
  return { total, fuera };
}

const activo = (m) => m.estado !== "cancelado";

/* ---------------- Movimientos ---------------- */

export function filtrarMovimientos(movs, f = {}, ctx = {}) {
  const q = (f.texto || "").trim().toLocaleLowerCase("es");
  return movs.filter((m) => {
    if (f.tipo && m.tipo !== f.tipo) return false;
    if (f.estado && m.estado !== f.estado) return false;
    if (f.categoriaId && m.categoriaId !== f.categoriaId) return false;
    if (f.moneda && m.moneda !== f.moneda) return false;
    if (!enRango(m.fecha, f.desde, f.hasta)) return false;
    if (q) {
      const cat = ctx.categoria ? ctx.categoria(m.categoriaId) : "";
      const cli = ctx.cliente ? ctx.cliente(m.clienteId) : "";
      const texto = [m.descripcion, m.notas, m.proyecto, m.metodo, cat, cli].join(" ").toLocaleLowerCase("es");
      if (!texto.includes(q)) return false;
    }
    return true;
  });
}

export function ordenar(lista, campo, dir = "desc", valor = (x, c) => x[c]) {
  const s = dir === "asc" ? 1 : -1;
  return [...lista].sort((a, b) => {
    const va = valor(a, campo), vb = valor(b, campo);
    if (va === vb) return String(b.creado || "").localeCompare(String(a.creado || "")) * (campo === "fecha" ? s : 1);
    if (typeof va === "number" && typeof vb === "number") return (va - vb) * s;
    return String(va ?? "").localeCompare(String(vb ?? ""), "es", { sensitivity: "base" }) * s;
  });
}

/** Totales de un período (desde/hasta inclusive). */
export function totalesPeriodo(movs, desde, hasta, vista) {
  const enP = movs.filter((m) => activo(m) && enRango(m.fecha, desde, hasta));
  const ing = enP.filter((m) => m.tipo === "ingreso");
  const gas = enP.filter((m) => m.tipo === "gasto");
  const ingresos = sumar(ing, vista), gastos = sumar(gas, vista);
  return {
    ingresos, gastos,
    recibido: sumar(ing.filter((m) => m.estado === "pagado"), vista),
    gastosPagados: sumar(gas.filter((m) => m.estado === "pagado"), vista),
    balance: { total: ingresos.total - gastos.total, fuera: 0 },
    cantidad: enP.length,
  };
}

/** Variación porcentual frente a un valor anterior (null si no hay base). */
export function variacion(actual, anterior) {
  if (!anterior) return actual ? null : 0;
  return ((actual - anterior) / Math.abs(anterior)) * 100;
}

export function serieMensual(movs, meses, vista) {
  return meses.map((mes) => {
    const { desde, hasta } = rangoMes(mes);
    const t = totalesPeriodo(movs, desde, hasta, vista);
    return { mes, ingresos: t.ingresos.total, gastos: t.gastos.total, balance: t.balance.total, recibido: t.recibido.total };
  });
}

/** Agrupa montos (en la vista) por una clave. Devuelve [{ clave, total }] de mayor a menor. */
export function agrupar(movs, clave, vista) {
  const mapa = new Map();
  let fuera = 0;
  for (const m of movs) {
    const v = valorEn(m.montoCent, m.moneda, vista);
    if (v === null) { fuera += m.montoCent; continue; }
    const k = clave(m) ?? "";
    mapa.set(k, (mapa.get(k) || 0) + v);
  }
  const filas = [...mapa.entries()].map(([k, total]) => ({ clave: k, total })).sort((a, b) => b.total - a.total);
  return { filas, fuera };
}

export function gastosPorCategoria(movs, desde, hasta, vista) {
  return agrupar(movs.filter((m) => m.tipo === "gasto" && activo(m) && enRango(m.fecha, desde, hasta)), (m) => m.categoriaId, vista);
}

/** Ingresos por cliente: usa el cliente del movimiento o, si es un pago, el del cobro. */
export function ingresosPorCliente(doc, desde, hasta, vista) {
  const cobros = new Map(doc.cobros.map((c) => [c.id, c]));
  return agrupar(
    doc.movimientos.filter((m) => m.tipo === "ingreso" && activo(m) && enRango(m.fecha, desde, hasta)),
    (m) => m.clienteId || cobros.get(m.cobroId)?.clienteId || "",
    vista,
  );
}

/* ---------------- Cobros ---------------- */

export function pagosDeCobro(movs, cobroId) {
  return movs
    .filter((m) => m.cobroId === cobroId && m.tipo === "ingreso" && m.estado === "pagado")
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}

export function estadoCobro(cobro, movs, hoy = hoyISO()) {
  const pagos = pagosDeCobro(movs, cobro.id);
  const pagadoCent = pagos.reduce((s, m) => s + m.montoCent, 0);
  const saldoCent = Math.max(cobro.totalCent - pagadoCent, 0);
  const excedenteCent = Math.max(pagadoCent - cobro.totalCent, 0);
  let estado = "pendiente";
  if (saldoCent === 0) estado = "pagado";
  else if (cobro.fechaLimite && hoy > cobro.fechaLimite) estado = "vencido";
  else if (pagadoCent > 0) estado = "parcial";
  const pct = cobro.totalCent ? Math.min(100, (pagadoCent / cobro.totalCent) * 100) : 0;
  return { pagos, pagadoCent, saldoCent, excedenteCent, estado, pct };
}

/** Pendiente de cobrar = saldos de cobros + ingresos pendientes que no pertenecen a un cobro. */
export function porCobrar(doc, vista, hoy = hoyISO()) {
  const saldos = doc.cobros.map((c) => ({ montoCent: estadoCobro(c, doc.movimientos, hoy).saldoCent, moneda: c.moneda }));
  const sueltos = doc.movimientos.filter((m) => m.tipo === "ingreso" && m.estado === "pendiente" && !m.cobroId);
  return sumar([...saldos, ...sueltos], vista);
}

export function porPagar(doc, vista) {
  return sumar(doc.movimientos.filter((m) => m.tipo === "gasto" && m.estado === "pendiente"), vista);
}

/* ---------------- Presupuestos ---------------- */

export function nivelConsumo(gastado, limite) {
  if (!limite) return "ok";
  if (gastado > limite) return "superado";
  if (gastado === limite) return "alcanzado";
  if (gastado >= limite * 0.8) return "cerca";
  return "ok";
}

/**
 * Consumo de un presupuesto mensual. Cuenta gastos pagados y pendientes del mes
 * (nunca cancelados). Si hay tipo de cambio manual, convierte la otra moneda;
 * si no, la deja fuera y la informa en «fuera».
 */
export function consumoPresupuesto(p, movs, tc) {
  const vista = { moneda: p.moneda, consolidar: !!tc, tc: tc || null };
  const { desde, hasta } = rangoMes(p.mes);
  const gastos = movs.filter((m) => m.tipo === "gasto" && activo(m) && enRango(m.fecha, desde, hasta));
  const total = sumar(gastos, vista);
  const linea = (limite, gastado) => ({
    limite, gastado, disponible: limite - gastado,
    pct: limite ? (gastado / limite) * 100 : 0, nivel: nivelConsumo(gastado, limite),
  });
  const categorias = Object.entries(p.limitesCategoria || {}).map(([categoriaId, limite]) => {
    const s = sumar(gastos.filter((m) => m.categoriaId === categoriaId), vista);
    return { categoriaId, ...linea(limite, s.total) };
  });
  return { ...linea(p.limiteCent, total.total), fuera: total.fuera, categorias };
}

/* ---------------- Recurrentes ---------------- */

export const FACTOR_MENSUAL = { semanal: 52 / 12, mensual: 1, trimestral: 1 / 3, anual: 1 / 12 };

export function costoMensual(r) { return Math.round(r.montoCent * FACTOR_MENSUAL[r.frecuencia]); }

export function estimacionRecurrentes(recs, vista) {
  const activos = recs.filter((r) => r.estado === "activo");
  const mensual = sumar(activos, vista, costoMensual);
  return { activos: activos.length, mensual, anual: { total: mensual.total * 12, fuera: mensual.fuera * 12 } };
}

/** Fechas previstas de cobro de un recurrente entre desde y hasta (solo activos). */
export function ocurrencias(r, desde, hasta, max = 60) {
  if (r.estado !== "activo") return [];
  const lista = [];
  let f = r.proximoCobro, n = 0;
  while (f <= hasta && n < 500 && lista.length < max) {
    if (f >= desde) lista.push(f);
    f = avanzarFecha(f, r.frecuencia, r.diaAncla);
    n++;
  }
  return lista;
}

/** Agenda de próximos cobros (a recibir) y pagos (a realizar). Incluye vencidos. */
export function agenda(doc, hoy, dias = 30) {
  const hasta = sumarDias(hoy, dias);
  const items = [];
  for (const c of doc.cobros) {
    const e = estadoCobro(c, doc.movimientos, hoy);
    if (e.saldoCent > 0 && c.fechaLimite <= hasta) {
      items.push({ fecha: c.fechaLimite, sentido: "cobro", origen: "cobro", id: c.id, montoCent: e.saldoCent, moneda: c.moneda, vencido: c.fechaLimite < hoy, ref: c });
    }
  }
  for (const m of doc.movimientos) {
    if (m.estado !== "pendiente" || m.fecha > hasta || (m.tipo === "ingreso" && m.cobroId)) continue;
    items.push({ fecha: m.fecha, sentido: m.tipo === "ingreso" ? "cobro" : "pago", origen: "movimiento", id: m.id, montoCent: m.montoCent, moneda: m.moneda, vencido: m.fecha < hoy, ref: m });
  }
  for (const r of doc.recurrentes) {
    const desde = r.proximoCobro < hoy ? r.proximoCobro : hoy;
    for (const f of ocurrencias(r, desde, hasta, 6)) {
      items.push({ fecha: f, sentido: "pago", origen: "recurrente", id: r.id, montoCent: r.montoCent, moneda: r.moneda, vencido: f < hoy, prevision: true, ref: r });
    }
  }
  return items.sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/* ---------------- Formato ---------------- */

const fmtNum = new Intl.NumberFormat("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const SIMBOLO = { BOB: "Bs", USD: "US$" };

export function formatoMonto(cent, moneda) {
  const signo = cent < 0 ? "−" : "";
  return signo + SIMBOLO[moneda] + " " + fmtNum.format(Math.abs(cent) / 100);
}
/** Monto para un campo de formulario: «1234,50». */
export function montoParaCampo(cent) {
  return Number.isInteger(cent) ? (cent / 100).toFixed(2).replace(".", ",") : "";
}

const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export function nombreMes(mes, corto = false) {
  const [a, m] = mes.split("-").map(Number);
  return corto ? MESES_CORTOS[m - 1] + " " + String(a).slice(2) : MESES[m - 1] + " " + a;
}
export function formatoFecha(fecha) {
  if (!fecha) return "—";
  const [a, m, d] = fecha.split("-").map(Number);
  return d + " " + MESES_CORTOS[m - 1] + " " + a;
}

/* ---------------- CSV ---------------- */

/** CSV con «;» y coma decimal (lo abre bien Excel en español) y BOM UTF-8. */
export function aCSV(columnas, filas) {
  const celda = (v) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const lineas = [columnas.map((c) => celda(c.titulo)).join(";")];
  for (const f of filas) lineas.push(columnas.map((c) => celda(c.valor(f))).join(";"));
  return "﻿" + lineas.join("\r\n");
}
export const montoCSV = (cent) => (cent / 100).toFixed(2).replace(".", ",");
